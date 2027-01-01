import Image from 'next/image'
import { cn } from '@/lib/utils/cn'
import { WINTER_MISSION_KEYS, type WinterMissionKey } from '@/lib/utils/winterBingo'

interface WinterMiniBoardProps {
  filledKeys: WinterMissionKey[]
  className?: string
}

// 채운 칸은 원래 색, 빈 칸은 흐리게. 몇 칸인지는 옆의 글이 알려 준다.
export function WinterMiniBoard({ filledKeys, className }: WinterMiniBoardProps) {
  return (
    <span aria-hidden className={cn('grid shrink-0 grid-cols-3 gap-0.75 bg-white', className)}>
      {WINTER_MISSION_KEYS.map((key) => (
        <Image
          key={key}
          src={`/winter/bingo/${key}.webp`}
          alt=""
          width={24}
          height={24}
          className={cn('size-full', !filledKeys.includes(key) && 'opacity-25')}
        />
      ))}
    </span>
  )
}
