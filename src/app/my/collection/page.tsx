import { CollectionClient } from '@/app/my/collection/_components/CollectionClient'
import { parseYearParam } from '@/lib/utils/collection'

interface CollectionPageProps {
  searchParams: Promise<{ year?: string | string[] }>
}

// 계절 도감 (SCR-024j·k). 로그인 전용 경로다(PROTECTED_PATHS).
export default async function CollectionPage({ searchParams }: CollectionPageProps) {
  const { year } = await searchParams
  return <CollectionClient year={parseYearParam(year)} />
}
