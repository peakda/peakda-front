// 겨울 앱(/winter)이 이 배포에 연결돼 있는지. next.config.ts 가 WINTER_APP_URL 이 비었는지로 정한다.
export const isWinterConnected = () => process.env.NEXT_PUBLIC_WINTER_CONNECTED === 'true'

// 기록을 올려 새로 채운 빙고 칸이 있으면 스탬프 화면 주소, 없거나 겨울 앱이 연결되지 않았으면 null
export function toWinterStampPath(missions: string[] | null | undefined): string | null {
  if (!missions?.length || !isWinterConnected()) return null
  return `/winter/bingo/stamp?missions=${missions.map(encodeURIComponent).join(',')}`
}
