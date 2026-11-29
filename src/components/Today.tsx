import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Category, NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_RANK, categoryOf, countTiers, isMarket, outletShort, outletsOf, packOf, scoreOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { BOARDS, change, fmt, signed, useBoard } from '../lib/market'
import { useStore } from '../store'
import '../home.css'

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
const SECTIONS: Category[] = ['economy', 'politics', 'world', 'security', 'tech', 'society']
/** The six numbers worth a glance; the rest live on the market cards. */
const GLANCE = ['^IXIC', '^GSPC', '^KS11', '^KQ11', '^N225', 'KRW=X']

type Tab = 'today' | 'globe' | 'vault' | 'friends'
export interface OpenOpts { resume?: boolean }

function subPack(pack: Pack, cards: NewsCard[], label: string): Pack {
  const counts = countTiers(cards)
  return { ...pack, id: `${pack.id}:${cards.length}`, label, cards, counts, shine: shineOf(counts) }
}
const rank = (a: NewsCard, b: NewsCard) => TIER_RANK[tierOf(b)] - TIER_RANK[tierOf(a)] || scoreOf(b) - scoreOf(a)
const isKey = (c: NewsCard) => { const t = tierOf(c); return t === 'R' || t === 'A' }

/** Home is a briefing: what happened today, readable without a tap. The R stories are open;
 *  every other story shows its headline, summary and key number, and opens in place. Cards and swiping are one row away. */
export function Today({ onOpen }: { onOpen: (p: Pack, o?: OpenOpts) => void; onTab: (t: Tab) => void }) {
  const { deck, seen, markSeen, setOpenCard, packIds, notePack, latestDate } = useStore()
  const pack = useMemo(() => (deck ? packOf(deck) : null), [deck])
  const news = useMemo(() => (pack ? pack.cards.filter(c => !isMarket(c)).sort(rank) : []), [pack])
  const [section, setSection] = useState<Category | 'all'>('all')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [editions, setEditions] = useState<string[]>([])

  useEffect(() => {
    fetch('/decks/index.json').then(r => (r.ok ? r.json() : { dates: [] })).then((i: { dates?: string[] }) => setEditions(i.dates ?? [])).catch(() => {})
  }, [])

  if (!deck || !pack) return null
  const d = new Date(`${deck.date}T00:00:00+09:00`)
  const papers = [...new Set((deck as { sources?: { outlet: string }[] }).sources?.map(s => outletShort(s.outlet)) ?? [])]
  const key = news.filter(isKey)
  const others = news.filter(c => !isKey(c))
  const present = SECTIONS.filter(s => others.some(c => categoryOf(c) === s))
  const shown = section === 'all' ? others : others.filter(c => categoryOf(c) === section)
  const readN = news.filter(c => seen[c.id]).length
  const earlier = editions.filter(x => x < deck.date).slice(0, 6)

  // the card pack: how much is left, and where opening it starts
  const n = pack.cards.length
  const unseen = pack.cards.filter(c => !seen[c.id])
  const known = packIds[pack.date]
  const added = known && unseen.length < n ? unseen.filter(c => !known.includes(c.id)) : []
  const go = (p: Pack, o?: OpenOpts) => { notePack(pack.date, pack.cards.map(c => c.id)); onOpen(p, o) }
  const deckRow = added.length
    ? { label: `새 카드 ${added.length}장 넘겨보기`, run: () => go(subPack(pack, added, `추가된 카드 ${added.length}장`), { resume: true }) }
    : unseen.length && unseen.length < n
      ? { label: `남은 카드 ${unseen.length}장 이어서 넘기기`, run: () => go(subPack(pack, unseen, pack.label), { resume: true }) }
      : { label: `카드 ${n}장으로 넘겨보기`, run: () => go(pack) }

  // the top-tier stories (R, at most two a day) start open; reading one in place counts as read
  const isOpen = (c: NewsCard) => open[c.id] ?? tierOf(c) === 'R'
  const toggle = (c: NewsCard) => {
    const next = !isOpen(c)
    setOpen(o => ({ ...o, [c.id]: next }))
    if (next) markSeen(c.id)
  }

  return (
    <div className="br">
      <header className="br-head">
        <h1 className="br-head__title">{d.getMonth() + 1}월 {d.getDate()}일 ({WEEKDAY[d.getDay()]}) 해외 신문 브리핑</h1>
        <p className="br-head__meta">
          {papers.length ? papers.join(' · ') : deck.editionNote} 지면 <b>{news.length}</b>건 · 핵심 <b>{key.length}</b>건 · 읽음 <b>{readN}</b>/{news.length}
        </p>
      </header>

      <button type="button" className="br-deck" onClick={deckRow.run}>
        <span className="br-deck__bar" aria-hidden="true"><i style={{ transform: `scaleX(${(n - unseen.length) / n})` }} /></span>
        <span className="br-deck__label">{deckRow.label}</span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>

      <Markets date={deck.date} live={!latestDate || latestDate === deck.date} cards={pack.cards} onPick={setOpenCard} />

      {key.length > 0 && (
        <section className="br-sec" aria-labelledby="br-key">
          <h2 id="br-key" className="br-sec__title">핵심 뉴스 <span>{key.length}</span></h2>
          <ol className="br-list">
            {key.map(c => <li key={c.id}><Story card={c} open={isOpen(c)} read={!!seen[c.id]} onToggle={() => toggle(c)} onCard={() => setOpenCard(c)} /></li>)}
          </ol>
        </section>
      )}

      {others.length > 0 && (
        <section className="br-sec" aria-labelledby="br-all">
          <h2 id="br-all" className="br-sec__title">그 밖의 뉴스 <span>{others.length}</span></h2>
          <div className="br-filter" role="group" aria-label="분야">
            <button type="button" aria-pressed={section === 'all'} onClick={() => setSection('all')}>전체 {others.length}</button>
            {present.map(s => (
              <button key={s} type="button" data-sec={s} aria-pressed={section === s} onClick={() => setSection(s)}>
                {CATEGORY_LABEL[s]} {others.filter(c => categoryOf(c) === s).length}
              </button>
            ))}
          </div>
          <ol className="br-list br-list--compact">
            {shown.map(c => <li key={c.id}><Story card={c} open={isOpen(c)} read={!!seen[c.id]} onToggle={() => toggle(c)} onCard={() => setOpenCard(c)} /></li>)}
          </ol>
        </section>
      )}

      <footer className="br-foot">
        {earlier.length > 0 && (
          <p className="br-foot__past">지난 브리핑 {earlier.map(x => { const [, m, dd] = x.split('-'); return <a key={x} href={`/?d=${x}`}>{Number(m)}/{Number(dd)}</a> })}</p>
        )}
        <p>출처 {papers.length ? papers.join(' · ') : deck.editionNote}. 요약은 각 신문 지면을 바탕으로 정리했습니다.</p>
      </footer>
    </div>
  )
}

