import { describe, expect, it } from 'vitest'
import type {
  FestivalDetailResponse,
  SpotPreviewItem,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { toFestivalId, toNearbyItems, type LandmarkPin } from './nearbyPins'

const spot: MapSpot = {
  lat: 33.36,
  lng: 126.53,
  title: '한라산 백록담',
  spotId: 19285,
  type: 'ATTRACTION',
  flowers: [{ src: '/flowers/maple.webp', alt: '단풍' }],
  maxStage: 'Before',
  statuses: ['BEFORE_SEASON'],
  categories: ['MAPLE'],
}
const sunrise: LandmarkPin = {
  id: 'SUNRISE_26444',
  name: '한라산 백록담 일출',
  iconKey: 'SUNRISE',
  latitude: 33.36,
  longitude: 126.53,
  lat: 33.36,
  lng: 126.53,
  linkUrl: '/festivals/26444',
}
const preview = {
  spotId: 19285,
  name: '한라산 백록담',
  address: '제주 서귀포시',
  photoUrls: ['https://img/1.jpg'],
  badges: [{ category: 'MAPLE', displayName: '단풍', status: 'BEFORE_SEASON' }],
  favorited: true,
  notifyEnabled: false,
} as SpotPreviewItem
const festival = {
  festivalId: 26444,
  roadAddress: '제주 제주시',
  landmark: { photoUrls: [] as string[] },
  editorial: { heroImageUrl: 'https://img/hero.webp' },
} as FestivalDetailResponse

describe('toFestivalId', () => {
  it('축제 상세 링크에서만 id 를 꺼낸다', () => {
    expect(toFestivalId('/festivals/26444')).toBe(26444)
    expect(toFestivalId('https://play.peakda.com/')).toBeNull()
  })
})

describe('toNearbyItems', () => {
  it('일출과 꽃을 누른 순서대로 한 목록에 담는다', () => {
    const items = toNearbyItems([sunrise, spot], [preview], [festival])

    expect(items[0]).toMatchObject({
      title: '한라산 백록담 일출',
      location: '제주 제주시',
      typeLabel: '명소',
      badges: [{ label: '일출', icon: '/flowers/sunrise.webp' }],
      images: ['https://img/hero.webp'],
      landmark: { pinId: 'SUNRISE_26444', href: '/festivals/26444' },
    })
    expect(items[1]).toMatchObject({
      spotId: 19285,
      location: '제주 서귀포시',
      typeLabel: '명소',
      isFavorite: true,
      images: ['https://img/1.jpg'],
    })
    expect(items[1].landmark).toBeUndefined()
  })

  it('상세를 못 받아도 지도에 있는 값으로 채워 빠뜨리지 않는다', () => {
    const items = toNearbyItems([sunrise, { ...spot, type: 'LOCAL' }], [], [])

    expect(items.map(({ title }) => title)).toEqual(['한라산 백록담 일출', '한라산 백록담'])
    expect(items[0].images).toEqual([])
    expect(items[1]).toMatchObject({
      typeLabel: '동네',
      spotId: 19285,
      badges: [{ label: '단풍', icon: '/flowers/maple.webp' }],
    })
  })
})
