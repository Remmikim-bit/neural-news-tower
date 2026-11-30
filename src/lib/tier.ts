import type { Attention, Category, DailyDeck, Fact, NewsCard, Perspective, TypeKey } from '../types'
import { marketCards } from './market'

/** 관심요구도 is the card's tier: R highest, D lowest. */
export type Tier = Attention
export const TIERS: Tier[] = ['R', 'A', 'B', 'C', 'D']
export const TIER_LABEL: Record<Tier, string> = { R: '극도로 중요', A: '매우 중요', B: '중요', C: '관심요망', D: '평범' }
export const TIER_RANK: Record<Tier, number> = { R: 4, A: 3, B: 2, C: 1, D: 0 }

const HOT_WORDS = ['속보', '급락', '급등', '관세', '전쟁', '침공', '금리', '폭락', '탄핵', 'breaking']

/** Importance score when the data carries no tier: outlets, hot words, evolution. */
export function scoreOf(card: NewsCard): number {
  const outlets = new Set(card.perspectives.map(p => p.outlet)).size
  const hot = HOT_WORDS.some(w => `${card.title} ${card.hook}`.toLowerCase().includes(w)) ? 2 : 0
  return outlets * 2 + hot + (card.evolution?.stage ?? 0)
}

export const isMarket = (c: NewsCard) => c.kind === 'market'

/** The builder sets 관심요구도; older decks map their rarity onto it. */
export function tierOf(card: NewsCard): Tier {
  if (card.attention) return card.attention
  if (isMarket(card)) return 'B'
  if (card.rarity === 'legendary') return 'R'
  if (card.rarity === 'holo') return 'A'
  const s = scoreOf(card)
  return s >= 6 ? 'B' : s >= 4 ? 'C' : 'D'
}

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
/** A source line without page numbers: "FT p.6" → "FT". */
export const sourceShort = (s: string) => outletShort(s.replace(/\s*\(?\b(p\.?\s?[A-Z]?\d+|[A-Z]\d{1,2})\b\)?/g, '').trim())

/** 언론사별 시각: each outlet's take with the facts it reported tucked under it. A fact from an outlet with no take
 *  still gets its own entry, so nothing from the old 근거 list is lost. */
export interface OutletView { outlet: string; view?: Perspective; facts: Fact[] }
export function outletViews(card: NewsCard): OutletView[] {
  const by = new Map<string, OutletView>()
  for (const p of card.perspectives) {
    const k = outletShort(p.outlet)
    if (!by.has(k)) by.set(k, { outlet: k, view: p.take ? p : undefined, facts: [] }) // no take: no view was judged, so none is shown
  }
  for (const f of card.facts) {
    const k = sourceShort(f.src)
    const v = by.get(k) ?? { outlet: k, facts: [] }
    v.facts.push(f)
    by.set(k, v)
  }
  return [...by.values()]
}

export interface Pack {
  id: string             // the edition date, or a timeline id
  date: string
  label: string
  cards: NewsCard[]      // market boards first, then news low tier → high tier, for the reveal
  counts: Record<Tier, number>
  shine: 0 | 1 | 2 | 3   // how much the pack itself shines, from its R and A cards
  dates?: Record<string, string>   // card id → edition date, for packs that span days
}

export function countTiers(cards: NewsCard[]): Record<Tier, number> {
  const n: Record<Tier, number> = { R: 0, A: 0, B: 0, C: 0, D: 0 }
  for (const c of cards) if (!isMarket(c)) n[tierOf(c)]++
  return n
}

export function shineOf(counts: Record<Tier, number>): Pack['shine'] {
  const rare = counts.A + counts.R * 3
  return counts.R > 0 && rare >= 6 ? 3 : rare >= 4 ? 2 : rare >= 1 ? 1 : 0
}

/** Other papers' cards about the same event. They are shown under the first one, never merged into its text. */
export const stackOf = (card: NewsCard, all: NewsCard[]) => all.filter(c => c.id !== card.id && (c.event ?? c.id) === (card.event ?? card.id))

/** One pack a day: the four market boards always lead, then the day's news. */
export function packOf(deck: DailyDeck): Pack {
  const ids = new Set(deck.cards.map(c => c.id))
  const news = deck.cards.filter(c => !isMarket(c) && !(c.event && ids.has(c.event)))
    .sort((a, b) => TIER_RANK[tierOf(a)] - TIER_RANK[tierOf(b)] || scoreOf(a) - scoreOf(b))
  const counts = countTiers(news)
  const [, m, d] = deck.date.split('-')
  return { id: deck.date, date: deck.date, label: `${Number(m)}월 ${Number(d)}일 팩`, cards: [...marketCards(deck.date), ...news], counts, shine: shineOf(counts) }
}
/** Kept for callers that list packs: a day is one pack. */
export const packsOf = (deck: DailyDeck): Pack[] => [packOf(deck)]

/** How a pack breaks down: sector counts and country counts, largest first. Market boards are left out. */
export function breakdown(cards: NewsCard[]) {
  const sec = new Map<Category, number>()
  const cty = new Map<string, { code: string; name: string; n: number }>()
  for (const c of cards) {
    if (isMarket(c)) continue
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

/* ---------------------------------------------------------------- issue timelines
 * Cards already read or kept, regrouped by sector and story: the storyline the builder set,
 * or shared key words when it did not. Each group is ordered as the story happened. */
const STOP = new Set(['미국', '중국', '대한', '정부', '관련', '발표', '논란', '가능성', '추진', '확대', '우려', '전망'])
function words(c: NewsCard): Set<string> {
  const raw = `${c.title} ${c.topic}`.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
  return new Set(raw.map(w => w.replace(/(은|는|이|가|을|를|의|에|과|와|로|으로|에서|도)$/u, '')).filter(w => w.length >= 2 && !STOP.has(w)))
}
const overlap = (a: Set<string>, b: Set<string>) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n }

export interface Timeline { id: string; label: string; category: Category; items: { card: NewsCard; date: string }[] }

export function timelinesOf(items: { card: NewsCard; date: string }[]): Timeline[] {
  const news = items.filter(x => !isMarket(x.card))
  const parent = news.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const w = news.map(x => words(x.card))
  for (let i = 0; i < news.length; i++) for (let j = i + 1; j < news.length; j++) {
    const a = news[i].card, b = news[j].card
    const same = a.storyline && a.storyline === b.storyline
    const near = categoryOf(a) === categoryOf(b) && (a.topic === b.topic || overlap(w[i], w[j]) >= 2)
    if (same || near) parent[find(i)] = find(j)
  }
  const groups = new Map<number, number[]>()
  news.forEach((_, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), i]))
  return [...groups.values()].filter(g => g.length >= 2).map(g => {
    const its = g.map(i => news[i]).sort((x, y) => x.date.localeCompare(y.date) || (x.card.evolution?.stage ?? 0) - (y.card.evolution?.stage ?? 0) || TIER_RANK[tierOf(y.card)] - TIER_RANK[tierOf(x.card)])
    const lead = [...its].sort((x, y) => TIER_RANK[tierOf(y.card)] - TIER_RANK[tierOf(x.card)])[0].card
    const cat = categoryOf(lead)
    return { id: `tl-${lead.storyline ?? lead.id}`, label: lead.topic, category: cat, items: its }
  }).sort((a, b) => b.items.length - a.items.length)
}
