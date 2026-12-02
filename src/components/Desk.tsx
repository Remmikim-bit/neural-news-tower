import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import type { NewsCard } from '../types'
import { CATEGORY_LABEL, TIER_LABEL, categoryOf, outletsOf, tierOf, type Pack } from '../lib/tier'
import { useStore } from '../store'
import { DeckBox, Meta, StoryArt } from './Today'
import { motion } from 'framer-motion'
import { DateNav, Turn, useDateTurn } from './DateNav'
import '../desk.css'


interface Props {
  date: string; pack: Pack; keys: NewsCard[]; read: number; added: number; done: boolean
  lede: ReactNode; arrival: ReactNode; heading: string; markets: ReactNode; flow: ReactNode; title: string; sub: ReactNode; again: boolean; foot: ReactNode
  primary: { label: string; icon: ReactNode; run: () => void }
  onAgain: () => void
}

/** Home on a computer: the briefing and its pack in one line, one story at a time, then the week by section. */
export function Desk({ date, pack, keys, read, added, done, lede, arrival, heading, markets, flow, title, sub, again, foot, primary, onAgain }: Props) {
  const turn = useDateTurn(date)
  return (
    <Turn on={!!turn}>
    <motion.div className="desk" key={date} animate={turn ? { x: [turn * 24, 0], opacity: [0, 1] } : undefined} transition={{ x: { type: 'spring', duration: 0.5, bounce: 0.1 }, opacity: { duration: 0.2 } }}>
      {arrival}
      <header className="desk__top">
        <div className="desk__brief">
          <DateNav date={date} back />
          <h1>{heading}</h1>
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
      {flow}
      {markets}
      {foot}
    </motion.div>
    </Turn>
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
