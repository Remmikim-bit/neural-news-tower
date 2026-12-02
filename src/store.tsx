import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DailyDeck, NewsCard } from './types'
import { marketCards, marketFromId } from './lib/market'

export interface Persisted {
  seen: Record<string, number>          // cardId -> when read
  starred: Record<string, true>         // the vault (kept cards)
  passed: Record<string, true>
  streakDays: string[]
  owner: string | null                  // the account these records belong to; null: a guest's
  dirty: Record<string, true>           // cards changed here and not yet saved to the account
  packIds: Record<string, string[]>     // edition date -> card ids the pack held when last opened (to spot refills)
}

const KEY = 'newsdeck:v3'
const empty: Persisted = { seen: {}, starred: {}, passed: {}, owner: null, dirty: {}, streakDays: [], packIds: {} }

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : empty
  } catch {
    return empty
  }
}

export interface Row { card_id: string; seen: string | null; kept: boolean; passed: boolean }
export const rowOf = (s: Persisted, id: string): Row => ({ card_id: id, seen: s.seen[id] ? new Date(s.seen[id]).toISOString() : null, kept: !!s.starred[id], passed: !!s.passed[id] })

/** The account's records meet this device's. First login adds what was read here as a guest; after that the account
 *  decides, except for changes still waiting to be sent and cards the server does not have. Another person's records
 *  left on this device never go into the new account. */
export function mergeServer(s: Persisted, rows: Row[], have: Set<string>, uid: string): Persisted {
  const other = s.owner !== null && s.owner !== uid
  const out: Persisted = { ...s, owner: uid, dirty: other ? {} : { ...s.dirty }, seen: {}, starred: {}, passed: {} }
  const put = (r: Row) => {
    delete out.seen[r.card_id]; delete out.starred[r.card_id]; delete out.passed[r.card_id]
    if (r.seen) out.seen[r.card_id] = Date.parse(r.seen)
    if (r.kept) out.starred[r.card_id] = true
    if (r.passed) out.passed[r.card_id] = true
  }
  const server = new Map(rows.map(r => [r.card_id, r]))
  rows.forEach(put)
  if (other) return out
  for (const id of new Set([...Object.keys(s.seen), ...Object.keys(s.starred), ...Object.keys(s.passed), ...Object.keys(s.dirty)])) {
    const l = rowOf(s, id), r = server.get(id)
    if (s.owner === null) {
      const kept = l.kept || !!r?.kept
      put({ card_id: id, seen: r?.seen ?? l.seen, kept, passed: !kept && (l.passed || !!r?.passed) })
      out.dirty[id] = true
    } else if (s.dirty[id] || !have.has(id)) put(l)
  }
  return out
}

export interface Archived { card: NewsCard; date: string }

interface Store extends Persisted {
  deck: DailyDeck | null
  latestDate: string | null             // the newest edition: its market boards are live
  /** every edition there is, newest first */
  dates: string[]
  /** the edition on screen; null goes back to the newest. Changes the address (?d=) without reloading, so back and links work */
  goDate: (d: string | null) => void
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
  sync: (f: (s: Persisted) => Persisted) => void
  /** the rows as they are now, for the account */
  snapshot: (ids: string[]) => Row[]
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
  const [dates, setDates] = useState<string[]>([])
  // the edition being looked at: one value for the whole app, so other screens can follow it later
  const [view, setView] = useState<string | null>(() => new URLSearchParams(location.search).get('d'))
  const opened = useRef(false)
  useEffect(() => {
    const pop = () => setView(new URLSearchParams(location.search).get('d'))
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const wantDate = view
    const get = (u: string) => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    let alive = true
    let first = !opened.current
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
          opened.current = true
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
      .then((i: { dates?: string[] }) => { if (alive) setDates([...(i.dates ?? [])].sort().reverse()); return Promise.all((i.dates ?? []).slice(0, 30).map(dt => get(`/decks/${dt}.json`).catch(() => null))) })
      .then(ds => { if (alive) setPast(ds.filter(Boolean) as DailyDeck[]) })
      .catch(() => {})
    return () => { alive = false; clearInterval(every); document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back) }
  }, [view])

  const goDate = useCallback((d: string | null) => {
    const want = d && d !== latestDate ? d : null
    history.pushState(null, '', want ? `/?d=${want}` : '/')
    const ready = want ? past.find(x => x.date === want) : null
    if (ready) setDeck(ready)          // already here: no wait
    setView(want)
  }, [latestDate, past])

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
    return { ...s, seen: { ...s.seen, [id]: Date.now() }, streakDays, dirty: { ...s.dirty, [id]: true } }
  }), [])
  const keep = useCallback((id: string) => setP(s => {
    const passed = { ...s.passed }; delete passed[id]
    return { ...s, starred: { ...s.starred, [id]: true }, passed, dirty: { ...s.dirty, [id]: true } }
  }), [])
  const pass = useCallback((id: string) => setP(s => ({ ...s, passed: { ...s.passed, [id]: true }, dirty: { ...s.dirty, [id]: true } })), [])
  const restore = useCallback((id: string, was: { kept: boolean; passed: boolean }) => setP(s => {
    const starred = { ...s.starred }, passed = { ...s.passed }
    if (was.kept) starred[id] = true; else delete starred[id]
    if (was.passed) passed[id] = true; else delete passed[id]
    return { ...s, starred, passed, dirty: { ...s.dirty, [id]: true } }
  }), [])
  const toggleStar = useCallback((id: string) => setP(s => {
    const starred = { ...s.starred }
    if (starred[id]) delete starred[id]; else starred[id] = true
    return { ...s, starred, dirty: { ...s.dirty, [id]: true } }
  }), [])
  const resetProgress = useCallback(() => setP(s => ({ ...empty, owner: s.owner })), [])
  const cur = useRef(p)
  cur.current = p
  const snapshot = useCallback((ids: string[]) => ids.map(id => rowOf(cur.current, id)), [])
  const notePack = useCallback((date: string, ids: string[]) => setP(s => {
    const cur = s.packIds[date] ?? []
    return ids.every(i => cur.includes(i)) ? s : { ...s, packIds: { ...s.packIds, [date]: [...new Set([...cur, ...ids])] } }
  }), [])

  const value = useMemo<Store>(() => ({
    ...p, deck, error, openCard, setOpenCard, markSeen, keep, pass, restore, toggleStar, sync: setP, snapshot, resetProgress,
    latestDate, archive, findCard, notePack, dates, goDate,
  }), [p, deck, error, openCard, markSeen, keep, pass, restore, toggleStar, snapshot, resetProgress, latestDate, archive, findCard, notePack, dates, goDate])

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
