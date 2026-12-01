import { useEffect, useState } from 'react'
import { AuthClient, type User } from '@supabase/auth-js'
import { useShare } from './ShareSheet'

const API = 'https://zomboid-server.tailb949c.ts.net'
const auth = new AuthClient({ url: `${API}/auth/v1`, storageKey: 'newsdeck:auth', flowType: 'pkce', detectSessionInUrl: true, autoRefreshToken: true, persistSession: true })

// read before the client clears the address
const denied = new URLSearchParams(location.search).get('error')
if (denied) {
  const u = new URL(location.href)
  for (const k of ['error', 'error_code', 'error_description']) u.searchParams.delete(k)
  history.replaceState(null, '', u.pathname + u.search)   // drops the hash too, the error is repeated there
}
const started = auth.initialize()
let told = false
const nameOf = (u: User) => String(u.user_metadata.name || u.email || '회원')

function useAccount() {
  const { toast } = useShare()
  const [user, setUser] = useState<User | null | undefined>(undefined)   // undefined: not known yet
  useEffect(() => {
    const { data } = auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    void started.then(({ error }) => {
      if (told || !(denied || error)) return
      told = true
      toast(denied === 'access_denied' ? '로그인을 취소했어요' : '로그인하지 못했어요. 다시 시도해 주세요')
    })
    return () => data.subscription.unsubscribe()
  }, [toast])
  const login = async () => {
    const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } })
    if (error) toast('로그인 화면을 열지 못했어요')
  }
  return { user, login, toast }
}

/** On the home page: the way in, or who is signed in. */
export function AccountPill({ onOpen }: { onOpen: () => void }) {
  const { user, login } = useAccount()
  if (user === undefined) return null
  return user
    ? <button type="button" className="act act--small account-pill" onClick={onOpen} aria-label={`내 계정, ${nameOf(user)}`}>{nameOf(user)}</button>
    : <button type="button" className="act act--small account-pill" onClick={() => void login()}>Google로 로그인</button>
}

/** In the vault: sign in, sign out, or remove the account. */
export function Account() {
  const { user, login, toast } = useAccount()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  if (user === undefined) return null

  const logout = async () => {
    const { error } = await auth.signOut({ scope: 'local' })
    toast(error ? '로그아웃하지 못했어요' : '로그아웃했어요')
  }
  const remove = async () => {
    setBusy(true)
    try {
      const { data } = await auth.getSession()
      const r = await fetch(`${API}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token}`, 'Content-Type': 'application/json' }, body: '{}' })
      if (!r.ok) throw new Error(String(r.status))
      await auth.signOut({ scope: 'local' })
      setAsking(false)
      toast('계정을 삭제했어요')
    } catch {
      toast('계정을 삭제하지 못했어요. 다시 시도해 주세요')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account" aria-label="내 계정">
      {user ? (
        <>
          <p className="account__who"><b>{nameOf(user)}</b><span>{user.email}</span></p>
          {asking ? (
            <div className="confirm" role="group" aria-label="계정 삭제">
              <p>계정을 삭제할까요? 서버에 있는 내 정보가 모두 지워지고 되돌릴 수 없어요.</p>
              <div className="confirm__actions">
                <button type="button" className="act" onClick={() => setAsking(false)}>닫기</button>
                <button type="button" className="act act--danger" disabled={busy} onClick={() => void remove()}>삭제하기</button>
              </div>
            </div>
          ) : (
            <div className="account__actions">
              <button type="button" className="act act--small" onClick={() => void logout()}>로그아웃</button>
              <button type="button" className="link account__remove" onClick={() => setAsking(true)}>계정 삭제</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p>로그인하면 이름이 표시돼요. 카드 기록은 아직 이 기기에만 저장돼요.</p>
          <button type="button" className="act act--primary act--wide" onClick={() => void login()}>Google로 로그인</button>
        </>
      )}
    </section>
  )
}
