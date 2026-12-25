import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthCallbackHandler } from '@/app/auth/callback/_components/AuthCallbackHandler'
import { AUTH_MARKER_CHANGED_EVENT, isReloadingMarkerChange, setReturnTo } from '@/lib/auth/session'

const mocks = vi.hoisted(() => ({ router: { replace: vi.fn() }, locationReplace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }))
vi.mock('@/lib/analytics', () => ({ takeLoginProvider: () => 'kakao', track: vi.fn() }))

async function finishLogin(returnTo?: string) {
  if (returnTo) setReturnTo(returnTo)
  const reloading: boolean[] = []
  const listener = (event: Event) => reloading.push(isReloadingMarkerChange(event))
  window.addEventListener(AUTH_MARKER_CHANGED_EVENT, listener)
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(AuthCallbackHandler)))
  await act(async () => root.unmount())
  window.removeEventListener(AUTH_MARKER_CHANGED_EVENT, listener)
  return reloading
}

describe('AuthCallbackHandler', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }))
    vi.stubGlobal('location', { replace: mocks.locationReplace })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('이벤트 앱으로 돌아갈 때는 전체 로드로 이동한다', async () => {
    expect(await finishLogin('/winter/bingo?a=1')).toEqual([true])
    expect(mocks.locationReplace).toHaveBeenCalledWith('/winter/bingo?a=1')
    expect(mocks.router.replace).not.toHaveBeenCalled()
  })

  it('이 앱의 화면으로 돌아갈 때는 라우터로 이동한다', async () => {
    expect(await finishLogin('/my/saved')).toEqual([false])
    expect(mocks.router.replace).toHaveBeenCalledWith('/my/saved')
    expect(await finishLogin()).toEqual([false])
    expect(mocks.router.replace).toHaveBeenLastCalledWith('/map')
    expect(mocks.locationReplace).not.toHaveBeenCalled()
  })
})
