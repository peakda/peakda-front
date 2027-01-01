import { create } from 'zustand'
import type { MultiImageProps, NearbyListItem } from '@/types/types'
import type { ReactionAction, ReactionEmoji } from '@/lib/utils/feed'
import type { FeedRecordSummaryResponse } from '@/api/facades/generated/peakdaApi.schemas'

type DrawerType =
  | 'filter'
  | 'flower-filter'
  | 'pin'
  | 'logout'
  | 'withdraw'
  | 'save-spot'
  | 'date-select'
  | 'delete-confirm'
  | 'reaction'
  | 'reaction-all'
  | 'feed-record'
  | 'reaction-users'
  | 'feed-flower'
  | 'unfollow-confirm'

export interface SaveSpotData {
  spotId: number
  name: string
  location: string
  // 확인을 누르면(응답 전) 호출한 카드가 하트·종 상태를 바로 맞추도록 알린다.
  onSaved?: (notifyEnabled: boolean) => void
  // 시트는 응답 전에 닫히므로, 찜 추가가 실패하면 onSaved 로 켠 상태를 되돌린다.
  onSaveFailed?: () => void
}

export interface DateSelectData {
  value: string
  onSelect: (value: string) => void
}

export interface DeleteConfirmData {
  onConfirm: () => void
}

/** 팔로우 취소 확인 (SCR-023i). '팔로우 취소'를 눌렀을 때만 onConfirm 이 불린다 */
export interface UnfollowConfirmData {
  onConfirm: () => void
  isDark: boolean
}

export interface ReactionData {
  recordId: number
  /** 내가 이미 남긴 리액션의 이모지 키 — 시트에서 선택 상태로 표시한다 */
  selected: string[]
  onSelect: (emoji: ReactionEmoji, action: ReactionAction) => void
}

/** 더보기로 여는 전체 반응 시트 */
export interface ReactionAllData {
  recordId: number
  onSelect: ReactionData['onSelect']
}

/** 피드 v8 카드의 '더보기'·반응 +N 으로 여는 기록 시트 (SCR-023a) */
export interface FeedRecordData {
  // 시트가 쓰는 값만 받는다 — 도감 타인 꽃별 기록(SCR-024o)은 기록 상세 응답에서 이 값을 채워 연다.
  record: Pick<
    FeedRecordSummaryResponse,
    'id' | 'spotId' | 'spotName' | 'memo' | 'contentLink' | 'affiliateLink'
  >
  // 시트의 반응 칩은 카드의 반응 상태를 바꾼다(카드가 낙관적 반영·롤백을 맡는다).
  onReact: ReactionData['onSelect']
  // 시트 오른쪽 위 ⋯ (수정·삭제·신고). 피드 카드에서 열면 카드에 ⋯ 가 있어 넘기지 않는다(SCR-023k).
  menu?: {
    isOwner: boolean
    onEdit: () => void
    onDelete: () => void
    onReport: () => void
  }
}

interface DrawerState {
  isOpen: boolean
  type: DrawerType
  snapHeight: number
  pinListData: MultiImageProps[]
  // 겹친 핀 고르기('이 근처 N곳', SCR-011d) 목록. 있으면 pinListData 대신 이 목록을 그린다.
  nearbyListData: NearbyListItem[] | null
  // 핀 목록에서 찜 시트를 열었을 때, 시트를 닫으면 되돌아갈 목록
  returnPinList: MultiImageProps[] | null
  saveSpotData: SaveSpotData | null
  dateSelectData: DateSelectData | null
  deleteConfirmData: DeleteConfirmData | null
  unfollowConfirmData: UnfollowConfirmData | null
  reactionData: ReactionData | null
  reactionAllData: ReactionAllData | null
  feedRecordData: FeedRecordData | null
  // 반응 남긴 사람 시트 (SCR-023j) 의 기록 id
  reactionUsersRecordId: number | null
  openFilterDrawer: () => void
  openFlowerFilterDrawer: () => void
  openPinDrawer: (data: MultiImageProps[]) => void
  openNearbyDrawer: (data: NearbyListItem[]) => void
  openLogoutDrawer: () => void
  openWithdrawDrawer: () => void
  openSaveSpotDrawer: (data: SaveSpotData) => void
  openDateSelectDrawer: (value: string, onSelect: (value: string) => void) => void
  openDeleteConfirmDrawer: (onConfirm: () => void) => void
  openUnfollowConfirmDrawer: (data: UnfollowConfirmData) => void
  openReactionDrawer: (data: ReactionData) => void
  openReactionAllDrawer: (data: ReactionAllData) => void
  openFeedRecordDrawer: (data: FeedRecordData) => void
  openReactionUsersDrawer: (recordId: number) => void
  // 피드 '식물 종류' 시트 (SCR-023c). 선택 상태는 useFeedFlowerStore 가 들고 있어 넘길 데이터가 없다.
  openFeedFlowerDrawer: () => void
  closeDrawer: () => void
  // 핀 목록 데이터는 쿼리가 아니라 스냅샷이라, 찜·알림을 바꾸면 여기서 직접 맞춘다.
  updatePinFavorite: (spotId: number, isFavorite: boolean, notifyEnabled: boolean) => void
  setSnapHeight: (h: number) => void
}

