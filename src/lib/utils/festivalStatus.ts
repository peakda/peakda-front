// 축제 상세(SCR-027) 히어로 상단 상태 칩. 서버 phase 대신 오늘(KST)과 시작·종료일로 앱이 계산한다.
// 기준은 Figma 'SCR-027 수정안-1 · 상단 상태 칩 상태별 색' 카드.

export type FestivalStatusTone = 'upcoming' | 'ongoing' | 'endingSoon' | 'ended'

export interface FestivalStatusChip {
  label: string
  tone: FestivalStatusTone
}

// 마무리 직전 기준(종료일 − 7일). 서버 ending-soon-days 와 같은 값. 디자인 임시값이라 확정되면 함께 바꾼다.
const ENDING_SOON_DAYS = 7

// 'YYYY-MM-DD'(KST 기준일)와 오늘(KST) 사이의 일수 차. 양수면 미래, 파싱 실패면 null.
// 브라우저 로컬 타임존으로 계산하면 해외 접속 시 하루 어긋나므로 KST 로 고정한다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function daysUntilKst(iso: string, now: number): number | null {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  const todayKst = Math.floor((now + KST_OFFSET_MS) / DAY_MS) * DAY_MS
  return Math.round((Date.UTC(y, m - 1, d) - todayKst) / DAY_MS)
}

// 칩은 1개만. 조건이 겹치면 마무리 직전 > 진행 중 > 축제 전 순(디자인 명세).
// 서버 FestivalPhaseResolver 는 시작 전을 먼저 판정해 짧은 축제에서 결과가 다를 수 있다 — 명세를 따른다.
// 종료일이 없으면 시작일을 종료일로 쓴다(서버 FestivalPhaseResolver.effectiveEndsOn 과 동일).
export function getFestivalStatusChip(
  startsOn: string | null | undefined,
  endsOn: string | null | undefined,
  now: number = Date.now()
): FestivalStatusChip | null {
  if (!startsOn) return null
  const untilStart = daysUntilKst(startsOn, now)
  const untilEnd = daysUntilKst(endsOn ?? startsOn, now)
  if (untilStart == null || untilEnd == null) return null

  if (untilEnd < 0) return { label: '종료', tone: 'ended' }
  if (untilEnd <= ENDING_SOON_DAYS) {
    return { label: untilEnd === 0 ? '오늘 마지막' : `종료 D-${untilEnd}`, tone: 'endingSoon' }
  }
  if (untilStart > 0) return { label: `D-${untilStart}`, tone: 'upcoming' }
  return { label: '진행중', tone: 'ongoing' }
}

// 탐색 축제 카드(Card_축제)의 Badge_축제상태. Figma 컴포넌트 값은 진행중 / D-n / 오늘 마지막 / 종료 4가지뿐이라
// 상세 칩의 '종료 D-n'(마무리 직전)은 카드에서는 진행중으로 보인다. ended 면 회색 배지.
export function getFestivalCardBadge(
  startsOn: string,
  endsOn: string | null | undefined,
  now: number = Date.now()
): { label: string; ended: boolean } | null {
  const untilStart = daysUntilKst(startsOn, now)
  const untilEnd = daysUntilKst(endsOn ?? startsOn, now)
  if (untilStart == null || untilEnd == null) return null
  if (untilEnd < 0) return { label: '종료', ended: true }
  if (untilStart > 0) return { label: `D-${untilStart}`, ended: false }
  if (untilEnd === 0) return { label: '오늘 마지막', ended: false }
  return { label: '진행중', ended: false }
}

// 탐색 '이번 주 축제' 칩 분류. 이번 주말 = 이번 주 토·일(오늘이 일요일이면 오늘까지), 기간이 하루라도 겹치면 포함.
export type FestivalTimingFilter = 'ongoing' | 'weekend' | 'upcoming'

export function matchesFestivalTiming(
  filter: FestivalTimingFilter,
  startsOn: string,
  endsOn: string | null | undefined,
  now: number = Date.now()
): boolean {
  const untilStart = daysUntilKst(startsOn, now)
  const untilEnd = daysUntilKst(endsOn ?? startsOn, now)
  if (untilStart == null || untilEnd == null || untilEnd < 0) return false
  if (filter === 'ongoing') return untilStart <= 0
  if (filter === 'upcoming') return untilStart > 0
  const dayOfWeek = new Date(now + KST_OFFSET_MS).getUTCDay() // 0 = 일요일
  const untilSaturday = dayOfWeek === 0 ? -1 : 6 - dayOfWeek
  return untilStart <= untilSaturday + 1 && untilEnd >= Math.max(untilSaturday, 0)
}

// '2026-10-30' → '10.30'. 파싱 실패 시 원본 반환.
const toMonthDay = (iso: string) => {
  const [, m, d] = iso.split('-')
  return m && d ? `${Number(m)}.${Number(d)}` : iso
}

// 히어로 날짜 칩 문구: '10.30 ~ 11.8'. 종료일이 없으면 시작일만.
export function formatFestivalChipPeriod(startsOn: string, endsOn?: string | null): string {
  return endsOn ? `${toMonthDay(startsOn)} ~ ${toMonthDay(endsOn)}` : toMonthDay(startsOn)
}

// 장소 상세 '이 장소의 축제' 배너 문구: '10.30–11.8'(Figma 예시 그대로 en dash, 공백 없음).
export function formatFestivalBannerPeriod(startsOn: string, endsOn: string): string {
  return startsOn === endsOn
    ? toMonthDay(startsOn)
    : `${toMonthDay(startsOn)}–${toMonthDay(endsOn)}`
}
