'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { useCardNewsDetail } from '@/api/facades/card-news'
import type {
  CardNewsDetailResponse,
  CardNewsSpotResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { SpotCard } from '@/components/ui/card/SpotCard'
import { QueryFeedback } from '@/components/ui/display/QueryFeedback'
import { Header } from '@/components/ui/layout/Header'
import { useCarousel } from '@/hooks/useEmblaCarousel'
import { useLocationSearch } from '@/hooks/useLocationSearch'
import { usePhotoCarouselImages } from '@/hooks/usePhotoCarouselImages'
import { track } from '@/lib/analytics'
import { getApiErrorStatus } from '@/lib/utils/apiError'
import {
  getCardNewsTitle,
  parseCardNewsEntry,
  toCardNewsSource,
  toCardNewsSpotCardProps,
} from '@/lib/utils/cardNews'
import { cn } from '@/lib/utils/cn'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { StoryActionCard } from './StoryActionCard'
import { useSpotAlerts } from './useSpotAlerts'

const overlayChipClass =
  'bg-bg-quaternary-80 text-text-primary-inverse rounded-full px-2.5 py-1 text-[11px] leading-[1.4] font-semibold tracking-[0.01em] whitespace-nowrap'

const ctaClass =
  'bg-brand-secondary text-text-primary-inverse flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl px-4 text-[15px] leading-[1.4] font-medium disabled:opacity-60'

// 상단 제목·분석 이벤트에 쓰는 진입 위치(?from=). 링크·알림으로 들어오면 없다.
const parseEntry = (search: string) => parseCardNewsEntry(new URLSearchParams(search).get('from'))

interface StoryDetailClientProps {
  id: number
  // 서버에서 받은 비로그인 기준 첫 응답. 조회 실패·없는 글이면 null 이고 클라이언트가 다시 조회한다.
  initialStory: CardNewsDetailResponse | null
}

// SCR-022a·b 계절 이야기 상세 / SCR-022c 이번 주 가볼 곳 상세. 유형(type)으로 화면을 나눈다.
export function StoryDetailClient({ id, initialStory }: StoryDetailClientProps) {
  const from = parseEntry(useLocationSearch())
  const {
    data: story,
    isLoading,
    isError,
    error,
    refetch,
  } = useCardNewsDetail(id, initialStory ?? undefined)
  const [captionOpen, setCaptionOpen] = useState(false)
  const { emblaRef, selectedIndex, scrollSnaps, scrollTo } = useCarousel()
  const { enableAll, isPending } = useSpotAlerts()

  const isRecommendation = story?.type === 'SPOT_RECOMMENDATION'
  const title = getCardNewsTitle(from, story?.type)
  // 숨긴 명소(visible=false)는 그리지 않는다. 남는 명소가 없으면 명소 없는 글로 본다(행동 카드·명소 목록·하단 버튼 없음).
  const spots = (story?.spots ?? []).filter((spot) => spot.visible)
  const isUrl = (url: string | null | undefined): url is string => !!url
  const slideImages = (story?.slides ?? [])
    .map((slide) => toHttpsImageUrl(slide.imageUrl))
    .filter(isUrl)
  // 슬라이드가 없으면 표지 1장으로 보여준다.
  const images =
    slideImages.length > 0 ? slideImages : [toHttpsImageUrl(story?.coverImageUrl)].filter(isUrl)
  // 계절 이야기는 마지막 슬라이드 뒤에 첫 연결 명소의 행동 카드를 붙인다(SCR-022b).
  const actionSpot = !isRecommendation ? spots[0] : undefined
  const slideCount = images.length + (actionSpot ? 1 : 0)
  const isOnActionCard = !!actionSpot && selectedIndex === slideCount - 1
  // 처음엔 첫 장만 받고, 다 받은 뒤 옆 장을 받는다 — 안 보이는 장이 첫 장(LCP)과 대역폭을 나눠 쓰지 않게.
  const { shouldRenderImage, onImageSettled } = usePhotoCarouselImages(
    slideCount,
    selectedIndex,
    false
  )
  const isLastSlide = slideCount > 0 && selectedIndex === slideCount - 1

  const storyId = story?.id
  const storyType = story?.type
  useEffect(() => {
    if (storyId === undefined || !storyType) return
    // 렌더의 from 은 하이드레이션 첫 렌더에서 비어 있어, 보내는 순간의 주소에서 직접 읽는다.
    track('card_news_view', {
      card_news_id: storyId,
      card_news_type: storyType,
      source: toCardNewsSource(parseEntry(window.location.search)),
    })
  }, [storyId, storyType])

  // 계절 이야기의 마지막 슬라이드(행동 카드가 있으면 행동 카드)가 보인 순간. 한 번만 보낸다.
  const lastSlideSent = useRef(false)
  useEffect(() => {
    if (lastSlideSent.current || storyId === undefined || storyType !== 'SEASON_STORY') return
    if (!isLastSlide) return
    lastSlideSent.current = true
    track('card_news_last_slide', { card_news_id: storyId })
  }, [isLastSlide, storyId, storyType])

  const trackSpotClick = (spot: CardNewsSpotResponse) =>
    track('card_news_spot_click', {
      card_news_id: id,
      spot_id: spot.spotId,
      chip_order: spot.chipOrder,
      position: 'detail',
    })
  const trackSpotAction =
    (spot: CardNewsSpotResponse) => (action: 'save' | 'unsave' | 'alert_on' | 'alert_off') =>
      track('card_news_spot_action', { card_news_id: id, spot_id: spot.spotId, action })
  // 하단 '알림 받기'는 찜 안 된 곳은 찜(알림 기본 켜짐), 찜했는데 알림이 꺼진 곳은 알림을 켠다(useSpotAlerts 와 같은 기준).
  const enableAllWithTracking = (targets: CardNewsSpotResponse[]) => {
    targets
      .filter((spot) => !spot.favorited || !spot.notifyEnabled)
      .forEach((spot) => trackSpotAction(spot)(spot.favorited ? 'alert_on' : 'save'))
    enableAll(targets)
  }

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <div className="h-12">
        <Header
          className="h-12"
          left={
            <div className="flex items-center gap-2">
              <LeftArrow />
              <h1 className="text-text-primary text-lg leading-[1.55] font-semibold tracking-[-0.005em]">
                {title}
              </h1>
            </div>
          }
          right={
            story?.sourceUrl ? (
              <a
                href={story.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                aria-label="인스타그램 원문 보기"
              >
                <ExternalLink className="text-icon-primary size-6" />
              </a>
            ) : undefined
          }
        />
      </div>

      {isLoading && <QueryFeedback state="loading" />}
      {isError &&
        (getApiErrorStatus(error) === 404 ? (
          <p className="text-text-tertiary py-24 text-center text-sm">볼 수 없는 글이에요</p>
        ) : (
          <QueryFeedback state="error" onRetry={() => void refetch()} />
        ))}

      {story && (
        <>
          {/* 인스타 원본(1080×1350)을 화면 폭 4:5 로. 좌우 스와이프 */}
          <div className="relative">
            <div ref={emblaRef} className="overflow-hidden">
              <div className="flex">
                {images.map((src, idx) => (
                  <div
                    key={src}
                    className="relative aspect-[4/5] min-w-0 flex-[0_0_100%] bg-gray-200"
                  >
                    {shouldRenderImage(idx) && (
                      <Image
                        src={src}
                        alt={idx === 0 ? story.title : ''}
                        fill
                        priority={idx === 0}
                        sizes="(max-width: 430px) 100vw, 430px"
                        className="object-cover"
                        onLoad={onImageSettled}
                        onError={onImageSettled}
                      />
                    )}
                  </div>
                ))}
                {actionSpot && (
                  <div className="aspect-[4/5] min-w-0 flex-[0_0_100%]">
                    <StoryActionCard
                      cardNewsId={story.id}
                      spot={actionSpot}
                      partnerLinks={story.partnerLinks}
                    />
                  </div>
                )}
              </div>
            </div>
            {slideCount > 0 && (
              <span className={cn(overlayChipClass, 'absolute right-5 bottom-3')}>
                {selectedIndex + 1} / {slideCount}
              </span>
            )}
          </div>

          {/* Indicator_스토리. 마지막 막대가 행동 카드다. 가볼 곳(022c)은 원본 1장이라 없다. */}
          {!isRecommendation && scrollSnaps.length > 1 && (
            <div className="flex justify-center gap-1.5 pt-3 pb-1">
              {scrollSnaps.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`${idx + 1}번 슬라이드`}
                  aria-current={idx === selectedIndex}
                  onClick={() => scrollTo(idx)}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    idx === selectedIndex ? 'bg-brand-secondary w-4' : 'bg-bg-tertiary w-1.5'
                  )}
                />
              ))}
            </div>
          )}

          {isRecommendation ? (
            spots.length > 0 && (
              // SCR-022c 번호별 명소. '지도로 보기'는 삭제 확정(기획 회신 2026-12-14).
              <section className="flex flex-col gap-1 pt-5 pb-4">
                <h2 className="text-text-primary px-4 text-lg leading-[1.6] font-bold">
                  이 게시물 속 명소 {spots.length}곳
                </h2>
                <ul>
                  {spots.map((spot) => (
                    <li key={spot.spotId} className="relative flex items-center pl-4">
                      <span className={overlayChipClass}>
                        {String(spot.chipOrder).padStart(2, '0')}
                      </span>
                      <div className="border-border-primary min-w-0 flex-1 border-b">
                        <SpotCard
                          spot={toCardNewsSpotCardProps(spot)}
                          showImage={!!spot.thumbnailUrl}
                          onOpen={() => trackSpotClick(spot)}
                          onAction={trackSpotAction(spot)}
                          rowLink
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )
          ) : (
            <section className="flex flex-col gap-2.5 pt-3 pb-4">
              {story.caption && (
                <div className="px-4">
                  <p
                    className={cn(
                      'text-text-secondary text-sm leading-[1.5] tracking-[-0.02em] whitespace-pre-line',
                      !captionOpen && 'line-clamp-2'
                    )}
                  >
                    {story.caption}
                  </p>
                  {!captionOpen && (
                    <button
                      type="button"
                      onClick={() => setCaptionOpen(true)}
                      className="text-text-tertiary cursor-pointer text-sm leading-[1.5]"
                    >
                      더보기
                    </button>
                  )}
                </div>
              )}
              {spots.length > 0 && (
                <>
                  <div className="px-4 pt-1.5">
                    <div className="bg-border-primary h-px" />
                  </div>
                  <h2 className="text-text-primary px-4 text-lg leading-[1.6] font-bold">
                    이 게시물 속 명소
                  </h2>
                  <ul>
                    {spots.map((spot) => (
                      <li key={spot.spotId} className="relative">
                        <SpotCard
                          spot={toCardNewsSpotCardProps(spot)}
                          showImage={!!spot.thumbnailUrl}
                          onOpen={() => trackSpotClick(spot)}
                          onAction={trackSpotAction(spot)}
                          rowLink
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}

          {/* 하단 CTA. 명소 없는 글은 마지막 슬라이드에서 끝낸다(기획 회신 2026-12-12). */}
          {spots.length > 0 && (
            <div className="border-border-primary bg-bg-primary fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[430px] border-t px-4 pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              {isRecommendation ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => enableAllWithTracking(spots)}
                  className={ctaClass}
                >
                  {spots.length}곳 모두 알림 받기
                </button>
              ) : isOnActionCard ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => enableAllWithTracking([spots[0]])}
                  className={ctaClass}
                >
                  {spots[0].name} 찜하고 알림 받기
                </button>
              ) : (
                <Link
                  href={`/spot/${spots[0].spotId}`}
                  onClick={() => trackSpotClick(spots[0])}
                  className={ctaClass}
                >
                  {spots[0].name} 지금 상태 보기
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
