import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { outletShort, packsOf, type Pack } from '../lib/tier'
import { streakCount, useStore } from '../store'
import { enableGyro } from '../lib/device'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const EASE_OUT = [0.16, 1, 0.3, 1] as const

/** The shelf: today's date, the next deck large, the rest as stacks. */
export function Today({ onOpen }: { onOpen: (p: Pack) => void }) {
  const { deck, seen, starred, streakDays } = useStore()
  const packs = useMemo(() => (deck ? packsOf(deck) : []), [deck])
  if (!deck) return null

  const progress = (p: Pack) => p.cards.filter(c => seen[c.id]).length
  const next = packs.find(p => progress(p) < p.cards.length) ?? null
  const rest = packs.filter(p => p !== next)
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const read = deck.cards.filter(c => seen[c.id]).length
  const kept = deck.cards.filter(c => starred[c.id]).length
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]

  const open = (p: Pack) => { void enableGyro(); onOpen(p) } // iOS asks for the gyroscope only inside a tap

  return (
    <div className="today">
      <header className="today__mast">
        <p className="today__weekday">{WEEKDAY[d.getDay()]}</p>
        <h1 className="today__date"><span className="mono">{d.getMonth() + 1}</span>월 <span className="mono">{d.getDate()}</span>일</h1>
        <p className="today__lede">{papers.length ? `${papers.join(', ')} 지면에서` : '오늘 지면에서'} 고른 <b className="mono">{deck.cards.length}</b>장, <b className="mono">{packs.length}</b>개 덱</p>
        <dl className="today__stats">
          <div><dt>읽음</dt><dd className="mono">{read}/{deck.cards.length}</dd></div>
          <div><dt>보관</dt><dd className="mono">{kept}</dd></div>
          <div><dt>연속</dt><dd className="mono">{streakCount(streakDays)}일</dd></div>
        </dl>
      </header>

      {next && (
        <section className="today__next" aria-label="다음에 열 덱">
          <DeckBox pack={next} read={progress(next)} date={deck.date} big onOpen={() => open(next)} />
        </section>
      )}
      {!next && <p className="today__done">오늘 덱을 모두 넘겼어요. 내일 아침 새 덱이 옵니다.</p>}

      {rest.length > 0 && (
        <section aria-label="오늘의 덱">
          <h2 className="shelf__head">{next ? '나머지 덱' : '다시 보기'}</h2>
          <div className="shelf">
            {rest.map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.04 * i }}>
                <DeckBox pack={p} read={progress(p)} date={deck.date} onOpen={() => open(p)} />
              </motion.div>
            ))}
          </div>
        </section>
      )}
      <p className="source-note">{deck.editionNote}</p>
    </div>
  )
}

/** A physical stack: as thick as it has cards, wearing the day's artwork, date and count set large. */
function DeckBox({ pack, read, date, big, onOpen }: { pack: Pack; read: number; date: string; big?: boolean; onOpen: () => void }) {
  const n = pack.cards.length
  const done = read >= n
  const [, m, d] = date.split('-')
  const layers = Math.min(n - 1, 5)
  return (
    <button type="button" className="deckbox" data-big={big || undefined} data-god={pack.godPack || undefined} data-done={done || undefined}
      onClick={onOpen} aria-label={`${pack.label} 덱 ${n}장${done ? ', 다 봄' : read ? `, ${n - read}장 남음` : ''}`}>
      <span className="deckbox__stack" aria-hidden="true">
        {Array.from({ length: layers }, (_, k) => <i key={k} style={{ ['--k' as string]: layers - k }} />)}
      </span>
      <span className="deckbox__face">
        {pack.art ? <img className="deckbox__art" src={pack.art} alt="" loading={big ? 'eager' : 'lazy'} /> : <span className="deckbox__art deckbox__art--blank" />}
        <span className="deckbox__veil" />
        <span className="deckbox__top">
          <span className="deckbox__cat">{pack.label}</span>
          {pack.godPack && <span className="deckbox__sir">SIR 포함</span>}
        </span>
        <span className="deckbox__bottom">
          <span className="deckbox__count"><b className="mono">{n}</b>장</span>
          <span className="deckbox__date mono">{m}.{d}</span>
        </span>
        <span className="deckbox__progress" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></span>
      </span>
      {big && <span className="deckbox__cta">{read ? `이어서 넘기기, ${n - read}장 남음` : '덱 열기'}</span>}
    </button>
  )
}
