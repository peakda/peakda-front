# PEAK-224 트리·일출 명소 상세와 타이밍 구현 계획

작성일: 2026-12-26. 기준: 사용자 제공 2026-12-25 API 안내와 프런트 main `07ffe5694981e9c6049e767f2b7ca4482f5bd8cd`.

## 준비 상태

- 로컬 main은 origin/main보다 44개 커밋 뒤처져 있었으며, `git pull --ff-only origin main`으로 동기화했다.
- 기존 폴더의 `feat/promotional-shark-pin` 브랜치와 미커밋 변경사항을 보존했다.
- 작업 폴더: `C:/Users/USER/Desktop/Peakda/.claude/worktrees/peak-224`, 작업 브랜치: `feature/PEAK-224`.
- 후속 사용자 승인에 따라 API 확인·화면 구현·테스트를 진행했다. 아래 구현 기록에 결과를 남긴다.

## 최신 main에서 확인한 내용

- 생성 코드에 `FestivalDetailResponse.landmark`, `LandmarkTimingResponse`, `getFestivalsByIdTiming`과 조회 훅이 이미 있다. 재생성은 최신 dev 스펙과 차이가 있는지 확인하는 단계다.
- `src/api/facades/festival.ts`는 서버용 상세 조회만 제공한다. 타이밍을 화면에서 쓰는 수동 파사드는 없다.
- `FestivalDetailClient.tsx`는 kind 분기 없이 축제 화면을 그리며 landmark를 사용하지 않는다.
- `festivalStatus.ts`는 종료일이 없으면 시작일을 종료일로 간주한다. 이 계산을 종료일 없는 트리에 적용하면 잘못된 종료 상태가 나온다.
- `SpotFestivalBanner.tsx`는 주변 항목의 시작일·종료일을 항상 기간으로 포맷한다.
- 상세 서버 페이지는 백엔드 404를 `notFound()`로 처리하며 공개 상세를 300초 ISR 캐시한다.
- `/sunrise`, `/winter`는 별도 이벤트 앱으로 rewrite된다. 이 저장소의 구현 대상은 `/festivals/[id]`이며 이벤트 앱 화면은 별도 범위다.

## 구현 순서

### 1. dev 스펙 확인 및 API 연결

- 실행 시에만 `NEXT_PUBLIC_API_URL=https://api-dev.peakda.com`을 주입하여 `pnpm generate:api`를 실행한다. 기존 `.env.development`는 수정하지 않는다.
- 생성된 변경 중 landmark·timing 및 연관 nullable 필드를 확인한다. 생성 코드는 직접 수정하지 않는다.
- 서버용 상세 파사드를 유지하고, 클라이언트용 타이밍 파사드를 별도 파일에 추가한다. 생성 훅을 감싸 payload를 언랩하고 명소 id·선택 날짜별로 캐시한다.
- 최초 요청에서는 date를 생략한다. 최초 날짜 칩은 응답의 `date`로 선택하며 이후 선택은 `YYYY-MM-DD`로 전달한다.
- 타이밍 로딩·오류·재시도 상태를 별도 영역에 표시하고 날짜 변경 시 이전 날짜의 값을 새 날짜 값처럼 보여주지 않는다.
- 일반 축제에서는 타이밍 API를 호출하지 않는다.

### 2. 상세 화면을 kind별로 연결

- `page.tsx`에서 FESTIVAL은 기존 상세 컴포넌트, TREE·SUNRISE는 명소 상세 컴포넌트로 분기한다. 상세 본문은 기존 서버 조회를 사용한다.
- 명소 공통 정보: 이름, 지역·관람 지점, 소개, 사진·크레딧, 운영 시간, 요금, 교통·주차, 방문 전 확인, 날짜별 안내, 연결 행사, 출처.
- 기존 `venue`, `editorial.hook/operatingHours/admissionFee/directionsTransit/highlights`를 재사용한다. `freeAdmission=true`일 때 요금 원문이 null이어도 무료로 표시한다.
- TREE: 장소·매장 유형, 이용 조건, 점등 상태·안내, 휴무 요일·문구, 전시 기간을 표시한다.
- SUNRISE: 해 뜨기 전 입장 가능 여부와 관람 안내를 표시하며 기간·종료 상태를 만들지 않는다.
- `landmark` 또는 개별 값이 없으면 해당 영역을 생략하거나 확인되지 않은 상태로 표시한다. 빈 배열·사진 없음·좌표 없음에도 본문이 유지돼야 한다.
- 새 외부 사진에는 기존 `SafeImage` 패턴을 사용한다. 별도 상세 디자인이 제공되지 않았으므로 기존 상세 화면의 토큰·컴포넌트를 따르는 것을 기본안으로 한다.

