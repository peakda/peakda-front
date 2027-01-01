import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Browser } from '@capacitor/browser'
import type { PromotionalMapPinResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { PROMOTIONAL_PIN_ICON } from '@/constants/map'
import { mapBox } from '@/lib/kakao/mapViewport'
import { handlePinTap, registerPin } from '@/lib/kakao/pinTap'
import { cn } from '@/lib/utils/cn'
import { CLUSTER_MIN_LEVEL, clusterSpots } from '@/lib/utils/mapCluster'
import type { LandmarkPin, NearbyPin } from '@/lib/utils/nearbyPins'
import { track } from '@/lib/analytics'
import { isNativeApp } from '@/lib/auth/nativeAuth'
import { promoteLayerOnDrag } from '@/lib/kakao/dragLayer'

// 레이아웃은 개별 핀 크기(60px, 원 지름 40px)로 두고 큰 핀은 꼬리 끝을 기준으로 확대한다(84px, 원 지름 56px).
// 아이콘 높이의 96%(57px) 지점이 꼬리 끝이라, 그 끝이 좌표에 오게 왼쪽·위로 당겨 둔다.
const PIN_CLASS = 'pointer-events-none absolute -mt-[57px] -ml-[30px] size-15 origin-[50%_96%]'
// 클러스터가 생기는 레벨(CLUSTER_MIN_LEVEL)부터 클러스터와 같은 크기로 키운다.
const LARGE_PIN_CLASS = 'scale-140'

// 일출·트리 묶음. 큰 핀(84px)과 같은 자리·크기인데, 배지까지 확대되지 않게 scale 대신 실제 크기로 그린다.
// 배지 위치·크기는 꽃 묶음(createClusterHTML)과 같다 — 좌표에서 오른쪽 36px·위 11px 이 배지의 오른쪽 아래 모서리다.
const CLUSTER_CLASS = 'pointer-events-none absolute -mt-[80px] -ml-[42px] size-[84px]'
const CLUSTER_BADGE_CLASS =
  'pointer-events-auto absolute right-[6px] bottom-[15px] cursor-pointer rounded-full px-2 py-[5px] text-[13px] leading-none font-bold whitespace-nowrap text-white'
// 함께 묶는 핀과 배지 배경색. 여기 없는 핀(상어)은 묶지 않는다.
const CLUSTER_BADGE_COLOR: Record<string, string | undefined> = {
  SUNRISE: 'bg-[#D63A2B]',
  TREE: 'bg-[#C22F45]',
}

// 아이콘의 투명 여백은 탭을 지도와 아래 핀으로 흘려보내고, 보이는 원과 꼬리만 누를 수 있게 한다.
const HIT_AREA_CLASSES = [
  'absolute top-[16.92%] left-[16.92%] size-[66.16%] rounded-full',
  'absolute top-[82.7%] left-[40.5%] h-[13.5%] w-[19%]',
]

// 앱 내부 경로('/festivals/1' 같은 트리 명소 상세)는 같은 화면 안에서 이동한다. '//host' 는 외부 주소라 제외한다.
const isInternalPath = (url: string) => url.startsWith('/') && !url.startsWith('//')

// 외부 링크는 앱에서 WebView 의 새 창 처리에 기대지 않고 Custom Tab(소셜 로그인과 같은 플러그인)으로 연다.
function openPinLink(url: string, push: (href: string) => void) {
  if (isInternalPath(url)) {
    push(url)
    return
  }
  if (isNativeApp()) {
    Browser.open({ url }).catch((error: unknown) => console.error(error))
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

// 핀과 묶음이 같이 쓰는 뼈대. 이름표·눌리는 영역·키보드 동작을 붙인다.
function createPinContent(
  className: string,
  label: string,
  image: HTMLImageElement,
  activate: (event: Event) => void
) {
  const content = document.createElement('div')
  content.className = className
  content.setAttribute('role', 'button')
  content.setAttribute('aria-label', label)
  content.tabIndex = 0
  content.append(image)
  HIT_AREA_CLASSES.forEach((hitAreaClass) => {
    const hitArea = document.createElement('span')
    hitArea.className = `pointer-events-auto cursor-pointer ${hitAreaClass}`
    content.append(hitArea)
  })
  content.addEventListener('click', activate)
  content.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault() // Space 가 페이지를 스크롤하지 않게
    activate(e)
  })
  return content
}

function createPinImage(imageClassName = 'block size-full max-w-none') {
  const image = document.createElement('img')
  image.alt = ''
  image.className = imageClassName
  return image
}

const MAX_DETACHED = 32

type Pin = PromotionalMapPinResponse & {
  lat: number
  lng: number
  icon: NonNullable<(typeof PROMOTIONAL_PIN_ICON)[string]>
}

type Target = {
  key: string
  lat: number
  lng: number
  members: Pin[]
  position?: kakao.maps.LatLng
}

// 트리·일출만 겹친 자리 처리에 넣는다. 상어 핀은 늘 바로 링크를 연다.
const isLandmark = (pin: Pin): pin is Pin & LandmarkPin => !!CLUSTER_BADGE_COLOR[pin.iconKey]

function createView(
  target: Target,
  map: kakao.maps.Map,
  push: (href: string) => void,
  onOverlap: (pins: NearbyPin[]) => void
) {
  const { members } = target
  if (members.length === 1) {
    const [pin] = members
    const image = createPinImage(pin.icon.imageClassName)
    const open = () => {
      track('map_promo_pin_click', { pin_id: pin.id })
      openPinLink(pin.linkUrl, push)
    }
    const content = createPinContent(PIN_CLASS, pin.name, image, (event) =>
      isLandmark(pin)
        ? handlePinTap(map, content, event, target, { onSingle: open, onOverlap })
        : open()
    )
    if (isLandmark(pin)) registerPin(content, () => [pin])
    return { content, image }
  }

  // 대표 아이콘은 더 많은 쪽, 같으면 일출.
  const sunrises = members.filter(({ iconKey }) => iconKey === 'SUNRISE')
  const { icon, iconKey } =
    sunrises.length * 2 >= members.length
      ? sunrises[0]
      : members.find((member) => member.iconKey === 'TREE')!
  const image = createPinImage(icon.imageClassName)
  image.src = icon.large
  const content = createPinContent(
    CLUSTER_CLASS,
    '일출·트리 명소 ' + members.length + '곳 묶음',
    image,
    (event) => handlePinTap(map, content, event, target, { onSingle: () => {}, onOverlap })
  )
  registerPin(content, () => members.filter(isLandmark))
  const badge = document.createElement('span')
  badge.className = cn(CLUSTER_BADGE_CLASS, CLUSTER_BADGE_COLOR[iconKey])
  badge.textContent = '+' + (members.length - 1)
  content.append(badge)
  return { content, image }
}

// 홍보 핀은 개화 핀(useMapCluster)과 따로 그린다. 일출·트리끼리만 묶고, 꽃과는 묶지 않는다.
// 필터로 숨기는 일은 호출하는 쪽(filterPromotionalPins)이 한다.
export function usePromotionalPins(
  map: kakao.maps.Map | null,
  pins: PromotionalMapPinResponse[] | undefined,
  // 확대로는 갈라지지 않는 자리를 탭했을 때. 꽃 핀도 섞여 온다.
  onOverlapClick?: (pins: NearbyPin[]) => void
) {
  const router = useRouter()
  const onOverlapClickRef = useRef(onOverlapClick)

  useEffect(() => {
    onOverlapClickRef.current = onOverlapClick
  })

  useEffect(() => {
    if (!map || !pins) return

    // 근처 명소 묶음에 가려지지 않게 위로 올린다(개화 핀은 zIndex 를 주지 않는다).
    const layer = document.createElement('div')
    layer.className = 'absolute top-0 left-0 z-10'

    const preload = new Set<string>()
    const points: Pin[] = pins.flatMap((pin) => {
      const icon = PROMOTIONAL_PIN_ICON[pin.iconKey]
      if (!icon) return []
      preload.add(icon.small)
      preload.add(icon.large)
      return [{ ...pin, lat: pin.latitude, lng: pin.longitude, icon }]
    })
    const clusterable = points.filter(isLandmark)

    // 레벨이 바뀔 때만 표시 후보를 정한다. 묶음에 들어간 개별 핀은 투영과 DOM 생성을 모두 건너뛴다.
    let clusterLevel: number | null = null
    let targets: Target[] = []
    const updateClusters = (level: number) => {
      if (level === clusterLevel) return
      clusterLevel = level
      const clustered = new Set<Pin>()
      const clusters: Target[] = []
      if (level >= CLUSTER_MIN_LEVEL) {
        for (const { spots: members, lat, lng } of clusterSpots(clusterable, level)) {
          if (members.length < 2) continue
          members.forEach((pin) => clustered.add(pin))
          clusters.push({ key: 'c:' + level + ':' + members[0].id, lat, lng, members })
        }
      }
      targets = points
        .filter((pin) => !clustered.has(pin))
        .map((pin) => ({ key: 'p:' + pin.id, lat: pin.lat, lng: pin.lng, members: [pin] }))
      targets.push(...clusters)
    }

    for (const src of preload) new Image().src = src

    // CustomOverlay 를 쓰지 않는다. 카카오는 화면에 새로 들어온 CustomOverlay 를 이동이 멈출 때 한꺼번에 붙이며
    // 하나마다 크기를 재서(강제 레이아웃), 핀이 수십 개면 손을 뗄 때마다 멈칫했다. 홍보 핀은 크기가 정해져 있어
    // 잴 필요가 없으므로 한 판에 모아 두고 좌표만 찍는다.
    const overlay = new kakao.maps.AbstractOverlay()
    overlay.onAdd = () => overlay.getPanels().overlayLayer.append(layer)
    overlay.onRemove = () => layer.remove()

    const active = new Map<string, ReturnType<typeof createView>>()
    const pool = new Map<string, ReturnType<typeof createView>>()
    const placePins = () => {
      const level = map.getLevel()
      updateClusters(level)
      const large = level >= CLUSTER_MIN_LEVEL
      const projection = map.getProjection()
      const bounds = map.getBounds()
      const { x: width } = projection.containerPointFromCoords(bounds.getNorthEast())
      const { y: height } = projection.containerPointFromCoords(bounds.getSouthWest())
      // 넓은 화면에서 경위도 경계와 실제 픽셀 경계가 어긋난다. 먼 후보를 먼저 빼고 가장자리는 픽셀로 판정한다.
      const box = mapBox(map)
      const padLat = (box.maxLat - box.minLat) * 0.05
      const padLng = (box.maxLng - box.minLng) * 0.05
      const visible = new Set<string>()
      let previous: HTMLElement | null = null
      for (const target of targets) {
        const { lat, lng, key, members } = target
        if (
          lat < box.minLat - padLat ||
          lat > box.maxLat + padLat ||
          lng < box.minLng - padLng ||
          lng > box.maxLng + padLng
        )
          continue
        const position = (target.position ??= new kakao.maps.LatLng(lat, lng))
        const screen = projection.containerPointFromCoords(position)
        if (screen.x < 0 || screen.y < 0 || screen.x > width || screen.y > height) continue

        visible.add(key)
        let view = active.get(key)
        if (!view) {
          view =
            pool.get(key) ??
            createView(target, map, router.push, (overlapping) =>
              onOverlapClickRef.current?.(overlapping)
            )
          pool.delete(key)
          active.set(key, view)
          // 핀이 겹칠 때 기존 응답 순서와 묶음의 표시 우선순위를 유지한다.
          layer.insertBefore(view.content, previous ? previous.nextSibling : layer.firstChild)
        }
        const { content, image } = view
        previous = content
        if (members.length === 1) {
          const { icon } = members[0]
          content.classList.toggle(LARGE_PIN_CLASS, large)
          const src = large ? icon.large : icon.small
          if (image.getAttribute('src') !== src) image.src = src
        }
        const { x, y } = projection.pointFromCoords(position)
        if (content.style.left !== x + 'px') content.style.left = x + 'px'
        if (content.style.top !== y + 'px') content.style.top = y + 'px'
      }

      for (const [key, view] of active) {
        if (visible.has(key)) continue
        view.content.remove()
        active.delete(key)
        pool.set(key, view)
        if (pool.size > MAX_DETACHED) pool.delete(pool.keys().next().value!)
      }
    }
    overlay.draw = placePins
    overlay.setMap(map)
    const stopPromoting = promoteLayerOnDrag(map, layer)
    kakao.maps.event.addListener(map, 'idle', placePins)

    return () => {
      stopPromoting()
      kakao.maps.event.removeListener(map, 'idle', placePins)
      overlay.setMap(null)
    }
  }, [map, pins, router])
}
