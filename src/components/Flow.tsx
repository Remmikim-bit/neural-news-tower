import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Pause, Play, TrendingDown, TrendingUp, Minus, Sparkles, MoonStar } from 'lucide-react'
import { CATEGORY_LABEL, countTiers, shineOf, tierOf, type Pack } from '../lib/tier'
import { issueOfHeadline, issuesOf, phaseOf, returned, type Issue, type Phase } from '../lib/issues'
import { Sealed, type Breaking } from './Sealed'
import { useStore } from '../store'
import '../flow.css'

const deskAgo = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 2 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전` }
const DAY = ['일', '월', '화', '수', '목', '금', '토']
const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8))}`
const weekday = (d: string) => DAY[new Date(`${d}T00:00:00Z`).getUTCDay()]
const PHASES: { key: Phase; label: string; icon: typeof Play }[] = [
  { key: 'new', label: '새로 떴어요', icon: Sparkles }, { key: 'up', label: '커지고 있어요', icon: TrendingUp }, { key: 'steady', label: '이어지고 있어요', icon: Minus },
  { key: 'down', label: '작아지고 있어요', icon: TrendingDown }, { key: 'quiet', label: '조용해졌어요', icon: MoonStar },
]
const PHASE = Object.fromEntries(PHASES.map(p => [p.key, p])) as Record<Phase, (typeof PHASES)[number]>

/* Invented weights, only to show how a full week would look while there are few real briefings. Never mixed with real ones. */
const SAMPLE_DAYS = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']
const SAMPLE: Issue[] = ([
  ['예시: 관세 협상', 'economy', [3, 5, 8, 14, 18, 13, 9]], ['예시: 반도체 규제', 'tech', [8, 8, 5, 3, 0, 5, 11]], ['예시: 금리 논쟁', 'economy', [5, 9, 9, 6, 3, 0, 0]],
  ['예시: 휴전 회담', 'security', [0, 3, 6, 6, 10, 15, 15]], ['예시: 총선 결과', 'politics', [0, 0, 11, 8, 5, 3, 2]], ['예시: AI 안전', 'tech', [2, 3, 3, 5, 6, 8, 12]],
  ['예시: 유가 합의', 'economy', [6, 3, 2, 0, 0, 0, 0]], ['예시: 태풍 피해', 'society', [0, 0, 0, 9, 5, 2, 0]], ['예시: 국경 분쟁', 'security', [5, 5, 0, 0, 3, 6, 6]],
  ['예시: 특검 수사', 'politics', [0, 2, 3, 3, 5, 5, 8]], ['예시: 신약 승인', 'society', [0, 0, 0, 0, 3, 5, 3]], ['예시: 기후 회의', 'world', [8, 5, 3, 2, 2, 0, 0]],
] as [string, Issue['category'], number[]][]).map(([label, category, weights], i) => ({ id: `sample-${i}`, label, category, items: [], weights }))

