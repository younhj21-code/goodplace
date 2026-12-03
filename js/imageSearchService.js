/**
 * 실시간 웹 여행 사진 검색 및 큐레이션 서비스 (js/imageSearchService.js)
 * - Wikipedia pageimages + Wikimedia Commons API 실시간 검색
 * - 비사진(SVG, 지도, 로고, 국기, 아이콘, 저해상도) 자동 배제
 * - 명소별 다중 사진 확보 + 상위 여행지 사진 풀 폴백 + 저작자/라이선스 추출
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});
  const Config = GoodPlace.Config;

  /**
   * HTML 태그가 포함된 Wikimedia extmetadata 문자열에서 순수 텍스트 추출
   */
  function stripHtmlTags(raw) {
    if (!raw) return '';
    return String(raw)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * URL에서 도메인을 제외한 순수 파일명 추출 (upload.wikimedia.org 도메인 오차단 방지)
   */
  function extractUrlFilename(url) {
    try {
      const pathname = new URL(url).pathname;
      return decodeURIComponent(pathname.split('/').pop() || '');
    } catch (err) {
      return String(url || '').split('/').pop() || '';
    }
  }

  /**
   * 이미지 URL/제목/크기/비율이 실제 여행 사진 기준에 부합하는지 검증
   */
  function isValidTravelPhoto({ url, title, width, height, mime }) {
    if (!url || !/^https?:\/\//i.test(url)) return false;

    const filename = extractUrlFilename(url);
    if (/\.(svg|pdf|gif|ogv|webm|tif|tiff)(\.png)?$/i.test(filename)) return false;
    if (mime && !/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) return false;

    const targetName = `${filename} ${title || ''}`;
    if (Config.BAD_IMAGE_REGEX.test(targetName)) return false;

    if (width && width < 360) return false;
    if (width && height) {
      const ratio = width / height;
      if (ratio < 0.6 || ratio > 2.8) return false;
    }

    return true;
  }

  /**
   * Wikimedia Commons에서 키워드에 맞는 실제 고화질 사진 검색
   * @param {string} query 검색어 (한국어 또는 영문)
   * @param {number} limit 최대 조회 수
   * @returns {Promise<Array<Object>>} 검증된 사진 객체 목록
   */
  async function searchCommonsImages(query, limit = 10) {
    const trimmed = (query || '').trim();
    if (!trimmed) return [];

    try {
      const data = await GoodPlace.WebSearch.fetchWikiJson(Config.API.COMMONS, {
        action: 'query',
        generator: 'search',
        gsrnamespace: 6,
        gsrsearch: `${trimmed} filetype:bitmap`,
        gsrlimit: limit,
        prop: 'imageinfo',
        iiprop: 'url|size|mime|extmetadata',
        iiurlwidth: 1200
      });

      const pages = Object.values(data.query?.pages || {});
      const photos = [];

      for (const page of pages) {
        const info = page.imageinfo && page.imageinfo[0];
        if (!info) continue;

        const thumbUrl = info.thumburl || info.url;
        const width = info.thumbwidth || info.width;
        const height = info.thumbheight || info.height;
        const rawTitle = (page.title || '').replace(/^File:/i, '');

        if (!isValidTravelPhoto({ url: thumbUrl, title: rawTitle, width, height, mime: info.mime })) {
          continue;
        }

        const meta = info.extmetadata || {};
        const artist = stripHtmlTags(meta.Artist?.value || '');
        const license = stripHtmlTags(meta.LicenseShortName?.value || 'CC');
        const desc = stripHtmlTags(meta.ImageDescription?.value || '');

        photos.push({
          url: thumbUrl,
          originalUrl: info.url || thumbUrl,
          sourceUrl: info.descriptionurl || '',
          title: cleanPhotoCaption(desc || rawTitle, trimmed),
          credit: artist ? `${artist.slice(0, 48)} · ${license}` : `Wikimedia Commons · ${license}`,
          width: width || 1200,
          height: height || 800,
          isLandscape: (width || 1200) >= (height || 800)
        });
      }

      // 가로형 고화질 사진 우선 정렬
      photos.sort((a, b) => {
        const aScore = (a.isLandscape ? 20 : 0) + Math.min(a.width, 1400) / 100;
        const bScore = (b.isLandscape ? 20 : 0) + Math.min(b.width, 1400) / 100;
        return bScore - aScore;
      });

      return photos;
    } catch (err) {
      return [];
    }
  }

  /**
   * 캡션 텍스트 정리 (파일 확장자 제거 및 길이 제한)
   */
  function cleanPhotoCaption(text, fallbackLabel) {
    const cleaned = String(text || '')
      .replace(/\.(jpg|jpeg|png|webp)$/i, '')
      .replace(/[_]+/g, ' ')
      .trim();

    if (!cleaned || cleaned.length < 3) {
      return `${fallbackLabel} 현장 풍경`;
    }
    return cleaned.length > 68 ? `${cleaned.slice(0, 65)}...` : cleaned;
  }

  /**
   * Wikipedia pageimages 썸네일 객체를 표준 사진 모델로 변환
   */
  function convertWikiThumb(thumb, label, pageUrl) {
    if (!thumb || !thumb.source) return null;
    if (!isValidTravelPhoto({ url: thumb.source, title: label, width: thumb.width, height: thumb.height })) {
      return null;
    }
    return {
      url: thumb.source,
      originalUrl: thumb.source,
      sourceUrl: pageUrl || '',
      title: `${label} 대표 풍경`,
      credit: 'Wikipedia · Wikimedia Commons',
      width: thumb.width || 1000,
      height: thumb.height || 667,
      isLandscape: (thumb.width || 1000) >= (thumb.height || 667)
    };
  }

  /**
   * URL 기준으로 중복 사진 제거
   */
  function dedupePhotos(photos) {
    const seen = new Set();
    return photos.filter((p) => {
      if (!p || !p.url) return false;
      const key = p.url.split('?')[0];
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * 3단계: 여행지 전체 + 5개 명소 각각에 어울리는 실시간 웹 사진 큐레이션
   * @param {Object} destination 여행지 정보
   * @param {Array<Object>} spots 인기 명소 5곳
   * @returns {Promise<Object>} { heroPhoto, galleryPhotos, spotsWithPhotos }
   */
  async function curatePhotosForBlog(destination, spots) {
    const destQueries = [
      destination.enTitle ? `"${destination.enTitle}"` : '',
      `"${destination.shortName}"`
    ].filter(Boolean);

    // 여행지 정확한 지명 사진 풀과 5개 명소별 사진을 병렬 검색
    const [destPoolA, destPoolB, ...spotPhotoPools] = await Promise.all([
      searchCommonsImages(destQueries[0] || destination.shortName, 10),
      destQueries[1] ? searchCommonsImages(destQueries[1], 8) : Promise.resolve([]),
      ...spots.map(async (spot) => {
        const list = [];
        const wikiPhoto = convertWikiThumb(spot.wikiThumbnail, spot.title, spot.url);
        if (wikiPhoto) list.push(wikiPhoto);

        // 한국어 명소명으로 검색, 영문명이 있으면 함께 검색해 품질 극대화
        const [koRes, enRes] = await Promise.all([
          searchCommonsImages(spot.title, 6),
          spot.enTitle && spot.enTitle !== spot.title ? searchCommonsImages(spot.enTitle, 6) : Promise.resolve([])
        ]);

        return dedupePhotos([...list, ...koRes, ...enRes]).slice(0, 3);
      })
    ]);

    const destWikiPhoto = convertWikiThumb(destination.thumbnail, destination.shortName, destination.url);
    const destinationPool = dedupePhotos([destWikiPhoto, ...destPoolA, ...destPoolB].filter(Boolean));

    // 히어로 커버 사진 선택 (여행지 위키 공식 대표 사진 -> 인기 1위 랜드마크 가로 사진 -> 도시 사진 풀 순)
    const heroPhoto =
      (destWikiPhoto && destWikiPhoto.isLandscape ? destWikiPhoto : null) ||
      spotPhotoPools[0]?.find((p) => p && p.isLandscape) ||
      spotPhotoPools.flat().find((p) => p && p.isLandscape) ||
      destinationPool.find((p) => p.isLandscape) ||
      destinationPool[0] ||
      createFallbackPhoto(destination.shortName);

    // 각 명소에 사진 배정 (부족한 경우 여행지 풀에서 중복 없이 보완)
    let fallbackCursor = 0;
    const usedMainUrls = new Set([heroPhoto.url]);

    const spotsWithPhotos = spots.map((spot, idx) => {
      let photos = spotPhotoPools[idx] || [];

      if (photos.length === 0 && destinationPool.length > 0) {
        const candidate =
          destinationPool.find((p) => !usedMainUrls.has(p.url)) ||
          destinationPool[fallbackCursor % destinationPool.length];
        fallbackCursor += 1;
        if (candidate) {
          photos = [
            {
              ...candidate,
              title: `${destination.shortName} · ${spot.title} 주변 풍경`
            }
          ];
        }
      }

      if (photos.length === 0) {
        photos = [createFallbackPhoto(spot.title)];
      }

      usedMainUrls.add(photos[0].url);
      return {
        ...spot,
        photos,
        mainPhoto: photos[0]
      };
    });

    // 블로그 하단 "이번 여행에서 담아온 순간들" 스냅 갤러리: 5개 명소 현장 사진 + 정확한 여행지 사진 조합
    const galleryCandidates = dedupePhotos([
      ...spotsWithPhotos.flatMap((s) => s.photos),
      ...destinationPool
    ]);
    const galleryPhotos = galleryCandidates.slice(0, 9);

    return {
      heroPhoto,
      galleryPhotos,
      spotsWithPhotos
    };
  }

  /**
   * 최후 안전망: 네트워크 차단 등 극단적 상황에서도 깨지지 않고 텍스트 겹침이 없는 추상 풍경 SVG 생성
   */
  function createFallbackPhoto(label) {
    const safeLabel = String(label || 'GoodPlace').replace(/[<>&"']/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750" viewBox="0 0 1200 750">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1e4d5c"/>
          <stop offset="55%" stop-color="#336b73"/>
          <stop offset="100%" stop-color="#c96b45"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="750" fill="url(#g)"/>
      <circle cx="960" cy="180" r="115" fill="rgba(255,255,255,0.12)"/>
      <path d="M0 570 Q280 450 580 540 T1200 490 L1200 750 L0 750 Z" fill="rgba(16,24,32,0.22)"/>
      <path d="M0 640 Q360 560 720 620 T1200 590 L1200 750 L0 750 Z" fill="rgba(16,24,32,0.28)"/>
    </svg>`;
    const dataUrl = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
    return {
      url: dataUrl,
      originalUrl: dataUrl,
      sourceUrl: '',
      title: `${safeLabel} 여행 이미지`,
      credit: 'GoodPlace Illustration',
      width: 1200,
      height: 750,
      isLandscape: true
    };
  }

  /**
   * 랜딩 페이지 추천 여행지 카드용 대표 사진 1장 빠르게 조회
   */
  async function fetchCardThumbnail(query) {
    const list = await searchCommonsImages(query, 4);
    return list[0] ? list[0].url : null;
  }

  GoodPlace.ImageSearch = {
    searchCommonsImages,
    curatePhotosForBlog,
    createFallbackPhoto,
    fetchCardThumbnail
  };
})(window);
