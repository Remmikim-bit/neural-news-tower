import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, type Variants } from 'framer-motion'
import { ChevronRight, Flame, Globe2, RotateCcw, Sparkles, Users } from 'lucide-react'
import type { NewsCard } from '../types'
import { TIERS, TIER_LABEL, TIER_RANK, breakdown, countTiers, isMarket, outletShort, packOf, shineOf, tierOf, type Pack, type Tier } from '../lib/tier'
import { FRIENDS, friendStates, streakCount, useStore } from '../store'
import { enableGyro, flagUrl } from '../lib/device'
import { MiniCard } from './MiniCard'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY1 = ['일', '월', '화', '수', '목', '금', '토']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

const RAILS: { key: string; title: string; tiers: Tier[] }[] = [
  { key: 'ra', title: 'R · A 핵심 집중', tiers: ['R', 'A'] },
  { key: 'bc', title: 'B · C 주요 흐름', tiers: ['B', 'C'] },
  { key: 'd', title: 'D 일반 브리핑', tiers: ['D'] },
]

/** A pack made of some of the day's cards: the ones added since, or the ones left. */
function subPack(pack: Pack, cards: NewsCard[], label: string): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${cards.length}`, label, cards, counts, shine: shineOf(counts) }
}

/** Today: the day's pack, its cards flowing by 관심요구도, and the pack at a glance. */
export function Today({ onOpen, onTab }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, starred, streakDays, setOpenCard, packIds, notePack } = useStore()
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
      if (isMarket(c)) continue
      const k = friendStates(c).filter(s => s.state === 'kept')
      if (k.length) cards++
      k.forEach(s => who.add(s.friend.id))
    }
    return { people: who.size, cards }
  }, [pack])

  if (!deck || !pack || !inside) return null
  const n = pack.cards.length
  const unseen = pack.cards.filter(c => !seen[c.id])
  const read = n - unseen.length
  const known = packIds[pack.date]
  // cards that arrived after the pack was last opened, and are still unread: the pack refilled
  const added = known && read > 0 ? unseen.filter(c => !known.includes(c.id)) : []
  const kept = pack.cards.filter(c => starred[c.id]).length
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const earlier = editions.filter(x => x < deck.date).slice(0, 8)
  const streak = streakCount(streakDays)
  const days = new Set(streakDays)
  const week = Array.from({ length: 7 }, (_, k) => {
    const x = new Date(); x.setDate(x.getDate() - (6 - k))
    return { key: x.toISOString().slice(0, 10), label: DAY1[x.getDay()] }
  })
  const news = pack.cards.filter(c => !isMarket(c)).sort((a, b) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)])

  // iOS asks for the gyroscope only inside a tap
  const go = (p: Pack, o?: OpenOpts) => { void enableGyro(); notePack(pack.date, pack.cards.map(c => c.id)); onOpen(p, o) }
  const fromStart = () => go(pack)
  let headline: string, primary: { label: string; run: () => void }, secondary: { label: string; run: () => void } | null = null
  if (added.length) {
    headline = `오늘의 팩에 카드 ${added.length}장이 추가되었습니다`
    primary = { label: `추가된 카드 ${added.length}장 열기`, run: () => go(subPack(pack, added, `추가된 카드 ${added.length}장`), { resume: true }) }
    secondary = { label: '처음부터 다시 넘기기', run: fromStart }
  } else if (read === 0) {
    headline = '오늘의 팩이 도착했어요'
    primary = { label: '팩 개봉하기', run: fromStart }
  } else if (unseen.length) {
    headline = `${unseen.length}장이 남았어요`
    primary = { label: '이어서 개봉하기', run: () => go(subPack(pack, unseen, pack.label), { resume: true }) }
    secondary = { label: '처음부터 다시 넘기기', run: fromStart }
  } else {
    headline = '오늘 팩을 다 넘겼어요'
    primary = { label: '처음부터 다시 넘기기', run: fromStart }
  }

  return (
    <motion.div className="today" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
      <motion.header className="topbar" variants={rise}>
        <span className="wordmark">NewsDeck</span>
        <span className="streak-chip" aria-label={`연속 ${streak}일`}><Flame size={15} strokeWidth={2.4} aria-hidden="true" /><b className="mono">{streak}</b>일</span>
      </motion.header>

      <motion.section className="hero" aria-label="오늘의 팩" variants={rise}>
        <div className="hero__pack">
          <DeckBox pack={pack} read={read} added={added.length} onOpen={primary.run} />
        </div>
        <div className="hero__text">
          <p className="hero__date">{d.getMonth() + 1}월 {d.getDate()}일 {WEEKDAY[d.getDay()]}</p>
          <h1 className="hero__title" aria-live="polite">{headline}</h1>
          <p className="hero__lede">{papers.length ? papers.join(' · ') : '오늘 지면'}, <b className="mono">{n}</b>장</p>
          <motion.button type="button" className="cta" onClick={primary.run} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }} transition={SPRING}>
            <span className="cta__sheen" aria-hidden="true" />
            <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
            {primary.label}
          </motion.button>
          {secondary && (
            <button type="button" className="cta-2" onClick={secondary.run}><RotateCcw size={15} aria-hidden="true" />{secondary.label}</button>
          )}
        </div>
      </motion.section>

      <motion.div className="rails" variants={rise}>
        {RAILS.map(r => {
          const cards = news.filter(c => r.tiers.includes(tierOf(c)))
          if (!cards.length) return null
          return <CardRail key={r.key} title={r.title} cards={cards} seen={seen} onPick={setOpenCard} />
        })}
      </motion.div>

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

        <div className="tile tile--wide">
          <h3 className="tile__head"><Sparkles size={15} aria-hidden="true" /> 관심요구도</h3>
          <ul className="tierchips">
            {TIERS.map(t => <li key={t} data-tier={t}><b>{t}</b><span>{TIER_LABEL[t]}</span><span className="mono">{pack.counts[t]}</span></li>)}
          </ul>
          <p className="tile__note">보관 <b className="mono">{kept}</b>장</p>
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

        <button type="button" className="tile tile--btn tile--wide-sm" onClick={() => onTab('friends')}>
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
      <p className="source-note">출처 {papers.length ? papers.join(' · ') : deck.editionNote}</p>
    </motion.div>
  )
}

const rise: Variants = { h: { opacity: 0, y: 18 }, s: { opacity: 1, y: 0, transition: SPRING } }

/* ------------------------------------------------------------------ a rail that keeps flowing until a hand touches it */
function CardRail({ title, cards, seen, onPick }: { title: string; cards: NewsCard[]; seen: Record<string, number>; onPick: (c: NewsCard) => void }) {
  const reduce = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const hold = useRef(0)          // auto-flow waits until this time
  const dragging = useRef(false)
  const moved = useRef(0)
  // enough copies that one set is wider than the screen, then the set twice for a seamless loop
  const set = useMemo(() => Array.from({ length: Math.max(1, Math.ceil(7 / cards.length)) }, () => cards).flat(), [cards])
  const speed = reduce ? 10 : 26   // px per second

  useAnimationFrame((_, dt) => {
    const el = track.current
    if (!el || dragging.current || x.isAnimating()) return
    const w = el.scrollWidth / 2
    let v = x.get()
    if (performance.now() > hold.current && !document.hidden) v -= (speed * Math.min(dt, 64)) / 1000
    if (v <= -w) v += w
    if (v > 0) v -= w
    x.set(v)
  })
  const pause = (ms: number) => { hold.current = performance.now() + ms }

  return (
    <section className="crail" aria-label={title}>
      <header className="sec-head"><h2>{title}</h2><span className="sec-head__meta"><b className="mono">{cards.length}</b>장</span></header>
      <div className="crail__view"
        onPointerEnter={e => { if (e.pointerType === 'mouse') pause(Infinity) }}
        onPointerLeave={e => { if (e.pointerType === 'mouse') pause(600) }}
        onPointerDown={() => pause(Infinity)}
        onPointerUp={() => pause(2500)} onPointerCancel={() => pause(2500)}
        onWheel={e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { pause(2500); x.set(x.get() - e.deltaX) } }}>
        <motion.div ref={track} className="crail__track" style={{ x }} drag="x" dragMomentum
          onDragStart={() => { dragging.current = true; moved.current = 0; pause(Infinity) }}
          onDrag={(_, i) => { moved.current = Math.max(moved.current, Math.abs(i.offset.x)) }}
          onDragEnd={() => { dragging.current = false; pause(2500) }}>
          {[0, 1].map(copy => set.map((c, k) => (
            <button key={`${copy}-${k}-${c.id}`} type="button" className="crail__item" data-seen={seen[c.id] ? true : undefined}
              aria-hidden={copy === 1 || k >= cards.length ? true : undefined} tabIndex={copy === 1 || k >= cards.length ? -1 : 0}
              onFocus={() => pause(4000)}
              onClick={() => { if (moved.current < 6) onPick(c) }} aria-label={c.title}>
              <MiniCard card={c} size="md" />
            </button>
          )))}
        </motion.div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ the day's pack: a metal prism that answers the pointer and the scroll */
export function DeckBox({ pack, read, added = 0, onOpen }: { pack: Pack; read: number; added?: number; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const n = pack.cards.length
  const [, m, d] = pack.date.split('-')
  const layers = Math.min(Math.ceil(n / 4), 6)
  const lead = [...pack.cards].filter(c => !isMarket(c)).sort((a, b) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)])[0]

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const set = (px: number, py: number) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--px', `${(px * 100).toFixed(1)}%`)
        el.style.setProperty('--py', `${(py * 100).toFixed(1)}%`)
        el.style.setProperty('--ang', `${(px * 140 + py * 80).toFixed(1)}deg`)
      })
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const r = el.getBoundingClientRect()
      set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)))
    }
    // phones: the light slides as the page scrolls past the pack
    const onScroll = () => {
      const r = el.getBoundingClientRect()
      const t = Math.min(1, Math.max(0, 1 - (r.top + r.height) / (window.innerHeight + r.height)))
      set(0.3 + t * 0.5, 0.15 + t * 0.7)
    }
    onScroll()
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', onScroll) }
  }, [])

  return (
    <motion.button ref={ref} type="button" className="deckbox" data-big data-shine={pack.shine} data-done={read >= n || undefined}
      onClick={onOpen} initial="rest" whileHover="hover" whileTap={{ scale: 0.98 }} animate="rest"
      aria-label={`${pack.label} ${n}장. ${lead?.title ?? ''} 외 ${n - 1}건`}>
      <span className="deckbox__stack" aria-hidden="true">
        {Array.from({ length: layers }, (_, k) => (
          <motion.i key={k} custom={layers - k} variants={layer} style={{ ['--k' as string]: layers - k }} />
        ))}
      </span>
      <motion.span className="deckbox__face" variants={{ rest: { y: 0 }, hover: { y: -4, transition: SPRING } }}>
        <span className="prism" aria-hidden="true"><i className="prism__a" /><i className="prism__b" /><i className="prism__spec" /><i className="prism__grain" /></span>
        <span className="deckbox__veil" />
        <span className="deckbox__top">
          <span className="deckbox__cat">{pack.label}</span>
          {added > 0
            ? <motion.span className="refill" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}>+{added} 추가됨</motion.span>
            : pack.counts.R > 0 && <span className="deckbox__sir">R {pack.counts.R}장</span>}
        </span>
        <span className="deckbox__bottom">
          <span className="deckbox__row">
            <span className="deckbox__count"><b className="mono">{n}</b>장</span>
            <span className="deckbox__date mono">{m}.{d}</span>
          </span>
          {lead && <span className="deckbox__teaser">{lead.title}<em> 외 {n - 1}건</em></span>}
        </span>
        <span className="deckbox__progress" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></span>
      </motion.span>
    </motion.button>
  )
}

// hover: the cards behind the cover fan out a little, like a live stack
const layer: Variants = {
  rest: { rotate: 0, x: 0, y: 0 },
  hover: (k: number) => ({ rotate: (k % 2 ? 1 : -1) * (1 + k * 0.6), x: (k % 2 ? 1 : -1) * k * 2, y: -6 - k, transition: SPRING }),
}
