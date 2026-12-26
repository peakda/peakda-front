import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { observeImpression } from './useImpression'

describe('observeImpression', () => {
  let notify: (ratio: number) => void
  const disconnect = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    disconnect.mockClear()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = (ratio) =>
            callback(
              [{ intersectionRatio: ratio } as IntersectionObserverEntry],
              {} as IntersectionObserver
            )
        }
        observe = vi.fn()
        disconnect = disconnect
      }
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('절반 이상 1초 보이면 한 번 부르고 관찰을 끝낸다', () => {
    const onImpression = vi.fn()
    observeImpression(document.createElement('div'), onImpression)
    notify(0.6)
    vi.advanceTimersByTime(999)
    expect(onImpression).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onImpression).toHaveBeenCalledTimes(1)
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('1초가 되기 전에 화면에서 벗어나면 세지 않고, 다시 보이면 처음부터 잰다', () => {
    const onImpression = vi.fn()
    observeImpression(document.createElement('div'), onImpression)
    notify(0.6)
    vi.advanceTimersByTime(700)
    notify(0.2)
    vi.advanceTimersByTime(1000)
    expect(onImpression).not.toHaveBeenCalled()
    notify(0.5)
    vi.advanceTimersByTime(1000)
    expect(onImpression).toHaveBeenCalledTimes(1)
  })

  it('관찰을 끝내면 기다리던 것도 취소한다', () => {
    const onImpression = vi.fn()
    const stop = observeImpression(document.createElement('div'), onImpression)
    notify(1)
    stop()
    vi.advanceTimersByTime(1000)
    expect(onImpression).not.toHaveBeenCalled()
  })

  it('IntersectionObserver 미지원 환경에서는 아무것도 하지 않는다', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const onImpression = vi.fn()
    observeImpression(document.createElement('div'), onImpression)()
    vi.advanceTimersByTime(1000)
    expect(onImpression).not.toHaveBeenCalled()
  })
})
