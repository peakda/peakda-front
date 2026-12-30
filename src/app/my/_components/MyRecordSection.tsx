import Image from 'next/image'
import { ProtectedLink } from '@/components/auth/ProtectedLink'
import { Button } from '@/components/ui/button/Button'
import { IconBtn } from '@/components/ui/button/IconBtn'
import { SectionHeader } from '@/app/my/_components/SectionHeader'
import { MyFeed } from '@/app/my/_components/MyFeed'
import { myRecordsHref } from '@/lib/utils/myRecords'
import type { BLOOM_LABEL } from '@/lib/utils/spotRecordToFeed'

export interface MyRecord {
  id: number
  image: string
  date: string
  isPopular?: boolean
  // 기록자가 고른 상태. my_feed 썸네일 오른쪽 위 뱃지(기획 답변 4-1)
  bloomStage?: keyof typeof BLOOM_LABEL
}

interface Props {
  records: MyRecord[]
  count?: number
  canRecord?: boolean
  emptyDescription?: string
}

export function MyRecordSection({
  records,
  count,
  canRecord = true,
  emptyDescription = '첫 스팟을 기록해보세요',
}: Props) {
  // canRecord 는 이 프로필이 내 것인지를 가리키는 기존 신호다(남의 프로필에서만 false 로 넘어온다).
  // /my/records 는 내 기록 전용 화면이라 남의 프로필에서는 링크를 만들지 않는다.
  return (
    <section className="mt-4">
      <SectionHeader
        title={`내 기록 (${count ?? records.length})`}
        action={canRecord ? '전체' : ''}
        href={myRecordsHref(canRecord)}
      />
      {records.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <IconBtn className="h-16 w-16">
            <Image src="/icons/feed.svg" alt="" width={32} height={32} />
          </IconBtn>
          <p className="text-text-primary text-base font-semibold">아직 기록이 없어요</p>
          {canRecord && (
            <>
              <p className="text-text-tertiary text-sm">{emptyDescription}</p>
              <ProtectedLink href="/record">
                <Button variant="filled" color="primary" size="md" className="mt-2">
                  스팟 기록하기
                </Button>
              </ProtectedLink>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 px-4">
          {records.map((record) => (
            <MyFeed key={record.id} {...record} />
          ))}
        </div>
      )}
    </section>
  )
}
