import type { SpotDetailResponse } from '@/api/facades/generated/peakdaApi.schemas'

// 기록할 때 식물과 개화 상태를 받는 방식. REQUIRED 필수 입력, OPTIONAL 선택 입력, NONE 입력 없음
export type BloomInput = SpotDetailResponse['bloomInput']

type BloomInputSource = Partial<Pick<SpotDetailResponse, 'bloomInput' | 'bloomInputRequired'>>

// 명소를 모르거나 아직 불러오지 못했으면 필수로 본다. bloomInput 이 없는 이전 서버 응답도 읽는다.
export function toBloomInput(spot: BloomInputSource | null | undefined): BloomInput {
  return spot?.bloomInput ?? (spot?.bloomInputRequired === false ? 'NONE' : 'REQUIRED')
}
