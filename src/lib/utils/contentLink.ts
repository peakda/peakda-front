// 기록의 관련 콘텐츠 링크 (PEAK-134, 서버 PR #166/#167).
// 생성(POST) contentLinkUrl: null/'' = 링크 없음. 임시저장을 덮어쓸 때 빠지면 링크가 지워지므로 항상 보낸다.
// 수정(PATCH) contentLinkUrl: 빠지면 유지, '' = 삭제, 새 URL = 교체.
import type {
  AffiliateLink,
  AffiliateLinkPlatform,
  ContentLink,
  ContentLinkPlatform,
  ContentLinkType,
  CreateSpotRecordRequest,
  SpotRecordResponse,
  UpdateSpotRecordRequest,
} from '@/api/facades/generated/peakdaApi.schemas'

// 서버가 링크 검증에 실패하면 400 과 함께 내려주는 에러 코드
export const INVALID_CONTENT_LINK_CODE = 'SPOT_RECORD_INVALID_CONTENT_LINK'

export const INVALID_AFFILIATE_LINK_CODE = 'SPOT_RECORD_INVALID_AFFILIATE_LINK'

export const CONTENT_LINK_MAX_LENGTH = 2048
export const AFFILIATE_PRODUCT_NAME_MAX_LENGTH = 100

export type AdLinkType = Exclude<ContentLinkType, 'GENERAL' | null>

// 광고·협찬 링크에 붙는 표시 (SCR-018b)
export const AD_LINK_LABEL: Record<AdLinkType, string> = {
  AD: '광고 포함',
  SPONSORED: '협찬 포함',
}

// 피드 카드의 칩 줄에 붙는 짧은 표시 (SCR-023)
export const AD_LINK_SHORT_LABEL: Record<AdLinkType, string> = {
  AD: '광고',
  SPONSORED: '협찬',
}

const AFFILIATE_PLATFORM_LABEL: Record<Exclude<AffiliateLinkPlatform, 'UNSUPPORTED'>, string> = {
  COUPANG: '쿠팡',
  NAVER_SHOPPING: '네이버 쇼핑',
}

export const CONTENT_LINK_PLATFORM_LABEL: Record<
  Exclude<ContentLinkPlatform, 'UNSUPPORTED'>,
  string
> = {
  INSTAGRAM: 'Instagram',
  NAVER_BLOG: 'Naver Blog',
  YOUTUBE: 'YouTube',
}

const SCHEME = /^([a-z][a-z0-9+.-]*):/i

// 서버 정규화를 따라 한다 — 앞뒤 공백 제거, 스킴이 없으면 https:// 를 붙인다.
// 서버가 400 으로 거절할 주소(http/https 가 아님, instagram.com@다른도메인 처럼 userinfo 가 낀 주소,
// 2048자 초과)는 null 을 돌려 게시 전에 막는다. 빈 입력도 null 이다.
export function normalizeContentLinkUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const scheme = SCHEME.exec(trimmed)?.[1].toLowerCase()
  // 'instagram.com:443/…' 처럼 스킴처럼 보이는 호스트도 https:// 를 붙여 URL 로 해석한다.
  // 'javascript:…'·'mailto:…' 는 붙여도 호스트/포트가 깨지거나 userinfo 가 생겨 아래에서 걸러진다.
  const withScheme = scheme === 'http' || scheme === 'https' ? trimmed : `https://${trimmed}`
  if (withScheme.length > CONTENT_LINK_MAX_LENGTH) return null

  let parsed: URL
  try {
    parsed = new URL(withScheme)
  } catch {
    return null
  }
  if (parsed.username || parsed.password) return null
  if (!parsed.hostname.includes('.')) return null
  return withScheme
}

const isHostOf = (hostname: string, domain: string) =>
  hostname === domain || hostname.endsWith(`.${domain}`)

// 서버와 같은 hostname 기준(서브도메인 포함) 분류. 응답의 platform 이 오기 전(입력 중)에 쓴다.
export function classifyContentLink(url: string): ContentLinkPlatform {
  const hostname = new URL(url).hostname.toLowerCase()
  if (isHostOf(hostname, 'instagram.com')) return 'INSTAGRAM'
  if (isHostOf(hostname, 'blog.naver.com')) return 'NAVER_BLOG'
  if (isHostOf(hostname, 'youtube.com') || isHostOf(hostname, 'youtu.be')) return 'YOUTUBE'
  return 'UNSUPPORTED'
}

// 카드 하단 원문 URL 표기 — 디자인처럼 스킴과 www. 를 뗀다.
export function toDisplayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
}

