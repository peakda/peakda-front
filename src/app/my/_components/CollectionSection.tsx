'use client'

import { ProtectedLink } from '@/components/auth/ProtectedLink'
import { ChevronRight } from 'lucide-react'
import { CollectionGrid } from '@/app/my/_components/CollectionGrid'
import { useCollectionFlowers, useUserCollection } from '@/api/facades/collection'
import type { CollectionItem } from '@/api/facades/collection'
import { collectionFlowerHref, currentKoreaYear } from '@/lib/utils/collection'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils/cn'

interface CollectionSectionProps {
  // 도감 주인. 비로그인 My 처럼 아직 모르면 19칸을 회색으로 보여준다.
  userId: number | undefined
  // 내 도감이면 제목 줄·칸이 계절 도감 화면으로 이어진다.
  // 남의 프로필(SCR-024h)에서는 수집 칸만 그 사람의 꽃별 기록(SCR-024o)으로 가고, 미수집 칸은 동작 없다.
  isMine?: boolean
}

const TITLE = 'text-base leading-normal font-semibold tracking-[-0.005em] text-gray-950'
const COUNT = 'text-[13px] leading-[1.4] font-semibold tracking-[0.01em] text-gray-700'

const mineHref = (item: CollectionItem) => collectionFlowerHref(item.flower)

// 올해 계절 도감 카드 (SCR-024·024h). '관심 식물' 자리를 대체한다.
// 비로그인이 제목 줄·칸을 누르면 LoginGuard 가 로그인 시트로 막는다(/my/collection 은 로그인 전용 경로).
export function CollectionSection({ userId, isMine = false }: CollectionSectionProps) {
  const { data } = useUserCollection(userId)
  // 수집 현황을 받기 전·비로그인일 때 칸 자리를 채울 19종 목록(비로그인 호출 가능).
  const { data: flowers } = useCollectionFlowers()
  const items: CollectionItem[] =
    data?.items ?? (flowers ?? []).map((flower) => ({ ...flower, collected: false }))

  const year = data?.year ?? currentKoreaYear()
  const collectedCount = data?.collectedCount ?? 0
  const title = `${year} 계절 도감`
  // 19종 목록도 못 받았으면(오프라인 등) '0 / 0' 대신 숫자를 비운다.
  const total = data?.totalCount ?? items.length
  const count = total > 0 ? `${collectedCount} / ${total}` : ''
  const othersHref = (item: CollectionItem) =>
    item.collected && userId ? collectionFlowerHref(item.flower, year, userId) : undefined

  return (
    <section className="mt-5 flex flex-col gap-2 px-4">
      {isMine ? (
        // 제목(올해) → 올해 도감(SCR-024j) · 개수 '6 / 19 >'(전체 보기) → 연도 목록(SCR-024n)
        <div className="flex h-6 items-center justify-between">
          <ProtectedLink
            href="/my/collection"
            onClick={() => track('dogam_card_click', { year, collected_count: collectedCount })}
          >
            <h2 className={TITLE}>{title}</h2>
          </ProtectedLink>
          <ProtectedLink
            href="/my/collection/years"
            aria-label="계절 도감 전체 보기"
            className={cn('flex items-center gap-0.5', COUNT)}
          >
            {count}
            <ChevronRight className="size-4" aria-hidden />
          </ProtectedLink>
        </div>
      ) : (
        <div className="flex h-6 items-center justify-between">
          <h2 className={TITLE}>{title}</h2>
          <span className={COUNT}>{count}</span>
        </div>
      )}
      <div className="min-h-89">
        <CollectionGrid
          items={items}
          hrefFor={isMine ? mineHref : othersHref}
          onItemClick={
            isMine
              ? (item) =>
                  track('dogam_item_click', {
                    plant: item.flower,
                    year,
                    collected: item.collected,
                    source: 'my',
                  })
              : undefined
          }
          onAnyItemClick={
            !isMine && userId
              ? (item) =>
                  track('profile_dogam_item_click', {
                    owner_id: userId,
                    plant: item.flower,
                    collected: item.collected,
                  })
              : undefined
          }
        />
      </div>
      {!isMine && (
        <p className="text-xs leading-[1.4] tracking-[-0.02em] text-gray-500">
          기록을 남긴 꽃이 채워져요.
        </p>
      )}
    </section>
  )
}
