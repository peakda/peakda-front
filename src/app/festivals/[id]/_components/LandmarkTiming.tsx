'use client'

import { useEffect, useReducer, useState } from 'react'
import type {
  FestivalDetailResponse,
  LandmarkDateRuleResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { useLandmarkTiming } from '@/api/facades/landmark-timing'
import { useHydrationSafeNow } from '@/hooks/useHydrationSafeNow'
import { isApiErrorStatus } from '@/lib/utils/apiError'
import {
  addCalendarDays,
  clampLandmarkDate,
  DATE_RULE_LABEL,
  dawnSkyLabel,
  formatLandmarkDate,
  formatLandmarkTime,
  isCalendarDate,
  kstDate,
  landmarkDateRange,
} from '@/lib/utils/landmark'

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
  const range = landmarkDateRange(festival, kstDate(now))
  const initial = useLandmarkTiming(festival.festivalId, undefined, !!range && !selectedDate)
  const proposedDate = selectedDate ?? initial.data?.date
  const date = range && proposedDate ? clampLandmarkDate(proposedDate, range) : undefined
  const needsDateQuery = !!date && (!!selectedDate || date !== initial.data?.date)
  const dated = useLandmarkTiming(festival.festivalId, date, !!range && needsDateQuery)
  const query = needsDateQuery ? dated : initial
  const timing = query.data
  const title = festival.kind === 'SUNRISE' ? '일출 타이밍' : '점등 타이밍'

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
          <label className="text-text-secondary flex flex-col gap-2 text-sm">
            방문 날짜 (한국 시간)
            <input
              type="date"
              aria-label="방문 날짜"
              min={range.min}
              max={range.max}
              value={date ?? ''}
              className="border-border-primary bg-bg-primary text-text-primary rounded-lg border px-3 py-2"
              onChange={(event) => {
                const value = event.target.value
                if (isCalendarDate(value) && value >= range.min && value <= range.max)
                  setSelectedDate(value)
              }}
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
          <div aria-live="polite" aria-busy={query.isFetching} className="flex flex-col gap-2">
            {query.isPending ? (
              <p className="text-text-secondary text-sm">타이밍을 불러오고 있어요.</p>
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
                {timing.sunrise && (
                  <dl className="flex flex-col gap-2">
                    <TimeRow
                      label="해 뜨는 시각"
                      value={formatLandmarkTime(timing.sunrise.sunriseAt, timing.date)}
                    />
                    <TimeRow
                      label="하늘이 밝아지는 시각"
                      value={formatLandmarkTime(timing.sunrise.civilDawnAt, timing.date)}
                    />
                    <TimeRow label="새벽 하늘" value={dawnSkyLabel(timing.sunrise)} />
                  </dl>
                )}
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
        해 시각은 해발 0m 기준 계산값으로 실제 관측 시각과 다를 수 있어요.
      </p>
    </section>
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
