# NewsDeck — Design System

Locked system for the app. Code and this file must agree; change one, change the other.
Built under Hallmark's Floor (`/hallmark`, app scope): tokens only, no tracked-caps labels, no emoji icons,
no purple-to-blue gradient, every animation has a reduced-motion path.

## 1. What it is

해외 종이신문 하루치를 **분야별 카드 덱**으로 받는다. 덱을 열고, 한 장씩 넘기며 킵하거나 버리고,
뒤집어서 정독하고, 친구에게 보낸다.

**Signature:** the deck shelf. Each category is a physical stack whose thickness is its card count,
wearing that day's generated artwork, with the date and the count set large. Opening one fans the cards out.

## 2. Principles

1. **Darkness creates focus.** One lit object per screen: the shelf's next deck, or the card in hand.
2. **Foil signals news value.** Three tiers, and the brightest foil only on the day's two biggest stories.
3. **Front for the hit, back for reading.** The front tilts and shines; the back is flat, matte and quiet.
4. **The headline is never under foil.** Foil layers are masked off the lower 45% of the card.
5. **One gesture language.** Tap flips, both ways. Left keeps, right passes. Nothing else is a gesture.

## 3. Colour

| Token | Value | Use |
|---|---|---|
| `--bg-void` | `#06070A` | canvas |
| `--bg-spotlight` | radial `#151926 → #06070A` | the light behind the lit object |
| `--card-front` | `#0E1017` | card front (foil reads best here) |
| `--card-back` | `#12151E` | card back, sheets |
| `--ink-headline` | `oklch(98.2% 0.005 255)` (≈ `#F8FAFC`) | headlines |
| `--ink-body` | `#CBD5E1` | reading text |
| `--ink-meta` | `oklch(56% 0.035 258)` (≈ `#64748B`) | outlet, date, serial |
| `--signal-keep` | `#00F5A0` | keep, the vault, focus |
| `--signal-drop` | `#FF3B5C` | pass |
| `--sir-gold` | `#F5D06B` | SIR tier only |

Foil inks: rose, gold, mint, cyan — never violet next to blue. All values live in `src/tokens.css`.

## 4. Type

- **Pretendard Variable** for everything people read. Headline 800, −0.03em, 1.28; body 400, 16px, 1.75.
- **JetBrains Mono** only for numbers that are the material: card serials and figures in the HUD. Untracked, never uppercase labels.
- Labels and meta: Pretendard 13px, sentence case, `--ink-meta`.

## 5. Card

| Tier | From data | Front |
|---|---|---|
| 일반 | common, rare | **paper**: warm off-white `#F4F1EA`, ink `#111318`, a soft gloss that follows the light |
| 홀로 포일 | holo | **dark chrome**: silver rim, fine etching, a white specular band drifting diagonally |
| SIR | legendary (≤2 a day) | dark chrome with a gold edge, stronger specular, gold figure |
| 추모 | solemn: only when people's deaths are the story (not strikes or sanctions) | paper in greyscale |

Front, top to bottom: one meta line (tier · flag + country · serial) → category, headline (≤4 lines), sub-headline → a bordered impact box (figure + what it is) → source · date · 탭하여 전문 읽기.
No rainbow inks: chrome cards use silver and white specular light only. Foil never covers the headline (masked off the lower half).
Back (reading mode): meta + 앞면 · why it matters · body (paragraphs float in, 45ms apart) · outlet views · evolution · facts · sticky 킵 / 보내기 / 패스.

**Tilt.** ±10° / ±12°, perspective 1200px, spring 260/22, driven by motion values (no React renders). Mouse on desktop; gyroscope on phones (a finger on the glass is for swiping, so it never drives the light). The top card breathes (y 0 → −4 → 0, 3.6s). Back face: flat.

## 6. Gestures and controls

| | Input | Feedback | Result |
|---|---|---|---|
| Keep | drag left, the dock's 킵, `←`, `A` | mint edge from −30px, KEEP stamp | flies to x −440, rotate −16°, scale 0.8; the count rolls up with a mint ring |
| Pass | drag right, the dock's 패스, `→`, `D` | greys out from +30px, PASS stamp | flies to x 440, rotate 16°, greyscale |
| Flip | tap either face, `Space` | — | 300ms turn, ease-in-out |
| Read / send | the dock's 📖 / ✈ buttons (lucide BookOpen / Send) | — | detail sheet / share sheet |

Buttons fly the card exactly like a drag. The card below springs from scale 0.93, y 14 to 1, 0. Keyboard swaps without motion.
**Floating glass dock:** one capsule (pill radius, 8px padding, `--glass` with 20px blur, 1px edge, inset top highlight): 킵 + count · 📖 · ✈ · 패스 ✕. Press: scale 0.92 spring.

## 7. Screens

- **오늘** — masthead (weekday, date, papers, cards) · the next deck large · the rest of the shelf · friends' picks strip.
- **Deck session** (full screen, tabs hidden) — opening fan → one card at a time → deck summary with the next deck.
- **지도** — globe of where today's cards happened; list by country.
- **보관함** — kept cards by category, and everything read.
- **친구** — four friends, five cards they acted on as a horizontal slider, each with who kept and who read it; cards I sent.

## 8. Motion

| What | Curve | Time |
|---|---|---|
| UI enter | `--ease-out` | 200–300ms |
| Flip, morphs on screen | `--ease-in-out` | 300ms |
| Sheets | `--ease-drawer` | 260–440ms |
| Released by a finger | spring (keeps the release velocity) | — |
| Deck opening | cover zooms in 380ms, splits 420ms (SIR: silver + gold shockwave rings), then the stack deals in: y 160, scale 0.86, rotate −6° → rest, spring 340/26, 50ms apart; tap skips | ~1s |
| Sheets | spring 380/34, dim with 8px blur | — |
| Tabs | sliding pill (`layoutId`), screens fade-rise | spring |

Keyboard actions do not animate. Decorative loops only on the card in hand and the CTA sheen. Hover shifts only on fine pointers. Reduced motion never switches motion off: tilt angles drop to 40%, loops slow down.

## 9. Data

`public/decks/<date>.json` (built by `News-Bot/deck/deck_builder.py` on the mini PC):
cards carry `category`, `country {code,name}`, `location`, `rarity`, `figure`, `facts[src]`, `perspectives`;
`packs[]` carry the category label, count and generated `art`.
