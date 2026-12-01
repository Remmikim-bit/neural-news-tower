import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { inApp, useAccount } from '../account'
import { useShare } from './ShareSheet'

const SHEET_EASE = [0.32, 0.72, 0, 1] as const

/** On the home page: the way in, or who is signed in. */
export function AccountPill({ onOpen }: { onOpen: () => void }) {
  const { user, name, askLogin } = useAccount()
  if (user === undefined) return null
  return user
    ? <button type="button" className="act account-pill" onClick={onOpen} aria-label={`내 계정, ${name}`}>{name}</button>
    : <button type="button" className="act account-pill" onClick={() => askLogin('today')}>로그인</button>
}

/** Opened only by a tap on a login button: what it is for and what Google hands over, then one button. */
export function LoginSheet() {
  const { asking, closeLogin, login, invite } = useAccount()
  const { toast } = useShare()
  const reduce = useReducedMotion()
  const [busy, setBusy] = useState(false)
  const main = useRef<HTMLButtonElement>(null)
  const back = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!asking) { back.current?.focus?.({ preventScroll: true }); back.current = null; return }
    back.current = document.activeElement as HTMLElement
    main.current?.focus({ preventScroll: true })
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') closeLogin() }
    // coming back from Google with the back button restores this page as it was, button still waiting
    const shown = () => setBusy(false)
    window.addEventListener('keydown', k)
    window.addEventListener('pageshow', shown)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('pageshow', shown) }
  }, [asking]) // eslint-disable-line react-hooks/exhaustive-deps

  const here = `${location.origin}/${invite ? `#friend=${invite}` : ''}`
  const go = async () => {
    setBusy(true)
    if (inApp === 'kakao') { location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}`; setBusy(false); return }
    if (inApp) {
      try { await navigator.clipboard.writeText(here); toast('주소를 복사했어요. 브라우저에 붙여 넣어 주세요') }
      catch { toast('메뉴에서 다른 브라우저로 열어 주세요') }
      setBusy(false)
      return
    }
    if (!(await login())) { setBusy(false); toast('인터넷 연결을 확인하고 다시 눌러 주세요') }
  }

  return (
    <AnimatePresence>
      {asking && (
        <motion.div className="scrim scrim--top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: SHEET_EASE }} onClick={closeLogin}>
          <motion.div className="share login" role="dialog" aria-modal="true" aria-labelledby="login-title"
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%', transition: { duration: 0.2, ease: SHEET_EASE } }}
            transition={{ duration: 0.36, ease: SHEET_EASE }} onClick={e => e.stopPropagation()}>
            <h2 className="share__title" id="login-title">로그인하면 카드가 따라와요</h2>
            <ul className="login__why">
              <li>휴대폰과 컴퓨터에서 같은 보관함을 봐요</li>
              <li>친구와 카드를 주고받아요</li>
            </ul>
            <p className="login__note">
              {inApp
                ? '지금 열린 앱 안에서는 Google 로그인이 막혀 있어요. 브라우저에서 열면 로그인할 수 있어요.'
                : 'Google에서 이름, 이메일, 프로필 사진 주소를 받아요. 친구에게는 이름만 보이고, 보관함에서 언제든 계정을 삭제할 수 있어요.'}
            </p>
            <div className="share__out">
              <button ref={main} type="button" className="act act--primary act--wide" disabled={busy} onClick={() => void go()}>
                {inApp === 'kakao' ? '브라우저에서 열기' : inApp ? '주소 복사하기' : busy ? 'Google로 이동하고 있어요' : 'Google로 로그인하기'}
              </button>
              <button type="button" className="act act--wide act--quiet" onClick={closeLogin}>닫기</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** In the vault: sign in, change the name friends see, sign out, or remove the account. */
export function Account() {
  const { user, name, askLogin, logout, rename, remove } = useAccount()
  const { toast } = useShare()
  const [mode, setMode] = useState<'view' | 'name' | 'remove'>('view')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  if (user === undefined) return null

  const run = async (f: () => Promise<void>, done: string, failed: string) => {
    setBusy(true)
    try { await f(); setMode('view'); toast(done) } catch { toast(failed) } finally { setBusy(false) }
  }
  if (!user) return (
    <section className="account" aria-label="내 계정">
      <p>로그인하면 다른 기기에서도 보관함을 이어서 볼 수 있어요.</p>
      <button type="button" className="act act--primary act--wide" onClick={() => askLogin('vault')}>로그인</button>
    </section>
  )
  return (
    <section className="account" aria-label="내 계정">
      {mode === 'view' && (
        <>
          <p className="account__who"><b>{name}</b><span>{user.email}</span></p>
          <div className="account__actions">
            <button type="button" className="act" onClick={() => { setDraft(name); setMode('name') }}>이름 바꾸기</button>
            <button type="button" className="act" onClick={async () => toast(await logout() ? '로그아웃했어요' : '다시 로그아웃해 주세요')}>로그아웃</button>
            <button type="button" className="link account__remove" onClick={() => setMode('remove')}>계정 삭제</button>
          </div>
        </>
      )}
      {mode === 'name' && (
        <form onSubmit={e => { e.preventDefault(); if (draft.trim()) void run(() => rename(draft.trim()), '이름을 바꿨어요', '인터넷 연결을 확인하고 다시 저장해 주세요') }}>
          <label className="account__field">친구에게 보이는 이름
            <input value={draft} maxLength={20} autoFocus autoComplete="nickname" enterKeyHint="done" onChange={e => setDraft(e.target.value)} />
          </label>
          <div className="confirm__actions">
            <button type="button" className="act" onClick={() => setMode('view')}>닫기</button>
            <button type="submit" className="act act--primary" disabled={busy || !draft.trim()}>저장하기</button>
          </div>
        </form>
      )}
      {mode === 'remove' && (
        <div role="group" aria-label="계정 삭제">
          <p>계정을 삭제할까요? 서버에 있는 카드 기록과 친구가 모두 지워지고 되돌릴 수 없어요.</p>
          <div className="confirm__actions">
            <button type="button" className="act" onClick={() => setMode('view')}>닫기</button>
            <button type="button" className="act act--danger" disabled={busy} onClick={() => void run(remove, '계정을 삭제했어요', '인터넷 연결을 확인하고 다시 눌러 주세요')}>삭제하기</button>
          </div>
        </div>
      )}
    </section>
  )
}
