import { motionValue } from 'framer-motion'
import type { NewsCard } from '../types'

/* ---------------------------------------------------------------- gyroscope
 * One shared pair of motion values (0..1) fed by the device's tilt. Cards read them on phones
 * instead of the pointer, so a finger on the glass never moves the foil.
 * iOS asks for permission, and only from inside a tap: call enableGyro() from a click handler. */
export const gyroX = motionValue(0.5)
export const gyroY = motionValue(0.5)
let listening = false
let base: { beta: number; gamma: number } | null = null

const clamp = (v: number) => Math.min(1, Math.max(0, v))
let sx = 0.5, sy = 0.5
// the raw sensor jitters at 60Hz; a low-pass filter and a dead zone keep the card calm
function onOrient(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return
  base ??= { beta: e.beta, gamma: e.gamma }   // the way the phone is held when it starts is "flat"
  const tx = clamp(0.5 + (e.gamma - base.gamma) / 70)
  const ty = clamp(0.5 + (e.beta - base.beta) / 70)
  sx += (tx - sx) * 0.12
  sy += (ty - sy) * 0.12
  if (Math.abs(sx - gyroX.get()) > 0.004) gyroX.set(sx)
  if (Math.abs(sy - gyroY.get()) > 0.004) gyroY.set(sy)
}

export const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches

type IOSOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

export async function enableGyro(): Promise<boolean> {
  base = null // each opening starts from the way the phone is held now
  if (listening || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return listening
  const D = window.DeviceOrientationEvent as IOSOrientation
  try {
    // iOS answers granted/denied. Newer Chrome also has requestPermission and may answer 'prompt' or throw
    // while still delivering events, so only an explicit denial stops us.
    if (typeof D.requestPermission === 'function' && (await D.requestPermission().catch(() => 'prompt')) === 'denied') return false
  } catch { /* listen anyway: no events simply means no tilt */ }
  window.addEventListener('deviceorientation', onOrient)
  listening = true
  return true
}
export const recalibrateGyro = () => { base = null }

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
