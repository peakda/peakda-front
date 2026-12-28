import { useEffect, useRef, type RefObject } from 'react'

const VISIBLE_RATIO = 0.5
const VISIBLE_MS = 1000

// 요소가 절반 이상, 1초 동안 보이면 onImpression 을 한 번만 부른다. 돌려주는 함수로 관찰을 끝낸다.
// 빠르게 스크롤해 지나간 요소는 세지 않는다. 한 번 센 뒤에는 스스로 관찰을 끝낸다.
export function observeImpression(element: Element, onImpression: () => void) {
  if (typeof IntersectionObserver === 'undefined') return () => {}

  let timer: number | undefined
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio >= VISIBLE_RATIO) {
        timer ??= window.setTimeout(() => {
          observer.disconnect()
          onImpression()
        }, VISIBLE_MS)
      } else {
        window.clearTimeout(timer)
        timer = undefined
      }
    },
    { threshold: VISIBLE_RATIO }
  )
  observer.observe(element)

  return () => {
    window.clearTimeout(timer)
    observer.disconnect()
  }
}

// 피드 카드 노출(SCR-023 feed_record_impression)에 쓴다.
export function useImpression<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onImpression: () => void
) {
  // 호출부가 인라인 화살표 함수를 넘겨도 옵저버를 다시 만들지 않도록 최신 콜백만 갈아끼운다.
  const savedCallback = useRef(onImpression)
  useEffect(() => {
    savedCallback.current = onImpression
  })

  useEffect(() => {
    if (!ref.current) return
    return observeImpression(ref.current, () => savedCallback.current())
  }, [ref])
}
