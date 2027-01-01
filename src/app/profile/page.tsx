'use client'

import { Badge } from '@/components/ui/display/Badge'
import { Button } from '@/components/ui/button/Button'
import { Header } from '@/components/ui/layout/Header'
import { InputFiled } from '@/components/ui/form/InputFiled'
import { useCheckNickname } from '@/hooks/useCheckNickname'
import { setAuthMarker, takeSignupReturnTo } from '@/lib/auth/session'
import { cn } from '@/lib/utils/cn'
import { getApiErrorMessage } from '@/lib/utils/apiError'
import { toHttpsImageUrl } from '@/lib/utils/imageUrl'
import {
  hasSpecialCharacter,
  isValidNickname,
  NICKNAME_SPECIAL_CHARACTER_MESSAGE,
} from '@/lib/utils/nickname'
import { useUploadSignupProfileImage } from '@/api/facades/auth'
import Image from 'next/image'
import { Camera } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useSignUpComplete } from '@/hooks/useSignUpComplete'
import { LeftArrow } from '@/components/ui/button/LeftArrow'
import { toast } from 'sonner'
import type { SignupCompleteRequestFavoriteCategoriesItem } from '@/api/facades/generated/peakdaApi.schemas'
import { compressImage, UnsupportedImageError } from '@/lib/utils/image'
// 기타 식물 선택은 임시로 숨김 — 다시 열 때 아래 OtherPlantPicker 주석과 함께 푼다
// import { OtherPlantPicker } from './_components/OtherPlantPicker'
import { savePendingCustomFavoritePlantIds } from '@/lib/utils/customFavoritePlants'

