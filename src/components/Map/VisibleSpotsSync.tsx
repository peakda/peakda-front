import { useEffect } from 'react'
import { mapBox, inViewport } from '@/lib/kakao/mapViewport'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { filterMapSpots } from '@/lib/utils/mapFilter'
import { timingToStatuses } from '@/lib/utils/timing'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useFilterStore, type FilterValues } from '@/stores/useFilterStore'

interface VisibleSpotsSyncProps {
  map: kakao.maps.Map | null
  spots: MapSpot[]
  allSpots: MapSpot[]
  isStale: boolean
  applied: FilterValues
}

// 닫혀 있을 때는 지도가 보관하는 영역만 쓴다. 열리는 순간 최신 영역을 읽고,
// 열린 동안에만 권역 이동(idle)과 필터 변경에 맞춰 목록과 버튼 개수를 갱신한다.
export function VisibleSpotsSync({
  map,
  spots,
  allSpots,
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
      const canPreview = (s: MapSpot) => s.spotId != null && inViewport(view, s.lat, s.lng)
      const spotIds: number[] = []
      for (const spot of spots) {
        if (spot.spotId != null && inViewport(view, spot.lat, spot.lng)) spotIds.push(spot.spotId)
      }
      // 권역은 서버 필터다. 꽃·시기를 바꿀 때만 화면 안 후보에 draft 조건을 적용한다.
      const draftCount =
        draft.categories === applied.categories && draft.timing === applied.timing
          ? spotIds.length
          : filterMapSpots(allSpots.filter(canPreview), {
              pinType,
              statuses: timingToStatuses(draft.timing),
              categories: draft.categories,
            }).length
      setVisibleSpots({
        spotIds,
        center: { lat: (view.minLat + view.maxLat) / 2, lng: (view.minLng + view.maxLng) / 2 },
        isStale,
        draftCount,
        appliedFor: applied,
      })
    }
    sync()
    kakao.maps.event.addListener(map, 'idle', sync)
    return () => kakao.maps.event.removeListener(map, 'idle', sync)
  }, [open, map, spots, allSpots, isStale, applied, draft, pinType, setVisibleSpots])

  return null
}
