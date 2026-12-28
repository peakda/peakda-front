'use client'

import { SmilePlus } from 'lucide-react'
import { EmojiBtn } from '@/components/ui/button/EmojiBtn'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { useReactionToggle } from '@/hooks/useReactionToggle'
import { cn } from '@/lib/utils/cn'
import type { ReactionOverviewResponse } from '@/api/facades/generated/peakdaApi.schemas'

interface ReactionBarProps {
  recordId: number
  reactions: ReactionOverviewResponse
  className?: string
}

// 기록 하나의 리액션 줄. 맨 앞 추가 버튼(+이모지)으로 반응 추가 바텀시트를 열고,
// 남겨진 리액션(내가 누른 것 포함)만 카운트 칩으로 잇는다.
export function ReactionBar({ recordId, reactions, className }: ReactionBarProps) {
  const { overview, toggle: handleReaction } = useReactionToggle(recordId, reactions)
  const openReactionDrawer = useDrawerStore((s) => s.openReactionDrawer)
  const openReactionAllDrawer = useDrawerStore((s) => s.openReactionAllDrawer)
  const requireLogin = useRequireLogin()

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <button
        type="button"
        aria-label="리액션 추가"
        onClick={() =>
          requireLogin(
            () =>
              openReactionDrawer({
                recordId,
                selected: overview.items.filter((item) => item.reactedByMe).map((item) => item.key),
                onSelect: handleReaction,
              }),
            '반응을 남기고 싶다면 로그인이 필요해요.'
          )
        }
        className="border-border-primary text-icon-quaternary flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border"
      >
        <SmilePlus className="h-4 w-4" />
      </button>

      {overview.items.map((item) => (
        <EmojiBtn
          key={item.key}
          emoji={item.emoji}
          label={`+${item.count}`}
          selected={item.reactedByMe}
          onClick={() =>
            requireLogin(
              () => handleReaction(item, item.reactedByMe ? 'remove' : 'add'),
              '반응을 남기고 싶다면 로그인이 필요해요.'
            )
          }
        />
      ))}

      {/* 응답은 상위 8종만 준다. 나머지는 더보기 시트에서 본다(보기는 로그인 없이, 누르면 로그인 확인). */}
      {overview.hasMore && (
        <button
          type="button"
          onClick={() =>
            openReactionAllDrawer({
              recordId,
              onSelect: (emoji, action) =>
                requireLogin(
                  () => handleReaction(emoji, action),
                  '반응을 남기고 싶다면 로그인이 필요해요.'
                ),
            })
          }
          className="border-border-primary bg-bg-secondary text-text-secondary cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium"
        >
          더보기
        </button>
      )}
    </div>
  )
}
