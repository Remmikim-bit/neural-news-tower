import { useRef, type CSSProperties, type PointerEvent } from 'react'
import type { NewsCard } from '../types'
import { OUTLET_COLOR, RARITY, TYPES } from '../data/meta'

interface Props {
  card: NewsCard
  flipped?: boolean
  onFlip?: () => void
  interactive?: boolean
  size?: 'full' | 'mini'
}

export function outletsOf(card: NewsCard) {
  return [...new Set(card.perspectives.map(p => p.outlet))]
}

export function NewsCardView({ card, flipped = false, onFlip, interactive = true, size = 'full' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const t0 = TYPES[card.types[0]]
  const style = { '--type': t0.color } as CSSProperties
  const fx = card.solemn ? 'solemn' : card.rarity

  const move = (e: PointerEvent) => {
    if (!interactive || !ref.current || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    const el = ref.current
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    el.style.setProperty('--rx', `${(0.5 - y) * 14}deg`)
    el.style.setProperty('--ry', `${(x - 0.5) * 18}deg`)
    el.style.setProperty('--hyp', `${Math.min(1, Math.hypot(x - 0.5, y - 0.5) * 2)}`)
    el.classList.add('active')
  }
  const leave = () => {
    const el = ref.current
    if (!el) return
    el.classList.remove('active')
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <div
      ref={ref}
      className={`card ${size} fx-${fx}`}
      style={style}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={onFlip}
    >
      <div className={`card-inner ${flipped ? 'flipped' : ''}`}>
        {/* ---------- FRONT ---------- */}
        <div className="face front">
          <div className="frame">
            <div className="row top">
              <div className="types">
                {card.types.map(t => (
                  <span key={t} className="type-chip" style={{ background: TYPES[t].color }} title={TYPES[t].label}>
                    {TYPES[t].icon}
                  </span>
                ))}
              </div>
              <span className="stars">{RARITY[card.rarity].stars}</span>
            </div>

            <div className="art">
              <div className="art-glow" />
              <div className="art-icon">{t0.icon}</div>
              <div className="art-loc">📍 {card.location.name}</div>
              {card.evolution && (
                <div className="evo-badge">진화 {card.evolution.stage}단계</div>
              )}
            </div>

            <div className="title">{card.title}</div>
            {size === 'full' && <div className="hook">{card.hook}</div>}

            <div className="row bottom">
              <div className="outlets">
                {outletsOf(card).map(o => (
                  <span key={o} className="outlet" style={{ color: OUTLET_COLOR[o] ?? '#ddd' }}>{o}</span>
                ))}
              </div>
              <div className="badges">
                {card.korea && <span className="kr">한국</span>}
                {card.numberClash && <span className="clash" title="매체 간 수치 차이">≠</span>}
                {size === 'full' && <span className="rarity-label">{card.solemn ? '추모 · ' : ''}{RARITY[card.rarity].label}</span>}
              </div>
            </div>
          </div>
          <div className="holo" />
          <div className="sparkle" />
          <div className="glare" />
        </div>

        {/* ---------- BACK ---------- */}
        {size === 'full' && (
          <div className="face back">
            <div className="frame">
              <div className="back-head">근거 카드</div>
              <ul className="facts">
                {card.facts.slice(0, 4).map((f, i) => (
                  <li key={i}>
                    <b>{f.text}</b>
                    {f.quote && <em>“{f.quote}”</em>}
                    <span className="src">{f.src}</span>
                  </li>
                ))}
              </ul>
              {card.numberClash && <div className="clash-note">≠ {card.numberClash}</div>}
              {card.korea && <div className="korea-note"><b>한국</b> {card.korea}</div>}
              <div className="back-foot">탭해서 앞면 · 아래 ‘자세히’에서 언론사 시각</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
