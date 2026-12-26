'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useCurrentUser } from '@/api/facades/auth'
import { useAddReaction, useFetchFeedDetail, useRemoveReaction } from '@/api/facades/feed'
import { useReport } from '@/api/facades/report'
import { useDeleteSpotRecord } from '@/api/facades/spot-record'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { buildReportRequest, type ReactionAction, type ReactionEmoji } from '@/lib/utils/feed'
import type { CreateReportRequestReason } from '@/api/facades/generated/peakdaApi.schemas'

// 타인 꽃별 기록(SCR-024o)의 칸을 누르면 기록 시트(SCR-023a)를 연다.
// 도감 기록 목록에는 본문·링크가 없어 기록 상세를 받아 시트에 넘긴다. 받는 동안 다시 눌러도 무시한다.
// 시트 ⋯ 의 신고는 피드 카드처럼 신고 모달을 띄운다 — 모달은 호출한 화면이 reportRecordId 로 그린다.
export function useRecordSheetFromDetail() {
  const router = useRouter()
  const fetchDetail = useFetchFeedDetail()
  const openFeedRecordDrawer = useDrawerStore((s) => s.openFeedRecordDrawer)
  const openDeleteConfirmDrawer = useDrawerStore((s) => s.openDeleteConfirmDrawer)
  const { data: me } = useCurrentUser()
  const addReaction = useAddReaction()
  const removeReaction = useRemoveReaction()
  const { mutate: deleteRecord } = useDeleteSpotRecord()
  const report = useReport()
  const [isOpening, setOpening] = useState(false)
  const [reportRecordId, setReportRecordId] = useState<number | null>(null)

  const react = (id: number) => (emoji: ReactionEmoji, action: ReactionAction) =>
    (action === 'add' ? addReaction : removeReaction).mutate(
      { id, emojiKey: emoji.key },
      { onError: () => toast.error('반응을 남기지 못했어요') }
    )

  const open = async (id: number) => {
    if (isOpening) return
    setOpening(true)
    try {
      const record = await fetchDetail(id)
      if (!record) throw new Error('기록 상세가 비어 있다')
      openFeedRecordDrawer({
        record: {
          id: record.id,
          spotId: record.spot.id,
          spotName: record.spot.name,
          memo: record.memo,
          contentLink: record.contentLink,
          affiliateLink: record.affiliateLink,
        },
        onReact: react(record.id),
        menu: {
          isOwner: record.user.id === me?.id,
          onEdit: () => router.push(`/record/${record.id}/edit`),
          onDelete: () => openDeleteConfirmDrawer(() => deleteRecord({ id: record.id })),
          onReport: () => setReportRecordId(record.id),
        },
      })
    } catch (error) {
      console.error('기록 시트를 열지 못했어요', error)
      toast.error('기록을 불러오지 못했어요')
    } finally {
      setOpening(false)
    }
  }

  const submitReport = (reason: CreateReportRequestReason, detail?: string) => {
    if (reportRecordId == null) return
    report.mutate(
      { data: buildReportRequest(reportRecordId, reason, detail) },
      {
        onSuccess: () => {
          setReportRecordId(null)
          toast.success('신고가 접수되었어요')
        },
        onError: () => toast.error('신고를 접수하지 못했어요'),
      }
    )
  }

  return {
    open,
    reportRecordId,
    closeReport: () => setReportRecordId(null),
    submitReport,
    isReporting: report.isPending,
  }
}
