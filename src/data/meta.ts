import type { Rarity, Stance, TypeKey } from '../types'

export const TYPES: Record<TypeKey, { label: string; icon: string; color: string }> = {
  ai:        { label: 'AI',      icon: '🤖', color: '#8b5cf6' },
  semis:     { label: '반도체',  icon: '⚡', color: '#facc15' },
  tariff:    { label: '관세',    icon: '🛃', color: '#f97316' },
  nk:        { label: '북한',    icon: '🚀', color: '#ef4444' },
  rates:     { label: '금리·환율', icon: '💱', color: '#22c55e' },
  commodity: { label: '원자재',  icon: '🛢', color: '#d97706' },
  security:  { label: '안보',    icon: '🛡', color: '#64748b' },
  politics:  { label: '정치',    icon: '🏛', color: '#3b82f6' },
  markets:   { label: '시장',    icon: '📈', color: '#14b8a6' },
  space:     { label: '우주',    icon: '🛰', color: '#06b6d4' },
  law:       { label: '규제·법', icon: '⚖', color: '#a3a3a3' },
}

export const RARITY: Record<Rarity, { label: string; stars: string; order: number }> = {
  common:    { label: '커먼',     stars: '★',    order: 0 },
  rare:      { label: '레어',     stars: '★★',   order: 1 },
  holo:      { label: '홀로',     stars: '★★★',  order: 2 },
  legendary: { label: '레전더리', stars: '★★★★', order: 3 },
}

export const STANCE: Record<Stance, { label: string; color: string }> = {
  critical:   { label: '비판',  color: '#f87171' },
  alarm:      { label: '경고',  color: '#fb923c' },
  neutral:    { label: '중립',  color: '#94a3b8' },
  supportive: { label: '옹호',  color: '#4ade80' },
}

export const OUTLET_COLOR: Record<string, string> = {
  FT: '#f2c6a0',
  NYT: '#e5e7eb',
  WSJ: '#c7d2fe',
}
