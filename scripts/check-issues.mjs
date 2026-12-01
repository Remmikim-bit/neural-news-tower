// node scripts/check-issues.mjs : which cards become one issue, and which phase a day is in
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
const { issuesOf, phaseOf, returned } = await s.ssrLoadModule('/src/lib/issues.ts')
const phases = w => w.map((_, t) => phaseOf(w, t))
assert.deepEqual(phases([0, 3, 5, 5, 2, 0, 4]), [null, 'new', 'up', 'steady', 'down', 'quiet', 'up'])
assert.deepEqual(phases([5, 0, 0, 0, 0, 2]), ['new', 'quiet', 'quiet', 'quiet', null, 'up'])
assert.deepEqual(phases([0, 0]), [null, null])
assert.equal(returned([5, 0, 2], 2), true); assert.equal(returned([0, 5], 1), false); assert.equal(returned([5, 3], 1), false)
const card = (id, title, o = {}) => ({ id, title, topic: title, attention: 'B', category: 'tech', types: ['ai'], perspectives: [{ outlet: 'FT', take: '' }], ...o })
const days = ['2026-12-01', '2026-12-02']
const group = cards => issuesOf(cards.map(([c, d]) => ({ card: c, date: d })), days)
assert.equal(group([[card('a', '젠슨 황 복귀에도 의혹 확산'), days[0]], [card('b', '젠슨 황, 청문회 앞두고 모의 청문'), days[1]]]).length, 1, 'a name in common')
assert.equal(group([[card('a', '미국 정부 관세 발표'), days[0]], [card('b', '미국 정부 낙태 발표'), days[1]]]).length, 2, 'filler words do not join stories')
assert.equal(group([[card('a', '가나다', { storyline: 'x', category: 'economy' }), days[0]], [card('b', '라마바', { storyline: 'x' }), days[1]]]).length, 1, 'storyline')
const two = group([[card('a', '가나다'), days[0]], [card('b', '라마바', { event: 'a', attention: 'R', perspectives: [{ outlet: 'NYT', take: '' }] }), days[0]]])
assert.deepEqual([two.length, two[0].weights], [1, [3 + 8 + 1, 0]], 'weights add tiers and a second paper')
const real = fs.readdirSync('public/decks').filter(f => /^20/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(`public/decks/${f}`, 'utf8')).cards.map(c => ({ card: c, date: f.slice(0, 10) })))
for (const i of issuesOf(real, [...new Set(real.map(x => x.date))].sort()).filter(i => i.items.length > 1)) console.log(i.weights.join('>'), '|', i.items.map(x => x.card.title).join(' / '))
await s.close(); console.log('ok')
