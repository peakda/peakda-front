import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { useFilterStore } from '@/stores/useFilterStore'
import type { MapSpot } from '@/lib/utils/mapCluster'
import { VisibleSpotsSync } from './VisibleSpotsSync'

let root: Root
let idle: (() => void) | undefined
let minLat: number
const map = {
  getBounds: () => ({
    getSouthWest: () => ({ getLat: () => minLat, getLng: () => 126 }),
    getNorthEast: () => ({ getLat: () => minLat + 1, getLng: () => 128 }),
  }),
} as unknown as kakao.maps.Map
const spots: MapSpot[] = [35, 37, 37, 37].map((lat, i) => ({
  lat,
  lng: 127,
  spotId: i === 3 ? undefined : i,
  flowers: [],
  categories: ['CHERRY'],
  maxStage: 'Peak',
  statuses: [i === 2 ? 'STARTED' : 'PEAK'],
  type: 'ATTRACTION',
}))
const state = useFilterStore.getState
const pin = (iconKey: string, latitude: number) => ({
  id: iconKey + latitude,
  name: iconKey,
  latitude,
  longitude: 127,
  iconKey,
  linkUrl: '/',
})
const promotionalPins = [pin('TREE', 35.5), pin('TREE', 37.5), pin('SUNRISE', 37.5)]
const render = (isStale = false, filtered = spots) =>
  act(async () =>
    root.render(
      h(VisibleSpotsSync, {
        map,
        spots: filtered,
        allSpots: spots,
        promotionalPins,
        isStale,
        applied: state().applied,
      })
    )
  )

beforeEach(() => {
  minLat = 35
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('kakao', {
    maps: {
      event: {
        addListener: (_map: unknown, name: string, cb: () => void) => {
          if (name === 'idle') idle = cb
        },
        removeListener: () => {
          idle = undefined
        },
      },
    },
  })
  root = createRoot(document.createElement('div'))
})

afterEach(async () => {
  await act(async () => root.unmount())
  state().reset()
  useDrawerStore.getState().closeDrawer()
  vi.unstubAllGlobals()
})

it('닫힌 상태와 핀 목록에서는 순회하지 않고 필터를 열 때 최신 영역만 센다', async () => {
  const initial = state()
  const read = vi.spyOn(spots, Symbol.iterator)
  await render()
  act(() => useDrawerStore.getState().openPinDrawer([]))
  expect(idle).toBeUndefined()
  expect(read).not.toHaveBeenCalled()
  read.mockRestore()
  expect(state()).toBe(initial)
  minLat = 37
  act(() => useDrawerStore.getState().openFilterDrawer())
  expect(state()).toMatchObject({
    visibleSpotIds: [1, 2],
    draftVisibleCount: 2,
    mapCenter: { lat: 37.5, lng: 127 },
  })
  act(() => state().toggleDraftTiming('PEAK_NOW'))
  expect(state().draftVisibleCount).toBe(1)
  expect(state().visibleSpotIds).toEqual([1, 2])
  act(() => useDrawerStore.getState().closeDrawer())
  expect(idle).toBeUndefined()
  minLat = 35
  act(() => useDrawerStore.getState().openFilterDrawer())
  expect(state().visibleSpotIds).toEqual([0])
})

it('권역 이동 중 stale 표시를 유지하고 새 조건의 결과를 발행한다', async () => {
  await render()
  act(() => useDrawerStore.getState().openFilterDrawer())
  act(() => state().toggleDraftTiming('PEAK_NOW'))
  act(() => state().applyDraft())
  expect(state().visibleAppliedFor).not.toBe(state().applied)
  await render(true)
  minLat = 37
  act(() => idle!())
  expect(state().isVisibleStale).toBe(true)
  await render(false, [spots[1]])
  expect(state().visibleAppliedFor).toBe(state().applied)
  expect(state()).toMatchObject({
    isVisibleStale: false,
    visibleSpotIds: [1],
    draftVisibleCount: 1,
  })
})

it('화면 안에 없는 꽃·시기는 0개 대신 전국 개수를 보여준다', async () => {
  minLat = 33
  await render()
  act(() => useDrawerStore.getState().openFilterDrawer())
  // 필터를 걸지 않았으면 화면 기준 그대로다.
  expect(state()).toMatchObject({ draftVisibleCount: 0, visibleCount: 0, totalCount: 3 })
  act(() => state().toggleDraftTiming('PEAK_NOW'))
  expect(state().draftVisibleCount).toBe(2)
  act(() => state().toggleDraftCategory('CAMELLIA'))
  expect(state().draftVisibleCount).toBe(0)
})

it('겨울 명소를 고르면 꽃 대신 그 핀을 센다', async () => {
  minLat = 37
  await render()
  act(() => useDrawerStore.getState().openFilterDrawer())
  expect(state().availableLandmarks).toEqual(['TREE', 'SUNRISE'])
  act(() => state().toggleDraftLandmark('TREE'))
  expect(state().draftVisibleCount).toBe(1)
  act(() => state().toggleDraftLandmark('SUNRISE'))
  expect(state().draftVisibleCount).toBe(2)
  act(() => state().applyDraft())
  await render(false, [])
  expect(state()).toMatchObject({ visibleSpotIds: [], visibleCount: 2, totalCount: 3 })
})
