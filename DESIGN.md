# NewsDeck — Design System: "Obsidian Stage × Tactical TCG"

뉴스를 트레이딩 카드 팩처럼 뜯고, 한 장씩 넘기고, 중요한 것만 보관하는 앱.
이 문서가 디자인의 기준이다. 코드와 이 문서가 다르면 이 문서를 고치거나 코드를 고친다 — 둘 중 하나만 맞는 상태로 두지 않는다.

## 1. 원칙

1. **Darkness creates focus.** 극장 조명을 끈 무대. 화면의 명도는 카드 한 장에만 모인다. 카드 밖 요소(헤더, 도크, 힌트)는 존재감을 최소로 둔다.
2. **Foil signals news value.** 모든 카드가 번쩍이지 않는다. 뉴스 중요도에 따라 3단계로 광택 강도가 다르다. 광택이 강할수록 중요한 뉴스다.
3. **Front for dopamine, back for deep reading.** 앞면은 3D 기울기와 프리즘으로 수집 욕구와 헤드라인 타격감. 뒷면으로 뒤집는 순간 기울기와 광택은 0으로 잠기고, 읽기에만 집중한다.
4. **Readability is not negotiable.** 홀로그램은 헤드라인 글자 위로 절대 올라오지 않는다(마스크로 격리).

## 2. 색 토큰 (다크 전용)

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `--bg-void` | `#06070A` | 최외곽 캔버스 |
| `--bg-spotlight` | `radial-gradient(circle at 50% 45%, #151926 0%, #06070A 68%)` | 카드 뒤 무대 조명 |
| `--card-front` | `#0E1017` | 앞면 바탕(가산 혼합이 가장 선명) |
| `--card-back` | `#12151E` | 뒷면 무광 독서 표면 |
| `--ink-headline` | `#F8FAFC` | 앞면 헤드라인 |
| `--ink-body` | `#CBD5E1` | 뒷면 본문 |
| `--ink-meta` | `#64748B` | 언론사, 시간, 시리얼 |
| `--signal-keep` | `#00F5A0` | 킵(왼쪽) 전용 |
| `--signal-drop` | `#FF3B5C` | 패스(오른쪽) 전용 |

보조 토큰(`--line`, `--surface-2`, `--foil-*`)은 `src/tokens.css`에 있다. 컴포넌트 CSS에는 색 리터럴을 쓰지 않는다.

## 3. 타이포그래피

| 역할 | 서체 | 크기 / 굵기 | 비고 |
|---|---|---|---|
| 앞면 헤드라인 | Pretendard Variable | 24–28px / 800 | `letter-spacing -0.03em`, `line-height 1.28`, 최대 3줄 |
| 배지·시리얼·HUD | JetBrains Mono | 11–12px / 500 | 대문자, `letter-spacing 0.08em` — 실물 카드의 각인 |
| 뒷면 본문 | Pretendard Variable | 16px / 400 | `line-height 1.75`, 단락 간 여백 |
| 핵심 숫자(figure) | Pretendard Variable | 56–72px / 800 | `tabular-nums` |

## 4. 카드 등급 (Tier)

데이터의 `rarity`를 3단계로 매핑한다 (`src/lib/tier.ts`). 필드가 없으면 키워드·매체 수·한국 관련성으로 점수를 내 자동 배정한다.

| Tier | 매핑 | 앞면 |
|---|---|---|
| `COMMON` | common, rare | 매트 다크. 기울일 때 외곽에만 얇은 실버 림 라이트 |
| `HOLO FOIL` | holo | 프레임, 카테고리 배지, 아트 영역에 대각선 포일 반사 |
| `BREAKING SIR` | legendary | 풀아트 프리즘: `color-dodge` 레이어에 ① 미세 사선 에칭 ② 커서 연동 무지개 스펙트럼 ③ 포인터 하이라이트 |

- **가독성 마스크(절대 규칙):** 모든 포일 레이어에 `mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 82%)`. 하단 약 40% 헤드라인 영역은 다크 그라데이션 위에서 100% 선명.
- **추모(solemn) 카드:** 전쟁·사망 기사는 등급과 무관하게 포일을 끄고 COMMON으로 표시한다.

## 5. 3D 틸트

