import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform,
  type MotionValue, type Variants,
} from 'framer-motion'
import { BookOpen, Bookmark, ChevronLeft, Send, Undo2, X } from 'lucide-react'
import type { NewsCard } from '../types'
import { tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { Prism } from './Today'
import { HoloCard } from './HoloCard'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'
import { Tally } from './Markets'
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
  // every keep or pass, newest last, so undo can put the card back exactly as it was
  const [hist, setHist] = useState<Step[]>([])
  const { restore } = useStore()
  const undo = () => {
    const h = hist[hist.length - 1]
    if (!h) return
    restore(h.id, h.was)
    setHist(hist.slice(0, -1))
    setI(h.i)
    if (phase === 'done') setPhase('play')
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelectorAll('[role="dialog"]').length === 1) onClose() }
    window.addEventListener('keydown', k)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = '' }
  }, [onClose])

  if (!deck) return null
  const nextPack: Pack | undefined = undefined

  return (
    <motion.div className="session" role="dialog" aria-modal="true" aria-label={pack.label}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
      <header className="session__bar">
        <motion.button type="button" className="icon-btn" onClick={onClose} aria-label="닫기" whileTap={{ scale: 0.92 }} transition={PRESS}>
          <ChevronLeft size={20} />
        </motion.button>
        <span className="session__title">{pack.label}</span>
        <span className="session__right">
          <span className="session__count mono">{Math.min(i + 1, pack.cards.length)}/{pack.cards.length}</span>
          <motion.button type="button" className="icon-btn session__undo" onClick={undo} disabled={!hist.length} aria-label="방금 넘긴 카드 되돌리기"
            whileTap={{ scale: 0.92 }} transition={PRESS}>
            <Undo2 size={18} />
          </motion.button>
        </span>
      </header>
      <div className="session__track" aria-hidden="true">
        <motion.i animate={{ scaleX: Math.min(i, pack.cards.length) / pack.cards.length }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
      </div>

      <AnimatePresence mode="wait">
        {phase === 'opening' && <Opening key="o" pack={pack} onDone={() => setPhase('play')} />}
        {phase === 'play' && <Play key="p" pack={pack} date={pack.date} i={i} setI={setI} onDone={() => setPhase('done')}
          onStep={st => setHist(h => [...h, st])} onUndo={hist.length ? undo : undefined} />}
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
    const b = window.setTimeout(finish, 380 + 420 + 260 + (pack.counts.R ? 160 : 0))     // 260: the tally lands
    return () => { clearTimeout(a); clearTimeout(b) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const half = (side: 'l' | 'r') => (
    <motion.span className={`opening__half opening__half--${side}`} aria-hidden="true"
      animate={split ? { x: side === 'l' ? -90 : 90, rotate: side === 'l' ? -8 : 8, opacity: 0 } : { x: 0, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.42, ease: EASE_OUT }}>
      <Prism />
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
      <p className="opening__label">{pack.label} <span className="mono">{pack.cards.length}</span>장</p>
      {/* what is inside, said as the pack splits: one mark after another */}
      {split ? <Tally counts={pack.counts} className="opening__tally" /> : <span className="tally-mini opening__tally" aria-hidden="true" />}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ play
 * A swipe is only an instruction. While the finger is down the card leans (at half the finger's travel) and the
 * stamp shows what letting go will do; letting go past the line hands over to a fixed, unhurried animation:
 *   sideways  PASS   stamp slams, card greys and shakes, then slides off that side
 *   down      KEEP   stamp slams, card glows green, then slides down at its own size (the count ticks)
 *   up        SHARE  card lifts, springs back, the share sheet opens
 * Short of the line, or back toward the middle, nothing happens: the card settles. No flicks, so a card can never
 * leave by accident. Undo puts the last card back. */
type Kind = 'keep' | 'pass' | 'share'
type Dir = 'left' | 'right' | 'down' | 'up'
interface Act { kind: Kind; dir: Dir; n: number }
interface Step { id: string; i: number; was: { kept: boolean; passed: boolean } }

const LEAN = 0.45          // the card follows the finger at this fraction
const LINE = 84            // finger travel that commits (px)
const intentOf = (dx: number, dy: number): { kind: Kind; dir: Dir } | null => {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (Math.max(ax, ay) < LINE) return null
  if (ax > ay * 1.2) return { kind: 'pass', dir: dx < 0 ? 'left' : 'right' }
  if (ay > ax * 1.2) return dy > 0 ? { kind: 'keep', dir: 'down' } : { kind: 'share', dir: 'up' }
  return null                                                     // diagonal: ambiguous, so nothing
}

const cardVariants: Variants = {
  dealt: (c: { depth: number; first: boolean }) => ({ opacity: 0, y: c.first ? 160 : 28, scale: c.first ? 0.86 : 0.79, rotate: c.first ? -6 : 0 }),
  stack: (c: { depth: number; first: boolean }) => ({
    opacity: 1, y: c.depth * 14, scale: 1 - c.depth * 0.07, rotate: 0,
    transition: { ...DEAL, delay: c.first ? (2 - c.depth) * 0.05 : 0 },
  }),
  out: { opacity: 0, transition: { duration: 0 } },   // the scripted animation already took the card away
}
function Play({ pack, date, i, setI, onDone, onStep, onUndo }: {
  pack: Pack; date: string; i: number; setI: (n: number) => void; onDone: () => void; onStep: (s: Step) => void; onUndo?: () => void
}) {
  const { markSeen, keep, pass, starred, passed, setOpenCard } = useStore()
  const { share } = useShare()
  const [flipped, setFlipped] = useState(false)
  const [act, setAct] = useState<Act | null>(null)
  const [note, setNote] = useState<{ kind: 'keep' | 'pass'; n: number } | null>(null)
  const first = useRef(true)
  const card = pack.cards[i]
  const kept = useMemo(() => pack.cards.filter(c => starred[c.id]).length, [pack, starred])

  useEffect(() => { if (card) markSeen(card.id) }, [card, markSeen])
  useEffect(() => { const t = window.setTimeout(() => { first.current = false }, 600); return () => clearTimeout(t) }, [])
  useEffect(() => watchFrames(), []) // a phone that cannot keep up steps its effects down
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(null), 2600); return () => clearTimeout(t) }, [note])

  const go = (kind: Kind, dir?: Dir) => {
    if (!card || act) return
    setFlipped(false)
    setAct({ kind, dir: dir ?? (kind === 'keep' ? 'down' : kind === 'share' ? 'up' : 'right'), n: Date.now() })
  }
  // the scripted animation finished: now the decision lands
  const acted = (a: Act) => {
    setAct(null)
    if (!card) return
    if (a.kind === 'share') { share(card); return }
    onStep({ id: card.id, i, was: { kept: !!starred[card.id], passed: !!passed[card.id] } })
    if (a.kind === 'keep') keep(card.id); else pass(card.id)
    setNote({ kind: a.kind, n: Date.now() })
    setI(i + 1)
    if (i + 1 >= pack.cards.length) window.setTimeout(onDone, 380)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelectorAll('[role="dialog"]').length > 1) return
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); go('pass', 'left') }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); go('pass', 'right') }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); go('keep') }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); go('share') }
      else if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); onUndo?.() }
      else if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // the card grows to fill the screen to be read and shrinks back: measure both sizes, then play the difference as one transform
  const stage = useRef<HTMLDivElement>(null)
  const was = useRef(flipped)
  const reduce = useReducedMotion()
  // until the card has landed, nothing behind it or under it is drawn and its foil stays still
  const [moving, setMoving] = useState(false)
  useLayoutEffect(() => {
    const el = stage.current, play = el?.parentElement
    if (!el || !play || was.current === flipped) return
    was.current = flipped
    el.getAnimations().forEach(a => a.cancel())
    const to = el.getBoundingClientRect()
    play.toggleAttribute('data-reading', !flipped)
    const from = el.getBoundingClientRect()
    play.toggleAttribute('data-reading', flipped)
    if (reduce) { el.animate([{ opacity: 0.4 }, { opacity: 1 }], 200); return }
    setMoving(true)
    const a = el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }],
      { duration: flipped ? 420 : 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
    a.onfinish = () => setMoving(false)
  }, [flipped, reduce])

  const visible = pack.cards.slice(i, i + 3)

  return (
    <motion.div className="play" data-reading={flipped || undefined} data-moving={moving || undefined} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
      <div className="play__stage" ref={stage}>
        <AnimatePresence mode="popLayout">
          {visible.map((c, depth) => (
            <StackCard key={c.id} card={c} depth={depth} first={first.current}
              serial={`${String(i + depth + 1).padStart(2, '0')}/${String(pack.cards.length).padStart(2, '0')}`} date={pack.dates?.[c.id] ?? date}
              flipped={depth === 0 && flipped} still={moving} act={depth === 0 ? act : null} onActed={acted}
              onFlip={() => setFlipped(f => !f)} onIntent={go} />
          )).reverse()}
        </AnimatePresence>
      </div>

      <div className="play__note" aria-live="polite">
        <AnimatePresence>
          {note && (
            <motion.div key={note.n} className="note" data-kind={note.kind}
              initial={{ y: 14, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -8, opacity: 0 }} transition={PRESS}>
              {note.kind === 'keep' ? <Bookmark size={15} strokeWidth={2.4} aria-hidden="true" /> : <X size={15} strokeWidth={2.6} aria-hidden="true" />}
              <span>{note.kind === 'keep' ? '보관함에 킵했어요' : '패스했어요'}</span>
              {onUndo && <button type="button" onClick={() => { setNote(null); onUndo() }}>되돌리기</button>}
            </motion.div>
          )}
          {/* the gestures, said once on the first card */}
          {!note && i === 0 && !flipped && !act && (
            <motion.div key="hint" className="note" data-kind="hint" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0 }}>
              <span>내리면 킵, 옆으로 밀면 패스, 올리면 공유해요</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Dock kept={kept} disabled={!card || !!act}
        onKeep={() => go('keep')} onPass={() => go('pass', 'right')}
        onRead={() => card && setOpenCard(card)} onShare={() => go('share')} />
    </motion.div>
  )
}

