'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Bell, Heart, Link2, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import type {
  CardNewsPartnerLinkResponse,
  CardNewsSpotResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { useRemoveFavorite, useUpdateFavoriteNotify } from '@/api/facades/spot-favorite'
import { CardBadge } from '@/components/ui/card/CardBadge'
import { useRequireLogin } from '@/hooks/useRequireLogin'
import { track } from '@/lib/analytics'
import { formatRecentRecord, withTopicParticle } from '@/lib/utils/cardNews'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { toStatusBadge } from '@/lib/utils/bloomStatus'
import { cn } from '@/lib/utils/cn'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { SafeImage } from '@/components/ui/display/SafeImage'

interface StoryActionCardProps {
  cardNewsId: number
  spot: CardNewsSpotResponse
  partnerLinks: CardNewsPartnerLinkResponse[]
}

const noopSubscribe = () => () => {}

const tileClass =
  'bg-bg-primary flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-xl py-3 text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-text-primary disabled:opacity-40'

// Figma 022b: 제휴 버튼 문구 최대 14자, 넘치면 말줄임(…). 서버는 글자 수를 막지 않는다.
const PARTNER_BUTTON_MAX = 14

function toPartnerButtonText(text: string) {
  const chars = Array.from(text)
  return chars.length > PARTNER_BUTTON_MAX
    ? `${chars.slice(0, PARTNER_BUTTON_MAX).join('')}…`
    : text
}

