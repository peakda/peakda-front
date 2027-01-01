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
      // 겨울 앱에서 한 일이나 친구의 참여, 찜·기록으로도 칸이 채워져 화면에 들어올 때마다 다시 받는다.
      staleTime: 0,
      select: (res) => res.data.data ?? null,
    },
  })
}
