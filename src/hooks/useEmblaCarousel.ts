'use client'
import useEmblaCarousel from 'embla-carousel-react'
import { useCallback, useEffect, useState } from 'react'

interface UseCarouselOptions {
  active?: boolean
  loop?: boolean
  align?: 'start' | 'center' | 'end'
  skipSnaps?: boolean
  dragFree?: boolean
  // 'auto' 면 화면에 보이는 장 수만큼 한 번에 넘긴다(랜딩 캐러셀: 태블릿 2장·데스크톱 3장씩).
  slidesToScroll?: number | 'auto'
  // 처음 보여 줄 장. 만들어질 때 한 번만 쓴다. Embla 의 startIndex 로 넘기면 active 를 껐다 켤 때마다 이 장으로 되돌아간다.
  initialIndex?: number
}

export const useCarousel = (options: UseCarouselOptions = {}, initialCount = 0) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    active: options.active ?? true,
    loop: options.loop ?? false,
    align: options.align ?? 'start',
    skipSnaps: options.skipSnaps ?? false,
    dragFree: options.dragFree ?? false,
    slidesToScroll: options.slidesToScroll ?? 1,
  })

  const [initialIndex] = useState(options.initialIndex ?? 0)
  const [selectedIndex, setSelectedIndex] = useState(initialIndex)
  const [scrollSnaps, setScrollSnaps] = useState<number[]>(Array.from({ length: initialCount }))
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi])
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi])
  const scrollTo = useCallback((index: number) => emblaApi?.scrollTo(index), [emblaApi])

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    // 슬라이드 수가 바뀌면(reInit) 도트 개수도 같이 갱신돼야 한다.
    setScrollSnaps(emblaApi.scrollSnapList())
    setSelectedIndex(emblaApi.selectedScrollSnap())
    setCanScrollPrev(emblaApi.canScrollPrev())
    setCanScrollNext(emblaApi.canScrollNext())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    if (initialIndex > 0) emblaApi.scrollTo(initialIndex, true)
    setScrollSnaps(emblaApi.scrollSnapList())
    onSelect()
    emblaApi.on('select', onSelect)
    emblaApi.on('reInit', onSelect)
    return () => {
      emblaApi.off('select', onSelect)
      emblaApi.off('reInit', onSelect)
    }
  }, [emblaApi, onSelect, initialIndex])

  return {
    emblaRef,
    emblaApi,
    selectedIndex,
    scrollSnaps,
    canScrollPrev,
    canScrollNext,
    scrollPrev,
    scrollNext,
    scrollTo,
  }
}
