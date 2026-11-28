import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { OUTLET_COLOR, RARITY, STANCE, TYPES } from '../data/meta'
import { friendsWhoSaw, REACTIONS, similarCards, useStore } from '../store'
import { NewsCardView } from './NewsCardView'

const STANCE_POS = { supportive: 12, neutral: 50, alarm: 72, critical: 88 } as const

export function CardSheet() {
  const { openCard: card, setOpenCard, deck, markSeen, reactions, react, starred, toggleStar } = useStore()
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    if (card) { markSeen(card.id); setFlipped(false) }
  }, [card, markSeen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenCard(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpenCard])

  return (
    <AnimatePresence>
      {card && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpenCard(null)}>
          <motion.div
            className="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            onClick={e => e.stopPropagation()}
          >
            <div className="sheet-top">
              <div className="sheet-grip" />
              <button className="sheet-close" onClick={() => setOpenCard(null)} aria-label="닫기">✕</button>
            </div>
            <div className="sheet-scroll">
              <div className="sheet-card">
                <NewsCardView card={card} flipped={flipped} onFlip={() => setFlipped(f => !f)} />
              </div>

              <div className="sheet-meta">
                <span className={`rarity-pill r-${card.rarity}`}>{RARITY[card.rarity].stars} {RARITY[card.rarity].label}</span>
                {card.types.map(t => <span key={t} className="tag" style={{ borderColor: TYPES[t].color }}>{TYPES[t].icon} {TYPES[t].label}</span>)}
                <span className="tag">📍 {card.location.name}</span>
              </div>
              <h2 className="sheet-title">{card.title}</h2>

              <div className="sheet-react">
                {REACTIONS.map(r => (
                  <button key={r} className={`react ${reactions[card.id] === r ? 'on' : ''}`} onClick={() => react(card.id, r)}>{r}</button>
                ))}
                <button className={`react star ${starred[card.id] ? 'on' : ''}`} onClick={() => toggleStar(card.id)}>⭐ 킵</button>
              </div>

              {card.korea && <div className="korea-box"><b>한국에 미치는 영향</b><p>{card.korea}</p></div>}

              <section>
                <h3>핵심</h3>
                <ul className="bullets">{card.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
              </section>

              <section>
                <h3>언론사별 시각</h3>
                <div className="spectrum">
                  <div className="spectrum-bar">
                    <span>옹호</span><span>중립</span><span>경고</span><span>비판</span>
                  </div>
                  {card.perspectives.map((p, i) => (
                    <div key={i} className="spectrum-dot" style={{ left: `${STANCE_POS[p.stance] + (i % 3) * 3 - 3}%`, background: OUTLET_COLOR[p.outlet] ?? '#ddd' }} title={p.label}>
                      {p.outlet}
                    </div>
                  ))}
                </div>
                <div className="persp-list">
                  {card.perspectives.map((p, i) => (
                    <div key={i} className="persp">
                      <div className="persp-head">
                        <span className="persp-outlet" style={{ color: OUTLET_COLOR[p.outlet] }}>{p.label}</span>
                        <span className="stance" style={{ background: STANCE[p.stance].color }}>{STANCE[p.stance].label}</span>
                      </div>
                      <p>{p.take}</p>
                    </div>
                  ))}
                </div>
                {card.numberClash && <div className="clash-box">≠ 매체 간 수치 차이 — {card.numberClash}</div>}
              </section>

              {card.evolution && (
                <section>
                  <h3>스토리 진화</h3>
                  <ol className="evo">
                    {card.evolution.steps.map((s, i) => (
                      <li key={i} className={i + 1 === card.evolution!.stage ? 'now' : ''}>
                        <span className="evo-n">{i + 1}</span><span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section>
                <h3>근거</h3>
                <ul className="fact-list">
                  {card.facts.map((f, i) => (
                    <li key={i}><b>{f.text}</b>{f.quote && <em> “{f.quote}”</em>}<span className="src">{f.src}</span></li>
                  ))}
                </ul>
              </section>

              <section>
                <h3>친구들</h3>
                <FriendsOnCard id={card.id} />
              </section>

              {deck && (
                <section>
                  <h3>비슷한 카드</h3>
                  <div className="mini-row scroll">
                    {similarCards(card, deck.cards).map(c => (
                      <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)}>
                        <NewsCardView card={c} size="mini" interactive={false} />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function FriendsOnCard({ id }: { id: string }) {
  const fs = friendsWhoSaw(id)
  if (!fs.length) return <p className="muted">아직 이 카드를 본 친구가 없어요. 첫 발견자!</p>
  return (
    <div className="friend-chips">
      {fs.map(f => (
        <span key={f.id} className="friend-chip">{f.avatar} {f.name}{f.reactions[id] ? ` ${f.reactions[id]}` : ''}</span>
      ))}
    </div>
  )
}
