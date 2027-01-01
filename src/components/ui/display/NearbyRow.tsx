import Image from 'next/image'
import Link from 'next/link'
import { HeartBtn } from '@/components/ui/button/HeartBtn'
import { IconBtn } from '@/components/ui/button/IconBtn'
import { SafeImage } from '@/components/ui/display/SafeImage'
import { useDrawerStore } from '@/stores/useDrawerStore'
import type { NearbyListItem } from '@/types/types'

interface NearbyRowProps {
  item: NearbyListItem
  // 상세로 이동할 때
  onOpen: () => void
}

/** '이 근처 N곳' 목록의 한 줄 (SCR-011d) */
export function NearbyRow({ item, onOpen }: NearbyRowProps) {
  const { title, location, typeLabel, badges, images, isFavorite, spotId, landmark } = item
  const openSaveSpotDrawer = useDrawerStore((s) => s.openSaveSpotDrawer)
  const updatePinFavorite = useDrawerStore((s) => s.updatePinFavorite)
  const href = landmark?.href ?? (spotId != null ? `/spot/${spotId}` : null)
  const [firstBadge] = badges

  // 찜 추가는 상세 화면과 같은 찜 시트를 거친다. 시트를 닫으면 이 목록으로 돌아온다.
  const requestSave = () => {
    if (spotId == null) return
    openSaveSpotDrawer({
      spotId,
      name: title,
      location,
      onSaved: (notifyEnabled) => updatePinFavorite(spotId, true, notifyEnabled),
      onSaveFailed: () => updatePinFavorite(spotId, false, false),
    })
  }

  return (
    <li className="border-border-primary relative flex items-center gap-3 border-b p-4">
      <div className="bg-bg-tertiary relative size-20 shrink-0 overflow-hidden rounded-xl">
        {images[0] && (
          <SafeImage src={images[0]} alt="" fill sizes="80px" className="object-cover" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {href ? (
          // 줄 전체를 눌러 상세로 간다. 하트만 그 위에 따로 둔다.
          <Link
            href={href}
            onClick={onOpen}
            className="text-text-primary truncate text-base font-semibold after:absolute after:inset-0"
          >
            {title}
          </Link>
        ) : (
          <p className="text-text-primary truncate text-base font-semibold">{title}</p>
        )}
        {location && <p className="text-text-secondary truncate text-sm">{location}</p>}
        <div className="flex items-center gap-1.5">
          <span className="bg-bg-tertiary text-text-tertiary flex h-6 items-center rounded-full px-1.5 text-xs font-medium">
            {typeLabel}
          </span>
          {firstBadge && (
            <span className="bg-flower-cherry/25 text-flower-cherry flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[11px] font-semibold">
              {firstBadge.icon && (
                <Image
                  src={firstBadge.icon}
                  alt=""
                  width={16}
                  height={16}
                  className="size-4 object-contain"
                />
              )}
              {badges.length > 1 ? `${firstBadge.label} 외${badges.length - 1}` : firstBadge.label}
            </span>
          )}
        </div>
      </div>
      {/* 트리·일출은 찜 API 가 없어 하트를 두지 않는다. */}
      {!landmark && (
        <IconBtn size="md" className="relative z-10 shrink-0">
          <HeartBtn
            InitFavorite={isFavorite}
            spotId={spotId}
            onRequestSave={requestSave}
            onToggle={(next) => spotId != null && updatePinFavorite(spotId, next, next)}
            className="h-5 w-5"
          />
        </IconBtn>
      )}
    </li>
  )
}
