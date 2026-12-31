import { NextResponse, type NextRequest } from 'next/server'
import { AUTH_MARKER, LOGIN_SHEET_QUERY, RETURN_TO, isProtectedPath } from '@/lib/auth/session'
import { toExploreSection } from '@/lib/utils/explore'
import { withUtmParams } from '@/lib/utils/utm'

// 인증 쿠키는 백엔드(AWS) 도메인에 SameSite=None 으로 심겨 프런트(Vercel)로 오지 않는다.
// 그래서 미들웨어는 프런트 도메인에 따로 심는 마커 쿠키만 보고 라우팅한다.
// 보안 경계가 아니라 UX 라우팅용이며, 실제 인증 검증은 백엔드가 401 로 한다.

// 마커가 있으면 /map 으로 보내는 진입 화면들 (/auth/callback 은 제외 — 콜백이 스스로 분기해야 한다)
const ENTRY_PATHS = ['/', '/onboarding', '/login']

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  // landing.peakda.com 은 같은 Vercel 프로젝트에 붙인 서브도메인이다. 루트만 랜딩 페이지로 rewrite 하고,
  // 로그인 마커로 /map 에 보내는 아래 진입 화면 처리보다 먼저 둔다.
  // 호스트는 Host 헤더로 본다 — next dev 에서는 nextUrl.hostname 이 Host 와 무관하게 localhost 로 나온다.
  if (request.headers.get('host')?.startsWith('landing.') && pathname === '/') {
    return NextResponse.rewrite(new URL('/landing', request.url))
  }

  // 탐색 전체 목록(/explore/spots?section=X)은 섹션별 정적 페이지로 rewrite 한다 — 쿼리를 페이지에서 읽으면
  // 매 요청 서버 렌더링이 된다(app/explore/spots/[section]/page.tsx 참고). 로그인 여부와 무관해 맨 먼저 처리한다.
  if (pathname === '/explore/spots') {
    const section = toExploreSection(request.nextUrl.searchParams.get('section') ?? undefined)
    return NextResponse.rewrite(new URL(`/explore/spots/${section}`, request.url))
  }

  const hasMarker = request.cookies.get(AUTH_MARKER)?.value === '1'

  if (hasMarker) {
    if (ENTRY_PATHS.includes(pathname)) {
      return NextResponse.redirect(new URL(withUtmParams('/map', search), request.url))
    }
    return NextResponse.next()
  }

  if (!isProtectedPath(pathname)) return NextResponse.next()

  // 로그인 페이지로 보내지 않는다. 앱 안의 링크는 LoginGuard 가 이동 전에 막으므로
  // 여기 오는 건 주소 직접 입력·새로고침·외부 링크다. 지도를 띄우고 그 위에 로그인 바텀시트를 연다.
  // 로그인 후 원래 가려던 곳으로 돌아가도록 현재 위치를 one-shot 쿠키로 남긴다.
  const response = NextResponse.redirect(
    new URL(withUtmParams(`/map?${LOGIN_SHEET_QUERY}=1`, search), request.url)
  )
  // Next 15는 미들웨어 실행 전에 next-router-prefetch 헤더를 제거한다.
  // 앱 안 클릭은 LoginGuard가 복귀 경로를 남기므로 RSC fetch(empty)는 쿠키를 쓰지 않는다.
  // 주소 직접 입력·새로고침(document)과 Fetch Metadata 없는 WebView는 기존 동작을 유지한다.
  const isPrefetch =
    request.headers.has('next-router-prefetch') ||
    request.headers.get('purpose') === 'prefetch' ||
    request.headers.get('sec-purpose')?.split(';')[0] === 'prefetch'
  if (isPrefetch || request.headers.get('sec-fetch-dest') === 'empty') return response

  response.cookies.set(RETURN_TO, `${pathname}${search}`, {
    path: '/',
    maxAge: 600,
    sameSite: 'lax',
  })
  return response
}

// 미들웨어 실행은 Vercel Function CPU 로 과금된다. 할 일이 있는 요청에서만 실행되게 조건까지 여기서 거른다.
// 전체 경로를 받아 함수 안에서 통과시키면 그 통과도 과금된다 (2026-12-31 CPU 한도 초과로 운영 중단, 이슈 #252).
// Next 가 빌드할 때 정적으로 읽으므로 상수를 참조하지 못하고 값을 직접 적는다.
// PROTECTED_PATHS·AUTH_MARKER 를 바꾸면 함께 고친다 — 어긋나면 middleware.test.ts 가 실패한다.
export const config = {
  matcher: [
    '/explore/spots',
    { source: '/', has: [{ type: 'host', value: 'landing\\..*' }] },
    { source: '/', has: [{ type: 'cookie', key: 'peakda_auth', value: '1' }] },
    {
      source: '/(onboarding|login)',
      has: [{ type: 'cookie', key: 'peakda_auth', value: '1' }],
    },
    {
      source: '/my/(settings|records|saved|collection)/:path*',
      missing: [{ type: 'cookie', key: 'peakda_auth', value: '1' }],
    },
    {
      source: '/(record|notification|followers|following|users)/:path*',
      missing: [{ type: 'cookie', key: 'peakda_auth', value: '1' }],
    },
    {
      source: '/profile/edit/:path*',
      missing: [{ type: 'cookie', key: 'peakda_auth', value: '1' }],
    },
  ],
}
