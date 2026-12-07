interface FeedFlowerFilterChipProps {
  // 고른 꽃 이름. 없으면 '전체 식물 ▾'
  label: string | null
  onOpen: () => void
  onClear: () => void
}

// 피드 헤더의 꽃 필터 칩 (SCR-023 ②·023d ①, 높이 28px).
// 기본은 '전체 식물 ▾' — 누르면 식물 종류 시트. 적용하면 '단풍 ✕' — 이름은 시트를 다시 열고 ✕ 는 한 번에 해제한다.
export function FeedFlowerFilterChip({ label, onOpen, onClear }: FeedFlowerFilterChipProps) {
  if (!label) {
    return (
      <button
        type="button"
        onClick={onOpen}
        // 보이는 높이는 28px, 터치 영역은 위아래로 8px 넓혀 44px 로 맞춘다.
        className="relative flex h-7 cursor-pointer items-center rounded-full border border-white/30 px-2 text-sm leading-normal font-medium text-gray-500 after:absolute after:-inset-x-1 after:-inset-y-2"
      >
        전체 식물 ▾
      </button>
    )
  }

  return (
    <div className="flex h-7 items-center rounded-full bg-green-300 text-sm leading-normal font-bold text-gray-900">
      <button
        type="button"
        onClick={onOpen}
        className="relative h-full cursor-pointer pr-0.5 pl-2 after:absolute after:-inset-y-2 after:right-0 after:-left-1"
      >
        {label}
      </button>
      <button
        type="button"
        aria-label="식물 필터 해제"
        onClick={onClear}
        className="relative h-full cursor-pointer pr-2 pl-0.5 after:absolute after:-inset-y-2 after:-right-1 after:left-0"
      >
        ✕
      </button>
    </div>
  )
}
