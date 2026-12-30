'use client'

import { useCallback, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Nav } from '@/components/ui/layout/Nav'
import { LazyDrawer } from '@/components/ui/layout/LazyDrawer'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { FeedCardSkeleton } from '@/app/feed/_components/FeedCardSkeleton'
import { FeedFlowerFilterChip } from '@/app/feed/_components/FeedFlowerFilterChip'
import { FeedPostCard } from '@/app/feed/_components/FeedPostCard'
import { FeedSeasonBanner } from '@/app/feed/_components/FeedSeasonBanner'
import { useFeedListInfinite, useFeedSeason } from '@/api/facades/feed'
import { useCurrentUser } from '@/api/facades/auth'
import { useDeleteSpotRecord } from '@/api/facades/spot-record'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useFeedFlowerStore } from '@/stores/useFeedFlowerStore'
import { useHideOnScroll } from '@/hooks/useHideOnScroll'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { GetFeedFilter } from '@/api/facades/generated/peakdaApi.schemas'
import type { PageResponseFeedRecordSummaryResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { findFeedFlower } from '@/constants/flower'
import { isSeasonEnded } from '@/lib/utils/feedSeason'
import { track } from '@/lib/analytics'
import { flattenPages } from '@/lib/utils/infinitePages'
import { shouldLoadMore } from '@/lib/utils/myRecords'
import { cn } from '@/lib/utils/cn'

// 카드 1장이 화면 높이(100dvh)라, 기본 여백(400px)이면 마지막 카드에 닿아서야 다음 페이지를 부른다. 2장 앞서 부른다.
const FEED_PRELOAD_MARGIN = '0px 0px 200% 0px'

interface FeedClientProps {
  // 서버에서 받은 첫 페이지. 조회 실패(API 장애 등)면 null 이고 클라이언트가 다시 조회한다.
  initialPage: PageResponseFeedRecordSummaryResponse | null
}

// 피드 v8 (SCR-023). 전체·관심 식물·팔로잉 탭은 없어졌다 — 헤더는 '피드' + 꽃 필터 칩 + 검색.
// 한 화면에 기록 1개(릴스형) — 창 스크롤에 위아래 스냅을 건다(globals.css 의 html:has([data-feed-reels])).
// 아래로 스크롤하면 헤더·내비를 숨기고, 위로 올리거나 맨 위에 닿으면 다시 보인다(SCR-023b).
// 숨김 여부는 data-chrome 으로 내려 카드의 미디어 영역이 CSS 로 넓어진다(카드 memo 를 깨지 않으려고 prop 으로 넘기지 않는다).
export function FeedClient({ initialPage }: FeedClientProps) {
  const router = useRouter()
  const isChromeHidden = useHideOnScroll()

  // 꽃 필터 (SCR-023c·d). 저장된 선택은 하이드레이션 뒤에 되살린다 — 서버 HTML 은 '전체' 기준이다.
  const flower = useFeedFlowerStore((s) => s.flower)
  const isFlowerRestored = useFeedFlowerStore((s) => s.isRestored)
  const restoreFlower = useFeedFlowerStore((s) => s.restore)
  const clearFlower = useFeedFlowerStore((s) => s.clear)
  const openFeedFlowerDrawer = useDrawerStore((s) => s.openFeedFlowerDrawer)
  const flowerMeta = findFeedFlower(flower)
  // 피드 탭 진입(feed_list_view)은 저장된 필터를 되살린 뒤에 보낸다 — 어떤 꽃으로 들어왔는지가 함께 간다.
  useEffect(() => {
    restoreFlower()
    track('feed_list_view', { filter_plant: useFeedFlowerStore.getState().flower ?? undefined })
  }, [restoreFlower])

  // 고른 꽃의 이번 시즌 상태. 저장돼 있던 필터의 시즌이 끝났으면 '전체'로 되돌린다(토스트 없음).
  // 방금 직접 고른 꽃은 시즌이 끝났어도 그대로 보여준다(사용자 결정 2026-12-07).
  const { data: season } = useFeedSeason(flower)
  const isSeasonOver = !!season && isSeasonEnded(season.seasonEnd)
  useEffect(() => {
    if (!flower || !isFlowerRestored || !isSeasonOver) return
    track('feed_filter_clear', { plant: flower, source: 'season_end' })
    clearFlower()
  }, [flower, isFlowerRestored, isSeasonOver, clearFlower])
  // 이번 시즌 기록이 아직 없으면 작년 기록 안내(SCR-023e). 기간이 없는 꽃(null)과 시즌이 끝난 꽃에는 띄우지 않는다.
  const showsLastSeasonBanner =
    !!flower && !!season && !isSeasonOver && season.hasCurrentSeasonRecords === false

  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useFeedListInfinite(
    GetFeedFilter.ALL,
    // 서버가 준 첫 페이지는 전체 피드다. 꽃 필터 결과에는 넘기지 않는다.
    flower ? undefined : (initialPage ?? undefined),
    flower ?? undefined
  )
  const records = useMemo(() => flattenPages(data), [data])
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetching, isFetchNextPageError),
    FEED_PRELOAD_MARGIN
  )

  const { data: currentUser } = useCurrentUser()
  const { mutate: deleteRecord } = useDeleteSpotRecord()
  const openDeleteConfirmDrawer = useDrawerStore((s) => s.openDeleteConfirmDrawer)

  const handleOpenFilter = () => {
    track('feed_filter_open', { current_plant: flower ?? undefined })
    openFeedFlowerDrawer()
  }
  const handleClearFilter = () => {
    if (flower) track('feed_filter_clear', { plant: flower, source: 'x' })
    clearFlower()
  }

  // 카드에 넘기는 콜백은 참조가 고정돼야 FeedPostCard 의 memo 가 동작한다.
  const handleEdit = useCallback((id: number) => router.push(`/record/${id}/edit`), [router])
  const handleDelete = useCallback(
    (id: number) => openDeleteConfirmDrawer(() => deleteRecord({ id })),
    [openDeleteConfirmDrawer, deleteRecord]
  )

  const banner = showsLastSeasonBanner && flowerMeta && (
    <FeedSeasonBanner
      key={`${flower}:${season.seasonStart}`}
      flower={flower}
      image={flowerMeta.image}
      seasonStart={season.seasonStart ?? ''}
      alertSubscribed={season.alertSubscribed}
    />
  )

  return (
    <div
      data-feed-reels
      data-chrome={isChromeHidden ? 'hidden' : 'shown'}
      className="group/feed relative flex min-h-dvh flex-col bg-gray-950"
    >
      {/* 헤더는 Nav 처럼 fixed 로 카드 위에 얹는다. 카드의 미디어 영역이 헤더 아래(top-12)에서 시작한다. */}
      <header
        inert={isChromeHidden}
        className={cn(
          'fixed top-0 right-0 left-0 z-20 mx-auto flex h-12 max-w-107.5 items-center justify-between bg-gray-950 px-4 transition-transform duration-200',
          isChromeHidden && '-translate-y-full'
        )}
      >
        <h1 className="text-xl leading-[1.4] font-semibold tracking-[-0.01em] text-white">피드</h1>
        <div className="flex items-center gap-3.5">
          <FeedFlowerFilterChip
            label={flowerMeta?.label ?? null}
            onOpen={handleOpenFilter}
            onClear={handleClearFilter}
          />
          <button
            type="button"
            aria-label="검색"
            className="cursor-pointer"
            onClick={() => router.push('/search')}
          >
            <Image
              src="/icons/search.svg"
              alt=""
              width={24}
              height={24}
              className="brightness-0 invert"
            />
          </button>
        </div>
      </header>

      {isLoading ? (
        <div aria-busy="true" aria-label="피드 불러오는 중">
          <FeedCardSkeleton />
        </div>
      ) : isError && records.length === 0 ? (
        <div className="dark text-text-primary pt-12">
          <QueryFeedback state="error" onRetry={() => void refetch()} />
        </div>
      ) : records.length === 0 ? (
        <div className="pt-12">
          {banner}
          <p className="py-10 text-center text-sm text-gray-400">아직 피드가 없어요</p>
        </div>
      ) : (
        <>
          <div>
            {records.map((record, idx) => (
              <FeedPostCard
                key={record.id}
                record={record}
                priority={idx === 0}
                isOwner={record.user.id === currentUser?.id}
                onEdit={handleEdit}
                onDelete={handleDelete}
                banner={idx === 0 ? banner : undefined}
              />
            ))}
          </div>
          {/* 마지막 카드 다음 자리. 불러오는 중·다시 시도가 있을 때만 스냅 자리를 주고 내비 높이만큼 띄운다.
              평소에는 스냅 자리가 없어 마지막 카드에서 멈춘다(빈 여백에 멈추지 않게). */}
          <div
            className={cn(
              (isFetchingNextPage || isFetchNextPageError) &&
                'snap-end pb-[calc(6rem+env(safe-area-inset-bottom))]'
            )}
          >
            <InfiniteScrollFooter
              sentinelRef={sentinelRef}
              isLoading={isFetchingNextPage}
              onRetry={isFetchNextPageError ? () => void fetchNextPage() : undefined}
            />
          </div>
        </>
      )}

      <LazyDrawer />
      <Nav activeTab="feed" tone="dark" hidden={isChromeHidden} />
    </div>
  )
}
