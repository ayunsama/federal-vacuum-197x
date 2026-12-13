const assert = require('node:assert/strict')
const f = require('./factions.cjs')

const g = { sd: structuredClone(require('./data/start.json')[0].sd), turn: 0 }
const names = Object.keys(g.sd.主席团成员)
g.links = null
g.profiles = Object.fromEntries(names.map(n => [n, { history: [] }]))
f.init(g, names)
assert.equal(g.links.length, 15)

const e = g.links[0]
e.trust = 30
for (const action of ['结盟', '交易', '密谋', '背叛']) {
  const pair = f.proposal(g, e.a, { partner: e.b, move: action }, () => 0)
  assert.equal(pair.action, action)
  f.settle(g, [{ pair }], () => 60)
  g.turn++
  if (action === '结盟') assert(f.influence(g, e.a, { [e.a]: 0, [e.b]: 30 }) === 8)
}

assert(!e.allied)
assert.ok(e.betrayalEvidence, '背叛后应当生成秘密证据记录')
const pub = f.publicLinks(g)
assert.equal(pub[0].history.length, 2)
assert.ok(pub[0].layer, '关系必须包含四层情报层级字段')
assert.equal(f.investigate(g, e.b), 2)
assert.equal(f.publicLinks(g)[0].history.length, 4)
assert.ok(g.sd.主角.机密档案库[e.betrayalEvidence.key], '调查背叛方后应当将背叛密录收入档案库')
console.log('15 pairs, voting, four actions, 4-layer links & betrayal discovery passed')
