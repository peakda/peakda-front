'use client'

import { memo, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { FeedPostCard } from '@/app/feed/_components/FeedPostCard'
import { useImpression } from '@/hooks/useImpression'
import { observeNearViewport } from '@/hooks/useNearViewport'
import { useTrackPhotoSwipe } from '@/hooks/useTrackPhotoSwipe'
import { track } from '@/lib/analytics'
import { toAdTypes } from '@/lib/utils/contentLink'
import { toFlowerKeys } from '@/lib/utils/feed'
import { toSummaryImages } from '@/lib/utils/spotRecordToFeed'
import type { FeedRecordSummaryResponse } from '@/api/facades/generated/peakdaApi.schemas'

// 카드 1장이 화면 높이라 앞뒤 2장씩, 보는 카드까지 5장을 그린다. 200% 로 두면 경계에 맞닿은 3번째 카드까지 그려진다.
const RENDER_MARGIN = '150% 0px'

const noopSubscribe = () => () => {}

interface FeedPostSlotProps {
  record: FeedRecordSummaryResponse
  isOwner: boolean
  onEdit: (id: number) => void
  onDelete: (id: number) => void
  // 목록 첫 카드. 첫 사진을 우선 로드하고, 멀어져도 지우지 않는다 — 배너(SCR-023e)를 다시 그리면 노출 이벤트가 또 나간다.
  isFirst: boolean
  banner?: ReactNode
}

// 피드 카드 한 장의 자리. 무한 스크롤로 수백 장이 쌓여도 화면 앞뒤 카드만 그리고, 나머지는 같은 높이의 빈 자리로 둔다.
// 자리는 지우지 않으므로 스크롤 위치·스냅·상세 링크가 그대로이고, 카드와 함께 사라지면 안 되는 것(사진 번호·분석 집계)을 여기서 든다.
export const FeedPostSlot = memo(function FeedPostSlot({
  record,
  isOwner,
  onEdit,
  onDelete,
  isFirst,
  banner,
}: FeedPostSlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  // 서버 HTML 에는 첫 페이지 카드가 모두 담겨야 한다(검색엔진). 하이드레이션 때도 똑같이 그린 뒤 멀리 있는 카드를 지운다.
  const isHydrating = useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true
  )
  const [isRendered, setRendered] = useState(isHydrating || isFirst)
  const [photoIndex, setPhotoIndex] = useState(0)

  useEffect(() => {
    if (!ref.current || isFirst) return
    return observeNearViewport(ref.current, setRendered, RENDER_MARGIN)
  }, [isFirst])

  useTrackPhotoSwipe(photoIndex, record.id, toSummaryImages(record).length, 'feed_list')
  useImpression(ref, () =>
    track('feed_record_impression', {
      record_id: record.id,
      plant: toFlowerKeys(record.plants),
      has_ad_link: toAdTypes(record).length > 0,
      visit_year: record.visitedDate ? Number(record.visitedDate.slice(0, 4)) : undefined,
    })
  )

  return (
    <div ref={ref} className="relative h-dvh snap-start snap-always">
      {(isRendered || isFirst) && (
        <FeedPostCard
          record={record}
          priority={isFirst}
          isOwner={isOwner}
          onEdit={onEdit}
          onDelete={onDelete}
          banner={banner}
          initialPhotoIndex={photoIndex}
          onPhotoChange={setPhotoIndex}
        />
      )}
      {/* v8 카드에는 상세로 가는 화면 요소가 없다. 검색엔진·스크린리더가 상세를 찾도록 링크만 남긴다(사용자 결정 2026-12-06). */}
      <Link href={`/feed/${record.id}`} className="sr-only">
        {record.user.nickname}님의 기록 자세히 보기
      </Link>
    </div>
  )
})
