import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, type Variants } from 'framer-motion'
import { CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Play, RotateCcw, Sparkles } from 'lucide-react'
import type { Category, NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, TIER_RANK, categoryOf, countTiers, isMarket, outletShort, outletViews, outletsOf, packOf, scoreOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { flagUrl, useWide } from '../lib/device'
import { AccountPill } from './Account'
import { Desk } from './Desk'
import { Markets, Tally } from './Markets'
import { Logo } from './Logo'
import '../home.css'

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
export const SECTIONS: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']
const SPRING = { type: 'spring' as const, stiffness: 340, damping: 26 }

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

function subPack(pack: Pack, cards: NewsCard[], label: string, key = String(cards.length)): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${key}`, label, cards, counts, shine: shineOf(counts) }
}
/** Cards deal low tier → high tier, so the best card of a pack comes last. */
export const reveal = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(a)] - TIER_RANK[tierOf(b)] || scoreOf(a) - scoreOf(b)
export const rank = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)] || scoreOf(b) - scoreOf(a)
const isKey = (c: NewsCard) => { const t = tierOf(c); return t === 'R' || t === 'A' }

/** Home is the day's briefing. Information comes first in the order of the page (what matters most, its point,
 *  its number, where it happened), dressed in the same black stock and 관심요구도 marks as the cards. */
/** "방금", "12분 전", "3시간 전" */
function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000))
  return m < 2 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`
}

