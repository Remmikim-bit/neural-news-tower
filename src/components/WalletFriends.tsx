import { useMemo, useState } from 'react'
import type { TypeKey } from '../types'
import { RARITY, TYPES } from '../data/meta'
import { FRIENDS, streakCount, useStore } from '../store'
import { NewsCardView } from './NewsCardView'

export function Wallet() {
  const { deck, seen, starred, setOpenCard, streakDays, resetProgress } = useStore()
  const [filter, setFilter] = useState<TypeKey | 'all' | 'star'>('all')
  if (!deck) return null
  const cards = [...deck.cards].sort((a, b) => RARITY[b.rarity].order - RARITY[a.rarity].order)
  const got = cards.filter(c => seen[c.id]).length
  const typeKeys = (Object.keys(TYPES) as TypeKey[]).filter(t => cards.some(c => c.types.includes(t)))
  const shown = cards.filter(c => filter === 'all' || (filter === 'star' ? starred[c.id] : c.types.includes(filter)))

  return (
    <div className="wallet">
      <div className="wallet-head">
        <div>
          <h2>카드 지갑</h2>
          <p className="muted">{got} / {cards.length} 수집 · 🔥 연속 {streakCount(streakDays)}일</p>
        </div>
        <div className="ring" style={{ ['--p' as string]: `${(got / cards.length) * 100}%` }}>
          <span>{Math.round((got / cards.length) * 100)}%</span>
        </div>
      </div>

      <div className="dex">
        {typeKeys.map(t => {
          const all = cards.filter(c => c.types.includes(t))
          const n = all.filter(c => seen[c.id]).length
          return (
            <button key={t} className={`dex-type ${filter === t ? 'on' : ''}`} onClick={() => setFilter(filter === t ? 'all' : t)}>
              <span className="dex-icon" style={{ background: TYPES[t].color }}>{TYPES[t].icon}</span>
              <span className="dex-label">{TYPES[t].label}</span>
              <span className="dex-bar"><i style={{ width: `${(n / all.length) * 100}%`, background: TYPES[t].color }} /></span>
              <span className="dex-n">{n}/{all.length}</span>
            </button>
          )
        })}
      </div>

      <div className="filter-row">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>전체</button>
        <button className={filter === 'star' ? 'on' : ''} onClick={() => setFilter('star')}>⭐ 킵한 카드</button>
      </div>

      <div className="wallet-grid">
        {shown.map(c => seen[c.id] ? (
          <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)}>
            <NewsCardView card={c} size="mini" interactive={false} />
            {starred[c.id] && <span className="star-dot">⭐</span>}
          </button>
        ) : (
          <button key={c.id} className="silhouette" onClick={() => setOpenCard(c)}>
            <span>?</span>
            <small>{RARITY[c.rarity].stars}</small>
          </button>
        ))}
      </div>
      <button className="btn ghost wide small" onClick={() => { if (confirm('수집 기록을 초기화할까요?')) resetProgress() }}>수집 기록 초기화</button>
    </div>
  )
}

export function Friends() {
  const { deck, setOpenCard, seen } = useStore()
  const ranking = useMemo(() => {
    if (!deck) return []
    return deck.cards
      .map(c => ({ c, n: FRIENDS.filter(f => f.seen.includes(c.id)).length, rs: FRIENDS.map(f => f.reactions[c.id]).filter(Boolean) }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n)
  }, [deck])
  if (!deck) return null
  const max = Math.max(...ranking.map(r => r.n), 1)

  return (
    <div className="friends">
      <h2>친구들이 많이 본 카드</h2>
      <p className="muted">샘플 친구 데이터 — 로그인 연결 후 실제 친구로 바뀝니다</p>
      <ol className="rank">
        {ranking.map(({ c, n, rs }, i) => (
          <li key={c.id} onClick={() => setOpenCard(c)}>
            <span className={`rank-n ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
            <div className="rank-body">
              <div className="rank-title">{c.title}{!seen[c.id] && <span className="new">NEW</span>}</div>
              <div className="rank-bar"><i style={{ width: `${(n / max) * 100}%` }} /></div>
            </div>
            <span className="rank-meta">👀 {n}{rs.length ? ` ${rs.join('')}` : ''}</span>
          </li>
        ))}
      </ol>

      <h3>친구 활동</h3>
      <ul className="activity">
        {FRIENDS.flatMap(f => Object.entries(f.reactions).map(([id, r]) => {
          const c = deck.cards.find(x => x.id === id)
          return c ? (
            <li key={f.id + id} onClick={() => setOpenCard(c)}>
              <span className="av">{f.avatar}</span>
              <span><b>{f.name}</b>님이 <b>{c.title}</b>에 {r}</span>
            </li>
          ) : null
        }))}
      </ul>
    </div>
  )
}
