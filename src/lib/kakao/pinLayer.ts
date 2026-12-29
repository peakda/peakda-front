import { promoteLayerOnDrag } from '@/lib/kakao/dragLayer'

// CustomOverlay와 같은 앵커(0.5, 1)를 사용하되 프레임 내 쓰기와 크기 읽기를 분리한다.
export function createPinLayer(map: kakao.maps.Map) {
  const overlay = new kakao.maps.AbstractOverlay()
  const layer = document.createElement('div')
  layer.style.cssText = 'position:absolute;left:0;top:0'
  const pins = new Map<HTMLElement, kakao.maps.LatLng>()
  const pending = new Set<HTMLElement>()

  function place(
    projection: kakao.maps.MapProjection,
    node: HTMLElement,
    position: kakao.maps.LatLng
  ) {
    const { x, y } = projection.pointFromCoords(position)
    const left = x + 'px'
    const top = y + 'px'
    if (node.style.left !== left) node.style.left = left
    if (node.style.top !== top) node.style.top = top
  }

  // 이동 중에는 판 자체가 움직인다. 화면 밖에서 준비한 핀의 노출은 기존처럼 정착 시 갱신한다.
  function sync(nodes: Iterable<HTMLElement> = pins.keys()) {
    const projection = map.getProjection()
    // 경위도 변환을 왕복하면 실제 폭·높이에서 1px 어긋날 수 있다.
    const { clientWidth: width, clientHeight: height } = map.getNode()
    for (const node of nodes) {
      const position = pins.get(node)!
      const { x, y } = projection.containerPointFromCoords(position)
      const hidden = x < 0 || y < 0 || x >= width || y >= height
      if (node.hidden !== hidden) node.hidden = hidden
      if (!hidden) place(projection, node, position)
    }
  }

  overlay.onAdd = () => overlay.getPanels().overlayLayer.append(layer)
  overlay.onRemove = () => layer.remove()
  overlay.draw = () => sync()
  overlay.setMap(map)
  const stopPromoting = promoteLayerOnDrag(map, layer)
  return {
    add(content: HTMLElement, position: kakao.maps.LatLng) {
      const node = document.createElement('div')
      node.style.cssText = 'position:absolute;z-index:0;white-space:nowrap'
      node.append(content)
      pins.set(node, position)
      pending.add(node)
      layer.append(node)
      return () => {
        pending.delete(node)
        pins.delete(node)
        node.remove()
      }
    },
    flush() {
      if (!pending.size) return
      // 여러 꽃·배지·서체에 따라 너비가 다르다. SDK처럼 offsetWidth의 절반을 버림한다.
      const sizes = Array.from(
        pending,
        (node) => [node, node.offsetWidth, node.offsetHeight] as const
      )
      sync(pending)
      for (const [node, w, h] of sizes) {
        node.style.margin = -h + 'px 0 0 ' + -Math.floor(w / 2) + 'px'
      }
      pending.clear()
    },
    sync,
    destroy() {
      stopPromoting()
      overlay.setMap(null)
      pending.clear()
      pins.clear()
    },
  }
}
