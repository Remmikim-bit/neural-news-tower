import { useEffect, useSyncExternalStore } from 'react'
import type { MarketKey, NewsCard } from '../types'

/* ---------------------------------------------------------------- the four boards that lead every pack */
export interface Ticker { sym: string; name: string; digits: number }
export interface BoardDef { key: MarketKey; title: string; flag?: string; tickers: Ticker[] }

export const BOARDS: BoardDef[] = [
  { key: 'us', title: '미국 증시', flag: 'us', tickers: [
    { sym: '^IXIC', name: '나스닥', digits: 2 }, { sym: '^GSPC', name: 'S&P 500', digits: 2 }, { sym: '^DJI', name: '다우', digits: 2 }] },
  { key: 'kr', title: '한국 증시', flag: 'kr', tickers: [
    { sym: '^KS11', name: '코스피', digits: 2 }, { sym: '^KQ11', name: '코스닥', digits: 2 }] },
  { key: 'asia', title: '아시아 증시', tickers: [
    { sym: '^N225', name: '닛케이 225', digits: 2 }, { sym: '^HSI', name: '항셍', digits: 2 }, { sym: '000001.SS', name: '상하이 종합', digits: 2 }] },
  { key: 'fx', title: '달러와 환율', tickers: [
    { sym: 'DX-Y.NYB', name: '달러인덱스', digits: 3 }, { sym: 'CNY=X', name: 'USD/CNY', digits: 4 },
    { sym: 'EUR=X', name: 'USD/EUR', digits: 4 }, { sym: 'KRW=X', name: 'USD/KRW', digits: 2 }] },
]
export const boardOf = (k: MarketKey) => BOARDS.find(b => b.key === k)!

export const marketId = (k: MarketKey, date: string) => `mkt-${k}-${date}`

/** A market board as a card, so it deals, keeps and shares like any other. */
function boardCard(b: BoardDef, date: string): NewsCard {
  return {
    id: marketId(b.key, date), kind: 'market', market: b.key, title: b.title,
    hook: b.tickers.map(t => t.name).join(', '), rarity: 'common', types: ['markets'], category: 'economy',
    location: { name: b.title, lat: 0, lng: 0 }, bullets: [], facts: [], perspectives: [], topic: b.title, figure: '', figureLabel: '',
  }
}
export const marketCards = (date: string): NewsCard[] => BOARDS.map(b => boardCard(b, date))

/** A kept board is stored by id; rebuild it from the id alone. */
export function marketFromId(id: string): { card: NewsCard; date: string } | null {
  const m = id.match(/^mkt-(us|kr|asia|fx)-(\d{4}-\d{2}-\d{2})$/)
  if (!m) return null
  return { card: boardCard(boardOf(m[1] as MarketKey), m[2]), date: m[2] }
}

/* ---------------------------------------------------------------- quotes: live every 3s, or frozen at a day's close */
export interface Quote { sym: string; price?: number; prev?: number | null; week?: number | null; session?: string; time?: number | null; error?: string }
export interface Board { items: Quote[]; at: number; frozen: boolean; failed?: boolean }

export const LIVE_MS = 3000
const cache = new Map<string, Board>()
const subs = new Map<string, Set<() => void>>()
const users = new Map<string, number>()
const timers = new Map<string, number>()
const LS = 'newsdeck:close:'

const notify = (k: string) => subs.get(k)?.forEach(f => f())

async function load(k: string, set: MarketKey, date: string | null) {
  try {
    const r = await fetch(`/api/quotes?set=${set}${date ? `&date=${date}` : ''}`, { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    const b = (await r.json()) as Board
    cache.set(k, b)
    if (date) try { localStorage.setItem(LS + k, JSON.stringify(b)) } catch { /* private mode */ }
  } catch {
    // keep the last real numbers on screen and say they are stale; never invent a price
    const prev = cache.get(k)
    cache.set(k, prev ? { ...prev, failed: true } : { items: [], at: 0, frozen: !!date, failed: true })
  }
  notify(k)
}

function start(k: string, set: MarketKey, date: string | null) {
  users.set(k, (users.get(k) ?? 0) + 1)
  if (date) {
    if (!cache.has(k)) {
      try { const s = localStorage.getItem(LS + k); if (s) { cache.set(k, JSON.parse(s)); notify(k); return } } catch { /* ignore */ }
      void load(k, set, date)
    }
    return
  }
  if (timers.has(k)) return
  void load(k, set, null)
  timers.set(k, window.setInterval(() => { if (!document.hidden) void load(k, set, null) }, LIVE_MS))
}
function stop(k: string) {
  const n = (users.get(k) ?? 1) - 1
  users.set(k, n)
  if (n <= 0 && timers.has(k)) { clearInterval(timers.get(k)); timers.delete(k) }
}

/** The numbers for one board. `live` polls every three seconds; otherwise the board is that day's close. */
export function useBoard(set: MarketKey, date: string, live: boolean): Board | undefined {
  const k = live ? `${set}|live` : `${set}|${date}`
  const board = useSyncExternalStore(
    cb => { const s = subs.get(k) ?? new Set(); s.add(cb); subs.set(k, s); return () => { s.delete(cb) } },
    () => cache.get(k),
  )
  useEffect(() => { start(k, set, live ? null : date); return () => stop(k) }, [k, set, date, live])
  return board
}

/* ---------------------------------------------------------------- formatting */
export function fmt(n: number | undefined | null, digits: number) {
  if (n == null || !Number.isFinite(n)) return '-'
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
export function change(now?: number, then?: number | null) {
  if (now == null || then == null || !then) return null
  const d = now - then
  return { d, pct: (d / then) * 100, dir: d > 0 ? 'up' : d < 0 ? 'down' : 'flat' as 'up' | 'down' | 'flat' }
}
export const signed = (v: number, digits: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), digits)}`
