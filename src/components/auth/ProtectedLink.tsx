'use client'

import Link from 'next/link'
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'
import { useIsLoggedIn } from '@/hooks/useIsLoggedIn'

// 피드 카드나 도감 칸마다 쿠키를 읽고 마커 변경을 구독하지 않도록 한 번만 구독한다.
const LoggedInContext = createContext(false)

export function ProtectedLinkProvider({ children }: { children: ReactNode }) {
  const isLoggedIn = useIsLoggedIn()
  return <LoggedInContext.Provider value={isLoggedIn}>{children}</LoggedInContext.Provider>
}

// 보호 경로는 비로그인 상태에서 미리 받아도 로그인 리다이렉트만 캐시된다.
// 실제 클릭과 직접 진입은 각각 LoginGuard와 미들웨어가 처리한다.
export function ProtectedLink({ prefetch, ...props }: ComponentProps<typeof Link>) {
  const isLoggedIn = useContext(LoggedInContext)
  return <Link {...props} prefetch={isLoggedIn ? prefetch : false} />
}
