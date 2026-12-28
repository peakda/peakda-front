import type {
  CardNewsDetailResponseType,
  CardNewsSpotResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { SPOTProps } from '@/app/search/_components/SpotPanel'
import type { CardNewsSource } from '@/lib/analytics'
import { toStatusBadge } from '@/lib/utils/bloomStatus'
import { daysUntilKst } from '@/lib/utils/festivalStatus'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'

// 카드뉴스 상세에 어디서 들어왔는지. 상세 주소의 ?from= 값이다.
// season: 메인 '이번 주 계절 이야기' / other: 메인 '알고 가면 다른 계절' / archive: 계절 이야기 모음(022d)
// weekly: 메인 '이번 주 가볼 곳' / weekly_list: 이번 주 가볼 곳 목록(022g)
export type CardNewsEntry = 'season' | 'other' | 'archive' | 'weekly' | 'weekly_list'

const ENTRIES: readonly CardNewsEntry[] = ['season', 'other', 'archive', 'weekly', 'weekly_list']

export function parseCardNewsEntry(value: unknown): CardNewsEntry | null {
  return typeof value === 'string' && (ENTRIES as readonly string[]).includes(value)
    ? (value as CardNewsEntry)
    : null
}

export function toCardNewsHref(id: number, from: CardNewsEntry) {
  return `/explore/stories/${id}?from=${from}`
}

// 상단 제목은 들어온 섹션 이름을 그대로 쓴다. 링크·알림처럼 진입 위치가 없으면 글 유형으로 정한다(기획 회신 2026-12-12).
const ENTRY_TITLE: Record<CardNewsEntry, string> = {
  season: '이번 주 계절 이야기',
  other: '알고 가면 다른 계절',
  archive: '계절 이야기',
  weekly: '이번 주 가볼 곳',
  weekly_list: '이번 주 가볼 곳',
}

export function getCardNewsTitle(
  from: CardNewsEntry | null,
  type: CardNewsDetailResponseType | undefined
) {
  if (from) return ENTRY_TITLE[from]
  if (type === 'SPOT_RECOMMENDATION') return '가볼 곳 추천'
  if (type === 'SEASON_STORY') return '계절 이야기'
  return ''
}

// 분석 이벤트의 진입 위치(메인 / 모음 / 022g / 링크)
export function toCardNewsSource(from: CardNewsEntry | null): CardNewsSource {
  if (from === 'archive' || from === 'weekly_list') return from
  return from ? 'main' : 'link'
}

// 마지막 글자 받침에 따라 '은/는'. 한글이 아니면 받침을 알 수 없어 '는'으로 둔다.
export function withTopicParticle(word: string) {
  const last = word.trim().slice(-1)
  const code = last.charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return `${word}는`
  return code % 28 === 0 ? `${word}는` : `${word}은`
}

// 행동 카드(SCR-022b) '최근 방문 기록 n일 전'. 오늘(KST)이면 '오늘', 기록이 없거나 30일이 넘으면 줄을 숨긴다(null).
// 서버 latestRecordDate 는 KST 날짜라 오늘도 KST 로 센다(백엔드 회신 2026-12-13).
const RECENT_RECORD_MAX_DAYS = 30

export function formatRecentRecord(date: string | null | undefined, now: number = Date.now()) {
  if (!date) return null
  const diff = daysUntilKst(date, now)
  if (diff === null) return null
  const daysAgo = -diff
  if (daysAgo > RECENT_RECORD_MAX_DAYS) return null
  return daysAgo <= 0 ? '최근 방문 기록 오늘' : `최근 방문 기록 ${daysAgo}일 전`
}

// 카드뉴스 명소(상세 spots[], 지금 절정 spots[]) → 명소 목록 행(SpotCard). 사진이 없으면 사진 자리 없이 그린다.
export function toCardNewsSpotCardProps(spot: CardNewsSpotResponse): SPOTProps {
  return {
    id: spot.spotId,
    name: spot.name,
    location: spot.region ?? '',
    imageUrl: toHttpsImageUrl(spot.thumbnailUrl),
    ...toStatusBadge(spot.status),
    tags: [],
    favorited: spot.favorited,
    notifyEnabled: spot.notifyEnabled,
  }
}

// 주차 머리의 기간. 'YYYY-MM-DD' 두 개 → '11/30 – 12/6'(SCR-022g v2)
export function formatWeekRange(startsOn: string, endsOn: string) {
  const toMonthDay = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number)
    return `${m}/${d}`
  }
  return `${toMonthDay(startsOn)} – ${toMonthDay(endsOn)}`
}
