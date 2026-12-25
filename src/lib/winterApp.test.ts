import { afterEach, describe, expect, it, vi } from 'vitest'
import { toWinterStampPath } from './winterApp'

describe('toWinterStampPath', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('새로 채운 칸을 쉼표로 이어 스탬프 화면 주소를 만든다', () => {
    vi.stubEnv('NEXT_PUBLIC_WINTER_CONNECTED', 'true')
    expect(toWinterStampPath(['record_tree', 'record_winter'])).toBe(
      '/winter/bingo/stamp?missions=record_tree,record_winter'
    )
  })

  it('칸이 없거나 필드가 없으면 이동하지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_WINTER_CONNECTED', 'true')
    expect(toWinterStampPath([])).toBeNull()
    expect(toWinterStampPath(null)).toBeNull()
    expect(toWinterStampPath(undefined)).toBeNull()
  })

  it('겨울 앱이 연결되지 않았으면 이동하지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_WINTER_CONNECTED', 'false')
    expect(toWinterStampPath(['record_tree'])).toBeNull()
  })
})
