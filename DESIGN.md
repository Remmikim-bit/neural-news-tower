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
| 일반 | common, rare, solemn | matte; a thin silver rim light follows the tilt |
| 홀로 포일 | holo | foil on the frame and the art window |
| SIR | legendary (≤2 a day) | full-art prism: etching + spectrum + light, gold frame |

Front, top to bottom: tier and serial · country flag and name · the key figure (art) · category · headline (≤3 lines) · hook · outlets and friends who kept it.
Back (reading mode): meta + `앞면` · why it matters · body · outlet views · evolution · facts · sticky `킵` `공유` `버리기`.

**Tilt.** Mouse: pointer position. Phone: the gyroscope (asked for on the first deck tap on iOS). A finger on the glass never moves the foil. Back face: tilt and foil locked to zero.

## 6. Gestures

| | Input | Feedback | Result |
|---|---|---|---|
| Keep | drag left, `←`, `A` | mint edge from −30px, stamp `킵` | card flies into the vault counter |
| Pass | drag right, `→`, `D` | greys out from +30px, stamp `패스` | card falls away right |
| Flip | tap the card (either face), `Space` | — | 300ms turn, ease-in-out |

Scrolling the back never flips or swipes: a tap is under 10px and 300ms.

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
| Deck opening | fan 380ms, hold 260ms, gather 300ms, flip 300ms; tap skips | ~1.3s |

Keyboard actions do not animate. Decorative loops only on the card in hand. Hover shifts only on fine pointers.

## 9. Data

`public/decks/<date>.json` (built by `News-Bot/deck/deck_builder.py` on the mini PC):
cards carry `category`, `country {code,name}`, `location`, `rarity`, `figure`, `facts[src]`, `perspectives`;
`packs[]` carry the category label, count and generated `art`.
