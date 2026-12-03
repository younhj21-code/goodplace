---
name: travel-blog-writer
description: >-
  Use this skill when transforming 5 researched travel attractions and curated
  photos into a vivid first-person Korean travelogue blog post and rendering
  the magazine-style UI in js/blogGenerator.js and js/uiRenderer.js.
---

# Travel Blog Writer Skill (1인칭 감성 여행 블로그 작성)

이 스킬은 실시간 웹 검색으로 확보한 여행지 요약, 인기 명소 5곳, 현장 사진들을 조합해 **마치 직접 여행을 다녀온 것처럼 생생한 블로그 페이지**를 생성하고 출력하는 절차를 정의합니다.

## 핵심 절차

1. **명소 테마 분류 및 하루 코스 배정**
   - 각 명소의 제목과 설명에서 테마(`바다·힐링`, `자연·풍경`, `역사·문화유산`, `예술·전시`, `도시 랜드마크`, `미식·로컬거리`)를 자동 판별한다.
   - 5곳을 오전 09:30부터 저녁 19:00까지의 자연스러운 하루 동선(Course 01~05)으로 배치한다.
2. **에디토리얼 블로그 본문 생성**
   - [storytelling-template.md](./references/storytelling-template.md) 구조에 맞춰 제목, 부제, 프롤로그, 5개 챕터(현장 도착 묘사 + 검색 기반 핵심 스토리 + 직접 다녀온 듯한 감상 및 팁), 에필로그를 생성한다.
   - 모든 외부 문자열은 XSS 방지를 위해 렌더링 단계에서 철저히 이스케이프한다.
3. **매거진형 웹 UI 렌더링**
   - 히어로 커버, 클릭 가능한 코스 타임라인, 챕터별 대형 사진 및 서브 스냅, 전체 사진 갤러리(라이트박스 확대 지원), 5대 명소 일정 요약표, 스크랩·공유·인쇄 기능을 출력한다.
4. **브라우저 검증**
   - 생성된 블로그 페이지에서 5개 챕터 모두 정상 출력되는지, 모든 이미지가 깨지지 않고 로드되는지, 모바일/데스크톱 레이아웃이 무너지지 않는지 점검한다.

## 관련 코드
- [js/blogGenerator.js](../../../js/blogGenerator.js)
- [js/uiRenderer.js](../../../js/uiRenderer.js)
- [css/blog.css](../../../css/blog.css)
