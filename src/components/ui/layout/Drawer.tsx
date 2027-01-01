'use client'

import { Drawer as VaulDrawer } from 'vaul'
import { memo, useCallback, useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useShallow } from 'zustand/react/shallow'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { Button } from '@/components/ui/button/Button'
import { LogoutDrawerContent } from './LogoutDrawerContent'
import { WithdrawDrawerContent } from './WithdrawDrawerContent'
import { SaveSpotDrawerContent } from './SaveSpotDrawerContent'
import { DeleteConfirmDrawerContent } from './DeleteConfirmDrawerContent'
import { UnfollowConfirmDrawerContent } from '@/components/ui/layout/UnfollowConfirmDrawerContent'
import { ReactionDrawerContent } from './ReactionDrawerContent'
import { ReactionAllDrawerContent } from './ReactionAllDrawerContent'
import { FeedRecordDrawerContent } from './FeedRecordDrawerContent'
import { FeedFlowerDrawerContent } from './FeedFlowerDrawerContent'
import { ReactionUsersDrawerContent } from '@/components/ui/layout/ReactionUsersDrawerContent'
import { PinList } from '@/components/ui/display/PinList'
import { NearbyRow } from '@/components/ui/display/NearbyRow'
import { useFilterStore, type FilterValues } from '@/stores/useFilterStore'
import { emptyMapNotice } from '@/lib/utils/mapFilter'
import { spotPreviewApi } from '@/api/facades/spot'
import { toPinListItems } from '@/lib/utils/spotPreview'
import { timingToStatus } from '@/lib/utils/timing'
import { track, type FilterSurface } from '@/lib/analytics'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

// 스냅 높이 또는 다른 카드의 찜 상태가 바뀌어도 그대로인 행은 다시 그리지 않는다.
const MemoPinList = memo(PinList)

// 필터 시트와 날짜 선택 달력은 드로어 중 가장 무거운 두 덩어리인데, <Drawer /> 를 올리는
// 화면 대부분은 이 둘을 열지 않는다(약관·기록 상세 등). 실제로 열 때 받아 온다.
const FilterDrawerContent = dynamic(
  () => import('./FilterDrawerContent').then((m) => ({ default: m.FilterDrawerContent })),
  { ssr: false }
)
const DateSelectDrawerContent = dynamic(
  () => import('./DateSelectDrawerContent').then((m) => ({ default: m.DateSelectDrawerContent })),
  { ssr: false }
)

// 닫힘 애니메이션이 끝난 뒤 목록 드로어를 띄우기 위한 대기 시간(vaul 슬라이드 아웃 기준).
const DRAWER_CLOSE_MS = 350

// 꽃·겨울 명소를 하나도 안 고르면 전체다. 목록으로 보내 Mixpanel 에서 종류별로 셀 수 있게 한다.
function trackFilterApply(surface: FilterSurface, filter: FilterValues, resultCount?: number) {
  const categories = [...filter.categories, ...filter.landmarks]
  track('map_filter_apply', {
    surface,
    region: filter.region ?? 'all',
    timing: filter.timing ?? 'all',
    categories: categories.length > 0 ? categories : ['all'],
    flower_count: filter.categories.length,
    result_count: resultCount,
  })
}

