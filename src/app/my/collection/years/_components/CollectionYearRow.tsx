'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { useUserCollection } from '@/api/facades/collection'
import { track } from '@/lib/analytics'

interface CollectionYearRowProps {
  userId: number
  year: number
  isCurrentYear: boolean
}

// 연도 행 (SCR-024n). 'N종을 만났어요' + 진행도 + '전체 19종 중 N종'. 누르면 그해 도감(SCR-024j·k).
export function CollectionYearRow({ userId, year, isCurrentYear }: CollectionYearRowProps) {
  // 올해는 연도 없이 조회해 목록 화면·올해 도감(/my/collection)과 같은 캐시를 쓴다.
  const { data } = useUserCollection(userId, isCurrentYear ? undefined : year)
  // 다른 해를 잠깐 보여주는 placeholder 값은 쓰지 않는다.
  const summary = data?.year === year ? data : undefined

  return (
    <Link
      href={isCurrentYear ? '/my/collection' : `/my/collection?year=${year}`}
      onClick={() => track('dogam_year_click', { year, is_current_year: isCurrentYear })}
      className="bg-bg-secondary flex items-center gap-3 rounded-xl p-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="text-xl leading-[1.4] font-semibold tracking-[-0.01em] text-gray-950">
          {isCurrentYear ? `${year} · 올해 ` : `${year}년에 `}
          {summary ? `${summary.collectedCount}종을 만났어요` : ''}
        </p>
        <progress
          aria-label={`${year}년 수집 진행도`}
          value={summary?.collectedCount ?? 0}
          max={summary?.totalCount || 1}
          className="h-1.5 w-full appearance-none overflow-hidden rounded-[3px] bg-gray-50 [&::-moz-progress-bar]:rounded-[3px] [&::-moz-progress-bar]:bg-green-300 [&::-webkit-progress-bar]:bg-gray-50 [&::-webkit-progress-value]:rounded-[3px] [&::-webkit-progress-value]:bg-green-300"
        />
        <p className="min-h-[1.4em] text-xs leading-[1.4] tracking-[-0.02em] text-gray-500">
          {summary ? `전체 ${summary.totalCount}종 중 ${summary.collectedCount}종` : ''}
        </p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-gray-700" aria-hidden />
    </Link>
  )
}
