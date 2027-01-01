import { act } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as mutator from '@/api/mutator'
import { ApiError } from '@/lib/utils/apiError'
import { LandmarkTiming } from '@/app/festivals/[id]/_components/LandmarkTiming'
import { sunrise, sunriseTiming, tree, treeTiming } from '@/test/fixtures/landmark'
import type {
  FestivalDetailResponse,
  LandmarkTimingResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

let root: Root
let container: HTMLDivElement
let client: QueryClient
const ok = (data: LandmarkTimingResponse) => ({
  data: { status: 200, code: 'SUCCESS', message: 'OK', data },
  status: 200,
})
const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
}

async function render(festival: FestivalDetailResponse) {
  await act(async () =>
    root.render(
      <QueryClientProvider client={client}>
        <LandmarkTiming key={festival.festivalId} festival={festival} renderedAt={Date.now()} />
      </QueryClientProvider>
    )
  )
  await flush()
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-25T03:00:00Z'))
  container = document.createElement('div')
  root = createRoot(container)
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
})
afterEach(async () => {
  await act(async () => root.unmount())
  client.clear()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('명소 타이밍 화면과 API 연결', () => {
  it('date 없이 처음 조회하고 응답 날짜를 선택하며 KST 일출·여명과 예외를 표시한다', async () => {
    const spy = vi.spyOn(mutator, 'customInstance').mockResolvedValue(ok(sunriseTiming))
    await render(sunrise)
    expect(spy).toHaveBeenCalledWith(
      `/api/festivals/${sunrise.festivalId}/timing`,
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
    expect(container.querySelector('input')?.value).toBe('2027-01-01')
    expect(container.textContent).toContain('07:36')
    expect(container.textContent).toContain('07:09')
    expect(container.textContent).toContain('맑음')
    expect(container.textContent).toContain('사전 신청')
    expect(container.textContent).toContain('광치기해변')
    expect(container.textContent).toContain('매월 첫 월요일 휴무')
  })

  it('새 날짜 응답 전에는 이전 날짜 시각을 숨기고 응답 후 휴무와 예보 준비 상태를 표시한다', async () => {
    let resolveNext!: (value: ReturnType<typeof ok>) => void
    const spy = vi
      .spyOn(mutator, 'customInstance')
      .mockResolvedValueOnce(ok({ ...sunriseTiming, date: '2026-12-26' }))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveNext = resolve
          })
      )
    await render(sunrise)
    const chips = Array.from(container.querySelectorAll('button'))
    expect(chips.map((chip) => [chip.textContent, chip.ariaPressed])).toEqual([
      ['내일 12.26(토)', 'true'],
      ['새해 1.1(금)', 'false'],
    ])
    expect(container.textContent).toContain('12.26(토) 해 뜨는 시각')
    await act(async () => chips[1].click())
    expect(chips[1].ariaPressed).toBe('true')
    expect(spy.mock.calls[1][0]).toBe('/api/festivals/20886/timing?date=2027-01-01')
    expect(container.textContent).not.toContain('07:36')
    expect(container.textContent).toContain('불러오고')
    await act(async () =>
      resolveNext(
        ok({
          ...sunriseTiming,
          date: '2027-01-01',
          closed: true,
          sunrise: { dawnSky: null, dawnSkyAvailableFrom: null },
        })
      )
    )
    await flush()
    expect(container.textContent).toContain('휴무예요')
    expect(container.textContent).toContain('예보 준비 중')
    // 시각을 모르는 줄은 숨긴다.
    expect(container.textContent).not.toContain('해 뜨는 시각')
    expect(container.textContent).not.toContain('시각 미확인')
  })

  it('달력에서 고른 날짜로 일출 카드를 바꾸고 날짜 칩 선택을 푼다', async () => {
    const spy = vi
      .spyOn(mutator, 'customInstance')
      .mockResolvedValueOnce(ok({ ...sunriseTiming, date: '2026-12-26' }))
      .mockResolvedValue(
        ok({
          ...sunriseTiming,
          date: '2027-02-03',
          sunrise: {
            sunriseAt: '2027-02-02T22:28:00Z',
            civilDawnAt: '2027-02-02T22:02:00Z',
            dawnSky: null,
            dawnSkyAvailableFrom: '2027-01-24',
          },
        })
      )
    await render(sunrise)
    const input = container.querySelector('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        '2027-02-03'
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await flush()
    expect(spy.mock.calls[1][0]).toBe('/api/festivals/20886/timing?date=2027-02-03')
    expect(container.textContent).toContain('2.3(수) 해 뜨는 시각07:28')
    expect(container.textContent).toContain('새벽 하늘 예보01.24부터 확인')
    expect(container.textContent).toContain('하늘은 07:02부터 밝아져요')
    expect(container.querySelector('button[aria-pressed="true"]')).toBeNull()
  })

  it('트리 기본 날짜가 전시 전이면 시작일로 다시 조회한다', async () => {
    const spy = vi
      .spyOn(mutator, 'customInstance')
      .mockResolvedValueOnce(ok(treeTiming))
      .mockResolvedValue(ok({ ...treeTiming, date: '2027-01-01' }))
    await render({ ...tree, startsOn: '2027-01-01' })
    await flush()
    expect(spy.mock.calls.map(([url]) => url)).toEqual([
      '/api/festivals/20901/timing',
      '/api/festivals/20901/timing?date=2027-01-01',
    ])
    expect(container.querySelector('input')?.value).toBe('2027-01-01')
    expect(container.querySelector('input')?.min).toBe('2027-01-01')
    expect(container.querySelector('input')?.max).toBe('2027-01-31')
    expect(container.textContent).not.toContain('2026.12.31')
  })

  it('종료한 트리에는 타이밍을 요청하거나 날짜 선택을 제공하지 않는다', async () => {
    const spy = vi.spyOn(mutator, 'customInstance')
    await render({ ...tree, endsOn: '2026-12-24' })
    expect(spy).not.toHaveBeenCalled()
    expect(container.querySelector('input')).toBeNull()
    expect(container.textContent).toContain('선택할 수 있는 전시 날짜가 없어요')
  })

  it.each([
    ['전시 중인 트리', '2027-01-31', '2026-12-26'],
    ['그 사이 끝난 트리', '2026-12-25', undefined],
  ])('전날 만든 HTML 도 어긋남 없이 하이드레이션한다: %s', async (_, endsOn, min) => {
    vi.spyOn(mutator, 'customInstance').mockResolvedValue(ok(treeTiming))
    const app = (
      <QueryClientProvider client={client}>
        <LandmarkTiming festival={{ ...tree, endsOn }} renderedAt={Date.now()} />
      </QueryClientProvider>
    )
    container.innerHTML = renderToString(app)
    const section = container.firstElementChild
    expect(container.querySelector('input')?.min).toBe('2026-12-25')

    vi.setSystemTime(new Date('2026-12-26T03:00:00Z'))
    const onRecoverableError = vi.fn()
    await act(async () => {
      root = hydrateRoot(container, app, { onRecoverableError })
    })
    await flush()
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.firstElementChild).toBe(section)
    expect(container.querySelector('input')?.min).toBe(min)
  })

  it('다음 날 소등과 예보 공개 예정일을 구분해 표시한다', async () => {
    vi.spyOn(mutator, 'customInstance')
      .mockResolvedValueOnce(ok(treeTiming))
      .mockResolvedValueOnce(
        ok({ ...sunriseTiming, sunrise: { dawnSky: null, dawnSkyAvailableFrom: '2026-12-25' } })
      )
    await render(tree)
    expect(container.textContent).toContain('다음 날 02:00')
    await render(sunrise)
    expect(container.textContent).toContain('12.25부터 확인')
  })

  it('404는 다시 요청하지 않고 공개 중단 안내를 표시한다', async () => {
    const spy = vi
      .spyOn(mutator, 'customInstance')
      .mockRejectedValue(new ApiError(404, { code: 'LANDMARK_NOT_FOUND' }))
    await render(sunrise)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain('공개 중단되었거나 찾을 수 없는 명소')
    expect(container.textContent).not.toContain('다시 시도')
  })

  it('400 날짜 오류는 재시도 버튼으로 다시 조회할 수 있다', async () => {
    const spy = vi
      .spyOn(mutator, 'customInstance')
      .mockRejectedValueOnce(new ApiError(400, { code: 'INVALID_REQUEST' }))
      .mockResolvedValueOnce(ok(sunriseTiming))
    await render(sunrise)
    expect(spy).toHaveBeenCalledTimes(1)
    await act(async () => container.querySelector('button')!.click())
    await flush()
    expect(container.textContent).toContain('07:36')
  })
})
