import Image from 'next/image'
import Link from 'next/link'
import type { CollectionRecord } from '@/api/facades/collection'
import { BLOOM_LABEL } from '@/lib/utils/spotRecordToFeed'
import { toShortDate } from '@/lib/utils/collection'
import { cn } from '@/lib/utils/cn'

interface CollectionRecordThumbProps {
  record: CollectionRecord
  // 칸을 눌렀을 때. 분석 이벤트용이다.
  onOpen?: () => void
}

const BADGE = 'absolute flex items-center text-xs leading-[1.4] font-medium tracking-[0.01em]'

// 절정은 Figma my_feed 뱃지(Pink/400) 그대로, 나머지 단계는 기존 개화 단계 뱃지 색을 따른다.
const STAGE_BADGE: Record<keyof typeof BLOOM_LABEL, string> = {
  EARLY: 'bg-green-50 text-green-300',
  STARTING: 'bg-pink-50 text-pink-300',
  PEAK: 'bg-pink-400 text-gray-50',
  LATE: 'bg-pink-50 text-pink-600',
}

// 꽃별 기록 그리드 한 칸 (SCR-024l my_feed). 누르면 기록 상세로 간다.
export function CollectionRecordThumb({ record, onOpen }: CollectionRecordThumbProps) {
  const photo = record.coverPhoto
  return (
    <Link
      href={`/feed/${record.id}`}
      onClick={onOpen}
      className="relative block aspect-square overflow-hidden rounded-lg bg-gray-200 drop-shadow-[0px_6px_8px_rgba(0,0,0,0.08)]"
    >
      {photo && (
        <Image
          src={photo.variants.thumbnail || photo.url}
          alt={`${record.spotName} 기록`}
          fill
          sizes="33vw"
          className="object-cover"
        />
      )}
      {record.bloomStage && (
        <span
          className={cn(
            BADGE,
            'top-2 right-2 h-6 rounded-full px-1.5',
            STAGE_BADGE[record.bloomStage]
          )}
        >
          {BLOOM_LABEL[record.bloomStage]}
        </span>
      )}
      {record.visitedDate && (
        <span
          className={cn(BADGE, 'bottom-2 left-2 h-5 rounded bg-gray-950/80 px-1.5 text-gray-50')}
        >
          {toShortDate(record.visitedDate)}
        </span>
      )}
    </Link>
  )
}
