# GoodPlace — 실시간 웹 검색 기반 여행지 추천 블로그

> 여행지를 입력하면 **실시간 웹 검색**으로 대중적인 인기 명소 5곳과 현지 사진을 찾아, 마치 직접 여행을 다녀온 것처럼 감성적인 여행 블로그 페이지를 만들어 주는 순수 **HTML · CSS · JavaScript** 웹 애플리케이션입니다.

---

## 주요 기능

1. **여행지 검색 랜딩 페이지**
   - 원하는 국내·해외 여행지를 입력하거나 인기 추천 칩(제주도, 부산, 경주, 여수, 강릉, 교토, 파리, 방콕 등)을 클릭해 즉시 탐색할 수 있습니다.
   - 최근 검색 기록과 URL 쿼리(`?place=경주`) 공유를 지원합니다.
2. **실시간 웹 검색 및 인기 명소 5곳 자동 선별**
   - 별도의 API 키 없이 브라우저에서 직접 호출 가능한 공개 웹 API(한국어/영어 Wikipedia Action API, 관광 섹션 링크, 지리 좌표 기반 GeoSearch, 최근 30일 페이지뷰 인기도 지표)를 조합해 대중적으로 인기 있는 명소 5곳을 선별합니다.
   - 행정구역·학교·교통시설·인물 등 관광과 무관한 문서를 자동 필터링합니다.
3. **여행지 맞춤 실시간 웹 사진 검색**
   - Wikipedia `pageimages` 및 Wikimedia Commons API를 통해 여행지와 5개 명소에 실제로 어울리는 고화질 사진을 실시간으로 가져옵니다.
   - 지도·로고·아이콘·SVG 등 비사진 이미지를 자동 제외하고, 사진 확대 라이트박스(Lightbox)와 출처(저작자/라이선스) 표시를 제공합니다.
4. **1인칭 감성 여행 블로그 에디토리얼 생성**
   - 선별된 5곳을 오전~저녁 여행 동선(Course 01~05)으로 엮어 프롤로그, 현장 묘사, 검색 기반 핵심 스토리, 여행자 팁, 갤러리, 에필로그 및 일정 요약표로 구성된 매거진형 블로그 페이지를 렌더링합니다.
   - 블로그 스크랩(북마크), 링크 복사, 인쇄/PDF 저장 기능을 지원합니다.

---

## 프로젝트 폴더 구조

```text
goodplace/
├── index.html                                  # 메인 랜딩 및 여행 블로그 뷰어
├── css/
│   ├── style.css                               # 디자인 토큰, 랜딩, 검색창, 네비게이션, 반응형
│   └── blog.css                                # 매거진형 블로그 본문, 코스 타임라인, 갤러리, 라이트박스, 인쇄
├── js/
│   ├── config.js                               # API 설정, 추천 여행지, 필터링/테마 사전
│   ├── webSearchService.js                     # 실시간 웹 검색 및 인기 명소 5곳 랭킹 엔진
│   ├── imageSearchService.js                   # 실시간 웹 사진 검색 및 품질 필터링 엔진
│   ├── blogGenerator.js                        # 1인칭 감성 여행 블로그 포스트 조립 엔진
│   ├── uiRenderer.js                           # 랜딩/로딩/블로그/라이트박스/스크랩 DOM 렌더러
│   └── app.js                                  # 앱 초기화, 이벤트 처리, URL 라우팅 컨트롤러
├── docs/
│   ├── ARCHITECTURE.md                         # 시스템 아키텍처 및 데이터 흐름 명세
│   ├── API_SPEC.md                             # 키리스 웹/이미지 검색 API 연동 규격
│   └── BLOG_CONTENT_GUIDE.md                   # 여행 블로그 콘텐츠 구성 및 큐레이션 가이드
├── .agents/
│   ├── rules/
│   │   └── project-guidelines.md               # 프로젝트 전용 에이전트 코딩/운영 규칙
│   └── skills/
│       ├── travel-research/                    # 인기 여행 명소 5곳 리서치 스킬
│       ├── travel-image-curator/               # 여행지 맞춤 웹 사진 큐레이션 스킬
│       └── travel-blog-writer/                 # 감성 여행 블로그 작성 및 렌더링 스킬
├── AGENTS.md                                   # AI 에이전트 프로젝트 컨텍스트 안내서
└── README.md                                   # 프로젝트 개요 및 실행 안내
```

---

## 실행 방법

순수 정적 HTML/CSS/JS로 구성되어 있어 별도의 빌드 과정이 필요 없습니다.

### 방법 1: 로컬 웹 서버로 실행 (권장)
PowerShell에서 프로젝트 루트 폴더로 이동한 뒤 Python 기본 HTTP 서버를 실행합니다.

```powershell
python -m http.server 8080
```

브라우저에서 `http://localhost:8080` 으로 접속합니다.

### 방법 2: HTML 파일 직접 열기
프로젝트 루트의 `index.html` 파일을 Chrome, Edge 등 모던 브라우저에서 직접 열어도 동작합니다. (인터넷 연결 필요)

---

## 문서 및 스킬 가이드

- 시스템 구조: `docs/ARCHITECTURE.md`
- 웹/이미지 검색 API 명세: `docs/API_SPEC.md`
- 블로그 편집 가이드: `docs/BLOG_CONTENT_GUIDE.md`
- 에이전트 스킬 목록:
  - `.agents/skills/travel-research/SKILL.md`
  - `.agents/skills/travel-image-curator/SKILL.md`
  - `.agents/skills/travel-blog-writer/SKILL.md`
