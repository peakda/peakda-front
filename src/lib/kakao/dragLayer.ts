/**
 * 드래그를 시작하면 핀 판을 GPU 레이어로 분리하고, 줌을 시작하면 되돌린다. 정리 함수를 돌려준다.
 *
 * 카카오는 드래그 때 오버레이 판의 left/top 을 옮겨 매 프레임 핀을 다시 그린다. 판을 분리해 두면 그 비용이 준다.
 * 줌에서는 이득이 확인되지 않아 끈다. 수치는 루트 MEMORY.md 의 지도 항목에 있다.
 */
export function promoteLayerOnDrag(map: kakao.maps.Map, layer: HTMLElement) {
  const promote = () => {
    layer.style.willChange = 'transform'
  }
  const demote = () => {
    layer.style.willChange = ''
  }
  kakao.maps.event.addListener(map, 'dragstart', promote)
  kakao.maps.event.addListener(map, 'zoom_start', demote)
  return () => {
    kakao.maps.event.removeListener(map, 'dragstart', promote)
    kakao.maps.event.removeListener(map, 'zoom_start', demote)
  }
}
