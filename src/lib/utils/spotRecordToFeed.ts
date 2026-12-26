import type {
  FeedRecordResponse,
  FeedRecordSummaryResponse,
  PhotoEntry,
  PlantSummary,
  SpotRecordResponse,
  SpotRecordSummaryResponse,
} from '@/api/facades/generated/peakdaApi.schemas'
import type { FeedCardProps } from '@/components/ui/card/FeedCard'
import type { MyRecord } from '@/app/my/_components/MyRecordSection'
import { recordPhotoUrl } from '@/lib/utils/recordPhotoUrl'
import { findFlowerImageByName } from '@/constants/flower'

export const BLOOM_LABEL = {
  EARLY: '이르다',
  STARTING: '피기 시작',
  PEAK: '절정',
  LATE: '늦었다',
} as const

// 기록 상태 뱃지 색 (Figma Badge, 기획 답변 2026-12-11 — 밝은·어두운 화면 같음). 피드 카드·my_feed·도감 썸네일이 함께 쓴다.
export const BLOOM_STAGE_BADGE: Record<keyof typeof BLOOM_LABEL, string> = {
  EARLY: 'bg-green-50 text-green-300',
  STARTING: 'bg-pink-50 text-pink-300',
  PEAK: 'bg-pink-300 text-white',
  LATE: 'bg-pink-50 text-pink-600',
}

const BLOOM_VARIANT: Record<keyof typeof BLOOM_LABEL, FeedCardProps['statusVariant']> = {
  EARLY: 'green',
  STARTING: 'starting',
  PEAK: 'bloom',
  LATE: 'late',
}

// ISO 문자열(날짜/일시) → 'YYYY.MM.DD'
const toDot = (iso: string) => iso.slice(0, 10).replaceAll('-', '.')

// 게시/생성 시각 → 상대 시간 (7일 이상은 날짜로 표기)
function formatTimeAgo(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (diffMin < 1) return '방금 전'
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay}일 전`
  return toDot(iso)
}

// 백엔드가 요약 응답에 photos 를 추가하는 중이라 아직 안 내려올 수 있다.
// generate:api 로 생성 타입에 photos 가 들어오면 이 확장은 지운다.
type SummaryWithPhotos = SpotRecordSummaryResponse & { photos?: PhotoEntry[] }

// SpotRecordSummaryResponse → FeedCard props
// 꽃 태그는 식물 이름으로 필터 드로어의 꽃 사진을 찾고, 못 찾으면 기본 이모지(🌸)를 쓴다.
// photos 가 오면 전부, 아니면 대표 사진 한 장, 그것도 없으면 placeholder 를 쓴다.
export function toFeedCardProps(
  record: SummaryWithPhotos | FeedRecordSummaryResponse,
  options?: Pick<FeedCardProps, 'isOwner' | 'onEdit' | 'onDelete' | 'onReport' | 'href'>
): FeedCardProps {
  return {
    recordId: record.id,
    authorId: record.user.id,
    authorName: record.user.nickname,
    authorImageUrl: record.user.profileImageUrl,
    location: record.spotName,
    timeAgo: formatTimeAgo(record.publishedAt ?? record.createdAt),
    visitDate: toDot(record.visitedDate ?? record.createdAt),
    statusLabel: record.bloomStage ? BLOOM_LABEL[record.bloomStage] : null,
    statusVariant: record.bloomStage ? BLOOM_VARIANT[record.bloomStage] : 'secondary',
    images: toSummaryImages(record),
    flowers: record.plants.map(toFlowerTag),
    content: record.memo ?? '',
    contentLink: record.contentLink ?? null,
    reactions: record.reactions,
    ...options,
  }
}

export function toSummaryImages(record: SummaryWithPhotos | FeedRecordSummaryResponse): string[] {
  const urls = record.photos?.map((photo) => recordPhotoUrl(photo, 'medium')) ?? []
  if (urls.length > 0) return urls
  return record.coverPhoto ? [recordPhotoUrl(record.coverPhoto, 'medium')] : ['/images/explore.png']
}

export interface PhotoSize {
  width: number
  height: number
}

// 피드 목록 사진 크기. toSummaryImages 와 순서·개수가 같다. 서버가 크기를 아직 모르는 사진(기존 사진)은 null.
export function toSummaryPhotoSizes(record: FeedRecordSummaryResponse): (PhotoSize | null)[] {
  const photos = record.photos?.length ? record.photos : [record.coverPhoto]
  return photos.map((photo) =>
    photo?.width && photo.height ? { width: photo.width, height: photo.height } : null
  )
}

// SpotRecordResponse(상세) → FeedCard props
// 상세는 사진 전체(photos)를 포함하므로 캐러셀에 모두 노출한다.
export function detailToFeedCardProps(
  record: SpotRecordResponse | FeedRecordResponse,
  options?: Pick<FeedCardProps, 'isOwner' | 'onEdit' | 'onDelete' | 'onReport'>
): FeedCardProps {
  return {
    recordId: record.id,
    authorId: record.user.id,
    authorName: record.user.nickname,
    authorImageUrl: record.user.profileImageUrl,
    location: record.spot.name,
    timeAgo: formatTimeAgo(record.publishedAt ?? record.createdAt),
    visitDate: toDot(record.visitedDate ?? record.createdAt),
    statusLabel: record.bloomStage ? BLOOM_LABEL[record.bloomStage] : null,
    statusVariant: record.bloomStage ? BLOOM_VARIANT[record.bloomStage] : 'secondary',
    images:
      record.photos.length > 0
        ? record.photos.map((p) => recordPhotoUrl(p, 'medium'))
        : ['/images/explore.png'],
    flowers: record.plants.map(toFlowerTag),
    content: record.memo ?? '',
    contentLink: record.contentLink ?? null,
    reactions: record.reactions,
    ...options,
  }
}

// SpotRecordSummaryResponse → MyRecord(내 기록 썸네일)
// 한계: 인기 여부 데이터가 없어 isPopular 는 설정하지 않는다.
export function toMyRecordThumb(record: SpotRecordSummaryResponse): MyRecord {
  return {
    id: record.id,
    image: record.coverPhoto
      ? recordPhotoUrl(record.coverPhoto, 'thumbnail')
      : '/images/explore.png',
    date: toDot(record.visitedDate ?? record.createdAt),
    bloomStage: record.bloomStage ?? undefined,
  }
}

// 기록의 식물 → 꽃 태그. 식물에는 카테고리가 없어 이름으로 꽃 사진을 찾는다.
function toFlowerTag(plant: PlantSummary): FeedCardProps['flowers'][number] {
  return { emoji: '🌸', label: plant.name, icon: findFlowerImageByName(plant.name) }
}
