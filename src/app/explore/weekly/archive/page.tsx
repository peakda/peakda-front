import type { Metadata } from 'next'
import { createPageMetadata } from '@/lib/utils/pageMetadata'
import { WeeklyArchiveClient } from '@/app/explore/weekly/_components/WeeklyArchiveClient'

export const metadata: Metadata = createPageMetadata({
  title: '이번 주 가볼 곳 지난 추천',
  description: '피크다가 주마다 고른 가볼 곳 추천을 연도와 주차별로 다시 볼 수 있어요.',
  path: '/explore/weekly/archive',
})

interface WeeklyArchivePageProps {
  searchParams: Promise<{ year?: string | string[] }>
}

// SCR-022g v2 이번 주 가볼 곳 주차별 목록. 고른 연도는 주소(?year=)에 담는다.
export default async function WeeklyArchivePage({ searchParams }: WeeklyArchivePageProps) {
  const raw = (await searchParams).year
  const year = typeof raw === 'string' ? Number(raw) : NaN
  // 서버는 2000~2100 밖의 연도에 400 을 준다. 그 밖이면 기본 연도로 연다.
  return (
    <WeeklyArchiveClient
      initialYear={Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined}
    />
  )
}
