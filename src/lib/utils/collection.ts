import type { CollectionFlower, CollectionItem, CollectionSeason } from '@/api/facades/collection'
import { findFeedFlower } from '@/constants/flower'

// 계절 도감(SCR-024j~m) 화면용 순수 함수.

// 도감은 한국 시간 기준으로 해가 바뀐다. 서버 렌더링(UTC)과 브라우저가 같은 값을 내도록 시간대를 고정해 센다.
export const currentKoreaYear = (now = Date.now()) =>
  new Date(now + 9 * 60 * 60 * 1000).getUTCFullYear()

// 꽃별 기록 화면 주소. 꽃 키는 소문자로 쓴다(/my/collection/cherry). year 를 빼면 서버가 올해로 준다.
// ownerId 를 주면 그 사람의 꽃별 기록(SCR-024o, /users/{id}/collection/cherry)이다.
export function collectionFlowerHref(
  flower: CollectionFlower,
  year?: number,
  ownerId?: number
): string {
  const base = ownerId ? `/users/${ownerId}/collection` : '/my/collection'
  const path = `${base}/${flower.toLowerCase()}`
  return year ? `${path}?year=${year}` : path
}

// 주소의 꽃 키 → 19종 키. 목록에 없으면 null(404).
export function parseCollectionFlower(slug: string): CollectionFlower | null {
  return findFeedFlower(slug.toUpperCase())?.value ?? null
}

// ?year= 값. 숫자 네 자리가 아니면 버린다 — 서버가 올해로 준다.
export function parseYearParam(raw: string | string[] | undefined): number | undefined {
  return typeof raw === 'string' && /^\d{4}$/.test(raw) ? Number(raw) : undefined
}

const SEASONS: { value: CollectionSeason; label: string }[] = [
  { value: 'SPRING', label: '봄' },
  { value: 'SUMMER', label: '여름' },
  { value: 'AUTUMN', label: '가을' },
  { value: 'WINTER', label: '겨울' },
]

export interface CollectionSeasonGroup {
  season: CollectionSeason
  label: string
  items: CollectionItem[]
  collectedCount: number
}

// 19칸을 봄·여름·가을·겨울 묶음으로 나눈다. 묶음 안 순서는 서버가 준 순서 그대로다.
export function groupBySeason(items: CollectionItem[]): CollectionSeasonGroup[] {
  return SEASONS.map(({ value, label }) => {
    const seasonItems = items.filter((item) => item.season === value)
    return {
      season: value,
      label,
      items: seasonItems,
      collectedCount: seasonItems.filter((item) => item.collected).length,
    }
  }).filter((group) => group.items.length > 0)
}

// 평년 절정 시작(MM-dd) → '7월 중순'. 1~10일 초순, 11~20일 중순, 21일부터 하순.
// Figma 예시 '해바라기는 보통 7월 중순에 절정이에요'가 서버 값 07-15 와 맞는다. 값이 없으면 null(문구를 숨긴다).
export function toPeakLabel(peakFrom: string | null | undefined): string | null {
  const match = /^(\d{2})-(\d{2})$/.exec(peakFrom ?? '')
  if (!match) return null
  const day = Number(match[2])
  return `${Number(match[1])}월 ${day <= 10 ? '초순' : day <= 20 ? '중순' : '하순'}`
}

// 받침에 따라 '은'·'는'을 붙인다('벚꽃은', '해바라기는'). 한글로 끝나지 않으면 '는'.
export function withTopicParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  const hasFinalConsonant = code >= 0 && code <= 11171 && code % 28 !== 0
  return `${word}${hasFinalConsonant ? '은' : '는'}`
}

// 방문일(YYYY-MM-DD) → 'MM.DD' (첫 기록 줄)
export const toMonthDay = (date: string) => date.slice(5, 10).replace('-', '.')

// 방문일(YYYY-MM-DD) → 'YY.MM.DD' (기록 칸 날짜 뱃지)
export const toShortDate = (date: string) => date.slice(2, 10).replaceAll('-', '.')
