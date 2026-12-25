import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_MARKER_CHANGED_EVENT,
  hasAuthMarker,
  isEventAppPath,
  isReloadingMarkerChange,
  keepReturnToForSignup,
  setAuthMarker,
  setReturnTo,
  takeReturnTo,
  takeSignupReturnTo,
} from '@/lib/auth/session'

function captureMarkerChange(action: () => void): Event {
  let captured: Event | null = null
  const listener = (event: Event) => {
    captured = event
  }
  window.addEventListener(AUTH_MARKER_CHANGED_EVENT, listener)
  action()
  window.removeEventListener(AUTH_MARKER_CHANGED_EVENT, listener)
  if (!captured) throw new Error('마커 변경 이벤트가 발생하지 않았다')
  return captured
}

describe('setAuthMarker', () => {
  afterEach(() => {
    document.cookie = 'peakda_auth=; path=/; max-age=0'
  })

  it('마커를 심고 변경을 알린다. 기본은 전체 로드가 아니다', () => {
    const event = captureMarkerChange(() => setAuthMarker())

    expect(hasAuthMarker()).toBe(true)
    expect(isReloadingMarkerChange(event)).toBe(false)
  })

  it('곧바로 전체 로드로 떠나면 알림에 그 사실을 싣는다', () => {
    const event = captureMarkerChange(() => setAuthMarker({ reloading: true }))

    expect(hasAuthMarker()).toBe(true)
    expect(isReloadingMarkerChange(event)).toBe(true)
  })

  it('세부 정보가 없는 이벤트는 전체 로드로 보지 않는다', () => {
    expect(isReloadingMarkerChange(new Event(AUTH_MARKER_CHANGED_EVENT))).toBe(false)
  })
})

describe('isEventAppPath', () => {
  it('이벤트 앱의 경로와 하위 경로만 고른다', () => {
    for (const path of [
      '/winter',
      '/winter?tab=1',
      '/winter/bingo/3?a=1#x',
      '/sunrise',
      '/sunrise/map',
    ]) {
      expect(isEventAppPath(path)).toBe(true)
    }
    for (const path of [
      '/map',
      '/winters',
      '/sunrise-2027',
      '/map?next=/winter',
      '/spot/winter',
      '/\\evil.com/winter',
    ]) {
      expect(isEventAppPath(path)).toBe(false)
    }
  })
})

describe('가입 후 돌아갈 주소', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.cookie = 'peakda_return_to=; path=/; max-age=0'
  })

  it('이벤트 앱에서 왔으면 쿼리까지 그대로 돌려주고 한 번만 쓴다', () => {
    setReturnTo('/winter/bingo?entry=my&start=1')
    expect(takeSignupReturnTo()).toBe('/winter/bingo?entry=my&start=1')
    expect(takeSignupReturnTo()).toBe('/map')
  })

  it('이벤트 앱이 아니면 지도로 보내고 남은 주소를 지운다', () => {
    setReturnTo('/spot/3')
    expect(takeSignupReturnTo()).toBe('/map')
    expect(takeReturnTo()).toBeNull()
  })

  it('외부로 해석될 수 있는 주소는 쓰지 않는다', () => {
    for (const path of [
      '//evil.com/winter',
      '/\\evil.com/winter',
      '/\t/evil.com/winter',
      'https://evil.com/winter',
      '/winter.evil.com',
    ]) {
      setReturnTo(path)
      expect(takeSignupReturnTo()).toBe('/map')
    }
    for (const path of ['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com']) {
      setReturnTo(path)
      expect(takeReturnTo()).toBeNull()
    }
  })

  it('가입을 시작하면 이벤트 앱 주소만 한 시간으로 늘린다', () => {
    setReturnTo('/winter/bingo')
    const write = vi.spyOn(document, 'cookie', 'set')
    keepReturnToForSignup()
    expect(write).toHaveBeenCalledWith(expect.stringContaining('max-age=3600'))
    expect(takeSignupReturnTo()).toBe('/winter/bingo')

    setReturnTo('/spot/3')
    write.mockClear()
    keepReturnToForSignup()
    expect(write).not.toHaveBeenCalled()
  })
})
