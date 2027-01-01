import {
  WinterBingoCompletedMissionMissionKey as MissionKey,
  type WinterSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

// 겨울 앱(peakda-winter)의 My 카드와 탐색 배너를 옮긴 것이다. 문구·기준을 바꾸면 두 곳을 함께 고친다.

// 화면에 놓이는 순서
export const WINTER_MISSION_KEYS = [
  MissionKey.wintertest,
  MissionKey.save_spot,
  MissionKey.together_test,
  MissionKey.together_recommend,
  MissionKey.record_winter,
  MissionKey.record_tree,
  MissionKey.record_snow,
  MissionKey.record_sunrise,
  MissionKey.record_two_spots,
] as const

export type WinterMissionKey = (typeof WINTER_MISSION_KEYS)[number]

const WINTER_TYPE_NAME: Record<NonNullable<WinterSummaryResponse['winterType']>, string> = {
  opr: '겨울 한정판 수집가',
  opm: '겨울 낭만 원정대',
  ofr: '첫눈 출동러',
  ofm: '겨울 바람 여행자',
  cpr: '겨울 무드 수집가',
  cpm: '포근한 겨울 설계자',
  cfr: '소소한 겨울 발견가',
  cfm: '이불 속 낭만주의자',
}

const DAY_MS = 24 * 60 * 60 * 1000
// 비로그인은 마감 시각을 물어볼 API 가 없어 이 값을 본다. 서버 마감(endsAt)이 바뀌면 함께 고친다.
const DEFAULT_ENDS_AT = Date.parse('2027-03-01T00:00:00+09:00')
// 쿠폰 발표(3월 첫째 주)가 끝나면 카드와 배너를 내린다.
const ANNOUNCED_AT = Date.parse('2027-03-08T00:00:00+09:00')

// 한국 시간 자정마다 하루씩 줄고, 마감일은 D-Day
function toDDayLabel(endsAt: number, now: number): string {
  const days = Math.ceil((endsAt - now) / DAY_MS) - 1
  return days > 0 ? `D-${days}` : 'D-Day'
}

function toDoneKeys(bingo: WinterSummaryResponse['bingo']): WinterMissionKey[] {
  const completedKeys = new Set(bingo?.completed.map(({ missionKey }) => missionKey))
  return WINTER_MISSION_KEYS.filter((key) => completedKeys.has(key))
}

export interface MyBingoCardData {
  // 테스트하지 않았으면 null
  typeName: string | null
  period: string
  title: string
  description: string
  // 칸 그림을 원래 색으로 보여줄 미션
  filledKeys: WinterMissionKey[]
  // 판에서 채운 칸 수. 판이 없으면 0
  filledCount: number
}

// 보여줄 것이 없으면 null. 끝난 뒤에는 판이 있는 사람만 발표 전까지 본다.
export function toMyBingoCard(
  summary: WinterSummaryResponse,
  now = Date.now()
): MyBingoCardData | null {
  const { bingo, winterType, couponStatus } = summary
  const endsAt = Date.parse(summary.endsAt)
  const isEnded = now >= endsAt
  if (now >= ANNOUNCED_AT || (isEnded && !bingo)) return null

  const total = WINTER_MISSION_KEYS.length
  const doneKeys = toDoneKeys(bingo)

  const toDescription = () => {
    if (couponStatus) return '커피 쿠폰 추첨에 응모했어요'
    if (isEnded) return '채운 빙고판을 다시 볼 수 있어요'
    if (doneKeys.length === total) return '커피 쿠폰 추첨에 응모해 보세요'
    return `${total}칸 다 채우면 커피 쿠폰 추첨`
  }

  return {
    typeName: winterType ? (WINTER_TYPE_NAME[winterType] ?? null) : null,
    period: isEnded ? '2월 28일 마감' : toDDayLabel(endsAt, now),
    title: bingo ? `${doneKeys.length}/${total}칸 채웠어요` : '빙고판을 열어 보세요',
    description: toDescription(),
    // 판을 열기 전이라도 테스트를 했으면 첫 칸은 채워질 칸으로 보여준다.
    filledKeys: !bingo && winterType ? [MissionKey.wintertest] : doneKeys,
    filledCount: doneKeys.length,
  }
}

export type WinterBannerState =
  | 'test_before'
  | 'test_done'
  | 'bingo_progress'
  | 'bingo_complete'
  | 'entered'

export interface WinterBannerData {
  state: WinterBannerState
  href: string
  caption: string
  title: string
  description: string
  // 도장 하나만 크게 보여줄 때의 미션. null 이면 9칸 판을 보여준다.
  stampKey: WinterMissionKey | null
  filledKeys: WinterMissionKey[]
}

// 탐색 배너(PRM-E03). summary 가 null 이면 비로그인이다. 보여줄 것이 없으면 null.
// 우선순위는 응모 완료 > 9칸 완료 > 진행 중 > 테스트 완료 > 테스트 전.
export function toWinterBanner(
  summary: WinterSummaryResponse | null,
  now: number
): WinterBannerData | null {
  const total = WINTER_MISSION_KEYS.length

  // 응모한 사람은 마감 뒤에도 발표 전까지 본다.
  if (summary?.couponStatus) {
    if (now >= ANNOUNCED_AT) return null
    return {
      state: 'entered',
      href: '/winter/coupon/done',
      caption: '커피 쿠폰 추첨',
      title: '응모 완료!\n결과는 알림으로 알려드려요',
      description: '당첨 발표 3월 첫째 주 (예정)',
      stampKey: MissionKey.together_test,
      filledKeys: [],
    }
  }

  const endsAt = summary ? Date.parse(summary.endsAt) : DEFAULT_ENDS_AT
  if (now >= endsAt) return null

  const doneKeys = toDoneKeys(summary?.bingo)
  const typeName = summary?.winterType ? (WINTER_TYPE_NAME[summary.winterType] ?? null) : null

  if (doneKeys.length === total) {
    return {
      state: 'bingo_complete',
      href: '/winter/coupon',
      caption: `겨울 빙고 · ${total}/${total} 완료`,
      title: '스토리 올리고\n커피 쿠폰 응모해요',
      description: '응모 마감 2월 28일',
      stampKey: null,
      filledKeys: doneKeys,
    }
  }
  if (doneKeys.length > 0) {
    return {
      state: 'bingo_progress',
      href: '/winter/bingo?entry=banner',
      caption: `겨울 빙고 · ${toDDayLabel(endsAt, now)}`,
      // 테스트를 하지 않고 기록으로 칸을 채운 사람은 유형이 없다.
      title: `${typeName ? `${typeName}님,` : '지금까지'}\n${doneKeys.length}/${total}칸 채웠어요`,
      description: `${total}칸 다 채우면 커피 쿠폰 추첨`,
      stampKey: null,
      filledKeys: doneKeys,
    }
  }
  if (typeName) {
    return {
      state: 'test_done',
      href: '/winter/bingo?entry=banner',
      caption: `나의 겨울 · ${typeName}`,
      title: '빙고 첫 칸이\n채워졌어요',
      description: `나머지 ${total - 1}칸 채우러 가기`,
      stampKey: null,
      filledKeys: [MissionKey.wintertest],
    }
  }
  // 테스트 없이 빈 판만 열었어도 첫 칸을 채울 수 있는 테스트로 안내한다.
  return {
    state: 'test_before',
    href: '/winter/test?entry=banner',
    caption: '겨울 이벤트 · 2월 28일까지',
    title: '나는 어떤 겨울을\n좋아할까?',
    description: '1분 테스트로 빙고 첫 칸 채우기',
    stampKey: MissionKey.wintertest,
    filledKeys: [],
  }
}
