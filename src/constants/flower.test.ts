import { describe, it, expect } from 'vitest'
import { FEED_FLOWERS, FLOWER_CATEGORIES, findFeedFlower, findFlowerImageByName } from './flower'
import { CATEGORY_ICON } from './map'
import {
  BloomCategory,
  CollectionFlowerResponseFlower,
} from '@/api/facades/generated/peakdaApi.schemas'

// 지도 필터 드로어가 쓰는 목록.
describe('constants/flower', () => {
  it('모든 항목이 API enum 에 있는 값이다', () => {
    const enumValues = Object.values(BloomCategory)
    for (const flower of FLOWER_CATEGORIES) {
      expect(enumValues).toContain(flower.value)
    }
  })

  // 지도에 핀이 있는데 필터에 없어 고를 수 없는 꽃이 생기지 않게 한다.
  it('API enum 의 꽃을 빠짐없이 담는다', () => {
    expect(FLOWER_CATEGORIES.map((f) => f.value).sort()).toEqual(
      Object.values(BloomCategory).sort()
    )
  })

  it('핑크뮬리는 가을, 동백꽃은 겨울이다', () => {
    const seasonOf = (value: string) => FLOWER_CATEGORIES.find((f) => f.value === value)?.season
    expect(seasonOf('PINK_MUHLY')).toBe('FALL')
    expect(seasonOf('CAMELLIA')).toBe('WINTER')
  })

  it('value 와 label 에 중복이 없다', () => {
    const values = FLOWER_CATEGORIES.map((f) => f.value)
    const labels = FLOWER_CATEGORIES.map((f) => f.label)
    expect(new Set(values).size).toBe(values.length)
    expect(new Set(labels).size).toBe(labels.length)
  })

  // 필터 드로어가 억새·국화에 엉뚱하게 cherry-blossom.svg 를 쓰고 있었다. 지도 아이콘과 강제로 일치시킨다.
  it('아이콘이 지도 CATEGORY_ICON 과 일치한다', () => {
    for (const flower of FLOWER_CATEGORIES) {
      expect(flower.image).toBe(CATEGORY_ICON[flower.value])
    }
  })

  // enum 이름만 보면 _KR 이 철쭉처럼 읽혀 실제로 반대로 매핑돼 있었다(서버 displayName 기준이 정답).
  it('AZALEA_KR 이 진달래, AZALEA 가 철쭉이다', () => {
    const labelOf = (value: string) => FLOWER_CATEGORIES.find((f) => f.value === value)?.label
    expect(labelOf('AZALEA_KR')).toBe('진달래')
    expect(labelOf('AZALEA')).toBe('철쭉')
  })

  // Figma 지도 필터의 15종.
  it('필터에 노출할 라벨 목록', () => {
    expect(FLOWER_CATEGORIES.map((f) => f.label).sort()).toEqual(
      [
        '동백꽃',
        '매화',
        '개나리',
        '벚꽃',
        '진달래',
        '철쭉',
        '유채꽃',
        '해바라기',
        '수국',
        '연꽃',
        '코스모스',
        '국화',
        '단풍',
        '억새',
        '핑크뮬리',
      ].sort()
    )
  })
})

describe('findFlowerImageByName', () => {
  it('필터 라벨과 같은 이름이면 그 꽃 사진을 준다', () => {
    expect(findFlowerImageByName('벚꽃')).toBe(CATEGORY_ICON.CHERRY)
    expect(findFlowerImageByName('억새')).toBe(CATEGORY_ICON.SILVERGRASS)
  })

  it("끝의 '꽃'·'나무'와 공백 차이는 무시한다", () => {
    expect(findFlowerImageByName('동백')).toBe(CATEGORY_ICON.CAMELLIA)
    expect(findFlowerImageByName('유채')).toBe(CATEGORY_ICON.CANOLA)
    expect(findFlowerImageByName('단풍나무')).toBe(CATEGORY_ICON.MAPLE)
    expect(findFlowerImageByName(' 코스모스 ')).toBe(CATEGORY_ICON.COSMOS)
  })

  // 지도에는 없지만 기록으로는 남길 수 있는 식물. 서버 식물 이름은 '트리'다.
  it('피드 필터에만 있는 식물도 전용 사진을 준다', () => {
    expect(findFlowerImageByName('트리')).toBe('/flowers/christmas-tree.webp')
    expect(findFlowerImageByName('튤립')).toBe('/flowers/tulip.webp')
    expect(findFlowerImageByName('은행나무')).toBe('/flowers/ginkgo.webp')
  })

  it('목록에 없는 식물은 undefined', () => {
    expect(findFlowerImageByName('메리골드')).toBeUndefined()
  })
})

// 피드 꽃 필터 시트(SCR-023c). 서버 19종과 종류가 같아야 고른 꽃이 그대로 API 로 나간다.
describe('FEED_FLOWERS', () => {
  it('서버 꽃 키 19종을 빠짐없이 한 번씩 담는다', () => {
    expect(FEED_FLOWERS.map((f) => f.value).sort()).toEqual(
      Object.values(CollectionFlowerResponseFlower).sort()
    )
  })

  it('findFeedFlower 는 키로 찾고, 모르는 값이면 undefined', () => {
    expect(findFeedFlower('MAPLE')?.label).toBe('단풍')
    expect(findFeedFlower('ROSE')).toBeUndefined()
    expect(findFeedFlower(null)).toBeUndefined()
  })
})
