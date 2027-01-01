import type {
  FestivalDetailResponse,
  PromotionalMapPinResponse,
  SpotPreviewItem,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { NearbyListItem } from '@/types/types'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { toPinListItems } from '@/lib/utils/spotPreview'
import { WINTER_LANDMARKS, type LandmarkKey } from '@/constants/flower'

/** 겹친 자리 목록에 함께 담는 트리·일출 핀. 링크는 앱 내부 경로(축제 상세)다. */
export type LandmarkPin = PromotionalMapPinResponse & {
  iconKey: LandmarkKey
  lat: number
  lng: number
}

export type NearbyPin = MapSpot | LandmarkPin

export const isLandmarkPin = (pin: NearbyPin): pin is LandmarkPin => 'iconKey' in pin

/** 트리·일출 핀 링크의 축제 id. 축제 상세 링크가 아니면 null */
export function toFestivalId(linkUrl: string): number | null {
  const id = linkUrl.match(/^\/festivals\/(\d+)$/)?.[1]
  return id ? Number(id) : null
}

const TYPE_LABEL: Record<MapSpot['type'], string> = { ATTRACTION: '명소', LOCAL: '동네' }

function toLandmarkItem(pin: LandmarkPin, festival?: FestivalDetailResponse): NearbyListItem {
  const { label, image } = WINTER_LANDMARKS.find(({ value }) => value === pin.iconKey)!
  const photo = festival?.landmark?.photoUrls[0] ?? festival?.editorial?.heroImageUrl
  return {
    type: 'list',
    typeLabel: TYPE_LABEL.ATTRACTION,
    title: pin.name,
    location: festival?.roadAddress ?? '',
    description: '',
    badges: [{ label, icon: image }],
    isFavorite: false,
    images: photo ? [photo] : [],
    landmark: { pinId: pin.id, href: pin.linkUrl },
  }
}

// 프리뷰를 못 받은 꽃 명소는 지도에 이미 있는 값으로 채운다.
function toSpotItem(spot: MapSpot, preview?: SpotPreviewItem): NearbyListItem {
  const typeLabel = TYPE_LABEL[spot.type]
  if (preview) return { ...toPinListItems([preview])[0], typeLabel }
  return {
    type: 'list',
    typeLabel,
    title: spot.title ?? TYPE_LABEL[spot.type],
    location: '',
    description: '',
    badges: spot.flowers.flatMap(({ alt, src }) => (alt ? [{ label: alt, icon: src }] : [])),
    isFavorite: false,
    images: [],
    spotId: spot.spotId,
  }
}

/** '이 근처 N곳' 목록. 상세를 못 받은 핀도 빼지 않아 N 이 겹친 핀 수와 같다. */
export function toNearbyItems(
  pins: NearbyPin[],
  previews: SpotPreviewItem[],
  festivals: FestivalDetailResponse[]
): NearbyListItem[] {
  return pins.map((pin) =>
    isLandmarkPin(pin)
      ? toLandmarkItem(
          pin,
          festivals.find(({ festivalId }) => festivalId === toFestivalId(pin.linkUrl))
        )
      : toSpotItem(
          pin,
          previews.find(({ spotId }) => spotId === pin.spotId)
        )
  )
}
