import { lazy, Suspense, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { initialTab, useAccount } from './account'
import { useStore } from './store'
import type { Pack } from './lib/tier'
import { Today, type OpenOpts } from './components/Today'
import { Session } from './components/Session'
import { CardSheet } from './components/CardSheet'
import { Friends } from './components/Friends'
import { Wallet } from './components/Wallet'
import { AccountPill, LoginSheet } from './components/Account'
import { Logo } from './components/Logo'
import { useWide } from './lib/device'
import { ShareProvider } from './components/ShareSheet'

const Flow = lazy(() => import('./components/Flow'))
const GlobeView = lazy(() => import('./components/GlobeView'))

type Tab = 'today' | 'flow' | 'globe' | 'vault' | 'friends'
const TABS: { key: Tab; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: 'flow', label: '흐름' },
  { key: 'globe', label: '지도' },
  { key: 'vault', label: '보관함' },
  { key: 'friends', label: '친구' },
]

export default function App() {
  return <ShareProvider><Shell /></ShareProvider>
}

function Shell() {
  const { deck, error, seen } = useStore()
  const { user, sent } = useAccount()
  const wide = useWide()
  // cards friends sent that have not been opened yet
  const waiting = user ? new Set(sent.filter(s => s.receiver === user.id && !seen[s.card_id]).map(s => s.card_id)).size : 0
  const [flowFocus, setFlowFocus] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(() => TABS.find(t => t.key === initialTab())?.key ?? 'today')
  const [open, setOpen] = useState<{ pack: Pack; resume?: boolean } | null>(null)
  const pack = open?.pack ?? null
  const setPack = (p: Pack | null, o?: OpenOpts) => setOpen(p ? { pack: p, resume: o?.resume } : null)

  return (
      <div className="app" data-tab={tab} data-session={pack ? true : undefined}>
        {wide && (
          <header className="top" inert={pack ? true : undefined}>
            <button type="button" className="top__logo" onClick={() => setTab('today')} aria-label="NewsDeck, 오늘 화면으로"><Logo /><span>NewsDeck</span></button>
            <AccountPill onOpen={() => setTab('vault')} />
          </header>
        )}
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
              <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.06 } }} transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}>
                  {tab === 'today' && <Today onOpen={setPack} onTab={setTab} onIssue={id => { setFlowFocus(id); setTab('flow') }} />}
                  {tab === 'flow' && <Suspense fallback={<div className="state state--loading" aria-busy="true"><p>흐름을 그리고 있어요</p></div>}><Flow onOpen={setPack} focus={flowFocus} /></Suspense>}
                  {tab === 'globe' && (
                    <Suspense fallback={<div className="state state--loading" aria-busy="true"><p>지도를 펼치고 있어요</p></div>}>
                      <GlobeView />
                    </Suspense>
                  )}
                  {tab === 'vault' && <Wallet onOpen={setPack} />}
                  {tab === 'friends' && <Friends />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <nav className="dock" aria-label="화면" inert={pack ? true : undefined}>
          {TABS.map(t => (
            <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined} onClick={() => { setFlowFocus(null); setTab(t.key) }}>
              {tab === t.key && <motion.span layoutId="activeTabIndicator" className="dock__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="dock__label">{t.label}{t.key === 'friends' && waiting > 0 && <b className="dock__n" aria-label={`새로 받은 카드 ${waiting}장`}>{waiting}</b>}</span>
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {open && <Session key={open.pack.id} pack={open.pack} resume={open.resume} onClose={() => setPack(null)} onNext={p => setPack(p)} />}
        </AnimatePresence>
        <CardSheet />
        <LoginSheet />
      </div>
  )
}
