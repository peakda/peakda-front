import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handlePinTap, registerPin } from './pinTap'
import { zoomToCluster } from '@/lib/kakao/zoomToCluster'
import type { MapSpot } from '@/lib/utils/mapCluster'
import type { LandmarkPin, NearbyPin } from '@/lib/utils/nearbyPins'

vi.mock('@/lib/kakao/zoomToCluster', () => ({ zoomToCluster: vi.fn() }))

const spot = (spotId: number, lat: number): MapSpot => ({
  lat,
  lng: 127,
  title: `꽃 ${spotId}`,
  spotId,
  type: 'ATTRACTION',
  flowers: [],
  maxStage: 'Peak',
  statuses: [],
  categories: [],
})
const sunrise = (lat: number): LandmarkPin => ({
  id: 'SUNRISE_1',
  name: '일출',
  iconKey: 'SUNRISE',
  latitude: lat,
  longitude: 127,
  lat,
  lng: 127,
  linkUrl: '/festivals/1',
})

const createPin = (pins: NearbyPin[]) => {
  const element = document.createElement('div')
  element.setAttribute('role', 'button')
  element.append(document.createElement('span'))
  registerPin(element, () => pins)
  return element
}
const click = (init: MouseEventInit = { detail: 1, clientX: 10, clientY: 20 }) =>
  new MouseEvent('click', init)

const elementsFromPoint = vi.fn<(x: number, y: number) => Element[]>()
const onSingle = vi.fn()
const onOverlap = vi.fn()
const tap = (element: Element, level: number, event: Event = click()) => {
  const map = { getLevel: () => level } as kakao.maps.Map
  handlePinTap(map, element, event, { lat: 37, lng: 127 }, { onSingle, onOverlap })
}

beforeEach(() => {
  vi.clearAllMocks()
  document.elementsFromPoint = elementsFromPoint
})

describe('handlePinTap', () => {
  it('누른 자리에 명소가 하나뿐이면 바로 연다', () => {
    const pin = createPin([spot(1, 37)])
    elementsFromPoint.mockReturnValue([pin.firstElementChild!, document.body])
    tap(pin, 8)

    expect(elementsFromPoint).toHaveBeenCalledWith(10, 20)
    expect(onSingle).toHaveBeenCalledOnce()
    expect(zoomToCluster).not.toHaveBeenCalled()
  })

  it('다른 핀과 겹친 자리를 누르면 열지 않고 확대한다', () => {
    const tree = sunrise(37)
    const flower = spot(1, 37.01)
    const top = createPin([tree])
    const below = createPin([flower])
    elementsFromPoint.mockReturnValue([top.firstElementChild!, below])
    tap(top, 8)

    expect(zoomToCluster).toHaveBeenCalledWith(expect.anything(), [tree, flower], {
      lat: 37,
      lng: 127,
    })
    expect(onSingle).not.toHaveBeenCalled()
    expect(onOverlap).not.toHaveBeenCalled()
  })

  it('확대해도 갈라지지 않으면 꽃과 일출을 함께 목록으로 연다', () => {
    const top = createPin([sunrise(37)])
    const below = createPin([spot(1, 37), spot(2, 37)])
    elementsFromPoint.mockReturnValue([top, below])
    tap(top, 8)

    expect(onOverlap.mock.calls[0][0]).toHaveLength(3)
    expect(zoomToCluster).not.toHaveBeenCalled()
  })

  it('최대로 확대한 상태에서 겹치면 목록을 연다', () => {
    const top = createPin([sunrise(37)])
    elementsFromPoint.mockReturnValue([top, createPin([spot(1, 37.01)])])
    tap(top, 1)

    expect(onOverlap).toHaveBeenCalledOnce()
  })

  it('키보드로 누르면 핀 가운데를 기준으로 찾는다', () => {
    const pin = createPin([spot(1, 37)])
    pin.getBoundingClientRect = () => new DOMRect(100, 200, 40, 60)
    elementsFromPoint.mockReturnValue([pin])
    tap(pin, 8, new KeyboardEvent('keydown', { key: 'Enter' }))

    expect(elementsFromPoint).toHaveBeenCalledWith(120, 230)
    expect(onSingle).toHaveBeenCalledOnce()
  })
})
