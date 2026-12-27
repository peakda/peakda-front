'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getFestivalsByIdTiming,
  getGetFestivalsByIdTimingQueryKey,
} from '@/api/facades/generated/festival/festival'
import { kstDate } from '@/lib/utils/landmark'
import { shouldRetryQuery } from '@/lib/utils/apiError'

export function useLandmarkTiming(id: number, date?: string, enabled = true) {
  const params = date ? { date } : undefined
  return useQuery({
    // 기본 날짜는 KST 날짜와 일출 전후에 바뀔 수 있어, 날짜를 나누고 주기적으로 갱신한다.
    queryKey: [...getGetFestivalsByIdTimingQueryKey(id, params), ...(date ? [] : [kstDate()])],
    queryFn: async ({ signal }) => {
      const res = await getFestivalsByIdTiming(id, params, { signal })
      return res.data.data ?? null
    },
    enabled,
    staleTime: 0,
    retry: shouldRetryQuery,
    refetchInterval: date ? false : 60_000,
  })
}
