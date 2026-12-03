/**
 * GoodPlace 전역 설정 및 도메인 사전 모듈 (js/config.js)
 * - 키리스 공개 웹/이미지 검색 API 엔드포인트
 * - 인기 추천 여행지 목록 및 에디터 큐레이션 카드
 * - 비관광 문서 필터링 규칙 및 여행 테마 분류 사전
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});

  GoodPlace.Config = {
    API: {
      KO_WIKI: 'https://ko.wikipedia.org/w/api.php',
      EN_WIKI: 'https://en.wikipedia.org/w/api.php',
      COMMONS: 'https://commons.wikimedia.org/w/api.php'
    },

    STORAGE_KEYS: {
      RECENT_SEARCHES: 'goodplace_recent_searches_v1',
      SAVED_BLOGS: 'goodplace_saved_blogs_v1'
    },

    /** 랜딩 페이지 인기 여행지 빠른 선택 칩 */
    POPULAR_CHIPS: [
      '제주도',
      '경주',
      '부산',
      '여수',
      '강릉',
      '전주',
      '교토',
      '파리',
      '방콕',
      '로마'
    ],

    /** 랜딩 페이지 추천 여행지 카드 (이미지는 로드 시 실시간 웹 검색으로 자동 채움) */
    FEATURED_DESTINATIONS: [
      {
        place: '제주도',
        tag: '자연 · 힐링',
        summary: '에메랄드빛 바다와 오름, 화산섬의 절경이 어우러진 대한민국 대표 힐링 여행지',
        imageQuery: 'Jeju Island Seongsan'
      },
      {
        place: '경주',
        tag: '역사 · 야경',
        summary: '천년 신라의 숨결이 살아 숨 쉬는 야외 박물관이자 고즈넉한 야경 명소',
        imageQuery: 'Gyeongju Bulguksa'
      },
      {
        place: '부산',
        tag: '바다 · 도심',
        summary: '탁 트인 해변과 활기찬 항구, 감각적인 야경이 어우러진 매력적인 해양 도시',
        imageQuery: 'Busan Haeundae Gwangan'
      },
      {
        place: '여수',
        tag: '낭만 · 남해',
        summary: '잔잔한 다도해 풍경과 밤바다의 낭만이 여행자의 발걸음을 붙잡는 남해안 도시',
        imageQuery: 'Yeosu'
      },
      {
        place: '교토',
        tag: '고도 · 감성',
        summary: '고풍스러운 사찰과 대나무 숲, 전통 거리가 사계절 아름답게 펼쳐지는 일본의 고도',
        imageQuery: 'Kyoto Kiyomizu temple'
      },
      {
        place: '파리',
        tag: '예술 · 낭만',
        summary: '세느강을 따라 세계적인 미술관과 랜드마크, 노천카페가 이어지는 예술의 도시',
        imageQuery: 'Paris Eiffel Tower Seine'
      }
    ],

    /** 5개 인기 명소 하루 여행 타임라인 슬롯 */
    COURSE_SLOTS: [
      {
        order: 1,
        time: '오전 09:30',
        stay: '약 1시간 30분',
        mood: '여행의 설레는 첫 발걸음',
        timeContext: '상쾌한 아침 햇살 속에서 하루 일정을 기분 좋게 열기 좋은 첫 번째 코스입니다.'
      },
      {
        order: 2,
        time: '오전 11:30',
        stay: '약 1시간 30분',
        mood: '놓칠 수 없는 핵심 하이라이트',
        timeContext: '여행지의 정체성을 가장 선명하게 마주할 수 있는 오전의 하이라이트 구간입니다.'
      },
      {
        order: 3,
        time: '오후 14:00',
        stay: '약 1시간 20분',
        mood: '여유롭게 거니는 오후의 풍경',
        timeContext: '점심 식사 후 한 템포 쉬어가듯 천천히 걸으며 풍경을 음미하기 좋은 시간대입니다.'
      },
      {
        order: 4,
        time: '오후 16:30',
        stay: '약 1시간 30분',
        mood: '황금빛 노을이 스며드는 시간',
        timeContext: '빛이 부드럽게 기울며 사진이 가장 아름답게 담기는 오후 늦은 시간대에 방문해 보았습니다.'
      },
      {
        order: 5,
        time: '저녁 19:00',
        stay: '약 1시간 30분',
        mood: '깊은 여운이 남는 여행의 피날레',
        timeContext: '하루의 여정을 차분히 정리하며 여행지의 밤 분위기를 만끽할 수 있는 마지막 코스입니다.'
      }
    ],

    /** 관광 명소 긍정 신호 정규식 */
    POSITIVE_TOURISM_REGEX:
      /(관광지|관광명소|명소|유적|유네스코|세계유산|국립공원|도립공원|해수욕장|해변|폭포|오름|산$|봉$|섬$|공원|수목원|정원|동물원|식물원|아쿠아리움|궁$|궁전|성$|성곽|성당|사찰|사$|절$|암$|신사|사원|탑$|타워|전망대|박물관|미술관|기념관|과학관|광장|거리|마을|한옥|시장|다리|대교|동굴|호수|저수지|계곡|항구|포구|등대|테마파크|놀이공원|온천|케이블카|스카이워크|랜드마크|문화재|보물|국보|사적|명승|요새|운하|오페라|극장|야경|트레킹|둘레길|해안|절벽|바위|분수|palace|museum|park|temple|tower|beach|island|castle|cathedral|square|bridge|mountain|garden|shrine|monument|waterfall|landmark|market|village)/i,

    /** 비관광 문서 제외 정규식 (제목 기준) */
    EXCLUDE_TITLE_REGEX:
      /(초등학교|중학교|고등학교|대학교|대학원|유치원|학원|경찰서|소방서|우체국|보건소|병원|법원|교도소|군청|시청|구청|도청|행정복지센터|주민센터|고속도로|국도|지방도|나들목|분기점|휴게소|터미널|호선|철도|기차역|지하철역|버스|항공|선거|총선|지방선거|국회의원|대통령|전투|전쟁|사건|사고|참사|조약|법률|조례|목록|분류:|동음이의|둘러보기|의 역사|의 지리|의 행정|의 교통|의 정치|의 경제|의 기후|의 인구|의 문화|축구단|야구단|농구단|배구단|방송국|신문사|텔레비전|드라마|음반|싱글|노래|영화|소설|만화|기업|주식회사|은행|대학교 병원)/i,

    /** 비관광 문서 제외 정규식 (본문 첫 문단 기준 — 국내/해외 인물·행정·교통·미디어 배제) */
    EXCLUDE_EXTRACT_REGEX:
      /(대한민국의 (정치인|배우|가수|축구 선수|야구 선수|기업인|소설가|시인|언론인|법조인|군인|공무원)|프랑스의 (국왕|황제|정치인|화가|작가|건축가|철학자|장군)|일본의 (정치인|배우|가수|장군|천황|작가)|미국의 (대통령|정치인|배우|가수|기업인|작가)|(국왕|황제|왕비|여왕|대통령|총리|정치가|정치인|군인|장군|화가|조각가|건축가|작곡가|음악가|철학자|과학자|소설가|시인|극작가|배우|가수|교황)(이다|였다|으로서|로)|태어났다|사망했다|재위|동음이의어|대한민국의 선거구|대한민국의 국회의원|대한민국의 행정구역|법정동이다|행정동이다|대한민국의 읍|대한민국의 면|대한민국의 리|대한민국의 고속도로|대한민국의 일반 국도|대한민국의 철도역|도시철도 역|전철역이다|공립 초등학교|공립 중학교|공립 고등학교|사립 대학교|국립 대학교|대한민국의 드라마|대한민국의 영화|텔레비전 프로그램|정규 음반|미니 음반|대한민국의 기업|프로 축구단|프로 야구단)/i,

    /** 실제 여행 사진이 아닌 파일명(지도/로고/국기/아이콘 등) 배제 패턴 — 호스트명이 아닌 파일명에만 적용 */
    BAD_IMAGE_REGEX:
      /(^|[^a-z])(flag|coat[_ -]?of[_ -]?arms|emblem|seal|logo|symbol|icon|locator|location[_ -]?map|district[_ -]?map|administrative|blank[_ -]?map|diagram|chart|graph|signature|stamp|blueprint|outline|commons-logo|wikipedia-logo|portrait|headshot)([^a-z]|$)|(map\.(png|jpg|jpeg)$)|(지도|문장|휘장|행정구역|노선도|계통도|심볼|로고)/i,

    /** 명소 테마 자동 분류 사전 */
    THEME_RULES: [
      {
        id: 'landmark',
        label: '도시 랜드마크',
        pattern: /(에펠탑|서울타워|부산타워|도쿄타워|타워|전망대|대교|케이블카|스카이워크|테마파크|랜드마크|tower|bridge|observatory|landmark|monument)/i,
        opening: '이 도시를 상징하는 대표 랜드마크를 실제로 마주하니 사진으로만 보던 것보다 훨씬 웅장했습니다.',
        tip: '주변 전경이 탁 트여 있어 어느 각도에서 찍어도 멋진 인생샷을 남기기 좋은 대표 포토 스팟입니다.'
      },
      {
        id: 'heritage',
        label: '역사 · 문화유산',
        pattern: /(궁|궁전|성곽|사찰|사$|절$|암$|유적|유네스코|세계유산|국보|보물|사적|한옥|성당|신사|사원|왕릉|고분|석탑|다보탑|석가탑|첨성대|석굴암|불국사|palace|temple|shrine|cathedral|castle|heritage|ruins)/i,
        opening: '오랜 세월을 견뎌온 건축물과 고즈넉한 풍경 앞에 서니 자연스레 발걸음이 느려졌습니다.',
        tip: '입구 안내판이나 오디오 가이드를 함께 참고하면 장소에 담긴 역사적 배경이 훨씬 생생하게 다가옵니다.'
      },
      {
        id: 'sea',
        label: '바다 · 힐링',
        pattern: /(해수욕장|해변|바다|항구|포구|등대|해안|다도해|부두|beach|ocean|sea|harbor|bay)/i,
        opening: '시원한 바닷바람이 볼을 스치는 순간, 여행을 떠나왔다는 실감이 단번에 밀려왔습니다.',
        tip: '햇빛이 수면에 반짝이는 시간대에 해안 산책로를 따라 천천히 걸으며 파도 소리를 감상해 보세요.'
      },
      {
        id: 'nature',
        label: '자연 · 절경',
        pattern: /(산|봉|오름|폭포|계곡|호수|동굴|국립공원|수목원|정원|숲|공원|절벽|바위|트레킹|mountain|park|waterfall|forest|garden|lake|cave|nature)/i,
        opening: '도심의 소음이 사라지고 푸른 자연이 시야를 가득 채우자 마음까지 한결 가벼워졌습니다.',
        tip: '편안한 운동화와 가벼운 겉옷을 챙기면 전망 포인트까지 훨씬 여유롭게 둘러볼 수 있습니다.'
      },
      {
        id: 'art',
        label: '예술 · 전시',
        pattern: /(박물관|미술관|기념관|전시|갤러리|오페라|극장|문화예술|예술|museum|gallery|art|opera|theater)/i,
        opening: '이 지역의 문화와 예술적 감각을 한 공간에서 깊이 들여다볼 수 있어 무척 흥미로웠습니다.',
        tip: '방문 전 휴관일과 온라인 사전 예약 여부를 미리 확인하면 대기 없이 쾌적하게 관람할 수 있습니다.'
      },
      {
        id: 'street',
        label: '로컬 · 거리·시장',
        pattern: /(시장|거리|마을|광장|골목|야시장|카페|상점|market|street|village|square|plaza|alley)/i,
        opening: '현지 사람들의 활기찬 일상과 아기자기한 볼거리가 어우러져 걷는 내내 눈이 즐거웠습니다.',
        tip: '골목 곳곳의 로컬 간식이나 기념품 숍을 천천히 구경하며 현지만의 분위기를 느껴보세요.'
      }
    ]
  };
})(window);
