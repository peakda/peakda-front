'use client'

import { Link2 } from 'lucide-react'
import { useContentLinkMeta } from '@/hooks/useContentLinkMeta'
import { toContentLinkLabel } from '@/lib/utils/contentLink'
import { track } from '@/lib/analytics'
import type { ContentLink } from '@/api/facades/generated/peakdaApi.schemas'

interface FeedLinkChipProps {
  recordId: number
  link: ContentLink
  // 카드가 화면 가까이 왔을 때만 미리보기(제목)를 조회한다.
  enabled: boolean
}

// 피드 카드의 링크 칩 (Chip_링크 어두운 배경). 서버에 광고·제휴 데이터가 없어 기록의 링크 1개만 보여 준다
// (사용자 결정 2026-12-06). 제목은 미리보기(Instagram @계정 · 블로그 글 제목 · YouTube 영상 제목)를 쓰고,
// 웹에서 못 받는 플랫폼은 플랫폼명으로 대신한다. 누르면 원문을 새 창(앱은 외부 브라우저·해당 앱)으로 연다.
export function FeedLinkChip({ recordId, link, enabled }: FeedLinkChipProps) {
  const { meta } = useContentLinkMeta(link.url, link.platform, enabled)
  const label = meta?.title ?? toContentLinkLabel(link.url, link.platform)

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track('feed_link_click', { record_id: recordId, source: 'card' })}
      className="flex h-7 max-w-full min-w-0 shrink-0 items-center gap-1.5 rounded-md bg-white/16 pr-3 pl-2"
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
      <span className="truncate text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-white">
        {label}
      </span>
    </a>
  )
}
