import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { LandmarkDetailClient } from '@/app/festivals/[id]/_components/LandmarkDetailClient'
import { landmark, sunrise, tree } from '@/test/fixtures/landmark'
import type { FestivalDetailResponse } from '@/api/facades/generated/peakdaApi.schemas'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

function text(festival: FestivalDetailResponse) {
  const client = new QueryClient()
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <LandmarkDetailClient festival={festival} renderedAt={Date.now()} />
    </QueryClientProvider>
  )
  client.clear()
  const container = document.createElement('div')
  container.innerHTML = html
  return container
}

describe('명소 상세 본문', () => {
  it('트리 장소·이용 조건·주차·휴무·연결 행사·출처를 SSR 본문에 담는다', () => {
    const body = text(tree)
    for (const value of [
      '트리 명소',
      '카페',
      '주문 후 이용',
      '공용주차장',
      '무료',
      '화요일',
      '성산일출축제',
      '2026.12.15 확인',
    ]) {
      expect(body.textContent).toContain(value)
    }
    expect(body.querySelector('a[href="/festivals/3021"]')).not.toBeNull()
    expect(body.querySelector('a[href="https://www.visitjeju.net/"]')).not.toBeNull()
  })

  it('사진이 있을 때만 사진 출처를 표시한다', () => {
    const photoUrls = ['https://cdn.peakda.com/tree.jpg']
    const withPhoto = text({ ...tree, landmark: { ...landmark, photoUrls } })
    expect(withPhoto.textContent).toContain('ⓒ 비짓제주')
    expect(text(tree).textContent).not.toContain('ⓒ 비짓제주')
    expect(text(tree).querySelector('img[src*="explore.png"]')).toBeNull()
  })

  it('점등 시각을 모르면 관람 정보에서 점등 줄을 숨긴다', () => {
    const body = text({
      ...tree,
      landmark: {
        ...landmark,
        lightingStatus: 'UNCONFIRMED',
        lightsOnAt: null,
        lightsOffAt: null,
        lightingNote: null,
      },
    })
    const labels = Array.from(body.querySelectorAll('dt')).map((dt) => dt.textContent)
    expect(labels).not.toContain('점등')
    expect(labels).not.toContain('점등 시간')
    expect(body.textContent).not.toContain('미확인')
  })

  it('무료 입장은 요금 원문이 없어도 표시하며 미확정 트리에 종료 상태가 없다', () => {
    const body = text({
      ...tree,
      endsOn: null,
      phase: null,
      durationDays: null,
      endsInDays: null,
      landmark: { ...landmark, freeAdmission: true, endDateStatus: 'UNDECIDED' },
    })
    expect(body.textContent).toContain('요금무료')
    expect(body.textContent).toContain('12.1 공개')
    expect(body.textContent).toContain('전시 종료일은 공식 안내에서 확인해 주세요')
    expect(body.textContent).not.toContain('전시 상태')
    expect(body.textContent).not.toContain('종료 D-')
    expect(body.textContent).not.toContain('오늘 마지막')
    expect(body.textContent).not.toContain('진행중')
  })

  it('일출 상세에는 새벽 입장과 일출 타이밍을 표시하고 전시 기간은 없다', () => {
    const body = text(sunrise)
    expect(body.textContent).toContain('해 뜨기 전 입장 가능')
    expect(body.textContent).toContain('일출 타이밍')
    expect(body.textContent).not.toContain('전시 기간')
    expect(body.textContent).not.toContain('종료 D-')
  })

  it('사진 아래에 시각·기간을 먼저, 그다음 소개와 핵심 정보를 둔다', () => {
    const editorial = { hook: '소개 문장', highlights: [] }
    const order = (body: HTMLElement, titles: string[]) =>
      titles.map((title) => body.textContent!.indexOf(title))
    for (const positions of [
      order(text({ ...sunrise, editorial }), ['일출 타이밍', '소개 문장', '핵심 정보']),
      order(text({ ...tree, editorial }), ['관람 안내', '소개 문장', '핵심 정보', '점등 타이밍']),
    ]) {
      expect(positions).not.toContain(-1)
      expect(positions).toEqual([...positions].sort((a, b) => a - b))
    }
  })

  it('landmark·editorial·사진·좌표가 없어도 이름·관람 지점·지도 버튼을 제공한다', () => {
    const body = text({
      ...sunrise,
      landmark: null,
      editorial: null,
      latitude: null,
      longitude: null,
    })
    expect(body.textContent).toContain(sunrise.name)
    expect(body.textContent).toContain(sunrise.venue)
    expect(body.textContent).toContain('지도에서 보기')
    expect(body.textContent).toContain('입장 여부 미확인')
  })
})
