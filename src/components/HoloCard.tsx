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
  live?: boolean            // the top card: takes taps, tilts, shines
  still?: boolean           // a finger is dragging the card: tilt eases flat so the two never fight
  onFlip: () => void
  onKeep: () => void
  onPass: () => void
  onShare: () => void
}

const TILT = { x: 10, y: 12 }
const TILT_TOUCH = { x: 7, y: 7 } // a phone moves in the hand; smaller angles read as the same tilt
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

  /* Every moving part here is a transform or an opacity, on layers no bigger than about twice the card.
   * The GPU slides them without repainting, so a phone holds 60fps. Blend modes, masks and the spinning
   * edge are added by CSS only where html[data-fx="full"] (a mouse, a desktop GPU). */
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const px: MotionValue<number> = touch ? gyroX : mx
  const py: MotionValue<number> = touch ? gyroY : my
  const tilt = touch ? TILT_TOUCH : TILT
  const rx = useSpring(useTransform(py, [0, 1], [tilt.x, -tilt.x]), SPRING)
  const ry = useSpring(useTransform(px, [0, 1], [-tilt.y, tilt.y]), SPRING)
  // going flat (flipped, under the stack, or a finger on it) eases in and out instead of snapping
  const flat = flipped || !live || still
  const flatTarget = useMotionValue(flat ? 0 : 1)
  useEffect(() => { flatTarget.set(flat ? 0 : 1) }, [flat, flatTarget])
  const k = useSpring(flatTarget, { stiffness: 320, damping: 34 })
  const tiltScale = reduce ? 0.4 : 1
  const rxs = useTransform([rx, k], ([a, b]: number[]) => a * b * tiltScale)
  const rys = useTransform([ry, k], ([a, b]: number[]) => a * b * tiltScale)
  // the foil layers follow the tilt at different depths: parallax, all by transform
  const dx = useSpring(useTransform(px, [0, 1], [-1, 1]), SPRING)
  const dy = useSpring(useTransform(py, [0, 1], [-1, 1]), SPRING)
  const pct = (v: MotionValue<number>, n: number) => useTransform(v, t => `${t * n}%`) // eslint-disable-line react-hooks/rules-of-hooks
  const sheenX = pct(dx, -30), sheenY = pct(dy, -18)
  const lightX = pct(dx, 70), lightY = pct(dy, 60)
  const rainX = pct(dx, -14)
  const sparkX = pct(dx, 3), sparkY = pct(dy, 3)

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
  return (
    <div ref={ref} className="holo" data-tier={market ? undefined : tier} data-kind={market ? 'market' : undefined} data-flipped={face === 'back' || undefined}
      data-live={live && !flipped && !reduce ? true : undefined} onPointerMove={move} onPointerLeave={reset}>
      <motion.div className="holo__tilt" style={{ rotateX: rxs, rotateY: rys }}>
        {foil && <span className="holo__glow" aria-hidden="true" />}
        <motion.div className="holo__body" animate={body} initial={false}>
          {/* ---------------- front ---------------- */}
          {face === 'front' && <div className="holo__face holo__front" {...frontTap} role="button" tabIndex={flipped || !live ? -1 : 0}
            aria-label={`${card.title}. 탭하여 전문 읽기`} onKeyDown={e => { if (e.key === 'Enter') onFlip() }}>
            <span className="front__pattern" aria-hidden="true" />
            {foil && (
              <div className="front__foil" aria-hidden="true">
                {tier === 'R' && <motion.span className="foil__rainbow" style={{ x: rainX }} />}
                <motion.span className="foil__sheen" style={{ x: sheenX, y: sheenY }} />
                <motion.span className="foil__light" style={{ x: lightX, y: lightY }} />
                <motion.span className="foil__sparkle" style={{ x: sparkX, y: sparkY }} />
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
    </div>
  )
}
