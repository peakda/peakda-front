interface AdLabelProps {
  label: string
}

// 광고 표시 (Figma Label_광고표시). 접거나 숨길 수 없는 표시라 줄어들지 않게 둔다.
export function AdLabel({ label }: AdLabelProps) {
  return (
    <span className="bg-bg-tertiary text-text-secondary shrink-0 rounded px-2 py-[3px] text-[11px] leading-[1.4] font-semibold tracking-[0.01em] whitespace-nowrap">
      {label}
    </span>
  )
}
