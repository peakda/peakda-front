// 가볼 곳 글 카드(WeeklyPostCard) 로딩 자리표시. 가볼 곳 목록과 주차별 목록의 loading.tsx 가 같이 쓴다.
export function WeeklyPostCardSkeleton() {
  return (
    <div className="bg-bg-secondary flex items-start gap-3 rounded-xl p-3">
      <div className="h-30 w-24 shrink-0 animate-pulse rounded-lg bg-gray-200" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <div className="h-5 w-4/5 animate-pulse rounded bg-gray-200" />
        <div className="h-5 w-2/3 animate-pulse rounded-full bg-gray-200" />
      </div>
    </div>
  )
}
