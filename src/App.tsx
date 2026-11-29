import { lazy, Suspense, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SOCIAL, useStore } from './store'
import type { Pack } from './lib/tier'
import { Today, type OpenOpts } from './components/Today'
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
  ...(SOCIAL ? [{ key: 'friends' as const, label: '친구' }] : []),
]

export default function App() {
  const { deck, error } = useStore()
  const [tab, setTab] = useState<Tab>('today')
  const [open, setOpen] = useState<{ pack: Pack; resume?: boolean } | null>(null)
  const pack = open?.pack ?? null
  const setPack = (p: Pack | null, o?: OpenOpts) => setOpen(p ? { pack: p, resume: o?.resume } : null)

  return (
    <ShareProvider>
      <div className="app" data-tab={tab} data-session={pack ? true : undefined}>
        <main className="screen" inert={pack ? true : undefined}>
          {error && (
            <div className="state">
              <h1>오늘 팩을 불러오지 못했어요</h1>
              <p>인터넷 연결을 확인하고 새로고침해 주세요. ({error})</p>
            </div>
          )}
          {!deck && !error && <div className="state state--loading" aria-busy="true"><div className="skeleton-deck" /></div>}
          {deck && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
                  {tab === 'today' && <Today onOpen={setPack} onTab={setTab} />}
                  {tab === 'globe' && (
                    <Suspense fallback={<div className="state state--loading" aria-busy="true"><p>지도를 펼치고 있어요</p></div>}>
                      <GlobeView />
                    </Suspense>
                  )}
                  {tab === 'vault' && <Wallet onOpen={setPack} />}
                  {SOCIAL && tab === 'friends' && <Friends />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <nav className="dock" aria-label="화면" inert={pack ? true : undefined}>
          {TABS.map(t => (
            <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined} onClick={() => setTab(t.key)}>
              {tab === t.key && <motion.span layoutId="activeTabIndicator" className="dock__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="dock__label">{t.label}</span>
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {open && <Session key={open.pack.id} pack={open.pack} resume={open.resume} onClose={() => setPack(null)} onNext={p => setPack(p)} />}
        </AnimatePresence>
        <CardSheet />
      </div>
    </ShareProvider>
  )
}
