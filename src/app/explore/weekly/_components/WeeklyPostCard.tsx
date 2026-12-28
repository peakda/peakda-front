import Image from 'next/image'
import Link from 'next/link'
import type { CardNewsCardResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { toCardNewsHref } from '@/lib/utils/cardNews'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'

const PLACEHOLDER_IMAGE = '/images/exploreEmpty.jpg'

interface WeeklyPostCardProps {
  card: CardNewsCardResponse
  onOpen?: () => void
}

// Figma Card_게시물(SCR-022g·022g v2). 표지·제목·번호-명소 칩. 카드 전체를 누르면 가볼 곳 상세(SCR-022c)로 간다.
export function WeeklyPostCard({ card, onOpen }: WeeklyPostCardProps) {
  return (
    <Link
      href={toCardNewsHref(card.id, 'weekly_list')}
      onClick={onOpen}
      className="bg-bg-secondary flex items-start gap-3 rounded-xl p-3"
    >
      <div className="relative h-30 w-24 shrink-0 overflow-hidden rounded-lg">
        <Image
          src={toHttpsImageUrl(card.coverImageUrl) ?? PLACEHOLDER_IMAGE}
          alt={card.title}
          fill
          sizes="96px"
          className="object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <p className="text-text-primary w-full text-base leading-[1.5] font-semibold tracking-[-0.005em] whitespace-pre-line">
          {card.title}
        </p>
        <ul className="flex flex-wrap gap-1">
          {card.spots.map((spot) => (
            <li
              key={spot.spotId}
              className="bg-bg-primary text-text-secondary rounded-full px-2 py-[3px] text-[11px] leading-[1.4] font-semibold tracking-[0.01em] whitespace-nowrap"
            >
              {String(spot.chipOrder).padStart(2, '0')} {spot.name}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  )
}
