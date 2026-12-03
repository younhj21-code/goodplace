/**
 * 1인칭 감성 여행 블로그 생성 엔진 (js/blogGenerator.js)
 * - 실시간 웹 검색으로 선별된 인기 명소 5곳과 사진을 자연스러운 한국어 여행기로 재구성
 * - 한국어 조사(은/는, 이/가, 을/를, 으로/로) 자동 처리 및 백과사전 문장 다듬기 지원
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});
  const Config = GoodPlace.Config;

  /**
   * 한국어 단어 끝 글자의 받침 여부에 따라 자연스러운 조사 결합
   * @param {string} word 대상 단어
   * @param {string} pair 예: '은/는', '이/가', '을/를', '으로/로', '과/와'
   */
  function withJosa(word, pair) {
    const clean = String(word || '').trim();
    const [withBatchim, withoutBatchim] = pair.split('/');
    if (!clean) return '';

    const lastChar = clean[clean.length - 1];
    const code = lastChar.charCodeAt(0);
    // 한글 음절 범위 (가 ~ 힣)
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      if (pair === '으로/로') {
        return clean + (jong === 0 || jong === 8 ? withoutBatchim : withBatchim);
      }
      return clean + (jong === 0 ? withoutBatchim : withBatchim);
    }
    return clean + withoutBatchim;
  }

  /**
   * 백과사전 원문에서 발음/한자 병기 괄호 등을 정리해 읽기 편한 블로그 문장으로 다듬기
   */
  function cleanEncyclopediaText(text) {
    if (!text) return '';
    return String(text)
      .replace(/\s*\([^)]{15,}\)/g, '') // 긴 외국어/발음 병기 괄호 제거
      .replace(/\[\d+\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 문장을 자연스럽게 분할하여 지정 개수만큼 추출
   */
  function takeSentences(text, maxCount = 3) {
    const cleaned = cleanEncyclopediaText(text);
    if (!cleaned) return [];
    const sentences = cleaned
      .split(/(?<=[.!?다])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);
    return sentences.slice(0, maxCount);
  }

  /**
   * 명소 제목과 설명을 바탕으로 여행 테마 자동 분류 (제목 우선 매칭으로 오분류 방지)
   */
  function detectTheme(spot) {
    const title = spot.title || '';
    for (const rule of Config.THEME_RULES) {
      if (rule.pattern.test(title)) {
        return rule;
      }
    }
    const extractHead = (spot.extract || '').slice(0, 260);
    for (const rule of Config.THEME_RULES) {
      if (rule.pattern.test(extractHead)) {
        return rule;
      }
    }
    return {
      id: 'general',
      label: '인기 여행 명소',
      opening: '설레는 마음으로 도착한 이곳은 여행지 특유의 매력이 고스란히 배어 있는 공간이었습니다.',
      tip: '주변 산책로와 전망 포인트를 함께 둘러보며 여유롭게 사진을 남겨 보세요.'
    };
  }

  /**
   * 인기 조회수 기반 대중 인기도 라벨 생성
   */
  function formatPopularityLabel(views30d) {
    if (views30d >= 20000) return '초인기 대표 명소';
    if (views30d >= 5000) return '대중 인기 최상위';
    if (views30d >= 1000) return '꾸준히 사랑받는 명소';
    return '추천 로컬 스팟';
  }

  /**
   * 오늘 날짜를 한국어 블로그 형식으로 포맷
   */
  function formatTodayKorean() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}. ${m}. ${d}.`;
  }

  /**
   * 챕터별 1인칭 감성 여행기 문단 및 인용 메모 생성
   */
  function buildChapterNarrative(spot, index, slot, theme, placeName) {
    const sentences = takeSentences(spot.extract, 3);
    const firstFact = sentences[0] || `${spot.title}은(는) ${placeName} 여행에서 빼놓을 수 없는 대표 명소입니다.`;
    const extraFacts = sentences.slice(1).join(' ');

    const introLeadByOrder = [
      `${slot.time}, 설레는 마음을 안고 가장 먼저 발걸음을 옮긴 곳은 ${withJosa(spot.title, '이/가')}였습니다.`,
      `첫 번째 코스의 여운을 간직한 채 ${slot.time} 무렵 도착한 두 번째 목적지는 ${spot.title}입니다.`,
      `오후의 따스한 빛이 퍼지는 ${slot.time}, 세 번째 여행지로 ${withJosa(spot.title, '을/를')} 찾았습니다.`,
      `하루가 서서히 깊어가는 ${slot.time}, 네 번째 코스로 향한 곳은 많은 여행객이 손꼽는 ${spot.title}였습니다.`,
      `어느덧 하루 여행의 마지막 페이지인 ${slot.time}, ${withJosa(placeName, '의/의').replace('의/의', '의')} 피날레를 장식할 ${withJosa(spot.title, '에/에').replace('에/에', '에')} 도착했습니다.`
    ];

    const p1 = `${introLeadByOrder[index] || introLeadByOrder[0]} ${theme.opening} ${slot.timeContext}`;

    let p2 = '';
    if (spot.sourceLang === 'en') {
      p2 = `실제 현장에서 마주한 ${withJosa(spot.title, '은/는')} 해외 여행 가이드에서도 빠지지 않고 소개되는 명소답게 독보적인 분위기를 풍겼습니다. 주요 특징을 정리해 보면 다음과 같습니다: "${firstFact}"`;
    } else {
      p2 = `직접 눈으로 마주하니 왜 수많은 여행자가 ${withJosa(placeName, '을/를')} 찾을 때마다 이곳을 추천하는지 단번에 고개가 끄덕여졌습니다. ${firstFact}${extraFacts ? ' ' + extraFacts : ''}`;
    }

    const closingByOrder = [
      `잠시 멈춰 서서 카메라 셔터를 누르고 주위를 둘러보는 것만으로도 "${placeName}에 정말 잘 왔다"는 생각이 들었던 인상 깊은 시작점이었습니다.`,
      `기대했던 것 이상으로 볼거리가 풍성해 시간 가는 줄 모르고 머물렀고, ${placeName}만의 색깔을 가장 진하게 느낀 순간이었습니다.`,
      `잠깐의 휴식처럼 마음이 편안해지는 분위기 덕분에 다음 일정을 이어갈 기분 좋은 에너지를 가득 충전할 수 있었습니다.`,
      `시간대에 따라 달라지는 빛과 풍경이 무척 아름다워, 잠시 벤치에 앉아 그 장면을 오래도록 눈에 담아 두었습니다.`,
      `하루 동안 걸어온 풍경들이 자연스럽게 겹쳐지며, 다음에도 꼭 다시 찾고 싶다는 따뜻한 여운을 남기고 발걸음을 돌렸습니다.`
    ];

    const p3 = closingByOrder[index] || closingByOrder[0];

    const quote =
      sentences[0] && sentences[0].length <= 130
        ? sentences[0]
        : `${placeName} 여행에서 꼭 한 번은 직접 걸어보며 눈과 마음에 담아야 할 대표 명소, ${spot.title}.`;

    return {
      paragraphs: [p1, p2, p3],
      quote,
      tip: theme.tip
    };
  }

  /**
   * 4단계: 최종 여행 블로그 데이터 모델 생성
   * @param {Object} destination 여행지 기본 정보
   * @param {Object} curatedMedia curatePhotosForBlog 결과 ({ heroPhoto, galleryPhotos, spotsWithPhotos })
   * @returns {Object} 완성된 여행 블로그 포스트 모델
   */
  function generateBlogPost(destination, curatedMedia) {
    const placeName = destination.shortName;
    const spots = curatedMedia.spotsWithPhotos;
    const spotCount = spots.length;

    const destSentences = takeSentences(destination.extract, 3);
    const destIntroFact =
      destSentences.join(' ') ||
      `${withJosa(placeName, '은/는')} 풍성한 볼거리와 고유한 매력으로 사계절 내내 많은 여행객에게 사랑받는 여행지입니다.`;

    const chapters = spots.map((spot, idx) => {
      const slot = Config.COURSE_SLOTS[idx] || Config.COURSE_SLOTS[Config.COURSE_SLOTS.length - 1];
      const theme = detectTheme(spot);
      const narrative = buildChapterNarrative(spot, idx, slot, theme, placeName);

      const mapQuery = encodeURIComponent(`${placeName} ${spot.title}`);
      const googleMapUrl = spot.coordinates
        ? `https://www.google.com/maps/search/?api=1&query=${spot.coordinates.lat},${spot.coordinates.lon}`
        : `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
      const naverMapUrl = `https://map.naver.com/p/search/${mapQuery}`;

      return {
        order: idx + 1,
        courseCode: `COURSE 0${idx + 1}`,
        anchorId: `course-${idx + 1}`,
        title: spot.title,
        enTitle: spot.enTitle || '',
        time: slot.time,
        stay: slot.stay,
        mood: slot.mood,
        themeLabel: theme.label,
        popularityLabel: formatPopularityLabel(spot.views30d),
        views30d: spot.views30d,
        mainPhoto: spot.mainPhoto,
        subPhotos: (spot.photos || []).slice(1, 3),
        allPhotos: spot.photos || [],
        paragraphs: narrative.paragraphs,
        quote: narrative.quote,
        tip: narrative.tip,
        coordinates: spot.coordinates,
        googleMapUrl,
        naverMapUrl,
        wikiUrl: spot.url
      };
    });

    const spotTitlePreview = chapters.map((c) => c.title).join(', ');
    const readingMinutes = Math.max(4, Math.round(spotCount * 1.3));

    return {
      placeName,
      canonicalTitle: destination.canonicalTitle,
      enTitle: destination.enTitle,
      heroPhoto: curatedMedia.heroPhoto,
      title: `${placeName}에서 보낸 완벽한 하루 — 꼭 걸어봐야 할 인기 명소 ${spotCount}선`,
      subtitle: `${spotTitlePreview}까지, 실시간 웹 검색으로 찾아낸 ${withJosa(placeName, '의/의').replace('의/의', '의')} 가장 사랑받는 풍경을 따라 걸은 감성 여행 기록`,
      author: 'GoodPlace 여행 에디터',
      date: formatTodayKorean(),
      readingTime: `약 ${readingMinutes}분 소요`,
      spotCount,
      destinationUrl: destination.url,
      coordinates: destination.coordinates,
      prologue: {
        heading: `프롤로그: ${withJosa(placeName, '으로/로')} 떠난 설레는 여정`,
        paragraphs: [
          `일상에서 잠시 벗어나 새로운 공기를 마시고 싶을 때, 가장 먼저 떠오르는 이름 중 하나가 바로 ${placeName}입니다. 이번 여행에서는 대중적으로 가장 사랑받는 핵심 명소 ${spotCount}곳을 엄선해 아침부터 저녁까지 천천히 걸으며 현장의 생생한 분위기를 기록해 보았습니다.`,
          destIntroFact
        ],
        facts: [
          {
            label: '여행지',
            value: destination.enTitle ? `${placeName} (${destination.enTitle})` : placeName
          },
          {
            label: '추천 동선',
            value: `핵심 인기 명소 ${spotCount}곳 · 당일/1박2일 코스`
          },
          {
            label: '좌표 정보',
            value: destination.coordinates
              ? `위도 ${destination.coordinates.lat.toFixed(3)}, 경도 ${destination.coordinates.lon.toFixed(3)}`
              : '실시간 웹 검색 기반 위치 연동'
          }
        ]
      },
      chapters,
      galleryPhotos: curatedMedia.galleryPhotos || [],
      epilogue: {
        heading: `에필로그: ${withJosa(placeName, '을/를')} 떠나며 남기는 기록`,
        text: `${chapters[0]?.title || placeName}의 설레는 첫인상부터 ${chapters[chapters.length - 1]?.title || placeName}의 깊은 여운까지, ${placeName}에서 마주한 ${spotCount}개의 장면은 오래도록 기억에 남을 만큼 선명했습니다. 다가오는 휴일, 가벼운 마음으로 짐을 꾸려 ${withJosa(placeName, '으로/로')} 떠나보시는 건 어떨까요? 아래 요약표를 참고해 나만의 여행 코스를 완성해 보세요.`
      }
    };
  }

  GoodPlace.BlogGenerator = {
    generateBlogPost,
    withJosa
  };
})(window);
