---
name: travel-research
description: >-
  Use this skill when researching a travel destination to discover and rank the
  top 5 most popular public tourist attractions via live web search, or when
  maintaining and improving the destination search and ranking pipeline in
  js/webSearchService.js.
---

# Travel Research Skill (여행지 인기 명소 5곳 리서치)

이 스킬은 사용자가 입력한 여행지에 대해 대중적으로 인기가 높은 대표 명소 5곳을 실시간 웹 검색으로 탐색·필터링·랭킹하는 표준 절차를 정의합니다.

## 핵심 절차

1. **여행지 정규화 (`resolveDestination`)**
   - 입력된 여행지 키워드(예: `제주도`, `부산`, `경주`, `파리`)를 한국어 Wikipedia API로 조회하여 정규 제목, 영문 제목(`langlinks`), 요약문, 좌표(`coordinates`), 대표 이미지를 확보한다.
2. **다중 채널 후보 수집**
   - **관광 섹션 파싱**: 여행지 문서 내 `관광`, `명소`, `볼거리`, `문화재` 섹션의 내부 링크를 우선 수집한다.
   - **키워드 웹 검색**: `"{여행지}" 관광지 OR 명소 OR 해수욕장 OR 공원`, `"{여행지}" 여행 OR 랜드마크 OR 박물관 OR 사찰` 등 다중 검색 쿼리를 병렬 실행한다.
   - **지리 반경 탐색**: 확보된 좌표를 중심으로 `geosearch`를 수행해 인근 주요 명소를 보강한다.
3. **비관광 문서 필터링 및 인기도 스코어링**
   - 상세 기준은 [ranking-criteria.md](./references/ranking-criteria.md)를 참고한다.
   - 행정구역, 학교, 일반 도로/역, 인물, 사건, 목록 문서를 제외하고 최근 30일 조회수(`pageviews`), 언어판 수, 관광 키워드 적합도를 종합해 상위 5곳을 확정한다.
4. **결과 검증**
   - 반환된 명소가 정확히 5곳(최소 1곳 이상)인지, 중복 항목이 없는지, 각 항목에 제목·요약·URL·테마 분류용 텍스트가 포함되었는지 확인한다.

## 관련 코드
- [js/webSearchService.js](../../../js/webSearchService.js)
- [js/config.js](../../../js/config.js)
