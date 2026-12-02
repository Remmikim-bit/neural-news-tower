import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PresenceContext, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight, CornerDownLeft } from 'lucide-react'
import { useStore } from '../store'
import { TIERS, countTiers, isMarket } from '../lib/tier'

const DAY = ['일', '월', '화', '수', '목', '금', '토']
const at = (d: string) => new Date(`${d}T00:00:00Z`)
// which way the last change went: the new day comes in from that side, like a page of a desk calendar
let shown: string | null = null
/** -1 when the day on screen is older than the one before it, 1 when newer, 0 on the first one. */
export function useDateTurn(date: string) {
  // per date, not per mount: Today stays mounted while the day under it changes
  const dir = useMemo(() => (shown && shown !== date ? (date < shown ? -1 : 1) : 0), [date])
  useEffect(() => { shown = date }, [date])
  return useReducedMotion() ? 0 : dir
}
/** The tab switcher's AnimatePresence initial={false} freezes every mount animation under the first tab; let a day change through. */
export function Turn({ on, children }: { on: boolean; children: ReactNode }) {
  const ctx = useContext(PresenceContext)
  return <PresenceContext.Provider value={on ? null : ctx}>{children}</PresenceContext.Provider>
}
const long = (d: string) => `${at(d).getUTCMonth() + 1}월 ${at(d).getUTCDate()}일 ${DAY[at(d).getUTCDay()]}요일`

/** ‹ 12월 2일 수요일 ›  : a day back or forward, or the list of every briefing. Days without a paper are skipped. */
export function DateNav({ date, back }: { date: string; back?: boolean }) {
  const { dates, goDate, latestDate, archive } = useStore()
  const turn = useDateTurn(date)
  // each day in the list carries its pack's make-up: R A B C D as a thin bar
  const tiers = useMemo(() => Object.fromEntries((dates.length ? dates : [date]).map(d => [d, countTiers(archive.filter(x => x.date === d && !isMarket(x.card)).map(x => x.card))])), [archive, dates, date])
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const list = dates.length ? dates : [date]
  const k = list.indexOf(date)
  const older = k >= 0 ? list[k + 1] : undefined, newer = k > 0 ? list[k - 1] : undefined
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', out)
    window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', out); window.removeEventListener('keydown', esc) }
  }, [open])
  const go = (d: string) => { setOpen(false); goDate(d); window.scrollTo({ top: 0 }) }
  return (
    <div className="datenav" ref={box}>
      <button type="button" className="datenav__step" disabled={!older} onClick={() => older && go(older)} aria-label={older ? `이전 브리핑, ${long(older)}` : '이전 브리핑 없음'}><ChevronLeft size={18} aria-hidden="true" /></button>
      <button type="button" className="datenav__day" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(o => !o)}>
        <CalendarDays size={15} aria-hidden="true" />
        <span className="datenav__roll"><Turn on={!!turn}><motion.span key={date} animate={turn ? { y: [turn * -14, 0], opacity: [0, 1], rotateX: [turn * 60, 0] } : undefined} transition={{ type: 'spring', duration: 0.42, bounce: 0.18 }}>{long(date)}</motion.span></Turn></span>
      </button>
      <button type="button" className="datenav__step" disabled={!newer} onClick={() => newer && go(newer)} aria-label={newer ? `다음 브리핑, ${long(newer)}` : '다음 브리핑 없음'}><ChevronRight size={18} aria-hidden="true" /></button>
      {back && date !== latestDate && <button type="button" className="datenav__today" onClick={() => { goDate(null); window.scrollTo({ top: 0 }) }}><CornerDownLeft size={14} aria-hidden="true" />오늘로</button>}
      {open && (
        <div className="datenav__list" role="group" aria-label="브리핑 날짜">
          {list.map(d => (
            <button key={d} type="button" aria-current={d === date ? 'date' : undefined} onClick={() => go(d)}>
              <b>{d === latestDate ? '오늘' : `${at(d).getUTCMonth() + 1}.${at(d).getUTCDate()}`}</b>
              <span>{DAY[at(d).getUTCDay()]}</span>
              <i className="datenav__bar" aria-hidden="true">{TIERS.map(t => tiers[d]?.[t] > 0 && <i key={t} data-tier={t} style={{ flexGrow: tiers[d][t] }} />)}</i>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Shown only on an earlier briefing: which day it is, and the way back. */
export function PastBar({ date, onToday }: { date: string; onToday: () => void }) {
  return (
    <div className="pastbar" role="status">
      <span>{at(date).getUTCMonth() + 1}월 {at(date).getUTCDate()}일 브리핑을 보고 있어요</span>
      <button type="button" className="act" onClick={() => { onToday(); window.scrollTo({ top: 0 }) }}><CornerDownLeft size={15} aria-hidden="true" />오늘로</button>
    </div>
  )
}
