// 릴스형 피드 로딩 자리표시 — 기록 1개 화면 크기 1장(기획 답변 2026-12-14 2-9). 첫 진입(loading.tsx)과 목록 로딩(FeedClient)이 같이 쓴다.
// 미디어 영역(헤더~내비 사이, FeedPostCard 와 같은 자리)은 Background/Tertiary Dark(#363D4A) 회색,
// 아래쪽 작성자 원 1개·글 줄 2개는 피드 배경색(#1A1D24)으로 그려 회색 위에서 구분한다(사용자 결정 2026-12-16).
export function FeedCardSkeleton() {
  return (
    <div className="relative h-dvh">
      <div className="absolute inset-x-0 top-12 bottom-[calc(6rem+env(safe-area-inset-bottom))] animate-pulse bg-gray-800">
        <div className="absolute inset-x-4 bottom-4 flex flex-col gap-3">
          <div className="size-8 rounded-full bg-gray-950" />
          <div className="h-3.5 w-full rounded bg-gray-950" />
          <div className="h-3.5 w-2/3 rounded bg-gray-950" />
        </div>
      </div>
    </div>
  )
}
