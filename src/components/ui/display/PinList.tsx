import { PinText } from './PinText'
import { SafeImage } from './SafeImage'
import { MultiImageProps } from '@/types/types'
import { cn } from '@/lib/utils/cn'

export function PinList(props: MultiImageProps) {
  const {
    title,
    location,
    description,
    badges,
    isFavorite,
    notifyEnabled,
    tagText,
    tagVariant,
    type,
    spotId,
  } = props

  return (
    <div className="flex w-full flex-col border-b border-gray-100">
      <PinText
        badges={badges}
        description={description}
        isFavorite={isFavorite}
        notifyEnabled={notifyEnabled}
        spotId={spotId}
        location={location}
        title={title}
        tag={tagText}
        tagVariant={tagVariant}
        variant={type}
      />

      <div className="grid grid-cols-4 gap-2 px-4 pb-4">
        {props.images.map((src, idx) => (
          <div
            key={idx}
            // 높이가 가변적인 카드 대신 크기가 확정된 정사각형 썸네일만 화면 밖 그리기를 생략한다.
            style={{ contentVisibility: 'auto' }}
            className={cn(
              'relative aspect-square overflow-hidden rounded-md',
              !src && 'bg-gray-100'
            )}
          >
            {src && (
              <SafeImage
                src={src}
                alt={`${title}-${idx}`}
                fill
                sizes="(max-width: 430px) 25vw, 100px"
                className="object-cover"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
