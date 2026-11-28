import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'framer-motion'
import type { NewsCard } from '../types'
import { RARITY } from '../data/meta'
import { useStore } from '../store'
import { NewsCardView } from './NewsCardView'

// one curve for everything that enters: fast out of the gate, long settle
const EASE_OUT = [0.16, 1, 0.3, 1] as const

const packOrder = (cards: NewsCard[]) =>
  [...cards].sort((a, b) => RARITY[a.rarity].order - RARITY[b.rarity].order)

// a deterministic paste tilt per card, between -1.5deg and 1.5deg
const tiltOf = (id: string) => {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return ((Math.abs(h) % 7) - 3) * 0.5
}

export function PackScreen() {
  const { deck, packsOpened, markPackOpened } = useStore()
  const [phase, setPhase] = useState<'sealed' | 'tearing' | 'deck' | 'done'>('sealed')

  useEffect(() => {
    if (deck && packsOpened[deck.date]) setPhase('done')
  }, [deck, packsOpened])

  if (!deck) return null
  const open = () => {
    if (phase !== 'sealed') return
    // the tear is 400ms (.pack__sheet); under reduced motion there is nothing to wait for
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) { setPhase('deck'); return }
    setPhase('tearing')
    window.setTimeout(() => setPhase('deck'), 400)
  }

  return (
    <div className="pack-screen">
      <AnimatePresence mode="wait" initial={false}>
        {(phase === 'sealed' || phase === 'tearing') && (
          <motion.div key="pack" exit={{ opacity: 0, y: 24, transition: { duration: 0.2, ease: EASE_OUT } }}>
            <Pack tearing={phase === 'tearing'} onOpen={open} />
          </motion.div>
        )}
        {phase === 'deck' && (
          <motion.div key="deck" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2 } }}>
            <Deck cards={packOrder(deck.cards)} onDone={() => { markPackOpened(deck.date); setPhase('done') }} />
          </motion.div>
        )}
        {phase === 'done' && (
          <motion.div key="done" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } }}>
            <PackSummary onReplay={() => setPhase('deck')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Pack({ tearing, onOpen }: { tearing: boolean; onOpen: () => void }) {
  const { deck } = useStore()
  if (!deck) return null
  const legend = deck.cards.filter(c => c.rarity === 'legendary').length
  const [y, m, d] = deck.date.split('-')
  return (
    <div className="pack-stage">
      <button className="pack" data-tearing={tearing || undefined} onClick={onOpen} aria-label="오늘의 팩 뜯기">
        <span className="pack__strip">
          <span className="pack__perf" />
          <span className="pack__strip-label">여기를 뜯으세요</span>
        </span>
        <span className="pack__sheet">
          <span className="pack__date num">{d}<span className="pack__month">{Number(m)}월</span></span>
          <span className="pack__name">NEWSDECK</span>
          <span className="pack__line">{y}년 {Number(m)}월 {Number(d)}일 판</span>
          <span className="pack__contents">
            <span><b className="num">{deck.cards.length}</b>장</span>
            <span><b className="num">{legend}</b>장 레전더리</span>
          </span>
        </span>
        <span className="pack__fluoro">FT와 NYT 지면에서</span>
      </button>
      <p className="pack-hint">팩을 누르면 뜯어집니다</p>
    </div>
  )
}

function Deck({ cards, onDone }: { cards: NewsCard[]; onDone: () => void }) {
  const { markSeen, toggleStar, setOpenCard, starred } = useStore()
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  // how the last card left: its direction, and whether a key did it (keys swap without motion)
  const [leave, setLeave] = useState<Leave>({ dir: 1, via: 'pointer' })
  const reduce = !!useReducedMotion()
  const card = cards[i]

  const next = (d: 1 | -1, via: Leave['via'] = 'pointer') => {
    if (!card) return
    markSeen(card.id)
    if (d === 1 && !starred[card.id]) toggleStar(card.id)
    setLeave({ dir: d, via })
    setFlipped(false)
    if (i + 1 >= cards.length) onDone()
    else setI(i + 1)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, [role="dialog"]')) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === 'ArrowRight') next(1, 'key')
      if (e.key === 'ArrowLeft') next(-1, 'key')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!card) return null
  return (
    <div className="deck">
      <div className="deck__count">
        <span className="deck__n num">{String(i + 1).padStart(2, '0')}</span>
        <span className="deck__of num">/ {cards.length}</span>
        <span className="deck__track" aria-hidden="true"><span style={{ transform: `scaleX(${(i + 1) / cards.length})` }} /></span>
      </div>

      <div className="deck__stack">
        {cards[i + 1] && <div className="deck__under" style={{ rotate: `${tiltOf(cards[i + 1].id)}deg` }} />}
        {/* custom reaches the card that is leaving, so it exits the way it was sent */}
        <AnimatePresence initial={false} custom={{ ...leave, reduce }}>
          <SwipeCard key={card.id} card={card} tilt={tiltOf(card.id)} leave={leave} flipped={flipped} onFlip={() => setFlipped(f => !f)} onSwipe={d => next(d)} />
        </AnimatePresence>
      </div>

      <div className="deck__actions">
        <button className="btn btn--secondary" onClick={() => next(-1)}>넘기기</button>
        <button className="btn btn--secondary" onClick={() => setOpenCard(card)}>자세히</button>
        <button className="btn btn--primary" onClick={() => next(1)}>지갑에 킵</button>
      </div>
      <p className="deck__hint">카드를 누르면 뒷면의 근거가 보입니다. 좌우로 밀거나 화살표 키로 넘겨요.</p>
    </div>
  )
}

interface Leave { dir: 1 | -1; via: 'pointer' | 'key' }

// variants read `custom`, which AnimatePresence hands to the exiting card at exit time
const swipeVariants = {
  hidden: (l: Leave & { reduce: boolean }) =>
    l.via === 'key' || l.reduce ? { opacity: 0 } : { opacity: 0, y: 28 },
  shown: (l: Leave & { reduce: boolean }) => ({
    opacity: 1, y: 0,
    transition: l.via === 'key' ? { duration: 0.1 } : { duration: 0.25, ease: EASE_OUT },
  }),
  exit: (l: Leave & { reduce: boolean }) =>
    l.via === 'key' ? { opacity: 0, transition: { duration: 0 } }
      : l.reduce ? { opacity: 0, transition: { duration: 0.2 } }
      // a spring carries on with the speed the finger released it at
      : { x: l.dir * 460, opacity: 0, transition: { type: 'spring' as const, duration: 0.5, bounce: 0.2 } },
}

function SwipeCard({ card, tilt, leave, flipped, onFlip, onSwipe }: {
  card: NewsCard; tilt: number; leave: Leave; flipped: boolean; onFlip: () => void; onSwipe: (d: 1 | -1) => void
}) {
  const reduce = !!useReducedMotion()
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 0, 240], [tilt - 10, tilt, tilt + 10])
  const keep = useTransform(x, [24, 110], [0, 1])
  const pass = useTransform(x, [-110, -24], [1, 0])
  const [dragging, setDragging] = useState(false)

  const end = (_: unknown, info: PanInfo) => {
    window.setTimeout(() => setDragging(false), 0)
    const { offset, velocity } = info
    // far enough, or a light flick (0.11 px/ms) once it has moved a little
    const flick = Math.abs(offset.x) > 24 && Math.abs(velocity.x) > 110
    if (offset.x > 100 || (flick && velocity.x > 0)) onSwipe(1)
    else if (offset.x < -100 || (flick && velocity.x < 0)) onSwipe(-1)
  }

  return (
    <motion.div
      className="swipe"
      style={{ x, rotate }}
      drag="x"
      dragSnapToOrigin
      dragElastic={0.9}
      onDragStart={() => setDragging(true)}
      onDragEnd={end}
      custom={{ ...leave, reduce }}
      variants={swipeVariants}
      initial="hidden"
      animate="shown"
      exit="exit"
      data-arrive={leave.via !== 'key' && (card.rarity === 'legendary' || card.rarity === 'holo') ? '' : undefined}
    >
      <motion.span className="swipe__verdict swipe__verdict--keep" style={{ opacity: keep }}>킵</motion.span>
      <motion.span className="swipe__verdict swipe__verdict--pass" style={{ opacity: pass }}>넘김</motion.span>
      <NewsCardView card={card} flipped={flipped} onFlip={() => { if (!dragging) onFlip() }} />
    </motion.div>
  )
}

