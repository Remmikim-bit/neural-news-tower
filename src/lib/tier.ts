import type { NewsCard } from '../types'

export type Tier = 'COMMON' | 'HOLO' | 'SIR'

export const TIER_LABEL: Record<Tier, string> = {
  COMMON: 'COMMON',
  HOLO: 'HOLO FOIL',
  SIR: 'BREAKING SIR',
}

const HOT_WORDS = ['속보', '급락', '급등', '관세', '전쟁', '침공', '금리', '폭락', '탄핵', '사망', 'breaking']

/** Importance score when the data carries no rarity: outlets, Korea relevance, hot words, evolution. */
export function scoreOf(card: Partial<NewsCard> & { title: string }): number {
  const outlets = new Set((card.perspectives ?? []).map(p => p.outlet)).size
  const hot = HOT_WORDS.some(w => (card.title + ' ' + (card.hook ?? '')).toLowerCase().includes(w)) ? 2 : 0
  return outlets * 2 + (card.korea ? 2 : 0) + hot + (card.evolution ? card.evolution.stage : 0)
}

/** Map the deck's rarity to the three foil tiers; solemn stories never shine. */
export function tierOf(card: NewsCard): Tier {
  if (card.solemn) return 'COMMON'
  switch (card.rarity) {
    case 'legendary': return 'SIR'
    case 'holo': return 'HOLO'
    case 'rare':
    case 'common': return 'COMMON'
  }
  const s = scoreOf(card)
  return s >= 8 ? 'SIR' : s >= 5 ? 'HOLO' : 'COMMON'
}

const ORDER: Record<Tier, number> = { COMMON: 0, HOLO: 1, SIR: 2 }

export interface Pack { id: string; no: number; cards: NewsCard[]; godPack: boolean }

/**
 * Split a day's deck into packs of `size`. Cards are dealt round-robin from the most important down,
 * so the top stories spread across packs; inside a pack they are ordered low → high for the reveal.
 */
export function makePacks(date: string, cards: NewsCard[], size = 6): Pack[] {
  const n = Math.max(1, Math.ceil(cards.length / size))
  const ranked = [...cards].sort((a, b) => ORDER[tierOf(b)] - ORDER[tierOf(a)] || scoreOf(b) - scoreOf(a))
  const buckets: NewsCard[][] = Array.from({ length: n }, () => [])
  ranked.forEach((c, i) => buckets[i % n].push(c))
  return buckets.map((b, i) => {
    const sorted = b.sort((x, y) => ORDER[tierOf(x)] - ORDER[tierOf(y)])
    return { id: `${date}#${i + 1}`, no: i + 1, cards: sorted, godPack: sorted.some(c => tierOf(c) === 'SIR') }
  })
}
