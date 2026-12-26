import { describe, it, expect } from 'vitest'
import {
  formatFestivalBannerPeriod,
  formatFestivalChipPeriod,
  getFestivalStatusChip,
} from './festivalStatus'

// 오늘 = 2026-11-30 (KST 정오)
const NOW = Date.UTC(2026, 10, 30, 3)

describe('lib/utils/festivalStatus', () => {
  describe('getFestivalStatusChip', () => {
    it('시작 전이면 D-n', () => {
      expect(getFestivalStatusChip('2026-12-06', '2026-12-31', NOW)).toEqual({
        label: 'D-6',
        tone: 'upcoming',
      })
    })

    it('진행 중이고 종료까지 8일 이상이면 진행중', () => {
      expect(getFestivalStatusChip('2026-11-30', '2026-12-08', NOW)).toEqual({
        label: '진행중',
        tone: 'ongoing',
      })
    })

    it('종료 7일 전부터는 종료 D-n, 당일은 오늘 마지막', () => {
      expect(getFestivalStatusChip('2026-11-01', '2026-12-07', NOW)).toEqual({
        label: '종료 D-7',
        tone: 'endingSoon',
      })
      expect(getFestivalStatusChip('2026-11-01', '2026-11-30', NOW)).toEqual({
        label: '오늘 마지막',
        tone: 'endingSoon',
      })
    })

    it('시작 전이어도 마무리 직전 범위면 마무리 직전이 우선', () => {
      expect(getFestivalStatusChip('2026-12-02', '2026-12-05', NOW)).toEqual({
        label: '종료 D-5',
        tone: 'endingSoon',
      })
    })

    it('종료일이 지나면 종료', () => {
      expect(getFestivalStatusChip('2026-11-01', '2026-11-29', NOW)).toEqual({
        label: '종료',
        tone: 'ended',
      })
    })

    it('종료일이 없으면 시작일을 종료일로 본다', () => {
      expect(getFestivalStatusChip('2026-11-30', null, NOW)?.label).toBe('오늘 마지막')
    })

    it('KST 자정 직후는 이미 다음 날로 계산한다', () => {
      const kstMidnight = Date.UTC(2026, 10, 29, 15) // KST 11-30 00:00
      expect(getFestivalStatusChip('2026-11-29', '2026-11-29', kstMidnight)?.label).toBe('종료')
    })

    it('시작일이 없거나 형식이 깨지면 null', () => {
      expect(getFestivalStatusChip(null, '2026-12-01', NOW)).toBeNull()
      expect(getFestivalStatusChip('invalid', null, NOW)).toBeNull()
    })
  })

  describe('formatFestivalBannerPeriod', () => {
    it("'M.D–M.D' 형식, 하루짜리는 날짜 하나", () => {
      expect(formatFestivalBannerPeriod('2026-10-30', '2026-11-08')).toBe('10.30–11.8')
      expect(formatFestivalBannerPeriod('2026-12-24', '2026-12-24')).toBe('12.24')
    })
  })

  describe('formatFestivalChipPeriod', () => {
    it("'M.D ~ M.D' 형식, 종료일이 없으면 시작일만", () => {
      expect(formatFestivalChipPeriod('2026-10-30', '2026-11-08')).toBe('10.30 ~ 11.8')
      expect(formatFestivalChipPeriod('2026-10-30')).toBe('10.30')
    })
  })
})