export function Today({ onOpen, onTab }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab?: (t: Tab) => void }) {
  const { deck, seen, markSeen, setOpenCard, packIds, notePack } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const news = useMemo(() => (pack ? pack.cards.filter(c => !isMarket(c)).sort(rank) : []), [pack])
  const wide = useWide()
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  if (!deck || !pack) return null
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const keys = news.filter(isKey)
  const present = SECTIONS.filter(s => news.some(c => categoryOf(c) === s))
  const earlier = editions.filter(x => x < deck.date).slice(0, 6)

  // the card pack: how much is left, and where opening it starts
  const n = pack.cards.length
  const unseen = pack.cards.filter(c => !seen[c.id])
  const read = n - unseen.length
  const known = packIds[pack.date]
  const added = known && read > 0 ? unseen.filter(c => !known.includes(c.id)) : []
  const go = (p: Pack, o?: OpenOpts) => { notePack(pack.date, pack.cards.map(c => c.id)); onOpen(p, o) }
  // one button that always says what happens next; starting over is a quiet link once there is something to start over
  const done = unseen.length === 0
  let deckTitle: string, primary: { label: string; icon: React.ReactNode; run: () => void }
  if (added.length) {
    deckTitle = `${unseen.length}장 남았어요`     // the strip at the top already says what came
    primary = { label: `새 카드 ${added.length}장 보기`, icon: <Sparkles size={16} strokeWidth={2.2} aria-hidden="true" />, run: () => go(subPack(pack, added, `새 카드 ${added.length}장`), { resume: true }) }
  } else if (read === 0) {
    deckTitle = '오늘 팩이 왔어요'
    primary = { label: `카드 ${n}장 넘겨 보기`, icon: <Play size={16} strokeWidth={2.2} aria-hidden="true" />, run: () => go(pack) }
  } else if (!done) {
    deckTitle = `${unseen.length}장 남았어요`
    primary = { label: '이어서 보기', icon: <Play size={16} strokeWidth={2.2} aria-hidden="true" />, run: () => go(subPack(pack, unseen, pack.label), { resume: true }) }
  } else {
    deckTitle = '오늘 팩을 다 봤어요'
    primary = { label: '처음부터 다시 보기', icon: <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />, run: () => go(pack) }
  }
  const again = read > 0 && !done
  // what arrived since the pack was last opened, said once at the very top
  const arrival = added.length > 0 && (
    <motion.button type="button" className="arrival" onClick={primary.run} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
      <span className="arrival__tag">새로 왔어요</span>
      <span className="arrival__what">
        <b>{[...new Set(added.flatMap(outletsOf))].join(', ')}에서 카드 {added.length}장</b>
        {countTiers(added).R > 0 && <span className="bx-tier" data-tier="R"><b>R</b>{countTiers(added).R}장</span>}
      </span>
      {deck.generatedAt && <time className="arrival__when" dateTime={deck.generatedAt}>{ago(deck.generatedAt)}</time>}
      <ChevronRight size={18} aria-hidden="true" />
    </motion.button>
  )
  const lede = <>
          {papers.length ? `${papers.join(' · ')} 지면에서` : '오늘 해외 신문에서'} 뉴스 <b className="mono">{news.length}</b>건을 골랐어요.
          {keys.length > 0 && <> 그중 <b className="mono" data-tier="R">{keys.length}</b>건은 꼭 볼 만해요.</>}
  </>
  const sub = <><Tally counts={pack.counts} />{read > 0 && <span className="bx-pack__read"><b className="mono">{read}</b>장 봤어요</span>}</>
  const foot = (
      <footer className="bx-foot">
        {earlier.length > 0 && (
          <p className="bx-foot__past">지난 브리핑 {earlier.map(x => { const [, m, dd] = x.split('-'); return <a key={x} href={`/?d=${x}`}>{Number(m)}.{Number(dd)}</a> })}</p>
        )}
        <p>출처 {papers.length ? papers.join(' · ') : deck.editionNote}. 요약은 각 신문 지면을 바탕으로 정리했어요.</p>
      </footer>
  )
  if (wide) return <Desk date={deck.date} pack={pack} keys={keys} read={read} added={added.length} done={done} lede={lede} title={deckTitle} sub={sub} again={again} foot={foot}
    primary={primary} onAgain={() => go(pack)} onOpen={(p, o) => go(p, o)} arrival={arrival} markets={<Markets date={deck.date} />} />

  return (
    <motion.div className="bx" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
      {/* ---------------------------------------------------------------- what today is, in one sentence */}
      {arrival}
      <motion.header className="bx-hero" variants={rise}>
        <div className="bx-hero__row">
        <Logo size={26} />
        <p className="bx-hero__date">{d.getMonth() + 1}월 {d.getDate()}일 {WEEKDAY[d.getDay()]}</p>
        <AccountPill onOpen={() => onTab?.('vault')} />
        </div>
        <h1 className="bx-hero__title">오늘의 브리핑</h1>
        <p className="bx-hero__lede">
          {lede}
        </p>
      </motion.header>

      {/* ---------------------------------------------------------------- the one thing to do: open the pack */}
      <motion.section className="bx-pack" aria-label="오늘 팩" data-done={done || undefined} variants={rise}>
        <div className="bx-pack__box"><DeckBox pack={pack} read={read} added={added.length} onOpen={primary.run} /></div>
        <div className="bx-pack__text">
          <h2 className="bx-pack__title" aria-live="polite">{done && <CheckCircle2 size={20} aria-hidden="true" />}{deckTitle}</h2>
          <p className="bx-pack__sub">{sub}</p>
          <div className="bx-pack__actions">
            <motion.button type="button" className="cta bx-pack__cta" onClick={primary.run} whileTap={{ scale: 0.95 }} transition={SPRING}>
              <span className="cta__sheen" aria-hidden="true" />
              {primary.icon}{primary.label}
            </motion.button>
            {again && <button type="button" className="bx-pack__again-link" onClick={() => go(pack)}><RotateCcw size={14} aria-hidden="true" />처음부터 다시 보기</button>}
          </div>
        </div>
      </motion.section>

      {/* ---------------------------------------------------------------- what matters most, side by side */}
      {keys.length > 0 && (
        <motion.section className="bx-sec" aria-labelledby="bx-key" variants={rise}>
          <SecHead id="bx-key" title="핵심 뉴스" n={keys.length} note="R은 극도로, A는 매우 중요" />
          <KeyCarousel cards={keys} seen={seen} onRead={markSeen} onCard={setOpenCard} />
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

      <Markets date={deck.date} />
      {foot}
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
export function Meta({ card, read }: { card: NewsCard; read: boolean }) {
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
      <ul className="bx-points">{card.bullets.slice(0, 3).map((b, k) => <li key={k}>{b}</li>)}</ul>
      {card.numberClash && <p className="bx-clash"><b>언론사마다 숫자가 달라요</b>{card.numberClash}</p>}
      <ul className="bx-views">
        {outletViews(card).map(v => (
          <li key={v.outlet} data-stance={v.view?.stance}>
            <span className="bx-views__who">{v.outlet}{v.view && <em>{v.view.label}</em>}</span>
            {v.view && <span>{v.view.take}</span>}
            {v.facts.length > 0 && <ul className="bx-views__facts">{v.facts.map((f, k) => <li key={k}>{f.text || f.quote}</li>)}</ul>}
          </li>
        ))}
      </ul>
      <button type="button" className="bx-more" onClick={onCard}>카드로 보기<ChevronRight size={15} aria-hidden="true" /></button>
    </motion.div>
  )
}

function Toggle({ open, onToggle, title }: { open: boolean; onToggle: () => void; title: string }) {
  return (
    <button type="button" className="bx-toggle" aria-expanded={open} aria-label={`${title} ${open ? '접기' : '펼쳐 보기'}`} onClick={onToggle}>
      {open ? '접기' : '펼쳐 보기'}<ChevronDown size={16} aria-hidden="true" />
    </button>
  )
}

/** 핵심 뉴스 as one row you swipe sideways. Native scroll-snap does the moving, so it stays smooth on phones.
 *  The cards never grow: the one you open unfolds under the row, so every card keeps the same size. */
function KeyCarousel({ cards, seen, onRead, onCard }: { cards: NewsCard[]; seen: Record<string, unknown>; onRead: (id: string) => void; onCard: (c: NewsCard) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const opened = cards.find(c => c.id === openId)
  const show = (c: NewsCard | null) => { setOpenId(c?.id ?? null); if (c) onRead(c.id) }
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
  // one card on screen: swiping on turns the page that is unfolded; with several in view it stays with the one you opened
  useEffect(() => {
    const el = track.current, first = el?.firstElementChild as HTMLElement | null
    if (openId && el && first && el.clientWidth < first.offsetWidth * 1.5 && cards[at]) show(cards[at])
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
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
            <KeySlide card={c} read={!!seen[c.id]} open={c.id === openId} onToggle={() => show(c.id === openId ? null : c)} live={k === at} />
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
        {opened && <section key={opened.id} className="bx-fold" data-tier={tierOf(opened)} aria-label={opened.title}><h3 className="bx-fold__title">{opened.title}</h3><Detail card={opened} onCard={() => onCard(opened)} /></section>}
    </div>
  )
}

function KeySlide({ card, read, open, onToggle, live }: { card: NewsCard; read: boolean; open: boolean; onToggle: () => void; live: boolean }) {
  return (
    <article className="bx-lead" data-tier={tierOf(card)} data-open={open || undefined}>
      <span className="bx-edge" aria-hidden="true" />
      <button type="button" className="bx-lead__art" onClick={onToggle} tabIndex={-1} aria-hidden="true">
        <StoryArt card={card} aspect={5 / 2} span={110} live={live} />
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
        <div className="bx-lead__foot">
          <span className="bx-outlets">{outletsOf(card).join(' · ')}</span>
          <Toggle open={open} onToggle={onToggle} title={card.title} />
        </div>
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
export function StoryArt({ card, aspect, span, live }: { card: NewsCard; aspect: number; span: number; live?: boolean }) {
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

/** The pack's face: the card back you find inside, under a rainbow foil that keeps moving and follows the light. */
export const Prism = () => <span className="prism" aria-hidden="true"><i className="prism__wash" /><i className="prism__lines" /><i className="prism__spec" /></span>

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
        <Prism />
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
