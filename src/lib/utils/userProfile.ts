import type { Stats, BlockedUserResponse } from '@/api/facades/generated/peakdaApi.schemas'

// ISO 문자열(날짜/일시) → 'YYYY.MM.DD'
const toDot = (iso: string) => iso.slice(0, 10).replaceAll('-', '.')

// Stats → ProfileStats props (컴포넌트가 문자열 props를 받으므로 문자열화)
export function toProfileStats(stats: Stats): {
  recordCount: string
  followerCount: string
  followingCount: string
} {
  return {
    recordCount: String(stats.recordCount),
    followerCount: String(stats.followerCount),
    followingCount: String(stats.followingCount),
  }
}

export interface BlockedRow {
  userId: number
  nickname: string
  profileImageUrl: string | null
  blockedAtLabel: string
}

// BlockedUserResponse → 차단 목록 행 UI 데이터
export function toBlockedRow(b: BlockedUserResponse): BlockedRow {
  return {
    userId: b.userId,
    nickname: b.nickname,
    profileImageUrl: b.profileImageUrl ?? null,
    blockedAtLabel: toDot(b.blockedAt),
  }
}
