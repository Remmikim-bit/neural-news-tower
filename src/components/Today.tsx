import { useMemo } from 'react'
import { motion, type Variants } from 'framer-motion'
import { Layers, Sparkles } from 'lucide-react'
import { outletShort, packsOf, tierOf, type Pack } from '../lib/tier'
import { streakCount, useStore } from '../store'
import { enableGyro } from '../lib/device'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }
const ORDER = { SIR: 2, HOLO: 1, COMMON: 0 } as const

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
    <motion.div className="today" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.06 } } }}>
      <motion.header className="today__mast" variants={rise}>
        <p className="today__weekday">{WEEKDAY[d.getDay()]}</p>
        <h1 className="today__date"><span className="mono">{d.getMonth() + 1}</span>월 <span className="mono">{d.getDate()}</span>일</h1>
        <p className="today__lede">{papers.length ? `${papers.join(', ')} 지면에서` : '오늘 지면에서'} 고른 <b className="mono">{deck.cards.length}</b>장, <b className="mono">{packs.length}</b>개 덱</p>
        <dl className="today__stats">
          <div><dt>읽음</dt><dd className="mono">{read}/{deck.cards.length}</dd></div>
          <div><dt>보관</dt><dd className="mono">{kept}</dd></div>
          <div><dt>연속</dt><dd className="mono">{streakCount(streakDays)}일</dd></div>
        </dl>
      </motion.header>

      {next && (
        <motion.section className="today__next" aria-label="다음에 열 덱" variants={rise}>
          <DeckBox pack={next} read={progress(next)} date={deck.date} big onOpen={() => open(next)} />
          <motion.button type="button" className="cta" onClick={() => open(next)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }} transition={SPRING}>
            <span className="cta__sheen" aria-hidden="true" />
            <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
            {progress(next) ? `이어서 개봉하기, ${next.cards.length - progress(next)}장 남음` : '덱 개봉하기'}
          </motion.button>
        </motion.section>
      )}
      {!next && <motion.p className="today__done" variants={rise}>오늘 덱을 모두 넘겼어요. 내일 아침 새 덱이 옵니다.</motion.p>}

      {rest.length > 0 && (
        <motion.section aria-label="오늘의 덱" variants={rise}>
          <h2 className="shelf__head"><Layers size={16} aria-hidden="true" /> {next ? '나머지 덱' : '다시 보기'}</h2>
          <div className="shelf">
            {rest.map(p => <DeckBox key={p.id} pack={p} read={progress(p)} date={deck.date} onOpen={() => open(p)} />)}
          </div>
        </motion.section>
      )}
      <p className="source-note">{deck.editionNote}</p>
    </motion.div>
  )
}

const rise: Variants = { h: { opacity: 0, y: 18 }, s: { opacity: 1, y: 0, transition: SPRING } }

// hover: the cards behind the cover fan out a little, like a live stack
const layer: Variants = {
  rest: { rotate: 0, x: 0, y: 0 },
  hover: (k: number) => ({ rotate: (k % 2 ? 1 : -1) * (1 + k * 0.6), x: (k % 2 ? 1 : -1) * k * 2, y: -6 - k, transition: SPRING }),
}

/** A physical stack: as thick as it has cards, wearing the day's artwork, date, count and the lead headline. */
function DeckBox({ pack, read, date, big, onOpen }: { pack: Pack; read: number; date: string; big?: boolean; onOpen: () => void }) {
  const n = pack.cards.length
  const done = read >= n
  const [, m, d] = date.split('-')
  const layers = Math.min(n - 1, 5)
  const lead = [...pack.cards].sort((a, b) => ORDER[tierOf(b)] - ORDER[tierOf(a)])[0]
  return (
    <motion.button type="button" className="deckbox" data-big={big || undefined} data-god={pack.godPack || undefined} data-done={done || undefined}
      onClick={onOpen} initial="rest" whileHover="hover" whileTap={{ scale: 0.98 }} animate="rest"
      aria-label={`${pack.label} 덱 ${n}장. ${lead.title}${n > 1 ? ` 외 ${n - 1}건` : ''}`}>
      <span className="deckbox__stack" aria-hidden="true">
        {Array.from({ length: layers }, (_, k) => (
          <motion.i key={k} custom={layers - k} variants={layer} style={{ ['--k' as string]: layers - k }} />
        ))}
      </span>
      <motion.span className="deckbox__face" variants={{ rest: { y: 0 }, hover: { y: -4, transition: SPRING } }}>
        {pack.art ? <img className="deckbox__art" src={pack.art} alt="" loading={big ? 'eager' : 'lazy'} /> : <span className="deckbox__art deckbox__art--blank" />}
        <span className="deckbox__veil" />
        <span className="deckbox__top">
          <span className="deckbox__cat">{pack.label}</span>
          {pack.godPack && <span className="deckbox__sir">SIR 포함</span>}
        </span>
        <span className="deckbox__bottom">
          <span className="deckbox__row">
            <span className="deckbox__count"><b className="mono">{n}</b>장</span>
            <span className="deckbox__date mono">{m}.{d}</span>
          </span>
          <span className="deckbox__teaser">{lead.title}{n > 1 && <em> 외 {n - 1}건</em>}</span>
        </span>
        <span className="deckbox__progress" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></span>
      </motion.span>
    </motion.button>
  )
}
