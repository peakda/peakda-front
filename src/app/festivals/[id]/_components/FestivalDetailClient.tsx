'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AlertCircle, Calendar, Clock, Globe, MapPin, Ticket } from 'lucide-react'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { Button } from '@/components/ui/button/Button'
import { TicketIcon } from '@/components/ui/icon/TicketIcon'
import { cn } from '@/lib/utils/cn'
import type { FestivalDetailResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { buildMapUrl } from '@/lib/utils/spotCta'
import {
  formatFestivalChipPeriod,
  getFestivalStatusChip,
  type FestivalStatusTone,
} from '@/lib/utils/festivalStatus'
import { track } from '@/lib/analytics'

// 히어로 영역(h-64 = 256px, 최대 너비 430px)을 1배율로도 못 채우면 저화질로 본다.
const HERO_MIN_WIDTH = 375
const HERO_MIN_HEIGHT = 256

// 세로 포스터는 잘리지 않게 FIT(contain)으로 넣고 뒤에 같은 이미지를 흐리게 깐다.
type HeroShape = 'landscape' | 'portrait' | 'lowRes'

function toHeroShape({ naturalWidth: w, naturalHeight: h }: HTMLImageElement): HeroShape {
  const isPortrait = h > w
  // 가로 사진은 너비를 꽉 채우고, 세로 포스터는 높이를 꽉 채운다 — 채우는 쪽 길이로 판정한다.
  if (isPortrait ? h < HERO_MIN_HEIGHT : w < HERO_MIN_WIDTH) return 'lowRes'
  return isPortrait ? 'portrait' : 'landscape'
}

// 한국관광콘텐츠랩 사진·정보로 만든 에디토리얼. 본문 끝에 출처를 표기한다(부여국화축제).
const KTO_CONTENT_LAB_FESTIVAL_IDS = [748]

// '2026-07-19' → '7월 19일'. 파싱 실패 시 원본 반환.
const formatDate = (iso: string) => {
  const [, m, d] = iso.split('-')
  return m && d ? `${Number(m)}월 ${Number(d)}일` : iso
}

// 히어로 칩 공통 크기(Figma Badge: h20 · 패딩 2/6 · Caption 1/Medium 12px)
const HERO_CHIP_BASE =
  'inline-flex h-5 items-center px-1.5 py-0.5 text-xs leading-[1.4] font-medium tracking-[0.01em]'

// 상태별 색은 기존 Badge 값 그대로(새 토큰 없음). 종료만 알약형.
const STATUS_CHIP_STYLES: Record<FestivalStatusTone, string> = {
  upcoming: 'rounded bg-pink-300 text-white',
  ongoing: 'rounded bg-green-50 text-green-300',
  endingSoon: 'rounded bg-pink-50 text-pink-600',
  ended: 'rounded-full bg-gray-300 text-gray-700',
}

// 개행으로 구분된 안내 텍스트를 줄 단위로 쪼갠다.
const toLines = (text?: string | null) =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

interface FestivalDetailClientProps {
  festival: FestivalDetailResponse
  // 이 HTML 을 만든 시각. 캐시된 HTML 과 하이드레이션 첫 렌더의 날짜 문구를 맞춘다(useHydrationSafeNow).
  renderedAt: number
}

// 본문은 서버(page.tsx)가 조회한 응답으로 그린다. 없는 id 는 서버에서 404 로 끝난다.
export function FestivalDetailClient({ festival, renderedAt }: FestivalDetailClientProps) {
  const router = useRouter()
  const { festivalId, name } = festival

  useEffect(() => {
    track('festival_view', { festival_id: festivalId, festival_name: name })
  }, [festivalId, name])

  const editorial = festival.editorial
  // 이미지가 없거나 저화질이면 목록 카드와 같은 분홍 배경 + 티켓 아이콘을 쓴다.
  const [heroShape, setHeroShape] = useState<HeroShape>('landscape')
  const heroImageUrl =
    editorial?.heroImageUrl && heroShape !== 'lowRes' ? editorial.heroImageUrl : null
  const now = useHydrationSafeNow(renderedAt)
  const statusChip = getFestivalStatusChip(festival.startsOn, festival.endsOn, now)

  const period = festival.startsOn
    ? [formatDate(festival.startsOn), festival.endsOn ? formatDate(festival.endsOn) : null]
        .filter(Boolean)
        .join(' ~ ')
    : null
  const place = festival.roadAddress ?? festival.venue
  const highlights = [...(editorial?.highlights ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
  const transitLines = toLines(editorial?.directionsTransit)
  const carLines = toLines(editorial?.directionsCar)

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-[calc(7rem+env(safe-area-inset-bottom))]">
      {/* 히어로 이미지 */}
      <div className="relative h-64 w-full">
        <Header left={<LeftArrow />} />
        {heroImageUrl ? (
          <>
            <div className="absolute inset-0 overflow-hidden">
              {heroShape === 'portrait' && (
                <Image
                  src={heroImageUrl}
                  alt=""
                  aria-hidden
                  fill
                  sizes="(max-width: 430px) 100vw, 430px"
                  className="scale-110 object-cover blur-xl"
                />
              )}
              <Image
                src={heroImageUrl}
                alt={festival.name}
                fill
                priority
                sizes="(max-width: 430px) 100vw, 430px"
                className={heroShape === 'portrait' ? 'object-contain' : 'object-cover'}
                onLoad={(e) => setHeroShape(toHeroShape(e.currentTarget))}
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/70" />
          </>
        ) : (
          <div className="bg-flower-lotus absolute inset-0">
            <TicketIcon className="text-icon-secondary absolute top-18 left-1/2 size-14 -translate-x-1/2" />
          </div>
        )}

        <div className="absolute right-0 bottom-0 left-0 flex flex-col gap-1.5 p-4">
          <div className="flex items-center gap-1">
            {festival.startsOn && (
              <span
                className={cn(
                  HERO_CHIP_BASE,
                  'bg-bg-quaternary-80 text-text-primary-inverse rounded'
                )}
              >
                {formatFestivalChipPeriod(festival.startsOn, festival.endsOn)}
              </span>
            )}
            {statusChip && (
              <span className={cn(HERO_CHIP_BASE, STATUS_CHIP_STYLES[statusChip.tone])}>
                {statusChip.label}
              </span>
            )}
          </div>
          <h1
            className={cn('text-xl font-bold', heroImageUrl ? 'text-white' : 'text-text-primary')}
          >
            {festival.name}
          </h1>
          <span
            className={cn(
              'flex items-center gap-1 text-sm',
              heroImageUrl ? 'text-white/80' : 'text-text-secondary'
            )}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {place}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-4 py-4">
        {/* 소개 텍스트 */}
        {editorial?.hook && (
          <p className="text-text-secondary text-sm leading-[1.5]">{editorial.hook}</p>
        )}

        {/* 핵심 정보: 기간 / 장소 / 요금 / 시간 / 주의사항 — 값이 없는 행은 렌더하지 않는다 */}
        <div className="flex flex-col gap-2">
          <h2 className="text-text-primary text-base font-semibold">핵심 정보</h2>
          <div className="divide-border-primary flex flex-col divide-y divide-dashed">
            {period && (
              <InfoRow
                icon={<Calendar className="h-4 w-4" />}
                label="기간"
                value={period}
                note={editorial?.periodNote}
              />
            )}
            <InfoRow
              icon={<MapPin className="h-4 w-4" />}
              label="장소"
              value={place}
              note={editorial?.placeNote}
            />
            {editorial?.admissionFee && (
              <InfoRow
                icon={<Ticket className="h-4 w-4" />}
                label="요금"
                value={editorial.admissionFee}
                note={editorial.admissionFeeNote}
              />
            )}
            {editorial?.operatingHours && (
              <InfoRow
                icon={<Clock className="h-4 w-4" />}
                label="시간"
                value={editorial.operatingHours}
                note={editorial.operatingHoursNote}
              />
            )}
            {editorial?.caution && (
              <InfoRow
                icon={<AlertCircle className="h-4 w-4" />}
                label="주의"
                value={editorial.caution}
                note={editorial.cautionNote}
                tone="warning"
              />
            )}
          </div>
        </div>
      </div>

      {/* 주요 볼거리 */}
      {highlights.length > 0 && (
        <div className="border-border-primary flex flex-col gap-2 border-t px-4 py-4">
          <h2 className="text-text-primary text-base font-semibold">주요 볼거리</h2>
          <ul className="flex flex-col gap-2">
            {highlights.map((highlight) => (
              <li key={highlight.sortOrder} className="flex items-start gap-2">
                <span className="bg-text-tertiary mt-2 h-1 w-1 shrink-0 rounded-full" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-text-primary text-sm font-medium">{highlight.title}</span>
                  <span className="text-text-secondary text-sm leading-[1.5]">
                    {highlight.body}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 오시는 방법 */}
      {(transitLines.length > 0 || carLines.length > 0) && (
        <div className="border-border-primary flex flex-col gap-3 border-t px-4 py-4">
          <h2 className="text-text-primary text-base font-semibold">오시는 방법</h2>
          {transitLines.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-text-primary text-sm font-medium">대중교통</span>
              {transitLines.map((line) => (
                <p key={line} className="text-text-secondary text-sm leading-[1.5]">
                  {line}
                </p>
              ))}
            </div>
          )}
          {carLines.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-text-primary text-sm font-medium">자가 차량</span>
              {carLines.map((line) => (
                <p key={line} className="text-text-secondary text-sm leading-[1.5]">
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 공식 홈페이지 — 응답에 연락처 필드가 없어 홈페이지 링크로 대체한다 */}
      {festival.homepageUrl && (
        <div className="flex flex-col gap-2 px-4 py-4">
          <h2 className="text-text-primary text-base font-semibold">공식 홈페이지</h2>
          <a
            href={festival.homepageUrl}
            target="_blank"
            rel="noreferrer noopener"
            onClick={() => track('festival_homepage_click', { festival_id: festivalId })}
            className="text-text-secondary flex items-center gap-1.5 text-sm underline"
          >
            <Globe className="h-4 w-4 shrink-0" />
            {festival.homepageUrl}
          </a>
        </div>
      )}

      {/* 출처 표기 — 큐레이션 상세 푸터와 같은 모양 */}
      {KTO_CONTENT_LAB_FESTIVAL_IDS.includes(festivalId) && (
        <p className="text-text-tertiary py-5 text-center text-[11px]">
          {heroImageUrl ? '관광정보·사진' : '관광정보'} ⓒ한국관광콘텐츠랩
        </p>
      )}

      {/* 하단 CTA */}
      <div className="fixed right-0 bottom-0 left-0 z-10 mx-auto flex max-w-107.5 items-center gap-3 border-t border-gray-100 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <Button
          variant="filled"
          color="primary"
          size="lg"
          className="flex-1"
          onClick={() => router.push(buildMapUrl({ ...festival, query: place ?? festival.name }))}
        >
          지도에서 보기
        </Button>
      </div>
    </div>
  )
}

function InfoRow({
  icon,
  label,
  value,
  note,
  tone = 'default',
}: {
  icon: React.ReactNode
  label: string
  value: string
  note?: string | null
  tone?: 'default' | 'warning'
}) {
  const isWarning = tone === 'warning'
  return (
    <div className="flex items-start gap-2 py-3 first:pt-0 last:pb-0">
      <span className={cn('mt-0.5 shrink-0', isWarning ? 'text-warning' : 'text-text-tertiary')}>
        {icon}
      </span>
      <span className="text-text-tertiary w-10 shrink-0 text-sm">{label}</span>
      <div className="flex flex-1 flex-col gap-0.5">
        <span
          className={cn(
            'text-sm leading-[1.5]',
            isWarning ? 'text-warning font-medium' : 'text-text-primary'
          )}
        >
          {value}
        </span>
        {note && <span className="text-text-tertiary text-xs leading-[1.5]">{note}</span>}
      </div>
    </div>
  )
}