### 3. 날짜별 타이밍과 예외 표시

- UTC 시각은 `Asia/Seoul`로 표시한다. 일출 예시 `2026-12-31T22:36:00Z`는 `1월 1일 07:36`이어야 한다.
- SUNRISE: 일출·시민박명 시각과 새벽 하늘 7종을 표시한다. 하늘 값이 없고 공개 예정일만 있으면 `MM.DD부터 확인`, 둘 다 없으면 예보 준비 중으로 표시한다. 공개 예정일이 오늘이어도 같은 규칙을 적용한다.
- TREE: 일몰·시민박명 종료·점등·소등을 표시한다. 다음 날 소등은 `다음 날 HH:MM`으로 구분한다. `ALWAYS`와 `UNCONFIRMED`를 확정 시각으로 바꾸어 계산하지 않는다.
- 허용 날짜는 KST 오늘부터 365일 뒤까지다. 트리는 이 범위와 `startsOn~endsOn`의 교집합을 사용하고, 종료일이 없으면 시작일 이후 허용 범위만 제공한다.
- 서버 기본 날짜가 트리 전시 기간 밖이면 유효 범위의 가까운 날짜로 바꿔 재조회한다. 선택 가능한 날짜가 없으면 날짜 선택을 비활성화하고 안내한다.
- `closed`와 선택 날짜의 `dateRule`을 표시한다. 서버가 정한 우선순위를 다시 계산하지 않는다. `closedDaysNote`는 closed와 별개로 계속 표시한다.
- 좌표·시각이 null이면 임의 시각을 만들지 않는다. 해 시각은 해발 0m 기준 계산값으로 안내하며 천문연 출처를 붙이지 않는다.

### 4. 종료일 미정·주변 항목·검색 노출 처리

- TREE의 `endDateStatus !== CONFIRMED`이면 전시 상태 칩과 종료 D-day를 숨긴다. 추정 날짜가 있더라도 서버 phase·endsInDays로 상태를 다시 노출하지 않는다.
- `phase/endsInDays/durationDays/endsOn=null`을 허용한다. 종료일이 없으면 시작일을 종료일로 대체하지 않고 종료 미정으로 표시한다. 추정 종료일에는 추정 표시를 한다.
- 주변 배너에서 `kind=TREE && phase=ONGOING && startsOn===endsOn`이면 endsOn을 종료일로 표시하지 않는다. 일반 당일 축제는 기존 표시를 유지한다.
- 탐색의 `endsInDays=null`, `isDateConfirmed=false` 항목을 점검하고 프런트에서 추가로 제거하거나 서버 정렬을 바꾸지 않는다. 목록 응답에 상세의 endDateStatus가 있다고 가정하지 않는다.
- metadata와 `festivalSeo.ts`도 kind·미확정 종료일 규칙을 적용해 본문과 일치시킨다. 일출 명소에 행사 기간을 만들지 않는다.
- 기존 상세 404와 지도 이동을 검증한다. 타이밍 404는 공개 중단·명소 없음 상태로 처리한다.
- 상세의 기존 ISR 재검증 간격은 300초다. 시간이 지난 뒤 요청에서 재검증되므로 공개 중단 직후 즉시 비노출을 보장하지 않는다. 즉시 비노출이 필요한지 배포 전 확인하고, 필요하면 명소 상세의 캐시 정책을 별도로 조정한다.

### 5. 검증 및 배포 준비

