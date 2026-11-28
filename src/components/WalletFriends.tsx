import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Send } from 'lucide-react'
import { CATEGORY_LABEL, categoryOf } from '../lib/tier'
import type { Category, NewsCard } from '../types'
import { FRIENDS, friendStates, useStore } from '../store'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'

/** 보관함: kept cards by category; everything read on the second tab. */
export function Wallet() {
  const { deck, seen, starred, setOpenCard, resetProgress } = useStore()
  const [tab, setTab] = useState<'kept' | 'read'>('kept')
  // the vault is sorted by sector
  const groups = useMemo(() => {
    const by = new Map<Category, NewsCard[]>()
    for (const c of deck?.cards ?? []) by.set(categoryOf(c), [...(by.get(categoryOf(c)) ?? []), c])
    return [...by].map(([k, cards]) => ({ id: k, label: CATEGORY_LABEL[k], cards }))
  }, [deck])
  if (!deck) return null
  const pick = tab === 'kept' ? starred : seen
  const total = deck.cards.filter(c => pick[c.id]).length

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">보관함</h1>
        <p className="page__sub">킵한 카드 <b className="mono">{Object.keys(starred).length}</b>장, 읽은 카드 <b className="mono">{Object.keys(seen).length}</b>장</p>
      </header>
      <div className="seg" role="tablist" aria-label="보관함 보기">
        <button role="tab" aria-selected={tab === 'kept'} onClick={() => setTab('kept')}>킵한 카드</button>
        <button role="tab" aria-selected={tab === 'read'} onClick={() => setTab('read')}>읽은 카드</button>
      </div>

      {total === 0 && (
        <div className="empty">
          <p>{tab === 'kept' ? '아직 킵한 카드가 없어요. 덱에서 카드를 왼쪽으로 밀면 여기 쌓입니다.' : '아직 읽은 카드가 없어요.'}</p>
        </div>
      )}
      {groups.map(p => {
        const cards = p.cards.filter(c => pick[c.id])
        if (!cards.length) return null
        return (
          <section key={p.id} className="vault-group">
            <h2 className="vault-group__head">{p.label} <span className="mono">{cards.length}</span></h2>
            <div className="vault-grid">
              {cards.map(c => (
                <button key={c.id} type="button" className="vault-grid__item" onClick={() => setOpenCard(c)} aria-label={c.title}>
                  <MiniCard card={c} />
                </button>
              ))}
            </div>
          </section>
        )
      })}
      <button type="button" className="link link--quiet" onClick={() => { if (confirm('읽고 킵한 기록을 모두 지울까요? 되돌릴 수 없습니다.')) resetProgress() }}>기록 지우기</button>
    </div>
  )
}

/** 친구: who kept or read what, five cards as a slider, and what I sent. */
export function Friends() {
  const { deck, sent, setOpenCard } = useStore()
  const { share } = useShare()
  const picks = useMemo(() => {
    if (!deck) return []
    return deck.cards
      .map(c => ({ c, states: friendStates(c) }))
      .filter(x => x.states.length)
      .sort((a, b) => b.states.filter(s => s.state === 'kept').length - a.states.filter(s => s.state === 'kept').length || b.states.length - a.states.length)
      .slice(0, 5)
  }, [deck])
  if (!deck) return null
  const mySent = deck.cards.filter(c => sent[c.id]?.length)
  const keptToday = (fid: string) => deck.cards.filter(c => friendStates(c).some(s => s.friend.id === fid && s.state === 'kept')).length

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">친구</h1>
        <p className="page__sub">아직 샘플 친구예요. 로그인을 붙이면 실제 친구로 바뀝니다.</p>
      </header>

      <ul className="circle">
        {FRIENDS.map(f => (
          <li key={f.id}>
            <span className="avatar avatar--lg" aria-hidden="true">{f.name[0]}</span>
            <span className="circle__name">{f.name}</span>
            <span className="circle__n">오늘 <b className="mono">{keptToday(f.id)}</b>장 킵</span>
          </li>
        ))}
      </ul>

      <h2 className="rail__head">친구들이 본 카드</h2>
      <div className="rail rail--big" role="list">
        {picks.map(({ c, states }) => (
          <div key={c.id} className="rail__slide" role="listitem">
            <button type="button" className="rail__card" onClick={() => setOpenCard(c)} aria-label={c.title}>
              <MiniCard card={c} size="md" />
            </button>
            <ul className="rail__who">
              {states.map(s => (
                <li key={s.friend.id} data-state={s.state}>
                  <span className="avatar" aria-hidden="true">{s.friend.name[0]}</span>
                  {s.friend.name}<span className="rail__state">{s.state === 'kept' ? '킵' : '읽음'}</span>
                </li>
              ))}
            </ul>
            <motion.button type="button" className="pill pill--send" onClick={() => share(c)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }}><Send size={14} strokeWidth={2.4} aria-hidden="true" />나도 보내기</motion.button>
          </div>
        ))}
      </div>

      <h2 className="rail__head">내가 보낸 카드</h2>
      {mySent.length === 0
        ? <p className="quiet">카드 뒷면이나 덱 화면의 보내기로 친구에게 카드를 보낼 수 있어요.</p>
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
