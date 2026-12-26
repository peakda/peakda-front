'use client'

import Image from 'next/image'
import { SmilePlus } from 'lucide-react'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useLongPress } from '@/hooks/useLongPress'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { track } from '@/lib/analytics'
import {
  pickCardReactions,
  sumReactions,
  type ReactionAction,
  type ReactionEmoji,
} from '@/lib/utils/feed'
import { toTwemojiUrl } from '@/lib/utils/emoji'
import { cn } from '@/lib/utils/cn'
import type { ReactionOverviewResponse } from '@/api/facades/generated/peakdaApi.schemas'

const LOGIN_MESSAGE = '반응을 남기고 싶다면 로그인이 필요해요.'

interface FeedReactionRowProps {
  recordId: number
  overview: ReactionOverviewResponse
  onToggle: (emoji: ReactionEmoji, action: ReactionAction) => void
  // '+N' 은 기록 시트(SCR-023a)의 '반응 전체'로 이어진다(사용자 결정 2026-12-06).
  onOpenSheet: () => void
}

const CHIP = 'flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full border'

// 피드 v8 카드의 반응 줄 (어두운 배경). 추가 버튼 → 내 반응 → 상위 3개 → +N.
// 이모지 칩을 길게 누르면 반응 남긴 사람 시트(SCR-023j)를 연다.
export function FeedReactionRow({
  recordId,
  overview,
  onToggle,
  onOpenSheet,
}: FeedReactionRowProps) {
  const openReactionDrawer = useDrawerStore((s) => s.openReactionDrawer)
  const requireLogin = useRequireLogin()
  const { shown, hiddenCount, hasHidden } = pickCardReactions(overview)
  const openReactionUsersDrawer = useDrawerStore((s) => s.openReactionUsersDrawer)
  const longPress = useLongPress(() => {
    track('feed_reaction_list_open', {
      record_id: recordId,
      reaction_count: sumReactions(overview.items),
    })
    openReactionUsersDrawer(recordId)
  })

  return (
    <div className="no-scrollbar flex w-full items-center gap-1.5 overflow-x-auto">
      <button
        type="button"
        aria-label="리액션 추가"
        onClick={() =>
          requireLogin(
            () =>
              openReactionDrawer({
                recordId,
                selected: overview.items.filter((item) => item.reactedByMe).map((item) => item.key),
                onSelect: onToggle,
              }),
            LOGIN_MESSAGE
          )
        }
        className={cn(CHIP, 'size-9 border-gray-800 bg-gray-900 text-gray-400')}
      >
        <SmilePlus className="size-5" />
      </button>

      <div className="contents select-none [-webkit-touch-callout:none]" {...longPress}>
        {shown.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={item.reactedByMe}
            onClick={() =>
              requireLogin(() => onToggle(item, item.reactedByMe ? 'remove' : 'add'), LOGIN_MESSAGE)
            }
            className={cn(
              CHIP,
              'gap-1 px-3 text-sm leading-[1.4] font-medium',
              item.reactedByMe
                ? 'border-green-300 bg-gray-900 bg-[linear-gradient(rgb(141_196_104/0.2),rgb(141_196_104/0.2))] text-gray-400'
                : 'border-gray-800 bg-gray-900 text-gray-500'
            )}
          >
            <Image src={toTwemojiUrl(item.emoji)} alt={item.emoji} width={16} height={16} />
            {item.count}
          </button>
        ))}
      </div>

      {hasHidden && (
        <button
          type="button"
          aria-label="반응 전체 보기"
          onClick={onOpenSheet}
          className={cn(
            CHIP,
            'border-gray-800 bg-gray-900 px-3 text-sm leading-[1.4] font-medium text-gray-500'
          )}
        >
          {hiddenCount > 0 ? `+${hiddenCount}` : '+'}
        </button>
      )}
    </div>
  )
}
