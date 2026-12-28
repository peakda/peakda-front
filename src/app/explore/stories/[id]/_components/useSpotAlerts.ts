'use client'

import { toast } from 'sonner'
import type { CardNewsSpotResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { useAddFavorite, useUpdateFavoriteNotify } from '@/api/facades/spot-favorite'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { enablePushForBloomAlert } from '@/lib/push/pushNotifications'

// 카드뉴스 하단 CTA '찜하고 알림 받기'·'n곳 모두 알림 받기' = 찜 + 절정 알림(SCR-022b·c 명세).
// 찜을 추가하면 알림이 기본으로 켜지므로, 찜 안 된 곳은 찜만, 찜했는데 알림이 꺼진 곳은 알림만 켠다.
export function useSpotAlerts() {
  const addFavorite = useAddFavorite()
  const updateNotify = useUpdateFavoriteNotify()
  const requireLogin = useRequireLogin()
  const isPending = addFavorite.isPending || updateNotify.isPending

  const enableAll = (spots: CardNewsSpotResponse[]) =>
    requireLogin(async () => {
      const targets = spots.filter((spot) => !spot.favorited || !spot.notifyEnabled)
      if (targets.length === 0) {
        toast('이미 알림을 받고 있어요')
        return
      }
      const results = await Promise.allSettled(
        targets.map((spot) =>
          spot.favorited
            ? updateNotify.mutateAsync({ spotId: spot.spotId, data: { enabled: true } })
            : addFavorite.mutateAsync({ spotId: spot.spotId })
        )
      )
      const failed = results.filter((result) => result.status === 'rejected').length
      if (failed > 0) {
        console.error('[card-news] 알림 켜기 일부 실패', results)
        toast.error(`${failed}곳은 알림을 켜지 못했어요`)
      } else {
        toast(spots.length > 1 ? `${spots.length}곳 모두 알림을 켰어요` : '찜하고 알림을 켰어요')
      }
      if (failed < targets.length) void enablePushForBloomAlert()
    }, '명소를 찜하고 알림을 받으려면 로그인이 필요해요.')

  return { enableAll, isPending }
}
