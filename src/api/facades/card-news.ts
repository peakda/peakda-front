import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getCardNews,
  getCardNewsPeakSpots,
  getCardNewsSpotRecommendationsWeekly,
  getGetCardNewsByIdQueryKey,
  getGetCardNewsPeakSpotsQueryKey,
  getGetCardNewsSpotRecommendationsWeeklyQueryKey,
} from '@/api/facades/generated/card-news/card-news'
import type {
  CardNewsDetailResponse,
  GetCardNewsType,
} from '@/api/facades/generated/peakdaApi.schemas'
import { cardNewsDetailApi } from '@/api/facades/card-news-detail'
import { PAGE_SIZE, nextPageParam } from '@/api/facades/pagination'
import { useSsrInitialQuery } from '@/hooks/useSsrInitialQuery'

// 언랩 규칙: res.data (Orval 래퍼) → res.data.data (백엔드 실제 payload)

// 카드뉴스 모음(SCR-022d). 노출 중인 글 + 노출이 끝났지만 '모음에 남기기'를 켠 글, 최근 발행 순.
export const useCardNewsInfinite = (type?: GetCardNewsType) =>
  useInfiniteQuery({
    queryKey: ['/api/card-news', 'infinite', type ?? null],
    queryFn: async ({ pageParam, signal }) => {
      const res = await getCardNews({ type, page: pageParam, size: PAGE_SIZE }, { signal })
      return res.data.data ?? null
    },
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  })

// 카드뉴스 상세(SCR-022a·b·c). 연결 명소의 찜·알림은 내 행동으로만 바뀐다.
// 화면의 찜·알림 버튼은 자기 상태를 직접 들고 있고, '모두 알림 받기'만 끝난 뒤 이 키를 무효화한다.
export const useCardNewsDetail = (id: number, initialStory?: CardNewsDetailResponse) => {
  // 서버 HTML 은 비로그인 기준이라, 로그인 사용자는 명소의 찜·알림 상태를 채우려 하이드레이션 직후 한 번 다시 조회한다.
  const ssr = useSsrInitialQuery<CardNewsDetailResponse | null>((data) => data === initialStory)
  return useQuery({
    queryKey: getGetCardNewsByIdQueryKey(id),
    queryFn: ({ signal }) => cardNewsDetailApi(id, { signal }),
    initialData: initialStory,
    ...ssr,
  })
}

// 이번 주 가볼 곳 목록(SCR-022g) '이번 주 가볼 명소'. 가볼 곳 글의 명소 중 절정·피기 시작인 곳 최대 8개, 카드뉴스 순서.
// 찜·알림을 바꾸면 '/api/card-news' 로 시작하는 키가 함께 무효화된다(spot-favorite.ts).
export const useCardNewsPeakSpots = () =>
  useQuery({
    queryKey: getGetCardNewsPeakSpotsQueryKey(),
    queryFn: async ({ signal }) => {
      const res = await getCardNewsPeakSpots({ signal })
      return res.data.data ?? null
    },
  })

// 이번 주 가볼 곳 주차별 목록(SCR-022g v2). year 를 빼면 서버가 오늘이 속한 주의 연도로 답한다.
// 연도를 바꾸는 동안 이전 목록을 유지해 화면이 비지 않게 한다.
export const useCardNewsWeekly = (year?: number) =>
  useQuery({
    queryKey: getGetCardNewsSpotRecommendationsWeeklyQueryKey(year ? { year } : undefined),
    queryFn: async ({ signal }) => {
      const res = await getCardNewsSpotRecommendationsWeekly(year ? { year } : undefined, {
        signal,
      })
      return res.data.data ?? null
    },
    placeholderData: keepPreviousData,
  })
