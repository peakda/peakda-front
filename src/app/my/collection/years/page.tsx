import { CollectionYearsClient } from '@/app/my/collection/years/_components/CollectionYearsClient'

// 계절 도감 연도 목록 (SCR-024n). My 도감 카드의 '전체 보기'로 들어온다. 로그인 전용 경로다(PROTECTED_PATHS).
export default function CollectionYearsPage() {
  return <CollectionYearsClient />
}
