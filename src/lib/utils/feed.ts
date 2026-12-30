import { CreateReportRequestTargetType } from '@/api/facades/generated/peakdaApi.schemas'
import type {
  CreateReportRequest,
  CreateReportRequestReason,
  FeedPlantSummary,
  FeedUserSummary,
  ReactionItemResponse,
  ReactionOverviewResponse,
  ReactionStateResponse,
  ReactionUserResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

export type ReactionAction = 'add' | 'remove'

type FeedPage = { content: { user: FeedUserSummary }[] } | null
type FeedReactionPage = { content: { id: number; reactions: ReactionOverviewResponse }[] } | null
type ReactionUsersPage = { content: ReactionUserResponse[] } | null

// 피드 무한 목록 캐시에서 한 작성자의 팔로우 상태만 바꾼다. 같은 작성자의 카드가 여러 장이면 전부 바뀐다.
// 목록 무효화는 쌓인 페이지를 전부 다시 받아 스크롤이 튀므로 캐시를 직접 고친다. 바뀐 게 없으면 같은 참조를 돌려준다.
export function setAuthorFollowingInPages<T extends { pages: FeedPage[] }>(
  data: T | undefined,
  userId: number,
  following: boolean
): T | undefined {
  if (!data) return data
  let changed = false
  const pages = data.pages.map((page) => {
    if (!page?.content.some((item) => item.user.id === userId)) return page
    changed = true
    return {
      ...page,
      content: page.content.map((item) =>
        item.user.id === userId ? { ...item, user: { ...item.user, following } } : item
      ),
    }
  })
  return changed ? { ...data, pages } : data
}

// 피드 무한 목록 캐시에서 한 기록의 반응만 서버 응답으로 맞춘다. 바뀐 게 없으면 같은 참조를 돌려준다.
export function setReactionInPages<T extends { pages: FeedReactionPage[] }>(
  data: T | undefined,
  recordId: number,
  state?: ReactionStateResponse | null
): T | undefined {
  if (!data || !state) return data
  let changed = false
  const pages = data.pages.map((page) => {
    if (!page?.content.some((item) => item.id === recordId)) return page
    changed = true
    return {
      ...page,
      content: page.content.map((item) =>
        item.id === recordId
          ? { ...item, reactions: mergeReactionState(item.reactions, state) }
          : item
      ),
    }
  })
  return changed ? { ...data, pages } : data
}

// 기록에 붙은 식물의 꽃 키 목록(분석 이벤트 plant 값). 꽃 키가 없는 식물은 뺀다(사용자 결정 2026-12-26).
export function toFlowerKeys(plants: Pick<FeedPlantSummary, 'flowerKey'>[]): string[] {
  return plants.flatMap((plant) => (plant.flowerKey ? [plant.flowerKey] : []))
}

// 반응 남긴 사람 목록(SCR-023j) 캐시에서 한 사람의 팔로우 상태만 바꾼다.
export function setReactionUserFollowingInPages<T extends { pages: ReactionUsersPage[] }>(
  data: T | undefined,
  userId: number,
  following: boolean
): T | undefined {
  if (!data) return data
  return {
    ...data,
    pages: data.pages.map(
      (page) =>
        page && {
          ...page,
          content: page.content.map((user) =>
            user.userId === userId ? { ...user, following } : user
          ),
        }
    ),
  }
}

export type ReactionEmoji = Pick<ReactionItemResponse, 'key' | 'emoji'>

// 피드 v8 카드 반응 줄(SCR-023 Spec 8): 내 반응 전부 → 나머지 상위 3개, 남은 종류 수는 +N.
// 서버는 상위 8종을 개수순으로 준다. 8종 밖이 더 있으면(hasMore) 남은 수를 셀 수 없어 칩만 남긴다.
const CARD_TOP_REACTIONS = 3
export function pickCardReactions(overview: ReactionOverviewResponse): {
  shown: ReactionItemResponse[]
  hiddenCount: number
  hasHidden: boolean
} {
  const mine = overview.items.filter((item) => item.reactedByMe)
  const top = overview.items.filter((item) => !item.reactedByMe).slice(0, CARD_TOP_REACTIONS)
  // Spec 순서대로 내 반응을 앞에 둔다.
  const shown = [...mine, ...top]
  const hiddenCount = overview.items.length - shown.length
  return { shown, hiddenCount, hasHidden: hiddenCount > 0 || overview.hasMore }
}

export function sumReactions(items: Pick<ReactionItemResponse, 'count'>[]): number {
  return items.reduce((sum, item) => sum + item.count, 0)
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
