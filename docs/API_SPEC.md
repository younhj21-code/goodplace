# 공개 웹·이미지 검색 API 명세 (`API_SPEC.md`)

GoodPlace는 클라이언트 측 HTML/CSS/JS만으로 즉시 동작할 수 있도록 **CORS(`origin=*`)를 공식 지원하는 키리스 공개 MediaWiki Action API**를 사용합니다.

## 1. 엔드포인트 목록

| 용도 | 엔드포인트 | CORS 파라미터 |
| :--- | :--- | :--- |
| 한국어 여행지·명소 검색 및 인기도 조회 | `https://ko.wikipedia.org/w/api.php` | `format=json&origin=*` |
| 영문 보완 검색 (해외 중소도시 폴백) | `https://en.wikipedia.org/w/api.php` | `format=json&origin=*` |
| 고화질 여행 사진 검색 및 라이선스 조회 | `https://commons.wikimedia.org/w/api.php` | `format=json&origin=*` |

## 2. 주요 API 호출 패턴

### 2.1 여행지 기본 정보 및 영문명/좌표 해석
```text
GET https://ko.wikipedia.org/w/api.php
  ?action=query
  &titles={검색어}
  &redirects=1
  &prop=extracts|pageimages|coordinates|info|langlinks
  &inprop=url
  &exintro=1
  &explaintext=1
  &pithumbsize=1400
  &lllang=en
  &format=json
  &origin=*
```

### 2.2 관광 섹션 링크 추출
1. 섹션 목록 조회: `action=parse&page={정규제목}&prop=sections`
2. `관광|명소|볼거리|문화재|유적|여행` 패턴과 일치하는 섹션 인덱스 탐색
3. 섹션 내부 링크 조회: `action=parse&page={정규제목}&section={인덱스}&prop=links`

### 2.3 대중 인기순 랭킹용 일괄 상세 조회
```text
GET https://ko.wikipedia.org/w/api.php
  ?action=query
  &titles={후보1|후보2|...}
  &redirects=1
  &prop=extracts|pageimages|coordinates|info|pageviews|langlinks
  &inprop=url
  &exintro=1
  &explaintext=1
  &exchars=700
  &pithumbsize=1200
  &pvipdays=30
  &lllimit=50
  &format=json
  &origin=*
```

### 2.4 Wikimedia Commons 고화질 사진 검색
```text
GET https://commons.wikimedia.org/w/api.php
  ?action=query
  &generator=search
  &gsrnamespace=6
  &gsrsearch={명소명 또는 영문명} filetype:bitmap
  &gsrlimit=10
  &prop=imageinfo
  &iiprop=url|size|mime|extmetadata
  &iiurlwidth=1200
  &format=json
  &origin=*
```

## 3. 장애 및 부족 데이터 폴백 전략
- **후보 부족 시**: 한국어 검색 결과가 5곳 미만이면 좌표 기반 `geosearch` 반경을 확장(10km → 20km)하고, 필요 시 영문 Wikipedia 검색 결과를 보조 병합합니다.
- **사진 부족 시**: 명소 고유 사진 → 명소 영문명 Commons 검색 → 여행지 대표 사진 풀(Pool) 순으로 3단계 폴백을 적용합니다.
- **이미지 로드 실패(`onerror`) 시**: 미리 확보한 대체 사진 URL 리스트로 자동 전환하며, 최후 폴백으로 SVG 그라데이션 플레이스홀더를 표시합니다.
