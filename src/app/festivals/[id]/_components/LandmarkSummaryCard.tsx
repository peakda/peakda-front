import { cn } from '@/lib/utils/cn'

interface LandmarkSummaryCardProps {
  // 값을 모르면 비운다. 큰 글씨 자리를 비워 두고 나머지만 보여준다.
  main?: { label: string; value: string } | null
  side?: { label: string; value: string; isMuted?: boolean } | null
  note?: string | null
}

// 일출·트리 상세 사진 바로 아래의 큰 카드 (SCR-025s): 해 뜨는 시각이나 전시 기간을 크게 보여준다.
export function LandmarkSummaryCard({ main, side, note }: LandmarkSummaryCardProps) {
  return (
    <div className="bg-bg-secondary flex flex-col gap-3 rounded-2xl p-4">
      <dl className="flex items-end justify-between gap-3">
        {main && (
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-text-tertiary text-xs leading-[1.4] font-medium">{main.label}</dt>
            <dd className="text-text-primary text-[32px] leading-[1.3] font-bold tracking-[-0.02em]">
              {main.value}
            </dd>
          </div>
        )}
        {side && (
          <div className="ml-auto flex shrink-0 flex-col items-end gap-0.5 text-right">
            <dt className="text-text-tertiary text-xs leading-[1.4] font-medium">{side.label}</dt>
            <dd
              className={cn(
                'text-base leading-[1.5] font-semibold',
                side.isMuted ? 'text-text-tertiary' : 'text-text-primary'
              )}
            >
              {side.value}
            </dd>
          </div>
        )}
      </dl>
      {note && (
        <p className="border-border-primary text-text-tertiary border-t pt-3 text-xs leading-[1.4] font-medium">
          {note}
        </p>
      )}
    </div>
  )
}
