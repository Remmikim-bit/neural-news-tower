import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { RARITY, STANCE, TYPES } from '../data/meta'
import { friendsWhoSaw, REACTIONS, similarCards, useStore } from '../store'
import { NewsCardView } from './NewsCardView'

// the drawer curve: quick to arrive, soft to land (as in iOS sheets)
const SHEET_EASE = [0.32, 0.72, 0, 1] as const

export function CardSheet() {
  const { openCard: card, setOpenCard, deck, markSeen, reactions, react, starred, toggleStar } = useStore()
  const [flipped, setFlipped] = useState(false)
  const reduce = useReducedMotion()
  const closeRef = useRef<HTMLButtonElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!card) return
    markSeen(card.id)
    setFlipped(false)
    scrollRef.current?.scrollTo({ top: 0 })
  }, [card, markSeen])

  useEffect(() => {
    if (card) {
      returnTo.current ??= document.activeElement as HTMLElement
      closeRef.current?.focus({ preventScroll: true })
    } else if (returnTo.current) {
      returnTo.current.focus?.({ preventScroll: true })
      returnTo.current = null
    }
  }, [card])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenCard(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpenCard])

  return (
    <AnimatePresence>
      {card && (
        <motion.div
          className="scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.26, ease: SHEET_EASE } }}
          exit={{ opacity: 0, transition: { duration: 0.26, ease: SHEET_EASE } }}
          onClick={() => setOpenCard(null)}
        >
          <motion.div
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label={card.title}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0, transition: { duration: 0.44, ease: SHEET_EASE } }}
            exit={reduce ? { opacity: 0 } : { y: '100%', transition: { duration: 0.26, ease: SHEET_EASE } }}
            onClick={e => e.stopPropagation()}
          >
            <div className="drawer__bar">
              <span className="drawer__crumb">{card.topic}</span>
              <button ref={closeRef} className="btn btn--secondary btn--small" onClick={() => setOpenCard(null)}>닫기</button>
            </div>

            <div className="drawer__scroll" ref={scrollRef}>
              <div className="drawer__lead">
                <div className="drawer__card">
                  <NewsCardView card={card} flipped={flipped} onFlip={() => setFlipped(f => !f)} />
                </div>

                <div className="drawer__intro">
                  <h2 className="drawer__title">{card.title}</h2>
                  <dl className="meta">
                    <div><dt>등급</dt><dd>{card.solemn ? '추모' : RARITY[card.rarity].label}</dd></div>
                    <div><dt>어디서</dt><dd>{card.location.name}</dd></div>
                    <div><dt>분류</dt><dd>{card.types.map(t => TYPES[t].label).join(', ')}</dd></div>
                  </dl>

                  <div className="reactions" role="group" aria-label="반응">
                    {REACTIONS.map(r => (
                      <button key={r} className="chip" aria-pressed={reactions[card.id] === r} onClick={() => react(card.id, r)}>{r}</button>
                    ))}
                    <button className="chip" aria-pressed={!!starred[card.id]} onClick={() => toggleStar(card.id)}>
                      {starred[card.id] ? '지갑에 킵함' : '지갑에 킵'}
                    </button>
                  </div>
                </div>
              </div>

              {card.korea && (
                <section className="korea">
                  <h3>한국에 미치는 영향</h3>
                  <p>{card.korea}</p>
                </section>
              )}

              <section className="block">
                <h2 className="section-head">무슨 일인가</h2>
                <ul className="bullets">{card.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
              </section>

              <section className="block">
                <h2 className="section-head">언론사마다 다르게 읽었다</h2>
                <div className="ruler" aria-hidden="true">
                  <div className="ruler__line" />
                  {Object.values(STANCE).map(s => (
                    <span key={s.label} className="ruler__tick" style={{ left: `${s.pos}%` }}>{s.label}</span>
                  ))}
                  {card.perspectives.map((p, i) => (
                    <span key={i} className="ruler__mark" style={{ left: `${STANCE[p.stance].pos}%`, translate: `-50% ${-(i % 3) * 22}px` }}>{p.outlet}</span>
                  ))}
                </div>
                <table className="views">
                  <thead><tr><th scope="col">지면</th><th scope="col">논조</th><th scope="col">읽은 방식</th></tr></thead>
                  <tbody>
                    {card.perspectives.map((p, i) => (
                      <tr key={i}>
                        <th scope="row">{p.label}</th>
                        <td><span className="stance" data-stance={p.stance}>{STANCE[p.stance].label}</span></td>
                        <td>{p.take}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {card.numberClash && (
                  <p className="clash"><b>숫자가 엇갈립니다.</b> {card.numberClash}</p>
                )}
              </section>

              {card.evolution && (
                <section className="block">
                  <h2 className="section-head">이야기는 이렇게 자랐다</h2>
                  <ol className="steps">
                    {card.evolution.steps.map((s, i) => (
                      <li key={i} aria-current={i + 1 === card.evolution!.stage ? 'step' : undefined}>
                        <span className="steps__n num">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section className="block">
                <h2 className="section-head">근거</h2>
                <ul className="facts">
                  {card.facts.map((f, i) => (
                    <li key={i}>
                      <span className="facts__text">{f.text}</span>
                      {f.quote && <q className="facts__quote" lang="en">{f.quote}</q>}
                      <span className="facts__src">{f.src}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="block">
                <h2 className="section-head">본 친구</h2>
                <FriendsOnCard id={card.id} />
              </section>

              {deck && (
                <section className="block">
                  <h2 className="section-head">같이 보면 좋은 카드</h2>
                  <div className="mini-row mini-row--scroll">
                    {similarCards(card, deck.cards).map(c => (
                      <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)} aria-label={c.title}>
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
  if (!fs.length) return <p className="quiet">아직 본 친구가 없습니다. 먼저 보고 알려 주세요.</p>
  return (
    <ul className="people">
      {fs.map(f => (
        <li key={f.id}>
          <span className="avatar" aria-hidden="true">{f.name.slice(0, 1)}</span>
          <span>{f.name}</span>
          {f.reactions[id] && <span className="people__said">{f.reactions[id]}</span>}
        </li>
      ))}
    </ul>
  )
}
