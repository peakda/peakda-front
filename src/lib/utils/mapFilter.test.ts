import { describe, it, expect } from 'vitest'
import {
  availableLandmarks,
  cachedFilterMapSpots,
  emptyMapNotice,
  filterMapSpots,
  filterPromotionalPins,
  findNearest,
  selectedLandmarkPins,
} from './mapFilter'
import type { MapSpot } from '@/lib/utils/mapCluster'
import type {
  BloomMapPinType,
  BloomSlotCategory,
  BloomSlotStatus,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { FilterValues, PinTypeFilter } from '@/stores/useFilterStore'
import type { LandmarkKey } from '@/constants/flower'
import { CATEGORY_ICON, toMaxStage } from '@/constants/map'

// 실제 핀과 같은 모양으로 만든다 — flowers·statuses·categories 는 꽃 순서가 같은 병렬 배열이고
// maxStage 는 statuses 에서 파생된다. 꽃 좁히기 테스트가 이 정렬에 기댄다.
const spot = (
  title: string,
  type: BloomMapPinType,
  statuses: BloomSlotStatus[],
  categories: BloomSlotCategory[] = ['CHERRY']
): MapSpot => ({
  lat: 37.5,
  lng: 127,
  flowers: categories.map((category) => ({ src: CATEGORY_ICON[category], alt: category })),
  maxStage: toMaxStage(statuses),
  title,
  type,
  statuses,
  categories,
})

// 조건을 안 넘긴 항목은 "거르지 않음" 으로 채운다.
const filter = (over: {
  pinType?: PinTypeFilter
  statuses?: BloomSlotStatus[]
  categories?: BloomSlotCategory[]
  landmarks?: LandmarkKey[]
}) => ({
  pinType: 'ALL' as PinTypeFilter,
  statuses: [],
  categories: [],
  landmarks: [],
  ...over,
})

const attractionPeak = spot('명소-절정', 'ATTRACTION', ['PEAK'])
const localStarted = spot('동네-개화시작', 'LOCAL', ['STARTED'])
const localMulti = spot('동네-복수', 'LOCAL', ['PREPARING', 'PEAK'], ['CHERRY', 'MAPLE'])
const attractionEnded = spot('명소-종료', 'ATTRACTION', ['ENDED'], ['LOTUS'])

const ALL_SPOTS = [attractionPeak, localStarted, localMulti, attractionEnded]

describe('lib/utils/mapFilter', () => {
  it('거를 조건이 없으면 원본 그대로', () => {
    expect(filterMapSpots(ALL_SPOTS, filter({}))).toEqual(ALL_SPOTS)
  })

  it('pinType LOCAL 이면 동네형 핀만 남는다', () => {
    expect(filterMapSpots(ALL_SPOTS, filter({ pinType: 'LOCAL' }))).toEqual([
      localStarted,
      localMulti,
    ])
  })

  it('pinType ATTRACTION 이면 명소형 핀만 남는다', () => {
    expect(filterMapSpots(ALL_SPOTS, filter({ pinType: 'ATTRACTION' }))).toEqual([
      attractionPeak,
      attractionEnded,
    ])
  })

  // 핀 하나에 꽃이 여러 개일 수 있으므로 "하나라도 해당" 이면 남긴다.
  it('statuses 는 핀의 꽃 중 하나라도 해당하면 통과', () => {
    expect(filterMapSpots(ALL_SPOTS, filter({ statuses: ['PEAK'] })).map((s) => s.title)).toEqual([
      '명소-절정',
      '동네-복수',
    ])
  })

  it('statuses 가 복수면 OR 조건', () => {
    expect(filterMapSpots(ALL_SPOTS, filter({ statuses: ['STARTED', 'ENDED'] }))).toEqual([
      localStarted,
      attractionEnded,
    ])
  })

  // 서버 status 필터도 핀의 꽃(blooms)까지 그 상태로 거른다. 지도는 status 를 서버로 보내지 않으므로 여기서 같게 만든다.
  it('핀에 꽃이 여러 개면 고른 상태인 꽃만 남기고 핀 색도 다시 계산한다', () => {
    const [narrowed] = filterMapSpots([localMulti], filter({ statuses: ['PREPARING'] }))

    expect(narrowed.categories).toEqual(['CHERRY'])
    expect(narrowed.statuses).toEqual(['PREPARING'])
    expect(narrowed.flowers).toEqual([{ src: CATEGORY_ICON.CHERRY, alt: 'CHERRY' }])
    expect(narrowed.maxStage).toBe('Early')
  })

  it('꽃이 전부 고른 상태면 같은 객체를 그대로 돌려준다', () => {
    const [same] = filterMapSpots([localMulti], filter({ statuses: ['PREPARING', 'PEAK'] }))
    expect(same).toBe(localMulti)
  })

  // 서버 category 파라미터는 값 하나만 받는다. 복수 선택은 여기서 거른다.
  describe('categories (꽃 종류 복수 선택)', () => {
    it('선택한 꽃을 가진 핀만 남는다', () => {
      expect(filterMapSpots(ALL_SPOTS, filter({ categories: ['LOTUS'] }))).toEqual([
        attractionEnded,
      ])
    })

    it('복수 선택은 OR 조건', () => {
      expect(
        filterMapSpots(ALL_SPOTS, filter({ categories: ['LOTUS', 'MAPLE'] })).map((s) => s.title)
      ).toEqual(['동네-복수', '명소-종료'])
    })

    it('빈 배열이면 꽃으로 거르지 않는다', () => {
      expect(filterMapSpots(ALL_SPOTS, filter({ categories: [] }))).toEqual(ALL_SPOTS)
    })

    // 핀을 통과시키기만 하면 벚꽃으로 걸러도 같은 핀의 단풍 아이콘이 그대로 뜨고
    // 핀 색도 단풍(Peak) 기준으로 남는다. 고른 꽃만 남기고 색도 다시 계산해야 한다.
    it('핀에 꽃이 여러 개면 고른 꽃만 남기고 핀 색도 다시 계산한다', () => {
      const [narrowed] = filterMapSpots([localMulti], filter({ categories: ['CHERRY'] }))

      expect(narrowed.categories).toEqual(['CHERRY'])
      expect(narrowed.statuses).toEqual(['PREPARING'])
      expect(narrowed.flowers).toEqual([{ src: CATEGORY_ICON.CHERRY, alt: 'CHERRY' }])
      // 좁히기 전에는 단풍(PEAK) 때문에 Peak 였다.
      expect(narrowed.maxStage).toBe('Early')
      expect(localMulti.maxStage).toBe('Peak')
    })

    it('꽃이 전부 남으면 같은 객체를 그대로 돌려준다', () => {
      const [same] = filterMapSpots([localMulti], filter({ categories: ['CHERRY', 'MAPLE'] }))
      expect(same).toBe(localMulti)
    })
  })

  it('세 조건을 동시에 적용한다', () => {
    const result = filterMapSpots(
      ALL_SPOTS,
      filter({ pinType: 'LOCAL', statuses: ['PEAK'], categories: ['MAPLE'] })
    )

    expect(result.map((s) => s.title)).toEqual(['동네-복수'])
    expect(result[0].categories).toEqual(['MAPLE'])
  })

  // 꽃과 상태를 같이 걸면 "고른 꽃이 그 상태인 핀" 이어야 한다.
  // 좁히기 전 기준으로 보면 벚꽃은 개화 전인데 단풍이 절정이라는 이유로 통과해 버린다.
  it('꽃을 좁힌 뒤 상태를 보므로 다른 꽃의 상태로는 통과하지 않는다', () => {
    expect(
      filterMapSpots([localMulti], filter({ statuses: ['PEAK'], categories: ['CHERRY'] }))
    ).toEqual([])
  })

  // 개화 조건을 못 넘긴 동네 스팟은 blooms: [] 로 온다. 핀 유형만 고르면 보이고,
  // 시기·꽃 종류를 고르면 해당할 꽃이 없으니 빠진다.
  describe('꽃 없는 핀(blooms: [])', () => {
    const localNoBloom = spot('동네-꽃없음', 'LOCAL', [], [])

    it('핀 유형만 고르면 남는다', () => {
      expect(filterMapSpots([localNoBloom], filter({ pinType: 'LOCAL' }))).toEqual([localNoBloom])
    })

    it('시기를 고르면 빠진다', () => {
      expect(filterMapSpots([localNoBloom], filter({ statuses: ['PEAK'] }))).toEqual([])
    })

    it('꽃 종류를 고르면 빠진다', () => {
      expect(filterMapSpots([localNoBloom], filter({ categories: ['CHERRY'] }))).toEqual([])
    })
  })

  it('빈 배열을 넣으면 빈 배열', () => {
    expect(filterMapSpots([], filter({ pinType: 'LOCAL' }))).toEqual([])
  })

  it('조건에 맞는 핀이 없으면 빈 배열', () => {
    expect(
      filterMapSpots(ALL_SPOTS, filter({ pinType: 'ATTRACTION', statuses: ['STARTED'] }))
    ).toEqual([])
  })
})

it('같은 응답과 필터 조합에서만 지도 인덱스를 재사용한다', () => {
  const input = [...ALL_SPOTS]
  const f = filter({ categories: ['CHERRY', 'MAPLE'] })
  const first = cachedFilterMapSpots(input, f)
  expect(cachedFilterMapSpots(input, filter({ categories: ['MAPLE', 'CHERRY'] }))).toBe(first)
  expect(cachedFilterMapSpots([...input], f)).not.toBe(first)
  expect(cachedFilterMapSpots(input, filter({}))).toBe(input)
  for (const category of ['LOTUS', 'PLUM', 'CHERRY', 'MAPLE'] as const)
    cachedFilterMapSpots(input, filter({ categories: [category] }))
  expect(cachedFilterMapSpots(input, f)).not.toBe(first)
})

// 트리·일출은 꽃 핀이 아니라 홍보 핀이라 꽃 필터를 타지 않았다(QA: 동백꽃만 골라도 지도를 덮음).
describe('겨울 명소', () => {
  const pin = (iconKey: string, latitude = 37.5) => ({
    id: iconKey,
    name: iconKey,
    latitude,
    longitude: 127,
    iconKey,
    linkUrl: '/',
  })
  const PINS = [pin('SHARK'), pin('TREE'), pin('SUNRISE')]
  const shown = (over: Parameters<typeof filter>[0]) =>
    filterPromotionalPins(PINS, filter(over)).map(({ iconKey }) => iconKey)

  it('조건이 없거나 명소 탭이면 그대로 보인다', () => {
    expect(filterPromotionalPins(PINS, filter({}))).toBe(PINS)
    expect(shown({ pinType: 'ATTRACTION' })).toEqual(['SHARK', 'TREE', 'SUNRISE'])
  })

  it('꽃만 고르거나 동네 탭이면 트리·일출을 숨긴다', () => {
    expect(shown({ categories: ['CAMELLIA'] })).toEqual(['SHARK'])
    expect(shown({ pinType: 'LOCAL' })).toEqual(['SHARK'])
    expect(shown({ pinType: 'LOCAL', landmarks: ['TREE'] })).toEqual(['SHARK'])
  })

  it('고른 겨울 명소만 남고, 꽃과 함께 고르면 둘 다 남는다', () => {
    expect(shown({ landmarks: ['TREE'] })).toEqual(['SHARK', 'TREE'])
    expect(shown({ landmarks: ['SUNRISE'], categories: ['CAMELLIA'] })).toEqual([
      'SHARK',
      'SUNRISE',
    ])
    expect(filterMapSpots(ALL_SPOTS, filter({ landmarks: ['TREE'] }))).toEqual([])
    expect(
      filterMapSpots(ALL_SPOTS, filter({ landmarks: ['TREE'], categories: ['LOTUS'] }))
    ).toEqual([attractionEnded])
  })

  it('겨울 명소만 골랐을 때 꽃 핀은 늘 같은 빈 배열이다', () => {
    const only = filter({ landmarks: ['TREE'] })
    expect(cachedFilterMapSpots(ALL_SPOTS, only)).toBe(cachedFilterMapSpots([], only))
  })

  it('결과 수에는 고른 겨울 명소만 센다', () => {
    expect(selectedLandmarkPins(PINS, filter({}))).toEqual([])
    expect(selectedLandmarkPins(PINS, filter({ landmarks: ['TREE'] }))).toEqual([
      { lat: 37.5, lng: 127 },
    ])
    expect(selectedLandmarkPins(PINS, filter({ pinType: 'LOCAL', landmarks: ['TREE'] }))).toEqual(
      []
    )
  })

  it('핀이 내려오지 않는(시즌이 끝난) 항목은 뺀다', () => {
    expect(availableLandmarks(PINS)).toEqual(['TREE', 'SUNRISE'])
    expect(availableLandmarks([pin('SHARK'), pin('SUNRISE')])).toEqual(['SUNRISE'])
    expect(availableLandmarks([])).toEqual([])
  })
})

describe('emptyMapNotice', () => {
  const none: FilterValues = { region: null, timing: null, categories: [], landmarks: [] }
  const camellia: FilterValues = { ...none, categories: ['CAMELLIA'] }

  it('꽃·시기·겨울 명소 결과가 다른 곳에 있으면 가까운 곳을 안내한다', () => {
    expect(emptyMapNotice(camellia, 'ALL', 21)).toBe('nearest')
    expect(emptyMapNotice({ ...none, timing: 'PEAK_NOW' }, 'ALL', 21)).toBe('nearest')
    expect(emptyMapNotice({ ...none, landmarks: ['TREE'] }, 'ATTRACTION', 23)).toBe('nearest')
    expect(emptyMapNotice(camellia, 'LOCAL', 3)).toBe('nearest')
  })

  it('동네 탭이 비면 동네 안내를, 그 밖에는 아무것도 띄우지 않는다', () => {
    expect(emptyMapNotice(none, 'LOCAL', 0)).toBe('local')
    expect(emptyMapNotice(none, 'LOCAL', 5)).toBe('local')
    expect(emptyMapNotice(camellia, 'ALL', 0)).toBeNull()
    expect(emptyMapNotice(none, 'ALL', 659)).toBeNull()
    expect(emptyMapNotice({ ...none, region: 'JEJU' }, 'ALL', 30)).toBeNull()
  })
})

describe('findNearest', () => {
  it('경도 1도가 위도 1도보다 짧은 것을 반영한다', () => {
    const east = { lat: 37, lng: 128.1 }
    const south = { lat: 36, lng: 127 }
    expect(findNearest([south, east], { lat: 37, lng: 127 })).toBe(east)
    expect(findNearest([], { lat: 37, lng: 127 })).toBeUndefined()
  })
})
