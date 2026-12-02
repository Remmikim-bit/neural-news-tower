// node scripts/check-issues.mjs : which cards become one issue, and which phase a day is in
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
const { issuesOf, issueOfHeadline, phaseOf, returned } = await s.ssrLoadModule('/src/lib/issues.ts')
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
// headlines from the wire, against stories already in the deck
{
  const on = (title, d = days[0], o = {}) => ({ card: card(title + d, title, { category: 'world', ...o }), date: d })
  const iss = issuesOf([on('김정은 북한 국무위원장 중국 방문'), on('미 하원 에너지 인프라 인허가 단축 법안 통과', days[0], { category: 'politics' }), on('이란 호르무즈 해협 예인선 공격'), on('러시아 공습으로 키이우 핵심 교량 손상'), on('북한 스위스 외교관 추방', days[1]), on('김정은 경제 시찰', days[1]), on('이스라엘 가자지구 국제군 진입 허용', days[0], { country: { code: 'IL', name: '이스라엘' } }), on('대만 반도체 산업의 급격한 성과')], days)
  const of = t => issueOfHeadline(t, iss)?.label ?? null
  assert.equal(of('중국 권력 심장부 첫 방문한 김정은…트럼프와 동급 예우'), '김정은 북한 국무위원장 중국 방문', 'a name only one story has... or the closest of two')
  assert.equal(of('[속보] 국회 본회의, 1주택 종부세 공제 법안 통과'), null, 'filler words alone')
  assert.equal(of('호르무즈 해협 봉쇄 장기화'), '이란 호르무즈 해협 예인선 공격')
  assert.equal(of('[단독] 북한 유엔대표부, 북미회담 대비 정황'), null, 'a country opening a title')
  assert.equal(of('2000년 이후 첫 반등…반도체 호황이 경제 체력 키웠다'), null, 'a common noun alone')
  assert.equal(issueOfHeadline('모두의 AI로 기차도 예매한다', issuesOf([on('AI 수익성 회의론에 기술주 급락')], days)), null, 'an acronym alone')
  assert.equal(of('교황, 이스라엘 정착민의 서안 지구 성당 방화 규탄'), null, 'a country alone')
  assert.equal(of('러, 키이우 주재 외교관들에 철수 촉구'), null, 'a place inside a title alone')
  assert.equal(of('러시아 공습 키이우 교량'), '러시아 공습으로 키이우 핵심 교량 손상', 'two words')
}
const real = fs.readdirSync('public/decks').filter(f => /^20/.test(f)).flatMap(f => JSON.parse(fs.readFileSync(`public/decks/${f}`, 'utf8')).cards.map(c => ({ card: c, date: f.slice(0, 10) })))
for (const i of issuesOf(real, [...new Set(real.map(x => x.date))].sort()).filter(i => i.items.length > 1)) console.log(i.weights.join('>'), '|', i.items.map(x => x.card.title).join(' / '))
await s.close(); console.log('ok')
