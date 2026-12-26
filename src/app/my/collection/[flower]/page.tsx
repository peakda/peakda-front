import { notFound } from 'next/navigation'
import { CollectionFlowerClient } from '@/app/my/collection/[flower]/_components/CollectionFlowerClient'
import { parseCollectionFlower, parseYearParam } from '@/lib/utils/collection'

interface CollectionFlowerPageProps {
  params: Promise<{ flower: string }>
  searchParams: Promise<{ year?: string | string[] }>
}

// 꽃별 기록 (SCR-024l·m). 로그인 전용 경로다(PROTECTED_PATHS).
export default async function CollectionFlowerPage({
  params,
  searchParams,
}: CollectionFlowerPageProps) {
  const flower = parseCollectionFlower((await params).flower)
  if (!flower) notFound()
  const { year } = await searchParams
  return <CollectionFlowerClient flower={flower} year={parseYearParam(year)} />
}
