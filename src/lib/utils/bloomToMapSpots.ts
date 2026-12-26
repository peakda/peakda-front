import type { BloomMapResponse } from '@/api/facades/generated/peakdaApi.schemas'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { CATEGORY_ICON, toMaxStage } from '@/constants/map'

// 지도 개화현황 응답 → 핀 데이터. 좌표 없는 명소는 제외한다.
export function bloomToMapSpots(data: BloomMapResponse): MapSpot[] {
  return (data.pins ?? []).flatMap((a) => {
    if (a.latitude == null || a.longitude == null) return []

    const flowers = a.blooms.map((b) => ({ src: CATEGORY_ICON[b.category], alt: b.displayName }))

    return [
      {
        lat: a.latitude,
        lng: a.longitude,
        flowers,
        maxStage: toMaxStage(a.blooms.map((b) => b.status)),
        title: a.name,
        attractionId: a.attractionId ?? undefined,
        spotId: a.spotId ?? undefined,
        // 상단 칩·시기·꽃 종류 필터는 서버가 거를 수 없어 클라이언트에서 쓴다.
        // (꽃 종류는 서버 category 가 단일 값이라 복수 선택을 지원하려면 클라 필터가 필요하다)
        type: a.type,
        statuses: a.blooms.map((b) => b.status),
        categories: a.blooms.map((b) => b.category),
      },
    ]
  })
}

const spotsCache = new WeakMap<BloomMapResponse, MapSpot[]>()

// 같은 응답이면 같은 배열을 돌려준다. 탭을 오가 지도가 다시 마운트돼도 React Query 캐시의 응답 객체는
// 그대로라, mapCluster 의 인덱스 캐시(spots 배열 참조 기준 WeakMap)가 맞아 인덱스를 다시 만들지 않는다.
export function cachedBloomToMapSpots(data: BloomMapResponse): MapSpot[] {
  let spots = spotsCache.get(data)
  if (!spots) {
    spots = bloomToMapSpots(data)
    spotsCache.set(data, spots)
  }
  return spots
}
