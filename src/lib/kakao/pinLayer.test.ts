import { afterEach, it, expect, vi } from 'vitest'
import { createPinLayer } from './pinLayer'

afterEach(() => vi.unstubAllGlobals())

it('개화 핀은 같은 판에 붙이고 앵커·화면 경계·줌·삭제를 유지한다', () => {
  const panel = document.createElement('div')
  let redraw = () => {}
  class Overlay {
    onAdd() {}
    onRemove() {}
    draw() {}
    getPanels() {
      return { overlayLayer: panel }
    }
    setMap(map: unknown) {
      if (!map) return this.onRemove()
      this.onAdd()
      redraw = () => this.draw()
      redraw()
    }
  }
  const listeners = new Map<string, () => void>()
  const event = {
    addListener: (_: unknown, type: string, handler: () => void) => listeners.set(type, handler),
    removeListener: (_: unknown, type: string) => listeners.delete(type),
  }
  vi.stubGlobal('kakao', { maps: { AbstractOverlay: Overlay, event } })
  let scale = 1
  const map = {
    getNode: () => ({ clientWidth: 390, clientHeight: 844 }),
    getProjection: () => ({
      containerPointFromCoords: (p: unknown) => p,
      pointFromCoords: ({ x, y }: kakao.maps.Point) => ({ x: x * scale, y: y * scale }),
    }),
  } as unknown as kakao.maps.Map
  const layer = createPinLayer(map)
  const a = document.createElement('div'),
    b = document.createElement('div')
  const p = { x: 130, y: 250 }
  const q = { x: -1, y: 2 }
  const remove = layer.add(a, p as unknown as kakao.maps.LatLng)
  layer.add(b, q as unknown as kakao.maps.LatLng)
  const first = a.parentElement!,
    second = b.parentElement!
  Object.defineProperties(first, { offsetWidth: { value: 77 }, offsetHeight: { value: 47 } })
  Object.defineProperties(second, {
    offsetWidth: {
      get() {
        expect(first.style.margin).toBe('')
        return 56
      },
    },
    offsetHeight: { value: 65 },
  })
  layer.flush()
  expect(panel.childElementCount).toBe(1)
  expect(first.style.marginLeft).toBe('-38px')
  expect(first.style.marginTop).toBe('-47px')
  expect(second.hidden).toBe(true)
  q.x = 10
  layer.sync()
  expect(second.hidden).toBe(false)
  expect(second.style.left).toBe('10px')
  expect(second.style.marginLeft).toBe('-28px')
  for (const [x, y, hidden] of [
    [0, 0, false],
    [389, 843, false],
    [390, 843, true],
    [389, 844, true],
    [0, -1, true],
  ] as const) {
    Object.assign(q, { x, y })
    layer.sync()
    expect(second.hidden).toBe(hidden)
  }
  scale = 2
  redraw()
  expect(first.style.left).toBe('260px')
  expect(first.style.top).toBe('500px')

  const pane = panel.firstElementChild as HTMLElement
  expect(pane.style.willChange).toBe('')
  listeners.get('dragstart')!()
  expect(pane.style.willChange).toBe('transform')
  listeners.get('zoom_start')!()
  expect(pane.style.willChange).toBe('')

  remove()
  expect(panel.contains(a)).toBe(false)
  layer.destroy()
  expect(panel.childElementCount).toBe(0)
  expect(listeners.size).toBe(0)
})
