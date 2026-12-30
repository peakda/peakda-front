# Peakda 백엔드 API 요청 사항

> **작성일**: 2026-08-10 · **회신 반영**: 2026-08-18 · **기준 스펙**: PEAKDA API v1 (Develop: `https://api-dev.peakda.com`)
>
> 이 문서는 **백엔드 조치가 필요한 것만** 담습니다. 프론트 진행 상황이나 임시 처리 경위는 [API_CHANGE_REQUESTS.md](API_CHANGE_REQUESTS.md) 를 참고해 주세요.
>
> **필드 추가 요청은 모두 nullable 또는 기본값이 있어 기존 클라이언트를 깨지 않습니다.**

---

## ✅ 8/10 요청 13건은 모두 회신받아 종결되었습니다

PR #70~#75 로 반영해 주신 내용을 프론트에 모두 연동했습니다. 감사합니다.
아래 본문은 **요청 당시 원문**이며 기록용으로 남겨둡니다. 현재 상태는 이 절만 보시면 됩니다.

| 처리 | 항목 |
|---|---|
| 반영 완료 | 1 · 2 · 3 · 4 · 5 · 6 · 7 · 10 · 11 · 12 · 13 |
| 미반영(합의) | 8 (축제 문의처 — 디자인에 표시 영역이 없어 불필요) |
| 일부 대기 | 9 (미연동 엔드포인트 — 아래 참고) |

### 새로 확인 부탁드리는 것 3가지

**1. `categories` 를 탐색 엔드포인트에도 넣어주실 수 있을까요? (12번 후속)**

`GET /api/seasonal/blooms` 와 `GET /api/spots/preview` 에는 넣어주셨는데, 탐색 3개에는 단일 `category` 만 있습니다.

```
GET /api/explore            category → + categories?: enum[]
GET /api/explore/spots      category → + categories?: enum[]
GET /api/explore/festivals  category → + categories?: enum[]
```

필터 드로어는 꽃 복수 선택이라, 지금 탐색 화면은 **고른 것 중 첫 번째만** 보내고 있습니다. 지도는 클라이언트에서 걸러 전부 반영하는데 탐색은 하나만 반영돼, **같은 필터 UI인데 화면마다 결과가 다릅니다.** 급하지는 않습니다.

**2. 권역 `displayName` · `subtitle` 은 어디서 받나요? (5번 관련)**

회신에 "`displayName` 과 `subtitle` 도 응답하므로 프론트 하드코딩은 제거할 수 있다"고 적어주셨는데, 재생성한 스펙에서 **권역 목록을 주는 엔드포인트도 `Region` 응답 스키마도 찾지 못했습니다.** `GetSeasonalBloomsRegion` 은 요청 파라미터 enum 뿐입니다.

일단 프론트에 라벨을 그대로 두었습니다. 응답이 있다면 경로를 알려주시고, 없다면 이대로 두겠습니다.

**3. `spotId` 백필이 실제로 완료됐는지 확인 부탁드립니다 (4번 관련)**

A안으로 알려주셔서 `spotId == null` 분기와 `POST /api/spots/match` 호출을 **모두 제거**했습니다. 다만 회신에 적힌 "관리자 트리거 백필 작업" 엔드포인트가 스펙에 없어 저희 쪽에서는 확인할 방법이 없었습니다.

타입이 `Long?` 로 남아 있어, 만약 `null` 이 내려오면 프론트가 잘못된 경로로 이동합니다. **탐색·지도 응답에서 실제로 `spotId` 가 모두 채워졌는지** 확인해 주시면 감사하겠습니다.

### 9번 중 아직 대기 중인 것

| 엔드포인트 | 상태 |
|---|---|
| `GET /api/seasonal/blooms/peak` | 제거 여부 검토 결과 공유 부탁드립니다 |
| `GET /api/users/{userId}/follow-summary` | 용도 확인 결과 공유 부탁드립니다 |
| `GET /api/curations` | 큐레이션 목록 화면은 기획 확인 중입니다 |
| `POST /api/spots/records/{id}/publish` | DRAFT 흐름 확정 시 알려주세요 |
| `POST /api/devices` · `DELETE /api/devices/{token}` | 푸시 인프라 일정 잡히면 알려주세요 |

### ✅ 모바일 푸시 구현 전 확인 요청 — 회신 받음 (2026-08-20)

Capacitor 안드로이드 앱은 네이티브 FCM 토큰을 기존
`POST /api/devices`에 `platform: ANDROID`로 등록할 예정입니다. AWS 사용 여부만으로
발송 경로가 정해지지는 않아 아래 내용을 확인 부탁드렸고, 회신을 받았습니다.
회신 요약과 프론트 대응은 [CAPACITOR_PUSH_FOLLOWUP.md](CAPACITOR_PUSH_FOLLOWUP.md) 참고.
아래 본문은 요청 당시 원문이며 기록용으로 남겨둡니다.

1. 기술 문서의 `FCM or SSE` 중 모바일 백그라운드 알림은 FCM으로 확정할 수 있나요?
   FCM이면 Firebase Admin SDK에서 직접 호출하나요, 아니면 AWS SNS Mobile Push를 거치나요?
   SSE는 앱 실행 중 목록·뱃지 갱신에 병행하는 용도인지도 알려주세요.
   → **FCM 확정. Firebase Admin SDK 직접 발송.** 알림 생성 → 토큰 조회 → 발송 호출까지는 연결돼 있고 발송 어댑터만 스텁 상태(서비스 계정 키 발급 대기). SSE는 병행하지 않음 — 포그라운드 뱃지는 `GET /api/notifications/unread-count` 폴링으로 처리.
2. 저장된 디바이스 토큰을 실제 알림 이벤트가 소비하는 일정은 언제인가요?
   → Firebase 서비스 계정 키 발급 대기 중. 발급되면 공유 예정이며, **앱은 토큰 등록만 붙여두면 서버가 켜질 때 앱 변경 없이 수신 시작**.
