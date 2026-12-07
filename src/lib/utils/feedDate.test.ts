import { describe, it, expect } from 'vitest'
import { formatPostedAt, formatVisitDate } from '@/lib/utils/feedDate'

// 로컬 시각으로 만든다 — 함수가 로컬 날짜 기준이라 CI 시간대와 무관하게 같은 결과가 나와야 한다.
const NOW = new Date(2026, 11, 6, 15, 0, 0)
const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString()

describe('formatPostedAt', () => {
  it('1분 미만은 방금 전', () => {
    expect(formatPostedAt(new Date(NOW.getTime() - 30_000).toISOString(), NOW)).toBe('방금 전')
    expect(formatPostedAt(at(2026, 12, 6, 14, 59), NOW)).toBe('1분 전')
  })
  it('1시간 미만은 N분 전, 24시간 미만은 N시간 전', () => {
    expect(formatPostedAt(at(2026, 12, 6, 14, 15), NOW)).toBe('45분 전')
    expect(formatPostedAt(at(2026, 12, 6, 13, 0), NOW)).toBe('2시간 전')
    expect(formatPostedAt(at(2026, 12, 5, 16, 0), NOW)).toBe('23시간 전')
  })
  it('7일 미만은 N일 전', () => {
    expect(formatPostedAt(at(2026, 12, 5, 15, 0), NOW)).toBe('1일 전')
    expect(formatPostedAt(at(2026, 11, 30, 15, 0), NOW)).toBe('6일 전')
  })
  it('7일 이상 올해는 M월 D일', () => {
    expect(formatPostedAt(at(2026, 11, 29, 15, 0), NOW)).toBe('11월 29일')
    expect(formatPostedAt(at(2026, 1, 3), NOW)).toBe('1월 3일')
  })
  it('작년은 작년 M월, 그 전은 YYYY년 M월', () => {
    expect(formatPostedAt(at(2025, 12, 20), NOW)).toBe('작년 12월')
    expect(formatPostedAt(at(2024, 4, 2), NOW)).toBe('2024년 4월')
  })
})

describe('formatVisitDate', () => {
  it('당일은 오늘 방문', () => {
    expect(formatVisitDate('2026-12-06', NOW)).toBe('오늘 방문')
  })
  it('7일 이내는 n일 전 방문', () => {
    expect(formatVisitDate('2026-12-05', NOW)).toBe('1일 전 방문')
    expect(formatVisitDate('2026-11-29', NOW)).toBe('7일 전 방문')
  })
  it('8일 이상 올해는 MM.DD 방문', () => {
    expect(formatVisitDate('2026-11-28', NOW)).toBe('11.28 방문')
    expect(formatVisitDate('2026-03-08', NOW)).toBe('03.08 방문')
  })
  it('지난해 이전은 YY.MM.DD 방문', () => {
    expect(formatVisitDate('2025-12-31', NOW)).toBe('25.12.31 방문')
    expect(formatVisitDate('2019-04-05', NOW)).toBe('19.04.05 방문')
  })
  it('일시(ISO)도 로컬 날짜로 본다', () => {
    expect(formatVisitDate(at(2026, 12, 6, 0, 30), NOW)).toBe('오늘 방문')
  })
})
