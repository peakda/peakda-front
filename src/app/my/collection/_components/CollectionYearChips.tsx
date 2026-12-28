import Link from 'next/link'
import { cn } from '@/lib/utils/cn'

interface CollectionYearChipsProps {
  // 서버가 준 연도 칩(기록이 있는 해 + 올해, 최신순)
  years: number[]
  selected: number
  hrefFor: (year: number) => string
  // 다른 해를 눌렀을 때. 분석 이벤트용이다.
  onSelect?: (year: number) => void
}

// 연도 선택 (SCR-024j~m). 해를 바꿔도 뒤로 가기가 이전 화면으로 가도록 주소를 쌓지 않고 바꾼다.
export function CollectionYearChips({
  years,
  selected,
  hrefFor,
  onSelect,
}: CollectionYearChipsProps) {
  return (
    <nav aria-label="연도 선택" className="flex items-center gap-2">
      {years.map((year) => (
        <Link
          key={year}
          href={hrefFor(year)}
          replace
          onClick={() => year !== selected && onSelect?.(year)}
          aria-current={year === selected ? 'true' : undefined}
          className={cn(
            'flex h-7 items-center rounded-full px-2 text-sm leading-normal',
            year === selected ? 'bg-green-300 font-bold text-gray-50' : 'font-medium text-gray-500'
          )}
        >
          {year}
        </Link>
      ))}
    </nav>
  )
}
