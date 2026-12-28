import Image from 'next/image'
import Link from 'next/link'
import { CardBadge } from '@/components/ui/card/CardBadge'
import { BLOOM_LABEL, BLOOM_STAGE_BADGE } from '@/lib/utils/spotRecordToFeed'
import { cn } from '@/lib/utils/cn'

interface MyFeedProps {
  id: number
  image: string
  date: string
  isPopular?: boolean
  bloomStage?: keyof typeof BLOOM_LABEL
}

export function MyFeed({ id, image, date, isPopular = false, bloomStage }: MyFeedProps) {
  return (
    <Link
      href={`/feed/${id}`}
      className="relative block aspect-square overflow-hidden rounded-lg bg-gray-200"
    >
      <Image src={image} alt="내 기록" fill sizes="33vw" className="object-cover" />
      {/* 기록 상태 뱃지 (Component my_feed — 계절 도감 꽃별 기록 썸네일과 같은 자리·모양) */}
      {bloomStage && (
        <span
          className={cn(
            'absolute top-2 right-2 flex h-6 items-center rounded-full px-1.5 text-xs leading-[1.4] font-medium tracking-[0.01em]',
            BLOOM_STAGE_BADGE[bloomStage]
          )}
        >
          {BLOOM_LABEL[bloomStage]}
        </span>
      )}
      {isPopular && (
        <CardBadge label="인기" variant="bloom" className="absolute top-1.5 right-1.5" />
      )}
      <span className="absolute bottom-1.5 left-1.5 text-xs font-medium text-white drop-shadow">
        {date}
      </span>
    </Link>
  )
}
