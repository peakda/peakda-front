import { useEffect, useRef, useState } from 'react'

// 화면 앞뒤 한 화면 정도를 미리 준비한다.
const NEAR_MARGIN = '600px 0px'

interface NearObserver {
  observer: IntersectionObserver
  listeners: Map<Element, (visible: boolean) => void>
}

// 긴 목록 전체가 observer 하나를 공유한다. 여백이 다르면 observer 를 따로 둔다.
const observers = new Map<string, NearObserver>()

function getNearObserver(rootMargin: string): NearObserver {
  const existing = observers.get(rootMargin)
  if (existing) return existing
  const listeners: NearObserver['listeners'] = new Map()
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((entry) => listeners.get(entry.target)?.(entry.isIntersecting)),
    { rootMargin }
  )
  const created = { observer, listeners }
  observers.set(rootMargin, created)
  return created
}

export function observeNearViewport(
  element: Element,
  callback: (visible: boolean) => void,
  rootMargin = NEAR_MARGIN
) {
  if (typeof IntersectionObserver === 'undefined') {
    callback(true)
    return () => {}
  }
  const { observer, listeners } = getNearObserver(rootMargin)
  listeners.set(element, callback)
  observer.observe(element)
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    observer.unobserve(element)
    listeners.delete(element)
    if (!listeners.size) {
      observer.disconnect()
      observers.delete(rootMargin)
    }
  }
}

export function useNearViewport<T extends HTMLElement = HTMLDivElement>(once = true) {
  const ref = useRef<T>(null)
  const [isNear, setNear] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const subscription: { stop?: () => void } = {}
    subscription.stop = observeNearViewport(ref.current, (visible) => {
      setNear((previous) => (once ? previous || visible : visible))
      if (once && visible) subscription.stop?.()
    })
    return () => subscription.stop?.()
  }, [once])
  return { ref, isNear }
}
