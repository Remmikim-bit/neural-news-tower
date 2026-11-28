import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import type { NewsCard } from '../types'
import { RARITY } from '../data/meta'
import { useStore } from '../store'
import { NewsCardView } from './NewsCardView'

const packOrder = (cards: NewsCard[]) =>
  [...cards].sort((a, b) => RARITY[a.rarity].order - RARITY[b.rarity].order)

export function PackScreen() {
  const { deck, packsOpened, markPackOpened } = useStore()
  const [phase, setPhase] = useState<'sealed' | 'tearing' | 'deck' | 'done'>('sealed')

  useEffect(() => {
    if (deck && packsOpened[deck.date]) setPhase('done')
  }, [deck, packsOpened])

  if (!deck) return null
  const open = () => {
    setPhase('tearing')
    setTimeout(() => setPhase('deck'), 900)
  }

  return (
    <div className="pack-screen">
      <AnimatePresence mode="wait">
        {(phase === 'sealed' || phase === 'tearing') && (
          <motion.div key="pack" className="pack-wrap" exit={{ opacity: 0, scale: 0.9 }}>
            <Pack tearing={phase === 'tearing'} count={deck.cards.length} date={deck.date} onOpen={open} />
          </motion.div>
        )}
        {phase === 'deck' && (
          <motion.div key="deck" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="deck-wrap">
            <Deck cards={packOrder(deck.cards)} onDone={() => { markPackOpened(deck.date); setPhase('done') }} />
          </motion.div>
        )}
        {phase === 'done' && (
          <motion.div key="done" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <PackSummary onReplay={() => setPhase('deck')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Pack({ tearing, count, date, onOpen }: { tearing: boolean; count: number; date: string; onOpen: () => void }) {
  return (
    <div className="pack-stage">
      <motion.button
        className={`pack ${tearing ? 'tearing' : ''}`}
        onClick={onOpen}
        drag={tearing ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.4}
        onDragEnd={(_, i) => { if (i.offset.y > 60) onOpen() }}
        animate={tearing ? { scale: [1, 1.08, 0.6], rotate: [0, -3, 3, 0], opacity: [1, 1, 0] } : { y: [0, -8, 0] }}
        transition={tearing ? { duration: 0.9 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="pack-foil" />
        <div className="pack-top">
          <span className="tear-line" />
        </div>
        <div className="pack-body">
          <div className="pack-logo">NEWS<br />DECK</div>
          <div className="pack-ed">DAILY BOOSTER</div>
          <div className="pack-date">{date.replace(/-/g, '.')}</div>
          <div className="pack-count">{count}장 · 레전더리 확정</div>
        </div>
      </motion.button>
      <p className="pack-hint">{tearing ? '개봉 중…' : '탭하거나 아래로 당겨서 개봉'}</p>
    </div>
  )
}

function Deck({ cards, onDone }: { cards: NewsCard[]; onDone: () => void }) {
  const { markSeen, toggleStar, setOpenCard, starred } = useStore()
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [burst, setBurst] = useState<string | null>(null)
  const card = cards[i]

  useEffect(() => {
    if (!card) return
    if (card.rarity === 'legendary' || card.rarity === 'holo') {
      setBurst(card.solemn ? null : card.rarity)
      const t = setTimeout(() => setBurst(null), 1300)
      return () => clearTimeout(t)
    }
  }, [card])

  const next = (dir: 1 | -1) => {
    if (!card) return
    markSeen(card.id)
    if (dir === 1 && !starred[card.id]) toggleStar(card.id)
    setFlipped(false)
    if (i + 1 >= cards.length) onDone()
    else setI(i + 1)
  }

  if (!card) return null
  return (
    <div className="deck">
      <div className="deck-progress">
        {cards.map((c, k) => (
          <span key={c.id} className={`pip r-${c.rarity} ${k < i ? 'done' : ''} ${k === i ? 'cur' : ''}`} />
        ))}
      </div>

      <div className="deck-stack">
        {cards.slice(i + 1, i + 3).reverse().map((c, k, arr) => (
          <div key={c.id} className="stack-ghost" style={{ transform: `translateY(${(arr.length - k) * 10}px) scale(${1 - (arr.length - k) * 0.04})` }}>
            <div className="ghost-back" />
          </div>
        ))}
        <AnimatePresence>
          <SwipeCard key={card.id} card={card} flipped={flipped} onFlip={() => setFlipped(f => !f)} onSwipe={next} />
        </AnimatePresence>
        <AnimatePresence>
          {burst && (
            <motion.div
              className={`burst burst-${burst}`}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.4 }}
              transition={{ duration: 0.5 }}
            >
              {burst === 'legendary' ? 'LEGENDARY!' : 'HOLO!'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="deck-actions">
        <button className="btn ghost" onClick={() => next(-1)}>← 패스</button>
        <button className="btn" onClick={() => setOpenCard(card)}>자세히</button>
        <button className="btn star" onClick={() => next(1)}>⭐ 킵 →</button>
      </div>
      <p className="deck-hint">{i + 1} / {cards.length} · 카드를 탭하면 뒤집혀요 · 좌우로 넘기기</p>
    </div>
  )
}

function SwipeCard({ card, flipped, onFlip, onSwipe }: { card: NewsCard; flipped: boolean; onFlip: () => void; onSwipe: (d: 1 | -1) => void }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-200, 200], [-18, 18])
  const keepOpacity = useTransform(x, [20, 120], [0, 1])
  const passOpacity = useTransform(x, [-120, -20], [1, 0])
  const [dragging, setDragging] = useState(false)

  const end = (_: unknown, info: PanInfo) => {
    setTimeout(() => setDragging(false), 0)
    if (info.offset.x > 110 || info.velocity.x > 600) onSwipe(1)
    else if (info.offset.x < -110 || info.velocity.x < -600) onSwipe(-1)
  }

  return (
    <motion.div
      className="swipe"
      style={{ x, rotate }}
      drag="x"
      dragSnapToOrigin
      onDragStart={() => setDragging(true)}
      onDragEnd={end}
      initial={{ y: 40, opacity: 0, scale: 0.92 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ x: x.get() >= 0 ? 420 : -420, opacity: 0, transition: { duration: 0.28 } }}
    >
      <motion.div className="swipe-tag keep" style={{ opacity: keepOpacity }}>KEEP ⭐</motion.div>
      <motion.div className="swipe-tag pass" style={{ opacity: passOpacity }}>PASS</motion.div>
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
  return (
    <div className="summary">
      <h2>오늘의 팩 개봉 완료</h2>
      <p className="muted">{deck.editionNote}</p>
      <div className="stat-row">
        <div className="stat"><b>{got}</b><span>/ {deck.cards.length} 수집</span></div>
        <div className="stat"><b>{deck.cards.filter(c => c.rarity === 'legendary').length}</b><span>레전더리</span></div>
        <div className="stat"><b>{evolved.length}</b><span>진화한 이슈</span></div>
      </div>

      <h3>오늘 꼭 볼 3장</h3>
      <div className="mini-row">
        {top3.map(c => (
          <button key={c.id} className="mini-btn" onClick={() => setOpenCard(c)}>
            <NewsCardView card={c} size="mini" interactive={false} />
          </button>
        ))}
      </div>

      {evolved.length > 0 && (
        <>
          <h3>어제와 달라진 것</h3>
          <ul className="evo-list">
            {evolved.map(c => (
              <li key={c.id} onClick={() => setOpenCard(c)}>
                <span className="evo-stage">{c.evolution!.stage}단계</span>
                <span>{c.evolution!.steps[c.evolution!.steps.length - 1]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <button className="btn ghost wide" onClick={onReplay}>팩 다시 넘겨보기</button>
    </div>
  )
}
