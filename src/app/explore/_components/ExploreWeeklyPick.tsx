'use client'

import Image from 'next/image'
import Link from 'next/link'
import type { CardNewsFeaturedResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { track } from '@/lib/analytics'
import { toCardNewsHref } from '@/lib/utils/cardNews'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { ExploreSectionHeader } from './ExploreSectionHeader'

const PLACEHOLDER_IMAGE = '/images/exploreEmpty.jpg'

interface ExploreWeeklyPickProps {
  featured: CardNewsFeaturedResponse
}

// SCR-022 v4 '이번 주 가볼 곳'(카드뉴스 대표 명소 추천). 표지·제목 → 게시물 상세(SCR-022c), 번호-명소 칩 → 장소 상세.
// 칩은 서버가 칩 순서대로 최대 4개, 숨긴 명소를 뺀 채로 준다. 보여 줄 명소가 없으면 featured 자체가 null 이다.
export function ExploreWeeklyPick({ featured }: ExploreWeeklyPickProps) {
  const { card, spots, regionText } = featured
  const href = toCardNewsHref(card.id, 'weekly')
  const onOpen = () =>
    track('explore_card_click', {
      section: 'weekly_pick',
      item_id: card.id,
      position: 0,
      view: 'main',
    })

  return (
    <section className="flex flex-col gap-3 px-4 pt-5 pb-6">
      {/* 전체 보기 → SCR-022g 이번 주 가볼 곳 목록 */}
      <ExploreSectionHeader title="이번 주 가볼 곳" href="/explore/weekly" section="weekly_pick" />
      <div className="bg-bg-secondary flex items-start gap-3 rounded-xl p-3">
        <Link
          href={href}
          onClick={onOpen}
          className="relative h-30 w-24 shrink-0 overflow-hidden rounded-lg"
        >
          <Image
            src={toHttpsImageUrl(card.coverImageUrl) ?? PLACEHOLDER_IMAGE}
            alt={card.title}
            fill
            sizes="96px"
            className="object-cover"
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <Link
            href={href}
            onClick={onOpen}
            className="text-text-primary line-clamp-2 text-base leading-[1.5] font-semibold tracking-[-0.005em] whitespace-pre-line"
          >
            {card.title}
          </Link>
          {/* 연결 명소의 시·도를 알 수 없으면 regionText 가 null 이라 '명소 n곳'만 보인다. */}
          <p className="text-text-tertiary text-xs leading-[1.4] tracking-[-0.02em]">
            {regionText ? `${regionText} · ` : ''}명소 {spots.length}곳
          </p>
          <ul className="flex flex-wrap gap-1">
            {spots.map((spot) => (
              <li key={spot.spotId}>
                <Link
                  href={`/spot/${spot.spotId}`}
                  onClick={() =>
                    track('card_news_spot_click', {
                      card_news_id: card.id,
                      spot_id: spot.spotId,
                      chip_order: spot.chipOrder,
                      position: 'main_chip',
                    })
                  }
                  className="bg-bg-primary text-text-secondary block rounded-full px-2 py-[3px] text-[11px] leading-[1.4] tracking-[0.01em] whitespace-nowrap"
                >
                  {String(spot.chipOrder).padStart(2, '0')} {spot.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
