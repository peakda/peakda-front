'use client'

import { useState } from 'react'
import { useCardNewsWeekly } from '@/api/facades/card-news'
import { YearPopover } from '@/app/explore/festivals/_components/YearPopover'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { Header } from '@/components/ui/layout/Header'
import { track } from '@/lib/analytics'
import { formatWeekRange } from '@/lib/utils/cardNews'
import { WeeklyPostCard } from './WeeklyPostCard'

interface WeeklyArchiveClientProps {
  // 주소(?year=)에서 읽은 값. 없으면 서버가 오늘이 속한 주의 연도로 답한다.
  initialYear?: number
}

// SCR-022g v2 이번 주 가볼 곳 주차별 목록. 노출이 끝난 글까지 연도별로, 주차는 서버가 묶어 준다.
export function WeeklyArchiveClient({ initialYear }: WeeklyArchiveClientProps) {
  const [year, setYear] = useState(initialYear)
  const { data, isLoading, isError, refetch } = useCardNewsWeekly(year)

  // 상세에서 돌아와도 고른 연도가 남도록 주소에 담는다. 화면을 다시 그릴 필요가 없어 history 만 바꾼다.
  const changeYear = (next: number) => {
    setYear(next)
    window.history.replaceState(window.history.state, '', `/explore/weekly/archive?year=${next}`)
  }

  // 분석 이벤트의 카드 순서(주차를 넘어 0부터 이어서 센다). 주차마다 첫 카드의 순서를 미리 구해 둔다.
  const weekOffsets = (data?.weeks ?? []).reduce<number[]>(
    (acc, week, idx, weeks) => [...acc, idx === 0 ? 0 : acc[idx - 1] + weeks[idx - 1].items.length],
    []
  )

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-8">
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
      {isError && !data && <QueryFeedback state="error" onRetry={() => void refetch()} />}

      {data && (
        <>
          {data.years.length > 0 && (
            <div className="py-2 pl-4">
              <YearPopover years={data.years} value={data.year} onChange={changeYear} />
            </div>
          )}
          {data.weeks.length === 0 ? (
            <p className="text-text-tertiary py-24 text-center text-sm">
              아직 가볼 곳 추천이 없어요
            </p>
          ) : (
            <>
              <div className="flex justify-between px-4 pt-1 pb-2 text-xs leading-[1.4] font-medium tracking-[0.01em]">
                <p className="text-text-tertiary">
                  {data.year}년 추천 {data.totalCount}개
                </p>
                <p className="text-text-secondary">최근 순</p>
              </div>
              <div className="flex flex-col gap-7 px-4 pt-2">
                {data.weeks.map((week, weekIdx) => (
                  <section
                    key={week.startsOn}
                    aria-label={`${week.month}월 ${week.weekOfMonth}주`}
                    className="flex flex-col gap-2.5"
                  >
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <h2 className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
                        {week.month}월 {week.weekOfMonth}주
                      </h2>
                      <p className="text-text-tertiary text-xs leading-[1.4] font-medium tracking-[0.01em]">
                        {formatWeekRange(week.startsOn, week.endsOn)}
                      </p>
                    </div>
                    {week.items.map((card, idx) => (
                      <WeeklyPostCard
                        key={card.id}
                        card={card}
                        onOpen={() =>
                          track('explore_card_click', {
                            section: 'weekly_pick',
                            item_id: card.id,
                            position: weekOffsets[weekIdx] + idx,
                            view: 'list',
                          })
                        }
                      />
                    ))}
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
