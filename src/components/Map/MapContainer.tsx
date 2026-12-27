'use client'

import { useLazyMapLoad } from '@/hooks/useLazyMapLoad'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { MapSkeleton } from '@/components/Map/MapSkeleton'
import { MapHeader } from '@/components/Map/MapHeader'
import { MapLocationBtn } from '@/components/Map/MapLocationBtn'
import { Nav } from '@/components/ui/layout/Nav'
import { SearchBar } from '@/components/ui/form/SearchBar'
import { Category } from '@/components/ui/category/Category'
import { toast } from 'sonner'
import { useMapCluster } from '@/hooks/useMapPins'
import { usePromotionalPins } from '@/hooks/usePromotionalPins'
import { useSpotPreviewDrawer } from '@/hooks/useSpotPreviewDrawer'
import { scheduleClusterWarmup, type MapSpot } from '@/lib/utils/mapCluster'
import { useDrawerStore } from '@/stores/useDrawerStore'
import { hasActiveFilter, useFilterStore, type PinTypeFilter } from '@/stores/useFilterStore'
import { cachedFilterMapSpots } from '@/lib/utils/mapFilter'
import { timingToStatuses } from '@/lib/utils/timing'
import { useBloomMap } from '@/api/facades/seasonal-bloom'
import { useHomeSuggestion } from '@/api/facades/home'
import { cachedBloomToMapSpots } from '@/lib/utils/bloomToMapSpots'
import { readMapView, rememberMapView } from '@/lib/utils/mapViewHistory'
import { loadAppSettings } from '@/lib/utils/appSettings'
import { track, trackLocationPermission } from '@/lib/analytics'
import {
  initMap,
  mapBox,
  panToCurrentLocation,
  prepareInitialMapLocation,
  type InitialMapLocation,
  type Viewport,
} from '@/lib/kakao/mapViewport'
import { KOREA_BBOX, REGION_MAP_CENTERS } from '@/constants/region'
import { kakaoLoader } from '@/lib/kakao/kakaoLoader'

const Drawer = dynamic(
  () => import('@/components/ui/layout/Drawer').then((m) => ({ default: m.Drawer })),
  { ssr: false }
)

const DEFAULT_CENTER = {
  lat: 37.5662,
  lng: 126.9785,
}

const NETWORK_TOAST_ID = 'map-network-error'

const INITIAL_LEVEL = 8

// 위치 권한을 이미 허용한 사용자는 현재 위치가 올 때까지 최대 이만큼(ms) 기다렸다 지도를 만든다.
// SDK 를 HTML 에서 미리 받아 위치보다 먼저 준비되면, 기본 위치(서울)로 만들어 서울 타일을 받다가 위치가 오면
// 그리로 튄다. 권한을 아직 안 정했거나 거부했으면 권한 조회만 하고 바로 끝나 사실상 기다리지 않는다.
const INITIAL_LOCATION_WAIT_MS = 1000

// 상단 칩. 서버 파라미터가 없어 응답의 pin.type 으로 클라이언트에서 거른다.
const PIN_TYPES: PinTypeFilter[] = ['ALL', 'ATTRACTION', 'LOCAL']
const PIN_TYPE_LABEL: Record<PinTypeFilter, string> = {
  ALL: '전체',
  ATTRACTION: '명소',
  LOCAL: '동네',
}
const PIN_TYPE_LABELS = PIN_TYPES.map((type) => PIN_TYPE_LABEL[type])

// 지도 첫 진입 때 확인된 위치 권한. 결과가 이전과 같으면 보내지 않는다.
const trackMapOpenPermission = (permission: 'granted' | 'denied') =>
  trackLocationPermission(permission, 'map_open')

// 이 모듈은 /map 번들에서만 실행된다. SDK 로드를 컴포넌트 effect 까지 미루지 않고 번들이 평가되는
// 즉시 시작해, 하이드레이션·첫 렌더 동안 카카오 엔진(kakao.js → services.js)을 함께 받는다.
// useLazyMapLoad 가 다시 부르면 진행 중인 같은 Promise 를 받고, 여기서 실패하면 거기서 다시 시도한다.
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_KAKAO_MAP_KEY) {
  kakaoLoader.load(process.env.NEXT_PUBLIC_KAKAO_MAP_KEY).catch(() => {})
}

