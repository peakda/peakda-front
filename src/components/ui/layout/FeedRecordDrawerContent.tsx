'use client'

import Image from 'next/image'
import { ChevronRight, Link2, SmilePlus } from 'lucide-react'
import { AdLabel } from '@/components/ui/display/AdLabel'
import { MoreMenu } from '@/components/ui/button/MoreMenu'
import { SpotCard } from '@/components/ui/card/SpotCard'
import { useAllReactions } from '@/api/facades/feed'
import { useSpotDetail } from '@/api/facades/spot'
import { useContentLinkMeta } from '@/hooks/useContentLinkMeta'
import { useLongPress } from '@/hooks/useLongPress'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { useDrawerStore, type FeedRecordData } from '@/stores/useDrawerStore'
import { toStatusBadge } from '@/lib/utils/bloomStatus'
import {
  AD_LINK_LABEL,
  toAdTypes,
  toAffiliateLinkLabel,
  toContentLinkLabel,
  toDisplayUrl,
  toLinkTypeEvent,
} from '@/lib/utils/contentLink'
import { toTwemojiUrl } from '@/lib/utils/emoji'
import { sumReactions } from '@/lib/utils/feed'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'
import type { SPOTProps } from '@/app/search/_components/SpotPanel'
import type {
  AffiliateLink,
  ContentLink,
  ReactionItemResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

const LOGIN_MESSAGE = '반응을 남기고 싶다면 로그인이 필요해요.'

interface FeedRecordDrawerContentProps extends FeedRecordData {
  onClose: () => void
}

// 피드 기록 시트 (SCR-023a). 장소 카드 → 본문 전체 → 반응 전체 → 링크.
// 어두운 시트다(기획 답변 2026-12-14 2-1) — Drawer 가 .dark 를 붙여 semantic 토큰이 Dark 값으로 칠해진다.
// ⋯(수정·삭제·신고)는 피드 카드로 옮겼다(SCR-023k). 카드가 없는 타인 꽃별 기록(SCR-024o)에서 연 시트에만 남긴다 —
// 거기서도 빼면 신고할 방법이 없다(사용자 결정 2026-12-26).
export function FeedRecordDrawerContent({
  record,
  onReact,
  menu,
  onClose,
}: FeedRecordDrawerContentProps) {
  const requireLogin = useRequireLogin()

  return (
    // data-vaul-no-drag + stopPropagation: 긴 본문을 스크롤하는 제스처가 시트 드래그로 넘어가지 않게 막는다.
    <div
      className="no-scrollbar relative flex max-h-[80vh] flex-col gap-3.5 overflow-y-auto overscroll-contain px-4 pb-[34px]"
      data-vaul-no-drag
      onPointerDown={(e) => e.stopPropagation()}
    >
      {menu && (
        <div className="absolute top-0 right-3">
          <MoreMenu
            isLight
            isOwner={menu.isOwner}
            onEdit={() => {
              onClose()
              menu.onEdit()
            }}
            // 삭제 확인 시트가 이 시트 자리를 바로 이어받는다.
            onDelete={menu.onDelete}
            onReport={() =>
              requireLogin(() => {
                onClose()
                menu.onReport()
              })
            }
          />
        </div>
      )}

      {/* 장소 카드는 스팟 상세 링크다. 이동하면서 시트를 닫는다. */}
      <SpotSection spotId={record.spotId} spotName={record.spotName} onOpen={onClose} />

      {record.memo && (
        <p className="text-sm leading-normal tracking-[-0.02em] wrap-anywhere whitespace-pre-wrap text-text-secondary">
          {record.memo}
        </p>
      )}

      <ReactionSection
        recordId={record.id}
        onReact={(emoji, action) =>
          requireLogin(() => {
            onReact(emoji, action)
            onClose()
          }, LOGIN_MESSAGE)
        }
      />

      {(record.contentLink || record.affiliateLink) && <LinkSection record={record} />}
    </div>
  )
}

interface SpotSectionProps {
  spotId: number
  spotName: string
  onOpen: () => void
}

// 장소 카드(Search_list) — 썸네일·이름·지역·상태 + 찜·알림. 피드 응답엔 스팟 이름뿐이라 스팟 상세를 받아 채운다.
function SpotSection({ spotId, spotName, onOpen }: SpotSectionProps) {
  const { data: spot, isLoading } = useSpotDetail(spotId)

  if (isLoading) {
    return (
      <div className="-mx-4 flex items-center gap-3 border-b border-border-primary px-4 py-3">
        <div className="size-20 animate-pulse rounded-lg bg-bg-tertiary" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-4 w-28 animate-pulse rounded bg-bg-tertiary" />
          <div className="h-3.5 w-20 animate-pulse rounded bg-bg-secondary" />
        </div>
      </div>
    )
  }

  // 상세 조회에 실패해도 이름과 이동은 살린다.
  const props: SPOTProps = spot
    ? {
        id: spot.id,
        name: spot.name,
        location: spot.address ?? '',
        imageUrl: spot.representativeImageUrl,
        ...toStatusBadge(spot.bloom?.status, spot.bloom?.category),
        tags: [],
        favorited: spot.favorite.favorited,
        notifyEnabled: spot.favorite.notifyEnabled,
      }
    : { id: spotId, name: spotName, location: '', status: '', tags: [] }

  return (
    <div className="-mx-4 border-b border-border-primary">
      <SpotCard spot={props} onOpen={onOpen} />
    </div>
  )
}

interface ReactionSectionProps {
  recordId: number
  onReact: FeedRecordData['onReact']
}

// 반응 전체 — 모든 이모지 칩(줄바꿈) + 추가 버튼. 칩을 누르면 카드의 반응을 바꾸고 시트를 닫는다.
// 이모지 칩을 길게 누르면 반응 남긴 사람 시트(SCR-023j)가 이 시트 자리를 이어받는다.
function ReactionSection({ recordId, onReact }: ReactionSectionProps) {
  const openReactionDrawer = useDrawerStore((s) => s.openReactionDrawer)
  const requireLogin = useRequireLogin()
  const { data, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useAllReactions(recordId)
  const items: ReactionItemResponse[] = data?.pages.flatMap((page) => page?.items ?? []) ?? []
  const total = sumReactions(items)
  const openReactionUsersDrawer = useDrawerStore((s) => s.openReactionUsersDrawer)
  const longPress = useLongPress(() => {
    track('feed_reaction_list_open', { record_id: recordId, reaction_count: total })
    openReactionUsersDrawer(recordId)
  })

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <h3 className="text-base leading-normal font-semibold tracking-[-0.005em] text-text-primary">
          반응{data && ` ${total}${hasNextPage ? '+' : ''}`}
        </h3>
        {items.length > 0 && (
          <span className="text-text-tertiary text-xs leading-[1.4]">길게 누르면 남긴 사람 보기</span>
        )}
      </div>
      {isError && !data ? (
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-text-secondary self-start text-sm underline"
        >
          반응을 불러오지 못했어요 · 다시 시도
        </button>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <div className="contents select-none [-webkit-touch-callout:none]" {...longPress}>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.reactedByMe}
                onClick={() => onReact(item, item.reactedByMe ? 'remove' : 'add')}
                className={cn(
                  'flex h-8 cursor-pointer items-center gap-0.5 rounded-full border p-2 text-sm leading-[1.4] font-medium',
                  item.reactedByMe
                    ? 'border-green-300 bg-bg-primary bg-[linear-gradient(rgb(141_196_104/0.2),rgb(141_196_104/0.2))] text-text-secondary'
                    : 'border-border-primary bg-bg-primary text-text-tertiary'
                )}
              >
                <Image src={toTwemojiUrl(item.emoji)} alt={item.emoji} width={16} height={16} />
                {item.count}
              </button>
            ))}
          </div>
          {hasNextPage && (
            <button
              type="button"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
              className="flex h-8 cursor-pointer items-center rounded-full border border-border-primary px-3 text-sm font-medium text-text-tertiary disabled:opacity-50"
            >
              {isFetchingNextPage ? '불러오는 중...' : '더 불러오기'}
            </button>
          )}
          <button
            type="button"
            aria-label="리액션 추가"
            onClick={() =>
              requireLogin(
                () =>
                  openReactionDrawer({
                    recordId,
                    selected: items.filter((item) => item.reactedByMe).map((item) => item.key),
                    onSelect: onReact,
                  }),
                LOGIN_MESSAGE
              )
            }
            className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border-primary bg-bg-primary text-text-tertiary"
          >
            <SmilePlus className="size-5" />
          </button>
        </div>
      )}
    </section>
  )
}

