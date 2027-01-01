import type { CardBadgeVariant } from '@/components/ui/card/CardBadge'
import { cn } from '@/lib/utils/cn'

interface TagProps {
  text: string
  variant?: CardBadgeVariant
  className?: string
}

// 진한 분홍은 '절정'(bloom)에만 쓴다. 나머지는 CardBadge 와 같은 단계 색, 단계가 없는 표시(명소·동네)는 회색.
const VARIANT_STYLES: Record<CardBadgeVariant, string> = {
  dark: 'bg-bg-quaternary-80 text-white',
  bloom: 'bg-pink-400 text-white',
  secondary: 'bg-bg-tertiary text-text-tertiary',
  green: 'bg-green-50 text-brand-secondary',
  starting: 'bg-pink-50 text-pink-200',
  late: 'bg-pink-50 text-pink-600',
}

export function Tag({ text, variant = 'bloom', className }: TagProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        VARIANT_STYLES[variant],
        className
      )}
    >
      {text}
    </div>
  )
}
