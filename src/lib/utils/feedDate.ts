// 피드 v8(SCR-023) 카드의 날짜 표기. 둘 다 지금 시각에 따라 바뀌므로 화면에서는 TimeAgoText 로 감싼다.

const pad2 = (n: number) => String(n).padStart(2, '0')

// 'YYYY-MM-DD' 또는 ISO 일시 → 그 날짜의 로컬 자정. 날짜만 온 값을 new Date() 에 넣으면 UTC 자정이 돼
// 한국 시간 기준 날짜가 하루 밀릴 수 있어 직접 쪼갠다.
function toLocalDay(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const date = new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

// 작성 시간 (사용자 결정 2026-12-06). 방문일 칩(점 날짜)과 헷갈리지 않게 한글 형식을 쓴다.
// 방금 전 / N분 전 / N시간 전 / N일 전(7일 미만) / 올해 'M월 D일' / 작년 '작년 M월' / 그 전 'YYYY년 M월'
export function formatPostedAt(iso: string, now: Date = new Date()): string {
  const posted = new Date(iso)
  const diffMin = Math.floor((now.getTime() - posted.getTime()) / 60000)
  if (diffMin < 1) return '방금 전'
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay}일 전`
  const month = posted.getMonth() + 1
  if (posted.getFullYear() === now.getFullYear()) return `${month}월 ${posted.getDate()}일`
  if (posted.getFullYear() === now.getFullYear() - 1) return `작년 ${month}월`
  return `${posted.getFullYear()}년 ${month}월`
}

// 방문일 칩 (SCR-023 Spec 3). 당일 '오늘 방문'(사용자 결정 2026-12-06) / 7일 이내 'n일 전 방문' /
// 올해 'MM.DD 방문' / 지난해 이전 'YY.MM.DD 방문'.
export function formatVisitDate(visitedDate: string, now: Date = new Date()): string {
  const visited = toLocalDay(visitedDate)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  // 서머타임이 없는 한국 기준이지만, 다른 시간대에서도 날짜 차이가 소수로 어긋나지 않게 반올림한다.
  const diffDay = Math.round((today.getTime() - visited.getTime()) / MS_PER_DAY)
  if (diffDay === 0) return '오늘 방문'
  if (diffDay > 0 && diffDay <= 7) return `${diffDay}일 전 방문`
  const monthDay = `${pad2(visited.getMonth() + 1)}.${pad2(visited.getDate())}`
  if (visited.getFullYear() === now.getFullYear()) return `${monthDay} 방문`
  return `${String(visited.getFullYear()).slice(2)}.${monthDay} 방문`
}
