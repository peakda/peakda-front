import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { useInfiniteScroll } from './useInfiniteScroll'

afterEach(() => vi.unstubAllGlobals())

it('여백을 넘기지 않으면 400px, 넘기면 그 값만큼 앞서 관찰한다', async () => {
  const margins: (string | undefined)[] = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(_callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        margins.push(options?.rootMargin)
      }
      observe() {}
      disconnect() {}
    }
  )
  function List({ margin }: { margin?: string }) {
    return h('div', { ref: useInfiniteScroll(() => {}, true, margin) })
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(h(List, {})))
  await act(async () => root.render(h(List, { margin: '0px 0px 200% 0px' })))
  await act(async () => root.unmount())
  expect(margins).toEqual(['0px 0px 400px 0px', '0px 0px 200% 0px'])
})
