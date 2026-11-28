import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { motion, useAnimationControls, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, outletsOf, tierOf } from '../lib/tier'
import { flagUrl, gyroX, gyroY, isTouchDevice } from '../lib/device'
import { ReadingBody } from './ReadingBody'
import { MarketBoard } from './MarketBoard'

interface Props {
  card: NewsCard
  serial: string            // "03/06"
  date: string
  flipped: boolean
  live?: boolean            // the top card: breathes and tracks the pointer
  still?: boolean           // a finger is dragging the card: tilt pauses so the two never fight
  onFlip: () => void
  onKeep: () => void
  onPass: () => void
  onShare: () => void
}

const TILT = { x: 10, y: 12 }
const TILT_TOUCH = { x: 6, y: 6 } // a phone moves in the hand; smaller angles read as the same tilt
const SPRING = { stiffness: 260, damping: 22 }

/** A tap is short and still; a scroll or a drag is not a flip. */
function useTap(onTap: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null)
  return {
    onPointerDown: (e: RPointerEvent) => { start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp } },
    onPointerUp: (e: RPointerEvent) => {
      const s = start.current
      start.current = null
      if (!s || (e.target as Element).closest('button, a, input, [data-no-flip]')) return
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 10 && e.timeStamp - s.t < 300) onTap()
    },
  }
}

