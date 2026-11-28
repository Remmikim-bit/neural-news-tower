import type { Rarity, Stance, TypeKey } from '../types'

export const TYPES: Record<TypeKey, { label: string }> = {
  ai:        { label: 'AI' },
  semis:     { label: '반도체' },
  tariff:    { label: '관세' },
  nk:        { label: '북한' },
  rates:     { label: '금리·환율' },
  commodity: { label: '원자재' },
  security:  { label: '안보' },
  politics:  { label: '정치' },
  markets:   { label: '시장' },
  space:     { label: '우주' },
  law:       { label: '규제' },
}

export const RARITY: Record<Rarity, { label: string; order: number }> = {
  common:    { label: '일반',     order: 0 },
  rare:      { label: '레어',     order: 1 },
  holo:      { label: '홀로',     order: 2 },
  legendary: { label: '레전더리', order: 3 },
}

// where a stance sits on the ruler, 0 (supportive) .. 100 (critical)
export const STANCE: Record<Stance, { label: string; pos: number }> = {
  supportive: { label: '옹호', pos: 8 },
  neutral:    { label: '중립', pos: 40 },
  alarm:      { label: '경고', pos: 70 },
  critical:   { label: '비판', pos: 92 },
}
