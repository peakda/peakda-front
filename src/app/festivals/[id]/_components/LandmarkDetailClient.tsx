'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import type { FestivalDetailResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { Header } from '@/components/ui/layout/Header'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { Button } from '@/components/ui/button/Button'
import { SafeImage } from '@/components/ui/display/SafeImage'
import { TicketIcon } from '@/components/ui/icon/TicketIcon'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { cn } from '@/lib/utils/cn'
import { buildMapUrl } from '@/lib/utils/spotCta'
import { getFestivalStatusChip } from '@/lib/utils/festivalStatus'
import {
  formatLandmarkDate,
  hasConfirmedLandmarkEnd,
  landmarkPeriod,
  toTreePeriodCard,
} from '@/lib/utils/landmark'
import { track } from '@/lib/analytics'
import { LandmarkSummaryCard } from '@/app/festivals/[id]/_components/LandmarkSummaryCard'
import { LandmarkDateRule, LandmarkTiming } from '@/app/festivals/[id]/_components/LandmarkTiming'

const PLACE_LABEL = { OUTDOOR: '야외', COMMERCIAL: '상업 시설', STORE: '매장' } as const
const STORE_LABEL = { CAFE: '카페', RESTAURANT: '음식점', SHOP: '상점' } as const
const ENTRY_LABEL = {
  ALLOWED: '해 뜨기 전 입장 가능',
  NOT_ALLOWED: '해 뜨기 전 입장 불가',
  UNKNOWN: '해 뜨기 전 입장 여부 미확인',
} as const
// 점등 시각을 모르면(UNCONFIRMED) 값을 비워 줄을 숨긴다.
const LIGHT_LABEL = {
  CONFIRMED: '점등 시각 확인',
  UNCONFIRMED: null,
  ALWAYS: '운영 시간 내내 점등',
} as const
const USAGE_LABEL = {
  ORDER_REQUIRED: '주문 후 이용',
  FREE_VIEWING: '자유 관람',
  VISIBLE_OUTSIDE: '외부에서 관람 가능',
} as const
const PARKING_LABEL = { FREE: '무료', PAID: '유료', UNKNOWN: '요금 미확인' } as const
const WEEKDAY_LABEL = {
  MONDAY: '월요일',
  TUESDAY: '화요일',
  WEDNESDAY: '수요일',
  THURSDAY: '목요일',
  FRIDAY: '금요일',
  SATURDAY: '토요일',
  SUNDAY: '일요일',
} as const
const SOURCE_LABEL = {
  OFFICIAL: '공식',
  FACILITY: '시설',
  EVENT: '행사',
  STORE: '매장',
  ARTICLE: '기사',
} as const

interface LandmarkDetailClientProps {
  festival: FestivalDetailResponse
  // 이 HTML 을 만든 시각. 캐시된 HTML 과 하이드레이션 첫 렌더의 날짜 문구를 맞춘다(useHydrationSafeNow).
  renderedAt: number
}

