'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button/Button'
import { useFollow, useUnfollow } from '@/api/facades/user-follow'
import { useRequireLogin } from '@/hooks/useRequireLogin'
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

  // 낙관적 토글 + userId 가 있으면 실제 mutation 호출(실패 시 원복). userId 없으면 로컬 토글만.
  const handleToggle = () => {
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