export function Drawer() {
  // snapHeight 는 여기서 쓰지 않는다 — 전체 구독하면 스냅 변경마다 드로어 전체가 다시 그려진다.
  const {
    isOpen,
    type,
    pinListData,
    nearbyListData,
    saveSpotData,
    dateSelectData,
    deleteConfirmData,
    unfollowConfirmData,
    reactionData,
    reactionAllData,
    feedRecordData,
    reactionUsersRecordId,
    closeDrawer,
    setSnapHeight,
    openPinDrawer,
  } = useDrawerStore(
    useShallow((s) => ({
      isOpen: s.isOpen,
      type: s.type,
      pinListData: s.pinListData,
      nearbyListData: s.nearbyListData,
      saveSpotData: s.saveSpotData,
      dateSelectData: s.dateSelectData,
      deleteConfirmData: s.deleteConfirmData,
      unfollowConfirmData: s.unfollowConfirmData,
      reactionData: s.reactionData,
      reactionAllData: s.reactionAllData,
      feedRecordData: s.feedRecordData,
      reactionUsersRecordId: s.reactionUsersRecordId,
      closeDrawer: s.closeDrawer,
      setSnapHeight: s.setSnapHeight,
      openPinDrawer: s.openPinDrawer,
    }))
  )
  const router = useRouter()
  const [snap, setSnap] = useState<string | number | null>('400px')

  // 지도가 올려주는 "현재 화면의 필터 결과" — 필터 모드 하단 버튼이 쓴다.
  // visibleSpotIds·mapCenter 는 지도 필터가 열린 동안만 갱신된다. 목록을 열 때 최신 값을 읽는다.
  const isVisibleStale = useFilterStore((s) => s.isVisibleStale)
  const draftVisibleCount = useFilterStore((s) => (type === 'filter' ? s.draftVisibleCount : 0))
  const isDraftRegionChanged = useFilterStore((s) => s.draft.region !== s.applied.region)
  const applied = useFilterStore((s) => s.applied)
  const visibleAppliedFor = useFilterStore((s) => s.visibleAppliedFor)
  const applyDraft = useFilterStore((s) => s.applyDraft)
  const syncDraft = useFilterStore((s) => s.syncDraft)
  const keepFirstDraftCategory = useFilterStore((s) => s.keepFirstDraftCategory)

  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  // 버튼을 눌러 필터를 적용한 뒤, 지도 조회가 끝나면 목록을 연다.
  const [isPendingList, setIsPendingList] = useState(false)
  const [activeTab, setActiveTab] = useState('region')

  const isFilterMode = type === 'filter' || type === 'flower-filter'
  // 꽃 종류·시기는 클라 필터라 개수를 미리 셀 수 있다. 지역은 서버를 다녀와야 알 수 있어,
  // 지역을 바꾸는 중이면 다른 탭에서도 개수를 적지 않는다.
  const showsCount =
    type === 'filter' &&
    !isDraftRegionChanged &&
    (activeTab === 'timing' || activeTab === 'flowers')

  // position: 목록에서 몇 번째(0부터) 카드였는지
  const handleOpenSpot = (spotId: number | undefined, position: number) => {
    if (spotId == null) return
    track('map_preview_click', { spot_id: spotId, position })
    closeDrawer()
    router.push(`/spot/${spotId}`)
  }

  // 드로어를 열 때마다 applied 기준으로 되돌려, 지난번에 버리고 닫은 선택이 남지 않게 한다.
  useEffect(() => {
    if (isOpen && isFilterMode) {
      syncDraft()
      if (type === 'flower-filter') keepFirstDraftCategory()
    }
  }, [isOpen, isFilterMode, type, syncDraft, keepFirstDraftCategory])

  const openPreviewList = useCallback(async () => {
    setIsLoadingPreview(true)
    try {
      const { visibleSpotIds, visibleCount, totalCount, pinType, mapCenter } =
        useFilterStore.getState()

      // 화면 안에 결과가 없거나, 프리뷰 API 에 없는 트리·일출을 골랐으면 목록 없이 지도만 보여준다.
      if (visibleCount === 0 || applied.landmarks.length > 0) {
        trackFilterApply('map', applied, visibleCount)
        closeDrawer()
        setSnap('400px')
        // 지도가 안내(MapEmptyNotice)를 띄우는 경우에는 토스트를 겹쳐 띄우지 않는다.
        if (visibleCount === 0 && !emptyMapNotice(applied, pinType, totalCount)) {
          toast.info('조건에 맞는 명소가 없어요')
        }
        return
      }

      const preview = await spotPreviewApi(visibleSpotIds, {
        coords: mapCenter,
        // 고른 꽃·시기를 그대로 넘겨야 카드 뱃지가 지도 핀과 같은 기준으로 계산된다.
        categories: applied.categories,
        status: timingToStatus(applied.timing),
      })
      const items = preview ? toPinListItems(preview.items) : []
      trackFilterApply('map', applied, items.length)

      // 필터 드로어를 먼저 닫고, 결과가 있을 때만 목록 드로어를 새로 띄운다.
      // 내용만 갈아끼우면 필터에서 확장해 둔 스냅(0.9)이 목록에 그대로 남는다.
      closeDrawer()
      setSnap('400px')
      if (items.length > 0) {
        setTimeout(() => openPinDrawer(items), DRAWER_CLOSE_MS)
      } else {
        // 목록을 안 띄우면 드로어만 닫혀 눌린 건지 알 수 없다.
        toast.info('조건에 맞는 명소가 없어요')
      }
    } catch (error) {
      console.error(error)
      trackFilterApply('map', applied)
      toast.error('명소 목록을 불러오지 못했어요')
    } finally {
      setIsLoadingPreview(false)
    }
  }, [applied, openPinDrawer, closeDrawer])

  // 하단 버튼 → 필터 커밋. 지도 조회가 끝나야 목록을 열 수 있어 대기 플래그를 세운다.
  const handleApplyFilter = () => {
    const { draft } = useFilterStore.getState()
    applyDraft()

    // 탐색 화면의 꽃 필터는 뒤에 지도가 없어 보여줄 핀 목록이 없다. 적용만 하고 닫는다.
    // 지도 필터는 목록 결과가 나온 뒤(openPreviewList) 결과 수와 함께 보낸다.
    if (type === 'flower-filter') {
      trackFilterApply('explore', draft)
      closeDrawer()
      return
    }

    setIsPendingList(true)
  }

  // 지도가 새 applied 기준으로 다시 발행할 때까지 기다린다.
  // 드로어가 지도의 자식이라 effect 가 먼저 도는데, 그 시점의 visibleSpotIds 는
  // 아직 직전 필터 기준이라 그대로 열면 방금 건 필터가 목록에 반영되지 않는다.
  const isVisibleFresh = visibleAppliedFor === applied && !isVisibleStale

  useEffect(() => {
    if (!isPendingList) return
    if (!isOpen || type !== 'filter') {
      setIsPendingList(false)
      return
    }
    if (!isVisibleFresh) return
    setIsPendingList(false)
    void openPreviewList()
  }, [isPendingList, isOpen, type, isVisibleFresh, openPreviewList])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])
  const snapPx =
    typeof snap === 'string'
      ? parseInt(snap)
      : typeof snap === 'number' && snap <= 1
        ? Math.round(snap * (typeof window !== 'undefined' ? window.innerHeight : 800))
        : typeof snap === 'number'
          ? snap
          : 400

  // 로그아웃 / 회원탈퇴 / 찜 확인 / 촬영일자 선택 / 삭제 확인 / 팔로우 취소 확인 / 반응 추가 / 전체 반응 / 피드 기록 시트 / 반응 남긴 사람 / 피드 식물 종류 시트: snap 없이 콘텐츠 높이에 맞춰 올라오는 바텀시트
  if (
    type === 'logout' ||
    type === 'withdraw' ||
    type === 'save-spot' ||
    type === 'date-select' ||
    type === 'delete-confirm' ||
    type === 'unfollow-confirm' ||
    type === 'reaction' ||
    type === 'reaction-all' ||
    type === 'feed-record' ||
    type === 'reaction-users' ||
    type === 'feed-flower'
  ) {
    // 피드 식물 종류 시트(SCR-023c), 기록 시트(SCR-023a), 반응 남긴 사람 시트(SCR-023j), 피드에서 연 팔로우 취소 확인(SCR-023i)은 어두운 배경이다.
    // 기록 시트는 어느 화면에서 열어도 어둡다(타인 꽃별 기록 SCR-024o 포함, 사용자 결정 2026-12-16).
    const isDark =
      type === 'feed-flower' ||
      type === 'feed-record' ||
      type === 'reaction-users' ||
      (type === 'unfollow-confirm' && !!unfollowConfirmData?.isDark)
    const title =
      type === 'logout'
        ? '로그아웃'
        : type === 'withdraw'
          ? '계정 탈퇴'
          : type === 'date-select'
            ? '촬영일자 선택'
            : type === 'delete-confirm'
              ? '삭제 확인'
              : type === 'unfollow-confirm'
                ? '팔로우 취소 확인'
                : type === 'reaction'
                ? '반응 추가'
                : type === 'reaction-all'
                  ? '전체 반응'
                  : type === 'feed-record'
                    ? '기록 정보'
                    : type === 'reaction-users'
                      ? '반응 남긴 사람'
                    : type === 'feed-flower'
                      ? '식물 종류'
                      : '찜 추가'
    const description =
      type === 'logout'
        ? '현재 계정에서 로그아웃합니다.'
        : type === 'withdraw'
          ? '계정 탈퇴에 관한 안내와 선택지를 제공합니다.'
          : type === 'date-select'
            ? '방문 기록에 사용할 촬영일자를 선택합니다.'
            : type === 'delete-confirm'
              ? '선택한 항목을 삭제할지 확인합니다.'
              : type === 'unfollow-confirm'
                ? '이 사용자의 팔로우를 취소할지 확인합니다.'
                : type === 'reaction'
                ? '기록에 남길 이모지 반응을 선택합니다.'
                : type === 'reaction-all'
                  ? '기록에 남겨진 모든 이모지 반응입니다.'
                  : type === 'feed-record'
                    ? '기록의 장소, 본문 전체, 반응, 링크입니다.'
                    : type === 'reaction-users'
                      ? '이 기록에 반응을 남긴 사람 목록입니다.'
                    : type === 'feed-flower'
                      ? '피드에서 볼 식물 종류를 하나 고릅니다.'
                      : '선택한 스팟을 찜 목록에 추가하고 개화 알림을 설정합니다.'
    // 두 분기의 Root 가 같은 자리라 key 가 없으면 React 가 재사용해, 핀 목록 ↔ 찜 시트 전환 때
    // 드로어가 새로 뜨지 않고 내용만 바뀐 채 스냅 위치를 다시 잡느라 느리게 내려갔다 올라온다.
    return (
      <VaulDrawer.Root key="sheet" open={isOpen} onOpenChange={(open) => !open && closeDrawer()}>
        <VaulDrawer.Portal>
          <VaulDrawer.Overlay className="fixed inset-0 z-100 bg-black/40" />
          <VaulDrawer.Content
            className={cn(
              'fixed right-0 bottom-0 left-0 z-100 mx-auto flex max-w-[430px] flex-col pb-[env(safe-area-inset-bottom)] outline-none',
              isDark ? 'rounded-t-3xl bg-gray-900' : 'rounded-t-[20px] bg-white',
              // 기록 시트·반응 남긴 사람 시트는 semantic 토큰(글자·테두리·바탕)을 Main UI Dark 값으로 칠한다(globals.css .dark).
              (type === 'feed-record' || type === 'reaction-users') && 'dark'
            )}
          >
            <VaulDrawer.Title className="sr-only">{title}</VaulDrawer.Title>
            <VaulDrawer.Description className="sr-only">{description}</VaulDrawer.Description>
            <div
              className={cn(
                'mp-no-track mx-auto shrink-0',
                isDark
                  ? 'mt-3 h-1 w-9 rounded-xs bg-gray-800'
                  : 'mt-4 mb-2 h-1.5 w-12 rounded-full bg-zinc-300'
              )}
            />
            {type === 'logout' ? (
              <LogoutDrawerContent onClose={closeDrawer} />
            ) : type === 'withdraw' ? (
              <WithdrawDrawerContent onClose={closeDrawer} />
            ) : type === 'date-select' && dateSelectData ? (
              <DateSelectDrawerContent
                value={dateSelectData.value}
                onSelect={dateSelectData.onSelect}
                onClose={closeDrawer}
              />
            ) : type === 'delete-confirm' && deleteConfirmData ? (
              <DeleteConfirmDrawerContent
                onConfirm={deleteConfirmData.onConfirm}
                onClose={closeDrawer}
              />
            ) : type === 'unfollow-confirm' && unfollowConfirmData ? (
              <UnfollowConfirmDrawerContent
                onConfirm={unfollowConfirmData.onConfirm}
                onClose={closeDrawer}
                isDark={unfollowConfirmData.isDark}
              />
            ) : type === 'reaction' && reactionData ? (
              <ReactionDrawerContent
                recordId={reactionData.recordId}
                selected={reactionData.selected}
                onSelect={reactionData.onSelect}
                onClose={closeDrawer}
              />
            ) : type === 'reaction-all' && reactionAllData ? (
              <ReactionAllDrawerContent
                recordId={reactionAllData.recordId}
                onSelect={reactionAllData.onSelect}
                onClose={closeDrawer}
              />
            ) : type === 'feed-record' && feedRecordData ? (
              <FeedRecordDrawerContent {...feedRecordData} onClose={closeDrawer} />
            ) : type === 'reaction-users' && reactionUsersRecordId != null ? (
              <ReactionUsersDrawerContent recordId={reactionUsersRecordId} onClose={closeDrawer} />
            ) : type === 'feed-flower' ? (
              <FeedFlowerDrawerContent onClose={closeDrawer} />
            ) : saveSpotData ? (
              <SaveSpotDrawerContent spot={saveSpotData} onClose={closeDrawer} />
            ) : null}
          </VaulDrawer.Content>
        </VaulDrawer.Portal>
      </VaulDrawer.Root>
    )
  }

  const snapPoints = ['400px', 0.9]
  const description =
    type === 'filter'
      ? '지역, 시기, 꽃 종류로 지도에 표시할 명소를 필터링합니다.'
      : type === 'flower-filter'
        ? '꽃 종류로 표시할 명소를 필터링합니다.'
        : '지도에서 선택한 명소 목록입니다.'

  function handleSnapChange(value: string | number | null) {
    setSnap(value)
    // isOpen 가드: Vaul이 닫힌 후 500ms 뒤에 snapPoints[0]으로 reset 호출하는데
    // 이때 isOpen=false이므로 setSnapHeight를 막아 LocationBtn이 튀는 현상을 방지
    if (typeof value === 'string' && isOpen) setSnapHeight(parseInt(value))
  }

  return (
    <VaulDrawer.Root
      key="snap"
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          closeDrawer()
          setSnap('400px')
        }
      }}
      snapPoints={snapPoints}
      activeSnapPoint={snap}
      setActiveSnapPoint={handleSnapChange}
    >
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="pointer-events-none fixed inset-0 z-100 bg-black/10 opacity-100!" />

        <VaulDrawer.Content className="pointer-events-auto fixed right-0 bottom-0 left-0 z-100 mx-auto flex h-full max-w-[430px] flex-col overflow-hidden rounded-t-[20px] bg-white pb-[env(safe-area-inset-bottom)] outline-none">
          <VaulDrawer.Title className="sr-only">
            {type === 'filter' ? '검색 필터' : '명소 정보'}
          </VaulDrawer.Title>
          <VaulDrawer.Description className="sr-only">{description}</VaulDrawer.Description>

          <div className="mp-no-track bg-icon-quaternary mx-auto mt-4 mb-2 h-1 w-12 shrink-0 rounded-full" />

          {type === 'filter' || type === 'flower-filter' ? (
            <FilterDrawerContent
              snap={snap}
              onExpandToFull={() => setSnap(0.9)}
              flowersOnly={type === 'flower-filter'}
              onTabChange={setActiveTab}
            />
          ) : nearbyListData ? (
            <>
              <h2 className="text-text-primary shrink-0 px-4 text-lg font-semibold">
                이 근처 {nearbyListData.length}곳
              </h2>
              <ul
                className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-6"
                style={{ maxHeight: `${snapPx - 58}px` }}
                data-vaul-no-drag
                onPointerDown={(e) => e.stopPropagation()}
              >
                {nearbyListData.map((item, i) => (
                  <NearbyRow
                    key={item.landmark?.pinId ?? item.spotId ?? i}
                    item={item}
                    onOpen={() => {
                      if (item.landmark) {
                        track('map_promo_pin_click', { pin_id: item.landmark.pinId })
                      } else if (item.spotId != null) {
                        track('map_preview_click', { spot_id: item.spotId, position: i })
                      }
                      closeDrawer()
                    }}
                  />
                ))}
              </ul>
            </>
          ) : pinListData.length > 0 ? (
            <div
              className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-24"
              style={{ maxHeight: `${snapPx - 30}px` }}
              data-vaul-no-drag
              onPointerDown={(e) => e.stopPropagation()}
            >
              {pinListData.map((pin, i) => (
                <div
                  key={i}
                  role="button"
                  tabIndex={0}
                  className={pin.spotId != null ? 'cursor-pointer' : undefined}
                  onClick={() => handleOpenSpot(pin.spotId, i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleOpenSpot(pin.spotId, i)
                  }}
                >
                  <MemoPinList {...pin} />
                </div>
              ))}
            </div>
          ) : null}

          {/* 목록이 여러 건이면 각 행을 눌러 들어가므로 하단 버튼을 두지 않는다. */}
          {(isFilterMode || pinListData.length === 1) && (
            <div
              className="absolute right-0 left-0 z-10 border-gray-100 bg-white p-4 transition-[bottom] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform"
              style={{ bottom: 'var(--snap-point-height, 0px)' }}
            >
              <Button
                variant="filled"
                size="lg"
                className="bg-brand-secondary active:bg-brand-secondary hover:bg-brand-secondary w-full cursor-pointer text-white"
                disabled={isFilterMode && (isLoadingPreview || isPendingList)}
                onClick={
                  isFilterMode ? handleApplyFilter : () => handleOpenSpot(pinListData[0]?.spotId, 0)
                }
              >
                {type === 'flower-filter'
                  ? '적용하기'
                  : showsCount
                    ? `${draftVisibleCount}개의 명소 보기`
                    : '명소 보기'}
              </Button>
            </div>
          )}
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  )
}