const toDomain = (url: string) => toDisplayUrl(url).split(/[/?#]/)[0]

// 플랫폼명. 미지원 플랫폼은 플랫폼명 자리에 도메인을 보여 준다.
export function toContentLinkLabel(url: string, platform: ContentLinkPlatform): string {
  return platform === 'UNSUPPORTED' ? toDomain(url) : CONTENT_LINK_PLATFORM_LABEL[platform]
}

// 제휴 상품의 판매처 이름. 모르는 판매처는 도메인을 보여 준다.
export function toAffiliateLinkLabel({
  url,
  platform,
}: Pick<AffiliateLink, 'url' | 'platform'>): string {
  return platform === 'UNSUPPORTED' ? toDomain(url) : AFFILIATE_PLATFORM_LABEL[platform]
}

// 링크 하나에 붙일 '광고 포함'·'협찬 포함'. 일반 링크면 없다.
export function toAdLinkLabel(type: ContentLinkType | undefined): string | undefined {
  return type && type !== 'GENERAL' ? AD_LINK_LABEL[type] : undefined
}

// 기록에 붙일 광고 표시 종류. 제휴 상품 링크는 '광고'다. 협찬 링크와 제휴 상품이 같이 있으면 둘 다 붙인다.
export function toAdTypes(record: {
  contentLink?: Pick<ContentLink, 'type'> | null
  affiliateLink?: object | null
}): AdLinkType[] {
  const type = record.contentLink?.type
  const types: AdLinkType[] = []
  if (type === 'AD' || record.affiliateLink) types.push('AD')
  if (type === 'SPONSORED') types.push('SPONSORED')
  return types
}

// 분석 이벤트의 link_type 값. 종류가 없는 예전 링크는 일반이다.
export function toLinkTypeEvent(type: ContentLinkType | undefined) {
  if (type === 'AD') return 'ad'
  return type === 'SPONSORED' ? 'sponsored' : 'general'
}

// 기록 작성·수정 화면의 링크 입력값(정규화 전). 빈 문자열이면 링크 없음.
export interface RecordLinks {
  contentLink: string
  contentLinkType: NonNullable<ContentLinkType>
  affiliateLink: string
  affiliateProductName: string
}

export const EMPTY_RECORD_LINKS: RecordLinks = {
  contentLink: '',
  contentLinkType: 'GENERAL',
  affiliateLink: '',
  affiliateProductName: '',
}

export function toRecordLinks({
  contentLink,
  affiliateLink,
}: Pick<SpotRecordResponse, 'contentLink' | 'affiliateLink'>): RecordLinks {
  return {
    contentLink: contentLink?.url ?? '',
    contentLinkType: contentLink?.type ?? 'GENERAL',
    affiliateLink: affiliateLink?.url ?? '',
    affiliateProductName: affiliateLink?.productName ?? '',
  }
}

// 두 링크 모두 비워도 된다. 넣었으면 주소가 올바라야 하고, 제휴 링크는 상품명이 필수다.
export function isRecordLinksValid(links: RecordLinks): boolean {
  const isUrlOk = (raw: string) => raw.trim() === '' || normalizeContentLinkUrl(raw) !== null
  return (
    isUrlOk(links.contentLink) &&
    isUrlOk(links.affiliateLink) &&
    (links.affiliateLink.trim() === '' || links.affiliateProductName.trim() !== '')
  )
}

// 링크 없이 종류나 상품명만 보내면 서버가 400 으로 거절하므로 주소가 있을 때만 넣는다.
// 생성은 빠지면 링크가 없는 것으로 저장되므로(임시저장 덮어쓰기 포함) 주소는 항상 보낸다.
export function toCreateLinkFields(
  links: RecordLinks
): Pick<
  CreateSpotRecordRequest,
  'contentLinkUrl' | 'contentLinkType' | 'affiliateLinkUrl' | 'affiliateProductName'
> {
  const contentLinkUrl = normalizeContentLinkUrl(links.contentLink)
  const affiliateLinkUrl = normalizeContentLinkUrl(links.affiliateLink)
  return {
    contentLinkUrl,
    affiliateLinkUrl,
    ...(contentLinkUrl && { contentLinkType: links.contentLinkType }),
    ...(affiliateLinkUrl && { affiliateProductName: links.affiliateProductName.trim() }),
  }
}

// 수정은 빠지면 유지, '' 이면 삭제, URL 이면 교체다. 화면 값 그대로 반영되도록 주소는 항상 보낸다.
export function toUpdateLinkFields(
  links: RecordLinks
): Pick<
  UpdateSpotRecordRequest,
  'contentLinkUrl' | 'contentLinkType' | 'affiliateLinkUrl' | 'affiliateProductName'
> {
  const fields = toCreateLinkFields(links)
  return {
    ...fields,
    contentLinkUrl: fields.contentLinkUrl ?? '',
    affiliateLinkUrl: fields.affiliateLinkUrl ?? '',
  }
}

// 서버가 링크를 거절했을 때의 안내. 링크 문제가 아니면 null.
export function toLinkErrorMessage(code: string | null | undefined): string | null {
  if (code === INVALID_CONTENT_LINK_CODE) return '관련 콘텐츠 링크를 확인해주세요'
  if (code === INVALID_AFFILIATE_LINK_CODE) return '제휴 상품 링크를 확인해주세요'
  return null
}
