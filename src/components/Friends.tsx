import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Send } from 'lucide-react'
import type { NewsCard } from '../types'
import { useAccount, type Friend, type FriendState } from '../account'
import { tierOf } from '../lib/tier'
import { useStore } from '../store'
import { MiniCard } from './MiniCard'
import { useShare } from './ShareSheet'

const PRESS = { type: 'spring' as const, stiffness: 500, damping: 24 }

/** Who read or kept a card: overlapping faces and a count, opening to the full list. */
function Who({ states }: { states: FriendState[] }) {
  const [open, setOpen] = useState(false)
  const first = states[0]
  return (
    <div className="who">
      <button type="button" className="who__toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="faces faces--sm" aria-hidden="true">{states.slice(0, 3).map(s => <i key={s.friend.id} data-state={s.state}>{s.friend.name[0]}</i>)}</span>
        <span className="who__first">{first.friend.name}{states.length > 1 ? ` 외 ${states.length - 1}명` : ''}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={PRESS} aria-hidden="true"><ChevronDown size={15} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul className="who__list" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }} transition={PRESS}>
            {states.map(s => (
              <li key={s.friend.id} data-state={s.state}>
                <span className="avatar" aria-hidden="true">{s.friend.name[0]}</span>
                {s.friend.name}<span className="who__state">{s.state === 'kept' ? '킵' : '읽음'}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** 친구: invite, the circle, the cards sent to me, what friends read today, and what I sent. */
export function Friends() {
  const { deck, setOpenCard, findCard } = useStore()
  const { user, friends, sent, status, statesOf, invite, askLogin, newInvite, accept, dropInvite, unfriend, refresh } = useAccount()
  const { share, toast } = useShare()
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const nameOf = (id: string) => friends.find((f: Friend) => f.id === id)?.name ?? '친구'
  const picks = useMemo(() => {
    const score = (s: FriendState[]) => s.reduce((n, x) => n + (x.state === 'kept' ? 2 : 1), 0)
    return (deck?.cards ?? []).map(c => ({ c, states: statesOf(c.id) })).filter(x => x.states.length)
      .sort((a, b) => score(b.states) - score(a.states)).slice(0, 8)
  }, [deck, statesOf])
  if (!deck) return null

  const head = (
    <header className="page__head">
      <h1 className="page__title">친구</h1>
      <p className="page__sub">친구와 카드를 주고받고, 친구가 킵한 뉴스를 봐요.</p>
    </header>
  )
  if (user === undefined) return <div className="page">{head}<p className="quiet" aria-busy="true">불러오고 있어요</p></div>
  if (!user) return (
    <div className="page">
      {head}
      <section className="account" aria-label="로그인">
        <p>{invite ? '친구 초대를 받았어요. 로그인하면 바로 친구를 맺을 수 있어요.' : '로그인하면 초대 링크를 보내 친구를 맺을 수 있어요.'}</p>
        <button type="button" className="act act--primary act--wide" onClick={() => askLogin('friends')}>로그인</button>
      </section>
    </div>
  )
  const run = async (f: () => Promise<void>, failed: string) => {
    setBusy(true)
    try { await f() } catch { toast(failed) } finally { setBusy(false) }
  }
  // the link is made first and shared by a second tap: phones refuse to open the share sheet after waiting on a server
  const make = () => run(async () => { setLink(await newInvite()) }, '인터넷 연결을 확인하고 다시 눌러 주세요')
  const pass = async () => {
    if (!link) return
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
    try {
      if (nav.share) await nav.share({ title: 'NewsDeck 친구 초대', url: link })
      else { await navigator.clipboard.writeText(link); toast('초대 링크를 복사했어요') }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast('링크를 길게 눌러 복사해 주세요') }
  }
  const join = () => run(async () => { toast(`${await accept()} 친구와 연결했어요`) }, '새 초대 링크를 받으면 친구를 맺을 수 있어요')
  const cardOf = (id: string) => findCard(id)?.card
  const received = sent.filter(s => s.receiver === user.id).flatMap(s => { const c = cardOf(s.card_id); return c ? [{ s, c }] : [] })
  const mine = new Map<NewsCard, string[]>()
  for (const s of sent) { const c = s.sender === user.id && cardOf(s.card_id); if (c) mine.set(c, [...(mine.get(c) ?? []), nameOf(s.receiver)]) }
  const keptToday = (f: Friend) => deck.cards.filter(c => statesOf(c.id).some(s => s.friend.id === f.id && s.state === 'kept')).length

  return (
    <div className="page circle-page">
      {head}

      <div className="circle-page__main">
      {invite && (
        <section className="account" aria-label="받은 초대">
          <p><b>친구 초대를 받았어요.</b> 친구를 맺으면 서로 읽은 카드와 킵한 카드를 볼 수 있어요. 패스한 카드는 보이지 않아요.</p>
          <div className="confirm__actions">
            <button type="button" className="act" onClick={dropInvite}>닫기</button>
            <button type="button" className="act act--primary" disabled={busy} onClick={() => void join()}>친구 맺기</button>
          </div>
        </section>
      )}

      {status === 'failed' && (
        <section className="account" role="status">
          <p>인터넷 연결을 확인하면 친구 소식을 볼 수 있어요.</p>
          <button type="button" className="act act--wide" disabled={busy} onClick={() => void run(refresh, '')}>다시 불러오기</button>
        </section>
      )}

      {received.length > 0 && (
        <>
          <h2 className="rail__head">받은 카드</h2>
          <ul className="sent">
            {received.map(({ s, c }) => (
              <li key={s.id}>
                <button type="button" className="sent__row" data-tier={tierOf(c)} onClick={() => setOpenCard(c)}>
                  <span className="sent__title">{c.title}</span>
                  <span className="sent__to">{nameOf(s.sender)} 친구가 보냈어요</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {picks.length > 0 && (
        <>
          <h2 className="rail__head">친구들이 본 카드</h2>
          <div className="rail rail--big" role="list">
            {picks.map(({ c, states }, k) => (
              <div key={c.id} className="rail__slide" role="listitem">
                <button type="button" className="rail__card" onClick={() => setOpenCard(c)} aria-label={`${k + 1}위 ${c.title}`}>
                  <span className="rank mono" data-top={k < 3 || undefined}>{k + 1}위</span>
                  <MiniCard card={c} size="md" />
                </button>
                <Who states={states} />
                <button type="button" className="act act--wide" onClick={() => share(c)}><Send size={14} strokeWidth={2.4} aria-hidden="true" />나도 보내기</button>
              </div>
            ))}
          </div>
        </>
      )}

      {!received.length && !picks.length && status === 'ready' && <p className="quiet circle-page__none">{friends.length ? '친구가 카드를 읽거나 보내면 여기에 모여요.' : '친구를 초대하면 함께 읽은 카드가 여기에 모여요.'}</p>}
      </div>

      <div className="circle-page__side">
      <h2 className="rail__head">내 친구{friends.length > 0 && ` ${friends.length}명`}</h2>
      {status === 'loading' && <p className="quiet" aria-busy="true">친구를 불러오고 있어요</p>}
      {status === 'ready' && friends.length === 0 && <p className="quiet">초대 링크를 보내면 친구가 여기에 나타나요.</p>}
      {friends.length > 0 && (
        <ul className="share__friends friends">
          {friends.map(f => (
            <li key={f.id}>
              <span className="avatar" aria-hidden="true">{f.name[0]}</span>
              <span className="share__name">{f.name}<small>오늘 {keptToday(f)}장 킵</small></span>
              {leaving === f.id
                ? <>
                    <button type="button" className="act" onClick={() => setLeaving(null)}>닫기</button>
                    <button type="button" className="act act--danger" disabled={busy} onClick={() => void run(async () => { await unfriend(f.id); setLeaving(null); toast('친구를 끊었어요') }, '인터넷 연결을 확인하고 다시 눌러 주세요')}>끊기</button>
                  </>
                : <button type="button" className="link friends__leave" aria-label={`${f.name} 친구 끊기`} onClick={() => setLeaving(f.id)}>친구 끊기</button>}
            </li>
          ))}
        </ul>
      )}

      <section className="account friends__invite" aria-label="친구 초대">
        {link
          ? <>
              <p>초대 링크가 준비됐어요. 한 사람이 3일 안에 쓸 수 있어요.</p>
              <p className="friends__link">{link}</p>
              <button type="button" className="act act--primary act--wide" onClick={() => void pass()}>초대 링크 보내기</button>
              <button type="button" className="link friends__leave" onClick={() => setLink(null)}>다른 친구도 초대하기</button>
            </>
          : <>
              <p>친구는 내가 읽은 카드와 킵한 카드를 볼 수 있어요. 패스한 카드는 보이지 않아요.</p>
              <button type="button" className="act act--primary act--wide" disabled={busy} onClick={() => void make()}>초대 링크 만들기</button>
            </>}
      </section>

      {mine.size > 0 && (
        <>
          <h2 className="rail__head">내가 보낸 카드</h2>
          <ul className="sent">
            {[...mine].map(([c, to]) => (
              <li key={c.id}>
                <button type="button" className="sent__row" onClick={() => setOpenCard(c)}>
                  <span className="sent__title">{c.title}</span>
                  <span className="sent__to">{to.join(', ')}에게</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>
    </div>
  )
}
