import type { NewsCard } from '../types'

export const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches

/* ---------------------------------------------------------------- sharing */
export function cardLink(card: NewsCard, date: string) {
  const u = new URL(location.origin)
  u.searchParams.set('d', date)
  u.searchParams.set('card', card.id)
  return u.toString()
}

/** System share sheet where there is one; otherwise copy the link. Returns what happened. */
export async function shareCard(card: NewsCard, date: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const url = cardLink(card, date)
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
  if (nav.share) {
    try { await nav.share({ title: card.title, text: card.hook, url }); return 'shared' }
    catch { return 'cancelled' }
  }
  try { await navigator.clipboard.writeText(url); return 'copied' } catch { return 'cancelled' }
}

/* ---------------------------------------------------------------- country flags */
export const flagUrl = (code: string) => `https://flagcdn.com/${code.toLowerCase()}.svg`
