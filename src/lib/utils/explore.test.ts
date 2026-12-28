import { describe, it, expect } from 'vitest'
import {
  splitExploreCurations,
  toExploreSection,
  toFestivalStatus,
  toFestivalDateRange,
  toFestivalDescription,
} from './explore'
import type {
  CurationCardResponse,
  ExploreFestivalItem,
} from '@/api/facades/generated/peakdaApi.schemas'

// 판정에 필요한 필드만 값을 바꿔가며 채우고 나머지는 고정 기본값으로 둔다.
const festival = (overrides: Partial<ExploreFestivalItem>): ExploreFestivalItem => ({
  festivalId: 1,
  name: '테스트 축제',
  venue: '테스트 공원',
  startsOn: '2026-04-01',
  isDateConfirmed: true,
  theme: 'FLOWER',
  category: 'CHERRY',
  displayName: '벚꽃',
  phase: 'ONGOING',
  ...overrides,
})

describe('lib/utils/explore', () => {
  describe('toExploreSection', () => {
    it('NEXT_WEEK 만 그대로 두고 나머지는 PEAK_NOW 로 폴백한다', () => {
      expect(toExploreSection('NEXT_WEEK')).toBe('NEXT_WEEK')
      expect(toExploreSection('PEAK_NOW')).toBe('PEAK_NOW')
      expect(toExploreSection(undefined)).toBe('PEAK_NOW')
      expect(toExploreSection('UNKNOWN')).toBe('PEAK_NOW')
      // ?section=a&section=b 처럼 여러 번 오면 배열이다
      expect(toExploreSection(['NEXT_WEEK', 'PEAK_NOW'])).toBe('PEAK_NOW')
    })
  })

  // 날짜로 직접 판정하면 취소·연기를 표현할 수 없고 서버와 기준이 갈린다.
  describe('toFestivalStatus', () => {
    it('서버 phase 를 그대로 배지로 옮긴다', () => {
      expect(toFestivalStatus(festival({ phase: 'UPCOMING' }))).toEqual({
        label: '예정',
        variant: 'starting',
      })
      expect(toFestivalStatus(festival({ phase: 'ONGOING' }))).toEqual({
        label: '진행중',
        variant: 'green',
      })
      expect(toFestivalStatus(festival({ phase: 'ENDING_SOON' }))).toEqual({
        label: '곧 종료',
        variant: 'starting',
      })
      expect(toFestivalStatus(festival({ phase: 'ENDED' }))).toEqual({
        label: '종료',
        variant: 'late',
      })
    })

    // 시작일이 지났어도 서버가 예정이라고 하면 예정이다(연기 등).
    it('날짜가 아니라 phase 만 본다', () => {
      const item = festival({ startsOn: '2020-01-01', endsOn: '2020-01-02', phase: 'ONGOING' })
      expect(toFestivalStatus(item).label).toBe('진행중')
    })
  })

  describe('toFestivalDateRange', () => {
    it('종료일이 있으면 기간으로 보여준다', () => {
      expect(toFestivalDateRange(festival({ startsOn: '2026-04-01', endsOn: '2026-04-10' }))).toBe(
        '4.1~4.10'
      )
    })

    it('종료일이 없으면 시작일만 보여준다', () => {
      expect(toFestivalDateRange(festival({ startsOn: '2026-04-01' }))).toBe('4.1')
    })
  })

  describe('toFestivalDescription', () => {
    it('지역과 남은 일수를 함께 보여준다', () => {
      expect(toFestivalDescription(festival({ region: '경남 창원', endsInDays: 5 }))).toBe(
        '경남 창원 · 종료 D-5'
      )
    })

    // 종료일이 없으면 D 라벨을 붙이지 않는다.
    it('남은 일수가 없으면 지역만 보여준다', () => {
      expect(toFestivalDescription(festival({ region: '경남 창원' }))).toBe('경남 창원')
    })
  })

  describe('splitExploreCurations', () => {
    const curation = (
      id: number,
      weekStartDate: string,
      weekEndDate: string
    ): CurationCardResponse => ({
      id,
      weekLabel: '',
      weekStartDate,
      weekEndDate,
      title: `큐레이션 ${id}`,
    })
    // 서버는 최신순으로 준다
    const list = [
      curation(7, '2026-11-01', '2026-11-30'),
      curation(6, '2026-09-24', '2026-09-27'),
      curation(5, '2026-09-19', '2026-09-25'),
      curation(4, '2026-09-12', '2026-09-18'),
      curation(3, '2026-09-05', '2026-09-11'),
      curation(2, '2026-08-29', '2026-09-04'),
    ]

    it('노출 기간 안이면 가볼 곳, 나머지 최신 1개는 계절 이야기, 그 다음 4개는 알고 가면', () => {
      const { weeklyPick, story, more } = splitExploreCurations(list, '2026-11-30')
      expect(weeklyPick?.id).toBe(7)
      expect(story?.id).toBe(6)
      expect(more.map((c) => c.id)).toEqual([5, 4, 3, 2])
    })

    it('노출 기간 안인 게 없으면 가볼 곳은 없고 최신부터 계절 이야기로 쓴다', () => {
      const { weeklyPick, story, more } = splitExploreCurations(list, '2026-12-06')
      expect(weeklyPick).toBeNull()
      expect(story?.id).toBe(7)
      expect(more.map((c) => c.id)).toEqual([6, 5, 4, 3])
    })
  })
})
