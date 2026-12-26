'use client'

import { useCardNewsInfinite } from '@/api/facades/card-news'
import { ExploreStoryCard } from '@/app/explore/_components/ExploreStoryCard'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { Header } from '@/components/ui/layout/Header'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { track } from '@/lib/analytics'
import { flattenPages } from '@/lib/utils/infinitePages'
import { shouldLoadMore } from '@/lib/utils/myRecords'

// SCR-022d 계절 이야기 모음. 노출 중인 글 + 노출이 끝났지만 '모음에 남기기'를 켠 글, 최신순.
export function StoriesClient() {
  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useCardNewsInfinite('SEASON_STORY')
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetchingNextPage, isFetchNextPageError)
  )
  const stories = flattenPages(data)
  const total = data?.pages[0]?.totalElements ?? 0

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-12">
      <div className="h-12">
        <Header
          className="h-12"
          left={
            <div className="flex items-center gap-2">
              <LeftArrow />
              <h1 className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
                계절 이야기
              </h1>
            </div>
          }
        />
      </div>

      {isLoading && <QueryFeedback state="loading" />}
      {isError && !data && <QueryFeedback state="error" onRetry={() => void refetch()} />}
      {data && stories.length === 0 && (
        <p className="text-text-tertiary py-24 text-center text-sm">아직 계절 이야기가 없어요</p>
      )}
      {stories.length > 0 && (
        <>
          <p className="text-text-tertiary px-4 pt-1 pb-3 text-xs leading-[1.4] font-medium tracking-[0.01em]">
            이야기 {total}개 · 최신순
          </p>
          <ul className="grid grid-cols-2 gap-x-[11px] gap-y-6 px-4 pb-6">
            {stories.map((card, idx) => (
              <li key={card.id}>
                <ExploreStoryCard
                  card={card}
                  size="small"
                  from="archive"
                  onOpen={() =>
                    track('explore_card_click', {
                      section: 'season_story',
                      item_id: card.id,
                      position: idx,
                      view: 'list',
                    })
                  }
                />
              </li>
            ))}
          </ul>
          <InfiniteScrollFooter
            sentinelRef={sentinelRef}
            isLoading={isFetchingNextPage}
            onRetry={isFetchNextPageError ? () => void fetchNextPage() : undefined}
          />
        </>
      )}
    </div>
  )
}
