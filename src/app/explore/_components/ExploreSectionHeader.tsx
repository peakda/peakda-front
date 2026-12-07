import Link from 'next/link'
import { track, type ExploreSection } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'

interface ExploreSectionHeaderProps {
  title: string
  // 전체 보기로 갈 화면이 있는 섹션만 넘긴다.
  href?: string
  section: ExploreSection
  className?: string
}

// SCR-022 v4 섹션 제목: 18 Bold / '전체 보기' 13 Regular Text/Tertiary.
export function ExploreSectionHeader({
  title,
  href,
  section,
  className,
}: ExploreSectionHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between', className)}>
      <h2 className="text-text-primary text-lg leading-[1.6] font-bold">{title}</h2>
      {href && (
        <Link
          href={href}
          onClick={() => track('explore_see_all', { section })}
          className="text-text-tertiary text-[13px] leading-[1.4] tracking-[0.01em]"
        >
          전체 보기
        </Link>
      )}
    </div>
  )
}
