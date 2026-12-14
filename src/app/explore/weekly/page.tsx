import type { Metadata } from 'next'
import { createPageMetadata } from '@/lib/utils/pageMetadata'
import { WeeklyClient } from './_components/WeeklyClient'

export const metadata: Metadata = createPageMetadata({
  title: '이번 주 가볼 곳',
  description: '피크다가 고른 이번 주 가볼 곳과 지금 절정인 명소를 확인해 보세요.',
  path: '/explore/weekly',
})

// SCR-022g 이번 주 가볼 곳 목록. 찜·알림 상태가 있어 클라이언트에서 조회한다.
export default function WeeklyPage() {
  return <WeeklyClient />
}
