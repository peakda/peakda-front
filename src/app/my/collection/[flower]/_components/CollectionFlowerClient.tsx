'use client'

import { useEffect, useMemo } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { CollectionYearChips } from '@/app/my/collection/_components/CollectionYearChips'
import { CollectionFlowerEmpty } from '@/app/my/collection/[flower]/_components/CollectionFlowerEmpty'
import { CollectionRecordThumb } from '@/app/my/collection/[flower]/_components/CollectionRecordThumb'
import { useCurrentUser } from '@/api/facades/auth'
import { useUserCollectionFlowerInfinite } from '@/api/facades/collection'
import { useFeedSeason } from '@/api/facades/feed'
import type { CollectionFlower } from '@/api/facades/collection'
import { useFeedFlowerStore } from '@/stores/useFeedFlowerStore'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { FLOWER_TINT, findFeedFlower } from '@/constants/flower'
import { collectionFlowerHref, toMonthDay } from '@/lib/utils/collection'
import { shouldLoadMore } from '@/lib/utils/myRecords'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'

interface CollectionFlowerClientProps {
  flower: CollectionFlower
  // 주소의 ?year=. 없으면 서버가 올해로 준다.
  year: number | undefined
}

// 꽃별 기록 (SCR-024l 기록 있음 · SCR-024m 기록 없음).
export function CollectionFlowerClient({ flower, year }: CollectionFlowerClientProps) {
  const router = useRouter()
  const meta = findFeedFlower(flower)
  // 도감 API 는 주인 id 가 필요하다. 내 정보를 못 받으면 기록 조회가 시작되지 않으므로 그 실패도 오류로 보여준다.
  const { data: me, isError: isMeError, refetch: refetchMe } = useCurrentUser()
  const {
    data,
    isError: isRecordsError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useUserCollectionFlowerInfinite(me?.id, flower, year)
  const isError = isMeError || isRecordsError
  const retry = () => void (isMeError ? refetchMe() : refetch())

  // 기록 수·첫 기록·연도 칩은 매 페이지에 같이 오므로 첫 페이지 값을 쓴다.
  const head = data?.pages[0] ?? null
  const records = useMemo(
    () => (data?.pages ?? []).flatMap((page) => page?.records.content ?? []),
    [data]
  )
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetchingNextPage, isFetchNextPageError)
  )

  // 기록을 받았을 때·해를 바꿔 새로 받았을 때 한 번씩 보낸다(dogam_plant_view). 기록 없음 화면은 record_count 0.
  // 기록 없음 화면에서는 꽃 시즌 상태(in_season)를 받은 뒤에 보낸다. 시즌 조회가 실패하면 in_season 없이 보낸다.
  const viewedYear = head?.year
  const recordCount = head?.recordCount
  const isEmpty = recordCount === 0
  const season = useFeedSeason(isEmpty ? flower : null)
  const inSeason = isEmpty ? season.data?.inSeason : undefined
  const isSeasonPending = isEmpty && season.isPending
  useEffect(() => {
    if (viewedYear == null || recordCount == null || isSeasonPending) return
    track('dogam_plant_view', {
      plant: flower,
      year: viewedYear,
      record_count: recordCount,
      in_season: inSeason,
    })
  }, [flower, viewedYear, recordCount, isSeasonPending, inSeason])

  const label = head?.displayName ?? meta?.label ?? ''
  const yearHref = (target: number) => collectionFlowerHref(flower, target)
  // '다른 사람 기록'(→ SCR-023d)·'작년 기록 보기'(→ SCR-023e)는 피드에 이 꽃 필터를 걸어 연다.
  const selectYear = (target: number) =>
    track('dogam_plant_year_select', { plant: flower, year: target })
  const openFeedWithFlower = (source: 'collected' | 'empty_lastyear') => {
    track('dogam_plant_feed_click', { plant: flower, source })
    useFeedFlowerStore.getState().select(flower)
    router.push('/feed')
  }

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={<div className="text-[15px] font-medium text-[#000000]">{label} 기록</div>}
        />
      </div>

      {!head ? (
        <QueryFeedback
          state={isError ? 'error' : 'loading'}
          onRetry={isError ? retry : undefined}
        />
      ) : head.recordCount === 0 ? (
        <div className="flex flex-1 flex-col px-4 pt-4">
          <CollectionYearChips
            years={head.years}
            selected={head.year}
            hrefFor={yearHref}
            onSelect={selectYear}
          />
          <CollectionFlowerEmpty
            flower={flower}
            label={label}
            image={meta?.image}
            typicalPeakFrom={head.typicalPeakFrom}
            onViewLastYear={() => openFeedWithFlower('empty_lastyear')}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6 px-4 pt-4 pb-10">
          <div className="flex items-center gap-3.5">
            <span
              className={cn(
                'flex size-16 shrink-0 items-center justify-center rounded-full',
                FLOWER_TINT[flower]
              )}
            >
              {meta && (
                <Image
                  src={meta.image}
                  alt=""
                  width={40}
                  height={40}
                  className="size-10 object-contain"
                />
              )}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xl leading-[1.4] font-semibold tracking-[-0.01em] text-gray-950">
                {label} 기록 {head.recordCount}개
              </p>
              {head.firstRecord && (
                <p className="truncate text-xs leading-[1.4] tracking-[-0.02em] text-gray-500">
                  첫 기록{' '}
                  {[
                    head.firstRecord.visitedDate && toMonthDay(head.firstRecord.visitedDate),
                    head.firstRecord.spotName,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="flex h-9 items-center justify-between">
            <CollectionYearChips
              years={head.years}
              selected={head.year}
              hrefFor={yearHref}
              onSelect={selectYear}
            />
            <button
              type="button"
              className="flex h-9 cursor-pointer items-center px-4 text-sm leading-normal font-medium text-gray-700"
              onClick={() => openFeedWithFlower('collected')}
            >
              다른 사람 기록
              <ChevronRight className="size-6" aria-hidden />
            </button>
          </div>

          <div>
            <div className="grid grid-cols-3 gap-1.5">
              {records.map((record) => (
                <CollectionRecordThumb
                  key={record.id}
                  record={record}
                  onOpen={() =>
                    track('dogam_plant_record_click', { record_id: record.id, plant: flower })
                  }
                />
              ))}
            </div>
            <InfiniteScrollFooter
              sentinelRef={sentinelRef}
              isLoading={isFetchingNextPage}
              onRetry={isFetchNextPageError ? () => void fetchNextPage() : undefined}
            />
          </div>
        </div>
      )}
    </div>
  )
}
