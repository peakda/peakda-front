import { act, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type Link from 'next/link'
import { clearAuthMarker, setAuthMarker } from '@/lib/auth/session'
import { ProtectedLink, ProtectedLinkProvider } from './ProtectedLink'

vi.mock('next/link', () => ({
  default: ({ href, prefetch, children }: ComponentProps<typeof Link>) => (
    <a href={String(href)} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}))

it('보호 링크는 로그인할 때만 원래 prefetch 설정을 쓰고 로그아웃하면 다시 끈다', async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  const values = () => Array.from(container.querySelectorAll('a'), (a) => a.dataset.prefetch)
  try {
    await act(async () => {
      root.render(
        <ProtectedLinkProvider>
          <ProtectedLink href="/users/10">작성자</ProtectedLink>
          <ProtectedLink href="/record" prefetch="auto">
            기록
          </ProtectedLink>
          <ProtectedLink href="/my/saved" prefetch={false}>
            저장
          </ProtectedLink>
        </ProtectedLinkProvider>
      )
    })
    expect(values()).toEqual(['false', 'false', 'false'])
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/users/10')
    await act(async () => setAuthMarker())
    expect(values()).toEqual(['undefined', 'auto', 'false'])
    await act(async () => clearAuthMarker())
    expect(values()).toEqual(['false', 'false', 'false'])
  } finally {
    await act(async () => root.unmount())
    clearAuthMarker()
  }
})
