import Image from 'next/image'
import Link from 'next/link'
import type { CollectionRecord } from '@/api/facades/collection'
import { BLOOM_LABEL, BLOOM_STAGE_BADGE } from '@/lib/utils/spotRecordToFeed'
import { toShortDate } from '@/lib/utils/collection'
import { cn } from '@/lib/utils/cn'

interface CollectionRecordThumbProps {
  record: CollectionRecord
  // 칸을 눌렀을 때. 분석 이벤트용이다.
  onOpen?: () => void
  // 주면 상세로 가지 않고 이걸 부른다(타인 꽃별 기록 SCR-024o → 기록 시트).
  onSelect?: () => void
}

const BADGE = 'absolute flex items-center text-xs leading-[1.4] font-medium tracking-[0.01em]'

const CELL =
  'relative block aspect-square w-full overflow-hidden rounded-lg bg-gray-200 drop-shadow-[0px_6px_8px_rgba(0,0,0,0.08)]'

// 꽃별 기록 그리드 한 칸 (SCR-024l my_feed). 누르면 기록 상세로 간다(onSelect 가 있으면 그걸 부른다).
export function CollectionRecordThumb({ record, onOpen, onSelect }: CollectionRecordThumbProps) {
  const photo = record.coverPhoto
  const content = (
    <>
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
            BLOOM_STAGE_BADGE[record.bloomStage]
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
    </>
  )

  return onSelect ? (
    <button
      type="button"
      className={cn(CELL, 'cursor-pointer')}
      onClick={() => {
        onOpen?.()
        onSelect()
      }}
    >
      {content}
    </button>
  ) : (
    <Link href={`/feed/${record.id}`} onClick={onOpen} className={CELL}>
      {content}
    </Link>
  )
}
