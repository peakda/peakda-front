import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Browser } from '@capacitor/browser'
import type { PromotionalMapPinResponse } from '@/api/facades/generated/peakdaApi.schemas'
import { PROMOTIONAL_PIN_ICON } from '@/constants/map'
import { zoomToCluster } from '@/lib/kakao/zoomToCluster'
import { cn } from '@/lib/utils/cn'
import { CLUSTER_MIN_LEVEL, clusterSpots } from '@/lib/utils/mapCluster'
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
  activate: () => void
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
    activate()
  })
  return content
}

function createPinImage(imageClassName = 'block size-full max-w-none') {
  const image = document.createElement('img')
  image.alt = ''
  image.className = imageClassName
  return image
}

// 홍보 핀은 개화 핀(useMapCluster)과 따로 그린다. 일출·트리끼리만 묶고, 꽃과는 묶지 않는다.
// 필터와 'N개의 명소 보기' 개수에도 들어가지 않는다.
export function usePromotionalPins(
  map: kakao.maps.Map | null,
  pins: PromotionalMapPinResponse[] | undefined
) {
  const router = useRouter()

  useEffect(() => {
    if (!map || !pins) return

    // 근처 명소 묶음에 가려지지 않게 위로 올린다(개화 핀은 zIndex 를 주지 않는다).
    const layer = document.createElement('div')
    layer.className = 'absolute top-0 left-0 z-10'

    const preload = new Set<string>()
    const views = pins.flatMap((pin) => {
      const icon = PROMOTIONAL_PIN_ICON[pin.iconKey]
      if (!icon) return []

      // 레벨이 바뀌는 순간 이미지가 비어 보이지 않게 두 크기를 미리 받아 둔다.
      preload.add(icon.small)
      preload.add(icon.large)

      const image = createPinImage(icon.imageClassName)
      const content = createPinContent(PIN_CLASS, pin.name, image, () => {
        track('map_promo_pin_click', { pin_id: pin.id })
        openPinLink(pin.linkUrl, router.push)
      })
      layer.append(content)

      const { latitude: lat, longitude: lng, iconKey } = pin
      const position = new kakao.maps.LatLng(lat, lng)
      return [{ position, content, image, icon, iconKey, lat, lng }]
    })
    const clusterable = views.filter(({ iconKey }) => CLUSTER_BADGE_COLOR[iconKey])

    // 지금 레벨의 묶음과, 묶음에 들어가 따로 그리지 않는 핀.
    let clusterLevel: number | null = null
    let clusters: { position: kakao.maps.LatLng; content: HTMLElement }[] = []
    const clustered = new Set<HTMLElement>()

    // 묶음은 레벨로만 정해지므로 레벨이 바뀔 때만 다시 만든다. 화면을 옮겨도 그대로다.
    const updateClusters = () => {
      const level = map.getLevel()
      if (level === clusterLevel) return
      clusterLevel = level
      clusters.forEach(({ content }) => content.remove())
      clusters = []
      clustered.clear()
      if (level < CLUSTER_MIN_LEVEL) return

      for (const { spots: members, lat, lng } of clusterSpots(clusterable, level)) {
        if (members.length < 2) continue
        members.forEach(({ content }) => clustered.add(content))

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
          `일출·트리 명소 ${members.length}곳 묶음`,
          image,
          () => zoomToCluster(map, members, { lat, lng })
        )
        const badge = document.createElement('span')
        badge.className = cn(CLUSTER_BADGE_CLASS, CLUSTER_BADGE_COLOR[iconKey])
        badge.textContent = `+${members.length - 1}`
        content.append(badge)
        layer.append(content)
        clusters.push({ position: new kakao.maps.LatLng(lat, lng), content })
      }
    }

    for (const src of preload) new Image().src = src

    // CustomOverlay 를 쓰지 않는다. 카카오는 화면에 새로 들어온 CustomOverlay 를 이동이 멈출 때 한꺼번에 붙이며
    // 하나마다 크기를 재서(강제 레이아웃), 핀이 수십 개면 손을 뗄 때마다 멈칫했다. 홍보 핀은 크기가 정해져 있어
    // 잴 필요가 없으므로 한 판에 모아 두고 좌표만 찍는다.
    const overlay = new kakao.maps.AbstractOverlay()
    overlay.onAdd = () => overlay.getPanels().overlayLayer.append(layer)
    overlay.onRemove = () => layer.remove()

    // 화면 안 핀만 보이고 위치를 찍는다. 드래그 중에 하나씩 보이고 감추면 그 프레임이 느려져, 카카오처럼 줌이
    // 끝나거나(draw) 이동이 멈춘 뒤(idle)에만 맞춘다. 위·경도 범위로 거르면 넓게 볼 때 화면 가장자리와 몇 px
    // 어긋나므로 화면 좌표로 거른다.
    const placePins = () => {
      updateClusters()
      const projection = map.getProjection()
      const bounds = map.getBounds()
      const { x: width } = projection.containerPointFromCoords(bounds.getNorthEast())
      const { y: height } = projection.containerPointFromCoords(bounds.getSouthWest())
      ;[...views, ...clusters].forEach(({ position, content }) => {
        const screen = projection.containerPointFromCoords(position)
        const hidden =
          clustered.has(content) ||
          screen.x < 0 ||
          screen.y < 0 ||
          screen.x > width ||
          screen.y > height
        if (content.hidden !== hidden) content.hidden = hidden
        if (hidden) return

        const { x, y } = projection.pointFromCoords(position)
        if (content.style.left !== x + 'px') content.style.left = `${x}px`
        if (content.style.top !== y + 'px') content.style.top = `${y}px`
      })
    }
    overlay.draw = placePins
    overlay.setMap(map)
    const stopPromoting = promoteLayerOnDrag(map, layer)
    kakao.maps.event.addListener(map, 'idle', placePins)

    // 핀치줌 중 zoom_changed 가 연달아 오므로 크기 구간이 바뀔 때만 손댄다.
    let isLarge: boolean | null = null
    const applyPinSize = () => {
      const next = map.getLevel() >= CLUSTER_MIN_LEVEL
      if (next === isLarge) return
      isLarge = next
      views.forEach(({ content, image, icon }) => {
        content.classList.toggle(LARGE_PIN_CLASS, next)
        const src = next ? icon.large : icon.small
        if (image.getAttribute('src') !== src) image.src = src
      })
    }
    applyPinSize()
    kakao.maps.event.addListener(map, 'zoom_changed', applyPinSize)

    return () => {
      stopPromoting()
      kakao.maps.event.removeListener(map, 'zoom_changed', applyPinSize)
      kakao.maps.event.removeListener(map, 'idle', placePins)
      overlay.setMap(null)
    }
  }, [map, pins, router])
}
