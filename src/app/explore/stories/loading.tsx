// 상위 explore/loading.tsx 가 이 하위 화면에도 적용되므로, 계절 이야기 모음(제목 → 2열 표지) 모양으로 덮어쓴다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="계절 이야기 불러오는 중"
      className="bg-bg-primary relative flex min-h-screen flex-col pb-12"
    >
      <div className="flex h-12 items-center px-4">
        <div className="h-6 w-28 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="px-4 pt-1 pb-3">
        <div className="h-4 w-28 animate-pulse rounded bg-gray-100" />
      </div>
      <ul className="grid grid-cols-2 gap-x-[11px] gap-y-6 px-4 pb-6">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="flex flex-col gap-1.5">
            <div className="aspect-[4/5] w-full animate-pulse rounded-[10px] bg-gray-200" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-gray-200" />
            <div className="h-3.5 w-1/2 animate-pulse rounded bg-gray-100" />
          </li>
        ))}
      </ul>
    </div>
  )
}
