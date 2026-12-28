import { describe, it, expect } from 'vitest'
import type { CollectionItem } from '@/api/facades/collection'
import {
  collectionFlowerHref,
  currentKoreaYear,
  groupBySeason,
  parseCollectionFlower,
  parseYearParam,
  toMonthDay,
  toPeakLabel,
  toShortDate,
  withTopicParticle,
} from './collection'

describe('utils/collection', () => {
  it('collectionFlowerHref — 꽃 키는 소문자, 연도는 있을 때만 붙인다', () => {
    expect(collectionFlowerHref('CHERRY')).toBe('/my/collection/cherry')
    expect(collectionFlowerHref('CHRISTMAS_TREE', 2025)).toBe(
      '/my/collection/christmas_tree?year=2025'
    )
  })

  it('collectionFlowerHref — 주인 id 를 주면 그 사람의 꽃별 기록(SCR-024o)이다', () => {
    expect(collectionFlowerHref('CHERRY', 2026, 57)).toBe('/users/57/collection/cherry?year=2026')
  })

  it('currentKoreaYear — 한국 시간으로 해를 센다', () => {
    expect(currentKoreaYear(Date.UTC(2026, 11, 31, 14, 59))).toBe(2026)
    expect(currentKoreaYear(Date.UTC(2026, 11, 31, 15, 0))).toBe(2027)
  })

  it('parseCollectionFlower — 19종 키만 통과시킨다', () => {
    expect(parseCollectionFlower('cherry')).toBe('CHERRY')
    expect(parseCollectionFlower('pink_muhly')).toBe('PINK_MUHLY')
    expect(parseCollectionFlower('rose')).toBeNull()
  })

  it('parseYearParam — 네 자리 숫자만 연도로 본다', () => {
    expect(parseYearParam('2025')).toBe(2025)
    expect(parseYearParam('25')).toBeUndefined()
    expect(parseYearParam('abcd')).toBeUndefined()
    expect(parseYearParam(['2025', '2024'])).toBeUndefined()
    expect(parseYearParam(undefined)).toBeUndefined()
  })

  describe('groupBySeason', () => {
    const item = (
      flower: CollectionItem['flower'],
      season: CollectionItem['season'],
      collected = false
    ): CollectionItem => ({ flower, displayName: flower, season, collected })

    it('계절 순으로 묶고 묶음마다 수집 수를 센다', () => {
      const groups = groupBySeason([
        item('PLUM', 'SPRING'),
        item('CHERRY', 'SPRING', true),
        item('HYDRANGEA', 'SUMMER', true),
        item('MAPLE', 'AUTUMN'),
        item('CAMELLIA', 'WINTER'),
      ])
      expect(groups.map((g) => [g.label, g.collectedCount, g.items.length])).toEqual([
        ['봄', 1, 2],
        ['여름', 1, 1],
        ['가을', 0, 1],
        ['겨울', 0, 1],
      ])
      expect(groups[0].items.map((i) => i.flower)).toEqual(['PLUM', 'CHERRY'])
    })
    it('칸이 없는 계절은 뺀다', () => {
      expect(groupBySeason([item('PLUM', 'SPRING')]).map((g) => g.season)).toEqual(['SPRING'])
    })
  })

  it('toPeakLabel — 평년 절정 시작일을 초순·중순·하순으로 바꾼다', () => {
    expect(toPeakLabel('07-15')).toBe('7월 중순')
    expect(toPeakLabel('12-01')).toBe('12월 초순')
    expect(toPeakLabel('03-10')).toBe('3월 초순')
    expect(toPeakLabel('03-25')).toBe('3월 하순')
    expect(toPeakLabel(null)).toBeNull()
    expect(toPeakLabel(undefined)).toBeNull()
  })

  it('withTopicParticle — 받침이 있으면 은, 없으면 는', () => {
    expect(withTopicParticle('벚꽃')).toBe('벚꽃은')
    expect(withTopicParticle('해바라기')).toBe('해바라기는')
    expect(withTopicParticle('트리 명소')).toBe('트리 명소는')
    expect(withTopicParticle('단풍')).toBe('단풍은')
  })

  it('방문일 표기', () => {
    expect(toMonthDay('2026-03-28')).toBe('03.28')
    expect(toShortDate('2026-03-28')).toBe('26.03.28')
  })
})
