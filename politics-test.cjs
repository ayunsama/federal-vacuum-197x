const fs = require('fs'), assert = require('assert/strict'), os = require('os'), path = require('path'), http = require('http')
const tmp = process.env.FED_SAVES = fs.mkdtempSync(path.join(os.tmpdir(), 'fed-council-'))
process.env.PORT = '19780'
require('./server.cjs')
const file = tmp + '/slot1.json', saved = () => JSON.parse(fs.readFileSync(file))
const requests = []
const mock = http.createServer(async (q, r) => {
  let raw = ''; for await (const c of q) raw += c
  const msg = JSON.parse(raw).messages, obj = JSON.parse(msg[1].content)
  requests.push(obj)
  const v = obj.姓名 ? { intent: '巩固地方支持', judgment: '谨慎观望', speech: '我希望看到细目。', action: '拉票串联', bloc: '中央党务系统' } : { body: '记录员停下了笔。', options: ['继续'] }
  r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(v) } }] }))
}).listen(19781, '127.0.0.1')

async function api(op, o = {}) {
  const r = await fetch('http://127.0.0.1:19780/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...o }) }), a = await r.json()
  if (!r.ok) throw Error(a.error)
  return a
}

;(async () => {
  let g = await api('start', { i: 0, mode: 'preset' }), names = Object.keys(g.seats)
  const act = async (kind, more = {}) => g = await api('turn', { turn: g.turn, id: g.id, kind, who: names[1], bloc: '中央党务系统', ...more })
  assert(!g.profiles)

  // 验证 6 段日程与 8 渠道简报
  assert.equal(g.schedule.items.length, 6)
  assert.equal(g.bulletins[0].channels.length, 8)
  assert.ok(g.chains.length >= 2)

  const key = Object.keys(g.sd.主角.机密档案库)[0]
  await act('交易卷宗', { file: key })
  assert.equal(g.sd.主角.机密档案库[key].转交, names[1])
  assert.ok(Array.isArray(g.log.at(-1).deltas) && g.log.at(-1).deltas.length > 0)
  await assert.rejects(act('公开卷宗', { file: key }))
  g = await api('load')
  assert(g.sd.主角.密谋承诺[names[1]])

  await api('config', { cfg: { mode: 'demo', difficulty: 'story' } })
  const sBefore = saved()
  sBefore.sd.主角.属性.手腕 = 30
  sBefore.sd.主角.属性.机密 = 30
  sBefore.sd.主角.属性.威望 = 30
  fs.writeFileSync(file, JSON.stringify(sBefore))
  g = await api('load')
  for (let r = 0; r < 3 && !g.seats[names[2]].conditionMet; r++) await act('起草修正案', { who: names[2] })
  assert.ok(g.motion.version >= 2 && g.motion.clauses.some(c => c.by === names[2]))
  assert.ok(g.seats[names[2]].conditionMet)

  await act('主席团表决')
  const v = g.sessions[0]
  console.log(v)
  assert.equal(v.votes[names[1]], '赞成')
  assert.equal(v.yes + v.no + v.abstain, 7)
  assert.ok(v.reasons && v.reasons[names[1]])
  assert(!g.sd.主角.密谋承诺[names[1]])

  // 验证地方争取与地方稳控
  await act('争取地方', { region: g.provinces[1].name })
  assert.equal(g.provinces[1].visits, 1)
  assert(g.provinces[1].score !== g.provinces[2].score)
  await act('地方稳控', { region: g.provinces[0].name })
  assert.ok(g.provinces[0].industry >= 50)

  // 验证卷宗核验与伪造反噬 / 销毁
  const xFake = saved()
  xFake.sd.主角.机密档案库['黑市伪造密件'] = {
    目标: names[3], 摘要: '来路不明的伪造电文', 可信度: 42, 已使用: false,
    可能伪造: true, 证据链: '权力越界与密谋链', 链序: 3
  }
  const legBefore = xFake.sd.主角.政治资源.合法性
  fs.writeFileSync(file, JSON.stringify(xFake))
  g = await api('load')
  for (let r = 0; r < 3 && !g.sd.主角.机密档案库['黑市伪造密件'].已核验; r++) await act('核验卷宗', { file: '黑市伪造密件' })
  assert.equal(g.sd.主角.机密档案库['黑市伪造密件'].已核验, true)
  assert.equal(g.sd.主角.机密档案库['黑市伪造密件'].伪造确认, true)
  await act('销毁卷宗', { file: '黑市伪造密件' })
  assert.equal(g.sd.主角.机密档案库['黑市伪造密件'].已销毁, true)

  // 验证公开伪造卷宗反噬合法性 -12
  const xLeakFake = saved()
  xLeakFake.sd.主角.机密档案库['未经核验伪件'] = {
    目标: names[3], 摘要: '存疑信件', 可信度: 45, 已使用: false, 可能伪造: true
  }
  const leg2 = xLeakFake.sd.主角.政治资源.合法性
  fs.writeFileSync(file, JSON.stringify(xLeakFake))
  g = await api('load')
  await act('公开卷宗', { file: '未经核验伪件' })
  assert.ok(g.sd.主角.政治资源.合法性 <= Math.max(0, leg2 - 12))
  assert.ok(g.log.at(-1).receipts.some(r => r.includes('反噬')))

  await act('公开卷宗', { file: '大清洗旧账' })
  assert(g.sd.主角.机密档案库['大清洗旧账'].已使用)

  // 验证存档导出/导入
  const exported = await api('export')
  assert.ok(exported.save?.sd?.主角)
  g = await api('import', { save: exported.save })
  assert.ok(g.id)

  // 验证多代理模式
  const cfg = { mode: 'multi', model: 'test', url: 'http://127.0.0.1:19781/v1' }
  await api('config', { cfg })
  await act('游说委员')
  assert.equal(requests.length, 7)
  assert(requests.filter(q => Array.isArray(q.独立记忆?.history) && q.独立记忆.history.length > 0).length >= 1)
  assert.equal(g.seats[names[0]].speech, '我希望看到细目。')
  g = await api('load')
  await act('休整')
  assert(requests.slice(7).filter(a => a.独立记忆?.judgment === '谨慎观望').length === 6)
  await api('config', { cfg: { mode: 'demo' } })
  for (let i = 0; i < 4; i++) await act('休整')
  assert(g.bulletins.length >= 2)

  // 验证中央全会表决
  const x = saved(); x.auth = true; Object.assign(x.sd.世界状态, { 天数: 7, 当前阶段: '中央全会决战', 治丧倒计时小时: 24 })
  fs.writeFileSync(file, JSON.stringify(x))
  await act('全会表决')
  const z = g.sessions.at(-1); console.log(z.detail)
  assert(z.yes + z.no + z.abstain === 120)
  for (const p of g.provinces) assert(z.detail.includes(p.name))
  assert.equal(Object.values(g.sd.地方与部门票仓).reduce((n, p) => n + p.席位, 0), 120)

  // 验证纯前端浏览器同构 evalEngine 路径（new Function 沙箱）
  const { createRuntime } = require('./public/engine/runtime.js')
  const webRt = createRuntime({
    card: require('./data/card.json').data,
    preset: require('./data/preset.json'),
    starts: require('./data/start.json'),
    lakes: require('./data/lakes.json'),
    regions: require('./data/regions.json'),
    isBrowser: true,
    rand: n => Math.floor(Math.random() * n),
    uuid: () => require('crypto').randomUUID(),
    evalEngine: source => {
      const sandboxWin = {}
      new Function('window', 'globalThis', 'console', source)(sandboxWin, sandboxWin, console)
      return { E: sandboxWin.HeavyRulesEngine.createEngine(), guard: sandboxWin.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries }
    }
  })
  const wg = webRt.start({ i: 0, mode: 'preset' })
  const wv = webRt.view(wg)
  assert.equal(wv.schedule.items.length, 6)
  assert.equal(wv.bulletins[0].channels.length, 8)
  console.log('All checks passed (including v0.6-v0.8 & browser runtime parity)')
})().then(() => process.exit(0), e => { console.error(e); process.exit(1) })
