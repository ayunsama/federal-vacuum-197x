const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const FedRuntime = require('./public/engine/runtime.js')
const council = require('./council.cjs')

const card = JSON.parse(fs.readFileSync('data/card.json', 'utf8')).data
const preset = JSON.parse(fs.readFileSync('data/preset.json', 'utf8'))
const starts = JSON.parse(fs.readFileSync('data/start.json', 'utf8'))
const lakes = JSON.parse(fs.readFileSync('data/lakes.json', 'utf8'))
const regions = JSON.parse(fs.readFileSync('data/regions.json', 'utf8'))

let rngState = 19741226
const detRand = n => {
  rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0
  return rngState % n
}

const rt = FedRuntime.createRuntime({
  card,
  preset,
  starts,
  lakes,
  regions,
  isBrowser: false,
  rand: detRand,
  uuid: () => 'test-uuid-' + (++rngState),
  evalEngine: source => {
    const box = { window: {}, console }
    box.globalThis = box.window
    vm.runInNewContext(source, box)
    return {
      E: box.window.HeavyRulesEngine.createEngine(),
      guard: box.window.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries
    }
  }
})

async function main() {
  const demoCfg = { mode: 'demo', style: 'chronicle', difficulty: 'normal', pov: 'second', tone: 'realist' }

  // 1. 高危自由行动前置拦截（不扣 AP、不改存档）
  let g = rt.start({ mode: 'preset', i: 0, scenario: 0, late: 0 })
  const origTurn = g.turn
  const origAp = g.sd.主角.政治资源.AP.当前
  const interceptRes = await rt.turn(g, {
    kind: '自由行动',
    text: '在会议室当场拔枪枪决玛格丽特·霍恩！',
    who: '玛格丽特·霍恩',
    bloc: '中央党务系统'
  }, demoCfg)
  assert.equal(interceptRes.__confirmOnly, true, '高危现场枪决必须先触发风险确认拦截')
  assert.equal(interceptRes.riskPreview.level, 'EXTREME')
  assert.equal(interceptRes.riskPreview.mode, 'execute_public')
  assert.ok(interceptRes.riskPreview.cachedPlan?.atomsSuccess?.length >= 1)
  assert.equal(g.turn, origTurn, '拦截确认不得推进回合')
  assert.equal(g.sd.主角.政治资源.AP.当前, origAp, '拦截确认不得扣除 AP')

  // 2. 确定性现场枪决状态机 + 防诈尸全链路 + 反暴君抢点 + 死因定性
  const receipts = []
  g.sd.主角.政治资源.军警控制 = 62
  const exRes = council.executeSeat(g, '玛格丽特·霍恩', 'public', receipts)
  assert.equal(exRes.ok, true)
  assert.equal(g.sd.主席团成员['玛格丽特·霍恩'].状态, '已处决')
  assert.equal(g.bloodPurgeMode, true)
  assert.equal(g.departments.guards.mode, 'vacant', '被处决委员的部门必须立即释放为空缺')
  assert.ok(g.pendingCoverup && g.pendingCoverup.target === '玛格丽特·霍恩', '现场枪决后必须挂起死因定性待办')
  assert.ok(receipts.some(r => r.includes('现场枪决政敌')), '回执应包含现场枪决播报')
  assert.ok(Object.keys(g.midgameGrabs || {}).length >= 1, '公开枪决同僚后强硬武装派应立刻起兵抢占首都节点')

  // 防诈尸验证：禁止向已处决委员发私聊
  await assert.rejects(
    () => rt.privateChat(g, { who: '玛格丽特·霍恩', message: '喂？' }, demoCfg),
    /已处决.*无法直接私聊/
  )

  // 死因定性（选择 C：肃清反党阴谋集团）
  g = rt.resolveCoverup(g, { target: '玛格丽特·霍恩', choice: 'purge_terror' })
  assert.equal(g.pendingCoverup, null)
  assert.equal(g.executions['玛格丽特·霍恩'].coverStory, 'purge_terror')

  // 3. 秘密处决 + 医疗定性 + 重金封口拆暗雷
  const secReceipts = []
  const secEx = council.executeSeat(g, '埃琳娜·莫罗', 'secret', secReceipts)
  assert.equal(secEx.ok, true)
  assert.equal(g.sd.主席团成员['埃琳娜·莫罗'].状态, '已处决')
  assert.ok((g.coverupBombs || []).some(b => b.type === 'execution_leak' && b.target === '埃琳娜·莫罗' && !b.exploded))

  g.sd.主角.政治资源.秘密资金 = 40
  g = rt.resolveCoverup(g, { target: '埃琳娜·莫罗', choice: 'medical' })
  assert.equal(g.executions['埃琳娜·莫罗'].coverStory, 'medical')
  g = rt.silenceWitness(g, { target: '埃琳娜·莫罗', method: 'bribe' })
  assert.equal(g.executions['埃琳娜·莫罗'].witnessSilenced, true)
  assert.equal((g.coverupBombs || []).some(b => b.type === 'execution_leak' && b.target === '埃琳娜·莫罗' && !b.exploded), false)

  // 4. 血色清洗暗黑结局与反噬结局 + 新勋章校验
  const gWin = structuredClone(g)
  gWin.auth = true
  gWin.ratified = true
  gWin.sd.主角.政治资源.合法性 = 55
  const names = Object.keys(gWin.sd.主席团成员)
  const winEnd = council.evaluateEnding(gWin, names)
  assert.equal(winEnd.id, 'bloody_presidium', '处决多名委员并掌权应触发《血色主席团》暗黑结局')
  assert.ok(winEnd.earnedMedals.includes('iron_executioner'), '应解锁血色肃反勋章')
  assert.ok(winEnd.earnedMedals.includes('coverup_architect'), '应解锁完美封口勋章')
  const moroEp = winEnd.epilogues.find(e => e.name === '埃琳娜·莫罗')
  assert.ok(moroEp.detail.includes('心梗') && moroEp.detail.includes('1988'), '已处决委员后日谈应匹配其官方死因定性')

  const gLose = structuredClone(g)
  gLose.sd.主角.政治资源.合法性 = 0
  const loseEnd = council.evaluateEnding(gLose, names)
  assert.equal(loseEnd.id, 'september_storm_fall', '公开枪决后合法性归零应触发《波托马克河的九月风暴》反噬败局')

  // 5. AI 自由度测试：红机私聊结构化筹码交换 + 受控 worldHook + 政敌 customScheme
  let gAi = rt.start({ mode: 'preset', i: 0, scenario: 0, late: 0 })
  gAi.sd.主角.政治资源.政治资本 = 35
  const capBefore = gAi.sd.主角.政治资源.政治资本
  const dosBefore = Object.keys(gAi.sd.主角.机密档案库 || {}).length
  gAi = await rt.privateChat(gAi, { who: '维多利亚·兰伯特', message: '我们来谈一笔卷宗与筹码的秘密交易吧' }, demoCfg)
  assert.ok(gAi.pendingDeals['维多利亚·兰伯特'], '私聊谈及筹码交易应生成结构化 pendingDeals')
  gAi = await rt.privateChat(gAi, { who: '维多利亚·兰伯特', action: 'acceptDeal' }, demoCfg)
  assert.equal(gAi.pendingDeals['维多利亚·兰伯特'], undefined)
  assert.equal(gAi.sd.主角.政治资源.政治资本, capBefore - 10, '签署密约应确定性扣除 10 政治资本')
  assert.ok(Object.keys(gAi.sd.主角.机密档案库 || {}).length >= dosBefore + 1, '签署密约应确定性交付对方核验卷宗')

  // 受控 worldHook 冷却与处置
  const hkReceipts = []
  const hk1 = council.applyAiWorldHook(gAi, {
    type: 'witness_defect',
    title: '灰楼夜班译电员秘密投诚',
    detail: '一名掌握凯恩监听抄件的译电员半夜致电请求庇护，愿交出原件。',
    targetSeat: '露西娅·凯恩'
  }, hkReceipts)
  assert.ok(hk1 && hk1.status === 'active')
  const hkDup = council.applyAiWorldHook(gAi, {
    type: 'rumor_wave',
    title: '同轮违规塞入第二条钩子',
    detail: '应被 3 轮冷却规则严格拦截'
  }, hkReceipts)
  assert.equal(hkDup, null, 'worldHook 必须严格遵守 3 轮冷却限制')
  gAi = rt.resolveHook(gAi, { hookId: hk1.id, choice: 'exploit' })
  assert.equal(gAi.worldHooks.find(x => x.id === hk1.id).status, 'resolved')

  // 政敌轻量奇谋 customScheme（循环掷骰验证 plant_fake_dossier 成功投递待核验假卷宗）
  let fakePlanted = false
  for (let k = 0; k < 20 && !fakePlanted; k++) {
    const r = council.resolveRivalCustomScheme(gAi, '露西娅·凯恩', {
      op: 'plant_fake_dossier',
      target: '玛格丽特·霍恩',
      detail: '伪造装甲师私调油料清单钓鱼栽赃'
    }, detRand, [])
    if (r?.success) fakePlanted = true
  }
  assert.equal(fakePlanted, true, '政敌轻量奇谋 plant_fake_dossier 应可确定性成功')
  assert.ok(Object.keys(gAi.sd.主角.机密档案库).some(k => k.includes('匿名密报')), '档案库应出现政敌投递的待核验匿名假卷宗')

  console.log('ALL execution, coverup, high-risk confirmation & AI freedom tests PASSED!')
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
