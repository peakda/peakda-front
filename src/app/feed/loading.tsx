import { Nav } from '@/components/ui/layout/Nav'
import { FeedCardSkeleton } from '@/app/feed/_components/FeedCardSkeleton'

// FeedClient 레이아웃(카드 위에 얹은 헤더 → 기록 1개 화면)을 그대로 따른다.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="피드 불러오는 중" className="relative min-h-dvh bg-gray-950">
      <FeedCardSkeleton />

      <div className="absolute inset-x-0 top-0 flex h-12 items-center px-4">
        <div className="h-6 w-12 animate-pulse rounded bg-gray-800" />
      </div>

      <Nav activeTab="feed" tone="dark" />
    </div>
  )
}
