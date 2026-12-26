import {
  WinterBingoCompletedMissionMissionKey as MissionKey,
  type WinterSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

// 겨울 앱(peakda-winter)의 My 카드를 옮긴 것이다. 문구·기준을 바꾸면 두 곳을 함께 고친다.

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

type WinterMissionKey = (typeof WINTER_MISSION_KEYS)[number]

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
// 쿠폰 발표(3월 첫째 주)가 끝나면 카드를 내린다.
const ANNOUNCED_AT = Date.parse('2027-03-08T00:00:00+09:00')

// 한국 시간 자정마다 하루씩 줄고, 마감일은 D-Day
function toDDayLabel(endsAt: number, now: number): string {
  const days = Math.ceil((endsAt - now) / DAY_MS) - 1
  return days > 0 ? `D-${days}` : 'D-Day'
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
  const completedKeys = new Set(bingo?.completed.map(({ missionKey }) => missionKey))
  const doneKeys = WINTER_MISSION_KEYS.filter((key) => completedKeys.has(key))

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
