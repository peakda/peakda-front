import { useEffect } from 'react'
import { mapBox, inViewport } from '@/lib/kakao/mapViewport'
import type { PromotionalMapPinResponse } from '@/api/facades/generated/peakdaApi.schemas'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { availableLandmarks, filterMapSpots, selectedLandmarkPins } from '@/lib/utils/mapFilter'
import { timingToStatuses } from '@/lib/utils/timing'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { hasPinFilter, useFilterStore, type FilterValues } from '@/stores/useFilterStore'

interface VisibleSpotsSyncProps {
  map: kakao.maps.Map | null
  spots: MapSpot[]
  allSpots: MapSpot[]
  promotionalPins?: PromotionalMapPinResponse[]
  isStale: boolean
  applied: FilterValues
}

const NO_PINS: PromotionalMapPinResponse[] = []

// 닫혀 있을 때는 지도가 보관하는 영역만 쓴다. 열리는 순간 최신 영역을 읽고,
// 열린 동안에만 권역 이동(idle)과 필터 변경에 맞춰 목록과 버튼 개수를 갱신한다.
export function VisibleSpotsSync({
  map,
  spots,
  allSpots,
  promotionalPins = NO_PINS,
  isStale,
  applied,
}: VisibleSpotsSyncProps) {
  const open = useDrawerStore((s) => s.isOpen && s.type === 'filter')
  const draft = useFilterStore((s) => s.draft)
  const pinType = useFilterStore((s) => s.pinType)
  const setVisibleSpots = useFilterStore((s) => s.setVisibleSpots)

  useEffect(() => {
    if (!open || !map) return
    const sync = () => {
      const view = mapBox(map)
      const isInView = (p: { lat: number; lng: number }) => inViewport(view, p.lat, p.lng)
      const hasSpotId = (s: MapSpot) => s.spotId != null
      const spotIds: number[] = []
      for (const spot of spots) {
        if (spot.spotId != null && inViewport(view, spot.lat, spot.lng)) spotIds.push(spot.spotId)
      }
      const landmarks = selectedLandmarkPins(promotionalPins, {
        pinType,
        landmarks: applied.landmarks,
      })
      const count = spotIds.length + landmarks.filter(isInView).length
      const totalCount = spots.filter(hasSpotId).length + landmarks.length

      // 권역은 서버 필터라 draft 로 셀 수 없다. 꽃·시기·겨울 명소만 draft 조건을 적용한다.
      const draftLandmarks = selectedLandmarkPins(promotionalPins, {
        pinType,
        landmarks: draft.landmarks,
      })
      const draftSpots = (candidates: MapSpot[]) =>
        filterMapSpots(candidates, {
          pinType,
          statuses: timingToStatuses(draft.timing),
          categories: draft.categories,
          landmarks: draft.landmarks,
        }).length
      let draftCount =
        draft === applied
          ? count
          : draftSpots(allSpots.filter((s) => hasSpotId(s) && isInView(s))) +
            draftLandmarks.filter(isInView).length
      // 화면 안에만 없는 조건을 '0개'라고 하면 아예 없는 것으로 읽힌다. 전국 개수를 보여준다.
      if (draftCount === 0 && hasPinFilter(draft)) {
        draftCount = draftSpots(allSpots.filter(hasSpotId)) + draftLandmarks.length
      }
      setVisibleSpots({
        spotIds,
        count,
        totalCount,
        availableLandmarks: availableLandmarks(promotionalPins),
        center: { lat: (view.minLat + view.maxLat) / 2, lng: (view.minLng + view.maxLng) / 2 },
        isStale,
        draftCount,
        appliedFor: applied,
      })
    }
    sync()
    kakao.maps.event.addListener(map, 'idle', sync)
    return () => kakao.maps.event.removeListener(map, 'idle', sync)
  }, [
    open,
    map,
    spots,
    allSpots,
    promotionalPins,
    isStale,
    applied,
    draft,
    pinType,
    setVisibleSpots,
  ])

  return null
}
