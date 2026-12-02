// node scripts/check-breaking.mjs : what of a Google News feed reaches the page
import assert from 'node:assert/strict'
import { parse } from '../api/breaking.js'
const now = Date.parse('2026-12-02T13:00:00Z')
const item = (title, link, date, source = '연합뉴스') => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><source url="https://x">${source}</source></item>`
const got = parse([
  item('A &amp; B &quot;말&quot; &#39;요&#39; - 연합뉴스', 'https://news.google.com/rss/articles/1', 'Wed, 02 Dec 2026 12:00:00 GMT'),
  item('링크가 다른 곳 - 연합뉴스', 'javascript:alert(1)', 'Wed, 02 Dec 2026 12:00:00 GMT'),
  item('하루 지난 소식 - 연합뉴스', 'https://news.google.com/rss/articles/2', 'Tue, 01 Dec 2026 12:00:00 GMT'),
  item('시각이 없는 소식', 'https://news.google.com/rss/articles/3', ''),
  item('출처 이름이 특수문자 - A.B (C)', 'https://news.google.com/rss/articles/4', 'Wed, 02 Dec 2026 11:00:00 GMT', 'A.B (C)'),
  item('<![CDATA[<b>굵게</b>]]>', 'https://news.google.com/rss/articles/5', 'Wed, 02 Dec 2026 11:00:00 GMT', ''),
].join(''), now)
assert.deepEqual(got.map(x => x.title), ['A & B "말" \'요\'', '출처 이름이 특수문자', '<b>굵게</b>'])   // React prints the last as text
assert.ok(got.every(x => x.topic === 'world'))
assert.equal(parse(item('경제 - 연합뉴스', 'https://news.google.com/x', 'Wed, 02 Dec 2026 12:00:00 GMT'), now, 'business')[0].topic, 'business')
assert.deepEqual(got.map(x => x.link), ['https://news.google.com/rss/articles/1', 'https://news.google.com/rss/articles/4', 'https://news.google.com/rss/articles/5'])
console.log('ok')
