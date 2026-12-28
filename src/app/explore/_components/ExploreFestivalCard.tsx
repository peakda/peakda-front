'use client'

import { useState } from 'react'
import Image from 'next/image'
import type {
  ExploreFestivalItem,
  ExploreFestivalItemCategory,
} from '@/api/facades/generated/peakdaApi.schemas'
import { TicketIcon } from '@/components/ui/icon/TicketIcon'
import { useShouldRenderSlideImage } from '@/hooks/useShouldRenderSlideImage'
import { cn } from '@/lib/utils/cn'
import { formatMonthDay } from '@/lib/utils/explore'
import { getFestivalCardBadge } from '@/lib/utils/festivalStatus'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'

// 이미지가 없을 때의 '시즌 색' 배경. Figma Flower_colors 중 globals.css 에 있는 것만 쓴다.
// 해바라기·국화는 토큰이 없어 기본 배경(Background/Tertiary)으로 둔다.
const SEASON_BG: Partial<Record<ExploreFestivalItemCategory, string>> = {
  PLUM: 'bg-flower-plum',
  FORSYTHIA: 'bg-flower-forsythia',
  AZALEA_KR: 'bg-flower-azalea',
  CHERRY: 'bg-flower-cherry',
  CANOLA: 'bg-flower-canola',
  AZALEA: 'bg-flower-royal-azalea',
  HYDRANGEA: 'bg-flower-hydrangea',
  LOTUS: 'bg-flower-lotus',
  COSMOS: 'bg-flower-cosmos',
  PINK_MUHLY: 'bg-flower-pink-muhly',
  SILVERGRASS: 'bg-flower-pampas-grass',
  MAPLE: 'bg-flower-autumn-maple',
  CAMELLIA: 'bg-flower-camellia',
}

// 사진(가로·FILL) / 포스터(세로·FIT + 같은 이미지 흐린 배경) / 글자(이미지 없음·시즌 색)
type ImageMode = 'photo' | 'poster' | 'none'

interface ExploreFestivalCardProps {
  festival: ExploreFestivalItem
}

// Figma Card_축제(254×318). 날짜 블록·상태·제목 위치는 이미지 상태와 관계없이 고정이다.
export function ExploreFestivalCard({ festival }: ExploreFestivalCardProps) {
  const imageUrl = toHttpsImageUrl(festival.thumbnailUrl)
  // 가로·세로는 이미지를 받아 봐야 알 수 있어, 처음에는 사진(FILL)으로 그리고 로드 후 바꾼다.
  const [loadedMode, setLoadedMode] = useState<ImageMode>('photo')
  const mode: ImageMode = imageUrl ? loadedMode : 'none'
  // 캐러셀에서 아직 화면에 들어오지 않은 카드는 이미지를 그리지 않는다(Carousel 의 eagerImageCount).
  const shouldRenderImage = useShouldRenderSlideImage()
  const badge = getFestivalCardBadge(festival.startsOn, festival.endsOn)
  const hasImage = mode !== 'none'

  return (
    <div
      className={cn(
        'relative h-[318px] w-[254px] overflow-hidden rounded-[14px]',
        hasImage ? 'bg-bg-tertiary' : (SEASON_BG[festival.category] ?? 'bg-bg-tertiary')
      )}
    >
      {imageUrl && shouldRenderImage && (
        <>
          {mode === 'poster' && (
            <>
              <div className="absolute -inset-5 blur-[14px]">
                <Image
                  src={imageUrl}
                  alt=""
                  aria-hidden
                  fill
                  sizes="294px"
                  className="object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-black/25" />
            </>
          )}
          <div
            className={cn(
              'absolute',
              mode === 'poster'
                ? 'top-[58px] left-[52px] h-[200px] w-[150px] overflow-hidden rounded-md shadow-[0_6px_16px_rgba(0,0,0,0.3)]'
                : 'inset-0'
            )}
          >
            <Image
              src={imageUrl}
              alt={festival.name}
              fill
              sizes={mode === 'poster' ? '150px' : '254px'}
              className={mode === 'poster' ? 'object-contain' : 'object-cover'}
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget
                setLoadedMode(naturalHeight > naturalWidth ? 'poster' : 'photo')
              }}
              onError={() => setLoadedMode('none')}
            />
          </div>
        </>
      )}
      {!hasImage && (
        <TicketIcon className="text-icon-secondary absolute top-[120px] left-[99px] size-14" />
      )}
      {hasImage && (
        <div className="absolute inset-x-0 bottom-0 h-[150px] bg-gradient-to-b from-black/0 to-black/70" />
      )}

      <div className="bg-bg-primary absolute top-3 left-3 flex flex-col items-start rounded-[10px] px-2.5 py-1.5 whitespace-nowrap">
        <span className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
          {formatMonthDay(festival.startsOn)}
        </span>
        {festival.endsOn && festival.endsOn !== festival.startsOn && (
          <span className="text-text-secondary text-[11px] leading-[1.4] font-medium tracking-[0.01em]">
            ~ {formatMonthDay(festival.endsOn)}
          </span>
        )}
      </div>

      {badge && (
        <span
          className={cn(
            'absolute top-3.5 right-3 rounded-full px-2.5 py-[5px] text-xs leading-[1.4] font-medium tracking-[0.01em] whitespace-nowrap',
            badge.ended
              ? 'bg-bg-quaternary text-text-secondary'
              : 'bg-bg-quaternary-80 text-text-primary-inverse'
          )}
        >
          {badge.label}
        </span>
      )}

      <div
        className={cn(
          'absolute right-3.5 bottom-3.5 left-3.5 flex flex-col gap-0.5',
          hasImage ? 'text-text-primary-inverse' : 'text-text-primary'
        )}
      >
        <p className="truncate text-base leading-[1.5] font-semibold tracking-[-0.005em]">
          {festival.name}
        </p>
        {festival.region && (
          <p
            className={cn(
              'truncate text-xs leading-[1.4] tracking-[-0.02em]',
              !hasImage && 'text-text-secondary'
            )}
          >
            {festival.region}
          </p>
        )}
      </div>
    </div>
  )
}
