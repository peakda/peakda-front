import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FestivalDetailPage, { generateMetadata } from '@/app/festivals/[id]/page'
import { festivalDetailApi } from '@/api/facades/festival'
import { ApiError } from '@/lib/utils/apiError'
import { sunrise, tree } from '@/test/fixtures/landmark'

vi.mock('@/api/facades/festival', () => ({ festivalDetailApi: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))
vi.mock('@/app/festivals/[id]/_components/FestivalDetailClient', () => ({
  FestivalDetailClient: () => <p>일반 축제 상세</p>,
}))
vi.mock('@/app/festivals/[id]/_components/LandmarkDetailClient', () => ({
  LandmarkDetailClient: () => <p>명소 상세</p>,
}))

const props = (id = '20901') => ({ params: Promise.resolve({ id }) })
beforeEach(() => vi.clearAllMocks())

describe('축제·명소 서버 상세 페이지', () => {
  it('일반 축제는 기존 상세를 사용한다', async () => {
    vi.mocked(festivalDetailApi).mockResolvedValue({ ...tree, kind: 'FESTIVAL', landmark: null })
    const html = renderToStaticMarkup(await FestivalDetailPage(props()))
    expect(html).toContain('일반 축제 상세')
    expect(html).not.toContain('명소 상세')
  })
  it.each([tree, sunrise])('$kind는 명소 상세를 사용한다', async (festival) => {
    vi.mocked(festivalDetailApi).mockResolvedValue(festival)
    const html = renderToStaticMarkup(await FestivalDetailPage(props()))
    expect(html).toContain('명소 상세')
    expect(html).not.toContain('일반 축제 상세')
  })
  it('공개 중단·없는 id의 백엔드 404를 서버 notFound로 변환한다', async () => {
    vi.mocked(festivalDetailApi).mockRejectedValue(
      new ApiError(404, { code: 'FESTIVAL_NOT_FOUND' })
    )
    await expect(FestivalDetailPage(props())).rejects.toThrow('NOT_FOUND')
  })
  it('잘못된 id는 API 호출 없이 404로 처리한다', async () => {
    await expect(FestivalDetailPage(props('invalid'))).rejects.toThrow('NOT_FOUND')
    expect(festivalDetailApi).not.toHaveBeenCalled()
  })
  it('서버 오류를 404로 숨기지 않는다', async () => {
    vi.mocked(festivalDetailApi).mockRejectedValue(new ApiError(503, null))
    await expect(FestivalDetailPage(props())).rejects.toMatchObject({ response: { status: 503 } })
  })
  it('일출 메타데이터에 관람 제목과 명소 대표 사진을 사용한다', async () => {
    vi.mocked(festivalDetailApi).mockResolvedValue({
      ...sunrise,
      landmark: { ...sunrise.landmark!, photoUrls: ['https://cdn.peakda.com/sunrise.jpg'] },
    })
    const metadata = await generateMetadata(props())
    expect(metadata.title).toMatchObject({ absolute: expect.stringContaining('일출·관람 안내') })
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: 'https://cdn.peakda.com/sunrise.jpg', alt: sunrise.name }],
    })
  })
})