- 앞면에서 포인터 위치에 따라 `perspective(1200px) rotateX(±12deg) rotateY(±15deg)`.
- 깊이: 아트 `translateZ(0)`, 포일 `translateZ(4px)`, 배지·헤드라인 블록 `translateZ(24px)`.
- 성능: `pointermove`에서 React state를 쓰지 않는다. framer-motion `MotionValue`(+ `useSpring`)로 각 레이어의 transform만 갱신한다.
- 뒷면(정독 모드)에서는 기울기 0, 포일 opacity 0으로 잠근다.
- `prefers-reduced-motion`이면 틸트와 포일 흐름을 끈다.

## 6. 스와이프 (방향 고정 — 바꾸지 말 것)

| 동작 | 입력 | 피드백 | 결과 |
|---|---|---|---|
| **KEEP (보관)** | ← 왼쪽 드래그 / `ArrowLeft` / `A` | -30px부터 민트 글로우 + 우측 상단 `KEEP · 보관` 스탬프 | 보관함 도크로 `scale(0.2)` 빨려 들어감, 카운터 +1 튕김 |
| **PASS (버리기)** | → 오른쪽 드래그 / `ArrowRight` / `D` | +30px부터 실시간 흑백 + 좌측 상단 붉은 `PASS` 스탬프 | 우측 아래로 중력 가속을 받으며 날아감 |

- 확정 임계값: 거리 110px 또는 24px 이상 움직인 뒤 0.11px/ms 이상의 플릭.
- 키보드는 모션 없이 즉시 교체(보관함 카운터만 튕김).
- 화면 좌우 가장자리(데스크톱)와 하단 액션 바에 `← KEEP` / `PASS →` 힌트를 상시 표시.

## 7. 뒷면: 정독 모드

- 탭/클릭/`Space`로 Y축 180° 회전 (300ms, ease-in-out).
- 데스크톱에서 카드 폭 360 → 440px.
- 구성: ① 메타 헤더(분류, 매체, 판 날짜, `↻ 앞면`) ② Why it matters 박스 ③ 스크롤 본문(`overflow-y: auto`, `touch-action: pan-y`, 포인터 전파 차단) ④ 출처 + 하단 고정 `← 킵하기` / `버리기 →`.
- 원문 URL은 데이터에 없으므로 지면 출처(예: `FT p.1`)를 표시한다.

## 8. 부스터 팩

- 하루 덱을 6장씩 팩으로 나눈다. 레전더리가 여러 팩에 고르게 들어가도록 등급순 라운드로빈 배분, 팩 안에서는 낮은 등급 → 높은 등급 순.
- 팩: 메탈릭 포일, 포인터를 따라 광택이 흐름. 상단 발광 절취선을 가로로 드래그하거나 탭하면 찢어진다.
- 카드 등장: 스프링 `stiffness 320, damping 26`.
- **God Pack:** 팩에 `BREAKING SIR`가 있으면 찢는 순간 크로매틱 플레어 + 250ms 마이크로 셰이크 후 카드 등장.

## 9. 모션 기준

- 들어오는 것은 ease-out, 화면 위에서 형태가 바뀌는 것은 ease-in-out, 손가락에서 떠나는 것은 스프링(놓을 때의 속도를 이어받음).
- 일반 UI 전환 200–300ms. 팩 개봉 같은 하루 한 번의 의식만 길게.
- 데코레이션 루프는 손에 든 카드 한 장에만. 그리드의 미니 카드는 정지.
- hover 이동 효과는 `(hover: hover) and (pointer: fine)`에서만.

## 10. 레이아웃

- 모바일 우선, `100dvh`. 상단 HUD(날짜·보관 수) → 무대(카드) → 액션 바 → 하단 탭.
- 보관함 도크는 하단 액션 바의 가장 왼쪽 슬롯. 카드가 이 좌표로 빨려 들어간다. 작은 화면(375×667)에서도 버튼과 겹치지 않는다.
- 카드 폭은 `min(86vw, 360px, (100dvh − 250px) × 0.716)` — 짧은 화면에서는 높이에 맞춰 줄어든다.
- 모바일 틸트: 터치는 스와이프에 쓰므로 손가락으로는 기울지 않는다. 자이로는 iOS 권한 요청이 필요해 아직 넣지 않았다.
