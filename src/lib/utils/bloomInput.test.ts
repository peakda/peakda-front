import { expect, it } from 'vitest'
import { toBloomInput } from './bloomInput'

it('서버가 준 입력 방식을 그대로 쓴다', () => {
  expect(toBloomInput({ bloomInput: 'OPTIONAL', bloomInputRequired: false })).toBe('OPTIONAL')
  expect(toBloomInput({ bloomInput: 'NONE', bloomInputRequired: false })).toBe('NONE')
})

it('이전 서버 응답은 필수 여부로 판단하고, 명소를 모르면 필수로 본다', () => {
  expect(toBloomInput({ bloomInputRequired: false })).toBe('NONE')
  expect(toBloomInput({ bloomInputRequired: true })).toBe('REQUIRED')
  expect(toBloomInput(undefined)).toBe('REQUIRED')
})
