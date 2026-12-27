import type {
  FestivalDetailResponse,
  LandmarkDateRuleResponse,
  LandmarkSunriseTimingResponse,
  NearbyFestivalItem,
} from '@/api/facades/generated/peakdaApi.schemas'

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

export function nearbyHasUnknownEnd(festival: NearbyFestivalItem): boolean {
  return (
    festival.kind === 'TREE' &&
    festival.phase === 'ONGOING' &&
    festival.startsOn === festival.endsOn
  )
}
