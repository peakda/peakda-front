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
const SEASON_BG: Partial<Record<NonNullable<ExploreFestivalItemCategory>, string>> = {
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

// large: 탐색 메인 캐러셀(254×318 고정) / small: 축제 목록 2열(Figma 166×208, 열 폭에 맞춰 같은 비율로 늘어난다)
type CardSize = 'large' | 'small'

// small 의 포스터·그라데이션·아이콘 위치는 166×208 기준 좌표를 비율로 옮긴 값이다.
const SIZE_STYLE: Record<
  CardSize,
  {
    card: string
    blur: string
    poster: string
    posterSizes: string
    photoSizes: string
    ticket: string
    gradient: string
    dateBlock: string
    startDate: string
    badge: string
    textBlock: string
    name: string
  }
> = {
  large: {
    card: 'h-[318px] w-[254px] rounded-[14px]',
    blur: '-inset-5 blur-[14px]',
    poster:
      'top-[58px] left-[52px] h-[200px] w-[150px] rounded-md shadow-[0_6px_16px_rgba(0,0,0,0.3)]',
    posterSizes: '150px',
    photoSizes: '254px',
    ticket: 'top-[120px] left-[99px] size-14',
    gradient: 'h-[150px]',
    dateBlock: 'top-3 left-3 rounded-[10px] px-2.5 py-1.5',
    startDate: 'text-lg leading-[1.55] font-semibold tracking-[-0.005em]',
    badge: 'top-3.5 right-3',
    textBlock: 'right-3.5 bottom-3.5 left-3.5 gap-0.5',
    name: 'text-base font-semibold tracking-[-0.005em]',
  },
  small: {
    card: 'aspect-[166/208] w-full rounded-xl',
    blur: '-inset-[15px] blur-[10px]',
    poster:
      'top-[21.15%] left-[24.7%] h-[53.85%] w-[50.6%] rounded shadow-[0_4px_10px_rgba(0,0,0,0.3)]',
    posterSizes: '110px',
    photoSizes: '220px',
    ticket: 'top-[35.6%] left-1/2 size-10 -translate-x-1/2',
    gradient: 'h-[53%]',
    dateBlock: 'top-2 left-2 rounded-lg px-2 py-1',
    startDate: 'text-sm leading-[1.5] font-bold',
    badge: 'top-2.5 right-2',
    textBlock: 'right-2.5 bottom-2.5 left-2.5 gap-px',
    name: 'text-sm font-bold',
  },
}

interface ExploreFestivalCardProps {
  festival: ExploreFestivalItem
  size?: CardSize
  // 상태 배지의 기준 시각. 서버 HTML 에 담기는 화면은 useHydrationSafeNow 값을 넘긴다.
  now?: number
}

// Figma Card_축제. 날짜 블록·상태·제목 위치는 이미지 상태와 관계없이 고정이다.
export function ExploreFestivalCard({ festival, size = 'large', now }: ExploreFestivalCardProps) {
  const imageUrl = toHttpsImageUrl(festival.thumbnailUrl)
  // 가로·세로는 이미지를 받아 봐야 알 수 있어, 처음에는 사진(FILL)으로 그리고 로드 후 바꾼다.
  const [loadedMode, setLoadedMode] = useState<ImageMode>('photo')
  const mode: ImageMode = imageUrl ? loadedMode : 'none'
  // 캐러셀에서 아직 화면에 들어오지 않은 카드는 이미지를 그리지 않는다(Carousel 의 eagerImageCount).
  const shouldRenderImage = useShouldRenderSlideImage()
  // 날짜 미확정이면 회색 '일정 미정'만 보이고 종료일·상태 배지는 없다(Figma 3840:15511).
  const isDateConfirmed = festival.isDateConfirmed
  const badge = isDateConfirmed
    ? getFestivalCardBadge(festival.startsOn, festival.endsOn, now)
    : null
  const hasImage = mode !== 'none'
  const style = SIZE_STYLE[size]

  return (
    <div
      className={cn(
        'relative overflow-hidden',
        style.card,
        hasImage
          ? 'bg-bg-tertiary'
          : ((festival.category && SEASON_BG[festival.category]) ?? 'bg-bg-tertiary')
      )}
    >
      {imageUrl && shouldRenderImage && (
        <>
          {mode === 'poster' && (
            <>
              <div className={cn('absolute', style.blur)}>
                <Image
                  src={imageUrl}
                  alt=""
                  aria-hidden
                  fill
                  sizes={style.photoSizes}
                  className="object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-black/25" />
            </>
          )}
          <div
            className={cn(
              'absolute',
              mode === 'poster' ? [style.poster, 'overflow-hidden'] : 'inset-0'
            )}
          >
            <Image
              src={imageUrl}
              alt={festival.name}
              fill
              sizes={mode === 'poster' ? style.posterSizes : style.photoSizes}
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
      {!hasImage && <TicketIcon className={cn('text-icon-secondary absolute', style.ticket)} />}
      {hasImage && (
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 bg-gradient-to-b from-black/0 to-black/70',
            style.gradient
          )}
        />
      )}

      <div
        className={cn(
          'bg-bg-primary absolute flex flex-col items-start whitespace-nowrap',
          style.dateBlock
        )}
      >
        <span
          className={cn(isDateConfirmed ? 'text-text-primary' : 'text-gray-400', style.startDate)}
        >
          {isDateConfirmed ? formatMonthDay(festival.startsOn) : '일정 미정'}
        </span>
        {isDateConfirmed && festival.endsOn && festival.endsOn !== festival.startsOn && (
          <span className="text-text-secondary text-[11px] leading-[1.4] font-medium tracking-[0.01em]">
            ~ {formatMonthDay(festival.endsOn)}
          </span>
        )}
      </div>

      {badge && (
        <span
          className={cn(
            'absolute rounded-full px-2.5 py-[5px] text-xs leading-[1.4] font-medium tracking-[0.01em] whitespace-nowrap',
            style.badge,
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
          'absolute flex flex-col',
          style.textBlock,
          hasImage ? 'text-text-primary-inverse' : 'text-text-primary'
        )}
      >
        <p className={cn('truncate leading-[1.5]', style.name)}>{festival.name}</p>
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
