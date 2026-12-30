import { act } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FeedRecordSummaryResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { FeedPostSlot } from './FeedPostSlot'

const track = vi.hoisted(() => vi.fn())
vi.mock('@/lib/analytics', () => ({ track }))
// 카드 내부 대신 자리가 카드에 넘기는 값만 본다.
vi.mock('@/app/feed/_components/FeedPostCard', () => ({
  FeedPostCard: ({
    record,
    initialPhotoIndex,
    onPhotoChange,
  }: {
    record: { id: number }
    initialPhotoIndex: number
    onPhotoChange: (index: number) => void
  }) => (
    <button type="button" data-card={record.id} onClick={() => onPhotoChange(2)}>
      {initialPhotoIndex}
    </button>
  ),
}))

let notifyRange: (element: Element, isIntersecting: boolean) => void
let container: HTMLDivElement
let root: Root | undefined

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        // 노출 집계용 observer(threshold)와 구분한다.
        if (options?.rootMargin === '150% 0px') {
          notifyRange = (target, isIntersecting) =>
            callback(
              [{ target, isIntersecting } as unknown as IntersectionObserverEntry],
              this as unknown as IntersectionObserver
            )
        }
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  container = document.createElement('div')
  document.body.append(container)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = undefined
  container.remove()
  vi.unstubAllGlobals()
  track.mockClear()
})

const createRecord = (id: number) =>
  ({
    id,
    user: { id: 1, nickname: '피크', following: false },
    plants: [],
    photos: [{ url: 'a.jpg' }, { url: 'b.jpg' }, { url: 'c.jpg' }],
    reactions: { items: [], hasMore: false },
  }) as unknown as FeedRecordSummaryResponse

const slots = (
  <>
    {[1, 2, 3].map((id, idx) => (
      <FeedPostSlot
        key={id}
        record={createRecord(id)}
        isOwner={false}
        onEdit={() => {}}
        onDelete={() => {}}
        isFirst={idx === 0}
      />
    ))}
  </>
)
const cardIds = () =>
  [...container.querySelectorAll('[data-card]')].map((card) => card.getAttribute('data-card'))
const slotOf = (index: number) => container.children[index]

it('서버 HTML 에는 카드를 모두 담고, 하이드레이션 뒤 멀리 있는 카드만 지운다', async () => {
  container.innerHTML = renderToString(slots)
  expect(cardIds()).toEqual(['1', '2', '3'])

  const onRecoverableError = vi.fn()
  await act(async () => {
    root = hydrateRoot(container, slots, { onRecoverableError })
  })
  expect(onRecoverableError).not.toHaveBeenCalled()
  expect(cardIds()).toEqual(['1', '2', '3'])

  await act(async () => notifyRange(slotOf(2), false))
  expect(cardIds()).toEqual(['1', '2'])
  // 자리와 상세 링크는 남는다.
  expect(container.children).toHaveLength(3)
  expect(slotOf(2).querySelector('a')?.getAttribute('href')).toBe('/feed/3')
})

it('카드를 지웠다 다시 그려도 보던 사진 번호를 넘기고, 사진 넘김은 한 번만 집계한다', async () => {
  root = createRoot(container)
  await act(async () => root?.render(slots))
  // 클라이언트에서 처음 그릴 때는 첫 카드만 바로 그린다.
  expect(cardIds()).toEqual(['1'])

  const swipe = () => slotOf(1).querySelector('button')?.click()
  await act(async () => notifyRange(slotOf(1), true))
  await act(async () => swipe())
  await act(async () => notifyRange(slotOf(1), false))
  expect(cardIds()).toEqual(['1'])

  await act(async () => notifyRange(slotOf(1), true))
  expect(slotOf(1).querySelector('button')?.textContent).toBe('2')
  await act(async () => swipe())
  expect(track.mock.calls.filter(([name]) => name === 'feed_photo_swipe')).toHaveLength(1)
})
