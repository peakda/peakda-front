import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMapPrefetch } from './useMapPrefetch'

const router = vi.hoisted(() => ({ prefetch: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/lib/auth/session', () => ({ hasAuthMarker: () => true }))
let root: Root
let container: HTMLElement
let connection: { effectiveType?: string; saveData?: boolean }

function Component({ tiles, pins }: { tiles: boolean; pins: boolean }) {
  const events = useMapPrefetch(tiles, pins)
  return h('a', { href: '/feed', ...events })
}

const render = (tiles: boolean, pins: boolean) =>
  act(async () => root.render(h(Component, { tiles, pins })))

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  router.prefetch.mockClear()
  connection = {}
  Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  Reflect.deleteProperty(navigator, 'connection')
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('지도 링크 prefetch', () => {
  it('타일과 핀을 모두 기다리고 경로별로 요청 시작을 나눈다', async () => {
    await render(true, false)
    vi.advanceTimersByTime(5000)
    await render(false, true)
    vi.advanceTimersByTime(5000)
    expect(router.prefetch).not.toHaveBeenCalled()
    await render(true, true)
    expect(router.prefetch).not.toHaveBeenCalled()
    vi.advanceTimersToNextTimer()
    expect(router.prefetch.mock.calls).toEqual([['/explore']])
    vi.advanceTimersByTime(5000)
    expect(router.prefetch.mock.calls.flat()).toEqual([
      '/explore',
      '/feed',
      '/search',
      '/my',
      '/record',
    ])
  })

  it.each([{ effectiveType: '3g' }, { saveData: true }])(
    '느린 망·데이터 절약 시 선택한 경로만 한 번 받는다 %o',
    async (network) => {
      Object.assign(connection, network)
      await render(true, true)
      vi.advanceTimersByTime(5000)
      expect(router.prefetch).not.toHaveBeenCalled()
      const link = container.querySelector('a')!
      link.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      link.dispatchEvent(new Event('focusin', { bubbles: true }))
      expect(router.prefetch.mock.calls).toEqual([['/feed']])
    }
  )

  it('이탈하면 남은 작업을 취소한다', async () => {
    await render(true, true)
    await act(async () => root.render(null))
    vi.advanceTimersByTime(5000)
    expect(router.prefetch).not.toHaveBeenCalled()
  })
})