3. FCM 토큰 갱신·만료·발송 실패 시 서버에서 기존 토큰을 비활성화하거나 삭제하나요?
   → 토큰은 유니크라 재등록 시 소유자/플랫폼이 갱신(`onNewToken`마다 그냥 POST, 멱등). 사용자당 10개 상한, 탈퇴 시 전량 삭제. 발송 실패 기반 정리(`UNREGISTERED`/`INVALID_ARGUMENT`는 즉시 삭제, 5xx는 재시도 후 유지)는 FCM 연결 시 같이 추가 예정.
4. 로그아웃 시 `DELETE /api/devices/{token}` 호출만으로 해당 기기의 수신 해제가 보장되나요?
   → 보장됨. 단 로그아웃 API보다 **먼저** 호출해야 함(인증 필요 API라 쿠키 만료 후 401). 실패해도 같은 기기에서 다음 사용자가 로그인하면 소유자가 넘어가 오배송은 없음.
5. 푸시 payload에 이동할 프런트 경로(`linkUrl`) 또는 알림 조회용 ID를 어떤 키로 내려주나요?
   → `notification: { title, body }`, `data: { notificationId, type, linkType, targetId, linkUrl }`. `type`: `TIMING`(spotId) / `FOLLOW`(userId) / `REACTION`(recordId) / `NOTICE`(관리자 지정값, 없으면 linkUrl). `linkType`이 `EXTERNAL`이면 `linkUrl`로 이동, `INTERNAL`이면 `type` + `targetId`로 앱 내 경로 조합. `GET /api/notifications` 응답과 같은 필드 세트.
   → 알림 발생 범위는 4종(개화 타이밍·팔로우·리액션·공지) 전부 구현됨 — TIMING은 매일 08시, 찜한 명소 만개 예상일이 내일~+7일이면 발송.
6. 개발·운영 환경별 Firebase 프로젝트와 Android 패키지 ID를 분리하나요?
   → 별도 회신 없음. 서비스 계정 키 발급 시 함께 확인 필요.

프론트 구현 상태: 알림 payload 규격이 확정돼 푸시 탭 시 유형별 내부 경로로 라우팅하도록 연결했다(`src/lib/utils/notificationToAlarm.ts`의 `resolvePushNotificationTarget`, `src/app/_components/PushNotificationManager.tsx`). 실제 발송은 백엔드 어댑터 활성화 후에만 검증 가능.

---

---

## 2026-09-20 요청 2건

| # | 내용 | 급한 정도 |
|---|---|---|
| 14 | 기록 `bloomStage` 에 '개화 전' 추가 (PR #104 후속) | 보통 — 프런트는 4개 버튼으로 동작 중 |
| 15 | 사진 URL이 매번 바뀌어 이미지 CDN 요금 발생 | **긴급 — 이미 이미지가 깨졌습니다** |

### 14. 기록 `bloomStage` 에도 '개화 전' 을 추가해 주실 수 있을까요 (PR #104 후속)

PR #104 로 조회축 `BloomStatus` 가 `BEFORE_SEASON` 을 포함한 5단계가 됐습니다. 프론트도 지도 핀·카드 뱃지를 5단계로 넓히는 중입니다. 그런데 **기록축 `bloomStage` 는 4값 그대로**라 두 가지가 걸립니다.

**1) 기록 폼에 '개화 전' 버튼을 만들 수 없습니다**

디자인의 개화 단계는 5개인데 `CreateSpotRecordRequest.bloomStage` / `UpdateSpotRecordRequest.bloomStage` 가 `EARLY/STARTING/PEAK/LATE` 4값이라, 지도에서는 '개화 전'으로 보이는 명소를 사용자가 그대로 기록할 수 없습니다. 지금은 버튼을 4개만 두고 있습니다.

```jsonc
// 요청: 기존 4값 유지 + 1값 추가
{ "bloomStage": "BEFORE_SEASON" }
```

**값 이름은 서버에서 정해 주세요.** 기록축은 `EARLY/STARTING/PEAK/LATE`, 조회축은 `BEFORE_SEASON/PREPARING/STARTED/PEAK/ENDED` 로 네이밍 축이 달라서, 기록축 컨벤션에 맞는 이름(`BEFORE` 등)이 나을 수도 있습니다. 저희는 `BloomStageStatusMapper` 와 1:1로 읽히는 쪽이면 어느 쪽이든 괜찮습니다.

추가만 하는 변경이라 기존 클라이언트는 깨지지 않습니다. 다만 **응답 쪽(`SpotRecordResponse.bloomStage`, `SpotRecordSummaryResponse.bloomStage`)에도 같이 반영**되어야 기록 상세·피드 카드가 새 값을 받을 수 있습니다.

**2) 그때까지 동네형 핀은 `BEFORE_SEASON` 이 나오지 않습니다 — 맞나요?**

`LocalSpotBloomResolver` 가 `BloomStageStatusMapper.toStatus()` 만 거치고 `BloomStatusWindowResolver` 를 타지 않아서, 동네형 핀이 낼 수 있는 상태는 기록축 4값이 환산된 `PREPARING/STARTED/PEAK/ENDED` 뿐으로 보입니다. **같은 지도에서 명소형은 5단계, 동네형은 4단계**가 되는데 의도하신 게 맞는지 확인 부탁드립니다.

맞다면 프론트는 그대로 두겠습니다 — 동네형에 '개화 전' 핀이 없을 뿐 잘못 그려지지는 않습니다.

**3) `BloomStageStatusMapper` 주석 갱신 부탁드립니다**

PR #104 기준으로 표의 두 줄이 낡았습니다.

