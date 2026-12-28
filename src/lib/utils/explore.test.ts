import { describe, it, expect } from 'vitest'
import { toExploreSection } from './explore'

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
})