const FLOWER_LIST: { label: string; value: SignupCompleteRequestFavoriteCategoriesItem }[] = [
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

export default function ProfilePage() {
  const [nickname, setNickname] = useState('')
  // 중복확인을 통과한 닉네임 — 현재 입력값과 일치할 때만 검증된 것으로 본다
  const [checkedNickname, setCheckedNickname] = useState<string | null>(null)
  const [selected, setSelected] = useState<SignupCompleteRequestFavoriteCategoriesItem[]>([])
  // 기타 식물 선택을 숨긴 동안은 setter 를 쓰지 않는다 — 다시 열 때 setCustomPlantIds 도 되살린다
  const [customPlantIds /* , setCustomPlantIds */] = useState<number[]>([])
  const [preview, setPreview] = useState<string | null>(null)
  // 회원가입 임시 업로드 응답의 profileImageKey — signup complete 로 그대로 전달
  const [profileImageKey, setProfileImageKey] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { isPending, check, isError, message } = useCheckNickname(nickname)
  const { mutate: uploadImage, isPending: isUploading } = useUploadSignupProfileImage()
  const { isPending: signupPending, check: submit } = useSignUpComplete(nickname, profileImageKey, selected, {
    onSuccess: () => {
      savePendingCustomFavoritePlantIds(customPlantIds)
      // 가입이 끝나야 정식 인증 상태 — 이 시점에 마커를 심어야 미들웨어가 /map 을 통과시킨다.
      setAuthMarker({ reloading: true })
      // 전체 로드로 라우터 캐시를 비워, 로그인 전 prefetch 가 남아 가입 직후 보호 경로가 로그인 시트로 돌아가지 않게 한다.
      window.location.replace(takeSignupReturnTo())
    },
  })

  // 검증 통과 여부는 저장된 닉네임과 현재 입력의 일치로 파생 — 입력이 바뀌면 자동 무효화
  const isNicknameVerified = checkedNickname !== null && checkedNickname === nickname
  const safePreview = toHttpsImageUrl(preview)

  const toggleBadge = useCallback((value: SignupCompleteRequestFavoriteCategoriesItem) => {
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((f) => f !== value) : [...prev, value]
    )
  }, [])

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
    const blobUrl = URL.createObjectURL(file)
    setPreview(blobUrl)
    uploadImage(
      { data: { image: file } },
      {
        onSuccess: (res) => {
          const data = res.data.data
          // 키 없이 미리보기만 남으면 사진이 올라간 것처럼 보이지만 가입은 사진 없이 끝난다 — 실패로 안내한다
          if (!data) {
            setPreview(null)
            setProfileImageKey(null)
            toast.error('이미지 업로드에 실패했어요.')
            return
          }
          setPreview(data.profileImageUrl)
          setProfileImageKey(data.profileImageKey)
          toast.success('프로필 이미지가 업로드되었어요.')
        },
        onError: (error) => {
          // 업로드 실패 시 미리보기/키를 비워 업로드되지 않은 상태로 되돌리고, API 메시지를 토스트로 안내한다.
          setPreview(null)
          setProfileImageKey(null)
          toast.error(getApiErrorMessage(error) ?? '이미지 업로드에 실패했어요.')
        },
        // 업로드가 끝나면 미리보기는 서버 URL(또는 null)로 바뀌므로 blob 은 더 필요 없다
        onSettled: () => URL.revokeObjectURL(blobUrl),
      }
    )
  }

  const handleDeleteImage = () => {
    // 회원가입 임시 업로드에는 삭제 API 가 없어 로컬 상태만 비운다 (가입 완료 시 미전달)
    setPreview(null)
    setProfileImageKey(null)
  }

  return (
    <div className="relative flex min-h-screen flex-col pb-12">
      <div className="h-14">
        <Header
          left={<LeftArrow href="/Terms" />}
          center={<div className="text-[15px] font-medium text-[#000000]">프로필 설정</div>}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 px-4">
        <h2 className="text-text-primary text-xl font-semibold">프로필 설정</h2>
        <p className="text-text-secondary text-base font-normal">
          PEAKDA에서 사용할 정보를 입력해 주세요.
        </p>
        <p className="text-text-secondary text-base font-normal">
          나중에 MY탭에서 언제든지 변경 가능해요.
        </p>
      </div>
      <div className="relative flex flex-1 items-center justify-center">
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
            className={cn('object-cover', preview && 'rounded-full')}
          />
          {/* 기본 이미지(Profile.png)에는 카메라 뱃지가 그려져 있다. 사진을 올리면 그 이미지가
              통째로 교체되므로, 이때만 같은 자리에 뱃지를 덧그려 '사진 바꾸기'를 계속 보여준다. */}
          {preview && (
            <span className="bg-brand-secondary absolute right-1 bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white">
              <Camera className="h-3.5 w-3.5 text-white" />
            </span>
          )}
          {isUploading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/30">
              <span className="text-xs text-white">업로드 중...</span>
            </div>
          )}
        </button>
        {preview && (
          <button
            onClick={handleDeleteImage}
            className="bg-brand-secondary absolute right-10 bottom-0 cursor-pointer rounded-xl px-2 py-1 text-white"
          >
            초기화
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
      <div className="flex w-full flex-1 flex-col gap-2 p-4">
        <InputFiled
          title="닉네임"
          showAsterisk
          description="특수문자 제외 2~10자 이내로 작성해주세요."
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value)
            setCheckedNickname(null)
          }}
          onClear={() => {
            setNickname('')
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
          error={hasSpecialCharacter(nickname) ? NICKNAME_SPECIAL_CHARACTER_MESSAGE : message}
          isAvailable={isNicknameVerified}
          isError={isError}
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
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
          {/* <OtherPlantPicker selectedIds={customPlantIds} onChange={setCustomPlantIds} /> */}
        </div>
        {customPlantIds.length > 0 && selected.length === 0 && (
          <p className="text-sm text-rose-500">기본 꽃·자연도 1개 이상 선택해 주세요.</p>
        )}
      </div>
      <div className="fixed right-0 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-0 z-10 mx-auto max-w-107.5 px-4">
        <Button
          variant="filled"
          size="lg"
          className="w-full cursor-pointer bg-[#98C96D] text-white hover:bg-[#98C96D]"
          disabled={isUploading || signupPending || !isNicknameVerified || selected.length === 0}
          onClick={() => submit()}
        >
          PEAKDA 시작하기
        </Button>
      </div>
    </div>
  )
}