// SCR-022b 행동 카드(Card_행동). 슬라이드 맨 뒤에 앱이 붙인다.
// 큰 제목은 '지금 {첫 번째 명소}은/는?'(기획 회신 2026-12-12).
// 명소 사진이 없으면 사진 자리 없이, 최근 방문 기록이 없거나 30일이 넘으면 그 줄 없이 그린다.
export function StoryActionCard({ cardNewsId, spot, partnerLinks }: StoryActionCardProps) {
  const openSaveSpotDrawer = useDrawerStore((s) => s.openSaveSpotDrawer)
  const removeFavorite = useRemoveFavorite()
  const updateNotify = useUpdateFavoriteNotify()
  const requireLogin = useRequireLogin()
  const badge = toStatusBadge(spot.status)
  const location = spot.region ?? ''
  const imageUrl = toHttpsImageUrl(spot.thumbnailUrl)
  // 'n일 전'은 오늘 날짜로 정해져, 캐시된 서버 HTML 과 어긋나면 하이드레이션이 깨진다. 하이드레이션 뒤에만 그린다.
  const isHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
  const recentRecord = isHydrated ? formatRecentRecord(spot.latestRecordDate) : null

  // 찜 추가는 다른 화면과 같은 찜 시트(알림 토글 포함)를 거친다. 저장 뒤 상세가 다시 조회돼 상태가 맞춰진다.
  const openSave = () => openSaveSpotDrawer({ spotId: spot.spotId, name: spot.name, location })

  const trackAction = (action: 'save' | 'unsave' | 'alert_on' | 'alert_off') =>
    track('card_news_spot_action', { card_news_id: cardNewsId, spot_id: spot.spotId, action })

  const toggleFavorite = () => {
    trackAction(spot.favorited ? 'unsave' : 'save')
    requireLogin(() => {
      if (!spot.favorited) return openSave()
      removeFavorite.mutate(
        { spotId: spot.spotId },
        {
          onSuccess: () => toast('찜을 해제했어요'),
          onError: (err) => {
            console.error(err)
            toast.error('찜을 해제하지 못했어요')
          },
        }
      )
    }, '해당 장소를 찜하고 싶다면 로그인이 필요해요.')
  }

  // 알림은 찜에 종속이라 찜하지 않은 곳은 찜 시트를 연다.
  const toggleNotify = () => {
    trackAction(spot.favorited && spot.notifyEnabled ? 'alert_off' : 'alert_on')
    requireLogin(() => {
      if (!spot.favorited) return openSave()
      const next = !spot.notifyEnabled
      updateNotify.mutate(
        { spotId: spot.spotId, data: { enabled: next } },
        {
          onSuccess: () => toast(next ? '만개 알림을 켰어요' : '만개 알림을 껐어요'),
          onError: (err) => {
            console.error(err)
            toast.error('알림 설정을 바꾸지 못했어요')
          },
        }
      )
    }, '개화 알림을 받으려면 로그인이 필요해요.')
  }

  return (
    <div className="flex h-full flex-col gap-3.5 bg-green-50 px-6 pt-7 pb-6">
      <p className="text-text-primary text-2xl leading-[1.35] font-semibold break-keep">
        지금 {withTopicParticle(spot.name)}?
      </p>

      <Link
        href={`/spot/${spot.spotId}`}
        onClick={() =>
          track('card_news_spot_click', {
            card_news_id: cardNewsId,
            spot_id: spot.spotId,
            chip_order: spot.chipOrder,
            position: 'action_card',
          })
        }
        className="bg-bg-primary flex flex-col gap-2 rounded-xl px-3.5 py-3"
      >
        <div className="flex items-center gap-3">
          {imageUrl && (
            <div className="relative size-14 shrink-0 overflow-hidden rounded-lg">
              <SafeImage
                src={imageUrl}
                alt={spot.name}
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <p className="text-text-primary truncate text-base leading-[1.5] font-semibold tracking-[-0.005em]">
              {spot.name}
            </p>
            <div className="flex items-center gap-1.5">
              <p className="text-text-tertiary text-xs leading-[1.4] tracking-[-0.02em]">
                {location ? `${location} · 지금` : '지금'}
              </p>
              {badge.status && badge.statusVariant && (
                <CardBadge label={badge.status} variant={badge.statusVariant} />
              )}
            </div>
          </div>
        </div>
        {recentRecord && (
          <p className="text-text-tertiary text-xs leading-[1.4] font-medium tracking-[0.01em]">
            {recentRecord}
          </p>
        )}
      </Link>

      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={spot.favorited}
          onClick={toggleFavorite}
          disabled={removeFavorite.isPending}
          className={tileClass}
        >
          <Heart
            className={cn(
              'size-6',
              spot.favorited ? 'fill-brand-primary text-brand-primary' : 'text-icon-primary'
            )}
          />
          찜하기
        </button>
        <button
          type="button"
          aria-pressed={spot.favorited && spot.notifyEnabled}
          onClick={toggleNotify}
          disabled={updateNotify.isPending}
          className={tileClass}
        >
          <Bell
            className={cn(
              'size-6',
              spot.favorited && spot.notifyEnabled
                ? 'fill-brand-primary text-brand-primary'
                : 'text-icon-primary'
            )}
          />
          알림 받기
        </button>
        {/* 길찾기 = 외부 지도 앱(SCR-022b 명세). 카카오맵 길찾기 링크로 연다. */}
        <a
          onClick={() =>
            track('card_news_direction_click', { card_news_id: cardNewsId, spot_id: spot.spotId })
          }
          href={`https://map.kakao.com/link/to/${encodeURIComponent(spot.name)},${spot.latitude},${spot.longitude}`}
          target="_blank"
          rel="noreferrer noopener"
          className={tileClass}
        >
          <MapPin className="text-icon-primary size-6" />
          길찾기
        </a>
      </div>

      {/* 제휴 링크는 /go 를 거쳐야 클릭이 기록된다. '제휴' 표기 필수, 버튼 문구는 14자까지, 넘치면 말줄임(Figma 022b). */}
      {partnerLinks.map((link) => (
        <a
          key={link.linkId}
          href={`${process.env.NEXT_PUBLIC_API_URL ?? ''}${link.goPath}`}
          target="_blank"
          rel="noreferrer noopener sponsored"
          className="bg-bg-primary flex items-center gap-2 rounded-xl px-3.5 py-3"
        >
          <Link2 className="text-icon-primary size-6 shrink-0" />
          <span className="text-text-primary min-w-0 flex-1 truncate text-sm leading-[1.5] font-medium">
            {toPartnerButtonText(link.buttonText)}
          </span>
          <span className="bg-bg-secondary text-text-tertiary shrink-0 rounded-full px-2 py-0.5 text-[11px] leading-[1.4] font-medium tracking-[0.01em]">
            제휴
          </span>
        </a>
      ))}
    </div>
  )
}
