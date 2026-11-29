import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform,
  type PanInfo, type Variants,
} from 'framer-motion'
import { BookOpen, Bookmark, ChevronLeft, Send, X } from 'lucide-react'
import type { NewsCard } from '../types'
import { tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { HoloCard } from './HoloCard'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'
import { watchFrames } from '../lib/device'

const EASE_OUT = [0.16, 1, 0.3, 1] as const
const DEAL = { type: 'spring' as const, stiffness: 340, damping: 26 }
const PRESS = { type: 'spring' as const, stiffness: 500, damping: 24 }

/** Full-screen deck session: open, deal, decide card by card, then the deck's summary. */
export function Session({ pack, resume, onClose, onNext }: { pack: Pack; resume?: boolean; onClose: () => void; onNext: (p: Pack) => void }) {
  const { deck } = useStore()
  // the queue is the pack as given: the whole day, the cards left, or only the ones just added
  const [phase, setPhase] = useState<'opening' | 'play' | 'done'>(resume ? 'play' : 'opening')
  const [i, setI] = useState(0)

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelectorAll('[role="dialog"]').length === 1) onClose() }
    window.addEventListener('keydown', k)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = '' }
  }, [onClose])

  if (!deck) return null
  const nextPack: Pack | undefined = undefined

  return (
    <motion.div className="session" role="dialog" aria-modal="true" aria-label={`${pack.label} 덱`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
      <header className="session__bar">
        <motion.button type="button" className="icon-btn" onClick={onClose} aria-label="선반으로" whileTap={{ scale: 0.92 }} transition={PRESS}>
          <ChevronLeft size={20} />
        </motion.button>
        <span className="session__title">{pack.label}</span>
        <span className="session__count mono">{Math.min(i + 1, pack.cards.length)}/{pack.cards.length}</span>
      </header>
      <div className="session__track" aria-hidden="true">
        <motion.i animate={{ scaleX: Math.min(i, pack.cards.length) / pack.cards.length }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
      </div>

      <AnimatePresence mode="wait">
        {phase === 'opening' && <Opening key="o" pack={pack} onDone={() => setPhase('play')} />}
        {phase === 'play' && <Play key="p" pack={pack} date={pack.date} i={i} setI={setI} onDone={() => setPhase('done')} />}
        {phase === 'done' && <DeckDone key="d" pack={pack} next={nextPack} onNext={onNext} onClose={onClose} />}
      </AnimatePresence>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ opening: zoom in, split, (SIR) shockwave */
function Opening({ pack, onDone }: { pack: Pack; onDone: () => void }) {
  const [split, setSplit] = useState(false)
  const done = useRef(false)
  const finish = () => { if (!done.current) { done.current = true; onDone() } }
  useEffect(() => {
    const a = window.setTimeout(() => setSplit(true), 380)
    const b = window.setTimeout(finish, 380 + 420 + (pack.counts.R ? 160 : 0))
    return () => { clearTimeout(a); clearTimeout(b) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const half = (side: 'l' | 'r') => (
    <motion.span className={`opening__half opening__half--${side}`} aria-hidden="true"
      animate={split ? { x: side === 'l' ? -90 : 90, rotate: side === 'l' ? -8 : 8, opacity: 0 } : { x: 0, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.42, ease: EASE_OUT }}>
      <i data-shine={pack.shine} />
    </motion.span>
  )

  return (
    <motion.div className="opening" onClick={finish} role="presentation" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      <motion.div className="opening__deck" initial={{ scale: 0.82, opacity: 0 }} animate={{ scale: split ? 1.12 : 1.04, opacity: 1 }} transition={DEAL}>
        {pack.counts.R > 0 && split && (
          <>
            <motion.span className="shockwave" aria-hidden="true" initial={{ scale: 0.3, opacity: 0.95 }} animate={{ scale: 2.6, opacity: 0 }} transition={{ duration: 0.8, ease: EASE_OUT }} />
            <motion.span className="shockwave shockwave--2" aria-hidden="true" initial={{ scale: 0.3, opacity: 0.8 }} animate={{ scale: 2.1, opacity: 0 }} transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }} />
          </>
        )}
        {half('l')}
        {half('r')}
      </motion.div>
      <p className="opening__label">{pack.label} <span className="mono">{pack.cards.length}</span>장{pack.counts.R ? `, R ${pack.counts.R}장` : ''}</p>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ play */
type Via = 'swipe' | 'pointer' | 'key'
type Kind = 'keep' | 'pass'
type Dir = 'left' | 'right' | 'down'
interface Exit { kind: Kind; via: Via; dir: Dir }

// swipe sideways = pass (either way), down = keep, up = share (the card springs back and the share sheet opens).
// The card that leaves flies the way it was sent; a key press swaps without motion.
const FLY = { duration: 0.3, ease: [0.2, 0, 0.6, 1] as const, opacity: { duration: 0.3, delay: 0.06 } }
const exitFor = (e: Exit) =>
  e.via === 'key' ? { opacity: 0, transition: { duration: 0 } }
    : e.dir === 'down' ? { y: 700, rotate: 6, scale: 0.9, opacity: 0, transition: FLY }
      : e.dir === 'left' ? { x: -460, y: 30, rotate: -18, opacity: 0, transition: FLY }
        : { x: 460, y: 30, rotate: 18, opacity: 0, transition: FLY }

const cardVariants: Variants = {
  dealt: (c: { depth: number; first: boolean }) => ({ opacity: 0, y: c.first ? 160 : 28, scale: c.first ? 0.86 : 0.79, rotate: c.first ? -6 : 0 }),
  stack: (c: { depth: number; first: boolean }) => ({
    opacity: 1, y: c.depth * 14, scale: 1 - c.depth * 0.07, rotate: 0,
    transition: { ...DEAL, delay: c.first ? (2 - c.depth) * 0.05 : 0 },
  }),
  // when leaving, AnimatePresence swaps in its own custom: the latest Exit
  out: (e: Exit) => exitFor(e),
}
function Play({ pack, date, i, setI, onDone }: { pack: Pack; date: string; i: number; setI: (n: number) => void; onDone: () => void }) {
  const { markSeen, keep, pass, starred, setOpenCard } = useStore()
  const { share } = useShare()
  const [flipped, setFlipped] = useState(false)
  const [exit, setExit] = useState<Exit>({ kind: 'pass', via: 'pointer', dir: 'right' })
  const [leaving, setLeaving] = useState<Kind | null>(null)
  const first = useRef(true)
  const card = pack.cards[i]
  const kept = useMemo(() => pack.cards.filter(c => starred[c.id]).length, [pack, starred])

  useEffect(() => { if (card) markSeen(card.id) }, [card, markSeen])
  useEffect(() => { const t = window.setTimeout(() => { first.current = false }, 600); return () => clearTimeout(t) }, [])
  useEffect(() => watchFrames(), []) // a phone that cannot keep up steps its effects down

  const decide = (kind: Kind, via: Via, dir: Dir = kind === 'keep' ? 'down' : 'right') => {
    if (!card || leaving) return
    if (kind === 'keep') keep(card.id); else pass(card.id)
    setExit({ kind, via, dir })
    setFlipped(false)
    const advance = () => {
      setLeaving(null)
      setI(i + 1)
      if (i + 1 >= pack.cards.length) window.setTimeout(onDone, via === 'key' ? 60 : 520)
    }
    // a swipe already shows its stamp and is already moving: it flies on from where the finger let go,
    // with no pause (a pause let the card drift back before it left, so it looked like it moved twice)
    if (via !== 'pointer') advance()
    else { setLeaving(kind); window.setTimeout(advance, 110) } // a button press: the stamp lands, then the card flies
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelectorAll('[role="dialog"]').length > 1) return
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd') { e.preventDefault(); decide('pass', 'key') }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); decide('keep', 'key') }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); if (card) share(card) }
      else if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const visible = pack.cards.slice(i, i + 3)

  return (
    <motion.div className="play" data-reading={flipped || undefined} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
      <div className="play__stage">
        <AnimatePresence mode="popLayout" custom={exit}>
          {visible.map((c, depth) => (
            <StackCard key={c.id} card={c} depth={depth} first={first.current}
              serial={`${String(i + depth + 1).padStart(2, '0')}/${String(pack.cards.length).padStart(2, '0')}`} date={pack.dates?.[c.id] ?? date}
              flipped={depth === 0 && flipped} leaving={depth === 0 ? leaving : null}
              onFlip={() => setFlipped(f => !f)} onDecide={(k, v, d) => decide(k, v, d)} onShare={() => share(c)} />
          )).reverse()}
        </AnimatePresence>
      </div>

      <Dock kept={kept} disabled={!card}
        onKeep={() => decide('keep', 'pointer')} onPass={() => decide('pass', 'pointer')}
        onRead={() => card && setOpenCard(card)} onShare={() => card && share(card)} />
    </motion.div>
  )
}

function StackCard({ card, depth, first, serial, date, flipped, leaving, onFlip, onDecide, onShare }: {
  card: NewsCard; depth: number; first: boolean; serial: string; date: string; flipped: boolean; leaving: Kind | null
  onFlip: () => void; onDecide: (k: Kind, via: Via, dir?: Dir) => void; onShare: () => void
}) {
  const top = depth === 0
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const tier = card.kind === 'market' ? null : tierOf(card)
  const shiny = tier === 'R' || tier === 'A'
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useTransform(x, [-200, 0, 200], [-18, 0, 18])   // the card pivots with the finger
  const passDrag = useTransform(x, v => Math.min(1, Math.max(0, (Math.abs(v) - 30) / 90)))
  const keepDrag = useTransform(y, [30, 120], [0, 1])
  const shareDrag = useTransform(y, [-30, -120], [0, 1])
  const dim = useTransform(x, v => Math.min(0.45, Math.max(0, (Math.abs(v) - 30) / 380)))   // a pass dims the card
  const back = () => {
    animate(x, 0, { type: 'spring', stiffness: 420, damping: 30 })
    animate(y, 0, { type: 'spring', stiffness: 420, damping: 30 })
  }

  // a third of the card (at most 115px) or a real flick decides; the axis that moved more wins. Less springs back.
  const end = (_: unknown, info: PanInfo) => {
    setDragging(false)
    const { offset, velocity } = info
    const w = ref.current?.offsetWidth ?? 340
    const reach = Math.min(w * 0.34, 115)
    const sideways = Math.abs(offset.x) > Math.abs(offset.y)
    const d = sideways ? offset.x : offset.y
    const v = sideways ? velocity.x : velocity.y
    const go = Math.abs(d) >= reach || (Math.abs(d) >= 55 && Math.abs(v) >= 780)
    if (!go) return back()
    if (sideways) return onDecide('pass', 'swipe', d < 0 ? 'left' : 'right')
    if (d > 0) return onDecide('keep', 'swipe', 'down')
    back(); onShare()                                                // up: share, and the card stays
  }

  return (
    <motion.div ref={ref} className="swipe" data-depth={depth} inert={top ? undefined : true}
      style={top ? { x, y, rotate, zIndex: 10 } : { zIndex: 10 - depth }}
      drag={top && !flipped} dragDirectionLock dragElastic={1} dragMomentum={false}
      onDragStart={() => setDragging(true)} onDragEnd={end}
      custom={{ depth, first }} variants={cardVariants} initial="dealt" animate="stack" exit="out">
      {top && <motion.div className="swipe__edge" style={{ opacity: keepDrag }} aria-hidden="true" />}
      {top && <motion.div className="swipe__dim" style={{ opacity: dim }} aria-hidden="true" />}
      {top && (
        <>
          <motion.span className="stamp stamp--keep" style={{ opacity: leaving === 'keep' ? 1 : keepDrag }} aria-hidden="true">KEEP</motion.span>
          <motion.span className="stamp stamp--pass" style={{ opacity: leaving === 'pass' ? 1 : passDrag }} aria-hidden="true">PASS</motion.span>
          <motion.span className="stamp stamp--share" style={{ opacity: shareDrag }} aria-hidden="true">SHARE</motion.span>
        </>
      )}
      {depth <= 1 && (
        <HoloCard card={card} serial={serial} date={date} flipped={flipped} live={top} still={dragging}
          onFlip={onFlip} onKeep={() => onDecide('keep', 'pointer')} onPass={() => onDecide('pass', 'pointer')} onShare={onShare} />
      )}
      {top && shiny && <Reveal tier={tier} />}
      {/* the card underneath stays covered until it is on top, then the cover lifts */}
      <motion.span className="stack-cover" aria-hidden="true" initial={false}
        animate={{ opacity: top ? 0 : 1 }} transition={{ duration: top ? 0.2 : 0, delay: top ? 0.06 : 0 }}>
        <span className="stack-ghost" data-depth={depth} />
      </motion.span>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ an R or A card arrives: flash, ring, sparks, its name
 * Plays once when the card reaches the top. Only transforms and opacity, so it costs a phone nothing. */
const SPARKS = Array.from({ length: 14 }, (_, n) => {
  const a = (n / 14) * Math.PI * 2 + (n % 2 ? 0.2 : -0.1)
  const r = n % 3 === 0 ? 150 : n % 3 === 1 ? 118 : 92
  return { dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r * 1.2), d: (n % 4) * 0.03 }
})
function Reveal({ tier }: { tier: 'R' | 'A' }) {
  const reduce = useReducedMotion()
  useEffect(() => { if (tier === 'R' && !reduce) navigator.vibrate?.(18) }, [tier, reduce])
  if (reduce) return null
  return (
    <span className="reveal" data-tier={tier} aria-hidden="true">
      <span className="reveal__flash" />
      <span className="reveal__ring" />
      {tier === 'R' && <span className="reveal__ring reveal__ring--2" />}
      {SPARKS.map((p, n) => (
        <i key={n} className="reveal__spark" style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, animationDelay: `${0.08 + p.d}s` } as React.CSSProperties} />
      ))}
      <b className="reveal__label">{tier === 'R' ? 'R · 극도로 중요' : 'A · 매우 중요'}</b>
    </span>
  )
}

/* ------------------------------------------------------------------ the floating glass dock */
function Dock({ kept, disabled, onKeep, onPass, onRead, onShare }: {
  kept: number; disabled: boolean; onKeep: () => void; onPass: () => void; onRead: () => void; onShare: () => void
}) {
  const reduce = useReducedMotion()
  const [pulse, setPulse] = useState(0)
  const prev = useRef(kept)
  useEffect(() => { if (kept > prev.current) setPulse(p => p + 1); prev.current = kept }, [kept])
  const press = { whileHover: { scale: 1.04 }, whileTap: { scale: 0.92 }, transition: PRESS }

  return (
    <div className="dock-glass" role="group" aria-label="카드 결정">
      <motion.button type="button" className="dock-glass__keep" onClick={onKeep} disabled={disabled} {...press}>
        <Bookmark size={18} strokeWidth={2.2} aria-hidden="true" />
        <span>킵</span>
        <span className="count" aria-label={`보관 ${kept}장`}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.b key={kept} className="mono" initial={{ y: reduce ? 0 : 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: reduce ? 0 : -14, opacity: 0 }} transition={PRESS}>{kept}</motion.b>
          </AnimatePresence>
          <AnimatePresence>
            {pulse > 0 && <motion.i key={pulse} className="count__ring" aria-hidden="true" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 0.6, ease: EASE_OUT }} />}
          </AnimatePresence>
        </span>
      </motion.button>
      <motion.button type="button" className="dock-glass__round" onClick={onRead} disabled={disabled} aria-label="전문 읽기" {...press}>
        <BookOpen size={18} strokeWidth={2.2} />
      </motion.button>
      <motion.button type="button" className="dock-glass__round" onClick={onShare} disabled={disabled} aria-label="친구에게 보내기" {...press}>
        <Send size={17} strokeWidth={2.2} />
      </motion.button>
      <motion.button type="button" className="dock-glass__pass" onClick={onPass} disabled={disabled} {...press}>
        <span>패스</span>
        <X size={18} strokeWidth={2.4} aria-hidden="true" />
      </motion.button>
    </div>
  )
}

/* ------------------------------------------------------------------ the deck's end */
function DeckDone({ pack, next, onNext, onClose }: { pack: Pack; next?: Pack; onNext: (p: Pack) => void; onClose: () => void }) {
  const { starred, setOpenCard } = useStore()
  const kept = pack.cards.filter(c => starred[c.id])
  return (
    <motion.div className="done" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={DEAL}>
      <p className="done__kicker">{pack.label} 덱을 다 넘겼어요</p>
      <h2 className="done__title"><span className="mono">{kept.length}</span>장 보관, <span className="mono">{pack.cards.length - kept.length}</span>장 패스</h2>
      {kept.length > 0 && (
        <motion.div className="rail" role="list" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
          {kept.map(c => (
            <motion.button key={c.id} type="button" role="listitem" className="rail__item" onClick={() => setOpenCard(c)} aria-label={c.title}
              variants={{ h: { opacity: 0, y: 20 }, s: { opacity: 1, y: 0, transition: DEAL } }} whileHover={{ y: -4 }}>
              <MiniCard card={c} />
            </motion.button>
          ))}
        </motion.div>
      )}
      <div className="done__actions">
        {next && <motion.button type="button" className="cta" onClick={() => onNext(next)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }} transition={PRESS}>다음 덱 열기: {next.label} {next.cards.length}장</motion.button>}
        <motion.button type="button" className="pill pill--wide" onClick={onClose} whileTap={{ scale: 0.96 }} transition={PRESS}>선반으로</motion.button>
      </div>
    </motion.div>
  )
}
