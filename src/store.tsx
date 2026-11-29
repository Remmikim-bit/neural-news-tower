import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DailyDeck, NewsCard } from './types'
import { marketCards, marketFromId } from './lib/market'

export type Reaction = '중요해' | '놀랐어' | '글쎄' | '공감'
export const REACTIONS: Reaction[] = ['중요해', '놀랐어', '글쎄', '공감']

interface Persisted {
  seen: Record<string, number>          // cardId -> when read
  starred: Record<string, true>         // the vault (kept cards)
  passed: Record<string, true>
  reactions: Record<string, Reaction>
  sent: Record<string, string[]>        // cardId -> friend ids it was sent to
  streakDays: string[]
  packIds: Record<string, string[]>     // edition date -> card ids the pack held when last opened (to spot refills)
}

const KEY = 'newsdeck:v3'
const empty: Persisted = { seen: {}, starred: {}, passed: {}, reactions: {}, sent: {}, streakDays: [], packIds: {} }

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : empty
  } catch {
    return empty
  }
}

/** Friends are sample data until accounts exist; everything social stays hidden until then. */
export const SOCIAL = false

// --- friends: a sample circle until accounts exist ------------------------------------------
// Each friend's activity is derived from the card ids, so it works with any day's deck.
export interface Friend { id: string; name: string }
export const FRIENDS: Friend[] = [
  { id: 'f1', name: '지은' }, { id: 'f2', name: '민수' }, { id: 'f3', name: '태호' }, { id: 'f4', name: '서연' },
]
export type FriendState = 'kept' | 'read'

function hash(s: string) {
  let h = 2166136261
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}
/** What each friend did with a card: kept it, read it, or nothing. */
export function friendStates(card: NewsCard): { friend: Friend; state: FriendState }[] {
  const weight = card.rarity === 'legendary' ? 3 : card.rarity === 'holo' ? 2 : 1
  return FRIENDS.flatMap((f): { friend: Friend; state: FriendState }[] => {
    const r = hash(f.id + card.id) % 10
    if (r < weight) return [{ friend: f, state: 'kept' }]
    if (r < weight * 2 + 1) return [{ friend: f, state: 'read' }]
    return []
  })
}

export interface Archived { card: NewsCard; date: string }

