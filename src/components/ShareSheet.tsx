import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { NewsCard } from '../types'
import { FRIENDS, SOCIAL, useStore } from '../store'
import { shareCard } from '../lib/device'
import { MiniCard } from './MiniCard'

const SHEET_EASE = [0.32, 0.72, 0, 1] as const

interface ShareCtx { share: (card: NewsCard) => void; toast: (msg: string) => void }
const Ctx = createContext<ShareCtx | null>(null)
export const useShare = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('ShareProvider missing')
  return c
}

/** "Send to a friend" sheet + a toast line, available anywhere. */
export function ShareProvider({ children }: { children: ReactNode }) {
  const [card, setCard] = useState<NewsCard | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef(0)
  const toast = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2200)
  }, [])
  return (
    <Ctx.Provider value={{ share: setCard, toast }}>
      {children}
      <ShareSheet card={card} onClose={() => setCard(null)} toast={toast} />
      <div className="toast-zone" aria-live="polite">
        <AnimatePresence>
          {msg && (
            <motion.div key={msg} className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2 }}>
              {msg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

function ShareSheet({ card, onClose, toast }: { card: NewsCard | null; onClose: () => void; toast: (m: string) => void }) {
  const { deck, sent, sendTo } = useStore()
  const reduce = useReducedMotion()
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (card) first.current?.focus({ preventScroll: true }) }, [card])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && card) onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [card, onClose])

  return (
    <AnimatePresence>
      {card && deck && (
        <motion.div className="scrim scrim--top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: SHEET_EASE }} onClick={onClose}>
          <motion.div className="share" role="dialog" aria-modal="true" aria-label={SOCIAL ? '친구에게 보내기' : '카드 공유하기'}
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }} onClick={e => e.stopPropagation()}>
            <div className="share__head">
              <MiniCard card={card} />
              <div>
                <h2 className="share__title">{SOCIAL ? '친구에게 보내기' : '카드 공유하기'}</h2>
                <p className="share__sub">{card.title}</p>
              </div>
            </div>
            {SOCIAL && <ul className="share__friends">
              {FRIENDS.map((f, i) => {
                const done = sent[card.id]?.includes(f.id)
                return (
                  <li key={f.id}>
                    <span className="avatar" aria-hidden="true">{f.name[0]}</span>
                    <span className="share__name">{f.name}</span>
                    <button ref={i === 0 ? first : undefined} type="button" className="act act--small" disabled={done}
                      onClick={() => { sendTo(card.id, f.id); toast(`${f.name}에게 보냈어요`) }}>
                      {done ? '보냈어요' : '보내기'}
                    </button>
                  </li>
                )
              })}
            </ul>}
            <div className="share__out">
              <button ref={SOCIAL ? undefined : first} type="button" className="act act--wide" onClick={async () => {
                const r = await shareCard(card, deck.date)
                if (r === 'copied') toast('링크를 복사했어요')
                if (r !== 'cancelled') onClose()
              }}>링크 복사하거나 다른 앱으로 보내기</button>
              <button type="button" className="act act--wide act--quiet" onClick={onClose}>닫기</button>
            </div>
            <p className="share__note">링크를 받은 사람은 이 카드를 바로 열 수 있어요.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
