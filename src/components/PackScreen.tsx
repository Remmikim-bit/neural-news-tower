import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence, motion, useAnimationControls, useMotionTemplate, useMotionValue, useReducedMotion, useTransform,
  type PanInfo,
} from 'framer-motion'
import type { NewsCard } from '../types'
import { makePacks, tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { HoloCard } from './HoloCard'
import { NewsCardView } from './NewsCardView'

const ENTER_SPRING = { type: 'spring' as const, stiffness: 320, damping: 26 }
const EASE_OUT = [0.16, 1, 0.3, 1] as const

/* =========================================================================================
 * Screen: pick the first unopened pack of the day, open it, swipe it, move on.
 * ======================================================================================= */
export function PackScreen() {
  const { deck, packsOpened, markPackOpened } = useStore()
  const packs = useMemo(() => (deck ? makePacks(deck.date, deck.cards) : []), [deck])
  const firstOpen = packs.findIndex(p => !packsOpened[p.id])
  const [idx, setIdx] = useState(firstOpen === -1 ? packs.length : firstOpen)
  const [phase, setPhase] = useState<'sealed' | 'deck' | 'end'>(firstOpen === -1 ? 'end' : 'sealed')

  if (!deck) return null
  const pack = packs[idx]

  if (!pack || phase === 'end') {
    const allDone = packs.every(p => packsOpened[p.id])
    return allDone || !pack
      ? <DaySummary packs={packs} onReplay={() => { setIdx(0); setPhase('deck') }} />
      : <PackEnd pack={pack} total={packs.length} onNext={() => { setIdx(idx + 1); setPhase('sealed') }} />
  }

  return phase === 'sealed'
    ? <BoosterPack key={pack.id} pack={pack} total={packs.length} date={deck.date} onOpened={() => setPhase('deck')} />
    : <Deck key={pack.id} pack={pack} date={deck.date} onDone={() => {
        markPackOpened(pack.id)
        if (idx + 1 < packs.length) setPhase('end')
        else { setIdx(packs.length); setPhase('end') }
      }} />
}

/* =========================================================================================
 * Booster pack: metallic foil that follows the pointer, a glowing seam you drag or tap to tear.
 * God pack (a BREAKING SIR inside): chromatic flare + micro-shake before the cards come out.
 * ======================================================================================= */
function BoosterPack({ pack, total, date, onOpened }: { pack: Pack; total: number; date: string; onOpened: () => void }) {
  const reduce = useReducedMotion()
  const stage = useAnimationControls()
  const [torn, setTorn] = useState(false)
  const [flare, setFlare] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const px = useMotionValue(0.5)
  const py = useMotionValue(0.3)
  const sheen = useMotionTemplate`radial-gradient(circle at ${useTransform(px, v => v * 100)}% ${useTransform(py, v => v * 100)}%, rgba(255,255,255,0.55), transparent 42%)`
  const foilPos = useMotionTemplate`${useTransform(px, v => v * 100)}% 50%`

  // the seam: drag the tab across, or tap
  const tabX = useMotionValue(0)
  const [seamW, setSeamW] = useState(240)
  const seamProgress = useTransform(tabX, v => Math.min(1, Math.max(0, v / seamW)))
  const seamGlow = useTransform(seamProgress, [0, 1], [0.35, 1])
  const seamTrail = useTransform(seamProgress, v => `scaleX(${v})`)

  useEffect(() => { if (box.current) setSeamW(box.current.clientWidth - 64) }, [])

  const tear = useCallback(async () => {
    if (torn) return
    setTorn(true)
    if (pack.godPack && !reduce) {
      setFlare(true)
      await stage.start({ x: [0, -6, 6, -4, 4, -2, 0], transition: { duration: 0.25, ease: 'linear' } })
    }
    window.setTimeout(onOpened, reduce ? 0 : pack.godPack ? 520 : 380)
  }, [torn, pack.godPack, reduce, stage, onOpened])

  const [, m, d] = date.split('-')

  return (
    <motion.div className="pack-stage" animate={stage}>
      <p className="hud-line mono">PACK {pack.no}/{total} · {pack.cards.length} CARDS{pack.godPack ? ' · SIR INSIDE' : ''}</p>

      <div className="booster-wrap">
        <AnimatePresence>
          {flare && (
            <motion.div
              className="flare"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: [0, 1, 0], scale: [0.3, 1.4, 1.8] }}
              transition={{ duration: 0.9, ease: EASE_OUT }}
            />
          )}
        </AnimatePresence>

        <motion.div
          ref={box}
          className="booster"
          data-god={pack.godPack || undefined}
          onPointerMove={e => {
            const r = e.currentTarget.getBoundingClientRect()
            px.set((e.clientX - r.left) / r.width)
            py.set((e.clientY - r.top) / r.height)
          }}
          animate={torn ? { y: 60, opacity: 0, scale: 0.94, transition: { duration: 0.38, ease: EASE_OUT, delay: pack.godPack ? 0.25 : 0.05 } }
            : reduce ? {} : { y: [0, -8, 0], transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } }}
        >
          <motion.span className="booster__foil" style={{ backgroundPosition: foilPos }} aria-hidden="true" />
          <motion.span className="booster__sheen" style={{ backgroundImage: sheen }} aria-hidden="true" />

          <motion.div
            className="booster__cap"
            animate={torn ? { y: -90, rotate: -8, opacity: 0, transition: { duration: 0.32, ease: EASE_OUT } } : {}}
          >
            <div className="seam">
              <motion.span className="seam__line" style={{ opacity: seamGlow }} />
              <motion.span className="seam__trail" style={{ transform: seamTrail }} />
              <motion.button
                type="button"
                className="seam__tab"
                aria-label="절취선을 뜯어 팩 열기"
                style={{ x: tabX }}
                drag="x"
                dragConstraints={{ left: 0, right: seamW }}
                dragElastic={0.05}
                dragMomentum={false}
                onDragEnd={() => { if (seamProgress.get() > 0.6) tear(); else tabX.set(0) }}
                onClick={tear}
              >
                ⟶
              </motion.button>
            </div>
          </motion.div>

          <div className="booster__face">
            <span className="booster__brand">NEWSDECK</span>
            <span className="booster__edition mono">Daily Booster · {m}.{d}</span>
            <span className="booster__count num">{pack.cards.length}</span>
            <span className="booster__count-label mono">Cards inside</span>
          </div>
        </motion.div>
      </div>

      <p className="pack-hint">절취선을 옆으로 밀거나 탭해서 뜯기</p>
    </motion.div>
  )
}

