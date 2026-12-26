# 분석 이벤트 사전

GA4·Mixpanel 로 보내는 이벤트 목록. 이벤트 이름·파라미터의 원본은 `src/lib/analytics.ts`의 `AnalyticsEvents`와 `MIXPANEL_EVENT_NAMES`이고, 이 문서는 "언제 기록되나"를 사람이 읽을 수 있게 정리한 것이다. 이벤트를 추가·변경하면 함께 고친다.

PM 공유용 전체 설계(퍼널·대시보드·예정 이벤트 포함): https://claude.ai/artifact/9pj3SrbxkWtAdG1ZzRUCMV

## 구조

- 화면 코드는 `track('snake_case_key', params)` 하나만 부른다. GA4 에는 키 그대로, Mixpanel 에는 `MIXPANEL_EVENT_NAMES`의 이름(Title Case)으로 간다. GA4 는 이벤트 이름에 공백을 못 쓴다.
- **운영에서만 수집한다.** GA 태그는 `VERCEL_ENV === 'production'`일 때만 로드되고(`src/app/layout.tsx`), Mixpanel 토큰(`NEXT_PUBLIC_MIXPANEL_TOKEN`)은 Vercel **Production** 환경에만 등록한다. 토큰이 없으면 SDK 를 받지도 않는다.
- Mixpanel 초기화·페이지뷰·로그인 식별·앱 재방문은 `src/app/_components/AnalyticsManager.tsx`가 맡는다.
- 서버에 저장되는 행동(찜·기록 등)은 파사드의 `onSuccess`에서 보낸다 — 실패한 시도가 성공으로 잡히지 않게.

## 자동 수집 (Mixpanel autocapture)

이름 붙인 이벤트 밖의 버튼 클릭은 Mixpanel 이 자동으로 모은다. 설정은 `src/lib/analytics.ts`의 `AUTOCAPTURE_CONFIG`.

- 받는 것: 클릭(`$mp_click`), 연타(`$mp_rage_click`), 반응 없는 클릭(`$mp_dead_click`). 입력·스크롤·제출·버튼 문구는 받지 않는다.
- **버튼은 `aria-label`로 구분한다** — 문구를 받지 않으므로 이름표가 없으면 클래스명만 남아 읽을 수 없다. 아이콘만 있는 버튼에는 `aria-label`을 붙인다.
- **원래 반응이 없는 영역은 `mp-no-track` 클래스로 뺀다** — 조상에 붙어도 하위 클릭이 모두 빠진다. 지금 붙은 곳: 지도(`#kakao-map`), 기록 사진 캐러셀(`FeedCard`·`FeedDetailView`), 온보딩 캐러셀, 바텀시트 손잡이(`Drawer`·`LoginSheet`·`PlantSelectDrawer`). 탭·드래그가 기본 동작이라 "반응 없는 클릭"이 대량으로 잘못 잡히고 무료 한도(월 100만 이벤트)를 쓴다.
- 끄기: Vercel 에 `NEXT_PUBLIC_MIXPANEL_AUTOCAPTURE=off` (빌드 때 들어가는 값이라 재배포 필요).

## 공통 속성 (Mixpanel super property)

| 속성 | 값 |
| --- | --- |
| `platform` | `web` / `android` (`Capacitor.getPlatform()`). GA 에는 이벤트마다 파라미터로 붙는다 |
| `app_version` | 앱에서만. `App.getInfo().version` |
| `is_logged_in` | 인증 마커 기준 로그인 여부. 마커가 바뀌는 즉시 갱신 |
| `prev_path` | 바로 전 화면 경로. 첫 화면에는 없다 |

## 사용자 속성 (회원만)

| 속성 | 값 |
| --- | --- |
| distinct id | 회원 번호(`/auth/me`의 `id`). 이메일·닉네임은 보내지 않는다 |
| `interest_flowers` | 관심 꽃(`favoriteCategories`) |
| `platforms_used` | 로그인해서 써 본 플랫폼 목록 |
| `signup_date`, `signup_platform` | 가입 직후 식별될 때 한 번만 저장. 회원 정보에 가입일이 없어 도입 전 가입자는 비어 있다 |

로그아웃·탈퇴·세션 만료로 인증 마커가 사라지면 `reset()`으로 새 익명 ID 로 바꾼다.

## 이벤트

