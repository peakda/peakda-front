'use client'

import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { useFlowerAlerts, useSubscribeFlowerAlert } from '@/api/facades/flower-alert'
import type { CollectionFlower } from '@/api/facades/collection'
import { toPeakLabel, withTopicParticle } from '@/lib/utils/collection'
import { track } from '@/lib/analytics'

type ViewFeedSource = 'empty_lastyear' | 'empty_thisseason' | 'empty_all'

// 세 번째 버튼(sm Ghost) — 이번 시즌 기록이 있으면 그 기록, 없으면 작년 기록, 시즌 기간이 없는 꽃은 시즌 구분 없이 최신순.
// 어느 쪽이든 피드에 그 꽃 필터를 걸어 연다(시즌·작년 구분은 피드가 한다).
const VIEW_FEED_BUTTON: Record<'true' | 'false' | 'null', { label: string; source: ViewFeedSource }> = {
  true: { label: '이번 시즌 기록 보기', source: 'empty_thisseason' },
  false: { label: '작년 기록 보기', source: 'empty_lastyear' },
  null: { label: '기록 보기', source: 'empty_all' },
}

interface CollectionFlowerEmptyProps {
  flower: CollectionFlower
  label: string
  image: string | undefined
  // 평년 절정 시작(MM-dd). 없는 꽃(튤립·메밀꽃·은행나무·트리 명소)은 시기 문구를 숨긴다.
  typicalPeakFrom: string | null | undefined
  // 이 꽃의 이번 시즌 기록(전체 사용자)이 있는지. 시즌 조회 전이면 undefined — 버튼이 바뀌지 않게 그리지 않는다.
  // 시즌 기간이 없는 꽃(튤립·메밀꽃·은행나무·트리 명소, 서버 null)은 null — '기록 보기'(기획 답변 2026-12-14 2-3).
  hasThisSeasonRecords: boolean | null | undefined
  onViewFeed: (source: ViewFeedSource) => void
}

// 꽃별 기록 — 기록 없음 (SCR-024m·m-1·m-2). 그림·문구는 남은 공간 가운데, 버튼은 하단 고정.
// 버튼 위계: 주 '이미 다녀왔다면 기록하기'(lg Primary) → 보조 '피기 시작하면 알림 받기'(lg Outline)
// → 링크 '작년 기록 보기'·'이번 시즌 기록 보기'·'기록 보기'(sm Ghost). 제철인 꽃도 기록이 없으면 이 화면이다.
export function CollectionFlowerEmpty({
  flower,
  label,
  image,
  typicalPeakFrom,
  hasThisSeasonRecords,
  onViewFeed,
}: CollectionFlowerEmptyProps) {
  const peak = toPeakLabel(typicalPeakFrom)
  const viewFeed =
    hasThisSeasonRecords === undefined ? undefined : VIEW_FEED_BUTTON[`${hasThisSeasonRecords}`]

  // 알림을 이미 신청했거나 방금 신청하면 알림 버튼만 숨긴다 — 피드 '소식 받기'와 같다.
  // 구독 목록을 받기 전에는 버튼이 떴다 사라지지 않게 그리지 않는다.
  const { data: alerts } = useFlowerAlerts(true)
  const subscribe = useSubscribeFlowerAlert()
  const showsNotify =
    !!alerts && !alerts.includes(flower) && !subscribe.isPending && !subscribe.isSuccess

  const handleNotify = () => {
    track('dogam_plant_notify_click', { plant: flower })
    // 신청하면 버튼을 숨기고 Success 토스트(2.5초)를 띄운다(SCR-024m-1).
    subscribe.mutate(
      { flower },
      {
        onSuccess: () => toast.success('피기 시작하면 알려드릴게요', { duration: 2500 }),
        onError: () => toast.error('알림을 신청하지 못했어요'),
      }
    )
  }

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-52 text-center">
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

      <div className="bg-bg-primary fixed right-0 bottom-0 left-0 z-10 mx-auto flex max-w-107.5 flex-col gap-2 px-4 pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <Link
          href="/record"
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-green-300 px-4 text-[15px] leading-[1.4] font-medium text-gray-50"
        >
          이미 다녀왔다면 기록하기
        </Link>
        {showsNotify && (
          <button
            type="button"
            onClick={handleNotify}
            className="border-border-secondary bg-bg-primary text-text-tertiary flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl border px-4 text-[15px] leading-[1.4] font-medium"
          >
            피기 시작하면 알림 받기
          </button>
        )}
        {viewFeed && (
          <button
            type="button"
            onClick={() => onViewFeed(viewFeed.source)}
            className="text-text-secondary flex h-9 w-full cursor-pointer items-center justify-center rounded-[10px] px-4 text-sm leading-[1.4] font-medium"
          >
            {viewFeed.label}
          </button>
        )}
      </div>
    </>
  )
}
