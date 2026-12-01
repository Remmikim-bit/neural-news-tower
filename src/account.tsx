import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AuthClient, type User } from '@supabase/auth-js'
import { mergeServer, useStore, type Row } from './store'

const API = 'https://zomboid-server.tailb949c.ts.net'
const auth = new AuthClient({ url: `${API}/auth/v1`, storageKey: 'newsdeck:auth', flowType: 'pkce', detectSessionInUrl: true, autoRefreshToken: true, persistSession: true })

const INVITE = 'newsdeck:invite', BACK_TO = 'newsdeck:tab'
const box = {
  get: (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string | null) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k) } catch { /* private mode */ } },
}
// read before the login client clears the address
const denied = new URLSearchParams(location.search).get('error')
const invited = location.hash.match(/^#friend=([0-9a-f]{24})$/)?.[1]
if (invited) box.set(INVITE, invited)
if (denied || invited) {
  const u = new URL(location.href)
  for (const k of ['error', 'error_code', 'error_description']) u.searchParams.delete(k)
  history.replaceState(null, '', u.pathname + u.search)   // drops the hash too
}
const started = auth.initialize()
let told = false
/** Where to land: an invitation, or the tab the person left to log in. */
export const landOn = (): string | null => {
  if (box.get(INVITE)) return 'friends'
  const t = box.get(BACK_TO)
  if (t && (denied || new URLSearchParams(location.search).has('code'))) return t
  return null
}
const firstTab = landOn()
export const initialTab = () => firstTab

/** Google refuses to log people in inside another app's built-in browser. */
const ua = navigator.userAgent
export const inApp = /KAKAOTALK/i.test(ua) ? 'kakao' : /NAVER\(inapp|Instagram|FBAN|FBAV|; wv\)|\bLine\//i.test(ua) ? 'other' : null

export interface Friend { id: string; name: string }
export interface Sent { id: number; sender: string; receiver: string; card_id: string }
export type FriendState = { friend: Friend; state: 'kept' | 'read' }
interface Account {
  user: User | null | undefined                       // undefined: not known yet
  name: string
  friends: Friend[]
  sent: Sent[]
  status: 'loading' | 'ready' | 'failed'
  invite: string | null
  asking: boolean
  askLogin: (tab?: string) => void
  closeLogin: () => void
  login: () => Promise<boolean>
  logout: () => Promise<boolean>
  rename: (name: string) => Promise<void>
  remove: () => Promise<void>
  clearRecords: () => Promise<void>
  statesOf: (cardId: string) => FriendState[]
  send: (cardId: string, to: string) => Promise<void>
  newInvite: () => Promise<string>
  accept: () => Promise<string>
  dropInvite: () => void
  unfriend: (id: string) => Promise<void>
  refresh: () => Promise<void>
}
const Ctx = createContext<Account | null>(null)
export const useAccount = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('AccountProvider missing')
  return c
}

async function rest<T>(path: string, method = 'GET', body?: unknown, prefer?: string): Promise<T> {
  const { data } = await auth.getSession()
  const r = await fetch(`${API}/rest/v1/${path}`, {
    method, signal: AbortSignal.timeout(15000), body: body === undefined ? undefined : JSON.stringify(body),
    headers: { Authorization: `Bearer ${data.session?.access_token}`, 'Content-Type': 'application/json', ...(prefer && { Prefer: prefer }) },
  })
  if (!r.ok) throw new Error(String(r.status))
  const t = await r.text()
  return (t ? JSON.parse(t) : null) as T
}
async function allRows<T>(path: string): Promise<T[]> {     // the server answers at most 1000 rows at a time
  const out: T[] = []
  for (;;) {
    const part = await rest<T[]>(`${path}&limit=1000&offset=${out.length}`)
    out.push(...part)
    if (part.length < 1000) return out
  }
}

