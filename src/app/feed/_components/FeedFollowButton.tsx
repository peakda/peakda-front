'use client'

import { toast } from 'sonner'
import { useFollow, useUnfollow } from '@/api/facades/user-follow'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { cn } from '@/lib/utils/cn'

interface FeedFollowButtonProps {
  userId: number
  following: boolean
}

// 피드 카드 작성자 옆 팔로우 버튼 (SCR-023g·h, button xs 28px · 터치 영역 44).
// 팔로우 상태는 피드 목록 캐시가 들고 있고, useFollow·useUnfollow 가 응답 전에 캐시를 먼저 바꾼다.
// '팔로잉'을 누르면 확인 시트 없이 바로 취소한다(사용자 결정 2026-12-06).
export function FeedFollowButton({ userId, following }: FeedFollowButtonProps) {
  const follow = useFollow('feed')
  const unfollow = useUnfollow('feed')
  const requireLogin = useRequireLogin()
  const isPending = follow.isPending || unfollow.isPending

  const handleClick = () => {
    if (isPending) return
    const mutation = following ? unfollow : follow
    mutation.mutate(
      { userId },
      {
        onError: () =>
          toast.error(following ? '팔로우를 취소하지 못했어요' : '팔로우하지 못했어요'),
      }
    )
  }

  return (
    <button
      type="button"
      onClick={() => requireLogin(handleClick)}
      className={cn(
        // 보이는 크기는 28px, 터치 영역은 위아래·좌우로 8px 넓혀 44px 로 맞춘다.
        'relative flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-lg px-2.5 text-xs leading-[1.4] font-medium tracking-[0.01em] after:absolute after:-inset-2',
        following
          ? 'border border-gray-700 bg-gray-900 text-gray-500'
          : 'bg-green-300 text-gray-50'
      )}
    >
      {following ? '팔로잉' : '팔로우'}
    </button>
  )
}