| 기록 `BloomStage` | 주석의 설명 | PR #104 이후 실제 |
|---|---|---|
| `EARLY` | "개화 전" → 핀 `Before` | `PREPARING` = **이르다**(D-14~D-8), 핀 `Early` |
| `LATE` | `ENDED` → **미노출**(내부 전이) | `ENDED` = **늦었다**, 이제 지도·카드에 노출 |

`EARLY` 를 프론트 기록 폼은 이미 '이르다'로 라벨링하고 있어서, PR #104 이후로는 오히려 주석 쪽만 고치면 양쪽 표기가 맞습니다.

### 15. 사진 URL이 매번 바뀌어 이미지 CDN 요금이 나가고 있습니다 (긴급)

**2026-09-20에 서비스 이미지가 실제로 깨졌습니다.** Vercel 이미지 변환 한도(Pro 월 5,000건)를 넘겨 `OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED`(HTTP 402)가 반환됐습니다. 명소 20여 개짜리 서비스가 출시 전인데 한도를 넘긴 원인이 presigned URL입니다.

**왜 presigned URL이 문제인가**

이미지 CDN은 **URL 전체를 캐시 키**로 씁니다. 그런데 `PhotoEntry.url`은 응답 시점마다 서명(`X-Amz-Signature`)이 새로 발급됩니다.

```
같은 사진인데 —
1번째 조회: .../photo.jpg?X-Amz-Signature=aaa  → 새 이미지로 인식, 변환 1건
2번째 조회: .../photo.jpg?X-Amz-Signature=bbb  → 또 새 이미지, 변환 1건
```

**캐시가 구조적으로 절대 맞지 않습니다.** 조회 수만큼 변환이 쌓입니다. 프런트에서 캐시 TTL을 30일로 잡아 놨지만 키가 매번 달라 아무 효과가 없습니다.

프런트에서 이미지 최적화를 끄는 우회도 검토했지만 되돌렸습니다. 끄면 **원본이 그대로 사용자에게 내려갑니다.** 프로필 이미지는 최대 5MB인데 피드 카드에서는 32px 아바타로 쓰여서, 모바일에서 피드가 심각하게 느려집니다. 서버 쪽에서 해결하는 게 맞다고 판단했습니다.

**요청 1 — 만료 없는 공개 URL**

[BACKEND_SEO_REQUESTS.md](BACKEND_SEO_REQUESTS.md)의 P1과 **같은 요청입니다.** 거기서는 og:image가 만료돼 공유 카드가 깨진다는 이유였는데, 이제 **비용이 나간다는 이유가 하나 더 붙었습니다.** 중복 요청이 아니라 같은 변경이 두 문제를 동시에 해결합니다.

**요청 2 — 기록 사진에도 사이즈 variant를 주세요**

백엔드에 이미 **사이즈별 URL을 만드는 로직이 있습니다.**

```jsonc
// ProfileImageResponse — 이미 이렇게 내려주고 계십니다
{
  "profileImageUrl": "...",
  "profileImageKey": "...",
  "variants": { "128": "...", "256": "..." }   // 사이즈 variant 별 URL
}
```

그런데 정작 트래픽 대부분을 차지하는 기록 사진에는 원본 하나뿐입니다.

```jsonc
// PhotoEntry — 원본 url 하나뿐
{ "objectKey": "...", "url": "https://...presigned...", "sortOrder": 1 }
```

**새 기능 개발이 아니라 기존 로직을 기록 사진에 붙여 주시는 요청입니다.** 프런트가 화면 크기에 맞는 variant를 직접 고르면 이미지 CDN 변환이 아예 필요 없어지고, 요금 문제가 근본적으로 사라집니다.

프런트가 실제로 쓰는 크기는 아래와 같습니다. 이 중 2~3개만 있어도 충분합니다.

| 쓰이는 곳 | 필요 폭 |
|---|---|
| 피드 카드 아바타 · 유저 목록 | 32~96px |
| 스팟 카드 썸네일 | 80~256px |
| 피드 상세 · 기록 사진 | 430~1080px |
| 공유 카드(og:image) | 1200px |

**함께 봐주실 필드**: `SpotRecordResponse.photos[].url`, `SpotRecordSummaryResponse.coverPhoto.url`, `SpotDetailResponse.representativeImageUrl`, `UserProfileResponse.profileImageUrl` — 조회 응답의 `profileImageUrl`에는 `variants`가 없어서 업로드 때 만든 사이즈를 화면에서 못 쓰고 있습니다.

**당장은** Vercel 초과분 과금으로 버티고, 프런트는 AVIF 포맷을 빼 변환 수를 절반으로 줄여 뒀습니다. 근본 해결은 위 두 가지입니다.

## 2026-09-28 요청 1건

### 16. 축제·큐레이션 응답의 좌표(`latitude`/`longitude`)가 모두 null입니다

축제 상세와 큐레이션 상세의 '지도에서 보기'는 응답 좌표로 지도를 옮기도록 되어 있습니다. 그런데 운영 데이터에서 좌표가 비어 있어 **지도 첫 화면으로만 이동합니다.**

| 응답 | 확인 결과 (2026-09-28 운영 API) |
|---|---|
| `FestivalDetailResponse` | `/api/festivals/4718` — `latitude`·`longitude`·`roadAddress` 모두 null (`venue` 에 주소만 있음) |
| `CurationChapterResponse` · `CurationRecommendationResponse` | 큐레이션 2~6번의 카드 20개 전부 좌표 null |

**요청 1 — 좌표를 채워 주세요.** 축제는 TourAPI `mapx`/`mapy` 를 그대로 옮기면 될 것 같고, 큐레이션은 에디토리얼 입력 시 좌표를 받거나 연결된 스팟 좌표를 내려 주시면 됩니다.

**요청 2 — 큐레이션 카드에 `spotId` 를 연결해 주세요.** 지도에 들어간 뒤 그 명소 핀을 자동으로 여는 기능이 `spotId` 로 핀을 찾습니다. 현재 20개 중 2개(`spotId` 5898, 949)만 연결돼 있습니다.

