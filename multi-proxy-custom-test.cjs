const assert = require('node:assert/strict')
const vm = require('node:vm')
const crypto = require('node:crypto')
const council = require('./public/engine/council.js')
const { createRuntime } = require('./public/engine/runtime.js')

function makeRt(fetchFn) {
  return createRuntime({
    card: require('./data/card.json').data,
    preset: require('./data/preset.json'),
    starts: require('./data/start.json'),
    lakes: require('./data/lakes.json'),
    regions: require('./data/regions.json'),
    isBrowser: false,
    rand: n => Math.floor(n / 2),
    uuid: () => crypto.randomUUID(),
    fetchFn,
    evalEngine(src) {
      const ctx = { console }
      ctx.window = ctx
      vm.runInNewContext(src, ctx)
      return {
        E: ctx.HeavyRulesEngine.createEngine(),
        guard: ctx.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries
      }
    }
  })
}

async function main() {
  // ───────── 1. 自创人物：本职部门不空缺 + 旧档自动修复 + 世界书/角色目录全面净化 ─────────
  const seenCalls = []
  const rt1 = makeRt(async (url, opts) => {
    const body = JSON.parse(opts.body)
    seenCalls.push({ url: String(url), headers: opts.headers, body })
    return Response.json({
      choices: [{
        message: {
          content: JSON.stringify({
            title: '书记处夜谈',
            body: '伊万·沃尔科夫翻开会议排程簿，审视在场各位委员。',
            options: ['一', '二', '三', '四'],
            memory: '自创主角已稳住中央书记处。',
            mood: '冷峻',
            dispatch: []
          })
        }
      }]
    })
  })

  let cg = rt1.start({ i: 0, mode: 'bureaucrat', name: '伊万·沃尔科夫', bio: '前大平原党务副手出身的务实派组织官员' })
  assert.equal(cg.sd.主角.姓名, '伊万·沃尔科夫')
  assert.equal(cg.sd.替位原名, '亚历山德拉·格雷戈里')
  assert.equal(cg.departments.secretariat.holder, '伊万·沃尔科夫', '自创人物本职中央书记处应由主角持有而非空缺')
  assert.equal(cg.departments.secretariat.mode, 'native')
  council.syncDepartments(cg)
  assert.equal(cg.departments.secretariat.holder, '伊万·沃尔科夫')
  assert.equal(cg.departments.secretariat.mode, 'native')

  // 验证损坏的自创旧档（已被错误置为 vacant）自动修复
  cg.departments.secretariat = { id: 'secretariat', holder: null, originalOwner: '亚历山德拉·格雷戈里', mode: 'vacant', grantedTurn: 0 }
  council.syncDepartments(cg)
  assert.equal(cg.departments.secretariat.holder, '伊万·沃尔科夫', '旧自创存档误标空缺的本职部门应自动修复')
  assert.equal(cg.departments.secretariat.mode, 'native')

  // 验证进入大模型的世界书、角色目录与临终会面不再残留原人物「格雷戈里」
  cg = await rt1.turn(cg, { kind: '自由讨论', who: '全体在场', text: '清点书记处与七人旧账档案' }, {
    mode: 'single', url: 'https://example.invalid/v1', model: 'test-model', key: 'sk-test',
    style: 'chronicle', tone: 'realist', difficulty: 'normal', pov: 'second'
  })
  assert.ok(seenCalls.length >= 1)
  const narrCall = seenCalls[0].body
  const sysText = narrCall.messages[0].content
  const userObj = JSON.parse(narrCall.messages[1].content)
  assert.ok(sysText.includes('自创替位铁律') && sysText.includes('亚历山德拉·格雷戈里'), '系统提示应注入自创替位铁律')
  const loreJoined = JSON.stringify(userObj.背景 || '')
  assert.ok(!loreJoined.includes('格雷戈里'), '世界书背景中不应再残留被替位原角色姓氏「格雷戈里」')
  assert.ok(loreJoined.includes('伊万·沃尔科夫'), '世界书背景应包含自创主角档案与替换名')
  const dirJoined = JSON.stringify(userObj.人物与副手代号 || [])
  assert.ok(!dirJoined.includes('亚历山德拉·格雷戈里') && dirJoined.includes('伊万·沃尔科夫'), '人物与副手代号应替换为自创主角')
  console.log('1) Custom hero native department & worldbook sanitization OK')

  // ───────── 2. Google Gemini 原生格式 + PG 反代（无 /v1 + SSE 流式响应 + http 内网地址）─────────
  const geminiReqs = []
  const rtGemini = makeRt(async (url, opts) => {
    const u = String(url)
    geminiReqs.push({ url: u, method: opts.method, headers: opts.headers, body: opts.body ? JSON.parse(opts.body) : null })
    if (u.includes('/v1beta/models?')) {
      assert.equal(opts.headers['x-goog-api-key'], 'AIza-test-key')
      return Response.json({
        models: [
          { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] }
        ]
      })
    }
    if (u.includes('/v1beta/models/gemini-2.5-flash:generateContent')) {
      assert.equal(opts.headers['x-goog-api-key'], 'AIza-test-key')
      return Response.json({
        candidates: [{
          content: {
            parts: [
              { thought: true, text: 'internal thinking...' },
              { text: '{"ok":true,"via":"gemini"}' }
            ]
          },
          finishReason: 'STOP'
        }],
        usageMetadata: { totalTokenCount: 123 }
      })
    }
    throw new Error('Unexpected Gemini URL: ' + u)
  })
  const gModels = await rtGemini.listModels({ url: 'https://generativelanguage.googleapis.com/v1beta', key: 'AIza-test-key', apiFormat: 'auto' })
  assert.deepEqual(gModels.models, ['gemini-2.5-flash', 'gemini-2.5-pro'])
  const gReply = await rtGemini.llm({ url: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', key: 'AIza-test-key', apiFormat: 'auto' }, '测试', { a: 1 }, true)
  assert.equal(gReply.ok, true)
  assert.equal(gReply.via, 'gemini')

  // 模拟 PG 反代（局域网 HTTP 根地址未带 /v1，第一次 /chat/completions 返回 404，自动补 /v1 并返回 SSE 流式块）
  const pgUrls = []
  const rtPg = makeRt(async (url, opts) => {
    const u = String(url)
    pgUrls.push(u)
    if (u === 'http://192.168.1.50:2048/chat/completions') {
      return new Response('Not Found', { status: 404 })
    }
    if (u === 'http://192.168.1.50:2048/v1/chat/completions') {
      const sse = [
        'data: {"choices":[{"delta":{"content":"{\\"ok\\":true,"}}]}',
        'data: {"choices":[{"delta":{"content":"\\"proxy\\":\\"pg\\"}"}}]}',
        'data: [DONE]'
      ].join('\n\n')
      return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } })
    }
    throw new Error('Unexpected PG URL: ' + u)
  })
  const pgReply = await rtPg.llm({ url: 'http://192.168.1.50:2048', model: 'gemini-2.5-pro', key: 'pg-token', apiFormat: 'auto' }, '测试', { p: 1 }, true)
  assert.equal(pgReply.ok, true)
  assert.equal(pgReply.proxy, 'pg')
  assert.ok(pgUrls.includes('http://192.168.1.50:2048/v1/chat/completions'), '无 /v1 根地址 404 时应自动补 /v1 重试')
  console.log('2) Google Gemini native API & PG proxy (HTTP LAN + /v1 fallback + SSE) OK')

  // ───────── 3. 多代理 4 项优化：跳过 0 AP/停职空转 + 互看公开动态 + 友军代理助力 + 自主拟案 ─────────
  const wokeAgents = []
  let floorContextSeen = false
  const rtMulti = makeRt(async (url, opts) => {
    const body = JSON.parse(opts.body)
    const userPayload = JSON.parse(body.messages[1].content)
    if (userPayload.姓名) {
      wokeAgents.push(userPayload.姓名)
      if (Array.isArray(userPayload.上轮公开记录) && userPayload.上轮公开记录.some(r => r.n === '露西娅·凯恩')) {
        floorContextSeen = true
      }
      if (userPayload.姓名 === '玛格丽特·霍恩') {
        return Response.json({
          choices: [{
            message: {
              content: JSON.stringify({
                action: '拉票串联',
                bloc: '军方代表团',
                intent: '协助主角稳住军方代表团选票',
                judgment: '值得合作',
                speech: '近卫集群支持合法程序。',
                partner: '维多利亚·兰伯特',
                move: '交易',
                location: '一号官邸',
                proactiveCall: null,
                motion: {
                  type: 'ally_joint_law',
                  title: '近卫后勤与中枢稳定联名案',
                  text: '由霍恩与主角联名提请主席团保障首都防务预算并重申合法交接秩序。',
                  target: ''
                }
              })
            }
          }]
        })
      }
      return Response.json({
        choices: [{
          message: {
            content: JSON.stringify({
              action: '窃听挖料',
              bloc: '内务安全系统',
              intent: '搜集对手把柄',
              judgment: '保持警惕',
              speech: '程序必须从严。',
              partner: '维多利亚·兰伯特',
              move: '密谋',
              location: '灰楼',
              proactiveCall: null,
              motion: null
            })
          }
        }]
      })
    }
    return Response.json({
      choices: [{
        message: {
          content: JSON.stringify({
            title: '多代理博弈回执',
            body: '华盛顿夜色深沉，各方势力在电话与密室内展开博弈。',
            options: ['一', '二', '三', '四'],
            memory: '多代理协同推进。',
            mood: '紧张',
            dispatch: []
          })
        }
      }]
    })
  })

  let mg = rtMulti.start({ i: 0, mode: 'preset' })
  mg.turn = 2
  mg.publicRound = [{ n: '露西娅·凯恩', speech: '保卫部将维持灰楼二级警戒。', action: '', motion: '' }]
  mg.locations['玛格丽特·霍恩'] = '一号官邸'
  mg.sd.主席团成员['玛格丽特·霍恩'].对玩家态度 = 40
  mg.pacts = { '玛格丽特·霍恩': { terms: '共同进退', turn: 1, day: 1 } }
  // 设 3 人 AP 归零、1 人停职，只留霍恩和凯恩为活跃可唤醒代理；霍恩配 3 AP 验证同轮协同拉票与自主拟案兼得
  council.refillRivalAP(mg)
  mg.rivalAP['玛格丽特·霍恩'].cur = 3
  mg.rivalAP['维多利亚·兰伯特'].cur = 0
  mg.rivalAP['埃琳娜·莫罗'].cur = 0
  mg.rivalAP['海因里希·克劳斯'].cur = 0
  mg.restraints = { '帕维尔·斯通': { title: '停职待查', text: '停职', suspended: true, turn: 1, day: 1 } }
  const beforeMilBloc = mg.sd.地方与部门票仓['军方代表团'].倾向

  mg = await rtMulti.turn(mg, { kind: '游说委员', who: '玛格丽特·霍恩', bloc: '中央党务系统', text: '协调军方与党务立场' }, {
    mode: 'multi', url: 'https://example.invalid/v1', model: 'main-m', agent: 'sub-m', key: 'sk-test',
    style: 'chronicle', tone: 'realist', difficulty: 'normal', pov: 'second'
  })

  assert.equal(wokeAgents.length, 2, '应仅唤醒 2 位有 AP 且未停职的委员（跳过 0 AP 与停职空转）')
  assert.ok(wokeAgents.includes('玛格丽特·霍恩') && wokeAgents.includes('露西娅·凯恩'))
  assert.equal(floorContextSeen, true, '多代理应收到上轮议场公开发言与公开动态上下文')
  assert.ok(mg.sd.地方与部门票仓['军方代表团'].倾向 > beforeMilBloc, '友军代理选择拉票串联应真实提升对应票仓倾向')
  assert.ok(mg.log.at(-1).receipts.some(r => r.includes('友军助力') && r.includes('霍恩')), '应生成友军代理协同回执')
  assert.ok(mg.pendingMotion && mg.pendingMotion.title === '近卫后勤与中枢稳定联名案', '应优先采纳代理自主拟定的议案标题')
  console.log('3) Multi-agent optimization (skip 0-AP, floor context, ally execution, custom motion) OK')
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