export default function Flow({ onOpen }: { onOpen: (p: Pack) => void }) {
  const { archive, setOpenCard, latestDate } = useStore()
  const realDays = useMemo(() => [...new Set(archive.map(x => x.date))].sort().slice(-7), [archive])
  const real = useMemo(() => issuesOf(archive, realDays), [archive, realDays])
  const [mode, setMode] = useState<'real' | 'sample'>('real')
  const sample = mode === 'sample'
  const days = sample ? SAMPLE_DAYS : realDays
  const issues = sample ? SAMPLE : real
  const [at, setAt] = useState<number | null>(null)
  const t = Math.min(at ?? days.length - 1, days.length - 1)
  const [sel, setSel] = useState<string | null>(null)
  const chosen = issues.find(i => i.id === sel) ?? null
  const [playing, setPlaying] = useState(false)
  const [open, setOpen] = useState<Phase | null>(null)
  // headlines from the last day: dots in a "지금" column, never cards
  const [breaking, setBreaking] = useState<Breaking[]>([])
  useEffect(() => { fetch('/api/breaking').then(r => (r.ok ? r.json() : { items: [] })).then(j => setBreaking(j.items ?? [])).catch(() => {}) }, [])
  const news = sample ? [] : breaking
  // the desk (Gemini, every few hours) has the last word; until it has looked, shared words make the join
  const [desk, setDesk] = useState<{ reviewedAt?: string; links: Record<string, { card: string }> }>({ links: {} })
  useEffect(() => { fetch('/breaking/review.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => j?.links && setDesk(j)).catch(() => {}) }, [])
  const checked = useMemo(() => news.map((b): Breaking => {
    const v = desk.links[b.title]
    if (!v) return { ...b, desk: 'auto', issue: issueOfHeadline(b.title, issues)?.id }
    return { ...b, desk: 'ok', issue: v.card ? issues.find(i => i.items.some(x => x.card.id === v.card))?.id : undefined }
  }), [news, desk, issues])
  const linked = useMemo(() => { const m = new Map<string, Breaking[]>(); for (const b of checked) if (b.issue) m.set(b.issue, [...(m.get(b.issue) ?? []), b]); return m }, [checked])
  const [sealed, setSealed] = useState<{ title: string; items: Breaking[] } | null>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => { if (t >= days.length - 1) setPlaying(false); else setAt(t + 1) }, t >= days.length - 1 ? 0 : 1300)
    return () => clearTimeout(id)
  }, [playing, t, days.length])
  const swap = (m: 'real' | 'sample') => { setMode(m); setSel(null); setAt(null); setPlaying(false) }

  if (!latestDate || !days.length) return <div className="page"><h1 className="page__title">이슈 흐름</h1><p className="quiet" aria-busy="true">불러오고 있어요</p></div>
  return (
    <div className="page flow">
      <header className="flow__head">
        <div><h1 className="page__title">이슈 흐름</h1><p className="page__sub">뉴스가 떠서 커지고, 작아져 조용해지기까지를 봐요.</p></div>
        <div className="seg" role="group" aria-label="보여 줄 자료">
          <button type="button" aria-selected={!sample} aria-pressed={!sample} onClick={() => swap('real')}>실제 뉴스</button>
          <button type="button" aria-selected={sample} aria-pressed={sample} onClick={() => swap('sample')}>예시</button>
        </div>
      </header>
      {sample
        ? <p className="flow__note">지어낸 예시예요. 실제 신문이 {realDays.length}일 치라서, 일주일이 쌓이면 어떻게 보이는지 보여 줘요.</p>
        : realDays.length < 4 && <p className="flow__note">실제 신문이 {realDays.length}일 치예요. 날이 쌓일수록 흐름이 길어져요.</p>}

      <div className="flow__bar">
        <button type="button" className="act act--primary" onClick={() => { if (playing) setPlaying(false); else { if (t >= days.length - 1) setAt(0); setPlaying(true) } }}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{playing ? '멈추기' : '흐름 재생하기'}
        </button>
      </div>

      <River days={days} issues={issues} t={t} sel={sel} onSel={id => setSel(s => (s === id ? null : id))} onDay={k => { setPlaying(false); setAt(k) }}
        now={news.length ? { count: news.length, linked, deskAt: desk.reviewedAt, onAll: () => setSealed({ title: `지금 들어온 속보 ${news.length}건`, items: checked }), onIssue: (i: Issue) => setSealed({ title: i.label, items: linked.get(i.id) ?? [] }) } : null} />
      <Sealed title={sealed?.title ?? null} items={sealed?.items ?? []} deskAt={desk.reviewedAt} onClose={() => setSealed(null)} />
      <ul className="flow__legend" aria-label="색 설명">{PHASES.map(p => <li key={p.key}><i data-phase={p.key} aria-hidden="true" />{p.label}</li>)}<li className="flow__how">두께는 그날의 무게예요. 중요한 카드일수록, 여러 신문이 다룰수록 두꺼워요.</li><li className="flow__desk" hidden={!news.length || undefined}><i data-desk="ok" aria-hidden="true" />데스크 확인<i data-desk="auto" aria-hidden="true" />자동 연결{desk.reviewedAt && <span>, 데스크가 {deskAgo(desk.reviewedAt)} 봤어요</span>}</li></ul>

      {chosen && <Detail issue={chosen} days={days} t={t} onCard={setOpenCard} onOpen={onOpen} />}

      <h2 className="flow__title">{md(days[t])} {weekday(days[t])}요일의 이슈 보드</h2>
      <div className="board">
        {PHASES.map(p => {
          const list = issues.filter(i => phaseOf(i.weights, t) === p.key).sort((a, b) => b.weights[t] - a.weights[t] || Math.max(...b.weights) - Math.max(...a.weights))
          const Icon = p.icon
          return (
            <section key={p.key} className="board__col" data-phase={p.key} aria-label={`${p.label} ${list.length}건`}>
              <h3><Icon size={16} aria-hidden="true" />{p.label}<span className="mono">{list.length}</span></h3>
              {list.length === 0 && <p>이 날은 비어 있어요</p>}
              {list.slice(0, open === p.key ? undefined : 8).map(i => (
                <motion.button key={i.id} layout={!reduce} layoutId={reduce ? undefined : `issue-${i.id}`} transition={{ type: 'spring', duration: 0.5, bounce: 0.12 }} type="button" className="ticket" aria-pressed={sel === i.id} onClick={() => setSel(s => (s === i.id ? null : i.id))}>
                  <b>{i.label}</b>
                  <span className="ticket__meta">{CATEGORY_LABEL[i.category]}{returned(i.weights, t) && <em>다시 떴어요</em>}</span>
                  <span className="ticket__foot"><Spark w={i.weights} t={t} /><span>{move(i, t)}</span></span>
                </motion.button>
              ))}
              {list.length > 8 && <button type="button" className="act" onClick={() => setOpen(o => (o === p.key ? null : p.key))}>{open === p.key ? '접기' : `${list.length - 8}건 더 보기`}</button>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** What changed since the briefing before. */
function move(i: Issue, t: number) {
  const now = i.weights[t], was = t > 0 ? i.weights[t - 1] : 0
  if (!now) return `${md0(i.weights, t)}번 쉬었어요`
  return !was ? `무게 ${now}` : now === was ? `무게 ${now} 그대로` : `무게 ${was}에서 ${now}`
}
const md0 = (w: number[], t: number) => { let q = 0; while (q <= t && w[t - q] === 0) q++; return q }

function Spark({ w, t }: { w: number[]; t: number }) {
  const max = Math.max(...w, 1)
  return <svg className="spark" width={w.length * 9} height={24} aria-hidden="true">{w.map((x, k) => <rect key={k} x={k * 9} y={24 - Math.max(2, (x / max) * 24)} width={6} height={Math.max(2, (x / max) * 24)} rx={1.5} data-off={k > t || undefined} data-now={k === t || undefined} />)}</svg>
}

/* ---------------------------------------------------------------- the river: one ribbon an issue, as thick as its weight */
const W = 1168, H = 520, TOP = 8, FLOOR = 440, LEFT = 44, RIGHT = 190, BAR = 10
const SHOW = 14
interface Seg { d: string; phase: Phase; k: number }
interface Ribbon { issue: Issue; segs: Seg[]; bars: { x: number; y: number; h: number; k: number }[]; birth: number }

function layout(issues: Issue[], n: number, slots = n) {
  // a chart of every one-day story is noise: those that last or weigh most are drawn, the board below lists all
  const top = [...issues].sort((a, b) => score(b) - score(a)).slice(0, SHOW)
  const gap = 8
  const sums = Array.from({ length: n }, (_, k) => top.reduce((s, i) => s + i.weights[k], 0))
  const scale = Math.min(...sums.map((s, k) => (FLOOR - TOP - gap * Math.max(0, top.filter(i => i.weights[k]).length - 1)) / Math.max(1, s)), 16)
  const x = (k: number) => (slots === 1 ? LEFT : LEFT + (k * (W - LEFT - RIGHT - BAR)) / (slots - 1))
  const pos = top.map(() => [] as ({ y: number; h: number } | null)[])
  for (let k = 0; k < n; k++) {
    let y = TOP
    const order = top.map((_, j) => j).filter(j => top[j].weights[k] > 0).sort((a, b) => top[b].weights[k] - top[a].weights[k] || (pos[a][k - 1]?.y ?? 999) - (pos[b][k - 1]?.y ?? 999))
    for (let j = 0; j < top.length; j++) pos[j][k] = null
    for (const j of order) { const h = top[j].weights[k] * scale; pos[j][k] = { y, h }; y += h + gap }
  }
  // below the floor: stories that went quiet wait in thin lines, each in its own lane
  const lane = (j: number) => FLOOR + 26 + (j * (H - FLOOR - 34)) / Math.max(1, top.length - 1)
  const at = (j: number, k: number) => pos[j][k] ?? { y: lane(j), h: 2 }
  const band = (x0: number, a: { y: number; h: number }, x1: number, b: { y: number; h: number }) => {
    const m = (x0 + x1) / 2
    return `M${x0},${a.y}C${m},${a.y} ${m},${b.y} ${x1},${b.y}L${x1},${b.y + b.h}C${m},${b.y + b.h} ${m},${a.y + a.h} ${x0},${a.y + a.h}Z`
  }
  const ribbons: Ribbon[] = top.map((issue, j) => {
    const segs: Seg[] = [], birth = issue.weights.findIndex(w => w > 0)
    const p0 = at(j, birth)
    segs.push({ k: birth, phase: 'new', d: band(Math.max(0, x(birth) - 44), { y: p0.y + p0.h / 2, h: 0.5 }, x(birth), p0) })
    for (let k = birth + 1; k < n; k++) {
      const ph = phaseOf(issue.weights, k)
      if (!ph) break
      segs.push({ k, phase: ph, d: band(x(k - 1) + BAR, at(j, k - 1), x(k), at(j, k)) })
    }
    return { issue, segs, birth, bars: issue.weights.flatMap((w, k) => (w ? [{ x: x(k), ...pos[j][k]!, k }] : [])) }
  })
  return { ribbons, x, hidden: issues.length - top.length }
}
const score = (i: Issue) => i.weights.filter(w => w > 0).length * 100 + Math.max(...i.weights) * 3 + i.weights[i.weights.length - 1]

interface Now { count: number; linked: Map<string, Breaking[]>; deskAt?: string; onAll: () => void; onIssue: (i: Issue) => void }
function River({ days, issues, t, sel, onSel, onDay, now }: { days: string[]; issues: Issue[]; t: number; sel: string | null; onSel: (id: string) => void; onDay: (k: number) => void; now: Now | null }) {
  const n = days.length
  // the column after the last briefing holds what is happening now
  const { ribbons, x, hidden } = useMemo(() => layout(issues, n, now ? n + 1 : n), [issues, n, now])
  const xNow = x(n)
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null)
  const hot = tip?.id ?? sel
  const tipped = ribbons.find(r => r.issue.id === tip?.id)
  // labels sit right of the day being looked at, pushed apart where ribbons are thin
  const labels = useMemo(() => {
    const out = ribbons.flatMap(r => { const b = r.bars.find(q => q.k === t); return b ? [{ id: r.issue.id, text: r.issue.label, y: b.y + b.h / 2, at: b.y + b.h / 2 }] : [] }).sort((a, b) => a.y - b.y)
    out.forEach((l, i) => { l.y = Math.max(l.y, i ? out[i - 1].y + 19 : 10) })
    const over = (out.at(-1)?.y ?? 0) - (FLOOR + 6)
    if (over > 0) for (let i = out.length - 1; i >= 0; i--) out[i].y = Math.min(out[i].y, FLOOR + 6 - (out.length - 1 - i) * 19)
    return out
  }, [ribbons, t])
  const lx = (now && t === n - 1 ? xNow : x(t)) + BAR + 12
  // where the graph is wider than the screen, the day being looked at stays in view
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = box.current; if (el) el.scrollTo({ left: (lx / W) * el.scrollWidth - el.clientWidth / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [lx])
  return (
    <div className="river" ref={box}>
      <div className="river__box" onPointerLeave={() => setTip(null)}>
        <div className="flow__days" role="group" aria-label="날짜">
          {days.map((d, k) => <button key={d} type="button" aria-pressed={k === t} style={{ left: `${((x(k) + BAR / 2) / W) * 100}%` }} onClick={() => onDay(k)}><span>{weekday(d)}</span>{md(d)}</button>)}
          {now && <button type="button" className="flow__now" style={{ left: `${((xNow + BAR / 2) / W) * 100}%` }} onClick={now.onAll}><span>지금</span>속보 {now.count}</button>}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="이슈별 흐름 그래프. 아래 이슈 보드에서 같은 내용을 글로 볼 수 있어요.">
          {days.map((d, k) => <line key={d} x1={x(k) + BAR / 2} x2={x(k) + BAR / 2} y1={0} y2={H} className="river__day" data-now={k === t || undefined} />)}
          <line x1={0} x2={W} y1={FLOOR + 10} y2={FLOOR + 10} className="river__floor" />
          {now && <line x1={xNow + BAR / 2} x2={xNow + BAR / 2} y1={0} y2={H} className="river__nowline" />}
          <text x={0} y={H - 2} className="river__quiet">조용해진 이슈</text>
          {ribbons.map(r => (
            <g key={r.issue.id} className="ribbon" role="button" tabIndex={0} aria-pressed={sel === r.issue.id} aria-label={`${r.issue.label}, 무게 ${r.issue.weights.join(', ')}`}
              data-dim={(hot !== null && hot !== r.issue.id) || undefined}
              onClick={() => onSel(r.issue.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(r.issue.id) } }}
              onFocus={() => setTip(null)}
              onPointerMove={e => { const q = e.currentTarget.closest('.river__box')!.getBoundingClientRect(); setTip({ id: r.issue.id, x: e.clientX - q.left, y: e.clientY - q.top }) }}>
              {r.segs.map(s => <path key={s.k} d={s.d} data-phase={s.phase} data-future={s.k > t || undefined} />)}
              {r.bars.map(b => <rect key={b.k} x={b.x} y={b.y} width={BAR} height={Math.max(2, b.h)} rx={2} data-phase={phaseOf(r.issue.weights, b.k) ?? undefined} data-future={b.k > t || undefined} />)}
            </g>
          ))}
          {now && ribbons.map(r => {
            const b = now.linked.get(r.issue.id)
            if (!b) return null
            const last = r.bars.find(q => q.k === n - 1), y = last ? last.y + last.h / 2 : null
            const from = last ? x(n - 1) + BAR : xNow - 40
            const cy = y ?? FLOOR - 4
            return (
              <g key={r.issue.id} className="river__ping" role="button" tabIndex={0} aria-label={`${r.issue.label}에 새 소식 ${b.length}건, ${b.every(x => x.desk === 'ok') ? '데스크 확인' : '자동 연결, 데스크 확인 전'}`} data-desk={b.every(x => x.desk === 'ok') ? 'ok' : 'auto'} data-dim={(hot !== null && hot !== r.issue.id) || undefined}
                onClick={() => now.onIssue(r.issue)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); now.onIssue(r.issue) } }}>
                <line x1={from} y1={cy} x2={xNow + BAR / 2} y2={cy} />
                <circle cx={xNow + BAR / 2} cy={cy} r={14} className="river__hit" />
                <circle cx={xNow + BAR / 2} cy={cy} r={6} className="river__dot" />
                {b.length > 1 && <text x={xNow + BAR / 2} y={cy - 11}>{b.length}</text>}
              </g>
            )
          })}
          <g className="river__labels" aria-hidden="true">
            {labels.map(l => (
              <g key={l.id} data-dim={(hot !== null && hot !== l.id) || undefined}>
                {(Math.abs(l.y - l.at) > 6 || lx > x(t) + BAR + 12) && <line x1={(lx > x(t) + BAR + 12 ? xNow + BAR + 4 : x(t) + BAR)} y1={l.at} x2={lx - 2} y2={l.y} />}
                <text x={lx} y={l.y + 4.5}>{l.text.length > 17 ? `${l.text.slice(0, 16)}…` : l.text}</text>
              </g>
            ))}
          </g>
        </svg>
        {tipped && tip && (
          <div className="river__tip" style={{ transform: `translate(${Math.round(tip.x + 14)}px, ${Math.round(tip.y + 14)}px)` }}>
            <b>{tipped.issue.label}</b>
            <table><tbody>{days.map((d, k) => tipped.issue.weights[k] > 0 && <tr key={d}><th scope="row">{md(d)}</th><td className="mono">{tipped.issue.weights[k]}</td><td>{PHASE[phaseOf(tipped.issue.weights, k)!].label}</td></tr>)}</tbody></table>
          </div>
        )}
      </div>
      {hidden > 0 && <p className="quiet">오래가거나 무거운 이슈 {ribbons.length}건을 그렸어요. 나머지 {hidden}건은 아래 보드에 있어요.</p>}
    </div>
  )
}

/** One issue, day by day. */
function Detail({ issue, days, t, onCard, onOpen }: { issue: Issue; days: string[]; t: number; onCard: (c: Issue['items'][number]['card']) => void; onOpen: (p: Pack) => void }) {
  const cards = issue.items.map(x => x.card), n = countTiers(cards)
  return (
    <section className="issue" aria-label={issue.label} aria-live="polite">
      <div className="issue__head">
        <div><h2>{issue.label}</h2><p>{CATEGORY_LABEL[issue.category]}, 최고 무게 {Math.max(...issue.weights)}, {issue.weights.filter(Boolean).length}일 동안 보도</p></div>
        {cards.length > 0 && <button type="button" className="act" onClick={() => onOpen({ id: `issue-${issue.id}`, date: days[t], label: issue.label, cards, counts: n, shine: shineOf(n), dates: Object.fromEntries(issue.items.map(x => [x.card.id, x.date])) })}>이 흐름 {cards.length}장 넘겨 보기</button>}
      </div>
      <ol>
        {days.map((d, k) => {
          const ph = phaseOf(issue.weights, k)
          return (
            <li key={d} data-phase={ph ?? undefined} data-now={k === t || undefined}>
              <span className="issue__day">{weekday(d)} {md(d)}</span>
              <strong>{ph ? PHASE[ph].label : k < issue.weights.findIndex(w => w > 0) ? '아직 없었어요' : '흐름이 끝났어요'}</strong>
              {issue.items.filter(x => x.date === d).map(x => <button key={x.card.id} type="button" onClick={() => onCard(x.card)}><span className="bx-tier" data-tier={tierOf(x.card)}><b>{tierOf(x.card)}</b></span>{x.card.title}</button>)}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
