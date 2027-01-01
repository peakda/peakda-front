'use client'

import { Badge } from '@/components/ui/display/Badge'
import { Button } from '@/components/ui/button/Button'
import { Header } from '@/components/ui/layout/Header'
import { InputFiled } from '@/components/ui/form/InputFiled'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { useCheckNickname } from '@/hooks/useCheckNickname'
import { cn } from '@/lib/utils/cn'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import {
  hasSpecialCharacter,
  isValidNickname,
  NICKNAME_SPECIAL_CHARACTER_MESSAGE,
} from '@/lib/utils/nickname'
import { useCurrentUser } from '@/api/facades/auth'
import {
  useUploadProfileImage,
  useDeleteProfileImage,
  useUpdateFavoriteCategories,
} from '@/api/facades/user'
import type { FavoriteCategoryUpdateRequestCategoriesItem } from '@/api/facades/generated/peakdaApi.schemas'
import Image from 'next/image'
import { Camera } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { compressImage, UnsupportedImageError } from '@/lib/utils/image'
import { OtherPlantPicker } from '@/app/profile/_components/OtherPlantPicker'
import {
  readCustomFavoritePlantIds,
  saveCustomFavoritePlantIds,
} from '@/lib/utils/customFavoritePlants'

const FLOWER_LIST: { label: string; value: FavoriteCategoryUpdateRequestCategoriesItem }[] = [
  { label: '동백꽃', value: 'CAMELLIA' },
  { label: '매화', value: 'PLUM' },
  { label: '개나리', value: 'FORSYTHIA' },
  { label: '벚꽃', value: 'CHERRY' },
  { label: '진달래', value: 'AZALEA_KR' },
  { label: '철쭉', value: 'AZALEA' },
  { label: '유채꽃', value: 'CANOLA' },
  { label: '수국', value: 'HYDRANGEA' },
  { label: '연꽃', value: 'LOTUS' },
  { label: '코스모스', value: 'COSMOS' },
  { label: '단풍', value: 'MAPLE' },
  { label: '핑크뮬리', value: 'PINK_MUHLY' },
  { label: '억새', value: 'SILVERGRASS' },
]