| GA4 키 | Mixpanel 이름 | 언제 | 파라미터 |
| --- | --- | --- | --- |
| (자동) | `$mp_web_page_view` | 화면 경로가 바뀔 때. 쿼리만 바뀌면 보내지 않음 | — |
| `login_click` | Login Started | 소셜 로그인 버튼 (외부 로그인 화면으로 떠나기 전). 고른 수단을 저장소에 남긴다 | `provider` |
| `login` | Login Completed | 로그인 성공 (웹 콜백·앱 코드 교환) | `provider`(로그인 버튼을 거쳤을 때만) |
| `sign_up` | Sign Up Completed | 가입 완료 | `provider` |
| `onboarding_step` / `onboarding_skip` | Onboarding Step Viewed / Onboarding Skipped | 온보딩 각 장 / 건너뛰기 | `step`(1부터) |
| `logout` | Logout | 로그아웃 확인. **`clearAuthMarker()` 전에** 보낸다 | — |
| `account_delete` | Account Deleted | 탈퇴 성공. **`clearAuthMarker()` 전에** 보낸다 | — |
| `location_setting_change` | Location Setting Changed | 설정의 "지도에서 현재 위치 사용" 토글 | `enabled` |
| `login_prompt` | Login Prompt Shown | 로그인이 필요한 기능을 눌러 로그인 시트가 뜸 | `reason` |
| `search` | Search Performed | 엔터나 결과 클릭으로 검색어 확정 | `search_term`, `result_count`, `trigger`(typed/hot/recent) |
| `search_result_click` | Search Result Clicked | 검색 결과를 눌러 이동 | `result_type`(spot/user), `item_id`, `position`, `search_term` |
| `search_tab_change` | Search Tab Changed | 스팟/유저 탭 전환 | `tab`, `has_keyword` |
| `map_pin_click` | Map Pin Clicked | 지도 핀·클러스터 클릭 | `spot_id` |
| `map_promo_pin_click` | Promo Pin Clicked | 지도 홍보 핀(북항 상어, 트리 명소 등) 클릭. 링크를 열기(트리는 축제 상세로 이동) 직전에 보낸다 | `pin_id`(트리는 `TREE_{festivalId}`) |
| `map_preview_click` | Map Preview Clicked | 핀·필터 결과 목록에서 카드를 눌러 상세로 | `spot_id`, `position` |
| `filter_open` | Filter Opened | 필터 시트 열기 (지도·탐색) | `surface`(map/explore) |
| `map_filter_apply` | Filter Applied | 필터 적용. 지도는 목록 결과가 나온 뒤 보낸다 | `surface`, `region`, `timing`, `categories`(목록, 미선택은 `['all']`), `flower_count`, `result_count`(지도만, 0 포함) |
| `map_my_location_click` | My Location Clicked | 지도 "내 위치" 버튼 | `permission`(granted/denied/app_off) |
| `location_permission` | Location Permission Responded | 위치 권한 결과가 **이 기기에서 마지막으로 보낸 값과 다를 때만** | `result`(granted/denied), `trigger`(map_open/my_location_button) |
| `explore_card_click` | Explore Card Clicked | 탐색 카드 클릭 | `section`(peak_now/next_week/festival/creator/weekly_pick/season_story/season_more/weekly_peak — weekly_pick·season_story·season_more 는 탐색 메인 v4의 이번 주 가볼 곳·계절 이야기·알고 가면 다른 계절, weekly_peak 는 이번 주 가볼 곳 목록(SCR-022g)의 '이번 주 가볼 명소'), `item_id`(weekly_pick·season_story·season_more 는 카드뉴스 id, weekly_peak 는 명소 id), `position`, `view`(main/list — list 의 weekly_pick 은 이번 주 가볼 곳 목록·주차별 목록의 카드) |
| `explore_see_all` | Explore See All Clicked | 탐색 섹션 "전체 보기" | `section` |
| `spot_view` | Spot Viewed | 명소 상세 진입 | `spot_id`, `spot_name`, `spot_type`, `bloom_category`, `bloom_status` |
| `spot_action_click` | Spot Action Clicked | 명소 상세의 하트·종·"방문 기록 남기기"를 누른 순간 (로그인 여부 무관) | `action`(save/unsave/alert_on/alert_off/record), `spot_id` |
| `spot_save` / `spot_unsave` | Spot Saved / Spot Unsaved | 찜 저장·해제 성공 | `spot_id` |
| `bloom_alert_on` | Bloom Alert Enabled | 만개 알림이 켜짐. ① 찜 시트에서 알림을 켠 채로 찜 성공(찜하면 서버가 알림을 기본으로 켜 별도 요청이 없으므로 시트가 보냄) ② 이미 찜한 명소에서 종으로 켜기 성공 | `spot_id`, `source`(save_sheet/toggle) |
| `bloom_alert_off` | Bloom Alert Disabled | 만개 알림 끄기 성공 (찜 시트에서 알림을 끄고 찜한 경우 포함) | `spot_id` |
| `festival_view` | Festival Viewed | 축제 상세 진입 | `festival_id`, `festival_name` |
| `festival_homepage_click` | Festival Homepage Clicked | 축제 공식 홈페이지 링크 (외부 이동) | `festival_id` |
| `card_news_view` | Card News Viewed | 카드뉴스 상세(SCR-022a·022c) 진입 | `card_news_id`, `card_news_type`(SPOT_RECOMMENDATION/SEASON_STORY), `source`(main/archive/weekly_list/link — 탐색 메인/계절 이야기 모음/이번 주 가볼 곳 목록/링크·알림) |
| `card_news_last_slide` | Card News Last Slide Reached | 계절 이야기의 마지막 슬라이드 또는 행동 카드(SCR-022b)가 보인 순간. 상세를 열 때마다 한 번 | `card_news_id` |
| `card_news_spot_click` | Card News Spot Clicked | 카드뉴스에서 명소 상세(SCR-025)로 이동 | `card_news_id`, `spot_id`, `chip_order`, `position`(main_chip/detail/action_card — 메인 '이번 주 가볼 곳' 칩/상세 목록·하단 버튼/행동 카드) |
| `card_news_spot_action` | Card News Spot Action Clicked | 카드뉴스 상세·행동 카드에서 찜·알림을 켜고 끄는 버튼을 누른 순간 (로그인 여부 무관). 하단 '알림 받기'는 대상 명소마다 한 번씩 | `card_news_id`, `spot_id`, `action`(save/unsave/alert_on/alert_off) |
| `card_news_direction_click` | Card News Direction Clicked | 행동 카드의 길찾기 (외부 지도 앱) | `card_news_id`, `spot_id` |
| `record_start` | Record Started | 기록 작성 화면 진입 | `spot_id` |
| `record_photo_add` | Record Photo Added | 사진 추가 완료(압축 후) | `added`, `photo_count` |
| `record_location_search_open` | Record Location Search Opened | 장소 검색 화면 열기 | — |
| `record_place_select` | Record Place Selected | 검색에서 장소 확정(스팟 매칭 성공) | — |
| `record_location_select` | Record Location Selected | 1단계(사진·위치·날짜)에서 "다음" | `method`(typed/search/from_spot), `photo_count` |
| `record_plant_select` | Record Plant Selected | 2단계에서 식물을 고름 (해제는 세지 않음) | `plant_id` |
| `record_submit_click` | Record Submit Clicked | 2단계 "등록"을 누른 순간. `record_create`와의 차이가 업로드·저장 실패 | `photo_count`, `plant_count` |
| `record_create` | Record Created | 기록 등록 성공 | `spot_id`, `spot_type`, `bloom_stage`, `photo_count` |
| `record_abandon` | Record Abandoned | **등록하지 않고 기록 화면을 떠난 순간**의 상태. 화면 이동(언마운트)·탭/앱 닫힘(`pagehide`, sendBeacon) 중 먼저 오는 쪽에서 한 번. 백그라운드 전환은 이탈로 보지 않는다. 안드로이드 앱을 스와이프로 강제 종료하면 빠질 수 있다 | `screen`(step1/location_search/step2), `last_action`(start/photo_picker_open/photo_add/photo_remove/location_search_open/location_search_close/place_select/location_type/category/date/step1_next/back_to_step1/plant/bloom_stage/memo/submit), `photo_count`, `has_location`, `has_date`, `plant_count`, `has_bloom_stage`, `has_memo`, `duration_sec` |
| `record_edit_start` | Record Edit Started | 기록 수정 화면 진입 (수정하기 메뉴가 여러 곳이라 화면에서 보냄. 출처는 `prev_path`) | `record_id` |
| `record_edit` / `record_delete` | Record Edited / Record Deleted | 수정·삭제 성공 | `record_id` |
| `my_bingo_card_click` | My Bingo Card Clicked | My 화면의 겨울 빙고 카드 클릭 (겨울 앱으로 전체 로드, sendBeacon) | `filled_count`(판을 열기 전이면 0), `has_test_result` |
| `feed_view` | Feed Viewed | 기록 상세 진입 | `record_id`, `spot_id` |
| `feed_tab_change` | Feed Tab Changed | 피드 상단 탭 | `tab` |
| `feed_photo_swipe` | Feed Photos Swiped | 기록 사진을 넘김. 기록(카드)당 처음 1회만 | `record_id`, `photo_count`, `surface`(feed_list/feed_detail) |
| `reaction_add` / `reaction_remove` | Reaction Added / Reaction Removed | 리액션 성공 | `record_id`, `reaction_type`(이모지 키, 예: `u:2764-fe0f`. 2026-11 v2 전환 전 값은 `HEART`·`SMILE`) |
| `follow` / `unfollow` | User Followed / User Unfollowed | 팔로우 성공 | `target_user_id` |
| `report_submit` | Report Submitted | 신고 성공 | `target_type` |
| `push_permission` | Push Permission Responded | 앱 알림 권한 응답 | `result` |
| `push_open` | Push Opened | 앱 푸시를 눌러 들어옴 | `notification_type` |
| `notification_badge_shown` | Notification Badge Shown | 지도·마이 알림 버튼에 안 읽은 표시가 처음 보임. 페이지(앱)를 새로 열 때마다 1회 | `unread_count` |
| `notification_icon_click` | Notification Icon Clicked | 알림 버튼 클릭 (비로그인이면 이후 로그인 시트) | `surface`(map/my), `has_unread`, `unread_count` |
| `notification_tab_change` | Notification Tab Changed | 알림 화면 탭 | `tab` |
| `notification_click` | Notification Clicked | 알림 목록에서 알림 클릭 | `notification_type`, `was_unread` |
| `notification_read_all` | Notifications All Read | "모두 읽음" 성공 | `unread_count`(처리 전) |
| `app_open` | App Opened | 앱을 백그라운드에 30분 이상 두었다가 다시 엶 (새로 켜면 페이지뷰가 잡음) | — |
| `web_vitals` | (보내지 않음) | Core Web Vitals. GA 전용 | `metric_name`, `metric_value`, `metric_rating`, `metric_id`, `navigation_type` |
| (Mixpanel 전용) | Activation Action | `spot_save`·`bloom_alert_on`·`record_create`를 보낼 때 함께 보낸다 (`track()` 안의 `ACTIVATION_ACTIONS`) | `action`(spot_saved/bloom_alert_enabled/record_created) |

