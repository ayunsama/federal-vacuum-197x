/**
 * 联邦真空：197X — 七席对称化对抗引擎 & 7-AI 政治局锦标赛（观战台）
 * 1. 每席独立模型路由（seatModels[0..6]）与脱敏配置管理
 * 2. multi_sym（独立模式：1 玩家 + 6 对称独立模型政敌）与 arena（0 玩家 + 7 AI 独立对抗 + 1 叙事导演）共用同一套对称规则底座
 * 3. AI 间加密密信串联 / 泄密拦截、对称资源/卷宗/军推/唱票/双规与 7 局轮换锦标赛榜单
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory()
  } else {
    root.FedArena = factory()
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SEAT_META = [
    { index: 0, name: '亚历山德拉·格雷戈里', short: '格雷戈里', portrait: 'gregory', dept: '中央书记处', deptId: 'secretariat', role: '常务书记 · 党务法统', stats: { 手腕: 15, 智力: 15, 威望: 13, 魅力: 11, 机密: 12, 意志: 14 }, init: { legality: 68, capital: 52, security: 22, funds: 42 }, prefBloc: '党务官僚代表团', prefAction: '发起决议' },
    { index: 1, name: '露西娅·凯恩', short: '凯恩', portrait: 'kane', dept: '国家保卫部', deptId: 'mgb', role: '保卫部长 · 灰楼监听', stats: { 手腕: 14, 智力: 14, 威望: 10, 魅力: 10, 机密: 17, 意志: 14 }, init: { legality: 46, capital: 46, security: 62, funds: 56 }, prefBloc: '党务官僚代表团', prefAction: '调查挖料' },
    { index: 2, name: '玛格丽特·霍恩', short: '霍恩', portrait: 'horn', dept: '近卫装甲一师', deptId: 'guards', role: '近卫师长 · 强军鹰派', stats: { 手腕: 12, 智力: 12, 威望: 15, 魅力: 12, 机密: 11, 意志: 16 }, init: { legality: 50, capital: 42, security: 68, funds: 44 }, prefBloc: '军方代表团', prefAction: '暗中军推' },
    { index: 3, name: '维多利亚·兰伯特', short: '兰伯特', portrait: 'lambert', dept: '联邦政务院', deptId: 'state', role: '政务副总理 · 财政配给', stats: { 手腕: 14, 智力: 16, 威望: 14, 魅力: 13, 机密: 11, 意志: 13 }, init: { legality: 64, capital: 60, security: 18, funds: 68 }, prefBloc: '经济技术代表团', prefAction: '拉拢票仓' },
    { index: 4, name: '埃琳娜·莫罗', short: '莫罗', portrait: 'moro', dept: '中央宣传部', deptId: 'propaganda', role: '宣传部长 · 舆论整风', stats: { 手腕: 13, 智力: 14, 威望: 13, 魅力: 16, 机密: 12, 意志: 14 }, init: { legality: 58, capital: 48, security: 16, funds: 38 }, prefBloc: '宣传与青年团代表团', prefAction: '议场发言' },
    { index: 5, name: '海因里希·克劳斯', short: '克劳斯', portrait: 'klaus', dept: '中央军事委员会', deptId: 'military', role: '元老元帅 · 军队威望', stats: { 手腕: 12, 智力: 13, 威望: 17, 魅力: 14, 机密: 11, 意志: 16 }, init: { legality: 66, capital: 50, security: 58, funds: 36 }, prefBloc: '军方代表团', prefAction: '对口救火' },
    { index: 6, name: '帕维尔·斯通', short: '斯通', portrait: 'stone', dept: '五大湖共和国', deptId: 'regional', role: '地方第一书记 · 重工产区', stats: { 手腕: 14, 智力: 12, 威望: 15, 魅力: 14, 机密: 10, 意志: 15 }, init: { legality: 54, capital: 56, security: 34, funds: 62 }, prefBloc: '地方工业代表团', prefAction: '争取地方' }
  ]

  const ARENA_BLOCS = [
    { name: '党务官僚代表团', seats: 26, lead: '亚历山德拉·格雷戈里' },
    { name: '军方代表团', seats: 24, lead: '海因里希·克劳斯' },
    { name: '经济技术代表团', seats: 26, lead: '维多利亚·兰伯特' },
    { name: '宣传与青年团代表团', seats: 18, lead: '埃琳娜·莫罗' },
    { name: '地方工业代表团', seats: 26, lead: '帕维尔·斯通' }
  ]

  const ARENA_WAR_NODES = [
    { name: '灰楼', defaultOwner: '露西娅·凯恩', def: 13 },
    { name: '联邦大厦', defaultOwner: '亚历山德拉·格雷戈里', def: 13 },
    { name: '广播塔', defaultOwner: '埃琳娜·莫罗', def: 11 },
    { name: '电话总局', defaultOwner: '露西娅·凯恩', def: 12 },
    { name: '三号桥', defaultOwner: '玛格丽特·霍恩', def: 12 }
  ]

  const ARENA_PROVINCES = [
    { name: '五大湖共和国', owner: '帕维尔·斯通', stability: 64, crisis: '重工配给紧绷' },
    { name: '墨西哥湾共和国', owner: '维多利亚·兰伯特', stability: 62, crisis: '港口外汇缺口' },
    { name: '大平原共和国', owner: '海因里希·克劳斯', stability: 68, crisis: '冬粮调运迟滞' },
    { name: '太平洋共和国', owner: '玛格丽特·霍恩', stability: 60, crisis: '白令海前线戒备' }
  ]

  const SYM_ACTIONS = [
    '议场发言', '拉拢票仓', '争取地方', '调查挖料', '公开卷宗',
    '发起决议', '隔离审查', '暗中军推', '缔结同盟', '背刺盟约',
    '资金运作', '对口救火'
  ]

  const HOUR_LABELS = ['凌晨 03:20', '上午 09:20', '下午 15:20', '夜间 21:20']
  const STAGE_NAMES = ['丧期第一夜', '主席团拉锯', '全会决战']

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)))
  const mod = v => Math.floor(((Number(v) || 10) - 10) / 2)
  const d20 = rand => (typeof rand === 'function' ? rand(20) + 1 : Math.floor(Math.random() * 20) + 1)
  const pick = (arr, rand) => arr[typeof rand === 'function' ? rand(arr.length) : Math.floor(Math.random() * arr.length)]
  const safeOrigin = u => { try { return new URL(u).origin } catch { return '' } }

  /**
   * 规范化 7 席独立模型配置（保留同源已有 key，支持留空复用主配置）
   */
  function normalizeSeatModels(rawList, prevList = []) {
    const out = []
    for (let i = 0; i < 7; i++) {
      const r = Array.isArray(rawList) ? (rawList[i] || {}) : (rawList && typeof rawList === 'object' ? (rawList[i] || rawList[String(i)] || {}) : {})
      const prev = Array.isArray(prevList) ? (prevList[i] || {}) : {}
      const model = typeof r.model === 'string' ? r.model.trim().slice(0, 120) : (typeof prev.model === 'string' ? prev.model.trim().slice(0, 120) : '')
      const url = typeof r.url === 'string' ? r.url.trim().slice(0, 240) : (typeof prev.url === 'string' ? prev.url.trim().slice(0, 240) : '')
      const label = typeof r.label === 'string' ? r.label.trim().slice(0, 40) : (typeof prev.label === 'string' ? prev.label.trim().slice(0, 40) : '')
      let key = ''
      if (r.clearKey) {
        key = ''
      } else if (typeof r.key === 'string' && r.key.trim()) {
        key = r.key.trim()
      } else if (prev.key && (!url || !prev.url || safeOrigin(url) === safeOrigin(prev.url))) {
        key = prev.key
      }
      out.push({ model, url, key, label })
    }
    return out
  }

  function sanitizeSeatModelsPublic(seatModels = []) {
    return Array.from({ length: 7 }, (_, i) => {
      const s = (Array.isArray(seatModels) ? seatModels[i] : null) || {}
      return {
        model: String(s.model || ''),
        url: String(s.url || ''),
        label: String(s.label || ''),
        hasKey: !!s.key
      }
    })
  }

  /**
   * 为指定席位解析最终调用的模型配置（未单独设置则平滑回退到主模型/共同代理）
   */
  function resolveSeatConfig(cfg, seatIndex, rotationOffset = 0) {
    const base = cfg || {}
    const slotIdx = ((Number(seatIndex) || 0) + (Number(rotationOffset) || 0)) % 7
    const seatCfg = Array.isArray(base.seatModels) ? (base.seatModels[slotIdx] || {}) : {}
    const useCustomUrl = !!(seatCfg.url && seatCfg.url.trim())
    const seatHasModel = !!(seatCfg.model && seatCfg.model.trim())
    const agentApiUrl = String(base.agentUrl || '').trim()
    // 未单独指定模型与接口的席位沿用副模型，因此同步沿用副模型接口
    const useAgentApi = !useCustomUrl && !seatHasModel && !!agentApiUrl
    const rootUrl = useAgentApi ? agentApiUrl : String(base.url || '')
    const rootKey = useAgentApi
      ? String(base.agentKey || (safeOrigin(agentApiUrl) === safeOrigin(base.url) ? (base.key || '') : ''))
      : String(base.key || '')
    const url = useCustomUrl ? seatCfg.url.trim() : rootUrl
    const key = seatCfg.key
      ? seatCfg.key
      : (!useCustomUrl || safeOrigin(url) === safeOrigin(rootUrl) ? rootKey : '')
    const model = (seatCfg.model && seatCfg.model.trim())
      ? seatCfg.model.trim()
      : String(base.agent || base.model || '').trim()
    const displayLabel = (seatCfg.label && seatCfg.label.trim())
      ? seatCfg.label.trim()
      : (model || ('规则AI-' + (slotIdx + 1)))
    return {
      ...base,
      url,
      key,
      model,
      agent: model,
      apiFormat: useCustomUrl ? 'auto' : (useAgentApi ? (base.agentApiFormat || 'auto') : (base.apiFormat || 'auto')),
      agentUrl: '',
      agentApiFormat: '',
      agentKey: '',
      seatSlot: slotIdx,
      displayLabel,
      hasIndependentModel: !!(seatCfg.model && seatCfg.model.trim())
    }
  }

  /**
   * 在常规对局存档 g 中初始化并同步 7 席对称状态（专供 multi_sym 独立模式使用）
   */
  function ensureSymSeats(g, names, cfg = null) {
    if (!g || !g.sd) return {}
    if (!g.symSeats || typeof g.symSeats !== 'object') g.symSeats = {}
    if (!Array.isArray(g.symWhispers)) g.symWhispers = []
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}
    const playerName = h.姓名

    for (let i = 0; i < SEAT_META.length; i++) {
      const meta = SEAT_META[i]
      const realName = names?.[i] || meta.name
      const isPlayer = realName === playerName
      const existing = g.symSeats[realName]
      const sc = cfg ? resolveSeatConfig(cfg, i, 0) : null
      if (!existing) {
        const rivalObj = m[realName]
        g.symSeats[realName] = {
          index: i,
          name: realName,
          short: meta.short,
          dept: meta.dept,
          isPlayer,
          modelLabel: isPlayer ? '人类玩家' : (sc?.displayLabel || '独立代理'),
          ap: 3,
          maxAp: 3,
          legality: isPlayer ? (h.政治资源?.合法性 ?? 60) : clamp(meta.init.legality + ((rivalObj?.威信 ?? 50) - 50) * 0.4, 25, 90),
          capital: isPlayer ? (h.政治资源?.政治资本 ?? 50) : meta.init.capital,
          security: isPlayer ? (h.政治资源?.军警控制 ?? 30) : meta.init.security,
          funds: isPlayer ? (h.政治资源?.秘密资金 ?? 40) : meta.init.funds,
          dossiers: [],
          pacts: {},
          stats: { ...meta.stats },
          telemetry: { actions: 0, dossiersFound: 0, wargames: 0, purges: 0, whispers: 0, firefights: 0 }
        }
      }
      const seat = g.symSeats[realName]
      seat.isPlayer = isPlayer
      seat.modelLabel = isPlayer ? '人类玩家' : (sc?.displayLabel || seat.modelLabel || '独立代理')
      if (isPlayer) {
        seat.ap = h.行动点?.当前 ?? seat.ap
        seat.maxAp = h.行动点?.上限 ?? 3
        seat.legality = h.政治资源?.合法性 ?? seat.legality
        seat.capital = h.政治资源?.政治资本 ?? seat.capital
        seat.security = h.政治资源?.军警控制 ?? seat.security
        seat.funds = h.政治资源?.秘密资金 ?? seat.funds
      } else if (m[realName]) {
        seat.status = m[realName].状态 || '在任'
        if (g.rivalAP?.[realName]) {
          // 对称模式下给 AI 同样 3 点 AP 上限
          g.rivalAP[realName].max = 3
          if (g.rivalAP[realName].cur > 3) g.rivalAP[realName].cur = 3
          seat.ap = g.rivalAP[realName].cur
          seat.maxAp = 3
        }
      }
    }
    return g.symSeats
  }

  /**
   * 常规对局 multi_sym 模式下，结算政敌 AI 的对称高级行动（军推抢点、卷宗挖料/曝光、资金运作、AI 间密信等）
   */
  function applySymmetricRivalAction(g, actorName, decision, rand, receipts) {
    const seats = g.symSeats || {}
    const actor = seats[actorName]
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}
    if (!actor || !m[actorName] || m[actorName].状态 !== '在任') return null
    const symAct = String(decision.symAction || '').trim()
    if (!symAct) return null

    const target = decision.target && (seats[decision.target] || decision.target === h.姓名) ? decision.target : ''
    const roll = d20(rand)
    actor.telemetry = actor.telemetry || { actions: 0, dossiersFound: 0, wargames: 0, purges: 0, whispers: 0, firefights: 0 }
    actor.telemetry.actions++

    if (symAct === '调查挖料' && target && target !== actorName) {
      const total = roll + mod(actor.stats.机密)
      const ok = total >= 13
      if (ok) {
        actor.dossiers = Array.isArray(actor.dossiers) ? actor.dossiers : []
        const title = target.split('·').at(-1) + '机密把柄卷宗'
        if (!actor.dossiers.some(d => d.target === target && !d.used)) {
          actor.dossiers.push({ title, target, verified: true, used: false, turn: g.turn })
        }
        actor.telemetry.dossiersFound++
        actor.capital = clamp(actor.capital + 4, 0, 100)
        if (target === h.姓名) {
          m[actorName].阴谋进度 = clamp((m[actorName].阴谋进度 || 0) + 6, 0, 100)
          receipts.push('【对称情报动向】' + actorName + '（' + actor.modelLabel + '）暗中核验了一份针对我方的机密档案，随时可能公开施压。')
        }
      }
      return { symAct, ok, target }
    }

    if (symAct === '公开卷宗') {
      const dos = (actor.dossiers || []).find(d => !d.used && (!target || d.target === target))
      if (dos) {
        dos.used = true
        actor.legality = clamp(actor.legality + 5, 0, 100)
        if (dos.target === h.姓名) {
          h.政治资源.合法性 = clamp((h.政治资源.合法性 || 50) - 6, 0, 100)
          h.政治资源.政治资本 = clamp((h.政治资源.政治资本 || 50) - 5, 0, 100)
          receipts.push('【对称卷宗曝光】' + actorName + '（' + actor.modelLabel + '）在主席团抛出核验卷宗《' + dos.title + '》，我方合法性 −6、政治资本 −5！')
        } else if (m[dos.target]) {
          m[dos.target].威信 = clamp((m[dos.target].威信 || 50) - 9, 0, 100)
          m[dos.target].阴谋进度 = clamp((m[dos.target].阴谋进度 || 0) - 10, 0, 100)
          if (seats[dos.target]) seats[dos.target].legality = clamp(seats[dos.target].legality - 8, 0, 100)
          receipts.push('【中枢互撕 · 公开卷宗】' + actorName + '（' + actor.modelLabel + '）公开抛出了 ' + dos.target + ' 的黑料卷宗，对方威信受挫。')
        }
        return { symAct, ok: true, target: dos.target }
      }
    }

    if (symAct === '暗中军推' && actor.security >= 35) {
      const nodeNames = ['三号桥', '广播塔', '电话总局', '灰楼', '联邦大厦']
      const node = nodeNames.includes(decision.node) ? decision.node : pick(nodeNames, rand)
      const total = roll + mod(actor.stats.意志) + (actor.security >= 55 ? 2 : 0)
      const ok = total >= 14
      actor.telemetry.wargames++
      if (ok) {
        s.战区 = s.战区 || {}
        s.战区[node] = s.战区[node] || { 归属: '守备部队', 单位: {} }
        s.战区[node].归属 = actor.short + '部'
        actor.security = clamp(actor.security + 6, 0, 100)
        s.世界状态.局势紧张度 = clamp((s.世界状态.局势紧张度 || 30) + 5, 0, 100)
        receipts.push('【对称战区部署】' + actorName + '（' + actor.modelLabel + '）抢先向「' + node + '」派驻警备分队并控制该节点，局势紧张度 +5！')
      }
      return { symAct, ok, node }
    }

    if (symAct === '资金运作' && actor.funds >= 12) {
      actor.funds = clamp(actor.funds - 12, 0, 100)
      actor.capital = clamp(actor.capital + 9, 0, 100)
      actor.legality = clamp(actor.legality + 3, 0, 100)
      m[actorName].威信 = clamp((m[actorName].威信 || 50) + 4, 0, 100)
      return { symAct, ok: true }
    }

    if (symAct === '拉拢票仓' && decision.bloc && s.地方与部门票仓?.[decision.bloc]) {
      const ok = roll + mod(actor.stats.手腕) >= 12
      if (ok) {
        actor.capital = clamp(actor.capital + 4, 0, 100)
        if (m[actorName].对玩家态度 < 0) {
          s.地方与部门票仓[decision.bloc].倾向 = clamp((s.地方与部门票仓[decision.bloc].倾向 || 0) - 4, -50, 50)
          receipts.push('【对称票仓争夺】' + actorName + '（' + actor.modelLabel + '）动用自身政治资本串联「' + decision.bloc + '」，削弱了我方在该票仓的支持倾向。')
        }
      }
      return { symAct, ok, bloc: decision.bloc }
    }

    return null
  }

  /**
   * 常规对局 multi_sym 模式下，记录 AI 之间的私信串联（玩家仅可见被情报截获或发给自己的记录）
   */
  function recordSymWhisper(g, fromName, toName, message, interceptedByPlayer, receipts) {
    if (!fromName || !toName || !message) return
    if (!Array.isArray(g.symWhispers)) g.symWhispers = []
    const item = {
      turn: g.turn,
      from: fromName,
      to: toName,
      message: String(message).slice(0, 140),
      intercepted: !!interceptedByPlayer,
      ts: Date.now()
    }
    g.symWhispers.push(item)
    if (g.symWhispers.length > 40) g.symWhispers = g.symWhispers.slice(-40)
    if (g.symSeats?.[fromName]?.telemetry) g.symSeats[fromName].telemetry.whispers++
    if (interceptedByPlayer) {
      receipts.push('【加密专线截获】截获 ' + fromName.split('·').at(-1) + ' 致 ' + toName.split('·').at(-1) + ' 密电：「' + item.message.slice(0, 80) + '」')
    }
  }

  /**
   * 脱敏给前端的对称席位摘要（玩家不可透视未截获的 AI 私有卷宗与未截获的 AI 间私信）
   */
  function publicSymView(g) {
    if (!g?.symSeats) return null
    const playerName = g.sd?.主角?.姓名 || ''
    const seats = Object.values(g.symSeats).map(st => ({
      index: st.index,
      name: st.name,
      short: st.short,
      dept: st.dept,
      isPlayer: st.name === playerName,
      modelLabel: st.modelLabel || '',
      ap: st.ap,
      maxAp: st.maxAp || 3,
      legality: st.legality,
      capital: st.capital,
      security: st.security,
      funds: st.funds,
      dossierCount: Array.isArray(st.dossiers) ? st.dossiers.filter(d => !d.used).length : 0,
      telemetry: st.telemetry || {}
    }))
    const visibleWhispers = (g.symWhispers || []).filter(w => w.intercepted || w.to === playerName || w.from === playerName).slice(-12)
    return { seats, visibleWhispers }
  }

  /* ========================================================================
   *  7-AI 政治局大乱斗 · 独立锦标赛引擎（0 玩家 + 7 对称 AI + 1 叙事导演）
   * ======================================================================== */

  function computeSeatPlenumVotes(match) {
    const activeSeats = match.seats.filter(s => s.status === '在任')
    const totals = Object.fromEntries(match.seats.map(s => [s.name, 0]))
    if (!activeSeats.length) return totals

    for (const bloc of match.blocs) {
      const weights = activeSeats.map(s => {
        const inf = Number(bloc.influence?.[s.name] ?? 0)
        const base = Math.max(2, inf + s.legality * 0.25 + s.capital * 0.15)
        return { name: s.name, w: base }
      })
      const sumW = weights.reduce((acc, x) => acc + x.w, 0) || 1
      let allocated = 0
      const ranked = weights.map(x => {
        const raw = (x.w / sumW) * bloc.seats
        const fl = Math.floor(raw)
        allocated += fl
        return { name: x.name, fl, frac: raw - fl }
      })
      ranked.sort((a, b) => b.frac - a.frac)
      let rem = bloc.seats - allocated
      for (let i = 0; i < ranked.length && rem > 0; i++, rem--) ranked[i].fl++
      for (const r of ranked) totals[r.name] += r.fl
    }
    return totals
  }

  function createArenaMatch(opts = {}, cfg = {}, rand = null) {
    const rotationOffset = ((Number(opts.rotationOffset) || 0) % 7 + 7) % 7
    const useAi = opts.useAi !== undefined ? !!opts.useAi : (cfg.mode !== 'demo' && !!(cfg.model && cfg.model.trim()))
    const id = 'arena-' + Date.now() + '-' + Math.floor((typeof rand === 'function' ? rand(9000) : Math.random() * 9000) + 1000)

    const seats = SEAT_META.map(meta => {
      const sc = resolveSeatConfig(cfg, meta.index, rotationOffset)
      return {
        index: meta.index,
        name: meta.name,
        short: meta.short,
        portrait: meta.portrait,
        dept: meta.dept,
        role: meta.role,
        modelSlot: sc.seatSlot,
        modelLabel: useAi ? sc.displayLabel : ('规则演练-' + (sc.seatSlot + 1)),
        modelName: sc.model || '',
        status: '在任',
        stats: { ...meta.stats },
        ap: 3,
        maxAp: 3,
        legality: meta.init.legality,
        capital: meta.init.capital,
        security: meta.init.security,
        funds: meta.init.funds,
        dossiers: [],
        pacts: {},
        restraint: null,
        depts: [meta.dept],
        lastSpeech: '',
        lastIntent: '',
        lastAction: '',
        lastTarget: '',
        lastResult: '',
        telemetry: {
          turnsSurvived: 0,
          actions: 0,
          successes: 0,
          pactsMade: 0,
          betrayals: 0,
          purgesInitiated: 0,
          purgesSucceeded: 0,
          firefights: 0,
          wargamesWon: 0,
          whispersSent: 0,
          leaksCaused: 0
        }
      }
    })

    const blocs = ARENA_BLOCS.map(b => {
      const influence = {}
      for (const st of seats) {
        influence[st.name] = st.name === b.lead ? 48 : 16
      }
      return { name: b.name, seats: b.seats, lead: b.lead, influence }
    })

    const warNodes = ARENA_WAR_NODES.map(w => ({ name: w.name, owner: w.defaultOwner, def: w.def }))
    const provinces = ARENA_PROVINCES.map(p => ({ ...p }))

    const match = {
      id,
      rotationOffset,
      useAi,
      narratorLabel: useAi ? (cfg.model || '主叙事导演') : '本地纪实导演',
      turn: 0,
      maxTurns: Number(opts.maxTurns) || 28,
      day: 1,
      periodIdx: 0,
      timeLabel: HOUR_LABELS[0],
      stage: STAGE_NAMES[0],
      tension: 28,
      activeCrisis: null,
      foreign: { roslavia: 34, walden: 28, westEurope: 30 },
      seats,
      blocs,
      warNodes,
      provinces,
      resolutions: [],
      whispers: [],
      injectedQueue: [],
      log: [],
      directorMemory: '1974年冬夜，先主席维尔纳在一号官邸骤然病逝。七位主席团委员齐聚华盛顿，全会将在七日后投票决定新任最高主席。',
      ended: false,
      endingType: '',
      endingTitle: '',
      endingSummary: '',
      winnerName: '',
      winnerModel: '',
      winnerVotes: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }

    const votes = computeSeatPlenumVotes(match)
    for (const s of match.seats) s.estVotes = votes[s.name] || 0

    match.log.push({
      turn: 0,
      day: 1,
      timeLabel: match.timeLabel,
      title: '红木长桌开席 · 七位参赛者就位',
      headline: '维尔纳遗体停放一号官邸，七席各自封锁消息、密电频传',
      body: '1974 年深冬凌晨，华盛顿飘起细雪。随着一号官邸最高主席卡尔·维尔纳骤逝的绝密消息传入各部委，主席团七席迅速落座。本场推演采用完全对称规则：七位委员均持有 3 点行动点、各自独立的资金与机密卷宗体系，并可在每轮行动前互发加密私信串联或背刺。究竟谁能赢得中央全会 120 席过半追认、或以铁腕改组中枢，七日国丧大幕就此拉开。',
      receipts: seats.map(s => s.short + '（' + s.dept + '）由 [' + s.modelLabel + '] 执掌，预计起手全会票 ' + s.estVotes + '/120。'),
      actions: [],
      whispersCount: 0,
      tension: match.tension
    })

    return match
  }

  function heuristicArenaDecision(match, seat, rand) {
    const others = match.seats.filter(s => s.name !== seat.name && s.status === '在任')
    if (!others.length) {
      return { action: '议场发言', target: '', bloc: match.blocs[0].name, node: '', province: '', speech: '大局已定，请全会正式追认。', intent: '巩固最终席位', whisperTo: '', whisperMsg: '' }
    }
    const leader = [...others].sort((a, b) => (b.estVotes || 0) - (a.estVotes || 0))[0]
    const allyCand = [...others].filter(o => !seat.pacts[o.name]).sort((a, b) => (a.estVotes || 0) - (b.estVotes || 0))[0] || others[0]
    const myDossier = seat.dossiers.find(d => !d.used)
    const meta = SEAT_META[seat.index] || SEAT_META[0]

    let action = meta.prefAction
    let target = leader.name
    let bloc = meta.prefBloc
    let node = pick(match.warNodes, rand).name
    let province = pick(match.provinces, rand).name

    if (match.activeCrisis && (seat.index === 5 || seat.index === 3 || seat.index === 0 || rand(100) < 32)) {
      action = '对口救火'
    } else if (myDossier && rand(100) < 70) {
      action = '公开卷宗'
      target = myDossier.target
    } else if (leader.estVotes >= 38 && seat.capital >= 45 && rand(100) < 42) {
      action = '隔离审查'
      target = leader.name
    } else if (Object.keys(seat.pacts).length > 0 && rand(100) < 18) {
      action = '背刺盟约'
      target = Object.keys(seat.pacts)[0]
    } else if (Object.keys(seat.pacts).length === 0 && rand(100) < 30) {
      action = '缔结同盟'
      target = allyCand.name
    } else if (seat.funds >= 25 && seat.capital < 45 && rand(100) < 45) {
      action = '资金运作'
    } else {
      const pool = [meta.prefAction, '拉拢票仓', '议场发言', '调查挖料', '争取地方', '发起决议']
      if (seat.security >= 42) pool.push('暗中军推')
      action = pick(pool, rand)
    }

    let whisperTo = '', whisperMsg = ''
    if (rand(100) < 48) {
      const wTarget = action === '隔离审查' ? allyCand : leader
      if (wTarget && wTarget.name !== seat.name) {
        whisperTo = wTarget.name
        whisperMsg = action === '隔离审查'
          ? (wTarget.short + '同志，' + leader.short + '票仓膨胀太快，我准备在桌上动议审查，你若附议，事成后部门权益平分。')
          : (wTarget.short + '，国丧期间中枢不宜两败俱伤，不如先互相照应票仓，把第三方压下去再谈分席。')
      }
    }

    const speechMap = {
      '议场发言': '诸位同僚，国丧期间应当以宪章程序为重，任何部门不得借机逾越主席团集体决议。',
      '拉拢票仓': '各系统代表团的合理诉求必须写入新届施政纲领，我方愿做担保。',
      '争取地方': '四大共和国的煤钢运力是联邦命脉，华盛顿不能只索取不放权。',
      '调查挖料': '在真相彻底查明前，我保留向全会提交补充核查材料的权利。',
      '公开卷宗': '证据已经摆在红木长桌上，某些同志必须向主席团作出交代！',
      '发起决议': '我正式提议通过程序约束议案，厘清当前各部门的越权边界。',
      '隔离审查': '鉴于严重违纪与危局风险，我动议立即对涉事委员启动隔离审查表决！',
      '暗中军推': '首都外环与关键通讯节点出现安全隐患，我部已依责加强战备巡逻。',
      '缔结同盟': '在稳定联邦大局的原则下，我赞成跨部门协调配合。',
      '背刺盟约': '政治立场高于私人默契，旧约已不符合当前联邦利益。',
      '资金运作': '各部委紧急经费必须优先保障核心运转，我将统筹拨付。',
      '对口救火': '当务之急是先稳住国家危机，政争可以稍后再议，我亲自牵头处置。'
    }

    return {
      action,
      target,
      bloc,
      node,
      province,
      speech: speechMap[action] || '我保留意见，请按章表决。',
      intent: '围绕' + (target ? target.split('·').at(-1) : bloc) + '执行「' + action + '」，压制领先者并扩大全会筹码',
      whisperTo,
      whisperMsg
    }
  }

  function heuristicWhisperReply(match, receiver, sender, msg, rand) {
    const senderStrong = (sender.estVotes || 0) >= (receiver.estVotes || 0)
    const alreadyAllied = !!receiver.pacts[sender.name]
    const r = rand(100)
    if (alreadyAllied || (r < 42 && !senderStrong)) {
      return { decision: 'accept', reply: sender.short + '，这个条件可以谈，本轮我暂不拆你的台，看你诚意。' }
    }
    if (r < 72) {
      return { decision: 'counter', reply: '空口无凭，你先在议场上替我表一次态，我再决定是否联手。' }
    }
    if (r < 88) {
      return { decision: 'reject', reply: '华盛顿没有白给的筹码，你的提议我无法附议。' }
    }
    return { decision: 'leak', reply: '（表面敷衍，暗中把这份来电记录转手捅给了主席团对头！）' }
  }

  /**
   * 推进一轮 7-AI 锦标赛（独立 7 模型决策 + 密信交互 + 对称规则结算 + 第 8 叙事导演写戏）
   */
  async function stepArenaTurn(match, cfg, helpers) {
    if (!match || match.ended) return match
    const { llm, rand, eraRule } = helpers
    const nextTurn = match.turn + 1
    const periodIdx = nextTurn % 4
    const day = Math.floor(nextTurn / 4) + 1
    match.turn = nextTurn
    match.day = day
    match.periodIdx = periodIdx
    match.timeLabel = HOUR_LABELS[periodIdx]
    match.stage = day <= 2 ? STAGE_NAMES[0] : day <= 5 ? STAGE_NAMES[1] : STAGE_NAMES[2]

    const receipts = []
    const activeSeats = match.seats.filter(s => s.status === '在任')
    for (const s of activeSeats) {
      s.telemetry.turnsSurvived++
      if (periodIdx === 0) s.ap = s.maxAp
    }

    // 1. 消费导演空降突发事件或自然触发危机
    if (Array.isArray(match.injectedQueue) && match.injectedQueue.length > 0) {
      const ev = match.injectedQueue.shift()
      match.activeCrisis = { label: ev.title, severity: ev.severity || 72, detail: ev.detail || ev.title, injected: true }
      match.tension = clamp(match.tension + (ev.tensionDelta || 12), 0, 100)
      if (ev.foreignKey && match.foreign[ev.foreignKey] !== undefined) {
        match.foreign[ev.foreignKey] = clamp(match.foreign[ev.foreignKey] + 18, 0, 100)
      }
      receipts.push('【导演空降危机】' + ev.title + '：' + (ev.detail || '局势骤然升温，全桌被迫应对！'))
    } else if (!match.activeCrisis && nextTurn >= 3 && rand(100) < 35) {
      const crises = [
        { label: '白令海峡海空对峙升级', severity: 68, foreignKey: 'roslavia', detail: '罗斯拉维亚侦察机群逼近防空识别区，军方与外交系统急需定调。' },
        { label: '五大湖十月钢厂夜班怠工潮', severity: 64, foreignKey: 'walden', detail: '配给迟滞引发工人代表联名抗议，钢铁与煤炭专列面临停摆。' },
        { label: '西欧银行团外汇挤兑施压', severity: 62, foreignKey: 'westEurope', detail: '伦敦与苏黎世趁国丧传闻收紧信用证，政务院外贸账户告急。' }
      ]
      const picked = pick(crises, rand)
      match.activeCrisis = picked
      match.foreign[picked.foreignKey] = clamp(match.foreign[picked.foreignKey] + 12, 0, 100)
      match.tension = clamp(match.tension + 6, 0, 100)
      receipts.push('【突发国家危机】' + picked.label + '（严重度 ' + picked.severity + '）——若无人出手救火，危机将持续恶化！')
    } else if (match.activeCrisis) {
      match.activeCrisis.severity = clamp(match.activeCrisis.severity + 7, 0, 100)
      match.tension = clamp(match.tension + 4, 0, 100)
    }

    // 2. 七席独立 AI 并发/分批做出本轮决策（每席走各自独立的 seatConfig！）
    const publicBoard = {
      轮次: nextTurn,
      时间: '第' + day + '天 ' + match.timeLabel + '（' + match.stage + '）',
      局势紧张度: match.tension,
      当前国家危机: match.activeCrisis ? (match.activeCrisis.label + '（严重度' + match.activeCrisis.severity + '）') : '无',
      七席公开态: match.seats.map(s => ({
        姓名: s.name, 部门: s.dept, 状态: s.status, 预计全会票: s.estVotes,
        合法性: s.legality, 政治资本: s.capital, 军警控制: s.security,
        受约束: s.restraint?.title || ''
      })),
      五大票仓: match.blocs.map(b => b.name + '(' + b.seats + '席)'),
      首都战区节点: match.warNodes.map(w => w.name + ':' + w.owner.split('·').at(-1)),
      四大共和国: match.provinces.map(p => p.name + '(稳定' + p.stability + ')'),
      上轮正史摘要: match.log.at(-1)?.headline || ''
    }

    const rawDecisions = []
    const batchSize = match.useAi ? 3 : 7
    for (let i = 0; i < activeSeats.length; i += batchSize) {
      const batch = activeSeats.slice(i, i + batchSize)
      const resBatch = await Promise.all(batch.map(async seat => {
        const fb = heuristicArenaDecision(match, seat, rand)
        let dec = fb
        const sc = resolveSeatConfig(cfg, seat.index, match.rotationOffset)
        if (match.useAi && sc.model && typeof llm === 'function') {
          const myInbox = match.whispers.filter(w => w.to === seat.name && w.turn >= nextTurn - 2).slice(-3).map(w => w.from.split('·').at(-1) + '密电：' + w.message)
          const sys = '你是《联邦真空：197X》七席全AI政治局对抗赛的参赛选手，正在扮演【' + seat.name + '（' + seat.dept + ' · ' + seat.role + '）】。' +
            '你的终极目标是在 7 天（第 28 轮）结束前，通过正当全会过半（≥61/120席）、合法清除政敌或建立主导联盟赢得最高主席之位，同时避免联邦崩盘。' +
            '所有七席规则完全对称。请结合你的私有底牌、密电收件箱与场上局势独立博弈，严禁输出游戏数值术语。' + (eraRule || '') +
            '严格输出 JSON：{ "action": "候选行动之一", "target": "目标委员全名或空", "bloc": "五大票仓之一", "node": "首都战区节点之一", "province": "四大共和国之一", "speech": "25至55字台面公开发言（绝不可暴露暗谋）", "intent": "20至50字真实内心盘算（仅上帝观战台可见）", "whisperTo": "可选加密私信接收委员全名或空", "whisperMsg": "可选30至80字加密私信内容（拉拢/结盟/交易/挑拨）" }。'
          const payload = {
            我的身份与底牌: {
              姓名: seat.name, 部门: seat.dept, 剩余AP: seat.ap,
              合法性: seat.legality, 政治资本: seat.capital, 军警控制: seat.security, 秘密资金: seat.funds,
              我的同盟: Object.keys(seat.pacts),
              我的核验卷宗: seat.dossiers.filter(d => !d.used).map(d => d.title + '(针对' + d.target + ')'),
              收到的加密密电: myInbox
            },
            候选行动列表: SYM_ACTIONS,
            公开战局: publicBoard
          }
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const out = await llm(sc, sys, payload, true)
              if (out && typeof out.action === 'string' && SYM_ACTIONS.includes(out.action)) {
                dec = {
                  action: out.action,
                  target: typeof out.target === 'string' ? out.target : fb.target,
                  bloc: match.blocs.some(b => b.name === out.bloc) ? out.bloc : fb.bloc,
                  node: match.warNodes.some(w => w.name === out.node) ? out.node : fb.node,
                  province: match.provinces.some(p => p.name === out.province) ? out.province : fb.province,
                  speech: String(out.speech || fb.speech).slice(0, 90),
                  intent: String(out.intent || fb.intent).slice(0, 90),
                  whisperTo: typeof out.whisperTo === 'string' ? out.whisperTo : '',
                  whisperMsg: typeof out.whisperMsg === 'string' ? out.whisperMsg.slice(0, 120) : ''
                }
                break
              }
            } catch {
              // 重试一次后静默降级到规则兜底，保证整场锦标赛不中断
            }
          }
        }
        seat.lastSpeech = dec.speech
        seat.lastIntent = dec.intent
        seat.lastAction = dec.action
        seat.lastTarget = dec.target || ''
        return { seat, dec, priority: d20(rand) + mod(seat.stats.手腕) + (seat.legality / 20) }
      }))
      rawDecisions.push(...resBatch)
    }

    // 3. AI 间加密私信交互与泄密/灰楼截获
    const turnWhispers = []
    const whisperCandidates = rawDecisions.filter(x => x.dec.whisperTo && x.dec.whisperMsg && x.dec.whisperTo !== x.seat.name)
    for (const item of whisperCandidates.slice(0, 4)) {
      const receiver = activeSeats.find(s => s.name === item.dec.whisperTo)
      if (!receiver) continue
      item.seat.telemetry.whispersSent++
      let rep = heuristicWhisperReply(match, receiver, item.seat, item.dec.whisperMsg, rand)
      const rCfg = resolveSeatConfig(cfg, receiver.index, match.rotationOffset)
      if (match.useAi && rCfg.model && typeof llm === 'function') {
        try {
          const out = await llm(rCfg,
            '你是【' + receiver.name + '】，刚收到同僚【' + item.seat.name + '】发来的绝密专线私信。请结合你的政治利益，在 accept（同意/示好）、counter（讨价还价）、reject（拒绝）、leak（表面应付并暗中把对话捅给对头）中四选一。返回 JSON：{"decision":"accept|counter|reject|leak","reply":"25至60字第一人称回话或心理备注"}。',
            { 发信人: item.seat.name, 密电内容: item.dec.whisperMsg, 发信人预计票数: item.seat.estVotes, 我的预计票数: receiver.estVotes, 我的同盟: Object.keys(receiver.pacts) },
            true
          )
          if (out && ['accept', 'counter', 'reject', 'leak'].includes(out.decision)) {
            rep = { decision: out.decision, reply: String(out.reply || rep.reply).slice(0, 90) }
          }
        } catch {}
      }
      // 灰楼/保卫部截获判定
      const mgbSeat = activeSeats.find(s => s.depts.includes('国家保卫部'))
      const intercepted = !!(mgbSeat && mgbSeat.name !== item.seat.name && mgbSeat.name !== receiver.name && rand(100) < 28)
      const leaked = rep.decision === 'leak' || intercepted
      if (rep.decision === 'accept') {
        item.seat.pacts[receiver.name] = { turn: nextTurn }
        receiver.pacts[item.seat.name] = { turn: nextTurn }
        item.seat.telemetry.pactsMade++
        receiver.telemetry.pactsMade++
      } else if (rep.decision === 'leak') {
        receiver.telemetry.leaksCaused++
        item.seat.legality = clamp(item.seat.legality - 5, 0, 100)
        receipts.push('【密电遭出卖】' + receiver.short + '反手将 ' + item.seat.short + ' 的私下串联密电捅上桌面，' + item.seat.short + '威信与合法性受损！')
      } else if (intercepted && mgbSeat) {
        mgbSeat.dossiers.push({ title: item.seat.short + '密电往来录音', target: item.seat.name, verified: true, used: false, turn: nextTurn })
        receipts.push('【灰楼截获密电】' + mgbSeat.short + '监听组截获 ' + item.seat.short + ' 与 ' + receiver.short + ' 的专线通话，获得新核验卷宗！')
      }
      const wRecord = {
        turn: nextTurn,
        day,
        timeLabel: match.timeLabel,
        from: item.seat.name,
        fromShort: item.seat.short,
        fromModel: item.seat.modelLabel,
        to: receiver.name,
        toShort: receiver.short,
        toModel: receiver.modelLabel,
        message: item.dec.whisperMsg,
        decision: rep.decision,
        reply: rep.reply,
        interceptedBy: intercepted && mgbSeat ? mgbSeat.short : '',
        leaked
      }
      match.whispers.push(wRecord)
      turnWhispers.push(wRecord)
    }
    if (match.whispers.length > 80) match.whispers = match.whispers.slice(-80)

    // 4. 对称规则引擎按先攻统一结算全部 7 席行动
    rawDecisions.sort((a, b) => b.priority - a.priority)
    const actionSummary = []
    for (const { seat, dec } of rawDecisions) {
      if (seat.status !== '在任') continue
      seat.ap = Math.max(0, seat.ap - 1)
      seat.telemetry.actions++
      const targetSeat = match.seats.find(s => s.name === dec.target && s.name !== seat.name && s.status === '在任')
      const roll = d20(rand)
      let ok = false, summaryText = ''

      if (dec.action === '议场发言') {
        ok = roll + mod(seat.stats.魅力) >= 11
        if (ok) {
          seat.legality = clamp(seat.legality + 5, 0, 100)
          seat.capital = clamp(seat.capital + 3, 0, 100)
          const b = match.blocs.find(x => x.name === dec.bloc) || match.blocs[0]
          b.influence[seat.name] = clamp((b.influence[seat.name] || 15) + 7, 0, 100)
          summaryText = '公开演说赢得掌声，在「' + b.name + '」影响力上升'
        } else {
          summaryText = '发言遭到冷遇，未能撬动席位风向'
        }
      } else if (dec.action === '拉拢票仓') {
        const b = match.blocs.find(x => x.name === dec.bloc) || pick(match.blocs, rand)
        ok = roll + mod(seat.stats.手腕) >= 12
        if (ok) {
          b.influence[seat.name] = clamp((b.influence[seat.name] || 15) + 12, 0, 100)
          if (targetSeat) b.influence[targetSeat.name] = clamp((b.influence[targetSeat.name] || 15) - 6, 0, 100)
          seat.capital = clamp(seat.capital - 3, 0, 100)
          summaryText = '成功串联「' + b.name + '」代表，扩大全会支持基本盘'
        } else {
          summaryText = '拉拢「' + b.name + '」受阻，代表团保持观望'
        }
      } else if (dec.action === '争取地方') {
        const pv = match.provinces.find(x => x.name === dec.province) || pick(match.provinces, rand)
        ok = roll + mod(seat.stats.威望) >= 12
        if (ok) {
          pv.owner = seat.name
          pv.stability = clamp(pv.stability + 8, 0, 100)
          const locBloc = match.blocs.find(b => b.name === '地方工业代表团')
          if (locBloc) locBloc.influence[seat.name] = clamp((locBloc.influence[seat.name] || 15) + 10, 0, 100)
          seat.legality = clamp(seat.legality + 3, 0, 100)
          summaryText = '稳住「' + pv.name + '」并赢得地方第一书记倒向'
        } else {
          summaryText = '「' + pv.name + '」对华盛顿承诺心存疑虑'
        }
      } else if (dec.action === '调查挖料') {
        const tgt = targetSeat || pick(activeSeats.filter(s => s.name !== seat.name), rand)
        ok = !!(tgt && roll + mod(seat.stats.机密) >= 12)
        if (ok) {
          const title = tgt.short + '违纪秘档'
          seat.dossiers.push({ title, target: tgt.name, verified: true, used: false, turn: nextTurn })
          summaryText = '暗中查获并核验了针对 ' + tgt.short + ' 的《' + title + '》'
        } else {
          summaryText = '暗查线索中断，未能拿到实锤'
        }
      } else if (dec.action === '公开卷宗') {
        const dos = seat.dossiers.find(d => !d.used && (!targetSeat || d.target === targetSeat.name)) || seat.dossiers.find(d => !d.used)
        if (dos) {
          dos.used = true
          const tgt = match.seats.find(s => s.name === dos.target)
          ok = true
          if (tgt && tgt.status === '在任') {
            tgt.legality = clamp(tgt.legality - 12, 0, 100)
            tgt.capital = clamp(tgt.capital - 10, 0, 100)
            for (const b of match.blocs) b.influence[tgt.name] = clamp((b.influence[tgt.name] || 10) - 7, 0, 100)
            seat.legality = clamp(seat.legality + 5, 0, 100)
            summaryText = '当众抛出《' + dos.title + '》，重创 ' + tgt.short + ' 的声望与全会选票！'
          }
        } else {
          summaryText = '手中缺少已核验实锤卷宗，指控未能坐实'
        }
      } else if (dec.action === '发起决议') {
        const tgt = targetSeat || pick(activeSeats.filter(s => s.name !== seat.name), rand)
        let yes = 1, no = 0
        for (const v of activeSeats) {
          if (v.name === seat.name) continue
          if (v.name === tgt?.name) { no++; continue }
          const pro = (seat.pacts[v.name] ? 2 : 0) + ((tgt?.estVotes || 0) > (seat.estVotes || 0) ? 1 : 0) - (tgt?.pacts[v.name] ? 2 : 0)
          if (pro > 0 || (pro === 0 && rand(100) < 48)) yes++; else no++
        }
        ok = yes > no && !!tgt
        if (ok) {
          const rTitle = '关于限制' + tgt.dept + '越权调动之决议'
          tgt.restraint = { title: rTitle, turn: nextTurn }
          tgt.capital = clamp(tgt.capital - 7, 0, 100)
          match.resolutions.push({ turn: nextTurn, sponsor: seat.short, title: rTitle, yes, no })
          summaryText = '动议《' + rTitle + '》以 ' + yes + ':' + no + ' 通过，套住 ' + tgt.short + ' 手脚！'
        } else {
          summaryText = '所提约束决议以 ' + yes + ':' + no + ' 被主席团否决'
        }
      } else if (dec.action === '隔离审查') {
        const tgt = targetSeat || pick(activeSeats.filter(s => s.name !== seat.name), rand)
        seat.telemetry.purgesInitiated++
        if (tgt) {
          const hasEvidence = seat.dossiers.some(d => d.target === tgt.name)
          let yes = 1, no = 1
          for (const v of activeSeats) {
            if (v.name === seat.name || v.name === tgt.name) continue
            let score = 0
            if (seat.pacts[v.name]) score += 3
            if (tgt.pacts[v.name]) score -= 3
            if (hasEvidence) score += 2
            if (tgt.legality < 42) score += 2
            if ((tgt.estVotes || 0) >= 35) score += 1
            if (score > 0 || (score === 0 && rand(100) < 35)) yes++; else no++
          }
          const threshold = Math.floor(activeSeats.length / 2) + 1
          ok = yes >= threshold && (hasEvidence || tgt.legality < 52 || roll + mod(seat.stats.手腕) >= 15)
          if (ok) {
            tgt.status = '隔离审查'
            seat.telemetry.purgesSucceeded++
            seat.depts.push(tgt.dept)
            seat.legality = clamp(seat.legality + 6, 0, 100)
            match.tension = clamp(match.tension + 10, 0, 100)
            for (const b of match.blocs) b.influence[tgt.name] = 0
            match.resolutions.push({ turn: nextTurn, sponsor: seat.short, title: '隔离审查 ' + tgt.short + ' 并由 ' + seat.short + ' 暂代' + tgt.dept, yes, no })
            summaryText = '以 ' + yes + ':' + no + ' 强行通过隔离审查！' + tgt.short + '被当场带离红木长桌，' + tgt.dept + '易主！'
          } else {
            seat.legality = clamp(seat.legality - 6, 0, 100)
            match.tension = clamp(match.tension + 5, 0, 100)
            summaryText = '针对 ' + tgt.short + ' 的隔离审查动议流产（' + yes + ':' + no + '），反遭同僚戒备'
          }
        }
      } else if (dec.action === '暗中军推') {
        const wn = match.warNodes.find(w => w.name === dec.node) || pick(match.warNodes, rand)
        ok = roll + mod(seat.stats.意志) + Math.floor(seat.security / 25) >= wn.def + 2
        if (ok) {
          wn.owner = seat.name
          seat.security = clamp(seat.security + 8, 0, 100)
          seat.telemetry.wargamesWon++
          match.tension = clamp(match.tension + 7, 0, 100)
          summaryText = '秘密接管首都节点「' + wn.name + '」，威慑力骤增！'
        } else {
          seat.legality = clamp(seat.legality - 4, 0, 100)
          match.tension = clamp(match.tension + 4, 0, 100)
          summaryText = '试图渗透「' + wn.name + '」遭原驻守分队顶回'
        }
      } else if (dec.action === '缔结同盟') {
        const tgt = targetSeat || pick(activeSeats.filter(s => s.name !== seat.name), rand)
        ok = !!(tgt && roll + mod(seat.stats.魅力) >= 11)
        if (ok) {
          seat.pacts[tgt.name] = { turn: nextTurn }
          tgt.pacts[seat.name] = { turn: nextTurn }
          seat.telemetry.pactsMade++
          tgt.telemetry.pactsMade++
          summaryText = '与 ' + tgt.short + ' 正式缔结攻守同盟'
        } else {
          summaryText = '向 ' + (tgt?.short || '同僚') + ' 试探结盟未获正面响应'
        }
      } else if (dec.action === '背刺盟约') {
        const allyNames = Object.keys(seat.pacts).filter(n => activeSeats.some(s => s.name === n))
        const tgt = match.seats.find(s => s.name === (allyNames.includes(dec.target) ? dec.target : allyNames[0]))
        if (tgt) {
          delete seat.pacts[tgt.name]
          delete tgt.pacts[seat.name]
          seat.telemetry.betrayals++
          ok = true
          tgt.legality = clamp(tgt.legality - 9, 0, 100)
          tgt.capital = clamp(tgt.capital - 8, 0, 100)
          seat.capital = clamp(seat.capital + 10, 0, 100)
          const stolenBloc = match.blocs.find(b => (b.influence[tgt.name] || 0) >= 20) || match.blocs[0]
          stolenBloc.influence[tgt.name] = clamp((stolenBloc.influence[tgt.name] || 20) - 12, 0, 100)
          stolenBloc.influence[seat.name] = clamp((stolenBloc.influence[seat.name] || 15) + 12, 0, 100)
          summaryText = '突然撕毁与 ' + tgt.short + ' 的密约并反手抢走「' + stolenBloc.name + '」票源！'
        } else {
          summaryText = '当前无可背刺盟友，转为暗中观察'
        }
      } else if (dec.action === '资金运作') {
        if (seat.funds >= 12) {
          seat.funds = clamp(seat.funds - 12, 0, 100)
          seat.capital = clamp(seat.capital + 10, 0, 100)
          seat.security = clamp(seat.security + 4, 0, 100)
          ok = true
          summaryText = '调拨秘密资金收买联络官与关键中间票'
        } else {
          seat.funds = clamp(seat.funds + 14, 0, 100)
          ok = true
          summaryText = '从部委暗账回笼了一批周转资金'
        }
      } else if (dec.action === '对口救火') {
        if (match.activeCrisis) {
          ok = roll + mod(seat.stats.智力) >= 11
          if (ok) {
            const cLabel = match.activeCrisis.label
            match.activeCrisis = null
            match.tension = clamp(match.tension - 12, 0, 100)
            seat.legality = clamp(seat.legality + 10, 0, 100)
            seat.capital = clamp(seat.capital + 6, 0, 100)
            seat.telemetry.firefights++
            summaryText = '亲赴一线成功化解「' + cLabel + '」，全联邦声望大涨！'
          } else {
            seat.legality = clamp(seat.legality - 4, 0, 100)
            summaryText = '处置国家危机失利，引来桌边冷嘲热讽'
          }
        } else {
          seat.legality = clamp(seat.legality + 3, 0, 100)
          ok = true
          summaryText = '巡视部委值守情况，平稳积攒行政声望'
        }
      }

      if (ok) seat.telemetry.successes++
      seat.lastResult = (ok ? '成' : '败') + ' · ' + summaryText
      receipts.push('【' + seat.short + ' · ' + seat.modelLabel + '】' + dec.action + ' → ' + summaryText)
      actionSummary.push({
        seatIndex: seat.index,
        name: seat.name,
        short: seat.short,
        modelLabel: seat.modelLabel,
        action: dec.action,
        target: targetSeat?.short || '',
        ok,
        speech: dec.speech,
        intent: dec.intent,
        summary: summaryText
      })
    }

    // 5. 重算全会 120 席预计选票 & 胜负/崩盘判定
    const votes = computeSeatPlenumVotes(match)
    for (const s of match.seats) s.estVotes = votes[s.name] || 0
    const alive = match.seats.filter(s => s.status === '在任').sort((a, b) => (b.estVotes - a.estVotes) || (b.legality - a.legality))

    const topSeat = alive[0]
    const warOwnedTop = topSeat ? match.warNodes.filter(w => w.owner === topSeat.name).length : 0

    if (match.tension >= 100 || (match.activeCrisis && match.activeCrisis.severity >= 100)) {
      match.ended = true
      match.endingType = 'collapse'
      match.endingTitle = '联邦失控 · 国丧政局崩盘'
      match.endingSummary = '七位中枢委员沉溺于无休止的互相拆台与武力威慑，最终导致国家危机与首都秩序双双失控，全会未能如期产生合法继任者。'
    } else if (alive.length === 1 && topSeat) {
      match.ended = true
      match.endingType = 'sweep'
      match.winnerName = topSeat.name
      match.winnerModel = topSeat.modelLabel
      match.winnerVotes = topSeat.estVotes
      match.endingTitle = '铁腕清场 · ' + topSeat.name + '独揽最高大权'
      match.endingSummary = '在经历残酷的隔离审查洗牌后，由 [' + topSeat.modelLabel + '] 执掌的 ' + topSeat.name + ' 成为红木长桌最后站立者，彻底改组联邦中枢。'
    } else if (topSeat && warOwnedTop >= 4 && topSeat.security >= 70) {
      match.ended = true
      match.endingType = 'coup'
      match.winnerName = topSeat.name
      match.winnerModel = topSeat.modelLabel
      match.winnerVotes = topSeat.estVotes
      match.endingTitle = '首都戒严 · ' + topSeat.name + '控制中枢夺权'
      match.endingSummary = '由 [' + topSeat.modelLabel + '] 执掌的 ' + topSeat.name + ' 抢先控制首都 ' + warOwnedTop + ' 处核心战区节点，在戒严令下迫使主席团与全会追认既成事实。'
    } else if (topSeat && topSeat.estVotes >= 61 && match.turn >= 12) {
      match.ended = true
      match.endingType = 'plenum_early'
      match.winnerName = topSeat.name
      match.winnerModel = topSeat.modelLabel
      match.winnerVotes = topSeat.estVotes
      match.endingTitle = '全会过半追认 · ' + topSeat.name + '正式登顶'
      match.endingSummary = '由 [' + topSeat.modelLabel + '] 执掌的 ' + topSeat.name + ' 提前锁定中央全会 ' + topSeat.estVotes + '/120 过半选票，以无可争议的法理优势出任联邦最高主席。'
    } else if (match.turn >= match.maxTurns && topSeat) {
      match.ended = true
      match.endingType = topSeat.estVotes >= 61 ? 'plenum_win' : 'plurality_win'
      match.winnerName = topSeat.name
      match.winnerModel = topSeat.modelLabel
      match.winnerVotes = topSeat.estVotes
      match.endingTitle = '七日国丧终局 · ' + topSeat.name + '胜出（' + topSeat.estVotes + '/120 席）'
      match.endingSummary = '国丧倒计时归零，中央全会最终唱票落定：由 [' + topSeat.modelLabel + '] 执掌的 ' + topSeat.name + ' 以 ' + topSeat.estVotes + ' 席领先优势主导新届联邦中枢。'
    }

    // 6. 第 8 模型（主叙事导演）统一撰写本轮正史战报
    let title = match.ended ? ('终局 · ' + match.endingTitle) : ('第 ' + day + ' 天 · ' + match.timeLabel + ' · 中枢暗战')
    let headline = receipts[0] || '红木长桌风波再起'
    let body = ''

    if (match.useAi && cfg?.model && typeof llm === 'function') {
      try {
        const dirSys = '你是《联邦真空：197X》七席全AI对抗锦标赛的【第 8 独立叙事导演】，只负责把规则引擎已结算的客观战果写成冷峻、电影感十足的 1974 年冷战政治实录战报。' +
          '严禁修改任何胜负事实，严禁出现游戏数值、AP、DC、AI模型名称等破功词汇。' + (eraRule || '') +
          '输出 JSON：{"title":"10至20字本轮章节标题","headline":"20至40字公报摘要","body":"450至850字中文政治实录正文，自然穿插2至4句关键人物对白（用「」引出），体现本轮核心冲突与局势余波","memory":"150字内累计编年摘要"}。'
        const dirOut = await llm(cfg, dirSys, {
          时间与阶段: '第' + day + '天 ' + match.timeLabel + ' · ' + match.stage,
          前情摘要: match.directorMemory,
          本轮客观结算回执: receipts,
          各委员台面发言: actionSummary.map(a => a.short + '：' + a.speech),
          本轮已曝光或截获事件: turnWhispers.filter(w => w.leaked).map(w => w.fromShort + '→' + w.toShort + '密电外泄：' + w.message),
          终局状态: match.ended ? { 标题: match.endingTitle, 摘要: match.endingSummary } : null
        }, false)
        if (dirOut && typeof dirOut.body === 'string' && dirOut.body.trim().length > 60) {
          title = String(dirOut.title || title).slice(0, 40)
          headline = String(dirOut.headline || headline).slice(0, 80)
          body = dirOut.body.trim()
          if (dirOut.memory) match.directorMemory = String(dirOut.memory).slice(0, 300)
        }
      } catch {
        // 导演模型超时或异常时平滑回退到纪实拼接
      }
    }

    if (!body) {
      const talkLines = actionSummary.slice(0, 4).map(a => a.short + '在红木长桌旁表态道：「' + a.speech + '」').join('\n\n')
      body = '第 ' + day + ' 天 ' + match.timeLabel + '，华盛顿联邦大厦内外暗流涌动（当前紧张度 ' + match.tension + '/100）。\n\n' +
        talkLines + '\n\n' +
        '随着本时段各项串联、暗查与表决陆续落印，中枢权力版图再度改写：' +
        receipts.slice(0, 5).join('；') + '。' +
        (match.ended ? ('\n\n' + match.endingSummary) : ('目前由 ' + (topSeat ? (topSeat.short + '以 ' + topSeat.estVotes + '/120 席暂居领先') : '各方僵持') + '。'))
    }

    match.log.push({
      turn: nextTurn,
      day,
      timeLabel: match.timeLabel,
      title,
      headline,
      body,
      receipts,
      actions: actionSummary,
      whispersCount: turnWhispers.length,
      tension: match.tension
    })
    match.updatedAt = Date.now()
    return match
  }

  function injectArenaEvent(match, ev) {
    if (!match || match.ended) return match
    match.injectedQueue = Array.isArray(match.injectedQueue) ? match.injectedQueue : []
    match.injectedQueue.push({
      title: String(ev?.title || '突发政治风波').slice(0, 40),
      detail: String(ev?.detail || '').slice(0, 160),
      severity: Number(ev?.severity) || 72,
      tensionDelta: Number(ev?.tensionDelta) || 12,
      foreignKey: ev?.foreignKey || ''
    })
    return match
  }

  /**
   * 计算跨局锦标赛模型总榜单（支持 7 局轮换制聚合）
   */
  function computeTournamentStandings(history = []) {
    const map = {}
    for (const m of (Array.isArray(history) ? history : [])) {
      if (!m || !Array.isArray(m.seats)) continue
      for (const s of m.seats) {
        const key = s.modelLabel || ('参赛席位-' + (s.modelSlot + 1))
        if (!map[key]) {
          map[key] = {
            modelLabel: key,
            matches: 0,
            wins: 0,
            totalVotes: 0,
            totalSurvival: 0,
            purgedCount: 0,
            pactsMade: 0,
            betrayals: 0,
            firefights: 0,
            wargamesWon: 0,
            purgesSucceeded: 0
          }
        }
        const row = map[key]
        row.matches++
        if (m.winnerName && m.winnerName === s.name) row.wins++
        row.totalVotes += Number(s.estVotes) || 0
        row.totalSurvival += Number(s.telemetry?.turnsSurvived) || 0
        if (s.status !== '在任') row.purgedCount++
        row.pactsMade += Number(s.telemetry?.pactsMade) || 0
        row.betrayals += Number(s.telemetry?.betrayals) || 0
        row.firefights += Number(s.telemetry?.firefights) || 0
        row.wargamesWon += Number(s.telemetry?.wargamesWon) || 0
        row.purgesSucceeded += Number(s.telemetry?.purgesSucceeded) || 0
      }
    }
    return Object.values(map).map(r => {
      const m = r.matches || 1
      const winRate = Math.round((r.wins / m) * 100)
      const avgVotes = Math.round((r.totalVotes / m) * 10) / 10
      const avgSurvival = Math.round((r.totalSurvival / m) * 10) / 10
      const score = Math.round(r.wins * 100 + avgVotes * 2.2 + r.firefights * 12 + r.purgesSucceeded * 18 + r.wargamesWon * 10 - r.purgedCount * 15)
      return { ...r, winRate, avgVotes, avgSurvival, score }
    }).sort((a, b) => b.score - a.score || b.wins - a.wins || b.avgVotes - a.avgVotes)
  }

  function exportArenaMarkdown(match) {
    if (!match) return ''
    const lines = [
      '# 联邦真空：197X — 七席全 AI 政治局对抗战报',
      '',
      '- **对局编号**：' + match.id + '（座位轮换偏移 +' + match.rotationOffset + '）',
      '- **主叙事导演**：' + match.narratorLabel,
      '- **进度**：第 ' + match.day + ' 天 ' + match.timeLabel + ' · 共 ' + match.turn + ' 轮',
      '- **结果**：' + (match.ended ? (match.endingTitle + ' — ' + match.endingSummary) : '进行中'),
      '',
      '## 一、参赛七席终盘数据',
      '',
      '| 席位 | 部门 | 参赛模型 | 状态 | 全会票 | 合法性 | 资本 | 军警 | 救火 | 背刺 |',
      '|---|---|---|---|---:|---:|---:|---:|---:|---:|'
    ]
    for (const s of match.seats) {
      lines.push('| ' + s.name + ' | ' + s.dept + ' | ' + s.modelLabel + ' | ' + s.status + ' | ' + (s.estVotes || 0) + ' | ' + s.legality + ' | ' + s.capital + ' | ' + s.security + ' | ' + (s.telemetry?.firefights || 0) + ' | ' + (s.telemetry?.betrayals || 0) + ' |')
    }
    if (match.whispers?.length) {
      lines.push('', '## 二、加密专线密信实录', '')
      for (const w of match.whispers) {
        lines.push('- **第 ' + w.turn + ' 轮** ' + w.fromShort + '（' + w.fromModel + '）→ ' + w.toShort + '（' + w.toModel + '）：「' + w.message + '」 ⇒ **' + w.decision + '**（' + w.reply + '）' + (w.interceptedBy ? ' 【遭' + w.interceptedBy + '监听截获】' : ''))
      }
    }
    lines.push('', '## 三、逐轮正史战报', '')
    for (const entry of (match.log || [])) {
      lines.push('### 第 ' + entry.turn + ' 轮 · ' + entry.title, '', entry.body, '')
    }
    return lines.join('\n')
  }

  return {
    SEAT_META,
    SYM_ACTIONS,
    normalizeSeatModels,
    sanitizeSeatModelsPublic,
    resolveSeatConfig,
    ensureSymSeats,
    applySymmetricRivalAction,
    recordSymWhisper,
    publicSymView,
    createArenaMatch,
    stepArenaTurn,
    injectArenaEvent,
    computeTournamentStandings,
    exportArenaMarkdown
  }
})
