'use client'

import { Link2 } from 'lucide-react'
import { useContentLinkMeta } from '@/hooks/useContentLinkMeta'
import { toContentLinkLabel, toLinkTypeEvent } from '@/lib/utils/contentLink'
import { track } from '@/lib/analytics'
import type { AffiliateLink, ContentLink } from '@/api/facades/generated/peakdaApi.schemas'

const CHIP =
  'flex h-7 max-w-full min-w-0 shrink-0 items-center gap-1.5 rounded-md bg-white/16 pr-3 pl-2'
const CHIP_TEXT = 'truncate text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-white'

interface FeedLinkChipProps {
  recordId: number
  link: ContentLink
  // 카드가 화면 가까이 왔을 때만 미리보기(제목)를 조회한다.
  enabled: boolean
}

// 피드 카드의 링크 칩 (Chip_링크 어두운 배경). 제목은 미리보기(Instagram @계정 · 블로그 글 제목 · YouTube 영상 제목)를 쓰고,
// 웹에서 못 받는 플랫폼은 플랫폼명으로 대신한다. 누르면 원문을 새 창(앱은 외부 브라우저·해당 앱)으로 연다.
export function FeedLinkChip({ recordId, link, enabled }: FeedLinkChipProps) {
  const { meta } = useContentLinkMeta(link.url, link.platform, enabled)
  const label = meta?.title ?? toContentLinkLabel(link.url, link.platform)

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        track('feed_link_click', {
          record_id: recordId,
          source: 'card',
          link_type: toLinkTypeEvent(link.type),
          is_ad: toLinkTypeEvent(link.type) !== 'general',
        })
      }
      className={CHIP}
    >
      {link.platform === 'INSTAGRAM' ? (
        <span
          aria-hidden
          className="flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-linear-to-r from-[#ffbf33] via-[#f24073] to-[#8c4df2] text-sm leading-normal font-bold text-white"
        >
          @
        </span>
      ) : (
        <Link2 aria-hidden className="size-3.5 shrink-0 text-white" />
      )}
      <span className={CHIP_TEXT}>{label}</span>
    </a>
  )
}

interface FeedAffiliateChipProps {
  recordId: number
  link: AffiliateLink
}

// 제휴 상품 칩 (Chip_링크 종류=상품) — 아이콘 없이 상품명만.
export function FeedAffiliateChip({ recordId, link }: FeedAffiliateChipProps) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        track('feed_link_click', {
          record_id: recordId,
          source: 'card',
          link_type: 'affiliate',
          is_ad: true,
        })
      }
      className={CHIP}
    >
      <span className={CHIP_TEXT}>{link.productName}</span>
    </a>
  )
}