interface LinkSectionProps {
  record: FeedRecordData['record']
}

// 링크 — 제목 옆 광고 표시 → 일반 링크 → 제휴 상품 (Link_항목). 누르면 원문을 새 창(앱은 외부 브라우저·해당 앱)으로 연다.
function LinkSection({ record }: LinkSectionProps) {
  const { contentLink, affiliateLink } = record

  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-center gap-1.5">
        <h3 className="text-base leading-normal font-semibold tracking-[-0.005em] text-text-primary">
          링크
        </h3>
        {toAdTypes(record).map((type) => (
          <AdLabel key={type} label={AD_LINK_LABEL[type]} />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {contentLink && <ContentLinkRow recordId={record.id} link={contentLink} />}
        {affiliateLink && <AffiliateLinkRow recordId={record.id} link={affiliateLink} />}
      </div>
    </section>
  )
}

function ContentLinkRow({ recordId, link }: { recordId: number; link: ContentLink }) {
  const { meta } = useContentLinkMeta(link.url, link.platform)

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        track('feed_link_click', {
          record_id: recordId,
          source: 'sheet',
          link_type: toLinkTypeEvent(link.type),
          is_ad: toLinkTypeEvent(link.type) !== 'general',
        })
      }
      className="flex items-center gap-2.5 rounded-xl bg-bg-secondary px-3 py-2.5"
    >
      <Link2 aria-hidden className="size-6 shrink-0 text-text-primary" />
      <span className="flex min-w-0 flex-1 flex-col gap-px font-medium">
        <span className="text-xs leading-[1.4] tracking-[0.01em] text-text-tertiary">
          {toContentLinkLabel(link.url, link.platform)}
        </span>
        <span className="truncate text-sm leading-normal text-text-primary">
          {meta?.title ?? toDisplayUrl(link.url)}
        </span>
      </span>
      <ChevronRight aria-hidden className="text-icon-quaternary size-6 shrink-0" />
    </a>
  )
}

// 제휴 상품 — 판매처 + '제휴' 태그, 상품명, 수수료 안내. 상품 이미지는 서버에 없어 빈 자리로 둔다.
function AffiliateLinkRow({ recordId, link }: { recordId: number; link: AffiliateLink }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        track('feed_link_click', {
          record_id: recordId,
          source: 'sheet',
          link_type: 'affiliate',
          is_ad: true,
        })
      }
      className="flex flex-col gap-2 rounded-xl bg-bg-secondary px-3 py-2.5"
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="size-11 shrink-0 rounded-lg bg-bg-tertiary" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-xs leading-[1.4] tracking-[0.01em] text-text-tertiary">
              {toAffiliateLinkLabel(link)}
            </span>
            <span className="shrink-0 rounded bg-gray-950/80 px-1.5 py-px text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-gray-50">
              제휴
            </span>
          </span>
          <span className="truncate text-sm leading-normal text-text-primary">
            {link.productName}
          </span>
        </span>
        <ChevronRight aria-hidden className="text-icon-quaternary size-6 shrink-0" />
      </span>
      <span className="text-xs leading-[1.4] tracking-[-0.02em] text-text-tertiary">
        구매 시 작성자가 수수료를 받을 수 있어요
      </span>
    </a>
  )
}
