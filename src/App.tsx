import { lazy, Suspense, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useStore } from './store'
import type { Pack } from './lib/tier'
import { Today } from './components/Today'
import { Session } from './components/Session'
import { CardSheet } from './components/CardSheet'
import { Friends, Wallet } from './components/WalletFriends'
import { ShareProvider } from './components/ShareSheet'

const GlobeView = lazy(() => import('./components/GlobeView'))

type Tab = 'today' | 'globe' | 'vault' | 'friends'
const TABS: { key: Tab; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: 'globe', label: '지도' },
  { key: 'vault', label: '보관함' },
  { key: 'friends', label: '친구' },
]

export default function App() {
  const { deck, error } = useStore()
  const [tab, setTab] = useState<Tab>('today')
  const [pack, setPack] = useState<Pack | null>(null)

  return (
    <ShareProvider>
      <div className="app" data-tab={tab}>
        <main className="screen" inert={pack ? true : undefined}>
          {error && (
            <div className="state">
              <h1>오늘 덱을 못 불러왔어요</h1>
              <p>네트워크를 확인하고 새로고침해 주세요. ({error})</p>
            </div>
          )}
          {!deck && !error && <div className="state state--loading" aria-busy="true"><div className="skeleton-deck" /></div>}
          {deck && tab === 'today' && <Today onOpen={setPack} />}
          {deck && tab === 'globe' && (
            <Suspense fallback={<div className="state state--loading" aria-busy="true"><p>지도를 펴는 중</p></div>}>
              <GlobeView />
            </Suspense>
          )}
          {deck && tab === 'vault' && <Wallet />}
          {deck && tab === 'friends' && <Friends />}
        </main>

        <nav className="dock" aria-label="화면" inert={pack ? true : undefined}>
          {TABS.map(t => (
            <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {pack && <Session key={pack.id} pack={pack} onClose={() => setPack(null)} onNext={setPack} />}
        </AnimatePresence>
        <CardSheet />
      </div>
    </ShareProvider>
  )
}
