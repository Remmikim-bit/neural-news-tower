import { motion, type Variants } from 'framer-motion'
import type { NewsCard } from '../types'
import { STANCE } from '../data/meta'
import { outletViews, outletsOf, stackOf } from '../lib/tier'
import { useAccount } from '../account'
import { useStore } from '../store'

// paragraphs float up one after another as the reading view opens
const list: Variants = { h: {}, s: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } } }
const item: Variants = { h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 30 } } }

/** The article as read on the back of a card and in the detail sheet. */
export function ReadingBody({ card, date }: { card: NewsCard; date: string }) {
  const [, m, d] = date.split('-')
  const friends = useAccount().statesOf(card.id)
  const { archive, setOpenCard } = useStore()
  const views = outletViews(card).filter(v => v.view || v.facts.length)
  const stack = stackOf(card, archive.map(x => x.card))
  return (
    <motion.div initial="h" animate="s" variants={list}>
      <motion.h2 className="read__title" variants={item}>{card.title}</motion.h2>
      <motion.p className="read__src" variants={item}>{outletsOf(card).join(' · ')}, {Number(m)}월 {Number(d)}일</motion.p>
      <div className="read__body">{card.bullets.map((b, i) => <motion.p key={i} variants={item}>{b}</motion.p>)}</div>

      {(views.length > 0 || card.numberClash) && <motion.section className="read__section" variants={item}>
        <h3>언론사별 시각</h3>
        <ul className="views-list">
          {views.map(v => (
            <li key={v.outlet}>
              <span className="views-list__who">
                <b>{v.outlet}</b>
                {v.view && <span className="views-list__label">{v.view.label}</span>}
                {v.view && <span className="stance" data-stance={v.view.stance}>{STANCE[v.view.stance].label}</span>}
              </span>
              {v.view && <span>{v.view.take}</span>}
              {v.facts.length > 0 && (
                <ul className="views-list__facts" aria-label={`${v.outlet}에서 전한 사실`}>
                  {v.facts.map((f, i) => <li key={i}>{f.text && <span>{f.text}</span>}{f.quote && <q lang="en">{f.quote}</q>}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
        {card.numberClash && <p className="clash-note">언론사마다 숫자가 달라요. {card.numberClash}</p>}
      </motion.section>}

      {stack.length > 0 && <motion.section className="read__section" variants={item}>
        <h3>다른 신문의 같은 뉴스</h3>
        <ul className="sent" data-no-flip>
          {stack.map(c => (
            <li key={c.id}>
              <button type="button" className="sent__row" onClick={() => setOpenCard(c)}>
                <span className="sent__title">{c.title}</span>
                <span className="sent__to">{outletsOf(c).join(' · ')}, {c.hook}</span>
              </button>
            </li>
          ))}
        </ul>
      </motion.section>}

      {card.evolution && (
        <motion.section className="read__section" variants={item}>
          <h3>이야기가 이어지고 있어요</h3>
          <ol className="evo-list">
            {card.evolution.steps.map((s, i) => <li key={i} aria-current={i + 1 === card.evolution!.stage ? 'step' : undefined}>{s}</li>)}
          </ol>
        </motion.section>
      )}

      {friends.length > 0 && (
        <motion.section className="read__section" variants={item}>
          <h3>이 카드를 본 친구</h3>
          <ul className="people">
            {friends.map(f => (
              <li key={f.friend.id} data-state={f.state}>
                <span className="avatar" aria-hidden="true">{f.friend.name[0]}</span>
                {f.friend.name} <span className="people__state">{f.state === 'kept' ? '킵' : '읽음'}</span>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </motion.div>
  )
}
