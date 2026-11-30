'use client'

import { MainMessage } from '@/components/ui/message/MainMessage'
import { STEPS } from '@/constants'
import { readStorage } from '@/lib/utils/storage'
import { withUtmParams } from '@/lib/utils/utm'
import { kakaoLoader } from '@/lib/kakao/kakaoLoader'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { OnboardingCarousel } from '@/app/onboarding/_components/OnboardingCarousel'

export function SplashScreen() {
  const router = useRouter()
  const [showOnboarding, setShowOnboarding] = useState(false)

  useEffect(() => {
    const isOnboardingDone = readStorage('is_onboarding_done') === 'true'

    if (isOnboardingDone) {
      // 클라이언트 이동으로 들어가면 /map HTML 의 인라인 SDK 부트스트랩이 실행되지 않아, 로드가
      // /map 번들을 받은 뒤에야 시작된다. 여기서 먼저 시작해 번들을 받는 동안 엔진까지 받아 둔다.
      // 지도 쪽 로더는 진행 중인 같은 Promise 에 이어 타고, 실패하면 거기서 다시 시도한다.
      if (process.env.NEXT_PUBLIC_KAKAO_MAP_KEY) {
        kakaoLoader.load(process.env.NEXT_PUBLIC_KAKAO_MAP_KEY).catch(() => {})
      }
      // 재방문자는 바로 지도로 이동한다. 지도 자체의 스켈레톤이 로딩을 안내한다.
      router.replace(withUtmParams('/map', window.location.search))
    } else {
      // 첫 방문 온보딩을 루트 안에서 보여 준다. /onboarding 으로 자동 이동하면 검색 크롤러가
      // 루트 URL 에 온보딩 title·본문을 연결하므로 홈의 canonical·metadata 를 유지해야 한다.
      setShowOnboarding(true)
    }
  }, [router])

  if (showOnboarding) return <OnboardingCarousel steps={STEPS} />

  return (
    <div className="flex min-h-screen flex-col items-center justify-center py-11">
      <MainMessage />
    </div>
  )
}
