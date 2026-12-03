# GoodPlace Agent Context (`AGENTS.md`)

이 문서는 AI 에이전트가 **GoodPlace 여행지 추천 웹 블로그** 프로젝트를 이해하고 확장·유지보수할 때 참고하는 핵심 컨텍스트입니다.

## 프로젝트 목표
- 외부 프레임워크나 빌드 도구 없이 **순수 HTML, CSS, JavaScript**만으로 동작하는 대중형 여행지 추천 웹 블로그를 제공합니다.
- 사용자가 입력한 여행지에 대해 **실시간 웹 검색**으로 인기 명소 5곳과 현지 사진을 수집하고, **직접 여행을 다녀온 듯한 1인칭 블로그 포스트** 형태로 렌더링합니다.

## 기술 원칙
1. **Zero-Build Vanilla Stack**: React/Vue/Webpack 등 프레임워크를 도입하지 않으며, 브라우저에서 바로 열리는 HTML/CSS/JS 구조를 유지합니다. (`file://` 호환을 위해 `window.GoodPlace` 네임스페이스 기반 스크립트 로딩 사용)
2. **Keyless Public Web APIs**: 클라이언트 코드에 API 키를 하드코딩하지 않습니다. CORS(`origin=*`)를 지원하는 공개 Wikipedia / Wikimedia Commons API를 활용합니다.
3. **한국어 우선 경험**: UI, 블로그 본문, 주석, 문서 모두 자연스러운 한국어를 기본으로 작성합니다.
4. **에러 복원력**: 검색 결과가 적거나 특정 이미지 로드에 실패하더라도 다단계 폴백(영문 위키 검색, 상위 지역 사진 대체, `onerror` 교체)으로 빈 화면이나 깨진 이미지가 노출되지 않게 보장합니다.

## 등록된 프로젝트 스킬 (`.agents/skills/`)
- `travel-research`: 여행지 후보 수집, 비관광 문서 필터링, 인기도 기반 Top 5 명소 선별
- `travel-image-curator`: 명소별/여행지별 고화질 실제 사진 탐색, 비사진(지도/로고/SVG) 배제 및 출처 관리
- `travel-blog-writer`: 5개 명소를 하루 코스 기반 1인칭 여행기 에디토리얼로 구성 및 HTML 렌더링
