import { describe, expect, it } from 'vitest'
import {
  getCardNewsTitle,
  parseCardNewsEntry,
  toCardNewsHref,
  formatRecentRecord,
  formatWeekRange,
  toCardNewsSource,
  withTopicParticle,
} from './cardNews'

describe('parseCardNewsEntry', () => {
  it('정해진 값만 받는다', () => {
    expect(parseCardNewsEntry('season')).toBe('season')
    expect(parseCardNewsEntry('weekly_list')).toBe('weekly_list')
    expect(parseCardNewsEntry('main')).toBeNull()
    expect(parseCardNewsEntry(undefined)).toBeNull()
    expect(parseCardNewsEntry(['season'])).toBeNull()
  })
})

describe('toCardNewsHref', () => {
  it('진입 위치를 주소에 담는다', () => {
    expect(toCardNewsHref(7, 'archive')).toBe('/explore/stories/7?from=archive')
  })
})

describe('getCardNewsTitle', () => {
  it('진입 섹션 이름을 그대로 쓴다', () => {
    expect(getCardNewsTitle('season', 'SEASON_STORY')).toBe('이번 주 계절 이야기')
    expect(getCardNewsTitle('other', 'SEASON_STORY')).toBe('알고 가면 다른 계절')
    expect(getCardNewsTitle('archive', 'SEASON_STORY')).toBe('계절 이야기')
    expect(getCardNewsTitle('weekly', 'SPOT_RECOMMENDATION')).toBe('이번 주 가볼 곳')
    expect(getCardNewsTitle('weekly_list', 'SPOT_RECOMMENDATION')).toBe('이번 주 가볼 곳')
  })

  it('진입 위치가 없으면 글 유형으로 정한다', () => {
    expect(getCardNewsTitle(null, 'SEASON_STORY')).toBe('계절 이야기')
    expect(getCardNewsTitle(null, 'SPOT_RECOMMENDATION')).toBe('가볼 곳 추천')
    expect(getCardNewsTitle(null, undefined)).toBe('')
  })
})

describe('toCardNewsSource', () => {
  it('메인 섹션은 main, 진입 위치가 없으면 link', () => {
    expect(toCardNewsSource('season')).toBe('main')
    expect(toCardNewsSource('other')).toBe('main')
    expect(toCardNewsSource('weekly')).toBe('main')
    expect(toCardNewsSource('archive')).toBe('archive')
    expect(toCardNewsSource('weekly_list')).toBe('weekly_list')
    expect(toCardNewsSource(null)).toBe('link')
  })
})

describe('withTopicParticle', () => {
  it('받침이 있으면 은, 없으면 는', () => {
    expect(withTopicParticle('순천만')).toBe('순천만은')
    expect(withTopicParticle('호미곶')).toBe('호미곶은')
    expect(withTopicParticle('오대산')).toBe('오대산은')
    expect(withTopicParticle('경포대')).toBe('경포대는')
  })

  it('한글로 끝나지 않으면 는', () => {
    expect(withTopicParticle('N서울타워')).toBe('N서울타워는')
    expect(withTopicParticle('롯데월드몰 2F')).toBe('롯데월드몰 2F는')
  })
})

describe('formatRecentRecord', () => {
  // 2026-12-14 10:00 KST
  const now = Date.UTC(2026, 11, 14, 1, 0)

  it('오늘(KST)이면 오늘, 아니면 n일 전', () => {
    expect(formatRecentRecord('2026-12-14', now)).toBe('최근 방문 기록 오늘')
    expect(formatRecentRecord('2026-12-11', now)).toBe('최근 방문 기록 3일 전')
    expect(formatRecentRecord('2026-11-14', now)).toBe('최근 방문 기록 30일 전')
  })

  it('KST 자정을 넘긴 직후도 KST 날짜로 센다', () => {
    // 2026-12-14 00:30 KST = 2026-12-13 15:30 UTC
    expect(formatRecentRecord('2026-12-14', Date.UTC(2026, 11, 13, 15, 30))).toBe(
      '최근 방문 기록 오늘'
    )
  })

  it('기록이 없거나 30일이 넘으면 숨긴다', () => {
    expect(formatRecentRecord(null, now)).toBeNull()
    expect(formatRecentRecord(undefined, now)).toBeNull()
    expect(formatRecentRecord('2026-11-13', now)).toBeNull()
  })
})

describe('formatWeekRange', () => {
  it('월/일로 줄이고 en dash 로 잇는다', () => {
    expect(formatWeekRange('2026-11-30', '2026-12-06')).toBe('11/30 – 12/6')
    expect(formatWeekRange('2025-12-29', '2026-01-04')).toBe('12/29 – 1/4')
  })
})