## 지표 정의 (Mixpanel 에서 설정)

| 지표 | 정의 | 설정 |
| --- | --- | --- |
| DAU | 하루 동안 이벤트를 하나라도 남긴 사용자 수 | Insights → 전체 이벤트 → Unique users → 일 단위 |
| Activation (7일) | 첫 방문 후 7일 안에 찜·만개 알림 켜기·기록 등록 중 하나를 한 사용자 비율 | Funnels: `Page Viewed`(First Time Ever 필터) → `Activation Action`, 전환 기간 7일 |
| Activation (한 세션) | 위 행동을 첫 방문과 같은 세션 안에 한 비율 | 같은 퍼널, 전환 기간 1 session (세션 = 30분 무활동 시 종료, Mixpanel 기본값) |

- 무료 플랜에는 여러 이벤트를 하나로 묶는 커스텀 이벤트가 없어서([요금제](https://mixpanel.com/pricing/)에서 Growth 기능) `Activation Action`을 코드에서 보낸다. 조건을 바꾸려면 `ACTIVATION_ACTIONS`를 고친다.
- 세 행동 모두 로그인이 필요하다. 비회원까지 분모에 들어가면 낮게 나오므로 "전체 신규 방문자"와 `is_logged_in = true` 기준을 같이 본다.
- 수집을 시작한 뒤 약 2주는 기존 사용자도 "첫 방문"으로 잡힌다. 그 기간 수치는 빼고 본다.

## Mixpanel 무료 플랜 제한

[요금 문서](https://docs.mixpanel.com/docs/pricing) 원문: "Limited to a maximum of 5 saved reports per user account and 1M total events. You can create cohorts but not save them, and features like lookup tables, custom properties, or permissions are not included."

- **코호트는 저장할 수 없다** — 회원/비회원은 리포트에서 `is_logged_in`으로 나눠 보고, 웹·앱 함께 쓰는 회원은 사용자 속성 `platforms_used` 필터로 본다(필터는 리포트에 함께 저장된다).
- **저장 리포트는 계정당 5개** — 기본 구성: DAU, Activation, 기록 작성 퍼널, 지도 퍼널, 리텐션. 계정 수(seat)는 무제한이라 팀원마다 5개씩 쓸 수 있다.
- 커스텀 이벤트·커스텀 속성 없음 — 묶음 지표가 필요하면 `Activation Action`처럼 코드에서 보낸다.
