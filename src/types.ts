export type Rarity = 'common' | 'rare' | 'holo' | 'legendary'

export type TypeKey =
  | 'ai' | 'semis' | 'tariff' | 'nk' | 'rates' | 'commodity'
  | 'security' | 'politics' | 'markets' | 'space' | 'law'

export type Category = 'economy' | 'politics' | 'world' | 'security' | 'tech' | 'society'

export type Stance = 'critical' | 'neutral' | 'supportive' | 'alarm'

export interface Perspective {
  outlet: string          // e.g. "FT"
  label: string           // e.g. "FT 뉴스 p.6" / "Nell Minow (FT 칼럼)"
  stance: Stance
  take: string            // one line in Korean
}

export interface Fact {
  text: string            // Korean claim
  quote?: string          // verbatim / near-verbatim English from the paper
  src: string             // "FT p.1"
}

export interface Evolution {
  stage: number           // current stage (1..3)
  steps: string[]         // what happened at each stage, oldest first
}

export interface NewsCard {
  id: string
  title: string
  hook: string            // one-liner on the card front
  rarity: Rarity
  types: TypeKey[]
  solemn?: boolean        // tragedy/war: matte style, no sparkle
  korea?: string          // why it matters to Korea
  category?: Category
  country?: { code: string; name: string }   // ISO 3166-1 alpha-2
  location: { name: string; lat: number; lng: number }
  bullets: string[]
  facts: Fact[]
  perspectives: Perspective[]
  evolution?: Evolution
  numberClash?: string    // outlets report different numbers
  topic: string
  figure: string          // the key number, set at poster size
  figureLabel: string
}

export interface DeckPack {
  category: Category
  label: string
  count: number
  art?: string            // abstract pack artwork generated for the day
}

export interface DailyDeck {
  date: string
  editionNote: string
  generatedAt?: string
  packs?: DeckPack[]
  cards: NewsCard[]
}
