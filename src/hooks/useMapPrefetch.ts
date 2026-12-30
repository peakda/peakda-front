import { useCallback, useEffect, useRef, type SyntheticEvent } from 'react'
import { useRouter } from 'next/navigation'
import { hasAuthMarker } from '@/lib/auth/session'
import { useIsPageLoaded } from './useIsPageLoaded'

const ROUTES = ['/explore', '/feed', '/search', '/my', '/record'] as const
type MapLink = (typeof ROUTES)[number]

// App Router의 prefetch는 완료 Promise를 주지 않는다. 다음 요청 시작을 분산한다.
const PREFETCH_INTERVAL_MS = 400

function needsIntent() {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }
  return connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

export function useMapPrefetch(tilesLoaded: boolean, pinsRendered: boolean) {
  const router = useRouter()
  const ready = useIsPageLoaded() && tilesLoaded && pinsRendered
  const requested = useRef(new Set<MapLink>())

  const prefetch = useCallback(
    (href: MapLink) => {
      if (!ready || requested.current.has(href)) return
      // 비로그인의 기록 작성은 로그인 시트로 리다이렉트된다.
      if (href === '/record' && !hasAuthMarker()) return
      requested.current.add(href)
      router.prefetch(href)
    },
    [ready, router]
  )

  useEffect(() => {
    if (!ready || needsIntent()) return
    let index = 0
    const timer = window.setInterval(() => {
      if (needsIntent()) {
        window.clearInterval(timer)
        return
      }
      prefetch(ROUTES[index++])
      if (index === ROUTES.length) window.clearInterval(timer)
    }, PREFETCH_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [ready, prefetch])

  const onIntent = (event: SyntheticEvent<HTMLAnchorElement>) => {
    const path = event.currentTarget.pathname
    const href = ROUTES.find((route) => route === path)
    if (href) prefetch(href)
  }
  return { onPointerEnter: onIntent, onPointerDown: onIntent, onFocus: onIntent }
}

export type MapLinkEvents = ReturnType<typeof useMapPrefetch>
