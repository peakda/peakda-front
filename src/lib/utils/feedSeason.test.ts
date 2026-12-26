import { describe, it, expect } from 'vitest'
import { isSeasonEnded, parseDismissedSeasons } from './feedSeason'

describe('utils/feedSeason', () => {
  describe('isSeasonEnded', () => {
    it('종료일 당일까지는 시즌 중이고, 다음 날부터 끝난 것으로 본다', () => {
      expect(isSeasonEnded('2026-11-15', new Date(2026, 10, 15, 23, 59))).toBe(false)
      expect(isSeasonEnded('2026-11-15', new Date(2026, 10, 16, 0, 0))).toBe(true)
    })
    it('해를 넘기는 시즌(동백 12월~3월)도 종료일만 본다', () => {
      expect(isSeasonEnded('2027-03-15', new Date(2026, 11, 7))).toBe(false)
      expect(isSeasonEnded('2027-03-15', new Date(2027, 2, 16))).toBe(true)
    })
    it('기간이 없는 꽃(null)은 끝나지 않는다', () => {
      expect(isSeasonEnded(null, new Date(2026, 11, 7))).toBe(false)
      expect(isSeasonEnded(undefined, new Date(2026, 11, 7))).toBe(false)
    })
  })

  describe('parseDismissedSeasons', () => {
    it('꽃별로 닫은 시즌 시작일을 읽는다', () => {
      expect(parseDismissedSeasons('{"CHERRY":"2027-03-25"}')).toEqual({ CHERRY: '2027-03-25' })
    })
    it('없거나 손상된 값이면 빈 객체', () => {
      expect(parseDismissedSeasons(null)).toEqual({})
      expect(parseDismissedSeasons('{')).toEqual({})
      expect(parseDismissedSeasons('["CHERRY"]')).toEqual({})
    })
    it('문자열이 아닌 값은 버린다', () => {
      expect(parseDismissedSeasons('{"CHERRY":"2027-03-25","MAPLE":1}')).toEqual({
        CHERRY: '2027-03-25',
      })
    })
  })
})