**요청 3 — `spotId` 949 연결이 잘못됐습니다.** 큐레이션 6번 추천 카드 '노을공원'은 서울 월드컵공원 안의 노을공원(하늘공원 옆)인데, 949번 스팟은 **목포 노을공원**(목포시 청호로219번길 34-22)입니다. 서울 노을공원 스팟으로 바꿔 주세요.

**요청 4 — 큐레이션 장소가 지도 핀으로 나오지 않는 이유를 알려 주세요.** 전국 bbox(`/api/seasonal/blooms?minLat=33&maxLat=39&minLng=124&maxLng=132`)로 조회하면 핀이 101개인데, 큐레이션 장소 20곳은 이름으로 대조해도 하나도 없습니다. `spotId` 가 있는 5898(연천 호로고루)도 핀에 없고, 연천 일대만 조회해도 핀이 0개입니다. 아래 중 어느 쪽인지 확인 부탁드립니다.

- 코스모스·메밀·꽃무릇·댑싸리 등 큐레이션 꽃이 개화 데이터(`BloomSlotCategory`)에 없거나 아직 적재되지 않았다 — 메밀·꽃무릇·댑싸리는 enum 자체에 없습니다
- 스팟은 있지만 개화 슬롯이 없어 핀에서 빠진다
- 의도된 동작이다(큐레이션 장소는 지도 핀 대상이 아니다)

마지막이라면 프런트는 '핀 자동 선택'을 큐레이션에서 빼겠습니다.

**그동안 프런트 대응**: 좌표가 없으면 `venue`/`placeName` 을 카카오 키워드 검색해 위치를 잡고 있습니다. 20개 중 18개는 맞게 찾지만 '정선 병방치 메밀밭'처럼 검색되지 않는 곳이 있고, 동명 장소로 잘못 갈 수 있어 임시 방편입니다. 좌표가 내려오면 좌표를 먼저 쓰므로 프런트 추가 작업은 없습니다.

## 2026-10-01 요청 1건 *(2026-10-02 서버 코드 확인 후 수정)*

### 17. 목록 화면 명소 썸네일은 `thumbnailImageUrl` 을 먼저 주세요

