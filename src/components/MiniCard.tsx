import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, tierOf } from '../lib/tier'
import { flagUrl } from '../lib/device'

/** A still, small card: the vault, the friends slider, related cards. */
export function MiniCard({ card, size = 'sm' }: { card: NewsCard; size?: 'sm' | 'md' }) {
  const tier = tierOf(card)
  return (
    <span className="mini" data-size={size} data-tier={tier} data-solemn={card.solemn || undefined}>
      {tier !== 'COMMON' && <span className="mini__foil" aria-hidden="true" />}
      <span className="mini__top">
        <span>{card.solemn ? '추모' : TIER_LABEL[tier]}</span>
        {card.country && <img src={flagUrl(card.country.code)} alt={card.country.name} width={14} height={10} loading="lazy" />}
      </span>
      <span className="mini__figure">{card.figure}</span>
      <span className="mini__cat">{CATEGORY_LABEL[categoryOf(card)]}</span>
      <span className="mini__title">{card.title}</span>
    </span>
  )
}
