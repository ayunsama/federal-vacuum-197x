/**
 * 浏览器直连纯前端宿主适配器（用于 GitHub Pages 等无 Node 后端的静态 Web 直链部署）
 * 自动从相对路径加载 ./data/*.json，在浏览器内存中执行同构规则引擎，并用 localStorage 持久化 3 个存档槽位。
 */
(function (root) {
  const STORAGE_PREFIX = 'fed197x_web_slot_'
  const CFG_STORAGE_KEY = 'fed197x_web_cfg'
  const ARENA_STORAGE_KEY = 'fed197x_web_arena'
  let runtimePromise = null
  let busy = false
  let cfg = {
    url: 'https://api.openai.com/v1',
    model: '',
    agent: '',
    apiFormat: 'auto',
    agentUrl: '',
    agentApiFormat: 'auto',
    agentKey: '',
    key: '',
    mode: 'demo',
    style: 'chronicle',
    difficulty: 'normal',
    pov: 'second',
    tone: 'realist',
    seatModels: []
  }
  try {
    const savedCfg = JSON.parse(localStorage.getItem(CFG_STORAGE_KEY) || 'null')
    if (savedCfg && typeof savedCfg === 'object') {
      for (const k of ['url', 'model', 'agent', 'apiFormat', 'agentUrl', 'agentApiFormat', 'mode', 'style', 'difficulty', 'pov', 'tone', 'storyLimit', 'judgeLimit', 'storyTemp', 'timeoutSec', 'retryCount', 'effort']) {
        if (typeof savedCfg[k] === 'string' && savedCfg[k].trim()) cfg[k] = savedCfg[k]
      }
      if (Array.isArray(savedCfg.seatModels)) {
        cfg.seatModels = savedCfg.seatModels.slice(0, 7).map(s => ({
          model: String(s?.model || ''),
          url: String(s?.url || ''),
          label: String(s?.label || ''),
          key: ''
        }))
      }
    }
  } catch {}

  const check = (ok, msg) => { if (!ok) throw Error(msg) }
  const publicCfg = rt => ({
    ...cfg,
    key: undefined,
    agentKey: undefined,
    hasKey: !!cfg.key,
    hasAgentKey: !!cfg.agentKey,
    seatModels: rt ? rt.sanitizeSeatModelsPublic(cfg.seatModels) : (root.FedArena ? root.FedArena.sanitizeSeatModelsPublic(cfg.seatModels) : [])
  })
  const readArena = () => {
    try {
      const d = JSON.parse(localStorage.getItem(ARENA_STORAGE_KEY) || 'null')
      return { match: d?.match || null, history: Array.isArray(d?.history) ? d.history : [] }
    } catch { return { match: null, history: [] } }
  }
  const writeArena = st => {
    try {
      localStorage.setItem(ARENA_STORAGE_KEY, JSON.stringify(st))
    } catch {
      if (st.match?.log?.length > 10) {
        st.match.log = st.match.log.slice(-10)
        try { localStorage.setItem(ARENA_STORAGE_KEY, JSON.stringify(st)) } catch {}
      }
    }
  }
  const arenaPayload = (rt, st) => ({
    match: st.match,
    historyCount: st.history.length,
    standings: rt.arenaStandings(st.history),
    seatMeta: rt.arenaSeatMeta,
    config: publicCfg(rt)
  })

  function browserRand(n) {
    const arr = new Uint32Array(1)
    crypto.getRandomValues(arr)
    return arr[0] % n
  }

  async function loadJson(path) {
    const res = await fetch(path)
    if (!res.ok) throw Error('加载静态数据失败：' + path + ' (' + res.status + ')')
    return res.json()
  }

  async function ensureRuntime() {
    if (runtimePromise) return runtimePromise
    runtimePromise = (async () => {
      const [cardWrap, preset, starts, lakes, regions] = await Promise.all([
        loadJson('./data/card.json'),
        loadJson('./data/preset.json'),
        loadJson('./data/start.json'),
        loadJson('./data/lakes.json'),
        loadJson('./data/regions.json')
      ])
      return root.FedRuntime.createRuntime({
        card: cardWrap.data,
        preset,
        starts,
        lakes,
        regions,
        isBrowser: true,
        rand: browserRand,
        uuid: () => crypto.randomUUID(),
        evalEngine: source => {
          const sandboxWin = {}
          const fn = new Function('window', 'globalThis', 'console', source)
          fn(sandboxWin, sandboxWin, console)
          return {
            E: sandboxWin.HeavyRulesEngine.createEngine(),
            guard: sandboxWin.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries
          }
        }
      })
    })().catch(err => { runtimePromise = null; throw err })
    return runtimePromise
  }

  function readRawSlot(rt, i) {
    const raw = localStorage.getItem(STORAGE_PREFIX + i)
    if (!raw) return null
    return rt.normalizeSave(JSON.parse(raw))
  }

  function readSummary(rt, i) {
    try { return rt.slotSummary(readRawSlot(rt, i)) } catch { return '存档损坏（可覆盖或导入修复）' }
  }

  function pickConfig(raw) {
    const out = {}
    for (const k of ['url', 'model', 'agent', 'apiFormat', 'agentUrl', 'agentApiFormat', 'mode', 'style', 'difficulty', 'pov', 'tone', 'storyLimit', 'judgeLimit', 'storyTemp', 'timeoutSec', 'retryCount', 'effort']) {
      if (typeof raw?.[k] === 'string') out[k] = raw[k]
    }
    return out
  }

  function safeOrigin(u) {
    try { return new URL(u).origin } catch { throw Error('接口地址格式无效，请以 https:// 开头') }
  }

  function writeRawSlot(i, g) {
    for (;;) {
      try {
        localStorage.setItem(STORAGE_PREFIX + i, JSON.stringify(g))
        return
      } catch (err) {
        if (Array.isArray(g._history) && g._history.length > 0) {
          g._history = g._history.slice(1)
          continue
        }
        throw err
      }
    }
  }

  async function api(op, args = {}) {
    const rt = await ensureRuntime()
    const i = args.slot || 1
    check([1, 2, 3].includes(i), '存档错误')

    if (op === 'preview') {
      let old = null; try { old = readRawSlot(rt, i) } catch {}
      return rt.preview(args, old)
    }
    if (op === 'init') {
      const slots = [1, 2, 3].map(idx => readSummary(rt, idx))
      return { ...rt.initPayload(slots, publicCfg(rt)), hostMode: 'web-static' }
    }
    if (op === 'models') {
      const patch = pickConfig(args.cfg)
      const idx = Number(args.seatIndex)
      const seatSaved = (Number.isInteger(idx) && idx >= 0 && idx < 7 && Array.isArray(cfg.seatModels)) ? (cfg.seatModels[idx] || {}) : null
      const targetUrl = (patch.url && patch.url.trim()) || (seatSaved?.url && seatSaved.url.trim()) || cfg.url
      const c = { ...cfg, ...patch, url: targetUrl, key: typeof args.cfg?.key === 'string' ? args.cfg.key.trim() : '' }
      if (!c.key && !args.cfg?.clear) {
        if (seatSaved?.key && (!seatSaved.url || safeOrigin(seatSaved.url) === safeOrigin(c.url))) c.key = seatSaved.key
        else if (args.agentApi && cfg.agentUrl && cfg.agentKey && safeOrigin(cfg.agentUrl) === safeOrigin(c.url)) c.key = cfg.agentKey
        else if (safeOrigin(c.url) === safeOrigin(cfg.url)) c.key = cfg.key
      }
      if (args.agentApi && patch.agentApiFormat) c.apiFormat = patch.agentApiFormat
    return await rt.listModels(c)
    }
    if (op === 'test') {
      const patch = pickConfig(args.cfg)
      const c = { ...cfg, ...patch, key: typeof args.cfg?.key === 'string' ? args.cfg.key : '' }
      if (!c.key && !args.cfg?.clear && safeOrigin(c.url) === safeOrigin(cfg.url)) c.key = cfg.key
      if (!args.cfg?.testAgent) { c.agent = ''; c.agentUrl = ''; c.agentKey = ''; c.agentApiFormat = '' }
      else {
        const rawAk = typeof args.cfg?.agentKey === 'string' ? args.cfg.agentKey.trim() : ''
        c.agentUrl = typeof c.agentUrl === 'string' ? c.agentUrl.trim() : ''
        c.agentKey = args.cfg?.clearAgent ? '' : (rawAk || (c.agentUrl && cfg.agentUrl && safeOrigin(c.agentUrl) === safeOrigin(cfg.agentUrl) ? (cfg.agentKey || '') : ''))
      }
      const reply = await rt.llm(c, '接口测试，返回 {"ok":true}', { test: true }, true)
      check(reply.ok === true, '模型未按要求回复 JSON')
      return { ok: true }
    }
    if (op === 'testSeat') {
      const idx = Number(args.seatIndex)
      check(Number.isInteger(idx) && idx >= 0 && idx < 7, '无效席位序号')
      const mergedSeats = rt.normalizeSeatModels(args.seatModels || [], cfg.seatModels)
      const baseCfg = { ...cfg, ...pickConfig(args.cfg || {}) }
      if (typeof args.cfg?.key === 'string' && args.cfg.key) baseCfg.key = args.cfg.key
      baseCfg.seatModels = mergedSeats
      const sc = rt.resolveSeatConfig(baseCfg, idx, 0)
      check(sc.model && sc.model.trim(), '请先为该席位或主设置指定模型')
      const reply = await rt.llm(sc, '接口测试，返回 {"ok":true}', { test: true, seat: idx }, true)
      check(reply.ok === true, '席位模型未按要求回复 JSON')
      return { ok: true, model: sc.model, label: sc.displayLabel }
    }
    if (op === 'config') {
      const raw = args.cfg || {}, patch = pickConfig(raw)
      check(['demo', 'single', 'multi', 'multi_sym'].includes(patch.mode), '未知模式')
      if (patch.mode !== 'demo') check(patch.model?.trim(), '请填写叙事模型')
      if (!patch.url) patch.url = cfg.url
      if (raw.clear || safeOrigin(patch.url) !== safeOrigin(cfg.url)) cfg = { ...cfg, key: '' }
      const nextKey = raw.clear ? '' : (typeof raw.key === 'string' && raw.key ? raw.key : cfg.key)
      const nextAgentUrl = typeof patch.agentUrl === 'string' ? patch.agentUrl.trim() : (cfg.agentUrl || '')
      const rawAgentKey = typeof raw.agentKey === 'string' ? raw.agentKey.trim() : ''
      let nextAgentKey = raw.clearAgent ? '' : (rawAgentKey || cfg.agentKey || '')
      if (!nextAgentUrl || (!rawAgentKey && cfg.agentUrl && safeOrigin(nextAgentUrl) !== safeOrigin(cfg.agentUrl))) nextAgentKey = ''
      const nextSeats = raw.seatModels !== undefined ? rt.normalizeSeatModels(raw.seatModels, cfg.seatModels) : cfg.seatModels
      cfg = { ...cfg, ...patch, key: nextKey, agentUrl: nextAgentUrl, agentKey: nextAgentKey, seatModels: nextSeats }
      try {
        localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify({ ...pickConfig(cfg), seatModels: rt.sanitizeSeatModelsPublic(cfg.seatModels) }))
      } catch {}
      return publicCfg(rt)
    }
    if (op === 'arenaInit') {
      return arenaPayload(rt, readArena())
    }
    if (op === 'arenaResetBoard') {
      const st = readArena()
      st.history = []
      writeArena(st)
      return arenaPayload(rt, st)
    }
    if (op === 'arenaInject') {
      const st = readArena()
      check(st.match && !st.match.ended, '当前没有进行中的锦标赛对局')
      rt.arenaInject(st.match, args.event || {})
      writeArena(st)
      return arenaPayload(rt, st)
    }
    if (op === 'arenaStart') {
      check(!busy, '当前有推演任务进行中')
      busy = true
      try {
        const st = readArena()
        if (Array.isArray(args.seatModels)) {
          cfg = { ...cfg, seatModels: rt.normalizeSeatModels(args.seatModels, cfg.seatModels) }
          try { localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify({ ...pickConfig(cfg), seatModels: rt.sanitizeSeatModelsPublic(cfg.seatModels) })) } catch {}
        }
        st.match = rt.arenaStart(args.opts || {}, cfg)
        writeArena(st)
        return arenaPayload(rt, st)
      } finally {
        busy = false
      }
    }
    if (op === 'arenaStep') {
      check(!busy, '上一轮推演尚未结束')
      busy = true
      try {
        const st = readArena()
        check(st.match && !st.match.ended, '对局已结束或未开始')
        const wasEnded = !!st.match.ended
        await rt.arenaStep(st.match, cfg)
        if (!wasEnded && st.match.ended) {
          st.history.push({
            id: st.match.id,
            rotationOffset: st.match.rotationOffset,
            winnerName: st.match.winnerName,
            winnerModel: st.match.winnerModel,
            endingTitle: st.match.endingTitle,
            seats: st.match.seats.map(s => ({ name: s.name, modelSlot: s.modelSlot, modelLabel: s.modelLabel, status: s.status, estVotes: s.estVotes, telemetry: s.telemetry })),
            finishedAt: Date.now()
          })
          if (st.history.length > 60) st.history = st.history.slice(-60)
        }
        writeArena(st)
        return arenaPayload(rt, st)
      } finally {
        busy = false
      }
    }
    if (op === 'load') {
      const g = readRawSlot(rt, i)
      check(g, '空白存档')
      return rt.view(g)
    }
    if (op === 'export') {
      const g = readRawSlot(rt, i)
      check(g, '当前槽位为空，无法导出')
      return { save: g }
    }
    if (op === 'import') {
      const parsed = rt.normalizeSave(args.save)
      rt.ensureCommit(parsed)
      const outView = rt.view(parsed)
      writeRawSlot(i, parsed)
      return outView
    }

    check(['turn', 'start', 'undo', 'director', 'privateChat', 'dispatch', 'funds', 'resolveCoverup', 'resolveHook', 'silenceWitness', 'epilogue'].includes(op), '未知操作')
    check(!busy, '本轮尚未结束')
    busy = true
    try {
      let old = null
      if (op === 'start') {
        try { old = readRawSlot(rt, i) } catch { old = null }
      } else {
        old = readRawSlot(rt, i)
      }
      let g
      if (op === 'start') {
        check(!old || args.overwrite, '已有存档')
        g = await rt.startWithNarrative(args, cfg)
      } else if (op === 'undo') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.undo(old)
      } else if (op === 'director') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.directorChat(old, args, cfg)
      } else if (op === 'privateChat') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.privateChat(old, args, cfg)
      } else if (op === 'dispatch') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.signDispatch(old, args, cfg)
      } else if (op === 'funds') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.execFunds(old, args)
      } else if (op === 'resolveCoverup') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.resolveCoverup(old, args)
      } else if (op === 'resolveHook') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.resolveHook(old, args)
      } else if (op === 'silenceWitness') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.silenceWitness(old, args)
      } else if (op === 'epilogue') {
        check(old && old.id === args.id, '存档已切换，请刷新页面后重试')
        g = await rt.generateEpilogueChapter(old, args, cfg)
      } else {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.turn(old, args, cfg)
        if (g && g.__confirmOnly) {
          return { needsConfirmation: true, riskPreview: g.riskPreview }
        }
      }
      rt.ensureCommit(g)
      writeRawSlot(i, g)
      return rt.view(g)
    } finally {
      busy = false
    }
  }

  root.FedWebHost = { api }
})(typeof globalThis !== 'undefined' ? globalThis : this)
