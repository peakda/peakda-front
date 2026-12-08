'use client'

import Image from 'next/image'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button/Button'
import { useFlowerAlerts, useSubscribeFlowerAlert } from '@/api/facades/flower-alert'
import type { CollectionFlower } from '@/api/facades/collection'
import { toPeakLabel, withTopicParticle } from '@/lib/utils/collection'
import { track } from '@/lib/analytics'

interface CollectionFlowerEmptyProps {
  flower: CollectionFlower
  label: string
  image: string | undefined
  // 평년 절정 시작(MM-dd). 없는 꽃(튤립·메밀꽃·은행나무·트리 명소)은 시기 문구를 숨긴다.
  typicalPeakFrom: string | null | undefined
  onViewLastYear: () => void
}

// 꽃별 기록 — 기록 없음 (SCR-024m). 그림·문구는 남은 공간 가운데, 버튼은 하단 고정.
// 제철 여부는 구분하지 않고 같은 화면을 쓴다(사용자 결정 2026-12-07).
export function CollectionFlowerEmpty({
  flower,
  label,
  image,
  typicalPeakFrom,
  onViewLastYear,
}: CollectionFlowerEmptyProps) {
  const peak = toPeakLabel(typicalPeakFrom)

  // 알림을 이미 신청했거나 방금 신청하면 주 버튼만 숨긴다 — 피드 '소식 받기'와 같다(사용자 결정 2026-12-07).
  // 구독 목록을 받기 전에는 버튼이 떴다 사라지지 않게 그리지 않는다.
  const { data: alerts } = useFlowerAlerts(true)
  const subscribe = useSubscribeFlowerAlert()
  const showsNotify =
    !!alerts && !alerts.includes(flower) && !subscribe.isPending && !subscribe.isSuccess

  const handleNotify = () => {
    track('dogam_plant_notify_click', { plant: flower })
    subscribe.mutate({ flower }, { onError: () => toast.error('알림을 신청하지 못했어요') })
  }

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-40 text-center">
        <span className="flex size-18 items-center justify-center rounded-full bg-gray-50">
          {image && (
            <Image
              src={image}
              alt=""
              width={40}
              height={40}
              className="size-10 object-contain opacity-50"
            />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-lg leading-[1.55] font-semibold text-gray-950">
            아직 {label} 기록이 없어요
          </p>
          {peak && (
            <p className="text-base leading-normal text-gray-500">
              {withTopicParticle(label)} 보통 {peak}에 절정이에요
            </p>
          )}
        </div>
      </div>

      <div className="fixed right-0 bottom-0 left-0 z-10 mx-auto flex max-w-107.5 flex-col gap-2 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {showsNotify && (
          <Button
            variant="filled"
            color="primary"
            size="lg"
            className="rounded-2xl"
            onClick={handleNotify}
          >
            피기 시작하면 알림 받기
          </Button>
        )}
        <Button size="lg" className="rounded-2xl text-gray-500" onClick={onViewLastYear}>
          작년 기록 보기
        </Button>
      </div>
    </>
  )
}
