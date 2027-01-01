import { useEffect, useState } from 'react'
import { inViewport, mapBox } from '@/lib/kakao/mapViewport'
import { emptyMapNotice, findNearest } from '@/lib/utils/mapFilter'
import type { FilterValues, PinTypeFilter } from '@/stores/useFilterStore'

interface MapEmptyNoticeProps {
  map: kakao.maps.Map | null
  /** 지금 조건의 결과 전체(화면 밖 포함) */
  results: { lat: number; lng: number }[]
  applied: FilterValues
  pinType: PinTypeFilter
  isStale: boolean
}

// 필터 결과가 지금 화면에만 없거나 동네 탭이 비었을 때 지도 아래에 띄우는 안내 (SCR-011).
export function MapEmptyNotice({ map, results, applied, pinType, isStale }: MapEmptyNoticeProps) {
  // 어느 결과를 두고 '화면에 없음'이라 판정했는지. 조건이 바뀐 직후 옛 판정으로 안내가 뜨지 않게 한다.
  const [emptyResults, setEmptyResults] = useState<MapEmptyNoticeProps['results'] | null>(null)
  const notice = emptyMapNotice(applied, pinType, results.length)
  const isActive = map != null && notice != null && !isStale

  useEffect(() => {
    if (!map || !isActive) return
    const check = () => {
      const view = mapBox(map)
      const hasVisible = results.some(({ lat, lng }) => inViewport(view, lat, lng))
      setEmptyResults(hasVisible ? null : results)
    }
    check()
    kakao.maps.event.addListener(map, 'idle', check)
    return () => kakao.maps.event.removeListener(map, 'idle', check)
  }, [map, isActive, results])

  if (!isActive || emptyResults !== results) return null

  const moveToNearest = () => {
    const center = map.getCenter()
    const nearest = findNearest(results, { lat: center.getLat(), lng: center.getLng() })
    if (nearest) map.panTo(new kakao.maps.LatLng(nearest.lat, nearest.lng))
  }

  return (
    <div
      role="status"
      className="absolute bottom-[calc(96px+env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-3xl bg-white px-4 py-3 text-sm leading-normal font-medium whitespace-nowrap text-black shadow-[0px_2px_8px_0px_#00000024]"
    >
      {notice === 'local' ? (
        '이 지역엔 아직 동네 스팟이 없어요'
      ) : (
        <>
          이 지역엔 없어요.
          {/* 글자 높이만으로는 누르기 좁아 안내 칸 높이만큼 넓힌다. */}
          <button
            type="button"
            onClick={moveToNearest}
            className="text-brand-secondary -my-3 -mr-4 cursor-pointer py-3 pr-4"
          >
            가까운 곳 보기
          </button>
        </>
      )}
    </div>
  )
}
