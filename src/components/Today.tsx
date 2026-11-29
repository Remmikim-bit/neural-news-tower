import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, type Variants } from 'framer-motion'
import { ChevronRight, Flame, Globe2, RotateCcw, Sparkles, Users } from 'lucide-react'
import type { Category, NewsCard } from '../types'
import { CATEGORY_LABEL, TIERS, TIER_LABEL, TIER_RANK, breakdown, categoryOf, countTiers, isMarket, outletShort, outletsOf, packOf, scoreOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { BOARDS, change, fmt, signed, useBoard, type BoardDef } from '../lib/market'
import { FRIENDS, friendStates, streakCount, useStore } from '../store'
import { enableGyro, flagUrl } from '../lib/device'
import '../home.css'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY1 = ['일', '월', '화', '수', '목', '금', '토']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }
const SECTIONS: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

/** A pack made of some of the day's cards: the ones added since, or the ones left. */
function subPack(pack: Pack, cards: NewsCard[], label: string): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${cards.length}`, label, cards, counts, shine: shineOf(counts) }
}

const rank = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)] || scoreOf(b) - scoreOf(a)

/** Today, as a front page: masthead, sections, the lead story, top stories, a desk per section, briefs. The day's pack sits beside it. */
export function Today({ onOpen, onTab }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, starred, streakDays, setOpenCard, packIds, notePack, latestDate } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const inside = useMemo(() => (pack ? breakdown(pack.cards) : null), [pack])
  const [editions, setEditions] = useState<string[]>([])
  const [section, setSection] = useState<Category | 'all'>('all')
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  const news = useMemo(() => (pack ? pack.cards.filter(c => !isMarket(c)).sort(rank) : []), [pack])

  const friendTop = useMemo(() => news
    .map(c => { const s = friendStates(c); return { card: c, kept: s.filter(x => x.state === 'kept').length, score: s.reduce((n, x) => n + (x.state === 'kept' ? 2 : 1), 0) } })
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5), [news])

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
  const live = !latestDate || latestDate === deck.date
  const issueNo = Math.max(1, editions.filter(x => x <= deck.date).length)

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

  // the page: everything, or one section's desk
  const present = SECTIONS.filter(s => news.some(c => categoryOf(c) === s))
  const pool = section === 'all' ? news : news.filter(c => categoryOf(c) === section)
  const lead = pool[0]
  const briefs = section === 'all' ? pool.slice(1).filter(c => tierOf(c) === 'D') : []
  const rest = pool.slice(1).filter(c => !briefs.includes(c))
  const tops = section === 'all' ? rest.slice(0, 4) : rest
  const desks = section === 'all'
    ? present.map(s => ({ key: s, cards: rest.slice(4).filter(c => categoryOf(c) === s) })).filter(x => x.cards.length)
    : []
  const pick = (c: NewsCard) => setOpenCard(c)
  const pickSection = (s: Category | 'all') => {
    setSection(s)
    const el = topRef.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  }

  const packBox = (
    <section className="np-pack" aria-label="오늘의 팩">
      <div className="np-pack__box"><DeckBox pack={pack} read={read} added={added.length} onOpen={primary.run} /></div>
      <div className="np-pack__text">
        <p className="np-kicker">오늘의 팩 · <b className="mono">{n}</b>장</p>
        <h2 className="np-pack__title" aria-live="polite">{headline}</h2>
        <div className="np-pack__bar" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></div>
        <p className="np-pack__lede">읽음 <b className="mono">{read}</b> · 보관 <b className="mono">{kept}</b></p>
      </div>
      <motion.button type="button" className="cta np-pack__cta" onClick={primary.run} whileTap={{ scale: 0.96 }} transition={SPRING}>
        <span className="cta__sheen" aria-hidden="true" />
        <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
        {primary.label}
      </motion.button>
      {secondary && (
        <button type="button" className="cta-2 np-pack__cta2" onClick={secondary.run}><RotateCcw size={15} aria-hidden="true" />{secondary.label}</button>
      )}
    </section>
  )

  return (
    <motion.div className="np" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.04 } } }}>
      <motion.header className="np-mast" variants={rise}>
        <div className="np-mast__line">
          <span>{d.getFullYear()}년 {d.getMonth() + 1}월 {d.getDate()}일 {WEEKDAY[d.getDay()]}</span>
          <span className="np-mast__issue">제 <b className="mono">{issueNo}</b>호</span>
          <span className="streak-chip" aria-label={`연속 ${streak}일`}><Flame size={14} strokeWidth={2.4} aria-hidden="true" /><b className="mono">{streak}</b>일</span>
        </div>
        <h1 className="np-mast__name">NewsDeck</h1>
        <p className="np-mast__sub">해외 종이신문 하루치 · {papers.length ? papers.join(' · ') : deck.editionNote} 지면에서 고른 <b className="mono">{news.length}</b>건</p>
      </motion.header>

      <div ref={topRef} className="np-nav-anchor" />
      <nav className="np-nav" aria-label="섹션">
        <div className="np-nav__track">
          <button type="button" aria-pressed={section === 'all'} onClick={() => pickSection('all')}>종합</button>
          {present.map(s => (
            <button key={s} type="button" aria-pressed={section === s} onClick={() => pickSection(s)} data-sec={s}>
              {CATEGORY_LABEL[s]}<span className="mono">{news.filter(c => categoryOf(c) === s).length}</span>
            </button>
          ))}
        </div>
      </nav>

      <Ticker date={deck.date} live={live} cards={pack.cards} onPick={pick} />

      <div className="np-grid">
        <main className="np-main">
          {section === 'all' && <motion.div className="np-pack-slot np-pack-slot--top" variants={rise}>{packBox}</motion.div>}

          {lead && (
            <motion.article className="np-lead" data-sec={categoryOf(lead)} variants={rise} key={`lead-${section}`}>
              <button type="button" className="np-lead__btn" onClick={() => pick(lead)} data-seen={seen[lead.id] ? true : undefined}>
                <NewsThumb card={lead} size="lead" />
                <span className="np-lead__body">
                  <Kicker card={lead} />
                  <span className="np-lead__title">{lead.title}</span>
                  <span className="np-lead__dek">{lead.hook}</span>
                  {lead.bullets.length > 0 && (
                    <span className="np-lead__points">
                      {lead.bullets.slice(0, 3).map((b, k) => <span key={k}>{b}</span>)}
                    </span>
                  )}
                  <Byline card={lead} seen={!!seen[lead.id]} />
                </span>
              </button>
            </motion.article>
          )}

          {tops.length > 0 && (
            <motion.section className="np-block" variants={rise} aria-label={section === 'all' ? '주요 뉴스' : CATEGORY_LABEL[section]}>
              <h2 className="np-rule">{section === 'all' ? '주요 뉴스' : `${CATEGORY_LABEL[section]} 더 보기`}</h2>
              <ul className="np-tops">
                {tops.map(c => (
                  <li key={c.id}>
                    <button type="button" className="np-story" onClick={() => pick(c)} data-seen={seen[c.id] ? true : undefined}>
                      <NewsThumb card={c} size="sm" />
                      <span className="np-story__body">
                        <Kicker card={c} />
                        <span className="np-story__title">{c.title}</span>
                        <span className="np-story__dek">{c.hook}</span>
                        <Byline card={c} seen={!!seen[c.id]} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </motion.section>
          )}

          {desks.map(desk => (
            <motion.section key={desk.key} className="np-block np-desk" data-sec={desk.key} variants={rise} aria-label={CATEGORY_LABEL[desk.key]}>
              <h2 className="np-rule">
                <button type="button" className="np-rule__link" onClick={() => pickSection(desk.key)}>{CATEGORY_LABEL[desk.key]}<ChevronRight size={16} aria-hidden="true" /></button>
              </h2>
              <ul className="np-list">
                {desk.cards.map(c => (
                  <li key={c.id}>
                    <button type="button" className="np-row" onClick={() => pick(c)} data-seen={seen[c.id] ? true : undefined}>
                      <span className="np-row__title">{c.title}</span>
                      <span className="np-row__dek">{c.hook}</span>
                      <Byline card={c} seen={!!seen[c.id]} />
                    </button>
                  </li>
                ))}
              </ul>
            </motion.section>
          ))}

          {briefs.length > 0 && (
            <motion.section className="np-block" variants={rise} aria-label="단신">
              <h2 className="np-rule">단신</h2>
              <ol className="np-briefs">
                {briefs.map((c, k) => (
                  <li key={c.id}>
                    <button type="button" className="np-brief" onClick={() => pick(c)} data-seen={seen[c.id] ? true : undefined}>
                      <span className="np-brief__n mono">{String(k + 1).padStart(2, '0')}</span>
                      <span className="np-brief__title">{c.title}</span>
                      <span className="np-brief__sec">{CATEGORY_LABEL[categoryOf(c)]}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </motion.section>
          )}
        </main>

        <aside className="np-side" aria-label="오늘의 지면 한눈에">
          <div className="np-pack-slot np-pack-slot--side">{packBox}</div>

          {friendTop.length > 0 && (
            <section className="np-block np-side__block">
              <h2 className="np-rule">친구들이 많이 본 뉴스</h2>
              <ol className="np-ranked">
                {friendTop.map((x, k) => (
                  <li key={x.card.id}>
                    <button type="button" onClick={() => pick(x.card)}>
                      <span className="np-ranked__n mono" data-top={k === 0 || undefined}>{k + 1}</span>
                      <span className="np-ranked__title">{x.card.title}</span>
                      {x.kept > 0 && <span className="np-ranked__kept">킵 <b className="mono">{x.kept}</b></span>}
                    </button>
                  </li>
                ))}
              </ol>
              <button type="button" className="np-more" onClick={() => onTab('friends')}>
                <span className="faces faces--sm" aria-hidden="true">{FRIENDS.map(f => <i key={f.id}>{f.name[0]}</i>)}</span>
                친구 카드 보기 <ChevronRight size={14} aria-hidden="true" />
              </button>
            </section>
          )}

          <section className="np-block np-side__block">
            <h2 className="np-rule">오늘의 지면</h2>
            <div className="secbar" aria-hidden="true">
              {inside.sectors.map(s => <i key={s.key} data-sec={s.key} style={{ flexGrow: s.n }} />)}
            </div>
            <ul className="secleg">
              {inside.sectors.map(s => <li key={s.key}><i data-sec={s.key} aria-hidden="true" />{s.label} <b className="mono">{s.n}</b></li>)}
            </ul>
            <ul className="tierchips">
              {TIERS.map(t => <li key={t} data-tier={t}><b>{t}</b><span>{TIER_LABEL[t]}</span><span className="mono">{pack.counts[t]}</span></li>)}
            </ul>
            <button type="button" className="np-more" onClick={() => onTab('globe')}>
              <Globe2 size={15} aria-hidden="true" /> <b className="mono">{inside.countries.length}</b>개국
              <span className="flags" aria-hidden="true">
                {inside.countries.slice(0, 5).map(c => <img key={c.code} src={flagUrl(c.code)} alt="" width={22} height={16} loading="lazy" />)}
              </span>
              지도에서 보기 <ChevronRight size={14} aria-hidden="true" />
            </button>
          </section>

          <section className="np-block np-side__block">
            <h2 className="np-rule"><Flame size={15} aria-hidden="true" /> 연속 기록 <b className="mono np-rule__n">{streak}일</b></h2>
            <ol className="week" aria-label="최근 7일">
              {week.map(w => <li key={w.key} data-on={days.has(w.key) || undefined}><i aria-hidden="true" />{w.label}</li>)}
            </ol>
          </section>

          {earlier.length > 0 && (
            <section className="np-block np-side__block" aria-label="지난 호">
              <h2 className="np-rule">지난 호</h2>
              <ul className="np-past">
                {earlier.map(date => {
                  const [, mm, dd] = date.split('-')
                  const w = WEEKDAY[new Date(`${date}T00:00:00+09:00`).getDay()]
                  return <li key={date}><a href={`/?d=${date}`}><b className="mono">{Number(mm)}.{Number(dd)}</b> {w}<ChevronRight size={14} aria-hidden="true" /></a></li>
                })}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <p className="source-note np-colophon"><Users size={12} aria-hidden="true" /> 출처 {papers.length ? papers.join(' · ') : deck.editionNote}. 기사 요약은 원문 지면을 바탕으로 합니다.</p>
    </motion.div>
  )
}

const rise: Variants = { h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } } }

/* ------------------------------------------------------------------ story parts */
function Kicker({ card }: { card: NewsCard }) {
  const t = tierOf(card)
  return (
    <span className="np-kick" data-tier={t}>
      {(t === 'R' || t === 'A') && <b className="np-kick__tier">{t === 'R' ? '핵심' : '주목'}</b>}
      <span className="np-kick__sec" data-sec={categoryOf(card)}>{CATEGORY_LABEL[categoryOf(card)]}</span>
      {card.country && <span className="np-kick__where"><img src={flagUrl(card.country.code)} alt="" width={14} height={10} loading="lazy" />{card.country.name}</span>}
    </span>
  )
}

function Byline({ card, seen }: { card: NewsCard; seen: boolean }) {
  const outs = outletsOf(card)
  return (
    <span className="np-by">
      {outs.length > 0 && <span>{outs.join(' · ')}</span>}
      {card.figure && <span className="np-by__fig mono">{card.figure}</span>}
      {seen && <span className="np-by__seen">읽음</span>}
    </span>
  )
}

/** The story's picture. Until the deck carries photographs, a map gradient lit where the story happened, in its section's ink.
 *  When a card has `image`, the photo takes the same frame and the map stays underneath as its placeholder. */
export function NewsThumb({ card, size }: { card: NewsCard; size: 'lead' | 'sm' }) {
  const { lat, lng, name } = card.location
  const x = Math.min(96, Math.max(4, ((lng + 180) / 360) * 100))
  const y = Math.min(92, Math.max(8, ((90 - lat) / 180) * 100))
  const img = card.image
  return (
    <span className="np-thumb" data-size={size} data-sec={categoryOf(card)} style={{ ['--tx' as string]: `${x}%`, ['--ty' as string]: `${y}%` }}>
      <span className="np-thumb__map" aria-hidden="true" />
      <span className="np-thumb__pin" aria-hidden="true" />
      {img && <img className="np-thumb__img" src={img} alt="" loading="lazy" decoding="async" />}
      {size === 'lead' && !img && card.figure && (
        <span className="np-thumb__fig"><b>{card.figure}</b><small>{card.figureLabel}</small></span>
      )}
      {size === 'lead' && <span className="np-thumb__place">{name}</span>}
    </span>
  )
}

/* ------------------------------------------------------------------ markets: one line under the masthead */
function Ticker({ date, live, cards, onPick }: { date: string; live: boolean; cards: NewsCard[]; onPick: (c: NewsCard) => void }) {
  return (
    <div className="np-ticker" aria-label={live ? '시장, 실시간' : `시장, ${date} 종가`}>
      <span className="np-ticker__tag">{live ? <><i aria-hidden="true" />시장</> : '종가'}</span>
      <div className="np-ticker__track">
        {BOARDS.map(b => <TickerBoard key={b.key} b={b} date={date} live={live} card={cards.find(c => c.market === b.key)} onPick={onPick} />)}
      </div>
    </div>
  )
}

function TickerBoard({ b, date, live, card, onPick }: { b: BoardDef; date: string; live: boolean; card?: NewsCard; onPick: (c: NewsCard) => void }) {
  const board = useBoard(b.key, date, live)
  const tickers = b.key === 'fx' ? b.tickers.filter(t => t.sym === 'KRW=X' || t.sym === 'DX-Y.NYB') : b.tickers.slice(0, 2)
  return (
    <>
      {tickers.map(t => {
        const q = board?.items.find(i => i.sym === t.sym)
        const c = change(q?.price, q?.prev)
        return (
          <button key={t.sym} type="button" className="np-tick" data-dir={c?.dir} data-empty={q?.price == null || undefined} onClick={() => card && onPick(card)}>
            <span className="np-tick__name">{t.name}</span>
            <span className="mono np-tick__price">{fmt(q?.price, t.digits)}</span>
            <span className="mono np-tick__pct">{c ? `${signed(c.pct, 2)}%` : ''}</span>
          </button>
        )
      })}
    </>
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
