(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./atlas.js'), require('./factions.js'), require('./council.js'), require('./bridge.js'))
  } else {
    root.FedRuntime = factory(root.FedAtlas, root.FedFactions, root.FedCouncil, root.FedBridge)
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (atlas, factions, council, bridgeLib) {
  const DEFAULT_SCENES = [
    'broadcast_tower', 'cold_sea_strait', 'federal_hall', 'gray_house',
    'guards_base', 'october_works', 'red_star_square', 'werner_death', 'werner_memorial'
  ]

  /**
   * 构造浏览器与 Node 共用的核心推演引擎实例
   */
  function createRuntime(opts) {
    const card = structuredClone(opts.card)
    const preset = structuredClone(opts.preset)
    const starts = atlas.adapt(structuredClone(opts.starts))
    const regionsData = opts.regions
    const lakesData = opts.lakes
    const scenes = opts.scenes || DEFAULT_SCENES
    const rand = opts.rand
    const uuid = opts.uuid
    const fetchFn = opts.fetchFn || ((...a) => fetch(...a))

    atlas.install(card, preset)
    const W = Object.fromEntries(card.character_book.entries.map(a => [a.id, a.content]))

    // 补丁：保留原规则引擎独立骰式分支
    const patchedScript = atlas.rename(card.extensions.tavern_helper.scripts[2].content).replace(
      "if(name==='dmg'||name==='heal'){",
      "if(name==='heal'||(name==='dmg'&&!(p.length===1&&!Object.keys(n).length&&/^(?=.*\\d+[dD]\\d+)[\\d.dD+\\-*/×÷() ]+$/.test(p[0])))){"
    )
    const { E, guard } = opts.evalEngine(patchedScript)

    const ids = 'gregory kane horn lambert moro klaus stone'.split(' ')
    const people = starts.filter(s => !s.late && s.mode === 'preset').map(({ sd }, i) => ({ ...sd.主角, id: ids[i] }))
    const names = people.map(a => a.姓名)
    const blocs = Object.keys(starts[0].sd.地方与部门票仓)
    const npc = W[33].match(/<npc_data>\[名称[\s\S]*?<\/npc_data>/g).map(raw => ({
      raw,
      name: raw.match(/名称\|([^\]]+)/)[1],
      id: raw.match(/头像\|([^\]]+)/)[1]
    }))
    const actions = '自由行动 议场发言 游说委员 起草修正案 拉拢票仓 争取地方 地方稳控 缔结同盟 交易卷宗 核验卷宗 销毁卷宗 调查政敌 接触配角 公开卷宗 主席团表决 全会表决 隔离审查 缓和局势 西欧贷款 安抚工潮 技能 先攻 恢复 军推 休整'.split(' ')
    const plots = '拉票串联 窃听挖料 军警布防 舆论放风 秘密交易'.split(' ')
    const bridge = bridgeLib.create(card, preset)
    const parse = raw => bridge.parse(raw, scenes, [...people, ...npc])
    const pick = a => a[rand(a.length)]
    const clamp = n => Math.min(100, Math.max(-100, n))
    const check = (ok, msg) => { if (!ok) throw Error(msg) }
    const strip = s => String(s || '').replace(/<%[\s\S]*?%>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/[*>]/g, '').trim()

    async function llm(c, system, payload, agent = false) {
      const url = new URL(c.url.replace(/\/+$/, '') + '/chat/completions')
      check(url.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), '外部接口请使用 HTTPS')
      let res
      try {
        res = await fetchFn(url, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(90000),
          headers: { 'Content-Type': 'application/json', ...(c.key ? { Authorization: 'Bearer ' + c.key } : {}) },
          body: JSON.stringify({
            model: agent && c.agent || c.model,
            stream: false,
            temperature: agent ? .45 : .86,
            max_tokens: agent ? 320 : 3600,
            messages: [
              { role: 'system', content: system + '\n仅返回合法 JSON 对象，中文内容。' },
              { role: 'user', content: JSON.stringify(payload) }
            ]
          })
        })
      } catch (err) {
        throw Error('模型请求失败：' + (err?.message || '网络或跨域受阻') + (opts.isBrowser ? '（纯网页直链调用第三方 API 需服务商开启 CORS，或改用本地演示/本机 Node 版）' : ''))
      }
      check(res.ok, '模型接口 HTTP ' + res.status)
      const text = (await res.json()).choices?.[0]?.message?.content || ''
      try {
        return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
      } catch {
        if (!agent && /<content\b/i.test(text)) return { body: text }
        throw Error('模型未返回可解析 JSON，已保留行动前存档。')
      }
    }

    function start(b) {
      const base = starts.find(a => a.i === b.i && a.late === !!b.late && a.mode === b.mode)
      check(base, '无效开局')
      const { sd, text } = structuredClone(base), h = sd.主角
      if (b.mode !== 'preset') {
        check(typeof b.name === 'string' && b.name.trim().length >= 2 && /^[\p{L}· .-]{2,32}$/u.test(b.name) && !names.some(n => n.includes(b.name)), '请填写不同于七席的自创姓名')
        h.姓名 = b.name; h.别名 = [b.name]; h.简介 = String(b.bio || h.职务).slice(0, 300)
      }
      if (b.stats) {
        const v = Object.keys(h.属性).map(k => b.stats[k])
        check(v.every(n => Number.isInteger(n) && n >= 8 && n <= 20) && v.reduce((a, b) => a + b) === Object.values(h.属性).reduce((a, b) => a + b), '四维配点须用完且总数不变')
        h.属性 = b.stats
      }
      if (b.hard) for (const m of Object.values(sd.主席团成员)) m.阴谋进度 += 10
      const opening = text.replaceAll('CUSTOMNAME', () => h.姓名).replaceAll('CUSTOMBIO', () => h.简介)
      const cg = opening.match(/cg="(\w+)"/)?.[1] || (b.late ? 'federal_hall' : ['werner_death', 'werner_death', 'guards_base', 'werner_death', 'broadcast_tower', 'guards_base', 'federal_hall'][b.i])
      return { sd, i: b.i, turn: 0, auth: false, ratified: false, minds: {}, memory: '', log: [{ title: '入局 · ' + h.姓名, time: sd.世界状态.时刻, cg, ...parse(opening) }] }
    }

    function view(g) {
      council.ensure(g, names)
      const seats = Object.fromEntries(Object.entries(g.sd.主席团成员).map(([n, a]) => [n, {
        stance: council.stance(a),
        publicStance: council.publicStance(g, n),
        relation: council.relation(g, n),
        goal: g.profiles[n].goal,
        pressure: g.profiles[n].pressure,
        pressureQuote: g.profiles[n].pressureQuote,
        conditionMet: !!g.profiles[n].conditionMet,
        speech: g.speeches?.[n] || council.voices[names.indexOf(n)]
      }]))
      for (const [i, v] of g.log.entries()) {
        if (v.blocks) continue
        let raw = v.body
        if (!i && !g.sd.替位原名) {
          const base = starts.find(a => a.mode === 'preset' && a.i === g.i && a.text.includes('time="' + v.time + '"'))
          if (base) raw = base.text
        }
        const a = parse(raw)
        v.blocks = a.blocks; v.location = a.location || v.location; v.mood = a.mood
      }
      return {
        ...g,
        links: factions.publicLinks(g),
        seats,
        schedule: council.getSchedule(g),
        chains: council.dossierChains(g),
        motion: g.motion,
        floorEvents: (g.floorEvents || []).slice(-10),
        profiles: undefined,
        minds: undefined,
        memory: undefined
      }
    }

    function preview(b, old) {
      let raw = atlas.rename(String(b.text || '').slice(0, 8000))
      check(raw.trim(), '请粘贴酒馆原文或规则宏')
      const sd = structuredClone(old?.sd || starts[0].sd)
      raw = bridge.expand(raw, Object.create(null), rand)
      if (/^\s*@/.test(raw)) raw = '<检定结算>' + raw + '</检定结算>'
      const v = parse(raw)
      v.receipts = v.receipts.map(t => {
        check(t.length <= 1400 && !/\d{4,}/.test(t) && (t.match(/@/g) || []).length <= 24, '试算请使用较短的宏与骰式')
        const a = E.rewriteMessage(sd, '<检定结算>' + t + '</检定结算>', { rng: () => rand(1000000) / 1000000 })
        check(!a.error, a.error)
        return strip(a.text)
      })
      return { ...v, title: '原文预览 · ' + sd.主角.姓名 }
    }

    function forecast(g, act) {
      const { 主角: h, 主席团成员: m, 世界状态: w, 地方与部门票仓: b } = g.sd
      return { 背景: atlas.intro, 行动: act, 形势: w, 主角: h.姓名, 席位: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [v.状态, v.威信]])), 票仓: b, 议案授权: g.auth, 全会追认: g.ratified }
    }

    function resources(pr, w) {
      return { 合法性: pr.合法性, 政治资本: pr.政治资本, 军警控制: pr.军警控制, 秘密资金: pr.秘密资金, 紧张度: w.局势紧张度 }
    }

    async function turn(g, b, c) {
      check(!g.end, '本局已结束')
      const s = g.sd, h = s.主角, w = s.世界状态, m = s.主席团成员, pr = h.政治资源
      council.ensure(g, names)
      const before = resources(pr, w)
      const beforeAtt = Object.fromEntries(Object.entries(m).map(([n, v]) => [n, v.对玩家态度]))
      const beforeBlocs = Object.fromEntries(Object.entries(s.地方与部门票仓).map(([k, v]) => [k, v.倾向]))
      const beforeProvs = Object.fromEntries((g.provinces || []).map(p => [p.name, p.score]))
      let t = String(b.text || '').trim().slice(0, 1200), kind = b.kind, who = b.who, bloc = b.bloc, other = b.other, skill = b.skill
      check(actions.includes(kind) && Object.hasOwn(m, who) && blocs.includes(bloc), '行动参数无效')
      const demo = c.mode === 'demo', active = Object.keys(m).filter(n => m[n].状态 === '在任')
      if (kind === '自由行动') {
        check(t, '请输入行动')
        if (!demo) {
          const plan = await llm(c, '你是意图分类器。把玩家的话归为最贴切的一项。只返回 {kind,who,bloc,other,skill}，值严格取自列表。普通对话用自由行动，不推测未下达的命令。', { 输入: t, 类别: actions, 对象: active, 票仓: blocs, 配角: npc.map(v => v.name), 技能: Object.keys(h.技能) }, true)
          if (actions.includes(plan.kind)) kind = plan.kind
          if (['军推', '公开卷宗', '交易卷宗', '核验卷宗', '销毁卷宗', '缔结同盟', '起草修正案', '争取地方', '地方稳控'].includes(kind)) throw Error('请手动选择' + kind + '并指定参数')
          if (active.includes(plan.who)) who = plan.who
          if (blocs.includes(plan.bloc)) bloc = plan.bloc
          if (npc.some(n => n.name === plan.other)) other = plan.other
          if (Object.hasOwn(h.技能, plan.skill)) skill = plan.skill
        } else {
          who = active.find(n => t.includes(n.split('·').pop())) || who
          kind = /全会表决/.test(t) ? '全会表决' : /调查|查阅|追问|核验|侦查/.test(t) ? '调查政敌' : /谈|游说|联络|联系|说服/.test(t) ? '游说委员' : /休整|休息/.test(t) ? '休整' : '自由行动'
        }
      }
      const focuses = ['议场发言', '起草修正案', '缔结同盟', '交易卷宗', '游说委员', '调查政敌', '隔离审查', '技能', '先攻']
      if (focuses.includes(kind)) check(active.includes(who), '请选在任对象')
      check(kind !== '全会表决' || (g.auth && w.天数 === 7), '须先取得主席团授权，并等到第七天')
      const receipts = [], events = [], run = raw => {
        const a = E.rewriteMessage(s, '<检定结算>' + raw + '</检定结算>', { rng: () => rand(1000000) / 1000000 })
        check(!a.error, a.error); receipts.push(strip(a.text)); events.push(...a.events); return a.events.at(-1)
      }
      const action = kind + ' ' + (['争取地方', '地方稳控'].includes(kind) ? b.region : ['公开卷宗', '交易卷宗', '核验卷宗', '销毁卷宗'].includes(kind) ? '《' + b.file + '》' : '') + (focuses.includes(kind) ? who : kind === '拉拢票仓' ? bloc : kind === '接触配角' ? other : '') + ' ' + t
      const dc = c.difficulty === 'hard' ? 15 : c.difficulty === 'story' ? 10 : 13
      const roll = (k, n = dc) => ['成功', '大成功'].includes(run('@roll(主角,' + k + ',DC=' + n + ')').outcome)
      const tick = kind === '休整' || pr.AP.当前 === 1
      check(pr.AP.当前 > 0, '行动点耗尽')
      const attitude = (v, delta) => { v.对玩家态度 = clamp(v.对玩家态度 + delta) }
      if (s.待处理事件) {
        const rival = active.find(n => s.待处理事件.includes(n))
        if (rival) {
          const ok = roll('意志')
          m[rival].阴谋进度 = ok ? 35 : 60
          pr.合法性 = Math.max(0, pr.合法性 - (ok ? 0 : 16))
          receipts.push(ok ? '化解突袭' : '遭到反扑，合法性 −16')
        }
        s.待处理事件 = ''
      }
      council.prepare(g, names, run, kind, who, b, receipts, roll, check)
      switch (kind) {
        case '议场发言': {
          check(t, '请填写公开发言内容')
          const delta = roll('威望') ? 12 : -4
          attitude(m[who], delta)
          for (const name of active) council.contact(g, name, '公开发言致' + who + '「' + t.slice(0, 100) + '」', name === who ? Math.sign(delta) * 3 : 0)
          receipts.push(who + ' 态度 ' + delta)
          break
        }
        case '游说委员': {
          const delta = roll('手腕') ? 18 : -5
          attitude(m[who], delta)
          council.contact(g, who, delta > 0 ? '游说达成共识' : '游说破裂', delta > 0 ? 5 : -3)
          receipts.push(who + ' 态度 ' + delta)
          break
        }
        case '调查政敌':
          if (roll('机密')) {
            m[who].阴谋进度 = Math.max(0, m[who].阴谋进度 - 22)
            const got = council.createInvestigationDossier(g, who, rand)
            const hits = factions.investigate(g, who)
            receipts.push('取得《' + got.key + '》（归入「' + got.chain + '」' + (got.possiblyFake ? ' · 来源存疑建议先核验' : '') + '），压制阴谋。查获秘密往来 ' + hits + ' 条')
          }
          break
        case '拉拢票仓': {
          const v = s.地方与部门票仓[bloc]
          v.倾向 = clamp(v.倾向 + (roll('威望') ? 18 : -4))
          receipts.push(bloc + ' 倾向 ' + v.倾向)
          break
        }
        case '接触配角': {
          const a = npc.find(v => v.name === other)
          check(a, '请选择配角')
          E.rewriteMessage(s, a.raw)
          if (roll('手腕', Number(a.raw.match(/收买DC\s*(\d+)/)?.[1] || dc))) {
            h.密谋承诺[other] = a.raw.match(/筹码\|([^\]]+)/)?.[1] || '暗中协助'
            pr.政治资本 = Math.min(100, pr.政治资本 + 5)
            receipts.push('获得协助，政治资本 +5')
          }
          break
        }
        case '公开卷宗': {
          const f = h.机密档案库[b.file]
          check(f && !f.已使用 && !f.已销毁 && active.includes(f.目标), '请选择指向在任政敌的在库卷宗')
          const chains = council.dossierChains(g), chain = chains.find(x => x.name === f.证据链)
          if (f.伪造确认 || (f.可能伪造 && !f.已核验)) {
            pr.合法性 = Math.max(0, pr.合法性 - 12)
            f.已使用 = true; f.状态 = '已公开'
            attitude(m[f.目标], -18)
            council.contact(g, f.目标, '公开存疑卷宗《' + b.file + '》，反遭质疑', -20)
            receipts.push('公开《' + b.file + '》【反噬】该证据存在伪造破绽，各方公开质疑书记处公信力，我方合法性 −12，当事人态度 −18')
          } else {
            const corroborated = !!chain?.corroborated
            run('@leak(' + f.目标 + ',力度=' + (corroborated ? '3d6+6' : '2d6+4') + ')')
            f.已使用 = true; f.状态 = '已公开'
            const extra = corroborated ? -23 : -15
            attitude(m[f.目标], extra)
            if (corroborated) pr.合法性 = Math.min(100, pr.合法性 + 8)
            council.contact(g, f.目标, (corroborated ? '联证公开《' : '公开《') + b.file + '》，态度 ' + extra, corroborated ? -30 : -25)
            receipts.push((corroborated ? '证据链「' + chain.name + '」互相印证【联证生效】合法性 +8，' : '') + '当事人态度 ' + extra + '。阵营反应：' + Object.entries(f.阵营解读 || {}).map(([k, v]) => k + '「' + v + '」').join('；'))
          }
          break
        }
        case '隔离审查': run('@purge(' + who + ',方式=双规审查)'); break
        case '西欧贷款': run('@foreign(势力=西欧联盟,行动=暗中交易,变化=+10)'); break
        case '安抚工潮': run('@foreign(势力=欧陆红星,行动=秘密安抚,变化=-15)'); break
        case '缓和局势': run('@tension(变化=-8)'); break
        case '先攻': run('@init(主角) @init(' + who + ')'); break
        case '技能': check(Object.hasOwn(h.技能, skill), '请选择技能'); run('@skill(主角,' + skill + ',' + who + ')'); break
        case '恢复': run('@heal(主角,1d6)'); h.基础状态.体力.当前 = h.基础状态.体力.最大; break
        case '军推':
          check(w.局势紧张度 >= 60, '紧张度达到60后解锁')
          check(['强攻', '断补', '策反'].includes(b.method) && ['联邦大厦', '广播塔', '电话总局', '灰楼', '三号桥'].includes(b.node), '请选择节点和方式')
          run('@wargame(节点=' + b.node + ',方式=' + b.method + ',攻力=' + Math.round(9 + pr.军警控制 / 12) + ',守力=12,地形=2)')
          break
        case '自由行动': roll('意志'); break
      }
      if (!tick || kind !== '休整') run('@cost(主角,AP=1)')
      if (tick) {
        run('@tick(小时=6)')
        const provAlerts = council.tickProvinces(g, rand)
        for (const alertText of provAlerts) receipts.push('地方急报 · ' + alertText)
      }
      council.sync(g)
      const decisions = await Promise.all(active.filter(n => m[n].状态 === '在任').map(async n => {
        const a = m[n], preferred = [0, 1, 2, 4, 3, 2, 0][names.indexOf(n)]
        const profile = council.privateView(g, n)
        const fallback = { action: profile.trust < 0 ? '窃听挖料' : rand(3) ? plots[preferred] : pick(plots), bloc: rand(3) ? blocs[[0, 2, 1, 3, 0, 1, 4][names.indexOf(n)]] : pick(blocs), intent: profile.goal }
        let v = fallback
        if (c.mode === 'multi') {
          v = await llm(c, '扮演单一政敌，依据自己立场和有限情报作独立决定。结合个人记忆修正判断。返回 {action,bloc,intent,judgment,speech,partner,move}，partner选同僚关系中的一人，move从结盟、交易、密谋、背叛中选择，背叛需盟约，结盟需信任至少20，judgment是私下对玩家的评价，speech是30字内的本轮公开发言，不得泄露私下情报，行动和票仓必须从候选选取，意图限50字。', { 姓名: n, 同僚关系: factions.own(g, n), 独立记忆: profile, 本人: strip(W[901 + names.indexOf(n)]), 状态: a, 公开局势: forecast(g, kind === '议场发言' ? action : '未披露'), 上轮意图: g.minds[n], 候选: plots, 票仓: blocs }, true)
          check(plots.includes(v.action) && blocs.includes(v.bloc), '政敌返回了无效指令，本轮未存档')
        }
        g.minds[n] = String(v.intent || '').slice(0, 80)
        return { n, pair: factions.proposal(g, n, v, rand), speech: typeof v.speech === 'string' ? v.speech.slice(0, 100) : '', judgment: typeof v.judgment === 'string' ? v.judgment.slice(0, 100) : '', action: v.action, bloc: v.bloc, priority: rand(35) - profile.trust / 3 + a.阴谋进度 / 4 - a.对玩家态度 / 3 }
      }))
      decisions.sort((a, b) => b.priority - a.priority)
      for (const v of decisions.filter(v => m[v.n].对玩家态度 < 0).slice(0, tick ? 2 : 1)) {
        const ev = run('@plot(' + v.n + ',行动=' + v.action + ',票仓=' + v.bloc + ',隐蔽=是)')
        v.executed = true; v.leaked = ev.leaked; v.success = ev.success
        if (!ev.leaked) receipts.pop()
        if (ev.leaked) m[v.n].当前动向 = '行动暴露 · ' + v.action
      }
      const contacts = factions.settle(g, decisions, rand)
      for (const x of contacts.filter(x => x.known)) receipts.push('主席团动态 · ' + x.n + ' → ' + x.b + ' · ' + x.action + ' · ' + x.detail)
      guard(s); g.turn++; council.sync(g); council.finish(g, names, decisions, kind, who, t)
      const tier = [30, 60, 85].filter(k => w.局势紧张度 >= k).length, stage = w.当前阶段 === '丧期第一夜' ? 0 : w.当前阶段 === '主席团拉锯' ? 1 : 2
      const crisis = (W[30] || '').split('\n').filter(l => /^- \d/.test(l))[stage * 4 + tier]?.split('：').pop()?.split('；')[0] || ''
      if (pr.合法性 <= 0 || h.身份状态 !== '在任') g.end = '失去执政资格'
      else if (g.auth && g.ratified) g.end = '获得主席团与中央全会双重授权，正式接任最高主席'
      else if (!w.治丧倒计时小时) g.end = '国丧结束，未能获得双重授权'
      council.brief(g, kind)
      let next = { title: kind, body: (tick ? crisis + '\n\n' : '') + '【本地推演】' + (g.end || '本轮行动已结算。请查阅回执，决定下一步。'), options: [], cg: tick ? ['werner_death', 'gray_house', 'federal_hall', 'werner_memorial', 'october_works', 'guards_base', 'red_star_square'][w.天数 - 1] : '' }
      if (!demo) {
        const scope = [action, w.地点, g.log.at(-1).body.slice(-800)].join(' ')
        const lore = card.character_book.entries.filter(a => a.enabled && ![3, 4, 5, 6, 7, 8, 30, 32, 33].includes(a.id) && (!s.替位原名 || !a.comment.includes(s.替位原名)) && (a.constant || a.id >= 901 || a.keys.some(k => scope.includes(k)))).map(a => a.comment + '\n' + strip(a.content))
        lore.push(strip(W[3].match(/<阶段规则_[^>]+>[\s\S]*?<\/阶段规则_[^>]+>/g)[stage]))
        const styles = bridge.styles(c, rand)
        if (c.mode === 'single' && kind === '议场发言') styles.push('本轮是公开讨论。另返回 speeches 对象，以在任委员全名为键，逐人写一句回应玩家发言的公开台词。不得公开密谋。')
        const v = await llm(c, '你是联邦真空叙事导演，仅负责小说叙事。以已结算回执为准，不修改变量，不打印数值、幕后推演或宏，不泄漏未被发现的密谋。不要代玩家决定。输出 {title,body,options,cg,location,memory,mood,dispatch}。mood为场景氛围。dispatch是可选数组，最多两条“地点|同步发生的公开事件”，不可泄露秘密。body 600至1200字，分段，角色对白格式为{角色全名}：<头像代号|神态>台词</头像代号>，未执行的意图不能写成事实。只在证据充分后揭露死亡真相；options 为4条可点击的具体行动字符串；cg 只能从场景键选或留空，location为本轮落点，memory总结最新局势和伏笔400字以内。' + styles.join('\n'), {
          政敌间往来仅导演可见_只有known为真才可公开: contacts, 每日日程: council.getSchedule(g), 当前议案: g.motion, 证据链进度: council.dossierChains(g), 地方局势: g.provinces, 议场发言: g.speeches, 同盟: g.pacts, 本日简报: g.bulletins.at(-1), 人物代号: [...people, ...npc].map(a => [a.姓名 || a.name, a.id]), 背景: lore, 身份: h, 实际局势: forecast(g, action), 境外: s.境外态势, 战区: s.战区, 配角: kind === '接触配角' ? (npc.find(v => v.name === other)?.raw || null) : null, 已替位: s.替位原名, 幕后情报仅供导演: decisions.map(v => ({ 角色: v.n, 意图: g.minds[v.n], 行动: v.action, 票仓: v.bloc, 执行: !!v.executed, 成功: v.success, 暴露: v.leaked })), 近期: g.log.slice(-3).map(({ title, body, action, receipts }) => ({ title, body, action, receipts })), 摘要: g.memory, 行动: action, 回执: receipts, 时段事件候选: tick ? crisis : null, 待处理: s.待处理事件, 结局: g.end, 场景键: scenes
        })
        check(typeof v.body === 'string' && v.body.length, '叙事为空')
        const locations = { werner_death: '一号官邸', federal_hall: '联邦大厦', gray_house: '灰楼', red_star_square: '红星广场', guards_base: '近卫军基地', october_works: '十月工厂', broadcast_tower: '中央广播塔', werner_memorial: '治丧大厅', cold_sea_strait: '白令海峡' }
        if (Object.hasOwn(locations, v.cg) && typeof v.location === 'string' && v.location.includes(locations[v.cg])) w.地点 = locations[v.cg]
        g.memory = String(v.memory || g.memory).slice(0, 800)
        if (c.mode === 'single' && kind === '议场发言' && v.speeches) {
          for (const n of active) if (typeof v.speeches[n] === 'string' && v.speeches[n].trim()) g.speeches[n] = v.speeches[n].slice(0, 140)
        }
        const parsed = parse(v.body)
        check(parsed.body, '未返回可见剧情，行动未保存')
        next = { ...parsed, title: String(v.title || kind), options: Array.isArray(v.options) && v.options.length ? v.options.slice(0, 4).map(String) : parsed.options, cg: scenes.includes(v.cg) ? v.cg : parsed.cg || next.cg, mood: parsed.mood || String(v.mood || ''), dispatch: (parsed.dispatch.length ? parsed.dispatch : Array.isArray(v.dispatch) ? v.dispatch : []).slice(0, 2).map(String) }
      }
      if (kind === '议场发言') g.debates.push({ day: w.天数, turn: g.turn, who, text: t, replies: g.speeches })
      council.ensureDossiers(g)
      const snapshot = resources(pr, w)
      const changes = Object.entries(snapshot).filter(([k, v]) => v !== before[k]).map(([k, v]) => [k, v - before[k]])
      const deltas = []
      const reason = kind + (focuses.includes(kind) ? ' · ' + who.split('·').at(-1) : ['争取地方', '地方稳控'].includes(kind) ? ' · ' + b.region : kind === '拉拢票仓' ? ' · ' + bloc : '')
      for (const [k, v] of Object.entries(snapshot)) if (v !== before[k]) deltas.push({ label: k, from: before[k], to: v, delta: v - before[k], reason, category: 'resource' })
      for (const [n, v] of Object.entries(m)) if (v.对玩家态度 !== beforeAtt[n]) deltas.push({ label: n.split('·').at(-1) + '态度', from: beforeAtt[n], to: v.对玩家态度, delta: v.对玩家态度 - beforeAtt[n], reason, category: 'attitude' })
      for (const [k, v] of Object.entries(s.地方与部门票仓)) if (v.倾向 !== beforeBlocs[k]) deltas.push({ label: k + '倾向', from: beforeBlocs[k], to: v.倾向, delta: v.倾向 - beforeBlocs[k], reason, category: 'bloc' })
      for (const p of g.provinces || []) if (p.score !== beforeProvs[p.name]) deltas.push({ label: p.name + '倾向', from: beforeProvs[p.name], to: p.score, delta: p.score - beforeProvs[p.name], reason, category: 'province' })
      g.log.push({ ...next, kind, action, location: next.location || w.地点, receipts, day: w.天数, time: w.时刻, changes, deltas: deltas.slice(0, 12) })
      return g
    }

    function normalizeSave(g) {
      if (!g) return null
      if (g.worldVersion === 3) return atlas.restore(g)
      if (g.worldVersion) return g
      const updated = atlas.adapt(g, g.sd.替位原名 ? g.sd.主角.姓名 : '')
      check(Object.keys(updated.sd.主席团成员).length === 6, '旧档姓名冲突，原存档已保留')
      return updated
    }

    function buildBookArchive() {
      const catalog = [
        { id: 2, cat: '历史', code: 'HIS-00', title: '联邦总纲 · 新大陆社会主义联邦', sub: '立国基调与 197X 镜像冷战' },
        { id: 18, cat: '历史', code: 'HIS-01', title: '大坍塌、十月起义与卫国战争', sub: '1871–1945 历史总录（上）' },
        { id: 25, cat: '历史', code: 'HIS-02', title: '维尔纳二十八年与七人旧账', sub: '1946–1974 历史总录（下）' },
        { id: 20, cat: '历史', code: 'HIS-03', title: '罗斯拉维亚联邦共和国', sub: '寒海对岸的头号冷战宿敌' },
        { id: 26, cat: '历史', code: 'HIS-04', title: '铁幕欧亚与周边各国', sub: '197X 全球冷战阵营图谱' },
        { id: 19, cat: '地点', code: 'GEO-01', title: '四大加盟共和国与华盛顿', sub: '1.8 亿人口版图与 26 地方席位' },
        { id: 16, cat: '地点', code: 'GEO-02', title: '一号官邸与治丧谜团', sub: '松林禁区 · 凌晨 03:17 现场' },
        { id: 17, cat: '地点', code: 'GEO-03', title: '联邦大厦与全会程序', sub: '主席团 7 席与 120 席表决规程' },
        { id: 27, cat: '地点', code: 'GEO-04', title: '197X 联邦社会民生与黑市', sub: '红蓝配给券、特供白票与基层情绪' },
        { id: 21, cat: '体制', code: 'SYS-01', title: '五大权力机构与双轨潜规则', sub: '程序战与暴力掀桌的边界' },
        { id: 22, cat: '体制', code: 'SYS-02', title: '红封卷宗、红机专线与红匣子', sub: '中枢核心实物筹码与移交铁律' },
        { id: 23, cat: '体制', code: 'SYS-03', title: '主席团七大政治光谱', sub: '台面下的国家路线交锋' },
        { id: 28, cat: '体制', code: 'SYS-04', title: '联邦军队、内卫旅与核威慑链', sub: '强力部门部署与制衡架构' },
        { id: 29, cat: '体制', code: 'SYS-05', title: '七日国丧 168 小时日程', sub: '国内外重大节点事件时钟' },
        { id: 30, cat: '体制', code: 'SYS-06', title: '局势紧张度危机矩阵', sub: '分阶段分档位触发事件表' },
        { id: 31, cat: '体制', code: 'SYS-07', title: '境外势力介入与外情博弈', sub: '三方动态数值与涉外红线' }
      ]
      const list = []
      for (const item of catalog) {
        if (!W[item.id]) continue
        list.push({ ...item, body: strip(W[item.id]) })
      }
      people.forEach((p, idx) => {
        const raw = W[901 + idx]
        list.push({
          id: 901 + idx,
          cat: '主席团',
          code: 'PRE-0' + (idx + 1),
          title: p.姓名,
          sub: p.职务 + ' · ' + (p.政治光谱 || p.派系),
          avatar: p.id,
          tags: [p.派系, p.战斗定位, p.政治光谱].filter(Boolean),
          body: raw ? strip(raw) : (p.简介 + '\n\n【上位国家愿景】\n' + (p.上位国家愿景 || ''))
        })
      })
      npc.forEach((a, idx) => {
        const fields = [...a.raw.matchAll(/\[([^|\]]+)\|([^\]]+)\]/g)].map(([, k, v]) => [k.trim(), v.trim()]).filter(([k]) => k !== '头像')
        const role = fields.find(([k]) => /职务|身份|定位/.test(k))?.[1] || '关键配角'
        list.push({
          id: 'npc_' + idx,
          cat: '配角',
          code: 'NPC-' + String(idx + 1).padStart(2, '0'),
          title: a.name,
          sub: role,
          avatar: a.id,
          fields,
          body: fields.map(([k, v]) => k + ': ' + v).join('\n')
        })
      })
      return list
    }

    function initPayload(slotSummaries, cfgView) {
      return {
        lakes: lakesData,
        shapes: regionsData,
        regions: atlas.regions,
        intro: atlas.intro,
        people,
        npc,
        blocs,
        actions,
        scenes,
        books: card.character_book.entries.filter(e => e.id >= 16 && e.id <= 31 && e.id !== 24).map(e => [e.comment, strip(e.content)]),
        bookArchive: buildBookArchive(),
        config: cfgView,
        slots: slotSummaries
      }
    }

    return {
      start, view, preview, turn, llm, check, normalizeSave, initPayload,
      ensureCommit: g => { council.ensure(g, names); g.worldVersion = 4; g.id = uuid(); return g },
      slotSummary: g => g ? g.sd.主角.姓名 + ' · 第' + g.sd.世界状态.天数 + '天 · ' + g.turn + '轮' : '空白'
    }
  }

  return { createRuntime, DEFAULT_SCENES }
})
