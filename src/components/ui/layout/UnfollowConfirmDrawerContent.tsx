'use client'

import { Button } from '@/components/ui/button/Button'
import { cn } from '@/lib/utils/cn'

interface UnfollowConfirmDrawerContentProps {
  onConfirm: () => void
  onClose: () => void
  // 피드(어두운 화면)에서 열면 어두운 시트다(SCR-023i). 타인 프로필은 밝은 시트.
  isDark: boolean
}

// 팔로우 취소 확인 (SCR-023i · 024h). 앱 공통 확인 모달(SCR-024f 로그아웃)과 같은 형태.
export function UnfollowConfirmDrawerContent({
  onConfirm,
  onClose,
  isDark,
}: UnfollowConfirmDrawerContentProps) {
  return (
    <div className="flex flex-col gap-1 px-5 pt-2 pb-8 text-center">
      <h2 className={cn('text-lg font-bold', isDark ? 'text-white' : 'text-text-primary')}>
        팔로우를 취소할까요?
      </h2>
      <p className={cn('mb-4 text-sm', isDark ? 'text-gray-300' : 'text-text-secondary')}>
        언제든 다시 팔로우할 수 있어요.
      </p>
      <Button variant="filled" color="primary" size="lg" className="w-full" onClick={onConfirm}>
        팔로우 취소
      </Button>
      {/* '닫기'는 sm Ghost(텍스트 링크) — 기획 답변 2-7 */}
      <button
        type="button"
        onClick={onClose}
        className={cn(
          'flex h-9 w-full cursor-pointer items-center justify-center rounded-[10px] px-4 text-sm leading-[1.4] font-medium',
          isDark ? 'text-gray-300' : 'text-text-secondary'
        )}
      >
        닫기
      </button>
    </div>
  )
}
