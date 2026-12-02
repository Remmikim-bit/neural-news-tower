import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BadgeCheck, CircleDashed, ExternalLink } from 'lucide-react'

/** desk: 'ok' once Gemini has looked at the join, 'auto' while only shared words made it */
export interface Breaking { title: string; source: string; link: string; at: number; topic?: 'world' | 'business'; desk?: 'ok' | 'auto'; issue?: string }
const SHEET_EASE = [0.32, 0.72, 0, 1] as const
const ago = (at: number) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 2 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전` }

/** Headlines that are not cards yet: the back of a card with the headline on it, and a promise. Never a summary. */
export function Sealed({ title, items, deskAt, onClose }: { title: string | null; items: Breaking[]; deskAt?: string; onClose: () => void }) {
  const reduce = useReducedMotion()
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (title === null) return
    const back = document.activeElement as HTMLElement | null
    close.current?.focus({ preventScroll: true })
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); back?.focus?.({ preventScroll: true }) }
  }, [title]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AnimatePresence>
      {title !== null && (
        <motion.div className="scrim scrim--top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: SHEET_EASE }} onClick={onClose}>
          <motion.div className="share sealed" role="dialog" aria-modal="true" aria-labelledby="sealed-title"
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%', transition: { duration: 0.2, ease: SHEET_EASE } }}
            transition={{ duration: 0.36, ease: SHEET_EASE }} onClick={e => e.stopPropagation()}>
            <h2 className="share__title" id="sealed-title">{title}</h2>
            <p className="sealed__promise">신문 기사가 나오면 정리해서 알려드릴게요</p>
            <ul className="sealed__list">
              {items.map(b => (
                <li key={b.link} className="sealed__card" data-desk={b.desk}>
                  {b.desk === 'ok'
                    ? <span className="sealed__stamp" data-desk="ok"><BadgeCheck size={14} aria-hidden="true" />{b.issue ? '데스크 확인' : '데스크 확인, 새 이야기'}</span>
                    : b.issue && <span className="sealed__stamp" data-desk="auto"><CircleDashed size={14} aria-hidden="true" />자동 연결</span>}
                  <b>{b.title}</b>
                  <span className="sealed__meta">{b.source}, <time dateTime={new Date(b.at).toISOString()}>{ago(b.at)}</time></span>
                  <a className="act" href={b.link} target="_blank" rel="noopener noreferrer">원문 보기<ExternalLink size={14} aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
            <p className="share__note">Google 뉴스에서 가져온 제목이에요. 요약은 신문에 실린 뒤에 카드로 만들어요.
              {' '}‘자동 연결’은 단어로 이어 붙인 것이고, 데스크가 몇 시간마다 뜻을 읽고 확인해요{deskAt ? `(마지막 확인 ${new Date(deskAt).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })})` : ''}.</p>
            <div className="share__out"><button ref={close} type="button" className="act act--wide act--quiet" onClick={onClose}>닫기</button></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
