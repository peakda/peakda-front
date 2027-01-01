import type { Dispatch, SetStateAction } from 'react'
import { X, Plus, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { Header } from '@/components/ui/layout/Header'
import { LazyDrawer } from '@/components/ui/layout/LazyDrawer'
import { StepperTab } from '@/components/ui/display/StepperTab'
import { SearchInput } from '@/app/search/_components/SearchInput'
import { Button } from '@/components/ui/button/Button'
import { DateSelect } from '@/components/ui/form/DateSelect'
import { LeftArrow } from '@/components/ui/button/LeftArrow'

export type Category = '유명명소' | '동네스팟'

export interface PhotoItem {
  file: File
  previewUrl: string
}

// 수정 화면은 이미 올라간 사진(서버 url)과 새로 고른 사진(blob url)을 섞어 보여 준다.
// 이 폼은 미리보기만 그리므로 previewUrl 만 있으면 된다.
interface PhotoPreview {
  previewUrl: string
}

interface LocationStepFormProps {
  location: string
  category: Category
  // 수정 화면에서는 스팟을 바꿀 수 없다 — PATCH /api/spots/records/{id} 가 스팟 교체를 받지 않는다.
  // 위치는 그대로 보여 주고 검색·분류 변경 입구만 닫으며, 헤더·안내 문구도 수정용으로 바뀐다.
  // 아래 검색·분류 관련 props 는 작성 화면에서만 쓴다.
  isEdit?: boolean
  showCategoryPicker?: boolean
  onToggleCategoryPicker?: () => void
  onSelectCategory?: (category: Category) => void
  onOpenSearch?: () => void
  onLocationChange?: Dispatch<SetStateAction<string>>
  photoItems: PhotoPreview[]
  // 압축 중인 사진 수. 그만큼 로딩 칸을 보여 주고, 끝날 때까지 사진 추가를 막는다.
  pendingPhotoCount?: number
  // 사진 선택 창을 열 때 (분석: 사진을 고르다 나갔는지)
  onOpenPhotoPicker?: () => void
  onPhotoAdd: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemovePhoto: (index: number) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  date: string
  onDateChange: (value: string) => void
  isValid: boolean
  onNext: () => void
}

export function LocationStepForm({
  location,
  category,
  isEdit = false,
  showCategoryPicker = false,
  onToggleCategoryPicker = () => {},
  onSelectCategory = () => {},
  onOpenSearch = () => {},
  onLocationChange = () => {},
  photoItems,
  pendingPhotoCount = 0,
  onOpenPhotoPicker = () => {},
  onPhotoAdd,
  onRemovePhoto,
  fileInputRef,
  date,
  onDateChange,
  isValid,
  onNext,
}: LocationStepFormProps) {
  const hasLocation = location.trim().length > 0

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="h-14">
        <Header
          left={<LeftArrow />}
          center={
            <span className="text-[15px] font-medium">{isEdit ? '기록 수정' : '스팟 기록'}</span>
          }
        />
      </div>

      <div className="px-4">
        <StepperTab currentStep={0} totalSteps={2} />
      </div>

      <div className="flex flex-1 flex-col gap-6 pt-6">
        <div className="flex flex-col gap-1 px-4">
          <h2 className="text-xl font-semibold">
            {isEdit ? '사진과 날짜를 확인해주세요' : '다녀온 곳을 기록해 주세요'}
          </h2>
          <p className="text-text-tertiary text-sm">
            {isEdit
              ? '사진을 추가하거나 빼고, 다녀온 날짜를 고칠 수 있어요.'
              : '스팟의 위치와 사진, 다녀온 날짜를 알려주세요.'}
          </p>
        </div>

        {/* 사진 */}
        <div className="flex flex-col gap-2 px-4">
          <div>
            <p className="text-sm font-medium">
              사진 <span className="text-brand-primary">*</span>
            </p>
            <p className="text-text-secondary text-xs">최대 5장, 첫 사진이 대표 이미지</p>
          </div>
          {(photoItems.length > 0 || pendingPhotoCount > 0) && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photoItems.map((item, i) => (
                <div
                  key={i}
                  className="bg-bg-secondary relative h-24 w-24 shrink-0 overflow-hidden rounded-xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={`사진 ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={`사진 ${i + 1} 삭제`}
                    onClick={() => onRemovePhoto(i)}
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60"
                  >
                    <X size={12} color="white" />
                  </button>
                </div>
              ))}
              {Array.from({ length: pendingPhotoCount }, (_, i) => (
                <div
                  key={`pending-${i}`}
                  role="status"
                  className="bg-bg-secondary flex h-24 w-24 shrink-0 items-center justify-center rounded-xl"
                >
                  <Loader2 className="text-icon-tertiary h-5 w-5 animate-spin" />
                  <span className="sr-only">사진 준비 중</span>
                </div>
              ))}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={onPhotoAdd}
          />
          {photoItems.length + pendingPhotoCount < 5 && (
            <Button
              variant="outlined"
              size="md"
              leftIcon={<Plus size={16} />}
              onClick={() => {
                onOpenPhotoPicker()
                fileInputRef.current?.click()
              }}
              disabled={pendingPhotoCount > 0}
              className="w-fit rounded-2xl py-5"
            >
              사진 추가
            </Button>
          )}
        </div>

        {/* 위치 */}
        <div className="flex flex-col gap-2">
          <div className="px-4">
            <p className="text-sm font-medium">
              위치 <span className="text-brand-primary">*</span>
            </p>
            <p className="text-text-secondary text-xs">
              유명 명소: 관광 정보가 있는 곳 | 동네 스팟: 기록으로 만들어진 곳
            </p>
          </div>
          {hasLocation ? (
            <div className="flex flex-col gap-2 px-4">
              <button
                onClick={onOpenSearch}
                disabled={isEdit}
                className="bg-bg-secondary border-border-secondary text-text-primary flex h-12 w-full items-center rounded-3xl border px-4 text-left text-base"
              >
                {location}
              </button>
              {/* 폭을 화면 비율로 고정하면 좁은 폰에서 문구·버튼이 세로로 꺾여 내용 폭에 맞춘다 */}
              <div className="flex w-fit items-center gap-2 rounded-2xl bg-green-50 py-1.5 pr-1.5 pl-3.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      category === '유명명소' ? 'bg-green-400' : 'bg-yellow-500'
                    )}
                  />
                  <span
                    className={cn(
                      'text-sm whitespace-nowrap',
                      category === '유명명소' ? 'text-green-400' : 'text-yellow-500'
                    )}
                  >
                    {category === '유명명소' ? '유명명소로' : '동네스팟으로'} 인식
                  </span>
                </div>
                {!isEdit && (
                  <Button
                    onClick={onToggleCategoryPicker}
                    size="sm"
                    variant="outlined"
                    color="default"
                    className="bg-bg-primary text-text-secondary shrink-0 px-4 py-2 text-sm font-medium whitespace-nowrap"
                  >
                    변경
                  </Button>
                )}
              </div>
              {showCategoryPicker && (
                <div className="border-border-primary flex flex-col gap-2 rounded-2xl border p-3">
                  <p className="text-sm font-medium">분류</p>
                  <div className="flex gap-2">
                    {(['유명명소', '동네스팟'] as Category[]).map((c) => (
                      <button
                        key={c}
                        onClick={() => onSelectCategory(c)}
                        className={cn(
                          'flex-1 rounded-3xl border py-2.5 text-sm font-medium transition-colors',
                          category === c
                            ? 'border-brand-secondary bg-brand-secondary/10 text-brand-secondary'
                            : 'border-border-secondary text-text-secondary'
                        )}
                      >
                        {c === '유명명소' ? '유명 명소' : '동네 스팟'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <SearchInput
              query={location}
              hasQuery={hasLocation}
              setQuery={onLocationChange}
              placeholder="주소 또는 장소명 검색"
              onFocus={onOpenSearch}
            />
          )}
        </div>

        {/* 촬영일자 */}
        <div className="flex flex-col gap-2 px-4">
          <p className="text-sm font-medium">
            촬영일자 <span className="text-brand-primary">*</span>
          </p>
          <DateSelect value={date} onChange={onDateChange} />
        </div>
      </div>

      <div className="p-4 pb-8">
        <Button variant="filled" color="primary" size="lg" disabled={!isValid} onClick={onNext}>
          다음
        </Button>
      </div>

      <LazyDrawer />
    </div>
  )
}
