import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, CornerDownLeft } from 'lucide-react'
import { useStore } from '../store'

const DAY = ['일', '월', '화', '수', '목', '금', '토']
const at = (d: string) => new Date(`${d}T00:00:00Z`)
const long = (d: string) => `${at(d).getUTCMonth() + 1}월 ${at(d).getUTCDate()}일 ${DAY[at(d).getUTCDay()]}요일`

/** ‹ 12월 2일 수요일 ›  : a day back or forward, or the list of every briefing. Days without a paper are skipped. */
export function DateNav({ date }: { date: string }) {
  const { dates, goDate, latestDate } = useStore()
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
        <CalendarDays size={15} aria-hidden="true" />{long(date)}
      </button>
      <button type="button" className="datenav__step" disabled={!newer} onClick={() => newer && go(newer)} aria-label={newer ? `다음 브리핑, ${long(newer)}` : '다음 브리핑 없음'}><ChevronRight size={18} aria-hidden="true" /></button>
      {open && (
        <div className="datenav__list" role="group" aria-label="브리핑 날짜">
          {list.map(d => (
            <button key={d} type="button" aria-current={d === date ? 'date' : undefined} onClick={() => go(d)}>
              <b>{d === latestDate ? '오늘' : `${at(d).getUTCMonth() + 1}.${at(d).getUTCDate()}`}</b>
              <span>{DAY[at(d).getUTCDay()]}</span>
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
