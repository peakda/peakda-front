import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { track, type FollowSource } from '@/lib/analytics'
import { REACTION_USERS_KEY } from '@/api/facades/feed'
import { setAuthorFollowingInPages, setReactionUserFollowingInPages } from '@/lib/utils/feed'
import {
  postUsersByUserIdFollow,
  getUsersByUserIdFollowers,
  getUsersByUserIdFollowings,
  deleteUsersByUserIdFollow,
  usePostUsersByUserIdFollow as useFollowGen,
  useDeleteUsersByUserIdFollow as useUnfollowGen,
} from '@/api/facades/generated/user-follow/user-follow'
import type {
  GetUsersByUserIdFollowersParams,
  GetUsersByUserIdFollowingsParams,
  PageResponseFeedRecordSummaryResponse,
  PageResponseReactionUserResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { PAGE_SIZE, nextPageParam } from '@/api/facades/pagination'
import { getGetUsersMeQueryKey } from '@/api/facades/generated/user/user'

// 언랩 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 팔로우 변경 시 여러 userId 의 목록이 동시에 바뀔 수 있어 predicate 로 일괄 무효화한다.
const invalidateFollow = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && q.queryKey[0].includes('/follow'),
  })
  void queryClient.invalidateQueries({ queryKey: getGetUsersMeQueryKey() })
  void queryClient.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && /^\/api\/users\/\d+$/.test(q.queryKey[0]),
  })
}

// ▷ plain async (이벤트 기반 호출) ─────────────────────────────────────────

export async function followApi(userId: number) {
  await postUsersByUserIdFollow(userId)
}

export async function unfollowApi(userId: number) {
  await deleteUsersByUserIdFollow(userId)
}

export async function followingsApi(userId: number, params: GetUsersByUserIdFollowingsParams) {
  const res = await getUsersByUserIdFollowings(userId, params)
  return res.data.data ?? null
}

export async function followersApi(userId: number, params: GetUsersByUserIdFollowersParams) {
  const res = await getUsersByUserIdFollowers(userId, params)
  return res.data.data ?? null
}

// ▷ React Query hooks (캐싱 / 상태 관리) ───────────────────────────────────

// 무한 스크롤용. 키에 '/follow' 가 들어가야 invalidateFollow 에 함께 걸린다.

export const useFollowerListInfinite = (userId: number) =>
  useInfiniteQuery({
    queryKey: [`/api/users/${userId}/followers`, 'infinite'],
    queryFn: ({ pageParam }) =>
      followersApi(userId, { pageRequest: { page: pageParam, size: PAGE_SIZE } }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
    // 다른 사용자의 행동으로 바뀌는 값이라 전역 5분을 따르지 않는다 (CLAUDE.md API 호출 규칙)
    staleTime: 0,
  })

export const useFollowingListInfinite = (userId: number) =>
  useInfiniteQuery({
    queryKey: [`/api/users/${userId}/followings`, 'infinite'],
    queryFn: ({ pageParam }) =>
      followingsApi(userId, { pageRequest: { page: pageParam, size: PAGE_SIZE } }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
    // 다른 사용자의 행동으로 바뀌는 값이라 전역 5분을 따르지 않는다 (CLAUDE.md API 호출 규칙)
    staleTime: 0,
  })

// mutate({ userId }) 형태로 호출 → 성공 시 팔로우 관련 캐시 무효화

// 피드 v2 카드의 팔로우 버튼(SCR-023g·h)은 목록 캐시의 user.following 을 읽는다.
// 어느 화면에서 팔로우하든 응답 전에 피드 캐시를 먼저 바꾸고, 실패하면 되돌린다.
// 피드 목록은 무효화하지 않는다 — 쌓인 페이지를 전부 다시 받아 스크롤이 튄다.
const FEED_LIST_KEY = ['/api/v2/feed', 'infinite']
const setFeedAuthorFollowing = (
  queryClient: ReturnType<typeof useQueryClient>,
  userId: number,
  following: boolean
) => {
  queryClient.setQueriesData<InfiniteData<PageResponseFeedRecordSummaryResponse | null, number>>(
    { queryKey: FEED_LIST_KEY },
    (data) => setAuthorFollowingInPages(data, userId, following)
  )
  // 피드 위에 떠 있는 반응 남긴 사람 시트(SCR-023j)의 버튼도 같이 바꾼다.
  queryClient.setQueriesData<InfiniteData<PageResponseReactionUserResponse | null, number>>(
    { queryKey: REACTION_USERS_KEY },
    (data) => setReactionUserFollowingInPages(data, userId, following)
  )
}

// source: 어느 화면의 팔로우 버튼인지(피드 카드·프로필). 분석 이벤트에만 쓴다.
export const useFollow = (source?: FollowSource) => {
  const queryClient = useQueryClient()
  return useFollowGen({
    mutation: {
      onMutate: ({ userId }) => setFeedAuthorFollowing(queryClient, userId, true),
      onError: (_error, { userId }) => setFeedAuthorFollowing(queryClient, userId, false),
      onSuccess: (_res, { userId }) => {
        track('follow', { target_user_id: userId, source })
        invalidateFollow(queryClient)
      },
    },
  })
}

export const useUnfollow = (source?: FollowSource) => {
  const queryClient = useQueryClient()
  return useUnfollowGen({
    mutation: {
      onMutate: ({ userId }) => setFeedAuthorFollowing(queryClient, userId, false),
      onError: (_error, { userId }) => setFeedAuthorFollowing(queryClient, userId, true),
      onSuccess: (_res, { userId }) => {
        track('unfollow', { target_user_id: userId, source })
        invalidateFollow(queryClient)
      },
    },
  })
}
