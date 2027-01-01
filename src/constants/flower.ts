import type {
  BloomSlotCategory,
  CollectionFlowerResponseFlower,
} from '@/api/facades/generated/peakdaApi.schemas'
import { CATEGORY_ICON } from '@/constants/map'

export type FlowerSeason = 'SPRING' | 'SUMMER' | 'FALL' | 'WINTER'

export interface FlowerCategoryMeta {
  value: BloomSlotCategory
  label: string
  /** 카드에 표시할 대략적인 개화 시기 */
  months: string
  image: string
  season: FlowerSeason
}

// 아이콘은 지도 핀과 어긋나지 않도록 CATEGORY_ICON 한 곳에서만 끌어온다.
const define = (
  value: BloomSlotCategory,
  label: string,
  months: string,
  season: FlowerSeason
): FlowerCategoryMeta => ({ value, label, months, image: CATEGORY_ICON[value], season })

/**
 * 꽃 카테고리 — 지도 필터 드로어가 쓴다. API enum 15종을 모두 담고, 계절과 순서는 Figma 를 따른다
 * (가을: 코스모스·국화·단풍·억새·핑크뮬리 / 겨울: 동백꽃).
 *
 * 주의: 프로필(`app/profile/page.tsx`)·프로필 편집(`app/profile/edit/page.tsx`)은 요청 DTO 별로
 * enum 타입이 갈려 각자 FLOWER_LIST 를 따로 들고 있다. 라벨을 고칠 때 세 곳을 함께 봐야 한다.
 */
export const FLOWER_CATEGORIES: FlowerCategoryMeta[] = [
  define('PLUM', '매화', '1-2월', 'SPRING'),
  define('CHERRY', '벚꽃', '3-4월', 'SPRING'),
  define('FORSYTHIA', '개나리', '3-4월', 'SPRING'),
  // enum 이름만 보면 _KR 이 철쭉일 것 같지만 서버 displayName 기준은 AZALEA_KR=진달래, AZALEA=철쭉이다.
  define('AZALEA_KR', '진달래', '3-4월', 'SPRING'),
  define('CANOLA', '유채꽃', '4-5월', 'SPRING'),
  define('AZALEA', '철쭉', '4-5월', 'SPRING'),
  define('SUNFLOWER', '해바라기', '7-9월', 'SUMMER'),
  define('HYDRANGEA', '수국', '6-8월', 'SUMMER'),
  define('LOTUS', '연꽃', '7-8월', 'SUMMER'),
  define('COSMOS', '코스모스', '9-10월', 'FALL'),
  define('CHRYSANTHEMUM', '국화', '9-11월', 'FALL'),
  define('MAPLE', '단풍', '10-11월', 'FALL'),
  define('SILVERGRASS', '억새', '9-11월', 'FALL'),
  define('PINK_MUHLY', '핑크뮬리', '9-11월', 'FALL'),
  define('CAMELLIA', '동백꽃', '11-3월', 'WINTER'),
]

/** 꽃이 아니라 홍보 핀(iconKey)으로 내려오는 겨울 명소 */
export type LandmarkKey = 'TREE' | 'SUNRISE'

// 지도 필터 '겨울 명소' (SCR-011c). 시즌이 끝나 핀이 내려오지 않는 항목은 드로어가 숨긴다.
export const WINTER_LANDMARKS: {
  value: LandmarkKey
  label: string
  months: string
  image: string
}[] = [
  { value: 'TREE', label: '트리', months: '11-1월', image: '/flowers/christmas-tree.webp' },
  { value: 'SUNRISE', label: '일출', months: '12-1월', image: '/flowers/sunrise.webp' },
]

export interface FeedFlowerMeta {
  value: CollectionFlowerResponseFlower
  label: string
  image: string
}

/**
 * 피드 꽃 필터 19종 (SCR-023c '식물 종류' 시트). 순서·이름은 Figma 를 따른다 — 계절 순 고정이라 칩 위치가 바뀌지 않는다.
 * 서버 `/api/collection/flowers` 와 종류·이름은 같고 국화 자리만 다르다(서버는 억새 다음). 꽃이 늘면 그래픽도 필요해 여기서 함께 관리한다.
 */
