'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button/Button'
import { useFollow, useUnfollow } from '@/api/facades/user-follow'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { useDrawerStore } from '@/stores/useDrawerStore'
import type { FollowSource } from '@/lib/analytics'

interface Props {
  userId?: number
  initialFollowing?: boolean
  // 분석 이벤트(follow·unfollow)에 붙일 화면 구분
  source?: FollowSource
}

export function FollowButton({ userId, initialFollowing = false, source }: Props) {
  const [following, setFollowing] = useState(initialFollowing)
  const followMutation = useFollow(source)
  const unfollowMutation = useUnfollow(source)
  const requireLogin = useRequireLogin()

  useEffect(() => setFollowing(initialFollowing), [initialFollowing, userId])

  const openUnfollowConfirmDrawer = useDrawerStore((s) => s.openUnfollowConfirmDrawer)
  const closeDrawer = useDrawerStore((s) => s.closeDrawer)

  // 낙관적 토글 + userId 가 있으면 실제 mutation 호출(실패 시 원복). userId 없으면 로컬 토글만.
  const toggle = () => {
    if (followMutation.isPending || unfollowMutation.isPending) return
    const next = !following
    setFollowing(next)
    if (userId === undefined) return

    const mutation = next ? followMutation : unfollowMutation
    mutation.mutate(
      { userId },
      {
        onError: () => {
          setFollowing(!next)
          toast.error(next ? '팔로우하지 못했어요' : '팔로우를 취소하지 못했어요')
        },
      }
    )
  }

  // 타인 프로필(SCR-024h)의 '팔로잉'은 확인 시트(SCR-023i 와 같은 모달)를 거친다. 검색·팔로워 목록은 기획 범위 밖이라 그대로 바로 바꾼다.
  const handleToggle = () => {
    if (followMutation.isPending || unfollowMutation.isPending) return
    if (!following || source !== 'profile') {
      toggle()
      return
    }
    openUnfollowConfirmDrawer({
      isDark: false,
      onConfirm: () => {
        closeDrawer()
        toggle()
      },
    })
  }

  return following ? (
    <Button variant="outlined" color="primary" size="sm" disabled={followMutation.isPending || unfollowMutation.isPending} onClick={() => requireLogin(handleToggle)} className='rounded-xl'>
      팔로잉
    </Button>
  ) : (
    <Button variant="filled" color="primary" size="sm" disabled={followMutation.isPending || unfollowMutation.isPending} onClick={() => requireLogin(handleToggle)} className='rounded-xl'>
      팔로우
    </Button>
  )
}
