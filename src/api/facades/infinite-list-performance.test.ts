import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useIsLoggedIn } from '@/hooks/useIsLoggedIn'
import { afterEach, expect, it, vi } from 'vitest'
import { useFeedListInfinite } from './feed'
import { useExploreSpotsInfinite } from './explore'
import { feedListApi } from './feed-list'
import { exploreSpotsApi } from './explore-spots'

vi.mock('@/hooks/useIsLoggedIn', () => ({ useIsLoggedIn: vi.fn(() => false) }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('./feed-list', () => ({ feedListApi: vi.fn() }))
vi.mock('./explore-spots', () => ({ exploreSpotsApi: vi.fn() }))

afterEach(() => vi.resetAllMocks())

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })

it('로그인 피드 첫 페이지가 SSR과 같아도 포커스 복귀로 5페이지를 재조회하지 않는다', async () => {
  vi.mocked(useIsLoggedIn).mockReturnValue(true)
  const client = new QueryClient()
  const first = { content: [], page: 0, size: 20, totalElements: 100, totalPages: 5, hasNext: true }
  const api = vi.mocked(feedListApi)
  api.mockImplementation(async ({ pageRequest }) => {
    const page = pageRequest?.page ?? 0
    return { ...first, page, hasNext: page < 4 }
  })
  let fetchNext!: () => Promise<unknown>
  function Feed() {
    fetchNext = useFeedListInfinite('ALL', first).fetchNextPage
    return null
  }
  const root = createRoot(document.createElement('div'))
  try {
    await act(async () => root.render(h(QueryClientProvider, { client }, h(Feed))))
    await flush()
    expect(api).toHaveBeenCalledTimes(1)
    for (let i = 1; i < 5; i++) {
      await act(async () => {
        await fetchNext()
      })
    }
    expect(api.mock.calls.map(([params]) => params.pageRequest?.page)).toEqual([0, 1, 2, 3, 4])
    api.mockClear()
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await flush()
    expect(api).not.toHaveBeenCalled()
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['/api/v2/feed'] })
    })
    expect(api).toHaveBeenCalledTimes(5)
  } finally {
    await act(async () => root.unmount())
    focusManager.setFocused(undefined)
    client.clear()
  }
})

it.each(['feed', 'explore'] as const)(
  '%s: 명시적 무효화는 모든 페이지를 갱신하고 signal 을 전달한다',
  async (surface) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const key =
      surface === 'feed'
        ? ['/api/v2/feed', 'infinite', 'ALL', null]
        : ['/api/explore/spots', 'infinite', 'PEAK_NOW', null]
    const page = { content: [], page: 0, size: 20, totalElements: 40, totalPages: 2, hasNext: true }
    client.setQueryData(
      key,
      { pages: [page, { ...page, page: 1, hasNext: false }], pageParams: [0, 1] },
      { updatedAt: 1 }
    )
    const api = surface === 'feed' ? vi.mocked(feedListApi) : vi.mocked(exploreSpotsApi)
    api.mockImplementation(async (params) => ({ ...page, page: params.pageRequest?.page ?? 0 }))
    function Feed() {
      useFeedListInfinite('ALL')
      return null
    }
    function Explore() {
      useExploreSpotsInfinite('PEAK_NOW')
      return null
    }
    const root = createRoot(document.createElement('div'))
    try {
      await act(async () =>
        root.render(h(QueryClientProvider, { client }, h(surface === 'feed' ? Feed : Explore)))
      )
      await flush()
      api.mockClear()
      await act(async () => {
        await client.invalidateQueries({ queryKey: key })
      })
      expect(api).toHaveBeenCalledTimes(2)
      for (const call of api.mock.calls) expect(call[1]?.signal).toBeInstanceOf(AbortSignal)
    } finally {
      await act(async () => root.unmount())
      client.clear()
    }
  }
)
