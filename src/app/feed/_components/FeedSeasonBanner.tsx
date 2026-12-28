'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import type { CollectionFlower } from '@/api/facades/collection'
import { useSubscribeFlowerAlert } from '@/api/facades/flower-alert'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { dismissLastSeasonBanner, isLastSeasonBannerDismissed } from '@/lib/utils/feedSeason'
import { track } from '@/lib/analytics'

interface FeedSeasonBannerProps {
  flower: CollectionFlower
  // 고른 꽃의 그래픽 — 배너에서 꽃 그림만 바뀐다.
  image: string
  seasonStart: string
  alertSubscribed: boolean
}

// 작년 기록 안내 바 (SCR-023e, 높이 36px). 고른 꽃의 이번 시즌 기록이 아직 없을 때 목록 맨 위에 둔다.
// 꽃·시즌이 바뀌면 부모가 key 로 다시 만든다 — 닫음 여부를 그때 기기 저장값에서 다시 읽는다.
export function FeedSeasonBanner({ flower, image, seasonStart, alertSubscribed }: FeedSeasonBannerProps) {
  // 시즌 조회가 끝난 뒤(클라이언트)에만 그려지므로 초기값에서 localStorage 를 읽어도 서버 HTML 과 어긋나지 않는다.
  const [isDismissed, setIsDismissed] = useState(() => isLastSeasonBannerDismissed(flower, seasonStart))
  const subscribe = useSubscribeFlowerAlert()
  const requireLogin = useRequireLogin()

  // 배너가 실제로 보일 때만(이미 닫은 시즌이면 제외) 한 번 보낸다.
  useEffect(() => {
    if (!isLastSeasonBannerDismissed(flower, seasonStart)) track('feed_lastseason_view', { plant: flower })
  }, [flower, seasonStart])

  if (isDismissed) return null

  // 구독하면 버튼만 숨긴다(배너는 그대로). 성공 토스트는 handleNotify 에서 띄운다(SCR-023e-1).
  // 응답 전부터 숨기고, 실패하면 다시 보인다.
  const showsNotify = !alertSubscribed && !subscribe.isPending && !subscribe.isSuccess

  // 누른 순간 보낸다(로그인 여부 무관). 비로그인은 이후 로그인 시트로 간다.
  const handleNotifyClick = () => {
    track('feed_lastseason_notify_click', { plant: flower })
    requireLogin(handleNotify)
  }
  // 신청하면 버튼을 숨기고 Success 토스트(2.5초)를 띄운다(SCR-023e-1).
  const handleNotify = () =>
    subscribe.mutate(
      { flower },
      {
        onSuccess: () => toast.success('피기 시작하면 알려드릴게요', { duration: 2500 }),
        onError: () => toast.error('알림을 신청하지 못했어요'),
      }
    )

  // 닫아도 작년 기록 피드는 그대로다.
  const handleDismiss = () => {
    track('feed_lastseason_dismiss', { plant: flower })
    dismissLastSeasonBanner(flower, seasonStart)
    setIsDismissed(true)
  }

  return (
    <div className="flex h-9 items-center justify-between bg-gray-900/60 pr-1.5 pl-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <Image src={image} alt="" width={16} height={16} className="size-4 shrink-0 object-contain" />
        <p className="min-w-0 flex-1 truncate text-[13px] leading-[1.4] tracking-[0.01em] text-white">
          이번 시즌 기록 전이라 작년 기록이에요.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {showsNotify && (
          <button
            type="button"
            onClick={handleNotifyClick}
            className="relative cursor-pointer text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-green-300 after:absolute after:-inset-y-2 after:right-0 after:-left-2"
          >
            소식 받기
          </button>
        )}
        <button
          type="button"
          aria-label="작년 기록 안내 닫기"
          onClick={handleDismiss}
          className="flex size-8 cursor-pointer items-center justify-center text-gray-400"
        >
          <X size={16} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
    </div>
  )
}
