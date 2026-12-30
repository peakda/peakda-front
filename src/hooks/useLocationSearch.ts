import { useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/**
 * 주소의 쿼리 문자열(?a=b). 서버 HTML 과 하이드레이션 첫 렌더에서는 '' 이고, 그 직후 실제 값으로 바뀐다.
 *
 * useSearchParams 대신 쓴다. 정적(ISR) 페이지에서 useSearchParams 는 가장 가까운 Suspense 경계까지 서버 HTML 을 버리고
 * 클라이언트에서 전부 다시 그리게 하고, 페이지가 searchParams 를 읽으면 매 요청 서버 렌더링이 된다.
 * 화면을 연 뒤의 변경(history.replaceState)은 알려 주지 않으므로, 주소를 바꾸는 화면은 바꾼 값을 state 로 함께 둔다.
 */
export const useLocationSearch = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => window.location.search,
    () => ''
  )