function PackSummary({ onReplay }: { onReplay: () => void }) {
  const { deck, setOpenCard, seen } = useStore()
  const top3 = useMemo(
    () => (deck ? [...deck.cards].sort((a, b) => RARITY[b.rarity].order - RARITY[a.rarity].order).slice(0, 3) : []),
    [deck],
  )
  if (!deck) return null
  const evolved = deck.cards.filter(c => c.evolution)
  const got = deck.cards.filter(c => seen[c.id]).length
  const legend = deck.cards.filter(c => c.rarity === 'legendary').length

  return (
    <div className="summary">
      <h1 className="summary__title">오늘 팩, 다 넘겼습니다</h1>

      <div className="flyers">
        <div className="flyer flyer--fluoro" style={{ rotate: '-1.5deg' }}>
          <span className="flyer__num num">{got}</span>
          <span className="flyer__label">{deck.cards.length}장 가운데 모은 카드</span>
        </div>
        <div className="flyer" style={{ rotate: '1deg' }}>
          <span className="flyer__num num">{legend}</span>
          <span className="flyer__label">레전더리</span>
        </div>
        <div className="flyer">
          <span className="flyer__num num">{evolved.length}</span>
          <span className="flyer__label">어제보다 커진 이슈</span>
        </div>
      </div>

      <h2 className="section-head">꼭 볼 세 장</h2>
      <div className="mini-row">
        {top3.map(c => (
          <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)} aria-label={c.title}>
            <NewsCardView card={c} size="mini" interactive={false} />
          </button>
        ))}
      </div>

      {evolved.length > 0 && (
        <>
          <h2 className="section-head">어제와 달라진 것</h2>
          <div className="typed">
            {evolved.map(c => (
              <button key={c.id} className="typed__row" onClick={() => setOpenCard(c)}>
                <span className="typed__key">{c.evolution!.stage}단계</span>
                <span className="typed__val">
                  <b>{c.title}</b>
                  <span>{c.evolution!.steps[c.evolution!.steps.length - 1]}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <button className="btn btn--secondary btn--wide" onClick={onReplay}>팩 다시 넘겨보기</button>
      <p className="source-note">{deck.editionNote}</p>
    </div>
  )
}
