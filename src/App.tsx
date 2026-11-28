import { lazy, Suspense, useState } from 'react'
import { streakCount, useStore } from './store'
import { PackScreen } from './components/PackScreen'
import { CardSheet } from './components/CardSheet'
import { Friends, Wallet } from './components/WalletFriends'

const GlobeView = lazy(() => import('./components/GlobeView'))

type Tab = 'pack' | 'globe' | 'wallet' | 'friends'
const TABS: { key: Tab; icon: string; label: string }[] = [
  { key: 'pack', icon: '🎴', label: '오늘의 팩' },
  { key: 'globe', icon: '🌏', label: '지구본' },
  { key: 'wallet', icon: '👛', label: '지갑' },
  { key: 'friends', icon: '👥', label: '친구' },
]

export default function App() {
  const { deck, error, seen, streakDays } = useStore()
  const [tab, setTab] = useState<Tab>('pack')
  const got = deck ? deck.cards.filter(c => seen[c.id]).length : 0

  return (
    <div className="app">
      <header className="top">
        <div className="logo">NEWS<span>DECK</span></div>
        <div className="top-stats">
          {deck && <span className="chip">{deck.date.slice(5).replace('-', '/')}</span>}
          <span className="chip">🔥 {streakCount(streakDays)}</span>
          {deck && <span className="chip">👛 {got}/{deck.cards.length}</span>}
        </div>
      </header>

      <main className="screen">
        {error && <div className="error">덱을 불러오지 못했어요: {error}</div>}
        {!deck && !error && <div className="loading">덱 불러오는 중…</div>}
        {deck && tab === 'pack' && <PackScreen />}
        {deck && tab === 'globe' && (
          <Suspense fallback={<div className="loading">지구본 준비 중…</div>}>
            <GlobeView />
          </Suspense>
        )}
        {deck && tab === 'wallet' && <Wallet />}
        {deck && tab === 'friends' && <Friends />}
      </main>

      <nav className="tabs">
        {TABS.map(t => (
          <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
            <span className="ti">{t.icon}</span>
            <span className="tl">{t.label}</span>
          </button>
        ))}
      </nav>
      <CardSheet />
    </div>
  )
}
