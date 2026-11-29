# NewsDeck — Design System

Locked system for the app. Code and this file must agree; change one, change the other.
Built under Hallmark's Floor (`/hallmark`, app scope): tokens only, no tracked-caps labels, no emoji icons,
no purple-to-blue gradient, every animation has a reduced-motion path.

## 1. What it is

해외 종이신문 하루치를 **하루 한 팩**으로 받는다. 팩을 열고, 한 장씩 넘기며 킵하거나 패스하고,
뒤집어서 정독하고, 친구에게 보낸다. 읽은 카드는 보관함에서 사건 흐름별 **이슈 타임라인 팩**으로 다시 묶인다.

**Signature:** the day's pack, a black metal prism whose light follows the pointer (desktop) or the scroll (phones),
brighter the more R and A cards it holds, with the card count set large.

## 2. Principles

1. **Darkness creates focus.** One lit object per screen: the day's pack, or the card in hand.
2. **관심요구도 signals news value.** Five tiers on one black card stock; only R and A shine across the face.
3. **Front for the hit, back for reading.** The front tilts and shines; the back is flat, matte and quiet.
4. **The headline is never under foil.** Foil is masked off the headline band (38%–82% of the card height).
5. **One gesture language.** Tap flips, both ways. Left keeps, right passes. Nothing else is a gesture.
6. **One face at a time.** The flip squashes the card to its edge and swaps faces; there are never two 3D faces to bleed through.

## 3. Colour

| Token | Value | Use |
|---|---|---|
| `--bg-void` | `#06070A` | canvas |
| `--black-1` / `--black-2` | `#0B0D12` / `#10131A` | every card, mini card and the pack |
| `--ink-headline` | `oklch(98.2% 0.005 255)` | headlines |
| `--ink-body` | `#CBD5E1` | reading text |
| `--ink-meta` | `oklch(56% 0.035 258)` | outlet, date, serial |
| `--signal-keep` / `--signal-drop` | `#00F5A0` / `#FF3B5C` | keep / pass |
| `--up` / `--down` | `#FF5A66` / `#4D8DFF` | market boards: up red, down blue (Korean convention) |
| `--ti-1…5` | cyan, mint, cream, rose, silver | R iridescent titanium |
| `--gold-1…3` | `#F5D061`, `#B8860B`, `#FFF1C2` | A |
| `--emerald-1/2` | `#34D399`, `#10B981` | B edge |
| `--bronze-1/2` | `#CD7F32`, `#8B5A2B` | C edge |
| `--edge-d` | `#2D3343` | D edge |

All values live in `src/tokens.css`.

## 4. Type

- **Pretendard Variable** for everything people read. Headline 800, −0.03em; body 400, 16px, 1.75.
- **JetBrains Mono** for numbers that are the material: serials, figures, market prices (tabular).
- Labels and meta: Pretendard 13px, sentence case, `--ink-meta`.

## 5. Card: 관심요구도 (attention)

| Tier | Meaning | Pattern | Holo |
|---|---|---|---|
| R | 극도로 중요 (≤2 a day) | brushed titanium | iridescent titanium across the face, rotating prism edge 2px |
| A | 매우 중요 (≤5) | diagonal guilloche | champagne gold across the face, gold edge 2px |
| B | 중요 | micro grid | none on the face, emerald edge 1.5px |
| C | 관심요망 | dot matrix | none on the face, faint bronze edge 1px |
| D | 평범 | matte carbon | none, 1px matte grey edge |

The builder sets `attention`; older decks map rarity onto it (legendary R, holo A, the rest by score).
Front, top to bottom: tier badge + label · flag + country · serial → category, headline, sub-headline → impact box → outlets (`NYT · FT`) · date · 탭하여 전문 읽기.
Back: meta + 앞면 · body · outlet views · evolution · facts (outlet only, no page numbers) · 킵 / 보내기 / 패스. No country-impact section.

**Market boards.** Every pack opens with four: 미국 증시 (나스닥, S&P 500, 다우), 한국 증시 (코스피, 코스닥),
아시아 증시 (닛케이 225, 항셍, 상하이 종합), 달러와 환율 (달러인덱스, USD/CNY, USD/EUR, USD/KRW).
Each row: price, change vs the previous close and vs five sessions back, value and %. While the pack is the newest edition
the numbers refresh every 3s (`/api/quotes`, a Vercel function over Yahoo Finance) and flash up/down; once a newer edition exists
they freeze at that date's close (`종가 마감`). A kept board behaves the same in the vault. No number is ever invented: on a failed
fetch the last real values stay with `연결 지연`.

**Tilt.** Desktop ±10° / ±12° from the mouse; phones ±6° from the gyroscope, calibrated to the starting angle and low-pass filtered (0.12).
Tilt pauses while a finger drags the card. Single flat layer: no `preserve-3d`, no `translateZ`.

## 6. Gestures and controls

