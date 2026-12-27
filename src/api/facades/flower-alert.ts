import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getGetUsersMeFlowerAlertsQueryKey,
  getUsersMeFlowerAlerts,
  useDeleteUsersMeFlowerAlertsByFlower as useUnsubscribeGen,
  usePutUsersMeFlowerAlertsByFlower as useSubscribeGen,
} from '@/api/facades/generated/flower-alert/flower-alert'
import { getGetV2FeedSeasonQueryKey } from '@/api/facades/generated/feed-v2/feed-v2'

// 언랩 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 꽃 소식 알림 구독 — 피드 배너 '소식 받기'(SCR-023e)와 도감 '피기 시작하면 알림 받기'(SCR-024m)가 같은 구독을 쓴다.
// 서버는 아직 구독만 저장하고 알림을 보내지 않는다(2026-12-05 백엔드 안내). 모두 로그인 필요.

// 구독 상태는 피드에서는 시즌 API 의 alertSubscribed, 도감에서는 목록 API 로 본다. 둘 다 무효화한다.
const invalidateFlowerAlerts = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: getGetUsersMeFlowerAlertsQueryKey() })
  void queryClient.invalidateQueries({ queryKey: getGetV2FeedSeasonQueryKey() })
}

// ▷ React Query hooks (캐싱 / 상태 관리) ───────────────────────────────────

// 비로그인은 401 이라 로그인일 때만 부른다.
export const useFlowerAlerts = (enabled: boolean) =>
  useQuery({
    queryKey: getGetUsersMeFlowerAlertsQueryKey(),
    queryFn: async ({ signal }) =>
      (await getUsersMeFlowerAlerts({ signal })).data.data?.flowers ?? [],
    enabled,
  })

// mutate({ flower }) 형태로 호출. 같은 요청을 다시 보내도 서버 결과가 같다(이미 구독·미구독이어도 성공).

export const useSubscribeFlowerAlert = () => {
  const queryClient = useQueryClient()
  return useSubscribeGen({
    mutation: { onSuccess: () => invalidateFlowerAlerts(queryClient) },
  })
}

export const useUnsubscribeFlowerAlert = () => {
  const queryClient = useQueryClient()
  return useUnsubscribeGen({
    mutation: { onSuccess: () => invalidateFlowerAlerts(queryClient) },
  })
}
