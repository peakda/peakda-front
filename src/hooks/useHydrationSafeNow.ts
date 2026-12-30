import { useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/**
 * 'D-3'·'진행중'처럼 오늘 날짜로 정해지는 문구의 기준 시각.
 *
 * 하이드레이션 첫 렌더까지는 서버가 HTML 을 만든 시각(renderedAt)을, 그 뒤에는 지금 시각을 준다.
 * ISR 캐시 HTML 은 만든 날과 보는 날이 다를 수 있다. 첫 렌더부터 지금 시각으로 계산하면 서버 HTML 과 어긋나
 * React 가 서버가 그린 화면을 통째로 버리고 다시 그린다(React #418).
 */
export function useHydrationSafeNow(renderedAt: number) {
  const isHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
  return isHydrated ? Date.now() : renderedAt
}
