import { useEffect, useMemo, useState } from 'react'
import { motion, type Variants } from 'framer-motion'
import { Layers, Sparkles } from 'lucide-react'
import { breakdown, outletShort, packOf, tierOf, type Pack } from '../lib/tier'
import { streakCount, useStore } from '../store'
import { enableGyro, flagUrl } from '../lib/device'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }
const ORDER = { SIR: 2, HOLO: 1, COMMON: 0 } as const

/** Today: one pack for the day, what is inside it by sector and country, and earlier days' packs. */
export function Today({ onOpen }: { onOpen: (p: Pack) => void }) {
  const { deck, seen, starred, streakDays } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const inside = useMemo(() => (pack ? breakdown(pack.cards) : null), [pack])
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  if (!deck || !pack || !inside) return null
  const read = pack.cards.filter(c => seen[c.id]).length
  const kept = pack.cards.filter(c => starred[c.id]).length
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const earlier = editions.filter(x => x < deck.date).slice(0, 6)
  const open = () => { void enableGyro(); onOpen(pack) } // iOS asks for the gyroscope only inside a tap

  return (
    <motion.div className="today" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.06 } } }}>
      <motion.header className="today__mast" variants={rise}>
        <p className="today__weekday">{WEEKDAY[d.getDay()]}</p>
        <h1 className="today__date"><span className="mono">{d.getMonth() + 1}</span>월 <span className="mono">{d.getDate()}</span>일</h1>
        <p className="today__lede">{papers.length ? `${papers.join(', ')} 지면에서` : '오늘 지면에서'} 고른 <b className="mono">{pack.cards.length}</b>장</p>
        <dl className="today__stats">
          <div><dt>읽음</dt><dd className="mono">{read}/{pack.cards.length}</dd></div>
          <div><dt>보관</dt><dd className="mono">{kept}</dd></div>
          <div><dt>연속</dt><dd className="mono">{streakCount(streakDays)}일</dd></div>
        </dl>
      </motion.header>

      <motion.section className="today__next" aria-label="오늘의 팩" variants={rise}>
        <DeckBox pack={pack} read={read} big onOpen={open} />
        <motion.button type="button" className="cta" onClick={open} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }} transition={SPRING}>
          <span className="cta__sheen" aria-hidden="true" />
          <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
          {read >= pack.cards.length ? '오늘 팩 다시 넘기기' : read ? `이어서 개봉하기, ${pack.cards.length - read}장 남음` : '팩 개봉하기'}
        </motion.button>
      </motion.section>

      <motion.section className="inside" aria-label="팩 안의 카드" variants={rise}>
        <h2 className="shelf__head"><Layers size={16} aria-hidden="true" /> 팩 안에 든 카드</h2>
        <div className="inside__group">
          <h3>섹터</h3>
          <ul className="tally">
            {inside.sectors.map(s => <li key={s.key}><span>{s.label}</span><b className="mono">{s.n}</b></li>)}
          </ul>
        </div>
        <div className="inside__group">
          <h3>국가</h3>
          <ul className="tally">
            {inside.countries.map(c => (
              <li key={c.code}><img src={flagUrl(c.code)} alt="" width={16} height={12} loading="lazy" /><span>{c.name}</span><b className="mono">{c.n}</b></li>
            ))}
          </ul>
        </div>
        <p className="inside__rare">
          {pack.sir ? <><b>SIR {pack.sir}장</b>, </> : null}{pack.holo ? <><b>홀로 {pack.holo}장</b> 포함. </> : null}
          희귀 카드가 많을수록 팩이 더 빛나요.
        </p>
      </motion.section>

      {earlier.length > 0 && (
        <motion.section aria-label="지난 팩" variants={rise}>
          <h2 className="shelf__head">지난 팩</h2>
          <div className="shelf">
            {earlier.map(date => {
              const [, mm, dd] = date.split('-')
              return (
                <a key={date} className="past" href={`/?d=${date}`}>
                  <span className="past__face"><b className="mono">{Number(mm)}.{Number(dd)}</b><span>팩 열기</span></span>
                </a>
              )
            })}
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

/** The day's pack: as thick as it has cards, shining as much as it has rare cards. */
export function DeckBox({ pack, read, big, onOpen }: { pack: Pack; read: number; big?: boolean; onOpen: () => void }) {
  const n = pack.cards.length
  const done = read >= n
  const [, m, d] = pack.date.split('-')
  const layers = Math.min(Math.ceil(n / 4), 6)
  const lead = [...pack.cards].sort((a, b) => ORDER[tierOf(b)] - ORDER[tierOf(a)])[0]
  return (
    <motion.button type="button" className="deckbox" data-big={big || undefined} data-shine={pack.shine} data-done={done || undefined}
      onClick={onOpen} initial="rest" whileHover="hover" whileTap={{ scale: 0.98 }} animate="rest"
      aria-label={`${pack.label} ${n}장. ${lead.title} 외 ${n - 1}건`}>
      <span className="deckbox__stack" aria-hidden="true">
        {Array.from({ length: layers }, (_, k) => (
          <motion.i key={k} custom={layers - k} variants={layer} style={{ ['--k' as string]: layers - k }} />
        ))}
      </span>
      <motion.span className="deckbox__face" variants={{ rest: { y: 0 }, hover: { y: -4, transition: SPRING } }}>
        <span className="deckbox__art" aria-hidden="true" />
        <span className="deckbox__shine" aria-hidden="true" />
        <span className="deckbox__veil" />
        <span className="deckbox__top">
          <span className="deckbox__cat">{pack.label}</span>
          {pack.godPack && <span className="deckbox__sir">SIR {pack.sir}장</span>}
        </span>
        <span className="deckbox__bottom">
          <span className="deckbox__row">
            <span className="deckbox__count"><b className="mono">{n}</b>장</span>
            <span className="deckbox__date mono">{m}.{d}</span>
          </span>
          <span className="deckbox__teaser">{lead.title}<em> 외 {n - 1}건</em></span>
        </span>
        <span className="deckbox__progress" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></span>
      </motion.span>
    </motion.button>
  )
}