/* =========================================================================================
 * Deck: left = KEEP (into the vault), right = PASS (falls away). Never swap these.
 * ======================================================================================= */
type Via = 'pointer' | 'key'
interface Exit { kind: 'keep' | 'pass'; via: Via; vault: { x: number; y: number }; reduce: boolean }

const exitVariants = {
  enter: (e: Exit) => (e.via === 'key' || e.reduce ? { opacity: 0 } : { opacity: 0, y: 70, scale: 0.92 }),
  in: (e: Exit) => ({ opacity: 1, y: 0, scale: 1, transition: e.via === 'key' ? { duration: 0.1 } : ENTER_SPRING }),
  out: (e: Exit) => {
    if (e.via === 'key') return { opacity: 0, transition: { duration: 0 } }
    if (e.reduce) return { opacity: 0, transition: { duration: 0.2 } }
    if (e.kind === 'keep') {
      // pulled into the vault slot like a magnet
      return {
        x: e.vault.x, y: e.vault.y, scale: 0.2, opacity: 0.2, rotate: -8,
        transition: { type: 'spring' as const, stiffness: 260, damping: 28, opacity: { duration: 0.4, delay: 0.15 } },
      }
    }
    // pass: keeps its horizontal speed, gravity pulls it down
    return {
      x: 520, y: 420, rotate: 28, opacity: 0,
      transition: { x: { type: 'spring' as const, stiffness: 120, damping: 20 }, y: { duration: 0.55, ease: [0.55, 0, 1, 0.45] }, rotate: { duration: 0.55 }, opacity: { duration: 0.5, ease: 'easeIn' } },
    }
  },
}

