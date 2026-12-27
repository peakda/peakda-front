import Link from 'next/link'
import type { NearbyFestivalItem } from '@/api/facades/generated/peakdaApi.schemas'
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
      <TicketIcon />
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

function TicketIcon() {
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
        d="M15 5V7M15 11V13M15 17V19M5 5H19C19.5304 5 20.0391 5.21071 20.4142 5.58579C20.7893 5.96086 21 6.46957 21 7V10C20.4696 10 19.9609 10.2107 19.5858 10.5858C19.2107 10.9609 19 11.4696 19 12C19 12.5304 19.2107 13.0391 19.5858 13.4142C19.9609 13.7893 20.4696 14 21 14V17C21 17.5304 20.7893 18.0391 20.4142 18.4142C20.0391 18.7893 19.5304 19 19 19H5C4.46957 19 3.96086 18.7893 3.58579 18.4142C3.21071 18.0391 3 17.5304 3 17V14C3.53043 14 4.03914 13.7893 4.41421 13.4142C4.78929 13.0391 5 12.5304 5 12C5 11.4696 4.78929 10.9609 4.41421 10.5858C4.03914 10.2107 3.53043 10 3 10V7C3 6.46957 3.21071 5.96086 3.58579 5.58579C3.96086 5.21071 4.46957 5 5 5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
