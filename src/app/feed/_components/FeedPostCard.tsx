'use client'

import { memo, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { AdLabel } from '@/components/ui/display/AdLabel'
import { AvatarImage } from '@/components/ui/display/AvatarImage'
import { TimeAgoText } from '@/components/ui/display/TimeAgoText'
import { ReportModal } from '@/components/ui/card/ReportModal'
import { FeedFollowButton } from '@/app/feed/_components/FeedFollowButton'
import { FeedAffiliateChip, FeedLinkChip } from '@/app/feed/_components/FeedLinkChip'
import { FeedMoreMenu } from '@/app/feed/_components/FeedMoreMenu'
import { FeedReactionRow } from '@/app/feed/_components/FeedReactionRow'
import { useReport } from '@/api/facades/report'
import { useCarousel } from '@/hooks/useEmblaCarousel'
import { useImpression } from '@/hooks/useImpression'
import { useNearViewport } from '@/hooks/useNearViewport'
import { usePhotoCarouselImages } from '@/hooks/usePhotoCarouselImages'
import { useReactionToggle } from '@/hooks/useReactionToggle'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { useTrackPhotoSwipe } from '@/hooks/useTrackPhotoSwipe'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { track } from '@/lib/analytics'
import { AD_LINK_SHORT_LABEL, toAdTypes } from '@/lib/utils/contentLink'
import { buildReportRequest, toFlowerKeys } from '@/lib/utils/feed'
import { formatPostedAt, formatVisitDate } from '@/lib/utils/feedDate'
import {
  BLOOM_LABEL,
  BLOOM_STAGE_BADGE,
  toSummaryImages,
  toSummaryPhotoSizes,
} from '@/lib/utils/spotRecordToFeed'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { cn } from '@/lib/utils/cn'
import type {
  CreateReportRequestReason,
  FeedRecordSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

// Chip_오버레이: Background/Quaternary 80%(#1A1D24) · Text/Primary inverse(#F8F9FB) — 기획 답변 7절
const OVERLAY_CHIP =
  'flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-gray-950/80 pl-2 text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-gray-50'

// 서버가 크기를 모르는 사진이 로드 전에 차지할 자리 (4:5)
const DEFAULT_PHOTO_SIZE = { width: 1080, height: 1350 }

interface FeedPostCardProps {
  record: FeedRecordSummaryResponse
  isOwner: boolean
  // 콜백은 id 를 받는다. 목록에서 카드마다 새 클로저를 만들면 memo 가 무력화된다.
  onEdit: (id: number) => void
  onDelete: (id: number) => void
  // 목록 첫 카드만 true — 첫 사진(LCP 후보)을 lazy 대신 우선 로드한다.
  priority?: boolean
  // 미디어 영역 맨 위에 얹는 안내 바(SCR-023e 작년 기록 배너). 사진 위 칩은 그 아래 12px 로 내려간다.
  banner?: ReactNode
}

// 피드 v8 카드 (SCR-023 · 📐 사진 비율 규칙, 기획 답변 2026-12-11). 한 화면에 기록 1개(위아래 스냅).
// 미디어 영역 = 헤더와 내비 사이 남는 높이 전체(헤더·내비가 숨으면 커진다 — FeedClient 의 data-chrome).
// 사진은 너비 맞춤, 영역보다 길면 영역 높이에 맞춰 줄이고 자르지 않는다. 남는 곳은 같은 사진을 흐리게 깐다(장마다 같은 규칙).
// 세로·정사각 사진은 사진 아래쪽 그라데이션 위에, 가로 사진은 사진 아래 흐린 배경 위에 작성자·본문·링크·반응을 둔다.
// 무한 스크롤로 수백 장이 쌓이므로 memo 로 감싸고, 화면 밖 카드는 content-visibility 로 그리기를 건너뛴다.
export const FeedPostCard = memo(function FeedPostCard({
  record,
  isOwner,
  onEdit,
  onDelete,
  priority = false,
  banner,
}: FeedPostCardProps) {
  const images = toSummaryImages(record)
  const photoSizes = toSummaryPhotoSizes(record)
  const adTypes = toAdTypes(record)
  const { ref: visibilityRef, isNear } = useNearViewport<HTMLElement>(false)
  const { emblaRef, selectedIndex, scrollSnaps } = useCarousel({ loop: true, active: isNear })
  const { shouldRenderImage, onImageSettled } = usePhotoCarouselImages(images.length, selectedIndex)
  useTrackPhotoSwipe(selectedIndex, record.id, images.length, 'feed_list')
  useImpression(visibilityRef, () =>
    track('feed_record_impression', {
      record_id: record.id,
      plant: toFlowerKeys(record.plants),
      has_ad_link: adTypes.length > 0,
      visit_year: record.visitedDate ? Number(record.visitedDate.slice(0, 4)) : undefined,
    })
  )

  // 글 위치는 첫 사진 기준이다 — 넘겨도 글은 그대로 있다. 서버가 준 크기로 처음부터 정하고,
  // 크기가 없는 기존 사진은 받은 뒤에 가로인지 안다. 받기 전에는 세로(글이 사진 위)로 둔다.
  const [isLoadedLandscape, setLoadedLandscape] = useState(false)
  const firstSize = photoSizes[0]
  const isLandscape = firstSize ? firstSize.width > firstSize.height : isLoadedLandscape
  const { overview, toggle } = useReactionToggle(record.id, record.reactions)
  const openFeedRecordDrawer = useDrawerStore((s) => s.openFeedRecordDrawer)
  const [isReportModalOpen, setReportModalOpen] = useState(false)
  const report = useReport()
  const requireLogin = useRequireLogin()

  const authorImageUrl = toHttpsImageUrl(record.user.profileImageUrl)
  const postedAt = formatPostedAt(record.publishedAt ?? record.createdAt)
  const visitDate = formatVisitDate(record.visitedDate ?? record.createdAt)

  const openSheet = (source: 'more' | 'reaction_more') => {
    track('feed_record_sheet_open', { record_id: record.id, source })
    openFeedRecordDrawer({ record, onReact: toggle })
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
      <div className="relative flex flex-col gap-2">
        {/* 오른쪽 끝은 ⋯ 버튼 자리로 비워 둔다 */}
        <div className="flex items-center gap-2 pr-10">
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
            <FeedFollowButton userId={record.user.id} following={record.user.following} />
          )}
          <TimeAgoText
            text={postedAt}
            className="shrink-0 text-xs leading-[1.4] tracking-[-0.02em] text-gray-400"
          />
        </div>
        <FeedMoreMenu
          isOwner={isOwner}
          onEdit={() => onEdit(record.id)}
          onDelete={() => onDelete(record.id)}
          onReport={() => requireLogin(() => setReportModalOpen(true))}
        />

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
        {/* 링크 줄 — 광고 표시(맨 앞) → 일반 링크 → 제휴 상품. 넘치면 가로로 넘긴다. */}
        {(record.contentLink || record.affiliateLink) && (
          <div className="no-scrollbar flex w-full gap-1 overflow-x-auto">
            {adTypes.map((type) => (
              <AdLabel
                key={type}
                label={AD_LINK_SHORT_LABEL[type]}
                className="flex h-7 items-center rounded-md"
              />
            ))}
            {record.contentLink && (
              <FeedLinkChip recordId={record.id} link={record.contentLink} enabled={isNear} />
            )}
            {record.affiliateLink && (
              <FeedAffiliateChip recordId={record.id} link={record.affiliateLink} />
            )}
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

  const mediaAlt = (i: number) => `${record.user.nickname}님의 기록 사진 ${i + 1}`

  return (
    <article
      ref={visibilityRef}
      className="relative h-dvh snap-start snap-always bg-gray-950 [contain-intrinsic-size:auto_100dvh] [content-visibility:auto]"
    >
      {/* 미디어 영역 — 헤더(48px)와 내비 사이. 헤더·내비가 숨으면(SCR-023b) 같은 200ms 로 넓어진다. */}
      <div className="absolute inset-x-0 top-12 bottom-[calc(6rem+env(safe-area-inset-bottom))] overflow-hidden transition-[top,bottom] duration-200 group-data-[chrome=hidden]/feed:top-0 group-data-[chrome=hidden]/feed:bottom-0">
        {/* 사진이 1장이면 캐러셀이 필요 없다. ref 를 안 달면 Embla 인스턴스(측정·옵저버)를 만들지 않는다 */}
        <div
          ref={images.length > 1 && (isNear || scrollSnaps.length > 0) ? emblaRef : undefined}
          className="mp-no-track h-full overflow-hidden"
        >
          <div className="flex h-full touch-pan-y">
            {images.map((src, i) => (
              <div key={i} className="relative h-full min-w-0 flex-[0_0_100%] overflow-hidden">
                {(i === 0 || shouldRenderImage(i)) && (
                  <>
                    {/* 사진이 차지하지 않는 곳에 까는 같은 사진(흐리게) */}
                    <Image
                      src={src}
                      alt=""
                      fill
                      sizes="(max-width: 430px) 100vw, 430px"
                      priority={priority && i === 0}
                      className="scale-110 object-cover opacity-70 blur-2xl"
                    />
                    {/* 너비 맞춤 · 길면 영역 높이에 맞춰 줄임(자르지 않음) · 위쪽 기준, 좁아지면 가운데 */}
                    <Image
                      src={src}
                      alt={mediaAlt(i)}
                      {...(photoSizes[i] ?? DEFAULT_PHOTO_SIZE)}
                      sizes="(max-width: 430px) 100vw, 430px"
                      priority={priority && i === 0}
                      className="relative block h-auto max-h-full w-full object-contain"
                      onLoad={(event) => {
                        if (i === 0) {
                          const { naturalWidth, naturalHeight } = event.currentTarget
                          setLoadedLandscape(naturalWidth > naturalHeight)
                        }
                        onImageSettled()
                      }}
                      onError={onImageSettled}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 글 자리 — 첫 사진과 같은 크기의 보이지 않는 사진으로 사진 아래 끝을 잡는다(인라인 style 없이 위치를 맞추려고).
            세로·정사각은 그 끝 위 그라데이션에, 가로는 그 끝 아래 흐린 배경에 둔다. 사진을 넘길 수 있게 빈 곳은 터치를 통과시킨다. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col">
          <Image
            src={images[0]}
            alt=""
            aria-hidden
            {...(firstSize ?? DEFAULT_PHOTO_SIZE)}
            sizes="(max-width: 430px) 100vw, 430px"
            className="invisible block h-auto max-h-full w-full shrink-0 object-contain"
          />
          <div className="relative h-0">
            {isLandscape ? (
              <div className="pointer-events-auto absolute inset-x-4 top-4">{content}</div>
            ) : (
              <>
                <div className="absolute inset-x-0 bottom-0 h-[200px] bg-linear-to-b from-transparent to-black/80" />
                <div className="pointer-events-auto absolute inset-x-4 bottom-4">{content}</div>
              </>
            )}
          </div>
        </div>

        {/* 작년 기록 배너(있으면) → 장소 · 방문일 · 상태 · n/N. 칩은 어떤 비율에서도 위쪽 12px */}
        <div className="absolute inset-x-0 top-0">
          {banner}
          <div className="mx-3 mt-3 flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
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
                      BLOOM_STAGE_BADGE[record.bloomStage]
                    )}
                  >
                    {BLOOM_LABEL[record.bloomStage]}
                  </span>
                )}
              </span>
            </div>
            {images.length > 1 && (
              <span className="shrink-0 rounded-full bg-gray-950/80 px-2.5 py-1 text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-gray-50">
                {selectedIndex + 1}/{images.length}
              </span>
            )}
          </div>
        </div>
      </div>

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
