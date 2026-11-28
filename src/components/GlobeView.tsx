import { useEffect, useMemo, useRef, useState } from 'react'
import Globe, { type GlobeMethods } from 'react-globe.gl'
import type { NewsCard } from '../types'
import { useStore } from '../store'

const COLOR: Record<NewsCard['rarity'], string> = {
  legendary: '#ffd54a',
  holo: '#c084fc',
  rare: '#38bdf8',
  common: '#94a3b8',
}

export default function GlobeView() {
  const { deck, setOpenCard, seen } = useStore()
  const ref = useRef<GlobeMethods | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 520 })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const g = ref.current
    if (!g) return
    g.pointOfView({ lat: 30, lng: 127, altitude: 2.3 }, 0)
    const c = g.controls()
    c.autoRotate = true
    c.autoRotateSpeed = 0.35
  }, [])

  const cards = deck?.cards ?? []
  const rings = useMemo(() => cards.filter(c => (c.rarity === 'legendary' || c.rarity === 'holo') && !c.solemn), [cards])

  const focus = (c: NewsCard) => {
    ref.current?.pointOfView({ lat: c.location.lat, lng: c.location.lng, altitude: 1.6 }, 900)
    setTimeout(() => setOpenCard(c), 700)
  }

  return (
    <div className="globe-screen">
      <div className="globe-box" ref={box}>
        <Globe
          ref={ref}
          width={size.w}
          height={size.h}
          backgroundImageUrl="/globe/night-sky.png"
          globeImageUrl="/globe/earth-night.jpg"
          bumpImageUrl="/globe/earth-topology.png"
          atmosphereColor="#7c3aed"
          atmosphereAltitude={0.18}
          pointsData={cards}
          pointLat={(d: object) => (d as NewsCard).location.lat}
          pointLng={(d: object) => (d as NewsCard).location.lng}
          pointColor={(d: object) => { const c = d as NewsCard; return c.solemn ? '#d6c7a1' : COLOR[c.rarity] }}
          pointAltitude={(d: object) => ({ legendary: 0.32, holo: 0.22, rare: 0.14, common: 0.08 })[(d as NewsCard).rarity]}
          pointRadius={(d: object) => (seen[(d as NewsCard).id] ? 0.45 : 0.7)}
          pointLabel={(d: object) => { const c = d as NewsCard; return `<div class="globe-tip"><b>${c.title}</b><br/>📍 ${c.location.name}</div>` }}
          onPointClick={(d: object) => focus(d as NewsCard)}
          ringsData={rings}
          ringLat={(d: object) => (d as NewsCard).location.lat}
          ringLng={(d: object) => (d as NewsCard).location.lng}
          ringColor={(d: object) => (t: number) => (d as NewsCard).rarity === 'legendary' ? `rgba(255,213,74,${1 - t})` : `rgba(192,132,252,${1 - t})`}
          ringMaxRadius={(d: object) => ((d as NewsCard).rarity === 'legendary' ? 6 : 3.5)}
          ringPropagationSpeed={2}
          ringRepeatPeriod={1400}
        />
      </div>
      <div className="globe-list">
        {cards.map(c => (
          <button key={c.id} className={`globe-item ${seen[c.id] ? 'seen' : ''}`} onClick={() => focus(c)}>
            <span className="dot" style={{ background: c.solemn ? '#d6c7a1' : COLOR[c.rarity] }} />
            <span className="gi-loc">{c.location.name}</span>
            <span className="gi-title">{c.title}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
