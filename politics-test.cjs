const fs = require('fs'), assert = require('assert/strict'), os = require('os'), path = require('path'), http = require('http')
const tmp = process.env.FED_SAVES = fs.mkdtempSync(path.join(os.tmpdir(), 'fed-council-'))
process.env.PORT = '19780'
require('./server.cjs')
const file = tmp + '/slot1.json', saved = () => JSON.parse(fs.readFileSync(file))
const requests = []
let agentCount = 0, peak = 0, draftSponsor
const mainHits = [], agentHits = []
const agentMock = http.createServer(async (q, r) => {
  let raw = ''; for await (const c of q) raw += c
  const body = JSON.parse(raw)
  agentHits.push({ auth: q.headers.authorization || '', model: body.model })
  r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ ok: true }) } }] }))
}).listen(19782, '127.0.0.1')
const mock = http.createServer(async (q, r) => {
  let raw = ''; for await (const c of q) raw += c
  const msg = JSON.parse(raw).messages, obj = JSON.parse(msg[1].content)
  if (obj.test === true) {
    mainHits.push({ auth: q.headers.authorization || '', model: JSON.parse(raw).model })
    r.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ ok: true }) } }] }))
    return
  }
  requests.push(obj)
  let v
  if (obj.提案原文 && obj.部门及在任掌管者对照) {
    // 模拟 AI 议案解析器犯错：把“停止内务部职权”误锁成第一席格雷戈里
    v = {
      title: '关于停止内务部职权并定性双规的决议',
      summary: '停止内务部一切职权并依法双规审查',
      isAuth: false, isAmendment: false, isRestraint: true, isPurge: true,
      targets: ['亚历山德拉·格雷戈里']
    }
  } else if (obj.姓名) {
    peak = Math.max(peak, ++agentCount)
    await new Promise(resolve => setTimeout(resolve, 60))
    agentCount--
    v = { motion: obj.姓名 === draftSponsor ? { type: 'ally_joint_law', title: '联合保供案' } : null, intent: '巩固地方支持', judgment: '谨慎观望', speech: '我希望看到细目。', action: '拉票串联', bloc: '中央党务系统' }
  } else {
    v = { body: '记录员停下了笔。', options: ['继续'] }
  }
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
  const fixture = saved()
  const [sponsor, friend, idle] = names
  draftSponsor = sponsor
  fixture.motionPeriod = null
  fixture.pendingMotion = null
  fixture.motionCooldowns = {}
  fixture.locations[sponsor] = '联邦大厦'
  for (const n of names) {
    fixture.rivalAP[n].cur = n === idle ? 0 : 1
    fixture.sd.主席团成员[n].对玩家态度 = [sponsor, friend].includes(n) ? 60 : -50
    delete fixture.pacts[n]
  }
  fixture.sd.地方与部门票仓['中央党务系统'].倾向 = 0
  fs.writeFileSync(file, JSON.stringify(fixture))
  await act('游说委员')
  const agents = requests.filter(q => q.姓名)
  assert.equal(agents.length, 5)
  assert.equal(peak, 5)
  assert(!agents.some(q => q.姓名 === idle))
  assert(agents.some(q => q.独立记忆.history.length > 0))
  assert.equal(g.seats[sponsor].speech, '我希望看到细目。')
  const after = saved()
  assert.equal(after.pendingMotion.title, '联合保供案')
  assert.equal(after.rivalAP[sponsor].cur, 0)
  assert(g.log.at(-1).receipts.some(r => r.includes('友军助力') && r.includes(friend)))
  assert.equal(names.slice(3).filter(n => after.profiles[n].history.some(x => x.startsWith('第' + after.turn + '轮 · 拉票串联'))).length, 2)
  // 敌对委员可以点名限制另一席，非法目标不扣费，表决通过后只约束目标。
  const council = require('./council.cjs')
  const rival = structuredClone(fixture)
  const [author, target] = names.slice(3)
  rival.locations[author] = '联邦大厦'
  rival.links = []
  rival.restraints = {}
  rival.sessions = []
  for (const seat of Object.values(rival.sd.主席团成员)) seat.对玩家态度 = -80
  const propose = target => council.submitAgentMotion(rival, [
    { n: author, motion: { type: 'rival_restraint', title: '军委调令联署案', target } }
  ], () => 0)
  assert.equal(propose(author), null)
  assert.equal(propose('未知委员'), null)
  assert.equal(rival.rivalAP[author].cur, 1)
  assert.equal(propose(target).target, target)
  assert.equal(rival.rivalAP[author].cur, 0)
  rival.turn++
  assert(council.resolveRivalMotion(rival, names, '赞成', '', () => 0).passed)
  assert.deepEqual(Object.keys(rival.restraints), [target])
  const offset = requests.length
  after.rivalAP[friend].cur = 1
  fs.writeFileSync(file, JSON.stringify(after))
  g = await api('load')
  await act('休整')
  const next = requests.slice(offset).find(q => q.姓名 === friend)
  assert.equal(next.独立记忆.judgment, '谨慎观望')
  assert(!next.上轮公开记录.some(row => row.n === friend))
  assert(next.上轮公开记录.some(row => row.n === sponsor && row.motion === '联合保供案' && row.speech === '我希望看到细目。'))
  assert(!JSON.stringify(next.上轮公开记录).includes('谨慎观望'))
  g = await api('import', { save: exported.save })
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

  // 验证 2026.12.17 规则修复回归：平叛防误判友军反叛、内务部双规不误锁第一席格雷戈里、叛将开会不瞬移回官邸
  const councilLib = require('./public/engine/council.js')
  const names7 = Object.keys(wg.sd.主席团成员)
  const kg = webRt.start({ i: 5, mode: 'preset' }) // 克劳斯视角
  kg.eve = { active: false }
  kg.sd.世界状态.地点 = '一号官邸'
  kg.locations['露西娅·凯恩'] = '灰楼'
  kg.locations['亚历山德拉·格雷戈里'] = '联邦大厦'
  kg.midgameGrabs = {
    '露西娅·凯恩': { turn: 16, node: '灰楼', unit: '凯恩内卫警备旅', reason: 'desperation', cleared: false }
  }
  kg.sd.战区 = { '灰楼': { 归属: '凯恩内卫警备旅', 单位: { '凯恩内卫警备旅': { 兵力: 65, 士气: 53, 断补: false, 主导: '露西娅·凯恩' } } } }

  // 1) 主席团表决 / 议场发言默认通过加密红机专线就地接入，不强行瞬移调人；仅明确正式召集（summon=true）时才令未割据/未停职者赶赴会场，叛将依然留在据点
  const remoteAlerts = councilLib.updateLocations(kg, names7, [], '主席团表决', false, false, false)
  assert.equal(kg.locations['露西娅·凯恩'], '灰楼')
  assert.equal(kg.locations['亚历山德拉·格雷戈里'], '联邦大厦')
  assert.ok(remoteAlerts.some(a => a.includes('红机专线接入') && a.includes('格雷戈里')))
  const summonAlerts = councilLib.updateLocations(kg, names7, [], '主席团表决', false, false, true)
  assert.equal(kg.locations['露西娅·凯恩'], '灰楼')
  assert.equal(kg.locations['亚历山德拉·格雷戈里'], '一号官邸')
  assert.ok(summonAlerts.some(a => a.includes('露西娅·凯恩') && a.includes('远程接入')))

  // 2) 提案针对“停止内务部一切权力并双规”，即使下拉默认 who 为格雷戈里且 AI 幻觉错填 targets=['亚历山德拉·格雷戈里']，也必须纠偏锁定凯恩
  let g2 = await api('start', { i: 5, mode: 'preset', overwrite: true })
  const d2 = saved()
  d2.eve = { active: false }
  for (const [n, a] of Object.entries(d2.sd.主席团成员)) {
    if (n !== '露西娅·凯恩') a.对玩家态度 = 45
  }
  d2.sd.主席团成员['露西娅·凯恩'].对玩家态度 = -65
  fs.writeFileSync(file, JSON.stringify(d2))
  await api('config', { cfg: { mode: 'single', url: 'http://127.0.0.1:19781/v1', model: 'mock', key: 'sk-test' } })
  const reqStart = requests.length
  g2 = await api('turn', {
    turn: d2.turn,
    id: d2.id,
    kind: '主席团表决',
    who: '亚历山德拉·格雷戈里',
    bloc: '中央党务系统',
    text: '我先启动表决，要求直接停止内务部一切权力，定性为叛党分子，直接将其双规'
  })
  const after2 = saved()
  const motionReq = requests.slice(reqStart).find(x => x.提案原文 && x.部门及在任掌管者对照)
  assert.ok(motionReq, '主席团表决解析应向模型传入部门及在任掌管者对照表')
  assert.equal(motionReq.部门及在任掌管者对照.find(x => x.部门 === '国家保卫部')?.当前掌管者, '露西娅·凯恩')
  const pEv = after2.log.at(-1).events.find(e => e.type === 'purge')
  assert.ok(pEv && pEv.target === '露西娅·凯恩', '停止内务部双规应精确锁定露西娅·凯恩而非格雷戈里')
  assert.ok(!after2.restraints?.['亚历山德拉·格雷戈里'], '格雷戈里不应被误加停职或程序约束')
  assert.equal(after2.departments.secretariat.holder, '亚历山德拉·格雷戈里', '书记处不应被误置空缺')
  await api('config', { cfg: { mode: 'demo' } })

  // 验证「副模型 API」：副模型可配置独立接口地址与独立密钥，且不污染主模型请求，密钥不回显
  const MAIN_URL = 'http://127.0.0.1:19781/v1', AGENT_URL = 'http://127.0.0.1:19782/v1'
  await api('test', { cfg: { url: MAIN_URL, model: 'main-m', agent: 'agent-m', key: 'sk-main', agentUrl: AGENT_URL, agentKey: 'sk-agent', testAgent: true } })
  assert.equal(agentHits.at(-1).auth, 'Bearer sk-agent')
  assert.equal(agentHits.at(-1).model, 'agent-m')
  const mainBefore = mainHits.length
  await api('test', { cfg: { url: MAIN_URL, model: 'main-m', agent: 'agent-m', key: 'sk-main', agentUrl: AGENT_URL, agentKey: 'sk-agent', testAgent: false } })
  assert.equal(mainHits.length, mainBefore + 1)
  assert.equal(mainHits.at(-1).auth, 'Bearer sk-main')
  assert.equal(mainHits.at(-1).model, 'main-m')
  const savedCfg = await api('config', { cfg: { mode: 'single', url: MAIN_URL, model: 'main-m', agent: 'agent-m', key: 'sk-main', agentUrl: AGENT_URL, agentKey: 'sk-agent' } })
  assert.equal(savedCfg.agentUrl, AGENT_URL)
  assert.equal(savedCfg.hasAgentKey, true)
  assert.equal(savedCfg.agentKey, undefined)
  assert.ok(!JSON.stringify(savedCfg).includes('sk-agent'))
  // 已保存的副模型密钥在留空重测时沿用
  const agentBefore = agentHits.length
  await api('test', { cfg: { url: MAIN_URL, model: 'main-m', agent: 'agent-m', agentUrl: AGENT_URL, testAgent: true } })
  assert.equal(agentHits.length, agentBefore + 1)
  assert.equal(agentHits.at(-1).auth, 'Bearer sk-agent')
  // 席位解析：未指定独立模型的席位沿用副模型接口，指定了独立模型的席位走主接口
  const symCfg = { url: MAIN_URL, key: 'sk-main', model: 'main-m', agent: 'agent-m', agentUrl: AGENT_URL, agentKey: 'sk-agent', seatModels: [{ model: '', url: '', key: '' }, { model: 'own-m', url: '', key: '' }] }
  const s0 = webRt.resolveSeatConfig(symCfg, 0, 0), s1 = webRt.resolveSeatConfig(symCfg, 1, 0)
  assert.equal(s0.url, AGENT_URL); assert.equal(s0.key, 'sk-agent'); assert.equal(s0.model, 'agent-m')
  assert.equal(s1.url, MAIN_URL); assert.equal(s1.key, 'sk-main'); assert.equal(s1.model, 'own-m')
  // 清空副接口并恢复演示模式
  const clearedCfg = await api('config', { cfg: { mode: 'demo', url: MAIN_URL, model: 'main-m', agentUrl: '', clearAgent: true } })
  assert.equal(clearedCfg.hasAgentKey, false)
  assert.equal(clearedCfg.agentUrl, '')
  // 3) 玩家军推正当平叛打回灰楼后，友好且刚提同盟提案的霍恩（态度 +37）绝不会莫名触发 player_blitz 抢占三号桥
  kg.sd.战区['灰楼'].归属 = '进攻部队'
  kg.sd.战区['灰楼'].rebelCleared = true
  kg.sd.主席团成员['玛格丽特·霍恩'].对玩家态度 = 37
  kg.pendingMotion = { id: 'ally_1', sponsor: '玛格丽特·霍恩', isAlly: true, title: '联名限制格雷戈里系越权法案' }
  const blitzRec = []
  councilLib.syncMidgameGrabs(kg, blitzRec, false)
  const blitzRes = councilLib.checkPlayerBlitzCounter(kg, blitzRec)
  assert.equal(blitzRes, null)
  assert.ok(!kg.midgameGrabs['玛格丽特·霍恩'], '正当平叛灰楼后不应触发友好霍恩反叛抢点')

  console.log('All checks passed (including v0.6-v0.8, browser parity & 197X bugfix regressions)')
})().then(() => process.exit(0), e => { console.error(e); process.exit(1) })
