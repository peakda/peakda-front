'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useKakaoPlaces, type KakaoPlace } from '@/hooks/useKakaoPlaces'
import { usePreviewUrls } from '@/hooks/usePreviewUrls'
import { usePlants } from '@/api/facades/plant'
import { useMatchSpot, useSpotDetail } from '@/api/facades/spot'
import { useCreateSpotRecord, useUploadSpotRecordPhotos } from '@/api/facades/spot-record'
import type { CreateSpotRecordRequest } from '@/api/facades/generated/peakdaApi.schemas'
import {
  LocationStepForm,
  type Category,
  type PhotoItem,
} from '@/app/record/_components/LocationStepForm'
import { DetailsStepForm, type BloomStage } from '@/app/record/_components/DetailsStepForm'
import {
  LocationSearchView,
  type LocationSearchState,
} from '@/app/record/_components/LocationSearchView'
import { RecordCompleteView } from '@/app/record/_components/RecordCompleteView'
import { RecordSkeleton } from '@/app/record/_components/RecordSkeleton'
import { compressImages } from '@/lib/utils/image'
import { readPhotoExif } from '@/lib/utils/photoExif'
import { loadAppSettings } from '@/lib/utils/appSettings'
import { track, type RecordAction, type RecordLocationMethod } from '@/lib/analytics'
import { getApiErrorCode } from '@/lib/utils/apiError'
import { toBloomInput, type BloomInput } from '@/lib/utils/bloomInput'
import { toWinterStampPath } from '@/lib/winterApp'
import {
  EMPTY_RECORD_LINKS,
  toCreateLinkFields,
  toLinkErrorMessage,
  type RecordLinks,
} from '@/lib/utils/contentLink'

// 매칭/생성에 필요한 스팟 정보 (카카오 검색 + 스팟 매칭 결과)
// kakaoPlaceId: 스팟 상세(?spotId=)에서 넘어오면 응답에 없으므로 null 이다.
// 이 경로는 existingSpotId 가 있어 서버가 나머지 필드를 무시하므로 문제되지 않는다.
interface SelectedSpot {
  name: string
  address: string | null
  latitude: number
  longitude: number
  kakaoPlaceId: string | null
  existingSpotId: number | null
  attractionId: number | null
  bloomInput: BloomInput
}

