import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DailyDeck, NewsCard } from './types'

export type Reaction = '🔥' | '😮' | '🤔' | '👍'
export const REACTIONS: Reaction[] = ['🔥', '😮', '🤔', '👍']

interface Persisted {
  seen: Record<string, number>        // cardId -> timestamp
  starred: Record<string, true>
  reactions: Record<string, Reaction>
  packsOpened: Record<string, true>   // date -> opened
  streakDays: string[]
}

const KEY = 'newsdeck:v1'
const empty: Persisted = { seen: {}, starred: {}, reactions: {}, packsOpened: {}, streakDays: [] }

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : empty
  } catch {
    return empty
  }
}

// --- sample friends until real accounts exist -----------------------------
export interface Friend { id: string; name: string; avatar: string; seen: string[]; reactions: Record<string, Reaction> }
export const FRIENDS: Friend[] = [
  { id: 'f1', name: '지은', avatar: '🦊', seen: ['ai-selloff', 'tariffs', 'nvidia-huang', 'fed-pce', 'gold'], reactions: { 'nvidia-huang': '🔥', tariffs: '😮' } },
  { id: 'f2', name: '민수', avatar: '🐻', seen: ['tariffs', 'nk-swiss', 'midterms', 'ai-selloff', 'spy-breach'], reactions: { 'nk-swiss': '🤔', 'ai-selloff': '😮' } },
  { id: 'f3', name: '태호', avatar: '🐧', seen: ['ai-selloff', 'anthropic-ipo', 'nvidia-huang', 'tariffs'], reactions: { 'anthropic-ipo': '🔥' } },
  { id: 'f4', name: '서연', avatar: '🐰', seen: ['perfume-cartel', 'pakistan-space', 'tariffs', 'russia-losses'], reactions: { 'pakistan-space': '😮' } },
]

interface Store extends Persisted {
  deck: DailyDeck | null
  error: string | null
  openCard: NewsCard | null
  setOpenCard: (c: NewsCard | null) => void
  markSeen: (id: string) => void
  toggleStar: (id: string) => void
  react: (id: string, r: Reaction) => void
  markPackOpened: (date: string) => void
  resetProgress: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Persisted>(load)
  const [deck, setDeck] = useState<DailyDeck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openCard, setOpenCard] = useState<NewsCard | null>(null)

  useEffect(() => {
    fetch('/decks/latest.json')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((idx: { date: string }) => fetch(`/decks/${idx.date}.json`))
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setDeck)
      .catch(e => setError(String(e)))
  }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode */ }
  }, [p])

  const markSeen = useCallback((id: string) => setP(s => {
    if (s.seen[id]) return s
    const today = new Date().toISOString().slice(0, 10)
    const streakDays = s.streakDays.includes(today) ? s.streakDays : [...s.streakDays, today]
    return { ...s, seen: { ...s.seen, [id]: Date.now() }, streakDays }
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
  const markPackOpened = useCallback((date: string) => setP(s => ({ ...s, packsOpened: { ...s.packsOpened, [date]: true } })), [])
  const resetProgress = useCallback(() => setP(empty), [])

  const value = useMemo<Store>(() => ({
    ...p, deck, error, openCard, setOpenCard, markSeen, toggleStar, react, markPackOpened, resetProgress,
  }), [p, deck, error, openCard, markSeen, toggleStar, react, markPackOpened, resetProgress])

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

export function friendsWhoSaw(id: string) {
  return FRIENDS.filter(f => f.seen.includes(id))
}

export function similarCards(card: NewsCard, all: NewsCard[], n = 4) {
  return all
    .filter(c => c.id !== card.id)
    .map(c => ({ c, score: (c.topic === card.topic ? 3 : 0) + c.types.filter(t => card.types.includes(t)).length }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(x => x.c)
}
