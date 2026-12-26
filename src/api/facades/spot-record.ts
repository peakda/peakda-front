import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import {
  postSpotsRecords,
  getSpotsRecordsById,
  getGetSpotsRecordsQueryKey,
  getGetSpotsRecordsMeQueryKey,
  getSpotsRecords,
  getSpotsRecordsMe,
  patchSpotsRecordsById,
  postSpotsRecordsPhotos,
  usePostSpotsRecords as useCreateGen,
  useDeleteSpotsRecordsById as useDeleteGen,
  useGetSpotsRecordsById,
  usePatchSpotsRecordsById as useUpdateGen,
  usePostSpotsRecordsPhotos as useUploadPhotosGen,
  deleteSpotsRecordsById,
} from '@/api/facades/generated/spot-record/spot-record'
import type {
  CreateSpotRecordRequest,
  GetSpotsRecordsParams,
  GetSpotsRecordsMeParams,
  GetSpotsRecordsMeStatus,
  SpotRecordPhotoUploadForm,
  UpdateSpotRecordRequest,
} from '@/api/facades/generated/peakdaApi.schemas'
import { PAGE_SIZE, nextPageParam } from '@/api/facades/pagination'
import { getGetUsersMeQueryKey } from '@/api/facades/generated/user/user'
import { track } from '@/lib/analytics'

// 언랩 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 기록 리스트 캐시 키 (스팟별 / 본인) — mutation 성공 시 무효화한다.
const recordListKeys = [['/api/spots/records'], ['/api/spots/records/me']] as const

// 스팟 상세('/api/spots/{id}')만 고른다. '/api/spots/records...' 나 즐겨찾기 키는 걸리지 않는다.
const SPOT_DETAIL_KEY = /^\/api\/spots\/\d+$/

// 기록이 바뀌면 스팟 상세의 recordPreview(최대 3건)도 낡는다.
// 전역 staleTime 이 5분이라 무효화하지 않으면 그동안 옛 목록이 그대로 보인다.
const invalidateSpotDetail = (queryClient: ReturnType<typeof useQueryClient>, spotId?: number) =>
  queryClient.invalidateQueries(
    spotId != null
      ? { queryKey: [`/api/spots/${spotId}`] }
      : // 삭제는 응답에 스팟 정보가 없어 어느 스팟인지 알 수 없다. 스팟 상세 전체를 턴다.
        { predicate: (q) => typeof q.queryKey[0] === 'string' && SPOT_DETAIL_KEY.test(q.queryKey[0]) }
  )

// ▷ plain async (이벤트 기반 호출) ─────────────────────────────────────────

export async function getSpotRecordApi(id: number) {
  const res = await getSpotsRecordsById(id)
  return res.data.data ?? null
}

export async function listSpotRecordsBySpotApi(params: GetSpotsRecordsParams) {
  const res = await getSpotsRecords(params)
  return res.data.data ?? null
}

export async function listMySpotRecordsApi(params: GetSpotsRecordsMeParams) {
  const res = await getSpotsRecordsMe(params)
  return res.data.data ?? null
}

export async function createSpotRecordApi(payload: CreateSpotRecordRequest) {
  const res = await postSpotsRecords(payload)
  return res.data.data ?? null
}

export async function updateSpotRecordApi(id: number, payload: UpdateSpotRecordRequest) {
  const res = await patchSpotsRecordsById(id, payload)
  return res.data.data ?? null
}

export async function deleteSpotRecordApi(id: number) {
  await deleteSpotsRecordsById(id)
}

export async function uploadSpotRecordPhotosApi(form: SpotRecordPhotoUploadForm) {
  const res = await postSpotsRecordsPhotos(form)
  return res.data.data ?? null
}

// ▷ React Query hooks (캐싱 / 상태 관리) ───────────────────────────────────

export const useSpotRecord = (id: number) =>
  useGetSpotsRecordsById(id, { query: { select: (res) => res.data.data ?? null } })

// 무한 스크롤용. 키 프리픽스를 recordListKeys 와 맞춰 mutation 무효화에 함께 걸리게 한다.

