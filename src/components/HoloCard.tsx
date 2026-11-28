import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, outletsOf, tierOf } from '../lib/tier'
import { ReadingBody } from './ReadingBody'
import { flagUrl, gyroX, gyroY, isTouchDevice } from '../lib/device'
import { friendStates } from '../store'

interface Props {
  card: NewsCard
  serial: string            // "03/06"
  date: string
  flipped: boolean
  onFlip: () => void
  onKeep: () => void
  onPass: () => void
  onShare: () => void
}

const TILT = { x: 12, y: 15 }

/** A tap is short and still; anything else (a scroll, a drag) is not a flip. */
function useTap(onTap: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null)
  return {
    onPointerDown: (e: RPointerEvent) => { start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp } },
    onPointerUp: (e: RPointerEvent) => {
      const s = start.current
      start.current = null
      if (!s) return
      if ((e.target as Element).closest('button, a, input, [data-no-flip]')) return
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 10 && e.timeStamp - s.t < 300) onTap()
    },
  }
}

export function HoloCard({ card, serial, date, flipped, onFlip, onKeep, onPass, onShare }: Props) {
  const tier = tierOf(card)
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const touch = isTouchDevice()

  // input 0..1: the mouse on desktop, the gyroscope on phones (a finger never moves the foil)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const px: MotionValue<number> = touch ? gyroX : mx
  const py: MotionValue<number> = touch ? gyroY : my
  const lit = useMotionValue(touch ? 1 : 0)
  const spring = { stiffness: 220, damping: 24, mass: 0.6 }
  const rxRaw = useTransform(py, [0, 1], [TILT.x, -TILT.x])
  const ryRaw = useTransform(px, [0, 1], [-TILT.y, TILT.y])
  const rx = useSpring(rxRaw, spring)
  const ry = useSpring(ryRaw, spring)
  const glow = useSpring(lit, { stiffness: 200, damping: 30 })

  const pctX = useTransform(px, [0, 1], [0, 100])
  const pctY = useTransform(py, [0, 1], [0, 100])
  const spectrumPos = useMotionTemplate`${pctX}% ${pctY}%`
  const highlight = useMotionTemplate`radial-gradient(circle at ${pctX}% ${pctY}%, var(--foil-light) 0%, transparent 46%)`
  const rimAngle = useTransform(px, [0, 1], [200, 340])
  const rim = useMotionTemplate`conic-gradient(from ${rimAngle}deg at 50% 50%, transparent 0deg, var(--foil-silver) 40deg, transparent 90deg, transparent 360deg)`

  const reset = () => { if (!touch) { mx.set(0.5); my.set(0.5); lit.set(0) } }
  useEffect(() => { if (flipped) reset() }, [flipped]) // eslint-disable-line react-hooks/exhaustive-deps

  const move = (e: RPointerEvent) => {
    if (touch || flipped || reduce || !ref.current || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    mx.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)))
    my.set(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)))
    lit.set(1)
  }

  const frontTap = useTap(onFlip)
  const backTap = useTap(onFlip)
  const outlets = outletsOf(card)
  const friends = friendStates(card)
  const keptBy = friends.filter(f => f.state === 'kept')
  const [, m, d] = date.split('-')
  const flat = flipped || reduce

  return (
    <div ref={ref} className="holo" data-tier={tier} data-solemn={card.solemn || undefined} data-flipped={flipped || undefined}
      onPointerMove={move} onPointerLeave={reset}>
      <motion.div className="holo__tilt" style={{ rotateX: flat ? 0 : rx, rotateY: flat ? 0 : ry }}>
        <div className="holo__body">
          {/* ---------------- front ---------------- */}
          <div className="holo__face holo__front" {...frontTap} role="button" tabIndex={flipped ? -1 : 0}
            aria-label={`${card.title}. 눌러서 기사 읽기`} onKeyDown={e => { if (e.key === 'Enter') onFlip() }}>
            <div className="front__art" aria-hidden="true">
              <span className="front__mesh" />
              <span className="front__figure">{card.figure}</span>
              <span className="front__figure-label">{card.figureLabel}</span>
            </div>

            {tier !== 'COMMON' && (
              <motion.div className="front__foil" aria-hidden="true" style={{ opacity: tier === 'SIR' ? 1 : glow }}>
                {tier === 'SIR' && <span className="foil__etch" />}
                <motion.span className="foil__spectrum" style={{ backgroundPosition: spectrumPos }} />
                <motion.span className="foil__light" style={{ backgroundImage: highlight, opacity: glow }} />
              </motion.div>
            )}
            {tier === 'COMMON' && !card.solemn && <motion.span className="front__rim" aria-hidden="true" style={{ backgroundImage: rim, opacity: glow }} />}

            <div className="front__hud">
              <div className="front__top">
                <span className="tier">{card.solemn ? '추모' : TIER_LABEL[tier]}</span>
                <span className="serial mono">{serial}</span>
              </div>
              {card.country && (
                <div className="front__country">
                  <img src={flagUrl(card.country.code)} alt="" width={18} height={13} loading="lazy" />
                  <span>{card.country.name}</span>
                </div>
              )}
              <div className="front__bottom">
                <span className="front__cat">{CATEGORY_LABEL[categoryOf(card)]}</span>
                <h2 className="front__title">{card.title}</h2>
                <p className="front__hook">{card.hook}</p>
                <div className="front__meta">
                  <span>{outlets.join(', ')}</span>
                  {keptBy.length > 0
                    ? <span className="front__kept"><span className="avatars" aria-hidden="true">{keptBy.slice(0, 3).map(f => <i key={f.friend.id}>{f.friend.name[0]}</i>)}</span>{keptBy.length}명 킵</span>
                    : <span className="mono">{Number(m)}.{Number(d)}</span>}
                </div>
              </div>
            </div>
          </div>

          {/* ---------------- back: reading mode ---------------- */}
          <div className="holo__face holo__back" aria-hidden={!flipped} {...backTap}
            onPointerDownCapture={e => { backTap.onPointerDown(e); if (flipped) e.stopPropagation() }}>
            <header className="back__meta">
              {card.country && <img src={flagUrl(card.country.code)} alt="" width={16} height={12} loading="lazy" />}
              <span className="back__where">{card.country?.name ?? card.location.name} · {CATEGORY_LABEL[categoryOf(card)]}</span>
              <button type="button" className="back__flip" onClick={onFlip} tabIndex={flipped ? 0 : -1}>앞면</button>
            </header>

            <div className="back__scroll" tabIndex={flipped ? 0 : -1}>
              <ReadingBody card={card} date={date} />
              <p className="back__hint">아무 곳이나 탭하면 앞면으로</p>
            </div>

            <footer className="back__actions" data-no-flip>
              <button type="button" className="act act--keep" onClick={onKeep} tabIndex={flipped ? 0 : -1}>킵</button>
              <button type="button" className="act" onClick={onShare} tabIndex={flipped ? 0 : -1}>공유</button>
              <button type="button" className="act act--pass" onClick={onPass} tabIndex={flipped ? 0 : -1}>버리기</button>
            </footer>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
