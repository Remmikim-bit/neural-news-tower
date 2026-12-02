import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, ChevronRight, CircleDashed, Minus, MoonStar, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { Phase } from '../lib/issues'
import { phaseOf } from '../lib/issues'
import { markSeen, seenUntil, useFlow } from '../lib/useFlow'
import { Sealed, type Breaking } from './Sealed'
import '../flow.css'

export const PHASES: { key: Phase; label: string; icon: typeof Sparkles }[] = [
  { key: 'new', label: '새로 떴어요', icon: Sparkles }, { key: 'up', label: '커지고 있어요', icon: TrendingUp }, { key: 'steady', label: '이어지고 있어요', icon: Minus },
  { key: 'down', label: '작아지고 있어요', icon: TrendingDown }, { key: 'quiet', label: '조용해졌어요', icon: MoonStar },
]
export const PHASE = Object.fromEntries(PHASES.map(p => [p.key, p])) as Record<Phase, (typeof PHASES)[number]>
export const ago = (at: number) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 2 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전` }

export function Spark({ w, t }: { w: number[]; t: number }) {
  const max = Math.max(...w, 1)
  return <svg className="spark" width={w.length * 9} height={24} aria-hidden="true">{w.map((x, k) => <rect key={k} x={k * 9} y={24 - Math.max(2, (x / max) * 24)} width={6} height={Math.max(2, (x / max) * 24)} rx={1.5} data-off={k > t || undefined} data-now={k === t || undefined} />)}</svg>
}

/** A headline that is not a card yet: the back of a card, the headline on it, and the desk's stamp. */
export function SealedMini({ b, fresh, onOpen }: { b: Breaking; fresh?: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="sealed-mini" data-desk={b.desk} data-fresh={fresh || undefined} onClick={onOpen}>
      <span className="sealed-mini__stamp">{b.desk === 'ok' ? <BadgeCheck size={13} aria-hidden="true" /> : <CircleDashed size={13} aria-hidden="true" />}{b.desk === 'ok' ? '데스크 확인' : '확인 전'}</span>
      <b>{b.title}</b>
      <span className="sealed-mini__meta">{b.source}, {ago(b.at)}</span>
    </button>
  )
}

/** Home: the stories that are moving, then the newest headlines that start a story of their own. */
export function FlowNow({ onIssue, onAll }: { onIssue: (id: string) => void; onAll: () => void }) {
  const { days, issues, checked, linked, desk } = useFlow()
  const [open, setOpen] = useState<{ title: string; items: Breaking[] } | null>(null)
  const t = days.length - 1
  const moving = useMemo(() => issues
    .map(i => ({ i, ph: phaseOf(i.weights, t), n: linked.get(i.id)?.length ?? 0 }))
    .filter(x => x.n > 0 || x.ph === 'new' || x.ph === 'up' || x.ph === 'down')
    .sort((a, b) => b.n - a.n || b.i.weights[t] - a.i.weights[t])
    .slice(0, 4), [issues, linked, t])
  const fresh = useMemo(() => checked.filter(b => !b.issue && b.topic !== 'business').sort((a, b) => b.at - a.at).slice(0, 3), [checked])
  const [since] = useState(seenUntil)
  useEffect(() => () => { if (checked.length) markSeen(Math.max(...checked.map(b => b.at))) }, [checked])
  if (t < 0 || (!moving.length && !fresh.length)) return null
  return (
    <section className="flow-now" aria-labelledby="flow-now">
      <header className="flow-now__head">
        <h2 id="flow-now">지금 흐름</h2>
        <button type="button" className="link" onClick={onAll}>흐름 전체 보기<ChevronRight size={14} aria-hidden="true" /></button>
      </header>
      {moving.length > 0 && (
        <ul className="flow-now__list">
          {moving.map(({ i, ph, n }) => {
            const P = ph ? PHASE[ph] : null
            return (
              <li key={i.id}>
                <button type="button" className="flow-now__row" data-phase={ph ?? undefined} onClick={() => onIssue(i.id)}>
                  <span className="flow-now__what"><b>{i.label}</b><span>{P && <><P.icon size={13} aria-hidden="true" />{P.label}</>}</span></span>
                  <Spark w={i.weights} t={t} />
                  {n > 0 && <span className="flow-now__news" data-desk={(linked.get(i.id) ?? []).every(b => b.desk === 'ok') ? 'ok' : 'auto'}>속보 {n}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {fresh.length > 0 && (
        <>
          <h3 className="flow-now__sub">새 이야기</h3>
          <div className="sealed-rail">{fresh.map(b => <SealedMini key={b.link} b={b} fresh={b.at > since} onOpen={() => setOpen({ title: '새 이야기', items: [b] })} />)}</div>
        </>
      )}
      <Sealed title={open?.title ?? null} items={open?.items ?? []} deskAt={desk.reviewedAt} onClose={() => setOpen(null)} />
    </section>
  )
}
