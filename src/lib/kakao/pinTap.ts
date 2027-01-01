import { zoomToCluster } from '@/lib/kakao/zoomToCluster'
import { canSplitByZoom } from '@/lib/utils/mapCluster'
import type { NearbyPin } from '@/lib/utils/nearbyPins'

// 꽃 핀과 트리·일출 핀은 서로 다른 판에 따로 그려 상대를 모른다. 누른 자리에 겹친 핀을 찾으려고
// 핀 요소마다 담긴 명소를 여기에 함께 등록한다.
const pinsByElement = new WeakMap<Element, () => NearbyPin[]>()

export function registerPin(element: Element, getPins: () => NearbyPin[]) {
  pinsByElement.set(element, getPins)
}

/** 누른 자리에 있는 모든 핀의 명소. 누른 핀이 맨 앞이다. */
function pinsAtTap(element: Element, event: Event): NearbyPin[] {
  let x: number
  let y: number
  // 키보드·스크린리더로 누르면 좌표가 없어(detail 0) 핀 가운데를 쓴다.
  if (event instanceof MouseEvent && event.detail > 0) {
    x = event.clientX
    y = event.clientY
  } else {
    const rect = element.getBoundingClientRect()
    x = rect.left + rect.width / 2
    y = rect.top + rect.height / 2
  }
  const elements = new Set([element])
  for (const hit of document.elementsFromPoint(x, y)) {
    const pin = hit.closest('[role="button"]')
    if (pin) elements.add(pin)
  }
  return [...elements].flatMap((pin) => pinsByElement.get(pin)?.() ?? [])
}

interface PinTapHandlers {
  /** 누른 자리에 명소가 하나뿐일 때 */
  onSingle: () => void
  /** 확대해도 갈라지지 않을 때 */
  onOverlap: (pins: NearbyPin[]) => void
}

/** 핀·묶음을 눌렀을 때: 한 곳이면 열고, 여러 곳이면 확대하고, 확대해도 겹치면 목록으로 고르게 한다. */
export function handlePinTap(
  map: kakao.maps.Map,
  element: Element,
  event: Event,
  center: { lat: number; lng: number },
  { onSingle, onOverlap }: PinTapHandlers
) {
  const pins = pinsAtTap(element, event)
  if (pins.length < 2) onSingle()
  else if (canSplitByZoom(pins, map.getLevel())) zoomToCluster(map, pins, center)
  else onOverlap(pins)
}
