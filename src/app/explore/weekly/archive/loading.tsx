import { WeeklyPostCardSkeleton } from '@/app/explore/weekly/_components/WeeklyPostCardSkeleton'

// 상위 weekly/loading.tsx 대신, 주차별 목록(연도 → 주차 → 글 카드) 모양으로 덮어쓴다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="지난 추천 불러오는 중"
      className="bg-bg-primary relative flex min-h-screen flex-col pb-8"
    >
      <div className="flex h-12 items-center px-4">
        <div className="h-6 w-36 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="px-4 py-2">
        <div className="h-7 w-20 animate-pulse rounded-full bg-gray-100" />
      </div>
      <div className="flex flex-col gap-2.5 px-4 pt-8">
        <div className="h-7 w-24 animate-pulse rounded bg-gray-200" />
        {[0, 1, 2].map((i) => (
          <WeeklyPostCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
