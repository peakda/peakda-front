import { describe, it, expect } from 'vitest'
import {
  buildReportRequest,
  applyReactionToggle,
  mergeReactionState,
  setAuthorFollowingInPages,
  setReactionInPages,
  setReactionUserFollowingInPages,
  pickCardReactions,
  toFlowerKeys,
} from './feed'

const HEART = { key: 'u:2764-fe0f', emoji: '❤️' }
const PARTY = { key: 'u:1f389', emoji: '🎉' }
const overview = (...items: { key: string; emoji: string; count: number; reactedByMe: boolean }[]) => ({
  items,
  hasMore: false,
})

describe('utils/feed', () => {
  describe('setReactionUserFollowingInPages', () => {
    const user = (userId: number) => ({ userId, nickname: `u${userId}`, emojis: [], following: false })

    it('여러 페이지에서 그 사람만 바꾸고 원본은 그대로 둔다', () => {
      const data = { pages: [{ content: [user(1), user(2)] }, null, { content: [user(3)] }] }
      const next = setReactionUserFollowingInPages(data, 3, true)

      expect(next?.pages[2]?.content[0].following).toBe(true)
      expect(next?.pages[0]?.content.map((u) => u.following)).toEqual([false, false])
      expect(data.pages[2]?.content[0].following).toBe(false)
      expect(setReactionUserFollowingInPages(undefined, 3, true)).toBeUndefined()
    })
  })

  describe('toFlowerKeys', () => {
    it('꽃 키만 모으고 키가 없는 식물은 뺀다', () => {
      expect(
        toFlowerKeys([{ flowerKey: 'CHERRY' }, { flowerKey: null }, {}, { flowerKey: 'DOUBLE_CHERRY' }])
      ).toEqual(['CHERRY', 'DOUBLE_CHERRY'])
    })
  })

  describe('pickCardReactions', () => {
    const item = (key: string, count: number, reactedByMe = false) => ({
      key,
      emoji: key,
      count,
      reactedByMe,
    })

    it('내 반응을 앞에, 나머지는 상위 3개만 고르고 남은 종류 수를 센다', () => {
      const result = pickCardReactions(
        overview(item('a', 9), item('b', 7), item('c', 5, true), item('d', 4), item('e', 2), item('f', 1))
      )
      expect(result.shown.map((r) => r.key)).toEqual(['c', 'a', 'b', 'd'])
      expect(result.hiddenCount).toBe(2)
      expect(result.hasHidden).toBe(true)
    })
    it('다 보이면 +N 이 없다', () => {
      const result = pickCardReactions(overview(item('a', 2), item('b', 1)))
      expect(result.hiddenCount).toBe(0)
      expect(result.hasHidden).toBe(false)
    })
    it('8종 밖이 더 있으면(hasMore) 남은 수가 0이어도 칩을 남긴다', () => {
      const result = pickCardReactions({ items: [item('a', 3, true)], hasMore: true })
      expect(result.hiddenCount).toBe(0)
      expect(result.hasHidden).toBe(true)
    })
  })

  describe('setAuthorFollowingInPages', () => {
    const record = (id: number, userId: number) => ({
      id,
      user: { id: userId, nickname: `u${userId}`, following: false },
    })
    const data = {
      pages: [{ content: [record(1, 27), record(2, 5)] }, null, { content: [record(3, 27)] }],
      pageParams: [0, 1, 2],
    }

    it('그 작성자의 카드만 전부 바꾸고 다른 작성자는 그대로 둔다', () => {
      const next = setAuthorFollowingInPages(data, 27, true)
      expect(next?.pages[0]?.content.map((r) => r.user.following)).toEqual([true, false])
      expect(next?.pages[2]?.content[0].user.following).toBe(true)
      expect(next?.pages[0]?.content[1]).toBe(data.pages[0]?.content[1])
      expect(next?.pageParams).toBe(data.pageParams)
    })
    it('해당 작성자가 없으면 같은 참조를 돌려준다', () => {
      expect(setAuthorFollowingInPages(data, 99, true)).toBe(data)
      expect(setAuthorFollowingInPages(undefined, 27, true)).toBeUndefined()
    })
  })

  describe('applyReactionToggle', () => {
    it('add: 기존 칩에 +1 하고 선택 상태로 바꾼다', () => {
      expect(
        applyReactionToggle(overview({ ...HEART, count: 2, reactedByMe: false }), HEART, 'add')
      ).toEqual(overview({ ...HEART, count: 3, reactedByMe: true }))
    })
    it('add: 칩이 없던 이모지면 count 1 로 추가한다', () => {
      expect(applyReactionToggle(overview(), PARTY, 'add')).toEqual(
        overview({ ...PARTY, count: 1, reactedByMe: true })
      )
    })
    it('remove: 남은 사람이 있으면 -1 하고 선택을 해제한다', () => {
      expect(
        applyReactionToggle(overview({ ...HEART, count: 2, reactedByMe: true }), HEART, 'remove')
      ).toEqual(overview({ ...HEART, count: 1, reactedByMe: false }))
    })
    it('remove: 마지막 한 명이면 칩을 뺀다', () => {
      expect(
        applyReactionToggle(overview({ ...HEART, count: 1, reactedByMe: true }), HEART, 'remove')
      ).toEqual(overview())
    })
    it('remove: 상위 8종 밖이라 칩이 없으면 그대로 둔다', () => {
      const current = overview({ ...HEART, count: 1, reactedByMe: false })
      expect(applyReactionToggle(current, PARTY, 'remove')).toBe(current)
    })
    it('hasMore 를 유지한다', () => {
      expect(applyReactionToggle({ items: [], hasMore: true }, PARTY, 'add').hasMore).toBe(true)
    })
  })

  describe('mergeReactionState', () => {
    const state = (count: number, reactedByMe: boolean) => ({ recordId: 1, ...PARTY, count, reactedByMe })

    it('해당 이모지 칩만 서버 값으로 맞춘다', () => {
      const other = { ...HEART, count: 5, reactedByMe: false }
      expect(
        mergeReactionState(overview(other, { ...PARTY, count: 1, reactedByMe: true }), state(4, true))
      ).toEqual(overview(other, { ...PARTY, count: 4, reactedByMe: true }))
    })
    it('칩이 없는데 남은 사람이 있으면 칩을 넣는다', () => {
      expect(mergeReactionState(overview(), state(3, false))).toEqual(
        overview({ ...PARTY, count: 3, reactedByMe: false })
      )
    })
    it('0명이면 칩을 뺀다', () => {
      expect(
        mergeReactionState(overview({ ...PARTY, count: 1, reactedByMe: true }), state(0, false))
      ).toEqual(overview())
    })
    it('응답 payload 가 없으면 그대로 둔다', () => {
      const current = overview({ ...PARTY, count: 1, reactedByMe: true })
      expect(mergeReactionState(current, null)).toBe(current)
    })
  })

  describe('buildReportRequest', () => {
    it('detail 없이 신고 요청 생성', () => {
      expect(buildReportRequest(10, 'SPAM')).toEqual({
        targetType: 'SPOT_RECORD',
        targetId: 10,
        reason: 'SPAM',
      })
    })
    it('detail 포함 신고 요청 생성', () => {
      expect(buildReportRequest(7, 'ETC', '부적절한 내용')).toEqual({
        targetType: 'SPOT_RECORD',
        targetId: 7,
        reason: 'ETC',
        detail: '부적절한 내용',
      })
    })
  })
})

describe('setReactionInPages', () => {
  const reactions = {
    items: [{ key: 'a', emoji: '🌸', count: 1, reactedByMe: false }],
    hasMore: false,
  }
  const data = {
    pages: [{ content: [{ id: 1, reactions }] }, { content: [{ id: 2, reactions }] }, null],
  }
  const reacted = { key: 'a', emoji: '🌸', count: 2, reactedByMe: true }
  const state = { recordId: 2, ...reacted }

  it('해당 기록의 반응만 서버 응답으로 바꾸고 나머지는 같은 참조로 둔다', () => {
    const next = setReactionInPages(data, 2, state)
    expect(next?.pages[1]?.content[0].reactions.items).toEqual([reacted])
    expect(next?.pages[0]).toBe(data.pages[0])
  })

  it('목록에 없는 기록이거나 응답이 비면 같은 참조를 돌려준다', () => {
    expect(setReactionInPages(data, 9, state)).toBe(data)
    expect(setReactionInPages(data, 1, null)).toBe(data)
    expect(setReactionInPages(undefined, 1, state)).toBeUndefined()
  })
})
