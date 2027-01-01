import { describe, it, expect } from 'vitest'
import { toStatusBadge } from './bloomStatus'

describe('lib/utils/bloomStatus', () => {
  it('개화 전은 단풍·억새만 표기가 다르다', () => {
    expect(toStatusBadge('BEFORE_SEASON', 'MAPLE').status).toBe('물들기 전')
    expect(toStatusBadge('BEFORE_SEASON', 'SILVERGRASS').status).toBe('피기 전')
    expect(toStatusBadge('BEFORE_SEASON', 'CHERRY').status).toBe('개화 전')
    expect(toStatusBadge('BEFORE_SEASON').status).toBe('개화 전')
  })

  it('다른 단계는 꽃과 상관없이 같다', () => {
    expect(toStatusBadge('PEAK', 'MAPLE')).toEqual({ status: '절정', statusVariant: 'bloom' })
  })

  it('상태가 없으면 배지를 비운다', () => {
    expect(toStatusBadge(null, 'MAPLE')).toEqual({ status: '' })
  })
})
