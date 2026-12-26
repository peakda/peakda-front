'use client'

import Image from 'next/image'
import { useCallback, useRef, useState } from 'react'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn } from '@/lib/utils/cn'

interface FeedMoreMenuProps {
  isOwner: boolean
  onEdit: () => void
  onDelete: () => void
  onReport: () => void
}

// 피드 카드의 ⋯ 메뉴 (SCR-023k 본인 기록 · SCR-023k-1 다른 사람 기록).
// 버튼은 작성자 줄 오른쪽 끝(터치 44)이고 메뉴는 버튼 위로 펼친다. 부모가 relative 여야 한다.
export function FeedMoreMenu({ isOwner, onEdit, onDelete, onReport }: FeedMoreMenuProps) {
  const [isOpen, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, isOpen, close)

  const items = isOwner
    ? [
        { label: '수정하기', onClick: onEdit, isDanger: false },
        { label: '삭제하기', onClick: onDelete, isDanger: true },
      ]
    : [{ label: '신고하기', onClick: onReport, isDanger: true }]

  return (
    <div ref={ref} className="absolute top-0 -right-2.5">
      <button
        type="button"
        aria-label="더보기"
        aria-expanded={isOpen}
        onClick={() => setOpen((prev) => !prev)}
        className="flex size-11 cursor-pointer items-center justify-center"
      >
        <Image src="/icons/more.svg" alt="" width={24} height={24} className="brightness-0 invert" />
      </button>
      {isOpen && (
        <div className="absolute right-2.5 bottom-full z-20 mb-1 w-[162px] overflow-hidden rounded-xl border border-gray-700 bg-gray-800 py-1 shadow-[0_8px_24px_rgb(0_0_0/0.32)]">
          {items.map(({ label, onClick, isDanger }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                close()
                onClick()
              }}
              className={cn(
                'flex h-11 w-full cursor-pointer items-center px-4 text-sm leading-normal font-medium',
                isDanger ? 'text-error' : 'text-white'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
