import { Nav } from '@/components/ui/layout/Nav'
import { FeedCardSkeleton } from '@/app/feed/_components/FeedCardSkeleton'

// FeedClient 레이아웃(헤더 → 카드 목록)을 그대로 따른다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="피드 불러오는 중"
      className="relative flex min-h-screen flex-col bg-gray-950 pb-[calc(6rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex h-12 items-center px-4">
        <div className="h-6 w-12 animate-pulse rounded bg-gray-800" />
      </div>

      <FeedCardSkeleton />
      <FeedCardSkeleton />

      <Nav activeTab="feed" tone="dark" />
    </div>
  )
}
