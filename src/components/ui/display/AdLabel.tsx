import { cn } from '@/lib/utils/cn'

interface AdLabelProps {
  label: string
  className?: string
}

// 광고 표시 (Figma Label_광고표시). 접거나 숨길 수 없는 표시라 줄어들지 않게 둔다.
// 어두운 카드·시트에서도 밝은 색 그대로라 semantic 토큰을 쓰지 않는다(.dark 에서 바뀐다).
export function AdLabel({ label, className }: AdLabelProps) {
  return (
    <span
      className={cn(
        'shrink-0 rounded bg-gray-200 px-2 py-[3px] text-[11px] leading-[1.4] font-semibold tracking-[0.01em] whitespace-nowrap text-gray-700',
        className
      )}
    >
      {label}
    </span>
  )
}
