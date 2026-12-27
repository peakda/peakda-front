'use client'

import { isKakaoMapEngineReady, kakaoLoader } from '@/lib/kakao/kakaoLoader'
import { useCallback, useEffect, useState } from 'react'

// 이 훅 자체가 /map 클라이언트 번들에서만 실행된다. 화면을 가득 채우는 지도를
// IntersectionObserver로 다시 지연하면 SDK 요청이 최소 한 프레임 늦어지므로 즉시 로드한다.
export const useLazyMapLoad = () => {
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    setError(null)
    kakaoLoader
      .load(process.env.NEXT_PUBLIC_KAKAO_MAP_KEY!)
      .then(() => setIsReady(true))
      .catch((err: Error) => {
        setError(err)
        console.error(err)
      })
  }, [retryCount])

  const retry = useCallback(() => {
    // sdk.js 는 실행됐는데 엔진이 없거나 일부만 있는 상태. SDK 는 엔진을 다시 받지 않아
    // load() 를 또 불러도 콜백이 영영 오지 않거나 같은 실패를 돌려준다. 새로 고침으로만 복구된다.
    if (window.kakao?.maps && !isKakaoMapEngineReady()) {
      window.location.reload()
      return
    }
    setRetryCount((c) => c + 1)
  }, [])

  return { isReady, error, retry }
}
