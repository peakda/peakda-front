import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FilterValues, PinTypeFilter } from '@/stores/useFilterStore'
import { MapEmptyNotice } from './MapEmptyNotice'

let root: Root
let container: HTMLElement
let idle: (() => void) | undefined
let minLat: number
const panTo = vi.fn()
const map = {
  getBounds: () => ({
    getSouthWest: () => ({ getLat: () => minLat, getLng: () => 126 }),
    getNorthEast: () => ({ getLat: () => minLat + 1, getLng: () => 128 }),
  }),
  getCenter: () => ({ getLat: () => minLat + 0.5, getLng: () => 127 }),
  panTo,
} as unknown as kakao.maps.Map

const none: FilterValues = { region: null, timing: null, categories: [], landmarks: [] }
const camellia: FilterValues = { ...none, categories: ['CAMELLIA'] }
const results = [
  { lat: 33.5, lng: 126.5 },
  { lat: 35, lng: 127 },
]

const render = (applied: FilterValues, pinType: PinTypeFilter, points = results, isStale = false) =>
  act(async () =>
    root.render(h(MapEmptyNotice, { map, results: points, applied, pinType, isStale }))
  )

beforeEach(() => {
  minLat = 37
  panTo.mockClear()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('kakao', {
    maps: {
      LatLng: class {
        constructor(
          public lat: number,
          public lng: number
        ) {}
      },
      event: {
        addListener: (_map: unknown, _name: string, cb: () => void) => {
          idle = cb
        },
        removeListener: () => {
          idle = undefined
        },
      },
    },
  })
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

it('화면에만 없으면 안내를 띄우고, 누르면 가장 가까운 명소로 옮긴다', async () => {
  await render(camellia, 'ALL')
  expect(container.textContent).toBe('이 지역엔 없어요.가까운 곳 보기')
  container.querySelector('button')!.click()
  expect(panTo).toHaveBeenCalledWith({ lat: 35, lng: 127 })

  minLat = 34.5
  act(() => idle!())
  expect(container.textContent).toBe('')
})

it('동네 탭이 비었을 때는 버튼 없이 안내만 띄운다', async () => {
  await render(none, 'LOCAL', [])
  expect(container.textContent).toBe('이 지역엔 아직 동네 스팟이 없어요')
  expect(container.querySelector('button')).toBeNull()
})

it('필터가 없거나 데이터를 받는 중이면 띄우지 않는다', async () => {
  await render(none, 'ALL')
  expect(container.textContent).toBe('')
  await render(camellia, 'ALL', results, true)
  expect(container.textContent).toBe('')
})
