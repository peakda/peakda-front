import Link from 'next/link'
import type { NearbyFestivalItem } from '@/api/facades/generated/peakdaApi.schemas'
import { TicketIcon } from '@/components/ui/icon/TicketIcon'
import { formatFestivalBannerPeriod } from '@/lib/utils/festivalStatus'
import { nearbyHasUnknownEnd } from '@/lib/utils/landmark'

interface SpotFestivalBannerProps {
  festival: NearbyFestivalItem
}

// SCR-027 수정안 ③ — 장소 상세에서 축제 상세(SCR-027)로 보내는 '이 장소의 축제' 배너.
// 아이콘 두 개는 Figma 아이콘(Ticket·Right, Outline) SVG 그대로다(lucide 모양과 다르다).
export function SpotFestivalBanner({ festival }: SpotFestivalBannerProps) {
  return (
    <Link
      href={`/festivals/${festival.festivalId}`}
      className="bg-bg-secondary flex items-center gap-2.5 rounded-xl px-3.5 py-3"
    >
      <TicketIcon className="text-icon-secondary" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-text-tertiary text-xs leading-[1.4] font-medium">
          {festival.kind === 'TREE'
            ? '이 장소의 트리'
            : festival.kind === 'SUNRISE'
              ? '이 장소의 일출 명소'
              : '이 장소의 축제'}
        </span>
        <span className="text-text-primary w-full truncate text-sm leading-[1.5] font-medium">
          {festival.name}
          {!nearbyHasUnknownEnd(festival) &&
            ` · ${formatFestivalBannerPeriod(festival.startsOn, festival.endsOn)}`}
        </span>
      </div>
      <RightIcon />
    </Link>
  )
}

function RightIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="text-icon-secondary shrink-0"
    >
      <path
        d="M12 4L20 12L12 20"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
