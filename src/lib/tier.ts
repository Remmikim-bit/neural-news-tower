import type { Category, DailyDeck, NewsCard, TypeKey } from '../types'

export type Tier = 'COMMON' | 'HOLO' | 'SIR'

export const TIER_LABEL: Record<Tier, string> = { COMMON: '일반', HOLO: '홀로 포일', SIR: 'SIR' }

const HOT_WORDS = ['속보', '급락', '급등', '관세', '전쟁', '침공', '금리', '폭락', '탄핵', 'breaking']

/** Importance score when the data carries no rarity: outlets, Korea relevance, hot words, evolution. */
export function scoreOf(card: NewsCard): number {
  const outlets = new Set(card.perspectives.map(p => p.outlet)).size
  const hot = HOT_WORDS.some(w => `${card.title} ${card.hook}`.toLowerCase().includes(w)) ? 2 : 0
  return outlets * 2 + (card.korea ? 2 : 0) + hot + (card.evolution?.stage ?? 0)
}

/** Three foil tiers from the deck's rarity; solemn stories never shine. */
export function tierOf(card: NewsCard): Tier {
  if (card.solemn) return 'COMMON'
  if (card.rarity === 'legendary') return 'SIR'
  if (card.rarity === 'holo') return 'HOLO'
  if (card.rarity) return 'COMMON'
  const s = scoreOf(card)
  return s >= 8 ? 'SIR' : s >= 5 ? 'HOLO' : 'COMMON'
}
const ORDER: Record<Tier, number> = { COMMON: 0, HOLO: 1, SIR: 2 }

export const CATEGORY_LABEL: Record<Category, string> = {
  economy: '경제', politics: '정치', world: '국제', security: '안보·군사', tech: '기술', society: '사회·문화',
}

/** Old decks have no category: infer one from the card's types. */
const FROM_TYPE: Partial<Record<TypeKey, Category>> = {
  markets: 'economy', rates: 'economy', commodity: 'economy', tariff: 'economy',
  politics: 'politics', law: 'politics', security: 'security', nk: 'security',
  ai: 'tech', semis: 'tech', space: 'tech',
}
export const categoryOf = (c: NewsCard): Category => c.category ?? FROM_TYPE[c.types[0]] ?? 'world'

/** Outlet names as printed on the card. */
const SHORT: Record<string, string> = { 'Financial Times': 'FT', 'FT ME': 'FT', 'FT Asia': 'FT', 'The New York Times': 'NYT', 'New York Times': 'NYT', 'Wall Street Journal': 'WSJ', 'The Wall Street Journal': 'WSJ', 'Washington Post': 'WaPo', 'The Washington Post': 'WaPo' }
export const outletShort = (o: string) => SHORT[o] ?? o
export const outletsOf = (c: NewsCard) => [...new Set(c.perspectives.map(p => outletShort(p.outlet)))]

export interface Pack {
  id: string             // the edition date
  date: string
  label: string
  cards: NewsCard[]      // ordered low tier → high tier, for the reveal
  godPack: boolean       // a SIR is inside
  holo: number           // how many 홀로 cards
  sir: number            // how many SIR cards
  shine: 0 | 1 | 2 | 3   // how much the pack itself shines, from its rare cards
}

/** One pack a day. Cards inside are told apart by sector and country, not split into packs. */
export function packOf(deck: DailyDeck): Pack {
  const cards = [...deck.cards].sort((a, b) => ORDER[tierOf(a)] - ORDER[tierOf(b)] || scoreOf(a) - scoreOf(b))
  const holo = cards.filter(c => tierOf(c) === 'HOLO').length
  const sir = cards.filter(c => tierOf(c) === 'SIR').length
  const rare = holo + sir * 3
  const shine = sir > 0 && rare >= 6 ? 3 : rare >= 4 ? 2 : rare >= 1 ? 1 : 0
  const [, m, d] = deck.date.split('-')
  return { id: deck.date, date: deck.date, label: `${Number(m)}월 ${Number(d)}일 팩`, cards, godPack: sir > 0, holo, sir, shine: shine as Pack['shine'] }
}
/** Kept for callers that list packs: a day is one pack. */
export const packsOf = (deck: DailyDeck): Pack[] => [packOf(deck)]

/** How a pack breaks down: sector counts and country counts, largest first. */
export function breakdown(cards: NewsCard[]) {
  const sec = new Map<Category, number>()
  const cty = new Map<string, { code: string; name: string; n: number }>()
  for (const c of cards) {
    const k = categoryOf(c)
    sec.set(k, (sec.get(k) ?? 0) + 1)
    if (c.country) {
      const cur = cty.get(c.country.code) ?? { ...c.country, n: 0 }
      cur.n++
      cty.set(c.country.code, cur)
    }
  }
  return {
    sectors: [...sec].map(([k, n]) => ({ key: k, label: CATEGORY_LABEL[k], n })).sort((a, b) => b.n - a.n),
    countries: [...cty.values()].sort((a, b) => b.n - a.n),
  }
}

/** Shorten big plain numbers for small cards: "700,000+" → "70만+", "1,200,000,000" → "12억". Symbols and units stay. */
export function shortFigure(fig: string): string {
  const m = fig.match(/^([+−-]?)([\d,]+)(\+?)$/)
  if (!m) return fig
  const n = Number(m[2].replace(/,/g, ''))
  if (!Number.isFinite(n) || n < 10000) return fig
  const fmt = (v: number) => (v >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString())
  const body = n >= 1e8 ? `${fmt(n / 1e8)}억` : `${fmt(n / 1e4)}만`
  return `${m[1]}${body}${m[3]}`
}
