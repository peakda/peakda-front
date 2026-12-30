import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useAddReaction, useRemoveReaction } from '@/api/facades/feed'
import {
  applyReactionToggle,
  mergeReactionState,
  type ReactionAction,
  type ReactionEmoji,
} from '@/lib/utils/feed'
import type { ReactionOverviewResponse } from '@/api/facades/generated/peakdaApi.schemas'

// 반응 추가/취소 안내 토스트 — 이모지를 제목, 안내 문구를 디스크립션으로 띄운다(시안 기준 어두운 배경).
function showReactionToast(action: ReactionAction, emoji: string) {
  toast(emoji, {
    description: action === 'add' ? '이모지 반응이 추가되었습니다!' : '반응이 취소 되었습니다.',
    classNames: {
      toast: 'bg-gray-900! border-gray-900! text-gray-0!',
      title: 'text-xl! leading-none!',
      description: 'text-gray-0!',
    },
  })
}

// 기록 하나의 반응 요약과 토글. ReactionBar(밝은 카드)와 피드 v8 카드가 같이 쓴다.
// 조회 응답의 리액션 요약을 그대로 보여주고, 이 화면에서 리액션을 누른 뒤에만
// mutation 응답으로 덮어쓴다. (useState 초기값으로 두면 나중에 도착한 서버 값이 반영되지 않는다)
export function useReactionToggle(recordId: number, reactions: ReactionOverviewResponse) {
  const [reactionOverride, setReactionOverride] = useState<ReactionOverviewResponse | null>(null)
  const overview = reactionOverride ?? reactions
  const addReaction = useAddReaction()
  const removeReaction = useRemoveReaction()

  useEffect(() => setReactionOverride(null), [reactions, recordId])

  const toggle = (emoji: ReactionEmoji, action: ReactionAction) => {
    if (addReaction.isPending || removeReaction.isPending) return
    const mutation = action === 'add' ? addReaction : removeReaction
    // 응답을 기다리지 않고 먼저 반영하고, 실패하면 누르기 전 값으로 되돌린다.
    const previous = reactionOverride
    const optimistic = applyReactionToggle(overview, emoji, action)
    setReactionOverride(optimistic)
    // mutate 의 콜백은 컴포넌트가 사라지면 불리지 않는다. 피드는 멀어진 카드를 지우므로(FeedPostSlot)
    // 응답 전에 카드를 넘겨도 결과 안내가 뜨도록 mutateAsync 로 받는다.
    mutation.mutateAsync({ id: recordId, emojiKey: emoji.key }).then(
      (res) => {
        setReactionOverride((current) => mergeReactionState(current ?? optimistic, res.data.data))
        showReactionToast(action, emoji.emoji)
      },
      () => {
        setReactionOverride(previous)
        toast.error('반응을 남기지 못했어요')
      }
    )
  }

  return { overview, toggle }
}
