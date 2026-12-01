import { useEffect, useMemo, useRef, useState } from 'react'
import Globe, { type GlobeMethods } from 'react-globe.gl'
import type { NewsCard } from '../types'
import { TIER_LABEL, TIER_RANK, tierOf } from '../lib/tier'
import { useWide } from '../lib/device'
import { useStore } from '../store'

// WebGL cannot read CSS variables, so the tokens are resolved once at mount
// (and three.js cannot parse oklch), so each token is painted to a pixel and read back as rgb
function tokens() {
  const s = getComputedStyle(document.documentElement)
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (n: string) => {
    if (!ctx) return 'rgb(128,128,128)'
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = s.getPropertyValue(n).trim()
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
    return `${r},${g},${b}`
  }
  return { accent: rgb('--sir-gold'), paper: rgb('--ink-body'), kraft: rgb('--ink-meta') }
}

export default function GlobeView() {
  const { deck, setOpenCard, seen } = useStore()
  const ref = useRef<GlobeMethods | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 420 })
  const [t] = useState(tokens)
  const wide = useWide()

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ready = () => {
    const g = ref.current
    if (!g) return
    g.pointOfView(wide && sorted[0] ? { lat: sorted[0].location.lat, lng: sorted[0].location.lng, altitude: 2 } : { lat: 32, lng: 127, altitude: 2.2 }, 0)
    const c = g.controls()
    c.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    c.autoRotateSpeed = 0.3
  }

  const cards = deck?.cards ?? []
  const rings = useMemo(() => cards.filter(c => tierOf(c) === 'R' && !c.solemn), [cards])
  const colour = (c: NewsCard) => { const k = tierOf(c); return `rgb(${k === 'R' && !c.solemn ? t.accent : k === 'A' ? t.paper : t.kraft})` }

  // computers: the globe turns to the row under the pointer or the focus, without opening it
  const look = (c: NewsCard) => {
    const g = ref.current
    if (!wide || !g) return
    g.controls().autoRotate = false
    g.pointOfView({ lat: c.location.lat, lng: c.location.lng, altitude: 1.8 }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 480)
  }

  // fly to the place, and open the card the moment the camera lands; no fly at all under reduced motion
  const FLY_MS = 480
  const focus = (c: NewsCard) => {
    const g = ref.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (g) { g.controls().autoRotate = false; g.pointOfView({ lat: c.location.lat, lng: c.location.lng, altitude: 1.5 }, reduced ? 0 : FLY_MS) }
    if (reduced || !g) setOpenCard(c)
    else window.setTimeout(() => setOpenCard(c), FLY_MS)
  }

  const sorted = [...cards].sort((a, b) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)])

  return (
    <div className="globe">
      <div className="globe__stage" ref={box}>
        <Globe
          ref={ref}
          onGlobeReady={ready}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(0,0,0,0)"
          globeImageUrl="/globe/earth-night.jpg"
          bumpImageUrl="/globe/earth-topology.png"
          showAtmosphere
          atmosphereColor={`rgb(${t.kraft})`}
          atmosphereAltitude={0.12}
          pointsData={cards}
          pointLat={(d: object) => (d as NewsCard).location.lat}
          pointLng={(d: object) => (d as NewsCard).location.lng}
          pointColor={(d: object) => colour(d as NewsCard)}
          pointAltitude={(d: object) => ({ R: 0.3, A: 0.2, B: 0.12, C: 0.09, D: 0.07 })[tierOf(d as NewsCard)]}
          pointRadius={(d: object) => (seen[(d as NewsCard).id] ? 0.35 : 0.55)}
          pointLabel={(d: object) => { const c = d as NewsCard; return `<div class="globe__tip"><b>${c.location.name}</b><span>${c.title}</span></div>` }}
          onPointClick={(d: object) => focus(d as NewsCard)}
          ringsData={rings}
          ringLat={(d: object) => (d as NewsCard).location.lat}
          ringLng={(d: object) => (d as NewsCard).location.lng}
          ringColor={() => (p: number) => `rgba(${t.accent},${(1 - p).toFixed(2)})`}
          ringMaxRadius={5}
          ringPropagationSpeed={1.6}
          ringRepeatPeriod={1600}
        />
        <p className="globe__caption">오늘 뉴스가 일어난 곳이에요. 노란 기둥은 가장 중요한 R 카드예요.</p>
      </div>

      <div className="page">
        {wide && <h1 className="page__title">지도</h1>}
        <h2 className="section-head">장소로 찾기</h2>
        <table className="places">
          <tbody>
            {sorted.map(c => (
              <tr key={c.id} data-seen={seen[c.id] ? '' : undefined}>
                <th scope="row">{c.location.name}</th>
                <td><button className="link" onClick={() => (wide ? setOpenCard(c) : focus(c))} onMouseEnter={() => look(c)} onFocus={() => look(c)}>{c.title}</button></td>
                <td className="places__r"><span className="bx-tier" data-tier={tierOf(c)}><b>{tierOf(c)}</b>{TIER_LABEL[tierOf(c)]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
