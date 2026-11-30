import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, outletsOf, stackOf, tierOf } from '../lib/tier'
import { flagUrl } from '../lib/device'
import { ReadingBody } from './ReadingBody'
import { MarketBoard } from './MarketBoard'
import { useStore } from '../store'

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
  const foil = !market                                     // every news card is foil; the tier sets its palette and strength
  const shiny = !market && (tier === 'R' || tier === 'A')
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)

  /* The holo works like simeydotme's Pokémon-card pen: a few CSS variables on this one element drive the tilt and
   * two card-sized foil layers whose gradients slide under a blend. The top card tilts on its own in a slow CSS
   * loop (no gyroscope); with a mouse over it, the pointer takes over until it leaves. No JS runs per frame. */
  const flat = flipped || !live || still || reduce
  const raf = useRef(0)
  const at = useRef({ x: 0.5, y: 0.5 })
  const paint = () => {
    raf.current = 0
    const el = ref.current
    if (!el) return
    const { x, y } = at.current
    // the pen's ratios: -1..1 from the card's centre (rotateY follows x, rotateX follows y)
    el.style.setProperty('--ratio-x', ((x - 0.5) * 2).toFixed(3))
    el.style.setProperty('--ratio-y', ((y - 0.5) * 2).toFixed(3))
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const reset = () => { ref.current?.removeAttribute('data-hover') }
  const move = (e: RPointerEvent) => {
    if (flat || !ref.current || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    ref.current.setAttribute('data-hover', '')
    at.current = { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
    if (!raf.current) raf.current = requestAnimationFrame(paint)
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
  const { archive } = useStore()
  const outlets = [...new Set([card, ...stackOf(card, archive.map(x => x.card))].flatMap(outletsOf))]
  const [, m, d] = date.split('-')
  return (
    <div ref={ref} className="holo" data-tier={market ? undefined : tier} data-kind={market ? 'market' : undefined} data-flipped={face === 'back' || undefined}
      data-live={live && !flipped && !reduce ? true : undefined} data-flat={flat || undefined} onPointerMove={move} onPointerLeave={reset}>
      <div className="holo__tilt">
        {shiny && <span className="holo__glow" aria-hidden="true" />}
        <motion.div className="holo__body" animate={body} initial={false}>
          {/* ---------------- front ---------------- */}
          {face === 'front' && <div className="holo__face holo__front" {...frontTap} role="button" tabIndex={flipped || !live ? -1 : 0}
            aria-label={`${card.title}. 눌러서 기사 전체 읽기`} onKeyDown={e => { if (e.key === 'Enter') onFlip() }}>
            <span className="front__pattern" aria-hidden="true" />
            {!market && <CardArt card={card} />}
            {foil && (
              <div className="front__foil" aria-hidden="true">
                <span className="foil__circles" />
                <span className="foil__bg" />
                <span className="foil__lines" />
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
                <span className="front__read">눌러서 전체 읽기 <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" /></span>
              </div>
            </div>}
          </div>}

          {/* ---------------- back: reading mode ---------------- */}
          {face === 'back' && <div className="holo__face holo__back" {...backTap}
            onPointerDownCapture={e => { backTap.onPointerDown(e); if (flipped) e.stopPropagation() }}>
            <header className="back__meta">
              {card.country && <img src={flagUrl(card.country.code)} alt="" width={16} height={12} loading="lazy" />}
              <span className="back__where">{market ? card.title : <>{card.country?.name ?? card.location.name}, {CATEGORY_LABEL[categoryOf(card)]}</>}</span>
              <button type="button" className="back__flip" onClick={onFlip} tabIndex={flipped ? 0 : -1}>앞면 보기</button>
            </header>
            <div className="back__scroll" tabIndex={flipped ? 0 : -1}>
              {flipped && (market ? <MarketBoard card={card} date={date} variant="sheet" /> : <ReadingBody card={card} date={date} />)}
              <p className="back__hint">아무 곳이나 누르면 앞면으로 돌아가요</p>
            </div>
            <footer className="back__actions" data-no-flip>
              <button type="button" className="pill pill--keep" onClick={onKeep} tabIndex={flipped ? 0 : -1}>킵</button>
              <button type="button" className="pill" onClick={onShare} tabIndex={flipped ? 0 : -1}>공유</button>
              <button type="button" className="pill pill--pass" onClick={onPass} tabIndex={flipped ? 0 : -1}>패스</button>
            </footer>
          </div>}
        </motion.div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- the picture slot
 * Today a night map centred on where the story happens, fading into the card. When a card carries a
 * thumbnail (card.thumbnail), the same slot shows the photo instead: same frame, same fade. */
const ART_H = 0.62 * (88 / 63)       // the slot is the top 62% of the card, in card widths
const MAP_W = 360 / 140              // the map shows about 140 degrees of longitude
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
function CardArt({ card }: { card: NewsCard }) {
  if (card.thumbnail) {
    return <span className="front__art" data-art="photo" aria-hidden="true"><img src={card.thumbnail} alt="" loading="lazy" decoding="async" /></span>
  }
  const { lat, lng } = card.location
  const fx = (lng + 180) / 360, fy = (90 - lat) / 180
  const mapH = MAP_W / 2                                   // equirectangular: 2:1
  const px = clamp01((fx * MAP_W - 0.5) / (MAP_W - 1))
  const py = clamp01((fy * mapH - ART_H / 2) / (mapH - ART_H))
  // where the place lands inside the slot, once the map is clamped to its edges
  const pinX = (fx * MAP_W - px * (MAP_W - 1)) * 100
  const pinY = ((fy * mapH - py * (mapH - ART_H)) / ART_H) * 100
  return (
    <span className="front__art" data-art="map" aria-hidden="true"
      style={{ backgroundPosition: `${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%` }}>
      <i className="front__pin" style={{ left: `${pinX.toFixed(1)}%`, top: `${pinY.toFixed(1)}%` }} />
    </span>
  )
}
