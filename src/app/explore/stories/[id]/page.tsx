import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cardNewsDetailApi } from '@/api/facades/card-news-detail'
import { isApiErrorStatus } from '@/lib/utils/apiError'
import { createPageMetadata } from '@/lib/utils/pageMetadata'
import { StoryDetailClient } from './_components/StoryDetailClient'

interface StoryDetailPageProps {
  params: Promise<{ id: string }>
}

// 빌드 때는 만들지 않고 첫 요청 때 생성해 재사용한다(ISR). 주기는 탐색 메인과 같은 5분.
export const revalidate = 300

export async function generateStaticParams() {
  return []
}

// 첫 HTML 에 표지와 명소가 담기도록 서버에서 먼저 조회한다. 사용자 쿠키가 없는 비로그인 기준 응답이다.
// 실패(없는 글 404 포함)는 null 로 넘기고 클라이언트가 다시 조회해 안내를 보여 준다.
async function getInitialStory(id: number) {
  // API 주소가 없는 환경(Vercel Preview 등)에서 상대 URL 로 캐시 fetch 를 하면 에러를 잡아도 끝나지 않는다.
  if (!process.env.NEXT_PUBLIC_API_URL) return null
  try {
    return await cardNewsDetailApi(id, { next: { revalidate: 300 } })
  } catch (error) {
    if (!isApiErrorStatus(error, 404)) {
      console.error('[explore/stories/[id]] 서버 조회 실패 — 클라이언트 조회로 대체', error)
    }
    return null
  }
}

export async function generateMetadata({ params }: StoryDetailPageProps): Promise<Metadata> {
  return createPageMetadata({
    title: '계절 이야기',
    description: '피크다 카드뉴스로 계절 명소와 이야기를 확인해 보세요.',
    path: `/explore/stories/${(await params).id}`,
  })
}

// SCR-022a·b(계절 이야기) / SCR-022c(이번 주 가볼 곳) 카드뉴스 상세. 진입 위치(?from=)는 클라이언트가 읽는다 —
// 여기서 searchParams 를 읽으면 매 요청 서버 렌더링이 되어 캐시를 못 탄다.
export default async function StoryDetailPage({ params }: StoryDetailPageProps) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  return <StoryDetailClient id={id} initialStory={await getInitialStory(id)} />
}
