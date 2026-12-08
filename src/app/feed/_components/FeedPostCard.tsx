'use client'

import { memo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { AvatarImage } from '@/components/ui/display/AvatarImage'
import { TimeAgoText } from '@/components/ui/display/TimeAgoText'
import { ReportModal } from '@/components/ui/card/ReportModal'
import { FeedFollowButton } from '@/app/feed/_components/FeedFollowButton'
import { FeedLinkChip } from '@/app/feed/_components/FeedLinkChip'
import { FeedReactionRow } from '@/app/feed/_components/FeedReactionRow'
import { useReport } from '@/api/facades/report'
import { useCarousel } from '@/hooks/useEmblaCarousel'
import { useImpression } from '@/hooks/useImpression'
import { useNearViewport } from '@/hooks/useNearViewport'
import { usePhotoCarouselImages } from '@/hooks/usePhotoCarouselImages'
import { useReactionToggle } from '@/hooks/useReactionToggle'
import { useTrackPhotoSwipe } from '@/hooks/useTrackPhotoSwipe'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { track } from '@/lib/analytics'
import { buildReportRequest, isFollowingAuthor } from '@/lib/utils/feed'
import { formatPostedAt, formatVisitDate } from '@/lib/utils/feedDate'
import { BLOOM_LABEL, toSummaryImages } from '@/lib/utils/spotRecordToFeed'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { cn } from '@/lib/utils/cn'
import type {
  CreateReportRequestReason,
  FeedRecordSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

// 기록자가 고른 상태 Badge (Figma Component › Badge: 이르다·피기시작·절정·종료).
const STAGE_BADGE: Record<keyof typeof BLOOM_LABEL, string> = {
  EARLY: 'bg-green-50 text-green-300',
  STARTING: 'bg-pink-50 text-pink-300',
  PEAK: 'bg-pink-300 text-white',
  LATE: 'bg-pink-50 text-pink-600',
}

const OVERLAY_CHIP =
  'flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-gray-950/80 pl-2 text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-white'

interface FeedPostCardProps {
  record: FeedRecordSummaryResponse
  isOwner: boolean
  // 콜백은 id 를 받는다. 목록에서 카드마다 새 클로저를 만들면 memo 가 무력화된다.
  onEdit: (id: number) => void
  onDelete: (id: number) => void
  // 목록 첫 카드만 true — 첫 사진(LCP 후보)을 lazy 대신 우선 로드한다.
  priority?: boolean
}

// 피드 v8 카드 (SCR-023). 너비는 화면 폭, 높이는 첫 사진 비율(4:5~1.91:1, 넘으면 가운데 잘림)을 따른다.
// 세로·정사각 사진은 사진 아래쪽 그라데이션 위에, 가로 사진은 사진 아래에 작성자·본문·링크·반응을 둔다.
// 무한 스크롤로 수백 장이 쌓이므로 memo 로 감싸고, 화면 밖 카드는 content-visibility 로 그리기를 건너뛴다.
export const FeedPostCard = memo(function FeedPostCard({
  record,
  isOwner,
  onEdit,
  onDelete,
  priority = false,
}: FeedPostCardProps) {
  const images = toSummaryImages(record)
  const { ref: visibilityRef, isNear } = useNearViewport<HTMLElement>(false)
  const { emblaRef, selectedIndex, scrollSnaps } = useCarousel({ loop: true, active: isNear })
  const { shouldRenderImage, onImageSettled } = usePhotoCarouselImages(images.length, selectedIndex)
  useTrackPhotoSwipe(selectedIndex, record.id, images.length, 'feed_list')
  useImpression(visibilityRef, () =>
    track('feed_record_impression', {
      record_id: record.id,
      plant: record.plants.map((plant) => plant.name),
      visit_year: record.visitedDate ? Number(record.visitedDate.slice(0, 4)) : undefined,
    })
  )

  // 서버가 사진 크기를 주지 않아 첫 사진을 받은 뒤에 가로 사진인지 안다. 받기 전에는 세로(글이 사진 위)로 둔다.
  const [isLandscape, setLandscape] = useState(false)
  const { overview, toggle } = useReactionToggle(record.id, record.reactions)
  const openFeedRecordDrawer = useDrawerStore((s) => s.openFeedRecordDrawer)
  const [isReportModalOpen, setReportModalOpen] = useState(false)
  const report = useReport()

  const authorImageUrl = toHttpsImageUrl(record.user.profileImageUrl)
  const postedAt = formatPostedAt(record.publishedAt ?? record.createdAt)
  const visitDate = formatVisitDate(record.visitedDate ?? record.createdAt)

  const openSheet = (source: 'more' | 'reaction_more') => {
    track('feed_record_sheet_open', { record_id: record.id, source })
    openFeedRecordDrawer({
      record,
      isOwner,
      onReact: toggle,
      onEdit: () => onEdit(record.id),
      onDelete: () => onDelete(record.id),
      onReport: () => setReportModalOpen(true),
    })
  }

  const handleReportSubmit = (reason: CreateReportRequestReason, detail?: string) => {
    report.mutate(
      { data: buildReportRequest(record.id, reason, detail) },
      {
        onSuccess: () => {
          setReportModalOpen(false)
          toast.success('신고가 접수되었어요')
        },
        onError: () => toast.error('신고를 접수하지 못했어요'),
      }
    )
  }

  const content = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          {/* 유저 화면은 로그인 전용이라 크롤러가 따라가면 로그인 리다이렉트만 받는다 */}
          <Link
            href={`/users/${record.user.id}`}
            rel="nofollow"
            className="flex h-11 min-w-0 items-center gap-2"
            onClick={() => track('feed_author_click', { author_id: record.user.id })}
          >
            <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-800">
              {authorImageUrl ? (
                <AvatarImage src={authorImageUrl} alt="" fill sizes="32px" className="object-cover" />
              ) : (
                <Image src="/icons/person.svg" alt="" width={16} height={16} />
              )}
            </span>
            <span className="truncate text-sm leading-normal font-bold text-white">
              {record.user.nickname}
            </span>
          </Link>
          {!isOwner && (
            <FeedFollowButton userId={record.user.id} following={isFollowingAuthor(record.user)} />
          )}
          <TimeAgoText
            text={postedAt}
            className="shrink-0 text-xs leading-[1.4] tracking-[-0.02em] text-gray-400"
          />
        </div>

        {record.memo && (
          <button
            type="button"
            onClick={() => openSheet('more')}
            className="flex w-full cursor-pointer text-left"
          >
            {/* 2줄 말줄임 끝에 '더보기'를 붙인다: 왼쪽 float 높이를 (2줄 - 1줄)로 잡아 '더보기'를 마지막 줄 오른쪽에 내린다. */}
            <span className="line-clamp-2 text-sm leading-normal tracking-[-0.02em] wrap-anywhere text-white before:float-right before:h-[calc(100%-1.5em)] before:content-['']">
              <span className="float-right clear-both pl-1 text-gray-400">더보기</span>
              {record.memo}
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {record.contentLink && (
          <div className="no-scrollbar flex w-full gap-1 overflow-x-auto">
            <FeedLinkChip recordId={record.id} link={record.contentLink} enabled={isNear} />
          </div>
        )}
        <FeedReactionRow
          recordId={record.id}
          overview={overview}
          onToggle={toggle}
          onOpenSheet={() => openSheet('reaction_more')}
        />
      </div>
    </div>
  )

  return (
    <article
      ref={visibilityRef}
      className="@container border-b border-white/8 bg-gray-950 [contain-intrinsic-size:auto_520px] [content-visibility:auto]"
    >
      <div className="relative overflow-hidden">
        {/* 사진이 1장이면 캐러셀이 필요 없다. ref 를 안 달면 Embla 인스턴스(측정·옵저버)를 만들지 않는다 */}
        <div
          ref={images.length > 1 && (isNear || scrollSnaps.length > 0) ? emblaRef : undefined}
          className="mp-no-track overflow-hidden"
        >
          <div className="flex touch-pan-y">
            {images.map((src, i) =>
              i === 0 ? (
                // 첫 장이 카드 높이를 정한다. width·height 는 받기 전 자리(4:5)이고, 받은 뒤엔 실제 비율을 따른다.
                <div key={i} className="min-w-0 flex-[0_0_100%] bg-gray-900">
                  <Image
                    src={src}
                    alt={`${record.user.nickname}님의 기록 사진 1`}
                    width={1080}
                    height={1350}
                    sizes="(max-width: 430px) 100vw, 430px"
                    priority={priority}
                    className="block h-auto max-h-[125cqw] min-h-[52.36cqw] w-full object-cover"
                    onLoad={(event) => {
                      const { naturalWidth, naturalHeight } = event.currentTarget
                      setLandscape(naturalWidth > naturalHeight)
                      onImageSettled()
                    }}
                    onError={onImageSettled}
                  />
                </div>
              ) : (
                // 나머지는 첫 장 높이에 맞춰 가운데를 자른다(넘길 때 카드 높이가 흔들리지 않게).
                <div key={i} className="relative min-w-0 flex-[0_0_100%] bg-gray-900">
                  {shouldRenderImage(i) && (
                    <Image
                      src={src}
                      alt={`${record.user.nickname}님의 기록 사진 ${i + 1}`}
                      fill
                      sizes="(max-width: 430px) 100vw, 430px"
                      className="object-cover"
                      onLoad={onImageSettled}
                      onError={onImageSettled}
                    />
                  )}
                </div>
              )
            )}
          </div>
        </div>

        {!isLandscape && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px] bg-linear-to-b from-transparent to-black/80" />
            <div className="absolute inset-x-4 bottom-4">{content}</div>
          </>
        )}

        {/* 장소 · 방문일 · 상태 — 어떤 비율에서도 위쪽 12px */}
        <div className="absolute top-3 right-14 left-3 flex items-center gap-1.5">
          <Link
            href={`/spot/${record.spotId}`}
            className={cn(OVERLAY_CHIP, 'min-w-0 pr-3')}
            onClick={() =>
              track('feed_place_click', { record_id: record.id, place_id: record.spotId })
            }
          >
            <Image
              src="/icons/Pin.svg"
              alt=""
              width={16}
              height={16}
              className="shrink-0 brightness-0 invert"
            />
            <span className="truncate">{record.spotName}</span>
          </Link>
          <span className={cn(OVERLAY_CHIP, record.bloomStage ? 'pr-1' : 'pr-3')}>
            <TimeAgoText text={visitDate} />
            {record.bloomStage && (
              <span
                className={cn(
                  'flex h-5 items-center rounded px-1.5 text-xs leading-[1.4] font-medium tracking-[0.01em]',
                  STAGE_BADGE[record.bloomStage]
                )}
              >
                {BLOOM_LABEL[record.bloomStage]}
              </span>
            )}
          </span>
        </div>

        {images.length > 1 && (
          <span className="absolute top-3 right-3 rounded-full bg-gray-950/80 px-2.5 py-1 text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-gray-50">
            {selectedIndex + 1}/{images.length}
          </span>
        )}
      </div>

      {isLandscape && <div className="p-4">{content}</div>}

      {/* v8 카드에는 상세로 가는 화면 요소가 없다. 검색엔진·스크린리더가 상세를 찾도록 링크만 남긴다(사용자 결정 2026-12-06). */}
      <Link href={`/feed/${record.id}`} className="sr-only">
        {record.user.nickname}님의 기록 자세히 보기
      </Link>

      {isReportModalOpen && (
        <ReportModal
          onSubmit={handleReportSubmit}
          onCancel={() => setReportModalOpen(false)}
          isSubmitting={report.isPending}
        />
      )}
    </article>
  )
})
