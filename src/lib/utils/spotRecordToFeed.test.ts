import { describe, expect, it } from 'vitest'
import type {
  PhotoEntry,
  SpotRecordSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { toFeedCardProps, toMyRecordThumb } from '@/lib/utils/spotRecordToFeed'

const PLACEHOLDER = '/images/explore.png'

function photo(url: string, sortOrder: number): PhotoEntry {
  return { objectKey: `key-${sortOrder}`, url, sortOrder, variants: {} }
}

function summary(overrides: Partial<SpotRecordSummaryResponse> = {}): SpotRecordSummaryResponse {
  return {
    id: 1,
    spotId: 10,
    spotName: '남산',
    user: { id: 100, nickname: '피크다' },
    plants: [],
    photos: [],
    status: 'PUBLISHED',
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
    reactions: { items: [], hasMore: false },
    ...overrides,
  }
}

it('record photo variants select medium for feed and thumbnail for grid', () => {
  const cover = {
    ...photo('main.jpg', 0),
    variants: { thumbnail: 'thumbnail.jpg', medium: 'medium.jpg', main: 'main.jpg' },
  }
  const record = summary({ coverPhoto: cover, photos: [cover] })

  expect(toFeedCardProps(record).images).toEqual(['medium.jpg'])
  expect(toMyRecordThumb(record).image).toBe('thumbnail.jpg')
})
describe('toFeedCardProps 의 images', () => {
  // 백엔드가 photos 를 배포하기 전후 모두 동작해야 한다.
  it('photos 가 없는 기존 응답은 대표 사진 한 장을 쓴다', () => {
    const props = toFeedCardProps(summary({ coverPhoto: photo('cover.jpg', 0) }))

    expect(props.images).toEqual(['cover.jpg'])
  })

  it('photos 가 오면 전부 사용한다', () => {
    const props = toFeedCardProps({
      ...summary({ coverPhoto: photo('a.jpg', 0) }),
      photos: [photo('a.jpg', 0), photo('b.jpg', 1), photo('c.jpg', 2)],
    })

    expect(props.images).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
  })

  it('사진이 아예 없으면 placeholder 를 쓴다', () => {
    expect(toFeedCardProps(summary()).images).toEqual([PLACEHOLDER])
    expect(toFeedCardProps({ ...summary(), photos: [] }).images).toEqual([PLACEHOLDER])
  })
})

describe('toFeedCardProps 의 상태 뱃지', () => {
  it('상태가 있으면 이름을 쓰고, 없으면 뱃지를 비운다', () => {
    expect(toFeedCardProps(summary({ bloomStage: 'PEAK' })).statusLabel).toBe('절정')
    expect(toFeedCardProps(summary({ bloomStage: null })).statusLabel).toBeNull()
    expect(toFeedCardProps(summary()).statusLabel).toBeNull()
  })
})
