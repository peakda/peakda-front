'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { ExploreFestivalItem } from '@/api/facades/generated/peakdaApi.schemas'
import { Carousel, CarouselItem } from '@/components/ui/display/Carousel'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'
import { matchesFestivalTiming, type FestivalTimingFilter } from '@/lib/utils/festivalStatus'
import { ExploreFestivalCard } from './ExploreFestivalCard'
import { ExploreSectionHeader } from './ExploreSectionHeader'

const FILTERS: { value: FestivalTimingFilter; label: string }[] = [
  { value: 'ongoing', label: '진행중' },
  { value: 'weekend', label: '이번 주말' },
  { value: 'upcoming', label: '곧 시작' },
]

// 첫 화면에 카드 1장 + 2번째 일부가 보인다. 이 2장만 이미지를 먼저 받는다.
const EAGER_CARD_IMAGES = 2

interface ExploreFestivalSectionProps {
  festivals: ExploreFestivalItem[]
  // 서버가 HTML 을 만든 시각(useHydrationSafeNow)
  renderedAt: number
}

// SCR-022 v4 '이번 주 축제'. 칩은 0개면 숨긴다(SCR-022e 명세).
// 서버 탐색 응답은 진행 중 축제만 주므로 '곧 시작'은 백엔드가 시작 전 축제를 줄 때까지 늘 숨겨진다.
export function ExploreFestivalSection({ festivals, renderedAt }: ExploreFestivalSectionProps) {
  const now = useHydrationSafeNow(renderedAt)
  const filters = FILTERS.map((filter) => {
    const items = festivals.filter((f) =>
      matchesFestivalTiming(filter.value, f.startsOn, f.endsOn, now)
    )
    return { ...filter, items }
  }).filter((filter) => filter.items.length > 0)
  const [selected, setSelected] = useState<FestivalTimingFilter | null>(null)
  const active = filters.find((f) => f.value === selected) ?? filters[0]

  return (
    <section className="flex flex-col gap-3 py-6">
      <ExploreSectionHeader
        title="이번 주 축제"
        href={festivals.length > 0 ? '/explore/festivals' : undefined}
        section="festival"
        className="px-4"
      />
      {!active ? (
        <p className="text-text-tertiary px-4 py-8 text-center text-sm">진행 중인 축제가 없어요</p>
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto px-4">
            {filters.map((filter) => {
              const isActive = filter.value === active.value
              return (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelected(filter.value)}
                  className={cn(
                    'flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-full px-2 py-1 text-sm leading-[1.5] whitespace-nowrap',
                    isActive
                      ? 'bg-brand-secondary text-text-primary-inverse font-bold'
                      : 'bg-bg-tertiary-70 text-text-tertiary font-medium'
                  )}
                >
                  {filter.label} {filter.items.length}
                </button>
              )
            })}
          </div>
          {/* key: 칩을 바꾸면 캐러셀을 처음 위치에서 다시 그린다. */}
          <Carousel key={active.value} className="pl-4" eagerImageCount={EAGER_CARD_IMAGES}>
            {active.items.map((festival, idx) => (
              <CarouselItem key={festival.festivalId} className="flex-[0_0_266px] pr-3">
                <Link
                  href={`/festivals/${festival.festivalId}`}
                  onClick={() =>
                    track('explore_card_click', {
                      section: 'festival',
                      item_id: festival.festivalId,
                      position: idx,
                      view: 'main',
                    })
                  }
                  className="block"
                >
                  <ExploreFestivalCard festival={festival} now={now} />
                </Link>
              </CarouselItem>
            ))}
          </Carousel>
        </>
      )}
    </section>
  )
}
