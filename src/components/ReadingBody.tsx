import { motion, type Variants } from 'framer-motion'
import type { NewsCard } from '../types'
import { STANCE } from '../data/meta'
import { outletShort, outletsOf } from '../lib/tier'
import { friendStates } from '../store'

// paragraphs float up one after another as the reading view opens
const list: Variants = { h: {}, s: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } } }
const item: Variants = { h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 30 } } }

/** The article as read on the back of a card and in the detail sheet. */
export function ReadingBody({ card, date }: { card: NewsCard; date: string }) {
  const [, m, d] = date.split('-')
  const friends = friendStates(card)
  return (
    <motion.div initial="h" animate="s" variants={list}>
      <motion.h2 className="read__title" variants={item}>{card.title}</motion.h2>
      <motion.p className="read__src" variants={item}>{outletsOf(card).join(', ')} 지면, {Number(m)}월 {Number(d)}일</motion.p>
      {card.korea && (
        <motion.section className="why" variants={item}>
          <h3>한국에 미치는 영향</h3>
          <p>{card.korea}</p>
        </motion.section>
      )}
      <div className="read__body">{card.bullets.map((b, i) => <motion.p key={i} variants={item}>{b}</motion.p>)}</div>

      <motion.section className="read__section" variants={item}>
        <h3>언론사마다 다르게 읽었다</h3>
        <ul className="views-list">
          {card.perspectives.map((p, i) => (
            <li key={i}>
              <span className="views-list__who">
                <b>{outletShort(p.outlet)}</b>
                <span className="views-list__label">{p.label}</span>
                <span className="stance" data-stance={p.stance}>{STANCE[p.stance].label}</span>
              </span>
              <span>{p.take}</span>
            </li>
          ))}
        </ul>
        {card.numberClash && <p className="clash-note">숫자가 엇갈립니다. {card.numberClash}</p>}
      </motion.section>

      {card.evolution && (
        <motion.section className="read__section" variants={item}>
          <h3>이야기가 자라는 중</h3>
          <ol className="evo-list">
            {card.evolution.steps.map((s, i) => <li key={i} aria-current={i + 1 === card.evolution!.stage ? 'step' : undefined}>{s}</li>)}
          </ol>
        </motion.section>
      )}

      <motion.section className="read__section" variants={item}>
        <h3>근거</h3>
        <ul className="facts-list">
          {card.facts.map((f, i) => (
            <li key={i}>
              <span>{f.text}</span>
              {f.quote && <q lang="en">{f.quote}</q>}
              <span className="facts-list__src">{f.src}</span>
            </li>
          ))}
        </ul>
      </motion.section>

      {friends.length > 0 && (
        <motion.section className="read__section" variants={item}>
          <h3>친구들</h3>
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
