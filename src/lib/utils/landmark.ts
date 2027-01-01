import type {
  FestivalDetailResponse,
  LandmarkDateRuleResponse,
  LandmarkSunriseTimingResponse,
  NearbyFestivalItem,
} from '@/api/facades/generated/peakdaApi.schemas'
import {
  daysUntilKst,
  formatFestivalBannerPeriod,
  formatFestivalChipPeriod,
} from '@/lib/utils/festivalStatus'

const DAY_MS = 86_400_000

export const DATE_RULE_LABEL: Record<LandmarkDateRuleResponse['ruleType'], string> = {
  ENTRY_RESTRICTED: '입장 제한',
  RESERVATION_REQUIRED: '사전 신청',
  CLOSED: '휴무',
  HOURS_CHANGED: '운영 시간 변경',
  CROWDED: '혼잡',
  FREE_ADMISSION: '무료 개방',
}

const SKY_LABEL = {
  CLEAR: '맑음',
  PARTLY_CLOUDY: '구름 조금',
  CLOUDY: '흐림',
  SHOWER: '소나기',
  RAIN: '비',
  RAIN_SNOW: '비·눈',
  SNOW: '눈',
} as const

export function kstDate(now = Date.now()): string {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function addCalendarDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}

export function landmarkDateRange(festival: FestivalDetailResponse, today: string) {
  let min = today
  let max = addCalendarDays(today, 365)
  if (festival.kind === 'TREE') {
    if (festival.startsOn && festival.startsOn > min) min = festival.startsOn
    if (festival.endsOn && festival.endsOn < max) max = festival.endsOn
  }
  return min <= max ? { min, max } : null
}

export function clampLandmarkDate(date: string, range: { min: string; max: string }): string {
  return date < range.min ? range.min : date > range.max ? range.max : date
}

export function formatLandmarkDate(date: string): string {
  if (!isCalendarDate(date)) return date
  const [year, month, day] = date.split('-')
  return `${year}.${month}.${day}`
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']

// '2027-01-01' → '1.1(금)'
export function formatLandmarkDay(date: string): string {
  return `${formatFestivalChipPeriod(date)}(${WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()]})`
}

// 일출 상세의 날짜 칩 (SCR-025s-A-2). 첫 칩은 서버가 고른 기본 날짜(오늘 해가 뜨기 전이면 오늘, 아니면 내일)이고,
// '새해 1.1'은 12월 1일~1월 1일에만 보여준다. 두 날짜가 같으면 하나만 둔다.
export function sunriseDateChips(
  defaultDate: string,
  today: string
): { date: string; label: string }[] {
  const prefix =
    defaultDate === today ? '오늘 ' : defaultDate === addCalendarDays(today, 1) ? '내일 ' : ''
  const chips = [{ date: defaultDate, label: `${prefix}${formatLandmarkDay(defaultDate)}` }]
  const year = Number(today.slice(0, 4))
  const newYear = today.slice(5) === '01-01' ? today : `${year + 1}-01-01`
  const isNewYearSeason = newYear === today || today.slice(5, 7) === '12'
  if (isNewYearSeason && newYear !== defaultDate) {
    chips.push({ date: newYear, label: `새해 ${formatLandmarkDay(newYear)}` })
  }
  return chips
}

export function formatLandmarkTime(value: string | null | undefined, date: string): string | null {
  if (!value || !Number.isFinite(Date.parse(value))) return null
  const time = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value))
  return kstDate(Date.parse(value)) > date ? `다음 날 ${time}` : time
}

export function dawnSkyLabel(sunrise: LandmarkSunriseTimingResponse): string {
  if (sunrise.dawnSky) return SKY_LABEL[sunrise.dawnSky]
  if (sunrise.dawnSkyAvailableFrom) {
    return `${sunrise.dawnSkyAvailableFrom.slice(5).replace('-', '.')}부터 확인`
  }
  return '예보 준비 중'
}

export function hasConfirmedLandmarkEnd(festival: FestivalDetailResponse): boolean {
  return festival.kind !== 'TREE' || festival.landmark?.endDateStatus === 'CONFIRMED'
}

export function landmarkPeriod(festival: FestivalDetailResponse): string | null {
  if (festival.kind === 'SUNRISE') return null
  const start = festival.startsOn ? formatLandmarkDate(festival.startsOn) : null
  const end = festival.endsOn ? formatLandmarkDate(festival.endsOn) : null
  const status = festival.landmark?.endDateStatus
  if (status === 'UNDECIDED' || !end) return start ? `${start} ~ 종료 미정` : '종료 미정'
  return `${start ?? '시작일 미정'} ~ ${end}${status === 'ESTIMATED' ? ' (추정)' : ''}`
}

export interface TreePeriodCard {
  label: string
  value: string
  // 종료일이 확정되지 않았으면 null
  status: string | null
  note: string | null
}

// 트리 '관람 안내' 카드 (SCR-025s-C·E). 시작일을 모르면 null.
export function toTreePeriodCard(
  festival: FestivalDetailResponse,
  now: number
): TreePeriodCard | null {
  const { startsOn, endsOn, landmark } = festival
  if (!startsOn) return null
  if (!endsOn || !hasConfirmedLandmarkEnd(festival)) {
    return {
      label: '전시 일정',
      value: `${formatFestivalChipPeriod(startsOn)} 공개`,
      status: null,
      note: '전시 종료일은 공식 안내에서 확인해 주세요.',
    }
  }
  const untilStart = daysUntilKst(startsOn, now) ?? 0
  const isEnded = (daysUntilKst(endsOn, now) ?? 0) < 0
  const isLightingKnown = !!landmark?.lightingStatus && landmark.lightingStatus !== 'UNCONFIRMED'
  return {
    label: '전시 기간',
    value: formatFestivalBannerPeriod(startsOn, endsOn),
    status: isEnded ? '종료' : untilStart > 0 ? `예정 D-${untilStart}` : '진행 중',
    note: isEnded || isLightingKnown ? null : '점등 시간은 방문 전에 확인해 주세요.',
  }
}

export function nearbyHasUnknownEnd(festival: NearbyFestivalItem): boolean {
  return (
    festival.kind === 'TREE' &&
    festival.phase === 'ONGOING' &&
    festival.startsOn === festival.endsOn
  )
}
