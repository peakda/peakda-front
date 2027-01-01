'use client'

import { useSyncExternalStore } from 'react'
import Image from 'next/image'
import { useWinterSummary } from '@/api/facades/winter'
import { WinterMiniBoard } from '@/components/ui/display/WinterMiniBoard'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { useIsLoggedIn } from '@/hooks/useIsLoggedIn'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'
import { toWinterBanner } from '@/lib/utils/winterBingo'
import { isWinterConnected } from '@/lib/winterApp'

const noopSubscribe = () => () => {}

interface ExploreWinterBannerProps {
  renderedAt: number
}

// 겨울 이벤트 배너 (PRM-E01 · E03). 비로그인은 테스트 전 배너만, 로그인하면 진행한 만큼 내용이 바뀐다.
export function ExploreWinterBanner({ renderedAt }: ExploreWinterBannerProps) {
  const now = useHydrationSafeNow(renderedAt)
  const isHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
  const isLoggedIn = useIsLoggedIn()
  const { data: summary, isError } = useWinterSummary()

  if (!isWinterConnected()) return null

  const guestBanner = toWinterBanner(null, now)
  // 로그인 여부와 진행 상태를 알기 전에는 자리만 비워 두어 아래 내용이 밀리지 않게 한다.
  // 마감 뒤에는 대부분 보여줄 것이 없어 자리도 두지 않는다.
  if (!isHydrated || (isLoggedIn && !summary)) {
    return guestBanner && !isError ? <div aria-hidden className="h-39.5" /> : null
  }

  const banner = isLoggedIn && summary ? toWinterBanner(summary, now) : guestBanner
  if (!banner) return null

  return (
    <div className="px-5 pt-3 pb-4">
      {/* 별도 앱으로 가는 링크라 <Link> 대신 일반 <a> 로 전체 로드한다. */}
      <a
        href={banner.href}
        className="flex min-h-32.5 items-center gap-2.5 rounded-3xl bg-green-700 py-4 pr-3.5 pl-4.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#30693b]"
        onClick={() => track('winter_banner_click', { state: banner.state }, { beacon: true })}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1 break-keep">
          <span className="text-[11px] leading-[1.4] font-semibold tracking-[0.01em] text-[#c7e5ad]">
            {banner.caption}
          </span>
          <span className="text-lg leading-[1.6] font-bold whitespace-pre-line text-white">
            {banner.title}
          </span>
          <span className="text-xs leading-[1.4] tracking-[-0.02em] text-[#d9edc7]">
            {banner.description}
          </span>
        </span>
        {banner.stampKey ? (
          <Image
            src={`/winter/bingo/${banner.stampKey}.webp`}
            alt=""
            width={71}
            height={71}
            className={cn(
              'shrink-0 rounded-full bg-white',
              banner.state === 'entered' ? 'size-17 p-1' : 'size-20 p-1.25'
            )}
          />
        ) : (
          <WinterMiniBoard
            filledKeys={banner.filledKeys}
            className="size-21 rounded-[10px] p-1.5"
          />
        )}
      </a>
    </div>
  )
}
