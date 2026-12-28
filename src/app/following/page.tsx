'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { UserRow } from '@/components/ui/list/UserRow'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { LazyDrawer } from '@/components/ui/layout/LazyDrawer'
import { useCurrentUser } from '@/api/facades/auth'
import { useFollowingListInfinite } from '@/api/facades/user-follow'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { flattenPages } from '@/lib/utils/infinitePages'
import { shouldLoadMore } from '@/lib/utils/myRecords'

function FollowingList({ userId }: { userId: number }) {
  const { data, isLoading, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } =
    useFollowingListInfinite(userId)
  const users = flattenPages(data)
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetchingNextPage, isFetchNextPageError)
  )

  if (!isLoading && users.length === 0) {
    return <p className="text-text-secondary py-12 text-center text-sm">팔로잉이 없습니다.</p>
  }

  return (
    <>
      <ul>
        {users.map((user) => (
          <UserRow
            key={user.userId}
            userId={user.userId}
            name={user.nickname}
            profileImageUrl={user.profileImageUrl}
            initialFollowing={user.following}
          />
        ))}
      </ul>
      <InfiniteScrollFooter
        sentinelRef={sentinelRef}
        isLoading={isFetchingNextPage}
        onRetry={isFetchNextPageError ? () => void fetchNextPage() : undefined}
      />
    </>
  )
}

function FollowingContent() {
  // ?userId 가 있으면 그 유저의 팔로잉, 없으면 내 팔로잉을 본다.
  const param = Number(useSearchParams().get('userId'))
  const { data: me } = useCurrentUser()
  const userId = param > 0 ? param : me?.id

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-12">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={<div className="text-[15px] font-medium text-[#000000]">팔로잉</div>}
        />
      </div>

      {userId != null && <FollowingList userId={userId} />}
      {/* '팔로잉'을 누르면 뜨는 팔로우 취소 확인 시트(SCR-023i) */}
      <LazyDrawer />
    </div>
  )
}

// useSearchParams 는 App Router 에서 Suspense 경계가 필요하다.
export default function FollowingPage() {
  return (
    <Suspense fallback={null}>
      <FollowingContent />
    </Suspense>
  )
}
