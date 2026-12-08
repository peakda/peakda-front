'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import type { CollectionFlower } from '@/api/facades/collection'
import { FEED_FLOWERS } from '@/constants/flower'
import { useFeedFlowerStore } from '@/stores/useFeedFlowerStore'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'

interface FeedFlowerDrawerContentProps {
  onClose: () => void
}

// 피드 '식물 종류' 시트 (SCR-023c, 어두운 배경). 19종을 계절 순 고정으로 보여주고 하나만 고른다.
// 초기화 버튼은 없다 — 해제는 헤더 칩의 ✕ 로 한다.
export function FeedFlowerDrawerContent({ onClose }: FeedFlowerDrawerContentProps) {
  const selected = useFeedFlowerStore((s) => s.flower)
  const select = useFeedFlowerStore((s) => s.select)

  // 고르지 않고 닫히면(시트가 사라질 때 선택이 없었으면) feed_filter_dismiss 를 보낸다.
  const hasSelectedRef = useRef(false)
  useEffect(
    () => () => {
      if (!hasSelectedRef.current) track('feed_filter_dismiss', {})
    },
    []
  )

  // 고르면 시트를 닫고 피드 맨 위로 간다.
  const handleSelect = (flower: CollectionFlower, index: number) => {
    hasSelectedRef.current = true
    track('feed_filter_select', { plant: flower, index })
    select(flower)
    onClose()
    window.scrollTo(0, 0)
    // iOS Safari 는 vaul 이 시트를 닫으며 열기 전 스크롤 위치로 되돌리므로(다음 프레임) 그 뒤에 한 번 더 올린다.
    window.setTimeout(() => window.scrollTo(0, 0), 100)
  }

  return (
    <div className="flex flex-col gap-5 px-5 pt-5 pb-6">
      <h2 className="text-lg leading-[1.6] font-bold text-white">식물 종류</h2>
      <ul className="flex flex-wrap gap-2">
        {FEED_FLOWERS.map((flower, index) => {
          const isSelected = flower.value === selected
          return (
            <li key={flower.value}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelect(flower.value, index)}
                className={cn(
                  'flex cursor-pointer items-center gap-1 rounded-full py-1.5 pr-3 pl-2 text-[13px] leading-[1.4] font-semibold tracking-[0.01em]',
                  isSelected ? 'bg-white text-gray-900' : 'bg-white/12 text-white/90'
                )}
              >
                <Image
                  src={flower.image}
                  alt=""
                  width={18}
                  height={18}
                  className="size-4.5 object-contain"
                />
                {flower.label}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
