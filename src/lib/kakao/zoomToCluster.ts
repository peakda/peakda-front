/**
 * 묶음을 눌렀을 때 구성원이 모두 보이게 확대한다. 꽃 묶음과 일출·트리 묶음이 같이 쓴다.
 *
 * 평균 좌표로 2단계 확대하면 구성원이 화면 밖으로 흩어지므로 구성원 전체를 감싸는 영역에 맞춘다.
 * padding 은 헤더·카테고리·검색바(위)와 Nav(아래)에 가리지 않을 만큼.
 */
export function zoomToCluster(
  map: kakao.maps.Map,
  members: { lat: number; lng: number }[],
  center: { lat: number; lng: number }
) {
  const level = map.getLevel()
  const bounds = new kakao.maps.LatLngBounds()
  members.forEach(({ lat, lng }) => bounds.extend(new kakao.maps.LatLng(lat, lng)))
  map.setBounds(bounds, 180, 40, 140, 40)
  // 거리 기반 묶음은 구성원이 화면 절반보다 넓게 퍼질 수 있어, 그러면 setBounds 가
  // 같은 레벨에 머물러 눌러도 아무 일이 없다. 그때는 한 단계만 확대한다.
  if (map.getLevel() >= level) {
    map.setLevel(level - 1, { anchor: new kakao.maps.LatLng(center.lat, center.lng) })
  }
}