> ✅ **요청 1 반영 완료** (peakda-server PR #138, 2026-10-03 운영 확인) — 탐색 첫 페이지 20장 모두 관광공사 썸네일, 합계 약 4MB → 약 300KB. 썸네일 주소가 404 인 경우는 19번 참고. 요청 2 는 보류.

기록 사진에 `variants`를 붙여 주신 덕분에(15번) 피드 사진은 화면 크기에 맞게 내려받고 있습니다. 감사합니다.

그런데 **한국관광공사(TourAPI) 명소 이미지는 목록에서도 원본이 내려와서**, 80px 썸네일에 원본(대부분 940px 폭)을 통째로 받고 있습니다.

**실측 (2026-10-02, 운영 `GET /api/explore/spots?section=PEAK_NOW` 첫 페이지 20개)**

- 이미지 합계 **약 4MB** (장당 58KB ~ 958KB, 중앙값 156KB)
- 브라우저가 화면 밖 이미지도 미리 받기 때문에(지연 로딩 거리 1,250~2,500px) 스크롤하지 않아도 20장 중 19장을 바로 받습니다 — 목록이 길어질수록 첫 화면이 느려집니다

**원인** — 서버는 수집할 때 원본(`firstimage` → `primaryImageUrl`)과 관광공사 썸네일(`firstimage2` → `thumbnailImageUrl`)을 **둘 다 저장**하고 있는데(`AttractionMapper.kt`), 목록 응답이 모두 원본을 먼저 고릅니다.

| 응답 필드 | 쓰이는 곳 | 서버 위치 (`primaryImageUrl ?: thumbnailImageUrl`) |
|---|---|---|
| `ExploreSpotItem.thumbnailUrl` | 탐색 목록 카드 (80px) | `ExploreService.kt:188` |
| `SpotSearchItem.thumbnailUrl` | 검색 결과 카드 (80px) | `SpotThumbnailResolver.kt:42` |
| `SpotPreviewItem.thumbnailUrl` | 지도 핀 미리보기 (100px) | `SpotThumbnailResolver.kt:42` |
| `SpotFavoriteResponse.photoUrls` | 찜 목록 카드 (80px) | `SpotFavoriteListAssembler.kt:133` |

**요청 1 (우선) — 위 목록용 필드는 순서를 바꿔 `thumbnailImageUrl ?: primaryImageUrl` 로 주세요.** 같은 20장 기준 **약 4MB → 약 300KB(-93%)** 입니다.

- 관광공사가 직접 주는 썸네일이라 새 저장소·리사이즈·라이선스 검토가 필요 없습니다.
- 명소 상세 상단(`SpotDetailResponse.representativeImageUrl`, 430px)은 지금처럼 원본을 주시면 됩니다.
- 썸네일 화질은 대부분 충분합니다. 목록 이미지 약 70장 확인 결과:

| 썸네일 크기 | 비율 | 80px 카드에서 |
|---|---|---|
| 300×200 내외 | 약 80% | 충분 |
| 150×100 내외 | 약 13% | 고해상도 폰에서 살짝 흐릿할 수 있음 |

- 프런트 작업은 없습니다. 같은 필드에 더 작은 이미지가 오는 것뿐입니다.
- (프런트에서 URL 을 `_image2_1` → `_image3_1` 로 추측해 바꾸는 우회도 시험했지만 4장이 404 여서 쓰지 않았습니다. 서버에 저장된 `firstimage2` 는 실제 주소라 이 문제가 없습니다.)

**요청 2 (선택, 나중에) — 흐릿한 썸네일이 거슬리면 CDN 리사이즈본.** 기록 사진의 `ImageResizer`·variant 백필(`SpotRecordPhotoVariantBackfillService`)을 재사용해 관광공사 이미지를 `cdn.peakda.com` 에 256px 정사각 크롭으로 만들어 두는 방식입니다. 관광공사 이미지는 공공누리 유형에 따라 변경 금지 조건이 있을 수 있어 라이선스 확인이 먼저 필요합니다. 요청 1 반영 후 실제로 화질이 문제가 될 때 진행해도 됩니다.

## 2026-10-02 요청 1건

### 18. 운영 API 응답에 gzip 압축을 켜 주세요 (+ 지도 응답의 `attractions` 필드 정리)

> ✅ **요청 1·2 반영 완료** (peakda-server PR #138, 2026-10-03 운영 확인) — `Content-Encoding: gzip` 응답, 지도 응답 키는 `baseDate`·`count`·`pins` 만. 전국 지도 299KB → 압축 후 약 25KB.

지도 핀이 600개를 넘으면서 지도 응답이 커졌는데, **운영 API 응답이 압축 없이 내려오고 있습니다.** 클라이언트가 `Accept-Encoding: gzip, br` 을 보내도 `Content-Encoding` 없이 원본 그대로 옵니다.

**원인** — dev 는 Caddy 의 `encode gzip`(`infra/server/Caddyfile`)으로 압축되지만, **운영은 ALB → ECS(Spring) 구조라 Caddy 를 거치지 않습니다.** ALB 는 응답을 압축하지 않고, `application.yml`·`application-prod.yml` 에도 `server.compression` 설정이 없습니다.

**실측 (2026-10-02, 운영 API `GET /api/seasonal/blooms?minLat=33&maxLat=39&minLng=124&maxLng=132`, 핀 665개)**

| | 원본 | gzip 적용 시 |
|---|---|---|
| 지금 응답 | 299KB | 45KB |
| `attractions` 제거 시 | 149KB | 25KB |

**요청 1 — 운영 응답 압축을 켜 주세요 (우선).** 전국 지도 기준 299KB → 45KB(-85%)로 줄어듭니다. 지도뿐 아니라 피드·탐색 등 JSON 응답 전체에 적용됩니다.

- `application.yml` 에 아래를 추가하면 됩니다. dev 는 Caddy 가 이미 압축된 응답(`Content-Encoding` 있음)을 다시 압축하지 않으므로 공통 파일에 넣어도 됩니다.

```yaml
server:
  compression:
    enabled: true
    mime-types: application/json
    min-response-size: 1KB
```

- 프런트 작업은 없습니다. 브라우저·안드로이드 WebView 가 자동으로 풀어 줍니다.

**요청 2 — 지도 응답의 deprecated `attractions` 필드 제거 (여유 있을 때).** `pins` 에서 명소형만 걸러 옛 구조로 다시 만든 하위호환 필드라(`SpotBloomMapService.kt:80`) 응답 절반이 중복입니다.

- 이 필드를 쓸 수 있는 클라이언트는 프런트(`peakda-front`)뿐인데, 프런트는 `pins` 만 쓰고 명소·동네 구분도 `pins[].type` 으로 합니다. 안드로이드 앱도 웹을 그대로 띄우는(`server.url`) 구조라 이 필드를 쓰는 옛 버전 앱이 없습니다.
- 제거 시 `SpotBloomMapServiceTest` 의 `attractions` 검증(85~88행, 143행 부근)만 함께 정리하면 됩니다.
- 압축을 켜면 줄어드는 양이 20KB 정도라 급하지 않습니다.

## 요약 *(2026-08-10 요청 당시 원문 — 아래는 모두 처리 완료)*

| # | 우선순위 | 대상 | 요청 |
|---|---|---|---|
| 1 | **P0** | `SpotRecordResponse` 외 2개 스키마 | 내 상태 필드 3개 추가 |
| 2 | P1 | `SpotSearchItem` | 필드 3개 추가 |
| 3 | P1 | `ExploreFestivalItem` | 필드 2개 추가 |
| 4 | P1 | `ExploreSpotItem.spotId` | null 정책 결정 |
| 5 | P1 | `SpotPreviewItem` | 필드 3개 추가 |
| 6 | P2 | `GET /api/search/spots`, `GET /api/seasonal/blooms` | 파라미터 2개 추가 |
| 7 | P2 | `GET /api/seasonal/blooms`, `GET /api/spots/preview` | `category` 복수 허용 |
| 8 | P2 | `NotificationResponse` | 딥링크 규격 문서화 |
| 9 | P2 | `FestivalDetailResponse` | 문의처 필드 추가 |
| 10 | P2 | `SpotRecordPhotoUploadForm` | 다중 업로드 |
| 11 | P3 | `GET /api/seasonal/blooms` | `date` 지정 시 동네형 정책 확인 |
| 12 | P3 | 스펙 문서 | 설명·중복 필드 정리 |
| 13 | P3 | 엔드포인트 | 폐기·계획 확인 |

---

## P0

### 1. 조회 응답에 "내 상태" 필드가 없습니다

상태를 만드는 API(POST/DELETE)는 있는데 **조회 응답에 현재 상태가 없습니다.** 프론트가 `false`/빈 배열로 시작할 수밖에 없어, 이미 누른 버튼이 "안 누른" 상태로 렌더되고 누르면 취소가 아니라 **중복 생성 요청**이 나갑니다.

| 스키마 | 추가 필드 | 증상 |
|---|---|---|
| `SpotRecordSummaryResponse`, `SpotRecordResponse` | `reactions` | 리액션 개수가 항상 0, 새로고침하면 내 리액션이 사라짐 |
| `UserProfileResponse` | `blocked` | 차단한 유저인데 메뉴가 "차단하기"로 뜸 |
| `UserSearchItem` | `following` | 팔로우 중인 유저인데 버튼이 "팔로우"로 뜸 |

```jsonc
// SpotRecordSummaryResponse / SpotRecordResponse
// 기존 FeedReactionSummaryResponse 구조를 그대로 재사용해 주시면 됩니다
{
  "reactions": {                                            // required
    "counts": [{ "reactionType": "HEART", "count": 12 }],   // 0인 타입은 생략 가능
    "myReactions": ["HEART"]                                // 비로그인 시 빈 배열
  }
}

// UserProfileResponse
{ "blocked": false }    // required, 비로그인 시 false

// UserSearchItem
{ "following": false }  // required, 비로그인 시 false
```

> `UserProfileResponse.following` 은 이미 있습니다. **같은 필드를 `UserSearchItem` 에도** 주시면 됩니다.

**확인 부탁드릴 것**

- 목록(`GET /api/feed`)에서 N+1 이 부담이면 `counts` 만 내리고 `myReactions` 는 상세에만 넣어도 됩니다. 다만 그 경우 목록에서 토글 선택 상태를 표현할 수 없습니다.
- **상대가 나를 차단한 경우의 응답 정책**(404 / 빈 프로필 / 별도 플래그)을 알려주세요.

---

## P1

### 2. `SpotSearchItem` 에 표시용 필드 3개

**영향 화면**: `/search` — 검색 결과 카드가 다른 화면의 스팟 카드보다 정보량이 적습니다.

현재 필드: `spotId`, `type`, `name`, `address`, `latitude`, `longitude`

```jsonc
{
  "thumbnailUrl": "https://...",           // nullable
  "bloom": { /* 기존 bloom 구조 재사용 */ },  // nullable, 개화 정보 없으면 null
  "favorited": false                       // 비로그인 시 false
}
```

`SpotFavoriteResponse` / `ExploreSpotItem` 의 기존 구조를 그대로 재사용해 주시면 됩니다.

### 3. `ExploreFestivalItem` 에 이미지·진행상태

**영향 화면**: `/explore`, `/explore/festivals` — 목록 DTO 에 이미지가 없어 축제 카드가 **전부 동일한 플레이스홀더**입니다. `FestivalDetailResponse` 에는 `phase` 와 `editorial.heroImageUrl` 이 있는데 목록에서는 쓸 수 없습니다.

```jsonc
{
  "thumbnailUrl": "https://...",  // nullable. 에디토리얼 heroImageUrl 또는 대표 이미지
  "phase": "ONGOING"              // FestivalDetailResponse.phase 와 동일 enum
}
```

- 날짜(`startsOn`/`endsOn`/`endsInDays`)만으로는 **취소·연기를 표현할 수 없어** `phase` 가 필요합니다.
- `GET /api/explore/festivals` 가 진행 중 축제만 반환한다면, 최소한 **`ONGOING` / `ENDING_SOON` 구분**은 있어야 "곧 종료" 안내가 가능합니다.

### 4. `ExploreSpotItem.spotId` 가 null 일 때의 정책을 정해 주세요

`spotId` 가 null 이면 클라이언트에 `attractionId` 밖에 없는데, 상세(`GET /api/spots/{id}`)와 프리뷰(`GET /api/spots/preview`) 모두 **spotId 로만** 조회합니다.

**그 결과**

- 상세로 진입할 수 없습니다.
- `favorited` / `notifyEnabled` 가 항상 false 라 찜을 눌러도 저장할 대상이 없습니다.
- **지도 필터 결과 목록에서 통째로 누락됩니다.** 지도에 핀으로는 보이는데 목록에는 안 나와, "3개의 명소 보기"를 눌렀는데 2개만 나오는 상황이 가능합니다.

| 안 | 내용 |
|---|---|
| **A (선호)** | 탐색·지도 응답에 노출되는 명소는 Spot 행을 **미리 생성**해 `spotId` 를 항상 채움 |
| B | `GET /api/spots/by-attraction/{attractionId}` 추가 — 상세 진입만 해결, 찜·목록 누락은 그대로 |
| C | 현행 유지 — 클라이언트가 해당 카드를 비활성 처리하고 목록 누락을 감수 |

**A안이면 `POST /api/spots/match` 호출도 함께 사라집니다** (13번 참고).

### 5. `SpotPreviewItem` 에 `address` · `favorited` · 사진 배열

지도 필터 결과 목록을 이 API 로 한 번에 조회하고 있는데, **목록 카드가 요구하는 3가지가 응답에 없습니다.**

| 카드가 쓰는 것 | 현재 응답 | 결과 |
|---|---|---|
| 유저 사진 최대 3장 (3칸 그리드) | `thumbnailUrl` 1장 | 한 칸만 차고 두 칸은 빈칸 |
| 찜 하트 상태 | 없음 | 항상 꺼진 하트 |
| 위치(주소) 줄 | 없음 | 주소 자리에 거리(`1.2km`)를 대신 표시 |

```jsonc
// SpotPreviewItem 추가
{
  "address": "경남 창원시 진해구 ...",   // nullable
  "favorited": false,                    // 비로그인 시 false
  "photoUrls": ["https://...", "..."]    // 최대 3장. thumbnailUrl 은 하위호환으로 두셔도 됩니다
}
```

세 필드 모두 `GET /api/spots/{id}` 에 이미 있는 값입니다 (`address`, `favorite.favorited`, `recordPreview[].coverPhoto`). **이 필드들이 오면 단일 핀 드로어까지 preview 로 통일**할 수 있어, 지도 핀 탭이 요청 1번으로 끝나고 `GET /api/spots/{id}` 호출이 사라집니다.

---

## P2

### 6. 필터 파라미터 2개

```
GET /api/search/spots     + category?: (꽃 카테고리 enum)
GET /api/seasonal/blooms  + region?:   (권역 코드)
```

**`region`**: 필터 드로어에 지역 탭이 있는데 서버 파라미터가 없어 **선택해도 결과에 반영되지 않습니다.** "제주를 골랐는데 보고 있던 서울 명소가 그대로 나오는" 상태입니다.

권역 6개(수도권 / 강원 / 충청 / 경상 / 전라 / 제주)는 프론트가 임의로 정한 값입니다. **서버 기준 권역 코드가 있으면 그쪽에 맞추겠습니다.** 없다면 이 6개를 쓸지, 다른 구분을 쓸지 알려주세요.

### 7. `category` 를 복수로 받을 수 있게

꽃 종류는 **복수 선택**입니다(벚꽃 + 유채를 같이 보기). 그런데 두 엔드포인트의 `category` 가 **단일 enum** 이라 표현할 수 없습니다.

```
GET /api/seasonal/blooms  category → categories?: enum[]   (반복 파라미터 또는 콤마 구분)
GET /api/spots/preview    category → categories?: enum[]
```

기존 `category` 는 두고 `categories` 를 추가하셔도 됩니다.

**`preview` 쪽이 더 급합니다.** `category` 를 생략하면 각 스팟의 *대표* 단계로 배지가 내려오므로, **벚꽃+유채로 거른 목록에 단풍 배지가 뜹니다.** `blooms` 쪽은 과다 조회 문제라 상대적으로 덜 급합니다.

### 8. 알림 딥링크 규격을 문서화해 주세요

**영향 화면**: `/notification` — 알림을 눌러도 **아무 데도 가지 않습니다.**

`NotificationResponse` 에 `linkType`(INTERNAL/EXTERNAL) · `linkUrl` · `targetId` 가 있지만, `targetId` 설명이 "팔로워 id·기록 id·스팟 id 등"이라 타입별 조합을 확정할 수 없습니다. **아래 표만 채워주시면 바로 연결하겠습니다.**

| `type` | `linkType` | `targetId` 의미 | 이동할 화면 |
|---|---|---|---|
| `TIMING` | ? | spotId? attractionId? | `/spot/{id}` ? |
| `FOLLOW` | ? | userId | `/users/{id}` ? |
| `REACTION` | ? | recordId | `/feed/{id}` ? |
| `NOTICE` | ? | noticeId? | ? |

- `INTERNAL` 일 때 `linkUrl` 이 **프론트 경로 문자열**인지, `targetId` 로 클라이언트가 조합해야 하는지 알려주세요.
- `segment` 에 `TIMING` 값이 있는데 화면 탭은 전체/활동/공지 3개뿐입니다. **TIMING 탭이 기획에 있나요?**

### 9. 축제 문의처 필드

`FestivalDetailResponse` / `FestivalEditorialResponse` 에 전화번호·문의처가 없어 `homepageUrl` 링크로 대체 중입니다. 원천 데이터(TourAPI 등)에 있다면 추가를 요청드립니다.

```jsonc
{ "inquiryPhone": "055-225-3000" }   // nullable
```

### 10. 사진 다중 업로드

`SpotRecordPhotoUploadForm.images` 가 `type: Blob`(단일)이라 5장 올릴 때 **요청을 5번** 보냅니다. 모바일 네트워크에서 **실패 지점이 5개**가 되어 기록 작성 실패율에 직접 영향을 줍니다.

**스펙 자체가 모순입니다** — 필드명은 복수형이고 설명에도 `"업로드할 이미지 파일들 (jpeg/png/webp, 1~5장, 단일 파일 최대 10MB)"` 라고 적혀 있는데 타입은 단일입니다.

```jsonc
{ "images": ["<binary>", "<binary>"] }   // 배열로 변경, 1~5장
```

---

## P3

### 11. `date` 를 지정하면 동네형 핀은 어떻게 다뤄야 하나요

`GET /api/seasonal/blooms` 의 `date` 설명입니다.

> 방문예정일 (생략 시 오늘 기준). 명소형 핀 상태를 해당일 기준으로 재계산한다. **동네형은 최근 관측값 유지.**

미래 날짜를 보내면 **명소형은 그날 기준, 동네형은 오늘 기준**이라 두 기준이 한 지도에 섞입니다. "2주 뒤 절정인 곳"을 보는데 동네 핀은 지금 절정인 곳이 나옵니다.

- **서버가 `date` 지정 시 동네형을 아예 빼는 게** 맞나요, 클라이언트가 거르는 게 맞나요?
- 동네형도 예측 재계산이 가능해질 계획이 있나요?

급하지 않습니다. **의도만 확인되면 됩니다.**

### 12. 스펙 문서 정리

- **`BloomBadge.status` 의 설명이 낡았습니다.** 설명에는 `(PREPARING/STARTED/PEAK)` 3개라고 적혀 있는데 실제 enum 과 실제 응답에는 `ENDED` 가 포함된 4개입니다. 클라이언트는 4개 기준으로 처리하고 있으니 **설명 쪽을 고쳐 주세요.**
- **`FestivalDetailResponse` 의 `dDay` / `dday` 중복.** 의미가 같은 필드가 둘인데 `dDay` 는 `writeOnly: true`(규약상 응답 미포함)이고 `dday` 는 nullable·description 이 없습니다. 둘 중 하나로 정리 부탁드립니다.
- **`GET /api/spots/preview` 정렬.** 응답이 요청 순서를 보존한다고 되어 있는데, 목록은 **거리순**이 자연스럽습니다. `distanceMeters` 정렬은 클라이언트가 해도 되는지, 서버 정렬 옵션을 둘 계획인지 알려주세요.
- **꽃 카테고리 enum 확인.** 현재 13개(`PLUM, FORSYTHIA, AZALEA_KR, CHERRY, CANOLA, AZALEA, HYDRANGEA, LOTUS, COSMOS, PINK_MUHLY, SILVERGRASS, MAPLE, CAMELLIA`)입니다.
  - **해바라기 / 국화 지원 계획이 있나요?** 있으면 `SUNFLOWER`, `CHRYSANTHEMUM` 추가 시점만 알려주세요.
  - 클라이언트는 `AZALEA` = 진달래, `AZALEA_KR` = 철쭉으로 매핑했습니다(서버 `displayName` 기준). enum 이름만 보면 반대로 읽히는데 **이대로 맞나요?**

### 13. 엔드포인트 폐기·계획 확인

| 엔드포인트 | 확인할 것 |
|---|---|
| `GET /api/seasonal/blooms/peak` | `GET /api/explore` 와 중복으로 보입니다. **폐기 예정이 맞나요?** |
| `GET /api/users/{userId}/follow-summary` | `UserProfileResponse.stats` 와 겹칩니다. **다른 용도가 있나요?** |
| `POST /api/spots/records/{id}/publish` | **임시저장(DRAFT) 흐름이 기획에 있나요?** 없으면 엔드포인트도 정리하시는 편이 좋겠습니다 |
| `GET /api/curations` | **큐레이션 목록 화면이 기획에 있나요?** 없으면 이 엔드포인트는 쓰이지 않습니다 |
| `POST /api/devices`, `DELETE /api/devices/{token}` | **푸시 인프라(FCM 등) 도입 일정**이 잡히면 알려주세요 |
| `POST /api/spots/match` | 지도 핀 클릭 시 `spotId` 없는 명소를 이 API 로 생성하고 있습니다. **조회 동작에 POST 생성이 일어나는 구조**인데 의도하신 게 맞나요? 4번을 A안으로 해결하면 호출부가 사라집니다 |

## 2026-10-03 요청 1건

### 19. 관광공사 썸네일 주소가 404 인 명소는 원본으로 대체해 주세요 (17번 후속)

17번 반영 후 운영 탐색 첫 페이지(`GET /api/explore/spots?section=PEAK_NOW`)를 확인해 보니 **20장 중 1장의 썸네일이 404** 입니다.

| 명소 (spotId) | 썸네일 (`thumbnailImageUrl`) | 원본 (`primaryImageUrl`) |
|---|---|---|
| 신선대와 억새평전 (무등산권 국가지질공원) (2483) | `…/cms/resource/30/2614830_image3_1.bmp` → **404** (http·https 모두) | `…/2614830_image2_1.bmp` → 200 |

관광공사가 준 `firstimage2` 주소 자체가 끊긴 경우입니다. 프런트는 로드 실패 시 회색 배경만 보이게 처리하고 있어 화면이 깨지지는 않지만, **목록 응답에는 원본 주소가 없어 프런트에서 대체할 수 없습니다.**

**요청** — 수집(또는 배치) 시 `thumbnailImageUrl` 이 응답하지 않으면 비워 두어 `thumbnailImageUrl ?: primaryImageUrl` 이 원본으로 떨어지게 해 주세요. 관광공사 이미지 서버는 `HEAD` 요청에 405 를 주므로 `GET`(또는 `Range: bytes=0-0`)으로 확인해야 합니다.

- 첫 페이지 20장 중 1장이라 전체 비율도 비슷할 수 있습니다(전수 확인은 안 함).
- 프런트 작업은 없습니다.

## 2026-11-23 요청 1건

### 20. 지도 홍보 핀(`promotionalPins`)에 트리 명소를 넣어 주세요 (#196 후속)

#196 덕분에 트리 명소가 축제 상세·주변 축제·sitemap에 나오게 됐습니다. 감사합니다. 이번에 Figma에 **지도 트리 핀**이 나왔는데, 지도는 `GET /api/seasonal/blooms`만 호출하고 이 응답에는 트리가 없습니다. 북항 상어 핀과 같은 틀의 핀이라, 새 필드를 만들지 않고 `promotionalPins`에 넣어 주시면 됩니다.

**요청**: `GET /api/seasonal/blooms`의 `promotionalPins`에 아래 조건을 모두 만족하는 축제를 추가해 주세요.

- `kind = TREE`
- 좌표가 있음
- 조회 영역(bbox) 안에 있음
- 아직 끝나지 않음(`phase != ENDED`). 시작 전인 트리도 포함합니다.

| 필드 | 값 |
|---|---|
| `id` | `"TREE_{festivalId}"` (북항 핀 id와 겹치지 않게) |
| `name` | 축제명 |
| `latitude` / `longitude` | 축제 좌표 |
| `iconKey` | `"TREE"` |
| `linkUrl` | `"/festivals/{festivalId}"` (**상대 경로**) |

- 트리 상세는 앱 안의 화면이라 외부 브라우저로 열면 안 됩니다. 그래서 상대 경로로 주시면 프론트가 앱 안에서 이동시킵니다. 지금 스키마 설명("HTTP(S) URL")도 "HTTP(S) URL 또는 앱 내부 경로(`/`로 시작)"로 고쳐 주세요.
- 권역(`region`) 조건은 북항 핀처럼 따로 두지 말고 영역(bbox)만 기준으로 해 주세요. 꽃·상태·방문 예정일 필터와 `count`에서 빠지는 것은 기존 홍보 핀 설명과 같습니다.
- 프론트는 모르는 `iconKey`를 그리지 않습니다. 그래서 서버와 프론트 중 어느 쪽이 먼저 배포돼도 화면이 깨지지 않습니다.

## 2026-12-30 요청 1건

### 30. 카드뉴스 표지·축제 이미지에도 `variants`를 내려 주세요

탐색 화면은 96~280px 자리에 1080~1600px 이미지(`cdn.peakda.com/curations/…/main.webp`)를 받고 있습니다. 기록 사진처럼 작은 크기를 만들어 응답에 함께 내려 주세요.

- 대상: `CardNewsCardResponse.coverImageUrl`, `ExploreFestivalItem.thumbnailUrl`
- 필요한 폭: 약 320px, 480px (기존 이미지도 포함)
- 480px 기준 예상 효과: 축제 목록 50장 9.2MB → 1.4MB, 탐색 메인 카드뉴스 표지 7장 777KB → 206KB
