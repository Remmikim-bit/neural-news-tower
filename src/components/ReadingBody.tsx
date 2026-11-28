import type { NewsCard } from '../types'
import { STANCE } from '../data/meta'
import { outletShort, outletsOf } from '../lib/tier'
import { friendStates } from '../store'

/** The article as read on the back of a card and in the detail sheet. */
export function ReadingBody({ card, date }: { card: NewsCard; date: string }) {
  const [, m, d] = date.split('-')
  const friends = friendStates(card)
  return (
    <>
      <h2 className="read__title">{card.title}</h2>
      <p className="read__src">{outletsOf(card).join(', ')} 지면, {Number(m)}월 {Number(d)}일</p>
      {card.korea && (
        <section className="why">
          <h3>한국에 미치는 영향</h3>
          <p>{card.korea}</p>
        </section>
      )}
      <div className="read__body">{card.bullets.map((b, i) => <p key={i}>{b}</p>)}</div>

      <section className="read__section">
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
      </section>

      {card.evolution && (
        <section className="read__section">
          <h3>이야기가 자라는 중</h3>
          <ol className="evo-list">
            {card.evolution.steps.map((s, i) => <li key={i} aria-current={i + 1 === card.evolution!.stage ? 'step' : undefined}>{s}</li>)}
          </ol>
        </section>
      )}

      <section className="read__section">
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
      </section>

      {friends.length > 0 && (
        <section className="read__section">
          <h3>친구들</h3>
          <ul className="people">
            {friends.map(f => (
              <li key={f.friend.id} data-state={f.state}>
                <span className="avatar" aria-hidden="true">{f.friend.name[0]}</span>
                {f.friend.name} <span className="people__state">{f.state === 'kept' ? '킵' : '읽음'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
