'use client'

import { useState } from 'react'
import Image from 'next/image'
import { ProtectedLink } from '@/components/auth/ProtectedLink'
import { Drawer as VaulDrawer } from 'vaul'
import { FeedFollowButton } from '@/app/feed/_components/FeedFollowButton'
import { UnfollowConfirmDrawerContent } from '@/components/ui/layout/UnfollowConfirmDrawerContent'
import { AvatarImage } from '@/components/ui/display/AvatarImage'
import { InfiniteScrollFooter } from '@/components/ui/display/InfiniteScrollFooter'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { useCurrentUser } from '@/api/facades/auth'
import { useReactionUsersInfinite } from '@/api/facades/feed'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { toTwemojiUrl } from '@/lib/utils/emoji'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { flattenPages } from '@/lib/utils/infinitePages'
import { shouldLoadMore } from '@/lib/utils/myRecords'
import type { ReactionUserResponse } from '@/api/facades/generated/peakdaApi.schemas'

interface ReactionUsersDrawerContentProps {
  recordId: number
  onClose: () => void
}

// 반응 남긴 사람 시트 (SCR-023j). 반응 칩을 길게 누르면 열린다. 어떤 칩을 눌러도 전체 목록이다.
// 목록은 5줄 높이로 고정하고 넘치면 안에서 스크롤한다. 색은 Drawer 가 붙이는 .dark 를 따른다.
export function ReactionUsersDrawerContent({ recordId, onClose }: ReactionUsersDrawerContentProps) {
  const {
    data,
    isError,
    refetch,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useReactionUsersInfinite(recordId)
  const users = flattenPages(data)
  const total = data?.pages[0]?.totalElements
  const sentinelRef = useInfiniteScroll(
    () => fetchNextPage(),
    shouldLoadMore(hasNextPage, isFetching, isFetchNextPageError)
  )
  const { data: me } = useCurrentUser()
  // 팔로우 취소 확인(SCR-023i)은 이 시트 위에 겹쳐 띄운다 — 닫으면 보던 목록 위치로 돌아온다.
  const [pendingUnfollow, setPendingUnfollow] = useState<(() => void) | null>(null)
  const closeConfirm = () => setPendingUnfollow(null)

  return (
    <div className="flex flex-col gap-5 px-4 pt-8 pb-[42px]">
      <div className="flex flex-col gap-2 text-center">
        <h2 className="text-text-primary text-xl leading-[1.4] font-semibold tracking-[-0.01em]">
          반응 남긴 사람
        </h2>
        <p className="text-text-secondary h-6 text-base leading-normal">
          {total != null && `${total.toLocaleString()}명`}
        </p>
      </div>

      {/* data-vaul-no-drag + stopPropagation: 스크롤 제스처가 시트 드래그로 넘어가지 않게 막는다. */}
      <div
        className="no-scrollbar text-text-primary h-[356px] overflow-y-auto overscroll-contain"
        data-vaul-no-drag
        onPointerDown={(e) => e.stopPropagation()}
      >
        {data ? (
          <>
            <ul className="flex flex-col gap-1">
              {users.map((user) => (
                <ReactionUserRow
                  key={user.userId}
                  user={user}
                  isMe={user.userId === me?.id}
                  onOpenProfile={onClose}
                  onUnfollow={(confirm) => setPendingUnfollow(() => confirm)}
                />
              ))}
            </ul>
            {hasNextPage && (
              <InfiniteScrollFooter
                sentinelRef={sentinelRef}
                isLoading={isFetchingNextPage}
                onRetry={isFetchNextPageError ? () => void fetchNextPage() : undefined}
              />
            )}
          </>
        ) : (
          <QueryFeedback state={isError ? 'error' : 'loading'} onRetry={() => void refetch()} />
        )}
      </div>

      <VaulDrawer.Root open={!!pendingUnfollow} onOpenChange={(open) => !open && closeConfirm()}>
        <VaulDrawer.Portal>
          <VaulDrawer.Overlay className="fixed inset-0 z-100 bg-black/40" />
          <VaulDrawer.Content className="fixed right-0 bottom-0 left-0 z-100 mx-auto flex max-w-[430px] flex-col rounded-t-3xl bg-gray-900 pb-[env(safe-area-inset-bottom)] outline-none">
            <VaulDrawer.Title className="sr-only">팔로우 취소 확인</VaulDrawer.Title>
            <VaulDrawer.Description className="sr-only">
              이 사용자의 팔로우를 취소할지 확인합니다.
            </VaulDrawer.Description>
            <div className="mp-no-track mx-auto mt-3 h-1 w-9 shrink-0 rounded-xs bg-gray-800" />
            <UnfollowConfirmDrawerContent
              isDark
              onConfirm={() => {
                pendingUnfollow?.()
                closeConfirm()
              }}
              onClose={closeConfirm}
            />
          </VaulDrawer.Content>
        </VaulDrawer.Portal>
      </VaulDrawer.Root>
    </div>
  )
}

interface ReactionUserRowProps {
  user: ReactionUserResponse
  isMe: boolean
  onOpenProfile: () => void
  onUnfollow: (confirm: () => void) => void
}

// User-list 한 줄 — 아바타 · 닉네임 · 남긴 이모지 전부 · 팔로우 버튼. 줄을 누르면 프로필(SCR-024h).
function ReactionUserRow({ user, isMe, onOpenProfile, onUnfollow }: ReactionUserRowProps) {
  const profileImageUrl = toHttpsImageUrl(user.profileImageUrl)

  return (
    <li className="border-border-primary flex min-h-[68px] items-center gap-1 border-b">
      <ProtectedLink
        href={`/users/${user.userId}`}
        rel="nofollow"
        onClick={onOpenProfile}
        className="flex min-w-0 flex-1 items-center gap-3 py-[11px]"
      >
        <span className="bg-bg-tertiary relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full">
          {profileImageUrl ? (
            <AvatarImage src={profileImageUrl} alt="" fill sizes="40px" className="object-cover" />
          ) : (
            <Image src="/icons/person.svg" alt="" width={24} height={24} />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-text-primary truncate text-base leading-normal font-semibold tracking-[-0.005em]">
            {user.nickname}
          </span>
          <span className="text-text-secondary flex flex-wrap items-center gap-1 text-[13px] leading-[1.4] tracking-[0.01em]">
            {user.emojis.map(({ key, emoji }) => (
              <Image key={key} src={toTwemojiUrl(emoji)} alt={emoji} width={13} height={13} />
            ))}
            남김
          </span>
        </span>
      </ProtectedLink>
      {!isMe && (
        <FeedFollowButton
          userId={user.userId}
          following={user.following}
          onConfirmUnfollow={onUnfollow}
          className="h-9"
        />
      )}
    </li>
  )
}
