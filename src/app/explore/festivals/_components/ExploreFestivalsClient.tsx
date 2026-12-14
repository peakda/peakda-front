'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { ExploreFestivalCard } from '@/app/explore/_components/ExploreFestivalCard'
import { useExploreFestivals } from '@/api/facades/explore'
import type { ExploreFestivalListResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { cn } from '@/lib/utils/cn'
import { matchesFestivalTiming, type FestivalTimingFilter } from '@/lib/utils/festivalStatus'
import { track } from '@/lib/analytics'
import { PastFestivals } from './PastFestivals'

type FestivalFilter = 'all' | FestivalTimingFilter

// 탐색 메인 '이번 주 축제' 칩과 같은 기준(SCR-022e 명세 2).
const TIMING_FILTERS: { value: FestivalTimingFilter; label: string }[] = [
  { value: 'ongoing', label: '진행중' },
  { value: 'weekend', label: '이번 주말' },
  { value: 'upcoming', label: '곧 시작' },
]

const TABS = [
  { value: 'upcoming', label: '열리는 축제' },
  { value: 'past', label: '지난 축제' },
] as const

// 주소에 담는 화면 상태. 예) /explore/festivals?tab=past&year=2026&month=11
interface FestivalsQuery {
  tab: (typeof TABS)[number]['value']
  year?: number
  month?: number
}

const toPositiveInt = (value: string | null) => {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

interface ExploreFestivalsClientProps {
  // 서버에서 받은 첫 응답. 조회 실패(빌드 중 API 장애 등)면 null 이고 클라이언트가 다시 조회한다.
  initialFestivals: ExploreFestivalListResponse | null
}

// SCR-022e 열리는 축제. 순서(진행중 → 종료일 가까운 순)는 서버 정렬을 그대로 쓴다.
function UpcomingFestivals({ initialFestivals }: ExploreFestivalsClientProps) {
  // 페이징 없이 전량 내려온다.
  const { data, isLoading } = useExploreFestivals(undefined, initialFestivals ?? undefined)
  const festivals = data?.items ?? []
  // 날짜 미정 축제는 서버가 맨 뒤에 붙여 준다. 칩 분류에서는 뺀다.
  const confirmed = festivals.filter((festival) => festival.isDateConfirmed)
  const [filter, setFilter] = useState<FestivalFilter>('all')

  if (isLoading) return null
  if (festivals.length === 0) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-2 py-6 text-center">
        <p className="text-text-primary text-lg font-semibold">진행 중인 축제가 없어요</p>
        <p className="text-text-tertiary text-base">다음 축제 소식을 기다려주세요</p>
      </div>
    )
  }

  // 0개인 칩은 숨긴다.
  const timingChips = TIMING_FILTERS.map((item) => ({
    ...item,
    festivals: confirmed.filter((festival) =>
      matchesFestivalTiming(item.value, festival.startsOn, festival.endsOn)
    ),
  })).filter((item) => item.festivals.length > 0)
  // 고른 칩이 다시 조회한 뒤 0개가 되어 사라지면 '전체'로 돌아간다.
  const activeChip = timingChips.find((item) => item.value === filter)
  const visibleFestivals = activeChip ? activeChip.festivals : festivals

  const chipClass = (active: boolean) =>
    cn(
      'flex h-7 shrink-0 cursor-pointer items-center rounded-full px-2 text-sm leading-[1.5]',
      active
        ? 'bg-brand-secondary text-text-primary-inverse font-bold'
        : 'text-text-tertiary font-medium'
    )

  return (
    <>
      <div className="flex gap-1.5 overflow-x-auto px-4 py-2">
        <button
          type="button"
          aria-pressed={!activeChip}
          onClick={() => setFilter('all')}
          className={chipClass(!activeChip)}
        >
          전체
        </button>
        {timingChips.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={item === activeChip}
            onClick={() => setFilter(item.value)}
            className={chipClass(item === activeChip)}
          >
            {item.label} {item.festivals.length}
          </button>
        ))}
      </div>
      <div className="flex justify-between px-4 pt-1 pb-3 text-xs leading-[1.4] font-medium tracking-[0.01em]">
        <p className="text-text-tertiary">축제 {visibleFestivals.length}개</p>
        <p className="text-text-secondary">끝나는 날 가까운 순</p>
      </div>
      <ul className="grid grid-cols-2 gap-[11px] px-4 pb-6">
        {visibleFestivals.map((item, idx) => (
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
    </>
  )
}

interface ExploreFestivalsViewProps extends ExploreFestivalsClientProps {
  query: FestivalsQuery
  onQueryChange: (query: FestivalsQuery) => void
}

function ExploreFestivalsView({
  initialFestivals,
  query,
  onQueryChange,
}: ExploreFestivalsViewProps) {
  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-12">
      <div className="h-12">
        <Header
          className="h-12"
          left={
            <div className="flex items-center gap-2">
              <LeftArrow />
              <h1 className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
                축제
              </h1>
            </div>
          }
        />
      </div>

      <div role="tablist" className="border-border-primary flex border-b px-4">
        {TABS.map((tab) => {
          const active = tab.value === query.tab
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onQueryChange({ tab: tab.value })}
              className={cn(
                '-mb-px flex h-9 flex-1 cursor-pointer items-center justify-center border-b-2 text-sm leading-[1.5]',
                active
                  ? 'border-brand-primary text-text-primary font-bold'
                  : 'text-text-tertiary border-transparent font-medium'
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {query.tab === 'past' ? (
        <PastFestivals
          year={query.year}
          month={query.month}
          onChange={(year, month) => onQueryChange({ tab: 'past', year, month })}
        />
      ) : (
        <UpcomingFestivals initialFestivals={initialFestivals} />
      )}
    </div>
  )
}

function ExploreFestivalsWithQuery({ initialFestivals }: ExploreFestivalsClientProps) {
  const searchParams = useSearchParams()
  const query: FestivalsQuery = {
    tab: searchParams.get('tab') === 'past' ? 'past' : 'upcoming',
    year: toPositiveInt(searchParams.get('year')),
    month: toPositiveInt(searchParams.get('month')),
  }

  // 서버를 다시 거치지 않고 주소만 바꾼다(Next 가 useSearchParams 와 맞춰 준다). 뒤로 가기 기록은 쌓지 않는다.
  const handleQueryChange = (next: FestivalsQuery) => {
    const params = new URLSearchParams()
    if (next.tab === 'past') {
      params.set('tab', 'past')
      if (next.year) params.set('year', String(next.year))
      if (next.month) params.set('month', String(next.month))
    }
    const search = params.toString()
    window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname)
  }

  return (
    <ExploreFestivalsView
      initialFestivals={initialFestivals}
      query={query}
      onQueryChange={handleQueryChange}
    />
  )
}

// SCR-022e 축제 목록(열리는 축제 / 지난 축제 SCR-022f).
// useSearchParams 는 Suspense 경계가 필요하다. 첫 HTML(검색엔진용)에는 fallback 인 '열리는 축제'가 담긴다.
export function ExploreFestivalsClient({ initialFestivals }: ExploreFestivalsClientProps) {
  return (
    <Suspense
      fallback={
        <ExploreFestivalsView
          initialFestivals={initialFestivals}
          query={{ tab: 'upcoming' }}
          onQueryChange={() => {}}
        />
      }
    >
      <ExploreFestivalsWithQuery initialFestivals={initialFestivals} />
    </Suspense>
  )
}
