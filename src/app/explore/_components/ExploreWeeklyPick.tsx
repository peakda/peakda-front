'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCurationDetail } from '@/api/facades/explore'
import type { CurationCardResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { track } from '@/lib/analytics'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import { ExploreSectionHeader } from './ExploreSectionHeader'

const PLACEHOLDER_IMAGE = '/images/exploreEmpty.jpg'

// SCR-022 v4 명세 01 · Notion 운영 계획 1절: 장소 칩은 등록 순서로 최대 4개.
const MAX_PLACE_CHIPS = 4

interface ExploreWeeklyPickProps {
  curation: CurationCardResponse
}

// SCR-022 v4 '이번 주 가볼 곳'(가로형 큐레이션). 표지·제목 → 큐레이션 상세, 번호-명소 칩 → 장소 상세.
// Figma 의 '강원 · 명소 4곳' 중 지역은 큐레이션에 지역 값이 없어 '명소 n곳'만 보여준다.
export function ExploreWeeklyPick({ curation }: ExploreWeeklyPickProps) {
  // 카드 목록 응답에는 명소(챕터)가 없어 상세를 한 번 더 받는다. 받기 전·실패 시에는 칩 없이 그린다.
  const { data: detail } = useCurationDetail(curation.id)
  const places = [...(detail?.chapters ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)

  // Figma 노출 예외: 대표 추천에 연결된 명소가 없으면 섹션을 숨긴다.
  if (detail && !places.some((place) => place.spotId != null)) return null

  const onOpen = () =>
    track('explore_card_click', {
      section: 'weekly_pick',
      item_id: curation.id,
      position: 0,
      view: 'main',
    })

  return (
    <section className="flex flex-col gap-3 px-4 pt-5 pb-6">
      {/* 전체 보기(SCR-022g)는 아직 없어 가장 가까운 기존 화면인 절정 목록으로 보낸다. */}
      <ExploreSectionHeader
        title="이번 주 가볼 곳"
        href="/explore/spots?section=PEAK_NOW"
        section="weekly_pick"
      />
      <div className="bg-bg-secondary flex items-start gap-3 rounded-xl p-3">
        <Link
          href={`/creators/${curation.id}`}
          onClick={onOpen}
          className="relative h-30 w-24 shrink-0 overflow-hidden rounded-lg"
        >
          <Image
            src={toHttpsImageUrl(curation.heroImageUrl) ?? PLACEHOLDER_IMAGE}
            alt={curation.title}
            fill
            sizes="96px"
            className="object-cover"
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <Link
            href={`/creators/${curation.id}`}
            onClick={onOpen}
            className="text-text-primary line-clamp-2 text-base leading-[1.5] font-semibold tracking-[-0.005em]"
          >
            {curation.title}
          </Link>
          {places.length > 0 && (
            <>
              <p className="text-text-tertiary text-xs leading-[1.4] tracking-[-0.02em]">
                명소 {places.length}곳
              </p>
              <ul className="flex flex-wrap gap-1">
                {places.slice(0, MAX_PLACE_CHIPS).map((place, idx) => {
                  const label = `${String(idx + 1).padStart(2, '0')} ${place.placeName}`
                  const chipClass =
                    'bg-bg-primary text-text-secondary block rounded-full px-2 py-[3px] text-[11px] leading-[1.4] tracking-[0.01em] whitespace-nowrap'
                  return (
                    <li key={`${place.sortOrder}-${place.placeName}`}>
                      {place.spotId != null ? (
                        <Link href={`/spot/${place.spotId}`} className={chipClass}>
                          {label}
                        </Link>
                      ) : (
                        <span className={chipClass}>{label}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