function Deck({ pack, date, onDone }: { pack: Pack; date: string; onDone: () => void }) {
  const { markSeen, toggleStar, starred, setOpenCard } = useStore()
  const reduce = !!useReducedMotion()
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [exit, setExit] = useState<Exit>({ kind: 'pass', via: 'pointer', vault: { x: -200, y: 300 }, reduce })
  const [bump, setBump] = useState(0)
  const stackRef = useRef<HTMLDivElement>(null)
  const vaultRef = useRef<HTMLDivElement>(null)
  const card = pack.cards[i]
  const vaultCount = Object.keys(starred).length

  const vaultDelta = () => {
    const s = stackRef.current?.getBoundingClientRect()
    const v = vaultRef.current?.getBoundingClientRect()
    if (!s || !v) return { x: -220, y: 320 }
    return { x: v.left + v.width / 2 - (s.left + s.width / 2), y: v.top + v.height / 2 - (s.top + s.height / 2) }
  }

  const decide = (kind: 'keep' | 'pass', via: Via) => {
    if (!card) return
    markSeen(card.id)
    if (kind === 'keep') {
      if (!starred[card.id]) toggleStar(card.id)
      window.setTimeout(() => setBump(b => b + 1), via === 'key' || reduce ? 0 : 280)
    }
    setExit({ kind, via, vault: vaultDelta(), reduce })
    setFlipped(false)
    setI(i + 1) // past the last card too, so it gets its exit
    if (i + 1 >= pack.cards.length) window.setTimeout(onDone, via === 'key' || reduce ? 60 : 520)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return
      if (e.target instanceof Element && e.target.closest('input, textarea')) return
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); decide('keep', 'key') }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); decide('pass', 'key') }
      else if (e.key === ' ') {
        if (e.target instanceof HTMLButtonElement && !e.target.closest('.holo')) return
        e.preventDefault(); setFlipped(f => !f)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="deck" data-reading={flipped || undefined}>
      <div className="deck__hud">
        <span className="mono">PACK {pack.no}</span>
        <span className="deck__dots" aria-hidden="true">
          {pack.cards.map((c, k) => <span key={c.id} data-state={k < i ? 'done' : k === i ? 'now' : undefined} data-tier={tierOf(c)} />)}
        </span>
        <span className="mono num">{String(Math.min(i + 1, pack.cards.length)).padStart(2, '0')}/{String(pack.cards.length).padStart(2, '0')}</span>
      </div>

      <div className="edge-hint edge-hint--keep mono" aria-hidden="true">← KEEP</div>
      <div className="edge-hint edge-hint--pass mono" aria-hidden="true">PASS →</div>

      <div className="deck__stage" ref={stackRef}>
        {pack.cards[i + 1] && <div className="deck__under" aria-hidden="true" />}
        <AnimatePresence initial={false} custom={exit}>
          {card && (
            <SwipeCard
              key={card.id}
              card={card}
              serial={`#${String(i + 1).padStart(2, '0')}/${String(pack.cards.length).padStart(2, '0')}`}
              date={date}
              exit={exit}
              flipped={flipped}
              onFlip={() => setFlipped(f => !f)}
              onDecide={(k, via) => decide(k, via)}
            />
          )}
        </AnimatePresence>
      </div>

      <div className="action-bar">
        <div className="vault" ref={vaultRef} aria-live="polite">
          <span className="vault__slot" aria-hidden="true" />
          <span className="vault__label mono">VAULT</span>
          <motion.span key={bump} className="vault__count num" initial={bump ? { scale: 1.6, y: -6 } : false} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
            {vaultCount}
          </motion.span>
          {bump > 0 && <motion.span key={`p${bump}`} className="vault__plus mono" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -22 }} transition={{ duration: 0.7, ease: EASE_OUT }}>+1</motion.span>}
        </div>
        <button type="button" className="act act--keep" onClick={() => decide('keep', 'pointer')}>← KEEP</button>
        <button type="button" className="act act--ghost" onClick={() => card && setOpenCard(card)}>상세</button>
        <button type="button" className="act act--pass" onClick={() => decide('pass', 'pointer')}>PASS →</button>
      </div>

    </div>
  )
}

