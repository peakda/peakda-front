// 상위 explore/loading.tsx 가 이 하위 화면에도 적용되므로, 축제 목록(제목 → 탭 → 칩 → 2열 카드) 모양으로 덮어쓴다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="축제 목록 불러오는 중"
      className="bg-bg-primary relative flex min-h-screen flex-col pb-12"
    >
      <div className="flex h-12 items-center px-4">
        <div className="h-6 w-20 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="border-border-primary flex h-9 items-center border-b px-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-1 justify-center">
            <div className="h-4 w-16 animate-pulse rounded bg-gray-200" />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 px-4 py-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-7 w-16 animate-pulse rounded-full bg-gray-100" />
        ))}
      </div>
      <div className="flex justify-between px-4 pt-1 pb-3">
        <div className="h-4 w-16 animate-pulse rounded bg-gray-100" />
        <div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
      </div>
      <ul className="grid grid-cols-2 gap-[11px] px-4 pb-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <li key={i} className="aspect-[166/208] animate-pulse rounded-xl bg-gray-200" />
        ))}
      </ul>
    </div>
  )
}