export const FEED_FLOWERS: FeedFlowerMeta[] = [
  { value: 'PLUM', label: '매화', image: CATEGORY_ICON.PLUM },
  { value: 'CHERRY', label: '벚꽃', image: CATEGORY_ICON.CHERRY },
  { value: 'FORSYTHIA', label: '개나리', image: CATEGORY_ICON.FORSYTHIA },
  { value: 'AZALEA_KR', label: '진달래', image: CATEGORY_ICON.AZALEA_KR },
  { value: 'AZALEA', label: '철쭉', image: CATEGORY_ICON.AZALEA },
  { value: 'CANOLA', label: '유채꽃', image: CATEGORY_ICON.CANOLA },
  { value: 'TULIP', label: '튤립', image: '/flowers/tulip.webp' },
  { value: 'HYDRANGEA', label: '수국', image: CATEGORY_ICON.HYDRANGEA },
  { value: 'LOTUS', label: '연꽃', image: CATEGORY_ICON.LOTUS },
  { value: 'SUNFLOWER', label: '해바라기', image: CATEGORY_ICON.SUNFLOWER },
  { value: 'BUCKWHEAT', label: '메밀꽃', image: '/flowers/buckwheat.webp' },
  { value: 'CHRYSANTHEMUM', label: '국화', image: CATEGORY_ICON.CHRYSANTHEMUM },
  { value: 'COSMOS', label: '코스모스', image: CATEGORY_ICON.COSMOS },
  { value: 'PINK_MUHLY', label: '핑크뮬리', image: CATEGORY_ICON.PINK_MUHLY },
  { value: 'SILVERGRASS', label: '억새', image: CATEGORY_ICON.SILVERGRASS },
  { value: 'MAPLE', label: '단풍', image: CATEGORY_ICON.MAPLE },
  { value: 'GINKGO', label: '은행나무', image: '/flowers/ginkgo.webp' },
  { value: 'CAMELLIA', label: '동백꽃', image: CATEGORY_ICON.CAMELLIA },
  { value: 'CHRISTMAS_TREE', label: '트리 명소', image: '/flowers/christmas-tree.webp' },
]

// '동백'↔'동백꽃', '단풍나무'↔'단풍', '트리'↔'트리 명소'처럼 표기가 조금 달라도 같은 꽃으로 본다.
const normalizeFlowerName = (name: string) => name.replace(/\s/g, '').replace(/(꽃|나무|명소)$/, '')

const FLOWER_IMAGE_BY_NAME = new Map(
  FEED_FLOWERS.map((f) => [normalizeFlowerName(f.label), f.image])
)

/**
 * 식물 이름 → 피드 꽃 필터의 꽃 사진. 기록의 식물(PlantSummary)에는 카테고리가 없어 이름으로 찾는다.
 * 사용자가 직접 추가한 식물처럼 목록에 없는 이름이면 undefined.
 */
export function findFlowerImageByName(name: string): string | undefined {
  return FLOWER_IMAGE_BY_NAME.get(normalizeFlowerName(name))
}

/**
 * 도감 수집 칸 바탕 (SCR-024, Flower_tint/{꽃} = Flower_colors 25%). Tailwind 가 찾도록 클래스 전체를 적는다.
 * 연한 색은 따로 저장하지 않고 강조색에 /25 를 붙여 계산한다 — 강조색만 바꾸면 함께 바뀐다(기획 답변 2026-12-11).
 */
export const FLOWER_TINT: Record<CollectionFlowerResponseFlower, string> = {
  PLUM: 'bg-flower-plum/25',
  CHERRY: 'bg-flower-cherry/25',
  FORSYTHIA: 'bg-flower-forsythia/25',
  AZALEA_KR: 'bg-flower-azalea/25',
  AZALEA: 'bg-flower-royal-azalea/25',
  CANOLA: 'bg-flower-canola/25',
  TULIP: 'bg-pink-500/25',
  HYDRANGEA: 'bg-flower-hydrangea/25',
  LOTUS: 'bg-flower-lotus/25',
  SUNFLOWER: 'bg-flower-sunflower/25',
  BUCKWHEAT: 'bg-flower-buckwheat/25',
  COSMOS: 'bg-flower-cosmos/25',
  PINK_MUHLY: 'bg-flower-pink-muhly/25',
  SILVERGRASS: 'bg-flower-pampas-grass/25',
  CHRYSANTHEMUM: 'bg-flower-chrysanthemum/25',
  MAPLE: 'bg-flower-autumn-maple/25',
  GINKGO: 'bg-flower-ginkgo/25',
  CAMELLIA: 'bg-flower-camellia/25',
  CHRISTMAS_TREE: 'bg-flower-christmas-tree/25',
}

export function findFeedFlower(value: string | null): FeedFlowerMeta | undefined {
  return FEED_FLOWERS.find((flower) => flower.value === value)
}
