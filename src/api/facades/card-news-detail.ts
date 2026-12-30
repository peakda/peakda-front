import { getCardNewsById } from '@/api/facades/generated/card-news/card-news'

// 서버 컴포넌트(/explore/stories/[id] 첫 HTML)에서 import 해도 안전하다 — card-news.ts 는 클라이언트 훅을 품고 있어 분리했다.
// 서버 요청에는 사용자 쿠키가 없어 연결 명소의 찜·알림 상태는 항상 false 다.
export async function cardNewsDetailApi(id: number, options?: RequestInit) {
  const res = await getCardNewsById(id, options)
  return res.data.data ?? null
}
