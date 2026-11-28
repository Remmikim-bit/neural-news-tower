// GET /api/quotes?set=us|kr|asia|fx[&date=YYYY-MM-DD]
// Live: the latest price, the change from the previous session's close and from the close five sessions back.
// With a date: the close of the last session on or before that date, frozen.
// Served by Vercel as a function and by the Vite dev server through a small middleware.

const SETS = {
  us: ['^IXIC', '^GSPC', '^DJI'],
  kr: ['^KS11', '^KQ11'],
  asia: ['^N225', '^HSI', '000001.SS'],
  fx: ['DX-Y.NYB', 'CNY=X', 'EUR=X', 'KRW=X'],
}

async function quote(sym, date) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=3mo&interval=1d`
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (newsdeck quotes)' } })
  if (!r.ok) throw new Error(`${sym}: HTTP ${r.status}`)
  const x = (await r.json())?.chart?.result?.[0]
  if (!x) throw new Error(`${sym}: no data`)
  const off = x.meta.gmtoffset ?? 0
  const closes = x.indicators?.quote?.[0]?.close ?? []
  const rows = (x.timestamp ?? [])
    .map((t, i) => ({ d: new Date((t + off) * 1000).toISOString().slice(0, 10), c: closes[i] }))
    .filter(row => row.c != null)
  if (!rows.length) throw new Error(`${sym}: empty`)
  let i = rows.length - 1
  if (date) while (i > 0 && rows[i].d > date) i--
  const price = date ? rows[i].c : (x.meta.regularMarketPrice ?? rows[i].c)
  return {
    sym,
    price,
    prev: rows[i - 1]?.c ?? null,
    week: rows[i - 5]?.c ?? null,
    session: rows[i].d,
    time: date ? null : (x.meta.regularMarketTime ?? null),
  }
}

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://local').searchParams
  const set = q.get('set')
  const date = q.get('date')
  const send = (code, body, cache) => {
    res.statusCode = code
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', cache)
    res.end(JSON.stringify(body))
  }
  if (!SETS[set] || (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))) return send(400, { error: 'bad set or date' }, 'no-store')
  const results = await Promise.allSettled(SETS[set].map(s => quote(s, date)))
  const items = results.map((r, k) => (r.status === 'fulfilled' ? r.value : { sym: SETS[set][k], error: String(r.reason?.message ?? r.reason) }))
  const ok = items.some(it => !it.error)
  // a frozen close never changes; live prices are shared by everyone for three seconds
  send(ok ? 200 : 502, { set, frozen: !!date, at: Date.now(), items },
    !ok ? 'no-store' : date ? 'public, s-maxage=86400, max-age=3600' : 'public, s-maxage=3, stale-while-revalidate=20')
}
