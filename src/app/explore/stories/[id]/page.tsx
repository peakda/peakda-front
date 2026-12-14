import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { parseCardNewsEntry } from '@/lib/utils/cardNews'
import { createPageMetadata } from '@/lib/utils/pageMetadata'
import { StoryDetailClient } from './_components/StoryDetailClient'

interface StoryDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ from?: string | string[] }>
}

export async function generateMetadata({ params }: StoryDetailPageProps): Promise<Metadata> {
  return createPageMetadata({
    title: '계절 이야기',
    description: '피크다 카드뉴스로 계절 명소와 이야기를 확인해 보세요.',
    path: `/explore/stories/${(await params).id}`,
  })
}

// SCR-022a·b(계절 이야기) / SCR-022c(이번 주 가볼 곳) 카드뉴스 상세. 찜·알림 상태가 있어 클라이언트에서 조회한다.
export default async function StoryDetailPage({ params, searchParams }: StoryDetailPageProps) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  // 상단 제목·분석 이벤트에 쓰는 진입 위치. 링크·알림으로 들어오면 없다.
  const from = parseCardNewsEntry((await searchParams).from)
  return <StoryDetailClient id={id} from={from} />
}