interface Store extends Persisted {
  deck: DailyDeck | null
  latestDate: string | null             // the newest edition: its market boards are live
  archive: Archived[]                   // every card of every edition, market boards included
  findCard: (id: string) => Archived | null
  notePack: (date: string, ids: string[]) => void
  error: string | null
  openCard: NewsCard | null
  setOpenCard: (c: NewsCard | null) => void
  markSeen: (id: string) => void
  keep: (id: string) => void
  pass: (id: string) => void
  /** undo a keep or a pass: put the card's vault and pass marks back as they were */
  restore: (id: string, was: { kept: boolean; passed: boolean }) => void
  toggleStar: (id: string) => void
  react: (id: string, r: Reaction) => void
  sendTo: (id: string, friendId: string) => void
  resetProgress: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Persisted>(load)
  const [deck, setDeck] = useState<DailyDeck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openCard, setOpenCard] = useState<NewsCard | null>(null)

  const [latestDate, setLatestDate] = useState<string | null>(null)
  const [past, setPast] = useState<DailyDeck[]>([])

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const wantDate = q.get('d')
    const get = (u: string) => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    let alive = true
    let first = true
    const sync = () => get('/decks/latest.json')
      .then((i: { date: string }) => {
        if (!alive) return
        setLatestDate(i.date)
        return get(`/decks/${wantDate ?? i.date}.json`)
      })
      .then((d?: DailyDeck) => {
        if (!alive || !d) return
        // same day, more cards: the pack refills. Keep the object when nothing changed.
        setDeck(cur => (cur && cur.date === d.date && cur.cards.length === d.cards.length && cur.generatedAt === d.generatedAt ? cur : d))
        if (first) {
          first = false
          const id = q.get('card')
          const c = id && ([...marketCards(d.date), ...d.cards].find(x => x.id === id))
          if (c) setOpenCard(c)
        }
      })
      .catch(e => { if (first) setError(String(e)) })
    void sync()
    // the day's deck is rebuilt when papers arrive: look again every five minutes and whenever the app comes back
    const every = window.setInterval(sync, 5 * 60 * 1000)
    const back = () => { if (!document.hidden) void sync() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    get('/decks/index.json')
      .then((i: { dates?: string[] }) => Promise.all((i.dates ?? []).slice(0, 30).map(dt => get(`/decks/${dt}.json`).catch(() => null))))
      .then(ds => { if (alive) setPast(ds.filter(Boolean) as DailyDeck[]) })
      .catch(() => {})
    return () => { alive = false; clearInterval(every); document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back) }
  }, [])

  const archive = useMemo<Archived[]>(() => {
    const decks = new Map(past.map(d => [d.date, d]))
    if (deck) decks.set(deck.date, deck)
    return [...decks.values()].sort((x, y) => y.date.localeCompare(x.date))
      .flatMap(d => [...marketCards(d.date), ...d.cards].map(card => ({ card, date: d.date })))
  }, [past, deck])
  const findCard = useCallback((id: string) => archive.find(x => x.card.id === id) ?? marketFromId(id), [archive])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode */ }
  }, [p])

  const markSeen = useCallback((id: string) => setP(s => {
    if (s.seen[id]) return s
    const today = new Date().toISOString().slice(0, 10)
    const streakDays = s.streakDays.includes(today) ? s.streakDays : [...s.streakDays, today]
    return { ...s, seen: { ...s.seen, [id]: Date.now() }, streakDays }
  }), [])
  const keep = useCallback((id: string) => setP(s => {
    const passed = { ...s.passed }; delete passed[id]
    return { ...s, starred: { ...s.starred, [id]: true }, passed }
  }), [])
  const pass = useCallback((id: string) => setP(s => ({ ...s, passed: { ...s.passed, [id]: true } })), [])
  const restore = useCallback((id: string, was: { kept: boolean; passed: boolean }) => setP(s => {
    const starred = { ...s.starred }, passed = { ...s.passed }
    if (was.kept) starred[id] = true; else delete starred[id]
    if (was.passed) passed[id] = true; else delete passed[id]
    return { ...s, starred, passed }
  }), [])
  const toggleStar = useCallback((id: string) => setP(s => {
    const starred = { ...s.starred }
    if (starred[id]) delete starred[id]; else starred[id] = true
    return { ...s, starred }
  }), [])
  const react = useCallback((id: string, r: Reaction) => setP(s => {
    const reactions = { ...s.reactions }
    if (reactions[id] === r) delete reactions[id]; else reactions[id] = r
    return { ...s, reactions }
  }), [])
  const sendTo = useCallback((id: string, friendId: string) => setP(s => {
    const cur = s.sent[id] ?? []
    return cur.includes(friendId) ? s : { ...s, sent: { ...s.sent, [id]: [...cur, friendId] } }
  }), [])
  const resetProgress = useCallback(() => setP(empty), [])
  const notePack = useCallback((date: string, ids: string[]) => setP(s => {
    const cur = s.packIds[date] ?? []
    return ids.every(i => cur.includes(i)) ? s : { ...s, packIds: { ...s.packIds, [date]: [...new Set([...cur, ...ids])] } }
  }), [])

  const value = useMemo<Store>(() => ({
    ...p, deck, error, openCard, setOpenCard, markSeen, keep, pass, restore, toggleStar, react, sendTo, resetProgress,
    latestDate, archive, findCard, notePack,
  }), [p, deck, error, openCard, markSeen, keep, pass, restore, toggleStar, react, sendTo, resetProgress, latestDate, archive, findCard, notePack])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider missing')
  return s
}

export function streakCount(days: string[]): number {
  const set = new Set(days)
  let n = 0
  const d = new Date()
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

export function similarCards(card: NewsCard, all: NewsCard[], n = 4) {
  return all
    .filter(c => c.id !== card.id && c.kind !== 'market')
    .map(c => ({ c, score: (c.topic === card.topic ? 3 : 0) + (c.category && c.category === card.category ? 1 : 0) + c.types.filter(t => card.types.includes(t)).length }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(x => x.c)
}
