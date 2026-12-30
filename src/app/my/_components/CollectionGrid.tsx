import Image from 'next/image'
import { ProtectedLink } from '@/components/auth/ProtectedLink'
import type { CollectionItem } from '@/api/facades/collection'
import { FLOWER_TINT, findFeedFlower } from '@/constants/flower'
import { cn } from '@/lib/utils/cn'

interface CollectionGridProps {
  items: CollectionItem[]
  // 칸을 누르면 갈 곳. 넘기지 않거나 undefined 를 돌려주면 그 칸은 눌리지 않는다.
  hrefFor?: (item: CollectionItem) => string | undefined
  // 눌리는 칸(링크)을 눌렀을 때. 분석 이벤트용이다.
  onItemClick?: (item: CollectionItem) => void
  // 눌리지 않는 칸까지 모든 칸을 눌렀을 때. 타인 프로필 도감(profile_dogam_item_click)이 미수집 칸도 보낸다.
  onAnyItemClick?: (item: CollectionItem) => void
}

const CELL = 'flex h-20 w-15 flex-col items-center gap-1.5'

interface CellProps {
  item: CollectionItem
  href?: string
  onClick?: () => void
  // 링크가 아닌 칸을 눌렀을 때(분석 이벤트만 — 이동은 없다)
  onStaticClick?: () => void
}

// Item_도감. 수집한 꽃은 꽃 색 바탕(Flower_tint), 아직이면 회색 바탕에 그래픽·이름을 흐리게.
function Cell({ item, href, onClick, onStaticClick }: CellProps) {
  const image = findFeedFlower(item.flower)?.image
  const content = (
    <>
      <span
        className={cn(
          'flex size-13 items-center justify-center rounded-full',
          item.collected ? FLOWER_TINT[item.flower] : 'bg-gray-200'
        )}
      >
        {image && (
          <Image
            src={image}
            alt=""
            width={28}
            height={28}
            className={cn('size-7 object-contain', !item.collected && 'opacity-25')}
          />
        )}
      </span>
      <span
        className={cn(
          'text-xs leading-[1.4] font-medium tracking-[0.01em] whitespace-nowrap',
          item.collected ? 'text-gray-950' : 'text-gray-300'
        )}
      >
        {item.displayName}
      </span>
    </>
  )

  return href ? (
    <ProtectedLink href={href} className={CELL} onClick={onClick}>
      {content}
    </ProtectedLink>
  ) : (
    // 이동이 없는 칸이라 버튼 역할을 주지 않는다. 클릭은 분석 이벤트로만 쓴다.
    <div className={CELL} onClick={onStaticClick}>
      {content}
    </div>
  )
}

// 도감 칸 묶음 (SCR-024). 한 줄에 5칸, 순서는 서버가 준 계절 순 그대로다.
export function CollectionGrid({
  items,
  hrefFor,
  onItemClick,
  onAnyItemClick,
}: CollectionGridProps) {
  return (
    <div className="grid grid-cols-[repeat(5,3.75rem)] justify-between gap-y-3">
      {items.map((item) => (
        <Cell
          key={item.flower}
          item={item}
          href={hrefFor?.(item)}
          onClick={() => {
            onItemClick?.(item)
            onAnyItemClick?.(item)
          }}
          onStaticClick={onAnyItemClick && (() => onAnyItemClick(item))}
        />
      ))}
    </div>
  )
}
