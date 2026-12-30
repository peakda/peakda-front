import { Nav } from '@/components/ui/layout/Nav'
import { cn } from '@/lib/utils/cn'

// ExploreClient 레이아웃(헤더 → 검색창 → 이번 주 가볼 곳 / 이번 주 계절 이야기 / 이번 주 축제)을 따른다.
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="탐색 불러오는 중"
      className="relative flex min-h-screen w-full flex-col bg-white pb-[calc(6rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex h-14 items-center justify-between px-4">
        <div className="h-6 w-12 animate-pulse rounded bg-gray-200" />
        <div className="h-5 w-14 animate-pulse rounded bg-gray-100" />
      </div>

      <div className="px-4 py-2">
        <div className="h-12 w-full animate-pulse rounded-3xl bg-gray-100" />
      </div>

      {/* 이번 주 가볼 곳 */}
      <section className="flex flex-col gap-3 px-4 pt-5 pb-6">
        <SectionHeaderSkeleton />
        <div className="bg-bg-secondary flex items-start gap-3 rounded-xl p-3">
          <div className="h-30 w-24 shrink-0 animate-pulse rounded-lg bg-gray-200" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <div className="h-5 w-4/5 animate-pulse rounded bg-gray-200" />
            <div className="h-3.5 w-1/3 animate-pulse rounded bg-gray-200" />
            <div className="h-5 w-2/3 animate-pulse rounded-full bg-gray-200" />
          </div>
        </div>
      </section>

      {/* 이번 주 계절 이야기 */}
      <section className="flex flex-col gap-3 py-6 pl-4">
        <SectionHeaderSkeleton className="pr-4" />
        <div className="flex gap-3 overflow-hidden">
          {[0, 1].map((i) => (
            <div key={i} className="flex w-70 shrink-0 flex-col gap-2.5">
              <div className="h-[350px] animate-pulse rounded-xl bg-gray-200" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-gray-200" />
            </div>
          ))}
        </div>
      </section>

      <div className="bg-border-primary h-px" />

      {/* 이번 주 축제 */}
      <section className="flex flex-col gap-3 py-6 pl-4">
        <SectionHeaderSkeleton className="pr-4" />
        <div className="flex gap-1.5">
          <div className="h-7 w-16 animate-pulse rounded-full bg-gray-200" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-gray-100" />
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-[318px] w-[254px] shrink-0 animate-pulse rounded-[14px] bg-gray-200"
            />
          ))}
        </div>
      </section>

      <Nav activeTab="explore" />
    </div>
  )
}

interface SectionHeaderSkeletonProps {
  className?: string
}

function SectionHeaderSkeleton({ className }: SectionHeaderSkeletonProps) {
  return (
    <div className={cn('flex items-center justify-between', className)}>
      <div className="h-7 w-36 animate-pulse rounded bg-gray-200" />
      <div className="h-4 w-12 animate-pulse rounded bg-gray-100" />
    </div>
  )
}
