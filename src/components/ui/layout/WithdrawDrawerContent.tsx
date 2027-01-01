'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button/Button'
import { cn } from '@/lib/utils/cn'
import { useFavoriteList } from '@/api/facades/spot-favorite'
import { useMyPage, withdrawApi } from '@/api/facades/user'
import { track } from '@/lib/analytics'
import { clearAuthMarker } from '@/lib/auth/session'

interface Props {
  onClose: () => void
}

// 개수를 아직 못 받았으면 숫자 없이 보여준다.
const withCount = (label: string, count?: number) =>
  count === undefined ? label : `${label} ${count}개`

export function WithdrawDrawerContent({ onClose }: Props) {
  const router = useRouter()
  const [agreed, setAgreed] = useState(false)
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const { data: myPage } = useMyPage()
  const { data: favorites } = useFavoriteList()
  const notices = [
    `${withCount('방문 기록', myPage?.stats.recordCount)} + 받은 반응`,
    `${withCount('저장한 스팟', favorites?.count)} · 절정 알림`,
    '동일 계정 재가입 시 데이터 복구 불가',
  ]

  const handleWithdraw = async () => {
    setIsWithdrawing(true)
    try {
      await withdrawApi()
    } catch (e) {
      console.error('계정 탈퇴 실패', e)
      setIsWithdrawing(false)
      return
    }
    // 마커를 지우는 순간 분석 사용자가 새 익명으로 바뀌므로 그 전에 보낸다.
    track('account_delete', {})
    clearAuthMarker()
    onClose()
    router.replace('/map')
  }

  return (
    <div className="flex flex-col gap-1 px-5 pt-2 pb-8 text-center">
      <h2 className="text-text-primary text-lg font-bold">정말 탈퇴하실건가요?</h2>
      <p className="text-text-secondary mb-3 text-sm">
        탈퇴시 기록·저장·반응이 모두 사라지고,
        <br /> 복구할 수 없어요.
      </p>

      {/* 주의 사항 */}
      <div className="bg-bg-secondary mb-3 flex flex-col gap-2 rounded-xl p-4 text-left">
        <p className="text-text-primary text-sm font-semibold">계정 탈퇴 주의 사항</p>
        <ul className="flex flex-col gap-1.5">
          {notices.map((notice) => (
            <li key={notice} className="text-text-secondary flex gap-1.5 text-sm">
              <span className="text-text-tertiary">·</span>
              <span>{notice}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-text-primary w-full text-left font-semibold">
        위 내용을 읽고 동의하시면 확인을 해주세요.
      </p>
      {/* 동의 체크 */}
      <button
        type="button"
        onClick={() => setAgreed((prev) => !prev)}
        className="mb-3 flex cursor-pointer items-center gap-2"
      >
        <span
          className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
            agreed ? 'border-brand-secondary bg-brand-secondary' : 'border-gray-300 bg-white'
          )}
        >
          {agreed && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
        </span>

        <span className="text-text-primary text-sm">계정 탈퇴 내용을 동의합니다.</span>
      </button>

      <Button
        variant="filled"
        color="primary"
        size="lg"
        disabled={!agreed || isWithdrawing}
        onClick={handleWithdraw}
        className="bg-brand-warning hovebg-brand-warning active: bg-brand-warning w-full text-white"
      >
        계정 탈퇴 및 데이터 삭제
      </Button>
    </div>
  )
}
