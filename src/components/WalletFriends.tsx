import { useMemo, useState } from 'react'
import type { TypeKey } from '../types'
import { RARITY, TYPES } from '../data/meta'
import { FRIENDS, streakCount, useStore } from '../store'
import { NewsCardView, useCardNo } from './NewsCardView'
import type { NewsCard } from '../types'

export function Wallet() {
  const { deck, seen, starred, setOpenCard, streakDays, resetProgress } = useStore()
  const [filter, setFilter] = useState<TypeKey | 'all' | 'star'>('all')
  if (!deck) return null
  const cards = [...deck.cards].sort((a, b) => RARITY[b.rarity].order - RARITY[a.rarity].order)
  const got = cards.filter(c => seen[c.id]).length
  const typeKeys = (Object.keys(TYPES) as TypeKey[]).filter(t => cards.some(c => c.types.includes(t)))
  const shown = cards.filter(c => filter === 'all' || (filter === 'star' ? starred[c.id] : c.types.includes(filter)))

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">지갑</h1>
        <p className="page__sub"><b className="num">{got}</b>/{cards.length}장 모음, <b className="num">{streakCount(streakDays)}</b>일째 연속</p>
      </header>

      <div className="tabs-filter" role="tablist" aria-label="카드 거르기">
        <button role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>전체</button>
        <button role="tab" aria-selected={filter === 'star'} onClick={() => setFilter('star')}>킵한 카드</button>
      </div>

      <div className="wallet-grid">
        {shown.map(c => seen[c.id] ? (
          <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)} aria-label={c.title}>
            <NewsCardView card={c} size="mini" interactive={false} />
          </button>
        ) : (
          <Unseen key={c.id} card={c} onOpen={() => setOpenCard(c)} />
        ))}
        {shown.length === 0 && <p className="quiet">아직 킵한 카드가 없습니다. 팩에서 오른쪽으로 밀면 여기에 쌓여요.</p>}
      </div>

      <h2 className="section-head">분야별로 모은 정도</h2>
      <table className="dex">
        <tbody>
          {typeKeys.map(t => {
            const all = cards.filter(c => c.types.includes(t))
            const n = all.filter(c => seen[c.id]).length
            return (
              <tr key={t} aria-selected={filter === t} onClick={() => setFilter(filter === t ? 'all' : t)}>
                <th scope="row"><button className="link" onClick={e => { e.stopPropagation(); setFilter(filter === t ? 'all' : t) }}>{TYPES[t].label}</button></th>
                <td className="dex__bar"><span style={{ transform: `scaleX(${n / all.length})` }} /></td>
                <td className="num dex__n">{n}/{all.length}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <button className="link link--quiet" onClick={() => { if (confirm('모은 기록을 모두 지울까요? 되돌릴 수 없습니다.')) resetProgress() }}>모은 기록 지우기</button>
    </div>
  )
}

function Unseen({ card, onOpen }: { card: NewsCard; onOpen: () => void }) {
  const { no } = useCardNo(card)
  return (
    <button className="unseen" onClick={onOpen} aria-label={`아직 안 본 ${RARITY[card.rarity].label} 카드 ${no}번`}>
      <span className="unseen__no num">{no}</span>
      <span className="unseen__r">{RARITY[card.rarity].label}</span>
    </button>
  )
}

export function Friends() {
  const { deck, setOpenCard, seen } = useStore()
  const ranking = useMemo(() => {
    if (!deck) return []
    return deck.cards
      .map(c => ({ c, n: FRIENDS.filter(f => f.seen.includes(c.id)).length }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n)
  }, [deck])
  if (!deck) return null

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">친구들이 본 카드</h1>
        <p className="page__sub">아직 샘플 친구 네 명입니다. 로그인을 붙이면 실제 친구로 바뀝니다.</p>
      </header>

      <ol className="rank">
        {ranking.map(({ c, n }, i) => (
          <li key={c.id}>
            <button className="rank__row" onClick={() => setOpenCard(c)}>
              <span className="rank__i num">{i + 1}</span>
              <span className="rank__title">{c.title}{!seen[c.id] && <span className="rank__new">안 봄</span>}</span>
              <span className="rank__n"><b className="num">{n}</b>명</span>
            </button>
          </li>
        ))}
      </ol>

      <h2 className="section-head">친구 반응</h2>
      <ul className="feed">
        {FRIENDS.flatMap(f => Object.entries(f.reactions).map(([id, r]) => {
          const c = deck.cards.find(x => x.id === id)
          return c ? (
            <li key={f.id + id}>
              <button className="feed__row" onClick={() => setOpenCard(c)}>
                <span className="avatar" aria-hidden="true">{f.name.slice(0, 1)}</span>
                <span><b>{f.name}</b> “{r}” <span className="feed__on">{c.title}</span></span>
              </button>
            </li>
          ) : null
        }))}
      </ul>
    </div>
  )
}
