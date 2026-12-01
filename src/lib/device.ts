import { useSyncExternalStore } from 'react'
import type { NewsCard } from '../types'

const wideQ = window.matchMedia('(min-width: 64rem)')
/** A computer screen: pages lay out in columns and the header carries the logo and the account. */
export const useWide = () => useSyncExternalStore(f => { wideQ.addEventListener('change', f); return () => wideQ.removeEventListener('change', f) }, () => wideQ.matches)

/** Effect level. 'full' (a mouse and a real GPU budget): 3D tilt, blend-mode foil, spinning edges, glass blur.
 *  'lite' (phones): the same show built only from transform and opacity, which the GPU moves without repainting. */
export const fxLevel = (): 'full' | 'lite' =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches ? 'full' : 'lite'

/** Measure the frame rate while cards are on screen. A phone that cannot hold about 50fps steps down to
 *  'min' (fewer layers, no loops) and remembers it; one that keeps up stays where it is. */
const FX_KEY = 'nd-fx-min'
export const fxIsMin = () => { try { return localStorage.getItem(FX_KEY) === '1' } catch { return false } }
export function watchFrames(ms = 2500) {
  const root = document.documentElement
  if (root.dataset.fx !== 'lite') return () => {}
  const gaps: number[] = []
  let last = 0, raf = 0
  const start = performance.now()
  const tick = (t: number) => {
    if (last) gaps.push(t - last)
    last = t
    if (t - start < ms) { raf = requestAnimationFrame(tick); return }
    if (document.visibilityState !== 'visible' || gaps.length < 30) return
    const sorted = [...gaps].sort((a, b) => a - b)
    const p75 = sorted[Math.floor(sorted.length * 0.75)]
    if (p75 > 20) { root.dataset.fx = 'min'; try { localStorage.setItem(FX_KEY, '1') } catch { /* private mode */ } }
  }
  const delay = window.setTimeout(() => { raf = requestAnimationFrame(tick) }, 700) // after the deal settles
  return () => { clearTimeout(delay); cancelAnimationFrame(raf) }
}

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
