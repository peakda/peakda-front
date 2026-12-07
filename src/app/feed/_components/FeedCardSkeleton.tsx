// 피드 v8 카드 한 장 모양의 자리표시(어두운 배경). 첫 진입(loading.tsx)과 목록 로딩(FeedClient)이 같이 쓴다.
// 사진은 받기 전 카드와 같은 4:5 자리를 잡는다.
export function FeedCardSkeleton() {
  return (
    <div className="relative aspect-[4/5] w-full animate-pulse border-b border-white/8 bg-gray-900">
      <div className="absolute inset-x-4 bottom-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-full bg-gray-800" />
          <div className="h-3.5 w-24 rounded bg-gray-800" />
        </div>
        <div className="h-3.5 w-full rounded bg-gray-800" />
        <div className="h-3.5 w-2/3 rounded bg-gray-800" />
      </div>
    </div>
  )
}
