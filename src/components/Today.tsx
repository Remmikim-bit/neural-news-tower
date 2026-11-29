import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight, Globe2, Newspaper, RotateCcw, Sparkles, Zap } from 'lucide-react'
import type { Category, NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, TIER_RANK, breakdown, categoryOf, countTiers, isMarket, outletShort, outletsOf, packOf, scoreOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { BOARDS, change, fmt, signed, useBoard } from '../lib/market'
import { useStore } from '../store'
import { flagUrl } from '../lib/device'
import '../home.css'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const SECTIONS: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']
/** The six numbers worth a glance; the rest live on the market cards. */
const GLANCE = ['^IXIC', '^GSPC', '^KS11', '^KQ11', '^N225', 'KRW=X']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

function subPack(pack: Pack, cards: NewsCard[], label: string): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${cards.length}`, label, cards, counts, shine: shineOf(counts) }
}
const rank = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)] || scoreOf(b) - scoreOf(a)
const isKey = (c: NewsCard) => { const t = tierOf(c); return t === 'R' || t === 'A' }

/** Home is the day's briefing. Information comes first in the order of the page (what matters most, its point,
 *  its number, where it happened), dressed in the same black stock and 관심요구도 marks as the cards. */
export function Today({ onOpen, onTab }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, markSeen, setOpenCard, packIds, notePack, latestDate } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const news = useMemo(() => (pack ? pack.cards.filter(c => !isMarket(c)).sort(rank) : []), [pack])
  const inside = useMemo(() => (pack ? breakdown(pack.cards) : null), [pack])
  const [section, setSection] = useState<Category | 'all'>('all')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  if (!deck || !pack || !inside) return null
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const [lead, ...restKey] = news.filter(isKey)
  const others = news.filter(c => !isKey(c))
  const present = SECTIONS.filter(s => others.some(c => categoryOf(c) === s))
  const shown = section === 'all' ? others : others.filter(c => categoryOf(c) === section)
  const readN = news.filter(c => seen[c.id]).length
  const earlier = editions.filter(x => x < deck.date).slice(0, 6)

  // the card pack: how much is left, and where opening it starts
  const n = pack.cards.length
  const unseen = pack.cards.filter(c => !seen[c.id])
  const read = n - unseen.length
  const known = packIds[pack.date]
  const added = known && read > 0 ? unseen.filter(c => !known.includes(c.id)) : []
  const go = (p: Pack, o?: OpenOpts) => { notePack(pack.date, pack.cards.map(c => c.id)); onOpen(p, o) }
  let deckTitle: string, primary: { label: string; run: () => void }
  if (added.length) {
    deckTitle = `새 카드 ${added.length}장 도착`
    primary = { label: `${added.length}장 열기`, run: () => go(subPack(pack, added, `추가된 카드 ${added.length}장`), { resume: true }) }
  } else if (read === 0) {
    deckTitle = '오늘의 팩이 도착했어요'
    primary = { label: '팩 개봉하기', run: () => go(pack) }
  } else if (unseen.length) {
    deckTitle = `${unseen.length}장 남았어요`
    primary = { label: '이어서 넘기기', run: () => go(subPack(pack, unseen, pack.label), { resume: true }) }
  } else {
    deckTitle = '오늘 팩을 다 넘겼어요'
    primary = { label: '다시 넘기기', run: () => go(pack) }
  }

  const isOpen = (c: NewsCard) => open[c.id] ?? false
  const toggle = (c: NewsCard) => {
    const next = !isOpen(c)
    setOpen(o => ({ ...o, [c.id]: next }))
    if (next) markSeen(c.id)
  }

  return (
    <motion.div className="bx" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
      {/* ---------------------------------------------------------------- the day, in numbers */}
      <motion.header className="bx-hero" variants={rise}>
        <p className="bx-hero__date">{d.getMonth() + 1}월 {d.getDate()}일 {WEEKDAY[d.getDay()]}</p>
        <h1 className="bx-hero__title">오늘의 브리핑</h1>
        <ul className="bx-stats">
          <li><Newspaper size={15} aria-hidden="true" /><b className="mono">{news.length}</b>건 <span>{papers.join(' · ') || deck.editionNote}</span></li>
          <li data-tier="R"><Zap size={15} aria-hidden="true" />핵심 <b className="mono">{news.filter(isKey).length}</b></li>
          <li><button type="button" onClick={() => onTab('globe')}><Globe2 size={15} aria-hidden="true" /><b className="mono">{inside.countries.length}</b>개국<ChevronRight size={13} aria-hidden="true" /></button></li>
        </ul>
        <div className="bx-secbar" aria-label="분야 비중">
          {inside.sectors.map(s => <i key={s.key} data-sec={s.key} style={{ flexGrow: s.n }} title={`${s.label} ${s.n}`} />)}
        </div>
        <p className="bx-read">읽은 기사 <b className="mono">{readN}</b> / {news.length}</p>
      </motion.header>

      {/* ---------------------------------------------------------------- the pack: the one lit object */}
      <motion.section className="bx-pack" aria-label="오늘의 팩" variants={rise}>
        <div className="bx-pack__box"><DeckBox pack={pack} read={read} added={added.length} onOpen={primary.run} /></div>
        <div className="bx-pack__text">
          <p className="bx-eyebrow">카드 <b className="mono">{n}</b>장 · R <b className="mono">{pack.counts.R}</b> · A <b className="mono">{pack.counts.A}</b></p>
          <h2 className="bx-pack__title" aria-live="polite">{deckTitle}</h2>
          {/* two ways in, always: the whole pack from the first card, or only what arrived since */}
          <div className="bx-pack__actions">
            <motion.button type="button" className="cta bx-pack__cta" onClick={() => go(pack)} whileTap={{ scale: 0.95 }} transition={SPRING}>
              <span className="cta__sheen" aria-hidden="true" />
              <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />처음부터 새로 열기
            </motion.button>
            <motion.button type="button" className="bx-pack__new" disabled={!added.length} whileTap={{ scale: 0.95 }} transition={SPRING}
              onClick={() => go(subPack(pack, added, `추가된 카드 ${added.length}장`), { resume: true })}>
              <Sparkles size={16} strokeWidth={2.2} aria-hidden="true" />새로 추가된 카드만 열기{added.length ? <b className="mono">{added.length}</b> : null}
            </motion.button>
          </div>
        </div>
      </motion.section>

      <Markets date={deck.date} live={!latestDate || latestDate === deck.date} cards={pack.cards} onPick={setOpenCard} />

      {/* ---------------------------------------------------------------- what matters most */}
      {lead && (
        <motion.section className="bx-sec" aria-labelledby="bx-key" variants={rise}>
          <SecHead id="bx-key" title="핵심 뉴스" n={news.filter(isKey).length} note="관심요구도 R · A" />
          <LeadStory card={lead} read={!!seen[lead.id]} open={isOpen(lead)} onToggle={() => toggle(lead)} onCard={() => setOpenCard(lead)} />
          {restKey.length > 0 && (
            <div className="bx-keys">
              {restKey.map(c => <KeyStory key={c.id} card={c} read={!!seen[c.id]} open={isOpen(c)} onToggle={() => toggle(c)} onCard={() => setOpenCard(c)} />)}
            </div>
          )}
        </motion.section>
      )}

      {/* ---------------------------------------------------------------- everything else, by section */}
      {others.length > 0 && (
        <motion.section className="bx-sec" aria-labelledby="bx-all" variants={rise}>
          <SecHead id="bx-all" title="분야별 뉴스" n={others.length} />
          <div className="bx-chips" role="group" aria-label="분야">
            <button type="button" aria-pressed={section === 'all'} onClick={() => setSection('all')}>전체<span className="mono">{others.length}</span></button>
            {present.map(s => (
              <button key={s} type="button" data-sec={s} aria-pressed={section === s} onClick={() => setSection(s)}>
                <i aria-hidden="true" />{CATEGORY_LABEL[s]}<span className="mono">{others.filter(c => categoryOf(c) === s).length}</span>
              </button>
            ))}
          </div>
          <ul className="bx-rows">
            {shown.map(c => <li key={c.id}><RowStory card={c} read={!!seen[c.id]} open={isOpen(c)} onToggle={() => toggle(c)} onCard={() => setOpenCard(c)} /></li>)}
          </ul>
        </motion.section>
      )}

      <footer className="bx-foot">
        {earlier.length > 0 && (
          <p className="bx-foot__past">지난 브리핑 {earlier.map(x => { const [, m, dd] = x.split('-'); return <a key={x} href={`/?d=${x}`}>{Number(m)}.{Number(dd)}</a> })}</p>
        )}
        <p>출처 {papers.length ? papers.join(' · ') : deck.editionNote}. 요약은 각 신문 지면을 바탕으로 정리했습니다.</p>
      </footer>
    </motion.div>
  )
}

const rise: Variants = { h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0, transition: { duration: 0.36, ease: [0.16, 1, 0.3, 1] } } }

function SecHead({ id, title, n, note }: { id: string; title: string; n: number; note?: string }) {
  return (
    <header className="bx-sechead">
      <h2 id={id}>{title}<span className="mono">{n}</span></h2>
      {note && <p>{note}</p>}
    </header>
  )
}

/* ------------------------------------------------------------------ story parts */
type StoryProps = { card: NewsCard; read: boolean; open: boolean; onToggle: () => void; onCard: () => void }

function Meta({ card, read }: { card: NewsCard; read: boolean }) {
  const t = tierOf(card)
  const sec = categoryOf(card)
  return (
    <span className="bx-meta">
      <span className="bx-tier" data-tier={t}><b>{t}</b>{TIER_LABEL[t]}</span>
      <span className="bx-meta__sec" data-sec={sec}>{CATEGORY_LABEL[sec]}</span>
      {card.country && <span className="bx-meta__where"><img src={flagUrl(card.country.code)} alt="" width={16} height={12} loading="lazy" />{card.country.name}</span>}
      {read && <span className="bx-meta__read">읽음</span>}
    </span>
  )
}

/** The points, how the papers differ, and each paper's take: what a reader needs, opened in place. */
function Detail({ card, onCard, points = true }: { card: NewsCard; onCard: () => void; points?: boolean }) {
  return (
    <motion.div className="bx-detail" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
      {points && card.bullets.length > 0 && <ul className="bx-points">{card.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}
      {card.numberClash && <p className="bx-clash"><b>보도 차이</b>{card.numberClash}</p>}
      {card.perspectives.length > 0 && (
        <ul className="bx-views">
          {card.perspectives.slice(0, 3).map((p, k) => (
            <li key={k} data-stance={p.stance}><span className="bx-views__who">{outletShort(p.outlet)}<em>{p.label}</em></span><span>{p.take}</span></li>
          ))}
        </ul>
      )}
      <button type="button" className="bx-more" onClick={onCard}>카드로 보기 · 사실 확인<ChevronRight size={15} aria-hidden="true" /></button>
    </motion.div>
  )
}

function Toggle({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" className="bx-toggle" aria-expanded={open} onClick={onToggle}>
      {open ? '접기' : label}<ChevronDown size={16} aria-hidden="true" />
    </button>
  )
}

function LeadStory({ card, read, open, onToggle, onCard }: StoryProps) {
  return (
    <article className="bx-lead" data-tier={tierOf(card)}>
      <span className="bx-edge" aria-hidden="true" />
      <button type="button" className="bx-lead__art" onClick={onCard} aria-label={`${card.title} 카드로 보기`}>
        <StoryArt card={card} aspect={16 / 9} span={110} live />
        <span className="bx-lead__fig">
          <b>{card.figure}</b>
          <small>{card.figureLabel}</small>
        </span>
        <span className="bx-lead__place">{card.location.name}</span>
      </button>
      <div className="bx-lead__body">
        <Meta card={card} read={read} />
        <h3 className="bx-lead__title">{card.title}</h3>
        <p className="bx-lead__hook">{card.hook}</p>
        {card.bullets.length > 0 && <ul className="bx-points">{card.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}
        <p className="bx-outlets">{outletsOf(card).join(' · ')}</p>
        <AnimatePresence initial={false}>{open && <Detail key="d" card={card} onCard={onCard} points={false} />}</AnimatePresence>
        <Toggle open={open} onToggle={onToggle} label="신문별 시각 보기" />
      </div>
    </article>
  )
}

function KeyStory({ card, read, open, onToggle, onCard }: StoryProps) {
  return (
    <article className="bx-key" data-tier={tierOf(card)} data-open={open || undefined}>
      <span className="bx-edge" aria-hidden="true" />
      <button type="button" className="bx-key__head" onClick={onToggle} aria-expanded={open}>
        <StoryArt card={card} aspect={16 / 7} span={90} />
        <span className="bx-key__fig mono">{card.figure}</span>
        <span className="bx-key__body">
          <Meta card={card} read={read} />
          <span className="bx-key__title">{card.title}</span>
          <span className="bx-key__hook">{card.hook}</span>
          <span className="bx-key__label">{card.figureLabel}</span>
        </span>
        <ChevronDown className="bx-chev" size={18} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>{open && <div className="bx-key__more"><Detail key="d" card={card} onCard={onCard} /></div>}</AnimatePresence>
    </article>
  )
}

function RowStory({ card, read, open, onToggle, onCard }: StoryProps) {
  const sec = categoryOf(card)
  return (
    <article className="bx-row" data-tier={tierOf(card)} data-sec={sec} data-open={open || undefined} data-read={read || undefined}>
      <button type="button" className="bx-row__head" onClick={onToggle} aria-expanded={open}>
        <StoryArt card={card} aspect={1} span={70} />
        <span className="bx-row__body">
          <Meta card={card} read={read} />
          <span className="bx-row__title">{card.title}</span>
          <span className="bx-row__hook">{card.hook}</span>
          {card.figure && <span className="bx-row__fig"><b className="mono">{card.figure}</b>{card.figureLabel}</span>}
        </span>
        <ChevronDown className="bx-chev" size={18} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>{open && <div className="bx-row__more"><Detail key="d" card={card} onCard={onCard} /></div>}</AnimatePresence>
    </article>
  )
}

/** Where it happened: the night map, centred on the story's place, tinted by its tier. A photo takes the frame when the deck has one. */
function StoryArt({ card, aspect, span, live }: { card: NewsCard; aspect: number; span: number; live?: boolean }) {
  if (card.thumbnail) return <span className="bx-art" data-art="photo" aria-hidden="true"><img src={card.thumbnail} alt="" loading="lazy" decoding="async" /></span>
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
  const { lat, lng } = card.location
  const fx = (lng + 180) / 360, fy = (90 - lat) / 180
  const mw = 360 / span, mh = mw / 2, h = 1 / aspect           // in frame widths; the map is 2:1
  const px = clamp01((fx * mw - 0.5) / (mw - 1))
  const py = mh > h ? clamp01((fy * mh - h / 2) / (mh - h)) : 0.5
  const pinX = (fx * mw - px * (mw - 1)) * 100
  const pinY = mh > h ? ((fy * mh - py * (mh - h)) / h) * 100 : fy * 100
  return (
    <span className="bx-art" data-art="map" aria-hidden="true"
      style={{ backgroundSize: `${(mw * 100).toFixed(0)}% auto`, backgroundPosition: `${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%` }}>
      <i className="bx-pin" data-live={live || undefined} style={{ left: `${pinX.toFixed(1)}%`, top: `${pinY.toFixed(1)}%` }} />
    </span>
  )
}

/* ------------------------------------------------------------------ markets at a glance */
function Markets({ date, live, cards, onPick }: { date: string; live: boolean; cards: NewsCard[]; onPick: (c: NewsCard) => void }) {
  return (
    <motion.section className="bx-mk" aria-label={live ? '시장 지표, 실시간' : `시장 지표, ${date} 종가`} variants={rise}>
      {BOARDS.map(b => <MarketCells key={b.key} board={b} date={date} live={live} card={cards.find(c => c.market === b.key)} onPick={onPick} />)}
    </motion.section>
  )
}

function MarketCells({ board: b, date, live, card, onPick }: { board: (typeof BOARDS)[number]; date: string; live: boolean; card?: NewsCard; onPick: (c: NewsCard) => void }) {
  const data = useBoard(b.key, date, live)
  return (
    <>
      {b.tickers.filter(t => GLANCE.includes(t.sym)).map(t => {
        const q = data?.items.find(i => i.sym === t.sym)
        if (q?.price == null) return null
        const c = change(q.price, q.prev)
        return (
          <button key={t.sym} type="button" className="bx-mk__cell" data-dir={c?.dir} onClick={() => card && onPick(card)}>
            <span className="bx-mk__name">{t.name}</span>
            <span className="bx-mk__price mono">{fmt(q.price, t.digits)}</span>
            <span className="bx-mk__pct mono">
              {c?.dir === 'up' && <ArrowUpRight size={13} aria-hidden="true" />}
              {c?.dir === 'down' && <ArrowDownRight size={13} aria-hidden="true" />}
              {c ? `${signed(c.pct, 2)}%` : '-'}
            </span>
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
