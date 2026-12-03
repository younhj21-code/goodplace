# GoodPlace 시스템 아키텍처 (`ARCHITECTURE.md`)

## 1. 전체 개요
GoodPlace는 백엔드 서버나 유료 API 키 없이 **클라이언트 브라우저에서 실시간 웹 검색과 이미지 검색을 수행**하여, 사용자가 입력한 여행지의 대중 인기 명소 5곳을 매거진형 여행 블로그로 동적 생성하는 순수 정적 웹 애플리케이션입니다.

## 2. 데이터 처리 파이프라인

```mermaid
flowchart TD
    A["사용자 여행지 입력 (index.html)"] --> B["App Controller (js/app.js)"]
    B --> C["1단계: 여행지 정규화 및 좌표 조회\n(webSearchService.resolveDestination)"]
    C --> D["2단계: 다중 채널 인기 명소 탐색\n(키워드 검색 + 관광 섹션 링크 + GeoSearch)"]
    D --> E["3단계: 비관광 필터링 및 인기순 Top 5 랭킹\n(최근 30일 페이지뷰 + 언어판 수 + 관광 가중치)"]
    E --> F["4단계: 여행지/명소별 실시간 웹 사진 검색\n(imageSearchService: Wikipedia + Wikimedia Commons)"]
    F --> G["5단계: 1인칭 감성 여행 블로그 조립\n(blogGenerator: 프롤로그 + 5개 챕터 + 갤러리 + 에필로그)"]
    G --> H["6단계: DOM 렌더링 및 인터랙션 활성화\n(uiRenderer: 코스 네비게이션, 라이트박스, 스크랩, 인쇄)"]
```

## 3. 모듈별 책임 명세

| 파일 경로 | 네임스페이스 | 핵심 책임 |
| :--- | :--- | :--- |
| `js/config.js` | `GoodPlace.Config` | API 엔드포인트, 인기 추천 여행지 목록, 비관광 제외 정규식, 테마 사전, 하루 여행 시간표 정의 |
| `js/webSearchService.js` | `GoodPlace.WebSearch` | 여행지 기본 정보/영문명/좌표 확인, 다중 웹 검색 및 관광 섹션 파싱, 인기도 점수 계산 후 Top 5 반환 |
| `js/imageSearchService.js` | `GoodPlace.ImageSearch` | Wikipedia 대표 사진 검증, Wikimedia Commons 실시간 사진 검색, 비사진(SVG/지도/로고) 필터링, 다중 폴백 관리 |
| `js/blogGenerator.js` | `GoodPlace.BlogGenerator` | 5개 명소의 테마 자동 분류, 시간대별 코스 배정, 1인칭 여행기 본문·인용구·팁·에필로그 데이터 모델 생성 |
| `js/uiRenderer.js` | `GoodPlace.UI` | 랜딩 화면, 4단계 진행률 로더, 매거진형 블로그 HTML 렌더링, 라이트박스, 스크랩 모달, 토스트 알림 |
| `js/app.js` | `GoodPlace.App` | DOM 이벤트 바인딩, URL 쿼리(`?place=`) 동기화, `localStorage` 히스토리/스크랩 상태 관리 |

## 4. 클라이언트 상태 관리 (`localStorage`)
- `goodplace_recent_searches`: 최근 검색한 여행지 최대 8건 저장
- `goodplace_saved_blogs`: 사용자가 스크랩한 여행 블로그 요약/링크 저장
