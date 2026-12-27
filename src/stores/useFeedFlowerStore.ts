import { create } from 'zustand'
import type { CollectionFlower } from '@/api/facades/collection'
import { findFeedFlower } from '@/constants/flower'
import { readStorage, removeStorage, writeStorage } from '@/lib/utils/storage'

// 피드 꽃 필터 (SCR-023c·d). 선택은 앱을 다시 켜도 유지한다 — 서버에 저장하지 않고 기기에만 둔다.
const STORAGE_KEY = 'peakda:feed-flower'

interface FeedFlowerState {
  flower: CollectionFlower | null
  // 저장돼 있던 선택을 되살린 것인지. 시즌이 끝난 꽃은 이때만 '전체'로 되돌린다.
  // 방금 직접 고른 꽃은 시즌이 끝났어도 그대로 보여준다(사용자 결정 2026-12-07).
  isRestored: boolean
  hasRestored: boolean
  // 서버 HTML 은 '전체' 기준이라 저장값은 하이드레이션 뒤(마운트 effect)에 읽는다. 세션에 한 번만 동작한다.
  restore: () => void
  select: (flower: CollectionFlower) => void
  clear: () => void
}

export const useFeedFlowerStore = create<FeedFlowerState>((set, get) => ({
  flower: null,
  isRestored: false,
  hasRestored: false,
  restore: () => {
    if (get().hasRestored) return
    const stored = findFeedFlower(readStorage(STORAGE_KEY))?.value
    set({ hasRestored: true, ...(stored ? { flower: stored, isRestored: true } : {}) })
  },
  select: (flower) => {
    writeStorage(STORAGE_KEY, flower)
    set({ flower, isRestored: false, hasRestored: true })
  },
  clear: () => {
    removeStorage(STORAGE_KEY)
    set({ flower: null, isRestored: false })
  },
}))
