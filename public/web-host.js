/**
 * 浏览器直连纯前端宿主适配器（用于 GitHub Pages 等无 Node 后端的静态 Web 直链部署）
 * 自动从相对路径加载 ./data/*.json，在浏览器内存中执行同构规则引擎，并用 localStorage 持久化 3 个存档槽位。
 */
(function (root) {
  const STORAGE_PREFIX = 'fed197x_web_slot_'
  const CFG_STORAGE_KEY = 'fed197x_web_cfg'
  let runtimePromise = null
  let busy = false
  let cfg = {
    url: 'https://api.openai.com/v1',
    model: '',
    agent: '',
    key: '',
    mode: 'demo',
    style: 'chronicle',
    difficulty: 'normal',
    pov: 'second',
    tone: 'realist'
  }
  try {
    const savedCfg = JSON.parse(localStorage.getItem(CFG_STORAGE_KEY) || 'null')
    if (savedCfg && typeof savedCfg === 'object') {
      for (const k of ['url', 'model', 'agent', 'mode', 'style', 'difficulty', 'pov', 'tone']) {
        if (typeof savedCfg[k] === 'string' && savedCfg[k].trim()) cfg[k] = savedCfg[k]
      }
    }
  } catch {}

  const check = (ok, msg) => { if (!ok) throw Error(msg) }
  const publicCfg = () => ({ ...cfg, key: undefined, hasKey: !!cfg.key })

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
    })()
    return runtimePromise
  }

  function readRawSlot(rt, i) {
    const raw = localStorage.getItem(STORAGE_PREFIX + i)
    if (!raw) return null
    return rt.normalizeSave(JSON.parse(raw))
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

    if (op === 'preview') return rt.preview(args, readRawSlot(rt, i))
    if (op === 'init') {
      const slots = [1, 2, 3].map(idx => rt.slotSummary(readRawSlot(rt, idx)))
      return { ...rt.initPayload(slots, publicCfg()), hostMode: 'web-static' }
    }
    if (op === 'models') {
      const c = { ...cfg, ...args.cfg }
      if (!c.key && !c.clear && new URL(c.url).origin === new URL(cfg.url).origin) c.key = cfg.key
      return await rt.listModels(c)
    }
    if (op === 'test') {
      const c = { ...cfg, ...args.cfg }
      if (!c.key && !c.clear && new URL(c.url).origin === new URL(cfg.url).origin) c.key = cfg.key
      if (!args.cfg.testAgent) c.agent = ''
      const reply = await rt.llm(c, '接口测试，返回 {"ok":true}', { test: true }, true)
      check(reply.ok === true, '模型未按要求回复 JSON')
      return { ok: true }
    }
    if (op === 'config') {
      const b = args.cfg || {}
      check(['demo', 'single', 'multi'].includes(b.mode), '未知模式')
      if (b.mode !== 'demo') check(b.model?.trim(), '请填写叙事模型')
      if (!b.url) b.url = cfg.url
      if (b.clear || new URL(b.url).origin !== new URL(cfg.url).origin) cfg = { ...cfg, key: '' }
      if (b.clear) b.key = ''
      cfg = { ...cfg, ...b, key: b.key || cfg.key }
      try {
        const persist = Object.fromEntries(['url', 'model', 'agent', 'mode', 'style', 'difficulty', 'pov', 'tone'].map(k => [k, cfg[k]]))
        localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify(persist))
      } catch {}
      return publicCfg()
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
      check(parsed && parsed.sd && parsed.sd.主角, '存档格式无效')
      rt.ensureCommit(parsed)
      writeRawSlot(i, parsed)
      return rt.view(parsed)
    }

    check(['turn', 'start', 'undo', 'director'].includes(op), '未知操作')
    check(!busy, '本轮尚未结束')
    busy = true
    try {
      const old = readRawSlot(rt, i)
      let g
      if (op === 'start') {
        check(!old || args.overwrite, '已有存档')
        g = rt.start(args)
      } else if (op === 'undo') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = rt.undo(old)
      } else if (op === 'director') {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.directorChat(old, args, cfg)
      } else {
        check(old && old.turn === args.turn && old.id === args.id, '进度已变，请重新读档')
        g = await rt.turn(old, args, cfg)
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
