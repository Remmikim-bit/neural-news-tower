export type Rarity = 'common' | 'rare' | 'holo' | 'legendary'

/** 관심요구도: R 극도로 중요, A 매우 중요, B 중요, C 관심요망, D 평범 */
export type Attention = 'R' | 'A' | 'B' | 'C' | 'D'
export type MarketKey = 'us' | 'kr' | 'asia' | 'fx'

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
  attention?: Attention   // set by the deck builder; derived from rarity for older decks
  storyline?: string      // stable slug shared by cards about the same unfolding story
  event?: string          // id of the first card about the same event: other papers' cards stack under it
  kind?: 'news' | 'market'
  market?: MarketKey      // market cards: which board
  category?: Category
  country?: { code: string; name: string }   // ISO 3166-1 alpha-2
  location: { name: string; lat: number; lng: number }
  thumbnail?: string      // news photo for the card's picture slot; without one the slot shows a map of location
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
