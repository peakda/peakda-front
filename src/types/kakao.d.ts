declare namespace kakao.maps {
  class Map {
    constructor(container: HTMLElement, options: MapOptions)
    setCenter(latlng: LatLng): void
    panTo(latlng: LatLng): void
    getNode(): HTMLElement
    getCenter(): LatLng
    setLevel(level: number, options?: { anchor?: LatLng; animate?: boolean }): void
    getLevel(): number
    getBounds(): LatLngBounds
    getProjection(): MapProjection
    setBounds(
      bounds: LatLngBounds,
      paddingTop?: number,
      paddingRight?: number,
      paddingBottom?: number,
      paddingLeft?: number
    ): void
  }

  class LatLng {
    constructor(lat: number, lng: number)
    getLat(): number
    getLng(): number
  }

  class Point {
    constructor(x: number, y: number)
    x: number
    y: number
  }

  class MapProjection {
    /** 좌표 → 지도 엘리먼트 좌상단 기준 화면 px */
    containerPointFromCoords(latlng: LatLng): Point
    /** 지도 엘리먼트 좌상단 기준 화면 px → 좌표 (엘리먼트 밖 px 도 된다) */
    coordsFromContainerPoint(point: Point): LatLng
    /** 좌표 → 오버레이 판(overlayLayer) 기준 px. 드래그는 판째 옮기므로 이 값이 바뀌지 않는다 */
    pointFromCoords(latlng: LatLng): Point
  }

  class LatLngBounds {
    constructor(sw?: LatLng, ne?: LatLng)
    getSouthWest(): LatLng
    getNorthEast(): LatLng
    /** 주어진 좌표를 포함하도록 영역을 넓힌다 */
    extend(latlng: LatLng): void
  }

  class Marker {
    constructor(options: MarkerOptions)
    setMap(map: Map | null): void
    getPosition(): LatLng
  }

  class CustomOverlay {
    constructor(options: CustomOverlayOptions)
    setMap(map: Map | null): void
    setPosition(latlng: LatLng): void
    getPosition(): LatLng
    setContent(content: string | HTMLElement): void
    setVisible(visible: boolean): void
    setZIndex(zIndex: number): void
  }

  /** DOM 을 붙이고 놓는 일을 직접 하는 오버레이. onAdd·draw·onRemove 를 채워 쓴다 */
  class AbstractOverlay {
    setMap(map: Map | null): void
    getPanels(): { overlayLayer: HTMLElement }
    onAdd(): void
    /** 줌이 끝났을 때처럼 위치를 다시 잡아야 할 때 불린다. 드래그 중에는 불리지 않는다 */
    draw(): void
    onRemove(): void
  }

  function load(callback: () => void): void

  namespace services {
    enum Status {
      OK = 'OK',
      ZERO_RESULT = 'ZERO_RESULT',
      ERROR = 'ERROR',
    }

    interface PlacesSearchResultItem {
      id: string
      place_name: string
      address_name: string
      road_address_name: string
      category_name: string
      /** 경도 (longitude) */
      x: string
      /** 위도 (latitude) */
      y: string
    }

    class Places {
      constructor()
      keywordSearch(
        keyword: string,
        callback: (data: PlacesSearchResultItem[], status: Status) => void
      ): void
    }
  }

  namespace event {
    function addListener(target: object, type: string, handler: () => void): void
    function removeListener(target: object, type: string, handler: () => void): void
  }

  enum MapTypeId {
    ROADMAP = 1,
    SKYVIEW = 2,
    HYBRID = 3,
  }

  interface MapOptions {
    center: LatLng
    level?: number
    mapTypeId?: MapTypeId
    draggable?: boolean
    scrollwheel?: boolean
    disableDoubleClickZoom?: boolean
    maxLevel?: number
  }

  interface MarkerOptions {
    map?: Map
    position: LatLng
  }

  interface CustomOverlayOptions {
    position: LatLng
    content: string | HTMLElement
    map?: Map
    xAnchor?: number
    yAnchor?: number
    zIndex?: number
    clickable?: boolean
  }
}

interface Window {
  kakao: typeof kakao & {
    maps: typeof kakao.maps & {
      load: (callback: () => void) => void
    }
  }
}