export function AccountProvider({ toast, children }: { toast: (m: string) => void; children: ReactNode }) {
  const { deck, dirty, owner, snapshot, sync } = useStore()
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const uid = user?.id
  const [people, setPeople] = useState<Friend[]>([])
  const [states, setStates] = useState<{ user_id: string; card_id: string; kept: boolean }[]>([])
  const [sent, setSent] = useState<Sent[]>([])
  const [known, setKnown] = useState<Set<string>>(new Set())   // cards the server has heard of
  const [status, setStatus] = useState<Account['status']>('loading')
  const [invite, setInvite] = useState(() => box.get(INVITE))
  const [asking, setAsking] = useState(false)
  const day = deck?.date
  const live = useRef(uid)
  live.current = uid

  useEffect(() => {
    const { data } = auth.onAuthStateChange((_, s) => setUser(u => (u && u.id === s?.user?.id ? u : s?.user ?? null)))
    void started.then(({ error }) => {
      if (told || !(denied || error)) return
      told = true
      toast(denied === 'access_denied' ? '로그인을 취소했어요' : '다시 로그인해 주세요')
    })
    return () => data.subscription.unsubscribe()
  }, [toast])

  const refresh = useCallback(async () => {
    if (!uid || !day) return
    try {
      const [ids, rows, ppl, st, se] = await Promise.all([
        allRows<{ id: string }>('cards?select=id&order=id'),
        allRows<Row>('card_states?select=card_id,seen,kept,passed&order=card_id'),
        rest<Friend[]>('profiles?select=id,name&order=name'),
        rest<typeof states>('rpc/friend_states', 'POST', { day }),
        rest<Sent[]>('sent_cards?select=id,sender,receiver,card_id&order=id.desc&limit=200'),
      ])
      if (live.current !== uid) return                       // logged out meanwhile
      const have = new Set(ids.map(x => x.id))
      setKnown(have); setPeople(ppl); setStates(st); setSent(se); setStatus('ready')
      sync(s => {
        if (s.owner !== uid) toast(s.owner ? '이 계정의 카드 기록을 불러왔어요' : '로그인했어요. 이제 카드 기록이 계정에 저장돼요')
        return mergeServer(s, rows, have, uid)
      })
    } catch {
      if (live.current === uid) setStatus('failed')
    }
  }, [uid, day, sync, toast])

  useEffect(() => {
    if (!uid) { setPeople([]); setStates([]); setSent([]); setStatus('loading'); return }
    void refresh()
    let last = Date.now()
    const back = () => { if (!document.hidden && Date.now() - last > 30000) { last = Date.now(); void refresh() } }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [uid, refresh])

  // what changed here goes to the account a moment later; anything that fails stays marked and goes with the next change
  useEffect(() => {
    if (!uid || owner !== uid) return
    const ids = Object.keys(dirty).filter(id => known.has(id)).slice(0, 500)
    if (!ids.length) return
    const t = window.setTimeout(async () => {
      const rows = snapshot(ids)
      try {
        await rest('card_states?on_conflict=user_id,card_id', 'POST', rows, 'resolution=merge-duplicates,return=minimal')
        sync(s => {
          const left = { ...s.dirty }
          const now = new Map(snapshot(ids).map(r => [r.card_id, JSON.stringify(r)]))
          for (const r of rows) if (now.get(r.card_id) === JSON.stringify(r)) delete left[r.card_id]
          return { ...s, dirty: left }
        })
      } catch { /* still marked */ }
    }, 800)
    return () => clearTimeout(t)
  }, [uid, owner, dirty, known, snapshot, sync])

  const friends = useMemo(() => people.filter(p => p.id !== uid), [people, uid])
  const byCard = useMemo(() => {
    const m = new Map<string, FriendState[]>()
    for (const s of states) {
      const friend = friends.find(f => f.id === s.user_id)
      if (friend) m.set(s.card_id, [...(m.get(s.card_id) ?? []), { friend, state: s.kept ? 'kept' : 'read' }])
    }
    return m
  }, [states, friends])

  const value: Account = {
    user, friends, sent, status, invite, asking, refresh,
    name: people.find(p => p.id === uid)?.name ?? String(user?.user_metadata.name ?? '회원').slice(0, 20),
    askLogin: tab => { box.set(BACK_TO, tab ?? null); setAsking(true) },
    closeLogin: () => setAsking(false),
    login: async () => {
      const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } })
      return !error
    },
    logout: async () => !(await auth.signOut({ scope: 'local' })).error,
    rename: async name => {
      await rest(`profiles?id=eq.${uid}`, 'PATCH', { name }, 'return=minimal')
      setPeople(p => p.map(x => (x.id === uid ? { ...x, name } : x)))
    },
    remove: async () => {
      await rest('rpc/delete_my_account', 'POST', {})
      sync(s => ({ ...s, owner: null, dirty: {} }))
      await auth.signOut({ scope: 'local' })
    },
    clearRecords: async () => {
      if (uid) await rest(`card_states?user_id=eq.${uid}`, 'DELETE', undefined, 'return=minimal')
    },
    statesOf: id => byCard.get(id) ?? [],
    send: async (card_id, receiver) => {
      const [row] = await rest<Sent[]>('sent_cards?select=id,sender,receiver,card_id', 'POST', { card_id, receiver }, 'return=representation')
      setSent(s => [row, ...s])
    },
    newInvite: async () => `${location.origin}/#friend=${await rest<string>('rpc/new_friend_code', 'POST', {})}`,
    accept: async () => {
      const id = await rest<string>('rpc/accept_friend_code', 'POST', { code: invite })
      box.set(INVITE, null); setInvite(null)
      const [p] = await rest<Friend[]>(`profiles?select=id,name&id=eq.${id}`)
      await refresh()
      return p?.name ?? '친구'
    },
    dropInvite: () => { box.set(INVITE, null); setInvite(null) },
    unfriend: async id => {
      const [a, b] = [uid!, id].sort()
      await rest(`friendships?a=eq.${a}&b=eq.${b}`, 'DELETE', undefined, 'return=minimal')
      setPeople(p => p.filter(x => x.id !== id))
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