| | Input | Feedback | Result |
|---|---|---|---|
| Keep | drag left, the dock's 킵, `←`, `A` | mint edge from −30px, KEEP stamp | flies to x −460, rotate −18°, 300ms |
| Pass | drag right, the dock's 패스, `→`, `D` | dims from +30px (overlay, no filter), PASS stamp | flies to x 460, rotate 18°, 300ms |
| Flip | tap either face, `Space` | — | squash 110ms, swap, open 170ms |

Swipe commits, both sides alike: |dx| ≥ min(34% of card width, 115px), or |dx| ≥ 55px with |vx| ≥ 780px/s, and only when the move is
clearly sideways (|dx| > 1.25|dy|). Anything less springs back. The card follows the finger 1:1 and pivots ±18° over 200px.
The card below is drawn in full under an opaque cover that lifts when it reaches the top.

## 7. Screens

- **오늘 = the day's briefing** (`src/home.css`). Information leads the order; the look is the cards'.
  Purpose: tell you in one look what the overseas papers thought mattered today, then get you into the cards.
  Hero (date, 오늘의 브리핑, one sentence: papers, story count, how many are R/A) · the pack (DeckBox prism; 지수 N + 뉴스 N, status
  title, ONE state-based CTA: 카드 N장 넘겨 보기 / 이어서 보기 / 새 카드 N장 보기 / 처음부터 다시 보기 with a check when done; a quiet
  처음부터 다시 보기 link only mid-pack; no stat chips, sector bar or read count, which repeated the pack and the section packs;
  no market tiles on home, the index boards stay the first cards of the pack) ·
  핵심 뉴스: every R/A story in one sideways row (native scroll-snap, 86% wide slides on phones, two per row on desktop; dots tinted by
  tier, count, prev/next). Each slide: night map at the place, tier-coloured figure, headline, summary, up to three points, outlets,
  and 언론사별 시각 behind a toggle ·
  분야별 카드팩: one static pack per section (sector colour, card count, R/A counts, top headline, read progress); tapping deals that
  section's cards in the deck session like the day's pack (only the unread ones when part-read).
  Cards wear black stock, the tier pattern, a 3px tier line on top and a tier glow for R/A. Opening a story marks it read.
  Desktop: the pack sits sticky in a 340px right column; section packs go three to a row. `NewsCard.thumbnail` replaces the map when present.
- **Refill.** Unread = the day's cards − seen. When cards arrive after the pack was opened, the home's card row reads `새 카드 N장 넘겨보기` and opens only those N. The deck is re-fetched every 5 min and on focus.
- **Deck session** (full screen, home hidden underneath) — opening → one card at a time → summary.
- **보관함** — 이슈 타임라인 팩 (read or kept cards grouped by storyline, or by sector + shared key words, oldest first) · kept / read by sector, market boards on their own shelf.
- **친구** — hidden (with share-to-friend lists, reactions and "friends who saw this") while `SOCIAL = false` in `src/store.tsx`; friends are sample data until accounts exist. Sharing is a link only.
  When it returns: compact circle (14px gaps) · cards friends reacted to, ranked by kept×2 + read with `#1…` badges · who reacted behind a `지은 외 N명` toggle · cards I sent.

- **언론사별 시각** (reading view and the home's toggle): each outlet's take, with the facts that outlet reported listed under it;
  a fact from an outlet with no take gets its own entry. There is no separate 근거 section.
- **Index cards** (market boards): prices at 17–20px; under each, the move in words first (어제보다 올랐어요 / 내렸어요, 주간으로는
  올랐어요 / 내렸어요) and the change after it.
- **UI copy** follows Toss's UX writing guide: 해요체 everywhere, active voice, positive phrasing, no 시/께 honorifics, no stacked nouns.
  News text from the papers is never rewritten.

## 8. Motion

| What | Curve | Time |
|---|---|---|
| UI enter | `--ease-out` | 200–300ms |
| Sheets | spring 380/34 | — |
| Deck opening | cover zooms 380ms, splits 420ms (R inside: shockwave rings), stack deals in, spring 340/26 | ~1s |
| Rails | 26px/s linear, paused on hover / touch / focus, resume 2.5s after | loop |
| Pack prism | conic light angle and specular follow pointer or scroll | per frame |
| Card edges | R/A/B/C prism edge rotates 6–11s | loop |
| Market numbers | up/down wash fades out | 900ms |
| Tabs | sliding pill (`layoutId`), screens fade-rise | spring |

Keyboard actions do not animate. Hover shifts only on fine pointers. Reduced motion never switches motion off: tilt drops to 40%, loops slow down.

## 9. Data

`public/decks/<date>.json` (built by `News-Bot/deck/deck_builder.py` on the mini PC): cards carry `category`, `attention` (R–D),
`storyline`, `country {code,name}`, `location`, `figure`, `facts[src]` (outlet only), `perspectives`. Same-day rebuilds keep card ids,
so a refill only adds. Market boards are not in the JSON; the app adds them to every pack (`src/lib/market.ts`).