const wait = (ms: number) => new Promise(r => window.setTimeout(r, ms))

function StackCard({ card, depth, first, serial, date, flipped, still, act, onActed, onFlip, onIntent }: {
  card: NewsCard; depth: number; first: boolean; serial: string; date: string; flipped: boolean; still: boolean
  act: Act | null; onActed: (a: Act) => void; onFlip: () => void; onIntent: (k: Kind, d: Dir) => void
}) {
  const top = depth === 0
  const ref = useRef<HTMLDivElement>(null)
  const [stamp, setStamp] = useState<Kind | null>(null)
  const tier = card.kind === 'market' ? null : tierOf(card)
  const shiny = tier === 'R' || tier === 'A'
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useTransform(x, [-120, 0, 120], [-12, 0, 12])
  const op = useMotionValue(1)
  const dimV = useMotionValue(0)
  const glowV = useMotionValue(0)
  // what letting go would do, from where the card is now: the stamp the finger sees is the decision it gets
  const L = LINE * LEAN
  const passLean = useTransform([x, y], ([a, b]: number[]) => (Math.abs(a) > Math.abs(b) * 1.2 ? Math.min(1, Math.max(0, (Math.abs(a) - L * 0.35) / (L * 0.65))) : 0))
  const keepLean = useTransform([x, y], ([a, b]: number[]) => (b > Math.abs(a) * 1.2 ? Math.min(1, Math.max(0, (b - L * 0.35) / (L * 0.65))) : 0))
  const shareLean = useTransform([x, y], ([a, b]: number[]) => (-b > Math.abs(a) * 1.2 ? Math.min(1, Math.max(0, (-b - L * 0.35) / (L * 0.65))) : 0))
  const stampOp = (k: Kind, lean: MotionValue<number>) => (stamp ? (stamp === k ? 1 : 0) : lean)
  const dim = useTransform([passLean, dimV], ([a, b]: number[]) => Math.max(a * 0.25, b))
  const glow = useTransform([keepLean, glowV], ([a, b]: number[]) => Math.max(a * 0.6, b))

  // a finger on the card freezes its turn where it is, with no render: stopping and restarting it made the foil jump
  const hold = () => {
    const el = ref.current
    if (!el) return
    el.dataset.hold = ''
    const free = () => { delete el.dataset.hold; window.removeEventListener('pointerup', free); window.removeEventListener('pointercancel', free) }
    window.addEventListener('pointerup', free)
    window.addEventListener('pointercancel', free)
  }
  const shown = (v: MotionValue<number>) => v.get() > 0.005 ? 'visible' : 'hidden'
  const edgeVis = useTransform(glow, () => shown(glow))
  const dimVis = useTransform(dim, () => shown(dim))

  const settle = () => {
    const sp = { type: 'spring' as const, stiffness: 380, damping: 30 }
    animate(x, 0, sp); animate(y, 0, sp)
  }
  const end = () => {
    const it = intentOf(x.get() / LEAN, y.get() / LEAN)
    if (!it) return settle()
    onIntent(it.kind, it.dir)
  }

  // the scripted part: always the same, so the result is never in doubt
  useEffect(() => {
    if (!act || !top) return
    let live = true
    const a = act
    const quick = { type: 'spring' as const, stiffness: 520, damping: 34 }
    void (async () => {
      setStamp(a.kind)
      if (a.kind === 'keep') {
        // straight down, never resized: a card that changes size has to be drawn again every frame
        animate(x, 0, quick); animate(glowV, 1, { duration: 0.16 })
        await animate(y, 14, { duration: 0.16, ease: 'easeOut' })
        await wait(160)
        if (!live) return
        const fly = { duration: 0.34, ease: EASE_OUT }
        animate(y, 560, fly); animate(op, 0, { duration: 0.2, ease: 'linear', delay: 0.06 })
        await wait(340)
      } else if (a.kind === 'pass') {
        const s = a.dir === 'left' ? -1 : 1
        animate(y, 0, quick); animate(dimV, 0.5, { duration: 0.16 })
        await animate(x, [x.get(), s * 14, s * -10, s * 7, 0], { duration: 0.34, ease: 'easeOut' })
        await wait(140)
        if (!live) return
        const fly = { duration: 0.34, ease: EASE_OUT }
        animate(x, s * 520, fly); animate(y, 40, fly); animate(op, 0, { duration: 0.2, ease: 'linear', delay: 0.06 })
        await wait(340)
      } else {
        animate(x, 0, quick)
        await animate(y, -34, { type: 'spring', stiffness: 420, damping: 22 })
        await animate(y, 0, { type: 'spring', stiffness: 380, damping: 26 })
        setStamp(null)
      }
      if (live) onActed(a)
    })()
    return () => { live = false }
  }, [act]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div ref={ref} className="swipe" data-depth={depth} data-act={act ? '' : undefined} inert={top ? undefined : true}
      style={top ? { x, y, rotate, zIndex: 10 } : { zIndex: 10 - depth }}
      drag={top && !flipped && !act} dragElastic={LEAN} dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }} dragMomentum={false}
      onPointerDown={hold} onDragEnd={end}
      custom={{ depth, first }} variants={cardVariants} initial="dealt" animate="stack" exit="out">
      <motion.div className="swipe__act" style={top ? { opacity: op } : undefined}>
        {top && <motion.div className="swipe__edge" style={{ opacity: glow, visibility: edgeVis }} aria-hidden="true" />}
        {top && <motion.div className="swipe__dim" style={{ opacity: dim, visibility: dimVis }} aria-hidden="true" />}
        {top && (
          <>
            <motion.span className="stamp stamp--keep" data-slam={stamp === 'keep' || undefined} style={{ opacity: stampOp('keep', keepLean) }} aria-hidden="true">KEEP</motion.span>
            <motion.span className="stamp stamp--pass" data-slam={stamp === 'pass' || undefined} style={{ opacity: stampOp('pass', passLean) }} aria-hidden="true">PASS</motion.span>
            <motion.span className="stamp stamp--share" data-slam={stamp === 'share' || undefined} style={{ opacity: stampOp('share', shareLean) }} aria-hidden="true">SHARE</motion.span>
          </>
        )}
        {depth <= 1 && (
          <HoloCard card={card} serial={serial} date={date} flipped={flipped} live={top} still={still}
            onFlip={onFlip} onKeep={() => onIntent('keep', 'down')} onPass={() => onIntent('pass', 'right')} onShare={() => onIntent('share', 'up')} />
        )}
        {top && shiny && <Reveal tier={tier} />}
        {/* the card underneath shows the mystery back until it is on top, then the cover lifts */}
        <motion.span className="stack-cover" aria-hidden="true" initial={false}
          animate={top ? { opacity: 0, transitionEnd: { visibility: 'hidden' } } : { opacity: 1, visibility: 'visible' }} transition={{ duration: top ? 0.2 : 0, delay: top ? 0.06 : 0 }}>
          <span className="stack-ghost" data-depth={depth} />
        </motion.span>
      </motion.div>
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
  const [over, setOver] = useState(false)
  useEffect(() => { if (tier === 'R' && !reduce) navigator.vibrate?.(18) }, [tier, reduce])
  useEffect(() => { const t = window.setTimeout(() => setOver(true), 2200); return () => clearTimeout(t) }, [])
  if (reduce || over) return null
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
    <div className="dock-glass" role="group" aria-label="카드 고르기">
      <motion.button type="button" className="dock-glass__keep" onClick={onKeep} disabled={disabled} {...press}>
        <Bookmark size={18} strokeWidth={2.2} aria-hidden="true" />
        <span>킵</span>
        <span className="count" aria-label={`킵한 카드 ${kept}장`}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.b key={kept} className="mono" initial={{ y: reduce ? 0 : 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: reduce ? 0 : -14, opacity: 0 }} transition={PRESS}>{kept}</motion.b>
          </AnimatePresence>
          <AnimatePresence>
            {pulse > 0 && <motion.i key={pulse} className="count__ring" aria-hidden="true" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 0.6, ease: EASE_OUT }} />}
          </AnimatePresence>
        </span>
      </motion.button>
      <motion.button type="button" className="dock-glass__round" onClick={onRead} disabled={disabled} aria-label="기사 전체 읽기" {...press}>
        <BookOpen size={18} strokeWidth={2.2} />
      </motion.button>
      <motion.button type="button" className="dock-glass__round" onClick={onShare} disabled={disabled} aria-label="공유하기" {...press}>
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
      <p className="done__kicker">{pack.label}, 다 봤어요</p>
      <h2 className="done__title"><span className="mono">{kept.length}</span>장 킵하고 <span className="mono">{pack.cards.length - kept.length}</span>장 패스했어요</h2>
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
        {next && <motion.button type="button" className="cta" onClick={() => onNext(next)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }} transition={PRESS}>다음 팩 열기: {next.label} {next.cards.length}장</motion.button>}
        <motion.button type="button" className="pill pill--wide" onClick={onClose} whileTap={{ scale: 0.96 }} transition={PRESS}>닫기</motion.button>
      </div>
    </motion.div>
  )
}
