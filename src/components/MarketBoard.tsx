import { useRef } from 'react'
import type { NewsCard } from '../types'
import { boardOf, change, fmt, LIVE_MS, signed, useBoard, type Quote, type Ticker } from '../lib/market'
import { flagUrl } from '../lib/device'
import { useStore } from '../store'

/** A number that flashes up or down when it changes. Tabular figures, so nothing jumps sideways. */
function Num({ v, digits, className }: { v?: number; digits: number; className?: string }) {
  const prev = useRef<number | undefined>(v)
  const dir = v != null && prev.current != null && v !== prev.current ? (v > prev.current ? 'up' : 'down') : null
  const seq = useRef(0)
  if (dir) seq.current++
  prev.current = v
  return <span key={seq.current} className={`num mono ${className ?? ''}`} data-flash={dir ?? undefined}>{fmt(v, digits)}</span>
}

function Delta({ label, q, base, digits }: { label: string; q?: Quote; base?: number | null; digits: number }) {
  const c = change(q?.price, base)
  return (
    <span className="mk__delta" data-dir={c?.dir}>
      <span className="mk__delta-label">{label}</span>
      {c ? <span className="mono">{signed(c.d, digits)} ({signed(c.pct, 2)}%)</span> : <span className="mono">-</span>}
    </span>
  )
}

function Row({ t, q, compact }: { t: Ticker; q?: Quote; compact?: boolean }) {
  const day = change(q?.price, q?.prev)
  return (
    <li className="mk__row" data-dir={day?.dir}>
      <span className="mk__name">{t.name}</span>
      <Num v={q?.price} digits={t.digits} className="mk__price" />
      {compact
        ? <span className="mk__pct mono">{day ? `${signed(day.pct, 2)}%` : '-'}</span>
        : (
          <span className="mk__deltas">
            <Delta label="전일" q={q} base={q?.prev} digits={t.digits} />
            <Delta label="주간" q={q} base={q?.week} digits={t.digits} />
          </span>
        )}
    </li>
  )
}

/** One market board: live every three seconds while its pack is the newest, then that day's close. */
export function MarketBoard({ card, date, variant = 'card' }: { card: NewsCard; date: string; variant?: 'card' | 'mini' | 'sheet' }) {
  const { latestDate } = useStore()
  const live = !!latestDate && date >= latestDate
  const def = boardOf(card.market!)
  const board = useBoard(def.key, date, live)
  const [, m, d] = date.split('-')
  const session = board?.items.find(i => i.session)?.session
  const status = live
    ? (board?.failed ? '연결 지연, 마지막 값' : `실시간, ${LIVE_MS / 1000}초마다`)
    : `종가 마감${session ? `, ${Number(session.slice(5, 7))}.${Number(session.slice(8))}` : ''}`

  return (
    <div className="mk" data-variant={variant} data-live={live || undefined}>
      <header className="mk__head">
        {def.flag && <img src={flagUrl(def.flag)} alt="" width={16} height={12} />}
        <span className="mk__title">{def.title}</span>
        <span className="mk__status" data-live={live && !board?.failed ? true : undefined}>{status}</span>
      </header>
      <ul className="mk__rows">
        {def.tickers.map(t => <Row key={t.sym} t={t} q={board?.items.find(i => i.sym === t.sym)} compact={variant === 'mini'} />)}
      </ul>
      {variant !== 'mini' && <p className="mk__foot">{Number(m)}월 {Number(d)}일 팩, 전일과 주간 대비</p>}
    </div>
  )
}
