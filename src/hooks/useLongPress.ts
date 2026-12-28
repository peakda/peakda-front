import { useEffect, useMemo, useRef, type MouseEvent, type PointerEvent } from 'react'

const LONG_PRESS_MS = 500
// 이만큼 움직이면 누르기가 아니라 스크롤로 본다.
const MOVE_TOLERANCE_PX = 10

// 길게 누르기. 돌려준 핸들러를 버튼들을 감싼 요소에 펼친다(안쪽 어느 버튼을 눌러도 같은 동작일 때).
// 길게 누른 뒤 손을 떼며 생기는 클릭은 버튼에 닿지 않게 막는다 — 짧게 누르면 원래 클릭이 그대로 동작한다.
export function useLongPress(onLongPress: () => void) {
  const savedCallback = useRef(onLongPress)
  useEffect(() => {
    savedCallback.current = onLongPress
  })

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const start = useRef({ x: 0, y: 0 })
  const isFired = useRef(false)

  const handlers = useMemo(() => {
    const cancel = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
    return {
      onPointerDown: (e: PointerEvent) => {
        cancel()
        isFired.current = false
        if (e.button !== 0) return
        start.current = { x: e.clientX, y: e.clientY }
        timer.current = setTimeout(() => {
          timer.current = null
          isFired.current = true
          savedCallback.current()
        }, LONG_PRESS_MS)
      },
      onPointerMove: (e: PointerEvent) => {
        const { x, y } = start.current
        if (Math.hypot(e.clientX - x, e.clientY - y) > MOVE_TOLERANCE_PX) cancel()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      onClickCapture: (e: MouseEvent) => {
        if (!isFired.current) return
        isFired.current = false
        e.preventDefault()
        e.stopPropagation()
      },
      // 휴대폰에서 길게 누르면 뜨는 이미지 저장 메뉴를 막는다.
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
    }
  }, [])

  useEffect(() => handlers.onPointerCancel, [handlers])

  return handlers
}
