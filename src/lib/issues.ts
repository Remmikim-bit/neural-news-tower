import type { Category, NewsCard } from '../types'
import { categoryOf, isMarket, outletsOf, tierOf, type Tier } from './tier'

/* An issue is the same story followed over days. Its weight on a day is how important that day's cards were, plus how
 * many papers carried it: that is what makes a ribbon thick or thin and moves a card across the board. */
export interface Item { card: NewsCard; date: string }
export interface Issue { id: string; label: string; category: Category; items: Item[]; weights: number[] }
export type Phase = 'new' | 'up' | 'steady' | 'down' | 'quiet'

const POINT: Record<Tier, number> = { R: 8, A: 5, B: 3, C: 2, D: 1 }
const weigh = (cards: NewsCard[]) => cards.length ? cards.reduce((n, c) => n + POINT[tierOf(c)], 0) + new Set(cards.flatMap(outletsOf)).size - 1 : 0

// country names and headline filler say nothing about which story it is
const STOP = new Set(['미국', '중국', '일본', '한국', '러시아', '유럽', '영국', '프랑스', '트럼프', '시진핑', '대한', '정부', '관련', '발표', '논란', '가능성', '추진', '확대', '우려', '전망', '합의', '결정', '대통령', '총리', '글로벌', '개시', '위기', '압박', '이후', '최대', '사상'])
function words(c: NewsCard) {
  const raw = `${c.title} ${c.topic === c.title ? '' : c.topic}`.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
    .map(w => (w.length > 2 ? w.replace(/(은|는|이|가|을|를|의|에|과|와|로|으로|에서|도)$/u, '') : w))
  const one = new Set(raw.filter(w => w.length >= 2 && !STOP.has(w)))
  const two = new Set(raw.slice(1).map((w, i) => (one.has(raw[i]) && !/^\d/.test(w) ? `${raw[i]} ${w}` : '')).filter(Boolean))
  return { one, two }
}
const shared = (a: Set<string>, b: Set<string>) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n }

/** Same storyline, same event, two words in common, or a name in common ("젠슨 황"), checked against each card of the issue. */
export function issuesOf(all: Item[], days: string[]): Issue[] {
  const items = all.filter(x => !isMarket(x.card) && days.includes(x.date)).sort((a, b) => a.date.localeCompare(b.date))
  const found: { items: Item[]; w: ReturnType<typeof words>[] }[] = []
  for (const x of items) {
    const c = x.card, w = words(c)
    const same = (o: NewsCard, ow: ReturnType<typeof words>) =>
      (!!c.storyline && c.storyline === o.storyline) || (c.event ?? c.id) === (o.event ?? o.id)
      || (categoryOf(c) === categoryOf(o) && (shared(w.one, ow.one) >= 2 || shared(w.two, ow.two) >= 1))
    const home = found.find(f => f.items.some((y, i) => same(y.card, f.w[i])))
    if (home) { home.items.push(x); home.w.push(w) } else found.push({ items: [x], w: [w] })
  }
  return found.map(f => {
    const top = [...f.items].sort((a, b) => POINT[tierOf(b.card)] - POINT[tierOf(a.card)] || b.date.localeCompare(a.date))[0].card
    return { id: f.items[0].card.id, label: top.title, category: categoryOf(top), items: f.items, weights: days.map(d => weigh(f.items.filter(x => x.date === d).map(x => x.card))) }
  })
}

// words every other headline has: they never tie a headline to a story on their own
const HEADLINE = new Set(['속보', '단독', '영상', '현장영상', '종합', '법안', '통과', '대표', '위원장', '국무위원장', '장관', '정상', '회담', '방문', '경고', '촉구', '사건', '공격', '대응', '강화', '시장', '경제', '정책', '전쟁', '무기', '행정부', '정부', '발전', '세계', '국제', '사망', '첫'])
const plain = (s: Set<string>) => new Set([...s].filter(w => !HEADLINE.has(w) && ![...HEADLINE].some(h => w.startsWith(`${h} `) || w.endsWith(` ${h}`))))

/** The issue a headline continues: two words in common, or the name a card of the issue opens with (김정은, 포드) when at
 *  most two stories have it. A country or a common noun alone (이스라엘, 반도체) is never enough. The closest comes first. */
export function issueOfHeadline(title: string, issues: Issue[]): Issue | null {
  const w = words({ title, topic: title } as NewsCard), one = plain(w.one), two = plain(w.two)
  const countries = new Set([...issues.flatMap(i => i.items.map(x => x.card.country?.name.slice(0, 2) ?? '')), ...'북한 남한 한국 미국 중국 일본 러시 우크 이란 이스 대만 유럽 영국 독일 프랑 인도 가자'.split(' ')])
  const bags = issues.map(i => {
    const b = i.items.map(x => words(x.card))
    // the word a title opens with, cut the same way as every other word (김정은 -> 김정)
    const lead = i.items.map(x => { const f = x.card.title.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/)[0] ?? ''; return [...words({ title: f, topic: f } as NewsCard).one][0] ?? '' })
      .filter(n => n.length >= 2 && !/^[A-Za-z]{1,4}$/.test(n) && !countries.has(n.slice(0, 2)))   // AI, EU: acronyms are topics, not names
    return { i, one: plain(new Set(b.flatMap(o => [...o.one]))), two: plain(new Set(b.flatMap(o => [...o.two]))), lead: new Set(lead) }
  })
  const named = (word: string) => bags.filter(b => b.lead.has(word)).length
  let best: Issue | null = null, most = 0
  for (const b of bags) {
    const same = [...one].filter(x => b.one.has(x)), pairs = shared(two, b.two), name = same.some(x => b.lead.has(x) && named(x) <= 2)
    const n = same.length + 2 * pairs + (name ? 1 : 0)
    if ((same.length >= 2 || pairs >= 1 || name) && n > most) { best = b.i; most = n }
  }
  return best
}

/** Where an issue stands on a day; null before it appears, and once it has been quiet for three briefings. */
export function phaseOf(w: number[], t: number): Phase | null {
  const first = w.findIndex(x => x > 0)
  if (first < 0 || t < first) return null
  if (w[t] === 0) { let q = 0; while (q <= t && w[t - q] === 0) q++; return q > 3 ? null : 'quiet' }
  if (t === first) return 'new'
  const before = w[t - 1]
  return w[t] > before ? 'up' : w[t] < before ? 'down' : 'steady'
}
/** Back after at least one briefing without it. */
export const returned = (w: number[], t: number) => t > 0 && w[t] > 0 && w[t - 1] === 0 && w.slice(0, t - 1).some(x => x > 0)
