'use client'

import Image from 'next/image'
import { useWinterSummary } from '@/api/facades/winter'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'
import { toMyBingoCard, WINTER_MISSION_KEYS } from '@/lib/utils/winterBingo'

interface MyBingoCardProps {
  className?: string
}

// 겨울 빙고 카드 (PRM-E02). 조회 전·실패·이벤트 종료 뒤에는 자리를 차지하지 않는다.
export function MyBingoCard({ className }: MyBingoCardProps) {
  const { data: summary } = useWinterSummary()
  const card = summary ? toMyBingoCard(summary) : null
  if (!card) return null

  return (
    // 별도 앱으로 가는 링크라 <Link> 대신 일반 <a> 로 전체 로드한다.
    <a
      href="/winter/bingo?entry=my"
      className={cn(
        'flex items-center gap-3 rounded-3xl bg-[#edf5e5] p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#30693b]',
        className
      )}
      onClick={() =>
        track(
          'my_bingo_card_click',
          { filled_count: card.filledCount, has_test_result: !!summary?.winterType },
          { beacon: true }
        )
      }
    >
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1 break-keep">
        {card.typeName && (
          <span className="rounded-[10px] bg-white px-2 py-0.75 text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-green-700">
            나의 겨울 · {card.typeName}
          </span>
        )}
        <span className="text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-green-700">
          겨울 빙고 · {card.period}
        </span>
        <span className="text-lg leading-[1.6] font-bold text-gray-900">{card.title}</span>
        <span className="text-xs leading-[1.4] tracking-[-0.02em] text-gray-600">
          {card.description}
        </span>
      </span>
      {/* 채운 칸은 원래 색, 빈 칸은 흐리게. 몇 칸인지는 옆의 글이 알려 준다. */}
      <span aria-hidden className="grid size-19.5 shrink-0 grid-cols-3 gap-0.75 bg-white">
        {WINTER_MISSION_KEYS.map((key) => (
          <Image
            key={key}
            src={`/winter/bingo/${key}.webp`}
            alt=""
            width={24}
            height={24}
            className={cn('size-full', !card.filledKeys.includes(key) && 'opacity-25')}
          />
        ))}
      </span>
    </a>
  )
}