export const useSpotRecordsBySpotInfinite = (spotId: number) =>
  useInfiniteQuery({
    queryKey: ['/api/spots/records', 'infinite', spotId],
    queryFn: ({ pageParam }) =>
      listSpotRecordsBySpotApi({ spotId, pageRequest: { page: pageParam, size: PAGE_SIZE } }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  })

export const useMySpotRecordsInfinite = (status: GetSpotsRecordsMeStatus) =>
  useInfiniteQuery({
    queryKey: ['/api/spots/records/me', 'infinite', status],
    queryFn: ({ pageParam }) =>
      listMySpotRecordsApi({ status, pageRequest: { page: pageParam, size: PAGE_SIZE } }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  })

// 기록은 동네형 핀의 원천이라 지도 개화현황도 함께 낡는다. bbox·필터마다 키가 갈리므로
// 프리픽스로 지운다. useBloomMap 의 staleTime 이 30분이라 무효화하지 않으면 내가 쓴 기록이
// 그동안 지도에 안 나타난다.
// 핀을 눌러 여는 프리뷰(기록 수·최근 사진)도 캐시하므로 함께 지운다.
const invalidateBloomMap = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: ['/api/seasonal/blooms'] })
  void queryClient.invalidateQueries({ queryKey: ['/api/spots/preview'] })
}

// 게시된 기록은 피드에도 노출되므로 피드 캐시(v1 '/api/feed', v2 '/api/v2/feed' 프리픽스)를 함께 무효화한다.
const invalidateFeed = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && /^\/api\/(v2\/)?feed/.test(q.queryKey[0]),
  })

const invalidateProfileSummaries = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: getGetUsersMeQueryKey() })
  void queryClient.invalidateQueries({
    predicate: (query) =>
      typeof query.queryKey[0] === 'string' && /^\/api\/users\/\d+$/.test(query.queryKey[0]),
  })
  // 계절 도감·꽃별 기록('/api/users/{id}/collection…')은 기록의 방문일·식물 태그로 채워진다.
  void queryClient.invalidateQueries({
    predicate: (query) =>
      typeof query.queryKey[0] === 'string' &&
      /^\/api\/users\/\d+\/collection/.test(query.queryKey[0]),
  })
}

// record_create 의 link_type 값
const LINK_TYPE_EVENT_VALUE = { GENERAL: 'general', AD: 'ad', SPONSORED: 'sponsored' } as const

// 기록 변경 mutation — 성공 시 스팟별·본인 기록 리스트 캐시 무효화

export const useCreateSpotRecord = () => {
  const queryClient = useQueryClient()
  return useCreateGen({
    mutation: {
      onSuccess: (res, { data }) => {
        track(
          'record_create',
          {
            spot_id: res.data.data?.spot.id,
            spot_type: data.spotInput.type,
            bloom_stage: data.bloomStage ?? undefined,
            photo_count: data.photoKeys?.length ?? 0,
            has_link: !!data.contentLinkUrl,
            link_type: data.contentLinkUrl
              ? LINK_TYPE_EVENT_VALUE[data.contentLinkType ?? 'GENERAL']
              : undefined,
            has_affiliate_link: !!data.affiliateLinkUrl,
          },
          // 새로 채운 칸이 있으면 화면이 곧바로 겨울 앱으로 떠난다.
          { beacon: !!res.data.data?.completedMissions?.length }
        )
        recordListKeys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
        invalidateSpotDetail(queryClient, res.data.data?.spot.id)
        invalidateBloomMap(queryClient)
        invalidateFeed(queryClient)
        invalidateProfileSummaries(queryClient)
      },
    },
  })
}

export const useUpdateSpotRecord = () => {
  const queryClient = useQueryClient()
  return useUpdateGen({
    mutation: {
      onSuccess: (res, { id }) => {
        track('record_edit', { record_id: id })
        queryClient.invalidateQueries({ queryKey: getGetSpotsRecordsQueryKey() })
        queryClient.invalidateQueries({ queryKey: getGetSpotsRecordsMeQueryKey() })
        queryClient.invalidateQueries({ queryKey: [`/api/spots/records/${id}`] })
        invalidateSpotDetail(queryClient, res.data.data?.spot.id)
        invalidateBloomMap(queryClient)
        // 게시된 기록은 피드에도 그대로 노출된다. 사진·메모를 고쳐도 무효화하지 않으면
        // 전역 staleTime(5분) 동안 피드에 옛 사진이 남는다(삭제와 같은 이유).
        invalidateFeed(queryClient)
        invalidateProfileSummaries(queryClient)
      },
    },
  })
}

export const useDeleteSpotRecord = () => {
  const queryClient = useQueryClient()
  return useDeleteGen({
    mutation: {
      onSuccess: (_res, { id }) => {
        track('record_delete', { record_id: id })
        recordListKeys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
        invalidateSpotDetail(queryClient)
        invalidateBloomMap(queryClient)
        invalidateFeed(queryClient)
        invalidateProfileSummaries(queryClient)
      },
    },
  })
}

// mutate({ data: form }) 형태로 호출
export const useUploadSpotRecordPhotos = () => useUploadPhotosGen()
