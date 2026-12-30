'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { ProtectedLink } from '@/components/auth/ProtectedLink'
import Image from 'next/image'
import { useIsPageLoaded } from '@/hooks/useIsPageLoaded'
import type { MapLinkEvents } from '@/hooks/useMapPrefetch'
import { cn } from '@/lib/utils/cn'

interface NavProps {
  mapLinkEvents?: MapLinkEvents
  activeTab: 'map' | 'explore' | 'feed' | 'my' | 'none'
  // 피드 v8 은 어두운 배경 오버라이드(SCR-023 'Nav (어두운 배경 오버라이드)')를 쓴다.
  tone?: 'light' | 'dark'
  // 피드에서 아래로 스크롤하면 200ms 슬라이드로 숨긴다(SCR-023b).
  hidden?: boolean
}

export function Nav({ activeTab, mapLinkEvents, tone = 'light', hidden = false }: NavProps) {
  const itemClass = 'flex cursor-pointer flex-col items-center gap-1 justify-center'
  const isDark = tone === 'dark'
  // 어두운 배경에서는 아이콘을 흰색으로 바꾸고, 꺼진 탭은 흐리게(45%) 둔다.
  const iconClass = (tab: NavProps['activeTab']) =>
    cn(isDark && 'brightness-0 invert', activeTab === tab ? 'opacity-100' : isDark ? 'opacity-45' : 'opacity-50')
  const labelClass = (tab: NavProps['activeTab']) =>
    isDark
      ? activeTab === tab
        ? 'text-white'
        : 'text-white/45'
      : activeTab === tab
        ? 'text-black'
        : 'text-gray-400'
  // 지도에서는 검색 링크까지 한 큐로 관리한다. 나머지 화면은 load 뒤 자동 prefetch를 유지한다.
  const prefetch = useIsPageLoaded() && !mapLinkEvents ? 'auto' : false
  return (
    <nav
      aria-label="주요 메뉴"
      // 숨긴 동안 화면 밖 링크에 포커스·탭이 가지 않게 한다.
      inert={hidden}
      className={cn(
        'fixed right-0 bottom-0 left-0 z-10 mx-auto min-h-20 max-w-[430px] px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] transition-transform duration-200',
        isDark
          ? 'border-t border-white/8 bg-gray-950 backdrop-blur-[4px]'
          : 'border-border shadow-background border bg-white',
        hidden && 'translate-y-full'
      )}
    >
      <div className="flex justify-around text-sm">
        {/* 지도 */}
        <Link
          href="/map"
          prefetch={prefetch}
          {...mapLinkEvents}
          className={itemClass}
          aria-current={activeTab === 'map' ? 'page' : undefined}
        >
          <Image
            src={'/icons/explore.svg'}
            alt="지도"
            width={20}
            height={20}
            className={iconClass('map')}
          />
          <p className={labelClass('map')}>지도</p>
        </Link>

        {/* 추천 */}
        <Link
          href="/explore"
          prefetch={prefetch}
          {...mapLinkEvents}
          className={itemClass}
          aria-current={activeTab === 'explore' ? 'page' : undefined}
        >
          <Image
            src={'/icons/mapSearch.svg'}
            alt="탐색"
            width={20}
            height={20}
            className={iconClass('explore')}
          />
          <p className={labelClass('explore')}>탐색</p>
        </Link>

        {/* 플러스 버튼 (중앙) */}
        <ProtectedLink
          href="/record"
          prefetch={prefetch}
          {...mapLinkEvents}
          aria-label="기록 작성"
          className="bg-brand-secondary mt-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full"
        >
          <Plus size={20} className="text-white" />
        </ProtectedLink>

        {/* 피드 */}
        <Link
          href="/feed"
          prefetch={prefetch}
          {...mapLinkEvents}
          className={itemClass}
          aria-current={activeTab === 'feed' ? 'page' : undefined}
        >
          <Image
            src={'/icons/feed.svg'}
            alt="피드"
            width={20}
            height={20}
            className={iconClass('feed')}
          />
          <p className={labelClass('feed')}>피드</p>
        </Link>

        {/* My */}
        <Link
          href="/my"
          prefetch={prefetch}
          {...mapLinkEvents}
          className={itemClass}
          aria-current={activeTab === 'my' ? 'page' : undefined}
        >
          <div
            className={cn(
              'rounded-full p-1',
              isDark ? 'bg-gray-800' : 'bg-gray-200',
              // 어두운 배경의 My 아바타는 꺼져 있어도 흐리지 않는다(Figma: 라벨만 45%).
              activeTab === 'my' || isDark ? 'opacity-100' : 'opacity-50'
            )}
          >
            <Image src={'/icons/my.svg'} alt="My" width={18} height={18} />
          </div>
          <p className={labelClass('my')}>My</p>
        </Link>
      </div>
    </nav>
  )
}
