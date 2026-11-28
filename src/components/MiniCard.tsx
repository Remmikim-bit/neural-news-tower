import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, shortFigure, tierOf } from '../lib/tier'
import { flagUrl } from '../lib/device'

/** A still, small card: vault, friends slider, related cards. Same paper/chrome split as the card in hand. */
export function MiniCard({ card, size = 'sm' }: { card: NewsCard; size?: 'sm' | 'md' }) {
  const tier = tierOf(card)
  return (
    <span className="mini" data-size={size} data-tier={tier} data-paper={tier === 'COMMON' || undefined} data-solemn={card.solemn || undefined}>
      {tier !== 'COMMON' && <span className="mini__foil" aria-hidden="true" />}
      <span className="mini__top">
        <span>{card.solemn ? '추모' : TIER_LABEL[tier]}</span>
        {card.country && <img src={flagUrl(card.country.code)} alt={card.country.name} width={14} height={10} loading="lazy" />}
      </span>
      <span className="mini__cat">{CATEGORY_LABEL[categoryOf(card)]}</span>
      <span className="mini__title">{card.title}</span>
      <span className="mini__figure" title={card.figure}>{shortFigure(card.figure)}</span>
    </span>
  )
}
