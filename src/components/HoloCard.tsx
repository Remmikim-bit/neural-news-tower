import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import type { NewsCard } from '../types'
import { STANCE, TYPES } from '../data/meta'
import { TIER_LABEL, tierOf } from '../lib/tier'
import { outletsOf } from './NewsCardView'

interface Props {
  card: NewsCard
  serial: string            // "#03/06"
  date: string
  flipped: boolean
  onFlip: () => void
  onKeep: () => void
  onPass: () => void
}

const TILT = { x: 12, y: 15 }

/**
 * The card in hand. Front: 3D tilt + tiered foil (DESIGN.md §4–5). Back: reading mode, tilt and foil locked to 0.
 * Pointer input only writes MotionValues; React never re-renders on pointermove.
 */
export function HoloCard({ card, serial, date, flipped, onFlip, onKeep, onPass }: Props) {
  const tier = tierOf(card)
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)

  // pointer position 0..1, springs for tilt so release eases back
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const lit = useMotionValue(0)
  const spring = { stiffness: 260, damping: 26, mass: 0.6 }
  const rx = useSpring(useTransform(py, [0, 1], [TILT.x, -TILT.x]), spring)
  const ry = useSpring(useTransform(px, [0, 1], [-TILT.y, TILT.y]), spring)
  const glow = useSpring(lit, { stiffness: 200, damping: 30 })

  // foil coordinates
  const spectrumPos = useMotionTemplate`${useTransform(px, [0, 1], [0, 100])}% ${useTransform(py, [0, 1], [0, 100])}%`
  const lightX = useTransform(px, [0, 1], [0, 100])
  const lightY = useTransform(py, [0, 1], [0, 100])
  const highlight = useMotionTemplate`radial-gradient(circle at ${lightX}% ${lightY}%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.18) 18%, transparent 46%)`
  const rimAngle = useTransform(px, [0, 1], [200, 340])
  const rim = useMotionTemplate`conic-gradient(from ${rimAngle}deg at 50% 50%, transparent 0deg, var(--foil-silver) 40deg, transparent 90deg, transparent 360deg)`

  const reset = () => { px.set(0.5); py.set(0.5); lit.set(0) }
  useEffect(() => { if (flipped) reset() }, [flipped]) // reading mode locks the card flat

  const move = (e: RPointerEvent) => {
    if (flipped || reduce || !ref.current) return
    if (e.pointerType === 'touch' && e.buttons === 0) return
    const r = ref.current.getBoundingClientRect()
    px.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)))
    py.set(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)))
    lit.set(1)
  }

  const outlets = outletsOf(card)
  const why = card.korea ?? card.bullets.slice(0, 2).join(' ')
  const [, m, d] = date.split('-')

  return (
    <div
      ref={ref}
      className="holo"
      data-tier={tier}
      data-solemn={card.solemn || undefined}
      data-flipped={flipped || undefined}
      onPointerMove={move}
      onPointerLeave={reset}
    >
      <motion.div className="holo__tilt" style={{ rotateX: flipped ? 0 : rx, rotateY: flipped ? 0 : ry }}>
        <div className="holo__body">
          {/* ---------------- front ---------------- */}
          <button type="button" className="holo__face holo__front" onClick={onFlip} aria-label={`${card.title}. 눌러서 기사 읽기`} tabIndex={flipped ? -1 : 0}>
            <span className="front__art" aria-hidden="true">
              <span className="front__mesh" />
              <span className="front__figure num">{card.figure}</span>
              <span className="front__figure-label">{card.figureLabel}</span>
            </span>

            {tier !== 'COMMON' && (
              <motion.span className="front__foil" aria-hidden="true" style={{ opacity: tier === 'SIR' ? 1 : glow }}>
                {tier === 'SIR' && <span className="foil__etch" />}
                <motion.span className="foil__spectrum" style={{ backgroundPosition: spectrumPos }} />
                <motion.span className="foil__light" style={{ backgroundImage: highlight, opacity: glow }} />
              </motion.span>
            )}
            <motion.span className="front__rim" aria-hidden="true" style={{ backgroundImage: rim, opacity: glow }} />

            <span className="front__hud">
              <span className="front__top">
                <span className="badge mono">{card.solemn ? 'IN MEMORIAM' : TIER_LABEL[tier]}</span>
                <span className="serial mono">{serial}</span>
              </span>
              <span className="front__bottom">
                <span className="front__cat mono">{TYPES[card.types[0]].label} · {card.location.name}</span>
                <span className="front__title">{card.title}</span>
                <span className="front__hook">{card.hook}</span>
                <span className="front__meta mono">
                  <span>{outlets.join(' / ')}</span>
                  <span>{Number(m)}.{Number(d)}</span>
                </span>
              </span>
            </span>
          </button>

          {/* ---------------- back: reading mode ---------------- */}
          <div className="holo__face holo__back" aria-hidden={!flipped} onPointerDownCapture={e => { if (flipped) e.stopPropagation() }}>
            <header className="back__meta">
              <span className="mono">{card.types.map(t => TYPES[t].label).join(' · ')}</span>
              <span className="mono back__src">{outlets.join(' / ')} · {Number(m)}.{Number(d)}</span>
              <button type="button" className="back__flip mono" onClick={onFlip} tabIndex={flipped ? 0 : -1}>↻ 앞면</button>
            </header>

            <div className="back__scroll" tabIndex={flipped ? 0 : -1}>
              <h2 className="back__title">{card.title}</h2>
              <section className="why">
                <span className="mono why__label">Why it matters</span>
                <p>{why}</p>
              </section>

              <div className="back__body">
                {card.bullets.map((b, i) => <p key={i}>{b}</p>)}
              </div>

              <section className="back__section">
                <span className="mono back__label">언론사별 시각</span>
                <ul className="views-list">
                  {card.perspectives.map((p, i) => (
                    <li key={i}>
                      <span className="views-list__who">{p.label}<span className="mono views-list__stance" data-stance={p.stance}>{STANCE[p.stance].label}</span></span>
                      <span>{p.take}</span>
                    </li>
                  ))}
                </ul>
                {card.numberClash && <p className="clash-note">숫자가 엇갈립니다. {card.numberClash}</p>}
              </section>

              {card.evolution && (
                <section className="back__section">
                  <span className="mono back__label">스토리 진화 {card.evolution.stage}단계</span>
                  <ol className="evo-list">
                    {card.evolution.steps.map((s, i) => <li key={i} aria-current={i + 1 === card.evolution!.stage ? 'step' : undefined}>{s}</li>)}
                  </ol>
                </section>
              )}

              <section className="back__section">
                <span className="mono back__label">근거 · 지면 출처</span>
                <ul className="facts-list">
                  {card.facts.map((f, i) => (
                    <li key={i}>
                      <span>{f.text}</span>
                      {f.quote && <q lang="en">{f.quote}</q>}
                      <span className="mono">{f.src}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <footer className="back__actions">
              <button type="button" className="act act--keep" onClick={onKeep} tabIndex={flipped ? 0 : -1}>← 킵하기</button>
              <button type="button" className="act act--pass" onClick={onPass} tabIndex={flipped ? 0 : -1}>버리기 →</button>
            </footer>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
