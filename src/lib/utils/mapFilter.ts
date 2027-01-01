import type {
  BloomSlotCategory,
  PromotionalMapPinResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { BloomStageStatus } from '@/lib/utils/bloomStatus'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { hasPinFilter, type FilterValues, type PinTypeFilter } from '@/stores/useFilterStore'
import { WINTER_LANDMARKS, type LandmarkKey } from '@/constants/flower'
import { toMaxStage } from '@/constants/map'

interface MapSpotFilter {
  pinType: PinTypeFilter
  statuses: BloomStageStatus[]
  /** 서버 category 파라미터는 값 하나만 받으므로 복수 선택은 여기서 거른다 */
  categories: BloomSlotCategory[]
  landmarks: LandmarkKey[]
}

// 겨울 명소만 골랐을 때의 꽃 핀. 참조가 바뀌면 지도가 다시 그려져 하나를 돌려쓴다.
const NO_SPOTS: MapSpot[] = []

/**
 * 고른 꽃 종류·개화 상태에 맞는 꽃만 남긴 핀으로 좁힌다. 빈 조건은 거르지 않는다. 남는 꽃이 없으면 null(=핀 제외).
 *
 * 핀을 통과시키기만 하고 끝내면, 벚꽃으로 걸러도 같은 핀에 달린 단풍 아이콘이 그대로 뜨고
 * 핀 색도 단풍 기준으로 칠해진다. flowers·statuses·categories 는 꽃 순서가 같은 병렬 배열이라
 * 같은 인덱스로 함께 좁히고, 핀 색(maxStage)도 남은 꽃 기준으로 다시 계산한다.
 *
 * 상태로 좁히는 건 서버 status 필터와 같은 결과다 — 서버도 그 상태인 꽃이 있는 핀만 주고 핀의 꽃(blooms)까지
 * 그 상태로 거른다(2026-10-07 운영 응답으로 확인). 그래서 지도는 status 를 서버로 보내지 않는다.
 */
function narrowFlowers(
  spot: MapSpot,
  categories: BloomSlotCategory[],
  statuses: BloomStageStatus[]
): MapSpot | null {
  const kept = spot.categories.flatMap((category, i) =>
    (categories.length === 0 || categories.includes(category)) &&
    (statuses.length === 0 || statuses.includes(spot.statuses[i]))
      ? [i]
      : []
  )
  if (kept.length === 0) return null
  // 전부 남으면 새 객체를 만들지 않는다 — 참조가 바뀌면 지도가 불필요하게 다시 그려진다.
  if (kept.length === spot.categories.length) return spot

  const keptStatuses = kept.map((i) => spot.statuses[i])
  return {
    ...spot,
    flowers: kept.map((i) => spot.flowers[i]),
    statuses: keptStatuses,
    categories: kept.map((i) => spot.categories[i]),
    maxStage: toMaxStage(keptStatuses),
  }
}

/**
 * 지도 핀 클라이언트 필터.
 * 핀 유형(전체/명소/동네)·개화 상태·꽃 종류를 응답을 받아 여기서 거른다.
 *
 * 꽃 종류·개화 상태를 고르면 핀을 남길지 뿐 아니라 핀이 보여줄 꽃까지 그 선택으로 좁힌다.
 * 둘 다 걸면 꽃 하나가 두 조건을 함께 맞아야 한다 — "고른 꽃이 그 상태인 핀"이 된다.
 */
export function filterMapSpots(spots: MapSpot[], filter: MapSpotFilter): MapSpot[] {
  const { pinType, statuses, categories, landmarks } = filter
  if (landmarks.length > 0 && categories.length === 0) return NO_SPOTS
  // 거를 조건이 없으면 같은 배열을 그대로 돌려줘 불필요한 재렌더를 막는다.
  if (pinType === 'ALL' && statuses.length === 0 && categories.length === 0) return spots

  return spots.flatMap((spot) => {
    if (pinType !== 'ALL' && spot.type !== pinType) return []

    // 꽃 없는 핀(blooms: [])은 핀 유형만 고르면 남아야 하므로 꽃 조건이 있을 때만 좁힌다.
    const narrowed =
      categories.length > 0 || statuses.length > 0
        ? narrowFlowers(spot, categories, statuses)
        : spot
    return narrowed ? [narrowed] : []
  })
}

// 응답 배열별로 최근 4개 조합의 결과를 보존한다. 같은 배열이면 Supercluster 인덱스도 재사용된다.
const recent = new WeakMap<MapSpot[], Map<string, MapSpot[]>>()
export function cachedFilterMapSpots(spots: MapSpot[], filter: MapSpotFilter) {
  const { pinType, statuses, categories, landmarks } = filter
  if (landmarks.length > 0 && categories.length === 0) return NO_SPOTS
  if (pinType === 'ALL' && !statuses.length && !categories.length) return spots
  const key = JSON.stringify([pinType, [...statuses].sort(), [...categories].sort()])
  let cache = recent.get(spots)
  if (!cache) {
    cache = new Map()
    recent.set(spots, cache)
  }
  const result = cache.get(key) ?? filterMapSpots(spots, filter)
  cache.delete(key)
  cache.set(key, result)
  if (cache.size > 4) cache.delete(cache.keys().next().value!)
  return result
}

type LandmarkFilter = Pick<FilterValues, 'categories' | 'landmarks'> & { pinType: PinTypeFilter }

const isLandmark = (iconKey: string): iconKey is LandmarkKey =>
  WINTER_LANDMARKS.some(({ value }) => value === iconKey)

/**
 * 지도에 그릴 홍보 핀. 트리·일출은 동네 탭이거나 꽃만 골랐으면 숨기고, 겨울 명소를 골랐으면 고른 것만 남긴다.
 * 그 밖의 홍보 핀(북항 상어)은 필터와 무관하게 늘 보인다.
 */
export function filterPromotionalPins(
  pins: PromotionalMapPinResponse[],
  { pinType, categories, landmarks }: LandmarkFilter
): PromotionalMapPinResponse[] {
  if (pinType !== 'LOCAL' && categories.length === 0 && landmarks.length === 0) return pins
  return pins.filter(
    ({ iconKey }) => !isLandmark(iconKey) || (pinType !== 'LOCAL' && landmarks.includes(iconKey))
  )
}

/** 필터 결과로 세는 겨울 명소 핀. 고르지 않았으면 지도에 보여도 결과로 세지 않는다. */
export function selectedLandmarkPins(
  pins: PromotionalMapPinResponse[],
  { pinType, landmarks }: Omit<LandmarkFilter, 'categories'>
): { lat: number; lng: number }[] {
  if (pinType === 'LOCAL' || landmarks.length === 0) return []
  return pins
    .filter(({ iconKey }) => isLandmark(iconKey) && landmarks.includes(iconKey))
    .map(({ latitude, longitude }) => ({ lat: latitude, lng: longitude }))
}

/** 지금 핀이 내려온 겨울 명소. 서버는 시즌이 끝난 트리·일출을 내려주지 않는다. */
export function availableLandmarks(pins: PromotionalMapPinResponse[]): LandmarkKey[] {
  return WINTER_LANDMARKS.map(({ value }) => value).filter((value) =>
    pins.some(({ iconKey }) => iconKey === value)
  )
}

/**
 * 화면 안에 필터 결과가 하나도 없을 때 지도에 띄울 안내.
 * nearest: 다른 곳에는 있어 가까운 곳으로 보내 줄 수 있다 / local: 동네 탭이 비었다 / null: 안내 없음
 */
export function emptyMapNotice(
  applied: FilterValues,
  pinType: PinTypeFilter,
  totalCount: number
): 'nearest' | 'local' | null {
  if (hasPinFilter(applied) && totalCount > 0) return 'nearest'
  return pinType === 'LOCAL' ? 'local' : null
}

/** 기준 좌표에서 가장 가까운 지점. 위도에 따라 좁아지는 경도 간격을 보정해 비교한다. */
export function findNearest<T extends { lat: number; lng: number }>(
  points: T[],
  from: { lat: number; lng: number }
): T | undefined {
  const lngScale = Math.cos((from.lat * Math.PI) / 180)
  let nearest: T | undefined
  let min = Infinity
  for (const point of points) {
    const distance = Math.hypot(point.lat - from.lat, (point.lng - from.lng) * lngScale)
    if (distance < min) {
      min = distance
      nearest = point
    }
  }
  return nearest
}