export default function ProfileEditPage() {
  const router = useRouter()
  const { data: user } = useCurrentUser()

  const [nickname, setNickname] = useState('')
  // 중복확인을 통과한 닉네임 — 현재 입력값과 일치할 때만 검증된 것으로 본다
  const [checkedNickname, setCheckedNickname] = useState<string | null>(null)
  const [selected, setSelected] = useState<FavoriteCategoryUpdateRequestCategoriesItem[]>([])
  const [customPlantIds, setCustomPlantIds] = useState<number[]>([])
  const [preview, setPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 현재 유저 정보로 초기값 채우기 — 최초 1회만.
  // 사진 업로드·삭제가 /auth/me 를 무효화해 user 가 새로 오면 편집 중이던 입력을 덮어쓰기 때문이다.
  const initializedRef = useRef(false)
  useEffect(() => {
    if (!user || initializedRef.current) return
    initializedRef.current = true
    setNickname(user.nickname ?? '')
    setPreview(user.profileImageUrl ?? null)
    setCustomPlantIds(readCustomFavoritePlantIds(user.id))
    // 응답 카테고리(문자열)와 값이 일치하는 선택지만 초기 선택으로 반영
    setSelected(
      FLOWER_LIST.filter((f) => user.favoriteCategories.includes(f.value)).map((f) => f.value)
    )
  }, [user])

  const { isPending, check, isError, message } = useCheckNickname(nickname)
  const { mutate: uploadImage, isPending: isUploading } = useUploadProfileImage()
  const { mutate: deleteImage } = useDeleteProfileImage()
  const { mutate: updateCategories, isPending: isSaving } = useUpdateFavoriteCategories()

  // 검증 통과 여부는 저장된 닉네임과 현재 입력의 일치로 파생 — 입력이 바뀌면 자동 무효화
  const isNicknameVerified = checkedNickname !== null && checkedNickname === nickname
  // 이미 쓰고 있는 닉네임은 막지 않는다 — 예전 규칙으로 정한 사용자가 관심 꽃도 저장하지 못하게 된다.
  const isSpecialCharacterUsed = nickname !== user?.nickname && hasSpecialCharacter(nickname)
  const safePreview = toHttpsImageUrl(preview)

  const toggleBadge = useCallback((value: FavoriteCategoryUpdateRequestCategoriesItem) => {
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((f) => f !== value) : [...prev, value]
    )
  }, [])

  const handleSave = () => {
    if (selected.length === 0) {
      toast.error('관심 꽃을 최소 1개 선택해주세요.')
      return
    }
    updateCategories(
      { data: { categories: selected } },
      {
        onSuccess: () => {
          if (user) saveCustomFavoritePlantIds(user.id, customPlantIds)
          toast.success('관심 꽃이 저장되었어요.')
          router.push('/my')
        },
        onError: () => toast.error('저장에 실패했어요.'),
      }
    )
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0]
    if (!original) return
    let file: File
    try {
      file = await compressImage(original)
    } catch (error) {
      if (!(error instanceof UnsupportedImageError)) throw error
      toast.error('올릴 수 없는 형식의 사진이에요. 다른 사진을 골라주세요.')
      return
    }
    const previousPreview = preview
    const blobUrl = URL.createObjectURL(file)
    setPreview(blobUrl)
    uploadImage(
      { data: { image: file } },
      {
        onSuccess: (res) => {
          const data = res.data.data
          if (data) setPreview(data.profileImageUrl)
          toast.success('프로필 사진이 변경되었어요.')
        },
        onError: () => {
          setPreview(previousPreview)
          toast.error('프로필 사진 등록에 실패했어요.')
        },
        // 업로드가 끝나면 미리보기는 서버 URL(또는 이전 값)로 바뀌므로 blob 은 더 필요 없다
        onSettled: () => URL.revokeObjectURL(blobUrl),
      }
    )
  }

  const handleDeleteImage = () => {
    deleteImage()
    setPreview(null)
  }

  return (
    <div className="relative flex min-h-screen flex-col pb-24">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={<div className="text-[15px] font-medium text-[#000000]">프로필 편집</div>}
        />
      </div>

      {/* 프로필 이미지 */}
      <div className="relative flex items-center justify-center py-6">
        <button
          type="button"
          onClick={() => {
            if (fileInputRef.current) fileInputRef.current.value = ''
            fileInputRef.current?.click()
          }}
          className="relative cursor-pointer"
          disabled={isUploading}
        >
          <Image
            src={safePreview ?? '/images/Profile.png'}
            alt="프로필 이미지"
            width={100}
            height={100}
            className="h-25 w-25 rounded-full object-cover"
          />
          <span className="bg-brand-secondary absolute right-1 bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white">
            <Camera className="h-3.5 w-3.5 text-white" />
          </span>
          {isUploading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/30">
              <span className="text-xs text-white">업로드 중...</span>
            </div>
          )}
        </button>
        {preview && (
          <button
            onClick={handleDeleteImage}
            className="text-text-tertiary absolute bottom-0 cursor-pointer text-sm"
          >
            기본 이미지로 변경
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* 닉네임 */}
      <div className="flex w-full flex-col gap-2 px-4">
        <InputFiled
          title="닉네임"
          showAsterisk
          description="특수문자 제외 2~10자 이내로 작성해주세요."
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value)
            setCheckedNickname(null)
          }}
          placeholder="닉네임을 작성해주세요"
          buttonText="중복확인"
          maxLength={10}
          onButtonClick={async () => {
            const res = await check()
            if (res.data?.data?.available) {
              setCheckedNickname(nickname)
              toast.success('사용 가능한 닉네임이에요.')
            }
          }}
          disabled={!isValidNickname(nickname) || isPending}
          // 길이가 틀리면 버튼이 잠기므로 안내하지 않는다 (규칙은 description 에 이미 노출)
          message={
            isNicknameVerified
              ? '사용 가능한 닉네임이에요.'
              : isValidNickname(nickname)
                ? '중복확인을 해주세요.'
                : undefined
          }
          error={isSpecialCharacterUsed ? NICKNAME_SPECIAL_CHARACTER_MESSAGE : message}
          isAvailable={isNicknameVerified}
          isError={isError}
        />
      </div>

      {/* 관심 식물 */}
      <div className="flex flex-col gap-2 px-4 pt-6">
        <div className="flex items-center gap-1">
          <h3 className="text-[16px] font-semibold tracking-tight text-gray-700">
            어떤 꽃·자연이 좋으세요?
          </h3>
          <span className="text-brand-primary">*</span>
          <p className="text-gray-500">(복수 선택)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {FLOWER_LIST.map((flower) => {
            const isSelected = selected.includes(flower.value)
            return (
              <Badge
                key={flower.value}
                label={flower.label}
                variant="ghost"
                color="gray"
                className={cn(
                  'cursor-pointer rounded-xl px-3.5 py-2',
                  isSelected && 'border-brand-secondary text-text-secondary bg-green-50'
                )}
                onClick={() => toggleBadge(flower.value)}
              />
            )
          })}
          <OtherPlantPicker selectedIds={customPlantIds} onChange={setCustomPlantIds} />
        </div>
        {customPlantIds.length > 0 && selected.length === 0 && (
          <p className="text-sm text-rose-500">기본 꽃·자연도 1개 이상 선택해 주세요.</p>
        )}
      </div>

      {/* 저장 */}
      <div className="fixed right-0 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-0 z-10 mx-auto max-w-107.5 px-4">
        <Button
          variant="filled"
          size="lg"
          color="primary"
          className="w-full"
          disabled={isUploading || isSaving || isSpecialCharacterUsed}
          onClick={handleSave}
        >
          저장
        </Button>
      </div>
    </div>
  )
}
