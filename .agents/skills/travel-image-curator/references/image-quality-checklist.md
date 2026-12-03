# 여행 사진 품질 체크리스트 (`image-quality-checklist.md`)

## 1. 허용 포맷
- MIME 타입 또는 확장자가 `image/jpeg`, `image/png`, `image/webp` 인 비트맵 사진만 허용한다.
- `.svg`, `.pdf`, `.gif`, `.ogv`, `.webm`, `.tif` 등 벡터/문서/영상 포맷은 제외한다.

## 2. 금지 파일명 패턴 (비사진 배제)
파일명 또는 URL에 아래 패턴이 포함되면 실제 여행 사진이 아니므로 제외한다.
- `map`, `locator`, `location`, `district`, `flag`, `coat_of_arms`, `emblem`, `seal`, `logo`, `symbol`, `icon`, `diagram`, `chart`, `blank`, `signature`, `stamp`, `plan`, `blueprint`, `portrait`, `headshot`, `지도`, `문장`, `휘장`, `행정구역`, `노선도`

## 3. 해상도 및 비율 기준
- 최소 너비: `400px` 이상 (요청 썸네일 기준 `1200px` 권장)
- 가로/세로 비율(`width / height`): `0.65` 이상 `2.6` 이하 (지나치게 길거나 좁은 배너/세로 스트립 제외)

## 4. 저작권 및 출처 표시
- Wikimedia Commons `extmetadata`에서 `Artist`와 `LicenseShortName`을 추출해 사진 캡션 및 라이트박스에 깔끔하게 표기한다.
