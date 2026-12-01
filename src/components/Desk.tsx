import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CheckCircle2, ChevronRight, RotateCcw } from 'lucide-react'
import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIERS, TIER_LABEL, categoryOf, countTiers, isMarket, outletsOf, shineOf, tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { AccountPill } from './Account'
import { DeckBox, Meta, SECTIONS, StoryArt, rank, reveal, type OpenOpts } from './Today'
import '../desk.css'

const DAY = ['일', '월', '화', '수', '목', '금', '토']
const shift = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const md = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8))}`

interface Props {
  date: string; pack: Pack; keys: NewsCard[]; read: number; added: number; done: boolean
  lede: ReactNode; title: string; sub: ReactNode; again: boolean; foot: ReactNode
  primary: { label: string; icon: ReactNode; run: () => void }
  onAgain: () => void; onOpen: (p: Pack, o?: OpenOpts) => void; onAccount: () => void
}

/** Home on a computer: the briefing and its pack in one line, one story at a time, then the week by section. */
export function Desk({ date, pack, keys, read, added, done, lede, title, sub, again, foot, primary, onAgain, onOpen, onAccount }: Props) {
  const day = new Date(`${date}T00:00:00Z`)
  return (
    <div className="desk">
      <div className="desk__me"><AccountPill onOpen={onAccount} /></div>
      <header className="desk__top">
        <div className="desk__brief">
          <p className="desk__date">{day.getUTCMonth() + 1}월 {day.getUTCDate()}일 {DAY[day.getUTCDay()]}요일</p>
          <h1>오늘의 브리핑</h1>
          <p className="desk__lede">{lede}</p>
        </div>
        <section className="desk__pack" aria-label="오늘 팩">
          <div className="desk__box"><DeckBox pack={pack} read={read} added={added} onOpen={primary.run} /></div>
          <div className="desk__do">
            <h2 aria-live="polite">{done && <CheckCircle2 size={18} aria-hidden="true" />}{title}</h2>
            <p>{sub}</p>
            <button type="button" className="act act--primary" onClick={primary.run}>{primary.icon}{primary.label}</button>
            {again && <button type="button" className="desk__again" onClick={onAgain}><RotateCcw size={14} aria-hidden="true" />처음부터 다시 보기</button>}
          </div>
        </section>
      </header>
      {keys.length > 0 && <Focus key={date} cards={keys} />}
      <Week end={date} onOpen={onOpen} />
      {foot}
    </div>
  )
}

/** 핵심 뉴스: one story holds the stage; the others wait in a list beside it. */
function Focus({ cards }: { cards: NewsCard[] }) {
  const { seen, markSeen, setOpenCard } = useStore()
  const [id, setId] = useState(cards[0].id)
  const card = cards.find(c => c.id === id) ?? cards[0]
  const tier = tierOf(card)
  const pick = (c: NewsCard) => { setId(c.id); markSeen(c.id) }
  const step = (e: KeyboardEvent<HTMLElement>) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    const list = [...e.currentTarget.querySelectorAll('button')]
    const to = list[list.indexOf(document.activeElement as HTMLButtonElement) + d]
    if (!d || !to) return
    e.preventDefault(); to.focus(); to.click()
  }
  return (
    <section className="focus" aria-label="핵심 뉴스">
      <article className="focus__stage" data-tier={tier}>
        <div className="focus__pic" key={card.id}><StoryArt card={card} aspect={1.4} span={100} live /></div>
        {card.figure && <p className="focus__fig"><b>{card.figure}</b><span>{card.figureLabel}</span></p>}
        <div className="focus__text" id="focus-story" aria-live="polite">
          <Meta card={card} read={false} />
          <h2>{card.title}</h2>
          <ul className="focus__points">{(card.bullets.length ? card.bullets : [card.hook]).slice(0, 2).map((b, k) => <li key={k}>{b}</li>)}</ul>
          <div className="focus__foot">
            <button type="button" className="act act--primary" onClick={() => setOpenCard(card)}>기사 전체 읽기</button>
            <span>{outletsOf(card).join(', ')}</span>
          </div>
        </div>
      </article>
      <div className="focus__list">
        <h2>핵심 뉴스 {cards.length}건</h2>
        <ol onKeyDown={step}>
          {cards.map(c => (
            <li key={c.id}>
              <button type="button" data-tier={tierOf(c)} aria-current={c.id === card.id || undefined} aria-controls="focus-story"
                aria-label={`${TIER_LABEL[tierOf(c)]}, ${c.title}${seen[c.id] ? ', 읽음' : ''}`} data-read={!!seen[c.id] || undefined} onClick={() => pick(c)}>
                <span className="bx-tier" data-tier={tierOf(c)}><b>{tierOf(c)}</b></span>
                <span className="focus__name">{c.title}<small>{CATEGORY_LABEL[categoryOf(c)]}{c.country ? `, ${c.country.name}` : ''}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** 이번 주 분야별 흐름: sections down, days across. A square is that day's pack, a row's name is the whole week's. */
function Week({ end, onOpen }: { end: string; onOpen: (p: Pack, o?: OpenOpts) => void }) {
  const { archive, seen } = useStore()
  const days = useMemo(() => Array.from({ length: 7 }, (_, k) => shift(end, k - 6)), [end])
  const week = useMemo(() => {
    const ids = new Set(archive.map(x => x.card.id))
    return archive.filter(x => x.date >= days[0] && x.date <= end && !isMarket(x.card) && !(x.card.event && ids.has(x.card.event)))
  }, [archive, days, end])
  const live = days.filter(d => week.some(x => x.date === d))
  const open = (items: typeof week, id: string, label: string) => {
    const all = items.map(x => x.card).sort(reveal)
    const left = all.filter(c => !seen[c.id])
    const some = left.length > 0 && left.length < all.length
    const cards = some ? left : all
    const counts = countTiers(cards)
    onOpen({ id: `${id}${some ? '-left' : ''}`, date: items[0].date, label, cards, counts, shine: shineOf(counts), dates: Object.fromEntries(items.map(x => [x.card.id, x.date])) }, some ? { resume: true } : undefined)
  }
  if (!week.length) return null
  // a day without a briefing keeps its place as a thin strip
  const rows = SECTIONS.filter(s => week.some(x => categoryOf(x.card) === s))
  return (
    <section className="week-map" aria-labelledby="week-map">
      <header><h2 id="week-map">이번 주 분야별 흐름</h2><p>날짜 칸을 누르면 그날 카드팩을, 분야를 누르면 한 주 카드팩을 열어요. 막대 색은 중요도예요.</p></header>
      <table>
        <colgroup><col style={{ width: 168 }} />{days.map(d => <col key={d} style={{ width: live.includes(d) ? undefined : 36 }} />)}</colgroup>
        <thead>
          <tr><th scope="col"><span className="sr-only">분야</span></th>
            {days.map(d => <th key={d} scope="col" data-today={d === end || undefined} data-off={!live.includes(d) || undefined}><span>{DAY[new Date(`${d}T00:00:00Z`).getUTCDay()]}</span>{live.includes(d) ? md(d) : Number(d.slice(8))}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(sec => {
            const mine = week.filter(x => categoryOf(x.card) === sec)
            return (
              <tr key={sec} data-sec={sec}>
                <th scope="row">
                  <button type="button" onClick={() => open(mine, `week-${sec}-${end}`, `이번 주 ${CATEGORY_LABEL[sec]}`)}>
                    <b>{CATEGORY_LABEL[sec]}</b><span>한 주 {mine.length}장<ChevronRight size={14} aria-hidden="true" /></span>
                  </button>
                </th>
                {days.map(d => {
                  const items = mine.filter(x => x.date === d)
                  if (!items.length) return <td key={d} data-off={!live.includes(d) || undefined}>{live.includes(d) ? <span className="week-map__none">소식이 쉬어 가요</span> : <span className="sr-only">브리핑 쉬는 날</span>}</td>
                  const cards = items.map(x => x.card), top = [...cards].sort(rank)[0], n = countTiers(cards), left = cards.filter(c => !seen[c.id]).length
                  return (
                    <td key={d}>
                      <button type="button" className="cell" data-tier={tierOf(top)} data-done={!left || undefined} onClick={() => open(items, `sec-${sec}-${d}`, `${md(d)} ${CATEGORY_LABEL[sec]}`)}
                        aria-label={`${md(d)} ${CATEGORY_LABEL[sec]} ${cards.length}장 열기. ${top.title}`}>
                        <span className="cell__title">{top.title}</span>
                        <span className="cell__foot">
                          <span>{left ? `${cards.length}장` : `${cards.length}장 다 봤어요`}</span>
                          <span className="cell__bar" aria-hidden="true">{TIERS.map(t => n[t] > 0 && <i key={t} data-tier={t} style={{ flexGrow: n[t] }} />)}</span>
                        </span>
                      </button>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
