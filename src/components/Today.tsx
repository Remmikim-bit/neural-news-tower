import { useEffect, useMemo, useState } from 'react'
import { motion, type Variants } from 'framer-motion'
import { ChevronRight, Flame, Globe2, Lock, Sparkles, Users } from 'lucide-react'
import { CATEGORY_LABEL, breakdown, categoryOf, outletShort, packOf, tierOf, type Pack } from '../lib/tier'
import { FRIENDS, friendStates, streakCount, useStore } from '../store'
import { enableGyro, flagUrl } from '../lib/device'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY1 = ['일', '월', '화', '수', '목', '금', '토']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }
const ORDER = { SIR: 2, HOLO: 1, COMMON: 0 } as const

type Tab = 'today' | 'globe' | 'vault' | 'friends'

/** Today: the day's pack up top, then the day's card dex, then the pack at a glance. */
export function Today({ onOpen, onTab }: { onOpen: (p: Pack) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, starred, streakDays, setOpenCard } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const inside = useMemo(() => (pack ? breakdown(pack.cards) : null), [pack])
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  const friendKeeps = useMemo(() => {
    if (!pack) return { people: 0, cards: 0 }
    const who = new Set<string>()
    let cards = 0
    for (const c of pack.cards) {
      const k = friendStates(c).filter(s => s.state === 'kept')
      if (k.length) cards++
      k.forEach(s => who.add(s.friend.id))
    }
    return { people: who.size, cards }
  }, [pack])

  if (!deck || !pack || !inside) return null
  const n = pack.cards.length
  const read = pack.cards.filter(c => seen[c.id]).length
  const kept = pack.cards.filter(c => starred[c.id]).length
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const earlier = editions.filter(x => x < deck.date).slice(0, 8)
  const open = () => { void enableGyro(); onOpen(pack) } // iOS asks for the gyroscope only inside a tap
  const streak = streakCount(streakDays)
  const days = new Set(streakDays)
  const week = Array.from({ length: 7 }, (_, k) => {
    const x = new Date(); x.setDate(x.getDate() - (6 - k))
    return { key: x.toISOString().slice(0, 10), label: DAY1[x.getDay()] }
  })
  const dex = [...pack.cards].sort((a, b) => ORDER[tierOf(b)] - ORDER[tierOf(a)])
  const headline = read >= n ? '오늘 팩을 다 넘겼어요' : read ? `${n - read}장이 남았어요` : '오늘의 팩이 도착했어요'

  return (
    <motion.div className="today" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
      <motion.header className="topbar" variants={rise}>
        <span className="wordmark">NewsDeck</span>
        <span className="streak-chip" aria-label={`연속 ${streak}일`}><Flame size={15} strokeWidth={2.4} aria-hidden="true" /><b className="mono">{streak}</b>일</span>
      </motion.header>

      <motion.section className="hero" aria-label="오늘의 팩" variants={rise}>
        <p className="hero__date">{d.getMonth() + 1}월 {d.getDate()}일 {WEEKDAY[d.getDay()]}</p>
        <h1 className="hero__title">{headline}</h1>
        <p className="hero__lede">{papers.length ? `${papers.join(', ')} 지면에서` : '오늘 지면에서'} 고른 <b className="mono">{n}</b>장</p>
        <div className="hero__pack">
          <DeckBox pack={pack} read={read} big onOpen={open} />
        </div>
        <motion.button type="button" className="cta" onClick={open} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }} transition={SPRING}>
          <span className="cta__sheen" aria-hidden="true" />
          <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
          {read >= n ? '오늘 팩 다시 넘기기' : read ? '이어서 개봉하기' : '팩 개봉하기'}
        </motion.button>
      </motion.section>

      <motion.section className="dex" aria-label="오늘의 도감" variants={rise}>
        <header className="sec-head">
          <h2>오늘의 도감</h2>
          <span className="sec-head__meta"><b className="mono">{read}</b>/<span className="mono">{n}</span> 수집</span>
        </header>
        <div className="dex__bar" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></div>
        <ul className="dex__grid">
          {dex.map(c => {
            const t = tierOf(c)
            const got = !!seen[c.id]
            return (
              <li key={c.id}>
                <button type="button" className="slot" data-tier={t} data-got={got || undefined} data-kept={starred[c.id] || undefined}
                  onClick={() => (got ? setOpenCard(c) : open())}
                  aria-label={got ? c.title : `아직 열지 않은 ${CATEGORY_LABEL[categoryOf(c)]} 카드`}>
                  {c.country && <img className="slot__flag" src={flagUrl(c.country.code)} alt="" width={14} height={10} loading="lazy" />}
                  {got
                    ? <span className="slot__title">{c.title}</span>
                    : <span className="slot__sealed"><Lock size={13} strokeWidth={2.4} aria-hidden="true" />{CATEGORY_LABEL[categoryOf(c)]}</span>}
                  {t !== 'COMMON' && <span className="slot__tier">{t === 'SIR' ? 'SIR' : '홀로'}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </motion.section>

      <motion.section className="bento" aria-label="팩 한눈에" variants={rise}>
        <div className="tile tile--wide">
          <h3 className="tile__head">섹터</h3>
          <div className="secbar" aria-hidden="true">
            {inside.sectors.map(s => <i key={s.key} data-sec={s.key} style={{ flexGrow: s.n }} />)}
          </div>
          <ul className="secleg">
            {inside.sectors.map(s => <li key={s.key}><i data-sec={s.key} aria-hidden="true" />{s.label} <b className="mono">{s.n}</b></li>)}
          </ul>
        </div>

        <button type="button" className="tile tile--btn" onClick={() => onTab('globe')}>
          <h3 className="tile__head"><Globe2 size={15} aria-hidden="true" /> 국가</h3>
          <p className="tile__big"><b className="mono">{inside.countries.length}</b>개국</p>
          <span className="flags" aria-hidden="true">
            {inside.countries.slice(0, 5).map(c => <img key={c.code} src={flagUrl(c.code)} alt="" width={22} height={16} loading="lazy" />)}
          </span>
          <span className="tile__go">지도에서 보기 <ChevronRight size={14} aria-hidden="true" /></span>
        </button>

        <div className="tile">
          <h3 className="tile__head"><Flame size={15} aria-hidden="true" /> 연속 기록</h3>
          <p className="tile__big"><b className="mono">{streak}</b>일</p>
          <ol className="week" aria-label="최근 7일">
            {week.map(w => <li key={w.key} data-on={days.has(w.key) || undefined}><i aria-hidden="true" />{w.label}</li>)}
          </ol>
        </div>

        <div className="tile">
          <h3 className="tile__head"><Sparkles size={15} aria-hidden="true" /> 희귀 카드</h3>
          <p className="tile__big"><b className="mono">{pack.sir + pack.holo}</b>장</p>
          <p className="tile__note">SIR <b className="mono">{pack.sir}</b>, 홀로 <b className="mono">{pack.holo}</b>, 보관 <b className="mono">{kept}</b></p>
        </div>

        <button type="button" className="tile tile--btn" onClick={() => onTab('friends')}>
          <h3 className="tile__head"><Users size={15} aria-hidden="true" /> 친구</h3>
          <span className="faces" aria-hidden="true">{FRIENDS.map(f => <i key={f.id}>{f.name[0]}</i>)}</span>
          <p className="tile__note"><b className="mono">{friendKeeps.people}</b>명이 <b className="mono">{friendKeeps.cards}</b>장을 킵했어요</p>
          <span className="tile__go">친구 카드 보기 <ChevronRight size={14} aria-hidden="true" /></span>
        </button>
      </motion.section>

      {earlier.length > 0 && (
        <motion.section className="pastrow" aria-label="지난 팩" variants={rise}>
          <header className="sec-head"><h2>지난 팩</h2></header>
          <div className="pastrow__rail">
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
