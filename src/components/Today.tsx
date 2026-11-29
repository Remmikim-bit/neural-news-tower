import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight, Globe2, Newspaper, RotateCcw, Sparkles, Zap } from 'lucide-react'
import type { Category, NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, TIER_RANK, breakdown, categoryOf, countTiers, isMarket, outletShort, outletViews, outletsOf, packOf, scoreOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { flagUrl } from '../lib/device'
import '../home.css'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const SECTIONS: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

function subPack(pack: Pack, cards: NewsCard[], label: string, key = String(cards.length)): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${key}`, label, cards, counts, shine: shineOf(counts) }
}
/** Cards deal low tier → high tier, so the best card of a pack comes last. */
const reveal = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(a)] - TIER_RANK[tierOf(b)] || scoreOf(a) - scoreOf(b)
const rank = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)] || scoreOf(b) - scoreOf(a)
const isKey = (c: NewsCard) => { const t = tierOf(c); return t === 'R' || t === 'A' }

/** Home is the day's briefing. Information comes first in the order of the page (what matters most, its point,
 *  its number, where it happened), dressed in the same black stock and 관심요구도 marks as the cards. */
export function Today({ onOpen, onTab }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, markSeen, setOpenCard, packIds, notePack } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const news = useMemo(() => (pack ? pack.cards.filter(c => !isMarket(c)).sort(rank) : []), [pack])
  const inside = useMemo(() => (pack ? breakdown(pack.cards) : null), [pack])
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  if (!deck || !pack || !inside) return null
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const keys = news.filter(isKey)
  const present = SECTIONS.filter(s => news.some(c => categoryOf(c) === s))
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
    deckTitle = `새 카드가 ${added.length}장 왔어요`
    primary = { label: '새 카드 보기', run: () => go(subPack(pack, added, `새 카드 ${added.length}장`), { resume: true }) }
  } else if (read === 0) {
    deckTitle = '오늘 팩이 왔어요'
    primary = { label: '팩 열기', run: () => go(pack) }
  } else if (unseen.length) {
    deckTitle = `${unseen.length}장 남았어요`
    primary = { label: '이어서 보기', run: () => go(subPack(pack, unseen, pack.label), { resume: true }) }
  } else {
    deckTitle = '오늘 팩을 다 넘겼어요'
    primary = { label: '처음부터 보기', run: () => go(pack) }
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
        <p className="bx-read">{news.length}건 중 <b className="mono">{readN}</b>건 읽었어요</p>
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
              <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />처음부터 보기
            </motion.button>
            <motion.button type="button" className="bx-pack__new" disabled={!added.length} whileTap={{ scale: 0.95 }} transition={SPRING}
              onClick={() => go(subPack(pack, added, `새 카드 ${added.length}장`), { resume: true })}>
              <Sparkles size={16} strokeWidth={2.2} aria-hidden="true" />새 카드만 보기{added.length ? <b className="mono">{added.length}</b> : null}
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* ---------------------------------------------------------------- what matters most, side by side */}
      {keys.length > 0 && (
        <motion.section className="bx-sec" aria-labelledby="bx-key" variants={rise}>
          <SecHead id="bx-key" title="핵심 뉴스" n={keys.length} note="옆으로 넘겨 보세요" />
          <KeyCarousel cards={keys} seen={seen} isOpen={isOpen} onToggle={toggle} onCard={setOpenCard} />
        </motion.section>
      )}

      {/* ---------------------------------------------------------------- one pack per section, dealt like the day's pack */}
      {present.length > 0 && (
        <motion.section className="bx-sec" aria-labelledby="bx-packs" variants={rise}>
          <SecHead id="bx-packs" title="분야별 카드팩" n={present.length} note="팩을 열면 카드를 넘겨 볼 수 있어요" />
          <div className="bx-spacks">
            {present.map(sec => {
              const cards = news.filter(c => categoryOf(c) === sec).sort(reveal)
              const left = cards.filter(c => !seen[c.id])
              const label = `${CATEGORY_LABEL[sec]} 팩`
              const open = () => left.length && left.length < cards.length
                ? go(subPack(pack, left, label, `sec-${sec}-left`), { resume: true })
                : go(subPack(pack, cards, label, `sec-${sec}`))
              return <SecPack key={sec} sec={sec} cards={cards} read={cards.length - left.length} onOpen={open} />
            })}
          </div>
        </motion.section>
      )}

      <footer className="bx-foot">
        {earlier.length > 0 && (
          <p className="bx-foot__past">지난 브리핑 {earlier.map(x => { const [, m, dd] = x.split('-'); return <a key={x} href={`/?d=${x}`}>{Number(m)}.{Number(dd)}</a> })}</p>
        )}
        <p>출처 {papers.length ? papers.join(' · ') : deck.editionNote}. 요약은 각 신문 지면을 바탕으로 정리했어요.</p>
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

/** 언론사별 시각: each paper's take with the facts it reported, opened in place. */
function Detail({ card, onCard }: { card: NewsCard; onCard: () => void }) {
  return (
    <motion.div className="bx-detail" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
      {card.numberClash && <p className="bx-clash"><b>언론사마다 숫자가 달라요</b>{card.numberClash}</p>}
      <ul className="bx-views">
        {outletViews(card).map(v => (
          <li key={v.outlet} data-stance={v.view?.stance}>
            <span className="bx-views__who">{v.outlet}{v.view && <em>{v.view.label}</em>}</span>
            {v.view && <span>{v.view.take}</span>}
            {v.facts.length > 0 && <ul className="bx-views__facts">{v.facts.map((f, k) => <li key={k}>{f.text}</li>)}</ul>}
          </li>
        ))}
      </ul>
      <button type="button" className="bx-more" onClick={onCard}>카드로 보기<ChevronRight size={15} aria-hidden="true" /></button>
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

/** 핵심 뉴스 as one row you swipe sideways. Native scroll-snap does the moving, so it stays smooth on phones. */
function KeyCarousel({ cards, seen, isOpen, onToggle, onCard }: { cards: NewsCard[]; seen: Record<string, unknown>; isOpen: (c: NewsCard) => boolean; onToggle: (c: NewsCard) => void; onCard: (c: NewsCard) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const first = el.firstElementChild as HTMLElement | null
        if (!first) return
        const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
        setAt(Math.min(cards.length - 1, Math.max(0, Math.round(el.scrollLeft / step))))
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', onScroll) }
  }, [cards.length])
  const goTo = (k: number) => {
    const el = track.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return
    const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
    el.scrollTo({ left: k * step, behavior: 'smooth' })
  }
  return (
    <div className="bx-carousel">
      <div className="bx-track" ref={track} role="list" aria-label="핵심 뉴스">
        {cards.map((c, k) => (
          <div key={c.id} role="listitem" className="bx-slide">
            <KeySlide card={c} read={!!seen[c.id]} open={isOpen(c)} onToggle={() => onToggle(c)} onCard={() => onCard(c)} live={k === at} />
          </div>
        ))}
      </div>
      {cards.length > 1 && (
        <div className="bx-carousel__nav">
          <button type="button" className="bx-carousel__arrow" onClick={() => goTo(at - 1)} disabled={at === 0} aria-label="이전 뉴스 보기"><ChevronLeft size={18} /></button>
          <span className="bx-dots" aria-hidden="true">{cards.map((c, k) => <i key={c.id} data-on={k === at || undefined} data-tier={tierOf(c)} />)}</span>
          <span className="bx-carousel__count mono" aria-live="polite">{at + 1}/{cards.length}</span>
          <button type="button" className="bx-carousel__arrow" onClick={() => goTo(at + 1)} disabled={at === cards.length - 1} aria-label="다음 뉴스 보기"><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  )
}

function KeySlide({ card, read, open, onToggle, onCard, live }: StoryProps & { live: boolean }) {
  return (
    <article className="bx-lead" data-tier={tierOf(card)} data-open={open || undefined}>
      <span className="bx-edge" aria-hidden="true" />
      <button type="button" className="bx-lead__art" onClick={onCard} aria-label={`${card.title} 카드로 보기`}>
        <StoryArt card={card} aspect={16 / 9} span={110} live={live} />
        {card.figure && (
          <span className="bx-lead__fig">
            <b>{card.figure}</b>
            <small>{card.figureLabel}</small>
          </span>
        )}
        <span className="bx-lead__place">{card.location.name}</span>
      </button>
      <div className="bx-lead__body">
        <Meta card={card} read={read} />
        <h3 className="bx-lead__title">{card.title}</h3>
        <p className="bx-lead__hook">{card.hook}</p>
        {card.bullets.length > 0 && <ul className="bx-points">{card.bullets.slice(0, 3).map((b, k) => <li key={k}>{b}</li>)}</ul>}
        <p className="bx-outlets">{outletsOf(card).join(' · ')}</p>
        <AnimatePresence initial={false}>{open && <Detail key="d" card={card} onCard={onCard} />}</AnimatePresence>
        <Toggle open={open} onToggle={onToggle} label="언론사별 시각 보기" />
      </div>
    </article>
  )
}

/** A section's pack: the same black stock as the day's pack, lit in the section's colour. Static, so several of them cost nothing to scroll. */
function SecPack({ sec, cards, read, onOpen }: { sec: Category; cards: NewsCard[]; read: number; onOpen: () => void }) {
  const n = cards.length
  const counts = countTiers(cards)
  const top = [...cards].sort(rank)[0]
  const done = read >= n
  return (
    <motion.button type="button" className="bx-spack" data-sec={sec} data-shine={shineOf(counts)} data-done={done || undefined} onClick={onOpen}
      whileTap={{ scale: 0.97 }} transition={SPRING} aria-label={`${CATEGORY_LABEL[sec]} 팩 ${n}장 열기. ${top.title}`}>
      <span className="bx-spack__stack" aria-hidden="true"><i /><i /></span>
      <span className="bx-spack__face">
        <span className="bx-spack__glow" aria-hidden="true" />
        <span className="bx-spack__top">
          <span className="bx-spack__name"><i aria-hidden="true" />{CATEGORY_LABEL[sec]}</span>
          {(counts.R > 0 || counts.A > 0) && (
            <span className="bx-spack__tiers">
              {counts.R > 0 && <span className="bx-tier" data-tier="R"><b>R</b>{counts.R}</span>}
              {counts.A > 0 && <span className="bx-tier" data-tier="A"><b>A</b>{counts.A}</span>}
            </span>
          )}
        </span>
        <span className="bx-spack__count"><b className="mono">{n}</b>장</span>
        <span className="bx-spack__teaser">{top.title}</span>
        <span className="bx-spack__state">{done ? '다 봤어요' : read ? `${n - read}장 남았어요` : '팩 열기'}<ChevronRight size={14} aria-hidden="true" /></span>
        <span className="bx-spack__progress" aria-hidden="true"><i style={{ transform: `scaleX(${read / n})` }} /></span>
      </span>
    </motion.button>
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
            ? <motion.span className="refill" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}>+{added}장 새로 왔어요</motion.span>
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
