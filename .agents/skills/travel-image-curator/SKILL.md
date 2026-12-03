---
name: travel-image-curator
description: >-
  Use this skill when fetching, filtering, and curating authentic travel photos
  from web search APIs (Wikipedia pageimages and Wikimedia Commons) for a
  destination and its 5 attractions, or when updating js/imageSearchService.js.
---

# Travel Image Curator Skill (여행지 맞춤 웹 사진 큐레이션)

이 스킬은 입력된 여행지와 선별된 인기 명소 5곳에 실제로 어울리는 고화질 웹 사진을 검색하고, 비사진 이미지를 걸러내어 안정적으로 표시하는 절차를 정의합니다.

## 핵심 절차

1. **1차 소스 확보 (Wikipedia `pageimages`)**
   - 각 명소와 여행지의 대표 이미지(`pithumbsize=1200`)를 수집하고 품질 체크리스트를 통과하는지 검사한다.
2. **2차 소스 확장 (Wikimedia Commons 실시간 이미지 검색)**
   - 각 명소의 한국어 제목과 영문 제목(`enTitle`)으로 `commons.wikimedia.org/w/api.php` (`gsrnamespace=6`, `filetype:bitmap`)를 검색해 고화질 현장 사진과 저작자/라이선스 메타데이터를 확보한다.
   - 여행지 전체에 대한 갤러리용 사진 풀(Pool)도 별도로 검색한다.
3. **비사진 필터링 적용**
   - [image-quality-checklist.md](./references/image-quality-checklist.md)에 따라 지도, 국기, 로고, 휘장, SVG, 저해상도 이미지를 제외한다.
4. **다단계 폴백 구성**
   - 명소별 `photos[]` 배열에 최대 3장의 검증된 이미지를 저장하고, 이미지가 없는 경우 상위 여행지 사진 풀에서 중복되지 않는 사진을 배정한다.
   - `<img>` 렌더링 시 `onerror` 핸들러로 대체 URL 전환 및 최종 SVG 폴백을 보장한다.

## 관련 코드
- [js/imageSearchService.js](../../../js/imageSearchService.js)