function RecordPageContent() {
  const router = useRouter()
  // 스팟 상세 → '방문 기록 남기기' 로 들어오면 ?spotId= 로 장소를 미리 채운다.
  const spotIdParam = Number(useSearchParams().get('spotId')) || undefined
  const [step, setStep] = useState(0)
  const [location, setLocation] = useState('')
  const [selectedSpot, setSelectedSpot] = useState<SelectedSpot | null>(null)
  // 1단계 위치가 어떻게 정해졌는지. "다음"을 누를 때 record_location_select 로 보낸다.
  const locationMethodRef = useRef<RecordLocationMethod>('typed')
  const [category, setCategory] = useState<Category>('유명명소')
  const [showCategoryPicker, setShowCategoryPicker] = useState(false)
  const [photoItems, setPhotoItems] = useState<PhotoItem[]>([])
  // 고른 사진을 압축하는 동안의 장수 (그만큼 로딩 칸을 보여 준다)
  const [pendingPhotoCount, setPendingPhotoCount] = useState(0)
  const [date, setDate] = useState('')
  const [isSearchMode, setIsSearchMode] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPlace, setSelectedPlace] = useState<KakaoPlace | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedPlantIds, setSelectedPlantIds] = useState<number[]>([])
  const [selectedStatus, setSelectedStatus] = useState<BloomStage | ''>('')
  const [memo, setMemo] = useState('')
  const [links, setLinks] = useState<RecordLinks>(EMPTY_RECORD_LINKS)
  const [plantDrawerOpen, setPlantDrawerOpen] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  // 저장을 마치고 스탬프 화면을 여는 동안. 다시 게시하거나 이탈로 잡히지 않게 한다.
  const [isOpeningStamp, setIsOpeningStamp] = useState(false)

  // 등록하지 않고 나갈 때(record_abandon) 어디서 멈췄는지 남긴다.
  const lastActionRef = useRef<RecordAction>('start')
  const startedAtRef = useRef(0)
  const markAction = (action: RecordAction) => {
    lastActionRef.current = action
  }
  // 나가는 순간의 최신 상태로 보내도록 렌더마다 갈아 끼운다.
  const sendAbandonRef = useRef(() => {})
  useEffect(() => {
    sendAbandonRef.current = () => {
      if (isComplete || isOpeningStamp) return
      track(
        'record_abandon',
        {
          screen: isSearchMode ? 'location_search' : step === 1 ? 'step2' : 'step1',
          last_action: lastActionRef.current,
          photo_count: photoItems.length,
          has_location: location.trim().length > 0,
          has_date: date.trim().length > 0,
          plant_count: selectedPlantIds.length,
          has_bloom_stage: selectedStatus !== '',
          has_memo: memo.trim().length > 0,
          duration_sec: Math.round((Date.now() - startedAtRef.current) / 1000),
        },
        { beacon: true }
      )
    }
  })
  // 화면 이동(언마운트)과 탭·앱 닫힘(pagehide) 중 먼저 오는 쪽에서 한 번만 보낸다.
  // 앱을 잠깐 백그라운드로 보내는 건 이탈이 아니라 보내지 않는다.
  useEffect(() => {
    startedAtRef.current = Date.now()
    let isSent = false
    const sendOnce = () => {
      if (isSent) return
      isSent = true
      sendAbandonRef.current()
    }
    window.addEventListener('pagehide', sendOnce)
    return () => {
      window.removeEventListener('pagehide', sendOnce)
      sendOnce()
    }
  }, [])

  const {
    isReady: isPlacesReady,
    sdkStatus,
    searchStatus,
    searchedKeyword,
    results,
    search,
    retrySdk,
  } = useKakaoPlaces()
  const { createPreviewUrl, revokePreviewUrl, isUnmounted } = usePreviewUrls()
  const { data: plants } = usePlants()
  const { data: presetSpot } = useSpotDetail(spotIdParam)
  // 검색으로 고른 장소는 매칭 응답에 꽃 정보가 없어 명소 상세에서 읽는다.
  const { data: recordSpot } = useSpotDetail(selectedSpot?.existingSpotId ?? undefined)
  const matchSpot = useMatchSpot()
  const uploadPhotos = useUploadSpotRecordPhotos()
  const createRecord = useCreateSpotRecord()

  // 기록 작성 진입. 완료(record_create)는 파사드가 보내므로 둘의 비율이 작성 완료율이 된다.
  useEffect(() => {
    track('record_start', { spot_id: spotIdParam })
  }, [spotIdParam])

  // ?spotId= 로 들어온 경우 스팟이 이미 특정돼 있어 matchSpot 이 필요 없다.
  // 최초 1회만 채우고, 이후 사용자가 장소를 바꾸거나 초기화하면 덮어쓰지 않는다.
  const prefilledRef = useRef(false)
  useEffect(() => {
    if (prefilledRef.current || !presetSpot) return
    prefilledRef.current = true
    setSelectedSpot({
      name: presetSpot.name,
      address: presetSpot.address ?? null,
      latitude: presetSpot.latitude,
      longitude: presetSpot.longitude,
      kakaoPlaceId: null,
      existingSpotId: presetSpot.id,
      attractionId: presetSpot.attractionId ?? null,
      bloomInput: toBloomInput(presetSpot),
    })
    setLocation(presetSpot.name)
    locationMethodRef.current = 'from_spot'
    setCategory(presetSpot.type === 'ATTRACTION' ? '유명명소' : '동네스팟')
  }, [presetSpot])

  // 검색어 변경 시 카카오 장소 검색 (디바운스)
  // SDK 준비 전에 입력된 검색어는 결과가 비므로, 준비되면(isPlacesReady) 마지막 검색어로 다시 검색한다.
  useEffect(() => {
    if (!isSearchMode) return
    const timer = setTimeout(() => search(searchQuery), 300)
    return () => clearTimeout(timer)
  }, [searchQuery, isSearchMode, search, isPlacesReady])

  const togglePlant = (id: number) => {
    markAction('plant')
    // 고를 때만 보낸다. 해제는 세지 않는다.
    if (!selectedPlantIds.includes(id)) track('record_plant_select', { plant_id: id })
    setSelectedPlantIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    )
  }

  const hasLocation = location.trim().length > 0
  const hasSearchQuery = searchQuery.trim().length > 0
  const locationSearchState: LocationSearchState =
    sdkStatus === 'error'
      ? 'sdk-error'
      : sdkStatus !== 'ready'
        ? 'sdk-loading'
        : searchQuery.trim() !== searchedKeyword ||
            searchStatus === 'loading' ||
            searchStatus === 'idle'
          ? 'search-loading'
          : searchStatus === 'success'
            ? 'results'
            : searchStatus === 'empty'
              ? 'empty'
              : 'error'
  const isValid =
    pendingPhotoCount === 0 && hasLocation && photoItems.length > 0 && date.trim().length > 0
  const bloomInput = selectedSpot?.bloomInput ?? 'REQUIRED'
  const isSubmitting =
    matchSpot.isPending || uploadPhotos.isPending || createRecord.isPending || isOpeningStamp

  const handlePhotoAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // 갤러리에서 많이 골라도 남은 칸만큼만 처리한다(어차피 5장까지만 남는다).
    const files = Array.from(e.target.files ?? []).slice(0, 5 - photoItems.length)
    e.target.value = ''
    if (files.length === 0) return
    setPendingPhotoCount(files.length)
    if (loadAppSettings().exifEnabled) {
      try {
        const { date: photoDate } = await readPhotoExif(files[0])
        if (photoDate) setDate((previous) => previous || photoDate)
      } catch (error) {
        console.error('사진 촬영 날짜 읽기 실패', error)
      }
    }
    // 미리보기도 업로드에 쓸 파일 그대로 보여 준다(원본 수 MB 를 메모리에 들고 있지 않도록).
    let compressed: File[]
    try {
      compressed = await compressImages(files)
    } finally {
      setPendingPhotoCount(0)
    }
    if (isUnmounted()) return
    if (compressed.length < files.length) toast.error('올릴 수 없는 형식의 사진은 뺐어요')
    if (compressed.length === 0) return
    const newItems = compressed.map((file) => ({ file, previewUrl: createPreviewUrl(file) }))
    setPhotoItems((prev) => [...prev, ...newItems].slice(0, 5))
    markAction('photo_add')
    track('record_photo_add', {
      added: newItems.length,
      photo_count: Math.min(photoItems.length + newItems.length, 5),
    })
  }

  const handleRemovePhoto = (index: number) => {
    markAction('photo_remove')
    setPhotoItems((prev) => {
      revokePreviewUrl(prev[index].previewUrl)
      return prev.filter((_, i) => i !== index)
    })
  }

  // 카카오 장소 선택 → 좌표 기반 스팟 매칭 → 제안 분류로 카테고리 초기화
  const handleSelectPlace = async () => {
    if (!selectedPlace) return

    const latitude = Number(selectedPlace.y)
    const longitude = Number(selectedPlace.x)
    const address = selectedPlace.road_address_name || selectedPlace.address_name || null

    try {
      const matchRes = await matchSpot.mutateAsync({
        data: {
          latitude,
          longitude,
          name: selectedPlace.place_name,
          address,
          kakaoPlaceId: selectedPlace.id,
        },
      })
      const matchData = matchRes.data.data
      const suggestedType = matchData?.suggestedType ?? 'LOCAL'

      setSelectedSpot({
        name: selectedPlace.place_name,
        address,
        latitude,
        longitude,
        kakaoPlaceId: selectedPlace.id,
        existingSpotId: matchData?.spot?.id ?? null,
        attractionId: matchData?.spot?.attractionId ?? null,
        bloomInput: toBloomInput(matchData?.spot),
      })
      setLocation(selectedPlace.place_name)
      locationMethodRef.current = 'search'
      markAction('place_select')
      track('record_place_select', {})
      setCategory(suggestedType === 'ATTRACTION' ? '유명명소' : '동네스팟')
    } catch (err) {
      console.error(err)
      toast.error('장소 정보를 불러오지 못했어요')
      return
    }

    setShowCategoryPicker(false)
    setIsSearchMode(false)
    setSearchQuery('')
    setSelectedPlace(null)
  }

  // 사진 업로드 → photoKeys 확보 → PUBLISHED 기록 생성
  const handlePublish = async () => {
    // 누른 순간 보낸다. record_create(성공)와의 차이가 업로드·저장 실패다.
    markAction('submit')
    track('record_submit_click', {
      photo_count: photoItems.length,
      plant_count: bloomInput === 'NONE' ? 0 : selectedPlantIds.length,
    })
    if (!selectedSpot || (bloomInput === 'REQUIRED' && selectedStatus === '')) return

    // 매칭 실패로 attractionId 를 못 받은 상태에서 사용자가 유명 명소로 수동 전환하면
    // ATTRACTION 타입인데 attractionId 가 없는 조합이 되어 서버가 거부한다.
    if (category === '유명명소' && !selectedSpot.existingSpotId && !selectedSpot.attractionId) {
      toast.error('유명 명소로 등록된 위치가 아니에요. 동네 스팟으로 저장해주세요.')
      return
    }

    try {
      // 서버가 한 요청에 1~5장을 받는다. 장당 한 번씩 보내면 모바일 네트워크에서
      // 실패 지점이 장수만큼 늘어나므로 한 번에 올린다(업로드 순서 = 응답 순서).
      const res = await uploadPhotos.mutateAsync({
        data: { images: photoItems.map((item) => item.file) },
      })
      const photoKeys = (res.data.data?.photos ?? []).map((photo) => photo.objectKey)
      // 한 장이라도 키를 못 받으면 사진이 빠진 채 기록이 생성되므로 전체를 중단한다.
      if (photoKeys.length !== photoItems.length) {
        throw new Error('사진 업로드 응답의 개수가 요청과 다릅니다')
      }

      const payload: CreateSpotRecordRequest = {
        spotInput: {
          existingSpotId: selectedSpot.existingSpotId,
          type: category === '유명명소' ? 'ATTRACTION' : 'LOCAL',
          attractionId: selectedSpot.attractionId,
          name: selectedSpot.name,
          address: selectedSpot.address,
          latitude: selectedSpot.latitude,
          longitude: selectedSpot.longitude,
          kakaoPlaceId: selectedSpot.kakaoPlaceId,
        },
        visitedDate: date ? date.replaceAll('.', '-') : null,
        // 다른 명소에서 고른 뒤 장소를 바꿨을 수 있어, 묻지 않는 명소면 남은 값을 보내지 않는다.
        bloomStage: bloomInput === 'NONE' || selectedStatus === '' ? null : selectedStatus,
        memo: memo.trim() || null,
        ...toCreateLinkFields(links),
        plantIds: bloomInput === 'NONE' ? [] : selectedPlantIds,
        photoKeys,
        status: 'PUBLISHED',
      }

      const created = await createRecord.mutateAsync({ data: payload })
      const stampPath = toWinterStampPath(created.data.data?.completedMissions)
      if (stampPath) {
        setIsOpeningStamp(true)
        // 별도 앱이라 전체 로드로 간다. replace 라서 뒤로 가도 이미 올린 작성 화면이 다시 나오지 않는다.
        window.location.replace(stampPath)
        return
      }
      setIsComplete(true)
    } catch (err) {
      console.error(err)
      toast.error(toLinkErrorMessage(getApiErrorCode(err)) ?? '기록 저장에 실패했어요')
    }
  }

  // 완료 화면 → "계속 기록하기": 입력값을 모두 초기화하고 Step1로 복귀
  const handleRecordAgain = () => {
    photoItems.forEach((item) => revokePreviewUrl(item.previewUrl))
    setStep(0)
    setLocation('')
    setSelectedSpot(null)
    setCategory('유명명소')
    setShowCategoryPicker(false)
    setPhotoItems([])
    setDate('')
    setIsSearchMode(false)
    setSearchQuery('')
    setSelectedPlace(null)
    setSelectedPlantIds([])
    setSelectedStatus('')
    setMemo('')
    setLinks(EMPTY_RECORD_LINKS)
    setPlantDrawerOpen(false)
    setIsComplete(false)
    // 새 기록을 시작한 것으로 보고 이탈 기준을 처음부터 다시 잡는다.
    lastActionRef.current = 'start'
    startedAtRef.current = Date.now()
  }

  if (isComplete) {
    return (
      <RecordCompleteView
        onGoToMap={() =>
          router.push(
            selectedSpot
              ? `/map?lat=${selectedSpot.latitude}&lng=${selectedSpot.longitude}`
              : '/map'
          )
        }
        onRecordAgain={handleRecordAgain}
        onExit={() => router.back()}
      />
    )
  }

  if (step === 1) {
    return (
      <DetailsStepForm
        plants={plants ?? undefined}
        spot={recordSpot}
        bloomInput={bloomInput}
        selectedPlantIds={selectedPlantIds}
        onTogglePlant={togglePlant}
        selectedStatus={selectedStatus}
        onSelectStatus={(value) => {
          markAction('bloom_stage')
          setSelectedStatus(value)
        }}
        memo={memo}
        onMemoChange={(value) => {
          markAction('memo')
          setMemo(value)
        }}
        links={links}
        onLinksChange={setLinks}
        isSubmitting={isSubmitting}
        onPublish={handlePublish}
        plantDrawerOpen={plantDrawerOpen}
        onPlantDrawerOpenChange={setPlantDrawerOpen}
        onBack={() => {
          markAction('back_to_step1')
          setStep(0)
        }}
      />
    )
  }

  if (isSearchMode) {
    return (
      <LocationSearchView
        searchQuery={searchQuery}
        hasSearchQuery={hasSearchQuery}
        onSearchQueryChange={(value) => {
          setSearchQuery(value)
          setSelectedPlace(null)
        }}
        results={results}
        searchState={locationSearchState}
        onRetry={() => {
          if (sdkStatus === 'error') retrySdk()
          else search(searchQuery)
        }}
        selectedPlace={selectedPlace}
        onSelectPlace={setSelectedPlace}
        onConfirm={handleSelectPlace}
        isConfirming={matchSpot.isPending}
        onClose={() => {
          markAction('location_search_close')
          setIsSearchMode(false)
        }}
      />
    )
  }

  return (
    <LocationStepForm
      location={location}
      category={category}
      showCategoryPicker={showCategoryPicker}
      onToggleCategoryPicker={() => setShowCategoryPicker((v) => !v)}
      onSelectCategory={(value) => {
        markAction('category')
        setCategory(value)
      }}
      onOpenSearch={() => {
        markAction('location_search_open')
        track('record_location_search_open', {})
        setIsSearchMode(true)
      }}
      onLocationChange={(value) => {
        locationMethodRef.current = 'typed'
        markAction('location_type')
        setLocation(value)
      }}
      photoItems={photoItems}
      pendingPhotoCount={pendingPhotoCount}
      onOpenPhotoPicker={() => markAction('photo_picker_open')}
      onPhotoAdd={handlePhotoAdd}
      onRemovePhoto={handleRemovePhoto}
      fileInputRef={fileInputRef}
      date={date}
      onDateChange={(value) => {
        markAction('date')
        setDate(value)
      }}
      isValid={isValid}
      onNext={() => {
        markAction('step1_next')
        track('record_location_select', {
          method: locationMethodRef.current,
          photo_count: photoItems.length,
        })
        setStep(1)
      }}
    />
  )
}

// useSearchParams 는 App Router 에서 Suspense 경계가 필요하다.
export default function RecordPage() {
  return (
    <Suspense fallback={<RecordSkeleton />}>
      <RecordPageContent />
    </Suspense>
  )
}
