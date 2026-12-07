import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getCollectionFlowers,
  getGetCollectionFlowersQueryKey,
  getGetUsersByUserIdCollectionByFlowerQueryKey,
  getGetUsersByUserIdCollectionQueryKey,
  getUsersByUserIdCollection,
  getUsersByUserIdCollectionByFlower,
} from '@/api/facades/generated/collection/collection'
import type {
  CollectionFlowerRecordsResponse,
  CollectionFlowerResponseFlower,
  CollectionFlowerResponseSeason,
  CollectionSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import { nextPageParam } from '@/api/facades/pagination'

// 언랩 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 도감·피드 꽃 필터·꽃 소식 알림이 같은 19종 키를 쓴다. 서버 enum 이름은 응답마다 다르지만(…Flower) 값이 같아 이 타입 하나로 넘긴다.
export type CollectionFlower = CollectionFlowerResponseFlower
export type CollectionSeason = CollectionFlowerResponseSeason

// 도감 한 칸. 스웨거의 스키마 이름이 관심 꽃 Item 과 겹쳐 생성 타입(Item = category·displayName)이 실제 응답과 다르다.
// 실제 응답은 2026-12-05 백엔드 안내 기준이다. 스웨거가 고쳐져 generate:api 로 맞는 타입이 생기면 이 덮어쓰기는 지운다.
export interface CollectionItem {
  flower: CollectionFlower
  displayName: string
  season: CollectionSeason
  collected: boolean
}
export type CollectionSummary = Omit<CollectionSummaryResponse, 'items'> & {
  items: CollectionItem[]
}

// 꽃별 기록 그리드 한 칸. 생성 타입 이름이 Record 라 TS 내장 Record 를 가리지 않게 여기서 이름을 붙인다.
export type CollectionRecord = CollectionFlowerRecordsResponse['records']['content'][number]

// 꽃별 기록은 3열 그리드라 3의 배수로 받는다(서버 예시 size=30, 최대 50).
const COLLECTION_RECORDS_PAGE_SIZE = 30

// 기록 작성·수정·삭제 시 spot-record.ts 가 이 프리픽스('/api/users/{id}/collection')를 무효화한다.

// ▷ React Query hooks (캐싱 / 상태 관리) ───────────────────────────────────

// 19종 목록(계절 순). 서버 배포 전까지 바뀌지 않으니 세션 동안 다시 받지 않는다. 비로그인 호출 가능.
export const useCollectionFlowers = () =>
  useQuery({
    queryKey: getGetCollectionFlowersQueryKey(),
    queryFn: async ({ signal }) => (await getCollectionFlowers({ signal })).data.data ?? null,
    staleTime: Infinity,
  })

// 한 해 19칸 수집 현황(My 도감 카드·계절 도감·타인 프로필). year 를 빼면 서버가 올해(한국 시간)로 준다. 로그인 필요.
export const useUserCollection = (userId: number | undefined, year?: number) =>
  useQuery({
    queryKey: getGetUsersByUserIdCollectionQueryKey(userId ?? 0, { year }),
    queryFn: async ({ signal }) =>
      ((await getUsersByUserIdCollection(userId!, { year }, { signal })).data.data ??
        null) as CollectionSummary | null,
    enabled: !!userId,
    // 연도 칩을 바꿀 때 화면이 비지 않게 이전 해를 잠깐 남긴다.
    placeholderData: keepPreviousData,
  })

// 그 해 그 꽃 기록(SCR-024l·m). 헤더(기록 수·첫 기록·연도 칩)는 매 페이지에 같이 오므로 첫 페이지 값을 쓴다.
export const useUserCollectionFlowerInfinite = (
  userId: number | undefined,
  flower: CollectionFlower,
  year?: number
) =>
  useInfiniteQuery({
    queryKey: [...getGetUsersByUserIdCollectionByFlowerQueryKey(userId ?? 0, flower), year, 'infinite'],
    queryFn: async ({ pageParam, signal }) =>
      (
        await getUsersByUserIdCollectionByFlower(
          userId!,
          flower,
          { year, pageRequest: { page: pageParam, size: COLLECTION_RECORDS_PAGE_SIZE } },
          { signal }
        )
      ).data.data ?? null,
    initialPageParam: 0,
    getNextPageParam: (last) => nextPageParam(last?.records ?? null),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
