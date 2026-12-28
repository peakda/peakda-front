import { notFound } from 'next/navigation'
import { CollectionFlowerClient } from '@/app/my/collection/[flower]/_components/CollectionFlowerClient'
import { parseCollectionFlower, parseYearParam } from '@/lib/utils/collection'

interface UserCollectionFlowerPageProps {
  params: Promise<{ id: string; flower: string }>
  searchParams: Promise<{ year?: string | string[] }>
}

// 타인 꽃별 기록 (SCR-024o). 타인 프로필 도감(SCR-024h)의 수집 칸에서 들어온다. 로그인 전용 경로다(/users).
export default async function UserCollectionFlowerPage({
  params,
  searchParams,
}: UserCollectionFlowerPageProps) {
  const { id, flower: slug } = await params
  const ownerId = Number(id)
  const flower = parseCollectionFlower(slug)
  if (!flower || !Number.isInteger(ownerId) || ownerId <= 0) notFound()
  const { year } = await searchParams
  return <CollectionFlowerClient flower={flower} year={parseYearParam(year)} ownerId={ownerId} />
}
