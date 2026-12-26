import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as mutator from '@/api/mutator'
import { useBloomMap } from '@/api/facades/seasonal-bloom'
import { cachedBloomToMapSpots } from '@/lib/utils/bloomToMapSpots'
import type { BloomMapResponse } from '@/api/facades/generated/peakdaApi.schemas'
import type { MapSpot } from '@/lib/utils/mapCluster'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const PAYLOAD: BloomMapResponse = {
  count: 1,
  pins: [
    {
      type: 'ATTRACTION',
      name: '여의도',
      latitude: 37.52,
      longitude: 126.92,
      spotId: 1,
      blooms: [{ category: 'CHERRY', status: 'PEAK', displayName: '벚꽃', confidence: 0.9 }],
    },
  ],
  promotionalPins: [],
}

const PARAMS = { minLat: 33, maxLat: 38.7, minLng: 124.5, maxLng: 131.9 }

const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 20))
  })

afterEach(() => vi.restoreAllMocks())

describe('facades/seasonal-bloom useBloomMap', () => {
  // 지도 탭을 나갔다 들어오면 MapContainer 가 새로 마운트된다. 캐시된 응답 객체가 그대로 와야
  // cachedBloomToMapSpots 가 같은 spots 배열을 돌려주고, mapCluster 인덱스 캐시도 맞는다.
  it('다시 마운트해도 같은 응답 객체와 같은 spots 배열을 받는다', async () => {
    const spy = vi.spyOn(mutator, 'customInstance').mockResolvedValue({
      data: { status: 200, code: 'SUCCESS', message: 'OK', data: PAYLOAD },
      status: 200,
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const seen: { data: BloomMapResponse | null | undefined; spots: MapSpot[] | null }[] = []

    function Comp() {
      const { data } = useBloomMap(PARAMS)
      seen.push({ data, spots: data ? cachedBloomToMapSpots(data) : null })
      return null
    }

    const mount = async () => {
      const root = createRoot(document.createElement('div'))
      await act(async () => root.render(h(QueryClientProvider, { client }, h(Comp))))
      await flush()
      return root
    }

    const first = await mount()
    const firstVisit = seen.at(-1)!
    await act(async () => first.unmount())

    const second = await mount()
    const secondVisit = seen.at(-1)!
    await act(async () => second.unmount())

    expect(firstVisit.spots).not.toBeNull()
    expect(secondVisit.data).toBe(firstVisit.data)
    expect(secondVisit.spots).toBe(firstVisit.spots)
    // staleTime(30분) 안이라 다시 들어와도 요청하지 않는다
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
