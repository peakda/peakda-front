'use client'

import { useEffect, useReducer, useState } from 'react'
import type {
  FestivalDetailResponse,
  LandmarkDateRuleResponse,
  LandmarkSunriseTimingResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { useLandmarkTiming } from '@/api/facades/landmark-timing'
import { CategoryChip } from '@/components/ui/category/CategoryChip'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { isApiErrorStatus } from '@/lib/utils/apiError'
import { cn } from '@/lib/utils/cn'
import {
  addCalendarDays,
  clampLandmarkDate,
  DATE_RULE_LABEL,
  dawnSkyLabel,
  formatLandmarkDate,
  formatLandmarkDay,
  formatLandmarkTime,
  isCalendarDate,
  kstDate,
  landmarkDateRange,
  sunriseDateChips,
} from '@/lib/utils/landmark'
import { LandmarkSummaryCard } from '@/app/festivals/[id]/_components/LandmarkSummaryCard'

interface LandmarkTimingProps {
  festival: FestivalDetailResponse
  // 서버가 HTML 을 만든 시각(useHydrationSafeNow)
  renderedAt: number
}

export function LandmarkTiming({ festival, renderedAt }: LandmarkTimingProps) {
  const [selectedDate, setSelectedDate] = useState<string>()
  const now = useHydrationSafeNow(renderedAt)
  // 화면을 켜 둔 채 자정이 지나도 날짜 범위가 맞도록 1분마다 다시 그린다.
  const [, refreshNow] = useReducer((count: number) => count + 1, 0)
  useEffect(() => {
    const timer = window.setInterval(refreshNow, 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const isSunrise = festival.kind === 'SUNRISE'
  const today = kstDate(now)
  const range = landmarkDateRange(festival, today)
  const initial = useLandmarkTiming(festival.festivalId, undefined, !!range && !selectedDate)
  const proposedDate = selectedDate ?? initial.data?.date
  const date = range && proposedDate ? clampLandmarkDate(proposedDate, range) : undefined
  const needsDateQuery = !!date && (!!selectedDate || date !== initial.data?.date)
  const dated = useLandmarkTiming(festival.festivalId, date, !!range && needsDateQuery)
  const query = needsDateQuery ? dated : initial
  const timing = query.data
  const title = isSunrise ? '일출 타이밍' : '점등 타이밍'
  const selectDate = (value: string) => {
    if (range && isCalendarDate(value) && value >= range.min && value <= range.max)
      setSelectedDate(value)
  }

  return (
    <section
      className="border-border-primary flex flex-col gap-3 border-t px-4 py-5"
      aria-label={title}
    >
      <h2 className="text-text-primary text-base font-semibold">{title}</h2>
      {!range ? (
        <p className="text-text-secondary text-sm">현재 선택할 수 있는 전시 날짜가 없어요.</p>
      ) : (
        <>
          {isSunrise ? (
            <SunriseDatePicker
              date={date}
              // 응답 전이거나 자정이 지나 기본 날짜를 모르면 내일로 둔다.
              defaultDate={initial.data?.date ?? addCalendarDays(today, 1)}
              today={today}
              range={range}
              onSelect={selectDate}
            />
          ) : (
            <>
              <label className="text-text-secondary flex flex-col gap-2 text-sm">
                방문 날짜 (한국 시간)
                <input
                  type="date"
                  aria-label="방문 날짜"
                  min={range.min}
                  max={range.max}
                  value={date ?? ''}
                  className="border-border-primary bg-bg-primary text-text-primary rounded-lg border px-3 py-2"
                  onChange={(event) => selectDate(event.target.value)}
                />
              </label>
              {date && (
                <div className="flex flex-wrap gap-2" aria-label="방문 날짜 선택">
                  {[-1, 0, 1]
                    .map((offset) => addCalendarDays(date, offset))
                    .filter((value) => value >= range.min && value <= range.max)
                    .map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={value === date}
                        onClick={() => setSelectedDate(value)}
                        className="border-border-primary text-text-primary rounded-full border px-3 py-1.5 text-sm aria-pressed:bg-gray-100"
                      >
                        {formatLandmarkDate(value)}
                      </button>
                    ))}
                </div>
              )}
            </>
          )}
          <div aria-live="polite" aria-busy={query.isFetching} className="flex flex-col gap-2">
            {query.isPending ? (
              <p
                className={cn(
                  'text-text-secondary text-sm',
                  // 시각이 나올 때 아래 내용이 밀리지 않게 카드와 같은 높이를 잡아 둔다.
                  isSunrise && 'bg-bg-secondary flex h-33.5 items-center rounded-2xl p-4'
                )}
              >
                타이밍을 불러오고 있어요.
              </p>
            ) : query.isError ? (
              <div className="text-text-secondary flex flex-col gap-2 text-sm" role="alert">
                <p>
                  {isApiErrorStatus(query.error, 404)
                    ? '공개 중단되었거나 찾을 수 없는 명소예요.'
                    : '타이밍을 불러오지 못했어요.'}
                </p>
                {!isApiErrorStatus(query.error, 404) && (
                  <button
                    type="button"
                    onClick={() => void query.refetch()}
                    className="self-start underline"
                  >
                    다시 시도
                  </button>
                )}
              </div>
            ) : !timing ? (
              <p className="text-text-secondary text-sm">타이밍 정보가 준비 중이에요.</p>
            ) : (
              <>
                {timing.closed && (
                  <p className="text-warning text-sm font-medium">선택한 날은 휴무예요.</p>
                )}
                {timing.dateRule && <LandmarkDateRule rule={timing.dateRule} />}
                {timing.sunrise && <SunriseCard sunrise={timing.sunrise} date={timing.date} />}
                {timing.lighting && (
                  <dl className="flex flex-col gap-2">
                    <TimeRow
                      label="해 지는 시각"
                      value={formatLandmarkTime(timing.lighting.sunsetAt, timing.date)}
                    />
                    <TimeRow
                      label="하늘이 어두워지는 시각"
                      value={formatLandmarkTime(timing.lighting.civilDuskAt, timing.date)}
                    />
                    <TimeRow
                      label="점등"
                      value={formatLandmarkTime(timing.lighting.lightsOnAt, timing.date)}
                    />
                    <TimeRow
                      label="소등"
                      value={formatLandmarkTime(timing.lighting.lightsOffAt, timing.date)}
                    />
                  </dl>
                )}
                {!timing.sunrise && !timing.lighting && (
                  <p className="text-text-secondary text-sm">시각 정보가 준비 중이에요.</p>
                )}
              </>
            )}
          </div>
        </>
      )}
      {festival.landmark?.closedDaysNote && (
        <p className="text-text-secondary text-sm">정기 휴무: {festival.landmark.closedDaysNote}</p>
      )}
      <p className="text-text-tertiary text-xs">
        {isSunrise
          ? '일출 시각은 해발 0m 수평선 기준이에요. 구름이나 지형에 따라 조금 늦게 보일 수 있어요.'
          : '해 시각은 해발 0m 기준 계산값으로 실제 관측 시각과 다를 수 있어요.'}
      </p>
    </section>
  )
}

interface SunriseDatePickerProps {
  // 아직 정해지지 않았으면 undefined
  date?: string
  defaultDate: string
  today: string
  range: { min: string; max: string }
  onSelect: (date: string) => void
}
function SunriseDatePicker({ date, defaultDate, today, range, onSelect }: SunriseDatePickerProps) {
  const chips = sunriseDateChips(defaultDate, today)
  const selectedLabel = chips.find((chip) => chip.date === date)?.label ?? ''
  const isCustom = !!date && !selectedLabel
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="방문 날짜 선택">
      {chips.map((chip) => (
        <CategoryChip
          key={chip.date}
          label={chip.label}
          selected={selectedLabel}
          className="w-auto"
          onClick={() => onSelect(chip.date)}
        />
      ))}
      {/* 기기 달력을 쓰려고 투명한 날짜 입력을 칩 위에 덮는다. */}
      <span
        className={cn(
          'relative flex h-7 items-center rounded-full px-2 text-sm has-focus-visible:outline-2',
          isCustom ? 'bg-brand-secondary text-text-primary-inverse font-bold' : 'text-text-tertiary'
        )}
      >
        날짜 선택
        <input
          type="date"
          aria-label="방문 날짜"
          min={range.min}
          max={range.max}
          value={date ?? ''}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onClick={(event) => {
            // 데스크톱은 달력 아이콘을 눌러야만 열려 직접 연다. 지원하지 않으면 기본 동작을 따른다.
            try {
              event.currentTarget.showPicker()
            } catch {}
          }}
          onChange={(event) => onSelect(event.target.value)}
        />
      </span>
    </div>
  )
}

interface SunriseCardProps {
  sunrise: LandmarkSunriseTimingResponse
  date: string
}
function SunriseCard({ sunrise, date }: SunriseCardProps) {
  const sunriseAt = formatLandmarkTime(sunrise.sunriseAt, date)
  const civilDawnAt = formatLandmarkTime(sunrise.civilDawnAt, date)
  return (
    <LandmarkSummaryCard
      main={
        sunriseAt ? { label: `${formatLandmarkDay(date)} 해 뜨는 시각`, value: sunriseAt } : null
      }
      side={{
        label: sunrise.dawnSky ? '새벽 하늘' : '새벽 하늘 예보',
        value: dawnSkyLabel(sunrise),
        isMuted: !sunrise.dawnSky,
      }}
      note={civilDawnAt && `하늘은 ${civilDawnAt}부터 밝아져요`}
    />
  )
}

interface TimeRowProps {
  label: string
  value: string | null
}
function TimeRow({ label, value }: TimeRowProps) {
  // 시각을 모르면 줄을 숨긴다.
  if (!value) return null
  return (
    <div className="flex justify-between gap-3 text-sm">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="text-text-primary text-right font-medium">{value}</dd>
    </div>
  )
}

interface LandmarkDateRuleProps {
  rule: LandmarkDateRuleResponse
}
export function LandmarkDateRule({ rule }: LandmarkDateRuleProps) {
  return (
    <div className="bg-bg-secondary flex flex-col gap-1 rounded-lg p-3 text-sm">
      <p className="text-text-primary font-medium">
        {DATE_RULE_LABEL[rule.ruleType]} · {formatLandmarkDate(rule.startsOn)}
        {rule.endsOn !== rule.startsOn && ` ~ ${formatLandmarkDate(rule.endsOn)}`}
      </p>
      <p className="text-text-secondary whitespace-pre-line">{rule.content}</p>
      {rule.alternative && <p className="text-text-secondary">대안: {rule.alternative}</p>}
    </div>
  )
}