export function HoloCard({ card, serial, date, flipped, live = true, still = false, onFlip, onKeep, onPass, onShare }: Props) {
  const tier = tierOf(card)
  const market = card.kind === 'market'
  const foil = !market && (tier === 'R' || tier === 'A')   // R and A shine across the face; B and C only at the edge
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const touch = isTouchDevice()

  // pointer on desktop, gyroscope on phones; springs keep it at 60fps without React renders
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const px: MotionValue<number> = touch ? gyroX : mx
  const py: MotionValue<number> = touch ? gyroY : my
  const tilt = touch ? TILT_TOUCH : TILT
  const rx = useSpring(useTransform(py, [0, 1], [tilt.x, -tilt.x]), SPRING)
  const ry = useSpring(useTransform(px, [0, 1], [-tilt.y, tilt.y]), SPRING)
  // the foil moves by transform, never by repainting a gradient: a phone's GPU slides the layers for free
  const lightX = useTransform(px, v => `${(v - 0.5) * 50}%`)
  const lightY = useTransform(py, v => `${(v - 0.5) * 50}%`)
  const sheenX = useTransform(px, v => `${(0.5 - v) * 58.3}%`)
  const sheenY = useTransform(py, v => `${(0.5 - v) * 58.3}%`)

  const reset = () => { if (!touch) { mx.set(0.5); my.set(0.5) } }
  useEffect(() => { if (flipped) reset() }, [flipped]) // eslint-disable-line react-hooks/exhaustive-deps

  const move = (e: RPointerEvent) => {
    if (touch || flipped || !live || !ref.current || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    mx.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)))
    my.set(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)))
  }

  // one face at a time: squash to the edge, swap, open again. No 3D faces, so nothing can show through.
  const [face, setFace] = useState<'front' | 'back'>(flipped ? 'back' : 'front')
  const body = useAnimationControls()
  useEffect(() => {
    const want = flipped ? 'back' : 'front'
    let alive = true
    if (want === face) { void body.start({ scaleX: 1, transition: { duration: 0.12 } }); return }
    void (async () => {
      await body.start({ scaleX: 0, transition: { duration: 0.11, ease: [0.4, 0, 1, 1] } })
      if (!alive) return
      setFace(want)
      await body.start({ scaleX: 1, transition: { duration: 0.17, ease: [0, 0, 0.2, 1] } })
    })()
    return () => { alive = false }
  }, [flipped]) // eslint-disable-line react-hooks/exhaustive-deps

  const frontTap = useTap(onFlip)
  const backTap = useTap(onFlip)
  const outlets = outletsOf(card)
  const [, m, d] = date.split('-')
  const flat = flipped || !live || still
  const tiltScale = reduce ? 0.4 : 1 // reduced motion: same feel, smaller angles
  // going flat (a finger grabs the card, or it is let go) eases in and out instead of snapping,
  // so a swipe never shows a jump in tilt at its start or its end
  const flatTarget = useMotionValue(flat ? 0 : 1)
  useEffect(() => { flatTarget.set(flat ? 0 : 1) }, [flat, flatTarget])
  const k = useSpring(flatTarget, { stiffness: 320, damping: 34 })
  const rxs = useTransform([rx, k], ([a, b]: number[]) => a * b * tiltScale)
  const rys = useTransform([ry, k], ([a, b]: number[]) => a * b * tiltScale)

  return (
    <motion.div ref={ref} className="holo" data-tier={market ? undefined : tier} data-kind={market ? 'market' : undefined} data-flipped={face === 'back' || undefined}
      onPointerMove={move} onPointerLeave={reset}
      animate={live && !flipped ? { y: reduce ? [0, -2, 0] : [0, -4, 0] } : { y: 0 }}
      transition={live && !flipped ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}>
      <motion.div className="holo__tilt" style={{ rotateX: rxs, rotateY: rys }}>
        <motion.div className="holo__body" animate={body} initial={false}>
          {/* ---------------- front ---------------- */}
          {face === 'front' && <div className="holo__face holo__front" {...frontTap} role="button" tabIndex={flipped || !live ? -1 : 0}
            aria-label={`${card.title}. 탭하여 전문 읽기`} onKeyDown={e => { if (e.key === 'Enter') onFlip() }}>
            <span className="front__pattern" aria-hidden="true" />
            {foil && (
              <div className="front__foil" aria-hidden="true">
                <motion.span className="foil__sheen" style={{ x: sheenX, y: sheenY }} />
                <motion.span className="foil__light" style={{ x: lightX, y: lightY }} />
              </div>
            )}
            <span className="front__edge" aria-hidden="true" />

            {market ? <div className="front__content front__content--market"><MarketBoard card={card} date={date} /></div> : <div className="front__content">
              <div className="front__meta-top">
                <span className="tier"><b>{tier}</b>{TIER_LABEL[tier]}</span>
                {card.country && (
                  <span className="front__country">
                    <img src={flagUrl(card.country.code)} alt="" width={16} height={12} loading="lazy" />
                    {card.country.name}
                  </span>
                )}
                <span className="serial mono">{serial}</span>
              </div>

              <div className="front__news">
                <span className="front__cat">{CATEGORY_LABEL[categoryOf(card)]}</span>
                <h2 className="front__title">{card.title}</h2>
                <p className="front__hook">{card.hook}</p>
              </div>

              <div className="front__impact">
                <span className="front__figure">{card.figure}</span>
                <span className="front__figure-label">{card.figureLabel}</span>
              </div>

              <div className="front__foot">
                <span>{outlets.join(' · ')}</span>
                <span className="mono">{Number(m)}.{Number(d)}</span>
                <span className="front__read">탭하여 전문 읽기 <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" /></span>
              </div>
            </div>}
          </div>}

          {/* ---------------- back: reading mode ---------------- */}
          {face === 'back' && <div className="holo__face holo__back" {...backTap}
            onPointerDownCapture={e => { backTap.onPointerDown(e); if (flipped) e.stopPropagation() }}>
            <header className="back__meta">
              {card.country && <img src={flagUrl(card.country.code)} alt="" width={16} height={12} loading="lazy" />}
              <span className="back__where">{market ? card.title : <>{card.country?.name ?? card.location.name}, {CATEGORY_LABEL[categoryOf(card)]}</>}</span>
              <button type="button" className="back__flip" onClick={onFlip} tabIndex={flipped ? 0 : -1}>앞면</button>
            </header>
            <div className="back__scroll" tabIndex={flipped ? 0 : -1}>
              {flipped && (market ? <MarketBoard card={card} date={date} variant="sheet" /> : <ReadingBody card={card} date={date} />)}
              <p className="back__hint">아무 곳이나 탭하면 앞면으로</p>
            </div>
            <footer className="back__actions" data-no-flip>
              <button type="button" className="pill pill--keep" onClick={onKeep} tabIndex={flipped ? 0 : -1}>킵</button>
              <button type="button" className="pill" onClick={onShare} tabIndex={flipped ? 0 : -1}>보내기</button>
              <button type="button" className="pill pill--pass" onClick={onPass} tabIndex={flipped ? 0 : -1}>패스</button>
            </footer>
          </div>}
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
