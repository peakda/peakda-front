# API 변경 요청 — 프론트 대응 현황

> **최종 갱신**: 2026-08-18 (`refactor/18`) · 2026-10-01 9번 표의 `devices` 행 갱신 · 2026-12-26 PEAK-224 대응 추가 · **기준 스펙**: PEAKDA API v1 (Develop: `https://api-dev.peakda.com`)
> 백엔드에 전달한 요청 원문은 [BACKEND_API_REQUESTS.md](BACKEND_API_REQUESTS.md). 여기는 **그 요청들에 대한 프론트 대응 현황과 경위**(내부용)를 적는다.

2026-08-10 자 요청 13건에 대해 백엔드 회신을 받았고(PR #70~#75), 프론트 대응을 완료했다.
백엔드 스펙 재생성은 `76dd538`, 화면 반영은 그 뒤 11개 커밋이다.

---

## 대응 결과 요약

| # | 요청 | 백엔드 | 프론트 대응 | 커밋 |
|---|---|---|---|---|
| 1 | 조회 응답에 내 리액션·차단 상태 | 반영 | 완료 | `fea4986` |
| 2 | `SpotSearchItem` 표시 정보 보강 | 반영 | 완료 | `93ed1d0` |
| 3 | `ExploreFestivalItem` 이미지·진행상태 | 반영 | 완료 | `93ed1d0` |
| 4 | `ExploreSpotItem.spotId` null 정책 | A안(백필) | 완료 | `98ee3f8` |
| 5 | 필터 조건 파라미터(`region`·`category`) | 반영 | 완료 | `287cf53`, `93ed1d0` |
| 6 | 꽃 카테고리 enum | 해바라기·국화 추가 | 완료 | `00063a6` |
| 7 | 알림 딥링크 규격 | 반영 | 완료 | `c5d3dae` |
| 8 | 축제 문의처 | **미반영**(디자인에 영역 없음) | 대응 없음 | — |
| 9 | 미연동 엔드포인트 정리 | 일부 회신 | 아래 참고 | — |
| 10 | 사진 다중 업로드 | 원래 지원, 문서만 수정 | 완료 | `8fb9768` |
| 11 | `preview` 응답 필드 보강 | 반영 | 완료 | `0f8799d`, `010ae82`, `54847f0` |
| 12 | `category` 복수 조건 | blooms·preview 에 추가 | **부분 완료** — 아래 참고 | `0f8799d` |
| 13 | `date` 지정 시 동네형 처리 | `status` 로 재설계 | 완료 | `287cf53` |

---

## 회신으로 밝혀진 것 (요청 당시 프론트가 틀렸던 것)

- **`AZALEA` / `AZALEA_KR` 매핑이 반대였다.** 서버 `displayName` 기준은 `AZALEA_KR`=진달래, `AZALEA`=철쭉인데 프론트는 뒤집혀 있었다. 6번에서 "이대로 맞는지 확인만" 이라고 적었던 게 실제로는 틀린 상태였다. **같은 매핑이 3곳에 복제**돼 있었고(`constants/flower.ts`, `app/profile/page.tsx`, `app/profile/edit/page.tsx`) 아이콘까지 4·5곳을 함께 고쳤다.
  - 프로필 **조회**는 서버 `displayName` 을 쓰고 **편집**은 하드코딩을 써서, 같은 유저의 관심 꽃이 두 화면에서 다르게 보이고 있었다.
  - 이미 잘못 저장된 사용자 데이터는 프론트 수정으로 되돌아가지 않는다. 보정이 필요한지는 미결.
- **사진 다중 업로드는 원래 서버가 지원하고 있었다.** 스키마가 단수 `Blob` 으로 보인 건 OpenAPI 문서 설정 문제였다. 스키마 수정 후 orval 이 `formData.append` 를 순회로 생성해 클라 수정은 한 줄이었다.
- **시기 탭은 방문예정일이 아니라 개화 상태를 고르는 UI 였다.** `date` 로 붙였던 게 설계 오해였고 `status` 로 재설계했다.

## 요청과 별개로 이번에 고친 것

- **꽃 필터를 걸어도 핀 아이콘·색이 선택과 어긋났다** (`00063a6`). `filterMapSpots` 가 핀을 통과시키기만 하고 핀이 보여줄 꽃은 그대로 둬서, 벚꽃으로 걸러도 같은 핀의 단풍 아이콘이 뜨고 색도 단풍 기준으로 칠해졌다. 백엔드가 preview 배지에서 지적한 것과 **같은 부류의 버그가 지도 핀에도 있었다.**
- **배지를 여러 개 띄우면 아이콘이 전부 첫 꽃 것이었다** (`54847f0`). `Badges: string[]` + `badgeIcon` 하나 구조라 구조적으로 어긋날 수밖에 없어 `badges: { label, icon }[]` 로 바꿨다.
- **설정의 위치정보·EXIF 토글이 아무 동작도 안 했다** (`f000e99`). 백엔드에 대응 API 가 없다고 확정돼 localStorage 로 마무리했다.

---

## 부분 완료·미결

### 12번 — `categories` 가 탐색 엔드포인트에는 없다

백엔드가 `categories`(복수)를 **`GET /api/seasonal/blooms` 와 `GET /api/spots/preview` 에만** 추가했다. 탐색 3개(`/api/explore`, `/api/explore/spots`, `/api/explore/festivals`)는 여전히 단일 `category` 라, 탐색 화면은 지금도 `applied.categories[0]` 으로 **첫 번째 꽃만** 보낸다.

→ [UX_BACKLOG.md](UX_BACKLOG.md) 3번, 추가 요청은 [BACKEND_API_REQUESTS.md](BACKEND_API_REQUESTS.md) 참고.

### `blooms` 에는 `categories` 를 일부러 안 보낸다

파라미터는 생겼지만 쓰지 않기로 했다. 서버가 걸러 주면 ①필터 드로어 하단의 "N개의 명소 보기" 를 draft 기준으로 셀 수 없고 ②응답에서 안 고른 꽃이 빠져 **핀 아이콘을 선택에 맞게 좁힐 수 없다.** 과다 조회는 bbox 한 화면 분량이고 React Query 가 격자 스냅으로 캐싱하므로 그 대가가 더 싸다고 판단했다. 근거는 `MapContainer.tsx` 의 `bloomParams` 주석에 남겼다.

### 권역 `displayName`·`subtitle` 이 스펙에 없다

회신에는 "`displayName` 과 `subtitle` 도 응답하므로 프론트 하드코딩은 제거할 수 있습니다" 라고 되어 있는데, **재생성한 스펙에 권역 목록을 주는 엔드포인트도 `Region` 응답 스키마도 없다.** `GetSeasonalBloomsRegion` 은 요청 파라미터 enum 일 뿐이다. 그래서 라벨은 `src/constants/region.ts` 에 그대로 뒀다. 백엔드 확인 필요.

### `spotId` 백필 — 해소 (2026-09-30 백엔드 확인)

4번을 A안(서버가 Spot 행 미리 생성)으로 받아 `spotId == null` 분기를 제거했다. 2026-09-30 백엔드 회신으로 **지도·검색·탐색 API 는 prod 기준 `spotId` 가 전부 채워져 있음**을 확인했다.

비어 있는 곳은 큐레이션 상세(`/api/curations/{id}`)의 `chapters`·`recommendations` 뿐이다(24개 중 22개가 `spotId`·`latitude`·`longitude` 모두 null). 관리자 페이지에서 스팟을 연결하지 않고 저장한 항목이라, 백엔드가 연결을 채우기로 했다. 다만 앞으로도 연결 없이 작성되면 null 이 내려올 수 있어 **`placeName` 카카오 검색 폴백은 계속 유지**한다(`CreatorDetailClient.tsx` `MapLinkButton`, `MapContainer.tsx` `targetQuery`). 연결 안 된 항목은 개화 뱃지·거리·상세 이동이 동작하지 않는다.

### 동네(LOCAL) 핀 — 오래된 기록은 지도에서 숨김 (2026-09-30 합의)

prod 지도 '동네' 탭이 비어 있던 건 서버가 **최근 14일 방문 + 지정 꽃 13종** 조건을 통과한 동네 스팟만 핀으로 내려서다(prod 기록은 과거 사진이거나 장미·능소화 등 13종 밖).

처음에는 조건 밖 동네 스팟도 `blooms: []` "상태 없는 핀"으로 내리기로 했으나, dev 에 반영해 보니 UI 가 어색해 다시 정했다.

- **방문일 30일 이내 기록만 지도 핀으로 내린다.** 그보다 오래된 기록은 지도에서 숨기고 **피드에서만 노출**한다 — 시즌이 지나 계절이 맞지 않는 사진을 지도에 띄우지 않기 위해서다
- '개화 종료'로 일괄 노출하는 안은 택하지 않았다. 과거 사진을 종료로 찍으면 지금 실제로 피어 있는 곳도 종료로 보이고(예: 작년 코스모스), 13종 밖 식물은 종료로도 표현할 수 없다
- ⏳ **30일 이내지만 13종 밖인 식물**(장미·능소화 등)이 `blooms: []` 로 오는지, 핀에서 빠지는지 미확인

아래 프론트 대응은 `blooms: []` 핀이 올 때를 위해 먼저 해 둔 것이다. 오지 않으면 실행되지 않는다.
- 꽃 없는 핀은 회색 테두리 + 기본 핀 아이콘(`/icons/Pin.svg`)으로 그린다 (`useMapPins.ts` `createPinHTML`)
- 클러스터의 대표 상태(꼬리·배지 색, 가운데 아이콘)는 **꽃이 있는 핀 중에서만** 고른다. 링은 꽃 없는 핀을 회색(개화 전)으로 포함해 전체 비율로 그린다
- 시기·꽃 종류 필터를 걸면 빠진다 — `filterMapSpots` 기존 로직 그대로
- 프리뷰 실패 시 폴백 드로어는 꽃 대신 스팟 하나로 띄운다 (`MapContainer.tsx` `handlePinClick`)

### 9번 미연동 엔드포인트 — 백엔드/기획 대기

| 엔드포인트 | 상태 |
|---|---|
| `GET /api/seasonal/blooms/peak` | 백엔드가 제거 여부 검토 중. 프론트 파사드는 삭제 상태 유지 |
| `GET /api/users/{userId}/follow-summary` | 백엔드가 용도 확인 중. 프론트 파사드는 삭제 상태 유지 |
| `GET /api/curations` | 큐레이션 **목록 화면** 기획 확인 필요 |
| `POST /api/spots/records/{id}/publish` | DRAFT 흐름 확정 대기 |
| ~~`POST /api/devices` / `DELETE /api/devices/{token}`~~ | **연동 완료** — `src/lib/push/pushNotifications.ts`(앱 푸시 토큰 등록·해제, 2026-10-01 확인) |

### 20번 트리 명소 지도 핀 — 프론트 선구현, 백엔드 대기 (2026-11-23)

- 새 필드 대신 홍보 핀(`promotionalPins`, `iconKey: 'TREE'`)을 재사용하기로 했다. 트리 핀이 북항 상어 핀과 같은 틀(원·꼬리)이고, 묶이지 않고 필터·개수에서 빠지는 동작도 같아서다.
- 프론트는 먼저 반영했다. `PROMOTIONAL_PIN_ICON.TREE`(`public/images/tree-pin.svg`)와, `linkUrl`이 `/`로 시작하면 `router.push`로 앱 안에서 이동하는 분기(`usePromotionalPins.ts`)다.
- 서버가 `TREE`를 내려주기 전까지는 화면 변화가 없다. 배포 후 지도에서 트리 핀이 보이는지, 탭하면 축제 상세로 가는지 확인해야 한다.

### PEAK-224 트리·일출 상세·타이밍 — 프론트 구현 (2026-12-26)

- `/festivals/[id]`에서 TREE·SUNRISE는 명소 상세로 분기하고 `GET /api/festivals/{id}/timing`을 날짜별로 조회한다. 일반 축제는 기존 화면을 사용한다.
- 지도 응답의 `SUNRISE` 아이콘 매핑을 추가해 일출 핀이 표시되도록 했다. 운영 API의 전국 범위 조회에서 일출 핀 73개와 일출 목록 73개를 확인했다. 일출 핀도 기존 홍보 핀과 같은 크기·줌·클릭 처리를 사용하며 `/festivals/{id}`로 이동한다.
- KST 시각·전시 기간 내 날짜 선택·휴무·날짜 예외·예보 준비 상태·다음 날 소등·nullable 필드를 처리했다. 미확정 트리의 상태/D-day와 주변 트리의 대체 종료일은 표시하지 않는다.
- 최신 dev Swagger의 PEAK-224 스펙은 main의 생성 코드와 같았다. 재생성 시 기존 `bloomInput`·겨울 이벤트 문구 관련 정의가 삭제되어 이 무관한 변경은 복원했다.
- dev의 공개 일출·탐색 목록은 비어 있어 API 예시 기반 fixture와 서버/컴포넌트 테스트를 사용했다. 운영 지도·일출 목록에는 공개 데이터가 있으며, 운영 상세·타이밍 API까지의 실제 화면 검증은 배포 전 확인해야 한다.
- 상세는 기존 300초 ISR 정책을 유지한다. 공개 중단 시 백엔드 404 처리와 별개로 기존 HTML 캐시의 즉시 삭제는 보장하지 않는다.
- 변경 범위와 검증 결과는 [PEAK-224_IMPLEMENTATION_PLAN.md](PEAK-224_IMPLEMENTATION_PLAN.md)에 기록한다.

### 로컬 전용으로 확정된 것

- 위치 정보 활용 / EXIF 자동 추출 토글 → localStorage (`src/lib/utils/appSettings.ts`)
- 최근 검색어 → localStorage (기기 간 동기화 없음)

---

## 검증 상태

`pnpm typecheck` · `pnpm lint` · `pnpm test`(215건) · `pnpm validate:context` 통과.

**브라우저 확인은 하지 않았다.** 이번 대응으로 지도·탐색·검색·알림·피드·설정이 모두 바뀌었으므로 화면 검증이 필요하다. 특히 지도 필터(`status`·`region` 의 실제 필터링), 핀 클릭 드로어, 4칸 사진 그리드, 알림 딥링크.
