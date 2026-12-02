// GET /api/breaking : the last day's world and business headlines from Google News (Korean edition).
// Only the headline, the outlet, the time and Google's link go to the page: nothing is summarized or copied.
// Served by Vercel as a function and by the Vite dev server through a small middleware.

// world first: the business feed is mostly Korean economy, kept for the joins but not offered as a new story
const FEEDS = ['WORLD', 'BUSINESS'].map(t => [t.toLowerCase(), `https://news.google.com/rss/headlines/section/topic/${t}?hl=ko&gl=KR&ceid=KR:ko`])
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const text = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m).trim()

export function parse(xml, now = Date.now(), topic = 'world') {
  const out = []
  for (const [, it] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = tag => text(it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '')
    const source = get('source'), link = get('link'), at = Date.parse(get('pubDate'))
    // Google adds " - outlet" to every title
    const title = get('title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '')
    if (!title || !/^https:\/\/news\.google\.com\//.test(link) || !(at > now - 864e5 && at < now + 36e5)) continue
    out.push({ title: title.slice(0, 160), source: source.slice(0, 40), link, at, topic })
  }
  return out
}

export default async function handler(req, res) {
  const send = (code, body, cache) => {
    res.statusCode = code
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', cache)
    res.end(JSON.stringify(body))
  }
  const got = await Promise.allSettled(FEEDS.map(async ([topic, u]) => {
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (newsdeck)' }, signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return parse(await r.text(), Date.now(), topic)
  }))
  const seen = new Set()
  const items = got.flatMap(g => (g.status === 'fulfilled' ? g.value : [])).sort((a, b) => b.at - a.at)
    .filter(x => !seen.has(x.title) && seen.add(x.title)).slice(0, 40)
  const ok = got.some(g => g.status === 'fulfilled')
  // everyone shares one copy for ten minutes
  send(ok ? 200 : 502, { at: Date.now(), items }, ok ? 'public, s-maxage=600, stale-while-revalidate=1800' : 'no-store')
}
