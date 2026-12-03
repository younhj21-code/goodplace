/**
 * 실시간 웹 검색 및 대중 인기 명소 5곳 랭킹 서비스 (js/webSearchService.js)
 * - 한국어/영어 Wikipedia Action API (CORS origin=*) 활용
 * - 다중 채널 탐색: 여행지 관광 섹션 링크 + 관광 키워드 웹 검색 + 지리 좌표 GeoSearch
 * - 비관광 문서 제외 및 최근 30일 조회수(pageviews) + 다국어 인지도 기반 인기순 Top 5 선별
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});
  const Config = GoodPlace.Config;

  /**
   * MediaWiki API JSON 요청 공통 유틸리티
   * @param {string} baseUrl API 엔드포인트
   * @param {Object} params 쿼리 파라미터
   * @returns {Promise<Object>} JSON 응답 객체
   */
  async function fetchWikiJson(baseUrl, params) {
    const url = new URL(baseUrl);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
    url.searchParams.set('format', 'json');
    url.searchParams.set('origin', '*');

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`웹 검색 API 호출 실패 (HTTP ${response.status})`);
    }
    return response.json();
  }

  /**
   * 여행지 정규 제목에서 화면 표시용 깔끔한 짧은 이름 추출
   * 예: "파리 (프랑스)" -> "파리", "경주시" -> "경주", "제주특별자치도" -> "제주도"
   * @param {string} canonicalTitle 위키 정규 제목
   * @param {string} rawQuery 사용자 원본 입력
   * @returns {string} 깔끔한 여행지명
   */
  function normalizeShortName(canonicalTitle, rawQuery) {
    const trimmedRaw = (rawQuery || '').trim();
    if (trimmedRaw.length >= 2 && trimmedRaw.length <= 12) {
      return trimmedRaw;
    }
    return (canonicalTitle || trimmedRaw)
      .replace(/\s*\([^)]*\)\s*/g, '')
      .replace(/(특별자치도|특별자치시|특별시|광역시|자치도)$/g, '')
      .trim();
  }

  /**
   * 두 위경도 좌표 간 대략적인 거리(km) 계산 (Haversine)
   */
  function calcDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /**
   * 배열을 지정 크기의 청크로 분할
   */
  function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * 후보 문서가 여행지(도시/섬/지역/국가)인지 판별하는 점수 계산
   * ("파리" -> "파리 (프랑스)", "경주" -> "경주시"를 정확히 선택하기 위함)
   */
  function scoreDestinationCandidate(page, rawQuery) {
    const title = page.title || '';
    const extract = page.extract || '';
    const firstSentence = extract.slice(0, 180);
    let score = 0;

    const cleanRaw = rawQuery.trim().toLowerCase();
    const cleanTitle = title.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
    const adminVariants = [
      cleanRaw,
      `${cleanRaw}시`,
      `${cleanRaw}군`,
      `${cleanRaw}도`,
      `${cleanRaw}광역시`,
      `${cleanRaw}특별시`,
      `${cleanRaw}특별자치도`,
      `${cleanRaw}특별자치시`
    ];

    if (adminVariants.includes(cleanTitle)) {
      score += 75;
    } else if (cleanTitle.startsWith(cleanRaw)) {
      score += 18;
    }

    // 개별 시설/유적이 아니라 도시·섬·지역·국가 정의인지 확인
    if (/(특별시|광역시|특별자치도|특별자치시|시이다|군이다|도이다|섬이다|섬으로|수도이다|수도이자|최대 도시|항구 도시|해양 도시|관광 도시|중심 도시|국가이다|나라이다|현이다|주이다)/i.test(firstSentence)) {
      score += 55;
    } else if (/(도시|지역|행정구역|지방)/i.test(firstSentence)) {
      score += 24;
    }

    // 개별 명소(왕릉, 공원, 역 등)가 도시 본체 대신 선택되는 현상 방지
    if (/(왕릉|능$|박물관|미술관|공원|사찰|해수욕장|역$|공항|다리|대교|성당|타워|궁$|폭포|학교|전투|사건|축구단)/i.test(cleanTitle)) {
      score -= 70;
    }

    if (page.coordinates && page.coordinates.length > 0) {
      score += 22;
    }
    if (/(곤충|동음이의|가수|배우|정치인|영화|드라마|소설|음반|동물|식물|성씨|기업|축구|스포츠|경기)/i.test(firstSentence)) {
      score -= 95;
    }
    if (/동음이의/i.test(title)) {
      score -= 120;
    }

    const views = sumPageViews(page.pageviews);
    score += Math.log10(views + 1) * 10;
    return score;
  }

  /**
   * 최근 30일 pageviews 합계 계산
   */
  function sumPageViews(pageviewsObj) {
    if (!pageviewsObj || typeof pageviewsObj !== 'object') return 0;
    return Object.values(pageviewsObj).reduce((acc, v) => acc + (typeof v === 'number' ? v : 0), 0);
  }

  /**
   * 1단계: 사용자가 입력한 여행지 정규화, 요약, 좌표, 영문명 조회
   * @param {string} rawQuery 사용자 입력 여행지
   * @returns {Promise<Object>} 정규화된 여행지 정보 객체
   */
  async function resolveDestination(rawQuery) {
    const query = (rawQuery || '').trim();
    if (!query) {
      throw new Error('여행 장소를 입력해 주세요.');
    }

    // 국내/해외 도시 행정명 직접 후보 + 일반 검색 + 여행지 검색을 병렬 수행
    const exactGuessTitles = [
      query,
      `${query}시`,
      `${query}광역시`,
      `${query}특별시`,
      `${query}특별자치도`,
      `${query}군`,
      `${query}도`
    ];

    const [directSearch, travelSearch] = await Promise.all([
      fetchWikiJson(Config.API.KO_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: query,
        srlimit: 6
      }),
      fetchWikiJson(Config.API.KO_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: `${query} 도시 OR 수도 OR 관광 OR 섬`,
        srlimit: 6
      })
    ]);

    const candidateSet = new Set(exactGuessTitles);
    [...(directSearch.query?.search || []), ...(travelSearch.query?.search || [])].forEach((item) => {
      if (item && item.title) candidateSet.add(item.title);
    });

    const titles = Array.from(candidateSet).slice(0, 15);
    if (titles.length === 0) {
      throw new Error(`"${query}"에 대한 여행지 정보를 웹에서 찾지 못했습니다.`);
    }

    const detailData = await fetchWikiJson(Config.API.KO_WIKI, {
      action: 'query',
      titles: titles.join('|'),
      redirects: 1,
      prop: 'extracts|pageimages|coordinates|info|langlinks|pageviews',
      inprop: 'url',
      exintro: 1,
      explaintext: 1,
      exchars: 650,
      pithumbsize: 1400,
      lllang: 'en',
      pvipdays: 30
    });

    const pages = Object.values(detailData.query?.pages || {}).filter((p) => p && !p.missing);
    if (pages.length === 0) {
      throw new Error(`"${query}"의 상세 정보를 불러오지 못했습니다.`);
    }

    pages.sort((a, b) => scoreDestinationCandidate(b, query) - scoreDestinationCandidate(a, query));
    const best = pages[0];
    const enTitle = best.langlinks && best.langlinks[0] ? best.langlinks[0]['*'] : '';
    const coord = best.coordinates && best.coordinates[0] ? best.coordinates[0] : null;
    const shortName = normalizeShortName(best.title, query);

    return {
      query,
      shortName,
      canonicalTitle: best.title,
      enTitle,
      extract: (best.extract || '').trim(),
      url: best.fullurl || `https://ko.wikipedia.org/wiki/${encodeURIComponent(best.title)}`,
      coordinates: coord ? { lat: coord.lat, lon: coord.lon } : null,
      thumbnail: best.thumbnail || null,
      pageviews30d: sumPageViews(best.pageviews)
    };
  }

  /**
   * 여행지 위키 문서의 '관광 / 명소 / 볼거리 / 문화재' 섹션에서 내부 링크 추출
   */
  async function fetchTourismSectionLinks(canonicalTitle) {
    try {
      const secData = await fetchWikiJson(Config.API.KO_WIKI, {
        action: 'parse',
        page: canonicalTitle,
        prop: 'sections'
      });

      const sections = secData.parse?.sections || [];
      const tourismSections = sections.filter((s) =>
        /(관광|명소|볼거리|문화재|유적|여행|명승|자연|건축|박물관|공원)/i.test(s.line || '')
      );

      if (tourismSections.length === 0) return [];

      const linkResults = await Promise.all(
        tourismSections.slice(0, 3).map((sec) =>
          fetchWikiJson(Config.API.KO_WIKI, {
            action: 'parse',
            page: canonicalTitle,
            section: sec.index,
            prop: 'links'
          }).catch(() => null)
        )
      );

      const links = [];
      linkResults.forEach((res) => {
        (res?.parse?.links || []).forEach((link) => {
          if (link.ns === 0 && link.exists !== undefined && link['*']) {
            links.push(link['*']);
          }
        });
      });

      return Array.from(new Set(links));
    } catch (err) {
      return [];
    }
  }

  /**
   * 2단계: 다중 채널 웹 검색으로 여행지 인기 명소 후보군 수집 및 Top 5 선별
   * @param {Object} destination resolveDestination 결과
   * @returns {Promise<Array<Object>>} 대중 인기순 상위 5개 명소
   */
  async function searchPopularSpots(destination) {
    const { shortName, canonicalTitle, enTitle, coordinates } = destination;
    const candidateMap = new Map();

    function registerCandidate(title, sourceType) {
      if (!title) return;
      if (title === canonicalTitle || title === shortName) return;
      if (Config.EXCLUDE_TITLE_REGEX.test(title)) return;
      if (title.includes(':') || title.length < 2) return;

      const existing = candidateMap.get(title) || {
        title,
        fromTourismSection: false,
        fromSearchCount: 0,
        fromGeoSearch: false
      };

      if (sourceType === 'section') existing.fromTourismSection = true;
      if (sourceType === 'search') existing.fromSearchCount += 1;
      if (sourceType === 'geo') existing.fromGeoSearch = true;
      candidateMap.set(title, existing);
    }

    // 다중 검색 쿼리를 병렬 실행하여 폭넓고 정확한 명소 후보 확보
    const searchPromises = [
      fetchTourismSectionLinks(canonicalTitle),
      fetchWikiJson(Config.API.KO_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: `"${shortName}" 관광지 OR 명소 OR 해수욕장 OR 공원`,
        srlimit: 16
      }).catch(() => null),
      fetchWikiJson(Config.API.KO_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: `"${shortName}" 여행 OR 랜드마크 OR 박물관 OR 사찰 OR 유적 OR 전망대`,
        srlimit: 16
      }).catch(() => null),
      fetchWikiJson(Config.API.KO_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: `"${shortName}" 마을 OR 시장 OR 궁 OR 성당 OR 폭포 OR 호수`,
        srlimit: 14
      }).catch(() => null)
    ];

    // 좌표가 있으면 주변 반경 10km 내 지리 기반 명소도 함께 검색
    if (coordinates) {
      searchPromises.push(
        fetchWikiJson(Config.API.KO_WIKI, {
          action: 'query',
          list: 'geosearch',
          gscoord: `${coordinates.lat}|${coordinates.lon}`,
          gsradius: 10000,
          gslimit: 30
        }).catch(() => null)
      );
    }

    const [sectionLinks, s1, s2, s3, geoRes] = await Promise.all(searchPromises);

    (sectionLinks || []).forEach((t) => registerCandidate(t, 'section'));
    [s1, s2, s3].forEach((res) => {
      (res?.query?.search || []).forEach((item) => registerCandidate(item.title, 'search'));
    });
    (geoRes?.query?.geosearch || []).forEach((item) => registerCandidate(item.title, 'geo'));

    // 우선순위가 높은 후보 최대 40개를 상세 조회(15개씩 배치 호출 -> extract 누락 방지)
    const prioritizedTitles = Array.from(candidateMap.values())
      .sort((a, b) => {
        const aPri = (a.fromTourismSection ? 4 : 0) + a.fromSearchCount * 2 + (a.fromGeoSearch ? 1 : 0);
        const bPri = (b.fromTourismSection ? 4 : 0) + b.fromSearchCount * 2 + (b.fromGeoSearch ? 1 : 0);
        return bPri - aPri;
      })
      .slice(0, 42)
      .map((item) => item.title);

    const enrichedPages = await fetchEnrichedPages(prioritizedTitles, Config.API.KO_WIKI);
    let rankedSpots = scoreAndFilterSpots(enrichedPages, candidateMap, destination);

    // 한국어 검색 결과가 5곳 미만인 해외 소도시 등은 영문 Wikipedia 보완 검색 수행
    if (rankedSpots.length < 5 && enTitle) {
      const enSpots = await searchEnglishFallbackSpots(enTitle, destination, 5 - rankedSpots.length);
      rankedSpots = rankedSpots.concat(enSpots);
    }

    // 중복 및 동일 시설 변형(예: 루브르 박물관 + 루브르궁) 최종 제거 후 상위 5곳 반환
    const finalTop5 = dedupeSimilarSpots(rankedSpots).slice(0, 5);

    if (finalTop5.length === 0) {
      throw new Error(`"${shortName}" 주변의 대표 관광 명소를 충분히 찾지 못했습니다. 조금 더 넓은 도시명이나 지역명으로 검색해 보세요.`);
    }

    return finalTop5;
  }

  /**
   * 명소 제목에서 핵심 어근을 추출해 동일/중복 시설(예: 루브르 박물관 & 루브르궁) 배제
   */
  function extractCoreSpotStem(title) {
    return String(title || '')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s+/g, '')
      .replace(/(국립박물관|시립박물관|박물관|미술관|기념관|궁전|궁|대성당|성당|사원|신사|사찰|국립공원|도립공원|공원|광장|타워|전망대|해수욕장|해변|역사유적지구|유적지|마을|거리|시장)$/g, '')
      .toLowerCase();
  }

  function dedupeSimilarSpots(spots) {
    const selected = [];
    for (const spot of spots) {
      const stem = extractCoreSpotStem(spot.title);
      const isDup = selected.some((existing) => {
        if (existing.title.toLowerCase() === spot.title.toLowerCase()) return true;
        const existStem = extractCoreSpotStem(existing.title);
        if (stem.length >= 2 && existStem.length >= 2 && (stem === existStem || stem.includes(existStem) || existStem.includes(stem))) {
          return true;
        }
        if (existing.coordinates && spot.coordinates) {
          const dist = calcDistanceKm(
            existing.coordinates.lat,
            existing.coordinates.lon,
            spot.coordinates.lat,
            spot.coordinates.lon
          );
          if (dist < 0.12) return true;
        }
        return false;
      });
      if (!isDup) selected.push(spot);
    }
    return selected;
  }

  /**
   * 후보 문서들의 요약, 대표 이미지, 좌표, 30일 조회수, 영문명을 배치 조회
   */
  async function fetchEnrichedPages(titles, apiEndpoint) {
    if (!titles.length) return [];
    const chunks = chunkArray(titles, 15);
    const results = await Promise.all(
      chunks.map((chunk) =>
        fetchWikiJson(apiEndpoint, {
          action: 'query',
          titles: chunk.join('|'),
          redirects: 1,
          prop: 'extracts|pageimages|coordinates|info|pageviews|langlinks',
          inprop: 'url',
          exintro: 1,
          explaintext: 1,
          exchars: 680,
          pithumbsize: 1200,
          pvipdays: 30,
          lllimit: 50
        }).catch(() => null)
      )
    );

    const pageMap = new Map();
    results.forEach((res) => {
      Object.values(res?.query?.pages || {}).forEach((page) => {
        if (page && !page.missing && page.title && !pageMap.has(page.title)) {
          pageMap.set(page.title, page);
        }
      });
    });

    return Array.from(pageMap.values());
  }

  /**
   * 비관광 문서 필터링 및 대중 인기도 + 관광 적합도 스코어링
   */
  function scoreAndFilterSpots(pages, candidateMap, destination) {
    const { shortName, canonicalTitle, coordinates: destCoord } = destination;
    const cleanRoot = shortName.replace(/(도|시|군|구)$/g, '');
    const scored = [];

    for (const page of pages) {
      const title = (page.title || '').trim();
      const extract = (page.extract || '').trim();
      if (!title || title === canonicalTitle || title === shortName) continue;
      if (extract.length < 35) continue;

      // 1) 명백한 비관광 문서 및 인물(역사적 왕/화가/정치인 등) 제외
      if (Config.EXCLUDE_TITLE_REGEX.test(title)) continue;
      if (/\d+세$/.test(title)) continue; // 예: 루이 14세, 나폴레옹 1세 등 인물 제외
      const openingText = extract.slice(0, 220);
      if (Config.EXCLUDE_EXTRACT_REGEX.test(openingText)) continue;
      // 생몰년 표기(예: (1638년 ~ 1715년))가 첫 문장에 있으면 인물 문서로 배제
      if (/\([^)]*\d{3,4}년[^)]*[~–\-][^)]*\d{3,4}년[^)]*\)/.test(openingText)) continue;

      // 단순 행정구역(XX시, XX군, XX구, XX읍, XX면, XX동, XX리) 중 관광 성격이 약한 항목 제외
      const isAdminTitle = /[가-힣]{2,}(특별시|광역시|자치도|자치시|읍|면|리|구|군|시|동)$/.test(title);
      const hasStrongTourism = Config.POSITIVE_TOURISM_REGEX.test(title) || Config.POSITIVE_TOURISM_REGEX.test(extract);
      if (isAdminTitle && !/(관광|명소|마을|거리|해수욕장|유적|유네스코|랜드마크)/i.test(openingText)) {
        continue;
      }

      // 일반 역/터미널/공항은 관광 명소에서 제외
      if (/(역|공항|터미널|IC|JC)$/.test(title) && !/(관광|유적|박물관|기념관)/i.test(extract.slice(0, 180))) {
        continue;
      }

      const meta = candidateMap.get(title) || {
        fromTourismSection: false,
        fromSearchCount: 0,
        fromGeoSearch: false
      };

      // 2) 지역 연관성 엄격 검증 (타 지역 명소 유입 차단)
      const spotCoord = page.coordinates && page.coordinates[0] ? page.coordinates[0] : null;
      const isWideArea = /(국가|나라|공화국|왕국|연방|자치도|섬이다|도이다)/i.test(destination.extract.slice(0, 140));
      const maxRadiusKm = isWideArea ? 90 : 48;
      let distanceKm = null;

      if (destCoord && spotCoord) {
        distanceKm = calcDistanceKm(destCoord.lat, destCoord.lon, spotCoord.lat, spotCoord.lon);
        if (distanceKm > maxRadiusKm) continue;
      } else {
        // 좌표가 없는 후보는 본문이나 제목에 해당 여행지 이름이 반드시 언급되어야 함
        const mentionsPlace =
          title.includes(cleanRoot) ||
          extract.includes(shortName) ||
          (cleanRoot.length >= 2 && extract.includes(cleanRoot)) ||
          (destination.enTitle && extract.toLowerCase().includes(destination.enTitle.toLowerCase()));
        if (!mentionsPlace) continue;
      }

      // 3) 인기도 + 관광 적합도 종합 점수 계산
      const views30d = sumPageViews(page.pageviews);
      const langLinks = page.langlinks || [];
      const enLinkObj = langLinks.find((l) => l.lang === 'en');
      const enTitle = enLinkObj ? enLinkObj['*'] : '';

      let score = 0;
      if (meta.fromTourismSection) score += 32;
      score += Math.min(meta.fromSearchCount, 3) * 8;
      if (meta.fromGeoSearch) score += 10;

      if (Config.POSITIVE_TOURISM_REGEX.test(title)) score += 24;
      if (Config.POSITIVE_TOURISM_REGEX.test(openingText)) score += 14;
      if (!hasStrongTourism) score -= 28;

      // 대중적 인기도(최근 30일 조회수 + 다국어 등재 수)
      score += Math.log10(views30d + 1) * 18;
      score += Math.min(langLinks.length, 40) * 0.85;

      // 실제 사진 및 충실한 설명 보너스 (호스트명이 아닌 파일명 기준 검사)
      const thumbSrc = page.thumbnail?.source || '';
      const thumbFile = thumbSrc.split('/').pop() || '';
      if (thumbSrc && !/\.(svg|pdf|gif)(\.png)?$/i.test(thumbFile) && !Config.BAD_IMAGE_REGEX.test(thumbFile)) {
        score += 15;
      }
      if (extract.length >= 120) score += 8;

      if (score < 22) continue;

      scored.push({
        title,
        enTitle,
        extract,
        url: page.fullurl || `https://ko.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        coordinates: spotCoord ? { lat: spotCoord.lat, lon: spotCoord.lon } : null,
        distanceKm,
        views30d,
        langCount: langLinks.length,
        wikiThumbnail: page.thumbnail || null,
        score: Math.round(score),
        sourceLang: 'ko'
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored;
  }

  /**
   * 해외 중소도시 등 한국어 문서가 5곳 미만일 때 영문 Wikipedia로 보완 검색
   */
  async function searchEnglishFallbackSpots(enDestination, destination, neededCount) {
    try {
      const searchRes = await fetchWikiJson(Config.API.EN_WIKI, {
        action: 'query',
        list: 'search',
        srsearch: `"${enDestination}" tourist attraction OR landmark OR museum OR park OR temple`,
        srlimit: 12
      });

      const titles = (searchRes.query?.search || [])
        .map((s) => s.title)
        .filter((t) => t && t.toLowerCase() !== enDestination.toLowerCase() && !/list of|category:|history of/i.test(t))
        .slice(0, 10);

      if (!titles.length) return [];

      const pages = await fetchEnrichedPages(titles, Config.API.EN_WIKI);
      return pages
        .filter((p) => p.extract && p.extract.length > 50 && Config.POSITIVE_TOURISM_REGEX.test(`${p.title} ${p.extract}`))
        .sort((a, b) => sumPageViews(b.pageviews) - sumPageViews(a.pageviews))
        .slice(0, neededCount)
        .map((p) => ({
          title: p.title,
          enTitle: p.title,
          extract: p.extract.trim(),
          url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
          coordinates: p.coordinates?.[0] ? { lat: p.coordinates[0].lat, lon: p.coordinates[0].lon } : null,
          distanceKm: null,
          views30d: sumPageViews(p.pageviews),
          langCount: (p.langlinks || []).length,
          wikiThumbnail: p.thumbnail || null,
          score: 50,
          sourceLang: 'en'
        }));
    } catch (err) {
      return [];
    }
  }

  GoodPlace.WebSearch = {
    fetchWikiJson,
    resolveDestination,
    searchPopularSpots
  };
})(window);
