import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PromotionalMapPinResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { usePromotionalPins } from './usePromotionalPins'

const mocks = vi.hoisted(() => ({
  browserOpen: vi.fn(() => Promise.resolve()),
  isNativeApp: vi.fn(() => false),
  track: vi.fn(),
  router: { push: vi.fn() },
}))

vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: mocks.browserOpen } }))
vi.mock('@/lib/auth/nativeAuth', () => ({ isNativeApp: mocks.isNativeApp }))
vi.mock('@/lib/analytics', () => ({ track: mocks.track }))

const LINK = 'https://play-peakda.peakda.workers.dev/'
const SHARK: PromotionalMapPinResponse = {
  id: 'BUSAN_NORTH_PORT',
  name: '부산 북항',
  latitude: 35.11,
  longitude: 129.04,
  iconKey: 'SHARK',
  linkUrl: LINK,
}
const TREE: PromotionalMapPinResponse = {
  id: 'TREE_12',
  name: '더현대 서울 크리스마스 트리',
  latitude: 37.5259,
  longitude: 126.9284,
  iconKey: 'TREE',
  linkUrl: '/festivals/12',
}
const SUNRISE: PromotionalMapPinResponse = {
  id: 'SUNRISE_20886',
  name: '일출 명소',
  latitude: 33.3,
  longitude: 126.8,
  iconKey: 'SUNRISE',
  linkUrl: '/festivals/20886',
}

interface Coords {
  lat: number
  lng: number
}
const KOREA = { south: 33, west: 126, north: 38, east: 130 }

let level: number
let positions: number
let projections: number
let screen: typeof KOREA
// 오버레이 판에서 좌표 1도가 차지하는 px. 줌이 바뀌면 달라진다.
let pxPerDegree: number
const setBounds = vi.fn()
const setLevel = vi.fn()
const map = {
  getLevel: () => level,
  setBounds,
  setLevel,
  getBounds: () => ({
    getSouthWest: () => ({
      getLat: () => screen.south,
      getLng: () => screen.west,
      lat: screen.south,
      lng: screen.west,
    }),
    getNorthEast: () => ({
      getLat: () => screen.north,
      getLng: () => screen.east,
      lat: screen.north,
      lng: screen.east,
    }),
  }),
  getProjection: () => ({
    containerPointFromCoords: ({ lat, lng }: Coords) => {
      projections++
      return {
        x: lng - screen.west,
        y: screen.north - lat,
      }
    },
    pointFromCoords: ({ lat, lng }: Coords) => ({ x: lng * pxPerDegree, y: -lat * pxPerDegree }),
  }),
} as unknown as kakao.maps.Map

let root: Root
let pane: HTMLElement
let overlays: Set<Overlay>
let listeners: Map<string, Set<() => void>>
const fire = (type: string) => listeners.get(type)?.forEach((listener) => listener())
const listenerCount = () => [...listeners.values()].reduce((sum, { size }) => sum + size, 0)
// 카카오는 줌이 끝나면 오버레이를 다시 그린 뒤 zoom_changed → idle 순으로 알린다.
const zoomTo = (next: number) => {
  level = next
  overlays.forEach((overlay) => overlay.draw())
  fire('zoom_changed')
  fire('idle')
}

// 카카오는 setMap(map) 에서 onAdd → draw 를, setMap(null) 에서 onRemove 를 부른다.
class Overlay {
  onAdd() {}
  draw() {}
  onRemove() {}
  setMap(value: unknown) {
    if (!value) {
      overlays.delete(this)
      this.onRemove()
      return
    }
    overlays.add(this)
    this.onAdd()
    this.draw()
  }
  getPanels() {
    return { overlayLayer: pane }
  }
}

const onOverlapClick = vi.fn()
function Component({ pins }: { pins: PromotionalMapPinResponse[] | undefined }) {
  usePromotionalPins(map, pins, onOverlapClick)
  return null
}
const render = (pins: PromotionalMapPinResponse[] | undefined) =>
  act(async () => root.render(h(Component, { pins })))
