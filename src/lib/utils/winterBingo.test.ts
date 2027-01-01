import { describe, expect, it } from 'vitest'
import type {
  WinterBingoResponse,
  WinterSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { toMyBingoCard, toWinterBanner, WINTER_MISSION_KEYS } from './winterBingo'

const ENDS_AT = '2027-03-01T00:00:00+09:00'
const at = (iso: string) => Date.parse(iso)
const NOW = at('2026-12-25T10:00:00+09:00')

const board = (keys: readonly (typeof WINTER_MISSION_KEYS)[number][]): WinterBingoResponse => ({
  startedAt: '2026-12-10T00:00:00Z',
  endsAt: ENDS_AT,
  completed: keys.map((missionKey) => ({ missionKey, completedAt: '2026-12-10T00:00:00Z' })),
  waiting: [],
  seenLineCount: 0,
})

const summary = (over: Partial<WinterSummaryResponse> = {}): WinterSummaryResponse => ({
  endsAt: ENDS_AT,
  ...over,
})

describe('toMyBingoCard', () => {
  it('판도 테스트 결과도 없으면 빈 판과 시작 문구를 보여준다', () => {
    expect(toMyBingoCard(summary(), NOW)).toEqual({
      typeName: null,
      period: 'D-65',
      title: '빙고판을 열어 보세요',
      description: '9칸 다 채우면 커피 쿠폰 추첨',
      filledKeys: [],
      filledCount: 0,
    })
  })

  it('판을 열기 전이라도 테스트를 했으면 첫 칸을 채워 보여준다', () => {
    const card = toMyBingoCard(summary({ winterType: 'ofr' }), NOW)
    expect(card?.typeName).toBe('첫눈 출동러')
    expect(card?.filledKeys).toEqual(['wintertest'])
    expect(card?.filledCount).toBe(0)
  })

  it('판이 있으면 채운 칸을 세고, 다 채우거나 응모하면 문구를 바꾼다', () => {
    const some = toMyBingoCard(summary({ bingo: board(['record_tree', 'wintertest']) }), NOW)
    expect(some?.title).toBe('2/9칸 채웠어요')
    expect(some?.filledKeys).toEqual(['wintertest', 'record_tree'])

    const all = summary({ bingo: board(WINTER_MISSION_KEYS) })
    expect(toMyBingoCard(all, NOW)?.description).toBe('커피 쿠폰 추첨에 응모해 보세요')
    expect(toMyBingoCard({ ...all, couponStatus: 'CHECKING' }, NOW)?.description).toBe(
      '커피 쿠폰 추첨에 응모했어요'
    )
  })

  it('마감일은 D-Day, 마감 뒤에는 판이 있는 사람만 발표 전까지 본다', () => {
    const withBoard = summary({ bingo: board(['wintertest']) })
    expect(toMyBingoCard(withBoard, at('2027-02-28T23:59:59+09:00'))?.period).toBe('D-Day')

    const ended = toMyBingoCard(withBoard, at('2027-03-01T00:00:00+09:00'))
    expect(ended?.period).toBe('2월 28일 마감')
    expect(ended?.description).toBe('채운 빙고판을 다시 볼 수 있어요')

    expect(toMyBingoCard(summary(), at('2027-03-01T00:00:00+09:00'))).toBeNull()
    expect(toMyBingoCard(withBoard, at('2027-03-08T00:00:00+09:00'))).toBeNull()
  })
})

describe('toWinterBanner', () => {
  const ENDED = at('2027-03-01T00:00:00+09:00')
  const ANNOUNCED = at('2027-03-08T00:00:00+09:00')
  const full = summary({ winterType: 'ofr', bingo: board(WINTER_MISSION_KEYS) })

  it('비로그인은 마감 전까지 테스트 전 배너만 본다', () => {
    expect(toWinterBanner(null, NOW)).toMatchObject({
      state: 'test_before',
      href: '/winter/test?entry=banner',
      stampKey: 'wintertest',
    })
    expect(toWinterBanner(null, ENDED - 1)?.state).toBe('test_before')
    expect(toWinterBanner(null, ENDED)).toBeNull()
  })

  it('로그인하면 진행한 만큼 문구와 이동할 곳이 바뀐다', () => {
    expect(toWinterBanner(summary(), NOW)?.state).toBe('test_before')
    expect(toWinterBanner(summary({ winterType: 'ofr' }), NOW)).toMatchObject({
      state: 'test_done',
      href: '/winter/bingo?entry=banner',
      caption: '나의 겨울 · 첫눈 출동러',
      filledKeys: ['wintertest'],
    })
    expect(
      toWinterBanner(
        summary({ winterType: 'ofr', bingo: board(['record_tree', 'wintertest']) }),
        NOW
      )
    ).toMatchObject({
      state: 'bingo_progress',
      href: '/winter/bingo?entry=banner',
      caption: '겨울 빙고 · D-65',
      title: '첫눈 출동러님,\n2/9칸 채웠어요',
      filledKeys: ['wintertest', 'record_tree'],
    })
    expect(toWinterBanner(full, NOW)).toMatchObject({
      state: 'bingo_complete',
      href: '/winter/coupon',
    })
    expect(toWinterBanner({ ...full, couponStatus: 'CHECKING' }, NOW)).toMatchObject({
      state: 'entered',
      href: '/winter/coupon/done',
      stampKey: 'together_test',
    })
  })

  it('테스트 없이 빈 판만 열었으면 테스트로 안내하고, 기록으로 칸을 채웠으면 유형 없이 칸 수를 보여준다', () => {
    expect(toWinterBanner(summary({ bingo: board([]) }), NOW)?.state).toBe('test_before')
    expect(toWinterBanner(summary({ bingo: board(['record_tree']) }), NOW)?.title).toBe(
      '지금까지\n1/9칸 채웠어요'
    )
  })

  it('마감하면 내리고, 응모한 사람만 발표 전까지 본다', () => {
    const entered = summary({ ...full, couponStatus: 'CONFIRMED' })
    expect(toWinterBanner(full, ENDED)).toBeNull()
    expect(toWinterBanner(entered, ANNOUNCED - 1)?.state).toBe('entered')
    expect(toWinterBanner(entered, ANNOUNCED)).toBeNull()
  })
})