// 축제 상세 등에서 /map?lat=..&lng=.. 로 넘어오면 그 좌표를 초기 중심으로 쓴다.
function toCoord(value: string | null) {
  if (value == null || value.trim() === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

interface InitialTarget {
  center: { lat: number; lng: number } | null
  // 좌표가 없는 축제·큐레이션은 주소·장소명(?q)으로 넘어온다. 괄호 속 부연(예: '(효석문화제)')은
  // 키워드 검색을 실패하게 만들어 떼고 찾는다.
  query: string | null
  spotId: number | null
}

// 쿼리(?lat/?lng/?q/?spotId)는 지도를 처음 만들 때만 쓴다(지도가 생긴 뒤엔 바뀌어도 무시된다).
// useSearchParams 로 읽으면 정적 페이지인 /map 전체가 클라이언트 렌더링으로 빠져(CSR bailout)
// 서버 HTML 에 헤더·검색바·내비가 없고 스켈레톤만 남는다. 그래서 effect 안에서 주소를 직접 읽는다.
function readInitialTarget(): InitialTarget {
  const params = new URLSearchParams(window.location.search)
  const lat = toCoord(params.get('lat'))
  const lng = toCoord(params.get('lng'))
  return {
    center: lat != null && lng != null ? { lat, lng } : null,
    query:
      params
        .get('q')
        ?.replace(/\(.*?\)/g, '')
        .trim() || null,
    spotId: toCoord(params.get('spotId')),
  }
}

export const MapContainer = () => {
  const containerRef = useRef<HTMLDivElement>(null)
  const isRegionMovePendingRef = useRef(false)
  const initialTargetRef = useRef<InitialTarget | null>(null)
  const [isRegionMovePending, setIsRegionMovePending] = useState(false)
  const mapRef = useRef<kakao.maps.Map | null>(null)
  const [mapInstance, setMapInstance] = useState<kakao.maps.Map | null>(null)
  const [areTilesLoaded, setAreTilesLoaded] = useState(false)
  const [viewport, setViewport] = useState<Viewport | null>(null)
  const initialLocationRef = useRef<{
    promise: Promise<InitialMapLocation>
    result: InitialMapLocation | null
  } | null>(null)
  // 첫 위치 조회가 끝났거나(또는 기다릴 필요가 없거나) 기다림 상한이 지났는지. 지도는 이 뒤에 만든다.
  const [isInitialLocationSettled, setIsInitialLocationSettled] = useState(false)
  const { isReady: isSdkReady, error, retry } = useLazyMapLoad()
  const openFilterDrawer = useDrawerStore((s) => s.openFilterDrawer)
  const pinType = useFilterStore((s) => s.pinType)
  const applied = useFilterStore((s) => s.applied)
  const filtering = useDrawerStore((s) => s.isOpen && s.type === 'filter')
  const draftCategories = useFilterStore((s) =>
    filtering ? s.draft.categories : s.applied.categories
  )
  const draftTiming = useFilterStore((s) => (filtering ? s.draft.timing : s.applied.timing))
  const setPinType = useFilterStore((s) => s.setPinType)
  const setVisibleSpots = useFilterStore((s) => s.setVisibleSpots)

  const statuses = useMemo(() => timingToStatuses(applied.timing), [applied.timing])
  const draftStatuses = useMemo(() => timingToStatuses(draftTiming), [draftTiming])

  // ?spotId 로 들어오면 그 명소 핀을 찾아 드로어를 연다. 좌표가 정해진 뒤에만 채운다.
  // ref 가 아니라 state 인 이유: 지도 데이터가 이미 캐시에 있으면(앱은 지도에서 시작해 늘 그렇다)
  // 데이터가 더는 바뀌지 않아, 대상을 채운 뒤 아래 effect 가 다시 돌 계기가 없다.
  const [pendingTarget, setPendingTarget] = useState<{
    spotId: number
    lat: number
    lng: number
  } | null>(null)

  // 전국을 한 번에 받는다. 지도를 옮겨도 조회 조건이 그대로라 spots 참조가 바뀌지 않고,
  // 클러스터·핀 오버레이도 다시 만들지 않는다. 화면 범위로 조회하면 이동할 때마다 데이터가
  // 갈려 화면의 핀을 전부 지웠다 다시 만들었다(앱에서 줌·드래그가 끊기던 원인).
  //
  // 서버로 나가는 건 권역(region)뿐이다. applied 기준이라 드로어에서 필터를 만지는 것만으로는
  // 요청이 나가지 않는다.
  //
  // 꽃 종류(categories)는 일부러 보내지 않는다. 서버가 걸러 주면 ①드로어 하단의
  // 'N개의 명소 보기' 를 draft 기준으로 셀 수 없고 ②응답에서 안 고른 꽃이 빠져
  // 핀 아이콘을 선택에 맞게 좁힐 수 없다. 대신 응답의 category 로 클라에서 거른다.
  // 개화 상태(status)도 보내지 않는다. 서버 결과와 같게 클라에서 거를 수 있어(mapFilter 참고)
  // 시기 탭끼리 같은 조회 캐시를 쓰므로 탭을 바꿔도 요청이 나가지 않고, 시기도 draft 기준으로 셀 수 있다.
  const bloomParams = useMemo(
    () => ({
      ...KOREA_BBOX,
      region: applied.region ?? undefined,
    }),
    [applied.region]
  )
  const { data: bloomData, isPlaceholderData } = useBloomMap(bloomParams)
  const allSpots = useMemo(() => (bloomData ? cachedBloomToMapSpots(bloomData) : []), [bloomData])

  const spots = useMemo(
    () =>
      cachedFilterMapSpots(allSpots, {
        pinType,
        statuses,
        categories: applied.categories,
      }),
    [allSpots, pinType, statuses, applied.categories]
  )

  // 꽃 종류·시기는 클라 필터라 서버를 다녀오지 않고도 draft 기준 개수를 미리 셀 수 있다.
  // (지역은 서버를 다녀와야 알 수 있어 지역 탭에서는 버튼이 '명소 보기' 로 고정된다)
  const draftSpots = useMemo(
    () =>
      !filtering
        ? spots
        : cachedFilterMapSpots(allSpots, {
            pinType,
            statuses: draftStatuses,
            categories: draftCategories,
          }),
    [filtering, spots, allSpots, pinType, draftStatuses, draftCategories]
  )

  // 드로어의 'N개의 명소 보기' 버튼이 쓸 현재 화면의 필터 결과를 올려준다.
  // 프리뷰는 spotId 로만 조회하므로 아직 Spot 행이 없는 명소(spotId=null)는 제외한다.
  useEffect(() => {
    // 데이터는 전국 분량이라 개수는 idle 마다 갱신되는 viewport 로 화면 기준으로 거른다.
    // (지도에서 직접 getBounds 를 읽으면 그 값이 deps 에 안 잡혀 개수가 옛 화면 기준으로 남는다)
    const inView = (s: MapSpot) =>
      !viewport ||
      (s.lat >= viewport.minLat &&
        s.lat <= viewport.maxLat &&
        s.lng >= viewport.minLng &&
        s.lng <= viewport.maxLng)
    const spotIds: number[] = []
    for (const spot of spots) {
      if (spot.spotId != null && inView(spot)) spotIds.push(spot.spotId)
    }
    const center = viewport
      ? {
          lat: (viewport.minLat + viewport.maxLat) / 2,
          lng: (viewport.minLng + viewport.maxLng) / 2,
        }
      : null
    setVisibleSpots({
      spotIds,
      center,
      // 아직 이전 조건의 결과를 보고 있으면 목록 열기를 기다려야 한다.
      isStale: isPlaceholderData || isRegionMovePending,
      draftCount:
        draftSpots === spots
          ? spotIds.length
          : draftSpots.reduce((count, s) => count + Number(s.spotId != null && inView(s)), 0),
      // 어떤 조건으로 계산한 결과인지 함께 올린다. 드로어가 이걸로 최신 여부를 판단한다.
      appliedFor: applied,
    })
    // 드로어가 "이 결과가 어떤 applied 기준인지" 를 참조 비교로 판단하므로 applied 를 함께 넣는다.
  }, [
    spots,
    draftSpots,
    viewport,
    isPlaceholderData,
    isRegionMovePending,
    applied,
    setVisibleSpots,
  ])

  // 시즌 추천어(홈 검색바 보조 카피). 절정 데이터 없으면(available=false) 기본 문구로 폴백.
  const { data: suggestion } = useHomeSuggestion()
  const searchDescription =
    suggestion?.available && suggestion.message ? suggestion.message : '벚꽃 절정 지역'

  const { handlePinClick, handleClusterClick } = useSpotPreviewDrawer(applied)

  useEffect(() => {
    if (!mapInstance) return scheduleClusterWarmup(spots)
  }, [mapInstance, spots])

  useMapCluster(mapInstance, spots, handlePinClick, handleClusterClick)
  usePromotionalPins(mapInstance, bloomData?.promotionalPins)

  // 현재 조건의 조회 결과가 도착했을 때 한 번만 찾는다. 이전 조건의 결과(placeholder)로
  // 판정하면 핀이 있는데도 못 찾고 끝난다.
  // 필터로 가려진 핀이어도 사용자가 고른 명소라 allSpots 에서 찾는다. 없으면 이동만 한다.
  useEffect(() => {
    if (!pendingTarget || !bloomData || isPlaceholderData) return

    setPendingTarget(null)
    const spot = allSpots.find((s) => s.spotId === pendingTarget.spotId)
    if (spot) handlePinClick(spot)
  }, [pendingTarget, bloomData, isPlaceholderData, allSpots, handlePinClick])

  // 지도 이동/줌이 멈출 때(idle) 화면 영역과 보던 위치를 갱신한다. 조회는 하지 않는다.
  useEffect(() => {
    if (!mapInstance) return

    const syncViewport = () => {
      const box = mapBox(mapInstance)
      setViewport((prev) =>
        prev &&
        prev.minLat === box.minLat &&
        prev.maxLat === box.maxLat &&
        prev.minLng === box.minLng &&
        prev.maxLng === box.maxLng
          ? prev
          : box
      )
    }

    // 상세로 나갔다 뒤로 돌아왔을 때 보던 자리로 되살리기 위해, 정착할 때마다 남겨 둔다.
    const saveView = () => {
      const center = mapInstance.getCenter()
      rememberMapView({
        lat: center.getLat(),
        lng: center.getLng(),
        level: mapInstance.getLevel(),
      })
    }

    const onIdle = () => {
      syncViewport()
      saveView()
      // 권역 이동이 끝나 viewport 가 새 화면이 된 뒤에만 드로어가 결과 목록을 열도록 대기를 푼다.
      if (isRegionMovePendingRef.current) {
        isRegionMovePendingRef.current = false
        setIsRegionMovePending(false)
      }
    }

    syncViewport()
    saveView() // idle 전에 핀을 눌러 나가도 위치가 남아 있도록 한 번 기록
    kakao.maps.event.addListener(mapInstance, 'idle', onIdle)
    return () => {
      kakao.maps.event.removeListener(mapInstance, 'idle', onIdle)
    }
  }, [mapInstance])

  // 권역을 고르면 그 권역으로 지도를 옮긴다. 조회는 bloomParams 가 region 으로 따로 한다.
  useEffect(() => {
    if (!mapInstance) return

    if (!applied.region) {
      isRegionMovePendingRef.current = false
      setIsRegionMovePending(false)
      // 권역을 풀 때는 지도를 옮기지 않는다.
      return
    }

    const center = REGION_MAP_CENTERS[applied.region]
    isRegionMovePendingRef.current = true
    setIsRegionMovePending(true)
    mapInstance.panTo(new kakao.maps.LatLng(center.lat, center.lng))
  }, [mapInstance, applied.region])

  useEffect(() => {
    if (!error) return
    toast.error('지도를 불러오지 못했습니다.', {
      id: NETWORK_TOAST_ID,
      description: '네트워크 연결을 확인해주세요.',
      action: {
        label: '재시도',
        onClick: retry,
      },
      duration: Infinity,
    })
  }, [error, retry])

  useEffect(() => {
    if (!isSdkReady) return
    toast.dismiss(NETWORK_TOAST_ID)
  }, [isSdkReady])

  const handleLocate = useCallback(() => {
    if (!mapRef.current) return
    if (!loadAppSettings().locationEnabled) {
      track('map_my_location_click', { permission: 'app_off' })
      toast.error('설정에서 위치 정보 사용을 켜주세요.')
      return
    }
    panToCurrentLocation(mapRef.current, (permission) => {
      track('map_my_location_click', { permission })
      trackLocationPermission(permission, 'my_location_button')
      if (permission !== 'denied') return
      toast.error('위치 권한이 필요합니다.', {
        description: '브라우저 설정에서 위치 권한을 허용해주세요.',
      })
    })
  }, [])

  useEffect(() => {
    // 이미 시작한 조회가 있으면 그 조회(또는 기다림 상한)가 지도 생성을 풀어 준다.
    if (initialLocationRef.current) return
    initialTargetRef.current ??= readInitialTarget()
    const { center: initialCenter, query: targetQuery } = initialTargetRef.current
    if (readMapView() || initialCenter || targetQuery || !loadAppSettings().locationEnabled) {
      setIsInitialLocationSettled(true)
      return
    }

    // SDK와 권한 상태·위치 조회를 병렬로 시작한다. 아직 권한을 묻지 않은 사용자에게는
    // 여기서 위치를 요청하지 않으므로 기존 지도 진입 시점의 팝업 흐름이 유지된다.
    const request = {
      promise: prepareInitialMapLocation(),
      result: null as InitialMapLocation | null,
    }
    initialLocationRef.current = request
    const waitTimer = window.setTimeout(
      () => setIsInitialLocationSettled(true),
      INITIAL_LOCATION_WAIT_MS
    )
    void request.promise.then((result) => {
      request.result = result
      window.clearTimeout(waitTimer)
      setIsInitialLocationSettled(true)
      // 이미 정해 둔 권한(설정에서 바꾼 경우 포함)도 여기서 확인된다. 아직 안 정했으면 이후 팝업 결과로 잡힌다.
      if (result.permission === 'granted' || result.permission === 'denied') {
        trackMapOpenPermission(result.permission)
      }
    })
  }, [])

  useEffect(() => {
    // 첫 위치 조회를 기다린다(INITIAL_LOCATION_WAIT_MS 참고). 상한이 지나 위치 없이 만들면 아래에서 나중에 옮긴다.
    if (!isSdkReady || !isInitialLocationSettled || !containerRef.current) return

    let map = mapRef.current
    if (!map) {
      initialTargetRef.current ??= readInitialTarget()
      const {
        center: initialCenter,
        query: targetQuery,
        spotId: targetSpotId,
      } = initialTargetRef.current
      // 이 히스토리 엔트리에 값이 있다는 건 여기서 지도를 보다가 상세로 갔다 돌아왔다는 뜻이라
      // 쿼리 좌표보다 우선한다. ?lat/?lng 는 그 화면에 '처음' 들어올 때만 의미가 있다.
      const savedView = readMapView()
      const preparedLocation = initialLocationRef.current?.result
      const currentCenter =
        preparedLocation?.permission === 'granted' ? preparedLocation.center : null
      const center = savedView ?? initialCenter ?? currentCenter ?? DEFAULT_CENTER
      const createdMap = initMap(containerRef.current, center, savedView?.level ?? INITIAL_LEVEL)
      map = createdMap
      mapRef.current = map

      // 핀 자동 선택도 처음 들어올 때만 한다. 뒤로가기로 돌아왔는데 드로어가 또 열리면 안 된다.
      if (!savedView && initialCenter && targetSpotId != null) {
        setPendingTarget({ spotId: targetSpotId, ...initialCenter })
      }
      setMapInstance(map)

      const canUseLocation = loadAppSettings().locationEnabled
      // 보던 위치로 되살렸거나 쿼리 좌표로 들어온 경우엔 현재 위치로 튕기지 않는다.
      if (!savedView && !initialCenter && targetQuery) {
        // 검색에 실패하면(결과 없음) 쿼리 없이 들어온 것처럼 현재 위치로 보낸다.
        new kakao.maps.services.Places().keywordSearch(targetQuery, (data, status) => {
          const place = status === kakao.maps.services.Status.OK ? data[0] : undefined
          if (!place) {
            if (canUseLocation) panToCurrentLocation(createdMap, trackMapOpenPermission)
            return
          }
          const lat = Number(place.y)
          const lng = Number(place.x)
          if (targetSpotId != null) setPendingTarget({ spotId: targetSpotId, lat, lng })
          createdMap.setCenter(new kakao.maps.LatLng(lat, lng))
        })
      } else if (!savedView && !initialCenter && canUseLocation) {
        const request = initialLocationRef.current
        if (!request) {
          panToCurrentLocation(map, trackMapOpenPermission)
        } else if (
          request.result?.permission === 'prompt' ||
          request.result?.permission === 'unknown'
        ) {
          panToCurrentLocation(map, trackMapOpenPermission)
        } else if (!request.result) {
          void request.promise.then((result) => {
            if (mapRef.current !== createdMap || !containerRef.current?.isConnected) return
            if (result.permission === 'granted' && result.center) {
              createdMap.panTo(new kakao.maps.LatLng(result.center.lat, result.center.lng))
            } else if (result.permission === 'prompt' || result.permission === 'unknown') {
              panToCurrentLocation(createdMap, trackMapOpenPermission)
            }
          })
        }
      }
    }

    // SDK 준비와 실제 지도 표시 완료는 다르다. 첫 타일이 모두 그려질 때까지
    // 로딩 레이어를 유지해 느린 네트워크에서 흰 지도 영역이 노출되지 않게 한다.
    let frameId: number | null = null
    const handleTilesLoaded = () => {
      kakao.maps.event.removeListener(map, 'tilesloaded', handleTilesLoaded)
      frameId = window.requestAnimationFrame(() => setAreTilesLoaded(true))
    }

    kakao.maps.event.addListener(map, 'tilesloaded', handleTilesLoaded)
    return () => {
      kakao.maps.event.removeListener(map, 'tilesloaded', handleTilesLoaded)
      if (frameId != null) window.cancelAnimationFrame(frameId)
    }
  }, [isSdkReady, isInitialLocationSettled])

  return (
    <div className="relative h-dvh w-full contain-strict">
      <div
        ref={containerRef}
        id="kakao-map"
        className="mp-no-track absolute inset-0 z-0 bg-green-50"
      />

      {!areTilesLoaded && (
        <div className="pointer-events-none absolute inset-0 z-[1]">
          <MapSkeleton />
        </div>
      )}

      <MapHeader />

      <Category
        isMap
        categories={PIN_TYPE_LABELS}
        value={PIN_TYPE_LABEL[pinType]}
        onChange={(label) => {
          const next = PIN_TYPES.find((type) => PIN_TYPE_LABEL[type] === label)
          if (next) setPinType(next)
        }}
      />

      <SearchBar
        placeholder="지금 피크인 곳을 검색해보세요."
        description={searchDescription}
        onFilterClick={() => {
          track('filter_open', { surface: 'map' })
          openFilterDrawer()
        }}
        hasActiveFilter={hasActiveFilter(applied)}
      />
      <MapLocationBtn onLocate={handleLocate} />
      <Nav activeTab="map" />
      {/* 드로어 코드(~30KB)를 SDK 준비 직후 받으면 첫 타일과 대역폭·메인 스레드를 다툰다.
          첫 타일이 그려진 뒤 받는다. 그 전에 핀·필터를 눌러도 상태는 스토어에 있어 마운트되면 열린다. */}
      {areTilesLoaded && <Drawer />}
    </div>
  )
}
