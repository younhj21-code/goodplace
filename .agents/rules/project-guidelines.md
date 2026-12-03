# GoodPlace 프로젝트 에이전트 가이드라인

## 1. 기술 스택 제한
- 프론트엔드는 반드시 순수 **HTML5, CSS3, Vanilla JavaScript(ES6+)**만 사용한다.
- 외부 JS 프레임워크(React, Vue, jQuery 등)나 번들러를 추가하지 않는다.
- CSS 커스텀 프로퍼티(`--gp-*`)를 중심으로 일관된 매거진형 디자인 토큰을 유지한다.

## 2. 스크립트 모듈 구조
- `index.html`에서 직접 열었을 때도 CORS/모듈 오류가 없도록 `window.GoodPlace` 네임스페이스 기반 IIFE 모듈 패턴을 유지한다.
- 스크립트 로드 순서:
  1. `js/config.js`
  2. `js/webSearchService.js`
  3. `js/imageSearchService.js`
  4. `js/blogGenerator.js`
  5. `js/uiRenderer.js`
  6. `js/app.js`

## 3. 보안 및 데이터 품질
- DOM 삽입 시 사용자 입력이나 외부 검색 문자열은 반드시 `escapeHtml()`로 이스케이프하여 XSS를 방지한다.
- 민감한 API 키나 토큰을 소스 코드에 저장하지 않는다.
- 외부 이미지 URL은 반드시 HTTPS 프로토콜 및 사진 품질 필터(SVG/지도/아이콘 제외)를 거친다.

## 4. 검증 기준
- UI 또는 로직 수정 후 로컬 HTTP 서버로 페이지를 띄워 실제 여행지(예: 경주, 제주도, 파리)를 검색하고, 5개 명소와 실제 사진이 깨짐 없이 출력되는지 브라우저에서 직접 확인한다.
