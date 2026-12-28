'use client'

import Link from 'next/link'
import { ExploreFestivalCard } from '@/app/explore/_components/ExploreFestivalCard'
import { useExplorePastFestivalsInfinite } from '@/api/facades/explore'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'
import { shouldLoadMore } from '@/lib/utils/myRecords'
import { YearPopover } from './YearPopover'

interface PastFestivalsProps {
  // 주소(?year=&month=)에서 읽은 값. 없으면 서버가 가장 최근 달을 고른다.
  year?: number
  month?: number
  onChange: (year: number, month?: number) => void
}

// SCR-022f 지난 축제. 연도·월은 서버가 '축제가 있는 것만' 내려준다('전체' 없음).
// '내년 일정 알림 안내' 상자는 기능이 정해지지 않아 넣지 않았다.
export function PastFestivals({ year, month, onChange }: PastFestivalsProps) {
  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useExplorePastFestivalsInfinite(year, month)
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetchingNextPage, isFetchNextPageError)
  )

  // 아래 isError 분기 뒤에는 타입이 좁혀져 쓸 수 없어 먼저 만들어 둔다.
  const retryNextPage = isFetchNextPageError ? () => void fetchNextPage() : undefined

  if (isLoading) return <QueryFeedback state="loading" />
  if (isError) return <QueryFeedback state="error" onRetry={() => void refetch()} />

  const first = data?.pages[0]
  const selectedYear = first?.year
  const selectedMonth = first?.month
  if (!first || selectedYear == null || first.years.length === 0) {
    return (
      <div className="flex h-96 items-center justify-center py-6 text-center">
        <p className="text-text-primary text-lg font-semibold">지난 축제가 없어요</p>
      </div>
    )
  }

  const festivals = data.pages.flatMap((page) => page?.items.content ?? [])

  return (
    <>
      {/* 연도 목록이 잘리지 않게 연도 버튼은 가로 스크롤 영역 밖에 둔다. */}
      <div className="flex items-center gap-1.5 py-2 pl-4">
        <YearPopover years={first.years} value={selectedYear} onChange={(next) => onChange(next)} />
        <div className="bg-border-primary h-4 w-px shrink-0" />
        <div className="flex gap-1.5 overflow-x-auto pr-4">
          {first.months.map((item) => {
            const active = item === selectedMonth
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(selectedYear, item)}
                className={cn(
                  'flex h-7 shrink-0 cursor-pointer items-center rounded-full px-2 text-sm leading-[1.5]',
                  active
                    ? 'bg-brand-secondary text-text-primary-inverse font-bold'
                    : 'text-text-tertiary font-medium'
                )}
              >
                {item}월
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex justify-between px-4 pt-1 pb-3 text-xs leading-[1.4] font-medium tracking-[0.01em]">
        <p className="text-text-tertiary">
          {selectedMonth != null && `${selectedMonth}월 `}축제 {first.items.totalElements}개
        </p>
        <p className="text-text-secondary">최근 끝난 순</p>
      </div>
      <ul className="grid grid-cols-2 gap-[11px] px-4">
        {festivals.map((item, idx) => (
          <li key={item.festivalId}>
            <Link
              href={`/festivals/${item.festivalId}`}
              onClick={() =>
                track('explore_card_click', {
                  section: 'festival',
                  item_id: item.festivalId,
                  position: idx,
                  view: 'list',
                })
              }
            >
              <ExploreFestivalCard festival={item} size="small" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="pb-[52px]">
        <InfiniteScrollFooter
          sentinelRef={sentinelRef}
          isLoading={isFetchingNextPage}
          onRetry={retryNextPage}
        />
      </div>
    </>
  )
}