- API 안내에는 dev에 공개된 트리·일출이 없다고 되어 있으므로 실제 데이터 유무를 먼저 확인한다. 없으면 제공 예시를 바탕으로 typed fixture를 만들고 테스트 환경에서 응답을 대체한다.
- 핵심 테스트: 일반 축제 회귀, kind 분기, 타이밍 쿼리의 id·날짜 분리와 최초 날짜, KST 연도 경계, 다음 날 소등, 예보 3가지 상태, 모든 날짜 범위 경계, 휴무·예외, 종료일 미정·추정, 주변 트리와 일반 당일 축제 구분, null과 404.
- 변경에 맞는 Vitest 검증 후 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm validate:context`를 실행한다.
- 관리자에게 공개 테스트 데이터가 준비되면 dev에서 상세·날짜 변경·지도/탐색 유입·공개 중단을 확인한다. 관리자 데이터 생성은 이번 프런트 구현 범위에 포함하지 않는다.
- 사용자 안내 기준 백엔드 prod에는 미반영 상태다. 배포 시점에 prod 반영 여부를 재확인하고, 타이밍 endpoint와 상세 필드 반영 후 공개한다. 미반영 환경에서도 기존 축제 상세는 계속 동작해야 한다.

## 예상 변경 파일

- 기존: `src/api/facades/festival.ts`(필요 시), `src/app/festivals/[id]/page.tsx`, `src/app/spot/[id]/_components/SpotFestivalBanner.tsx`, `src/lib/utils/festivalStatus.ts`, `src/lib/utils/festivalSeo.ts`와 관련 테스트.
- 신규: 타이밍 파사드, `src/app/festivals/[id]/_components/` 아래 명소 상세·타이밍 컴포넌트, 명소 날짜·시각·상태 유틸 및 핵심 테스트.
- API 재생성 결과: `src/api/facades/generated/**`. 실제 최신 스펙과 차이가 있을 때만 변경된다.
- 탐색 유틸·카드는 점검 결과 기존 처리가 부족한 경우에만 수정한다.

## 완료 기준

1. 일반 축제 상세가 기존과 동일하게 동작하고 트리·일출은 각각 필요한 정보와 타이밍을 표시한다.
2. 날짜·시각·null·미확정 종료일 때문에 잘못된 종료 상태나 선택 불가능한 날짜가 노출되지 않는다.
3. 비공개·없는 명소의 404 처리와 캐시의 노출 허용 범위를 확인한다.
4. 자동 검증을 통과하고 dev 실제 데이터 검증 및 prod 반영 확인 결과를 기록한다. 실제 데이터가 없으면 확인하지 못한 항목을 명시한다.

## 구현 기록

- `/festivals/[id]`에서 TREE·SUNRISE를 명소 상세로 분기하고 일반 축제 상세는 유지했다. 명소 정보와 타이밍은 각각 SSR 본문과 클라이언트 날짜별 조회로 표시한다.
- 타이밍 파사드는 생성 API를 사용하고 id·날짜별로 응답을 분리한다. 최초 date 생략, 서버 응답 날짜 선택, 전시 기간 보정, KST 날짜 경계와 다음 날 소등, 로딩·오류·404를 처리한다.
- 미확정 트리의 상태와 D-day, 주변 트리의 대체 종료일을 숨겼다. 명소의 검색 구조화 데이터는 Place로 표시하고 일출 기간을 생성하지 않는다.
- dev Swagger를 실제로 가져와 전체 재생성을 수행했다. PEAK-224 관련 상세·타이밍 정의는 main과 동일했다. 반면 dev에는 main의 `bloomInput`과 겨울 이벤트 문구·동의 관련 정의가 빠져 있어 재생성 결과에 무관한 삭제가 생겼다. 이 삭제를 반영하지 않고 생성 코드 전체를 main 원본으로 복원했다. 최종 생성 코드 변경은 없다.
- dev 실조회 결과: `GET /api/sunrise/spots`의 `spots=[]`, `GET /api/explore/festivals`의 `items=[]`. 실제 공개 명소 검증은 데이터 준비 후 필요하다. 제공 JSON을 바탕으로 typed fixture를 만들고 API 대체 응답으로 검증했다.
- 기존 300초 상세 ISR 정책을 유지했다. 백엔드 상세 404는 서버 `notFound()`로, 타이밍 404는 공개 중단 안내로 처리한다. 공개 중단 즉시 기존 캐시를 제거하는 기능은 추가하지 않았다.
- 기존 Vitest는 Next의 JSX 보존 설정 때문에 TSX를 변환하지 못했다. 컴포넌트 검증을 위해 테스트 설정에 React 자동 JSX 변환을 추가했다.
- 상세 시안이 별도로 없어 기존 상세의 화면 구조·디자인 토큰을 따랐다. `/sunrise`·`/winter` 외부 앱은 수정하지 않았다.

## 검증 결과

- `pnpm typecheck`, `pnpm lint`, `pnpm validate:context`, `git diff --check` 통과.
- 전체 69개 테스트 파일, 562개 테스트 통과. 최초 전체 실행은 64개 파일의 498개 테스트가 통과했고 5개 파일은 worker 기동 시간 초과로 실행되지 못했다. 누락된 5개 파일을 기본 fork 방식·단일 worker로 분리 실행해 나머지 64개 테스트도 모두 통과했다.
- 분리 실행 명령: `pnpm exec vitest run --pool=forks --maxWorkers=1 --reporter=verbose reports/map-drag-code-audit.test.ts src/lib/utils/spotRecordToFeed.test.ts src/lib/utils/notificationToAlarm.test.ts src/hooks/useSsrInitialQuery.test.ts src/api/facades/infinite-list-performance.test.ts`.
- 기존 훅 테스트 일부에서 React `act(...)` 환경 경고가 출력되지만 테스트 실패는 없다.
- `pnpm build` 통과(exit 0). 기존 Google Fonts 다운로드가 샌드박스 DNS 제한에 걸려 네트워크를 허용해 재실행했다. 컴파일·빌드 내부 타입 검사·정적 페이지 34개 생성·빌드 추적 수집까지 완료했다. `/festivals/[id]` 빌드 결과는 12.2 kB, First Load JS 191 kB다.
- 로컬 빌드에서 상위 폴더의 다른 lockfile 때문에 workspace root 추론 경고가 출력됐다. 빌드는 정상 완료했으며 이번 기능과 무관한 Next 설정은 변경하지 않았다.
- 최종 상태 확인에서 기존 폴더의 브랜치와 미커밋 변경사항이 작업 전과 동일하게 보존된 것을 확인했다. 이 구현은 별도 `feature/PEAK-224` 작업 폴더에 있다.
- dev에 공개 명소가 없어 실제 공개 데이터·실제 브라우저 검증은 하지 못했다. prod API 반영 여부와 상세 공개 중단 시 캐시 정책 확인은 배포 전 남은 항목이다.

## 지도 일출 핀 후속 수정

- 원인: 운영 지도 API는 `promotionalPins`에 `iconKey=SUNRISE`를 내려주지만 프런트 아이콘 표에는 SHARK·TREE만 있어 일출 핀을 건너뛰고 있었다.
- 운영 API 실조회(전국 bbox): SHARK 1개, TREE 37개, SUNRISE 73개. 운영 `/api/sunrise/spots`도 73개를 반환했다. dev는 일출 목록 0개였다. 앞선 데이터 없음 안내는 dev 기준이다.
- `public/images/sunrise-pin.svg`와 아이콘 매핑을 추가했다. 사용자가 Figma에서 내려받아 제공한 `Property 1=Variant3.svg`를 수정 없이 복사했으며 원본과 SHA-256 일치를 확인했다. 같은 파일을 두 크기로 표시한다.
- Figma 원본은 52×58이고 아래에 그림자 여백이 있어 일출 이미지만 폭 100%·높이 auto로 표시한다. 핀의 폭과 꼬리 좌표·클릭 영역은 기존 정사각형 틀에 맞추고 그림자는 원래 비율로 보존한다. SVG 원본과 다른 종류의 핀 표시 스타일은 유지한다.
- 원본 SVG는 약 1.65MB이며 PNG 이미지가 내장돼 있다. 이번 변경은 제공된 원본을 그대로 사용한다.
  - **이후 변경(2026-12-27)**: 원본을 그대로 쓰니 지도 드래그·줌이 끊겨, 같은 모양을 구운 `public/images/sunrise-pin.webp`(약 15KB)로 바꿨다. 이유와 수치는 루트 `MEMORY.md`의 지도 항목에 있다.
- API 조회·클러스터·필터·핀 개수·클릭 로직은 기존 홍보 핀 처리를 그대로 사용한다. 일출 핀을 누르면 기존 내부 경로 처리로 `/festivals/{id}`를 연다.
- 웹·네이티브 상세 이동, 좌표·접근성 이름, 줌 크기 전환, 다른 종류의 핀과 함께 표시되는 경우를 회귀 테스트에 추가했다.
- 후속 검증: 지도 관련 3개 파일 46개 테스트 통과(지도 코드 감사 25개 + 홍보 핀·지도 훅 21개, 새 회귀 테스트 4개 포함). 최종 검증은 단일 thread worker로 실행했다.
- `pnpm typecheck`, 변경 TypeScript 파일의 ESLint, `git diff --check` 통과. 제공된 Figma SVG 원본과 60px·84px 정사각형 표시 결과를 래스터 렌더링해 모양·꼬리 위치를 확인했다.
- 후속 핀 변경의 전체 빌드는 PR CI에서 확인한다. 위의 프로덕션 빌드 통과 기록은 상세·타이밍 구현 커밋 기준이다.
