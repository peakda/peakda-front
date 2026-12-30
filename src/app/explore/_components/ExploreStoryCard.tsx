'use client'

import Image from 'next/image'
import Link from 'next/link'
import type { CardNewsCardResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { useShouldRenderSlideImage } from '@/hooks/useShouldRenderSlideImage'
import { toCardNewsHref, type CardNewsEntry } from '@/lib/utils/cardNews'
import { cn } from '@/lib/utils/cn'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'

const PLACEHOLDER_IMAGE = '/images/exploreEmpty.jpg'

interface ExploreStoryCardProps {
  card: CardNewsCardResponse
  // large: '이번 주 계절 이야기'(280×350) / small: 2열 그리드(4:5)
  size: 'large' | 'small'
  // 상세 상단 제목·분석 이벤트에 쓰는 진입 위치
  from: CardNewsEntry
  onOpen?: () => void
  priority?: boolean
}

// Figma Card_스토리표지. 표지(인스타 원본 4:5)·제목·장소 줄. 장소 줄은 첫 연결 명소로 그린다(백엔드 안내).
export function ExploreStoryCard({ card, size, from, onOpen, priority }: ExploreStoryCardProps) {
  const isLarge = size === 'large'
  const place = card.spots[0]?.name
  // 캐러셀에서 아직 화면에 들어오지 않은 카드는 이미지를 그리지 않는다(Carousel 의 eagerImageCount).
  const shouldRenderImage = useShouldRenderSlideImage()
  return (
    <Link
      href={toCardNewsHref(card.id, from)}
      onClick={onOpen}
      className={cn('flex flex-col items-start', isLarge ? 'w-70 gap-2.5' : 'w-full gap-1.5')}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden bg-gray-200',
          isLarge ? 'h-[350px] rounded-xl' : 'aspect-[4/5] rounded-[10px]'
        )}
      >
        {shouldRenderImage && (
          <Image
            src={toHttpsImageUrl(card.coverImageUrl) ?? PLACEHOLDER_IMAGE}
            alt={card.title}
            fill
            priority={priority}
            sizes={isLarge ? '280px' : '(max-width: 430px) 50vw, 200px'}
            className="object-cover"
          />
        )}
      </div>
      {isLarge ? (
        <div className="flex w-full min-w-0 items-center gap-1.5">
          <p className="text-text-primary min-w-0 truncate text-sm leading-[1.5] font-bold">
            {card.title}
          </p>
          {place && (
            <p className="text-text-tertiary max-w-[50%] shrink-0 truncate text-xs leading-[1.4] font-medium tracking-[-0.02em]">
              {place}
            </p>
          )}
        </div>
      ) : (
        <>
          <p className="text-text-primary line-clamp-2 text-sm leading-[1.5] font-bold">
            {card.title}
          </p>
          {place && (
            <p className="text-text-tertiary line-clamp-1 text-xs leading-[1.4] tracking-[-0.02em]">
              {place}
            </p>
          )}
        </>
      )}
    </Link>
  )
}
