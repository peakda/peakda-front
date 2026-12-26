import { useEffect, type RefObject } from 'react'

// active 일 때만 바깥 클릭을 듣는다 — 피드 카드마다 메뉴가 있어 항상 걸면 카드 수만큼 리스너가 쌓인다.
// onOutside 는 참조가 고정된 함수(setState 등)나 useCallback 으로 넘긴다.
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onOutside: () => void
) {
  useEffect(() => {
    if (!active) return
    const handleMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside()
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [ref, active, onOutside])
}
