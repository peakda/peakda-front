import type { Metadata } from 'next'
import { createPageMetadata } from '@/lib/utils/pageMetadata'
import { StoriesClient } from './_components/StoriesClient'

export const metadata: Metadata = createPageMetadata({
  title: '계절 이야기',
  description: '계절마다 알고 가면 더 좋은 이야기와 명소를 피크다에서 둘러보세요.',
  path: '/explore/stories',
})

export default function StoriesPage() {
  return <StoriesClient />
}
