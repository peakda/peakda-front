import type {
  FestivalDetailResponse,
  LandmarkDetailResponse,
  LandmarkTimingResponse,
} from '@/api/facades/generated/peakdaApi.schemas'

export const landmark: LandmarkDetailResponse = {
  regionLabel: '제주 서귀포시',
  placeType: 'STORE',
  storeType: 'CAFE',
  endDateStatus: 'CONFIRMED',
  lightingStatus: 'CONFIRMED',
  lightsOnAt: '17:00:00',
  lightsOffAt: '23:00:00',
  lightingNote: '금·토 23:00까지',
  closedWeekdays: ['TUESDAY'],
  closedDaysNote: '매월 첫 월요일 휴무',
  freeAdmission: false,
  usageConditions: ['ORDER_REQUIRED'],
  checks: [{ title: '입장 안내', body: '주문 후 관람할 수 있어요.' }],
  photoUrls: [],
  photoCredit: 'ⓒ 비짓제주',
  parkingName: '공용주차장',
  parkingFee: 'FREE',
  dateRules: [
    {
      startsOn: '2027-01-01',
      endsOn: '2027-01-01',
      ruleType: 'RESERVATION_REQUIRED',
      content: '신청 확정자만 입장',
      alternative: '광치기해변',
    },
  ],
  events: [
    { festivalId: 3021, name: '성산일출축제', startsOn: '2026-12-31', endsOn: '2027-01-01' },
  ],
  sources: [
    {
      name: '비짓제주',
      url: 'https://www.visitjeju.net/',
      sourceType: 'OFFICIAL',
      verifiedOn: '2026-12-15',
    },
  ],
}

export const tree: FestivalDetailResponse = {
  festivalId: 20901,
  kind: 'TREE',
  name: '테스트 트리',
  venue: '관람 지점',
  latitude: 33.3,
  longitude: 126.8,
  startsOn: '2026-12-01',
  endsOn: '2027-01-31',
  isDateConfirmed: true,
  phase: 'ONGOING',
  landmark,
}

export const sunrise: FestivalDetailResponse = {
  ...tree,
  festivalId: 20886,
  kind: 'SUNRISE',
  name: '테스트 일출 명소',
  startsOn: null,
  endsOn: null,
  phase: null,
  durationDays: null,
  endsInDays: null,
  landmark: { ...landmark, placeType: null, storeType: null, preDawnEntry: 'ALLOWED' },
}

export const sunriseTiming: LandmarkTimingResponse = {
  festivalId: 20886,
  kind: 'SUNRISE',
  date: '2027-01-01',
  closed: false,
  dateRule: landmark.dateRules[0],
  sunrise: {
    sunriseAt: '2026-12-31T22:36:00Z',
    civilDawnAt: '2026-12-31T22:09:00Z',
    dawnSky: 'CLEAR',
    dawnSkyAvailableFrom: null,
  },
  lighting: null,
}

export const treeTiming: LandmarkTimingResponse = {
  festivalId: 20901,
  kind: 'TREE',
  date: '2026-12-25',
  closed: false,
  dateRule: null,
  sunrise: null,
  lighting: {
    sunsetAt: '2026-12-25T08:18:00Z',
    civilDuskAt: '2026-12-25T08:47:00Z',
    lightsOnAt: '2026-12-25T08:00:00Z',
    lightsOffAt: '2026-12-25T17:00:00Z',
  },
}
