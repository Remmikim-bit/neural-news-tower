import { marketCards } from '../lib/market'
import { TIERS, type Tier } from '../lib/tier'
import { useStore } from '../store'
import { MarketBoard } from './MarketBoard'

/** The four boards as one quiet row: no longer cards in the pack, a tap opens the full board. */
export function Markets({ date }: { date: string }) {
  const { setOpenCard } = useStore()
  return (
    <section className="markets" aria-labelledby="markets">
      <h2 id="markets">오늘의 시장</h2>
      <div className="markets__row">
        {marketCards(date).map(c => (
          <button key={c.id} type="button" className="markets__board" onClick={() => setOpenCard(c)} aria-label={`${c.title} 자세히 보기`}>
            <MarketBoard card={c} date={date} variant="mini" />
          </button>
        ))}
      </div>
    </section>
  )
}

/** R 1 A 3 B 9: what the pack holds, by tier. */
export function Tally({ counts, className = '' }: { counts: Record<Tier, number>; className?: string }) {
  const shown = TIERS.filter(t => counts[t] > 0)
  return (
    <span className={`tally-mini ${className}`} aria-label={shown.map(t => `${t} ${counts[t]}장`).join(', ')}>
      {shown.map((t, k) => <span key={t} className="bx-tier" data-tier={t} style={{ '--k': k } as React.CSSProperties}><b>{t}</b>{counts[t]}</span>)}
    </span>
  )
}
