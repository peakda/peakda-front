import { describe, expect, it } from 'vitest'
import {
  addCalendarDays,
  clampLandmarkDate,
  dawnSkyLabel,
  formatLandmarkTime,
  hasConfirmedLandmarkEnd,
  isCalendarDate,
  kstDate,
  landmarkDateRange,
  landmarkPeriod,
  nearbyHasUnknownEnd,
} from '@/lib/utils/landmark'
import { landmark, sunrise, tree } from '@/test/fixtures/landmark'
import type { NearbyFestivalItem } from '@/api/facades/generated/peakdaApi.schemas'

describe('명소 날짜와 시각', () => {
  it('KST 자정과 연도 경계를 사용한다', () => {
    expect(kstDate(Date.parse('2026-12-31T15:00:00Z'))).toBe('2027-01-01')
    expect(kstDate(Date.parse('2026-12-31T14:59:59Z'))).toBe('2026-12-31')
    expect(addCalendarDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addCalendarDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('일출 시각과 다음 날 소등을 한국 시간으로 표시한다', () => {
    expect(formatLandmarkTime('2026-12-31T22:36:00Z', '2027-01-01')).toBe('07:36')
    expect(formatLandmarkTime('2027-01-01T15:00:00Z', '2027-01-01')).toBe('다음 날 00:00')
    expect(formatLandmarkTime(null, '2027-01-01')).toBeNull()
    expect(formatLandmarkTime('invalid', '2027-01-01')).toBeNull()
  })
  it.each(['2027-02-29', '2026-13-01', '2027-1-01', '2027-01-32', 'invalid'])(
    '잘못된 날짜 %s를 거부한다',
    (date) => {
      expect(isCalendarDate(date)).toBe(false)
    }
  )
  it('윤년의 유효 날짜는 허용한다', () => expect(isCalendarDate('2028-02-29')).toBe(true))
  it('일출은 오늘부터 365일 뒤까지 선택할 수 있다', () => {
    expect(landmarkDateRange(sunrise, '2026-12-25')).toEqual({
      min: '2026-12-25',
      max: '2027-12-25',
    })
  })
  it('트리는 전시 기간과 API 범위의 교집합을 사용한다', () => {
    expect(landmarkDateRange(tree, '2026-12-25')).toEqual({ min: '2026-12-25', max: '2027-01-31' })
    expect(
      landmarkDateRange({ ...tree, startsOn: '2027-01-01', endsOn: null }, '2026-12-25')
    ).toEqual({ min: '2027-01-01', max: '2027-12-25' })
    expect(landmarkDateRange({ ...tree, startsOn: null, endsOn: null }, '2026-12-25')).toEqual({
      min: '2026-12-25',
      max: '2027-12-25',
    })
    expect(landmarkDateRange({ ...tree, endsOn: '2026-12-24' }, '2026-12-25')).toBeNull()
    expect(
      landmarkDateRange({ ...tree, startsOn: '2028-01-01', endsOn: null }, '2026-12-25')
    ).toBeNull()
    expect(landmarkDateRange({ ...tree, endsOn: '2026-12-25' }, '2026-12-25')).toEqual({
      min: '2026-12-25',
      max: '2026-12-25',
    })
  })
  it('기본 날짜가 기간 밖이면 가장 가까운 유효 날짜로 조정한다', () => {
    const range = { min: '2027-01-01', max: '2027-01-31' }
    expect(clampLandmarkDate('2026-12-25', range)).toBe('2027-01-01')
    expect(clampLandmarkDate('2027-02-01', range)).toBe('2027-01-31')
    expect(clampLandmarkDate('2027-01-15', range)).toBe('2027-01-15')
  })
})

describe('명소 예보와 기간', () => {
  it.each([
    ['CLEAR', '맑음'],
    ['PARTLY_CLOUDY', '구름 조금'],
    ['CLOUDY', '흐림'],
    ['SHOWER', '소나기'],
    ['RAIN', '비'],
    ['RAIN_SNOW', '비·눈'],
    ['SNOW', '눈'],
  ] as const)('새벽 하늘 %s를 표시한다', (dawnSky, label) =>
    expect(dawnSkyLabel({ dawnSky })).toBe(label)
  )
  it('예보 공개 예정일과 준비 중을 구분한다', () => {
    expect(dawnSkyLabel({ dawnSky: null, dawnSkyAvailableFrom: '2026-12-25' })).toBe(
      '12.25부터 확인'
    )
    expect(dawnSkyLabel({ dawnSky: null, dawnSkyAvailableFrom: null })).toBe('예보 준비 중')
  })
  it('추정과 미정 트리는 전시 상태를 숨기며 일출에는 기간이 없다', () => {
    expect(hasConfirmedLandmarkEnd(tree)).toBe(true)
    for (const status of ['ESTIMATED', 'UNDECIDED', null] as const) {
      expect(
        hasConfirmedLandmarkEnd({ ...tree, landmark: { ...landmark, endDateStatus: status } })
      ).toBe(false)
    }
    expect(hasConfirmedLandmarkEnd({ ...tree, landmark: null })).toBe(false)
    expect(landmarkPeriod({ ...tree, endsOn: null })).toBe('2026.12.01 ~ 종료 미정')
    expect(
      landmarkPeriod({ ...tree, landmark: { ...landmark, endDateStatus: 'ESTIMATED' } })
    ).toContain('(추정)')
    expect(landmarkPeriod(sunrise)).toBeNull()
  })
  it('주변 트리의 대체 종료일과 일반 당일 축제를 구분한다', () => {
    const item: NearbyFestivalItem = {
      festivalId: 1,
      name: '트리',
      kind: 'TREE',
      phase: 'ONGOING',
      startsOn: '2026-12-25',
      endsOn: '2026-12-25',
      distanceMeters: 10,
    }
    expect(nearbyHasUnknownEnd(item)).toBe(true)
    expect(nearbyHasUnknownEnd({ ...item, kind: 'FESTIVAL' })).toBe(false)
    expect(nearbyHasUnknownEnd({ ...item, phase: 'UPCOMING' })).toBe(false)
    expect(nearbyHasUnknownEnd({ ...item, endsOn: '2027-01-01' })).toBe(false)
  })
})
