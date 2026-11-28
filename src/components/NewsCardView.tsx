import { useRef, type PointerEvent } from 'react'
import type { NewsCard } from '../types'
import { RARITY, TYPES } from '../data/meta'
import { useStore } from '../store'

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

export function useCardNo(card: NewsCard) {
  const { deck } = useStore()
  const i = deck ? deck.cards.findIndex(c => c.id === card.id) : -1
  const total = deck?.cards.length ?? 0
  return { no: String(i + 1).padStart(2, '0'), total: String(total).padStart(2, '0') }
}

export function NewsCardView({ card, flipped = false, onFlip, interactive = true, size = 'full' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { no } = useCardNo(card)
  const finish = card.solemn ? 'solemn' : card.rarity
  const mini = size === 'mini'

  // the foil follows the pointer; touch devices get the idle sweep instead
  const move = (e: PointerEvent) => {
    if (!interactive || !ref.current || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    const s = ref.current.style
    s.setProperty('--px', `${x * 100}%`)
    s.setProperty('--py', `${y * 100}%`)
    s.setProperty('--tilt-x', `${(0.5 - y) * 8}deg`)
    s.setProperty('--tilt-y', `${(x - 0.5) * 10}deg`)
    ref.current.dataset.lit = ''
  }
  const leave = () => {
    const el = ref.current
    if (!el) return
    delete el.dataset.lit
    el.style.setProperty('--tilt-x', '0deg')
    el.style.setProperty('--tilt-y', '0deg')
  }

  const Tag = onFlip ? 'button' : 'div'

  return (
    <div ref={ref} className={`card card--${size}`} data-finish={finish} onPointerMove={move} onPointerLeave={leave}>
      <Tag
        className="card__body"
        data-flipped={flipped || undefined}
        onClick={onFlip}
        {...(onFlip ? { type: 'button', 'aria-label': flipped ? `${card.title}, 앞면 보기` : `${card.title}, 근거 보기` } : {})}
      >
        {/* front */}
        <span className="card__face card__face--front">
          <span className="card__head">
            <span className="card__rarity">{card.solemn ? '추모' : RARITY[card.rarity].label}</span>
            <span className="card__no num"><span className="card__of">No.</span> {no}</span>
          </span>

          <span className="card__figure">
            <span className="card__figure-num num">{card.figure}</span>
            {!mini && <span className="card__figure-label">{card.figureLabel}</span>}
          </span>

          <span className="card__title">{card.title}</span>
          {!mini && <span className="card__hook">{card.hook}</span>}

          <span className="card__foot">
            <span className="card__place">{card.location.name}</span>
            <span className="card__outlets">
              {outletsOf(card).map(o => <span key={o} className="card__outlet">{o}</span>)}
            </span>
          </span>

          {!mini && (
            <span className="card__tags">
              {card.korea && <span className="tag tag--solid">한국 영향</span>}
              {card.evolution && <span className="tag">진화 {card.evolution.stage}단계</span>}
              {card.numberClash && <span className="tag">수치 엇갈림</span>}
              {card.types.slice(0, 2).map(t => <span key={t} className="tag">{TYPES[t].label}</span>)}
            </span>
          )}
          <span className="card__foil" aria-hidden="true" />
        </span>

        {/* back */}
        {!mini && (
          <span className="card__face card__face--back">
            <span className="card__back-title">근거</span>
            <span className="card__facts">
              {card.facts.slice(0, 4).map((f, i) => (
                <span key={i} className="card__fact">
                  <span className="card__fact-text">{f.text}</span>
                  <span className="card__fact-src">{f.src}</span>
                </span>
              ))}
            </span>
            {card.numberClash && <span className="card__clash">{card.numberClash}</span>}
            <span className="card__back-hint">다시 누르면 앞면</span>
          </span>
        )}
      </Tag>
    </div>
  )
}
