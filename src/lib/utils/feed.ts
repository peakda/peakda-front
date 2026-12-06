import {
  GetFeedFilter,
  CreateReportRequestTargetType,
} from '@/api/facades/generated/peakdaApi.schemas'
import type {
  CreateReportRequest,
  CreateReportRequestReason,
  ReactionItemResponse,
  ReactionOverviewResponse,
  ReactionStateResponse,
  UserSummary,
} from '@/api/facades/generated/peakdaApi.schemas'

export type ReactionAction = 'add' | 'remove'

// 피드 v2 작성자(user)에는 following 이 오지만(2026-12-05 백엔드 반영) 스웨거 UserSummary 에는 빠져 있어 생성 타입에 없다.
// 스웨거에 생기면 generate:api 후 이 함수 대신 user.following 을 바로 쓰면 된다. 비로그인·본인 기록은 서버가 항상 false 를 준다.
export function isFollowingAuthor(user: UserSummary & { following?: boolean }): boolean {
  return user.following === true
}
export type ReactionEmoji = Pick<ReactionItemResponse, 'key' | 'emoji'>

// 카테고리 탭 라벨 → 피드 필터
export function filterFromTab(tabLabel: string): GetFeedFilter {
  switch (tabLabel) {
    case '관심 식물':
      return GetFeedFilter.INTEREST
    case '팔로잉':
      return GetFeedFilter.FOLLOWING
    default:
      return GetFeedFilter.ALL
  }
}

// 리액션을 누른 직후 서버 응답 전에 보여줄 상태 (낙관적 업데이트). 응답이 오면 mergeReactionState 로 맞춘다.
export function applyReactionToggle(
  overview: ReactionOverviewResponse,
  { key, emoji }: ReactionEmoji,
  action: ReactionAction
): ReactionOverviewResponse {
  const reactedByMe = action === 'add'
  const current = overview.items.find((item) => item.key === key)
  if (!current) {
    // 상위 8종 밖의 반응을 취소하면 화면에 바꿀 칩이 없다.
    return reactedByMe
      ? { ...overview, items: [...overview.items, { key, emoji, count: 1, reactedByMe }] }
      : overview
  }
  const count = Math.max(0, current.count + (reactedByMe ? 1 : -1))
  return {
    ...overview,
    items: overview.items.flatMap((item) => {
      if (item.key !== key) return [item]
      return count > 0 ? [{ ...item, count, reactedByMe }] : []
    }),
  }
}

// 반응 추가·취소 응답은 해당 이모지 1건만 준다. 그 칩만 서버 값으로 맞추고, 0명이면 칩을 뺀다.
export function mergeReactionState(
  overview: ReactionOverviewResponse,
  state?: ReactionStateResponse | null
): ReactionOverviewResponse {
  if (!state) return overview
  const { key, emoji, count, reactedByMe } = state
  const next = { key, emoji, count, reactedByMe }
  const exists = overview.items.some((item) => item.key === key)
  if (count === 0) return { ...overview, items: overview.items.filter((item) => item.key !== key) }
  return {
    ...overview,
    items: exists
      ? overview.items.map((item) => (item.key === key ? next : item))
      : [...overview.items, next],
  }
}

// 스팟 기록 신고 요청 페이로드 생성 (V1 은 SPOT_RECORD 만 지원)
export function buildReportRequest(
  recordId: number,
  reason: CreateReportRequestReason,
  detail?: string | null
): CreateReportRequest {
  return {
    targetType: CreateReportRequestTargetType.SPOT_RECORD,
    targetId: recordId,
    reason,
    ...(detail != null ? { detail } : {}),
  }
}
