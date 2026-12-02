import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ExternalLink } from 'lucide-react'

export interface Breaking { title: string; source: string; link: string; at: number }
const SHEET_EASE = [0.32, 0.72, 0, 1] as const
const ago = (at: number) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 2 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전` }

/** Headlines that are not cards yet: the back of a card with the headline on it, and a promise. Never a summary. */
export function Sealed({ title, items, onClose }: { title: string | null; items: Breaking[]; onClose: () => void }) {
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
                <li key={b.link} className="sealed__card">
                  <b>{b.title}</b>
                  <span className="sealed__meta">{b.source}, <time dateTime={new Date(b.at).toISOString()}>{ago(b.at)}</time></span>
                  <a className="act" href={b.link} target="_blank" rel="noopener noreferrer">원문 보기<ExternalLink size={14} aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
            <p className="share__note">Google 뉴스에서 가져온 제목이에요. 요약은 신문에 실린 뒤에 카드로 만들어요.</p>
            <div className="share__out"><button ref={close} type="button" className="act act--wide act--quiet" onClick={onClose}>닫기</button></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
