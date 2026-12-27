import { readStorage, writeStorage } from '@/lib/utils/storage'

// 피드 꽃 필터의 시즌 처리 (SCR-023d·e). 시즌 기간은 서버(/api/v2/feed/season)가 준다.

// 시즌 종료일('YYYY-MM-DD', 그날 포함)이 지났는지. 기간이 없는 꽃(null)은 끝나지 않는다.
export function isSeasonEnded(seasonEnd: string | null | undefined, now: Date = new Date()): boolean {
  if (!seasonEnd) return false
  const pad2 = (n: number) => String(n).padStart(2, '0')
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
  return today > seasonEnd.slice(0, 10)
}

// 작년 기록 배너를 ✕ 로 닫으면 그 꽃·그 시즌 동안 다시 보여주지 않는다. 서버에 저장하지 않고 기기에만 둔다.
// 꽃마다 닫은 시즌의 시작일을 적어 두므로, 다음 시즌(시작일이 바뀜)에는 배너가 다시 보인다.
const DISMISSED_KEY = 'peakda:feed-lastseason-dismissed'

// localStorage 원문 → { 꽃 키: 닫은 시즌 시작일 }. 손상된 값이면 빈 객체.
export function parseDismissedSeasons(raw: string | null): Record<string, string> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    )
  } catch {
    return {}
  }
}

export function isLastSeasonBannerDismissed(flower: string, seasonStart: string): boolean {
  return parseDismissedSeasons(readStorage(DISMISSED_KEY))[flower] === seasonStart
}

export function dismissLastSeasonBanner(flower: string, seasonStart: string): void {
  const dismissed = parseDismissedSeasons(readStorage(DISMISSED_KEY))
  writeStorage(DISMISSED_KEY, JSON.stringify({ ...dismissed, [flower]: seasonStart }))
}
