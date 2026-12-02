# POKOWEEK December Schedule Recovery QA Fix v1

- 기준 QA SHA: `bc18bab1a4857a9f45e08c162a403508beadc4bc`
- 기준 QA Deployment: `dpl_GhaBC33r4ASJENhCGPcZw8aREo5G`
- 기준 Production SHA: `15bfc00f4356a5afbb952b4c872523a98a339062`
- 기준 Production Deployment: `dpl_6xawjnr6DhFDi1gySugoeNpXB9iB`
- 검증일: 2026-12-02 KST

## 판정

QA 지적 4건을 수정했고 로컬 Preview 브라우저 E2E와 전체 자동화 검증을 통과했다. 독립 QA 재검수 전까지 Production 출시는 보류한다.

## 근본 원인과 수정

1. 공략 탭과 포켓몬 상세의 주간 일정
   - 원인: 공략 탭이 선택 날짜와 무관하게 레거시 `week.priorities`와 주차 전체 `guidePokemonIds`를 합쳤다. 포켓몬 상세도 주차 전체 이벤트를 사용해 선택일 전에 끝난 일정을 남겼다.
   - 수정: `getEventsByWeekFromDate()`를 공통 기준으로 추가하고 Guide·상세가 선택 날짜 이후까지 유효한 canonical 이벤트만 사용하도록 연결했다. 날짜가 명시되면 legacy priority fallback을 사용하지 않는다.
2. 커뮤니티 데이 시간
   - 원인: 핵심 이벤트 시간 14:00~17:00만 이벤트 전체 시간으로 저장했다.
   - 수정: 이벤트 범위를 09:00~21:00으로 저장하고 `featuredHour`에 14:00~17:00을 기록해 한 카드에서 확장 등장과 핵심 시간을 분리했다.
3. 12월 9일 레이드아워
   - 원인: 보스 미공개를 이유로 개최가 확인된 시간까지 누락했다.
   - 수정: Leek Duck 개별 일정으로 18:00~19:00 개최를 교차 확인해 등록했다. Pokémon·이미지·Guide ID는 비워 두고 `등장 보스 미공개`로 표시한다.
4. 다이맥스 이미지
   - 원인: Max 이벤트에는 `raidTier`가 없어 일반 이벤트 렌더러를 사용했고, 여러 날 이어지는 일반 이벤트 분기에서는 이미지 요소를 렌더링하지 않았다.
   - 수정: `category === "max"`인 일정은 기존 전체 터치 Raid Card 렌더러를 사용한다. 프리지오·모노두·이브이 및 거다이맥스 인텔리레온 모두 기존 fallback 이미지를 유지한다.

## 검증

- 전체 자동화: 133/133
- 12월 일정 전용: 11/11
- TypeScript: 통과
- Candidate 비활성 Production build: 통과
- Candidate 비활성·Date Override 활성 Preview build: 통과
- 브라우저 E2E: 375/390/430px 통과
- 기존 Daily Calendar E2E: 통과
- 승인 Overlay SHA-256: `67c804d9373202d99944674bc9c42cb091451814a2b0fc45cc4dc25c0887ddc6`

## 보존 및 미실행

- 기존 승인 Guide 26종: 불변
- Shadow Revision 이력: 불변
- `data:approve`: 미실행
- `data:publish`: 미실행
- Production 배포: 미실행
- 유료 AI API: 미사용

