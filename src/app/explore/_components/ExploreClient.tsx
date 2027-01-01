'use client'

import Image from 'next/image'
import { Header } from '@/components/ui/layout/Header'
import { SearchInput } from '@/app/search/_components/SearchInput'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useFilterStore } from '@/stores/useFilterStore'
import { LazyDrawer } from '@/components/ui/layout/LazyDrawer'
import { Nav } from '@/components/ui/layout/Nav'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { useHomeSuggestion } from '@/api/facades/home'
import { useExploreCuration } from '@/api/facades/explore'
import type { ExploreResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { track, type ExploreSection } from '@/lib/analytics'
import { Carousel, CarouselItem } from '@/components/ui/display/Carousel'
import { ExploreFestivalSection } from './ExploreFestivalSection'
import { ExploreSectionHeader } from './ExploreSectionHeader'
import { ExploreStoryCard } from './ExploreStoryCard'
import { ExploreWeeklyPick } from './ExploreWeeklyPick'
import { ExploreWinterBanner } from './ExploreWinterBanner'

// 어느 섹션의 몇 번째(0부터) 카드가 눌리는지 본다.
function trackCardClick(section: ExploreSection, itemId: number, position: number) {
  track('explore_card_click', { section, item_id: itemId, position, view: 'main' })
}

interface ExploreClientProps {
  // 서버에서 받은 비로그인 기준 첫 응답. 조회 실패(빌드 중 API 장애 등)면 null 이고 클라이언트가 다시 조회한다.
  initialExplore: ExploreResponse | null
  // 이 HTML 을 만든 시각. 캐시된 HTML 과 하이드레이션 첫 렌더의 날짜 문구를 맞춘다(useHydrationSafeNow).
  renderedAt: number
}

// SCR-022 탐색 메인 v4(가로형 큐레이션): 이번 주 가볼 곳 / 이번 주 계절 이야기 / 이번 주 축제 / 알고 가면 다른 계절.
// 가볼 곳·계절 이야기·알고 가면 다른 계절은 카드뉴스(cardNews)로 채운다. 비어 있는 섹션은 숨긴다(Figma 노출 예외).
export function ExploreClient({ initialExplore, renderedAt }: ExploreClientProps) {
  const openFlowerFilterDrawer = useDrawerStore((s) => s.openFlowerFilterDrawer)
  const { data: suggestion } = useHomeSuggestion()
  // 필터 드로어에서 고른 꽃 종류. 서버 category 는 값 하나만 받으므로 여러 개를 골랐으면 첫 번째만 보낸다.
  // 서버는 category 로 절정·축제만 거르고 큐레이션은 거르지 않는다.
  const category = useFilterStore((state) => state.applied.categories[0])

  const {
    data: explore,
    isLoading,
    isError,
    refetch,
  } = useExploreCuration(
    { category: category ?? undefined },
    // 서버 응답은 필터 없는 조회라, 지도에서 꽃 필터를 고른 채 들어왔으면 쓰지 않는다.
    category ? undefined : (initialExplore ?? undefined)
  )
  const festivals = explore?.festivals ?? []
  const featured = explore?.cardNews.featured ?? null
  const seasonStories = explore?.cardNews.seasonStories ?? []
  const otherSeasonStories = explore?.cardNews.otherSeasonStories ?? []

  const searchPlaceholder =
    suggestion?.available && suggestion.message
      ? suggestion.message
      : '스팟, 지역, 식물을 검색해보세요.'

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-white pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <div className="h-14">
        <Header
          left={<h1 className="text-xl font-semibold text-[#000000]">탐색</h1>}
          right={
            <div className="flex items-center gap-1">
              <p className="text-text-secondary text-sm">필터</p>
              <button
                type="button"
                aria-label="꽃 필터 열기"
                className="cursor-pointer"
                onClick={() => {
                  track('filter_open', { surface: 'explore' })
                  openFlowerFilterDrawer()
                }}
              >
                <Image src="/icons/filter.svg" alt="필터" width={24} height={24} />
              </button>
            </div>
          }
        />
      </div>

      <SearchInput href="/search" placeholder={searchPlaceholder} />
      <ExploreWinterBanner renderedAt={renderedAt} />

      {isLoading && <QueryFeedback state="loading" />}
      {isError && !explore && <QueryFeedback state="error" onRetry={() => void refetch()} />}

      {!isLoading && (!isError || explore) && (
        <>
          {featured && <ExploreWeeklyPick featured={featured} />}

          {seasonStories.length > 0 && (
            <section className="flex flex-col gap-3 py-6">
              <ExploreSectionHeader
                title="이번 주 계절 이야기"
                href="/explore/stories"
                section="season_story"
                className="px-4"
              />
              <Carousel className="pl-4" eagerImageCount={2}>
                {seasonStories.map((card, idx) => (
                  <CarouselItem key={card.id} className="flex-[0_0_292px] pr-3">
                    <ExploreStoryCard
                      card={card}
                      size="large"
                      from="season"
                      priority={idx === 0}
                      onOpen={() => trackCardClick('season_story', card.id, idx)}
                    />
                  </CarouselItem>
                ))}
              </Carousel>
            </section>
          )}

          <div className="bg-border-primary h-px" />
          <ExploreFestivalSection festivals={festivals} renderedAt={renderedAt} />

          {otherSeasonStories.length > 0 && (
            <>
              <div className="bg-border-primary h-px" />
              <section className="flex flex-col gap-3 py-6">
                <ExploreSectionHeader
                  title="알고 가면 다른 계절"
                  section="season_more"
                  className="px-4"
                />
                <ul className="grid grid-cols-2 gap-x-[11px] gap-y-5 px-4">
                  {otherSeasonStories.map((card, idx) => (
                    <li key={card.id}>
                      <ExploreStoryCard
                        card={card}
                        size="small"
                        from="other"
                        onOpen={() => trackCardClick('season_more', card.id, idx)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}

      <LazyDrawer />
      <Nav activeTab="explore" />
    </div>
  )
}
