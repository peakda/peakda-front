import { beforeEach, describe, expect, it } from 'vitest'
import { useDrawerStore } from './useDrawerStore'
import type { NearbyListItem } from '@/types/types'

const item = (spotId: number): NearbyListItem => ({
  type: 'list',
  typeLabel: '명소',
  title: `명소 ${spotId}`,
  location: '',
  description: '',
  badges: [],
  isFavorite: false,
  images: [],
  spotId,
})

describe("'이 근처 N곳' 목록", () => {
  beforeEach(() => useDrawerStore.setState(useDrawerStore.getInitialState(), true))

  it('찜 시트를 닫으면 바뀐 찜 상태로 목록에 돌아온다', () => {
    const store = useDrawerStore.getState()
    store.openNearbyDrawer([item(1), item(2)])
    store.openSaveSpotDrawer({ spotId: 2, name: '명소 2', location: '' })
    store.updatePinFavorite(2, true, true)
    store.closeDrawer()

    const { isOpen, type, nearbyListData } = useDrawerStore.getState()
    expect({ isOpen, type }).toEqual({ isOpen: true, type: 'pin' })
    expect(nearbyListData?.map(({ isFavorite }) => isFavorite)).toEqual([false, true])
  })

  it('핀 하나를 열거나 닫으면 남지 않는다', () => {
    const store = useDrawerStore.getState()
    store.openNearbyDrawer([item(1)])
    store.openPinDrawer([item(2)])
    expect(useDrawerStore.getState().nearbyListData).toBeNull()

    store.openNearbyDrawer([item(1)])
    store.closeDrawer()
    expect(useDrawerStore.getState().nearbyListData).toBeNull()
  })
})
