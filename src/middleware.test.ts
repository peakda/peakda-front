// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { config, middleware } from '@/middleware'
import { AUTH_MARKER, PROTECTED_PATHS, RETURN_TO } from '@/lib/auth/session'

const request = (path: string, loggedIn = false) => {
  const req = new NextRequest(new URL(path, 'https://www.peakda.com'))
  if (loggedIn) req.cookies.set(AUTH_MARKER, '1')
  return req
}

const location = (res: Response) => res.headers.get('location')

describe('middleware', () => {
  it('비로그인은 공개 화면을 그대로 통과한다', () => {
    for (const path of ['/', '/map', '/spot/1', '/my', '/search']) {
      expect(location(middleware(request(path)))).toBeNull()
    }
  })

  it('비로그인이 보호 경로로 오면 지도 + 로그인 시트로 보내고 돌아올 위치를 남긴다', () => {
    const res = middleware(request('/my/saved?tab=spot'))

    expect(location(res)).toBe('https://www.peakda.com/map?login=1')
    expect(res.cookies.get(RETURN_TO)?.value).toBe('/my/saved?tab=spot')
  })

  it.each([
    ['next-router-prefetch', '1'],
    ['purpose', 'prefetch'],
    ['sec-purpose', 'prefetch;prerender'],
    ['sec-fetch-dest', 'empty'],
  ])('보호 경로의 %s 사전 요청은 차단하되 복귀 쿠키를 변경하지 않는다', (header, value) => {
    const req = request('/users/10')
    req.cookies.set(RETURN_TO, '/record')
    req.headers.set(header, value)
    const res = middleware(req)
    expect(location(res)).toBe('https://www.peakda.com/map?login=1')
    expect(res.cookies.has(RETURN_TO)).toBe(false)
  })

  it('브라우저 문서 이동은 복귀 경로를 남긴다', () => {
    const req = request('/record')
    req.headers.set('sec-fetch-dest', 'document')
    expect(middleware(req).cookies.get(RETURN_TO)?.value).toBe('/record')
  })

  it('보호 경로의 하위 경로도 막지만, 이름만 비슷한 경로는 막지 않는다', () => {
    expect(location(middleware(request('/record/12/edit')))).toContain('/map?login=1')
    expect(location(middleware(request('/recordings')))).toBeNull()
  })

  it('로그인 상태로 진입 화면에 오면 지도로 보낸다', () => {
    for (const path of ['/', '/onboarding', '/login']) {
      expect(location(middleware(request(path, true)))).toBe('https://www.peakda.com/map')
    }
  })

  it('지도로 보낼 때 링크의 utm_* 는 이어 붙이고 다른 쿼리는 버린다', () => {
    expect(location(middleware(request('/?utm_source=kakao&utm_medium=social&x=1', true)))).toBe(
      'https://www.peakda.com/map?utm_source=kakao&utm_medium=social'
    )
    expect(location(middleware(request('/my/saved?tab=spot&utm_source=kakao')))).toBe(
      'https://www.peakda.com/map?login=1&utm_source=kakao'
    )
  })

  it('탐색 전체 목록은 로그인 여부와 무관하게 섹션 경로로 rewrite 하고, 모르는 섹션은 PEAK_NOW 로 보낸다', () => {
    const rewrite = (res: Response) => res.headers.get('x-middleware-rewrite')

    expect(rewrite(middleware(request('/explore/spots')))).toBe(
      'https://www.peakda.com/explore/spots/PEAK_NOW'
    )
    expect(rewrite(middleware(request('/explore/spots?section=NEXT_WEEK', true)))).toBe(
      'https://www.peakda.com/explore/spots/NEXT_WEEK'
    )
    expect(rewrite(middleware(request('/explore/spots?section=unknown')))).toBe(
      'https://www.peakda.com/explore/spots/PEAK_NOW'
    )
    expect(rewrite(middleware(request('/explore')))).toBeNull()
  })

  it('landing 서브도메인의 루트는 로그인 여부와 무관하게 랜딩 페이지로 rewrite 한다', () => {
    const landing = (loggedIn: boolean) => {
      const req = new NextRequest(new URL('/', 'https://landing.peakda.com'), {
        headers: { host: 'landing.peakda.com' },
      })
      if (loggedIn) req.cookies.set(AUTH_MARKER, '1')
      return middleware(req)
    }

    for (const loggedIn of [false, true]) {
      const res = landing(loggedIn)
      expect(res.headers.get('x-middleware-rewrite')).toBe('https://landing.peakda.com/landing')
      expect(location(res)).toBeNull()
    }
  })

  it('로그인 상태는 보호 경로와 로그인 콜백을 그대로 통과한다', () => {
    expect(location(middleware(request('/my/saved', true)))).toBeNull()
    expect(location(middleware(request('/auth/callback', true)))).toBeNull()
  })
})

// 미들웨어 실행은 과금되므로, 할 일이 있는 요청에서만 실행돼야 한다.
describe('middleware matcher', () => {
  const runs = (path: string, loggedIn = false, host = 'www.peakda.com') =>
    unstable_doesMiddlewareMatch({
      config,
      url: `https://${host}${path}`,
      headers: { host },
      cookies: loggedIn ? { [AUTH_MARKER]: '1' } : {},
    })

  it.each([
    '/map',
    '/feed',
    '/feed/1',
    '/spot/1',
    '/spot/1/feed',
    '/festivals/1',
    '/explore',
    '/explore/festivals',
    '/creators/1',
    '/search',
    '/my',
    '/profile',
    '/auth/callback',
    '/recordings',
    '/sunrise',
    '/winter/1',
  ])('공개 화면 %s 는 로그인 여부와 무관하게 실행하지 않는다', (path) => {
    expect(runs(path)).toBe(false)
    expect(runs(path, true)).toBe(false)
  })

  it.each(PROTECTED_PATHS)('보호 경로 %s 는 비로그인일 때만 실행한다', (path) => {
    for (const target of [path, `${path}/12`, `${path}/12/edit`, `${path}?tab=spot`]) {
      expect(runs(target)).toBe(true)
      expect(runs(target, true)).toBe(false)
    }
  })

  it.each(['/', '/onboarding', '/login'])('진입 화면 %s 는 로그인 상태일 때만 실행한다', (path) => {
    expect(runs(path)).toBe(false)
    expect(runs(path, true)).toBe(true)
  })

  it('탐색 전체 목록과 landing 서브도메인의 루트는 항상 실행한다', () => {
    for (const loggedIn of [false, true]) {
      expect(runs('/explore/spots?section=NEXT_WEEK', loggedIn)).toBe(true)
      expect(runs('/', loggedIn, 'landing.peakda.com')).toBe(true)
    }
  })
})
