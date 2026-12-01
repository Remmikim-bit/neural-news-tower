import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Layers, Send } from 'lucide-react'
import { CATEGORY_LABEL, categoryOf, countTiers, isMarket, shineOf, timelinesOf, type Pack, type Timeline } from '../lib/tier'
import type { Category, NewsCard } from '../types'
import { FRIENDS, friendStates, useStore, type Archived } from '../store'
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
  const [asking, setAsking] = useState(false)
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

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">보관함</h1>
        <p className="page__sub">킵한 카드 <b className="mono">{Object.keys(starred).length}</b>장, 읽은 카드 <b className="mono">{Object.keys(seen).length}</b>장</p>
      </header>

      <Account />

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

      {mine.length === 0 && (
        <div className="empty">
          <p>{tab === 'kept' ? '팩에서 카드를 아래로 내리면 여기에 킵할 수 있어요.' : '카드를 읽으면 여기에 모여요.'}</p>
        </div>
      )}
      {groups.map(g => (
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
      {/* an in-page confirm instead of the browser's: 닫기 on the left, the action on the right */}
      {asking
        ? (
          <div className="confirm" role="group" aria-label="기록 지우기">
            <p>읽은 기록과 킵한 카드를 모두 지울까요? 지우면 되돌릴 수 없어요.</p>
            <div className="confirm__actions">
              <button type="button" className="act" onClick={() => setAsking(false)}>닫기</button>
              <button type="button" className="act act--danger" onClick={() => { resetProgress(); setAsking(false); toast('기록을 모두 지웠어요') }}>지우기</button>
            </div>
          </div>
        )
        : <button type="button" className="link link--quiet" onClick={() => setAsking(true)}>기록 지우기</button>}
    </div>
  )
}

/** Who reacted to a card: overlapping faces and a count, opening to the full list. */
function Who({ states }: { states: ReturnType<typeof friendStates> }) {
  const [open, setOpen] = useState(false)
  const first = states[0]
  return (
    <div className="who">
      <button type="button" className="who__toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="faces faces--sm" aria-hidden="true">{states.slice(0, 3).map(s => <i key={s.friend.id} data-state={s.state}>{s.friend.name[0]}</i>)}</span>
        <span>{first.friend.name}{states.length > 1 ? ` 외 ${states.length - 1}명` : ''}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={PRESS} aria-hidden="true"><ChevronDown size={15} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul className="who__list" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }} transition={PRESS}>
            {states.map(s => (
              <li key={s.friend.id} data-state={s.state}>
                <span className="avatar" aria-hidden="true">{s.friend.name[0]}</span>
                {s.friend.name}<span className="who__state">{s.state === 'kept' ? '킵' : '읽음'}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** 친구: the circle, the cards friends reacted to most (ranked), and what I sent. */
export function Friends() {
  const { deck, sent, setOpenCard, findCard } = useStore()
  const { share } = useShare()
  const picks = useMemo(() => {
    if (!deck) return []
    const score = (s: ReturnType<typeof friendStates>) => s.reduce((n, x) => n + (x.state === 'kept' ? 2 : 1), 0)
    return deck.cards
      .map(c => ({ c, states: friendStates(c) }))
      .filter(x => x.states.length)
      .sort((a, b) => score(b.states) - score(a.states))
      .slice(0, 8)
  }, [deck])
  if (!deck) return null
  const mySent = Object.keys(sent).map(id => findCard(id)?.card).filter((c): c is NewsCard => !!c)
  const keptToday = (fid: string) => deck.cards.filter(c => friendStates(c).some(s => s.friend.id === fid && s.state === 'kept')).length

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">친구</h1>
        <p className="page__sub">지금은 샘플 친구예요. 로그인을 할 수 있게 되면 진짜 친구를 볼 수 있어요.</p>
      </header>

      <ul className="circle">
        {FRIENDS.map(f => (
          <li key={f.id}>
            <span className="avatar avatar--lg" aria-hidden="true">{f.name[0]}</span>
            <span className="circle__name">{f.name}</span>
            <span className="circle__n"><b className="mono">{keptToday(f.id)}</b>장 킵</span>
          </li>
        ))}
      </ul>

      <h2 className="rail__head">친구들이 본 카드</h2>
      <div className="rail rail--big" role="list">
        {picks.map(({ c, states }, k) => (
          <div key={c.id} className="rail__slide" role="listitem">
            <button type="button" className="rail__card" onClick={() => setOpenCard(c)} aria-label={`${k + 1}위 ${c.title}`}>
              <span className="rank mono" data-top={k < 3 || undefined}>#{k + 1}</span>
              <MiniCard card={c} size="md" />
            </button>
            <Who states={states} />
            <motion.button type="button" className="pill pill--send" onClick={() => share(c)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.92 }} transition={PRESS}><Send size={14} strokeWidth={2.4} aria-hidden="true" />나도 보내기</motion.button>
          </div>
        ))}
      </div>

      <h2 className="rail__head">내가 보낸 카드</h2>
      {mySent.length === 0
        ? <p className="quiet">카드 뒷면이나 카드를 넘기는 화면에서 보내기를 누르면 친구에게 보낼 수 있어요.</p>
        : (
          <ul className="sent">
            {mySent.map(c => (
              <li key={c.id}>
                <button type="button" className="sent__row" onClick={() => setOpenCard(c)}>
                  <span className="sent__title">{c.title}</span>
                  <span className="sent__to">{sent[c.id].map(id => FRIENDS.find(f => f.id === id)?.name).join(', ')}에게</span>
                </button>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}
