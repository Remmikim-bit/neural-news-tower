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
const CATEGORY_ORDER: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']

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
  id: string
  category: Category
  label: string
  art?: string
  cards: NewsCard[]      // ordered low tier → high tier, for the reveal
  godPack: boolean       // a SIR is inside
}

/** One pack per category, in a fixed order. */
export function packsOf(deck: DailyDeck): Pack[] {
  const by = new Map<Category, NewsCard[]>()
  for (const c of deck.cards) {
    const k = categoryOf(c)
    by.set(k, [...(by.get(k) ?? []), c])
  }
  return CATEGORY_ORDER.filter(k => by.has(k)).map(k => {
    const cards = by.get(k)!.sort((a, b) => ORDER[tierOf(a)] - ORDER[tierOf(b)] || scoreOf(a) - scoreOf(b))
    const meta = deck.packs?.find(p => p.category === k)
    return { id: `${deck.date}:${k}`, category: k, label: meta?.label ?? CATEGORY_LABEL[k], art: meta?.art, cards, godPack: cards.some(c => tierOf(c) === 'SIR') }
  })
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