/* ------------------------------------------------------------------ one story */
function Story({ card, open, read, onToggle, onCard }: { card: NewsCard; open: boolean; read: boolean; onToggle: () => void; onCard: () => void }) {
  const t = tierOf(card)
  const sec = categoryOf(card)
  const outs = outletsOf(card)
  const body = `br-body-${card.id}`
  return (
    <article className="st" data-tier={t} data-open={open || undefined} data-read={read || undefined}>
      <button type="button" className="st__head" aria-expanded={open} aria-controls={body} onClick={onToggle}>
        <span className="st__meta">
          {(t === 'R' || t === 'A') && <b className="st__tier">{t === 'R' ? '최우선' : '중요'}</b>}
          <span className="st__sec" data-sec={sec}>{CATEGORY_LABEL[sec]}</span>
          {card.country && <span>{card.country.name}</span>}
          {outs.length > 0 && <span>{outs.join(' · ')}</span>}
          {read && !open && <span className="st__read">읽음</span>}
        </span>
        <span className="st__title">{card.title}</span>
        <span className="st__hook">{card.hook}</span>
        {card.figure && (
          <span className="st__fig"><b className="mono">{card.figure}</b>{card.figureLabel && <span>{card.figureLabel}</span>}</span>
        )}
        <ChevronDown className="st__chev" size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="st__body" id={body}>
          {card.thumbnail && <img className="st__img" src={card.thumbnail} alt="" loading="lazy" decoding="async" />}
          {card.bullets.length > 0 && <ul className="st__points">{card.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}
          {card.numberClash && <p className="st__clash"><b>보도 차이</b>{card.numberClash}</p>}
          {card.perspectives.length > 0 && (
            <ul className="st__views">
              {card.perspectives.slice(0, 3).map((p, k) => (
                <li key={k}><b>{outletShort(p.outlet)}</b><span>{p.take}</span></li>
              ))}
            </ul>
          )}
          <button type="button" className="st__more" onClick={onCard}>사실 확인과 전문 보기 <ChevronRight size={15} aria-hidden="true" /></button>
        </div>
      )}
    </article>
  )
}

/* ------------------------------------------------------------------ markets at a glance */
function Markets({ date, live, cards, onPick }: { date: string; live: boolean; cards: NewsCard[]; onPick: (c: NewsCard) => void }) {
  return (
    <section className="br-mk" aria-label={live ? '시장 지표, 실시간' : `시장 지표, ${date} 종가`}>
      {BOARDS.map(b => <MarketCells key={b.key} board={b} date={date} live={live} card={cards.find(c => c.market === b.key)} onPick={onPick} />)}
    </section>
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
          <button key={t.sym} type="button" className="br-mk__cell" data-dir={c?.dir} onClick={() => card && onPick(card)}>
            <span className="br-mk__name">{t.name}</span>
            <span className="br-mk__price mono">{fmt(q.price, t.digits)}</span>
            <span className="br-mk__pct mono">{c ? `${signed(c.pct, 2)}%` : '-'}</span>
          </button>
        )
      })}
    </>
  )
}
