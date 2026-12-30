// 상위 stories/loading.tsx(2열 목록) 대신, 이야기 상세(제목 → 4:5 사진 → 본문) 모양으로 덮어쓴다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="이야기 불러오는 중"
      className="bg-bg-primary relative flex min-h-screen flex-col"
    >
      <div className="flex h-12 items-center px-4">
        <div className="h-6 w-36 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="aspect-[4/5] w-full animate-pulse bg-gray-200" />
      <div className="flex flex-col gap-2 px-4 pt-6">
        <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
      </div>
    </div>
  )
}
