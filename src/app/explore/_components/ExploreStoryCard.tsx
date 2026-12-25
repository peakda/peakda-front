import Image from 'next/image'
import Link from 'next/link'
import type { CurationCardResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { cn } from '@/lib/utils/cn'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'

const PLACEHOLDER_IMAGE = '/images/exploreEmpty.jpg'

interface ExploreStoryCardProps {
  curation: CurationCardResponse
  // large: '이번 주 계절 이야기'(280×350) / small: '알고 가면 다른 계절' 2열 그리드(4:5)
  size: 'large' | 'small'
  onOpen?: () => void
  priority?: boolean
}

// Figma Card_스토리표지. 인스타 카드뉴스 API 가 없어 큐레이션 표지·제목으로 채운다.
// 카드뉴스 전용 값(시리즈·장수 오버레이 칩, 발행일, 연결 명소)은 큐레이션에 없어 그리지 않는다.
export function ExploreStoryCard({ curation, size, onOpen, priority }: ExploreStoryCardProps) {
  const isLarge = size === 'large'
  return (
    <Link
      href={`/creators/${curation.id}`}
      onClick={onOpen}
      className={cn('flex flex-col items-start', isLarge ? 'w-70 gap-2.5' : 'w-full gap-1.5')}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden',
          isLarge ? 'h-[350px] rounded-xl' : 'aspect-[4/5] rounded-[10px]'
        )}
      >
        <Image
          src={toHttpsImageUrl(curation.heroImageUrl) ?? PLACEHOLDER_IMAGE}
          alt={curation.title}
          fill
          priority={priority}
          sizes={isLarge ? '280px' : '(max-width: 430px) 50vw, 200px'}
          className="object-cover"
        />
      </div>
      {isLarge ? (
        <div className="flex w-full min-w-0 items-center gap-1.5">
          <p className="text-text-primary min-w-0 truncate text-sm leading-[1.5] font-bold">
            {curation.title}
          </p>
          <p className="text-text-tertiary max-w-[50%] shrink-0 truncate text-xs leading-[1.4] font-medium tracking-[-0.02em]">
            {curation.weekLabel}
          </p>
        </div>
      ) : (
        <>
          <p className="text-text-primary line-clamp-2 text-sm leading-[1.5] font-bold">
            {curation.title}
          </p>
          <p className="text-text-tertiary line-clamp-1 text-xs leading-[1.4] tracking-[-0.02em]">
            {curation.subtitle ?? curation.weekLabel}
          </p>
        </>
      )}
    </Link>
  )
}
