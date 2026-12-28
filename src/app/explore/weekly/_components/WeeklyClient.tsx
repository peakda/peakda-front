'use client'

import { useCardNewsPeakSpots } from '@/api/facades/card-news'
import { useExploreCuration } from '@/api/facades/explore'
import { ExploreSectionHeader } from '@/app/explore/_components/ExploreSectionHeader'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { SpotCard } from '@/components/ui/card/SpotCard'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { Header } from '@/components/ui/layout/Header'
import { track } from '@/lib/analytics'
import { toCardNewsSpotCardProps } from '@/lib/utils/cardNews'
import { WeeklyPostCard } from './WeeklyPostCard'

// SCR-022g 이번 주 가볼 곳 목록. '피크다가 고른 곳'은 메인과 같은 대표 1개, '이번 주 가볼 명소'는 카드뉴스 순서 최대 8곳.
// 지도 아이콘·'지도로 보기'·'지도에서 보기'는 삭제 확정(기획 회신 2026-12-14). 명소 위치는 명소 상세의 지도에서 본다.
// 목록 기준은 '노출 중인 글의 명소 전부, 개화 상태가 있으면 절정·피기 시작만'으로 확정(2026-12-22).
// 상태가 없는 명소(트리 등)는 그대로 보여 준다. 서버 변경 전이라 지금은 절정·피기 시작 최대 8곳만 온다.
// '전체 보기'(주차별 목록, SCR-022g v2)는 시안에 진입점이 없어 '피크다가 고른 곳' 제목 옆에 두었다(2026-12-14 결정).
export function WeeklyClient() {
  const explore = useExploreCuration()
  const peak = useCardNewsPeakSpots()
  const featured = explore.data?.cardNews.featured ?? null
  const spots = peak.data?.spots ?? []

  const isLoading = explore.isLoading || peak.isLoading
  const isError = (explore.isError && !explore.data) || (peak.isError && !peak.data)
  const retry = () => {
    if (explore.isError) void explore.refetch()
    if (peak.isError) void peak.refetch()
  }

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-12">
      <div className="h-12">
        <Header
          className="h-12"
          left={
            <div className="flex items-center gap-2">
              <LeftArrow />
              <h1 className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
                이번 주 가볼 곳
              </h1>
            </div>
          }
        />
      </div>

      {isLoading && <QueryFeedback state="loading" />}
      {!isLoading && isError && <QueryFeedback state="error" onRetry={retry} />}

      {!isLoading && !isError && (
        <>
          {/* 대표 글이 없으면 섹션을 숨긴다(메인 '노출 예외'와 같은 기준). */}
          {featured && (
            <section className="flex flex-col gap-3 px-4 pt-4 pb-5">
              <ExploreSectionHeader
                title="피크다가 고른 곳"
                href="/explore/weekly/archive"
                section="weekly_pick"
              />
              <WeeklyPostCard
                card={featured.card}
                onOpen={() =>
                  track('explore_card_click', {
                    section: 'weekly_pick',
                    item_id: featured.card.id,
                    position: 0,
                    view: 'list',
                  })
                }
              />
            </section>
          )}

          {/* 명소가 없으면 섹션을 숨긴다. */}
          {spots.length > 0 && (
            <>
              {featured && <div className="bg-bg-secondary h-2" />}
              <section className="flex flex-col gap-1 pt-4 pb-2">
                <h2 className="text-text-primary px-4 text-lg leading-[1.6] font-bold">
                  이번 주 가볼 명소
                </h2>
                <ul>
                  {spots.map((spot, idx) => (
                    <li key={spot.spotId} className="border-border-primary relative border-b">
                      <SpotCard
                        spot={toCardNewsSpotCardProps(spot)}
                        showImage={!!spot.thumbnailUrl}
                        rowLink
                        onOpen={() =>
                          track('explore_card_click', {
                            section: 'weekly_peak',
                            item_id: spot.spotId,
                            position: idx,
                            view: 'list',
                          })
                        }
                      />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
