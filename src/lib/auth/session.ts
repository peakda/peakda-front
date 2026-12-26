// 인증 쿠키는 백엔드(AWS) 도메인에 SameSite=None 으로 심겨 프런트(Vercel) 도메인으로는 오지 않는다.
// 그래서 프런트 도메인에 "로그인한 것으로 보인다"는 마커 쿠키를 따로 심어 미들웨어 라우팅에만 쓴다.
// 보안 경계가 아니다 — 실제 검증은 백엔드가 401 로 한다. 비밀값이 아니므로 Secure 는 붙이지 않는다(로컬 http 개발 대응).

export const AUTH_MARKER = 'peakda_auth'
export const RETURN_TO = 'peakda_return_to'
// 마커가 심기거나 지워질 때 모두 발생한다 — 구독자(useIsLoggedIn 등)가 로그아웃도 알아야 한다.
export const AUTH_MARKER_CHANGED_EVENT = 'peakda:auth-marker-changed'

// 이 쿼리가 붙은 주소로 오면 로그인 바텀시트를 연다 (미들웨어가 막힌 경로를 /map?login=1 로 보낸다).
export const LOGIN_SHEET_QUERY = 'login'

// 비로그인은 홈·지도·탐색·검색·스팟·공개 피드·축제·큐레이션을 둘러볼 수 있다. 아래 경로만 로그인이 필요하다.
// - 기록 작성·마이 하위 화면·알림·팔로우 목록·프로필 수정: 내 계정이 있어야 의미가 있는 화면
// - /users: 백엔드 조회 API(/api/users/{id})가 아직 인증을 요구한다. 공개되면 여기서 빼면 된다 (docs/BACKEND_API_REQUESTS.md)
// /my 자체는 비로그인에게 "로그인하고 시작해보세요" 화면을 보여주므로 넣지 않고 하위 화면만 막는다.
// /profile(가입 중 프로필 설정)은 signup-token 만 있어 마커가 없는 상태로 거치므로 넣지 않는다.
// robots.ts 도 이 목록으로 크롤링을 막는다.
export const PROTECTED_PATHS = [
  '/my/settings',
  '/my/records',
  '/my/saved',
  '/my/collection',
  '/record',
  '/notification',
  '/profile/edit',
  '/followers',
  '/following',
  '/users',
]

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

// www 경로만 이어 붙인 별도 앱(next.config.ts rewrites). 라우터로 가면 그 앱의 파일을 이 앱의 /_next 에서 찾다
// 404 가 나므로 window.location 이나 일반 <a> 로 이동해야 한다.
const EVENT_APP_PATHS = ['/sunrise', '/winter']

export function isEventAppPath(path: string): boolean {
  const pathname = path.split(/[?#]/)[0]
  return EVENT_APP_PATHS.some((base) => pathname === base || pathname.startsWith(`${base}/`))
}

const MARKER_MAX_AGE = 2592000 // 30일
const RETURN_TO_MAX_AGE = 600 // 10분
// 서버의 가입 세션(15분)이 끊겨 다시 로그인하는 경우까지 덮는다.
const SIGNUP_RETURN_TO_MAX_AGE = 3600 // 1시간

interface AuthMarkerChangeDetail {
  reloading: boolean
}

// reloading: 마커를 심은 직후 window.location 으로 전체 로드해 떠나는 경우 true 로 넘긴다.
// 새 페이지가 마커를 처음부터 읽으므로 LoginGuard 의 router.refresh 가 필요 없고, 오히려 해롭다 —
// iOS WebKit 은 이동을 시작하며 진행 중인 refresh 요청을 끊고, Next 는 실패한 refresh 를 현재 주소의
// 전체 로드로 바꿔 방금 시작한 이동을 덮어쓴다(가입 완료 후 /map 대신 /profile 에 남는다).
// 다른 구독자(분석·푸시·캐시 초기화)는 그대로 알림을 받는다.
export function setAuthMarker(options?: { reloading?: boolean }): void {
  if (typeof document === 'undefined') return
  document.cookie = `${AUTH_MARKER}=1; path=/; max-age=${MARKER_MAX_AGE}; samesite=lax`
  window.dispatchEvent(
    new CustomEvent<AuthMarkerChangeDetail>(AUTH_MARKER_CHANGED_EVENT, {
      detail: { reloading: options?.reloading ?? false },
    })
  )
}

export function isReloadingMarkerChange(event: Event): boolean {
  return (
    event instanceof CustomEvent &&
    (event as CustomEvent<AuthMarkerChangeDetail>).detail?.reloading === true
  )
}

export function hasAuthMarker(): boolean {
  if (typeof document === 'undefined') return false
  return document.cookie.split('; ').some((cookie) => cookie === `${AUTH_MARKER}=1`)
}

export function clearAuthMarker(): void {
  if (typeof document === 'undefined') return
  document.cookie = `${AUTH_MARKER}=; path=/; max-age=0; samesite=lax`
  window.dispatchEvent(new Event(AUTH_MARKER_CHANGED_EVENT))
}

function writeReturnTo(path: string, maxAge: number): void {
  if (typeof document === 'undefined') return
  document.cookie = `${RETURN_TO}=${encodeURIComponent(path)}; path=/; max-age=${maxAge}; samesite=lax`
}

export function setReturnTo(path: string): void {
  writeReturnTo(path, RETURN_TO_MAX_AGE)
}

// 오픈 리다이렉트 방지를 위해 같은 오리진의 절대 경로만 통과시킨다.
function readReturnTo(): string | null {
  if (typeof document === 'undefined') return null

  const raw = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${RETURN_TO}=`))
    ?.slice(RETURN_TO.length + 1)

  if (!raw) return null

  let decoded: string
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    return null
  }

  // '//evil.com' 은 브라우저가 프로토콜 상대 URL 로 해석해 외부로 나간다 — 반드시 막는다.
  // '/\evil.com' 과 '/<탭>/evil.com' 도 브라우저가 '//evil.com' 으로 읽는다.
  if (!/^\/(?![/\\\t\n\r])/.test(decoded)) return null

  return decoded
}

// 읽고 즉시 삭제하는 one-shot.
export function takeReturnTo(): string | null {
  const path = readReturnTo()
  writeReturnTo('', 0)
  return path
}

// 약관·프로필을 채우는 동안 돌아갈 주소가 만료되지 않게 늘린다. 가입 후 돌아가는 곳은 이벤트 앱뿐이라 그 주소만 늘린다.
export function keepReturnToForSignup(): void {
  const path = readReturnTo()
  if (path && isEventAppPath(path)) writeReturnTo(path, SIGNUP_RETURN_TO_MAX_AGE)
}

// 가입을 마친 뒤 갈 곳. 이벤트 앱에서 로그인하러 온 사람만 그리로 돌려보낸다.
export function takeSignupReturnTo(): string {
  const path = takeReturnTo()
  return path && isEventAppPath(path) ? path : '/map'
}