export const useDrawerStore = create<DrawerState>((set) => ({
  isOpen: false,
  type: 'filter',
  snapHeight: 0,
  pinListData: [],
  nearbyListData: null,
  returnPinList: null,
  saveSpotData: null,
  dateSelectData: null,
  deleteConfirmData: null,
  unfollowConfirmData: null,
  reactionData: null,
  reactionAllData: null,
  feedRecordData: null,
  reactionUsersRecordId: null,
  openFilterDrawer: () => set({ isOpen: true, type: 'filter', snapHeight: 400 }),
  openFlowerFilterDrawer: () => set({ isOpen: true, type: 'flower-filter', snapHeight: 400 }),
  openPinDrawer: (data) =>
    set({
      isOpen: true,
      type: 'pin',
      pinListData: data,
      nearbyListData: null,
      snapHeight: 400,
    }),
  openNearbyDrawer: (data) =>
    set({ isOpen: true, type: 'pin', pinListData: [], nearbyListData: data, snapHeight: 400 }),
  openLogoutDrawer: () => set({ isOpen: true, type: 'logout', snapHeight: 0 }),
  openWithdrawDrawer: () => set({ isOpen: true, type: 'withdraw', snapHeight: 0 }),
  openSaveSpotDrawer: (data) =>
    set((s) => ({
      isOpen: true,
      type: 'save-spot',
      saveSpotData: data,
      snapHeight: 0,
      returnPinList: s.isOpen && s.type === 'pin' ? s.pinListData : null,
    })),
  openDateSelectDrawer: (value, onSelect) =>
    set({ isOpen: true, type: 'date-select', dateSelectData: { value, onSelect }, snapHeight: 0 }),
  openDeleteConfirmDrawer: (onConfirm) =>
    set({ isOpen: true, type: 'delete-confirm', deleteConfirmData: { onConfirm }, snapHeight: 0 }),
  openUnfollowConfirmDrawer: (data) =>
    set({ isOpen: true, type: 'unfollow-confirm', unfollowConfirmData: data, snapHeight: 0 }),
  openReactionDrawer: (data) =>
    set({ isOpen: true, type: 'reaction', reactionData: data, snapHeight: 0 }),
  openReactionAllDrawer: (data) =>
    set({ isOpen: true, type: 'reaction-all', reactionAllData: data, snapHeight: 0 }),
  openFeedRecordDrawer: (data) =>
    set({ isOpen: true, type: 'feed-record', feedRecordData: data, snapHeight: 0 }),
  openReactionUsersDrawer: (recordId) =>
    set({
      isOpen: true,
      type: 'reaction-users',
      reactionUsersRecordId: recordId,
      snapHeight: 0,
    }),
  openFeedFlowerDrawer: () => set({ isOpen: true, type: 'feed-flower', snapHeight: 0 }),
  closeDrawer: () =>
    set((s) =>
      s.type === 'save-spot' && s.returnPinList
        ? { type: 'pin', pinListData: s.returnPinList, returnPinList: null, snapHeight: 400 }
        : {
            isOpen: false,
            snapHeight: 0,
            pinListData: [],
            nearbyListData: null,
            returnPinList: null,
          }
    ),
  updatePinFavorite: (spotId, isFavorite, notifyEnabled) =>
    set((s) => {
      const patch = <T extends MultiImageProps>(list: T[]): T[] =>
        list.map((pin) => (pin.spotId === spotId ? { ...pin, isFavorite, notifyEnabled } : pin))
      return {
        pinListData: patch(s.pinListData),
        nearbyListData: s.nearbyListData && patch(s.nearbyListData),
        returnPinList: s.returnPinList && patch(s.returnPinList),
      }
    }),
  setSnapHeight: (h) => set({ snapHeight: h }),
}))
