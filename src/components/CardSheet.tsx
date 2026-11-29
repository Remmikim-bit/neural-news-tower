import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { REACTIONS, SOCIAL, similarCards, useStore } from '../store'
import { flagUrl } from '../lib/device'
import { CATEGORY_LABEL, categoryOf } from '../lib/tier'
import { MiniCard } from './MiniCard'
import { ReadingBody } from './ReadingBody'
import { MarketBoard } from './MarketBoard'
import { useShare } from './ShareSheet'

const SHEET_EASE = [0.32, 0.72, 0, 1] as const

/** A card opened from the vault, friends, the map or a shared link. */
export function CardSheet() {
  const { openCard: card, setOpenCard, deck, markSeen, reactions, react, starred, toggleStar, findCard } = useStore()
  const { share } = useShare()
  const reduce = useReducedMotion()
  const closeRef = useRef<HTMLButtonElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!card) return
    markSeen(card.id)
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

  const market = card?.kind === 'market'
  const date = (card && findCard(card.id)?.date) ?? deck?.date ?? ''

  return (
    <AnimatePresence>
      {card && deck && (
        <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: SHEET_EASE }} onClick={() => setOpenCard(null)}>
          <motion.div className="drawer" role="dialog" aria-modal="true" aria-label={card.title}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0, transition: { type: 'spring', stiffness: 380, damping: 34 } }}
            exit={reduce ? { opacity: 0 } : { y: '100%', transition: { duration: 0.26, ease: SHEET_EASE } }}
            onClick={e => e.stopPropagation()}>
            <div className="drawer__bar">
              <span className="drawer__where">
                {card.country && <img src={flagUrl(card.country.code)} alt="" width={16} height={12} />}
                {market ? card.title : <>{card.country?.name ?? card.location.name}, {CATEGORY_LABEL[categoryOf(card)]}</>}
              </span>
              <button ref={closeRef} type="button" className="act act--small" onClick={() => setOpenCard(null)}>닫기</button>
            </div>

            <div className="drawer__scroll" ref={scrollRef}>
              <div className="drawer__lead">
                <MiniCard card={card} size="md" />
                <div className="drawer__actions">
                  <button type="button" className="act" aria-pressed={!!starred[card.id]} onClick={() => toggleStar(card.id)}>{starred[card.id] ? '킵했어요' : '킵'}</button>
                  <button type="button" className="act" onClick={() => share(card)}>{SOCIAL ? '친구에게 보내기' : '공유하기'}</button>
                  {SOCIAL && <div className="reactions" role="group" aria-label="반응">
                    {REACTIONS.map(r => (
                      <button key={r} type="button" className="chip" aria-pressed={reactions[card.id] === r} onClick={() => react(card.id, r)}>{r}</button>
                    ))}
                  </div>}
                </div>
              </div>

              <div className="drawer__read">{market ? <MarketBoard card={card} date={date} variant="sheet" /> : <ReadingBody card={card} date={date} />}</div>

              {!market && <section className="read__section">
                <h3>같이 보면 좋은 카드</h3>
                <div className="rail" role="list">
                  {similarCards(card, deck.cards).map(c => (
                    <button key={c.id} type="button" role="listitem" className="rail__item" onClick={() => setOpenCard(c)} aria-label={c.title}>
                      <MiniCard card={c} />
                    </button>
                  ))}
                </div>
              </section>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
