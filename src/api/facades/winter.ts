import { useGetWinterSummary } from '@/api/facades/generated/winter-coupon/winter-coupon'
import { useIsLoggedIn } from '@/hooks/useIsLoggedIn'
import { isWinterConnected } from '@/lib/winterApp'

// 언래핑 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 겨울 유형·빙고판·응모 여부를 한 번에 받는다. 겨울 앱이 연결된 배포에서 로그인한 사람만 부른다.
export const useWinterSummary = () => {
  const isLoggedIn = useIsLoggedIn()
  return useGetWinterSummary({
    query: {
      enabled: isLoggedIn && isWinterConnected(),
      select: (res) => res.data.data ?? null,
    },
  })
}
