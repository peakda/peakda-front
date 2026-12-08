'use client'

import { useEffect } from 'react'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { CollectionGrid } from '@/app/my/_components/CollectionGrid'
import { CollectionYearChips } from '@/app/my/collection/_components/CollectionYearChips'
import { useCurrentUser } from '@/api/facades/auth'
import { useUserCollection } from '@/api/facades/collection'
import type { CollectionItem } from '@/api/facades/collection'
import { collectionFlowerHref, groupBySeason } from '@/lib/utils/collection'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'

interface CollectionClientProps {
  // 주소의 ?year=. 없으면 서버가 올해로 준다.
  year: number | undefined
}

const yearHref = (year: number) => `/my/collection?year=${year}`

// 계절 도감 (SCR-024j 올해 · SCR-024k 지난 해). 도감은 해마다 새로 시작하고 지난 해는 읽기 전용이다.
export function CollectionClient({ year }: CollectionClientProps) {
  // 도감 API 는 주인 id 가 필요하다. 내 정보를 못 받으면 도감 조회가 시작되지 않으므로 그 실패도 오류로 보여준다.
  const { data: me, isError: isMeError, refetch: refetchMe } = useCurrentUser()
  const { data, isError: isCollectionError, refetch } = useUserCollection(me?.id, year)
  const isError = isMeError || isCollectionError
  const retry = () => void (isMeError ? refetchMe() : refetch())

  // 도감을 받았을 때·해를 바꿔 새로 받았을 때 한 번씩 보낸다(dogam_view).
  const viewedYear = data?.year
  const collectedCount = data?.collectedCount
  const totalCount = data?.totalCount
  useEffect(() => {
    if (viewedYear == null || collectedCount == null || totalCount == null) return
    track('dogam_view', { year: viewedYear, collected_count: collectedCount, total: totalCount })
  }, [viewedYear, collectedCount, totalCount])

  // 연도 칩은 최신순이고 올해가 항상 들어 있다 — 맨 앞이 올해다.
  const isThisYear = !!data && data.year === data.years[0]
  // 수집한 칸은 그해 기록(SCR-024l)으로. 미수집 칸은 올해만 SCR-024m 으로 가고 지난 해에는 눌리지 않는다(사용자 결정 2026-12-07).
  const hrefFor = (item: CollectionItem) =>
    data && (item.collected || isThisYear)
      ? collectionFlowerHref(item.flower, data.year)
      : undefined

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-12">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={<div className="text-[15px] font-medium text-[#000000]">계절 도감</div>}
        />
      </div>

      {!data ? (
        <QueryFeedback
          state={isError ? 'error' : 'loading'}
          onRetry={isError ? retry : undefined}
        />
      ) : (
        <div className="flex flex-col gap-7 px-4 pt-3">
          <CollectionYearChips
            years={data.years}
            selected={data.year}
            hrefFor={yearHref}
            onSelect={(selected) => track('dogam_year_select', { year: selected })}
          />

          <div className="flex flex-col gap-2.5">
            <p className="text-xl leading-[1.4] font-semibold tracking-[-0.01em] text-gray-950">
              {data.year}년에 {data.collectedCount}종을 만났어요
            </p>
            <progress
              aria-label="수집 진행도"
              value={data.collectedCount}
              max={data.totalCount}
              className="h-1.5 w-full appearance-none overflow-hidden rounded-[3px] bg-gray-50 [&::-moz-progress-bar]:rounded-[3px] [&::-moz-progress-bar]:bg-green-300 [&::-webkit-progress-bar]:bg-gray-50 [&::-webkit-progress-value]:rounded-[3px] [&::-webkit-progress-value]:bg-green-300"
            />
            <p className="text-xs leading-[1.4] tracking-[-0.02em] text-gray-500">
              전체 {data.totalCount}종 중 {data.collectedCount}종
            </p>
          </div>

          {groupBySeason(data.items).map((group) => (
            <section key={group.season} className="flex flex-col gap-3.5">
              <h2 className="flex items-center gap-1.5">
                <span className="text-base leading-normal font-semibold tracking-[-0.005em] text-gray-950">
                  {group.label}
                </span>
                {/* 묶음을 다 채우면 숫자가 초록 */}
                <span
                  className={cn(
                    'text-[13px] leading-[1.4] font-semibold tracking-[0.01em]',
                    group.collectedCount === group.items.length ? 'text-green-300' : 'text-gray-500'
                  )}
                >
                  {group.collectedCount} / {group.items.length}
                </span>
              </h2>
              <CollectionGrid
                items={group.items}
                hrefFor={hrefFor}
                onItemClick={(item) =>
                  track('dogam_item_click', {
                    plant: item.flower,
                    year: data.year,
                    collected: item.collected,
                    source: 'dogam',
                  })
                }
              />
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
