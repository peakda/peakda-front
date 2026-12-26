import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLongPress } from '@/hooks/useLongPress'

const onLongPress = vi.fn()
const onClick = vi.fn()

function Chip() {
  return createElement('div', useLongPress(onLongPress), createElement('button', { onClick }))
}

let root: Root
let container: HTMLDivElement

const fire = (type: string, init: MouseEventInit = {}) =>
  act(() => {
    container
      .querySelector('button')!
      .dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }))
  })

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(createElement(Chip)))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.clearAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useLongPress', () => {
  it('0.5초 누르면 실행하고, 손을 떼며 생기는 클릭은 막는다', () => {
    fire('pointerdown')
    act(() => void vi.advanceTimersByTime(500))
    fire('pointerup')
    fire('click')

    expect(onLongPress).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()

    // 다음 짧은 누르기는 다시 클릭으로 동작한다.
    fire('pointerdown')
    fire('pointerup')
    fire('click')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('짧게 누르면 클릭만 동작한다', () => {
    fire('pointerdown')
    act(() => void vi.advanceTimersByTime(300))
    fire('pointerup')
    fire('click')
    act(() => void vi.advanceTimersByTime(500))

    expect(onLongPress).not.toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('누른 채 움직이면(스크롤) 실행하지 않는다', () => {
    fire('pointerdown', { clientX: 0, clientY: 0 })
    fire('pointermove', { clientX: 20, clientY: 0 })
    act(() => void vi.advanceTimersByTime(500))

    expect(onLongPress).not.toHaveBeenCalled()
  })
})
