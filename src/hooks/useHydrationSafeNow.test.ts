import { act, createElement as h } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { getFestivalCardBadge } from '@/lib/utils/festivalStatus'
import { useHydrationSafeNow } from './useHydrationSafeNow'

afterEach(() => vi.useRealTimers())

function Badge({ renderedAt }: { renderedAt: number }) {
  const now = useHydrationSafeNow(renderedAt)
  return h('span', null, getFestivalCardBadge('2027-01-02', '2027-01-10', now)?.label)
}

it('전날 만든 HTML 도 어긋남 없이 하이드레이션하고, 끝나면 오늘 기준으로 바꾼다', async () => {
  const renderedAt = Date.parse('2026-12-30T23:00:00+09:00')
  vi.useFakeTimers({ now: Date.parse('2026-12-31T01:00:00+09:00'), toFake: ['Date'] })

  const container = document.createElement('div')
  container.innerHTML = renderToString(h(Badge, { renderedAt }))
  const serverBadge = container.firstElementChild
  expect(serverBadge?.textContent).toBe('D-3')

  const onRecoverableError = vi.fn()
  const root = await act(async () =>
    hydrateRoot(container, h(Badge, { renderedAt }), { onRecoverableError })
  )
  expect(onRecoverableError).not.toHaveBeenCalled()
  expect(container.firstElementChild).toBe(serverBadge)
  expect(serverBadge?.textContent).toBe('D-2')
  await act(async () => root.unmount())
})