function SwipeCard({ card, serial, date, exit, flipped, onFlip, onDecide }: {
  card: NewsCard; serial: string; date: string; exit: Exit; flipped: boolean
  onFlip: () => void; onDecide: (k: 'keep' | 'pass', via: Via) => void
}) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-260, 0, 260], [-14, 0, 14])
  // feedback from 30px: mint glow + KEEP stamp to the left, grayscale + PASS stamp to the right
  const keepAmt = useTransform(x, [-30, -130], [0, 1])
  const passAmt = useTransform(x, [30, 130], [0, 1])
  const gray = useTransform(x, [30, 200], [0, 1])
  const filter = useMotionTemplate`grayscale(${gray})`
  const glow = useMotionTemplate`0 0 0 2px rgba(0,245,160,${keepAmt}), 0 0 48px 6px rgba(0,245,160,${useTransform(keepAmt, v => v * 0.5)})`
  const [dragging, setDragging] = useState(false)

  const end = (_: unknown, info: PanInfo) => {
    window.setTimeout(() => setDragging(false), 0)
    const { offset, velocity } = info
    const flick = Math.abs(offset.x) > 24 && Math.abs(velocity.x) > 110
    if (offset.x < -110 || (flick && velocity.x < 0)) onDecide('keep', 'pointer')
    else if (offset.x > 110 || (flick && velocity.x > 0)) onDecide('pass', 'pointer')
  }

  return (
    <motion.div
      className="swipe"
      style={{ x, rotate, filter }}
      drag={flipped ? false : 'x'}
      dragSnapToOrigin
      dragElastic={0.85}
      onDragStart={() => setDragging(true)}
      onDragEnd={end}
      custom={exit}
      variants={exitVariants}
      initial="enter"
      animate="in"
      exit="out"
    >
      <motion.div className="swipe__glow" style={{ boxShadow: glow }} aria-hidden="true" />
      <motion.span className="stamp stamp--keep mono" style={{ opacity: keepAmt, scale: useTransform(keepAmt, [0, 1], [1.3, 1]) }} aria-hidden="true">KEEP · 보관</motion.span>
      <motion.span className="stamp stamp--pass mono" style={{ opacity: passAmt, scale: useTransform(passAmt, [0, 1], [1.3, 1]) }} aria-hidden="true">PASS</motion.span>
      <HoloCard
        card={card}
        serial={serial}
        date={date}
        flipped={flipped}
        onFlip={() => { if (!dragging) onFlip() }}
        onKeep={() => onDecide('keep', 'pointer')}
        onPass={() => onDecide('pass', 'pointer')}
      />
    </motion.div>
  )
}

/* =========================================================================================
 * Between packs, and the end of the day.
 * ======================================================================================= */
function PackEnd({ pack, total, onNext }: { pack: Pack; total: number; onNext: () => void }) {
  const { starred } = useStore()
  const kept = pack.cards.filter(c => starred[c.id]).length
  return (
    <motion.div className="pack-end" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
      <p className="mono hud-line">PACK {pack.no}/{total} CLEARED</p>
      <h1 className="pack-end__title">{kept}장을 보관했어요</h1>
      <button type="button" className="act act--primary act--wide" onClick={onNext}>다음 팩 열기 ({pack.no + 1}/{total})</button>
    </motion.div>
  )
}

function DaySummary({ packs, onReplay }: { packs: Pack[]; onReplay: () => void }) {
  const { deck, starred, setOpenCard } = useStore()
  if (!deck) return null
  const kept = deck.cards.filter(c => starred[c.id])
  const sir = deck.cards.filter(c => tierOf(c) === 'SIR')
  return (
    <motion.div className="summary" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
      <p className="mono hud-line">{deck.date.replace(/-/g, '.')} · {packs.length} PACKS CLEARED</p>
      <h1 className="summary__title">오늘 덱을 모두 넘겼어요</h1>
      <div className="summary__stats">
        <div><span className="num">{kept.length}</span><span className="mono">kept</span></div>
        <div><span className="num">{deck.cards.length - kept.length}</span><span className="mono">passed</span></div>
        <div><span className="num">{sir.length}</span><span className="mono">SIR</span></div>
      </div>
      <p className="mono summary__label">오늘의 SIR</p>
      <div className="mini-row">
        {sir.map(c => (
          <button key={c.id} type="button" className="mini-btn" onClick={() => setOpenCard(c)} aria-label={c.title}>
            <NewsCardView card={c} size="mini" interactive={false} />
          </button>
        ))}
      </div>
      <button type="button" className="act act--ghost act--wide" onClick={onReplay}>첫 팩부터 다시 넘기기</button>
      <p className="source-note">{deck.editionNote}</p>
    </motion.div>
  )
}
