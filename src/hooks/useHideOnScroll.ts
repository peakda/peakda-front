import { useEffect, useState } from 'react'
import { useDrawerStore } from '@/stores/useDrawerStore'

// 피드 헤더·내비 자동 숨김 (SCR-023b). 아래로 24px 이상 내리면 숨기고, 위로 8px 올리거나 맨 위에 닿으면 다시 보인다.
// 방향이 바뀐 지점부터 거리를 잰다 — 아래로 내리다 조금 올리는 손떨림에는 반응하지 않는다.
const HIDE_AFTER_DOWN_PX = 24
const SHOW_AFTER_UP_PX = 8

export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let lastY = window.scrollY
    let anchorY = lastY
    let direction: 'up' | 'down' | null = null

    // scroll 이벤트는 프레임당 한 번꼴이고 여기서는 비교 몇 번뿐이라 따로 쓰로틀하지 않는다.
    // 값이 그대로면 setState 는 다시 그리지 않는다.
    const onScroll = () => {
      const y = window.scrollY
      if (y <= 0) {
        setHidden(false)
      } else if (y > lastY) {
        if (direction !== 'down') {
          direction = 'down'
          anchorY = lastY
        }
        if (y - anchorY >= HIDE_AFTER_DOWN_PX) setHidden(true)
      } else if (y < lastY) {
        if (direction !== 'up') {
          direction = 'up'
          anchorY = lastY
        }
        if (anchorY - y >= SHOW_AFTER_UP_PX) setHidden(false)
      }
      lastY = y
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 시트에서 돌아오면 다시 보인다. 닫히는 순간(열림 → 닫힘)을 렌더 중에 잡는다.
  const isDrawerOpen = useDrawerStore((s) => s.isOpen)
  const [wasDrawerOpen, setWasDrawerOpen] = useState(isDrawerOpen)
  if (wasDrawerOpen !== isDrawerOpen) {
    setWasDrawerOpen(isDrawerOpen)
    if (!isDrawerOpen) setHidden(false)
  }

  return hidden
}
