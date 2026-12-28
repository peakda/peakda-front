'use client'

import { useEffect } from 'react'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { CollectionYearRow } from '@/app/my/collection/years/_components/CollectionYearRow'
import { useCurrentUser } from '@/api/facades/auth'
import { useUserCollection } from '@/api/facades/collection'
import { track } from '@/lib/analytics'

// 계절 도감 연도 목록 (SCR-024n). 기록이 있는 해만 최신순, 올해가 맨 위('올해' 표시).
// 기록이 하나도 없으면 올해 행만(0종) — 서버의 연도 목록이 그렇게 온다(올해는 항상 들어 있다).
// 행마다 그해 수집 현황을 따로 받는다(연도별 요약 API 가 없어 도감 조회를 해마다 한 번씩 한다).
export function CollectionYearsClient() {
  const { data: me, isError: isMeError, refetch: refetchMe } = useCurrentUser()
  const { data, isError: isCollectionError, refetch } = useUserCollection(me?.id)
  const isError = isMeError || isCollectionError
  const retry = () => void (isMeError ? refetchMe() : refetch())

  useEffect(() => {
    track('dogam_year_list_view', {})
  }, [])

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-14">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={<div className="text-[15px] font-medium text-[#000000]">계절 도감</div>}
        />
      </div>

      {!data || !me ? (
        <QueryFeedback
          state={isError ? 'error' : 'loading'}
          onRetry={isError ? retry : undefined}
        />
      ) : (
        <ul className="flex flex-col gap-3 px-4 pt-3">
          {data.years.map((year) => (
            <li key={year}>
              <CollectionYearRow
                userId={me.id}
                year={year}
                isCurrentYear={year === data.years[0]}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
