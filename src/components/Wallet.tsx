import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Layers } from 'lucide-react'
import { CATEGORY_LABEL, categoryOf, countTiers, isMarket, shineOf, timelinesOf, type Pack, type Timeline } from '../lib/tier'
import type { Category } from '../types'
import { useAccount } from '../account'
import { useWide } from '../lib/device'
import { useStore, type Archived } from '../store'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'
import { Account } from './Account'

const PRESS = { type: 'spring' as const, stiffness: 500, damping: 24 }
const md = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`

/** A timeline as a pack: its cards in the order the story happened. */
function timelinePack(t: Timeline): Pack {
  const cards = t.items.map(x => x.card)
  const counts = countTiers(cards)
  return {
    id: t.id, date: t.items[t.items.length - 1].date, label: `타임라인: ${t.label}`, cards, counts, shine: shineOf(counts),
    dates: Object.fromEntries(t.items.map(x => [x.card.id, x.date])),
  }
}

/** 보관함: issue timelines rebuilt from what you have read, then kept or read cards by sector. */
export function Wallet({ onOpen }: { onOpen: (p: Pack) => void }) {
  const { archive, seen, starred, setOpenCard, resetProgress } = useStore()
  const [tab, setTab] = useState<'kept' | 'read'>('kept')
  const wide = useWide()
  const [sec, setSec] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const { clearRecords } = useAccount()
  const clear = async () => {
    setBusy(true)
    try { await clearRecords(); resetProgress(); setAsking(false); toast('기록을 모두 지웠어요') }
    catch { toast('인터넷 연결을 확인하고 다시 눌러 주세요') }
    finally { setBusy(false) }
  }
  const { toast } = useShare()
  const pick = tab === 'kept' ? starred : seen
  const mine = useMemo(() => archive.filter(x => pick[x.card.id]), [archive, pick])
  const timelines = useMemo(() => timelinesOf(archive.filter(x => seen[x.card.id] || starred[x.card.id])), [archive, seen, starred])

  // the vault is sorted by sector; market boards have a shelf of their own
  const groups = useMemo(() => {
    const by = new Map<Category | 'market', Archived[]>()
    for (const x of mine) { const k = isMarket(x.card) ? 'market' : categoryOf(x.card); by.set(k, [...(by.get(k) ?? []), x]) }
    return [...by].map(([k, items]) => ({ id: k, label: k === 'market' ? '시장 지표' : CATEGORY_LABEL[k], items }))
  }, [mine])
  // computers: a sector is picked in the side column and the cards run on as one shelf
  const shown = wide && sec && groups.some(g => g.id === sec) ? groups.filter(g => g.id === sec) : groups

  return (
    <div className="page vault">
      <header className="page__head">
        <h1 className="page__title">보관함</h1>
        <p className="page__sub">킵한 카드 <b className="mono">{Object.keys(starred).length}</b>장, 읽은 카드 <b className="mono">{Object.keys(seen).length}</b>장</p>
      </header>

      <Account />

      <div className="vault__main">
      <section className="timelines" aria-label="이슈 타임라인 팩">
        <h2 className="sec-title"><Layers size={16} aria-hidden="true" /> 이슈 타임라인 팩</h2>
        {timelines.length === 0
          ? <p className="quiet">같은 흐름의 카드를 두 장 이상 읽으면, 일어난 순서대로 묶은 팩이 여기에 생겨요.</p>
          : (
            <div className="tl-rail">
              {timelines.map(t => (
                <motion.button key={t.id} type="button" className="tl" data-sec={undefined} onClick={() => onOpen(timelinePack(t))}
                  whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} transition={PRESS}>
                  <span className="tl__sec">{CATEGORY_LABEL[t.category]}</span>
                  <span className="tl__title">{t.label}</span>
                  <ol className="tl__steps">
                    {t.items.slice(0, 4).map(x => <li key={x.card.id}><span className="mono">{md(x.date)}</span>{x.card.title}</li>)}
                  </ol>
                  <span className="tl__meta"><b className="mono">{t.items.length}</b>장, {md(t.items[0].date)}부터 {md(t.items[t.items.length - 1].date)}까지</span>
                </motion.button>
              ))}
            </div>
          )}
      </section>

      <div className="seg" role="tablist" aria-label="보관함 보기">
        <button role="tab" aria-selected={tab === 'kept'} onClick={() => setTab('kept')}>킵한 카드</button>
        <button role="tab" aria-selected={tab === 'read'} onClick={() => setTab('read')}>읽은 카드</button>
      </div>

      {wide && groups.length > 0 && (
        <nav className="vault__secs" aria-label="분야">
          {[{ id: null as string | null, label: '모든 분야', n: mine.length }, ...groups.map(g => ({ id: g.id as string, label: g.label, n: g.items.length }))].map(g => (
            <button key={g.label} type="button" data-sec={g.id ?? undefined} aria-pressed={shown === groups ? g.id === null : g.id === sec} onClick={() => setSec(g.id)}>{g.label}<span className="mono">{g.n}</span></button>
          ))}
        </nav>
      )}

      <div className="vault__cards">
      {mine.length === 0 && (
        <div className="empty">
          <p>{tab === 'kept' ? '팩에서 카드를 아래로 내리면 여기에 킵할 수 있어요.' : '카드를 읽으면 여기에 모여요.'}</p>
        </div>
      )}
      {shown.map(g => (
        <section key={g.id} className="vault-group">
          <h2 className="vault-group__head">{g.label} <span className="mono">{g.items.length}</span></h2>
          <div className="vault-grid">
            {g.items.map(x => (
              <button key={x.card.id} type="button" className="vault-grid__item" onClick={() => setOpenCard(x.card)} aria-label={x.card.title}>
                <MiniCard card={x.card} />
              </button>
            ))}
          </div>
        </section>
      ))}
      </div>
      </div>
      {/* an in-page confirm instead of the browser's: 닫기 on the left, the action on the right */}
      {asking
        ? (
          <div className="confirm" role="group" aria-label="기록 지우기">
            <p>읽은 기록과 킵한 카드를 모두 지울까요? 지우면 되돌릴 수 없어요.</p>
            <div className="confirm__actions">
              <button type="button" className="act" onClick={() => setAsking(false)}>닫기</button>
              <button type="button" className="act act--danger" disabled={busy} onClick={() => void clear()}>지우기</button>
            </div>
          </div>
        )
        : <button type="button" className="link link--quiet" onClick={() => setAsking(true)}>기록 지우기</button>}
    </div>
  )
}