export function LandmarkDetailClient({ festival, renderedAt }: LandmarkDetailClientProps) {
  const router = useRouter()
  const { festivalId, name, landmark, editorial } = festival
  const isTree = festival.kind === 'TREE'
  const photos = landmark?.photoUrls ?? []
  // 사진이 없으면 목록 카드와 같은 분홍 배경 + 티켓 아이콘을 쓴다.
  const hero = photos[0] ?? editorial?.heroImageUrl
  const heroChipClass = cn(
    'rounded px-2 py-1',
    hero ? 'bg-black/40' : 'bg-bg-quaternary-80 text-text-primary-inverse'
  )
  const now = useHydrationSafeNow(renderedAt)
  const status =
    hasConfirmedLandmarkEnd(festival) && isTree && festival.endsOn
      ? getFestivalStatusChip(festival.startsOn, festival.endsOn, now)
      : null
  const periodCard = isTree ? toTreePeriodCard(festival, now) : null
  const highlights = [...(editorial?.highlights ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)

  useEffect(() => {
    track('festival_view', { festival_id: festivalId, festival_name: name })
  }, [festivalId, name])

  return (
    <div className="bg-bg-primary relative flex min-h-screen flex-col pb-[calc(7rem+env(safe-area-inset-bottom))]">
      <div className="relative h-64 bg-gray-200">
        {hero ? (
          <>
            <SafeImage
              src={hero}
              alt={name}
              fill
              priority
              sizes="(max-width: 430px) 100vw, 430px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/70" />
          </>
        ) : (
          <div className="bg-flower-lotus absolute inset-0">
            <TicketIcon className="text-icon-secondary absolute top-18 left-1/2 size-14 -translate-x-1/2" />
          </div>
        )}
        <Header left={<LeftArrow />} />
        <div
          className={cn(
            'absolute right-0 bottom-0 left-0 flex flex-col gap-2 p-4',
            hero ? 'text-white' : 'text-text-primary'
          )}
        >
          <div className="flex flex-wrap gap-2 text-xs">
            <span className={heroChipClass}>{isTree ? '트리 명소' : '일출 명소'}</span>
            {landmark?.placeType && (
              <span className={heroChipClass}>{PLACE_LABEL[landmark.placeType]}</span>
            )}
            {landmark?.storeType && (
              <span className={heroChipClass}>{STORE_LABEL[landmark.storeType]}</span>
            )}
            {status && <span className={heroChipClass}>{status.label}</span>}
          </div>
          <h1 className="text-xl font-bold">{name}</h1>
          <p className={cn('text-sm', !hero && 'text-text-secondary')}>
            {landmark?.regionLabel ?? festival.roadAddress ?? festival.venue}
          </p>
        </div>
      </div>
      {/* 시각이나 전시 기간을 먼저 볼 수 있게 사진 바로 아래에 둔다 (SCR-025s). */}
      {!isTree && <LandmarkTiming key={festivalId} festival={festival} renderedAt={renderedAt} />}
      {periodCard && (
        <LandmarkSection title="관람 안내">
          <LandmarkSummaryCard
            main={periodCard}
            side={periodCard.status ? { label: '전시 상태', value: periodCard.status } : null}
            note={periodCard.note}
          />
        </LandmarkSection>
      )}

      {(editorial?.hook || (hero && landmark?.photoCredit)) && (
        <div className="border-border-primary flex flex-col gap-3 border-t px-4 py-5">
          {editorial?.hook && (
            <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line">
              {editorial.hook}
            </p>
          )}
          {hero && landmark?.photoCredit && (
            <p className="text-text-tertiary text-xs">{landmark.photoCredit}</p>
          )}
        </div>
      )}

      <LandmarkSection title="핵심 정보">
        <dl className="flex flex-col gap-3">
          {/* 전시 기간은 위 카드에 있어 덧붙인 안내만 적는다. */}
          {isTree && (
            <DetailRow
              label="전시 기간"
              value={periodCard ? editorial?.periodNote : landmarkPeriod(festival)}
              note={periodCard ? null : editorial?.periodNote}
            />
          )}
          <DetailRow label="관람 지점" value={festival.venue} note={editorial?.placeNote} />
          <DetailRow label="주소" value={festival.roadAddress} />
          {!isTree && (
            <DetailRow label="새벽 입장" value={ENTRY_LABEL[landmark?.preDawnEntry ?? 'UNKNOWN']} />
          )}
          <DetailRow
            label="운영 시간"
            value={editorial?.operatingHours}
            note={editorial?.operatingHoursNote}
          />
          <DetailRow
            label="요금"
            value={landmark?.freeAdmission ? '무료' : editorial?.admissionFee}
            note={editorial?.admissionFeeNote}
          />
          {isTree && (
            <>
              <DetailRow
                label="점등"
                value={LIGHT_LABEL[landmark?.lightingStatus ?? 'UNCONFIRMED']}
                note={landmark?.lightingNote}
              />
              {landmark?.lightingStatus === 'CONFIRMED' && (
                <DetailRow
                  label="점등 시간"
                  value={[landmark.lightsOnAt?.slice(0, 5), landmark.lightsOffAt?.slice(0, 5)]
                    .filter(Boolean)
                    .join(' ~ ')}
                />
              )}
              <DetailRow
                label="이용 조건"
                value={landmark?.usageConditions.map((value) => USAGE_LABEL[value]).join(' · ')}
              />
            </>
          )}
          <DetailRow
            label="쉬는 요일"
            value={landmark?.closedWeekdays.map((value) => WEEKDAY_LABEL[value]).join(' · ')}
          />
          <DetailRow label="정기 휴무" value={landmark?.closedDaysNote} />
          <DetailRow label="주의사항" value={editorial?.caution} note={editorial?.cautionNote} />
        </dl>
      </LandmarkSection>

      {isTree && <LandmarkTiming key={festivalId} festival={festival} renderedAt={renderedAt} />}

      {!!landmark?.checks.length && (
        <LandmarkSection title="방문 전 확인">
          {landmark.checks.map((check, index) => (
            <div key={index} className="flex flex-col gap-1 text-sm">
              <h3 className="text-text-primary font-medium">{check.title}</h3>
              <p className="text-text-secondary whitespace-pre-line">{check.body}</p>
            </div>
          ))}
        </LandmarkSection>
      )}

      {!!landmark?.dateRules.length && (
        <LandmarkSection title="날짜별 안내">
          {landmark.dateRules.map((rule, index) => (
            <LandmarkDateRule key={index} rule={rule} />
          ))}
        </LandmarkSection>
      )}

      {highlights.length > 0 && (
        <LandmarkSection title={isTree ? '주요 볼거리' : '즐기는 법'}>
          {highlights.map((highlight) => (
            <div key={highlight.sortOrder} className="flex flex-col gap-1 text-sm">
              <h3 className="text-text-primary font-medium">{highlight.title}</h3>
              <p className="text-text-secondary whitespace-pre-line">{highlight.body}</p>
            </div>
          ))}
        </LandmarkSection>
      )}

      {(editorial?.directionsTransit ||
        editorial?.directionsCar ||
        landmark?.parkingName ||
        landmark?.parkingAddress ||
        landmark?.parkingFee ||
        landmark?.parkingNote) && (
        <LandmarkSection title="오시는 방법">
          <dl className="flex flex-col gap-3">
            <DetailRow label="대중교통" value={editorial?.directionsTransit} />
            <DetailRow label="자가 차량" value={editorial?.directionsCar} />
            <DetailRow
              label="주차장"
              value={landmark?.parkingName}
              note={landmark?.parkingAddress}
            />
            <DetailRow
              label="주차 요금"
              value={landmark?.parkingFee ? PARKING_LABEL[landmark.parkingFee] : null}
            />
            <DetailRow label="주차 안내" value={landmark?.parkingNote} />
          </dl>
        </LandmarkSection>
      )}

      {!!landmark?.events.length && (
        <LandmarkSection title="함께 즐기는 행사">
          {landmark.events.map((event) => (
            <Link
              key={event.festivalId}
              href={`/festivals/${event.festivalId}`}
              className="bg-bg-secondary flex flex-col gap-1 rounded-xl p-3 text-sm"
            >
              <span className="text-text-primary font-medium">{event.name}</span>
              <span className="text-text-secondary">
                {formatLandmarkDate(event.startsOn)} ~ {formatLandmarkDate(event.endsOn)}
              </span>
            </Link>
          ))}
        </LandmarkSection>
      )}

      {photos.length > 1 && (
        <LandmarkSection title="명소 사진">
          {photos.slice(1).map((url, index) => (
            <div
              key={`${index}-${url}`}
              className="relative h-56 overflow-hidden rounded-xl bg-gray-100"
            >
              <SafeImage
                src={url}
                alt={`${name} 사진 ${index + 2}`}
                fill
                sizes="(max-width: 430px) 100vw, 430px"
                loading="lazy"
                className="object-cover"
              />
            </div>
          ))}
          {landmark?.photoCredit && (
            <p className="text-text-tertiary text-xs">{landmark.photoCredit}</p>
          )}
        </LandmarkSection>
      )}

      {(festival.homepageUrl || !!landmark?.sources.length) && (
        <LandmarkSection title="정보 출처">
          {festival.homepageUrl && (
            <a
              href={festival.homepageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-secondary text-sm underline"
              onClick={() => track('festival_homepage_click', { festival_id: festivalId })}
            >
              공식 홈페이지
            </a>
          )}
          {landmark?.sources.map((source, index) => (
            <div key={index} className="flex flex-col gap-1 text-sm">
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-secondary underline"
              >
                {SOURCE_LABEL[source.sourceType]} · {source.name}
              </a>
              <p className="text-text-tertiary text-xs">
                {formatLandmarkDate(source.verifiedOn)} 확인
              </p>
            </div>
          ))}
        </LandmarkSection>
      )}

      <div className="fixed right-0 bottom-0 left-0 z-10 mx-auto flex max-w-107.5 border-t border-gray-100 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <Button
          variant="filled"
          color="primary"
          size="lg"
          className="flex-1"
          onClick={() =>
            router.push(
              buildMapUrl({ ...festival, query: festival.roadAddress ?? festival.venue ?? name })
            )
          }
        >
          지도에서 보기
        </Button>
      </div>
    </div>
  )
}

interface LandmarkSectionProps {
  title: string
  children: ReactNode
}
function LandmarkSection({ title, children }: LandmarkSectionProps) {
  return (
    <section className="border-border-primary flex flex-col gap-3 border-t px-4 py-5">
      <h2 className="text-text-primary text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

interface DetailRowProps {
  label: string
  value?: string | null
  note?: string | null
}
function DetailRow({ label, value, note }: DetailRowProps) {
  if (!value && !note) return null
  return (
    <div className="flex gap-3 text-sm">
      <dt className="text-text-tertiary w-20 shrink-0">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1 whitespace-pre-line">
        <span className="text-text-primary">{value}</span>
        {note && <span className="text-text-secondary text-xs">{note}</span>}
      </dd>
    </div>
  )
}
