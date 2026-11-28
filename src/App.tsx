import { lazy, Suspense, useState } from 'react'
import { streakCount, useStore } from './store'
import { PackScreen } from './components/PackScreen'
import { CardSheet } from './components/CardSheet'
import { Friends, Wallet } from './components/WalletFriends'

const GlobeView = lazy(() => import('./components/GlobeView'))

type Tab = 'pack' | 'globe' | 'wallet' | 'friends'
const TABS: { key: Tab; label: string }[] = [
  { key: 'pack', label: '오늘의 팩' },
  { key: 'globe', label: '지도' },
  { key: 'wallet', label: '지갑' },
  { key: 'friends', label: '친구' },
]

export default function App() {
  const { deck, error, seen, streakDays } = useStore()
  const [tab, setTab] = useState<Tab>('pack')
  const got = deck ? deck.cards.filter(c => seen[c.id]).length : 0
  const [, m, d] = deck?.date.split('-') ?? []

  return (
    <div className="app" data-tab={tab}>
      <header className="masthead">
        <span className="masthead__name">NEWSDECK</span>
        {deck && (
          <dl className="masthead__meta">
            <div><dt>판</dt><dd className="num">{Number(m)}월 {Number(d)}일</dd></div>
            <div><dt>모음</dt><dd className="num">{got}/{deck.cards.length}</dd></div>
            <div><dt>연속</dt><dd className="num">{streakCount(streakDays)}일</dd></div>
          </dl>
        )}
      </header>

      <main className="screen">
        {error && (
          <div className="state">
            <h1>오늘 덱을 못 불러왔습니다</h1>
            <p>네트워크를 확인하고 새로고침해 주세요. ({error})</p>
          </div>
        )}
        {!deck && !error && <div className="state state--loading" aria-busy="true"><div className="skeleton-card" /></div>}
        {deck && tab === 'pack' && <PackScreen />}
        {deck && tab === 'globe' && (
          <Suspense fallback={<div className="state state--loading" aria-busy="true"><p>지도를 펴는 중</p></div>}>
            <GlobeView />
          </Suspense>
        )}
        {deck && tab === 'wallet' && <Wallet />}
        {deck && tab === 'friends' && <Friends />}
      </main>

      <nav className="dock" aria-label="화면">
        {TABS.map(t => (
          <button key={t.key} aria-current={tab === t.key ? 'page' : undefined} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </nav>
      <CardSheet />
    </div>
  )
}