const allPins = () => [...pane.querySelectorAll<HTMLElement>('[role="button"]')]
const shownNames = () =>
  allPins()
    .filter((pin) => !pin.hidden)
    .map((pin) => pin.getAttribute('aria-label'))
const onlyContent = () => {
  expect(shownNames()).toHaveLength(1)
  return allPins()[0]
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  pane = document.createElement('div')
  document.elementsFromPoint = () => []
  overlays = new Set()
  listeners = new Map()
  positions = projections = 0
  level = 3
  screen = KOREA
  pxPerDegree = 1
  mocks.isNativeApp.mockReturnValue(false)
  mocks.browserOpen.mockClear()
  mocks.track.mockClear()
  onOverlapClick.mockClear()
  mocks.router.push.mockClear()
  setBounds.mockReset()
  setLevel.mockReset()
  vi.stubGlobal('open', vi.fn())
  vi.stubGlobal('kakao', {
    maps: {
      AbstractOverlay: Overlay,
      event: {
        addListener: (_target: object, type: string, handler: () => void) =>
          listeners.set(type, (listeners.get(type) ?? new Set()).add(handler)),
        removeListener: (_target: object, type: string, handler: () => void) =>
          listeners.get(type)?.delete(handler),
      },
      LatLng: class {
        constructor(
          public lat: number,
          public lng: number
        ) {
          positions++
        }
      },
      LatLngBounds: class {
        points: Coords[] = []
        extend({ lat, lng }: Coords) {
          this.points.push({ lat, lng })
        }
      },
    },
  })
  root = createRoot(document.createElement('div'))
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

describe('usePromotionalPins', () => {
  it('SHARK 핀을 응답 좌표에 상어 아이콘과 이름표로 그린다', async () => {
    await render([SHARK])

    const content = onlyContent()
    expect(content.style.left).toBe('129.04px')
    expect(content.style.top).toBe('-35.11px')
    expect(content.getAttribute('aria-label')).toBe('부산 북항')
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/shark-pin.svg')
    expect(content.querySelector('img')?.classList.contains('size-full')).toBe(true)
  })

  it('레벨 3 이하는 개별 핀 크기와 기본 이미지로 그린다', async () => {
    await render([SHARK])

    const content = onlyContent()
    expect(content.classList.contains('scale-140')).toBe(false)
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/shark-pin.svg')
  })

  it('레벨 4 이상은 처음부터 크게, 고화질 이미지로 그린다', async () => {
    level = 8
    await render([SHARK])

    const content = onlyContent()
    expect(content.classList.contains('scale-140')).toBe(true)
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/shark-pin-large.svg')
  })

  it('줌으로 레벨 3과 4 사이를 넘으면 크기와 이미지를 바꾼다', async () => {
    await render([SHARK])
    const content = onlyContent()

    zoomTo(4)
    expect(content.classList.contains('scale-140')).toBe(true)
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/shark-pin-large.svg')

    zoomTo(3)
    expect(content.classList.contains('scale-140')).toBe(false)
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/shark-pin.svg')
  })

  it('줌으로 배율이 바뀌면 새 위치로 옮긴다', async () => {
    await render([SHARK])

    pxPerDegree = 2
    zoomTo(2)
    expect(onlyContent().style.left).toBe('258.08px')
    expect(onlyContent().style.top).toBe('-70.22px')
  })

  it('화면 밖 핀은 좌표와 DOM을 만들지 않고 왕복 이동하면 기존 DOM을 쓴다', async () => {
    screen = { ...KOREA, east: 128 }
    await render([SHARK, TREE])
    expect(positions).toBe(1)
    expect(allPins()).toHaveLength(1)
    const tree = onlyContent()
    screen = { ...KOREA, west: 128 }
    fire('idle')
    expect(tree.parentElement).toBeNull()
    screen = KOREA
    fire('idle')
    expect(shownNames()).toEqual([SHARK.name, TREE.name])
    expect(allPins()[1]).toBe(tree)
    expect(positions).toBe(2)
  })

  it('화면 밖 핀은 감추고, 이동이 멈추면 새 화면에 맞춘다', async () => {
    screen = { ...KOREA, east: 128 }
    await render([SHARK, TREE])
    expect(shownNames()).toEqual([TREE.name])

    screen = { ...KOREA, west: 128 }
    fire('bounds_changed') // 드래그 중에는 건드리지 않는다
    expect(shownNames()).toEqual([TREE.name])
    fire('idle')
    expect(shownNames()).toEqual([SHARK.name])
  })

  it('드래그를 시작하면 핀 판을 레이어로 분리하고, 줌을 시작하면 되돌린다', async () => {
    await render([SHARK])
    const layer = onlyContent().parentElement!
    expect(layer.style.willChange).toBe('')

    fire('dragstart')
    expect(layer.style.willChange).toBe('transform')
    fire('zoom_start')
    expect(layer.style.willChange).toBe('')
  })

  it('핀을 내리면 지도 리스너도 해제한다', async () => {
    await render([SHARK])
    expect(listenerCount()).toBeGreaterThan(0)

    await act(async () => root.render(h(Component, { pins: undefined })))
    expect(listenerCount()).toBe(0)
    expect(allPins()).toHaveLength(0)
  })

  it('투명 여백은 탭을 흘려보내고 보이는 원과 꼬리만 눌린다', async () => {
    await render([SHARK])
    const content = onlyContent()

    expect(content.classList.contains('pointer-events-none')).toBe(true)
    const hitAreas = content.querySelectorAll('span.pointer-events-auto')
    expect(hitAreas).toHaveLength(2)

    hitAreas[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(window.open).toHaveBeenCalledTimes(1)
    hitAreas[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(window.open).toHaveBeenCalledTimes(2)
  })

  it('웹에서 탭하면 linkUrl 을 새 창으로 열고 집계한다', async () => {
    await render([SHARK])
    onlyContent().click()

    expect(window.open).toHaveBeenCalledWith(LINK, '_blank', 'noopener,noreferrer')
    expect(mocks.browserOpen).not.toHaveBeenCalled()
    expect(mocks.track).toHaveBeenCalledWith('map_promo_pin_click', { pin_id: 'BUSAN_NORTH_PORT' })
  })

  it('앱에서 탭하면 Custom Tab 으로 연다', async () => {
    mocks.isNativeApp.mockReturnValue(true)
    await render([SHARK])
    onlyContent().click()

    expect(mocks.browserOpen).toHaveBeenCalledWith({ url: LINK })
    expect(window.open).not.toHaveBeenCalled()
  })

  it('키보드 Enter 로도 연다', async () => {
    await render([SHARK])
    onlyContent().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))

    expect(window.open).toHaveBeenCalledTimes(1)
  })

  it('TREE 핀은 트리 아이콘으로 그리고, 탭하면 앱 안에서 상세로 이동한다', async () => {
    mocks.isNativeApp.mockReturnValue(true)
    await render([TREE])
    const content = onlyContent()
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/tree-pin.webp')

    content.click()

    expect(mocks.router.push).toHaveBeenCalledWith('/festivals/12')
    expect(mocks.browserOpen).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
    expect(mocks.track).toHaveBeenCalledWith('map_promo_pin_click', { pin_id: 'TREE_12' })
  })

  it.each([false, true])(
    'SUNRISE 핀은 응답 좌표에 표시하고 앱 안의 상세로 이동한다 (native=%s)',
    async (native) => {
      mocks.isNativeApp.mockReturnValue(native)
      await render([SUNRISE])

      const content = onlyContent()
      expect(content.style.left).toBe(`${SUNRISE.longitude}px`)
      expect(content.style.top).toBe(`${-SUNRISE.latitude}px`)
      expect(content.getAttribute('aria-label')).toBe(SUNRISE.name)
      expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/sunrise-pin.webp')
      expect(content.querySelector('img')?.classList.contains('h-auto')).toBe(true)
      expect(content.querySelector('img')?.classList.contains('w-full')).toBe(true)
      content.click()

      expect(mocks.router.push).toHaveBeenCalledWith('/festivals/20886')
      expect(mocks.browserOpen).not.toHaveBeenCalled()
      expect(window.open).not.toHaveBeenCalled()
      expect(mocks.track).toHaveBeenCalledWith('map_promo_pin_click', { pin_id: SUNRISE.id })
    }
  )

  it('SUNRISE 핀은 줌에 따라 크기를 바꿔도 같은 이미지와 비율을 유지한다', async () => {
    await render([SUNRISE])
    const content = onlyContent()
    expect(content.classList.contains('scale-140')).toBe(false)

    zoomTo(4)
    expect(content.classList.contains('scale-140')).toBe(true)
    expect(content.querySelector('img')?.getAttribute('src')).toBe('/images/sunrise-pin.webp')
    expect(content.querySelector('img')?.classList.contains('h-auto')).toBe(true)

    zoomTo(3)
    expect(content.classList.contains('scale-140')).toBe(false)
    expect(allPins()).toHaveLength(1)
  })

  it('서로 다른 핀이 섞인 응답에서도 SUNRISE 핀을 함께 표시한다', async () => {
    await render([SHARK, TREE, SUNRISE])

    expect(shownNames()).toEqual([SHARK.name, TREE.name, SUNRISE.name])
  })

  it("'//' 로 시작하는 주소는 내부 경로로 보지 않고 새 창으로 연다", async () => {
    await render([{ ...SHARK, linkUrl: '//example.com/' }])
    onlyContent().click()

    expect(mocks.router.push).not.toHaveBeenCalled()
    expect(window.open).toHaveBeenCalledWith('//example.com/', '_blank', 'noopener,noreferrer')
  })

  it('모르는 iconKey 는 그리지 않는다', async () => {
    await render([{ ...SHARK, iconKey: 'WHALE' }])

    expect(allPins()).toHaveLength(0)
  })

  it('응답에서 핀이 빠지면(다른 권역) 지도에서 내린다', async () => {
    await render([SHARK])
    expect(allPins()).toHaveLength(1)

    await render([])
    expect(allPins()).toHaveLength(0)
  })
})

describe('일출·트리 묶음', () => {
  // 레벨 8(약 128m/px)에서 서로 수 px 안이라 묶이고, 다른 지역 핀과는 묶이지 않는다.
  const near = (pin: PromotionalMapPinResponse, id: number): PromotionalMapPinResponse => ({
    ...pin,
    id: `${pin.iconKey}_near_${id}`,
    name: `${pin.iconKey} ${id}`,
    latitude: 37.5 + id * 0.001,
    longitude: 127 + id * 0.001,
  })
  const badge = () => pane.querySelector('[aria-label$="묶음"] > span:last-child')
  const clusterIcon = () => pane.querySelector('[aria-label$="묶음"] img')?.getAttribute('src')

  it('묶음 구성원은 SDK 좌표와 DOM을 만들지 않고 같은 묶음을 재사용한다', async () => {
    level = 8
    await render([near(TREE, 1), near(SUNRISE, 2), near(SUNRISE, 3)])
    expect(positions).toBe(1)
    expect(allPins()).toHaveLength(1)
    const cluster = onlyContent()
    projections = 0
    fire('idle')
    expect(projections).toBe(3) // 화면 모서리 두 곳과 묶음 중심
    zoomTo(3)
    expect(allPins()).toHaveLength(3)
    zoomTo(8)
    expect(onlyContent()).toBe(cluster)
  })

  it('레벨 4 이상에서 가까운 일출·트리를 묶고 나머지 수를 배지로 보인다', async () => {
    level = 8
    await render([near(SUNRISE, 1), near(SUNRISE, 2), near(TREE, 3), SUNRISE])

    expect(shownNames()).toEqual([SUNRISE.name, '일출·트리 명소 3곳 묶음'])
    expect(badge()?.textContent).toBe('+2')
  })

  it('레벨 3 이하로 확대하면 하나씩 보이고, 축소하면 다시 묶는다', async () => {
    level = 8
    await render([near(SUNRISE, 1), near(TREE, 2)])
    expect(shownNames()).toEqual(['일출·트리 명소 2곳 묶음'])

    zoomTo(3)
    expect(shownNames()).toEqual(['SUNRISE 1', 'TREE 2'])
    zoomTo(4)
    zoomTo(8)
    expect(shownNames()).toEqual(['일출·트리 명소 2곳 묶음'])
  })

  it.each([
    ['트리가 더 많으면 트리', [near(SUNRISE, 1), near(TREE, 2), near(TREE, 3)], 'tree', '#C22F45'],
    ['같으면 일출', [near(TREE, 1), near(SUNRISE, 2)], 'sunrise', '#D63A2B'],
    [
      '일출이 더 많으면 일출',
      [near(TREE, 1), near(SUNRISE, 2), near(SUNRISE, 3)],
      'sunrise',
      '#D63A2B',
    ],
  ])('대표 아이콘과 배지 색: %s', async (_, pins, icon, color) => {
    level = 8
    await render(pins)

    expect(clusterIcon()).toBe(`/images/${icon}-pin.webp`)
    expect(badge()?.classList.contains(`bg-[${color}]`)).toBe(true)
  })

  it('상어 핀은 가까이 있어도 묶지 않는다', async () => {
    level = 8
    await render([near(SHARK, 1), near(SUNRISE, 2), near(TREE, 3)])

    expect(shownNames()).toEqual(['SHARK 1', '일출·트리 명소 2곳 묶음'])
  })

  it('묶음을 누르면 링크를 열지 않고 구성원이 모두 보이게 확대한다', async () => {
    level = 8
    setBounds.mockImplementation(() => (level = 5))
    const pins = [near(SUNRISE, 1), near(TREE, 2)]
    await render(pins)
    pane.querySelector<HTMLElement>('[aria-label$="묶음"]')!.click()

    expect(setBounds).toHaveBeenCalledTimes(1)
    expect(setBounds.mock.calls[0][0].points).toEqual(
      pins.map(({ latitude: lat, longitude: lng }) => ({ lat, lng }))
    )
    expect(setLevel).not.toHaveBeenCalled()
    expect(mocks.router.push).not.toHaveBeenCalled()
    expect(mocks.track).not.toHaveBeenCalled()
  })

  it('확대해도 갈라지지 않는 묶음은 확대하지 않고 목록으로 넘긴다', async () => {
    level = 8
    await render([near(SUNRISE, 1), { ...near(TREE, 1), id: 'TREE_same' }])
    pane.querySelector<HTMLElement>('[aria-label$="묶음"]')!.click()

    expect(onOverlapClick.mock.calls[0][0].map(({ id }: { id: string }) => id)).toEqual([
      'SUNRISE_near_1',
      'TREE_same',
    ])
    expect(setBounds).not.toHaveBeenCalled()
  })

  it('영역에 맞춰도 레벨이 그대로면 한 단계 확대한다', async () => {
    level = 8
    await render([near(SUNRISE, 1), near(TREE, 2)])
    pane.querySelector<HTMLElement>('[aria-label$="묶음"]')!.click()

    expect(setLevel).toHaveBeenCalledWith(7, expect.anything())
  })

  it('화면 밖 묶음은 감춘다', async () => {
    level = 8
    screen = { ...KOREA, east: 126.5 }
    await render([near(SUNRISE, 1), near(TREE, 2)])

    expect(shownNames()).toEqual([])
  })
})

it('같은 아이콘은 한 번만 미리 받고 크기만 바뀌면 src를 다시 쓰지 않는다', async () => {
  const preload = vi.fn()
  vi.stubGlobal(
    'Image',
    class {
      set src(value: string) {
        preload(value)
      }
    }
  )
  await render([TREE, { ...TREE, id: 'second' }, SUNRISE, SHARK])
  expect(preload).toHaveBeenCalledTimes(4)
  const image = allPins()[0].querySelector('img')!
  const setter = vi.spyOn(image, 'src', 'set')
  zoomTo(3)
  zoomTo(5)
  expect(setter).not.toHaveBeenCalled()
  setter.mockRestore()
})
