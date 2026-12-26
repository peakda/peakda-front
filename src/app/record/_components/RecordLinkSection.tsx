import { Link as LinkIcon } from 'lucide-react'
import { ContentLinkCard } from '@/components/ui/card/ContentLinkCard'
import { Toggle } from '@/components/ui/display/Toggle'
import { Input } from '@/components/ui/form/Input'
import {
  AD_LINK_LABEL,
  AFFILIATE_PRODUCT_NAME_MAX_LENGTH,
  classifyContentLink,
  normalizeContentLinkUrl,
  type RecordLinks,
} from '@/lib/utils/contentLink'
import { cn } from '@/lib/utils/cn'

const AD_TYPES = ['AD', 'SPONSORED'] as const

interface RecordLinkSectionProps {
  links: RecordLinks
  onChange: (links: RecordLinks) => void
}

// 기록하기 Step2 의 링크 입력 (SCR-018a·018b) — 관련 콘텐츠 링크 1개 + 제휴 상품 링크 1개, 둘 다 선택.
export function RecordLinkSection({ links, onChange }: RecordLinkSectionProps) {
  const { contentLink, contentLinkType, affiliateLink, affiliateProductName } = links
  const contentUrl = normalizeContentLinkUrl(contentLink)
  const hasAffiliateLink = affiliateLink.trim() !== ''
  const isAd = contentLinkType !== 'GENERAL'

  // 링크를 비우면 광고 표시도 처음(꺼짐)으로 되돌린다.
  const changeContentLink = (value: string) =>
    onChange({
      ...links,
      contentLink: value,
      contentLinkType: value.trim() === '' ? 'GENERAL' : contentLinkType,
    })

  return (
    <div className="flex flex-col gap-3 px-4">
      <SectionTitle
        title="관련 콘텐츠 링크"
        description="블로그, 인스타그램, 유튜브 등 관련 콘텐츠를 연결해보세요."
      />
      <div className="flex flex-col gap-1">
        <UrlInput
          label="관련 콘텐츠 링크"
          placeholder="콘텐츠 링크를 붙여넣어 주세요."
          value={contentLink}
          onChange={changeContentLink}
        />
        {/* 플랫폼은 붙여넣은 주소로 자동 분류한다 */}
        {contentUrl && (
          <ContentLinkCard
            url={contentUrl}
            platform={classifyContentLink(contentUrl)}
            adLabel={contentLinkType === 'GENERAL' ? undefined : AD_LINK_LABEL[contentLinkType]}
            onRemove={() => changeContentLink('')}
          />
        )}
      </div>

      {contentUrl && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-text-primary text-base leading-normal font-semibold tracking-[-0.005em]">
              광고·협찬 링크예요
            </p>
            <Toggle
              label="광고·협찬 링크예요"
              initialStatus={false}
              status={isAd}
              onChange={(isOn) => onChange({ ...links, contentLinkType: isOn ? 'AD' : 'GENERAL' })}
            />
          </div>
          {isAd && (
            <div role="group" aria-label="광고 표시 종류" className="flex gap-2">
              {AD_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={contentLinkType === type}
                  onClick={() => onChange({ ...links, contentLinkType: type })}
                  className={cn(
                    'h-9 w-[76.5px] cursor-pointer border-b-2 text-sm leading-normal',
                    contentLinkType === type
                      ? 'border-primary text-primary font-bold'
                      : 'text-text-tertiary border-transparent font-medium'
                  )}
                >
                  {AD_LINK_LABEL[type]}
                </button>
              ))}
            </div>
          )}
          <p className="text-text-secondary text-sm leading-normal tracking-[0.005em]">
            켜면 피드에 &apos;광고 포함&apos; 또는 &apos;협찬 포함&apos; 표시가 붙고 숨길 수 없어요.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 pt-3">
        <div className="bg-border-primary h-px" />
        <SectionTitle
          title="제휴 상품 링크"
          description="제휴 상품 링크를 1개 넣을 수 있어요. 피드에 '광고 포함' 표시와 수수료 안내가 함께 보여요."
        />
        <UrlInput
          label="제휴 상품 링크"
          placeholder="제휴 상품 링크를 붙여넣어 주세요."
          value={affiliateLink}
          onChange={(value) => onChange({ ...links, affiliateLink: value })}
        />
        {hasAffiliateLink && (
          <Input
            variant="secondary"
            required
            maxLength={AFFILIATE_PRODUCT_NAME_MAX_LENGTH}
            value={affiliateProductName}
            onChange={(e) => onChange({ ...links, affiliateProductName: e.target.value })}
            placeholder="상품명 (필수)"
            aria-label="제휴 상품명"
            className="text-text-secondary text-base"
          />
        )}
      </div>
    </div>
  )
}

interface SectionTitleProps {
  title: string
  description: string
}

function SectionTitle({ title, description }: SectionTitleProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-text-primary text-base leading-normal font-semibold tracking-[-0.005em]">
        {title}{' '}
        <span className="text-text-tertiary text-sm font-medium tracking-normal">(선택)</span>
      </p>
      <p className="text-text-secondary text-sm leading-normal tracking-[0.005em]">{description}</p>
    </div>
  )
}

interface UrlInputProps {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}

function UrlInput({ label, placeholder, value, onChange }: UrlInputProps) {
  // 링크는 선택이지만, 서버가 400 으로 거절할 주소는 사진 업로드 전에 막는다.
  const isInvalid = value.trim() !== '' && !normalizeContentLinkUrl(value)

  return (
    <div className="flex flex-col gap-1">
      <Input
        type="url"
        inputMode="url"
        autoCapitalize="off"
        autoComplete="off"
        variant="secondary"
        error={isInvalid}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        leftIcon={<LinkIcon size={20} className="text-icon-secondary" />}
        className="text-text-secondary text-base"
      />
      {isInvalid && <p className="text-sm text-rose-500">올바른 링크 주소를 입력해 주세요.</p>}
    </div>
  )
}
