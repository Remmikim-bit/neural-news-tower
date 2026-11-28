import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence, motion, type Variants, useMotionTemplate, useMotionValue, useReducedMotion, useTransform, type PanInfo,
} from 'framer-motion'
import type { NewsCard } from '../types'
import { packsOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { HoloCard } from './HoloCard'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'

const EASE_OUT = [0.16, 1, 0.3, 1] as const
const SPRING = { type: 'spring' as const, stiffness: 320, damping: 26 }

/** Full-screen deck session: the opening fan, one card at a time, then the deck's summary. */
export function Session({ pack, onClose, onNext }: { pack: Pack; onClose: () => void; onNext: (p: Pack) => void }) {
  const { deck, seen } = useStore()
  const reduce = !!useReducedMotion()
  const startAt = Math.max(0, pack.cards.findIndex(c => !seen[c.id]))
  const [phase, setPhase] = useState<'opening' | 'play' | 'done'>(reduce || startAt > 0 ? 'play' : 'opening')
  const [i, setI] = useState(startAt)

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) onClose() }
    window.addEventListener('keydown', k)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = '' }
  }, [onClose])

  if (!deck) return null
  const packs = packsOf(deck)
  const nextPack = packs.find(p => p.id !== pack.id && p.cards.some(c => !seen[c.id]))

  return (
    <motion.div className="session" role="dialog" aria-modal="true" aria-label={`${pack.label} 덱`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <header className="session__bar">
        <button type="button" className="session__close" onClick={onClose}>선반으로</button>
        <span className="session__title">{pack.label}</span>
        <span className="session__count mono">{Math.min(i + 1, pack.cards.length)}/{pack.cards.length}</span>
      </header>
      <div className="session__track" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(i, pack.cards.length) / pack.cards.length})` }} /></div>

      {phase === 'opening' && <Opening pack={pack} onDone={() => setPhase('play')} />}
      {phase === 'play' && (
        <Play pack={pack} date={deck.date} i={i} setI={setI} onDone={() => setPhase('done')} />
      )}
      {phase === 'done' && <DeckDone pack={pack} next={nextPack} onNext={onNext} onClose={onClose} />}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ opening: fan, hold, gather */
function Opening({ pack, onDone }: { pack: Pack; onDone: () => void }) {
  const n = Math.min(pack.cards.length, 7)
  const mid = (n - 1) / 2
  const [stage, setStage] = useState<'stack' | 'fan' | 'gather'>('stack')
  const done = useRef(false)
  const finish = () => { if (!done.current) { done.current = true; onDone() } }

  useEffect(() => {
    const t = [
      window.setTimeout(() => setStage('fan'), 120),
      window.setTimeout(() => setStage('gather'), 120 + 380 + 260 + (pack.godPack ? 240 : 0)),
      window.setTimeout(finish, 120 + 380 + 260 + 300 + (pack.godPack ? 240 : 0)),
    ]
    return () => t.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="opening" onClick={finish} role="presentation">
      <div className="opening__stage">
        {pack.godPack && stage !== 'stack' && (
          <motion.span className="opening__flare" aria-hidden="true" initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.9, 0], scale: [0.6, 1.3, 1.6] }} transition={{ duration: 1.1, ease: EASE_OUT }} />
        )}
        {Array.from({ length: n }, (_, k) => {
          const off = k - mid
          const fan = { rotate: off * 9, x: off * 30, y: Math.abs(off) * 10 }
          return (
            <motion.span key={k} className="opening__card" aria-hidden="true"
              style={{ zIndex: n - Math.abs(Math.round(off)) }}
              initial={{ rotate: 0, x: 0, y: k * -2, opacity: 0, scale: 0.92 }}
              animate={stage === 'fan' ? { ...fan, opacity: 1, scale: 1 } : stage === 'gather' ? { rotate: 0, x: 0, y: 0, opacity: k === n - 1 ? 1 : 0.6, scale: 1 } : { opacity: 1, scale: 0.96 }}
              transition={{ ...SPRING, delay: stage === 'fan' ? Math.abs(off) * 0.04 : 0 }}>
              {pack.art ? <img src={pack.art} alt="" /> : <i />}
            </motion.span>
          )
        })}
        {pack.godPack && stage === 'fan' && (
          <motion.span className="opening__sweep" aria-hidden="true" initial={{ x: '-120%' }} animate={{ x: '120%' }} transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.15 }} />
        )}
      </div>
      <p className="opening__label">{pack.label} <span className="mono">{pack.cards.length}</span>장{pack.godPack ? ', SIR 포함' : ''}</p>
      <p className="opening__skip">탭하면 바로 시작</p>
    </div>
  )
}

/* ------------------------------------------------------------------ play: keep left, pass right */
type Via = 'pointer' | 'key'
interface Exit { kind: 'keep' | 'pass'; via: Via; vault: { x: number; y: number }; reduce: boolean; first: boolean }

const FLIP_EASE = [0.77, 0, 0.175, 1] as const
const variants: Variants = {
  enter: (e: Exit) => (e.reduce || e.via === 'key' ? { opacity: 0 } : e.first ? { opacity: 0, rotateY: 90, scale: 0.96 } : { opacity: 0, y: 60, scale: 0.94 }),
  in: (e: Exit) => ({ opacity: 1, y: 0, scale: 1, rotateY: 0, transition: e.via === 'key' ? { duration: 0.1 } : e.first ? { duration: 0.3, ease: FLIP_EASE } : SPRING }),
  out: (e: Exit) => {
    if (e.via === 'key') return { opacity: 0, transition: { duration: 0 } }
    if (e.reduce) return { opacity: 0, transition: { duration: 0.2 } }
    if (e.kind === 'keep') return {
      x: e.vault.x, y: e.vault.y, scale: 0.16, opacity: 0.3, rotate: -10,
      transition: { type: 'spring' as const, stiffness: 240, damping: 28, opacity: { duration: 0.35, delay: 0.18 } },
    }
    return {
      x: 520, y: 420, rotate: 26, opacity: 0,
      transition: { x: { type: 'spring' as const, stiffness: 120, damping: 20 }, y: { duration: 0.55, ease: [0.55, 0, 1, 0.45] }, rotate: { duration: 0.55 }, opacity: { duration: 0.5 } },
    }
  },
}

function Play({ pack, date, i, setI, onDone }: { pack: Pack; date: string; i: number; setI: (n: number) => void; onDone: () => void }) {
  const { markSeen, keep, pass, starred } = useStore()
  const { share } = useShare()
  const reduce = !!useReducedMotion()
  const [flipped, setFlipped] = useState(false)
  const [exit, setExit] = useState<Exit>({ kind: 'pass', via: 'pointer', vault: { x: -150, y: 320 }, reduce, first: true })
  const [bump, setBump] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const vaultRef = useRef<HTMLSpanElement>(null)
  const card = pack.cards[i]
  const keptHere = useMemo(() => pack.cards.filter(c => starred[c.id]).length, [pack, starred])

  useEffect(() => { if (card) markSeen(card.id) }, [card, markSeen])

  const vaultDelta = () => {
    const s = stageRef.current?.getBoundingClientRect()
    const v = vaultRef.current?.getBoundingClientRect()
    if (!s || !v) return { x: -150, y: 320 }
    return { x: v.left + v.width / 2 - (s.left + s.width / 2), y: v.top + v.height / 2 - (s.top + s.height / 2) }
  }

  const decide = (kind: 'keep' | 'pass', via: Via) => {
    if (!card) return
    if (kind === 'keep') { keep(card.id); window.setTimeout(() => setBump(b => b + 1), via === 'key' || reduce ? 0 : 260) }
    else pass(card.id)
    setExit({ kind, via, vault: vaultDelta(), reduce, first: false })
    setFlipped(false)
    setI(i + 1)
    if (i + 1 >= pack.cards.length) window.setTimeout(onDone, via === 'key' || reduce ? 60 : 480)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelectorAll('[role="dialog"]').length > 1) return // a sheet on top of the session
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); decide('keep', 'key') }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); decide('pass', 'key') }
      else if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="play" data-reading={flipped || undefined}>
      <div className="play__stage" ref={stageRef}>
        {pack.cards[i + 1] && <div className="play__under" aria-hidden="true" />}
        <AnimatePresence initial={true} custom={exit}>
          {card && (
            <SwipeCard key={card.id} card={card} exit={exit} flipped={flipped}
              serial={`${String(i + 1).padStart(2, '0')}/${String(pack.cards.length).padStart(2, '0')}`} date={date}
              onFlip={() => setFlipped(f => !f)} onDecide={k => decide(k, 'pointer')} onShare={() => share(card)} />
          )}
        </AnimatePresence>
      </div>

      <div className="play__controls">
        <button type="button" className="ctl ctl--keep" onClick={() => decide('keep', 'pointer')}>
          <span ref={vaultRef} className="ctl__vault" aria-hidden="true">
            <motion.b key={bump} className="mono" initial={bump ? { scale: 1.7 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>{keptHere}</motion.b>
          </span>
          <span className="ctl__label">킵</span>
          <span className="ctl__hint">왼쪽으로 밀기</span>
        </button>
        <button type="button" className="ctl ctl--share" onClick={() => card && share(card)} aria-label="친구에게 보내기">보내기</button>
        <button type="button" className="ctl ctl--pass" onClick={() => decide('pass', 'pointer')}>
          <span className="ctl__label">패스</span>
          <span className="ctl__hint">오른쪽으로 밀기</span>
        </button>
      </div>
    </div>
  )
}

function SwipeCard({ card, serial, date, exit, flipped, onFlip, onDecide, onShare }: {
  card: NewsCard; serial: string; date: string; exit: Exit; flipped: boolean
  onFlip: () => void; onDecide: (k: 'keep' | 'pass') => void; onShare: () => void
}) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-260, 0, 260], [-14, 0, 14])
  const keepAmt = useTransform(x, [-30, -130], [0, 1])
  const passAmt = useTransform(x, [30, 130], [0, 1])
  const keepScale = useTransform(keepAmt, [0, 1], [1.3, 1])
  const passScale = useTransform(passAmt, [0, 1], [1.3, 1])
  const gray = useTransform(x, [30, 200], [0, 1])
  const filter = useMotionTemplate`grayscale(${gray})`
  const edge = useTransform(keepAmt, v => `0 0 0 2px color-mix(in srgb, var(--signal-keep) ${Math.round(v * 100)}%, transparent), 0 0 48px 6px color-mix(in srgb, var(--keep-glow) ${Math.round(v * 100)}%, transparent)`)

  const end = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info
    const flick = Math.abs(offset.x) > 24 && Math.abs(velocity.x) > 110
    if (offset.x < -110 || (flick && velocity.x < 0)) onDecide('keep')
    else if (offset.x > 110 || (flick && velocity.x > 0)) onDecide('pass')
  }

  return (
    <motion.div className="swipe" style={{ x, rotate, filter }} drag={flipped ? false : 'x'} dragSnapToOrigin dragElastic={0.85}
      onDragEnd={end} custom={exit} variants={variants} initial="enter" animate="in" exit="out">
      <motion.div className="swipe__edge" style={{ boxShadow: edge }} aria-hidden="true" />
      <motion.span className="stamp stamp--keep" style={{ opacity: keepAmt, scale: keepScale }} aria-hidden="true">킵</motion.span>
      <motion.span className="stamp stamp--pass" style={{ opacity: passAmt, scale: passScale }} aria-hidden="true">패스</motion.span>
      <HoloCard card={card} serial={serial} date={date} flipped={flipped} onFlip={onFlip}
        onKeep={() => onDecide('keep')} onPass={() => onDecide('pass')} onShare={onShare} />
    </motion.div>
  )
}

/* ------------------------------------------------------------------ the deck's end */
function DeckDone({ pack, next, onNext, onClose }: { pack: Pack; next?: Pack; onNext: (p: Pack) => void; onClose: () => void }) {
  const { starred, setOpenCard } = useStore()
  const kept = pack.cards.filter(c => starred[c.id])
  return (
    <motion.div className="done" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
      <p className="done__kicker">{pack.label} 덱을 다 넘겼어요</p>
      <h2 className="done__title"><span className="mono">{kept.length}</span>장 보관, <span className="mono">{pack.cards.length - kept.length}</span>장 패스</h2>
      {kept.length > 0 && (
        <div className="rail" role="list">
          {kept.map(c => (
            <button key={c.id} type="button" role="listitem" className="rail__item" onClick={() => setOpenCard(c)} aria-label={c.title}>
              <MiniCard card={c} />
            </button>
          ))}
        </div>
      )}
      <div className="done__actions">
        {next && <button type="button" className="act act--primary act--wide" onClick={() => onNext(next)}>다음 덱 열기: {next.label} {next.cards.length}장</button>}
        <button type="button" className="act act--wide" onClick={onClose}>선반으로</button>
      </div>
    </motion.div>
  )
}
