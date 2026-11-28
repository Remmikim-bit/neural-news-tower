import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, shortFigure, tierOf } from '../lib/tier'
import { flagUrl } from '../lib/device'
import { marketFromId } from '../lib/market'
import { MarketBoard } from './MarketBoard'

/** A still, small card: home rails, vault, friends, related cards. The same black stock and 관심요구도 marks as the card in hand. */
export function MiniCard({ card, size = 'sm' }: { card: NewsCard; size?: 'sm' | 'md' }) {
  if (card.kind === 'market') {
    const date = marketFromId(card.id)?.date ?? ''
    return (
      <span className="mini" data-size={size} data-kind="market">
        <MarketBoard card={card} date={date} variant="mini" />
      </span>
    )
  }
  const tier = tierOf(card)
  return (
    <span className="mini" data-size={size} data-tier={tier}>
      <span className="mini__pattern" aria-hidden="true" />
      <span className="mini__edge" aria-hidden="true" />
      {(tier === 'R' || tier === 'A') && <span className="mini__foil" aria-hidden="true" />}
      <span className="mini__top">
        <span className="mini__tier"><b>{tier}</b> {TIER_LABEL[tier]}</span>
        {card.country && <img src={flagUrl(card.country.code)} alt={card.country.name} width={14} height={10} loading="lazy" />}
      </span>
      <span className="mini__cat">{CATEGORY_LABEL[categoryOf(card)]}</span>
      <span className="mini__title">{card.title}</span>
      <span className="mini__figure" title={card.figure}>{shortFigure(card.figure)}</span>
    </span>
  )
}
