(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./atlas.js'), require('./factions.js'))
  else root.FedCouncil = factory(root.FedAtlas, root.FedFactions)
})(typeof globalThis !== 'undefined' ? globalThis : this, function (atlas, factions) {
  const { regions } = atlas
  const local = '地方工业诸侯'

  const goals = [
    '保住书记处的人事提名权',
    '扩大保卫部的独立调查权',
    '确保近卫系统的预算优先',
    '推动国企改革和外贸试点',
    '让工人代表参与干部审查',
    '恢复集体领导，限制特供',
    '争取地方财政与工厂自治'
  ]

  const voices = [
    '先把名单交给书记处核对，我要看到每位提名人的签字。',
    '保卫部愿意尊重书记处的程序安排，前提是二楼封锁权不能交给军方。',
    '近卫系统可以保持克制，但我需要主席团先确认国防与警备预算。',
    '各位，面粉和燃料的拨款单今天必须有人签，外贸试点不能停。',
    '明早的头版还空着。工人们应当知道这里发生了什么，不能只靠闭门通知。',
    '老规矩还在。要让老同志签字，就必须把集体领导写进程序。',
    '地方代表已经在来电了。若不保障地方财政和铁路运力，我们不好交差。'
  ]

  const PRESSURES = [
    { clause: '保留书记处对中央全会名单的复核权', quote: '程序必须经过书记处核验，否则任何动议都缺少合法性。', opposes: [1] },
    { clause: '二楼与一号官邸封锁权归属保卫部，不得移交军方', quote: '保卫部愿意尊重书记处的程序安排，前提是二楼封锁权不能交给军方。', opposes: [2, 5] },
    { clause: '优先批准近卫系统战备与警备预算', quote: '只要军警预算和指挥链不受干预，近卫师会守住秩序。', opposes: [1, 3] },
    { clause: '保留政务院外贸试点与紧急外汇调拨权', quote: '经济不稳，谁当主席都坐不稳。先把拨款与外贸试点写进修正案。', opposes: [4, 6] },
    { clause: '在《真理灯塔报》公开治丧委员会成员与工人代表列席权', quote: '如果要宣传口配合定调，就必须允许工人代表列席审查。', opposes: [1, 3] },
    { clause: '明文恢复主席团集体领导并限制特供配额', quote: '不能再出现一人独断。把集体领导写入决议，我才考虑附议。', opposes: [0, 1] },
    { clause: '保障四大加盟共和国财政留成与铁路优先运力', quote: '地方代表坐夜车赶来华盛顿不是来当摆设的，财政和货运条文必须落纸。', opposes: [3] }
  ]

  const forces = ['钢铁工人工会与州际货运商', '河港粮商和沿岸码头工会', '谷物合作社与铁路工会', '太平洋船厂和西部果农联盟']
  const issues = ['保障夜班工资', '保留本地粮食配额', '提高小麦收购价', '补贴长途运费']
  const PROVINCE_DEFAULTS = [
    { industry: 62, labor: 47, loyalty: 42, rail: 78, crisis: '十月钢厂夜班怠工', routeStatus: '专列在匹兹堡站待命' },
    { industry: 68, labor: 58, loyalty: 48, rail: 66, crisis: '河港粮食调运吃紧', routeStatus: '新奥尔良代表团走水铁联运' },
    { industry: 59, labor: 52, loyalty: 45, rail: 61, crisis: '中部干线货运积压', routeStatus: '堪萨斯城专列受调度延误' },
    { industry: 66, labor: 60, loyalty: 40, rail: 72, crisis: '白鹰局西岸短波渗透', routeStatus: '西部代表乘民航班机待飞' }
  ]
  const CRISIS_POOL = ['工厂罢工', '粮食运输紧张', '铁路中断', '部队调动传闻', '地方干部倒戈倾向', '白鹰局活动升级', '地方代表赴首都受阻', '能源配给告急', '地方财政透支', '港口货轮滞压']

  /** 四大加盟共和国「一省一特色」专属危机池（取代四省同质混抽） */
  const PROVINCE_CRISIS_POOLS = {
    '五大湖共和国': [
      '匹兹堡高炉重大安全事故',
      '冬季供暖煤电告急',
      '十月重工夜班联名请愿',
      '重工矿区电网限电停摆',
      '钢厂配给拖欠引发怠工'
    ],
    '墨西哥湾共和国': [
      '新奥尔良海关拿骚走私大案',
      '港口进口抗生素黑市暴涨',
      '热带风暴冲毁沿岸战备粮仓',
      '河港码头工人与粮商对峙',
      '外轮违规靠泊走私泄密'
    ],
    '大平原共和国': [
      '国家战备粮库亏空假账曝光',
      '跨区农机配件断供僵局',
      '堪萨斯城调车场货运积压',
      '谷物合作社惜售引发粮荒',
      '中部干线专列调度受阻'
    ],
    '太平洋共和国': [
      '白令海防空雷达误报警戒',
      '海峡冰面偷渡与军官叛逃',
      '海军基地油料补给账目异常',
      '白鹰局西岸短波站渗透升级',
      '太平洋船厂战备加班抗议'
    ]
  }

  /** 标记某加盟共和国进入稳控/抢修保护期（至少免疫若干个 6h 时段不再重复重爆危机） */
  function markProvinceStabilized(p, ticks = 2, crisisLabel = '局势暂稳', routeMsg = '代表团专列通行顺畅') {
    if (!p) return
    p.stableTicks = Math.max(Number(p.stableTicks || 0), ticks)
    p.lastCrisis = p.crisis || ''
    p.crisis = crisisLabel
    if (routeMsg) p.routeStatus = routeMsg
  }

  const EVIDENCE_CHAINS = {
    '维尔纳死亡延误疑云': [
      { title: '03:17 原始抢救记录', source: '一号官邸医疗组', summary: '值班表显示 03:17 发出首次急救呼叫，但医疗车被二楼门禁拦停了整整 19 分钟。' },
      { title: '保健医生证词', source: '直属疗养院密录', summary: '主治医生私下证实：若能按常规流程立即抢救，维尔纳本有希望撑到清晨。' },
      { title: '电话总局通话记录', source: '中央电话总局值班台', summary: '03:19 至 03:34 期间，一号官邸外线被人工转接至灰楼值班室，外拨通道全部静默。' },
      { title: '凯恩封锁命令', source: '保卫部内线抄件', summary: '带有保卫部编号的口头封锁指令，要求“在负责人抵达前任何人不得离开二楼”。' }
    ],
    '权力越界与密谋链': [
      { title: '近卫调防密令抄件', source: '首都警备区参谋部', summary: '未经主席团联署，已有两个加强营提前进入首都外环待命。' },
      { title: '特供与外汇暗账', source: '政务院审计退件', summary: '一批以紧急粮食名义批出的外汇款项，实际流向拿骚自由港的匿名账户。' },
      { title: '社论改稿批示', source: '《真理灯塔报》排字房', summary: '头版悼词原稿被连夜抽换，刻意删去了关于“集体接班程序”的关键段落。' },
      { title: '地方代表拦截备忘', source: '铁路调度局密报', summary: '有人授意在三号桥与枢纽站对特定地方代表团专列实施“例行安全检修”。' }
    ]
  }

  const DAILY_AGENDA = [
    { id: 'dawn', time: '03:00–07:59', title: '清晨 · 中央简报', place: '一号官邸 / 机要室', desc: '阅读《真理灯塔报》与红机密电，核实昨夜异动与舆情风向', suggest: '调查政敌' },
    { id: 'morning', time: '08:00–11:59', title: '上午 · 书记处办公', place: '中央书记处', desc: '批复人事与卷宗核验，约谈委员摸清政治条件与底牌', suggest: '游说委员' },
    { id: 'afternoon', time: '12:00–15:59', title: '午后 · 主席团会议', place: '主席团会议厅', desc: '公开发言、起草修正案回应政治压力、发起正式表决', suggest: '议场发言' },
    { id: 'evening', time: '16:00–19:59', title: '傍晚 · 地方与配角动向', place: '联席电报室 / 地方代表处', desc: '处置四共和国工潮与铁路危机，联络关键配角争取票仓', suggest: '争取地方' },
    { id: 'night', time: '20:00–02:59', title: '深夜 · 密谋与突发事件', place: '灰楼 / 秘密联络点', desc: '政敌串联与暗线交锋高发时段，交易或公开关键证据链', suggest: '交易卷宗' },
    { id: 'summary', time: '每日归档', title: '当日总结与报纸', place: '档案室 / 报社排字房', desc: '复盘当日权力消长、多源简报对照与国丧倒计时推进', suggest: '休整' }
  ]

  const CAPITAL_LOCATIONS = ['一号官邸', '联邦大厦', '灰楼', '中央广播塔', '近卫军基地', '十月工厂', '治丧大厅', '红星广场']
  const EARLY_LOCATIONS = ['一号官邸', '一号官邸', '近卫军基地', '一号官邸', '中央广播塔', '一号官邸', '匹兹堡（未抵华盛顿）']
  const CAPITAL_HOME_LOCATIONS = ['联邦大厦', '灰楼', '近卫军基地', '联邦大厦', '中央广播塔', '治丧大厅', '联邦大厦']

  function isOffCapital(loc) {
    return /匹兹堡|途中|未抵京|未抵华盛顿|未抵首都/.test(String(loc || ''))
  }

  function ensureLocations(g, names) {
    const w = g.sd.世界状态, m = g.sd.主席团成员
    g.locations ??= {}
    const early = w.天数 === 1 && w.治丧倒计时小时 > 156
    for (const [n, a] of Object.entries(m)) {
      const idx = names.indexOf(n)
      if (a.状态 !== '在任') {
        g.locations[n] = '灰楼（软禁审查）'
        continue
      }
      if (!g.locations[n]) {
        g.locations[n] = early ? (EARLY_LOCATIONS[idx] || '联邦大厦') : (CAPITAL_HOME_LOCATIONS[idx] || '联邦大厦')
      }
    }
    return g.locations
  }

  function updateLocations(g, names, decisions, kind, tick, remote = false, summon = false) {
    ensureLocations(g, names)
    const w = g.sd.世界状态, m = g.sd.主席团成员
    const alerts = []
    const remoteCallers = []
    const curLoc = CAPITAL_LOCATIONS.includes(w.地点) ? w.地点 : '一号官邸'
    const isCouncilVenueAction = ['议场发言', '主席团表决'].includes(kind)
    const isCongressAction = kind === '全会表决'
    const shouldSummon = !remote && !!summon
    const meetingVenue = isCongressAction ? '联邦大厦' : (['一号官邸', '联邦大厦', '治丧大厅'].includes(curLoc) ? curLoc : '联邦大厦')

    if (shouldSummon && isCongressAction && w.地点 !== '联邦大厦') {
      w.地点 = '联邦大厦'
      alerts.push('会场转移 · 中央全会在联邦大厦召开，你前往大会堂主持全体追认程序')
    } else if (shouldSummon && isCouncilVenueAction && w.地点 !== meetingVenue) {
      w.地点 = meetingVenue
      alerts.push('会场转移 · 主席团正式会议改至「' + meetingVenue + '」召开')
    }

    for (const [n, a] of Object.entries(m)) {
      const prevLoc = g.locations[n]
      if (a.状态 !== '在任') { g.locations[n] = '灰楼（软禁审查）'; continue }
      // 斯通赴首都时间线：第1天前期在匹兹堡，第1天中后期上专列，第2天正式抵达华盛顿
      if (n.includes('斯通') && isOffCapital(prevLoc)) {
        if (w.天数 >= 2) {
          g.locations[n] = (shouldSummon && meetingVenue === '一号官邸' && isCouncilVenueAction) ? '一号官邸' : '联邦大厦'
          alerts.push('行踪动向 · ' + n + '已乘专机/专列抵达华盛顿「' + g.locations[n] + '」')
        } else if (w.治丧倒计时小时 <= 156 && prevLoc !== '赴首都专列（途中）') {
          g.locations[n] = '赴首都专列（途中）'
          alerts.push('行踪动向 · ' + n + '已离开匹兹堡，正乘专列赶赴华盛顿')
        }
        if ((isCouncilVenueAction || isCongressAction) && g.locations[n] !== (w.地点 || meetingVenue)) {
          remoteCallers.push(n.split('·').at(-1) + '（' + g.locations[n] + '）')
        }
        continue
      }
      const isRebelHolding = !!(g.midgameGrabs?.[n] && !g.midgameGrabs[n].cleared)
      const isSuspendedSeat = !!g.restraints?.[n]?.suspended
      // 议场发言 / 主席团表决默认不再强制瞬移调人：同场者当面交锋，异地委员留守原驻地走加密红机专线；仅在全会或主动勾选正式召集赴会时才召集常规华盛顿委员
      if (isCouncilVenueAction || isCongressAction) {
        if (isRebelHolding || isSuspendedSeat) {
          const stayLoc = isRebelHolding ? (ARMED_GRAB_SPECS[n]?.loc || prevLoc) : prevLoc
          if (stayLoc && stayLoc !== prevLoc) g.locations[n] = stayLoc
          alerts.push('远程接入 · ' + n + '因' + (isRebelHolding ? '正调兵武装占领要冲' : '处于停职抗命对峙') + '，留守「' + (g.locations[n] || prevLoc) + '」通过加密红机专线远程接入议程')
          continue
        }
        if (shouldSummon) {
          if (prevLoc !== meetingVenue) {
            g.locations[n] = meetingVenue
            alerts.push('行踪动向 · ' + n + '自「' + prevLoc + '」赶赴「' + meetingVenue + '」出席会议')
          }
        } else if (prevLoc !== (w.地点 || curLoc)) {
          remoteCallers.push(n.split('·').at(-1) + '（' + prevLoc + '）')
        }
        continue
      }
      if (isRebelHolding) {
        const grabLoc = ARMED_GRAB_SPECS[n]?.loc || prevLoc
        if (grabLoc && prevLoc !== grabLoc) {
          g.locations[n] = grabLoc
          alerts.push('行踪动向 · ' + n + '退守武装据点「' + grabLoc + '」持续对抗')
        }
        continue
      }
      const d = (decisions || []).find(x => x.n === n)
      if (d?.location && CAPITAL_LOCATIONS.includes(d.location) && d.location !== prevLoc) {
        g.locations[n] = d.location
        alerts.push('行踪动向 · ' + n + '已离开「' + prevLoc + '」，前往「' + d.location + '」')
        continue
      }
      // 仅在非同场议事轮且政敌实际执行了外勤秘密行动时才迁移地点，并明确记录动向，避免跨 6 小时集体无故瞬移
      const keepTogether = ['游说委员', '缔结同盟', '交易卷宗', '起草修正案', '公开卷宗'].includes(kind)
      if (!keepTogether && d?.executed) {
        const act = d?.action || ''
        let targetLoc = prevLoc
        if (act === '军警布防') targetLoc = n.includes('凯恩') ? '灰楼' : n.includes('霍恩') ? '近卫军基地' : prevLoc
        else if (act === '窃听挖料' && n.includes('凯恩')) targetLoc = '灰楼'
        else if (act === '舆论放风' && n.includes('莫罗')) targetLoc = '中央广播塔'
        else if (tick && (act === '拉票串联' || act === '秘密交易') && w.天数 >= 2) targetLoc = w.天数 >= 3 ? '治丧大厅' : '联邦大厦'
        if (targetLoc && targetLoc !== prevLoc) {
          g.locations[n] = targetLoc
          alerts.push('行踪动向 · ' + n + '已自「' + prevLoc + '」动身前往「' + targetLoc + '」')
        }
      } else if (tick && w.天数 === 1 && w.治丧倒计时小时 <= 162 && n.includes('霍恩') && prevLoc === '近卫军基地') {
        g.locations[n] = curLoc === '一号官邸' ? '一号官邸' : '联邦大厦'
        alerts.push('行踪动向 · ' + n + '已率随行副官自近卫军基地抵达「' + g.locations[n] + '」')
      }
    }
    if (remoteCallers.length) {
      alerts.push('红机专线接入 · ' + remoteCallers.join('、') + '留守原驻地，通过加密红机专线远程接入本次' + kind + '（未强行调动到场）')
    }
    return alerts
  }

  function applyDirectorLocations(g, names, seatLocations) {
    if (!seatLocations || typeof seatLocations !== 'object') return
    ensureLocations(g, names)
    const w = g.sd.世界状态, m = g.sd.主席团成员
    for (const [n, loc] of Object.entries(seatLocations)) {
      if (!Object.hasOwn(m, n) || m[n].状态 !== '在任') continue
      if (!CAPITAL_LOCATIONS.includes(loc)) continue
      const idx = names.indexOf(n)
      if (idx === 6 && isOffCapital(g.locations[n]) && w.天数 < 2) continue
      g.locations[n] = loc
    }
  }

  function presenceMap(g, names) {
    ensureLocations(g, names)
    const w = g.sd.世界状态, m = g.sd.主席团成员
    const curLoc = w.地点 || '一号官邸'
    const here = [], away = {}
    for (const [n, a] of Object.entries(m)) {
      const loc = g.locations[n] || '未知'
      if (a.状态 === '在任' && loc === curLoc) here.push(n)
      else away[n] = loc + (a.状态 !== '在任' ? '（' + a.状态 + '）' : '')
    }
    return { curLoc, here, away, all: { ...g.locations } }
  }

  const limit = n => Math.max(-100, Math.min(100, n))
  const clamp0100 = n => Math.max(0, Math.min(100, Math.round(n)))

  function deptName(h) {
    const src = String((h?.职务 || '') + ' ' + (h?.派系 || ''))
    if (/书记处|党务/.test(src)) return '书记处'
    if (/保卫部|内务/.test(src)) return '保卫部'
    if (/近卫/.test(src)) return '近卫军'
    if (/部长会议|政务院|经济/.test(src)) return '政务院'
    if (/宣传|舆论/.test(src)) return '宣传部'
    if (/军事委员会|元老/.test(src)) return '军委'
    if (/五大湖|地方/.test(src)) return '五大湖代表团'
    return h?.派系 || '我方'
  }

  function parseHour(timeText) {
    const m = String(timeText || '').match(/(\d{1,2}):(\d{2})/)
    if (!m) return 9
    let h = Number(m[1])
    if (/下午|傍晚/.test(timeText) && h < 12) h += 12
    if (/深夜|晚/.test(timeText) && h >= 1 && h <= 11 && h > 5) h += 12
    return h % 24
  }

  function getSchedule(g) {
    const w = g.sd.世界状态
    const h = parseHour(w.时刻)
    let currentIndex = 0
    if (h >= 3 && h < 8) currentIndex = 0
    else if (h >= 8 && h < 12) currentIndex = 1
    else if (h >= 12 && h < 16) currentIndex = 2
    else if (h >= 16 && h < 20) currentIndex = 3
    else currentIndex = 4
    if (g.end || (w.天数 === 7 && g.ratified)) currentIndex = 5
    return {
      day: w.天数, phase: w.当前阶段, time: w.时刻, countdown: w.治丧倒计时小时,
      currentIndex, current: DAILY_AGENDA[currentIndex],
      items: DAILY_AGENDA.map((item, idx) => ({ ...item, status: idx < currentIndex ? 'done' : idx === currentIndex ? 'now' : 'upcoming' }))
    }
  }

  const GENERIC_CAMP_NOTES = {
    党务系: '可作为程序问责依据，强调制度失序',
    军方系: '警惕借题发挥，更关注是否涉及指挥链安全',
    舆论口: '一旦见报将迅速点燃民众对黑箱交接的不满'
  }

  function buildDynamicCampNotes(key, target, summary, chain) {
    const tShort = String(target || '').split('·').at(-1) || '当事人'
    const text = String(key || '') + ' ' + String(summary || '')
    if (/军警布防|装甲|近卫|调兵|戒严|警备/.test(text)) {
      return {
        党务系: '直指「党指挥枪」底线，足以在主席团要求立即冻结' + tShort + '的部队调动权',
        军方系: '极度敏感，老元帅与总参系将迫于纪律压力与' + tShort + '拉开距离',
        舆论口: '若释放「擅动兵权」风声，极易激起首都民众对武装政变的恐慌与抵制'
      }
    }
    if (/窃听|挖料|监听|电话|总机|灰楼|封锁|抢救|医生|03:17/.test(text)) {
      return {
        党务系: '触碰中枢委员人身安全红线，最易促成书记处与温和派联手问责' + tShort,
        军方系: '军方素来厌恶保卫系统越界插手，此证可迅速拉拢军委中立席位',
        舆论口: '黑箱封锁与异常通话细节一旦外泄，将重创当事人的道德公信力'
      }
    }
    if (/拉票|串联|秘密交易|外汇|特供|暗账|白票|银行/.test(text)) {
      return {
        党务系: '可定性为「拉帮结派、非组织活动」，直接削弱' + tShort + '在全会代表中的正当性',
        军方系: '对经济特权与幕后分赃普遍反感，公开后将动摇' + tShort + '在强硬派中的形象',
        舆论口: '特供膨胀与权钱交易是基层工人最痛恨的导火索，见报即可引爆舆论'
      }
    }
    if (/社论|广播|舆论|真理灯塔报|清样/.test(text)) {
      return {
        党务系: '属于篡改中央定调口径的严重政治事故，可借机整顿宣传与审查程序',
        军方系: '关注报道是否动摇前线与警备部队军心，倾向支持稳定统一口径',
        舆论口: '报社与广播系统内部最懂其中门道，公开原稿清样将令' + tShort + '陷入被动'
      }
    }
    if (chain === '维尔纳死亡延误疑云') {
      return {
        党务系: '围绕先主席临终程序的疑点，可借机主导专案复核与遗嘱启封',
        军方系: '若证实涉事方刻意封锁官邸，将迫使军方重新评估谁才是合法继承者',
        舆论口: '一旦串联成完整死亡时间线，将彻底改写七日国丧的政治风向'
      }
    }
    return {
      党务系: '可作为对' + tShort + '启动程序约束与纪律质询的实证支点',
      军方系: '若能证明' + tShort + '破坏中枢稳定，军委中立派将减少对其庇护',
      舆论口: '在关键表决前适时放风，可精准打击' + tShort + '的政治威信'
    }
  }

  function enrichInterceptedSummary(key, f) {
    const raw = String(f.摘要 || '').trim()
    if (raw.length >= 24 && !/失手记录$/.test(raw)) return raw
    const tName = f.目标 || '相关席位'
    const tShort = tName.split('·').at(-1)
    const dayStr = f.时间 || ('第' + (raw.match(/第(\d+)天/)?.[1] || 1) + '天')
    const act = key.split('·').at(-1) || ''
    if (/军警布防/.test(key + raw)) {
      return dayStr + '，' + tShort + '一系私下向首都外环哨位与值班参谋下达非正式战备口令时，被基层联络员反向核实并留下值班签收单复印件（未经主席团联署）。'
    }
    if (/秘密交易/.test(key + raw)) {
      return dayStr + '，' + tShort + '的随行副官在招待所偏厅秘密接触外派代表、开出人事与物资交换清单时走漏风声，被记录下会面时间与承诺要点。'
    }
    if (/拉票串联/.test(key + raw)) {
      return dayStr + '，' + tShort + '绕开主席团正式议程，夜间私自联络部分地方与部门代表团串联投票口径，被对立系统截获联络便笺与通话记录。'
    }
    if (/窃听挖料/.test(key + raw)) {
      return dayStr + '，' + tShort + '指派心腹人员暗中调阅机要分机转接日志与同僚私人档案，因越权签字触发了机要室复核警报，留下直接操作痕迹。'
    }
    if (/舆论放风/.test(key + raw)) {
      return dayStr + '，' + tShort + '试图绕过常规审稿流程向报社与电台塞入带风向的匿名稿件，被排字房与值班编辑扣留原稿并上报。'
    }
    return dayStr + '，' + tName + '在暗中推进「' + (act || '非正式幕后活动') + '」时操作失手，留下可供主席团质询与程序追责的书面把柄。'
  }

  function ensureDossiers(g) {
    const vault = g.sd.主角.机密档案库
    if (!vault || typeof vault !== 'object') return
    const activeNames = Object.keys(g.sd.主席团成员)
    let idx = 0
    for (const [key, f] of Object.entries(vault)) {
      if (!f || typeof f !== 'object') continue
      const kane = activeNames.find(n => n.includes('凯恩')) || f.目标
      const isDeathRelated = /维尔纳|抢救|死亡|封锁|医生|通话|03:17|大清洗/.test(key + (f.摘要 || ''))
      f.来源 ??= idx === 0 ? '一号官邸机要室移交' : deptName(g.sd.主角) + '秘密渠道'
      f.时间 ??= '第' + (g.sd.世界状态.天数 || 1) + '天 · ' + (g.sd.世界状态.时刻 || '凌晨 03:17')
      f.关联人物 ??= [f.目标].filter(Boolean)
      f.证据链 ??= isDeathRelated ? '维尔纳死亡延误疑云' : '权力越界与密谋链'
      f.链序 ??= (idx % 4) + 1
      f.已核验 ??= Number(f.可信度 || 75) >= 80
      f.可能伪造 ??= Number(f.可信度 || 75) < 60
      f.已销毁 ??= false
      f.状态 = f.已销毁 ? '已销毁' : f.转交 ? (f.转交 === f.目标 ? '已私了' : '已转交') : f.已使用 ? '已公开' : '在库'
      f.摘要 = enrichInterceptedSummary(key, f)
      const isGenericNotes = !f.阵营解读 || (
        f.阵营解读.党务系 === GENERIC_CAMP_NOTES.党务系 &&
        f.阵营解读.军方系 === GENERIC_CAMP_NOTES.军方系 &&
        f.阵营解读.舆论口 === GENERIC_CAMP_NOTES.舆论口
      )
      if (isGenericNotes) {
        f.阵营解读 = buildDynamicCampNotes(key, f.目标, f.摘要, f.证据链)
      }
      if (f.证据链 === '维尔纳死亡延误疑云' && kane && !f.关联人物.includes(kane)) f.关联人物.push(kane)
      idx++
    }
  }

  function dossierChains(g) {
    const vault = g.sd.主角.机密档案库 || {}
    const map = {}
    for (const [chainName, nodes] of Object.entries(EVIDENCE_CHAINS)) {
      map[chainName] = { name: chainName, total: nodes.length, collected: [], unusedCount: 0, validUnusedCount: 0, verifiedCount: 0, blueprint: nodes.map(x => x.title) }
    }
    for (const [key, f] of Object.entries(vault)) {
      if (!f || typeof f !== 'object' || f.已销毁) continue
      const cname = f.证据链 || '权力越界与密谋链'
      if (!map[cname]) map[cname] = { name: cname, total: 4, collected: [], unusedCount: 0, validUnusedCount: 0, verifiedCount: 0, blueprint: [] }
      map[cname].collected.push({ key, target: f.目标, credibility: f.可信度, state: f.状态, verified: !!f.已核验, order: f.链序 || 1 })
      if (!f.已使用) {
        map[cname].unusedCount++
        if (!f.伪造确认 && !(f.可能伪造 && !f.已核验)) map[cname].validUnusedCount++
      }
      if (f.已核验 && !f.伪造确认) map[cname].verifiedCount++
    }
    for (const c of Object.values(map)) {
      c.collected.sort((a, b) => a.order - b.order)
      c.corroborated = c.validUnusedCount >= 2
    }
    return Object.values(map)
  }

  function ensure(g, names) {
    const { 主席团成员: m, 地方与部门票仓: b } = g.sd
    factions.init(g, names)
    syncDepartments(g)
    syncRedBox(g)
    ensureBroadcast(g)
    g.provinces ??= regions.slice(0, 4).map((r, i) => ({
      name: r.name, seats: r.seats, force: forces[i], issue: issues[i], score: b[local].倾向, visits: 0, ...PROVINCE_DEFAULTS[i]
    }))
    g.provinces.forEach((p, i) => {
      const def = PROVINCE_DEFAULTS[i] || PROVINCE_DEFAULTS[0]
      p.industry ??= def.industry; p.labor ??= def.labor; p.loyalty ??= def.loyalty; p.rail ??= def.rail
      p.crisis ??= def.crisis; p.routeStatus ??= def.routeStatus
    })
    g.profiles ??= {}
    g.pacts ??= {}
    g.sessions ??= []
    g.debates ??= []
    g.bulletins ??= []
    g.contacts ??= []
    g.motion ??= {
      title: '推举治丧主席',
      text: '鉴于最高主席猝逝，提请主席团依例推举治丧委员会主席，并授权其主持七日国丧及中央全会筹备工作。',
      version: 1, clauses: []
    }
    g.floorEvents ??= []
    g.chronicle ??= []
    g.resolutions ??= []
    g.restraints ??= {}
    g.executions ??= {}
    g.terrifiedSeats ??= {}
    g.pendingDeals ??= {}
    g.worldHooks ??= []
    g.worldHookLastTurn ??= -10
    g.recruitedPawns ??= {}
    // 兼容老存档：若密谋承诺中已收编过 12 枚棋子，自动纳入实权棋子档案激活光环
    for (const pName of Object.keys(PAWN_SPECS)) {
      if (g.sd.主角?.密谋承诺?.[pName] && !g.recruitedPawns[pName]) {
        g.recruitedPawns[pName] = { since: g.turn || 0, active: true }
      }
    }
    g.actionTurn ??= g.turn || 0
    g.rivalAP ??= {}
    for (const [n, a] of Object.entries(m)) {
      if (!g.rivalAP[n]) g.rivalAP[n] = { cur: 2, max: 2 }
      if (a.状态 !== '在任') g.rivalAP[n].cur = 0
    }
    for (const [n, v] of Object.entries(m)) {
      const idx = names.indexOf(n)
      const pressure = PRESSURES[idx] || PRESSURES[0]
      g.profiles[n] ??= { goal: goals[idx] || goals[0], history: [], trust: 0, judgment: stance(v), last: g.minds?.[n] || '' }
      g.profiles[n].pressure ??= pressure.clause
      g.profiles[n].pressureQuote ??= pressure.quote
      g.profiles[n].conditionMet ??= false
      g.profiles[n].opposes ??= pressure.opposes.map(i => names[i]).filter(Boolean)
    }
    ensureLocations(g, names)
    ensureDossiers(g)
    // 清理旧存档中央简报中的「自由讨论」刷屏流水账
    if (Array.isArray(g.bulletins)) {
      for (const b of g.bulletins) {
        if (!Array.isArray(b.events)) continue
        const pureDiscuss = b.events.filter(x => /^第\d+轮\s+自由讨论$/.test(String(x || '').trim()))
        if (pureDiscuss.length >= 2) {
          const kept = b.events.filter(x => !/^第\d+轮\s+自由讨论$/.test(String(x || '').trim()))
          const tag = '议事磋商 · 当日累计进行了 ' + pureDiscuss.length + ' 轮中枢闭门交谈与试探'
          if (!kept.some(x => x.startsWith('议事磋商 · '))) kept.unshift(tag)
          b.events = kept
        }
      }
    }
    syncWorldNarrativeState(g, names)
    if (!g.bulletins.length) brief(g, '')
    else if (!g.bulletins.at(-1).channels) brief(g, '')
    return g
  }

  /**
   * 同步世界叙事阶段、政治气候、遗嘱状态、委员当前动向与忌惮值，消除“剧情已到第N天但状态面板卡在开局第一夜”的出戏感
   */
  const OPENING_MOVE_PATTERNS = [
    /^核对主席团召集名单与书记处印信$/,
    /^率先控制一号官邸外围警卫/,
    /^乘专车赶往一号官邸/,
    /^暂居华盛顿招待所/,
    /^在近卫军基地待命/,
    /^在广播塔整理头版/,
    /^核对政务院紧急拨款/
  ]

  function adjustFear(g, targetName, delta, bystandersDelta = 0) {
    const m = g.sd?.主席团成员 || {}
    if (targetName && m[targetName] && m[targetName].状态 === '在任') {
      m[targetName].对玩家忌惮 = clamp0100((m[targetName].对玩家忌惮 ?? 20) + delta)
    }
    if (bystandersDelta) {
      for (const [n, a] of Object.entries(m)) {
        if (n === targetName || a.状态 !== '在任') continue
        const mult = g.pacts?.[n] ? 0.4 : 1
        a.对玩家忌惮 = clamp0100((a.对玩家忌惮 ?? 20) + Math.round(bystandersDelta * mult))
      }
    }
  }

  function syncWorldNarrativeState(g, names) {
    if(g.eve?.active)return
    const s = g.sd, w = s?.世界状态, h = s?.主角, m = s?.主席团成员
    if (!w || !h || !m) return
    const day = Number(w.天数 || 1)
    const hr = parseHour(w.时刻)
    const resCount = (g.resolutions || []).length
    const tension = Number(w.局势紧张度 || 0)

    // 1. 阶段与纪元动态同步
    if (g.endgameCoup?.active) {
      w.当前阶段 = '终局午夜反扑'
      w.当前纪元 = '首都政变平叛'
    } else if (day === 1 && hr < 8 && (w.治丧倒计时小时 ?? 168) >= 162 && !g.auth) {
      w.当前阶段 = '丧期第一夜'
      w.当前纪元 = '丧期第一夜'
    } else if (day <= 2) {
      w.当前阶段 = g.auth ? '代理主政·中枢博弈' : '丧期首日·主席团角力'
      w.当前纪元 = '国丧第 ' + day + ' 天'
    } else if (day <= 4) {
      w.当前阶段 = '主席团拉锯'
      w.当前纪元 = '国丧第 ' + day + ' 天'
    } else if (day <= 6) {
      w.当前阶段 = '全会前夜冲刺'
      w.当前纪元 = '国丧第 ' + day + ' 天'
    } else {
      w.当前阶段 = '中央全会决战'
      w.当前纪元 = '国丧第 7 天 · 决战日'
    }

    // 2. 政治气候随真实局势演变
    const suspendedNames = Object.entries(g.restraints || {}).filter(([, r]) => r?.suspended).map(([n]) => n.split('·').at(-1))
    const deadNames = Object.entries(m).filter(([, a]) => isSeatDead(a)).map(([n]) => n.split('·').at(-1))
    const purgedNames = Object.entries(m).filter(([, a]) => a.状态 !== '在任' && !isSeatDead(a)).map(([n]) => n.split('·').at(-1))
    if (g.endgameCoup?.active) {
      w.政治气候 = g.endgameCoup.leader + '发动首都武装反扑，联邦中枢进入紧急平叛态'
    } else if (g.bloodPurgeMode && deadNames.length) {
      w.政治气候 = '血色清洗震骇华盛顿：' + deadNames.join('、') + '已伏法/身亡，主席团进入高压肃反与武装戒备态'
    } else if (!(g.turn===0 && g.log?.[0]?.opening) && (day > 1 || g.auth || resCount > 0 || tension >= 55 || deadNames.length)) {
      const parts = []
      if (g.auth) parts.push(h.姓名.split('·').at(-1) + '已获主席团授权代理主持')
      else parts.push('主席团围绕治丧主持与接班程序激烈拉锯')
      if (deadNames.length) parts.push(deadNames.join('、') + '已死于中枢清洗，红木长桌血色弥漫')
      else if (suspendedNames.length) parts.push(suspendedNames.join('、') + '遭决议停职，军政神经高度紧绷')
      else if (purgedNames.length) parts.push(purgedNames.join('、') + '已被隔离审查，各派人人自危')
      else if (resCount >= 2) parts.push('已通过 ' + resCount + ' 项中枢决议，派系重组加速')
      if (tension >= 80) parts.push('华盛顿戒备拉满、冲突一触即发')
      else if (tension >= 60) parts.push('首都警备升级，谣言与暗战频发')
      w.政治气候 = parts.join('；')
    }

    // 3. 遗嘱与密档状态随查案/决议/卷宗动态推进
    const vault = h.机密档案库 || {}
    const hasDeathClues = Object.entries(vault).filter(([k, f]) => !f.已销毁 && (f.证据链 === '维尔纳死亡延误疑云' || /七号清查令|遗嘱|03:17|抢救|总机|空白/.test(k + (f.摘要 || '')))).length
    const hasProbeRes = (g.resolutions || []).some(r => /空白|总机|警卫|七号清查令|遗嘱|彻查/.test((r.title || '') + (r.text || '')))
    const hasPublicFile = Object.values(vault).some(f => f.已使用 && !f.已销毁)
    if (g.turn===0 && g.log?.[0]?.opening && g.career?.scenario===1) {
      w.遗嘱与密档状态='书记处称遗嘱已入柜，警卫日志记载交接中止。红匣仍未开启。'
    } else if (hasProbeRes && hasDeathClues >= 1) {
      w.遗嘱与密档状态 = '主席团已立案核查官邸空白与遗嘱线索（在库关联证据 ' + hasDeathClues + ' 份）'
    } else if (hasProbeRes) {
      w.遗嘱与密档状态 = '主席团已授权彻查一号官邸封锁与总机空白疑云'
    } else if (hasDeathClues >= 2) {
      w.遗嘱与密档状态 = '已掌握多份死亡延误关键线索，遗嘱真伪成中枢争夺焦点'
    } else if (hasPublicFile || day >= 2) {
      w.遗嘱与密档状态 = '一号官邸密档与先主席遗愿流言四起，各派正暗中角力争夺解释权'
    }

    // 4. 老存档/静态开局委员当前动向自动同步 + 忌惮值基线校对
    const allDefaultFear = Object.values(m).every(a => (a.对玩家忌惮 ?? 20) === 20)
    const publicCount = Object.values(vault).filter(f => f.已使用 && !f.已销毁).length
    for (const [n, a] of Object.entries(m)) {
      const loc = g.locations?.[n] || '联邦大厦'
      const restr = g.restraints?.[n]
      if (a.状态 !== '在任') {
        if (isSeatDead(a)) {
          const ex = g.executions?.[n]
          const coverLabel = ex?.coverStory === 'medical' ? '官方通报突发心梗' : ex?.coverStory === 'treason' ? '定性叛国伏法' : ex?.coverStory === 'purge_terror' ? '定性反党肃清' : ex?.coverStory === 'resisted_arrest' ? '武装拒捕击毙' : '死因待定性'
          a.当前动向 = a.状态 + '（' + coverLabel + '）'
        } else {
          a.当前动向 = '已被隔离审查（' + a.状态 + '）'
        }
        continue
      }
      const isStaleOpening = OPENING_MOVE_PATTERNS.some(re => re.test(String(a.当前动向 || '').trim()))
      if (restr?.suspended) {
        a.当前动向 = (a.阴谋进度 >= 65 || a.对玩家态度 <= -40)
          ? ('遭决议停职但暗中抗命 · 在' + loc + '紧盯指挥链')
          : ('已遭主席团停职待查 · 滞留' + loc)
      } else if (/已遭主席团停职待查|遭决议停职但暗中抗命/.test(String(a.当前动向 || ''))) {
        a.当前动向 = '在' + loc + '恢复出席中枢议程，权衡各方筹码'
      } else if (day >= 2 || resCount > 0 || (isStaleOpening && loc !== '一号官邸' && !isOffCapital(loc))) {
        if (isStaleOpening || !a.当前动向) {
          if (g.pacts?.[n]) a.当前动向 = '在' + loc + '配合同盟协调主席团票数'
          else if (restr) a.当前动向 = '受《' + restr.title.slice(0, 14) + '》约束 · 在' + loc + '谨慎蛰伏'
          else if (a.阴谋进度 >= 70) a.当前动向 = '在' + loc + '高频密联心腹，暗中蓄势反扑'
          else if (a.对玩家态度 <= -25) a.当前动向 = '在' + loc + '串联反对势力，伺机发难'
          else if (a.对玩家态度 >= 25) a.当前动向 = '在' + loc + '观望局势，倾向与我方协商合作'
          else a.当前动向 = '在' + loc + '出席中枢议程，权衡各方筹码'
        }
      }
      // 兼容老存档：若此前全部卡死在初始 20，根据当前实际政绩/强硬手腕补算真实忌惮基线
      if (allDefaultFear && (g.turn >= 10 || resCount > 0 || publicCount > 0)) {
        let baseFear = 20
        if (g.auth) baseFear += 8
        if (restr) baseFear += restr.suspended ? 22 : 14
        if (resCount >= 3) baseFear += 6
        if (publicCount > 0) baseFear += Math.min(10, publicCount * 5)
        if (Object.values(vault).some(f => f.目标 === n && f.已使用 && !f.已销毁)) baseFear += 12
        if ((h.政治资源?.合法性 || 50) >= 65) baseFear += 4
        if (a.对玩家态度 <= -40 && (a.警戒度 || 0) >= 70) baseFear += 8
        a.对玩家忌惮 = clamp0100(baseFear)
      }
    }
  }

  /**
   * 评估主席团盟友/军委副署对「隔离审查 / 决议双规」的执行支援，消除文官主角凭个人军警值(-2)硬赌的挫败感
   */
  function computePurgeSupport(g, targetName, voteMap = null) {
    const s = g.sd, h = s.主角, m = s.主席团成员
    const curLoc = s.世界状态.地点 || '联邦大厦'
    const baseMil = Number(h.政治资源?.军警控制 ?? 20)
    const supporters = []
    let bonusMil = 0
    for (const [n, a] of Object.entries(m)) {
      if (n === targetName || a.状态 !== '在任') continue
      const votedYes = voteMap ? String(voteMap[n] || '').startsWith('赞成') : false
      const friendly = !!(g.pacts?.[n] || a.对玩家态度 >= 20 || votedYes)
      if (!friendly) continue
      const samePlace = (g.locations?.[n] || '联邦大厦') === curLoc
      if (!votedYes && !samePlace && !g.pacts?.[n]) continue
      const isArmed = isArmedSeat(n)
      const contrib = isArmed ? 28 : (a.威信 >= 65 ? 16 : 12)
      bonusMil += contrib
      supporters.push({ name: n, short: n.split('·').at(-1), isArmed, contrib })
    }
    const hasResolution = !!(g.restraints?.[targetName] || (g.resolutions || []).some(r => String((r.title || '') + (r.text || '')).includes(targetName.split('·').at(-1))))
    if (g.auth) bonusMil += 12
    if (hasResolution) bonusMil += 18
    // 叠加已收编军警/情报实权棋子的内应执行支援
    const pawnSupporters = []
    if (g.whiteEagle?.active && g.whiteEagle.mode === 'player_secret') {
      bonusMil += 16
      pawnSupporters.push('白鹰行动队')
    }
    for (const [pName, spec] of Object.entries(PAWN_SPECS)) {
      if (g.recruitedPawns?.[pName] && spec.purgeBonus > 0) {
        bonusMil += spec.purgeBonus
        pawnSupporters.push(pName.split('·').at(-1))
      }
    }
    const effectiveMil = Math.min(88, Math.max(baseMil, baseMil + bonusMil))
    return { baseMil, effectiveMil, bonusMil, supporters, pawnSupporters, hasResolution }
  }

  function executeAssistedPurge(g, targetName, modeLabel, run, receipts, opts = {}) {
    const s = g.sd, h = s.主角, m = s.主席团成员, pr = h.政治资源, w = s.世界状态
    const target = m[targetName]
    if (!target || target.状态 !== '在任') return { ok: false }
    const support = computePurgeSupport(g, targetName, opts.voteMap || null)
    const prevMil = pr.军警控制
    const prevLegit = pr.合法性
    const usedAssist = opts.allowAssist && support.effectiveMil > prevMil
    if (usedAssist) {
      pr.军警控制 = support.effectiveMil
      const namesStr = support.supporters.slice(0, 3).map(x => x.short).join('、')
      const pawnStr = support.pawnSupporters?.length ? ('（内应棋子 ' + support.pawnSupporters.join('、') + ' 协同执行）') : ''
      receipts.push('【联署执行支援】依托' + (namesStr ? namesStr + '副署协同' : '主席团多数授权') + (support.hasResolution ? '及正式决议手令' : '') + pawnStr + '，本次审查执行军警力临时托举至 ' + support.effectiveMil + '（抵消个人军警短板）。')
    }
    let ev = null
    try {
      ev = run('@purge(' + targetName + ',方式=' + modeLabel + ')')
    } finally {
      pr.军警控制 = prevMil
    }
    const succeeded = target.状态 !== '在任' || (ev && (ev.success || ev.passed || ev.outcome === '成功' || ev.outcome === '大成功'))
    if (succeeded) {
      if(g.career&&!g.career.purges.includes(targetName))g.career.purges.push(targetName)
      adjustFear(g, targetName, 25, 10)
      return { ok: true, support, suspendedOnly: false }
    }
    // 若是经主席团正式多数表决通过的「停职/罢免/立案」决议，即使当场未能直接押走，法定停职也必须落地生效且不反噬合法性
    if (opts.isFormalSuspension) {
      pr.合法性 = Math.max(pr.合法性, prevLegit)
      // 同步修正上一条原始 @purge 失败回执措辞，避免与「依法执政不损合法性」前后矛盾
      if (receipts.length && /我方合法性\s*[-−]10/.test(receipts[receipts.length - 1])) {
        receipts[receipts.length - 1] = receipts[receipts.length - 1].replace(/（行动败露！[^）]*）/, '（目标凭借警卫暂避当场扣押，依法转入主席团停职待查）')
      }
      target.威信 = Math.max(0, (target.威信 || 50) - 10)
      target.阴谋进度 = Math.max(0, (target.阴谋进度 || 50) - 18)
      if (g.rivalAP?.[targetName]) g.rivalAP[targetName].cur = 0
      g.restraints ??= {}
      g.restraints[targetName] = {
        title: opts.motionTitle || '主席团停职审查决议',
        text: opts.motionText || '主席团多数决议正式暂停其职务并移交审查。',
        turn: g.turn + 1, day: w.天数, suspended: true
      }
      target.当前动向 = '遭决议停职但暗中抗命 · 在' + (g.locations?.[targetName] || '原驻地') + '紧盯指挥链'
      adjustFear(g, targetName, 14, 6)
      receipts.push('【法定停职生效 · 抗命对峙】' + targetName + ' 虽凭借警卫/驻地暂避当场扣押，但主席团停职决议已具法定效力：其职务进入「停职待查」状态（威信 −10、阴谋 −18、本时段行动点归零），我方依法执政不损合法性！')
      return { ok: false, support, suspendedOnly: true }
    }
    adjustFear(g, targetName, 5, 2)
    return { ok: false, support, suspendedOnly: false }
  }

  function stance(v) {
    return v.状态 !== '在任' ? v.状态 : v.对玩家态度 >= 18 ? '倾向支持' : v.对玩家态度 <= -5 ? '倾向反对' : '观望'
  }

  function publicStance(g, n) {
    const a = g.sd.主席团成员[n]
    if (!a || a.状态 !== '在任') return a?.状态 || '缺席'
    const p = g.profiles[n]
    if (g.pacts[n]) return '公开呼应'
    if (p?.conditionMet) return '程序支持'
    if (a.对玩家态度 >= 25) return '口头友善'
    if (a.对玩家态度 >= 5) return '有条件观望'
    if (a.对玩家态度 <= -25) return '公开质疑'
    if (a.对玩家态度 <= -8) return '冷淡保留'
    return '审慎观望'
  }

  function relation(g, n) {
    const a = g.sd.主席团成员[n]
    if (a.状态 !== '在任') return a.状态
    if (g.pacts[n]) return '盟友'
    return a.对玩家态度 <= -20 ? '敌对' : a.对玩家态度 >= 18 ? '友好' : '观望'
  }

  function contact(g, n, label, change) {
    const p = g.profiles[n]
    if (!p) return
    p.trust = limit(p.trust + change)
    const text = '第' + (g.turn + 1) + '轮 · ' + label
    p.history.push(text)
    g.contacts.push({ name: n, text })
  }

  function buildVoteReason(g, n, vote, pledged, metCondition) {
    const p = g.profiles[n], a = g.sd.主席团成员[n]
    if (!vote || vote === '缺席') return '本席未能出席表决。'
    if (vote.startsWith('赞成')) {
      if (pledged) return '「我们私下已有约定，我按既定条件投赞成。」'
      if (metCondition) return '「修正案已吸纳“' + p.pressure + '”，我同意推进程序。」'
      if (g.pacts[n]) return '「基于双方同盟默契，我附议此项动议。」'
      return '「当前需要稳住局势，我暂且投赞成，但仍会盯紧' + p.goal + '。」'
    }
    if (vote.startsWith('反对')) {
      if (a.对玩家态度 <= -20) return '「这项程序明显偏向' + deptName(g.sd.主角) + '单方揽权，我明确反对。」'
      return '「在“' + p.pressure + '”未获保障前，我不能签字放行。」'
    }
    return '「各方分歧尚未弥合，我保留意见，本轮弃权观望。」'
  }

  function prepare(g, names, run, kind, who, b, receipts, roll, check) {
    const { 主角: h, 主席团成员: m, 世界状态: w, 地方与部门票仓: blocs } = g.sd
    const money = h.政治资源

    if (kind === '争取地方') {
      const p = g.provinces.find(x => x.name === b.region)
      check(p, '请指定一个共和国')
      const ok = roll('威望')
      p.score = limit(p.score + (ok ? 26 : -6))
      p.loyalty = clamp0100(p.loyalty + (ok ? 10 : -4))
      p.visits++
      blocs[local].倾向 = weighted(g)
      receipts.push(p.name + ' · ' + p.issue + '，代表团倾向 ' + p.score + '（忠诚度 ' + p.loyalty + '）')
    }

    if (kind === '地方稳控') {
      const p = g.provinces.find(x => x.name === b.region)
      check(p, '请指定要稳控的共和国')
      const useFunds = b.payMode === 'funds'
      if (useFunds) {
        check((money.秘密资金 || 0) >= 8, '用秘密资金拨款稳控需要至少 8 秘密资金')
        money.秘密资金 -= 8
      } else {
        check((money.政治资本 || 0) >= 5, '政治资本不足 5（可切换使用 8 秘密资金拨款稳控）')
        money.政治资本 -= 5
      }
      const ok = roll('手腕', undefined, useFunds ? 2 : 0)
      if (ok) {
        p.industry = clamp0100(Math.max(p.industry + 18, 36))
        p.labor = clamp0100(Math.max(p.labor + 16, 36))
        p.rail = clamp0100(Math.max(p.rail + 18, 52))
        p.loyalty = clamp0100(p.loyalty + 10)
        p.score = limit(p.score + (useFunds ? 18 : 14))
        const oldCrisis = p.crisis
        markProvinceStabilized(p, 3, '局势暂稳', '代表团专列通行顺畅')
        w.局势紧张度 = clamp0100(w.局势紧张度 - 4)
        blocs[local].倾向 = weighted(g)
        receipts.push('地方稳控【成功' + (useFunds ? ' · 秘密拨款直达' : '') + '】' + p.name + '解除「' + oldCrisis + '」（工业 ' + p.industry + ' / 工人 ' + p.labor + ' / 铁路 ' + p.rail + '，进入 18 小时稳控保护期），代表团倾向 ' + p.score + '，紧张度 −4')
      } else {
        p.labor = clamp0100(p.labor - 6); p.score = limit(p.score - 4)
        blocs[local].倾向 = weighted(g)
        receipts.push('地方稳控【失败】' + p.name + '地方干部敷衍拖延，工人情绪降至 ' + p.labor)
      }
    }

    if (kind === '缔结同盟') {
      check(!g.pacts[who], '已结盟')
      check(m[who].对玩家态度 >= -15, '双方敌意过深（态度须 ≥ −15 才可尝试利益妥协结盟）')
      const fragile = m[who].对玩家态度 < 0
      const cost = fragile ? 10 : 8
      check(money.政治资本 >= cost, '政治资本不足 ' + cost + (fragile ? '（脆弱利益同盟需 10 政资）' : ''))
      money.政治资本 -= cost
      const ok = roll('手腕')
      m[who].对玩家态度 = limit(m[who].对玩家态度 + (ok ? (fragile ? 16 : 20) : -6))
      const customTerms = String(b.text || '').trim().slice(0, 400)
      const curAction = g.actionTurn ?? g.turn
      if(ok&&g.career)g.career.allies.push(who)
      if (ok) g.pacts[who] = {
        turn: g.turn + 1,
        expiresTurn: curAction + (fragile ? 4 : 6),
        fragile,
        terms: customTerms || ('共同推动' + g.profiles[who].goal + '，表决时优先协商')
      }
      contact(g, who, ok ? (fragile ? '达成脆弱利益同盟' : '达成政治同盟') : '拒绝结盟', ok ? 20 : -5)
      receipts.push(who + (ok ? (fragile ? ' 勉强同意脆弱利益同盟（限 4 行动轮），态度 +16' : ' 同意结盟，态度 +20') + (customTerms ? '｜约定：「' + customTerms + '」' : '') : ' 拒绝结盟，态度 −6'))
    }

    if (kind === '起草修正案') {
      check(m[who]?.状态 === '在任', '请选在任委员以回应其政治条件')
      check(money.政治资本 >= 5, '政治资本不足 5')
      money.政治资本 -= 5
      const p = g.profiles[who]
      const ok = roll('手腕')
      const customClause = String(b.text || '').trim().slice(0, 400)
      const clauseText = customClause || p.pressure
      if (ok) {
        p.conditionMet = true
        m[who].对玩家态度 = limit(m[who].对玩家态度 + 16)
        g.motion.version = (g.motion.version || 1) + 1
        g.motion.clauses = g.motion.clauses.filter(c => c.by !== who)
        g.motion.clauses.push({ by: who, condition: clauseText, turn: g.turn + 1 })
        g.motion.text = '《治丧与交接程序修正案 v' + g.motion.version + '》：保留原推举框架，并正式附加条款——' + g.motion.clauses.map(c => '【' + c.by.split('·').at(-1) + '条文】' + c.condition).join('；') + '。'
        contact(g, who, '议案修正案吸纳条件「' + clauseText.slice(0, 32) + '」', 15)
        const protesters = []
        for (const rival of p.opposes || []) {
          if (m[rival]?.状态 === '在任') {
            m[rival].对玩家态度 = limit(m[rival].对玩家态度 - 7)
            protesters.push(rival.split('·').at(-1))
          }
        }
        const eventText = who.split('·').at(-1) + '对修正案表示认可（态度 +16）' + (protesters.length ? '；但引起 ' + protesters.join('、') + ' 当场质疑（态度 −7）' : '')
        g.floorEvents.push({ turn: g.turn + 1, type: '修正案', text: eventText })
        receipts.push('起草修正案【成功】已写入「' + clauseText + '」，' + eventText)
      } else {
        m[who].对玩家态度 = limit(m[who].对玩家态度 - 4)
        contact(g, who, '修正案措辞被认为缺乏诚意', -4)
        receipts.push('起草修正案【失败】' + who + '认为条款含糊不清，态度 −4')
      }
    }

    if (kind === '交易卷宗') {
      const f = h.机密档案库[b.file]
      check(Object.hasOwn(h.机密档案库, b.file) && !f.已使用 && !f.已销毁, '请选择未用卷宗')
      check(!g.profiles[who].pledge, '对方还有尚未兑现的承诺')
      if (f.目标 === who) {
        // 拿当事人黑料私下摊牌/要挟收编
        if (f.伪造确认) {
          m[who].对玩家态度 = limit(m[who].对玩家态度 - 15)
          money.合法性 = Math.max(0, money.合法性 - 8)
          contact(g, who, '持伪造卷宗要挟反遭识破', -18)
          receipts.push('私下摊牌《' + b.file + '》【反噬】对方一眼识破这是伪造卷宗，态度 −15，合法性 −8！')
        } else if (roll('手腕')) {
          m[who].阴谋进度 = Math.max(0, m[who].阴谋进度 - 15)
          m[who].对玩家态度 = limit(m[who].对玩家态度 + 4)
          f.已使用 = true; f.转交 = who; f.状态 = '已私了'
          const text = '以交还销毁《' + b.file + '》原件逼迫对方下轮表决投赞成'
          g.profiles[who].pledge = text
          h.密谋承诺[who] = text
          contact(g, who, text, 6)
          receipts.push('【黑料私下摊牌成功】' + who + '被迫接下《' + b.file + '》原件私了，阴谋进度 −15，下一次主席团表决必须履约投赞成！')
        } else {
          m[who].对玩家态度 = limit(m[who].对玩家态度 - 14)
          w.局势紧张度 = clamp0100(w.局势紧张度 + 4)
          contact(g, who, '黑料要挟失败，双方翻脸', -14)
          receipts.push('【黑料摊牌失败】' + who + '拒不屈服并警告反击，态度 −14，紧张度 +4（卷宗仍留在库）。')
        }
      } else {
        const gain = Math.max(6, Math.round((Number(f.可信度) || 60) / 5))
        m[who].对玩家态度 = limit(m[who].对玩家态度 + gain)
        f.已使用 = true; f.转交 = who; f.状态 = '已转交'
        const text = '以《' + b.file + '》换取下次主席团表决支持'
        g.profiles[who].pledge = text
        h.密谋承诺[who] = text
        contact(g, who, text, 12)
        receipts.push(who + ' 接收《' + b.file + '》，态度 +' + gain + '，下一次主席团表决履约')
      }
    }

    if (kind === '核验卷宗') {
      const f = h.机密档案库[b.file]
      check(Object.hasOwn(h.机密档案库, b.file) && !f.已使用 && !f.已销毁, '请选择在库卷宗')
      const hasWinston = !!g.recruitedPawns?.['克莱尔·温斯顿']
      const ok = hasWinston ? true : roll('机密')
      if (ok) {
        f.已核验 = true
        const winstonNote = hasWinston ? '（机要处长温斯顿暗中调出原始底档直接核实）' : ''
        if (f.可能伪造) {
          f.可信度 = Math.min(45, Number(f.可信度 || 45)); f.伪造确认 = true
          receipts.push('档案核验【成功】' + winstonNote + '查明《' + b.file + '》存在伪造破绽（可信度 ' + f.可信度 + '%），请勿公开以免反噬，建议销毁。')
        } else {
          f.可信度 = Math.min(98, Number(f.可信度 || 75) + 14)
          receipts.push('档案核验【成功】' + winstonNote + '《' + b.file + '》已交叉核实，可信度升至 ' + f.可信度 + '%。')
        }
      } else {
        receipts.push('档案核验【失败】未能调出原始底档，《' + b.file + '》可信度维持 ' + f.可信度 + '%。')
      }
    }

    if (kind === '销毁卷宗') {
      const f = h.机密档案库[b.file]
      check(Object.hasOwn(h.机密档案库, b.file) && !f.已使用 && !f.已销毁, '请选择在库卷宗')
      f.已使用 = true; f.已销毁 = true; f.状态 = '已销毁'
      w.局势紧张度 = clamp0100(w.局势紧张度 - 4)
      receipts.push('已秘密销毁《' + b.file + '》，消除外泄隐患，局势紧张度 −4。')
    }

    if (kind === '主席团表决') {
      const customText = String(b.text || '').trim().slice(0, 1500)
      const isCustom = !!customText

      // 预先识别自定义决议的目标与意图，避免被立案审查对象给自己投赞成票，且防止否定句误杀
      const hasAiIntent = !!(b._resIntent && typeof b._resIntent === 'object')
      const aiIntent = hasAiIntent ? b._resIntent : {}
      const targetMatchers = [
        ['格雷戈里', /格雷戈里|中央书记处|书记处|常务书记|党务组织|组织部|人事档案|会议排程/],
        ['凯恩', /凯恩|国家保卫部|保卫部|内务部|内务|灰楼|内卫警备旅|监听|拘捕|抓人|官邸警卫/],
        ['霍恩', /霍恩|第一近卫集群|近卫集群|近卫军|近卫装甲|装甲师|装甲团|三号桥|卫戍/],
        ['兰伯特', /兰伯特|政务院|国务院|外汇|财政|托拉斯|计委|配给/],
        ['莫罗', /莫罗|中央宣传|宣传部|宣创处|广播塔|广播电台|真相报|真理灯塔|报纸|社论|舆论/],
        ['克劳斯', /克劳斯|军事委员会|中央军委|军委|元帅|总参/],
        ['斯通', /斯通|五大湖|工业区|重工业|地方代表|矿区|钢厂|匹兹堡/]
      ]
      const matchedTargets = new Set()
      if (isCustom) {
        // 精准剥离“由XXX代管/督办/协同/主持”等授权归属短语，避免把负责督办的盟友误判为被停职/约束目标
        const actionClause = customText.replace(/(?:暂?由|交由|委托|授权)[^，。；！？]{0,18}(?:代管|接管|督办|执行|主持|负责|协同|清查|核查)/g, '')
        const hostileVerbRe = /立案|双规|隔离审查|停职|罢免|撤职|逮捕|清除|法办|查办|限制|约束|冻结|停权|禁止|交出|擅自|停止[^，。；！？]{0,8}(?:权力|职权|职务)|剥夺|解除|免去|定性|取缔|追责|收押/
        const regexTargets = new Set()
        const mentionedTargets = new Set()
        const clauses = actionClause.split(/[，。；！？\n]+/)
        for (const [surname, re] of targetMatchers) {
          const tn = Object.keys(m).find(n => n.includes(surname) && m[n].状态 === '在任')
          if (!tn) continue
          if (!re.test(actionClause)) continue
          mentionedTargets.add(tn)
          const inHostileClause = clauses.some(cl => re.test(cl) && hostileVerbRe.test(cl))
          if (inHostileClause || !hostileVerbRe.test(actionClause)) regexTargets.add(tn)
        }
        // 同时按当前执掌/兼任的部门全称匹配（兼容后续人事任命变化）
        if (g.departments) {
          for (const d of Object.values(g.departments)) {
            const sp = DEPT_SPECS?.[d?.id]
            if (!sp || !d.holder || !Object.hasOwn(m, d.holder) || m[d.holder].状态 !== '在任') continue
            if (!actionClause.includes(sp.name)) continue
            mentionedTargets.add(d.holder)
            const inHostileClause = clauses.some(cl => cl.includes(sp.name) && hostileVerbRe.test(cl))
            if (inHostileClause || !hostileVerbRe.test(actionClause)) regexTargets.add(d.holder)
          }
        }
        // 跨分句承接处理：例如“停止内务部权力，定性叛党分子，直接将其双规”仅在某分句提到具体对象而在后分句用“将其”施以双规时，采纳该明确提及的对象
        if (!regexTargets.size && mentionedTargets.size && hostileVerbRe.test(actionClause)) {
          for (const tn of mentionedTargets) regexTargets.add(tn)
        }

        const aiTargets = []
        if (hasAiIntent && Array.isArray(aiIntent.targets) && aiIntent.targets.length) {
          for (const rawT of aiIntent.targets) {
            const hit = Object.keys(m).find(n => m[n].状态 === '在任' && (n === rawT || n.includes(String(rawT || ''))))
            if (hit) aiTargets.push(hit)
          }
        }

        if (regexTargets.size > 0) {
          // 若正文已明确点名具体委员或部门（如“内务部”），优先保留正文指向，杜绝 AI 误判锁定第一席
          for (const tn of regexTargets) matchedTargets.add(tn)
          for (const tn of aiTargets) {
            if (regexTargets.has(tn)) matchedTargets.add(tn)
          }
        } else if (aiTargets.length && !mentionedTargets.size) {
          for (const tn of aiTargets) matchedTargets.add(tn)
        } else if (who && Object.hasOwn(m, who) && m[who].状态 === '在任' && hostileVerbRe.test(customText) && !mentionedTargets.size && /(?:将他|将其|此人|该委员|把此人|对他|对她)/.test(customText)) {
          matchedTargets.add(who)
        }
      }
      const targets = [...matchedTargets]
      const negPurge = /(?:禁止|不得|反对|取消|撤回)[^，。；]{0,8}(?:立案|双规|隔离审查|停职|罢免|撤职|逮捕|清除|法办|查办)/.test(customText)
      const negAuth = /(?:禁止|不得|反对|取消|撤回)[^，。；]{0,8}(?:代理主席|治丧主席|最高主席|主持主席团|接班授权|全会授权)/.test(customText)
      const wantAuth = isCustom && (hasAiIntent ? !!aiIntent.isAuth : (!negAuth && /代理主席|治丧主席|最高主席|主持主席团|接班授权|全会授权/.test(customText)))
      const wantAmend = isCustom && (hasAiIntent ? !!aiIntent.isAmendment : /修正案|条款|预算|外贸|留成|列席|集体领导|特供|复核|让步|吸纳/.test(customText))
      const wantPurge = isCustom && (hasAiIntent ? !!aiIntent.isPurge : (!negPurge && /立案|双规|隔离审查|停职|罢免|撤职|逮捕|清除|法办|查办|定性.{0,6}叛|剥夺.{0,6}权/.test(customText)))
      const wantRestraint = isCustom && (hasAiIntent ? !!aiIntent.isRestraint : /限制|约束|申请|审批|联署|禁止|冻结|停权|交出|不得|必须|监督|移交|报批|核准/.test(customText))
      const hostileTargets = new Set((wantPurge || wantRestraint) ? targets : [])

      // 优先采用后台模型提炼的正式公文级决议标题；无模型或模型未给出时通过规则归纳为规范议案名，绝不生硬截断玩家口语对话
      const cleanTitle = s => String(s || '').replace(/[()（）,，=<>@;\r\n《》「」"“”‘’']/g, '').replace(/\s+/g, '').trim()
      const aiTitle = isCustom ? cleanTitle(aiIntent.title).slice(0, 48) : ''
      const shortNames = targets.map(n => n.split('·').at(-1)).slice(0, 2).join('、')
      let fallbackTitle = ''
      if (isCustom) {
        if (/七号清查令|暗格|遗嘱|接班序列/.test(customText)) fallbackTitle = '关于启封核查遗嘱与七号清查令的决议'
        else if (/假冒军警|军警|封锁|警卫|武装|二楼/.test(customText) && (wantRestraint || /查办|彻查|核查|假冒/.test(customText))) fallbackTitle = '关于彻查官邸警卫与军警权限的决议'
        else if (wantPurge) fallbackTitle = shortNames ? ('关于对' + shortNames + '停职立案审查的决议') : '关于启动中枢专案立案审查的决议'
        else if (wantRestraint) fallbackTitle = shortNames ? ('关于规范约束' + shortNames + '所部权限的决议') : '关于规范中枢部门报批与权限约束的决议'
        else if (wantAuth) fallbackTitle = '关于推举治丧委员会临时代理主席的决议'
        else if (wantAmend) fallbackTitle = '关于增补主席团程序修正条款的决议'
        else if (/红匣子|抢救记录|尸检|死因/.test(customText)) fallbackTitle = '关于核查先主席死因与机密档案的决议'
        else if (/罢工|工潮|工厂|粮价|特供/.test(customText)) fallbackTitle = '关于平抑工潮与整顿民生物资的决议'
        else if (/全会|代表团|地方/.test(customText)) fallbackTitle = '关于确定中央全会筹备与代表团程序的决议'
        else {
          const stripped = customText.replace(/[“"「][^”"」]*[”"」]/g, '').replace(/我(?:冷声|沉声|当场|立刻|抬手|拍桌|看着|盯着|说|道|提出|提议|要求)[^，。；！？]{0,8}/g, '').replace(/[()（）,，。！？：:;；=<>@\r\n]/g, '').trim()
          fallbackTitle = stripped.length >= 4 ? ('关于' + stripped.slice(0, 14) + '的临时议案') : '主席团紧急程序临时议案'
        }
      }
      const motionTitle = isCustom
        ? (aiTitle.length >= 4 ? aiTitle : fallbackTitle)
        : (cleanTitle(g.motion?.title) || '推举治丧主席')
      const aiSummary = isCustom && typeof aiIntent.summary === 'string' ? aiIntent.summary.trim().slice(0, 1000) : ''
      const motionText = isCustom ? (aiSummary || customText) : (g.motion?.text || '')

      const previous = Object.fromEntries(Object.entries(m).map(([n, v]) => [n, v.对玩家态度]))
      const pledgedMap = {}, metMap = {}
      let vote
      try {
        for (const [n, v] of Object.entries(m)) {
          if (hostileTargets.has(n)) {
            // 议案直接指向某席的立案/约束，本人必然强硬反对，无视好感与承诺
            v.对玩家态度 = -100
            continue
          }
          v.对玩家态度 = limit(previous[n] + factions.influence(g, n, previous))
          if (g.profiles[n].pledge) { v.对玩家态度 = 100; pledgedMap[n] = true }
          else {
            if (g.pacts[n]) v.对玩家态度 = limit(v.对玩家态度 + 12)
            if (g.profiles[n].conditionMet) { v.对玩家态度 = limit(v.对玩家态度 + 14); metMap[n] = true }
            const tf = g.terrifiedSeats?.[n]
            if (tf && (g.turn || 0) <= (tf.untilTurn ?? 999) && (money.军警控制 || 0) >= 55 && !isArmedSeat(n)) {
              v.对玩家态度 = Math.max(v.对玩家态度, g.bloodPurgeMode ? 18 : 6)
            }
          }
        }
        vote = run('@vote(' + motionTitle + ',范围=主席团)')
      } finally {
        for (const [n, v] of Object.entries(m)) v.对玩家态度 = previous[n]
      }
      const votes = Object.fromEntries(vote.votes.map(s => s.split(':')))
      const reasons = {}
      for (const [n] of Object.entries(m)) {
        reasons[n] = hostileTargets.has(n) && votes[n]?.startsWith('反对')
          ? '「这项议案直接冲着本席而来，我绝不可能签字同意。」'
          : buildVoteReason(g, n, votes[n], !!pledgedMap[n], !!metMap[n])
        if (g.profiles[n].pledge && votes[n] && !hostileTargets.has(n)) {
          contact(g, n, '卷宗交易承诺已兑现', 4)
          delete g.profiles[n].pledge; delete h.密谋承诺[n]
        }
        if (votes[n]) g.profiles[n].history.push('第' + (g.turn + 1) + '轮 · 表决《' + motionTitle + '》投出' + votes[n])
      }
      const effects = []
      if (!isCustom) {
        g.auth = vote.passed
        if (vote.passed) effects.push('取得主席团主线授权')
      } else if (vote.passed) {
        if (wantAuth) {
          const firstAuth = !g.auth
          g.auth = true
          if (firstAuth) {
            money.合法性 = Math.min(100, money.合法性 + 6)
            effects.push('确立代理主持/授权地位（合法性 +6）')
            receipts.push('【决议生效】主席团通过《' + motionTitle + '》，我方获得正式授权且合法性 +6。')
          } else {
            effects.push('重申主席团授权地位（已获授权不再重复加成）')
            receipts.push('【决议生效】主席团重申《' + motionTitle + '》授权效力。')
          }
        }
        if (wantAmend) {
          const owner = targets[0] || h.姓名
          g.motion.version = (g.motion.version || 1) + 1
          g.motion.clauses = g.motion.clauses.filter(c => c.by !== owner)
          g.motion.clauses.push({ by: owner, condition: customText.slice(0, 800), turn: g.turn + 1 })
          g.motion.text = '《治丧与交接程序修正案 v' + g.motion.version + '》：' + g.motion.clauses.map(c => '【' + c.by.split('·').at(-1) + '条文】' + c.condition).join('；') + '。'
          for (const tn of targets) {
            if (!g.profiles[tn].conditionMet) {
              g.profiles[tn].conditionMet = true
              m[tn].对玩家态度 = limit(m[tn].对玩家态度 + 14)
            }
          }
          effects.push('纳入正式修正条款' + (targets.length ? '（惠及 ' + targets.map(x => x.split('·').at(-1)).join('、') + '）' : ''))
          receipts.push('【决议生效 · 修正案】条款「' + motionTitle + '」已正式写入主席团决议文件。')
        }
        if (wantPurge) {
          // 单次主席团自拟决议最多对 1 名主要目标启动停职/双规审查，并启用盟友联署支援与法定停职兜底
          const purgeTarget = targets[0]
          if (purgeTarget) {
            const isSuspendOrder = /停职|免职|解职|撤职|暂停.*职/.test(customText + ' ' + motionTitle)
            const prRes = executeAssistedPurge(g, purgeTarget, '主席团决议双规', run, receipts, {
              allowAssist: true,
              voteMap: votes,
              isFormalSuspension: isSuspendOrder || true,
              motionTitle,
              motionText
            })
            if (prRes.ok) {
              effects.push('主席团决议双规落地：' + purgeTarget.split('·').at(-1) + '已遭隔离审查')
              receipts.push('【决议生效 · 合法双规成功】依据主席团多数表决与联署执行力，' + purgeTarget + ' 已被正式隔离审查！')
            } else {
              effects.push('法定停职与程序锁定：' + purgeTarget.split('·').at(-1) + '（抗命待查）')
            }
          }
        }
        if (wantRestraint) {
          for (const tn of targets) {
            if (m[tn].状态 !== '在任') continue
            const alreadyBound = !!g.restraints?.[tn]
            if (!alreadyBound) m[tn].阴谋进度 = Math.max(0, m[tn].阴谋进度 - 20)
            g.restraints[tn] = { ...(g.restraints[tn] || {}), title: motionTitle, text: motionText, turn: g.turn + 1, day: w.天数 }
            adjustFear(g, tn, 10, 3)
            effects.push('程序约束：' + tn.split('·').at(-1))
            receipts.push('【决议生效 · 程序约束】' + tn + ' 已受决议《' + motionTitle + '》约束' + (alreadyBound ? '（延续约束条款）' : '，阴谋进度 −20，其后续暗动将受程序监督更易暴露！'))
          }
        }
        if (!effects.length) {
          money.合法性 = Math.min(100, money.合法性 + 3)
          effects.push('主席团正式决议生效（合法性 +3）')
          receipts.push('【决议生效】主席团以 ' + vote.yes + ' 票通过《' + motionTitle + '》，已正式归档生效。')
        }
      }
      if (vote.passed) {
        g.resolutions = [...(g.resolutions || []), {
          title: motionTitle, text: motionText, isCustom, day: w.天数, time: w.时刻, turn: g.turn + 1, yes: vote.yes, no: vote.no, effects
        }].slice(-12)
      }
      g.sessions.push({ ...vote, motion: motionTitle, isCustom, votes, reasons, motionText, clauses: isCustom ? [] : [...(g.motion?.clauses || [])], effects, turn: g.turn + 1, day: w.天数, time: w.时刻 })
    }

    if (kind === '全会表决') {
      const earlyPlenum = w.天数 < 7
      if (earlyPlenum) {
        w.局势紧张度 = clamp0100(w.局势紧张度 + 8)
        receipts.push('【提前召开紧急全会】第 ' + w.天数 + ' 天仓促召集全会，紧张度 +8，部分代表仓促表态（全会倾向上下浮动 −10）。')
      }
      // 第 3 大系统：中央全会三阶段决战（对手临场反扑 + 玩家终局王炸底牌 + 七大代表团逐团唱票明细）
      const plenumRes = applyPlenumShowdown(g, b, roll, receipts, earlyPlenum)
      const split = {}
      const delegationAdjust = plenumRes.delegationAdjust || {}
      for (const [k, v] of Object.entries(blocs)) {
        if (k === local) continue
        const bonus = (earlyPlenum ? -10 : 0) + (delegationAdjust[k] || 0) + (plenumRes.globalShift || 0)
        split[k] = { 席位: v.席位, 倾向: limit(v.倾向 + bonus) }
      }
      for (const p of g.provinces) {
        const bonus = (earlyPlenum ? -10 : 0) + (delegationAdjust[p.name] || 0) + (plenumRes.globalShift || 0)
        split[p.name] = { 席位: p.seats, 倾向: limit(p.score + bonus) }
      }
      g.sd.地方与部门票仓 = split
      let vote
      try { vote = run('@vote(' + (earlyPlenum ? '提前紧急追认接班人' : '追认接班人') + ',范围=全会)') } finally { g.sd.地方与部门票仓 = blocs }
      // 构造 7 大代表团逐团唱票演出清单，精确对齐最终总票数
      const rawTally = Object.entries(split).map(([dName, dv]) => {
        const seats = Number(dv.席位 || 0)
        const ratio = Math.max(0.08, Math.min(0.95, 0.5 + Number(dv.倾向 || 0) / 145))
        return { name: dName, seats, score: Number(dv.倾向 || 0), yes: Math.round(seats * ratio) }
      })
      const targetYes = Math.max(0, Math.min(120, Number(vote.yes ?? 0)))
      let sumYes = rawTally.reduce((acc, x) => acc + x.yes, 0)
      let guardLoop = 0
      while (sumYes !== targetYes && guardLoop++ < 140) {
        const diff = targetYes > sumYes ? 1 : -1
        rawTally.sort((a, c) => diff > 0 ? (c.score - a.score) : (a.score - c.score))
        const pick = rawTally.find(x => diff > 0 ? x.yes < x.seats : x.yes > 0)
        if (!pick) break
        pick.yes += diff
        sumYes += diff
      }
      const delegations = rawTally.map(x => ({
        name: x.name,
        seats: x.seats,
        yes: x.yes,
        no: Math.max(0, x.seats - x.yes),
        score: x.score,
        swingNote: x.yes >= Math.ceil(x.seats * 0.6) ? '明确倒向我方' : x.yes <= Math.floor(x.seats * 0.4) ? '强烈抵制/观望' : '现场剧烈摇摆'
      }))
      g.lastPlenumReport = {
        turn: g.turn + 1,
        day: w.天数,
        time: w.时刻,
        earlyPlenum,
        baseEstYes: plenumRes.baseEstYes,
        rivalLeader: plenumRes.rivalLeader,
        rivalAttack: plenumRes.rivalAttack,
        trumpId: plenumRes.trumpId,
        trumpLabel: plenumRes.trumpLabel,
        trumpOutcome: plenumRes.trumpOutcome,
        globalShift: plenumRes.globalShift,
        yes: targetYes,
        no: Math.max(0, 120 - targetYes),
        passed: !!vote.passed,
        comeback: !!(vote.passed && plenumRes.baseEstYes < 61),
        delegations
      }
      g.ratified = vote.passed
      g.sessions.push({ ...vote, detail: receipts.at(-1), turn: g.turn + 1, day: w.天数, time: w.时刻, plenum: g.lastPlenumReport })
    }
  }

  function createInvestigationDossier(g, who, rand) {
    const vault = g.sd.主角.机密档案库
    const preferChain = who.includes('凯恩') ? '维尔纳死亡延误疑云' : (rand(100) < 55 ? '维尔纳死亡延误疑云' : '权力越界与密谋链')
    const nodes = EVIDENCE_CHAINS[preferChain]
    const existingKeys = Object.keys(vault)
    const nextNode = nodes.find(n => !existingKeys.includes(n.title))
    const key = nextNode ? nextNode.title : ('密报' + g.turn + '·' + who.split('·').at(-1))
    const possiblyFake = !nextNode && rand(100) < 25
    const credibility = possiblyFake ? 48 : (nextNode ? 82 : 76)
    const order = nextNode ? nodes.indexOf(nextNode) + 1 : 4
    vault[key] = {
      目标: who,
      摘要: nextNode ? nextNode.summary + '（线索直指 ' + who + '：' + g.sd.主席团成员[who].当前动向 + '）' : g.sd.主席团成员[who].当前动向,
      可信度: credibility, 已使用: false, 已销毁: false, 状态: '在库',
      来源: nextNode ? nextNode.source : (possiblyFake ? '黑市匿名递件（来源存疑）' : deptName(g.sd.主角) + '秘密核查'),
      时间: '第' + g.sd.世界状态.天数 + '天 · ' + g.sd.世界状态.时刻,
      关联人物: [who], 证据链: preferChain, 链序: order, 已核验: false, 可能伪造: possiblyFake,
      阵营解读: {
        党务系: '可用于在主席团要求暂停表决并启动程序复核',
        军方系: '若涉及二楼与首都警备，将倒逼军方表态',
        舆论口: '若与其他证据互相印证，可形成压倒性舆论压力'
      }
    }
    return { key, chain: preferChain, possiblyFake }
  }

  function tickProvinces(g, rand) {
    const tension = g.sd.世界状态.局势紧张度
    const alerts = []
    const recentCrises = new Set(g.provinces.map(x => x.crisis).filter(Boolean))
    for (const p of g.provinces) {
      if ((p.stableTicks || 0) > 0) {
        // 刚稳控或抢修后的保护期：温和恢复并清掉陈旧堵塞提示，绝不原地重爆
        p.stableTicks = Math.max(0, Number(p.stableTicks) - 1)
        p.industry = clamp0100((p.industry ?? 50) + 2)
        p.labor = clamp0100((p.labor ?? 50) + 2)
        p.rail = clamp0100((p.rail ?? 55) + 2)
        p.loyalty = clamp0100(p.loyalty + (p.score >= 15 ? 2 : 0))
        if (p.rail >= 48 && /受阻|推迟|积压|停运/.test(p.routeStatus || '')) {
          p.routeStatus = '代表团专列通行顺畅'
        }
        continue
      }
      const baseDrift = tension >= 75 ? -3 : tension >= 50 ? -2 : tension >= 35 ? -1 : 1
      const stepDelta = (cur, extra = 0) => {
        const raw = baseDrift + extra + rand(5) - 2
        // 低于 25 时社会自我维持韧性减半恶化，避免全联邦指标被永久榨干到个位数死循环
        return (cur < 25 && raw < 0) ? Math.ceil(raw / 2) : raw
      }
      p.industry = clamp0100(p.industry + stepDelta(p.industry))
      p.labor = clamp0100(p.labor + stepDelta(p.labor))
      p.rail = clamp0100(p.rail + stepDelta(p.rail, tension >= 75 ? -2 : 0))
      p.loyalty = clamp0100(p.loyalty + (p.score >= 20 ? 2 : p.score <= -10 ? -2 : 0))

      if (p.rail >= 50 && /受阻|推迟|积压|停运/.test(p.routeStatus || '')) {
        p.routeStatus = '代表团专列正有序通行'
      }

      const isStabilizedState = /暂稳|见效|恢复|顺畅/.test(p.crisis || '')
      const badlyLow = p.labor < 38 || p.industry < 42 || p.rail < 48
      // 严禁「局势暂稳」100% 重爆；同时控制每 6h 最多并发 2 条新地方急报，并按省份专属危机池抽取
      if (badlyLow && alerts.length < 2 && rand(100) < (isStabilizedState ? 22 : 28)) {
        const provPool = PROVINCE_CRISIS_POOLS[p.name] || CRISIS_POOL
        const pool = provPool.filter(c => c !== p.crisis && c !== p.lastCrisis && !recentCrises.has(c))
        const pickFrom = pool.length ? pool : provPool.filter(c => c !== p.crisis)
        const nextCrisis = pickFrom[rand(pickFrom.length)]
        p.lastCrisis = p.crisis
        p.crisis = nextCrisis
        recentCrises.add(nextCrisis)
        p.routeStatus = p.rail < 48 ? '铁路干线局部限速，抢修班组已上岗' : '专列正加急核验通行证'
        p.score = limit(p.score - 3)
        alerts.push(p.name + '出现「' + p.crisis + '」（工业 ' + p.industry + ' / 工人 ' + p.labor + ' / 铁路 ' + p.rail + '）')
      }
    }
    if (alerts.length) g.sd.地方与部门票仓[local].倾向 = weighted(g)
    return alerts
  }

  function weighted(g) {
    return Math.round(g.provinces.reduce((s, p) => s + p.score * p.seats, 0) / 26)
  }

  function sync(g) {
    const b = g.sd.地方与部门票仓[local], delta = b.倾向 - weighted(g)
    for (const p of g.provinces) p.score = limit(p.score + delta)
    b.倾向 = weighted(g)
    syncDepartments(g)
    syncRedBox(g)
    ensureBroadcast(g)
  }

  function privateView(g, n) {
    const p = g.profiles[n]
    return { ...p, history: p.history.slice(-8), 同盟: g.pacts[n] }
  }

  function finish(g, names, decisions, kind, who) {
    const m = g.sd.主席团成员
    for (const name of Object.keys(g.pacts)) if (m[name]?.状态 !== '在任') delete g.pacts[name]
    const session = g.sessions.at(-1)
    const voted = session?.turn === g.turn && session.scope === '主席团'
    g.speeches = {}
    const floorNotes = []
    const curAction = g.actionTurn ?? g.turn
    for (const v of decisions) {
      const { n } = v, p = g.profiles[n], a = m[n]
      if (g.pacts[n] && (a.状态 !== '在任' || a.对玩家态度 < (g.pacts[n].fragile ? -10 : 0) || (g.pacts[n].expiresTurn && curAction > g.pacts[n].expiresTurn))) {
        if(g.career && a.状态==='在任' && (!g.pacts[n].expiresTurn||curAction<=g.pacts[n].expiresTurn))g.career.ruptures.push(n)
        delete g.pacts[n]
        g.contacts.push({ name: n, text: '第' + g.turn + '轮 · 同盟解除' })
      }
      p.last = g.minds[n]
      if (v.executed) p.history.push('第' + g.turn + '轮 · ' + v.action + ' / ' + v.bloc + (v.success ? ' 成功' : ' 失败'))
      p.history = p.history.slice(-16)
      p.judgment = v.judgment || relation(g, n) + '，' + (p.trust >= 10 ? '可以谈条件' : p.trust < 0 ? '需要提防' : '继续观察')
      const vote = voted ? session.votes[n] : null
      const response = kind === '议场发言'
        ? (p.pledge
            ? '我们有过约定，我会照办。'
            : (n === who ? '你刚才点了我的名。' : '') +
              (p.conditionMet ? '既然条款已补入修正案，我附议推进程序。' : a.对玩家态度 >= 18 ? '这项提议可以继续谈，但请把“' + p.pressure + '”写明白。' : a.对玩家态度 < 0 ? '我打断一下，在“' + p.pressure + '”未落定前，我保留反对意见。' : p.pressureQuote))
        : (p.conditionMet ? '修正案回应了我的关切，我静候唱票。' : p.pressureQuote || voices[names.indexOf(n)])
      const line = vote ? '这一票，我投' + vote + '。' : v.speech || response
      g.speeches[n] = line
      if (kind === '议场发言' && a.状态 === '在任') {
        const tag = p.conditionMet || a.对玩家态度 >= 18 ? '附议' : a.对玩家态度 <= -10 ? '打断质疑' : '提出条件'
        floorNotes.push(n.split('·').at(-1) + '（' + tag + '）：' + line)
      }
    }
    if (voted) session.speeches = { ...g.speeches }
    if (floorNotes.length) {
      g.floorEvents.push({ turn: g.turn, type: '议场交锋', text: floorNotes.slice(0, 3).join(' ｜ ') })
      g.floorEvents = g.floorEvents.slice(-12)
    }
  }

  function brief(g, kind) {
    const { 世界状态: w, 主角: h, 境外态势: ext, 主席团成员: m } = g.sd
    const d = w.天数, prev = g.bulletins.find(x => x.day === d - 1)
    const key = g.provinces.slice().sort((a, b) => a.score - b.score || a.labor - b.labor || b.seats - a.seats)[0]
    const hotRival = Object.entries(m).filter(([, v]) => v.状态 === '在任').sort((a, b) => b[1].阴谋进度 - a[1].阴谋进度)[0]
    const issue = g.bulletins.find(x => x.day === d) || { day: d, events: [] }
    if (!g.bulletins.includes(issue)) g.bulletins.push(issue)
    const last = g.sessions.at(-1)
    if (kind && kind !== '自由讨论') {
      let evLine = '第' + g.turn + '轮　' + kind
      if (last?.turn === g.turn) {
        evLine += '《' + (last.motion || '主席团议案') + '》· ' + last.yes + '赞成/' + last.no + '反对（' + (last.passed ? '通过' : '否决') + '）'
      } else if (kind === '隔离审查') {
        evLine += ' · 启动中枢双规审查程序'
      } else if (kind === '公开卷宗') {
        evLine += ' · 机密档案当众曝光，引发中枢震动'
      } else if (kind === '地方稳控' || kind === '争取地方') {
        evLine += ' · 中枢介入地方代表团与生产调度'
      } else if (kind === '军推') {
        evLine += ' · 首都防区进入武装推演争夺'
      }
      issue.events.push(evLine)
    } else if (kind === '自由讨论') {
      const idxSum = issue.events.findIndex(x => String(x).startsWith('议事磋商 · '))
      if (idxSum >= 0) {
        const curN = Number(issue.events[idxSum].match(/(\d+)/)?.[1] || 1)
        issue.events[idxSum] = '议事磋商 · 当日累计进行了 ' + (curN + 1) + ' 轮中枢闭门交谈与试探'
      } else {
        issue.events.unshift('议事磋商 · 当日累计进行了 1 轮中枢闭门交谈与试探')
      }
    }
    issue.time = w.时刻
    issue.tension = w.局势紧张度
    issue.headline = g.end || [
      '首都机关取消休假，一切政务照常运转', '配给站延长开放时间，首都秩序井然', '讣告正式刊发，四大共和国代表分批抵达首都',
      '治丧日程进入议程审议，主席团密集磋商', '地方代表集中会商，工业与粮运议题升温', '全会前夕，秘书处全面核对代表团名单', '中央全会今日举行，联邦迎来历史抉择'
    ][d - 1] || '最高主席在任，中枢各部门照常值班运转'
    issue.wire = key.name + '来电　' + key.force + '要求' + key.issue + '（当前状态：' + key.crisis + '｜工业 ' + key.industry + ' / 工人 ' + key.labor + ' / 铁路 ' + key.rail + '）。地方席位 ' + key.seats + '，倾向 ' + key.score + '。' + (ext.最新外情 || '')
    issue.secretary = '局势紧张度 ' + issue.tension + (prev ? '，较昨日 ' + (issue.tension - prev.tension) : '') + '。合法性 ' + h.政治资源.合法性 + '。' + (g.end || (d === 0 ? '最高主席仍在任，各席暂以各自职务与秘密游走为主。' : !g.auth ? '尚需主席团四票授权。' : d === 7 ? '请尽快提交全会表决。' : '主席团已授权，继续稳控并争取地方代表。'))
    const rivalName = hotRival ? hotRival[0].split('·').at(-1) : '未知派系'
    const rivalPlot = hotRival ? hotRival[1].阴谋进度 : 0
    issue.channels = [
      { id: 'paper', name: '《真理灯塔报》', style: 'newspaper', tag: '官方口径 · 宣传', reliability: '偏粉饰', text: '【头版社论】' + issue.headline + '。首都各工厂超额完成轮班指标，四大加盟共和国一致致电中央表达团结。' },
      { id: 'radio', name: '首都中央广播', style: 'radio', tag: '即时播报', reliability: '半官方', text: d === 0 ? ('截至 ' + w.时刻 + '，最高主席维尔纳在一号官邸主持中枢例会，首都治安与各部秩序正常。') : ('截至 ' + w.时刻 + '，治丧倒计时剩余 ' + w.治丧倒计时小时 + ' 小时。联邦大厦周边实行临时交通管制，请市民凭通行证通行。') },
      { id: 'redphone', name: '红色电话简报', style: 'typewriter', tag: '书记处内参', reliability: '高可信', text: issue.secretary + (g.motion?.clauses?.length ? ' 当前议案已附加 ' + g.motion.clauses.length + ' 条修正条款。' : ' 主席团多名委员仍在等待实质性条件让步。') },
      { id: 'telegram', name: '地方加密电报', style: 'teletype', tag: '一线实情', reliability: '高可信', text: issue.wire + ' 赴首都通道：' + key.routeStatus + '。' },
      { id: 'military', name: '军方警备密报', style: 'military', tag: '机密 · 军情', reliability: '高可信', text: '首都警备区战备指数随紧张度（' + w.局势紧张度 + '）上调。三号桥与广播塔哨位已换岗，' + (w.局势紧张度 >= 60 ? '部分近卫营级单位进入一级待命，随时可触发军推。' : '暂未发现装甲部队越线调动。') },
      { id: 'security', name: '保卫部内线简报', style: 'redacted', tag: '绝密 · 遮挡件', reliability: '含隐瞒', text: '监控显示【已遮挡】名委员于昨晚频密通话。' + (rivalPlot >= 45 ? rivalName + ' 近期串联密度异常升高，疑似在暗中筹划联合动作。' : '二楼档案封存尚无外泄报告，但电话总局值班记录存在缺页。') },
      { id: 'diplomacy', name: '外交部密码电报', style: 'cipher', tag: '涉外动向', reliability: '待研判', text: Object.entries(ext).map(([k, v]) => k + '：' + v).join('；') + '。西欧财团与欧陆红星均在试探新领导班子的对外路线。' },
      { id: 'rumor', name: '黑市传闻与境外短波', style: 'shortwave', tag: '存疑 · 烟雾弹', reliability: '真假参半', text: '【短波截听】境外电台宣称“华盛顿内部已发生软禁，' + rivalName + ' 掌握了未公开遗嘱原件”，黑市面粉暗价较昨日上涨 15%。注意：极可能为政敌借外媒放出的心理烟雾弹。' }
    ]
  }

  function refillRivalAP(g) {
    const m = g.sd.主席团成员
    g.rivalAP ??= {}
    for (const [n, a] of Object.entries(m)) {
      g.rivalAP[n] = { cur: a.状态 === '在任' ? 2 : 0, max: 2 }
    }
  }

  function spendRivalAP(g, name, n = 1) {
    if (!g.rivalAP?.[name]) return true
    if (g.rivalAP[name].cur < n) return false
    g.rivalAP[name].cur = Math.max(0, g.rivalAP[name].cur - n)
    return true
  }

  function isMotionOnCooldown(g, cdKey, targetName = '') {
    const w = g.sd.世界状态, m = g.sd.主席团成员
    g.motionCooldowns ??= {}
    const rec = g.motionCooldowns[cdKey]
    if (rec) {
      const turnGap = (g.turn || 0) - (rec.turn || 0)
      const dayGap = (w.天数 || 1) - (rec.day || 1)
      const plotSurge = targetName && m[targetName] ? ((m[targetName].阴谋进度 || 0) - (rec.plot ?? 0)) >= 20 : false
      if (!plotSurge && turnGap < (rec.minTurns || 10) && dayGap < (rec.minDays || 2)) return true
    }
    // 兼容旧存档：若最近 15 轮内已在 sessions 反复表决并否决过同目标限制案，则自动视为冷却中
    if (targetName && cdKey.startsWith('ally_restraint_enemy::')) {
      const short = targetName.split('·').at(-1)
      const recentFails = (g.sessions || []).filter(s => s && !s.passed && ((g.turn || 0) - (s.turn || 0)) <= 18 && String(s.motion || '').includes('限制' + short))
      if (recentFails.length >= 1) return true
    }
    return false
  }

  function markMotionCooldown(g, cdKey, targetName = '', minTurns = 10, minDays = 2) {
    const w = g.sd.世界状态, m = g.sd.主席团成员
    g.motionCooldowns ??= {}
    g.motionCooldowns[cdKey] = {
      turn: g.turn || 0,
      day: w.天数 || 1,
      plot: targetName && m[targetName] ? (m[targetName].阴谋进度 || 0) : 0,
      minTurns,
      minDays
    }
  }

  function hasRecentTradeBetween(g, aName, bName, recentContacts = []) {
    if (!aName || !bName) return false
    const hitContact = (recentContacts || []).some(x => [x.n, x.b].includes(aName) && [x.n, x.b].includes(bName) && /交易|结盟|妥协|合作/.test(String(x.action || '')))
    if (hitContact) return true
    const link = (g.links || []).find(e => [e.a, e.b].includes(aName) && [e.a, e.b].includes(bName))
    if (link && (link.allied || ((link.lastTurn || 0) >= (g.turn || 0) - 2 && /交易|结盟|互助/.test(String(link.lastAction || ''))))) return true
    return false
  }

  function presidiumThreshold(g) {
    const m = g.sd?.主席团成员 || {}
    const activeRivals = Object.values(m).filter(a => a && a.状态 === '在任').length
    const activeSeats = 1 + activeRivals
    const threshold = Math.floor(activeSeats / 2) + 1
    return { activeSeats, threshold }
  }

  function findStrongestEnemy(g, sponsor, recentContacts = []) {
    const m = g.sd.主席团成员
    return Object.entries(m)
      .filter(([n, a]) => {
        if (n === sponsor || a.状态 !== '在任' || g.pacts?.[n] || g.restraints?.[n]) return false
        if (!(a.对玩家态度 <= -10 || (a.阴谋进度 >= 50 && a.对玩家态度 < 15))) return false
        if (isMotionOnCooldown(g, 'ally_restraint_enemy::' + n, n)) return false
        if (hasRecentTradeBetween(g, sponsor, n, recentContacts)) return false
        return true
      })
      .sort((x, y) => (y[1].阴谋进度 - x[1].阴谋进度) || (x[1].对玩家态度 - y[1].对玩家态度))[0]?.[0] || ''
  }

  function createAllyMotion(g, sponsor, spec, rand, recentContacts = []) {
    const w = g.sd.世界状态, m = g.sd.主席团成员, h = g.sd.主角
    const a = m[sponsor]
    if (!a || a.状态 !== '在任' || g.end || g.pendingMotion) return null
    if (isOffCapital(g.locations?.[sponsor])) return null
    const p = g.profiles[sponsor] || {}
    const playerShort = h.姓名.split('·').at(-1)
    const sponsorShort = sponsor.split('·').at(-1)
    const wantedType = spec?.type || ''
    let type = wantedType
    let target = (spec?.target && m[spec.target]?.状态 === '在任' && spec.target !== sponsor) ? spec.target : findStrongestEnemy(g, sponsor, recentContacts)
    const allowedAllyTypes = ['ally_nominate', 'ally_restraint_enemy', 'ally_joint_law', 'ally_plenum_pact', 'ally_stabilize_order', 'ally_redbox_probe']
    const rb = ensureRedBox(g)
    const hasLockedKey = !!(rb?.keys && Object.values(rb.keys).some(k => !k.owned))
    const canRedboxProbe = (rb?.status === 'sealed' || hasLockedKey) && !isMotionOnCooldown(g, 'ally_redbox_probe')
    const ext = g.sd.境外态势 || {}
    const maxForeign = Math.max(ext.罗斯拉维亚战备 || 0, ext.瓦尔登工潮 || 0, ext.西欧金融渗透 || 0)
    const canStabilize = ((w.局势紧张度 || 0) >= 48 || maxForeign >= 40) && !isMotionOnCooldown(g, 'ally_stabilize_order')
    const canPlenumPact = w.天数 >= 3 && !isMotionOnCooldown(g, 'ally_plenum_pact::' + sponsor)
    const jointReady = !isMotionOnCooldown(g, 'ally_joint_law::' + sponsor)

    const pickAutoAllyType = () => {
      if (!g.auth && !isMotionOnCooldown(g, 'ally_nominate')) return 'ally_nominate'
      if (target) return 'ally_restraint_enemy'
      const latePool = []
      if (canPlenumPact) latePool.push('ally_plenum_pact')
      if (canRedboxProbe) latePool.push('ally_redbox_probe')
      if (canStabilize) latePool.push('ally_stabilize_order')
      if (jointReady && !p.conditionMet) latePool.unshift('ally_joint_law')
      else if (jointReady && latePool.length === 0) latePool.push('ally_joint_law')
      return latePool.length ? latePool[rand(latePool.length)] : ''
    }

    if (type === 'ally_nominate' && g.auth) type = pickAutoAllyType()
    if (!allowedAllyTypes.includes(type)) {
      type = pickAutoAllyType()
      if (!type) return null
    }
    if (type === 'ally_restraint_enemy' && !target) {
      type = pickAutoAllyType()
      if (!type) return null
    }
    if (type === 'ally_joint_law' && !spec?.title && isMotionOnCooldown(g, 'ally_joint_law::' + sponsor)) return null
    if (!spendRivalAP(g, sponsor, 1)) return null
    let title = String(spec?.title || '').trim().slice(0, 60)
    let text = String(spec?.text || '').trim().slice(0, 1500)
    let passHint = ''
    if (type === 'ally_nominate') {
      if (!title) title = '联名推举' + playerShort + '出任代理主席'
      if (!text) text = sponsor + '与我方联名动议：鉴于国丧期间中枢不可无主，提请主席团正式推举' + h.姓名 + '出任代理主席，统筹七日国丧与全会筹备。'
      passHint = '同盟提案 · 若通过：直接取得主席团授权（代理主席），合法性 +12、政治资本 +6，' + sponsorShort + '态度 +8'
    } else if (type === 'ally_restraint_enemy') {
      const targetShort = target.split('·').at(-1)
      if (!title) title = '联名限制' + targetShort + '系越权法案'
      if (!text) text = sponsor + '与我方联名动议：在最高主席产生前，' + target + '所属部门一切人事、抓捕与紧急调度指令须经主席团联署核准。'
      passHint = '同盟提案 · 若通过：对' + targetShort + '施加程序约束（阴谋 −15、威信 −6），我方合法性 +6、' + sponsorShort + '态度 +6'
    } else if (type === 'ally_plenum_pact') {
      if (!title) title = '联合统筹中央全会席位与地方稳控动议'
      if (!text) text = sponsor + '联名提请主席团在全会召开前夕统筹协调中央系统与四大加盟共和国代表团，保障铁路煤粮运输及 120 席规范议程，确保中枢平稳接班。'
      passHint = '同盟冲刺提案 · 若通过：' + (p.bloc || '对应票仓') + '倾向 +10、地方工业诸侯（含四省）倾向 +8、我方政治资本 +8 / 合法性 +4'
    } else if (type === 'ally_stabilize_order') {
      if (!title) title = '平抑首都戒备与保供稳市联合声明'
      if (!text) text = sponsor + '与我方联名呼吁各军警与内卫单位解除过度戒严，确保华盛顿面包配给站供应并重启对外克制对话，迅速稳住社会预期。'
      passHint = '同盟维稳提案 · 若通过：局势紧张度 −12、我方合法性 +8 / 军警控制 +6，并压低当前最高外部压力 −10'
    } else if (type === 'ally_redbox_probe') {
      if (!title) title = '联合彻查官邸遗嘱与红匣子核验案'
      if (!text) text = sponsor + '联名主张恪守 1962 年白令海危机后立下的三方核验铁律，由主席团联席彻查一号官邸红匣子钥匙去向与先主席遗嘱原件，平息高层流言。'
      passHint = '同盟密档提案 · 若通过：解锁 1 把红匣子核验密钥（全齐则合法性 +10）、合法性 +6、未结盟在任对手阴谋 −8'
    } else {
      if (!title) title = '联名制定「' + sponsorShort + '—' + playerShort + '共同施政纲领」'
      if (!text) text = sponsor + '提议与我方共同立法，将「' + (p.pressure || p.goal || '双方共同政治纲领') + '」正式写入主席团联合决议，巩固同盟执政路线。'
      passHint = '同盟提案 · 若通过：满足' + sponsorShort + '核心条件、态度 +10，我方合法性 +8、政治资本 +5，并拉动对应票仓 +10'
    }
    const motion = {
      id: 'am_' + g.turn + '_' + rand(9999),
      sponsor, type, isAlly: true, target: type === 'ally_restraint_enemy' ? target : '',
      title, text, passHint,
      day: w.天数, time: w.时刻, turn: g.turn
    }
    g.motionPeriod = w.治丧倒计时小时
    g.pendingMotion = motion
    return motion
  }

  function findSeatBySurname(m, surnames) {
    const keys = Object.keys(m || {})
    for (const s of surnames) {
      const hit = keys.find(k => k.includes(s))
      if (hit) return hit
    }
    return ''
  }

  function detectActiveCrisis(g) {
    const s = g.sd, w = s.世界状态, ext = s.境外态势 || {}
    const provs = Array.isArray(g.provinces) ? g.provinces : []
    const badProv = provs
      .filter(p => (p.rail ?? 70) < 48 || (p.labor ?? 60) < 45 || (p.industry ?? 60) < 45)
      .sort((a, b) => ((a.rail ?? 70) + (a.labor ?? 60)) - ((b.rail ?? 70) + (b.labor ?? 60)))[0] || null
    const list = []
    if ((ext.罗斯拉维亚战备 || 0) >= 55) list.push({ key: 'bering', level: ext.罗斯拉维亚战备, label: '白令海战备危机', surnames: ['克劳斯', '霍恩'], poisonSurnames: ['霍恩', '凯恩'], bloc: '军方代表团' })
    if ((ext.瓦尔登工潮 || 0) >= 55) list.push({ key: 'labor', level: ext.瓦尔登工潮, label: '瓦尔登工潮危机', surnames: ['兰伯特', '莫罗'], poisonSurnames: ['凯恩', '霍恩'], bloc: '政务院官僚团' })
    if ((ext.西欧金融渗透 || 0) >= 55) list.push({ key: 'finance', level: ext.西欧金融渗透, label: '西欧金融渗透危机', surnames: ['兰伯特', '格雷戈里'], poisonSurnames: ['凯恩', '格雷戈里'], bloc: '政务院官僚团' })
    if (badProv) list.push({ key: 'province', level: Math.max(58, 100 - Math.min(badProv.rail ?? 60, badProv.labor ?? 60)), label: badProv.name + '工业/铁路危机', prov: badProv, surnames: ['斯通', '兰伯特'], poisonSurnames: ['凯恩', '霍恩'], bloc: local })
    if ((w.局势紧张度 || 0) >= 65) list.push({ key: 'tension', level: w.局势紧张度, label: '首都秩序高压危机', surnames: ['格雷戈里', '克劳斯'], poisonSurnames: ['凯恩', '霍恩'], bloc: '中央党务系统' })
    return list.sort((a, b) => b.level - a.level)[0] || null
  }

  function applyCrisisDelta(g, crisis, relief) {
    const s = g.sd, w = s.世界状态, ext = s.境外态势 || {}
    if (!crisis) return ''
    if (crisis.key === 'bering') {
      ext.罗斯拉维亚战备 = clamp0100((ext.罗斯拉维亚战备 || 0) - relief)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - Math.round(relief / 3))
      return '罗斯拉维亚战备 ' + (relief >= 0 ? '−' + relief : '+' + Math.abs(relief))
    }
    if (crisis.key === 'labor') {
      ext.瓦尔登工潮 = clamp0100((ext.瓦尔登工潮 || 0) - relief)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - Math.round(relief / 3))
      return '瓦尔登工潮 ' + (relief >= 0 ? '−' + relief : '+' + Math.abs(relief))
    }
    if (crisis.key === 'finance') {
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) - relief)
      return '西欧金融渗透 ' + (relief >= 0 ? '−' + relief : '+' + Math.abs(relief))
    }
    if (crisis.key === 'province' && crisis.prov) {
      const p = (g.provinces || []).find(x => x.name === crisis.prov.name) || crisis.prov
      p.rail = clamp0100((p.rail ?? 60) + relief)
      p.industry = clamp0100((p.industry ?? 55) + Math.round(relief * 0.75))
      p.labor = clamp0100((p.labor ?? 60) + Math.round(relief * 0.75))
      if (relief >= 12) {
        markProvinceStabilized(p, 2, '紧急抢修稳控见效', p.rail >= 45 ? '抢修通车，代表团专列恢复放行' : '干线分段抢修通车，专列正放行')
      } else if (relief > 0) {
        p.crisis = '紧急抢修稳控见效'
        if (p.rail >= 48) p.routeStatus = '抢修通车，代表团专列恢复放行'
      }
      return p.name + '铁路 ' + (relief >= 0 ? '+' + relief : '−' + Math.abs(relief)) + (relief > 0 ? (' / 工业·工人 +' + Math.round(relief * 0.75)) : '')
    }
    w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - relief)
    return '局势紧张度 ' + (relief >= 0 ? '−' + relief : '+' + Math.abs(relief))
  }

  /**
   * 设计 1（仅多代理模式 AI 自主触发）：中枢委员对口救火（暗骰）
   * 仅当多代理模式下某位委员 AI 自主决定选择「对口救火」时执行，规则引擎不自动代劳：
   * - 成功：压低国家危机，该委员顺势赚取威信并拉走对应票仓（同盟则反哺玩家）
   * - 失败：危机恶化，该委员威信受挫并留下可被玩家追责的把柄
   */
  function runCrisisFirefighting(g, names, rand, chosenActor) {
    const s = g.sd, w = s.世界状态, m = s.主席团成员, blocs = s.地方与部门票仓 || {}
    if (g.end || !chosenActor) return null
    if (g.firefightPeriod === w.治丧倒计时小时) return null
    const crisis = detectActiveCrisis(g)
    if (!crisis) return null
    if (!m[chosenActor] || m[chosenActor].状态 !== '在任') return null
    if ((g.rivalAP?.[chosenActor]?.cur ?? 0) <= 0) return null
    const actor = chosenActor
    if (!spendRivalAP(g, actor, 1)) return null
    g.firefightPeriod = w.治丧倒计时小时
    const roll = 1 + rand(20)
    const bonus = Math.round(((m[actor].威信 || 50) - 50) / 12) + (g.restraints?.[actor] ? -2 : 0)
    const total = roll + bonus
    const ok = total >= 12
    const short = actor.split('·').at(-1)
    const isAlly = !!(g.pacts?.[actor] || m[actor].对玩家态度 >= 25)
    let receipt = ''
    if (ok) {
      const eff = applyCrisisDelta(g, crisis, 14)
      m[actor].威信 = clamp0100((m[actor].威信 || 50) + 5)
      let blocNote = ''
      if (crisis.bloc && blocs[crisis.bloc]) {
        const shift = isAlly ? 4 : -5
        blocs[crisis.bloc].倾向 = limit(blocs[crisis.bloc].倾向 + shift)
        if (crisis.bloc === local && Array.isArray(g.provinces)) {
          for (const pv of g.provinces) pv.score = limit(pv.score + shift)
        }
        blocNote = '，' + crisis.bloc + '倾向 ' + (shift > 0 ? '+' + shift + '（盟友反哺）' : shift + '（对方抢功）')
      }
      receipt = '【危机处置 · 成功】' + actor + ' 出手稳控「' + crisis.label + '」：' + eff + '；' + short + ' 威信 +5' + blocNote + '。'
    } else {
      const eff = applyCrisisDelta(g, crisis, -4)
      m[actor].威信 = clamp0100((m[actor].威信 || 50) - 5)
      m[actor].阴谋进度 = Math.max(0, (m[actor].阴谋进度 || 0) - 4)
      receipt = '【危机处置 · 失手】' + actor + ' 介入「' + crisis.label + '」却处置失当：' + eff + '，' + short + ' 威信 −5，留下失职问责把柄。'
    }
    g.speeches ??= {}
    g.speeches[actor] = ok
      ? '眼下「' + crisis.label + '」已由本部门出手稳住，希望中枢同仁多干实事、少扯皮。'
      : '「' + crisis.label + '」形势远比纸面复杂，绝非我一人之过。'
    return { actor, crisis: crisis.label, ok, receipt }
  }

  // 在其他行动消耗 AP 前处理本轮草案。失败时保留常规行动和规则提案。
  function submitAgentMotion(g, decisions, rand) {
    const w = g.sd.世界状态, m = g.sd.主席团成员
    if (g.end || g.pendingMotion || g.turn < 1 || g.motionPeriod === w.治丧倒计时小时) return null
    const clean = (v, len) => typeof v === 'string' ? v.replace(/[<>@\r\n]/g, '').trim().slice(0, len) : ''
    for (const { n, motion } of decisions) {
      if (!motion || m[n]?.状态 !== '在任' || isOffCapital(g.locations?.[n]) || !(g.rivalAP?.[n]?.cur > 0)) continue
      const { type, target = '' } = motion
      const title = clean(motion.title, 24), text = clean(motion.text, 160)
      if (!title || typeof target !== 'string') continue
      const ally = g.pacts?.[n] || m[n].对玩家态度 >= 25
      if (type === 'ally_restraint_enemy' || type === 'rival_restraint') {
        if (target === n || m[target]?.状态 !== '在任' || g.restraints?.[target] ||
            hasRecentTradeBetween(g, n, target) || isMotionOnCooldown(g, 'ally_restraint_enemy::' + target, target)) continue
        if (ally && g.pacts?.[target]) continue
      } else if (type === 'restraint' ? target !== g.sd.主角.姓名 : target) continue
      let result
      if (ally) {
        if (!['ally_nominate', 'ally_joint_law', 'ally_restraint_enemy'].includes(type)) continue
        if (type === 'ally_nominate' && (g.auth || isMotionOnCooldown(g, type))) continue
        if (type === 'ally_joint_law' && isMotionOnCooldown(g, type + '::' + n)) continue
        result = createAllyMotion(g, n, { type, title, text, target }, rand)
      } else {
        if (!['restraint', 'seize', 'patronage', 'rival_restraint'].includes(type) || isMotionOnCooldown(g, 'rival::' + n)) continue
        result = createRivalMotion(g, n, rand, { type, title, text, target })
      }
      if (result) {
        result.turn = g.turn + 1
        return result
      }
    }
    return null
  }

  function maybeProposeRivalMotion(g, names, decisions, rand, recentContacts = []) {
    const w = g.sd.世界状态, m = g.sd.主席团成员, h = g.sd.主角
    if (g.end || g.pendingMotion || g.turn < 2) return null
    if (g.motionPeriod === w.治丧倒计时小时) return null

    // 设计 2：严重外部/地方/秩序危机优先触发「两面派紧急动议」（临时休战共治 vs 借危机扩权毒丸），并带去重冷却
    const activeCrisis = detectActiveCrisis(g)
    if (activeCrisis && activeCrisis.level >= 62 && !isMotionOnCooldown(g, 'crisis::' + activeCrisis.key) && rand(100) < 55) {
      const truceCandidates = activeCrisis.surnames
        .map(sn => findSeatBySurname(m, [sn]))
        .filter(n => n && m[n]?.状态 === '在任' && !isOffCapital(g.locations?.[n]) && (g.rivalAP?.[n]?.cur ?? 0) > 0 && (g.pacts?.[n] || m[n].对玩家态度 >= -5))
      const poisonCandidates = activeCrisis.poisonSurnames
        .map(sn => findSeatBySurname(m, [sn]))
        .filter(n => n && m[n]?.状态 === '在任' && !isOffCapital(g.locations?.[n]) && (g.rivalAP?.[n]?.cur ?? 0) > 0 && !g.pacts?.[n] && (m[n].对玩家态度 <= -10 || m[n].阴谋进度 >= 40))

      const wantPoison = poisonCandidates.length && (!truceCandidates.length || rand(100) < 50)
      if (wantPoison) {
        const sponsor = poisonCandidates[0]
        if (spendRivalAP(g, sponsor, 1)) {
          g.motionPeriod = w.治丧倒计时小时
          const spShort = sponsor.split('·').at(-1)
          const titleMap = {
            bering: '白令海战备特别军事授权案',
            labor: '紧急戒严与工潮清查特别令',
            finance: '外汇与对外金融紧急接管案',
            province: '地方产区紧急军管统筹令',
            tension: '华盛顿紧急状态治安特权案'
          }
          const title = titleMap[activeCrisis.key] || '国家紧急状态特别授权案'
          const text = sponsor + '针对「' + activeCrisis.label + '」提交紧急议案：鉴于非常时期形势紧迫，提请主席团授予本系统临时紧急调度、联合戒备与特别核查权限，以缩短常规审批链条、迅速稳控局势。'
          const passHint = '紧急提案 · 请结合提案人立场、条款措辞与当前危机自行研判利弊，再决定投赞成、反对或弃权。'
          const motion = {
            id: 'cm_' + g.turn + '_' + rand(9999),
            sponsor, type: 'crisis_poison', isAlly: false, isCrisis: true, crisisKind: 'poison',
            crisisData: { key: activeCrisis.key, label: activeCrisis.label, provName: activeCrisis.prov?.name || '' },
            title, text, passHint, day: w.天数, time: w.时刻, turn: g.turn
          }
          g.pendingMotion = motion
          return motion
        }
      } else if (truceCandidates.length) {
        const sponsor = truceCandidates[0]
        if (spendRivalAP(g, sponsor, 1)) {
          g.motionPeriod = w.治丧倒计时小时
          const titleMap = {
            bering: '白令海战备协同与中枢停火决议',
            labor: '瓦尔登工潮紧急调粮与稳控决议',
            finance: '联合抵御西欧金融渗透紧急决议',
            province: (activeCrisis.prov?.name || '地方') + '铁路抢修与保供联合决议',
            tension: '华盛顿秩序稳定临时休战宣言'
          }
          const title = titleMap[activeCrisis.key] || '应对国家危机紧急协同决议'
          const text = sponsor + '针对「' + activeCrisis.label + '」提交紧急议案：呼吁主席团暂且搁置派系争议，在主席团集体监督下联合调拨资源、共克时艰，待局势回稳后再议中枢人事。'
          const passHint = '紧急提案 · 请结合提案人立场、条款措辞与当前危机自行研判利弊，再决定投赞成、反对或弃权。'
          const motion = {
            id: 'cm_' + g.turn + '_' + rand(9999),
            sponsor, type: 'crisis_truce', isAlly: true, isCrisis: true, crisisKind: 'truce',
            crisisData: { key: activeCrisis.key, label: activeCrisis.label, provName: activeCrisis.prov?.name || '' },
            title, text, passHint, day: w.天数, time: w.时刻, turn: g.turn
          }
          g.pendingMotion = motion
          return motion
        }
      }
    }

    const allies = Object.keys(m).filter(n => {
      const a = m[n]
      if (!a || a.状态 !== '在任') return false
      if (isOffCapital(g.locations?.[n])) return false
      if ((g.rivalAP?.[n]?.cur ?? 0) <= 0) return false
      return !!(g.pacts?.[n] || a.对玩家态度 >= 25)
    }).sort((x, y) => ((g.pacts?.[y] ? 100 : 0) + m[y].对玩家态度) - ((g.pacts?.[x] ? 100 : 0) + m[x].对玩家态度))

    const eligible = (decisions || []).filter(d => {
      const a = m[d.n]
      if (!a || a.状态 !== '在任') return false
      if (isOffCapital(g.locations?.[d.n])) return false
      if ((g.rivalAP?.[d.n]?.cur ?? 0) <= 0) return false
      if (g.pacts?.[d.n] || a.对玩家态度 >= 25) return false
      const hasAlly = (g.links || []).some(e => e.allied && [e.a, e.b].includes(d.n))
      return a.阴谋进度 >= 40 || a.对玩家态度 <= -10 || hasAlly
    })

    if (!allies.length && !eligible.length) return null
    if (rand(100) >= 52) return null

    const pickAlly = allies.length && (!eligible.length || rand(100) < 55)
    if (pickAlly) {
      for (const ally of allies) {
        const am = createAllyMotion(g, ally, null, rand, recentContacts)
        if (am) return am
      }
    }

    const top = eligible.find(d => !isMotionOnCooldown(g, 'rival::' + d.n)) || null
    if (!top) return null
    return createRivalMotion(g, top.n, rand)
  }

  function createRivalMotion(g, sponsor, rand, spec) {
    const w = g.sd.世界状态, m = g.sd.主席团成员, h = g.sd.主角
    const a = m[sponsor]
    if (!spendRivalAP(g, sponsor, 1)) return null
    g.motionPeriod = w.治丧倒计时小时
    const p = g.profiles[sponsor] || {}
    const playerDept = deptName(h)
    let type = 'patronage', title = '', text = '', passHint = ''
    if (spec?.type === 'rival_restraint') {
      type = spec.type
      text = sponsor + '提请主席团限制' + spec.target + '的越权行动，重大指令须经联署。'
      passHint = '若通过：' + spec.target + '受程序约束，阴谋 −15、威信 −6'
    } else if (spec ? spec.type === 'restraint' : a.对玩家态度 <= -15) {
      type = 'restraint'
      title = '限制' + playerDept + '权限议案'
      text = sponsor + '提议：在最高主席未正式产生前，' + playerDept + '一切重大人事与审查指令须经主席团联署审批。'
      passHint = '政敌提案 · 若通过：我方合法性 −10、政治资本 −5，并写入已生效决议限制我方话语权'
    } else if (spec ? spec.type === 'seize' : a.阴谋进度 >= 55 || a.威信 >= 72) {
      type = 'seize'
      title = '推举' + sponsor.split('·').at(-1) + '暂代主持权'
      text = sponsor + '提议：由本席暂代治丧委员会与主席团日常议程主持权，统筹七日国丧期间的中枢调度。'
      passHint = '政敌提案 · 若通过：对方威信 +8、阴谋 +15，我方合法性 −12，对方将抢占主席团主导势能'
    } else {
      type = 'patronage'
      title = '优先保障「' + (p.pressure || '派系核心条件').slice(0, 16) + '」'
      text = sponsor + '提议：主席团应立刻批准「' + (p.pressure || p.goal || '本系统核心诉求') + '」，以稳住前线与官僚体系。'
      passHint = '政敌提案 · 若通过：对方威信 +5、拉走部分票仓（但我方若顺势投赞成，可换取对方态度 +14）'
    }
    const motion = {
      id: 'rm_' + g.turn + '_' + rand(9999),
      sponsor, type, isAlly: false, title: spec?.title || title, text: spec?.text || text, passHint,
      target: spec?.target || '',
      day: w.天数, time: w.时刻, turn: g.turn
    }
    g.pendingMotion = motion
    return motion
  }

  /**
   * 校验待表决主席团动议的生命周期：提案人离任自动作废；跨时段仍未表决则按程序搁置，防止永久卡死
   */
  function checkPendingMotion(g, tick = false) {
    const pm = g.pendingMotion
    if (!pm) return ''
    const m = g.sd.主席团成员, money = g.sd.主角?.政治资源
    const label = pm.isAlly ? '同盟动议' : '政敌动议'
    if (pm.type === 'rival_restraint' && m[pm.target]?.状态 !== '在任') {
      g.pendingMotion = null
      return '【动议作废】被提案人已不在任，《' + pm.title + '》自动撤销。'
    }
    if (m[pm.sponsor]?.状态 !== '在任') {
      g.pendingMotion = null
      return '【' + label + '作废】因提案人 ' + pm.sponsor + ' 已不在任，议案《' + pm.title + '》自动撤销。'
    }
    if (tick && pm.turn < g.turn) {
      g.pendingMotion = null
      if (!pm.isAlly && money) money.合法性 = Math.max(0, money.合法性 - 4)
      return pm.isAlly
        ? '【同盟动议暂缓】因跨时段未付表决，' + pm.sponsor + '的联名动议《' + pm.title + '》已暂缓归档。'
        : '【政敌动议跨时段搁置】我方未及时响应 ' + pm.sponsor + ' 的议案《' + pm.title + '》，引发程序争议（合法性 −4），动议已移交归档。'
    }
    return ''
  }

  function resolveRivalMotion(g, names, voteChoice, lobbyTarget, rand, lobbyPayMode = 'capital') {
    const motion = g.pendingMotion
    if (!motion) throw Error('当前没有待表决的突发议案')
    const m = g.sd.主席团成员, h = g.sd.主角, w = g.sd.世界状态, money = h.政治资源
    if (motion.type === 'rival_restraint' && m[motion.target]?.状态 !== '在任') throw Error('被提案人已不在任')
    if (m[motion.sponsor]?.状态 !== '在任') {
      g.pendingMotion = null
      throw Error('提案人 ' + motion.sponsor + ' 已不在任，该议案已自动作废')
    }
    const isAlly = !!motion.isAlly
    const defaultChoice = isAlly ? '赞成' : '反对'
    const choice = ['赞成', '反对', '弃权'].includes(voteChoice) ? voteChoice : defaultChoice
    const receipts = []
    let lobbied = ''
    if (lobbyTarget && Object.hasOwn(m, lobbyTarget) && m[lobbyTarget].状态 === '在任' && lobbyTarget !== motion.sponsor) {
      if (lobbyPayMode === 'funds') {
        if ((money.秘密资金 || 0) < 8) throw Error('白票/秘密资金紧急疏通需要至少 8 秘密资金')
        money.秘密资金 -= 8
        lobbied = lobbyTarget
        receipts.push('暗中划拨 8 秘密资金（白票配额疏通），在唱票前单独稳住了 ' + lobbyTarget + '。')
      } else {
        if ((money.政治资本 || 0) < 5) throw Error('紧急拉票需要至少 5 政治资本（也可改用 8 秘密资金疏通）')
        money.政治资本 -= 5
        lobbied = lobbyTarget
        receipts.push('紧急投入 5 政治资本，在唱票前单独稳住了 ' + lobbyTarget + '。')
      }
    }
    const votes = { [h.姓名]: choice + '(我方)' }
    const reasons = {
      [h.姓名]: isAlly
        ? (choice === '赞成' ? '我方正式附议同盟提案，力推决议落地。' : choice === '反对' ? '我方认为时机尚未成熟，暂且否决该项联名提案。' : '我方保持克制，本轮弃权。')
        : (choice === '反对' ? '我方明确反对该项动议。' : choice === '赞成' ? '我方顺势附议，换取主席团妥协空间。' : '我方保留意见，本轮弃权。')
    }
    let yes = choice === '赞成' ? 1 : 0
    let no = choice === '反对' ? 1 : 0
    let abstain = choice === '弃权' ? 1 : 0
    for (const [n, a] of Object.entries(m)) {
      if (a.状态 !== '在任') { votes[n] = '缺席'; reasons[n] = '本席缺席。'; continue }
      if (n === motion.sponsor) {
        votes[n] = '赞成'; yes++
        reasons[n] = isAlly ? '「此项联名议案由我与同盟共同发起，我坚决投赞成。」' : '「此项动议由本席提出，我自然投赞成。」'
        continue
      }
      const link = (g.links || []).find(e => [e.a, e.b].includes(n) && [e.a, e.b].includes(motion.sponsor))
      let score = 0
      if (isAlly) {
        score = (g.pacts?.[n] ? 28 : 0) + Math.round(a.对玩家态度 * 0.5) + (link?.allied ? 18 : 0) + Math.round((link?.trust || 0) * 0.3) + (motion.type === 'crisis_truce' ? 12 : 0) - (n === motion.target ? 45 : 0) + (rand(15) - 7)
        if (choice === '反对') score -= 25
        if (lobbied === n) score += (choice === '赞成' ? 32 : choice === '反对' ? -30 : 0)
      } else {
        score = (n === motion.target ? -45 : 0) + (link?.allied ? 30 : 0) + Math.round((link?.trust || 0) * 0.45) - Math.round(a.对玩家态度 * 0.45) - (g.pacts?.[n] ? 24 : 0) + (rand(15) - 7)
        if (choice === '赞成') score += 16
        if (lobbied === n) score += (choice === '反对' ? -30 : choice === '赞成' ? 30 : 0)
      }
      if (score >= 10) {
        votes[n] = '赞成'; yes++
        reasons[n] = isAlly
          ? (lobbied === n ? '「既然条件谈妥，我附议这项联名议案。」' : g.pacts?.[n] ? '「基于同盟默契，我投赞成。」' : '「此议符合稳定大局，我投赞成。」')
          : (link?.allied ? '「我与提案方立场一致，投赞成。」' : '「权衡大局，我同意此项动议。」')
      } else if (score <= -6) {
        votes[n] = '反对'; no++
        reasons[n] = isAlly
          ? (n === motion.target ? '「这是赤裸裸的政治排挤，我坚决反对！」' : '「这项联名提案过于激进，我反对。」')
          : (lobbied === n ? '「既已谈妥条件，这一票我投反对。」' : g.pacts?.[n] ? '「基于我方同盟默契，我反对这项动议。」' : '「时机不妥，我明确反对。」')
      } else {
        votes[n] = '弃权'; abstain++
        reasons[n] = '「此事争议过大，我暂且弃权。」'
      }
    }
    const { activeSeats, threshold } = presidiumThreshold(g)
    const passed = yes >= threshold
    const effects = []
    if (motion.type === 'crisis_truce') {
      const cObj = motion.crisisData ? { key: motion.crisisData.key, label: motion.crisisData.label, prov: motion.crisisData.provName ? (g.provinces || []).find(x => x.name === motion.crisisData.provName) : null } : null
      if (passed) {
        const effStr = applyCrisisDelta(g, cObj, 20)
        money.合法性 = Math.min(100, money.合法性 + 6)
        m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 12)
        m[motion.sponsor].威信 = clamp0100(m[motion.sponsor].威信 + 4)
        effects.push('危机共治生效（' + effStr + '），我方顾全大局合法性 +6，' + motion.sponsor.split('·').at(-1) + '态度 +12')
        g.resolutions = [...(g.resolutions || []), {
          title: motion.title, text: motion.text, by: motion.sponsor + '（危机共治）', isCustom: true, isAlly: true,
          day: w.天数, time: w.时刻, turn: g.turn + 1, yes, no, effects
        }].slice(-12)
        receipts.push('【危机共治决议通过】《' + motion.title + '》以 ' + yes + ' 赞成 / ' + no + ' 反对 / ' + abstain + ' 弃权通过！' + effects.join('；'))
      } else {
        const effStr = applyCrisisDelta(g, cObj, -6)
        m[motion.sponsor].威信 = Math.max(0, m[motion.sponsor].威信 - 4)
        if (choice === '反对') {
          money.合法性 = Math.max(0, money.合法性 - 6)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 - 10)
          effects.push('我方否决救灾休战遭舆论抨击（合法性 −6，' + effStr + '）')
        } else {
          effects.push('危机共治议案未能过半（' + effStr + '）')
        }
        receipts.push('【危机共治决议未通过】《' + motion.title + '》仅获 ' + yes + ' 票未通过。' + effects.join('；'))
      }
    } else if (motion.type === 'crisis_poison') {
      const cObj = motion.crisisData ? { key: motion.crisisData.key, label: motion.crisisData.label, prov: motion.crisisData.provName ? (g.provinces || []).find(x => x.name === motion.crisisData.provName) : null } : null
      if (passed) {
        const effStr = applyCrisisDelta(g, cObj, 20)
        m[motion.sponsor].威信 = clamp0100(m[motion.sponsor].威信 + 10)
        m[motion.sponsor].阴谋进度 = clamp0100(m[motion.sponsor].阴谋进度 + 18)
        money.合法性 = Math.max(0, money.合法性 - 10)
        if (choice === '赞成') m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 10)
        effects.push('危机暂缓（' + effStr + '），但 ' + motion.sponsor.split('·').at(-1) + ' 借机夺权（威信 +10、阴谋 +18，我方合法性 −10）')
        g.resolutions = [...(g.resolutions || []), {
          title: motion.title, text: motion.text, by: motion.sponsor + '（紧急扩权）', isCustom: true,
          day: w.天数, time: w.时刻, turn: g.turn + 1, yes, no, effects
        }].slice(-12)
        receipts.push('【借危机扩权案通过】《' + motion.title + '》以 ' + yes + ' 赞成通过！' + effects.join('；'))
      } else {
        const effStr = applyCrisisDelta(g, cObj, -5)
        m[motion.sponsor].阴谋进度 = Math.max(0, m[motion.sponsor].阴谋进度 - 10)
        m[motion.sponsor].威信 = Math.max(0, m[motion.sponsor].威信 - 4)
        money.合法性 = Math.min(100, money.合法性 + 4)
        effects.push('成功挡住借危机夺权（合法性 +4、对手阴谋 −10），但未解危机仍在发酵（' + effStr + '）')
        receipts.push('【紧急扩权案遭否决】《' + motion.title + '》仅获 ' + yes + ' 票未通过！' + effects.join('；'))
      }
    } else if (isAlly) {
      if (choice === '反对') {
        m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 - 12)
        effects.push('我方当场否决同盟提案（' + motion.sponsor.split('·').at(-1) + '态度 −12）')
      }
      if (passed) {
        if (motion.type === 'ally_nominate') {
          g.auth = true
          money.合法性 = Math.min(100, money.合法性 + 12)
          money.政治资本 = Math.min(100, money.政治资本 + 6)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 8)
          effects.push('正式获得代理主席/主席团授权，合法性 +12，政治资本 +6，' + motion.sponsor.split('·').at(-1) + '态度 +8')
        } else if (motion.type === 'ally_restraint_enemy' && motion.target && m[motion.target]) {
          g.restraints ??= {}
          g.restraints[motion.target] = { title: motion.title, text: motion.text, turn: g.turn + 1, day: w.天数 }
          m[motion.target].阴谋进度 = Math.max(0, m[motion.target].阴谋进度 - 15)
          m[motion.target].威信 = Math.max(0, m[motion.target].威信 - 6)
          money.合法性 = Math.min(100, money.合法性 + 6)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 6)
          effects.push(motion.target.split('·').at(-1) + '受决议约束（阴谋 −15、威信 −6），我方合法性 +6')
        } else if (motion.type === 'ally_plenum_pact') {
          markMotionCooldown(g, 'ally_plenum_pact::' + motion.sponsor, '', 10, 2)
          money.政治资本 = Math.min(100, money.政治资本 + 8)
          money.合法性 = Math.min(100, money.合法性 + 4)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 8)
          const allyBloc = g.profiles?.[motion.sponsor]?.bloc
          const blocStore = g.sd.地方与部门票仓
          if (allyBloc && blocStore?.[allyBloc]) blocStore[allyBloc].倾向 = limit(blocStore[allyBloc].倾向 + 10)
          if (blocStore?.[local] && allyBloc !== local) blocStore[local].倾向 = limit(blocStore[local].倾向 + 8)
          if (Array.isArray(g.provinces)) {
            for (const pv of g.provinces) {
              pv.score = limit(pv.score + 8)
              pv.loyalty = clamp0100((pv.loyalty || 50) + 6)
            }
          }
          effects.push('全会统筹落地：政治资本 +8、合法性 +4、' + (allyBloc || '关联票仓') + ' +10、地方四省倾向 +8')
        } else if (motion.type === 'ally_stabilize_order') {
          markMotionCooldown(g, 'ally_stabilize_order', '', 10, 2)
          w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 12)
          money.合法性 = Math.min(100, money.合法性 + 8)
          money.军警控制 = Math.min(100, (money.军警控制 || 0) + 6)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 6)
          const ext = g.sd.境外态势 || {}
          const topExt = ['罗斯拉维亚战备', '瓦尔登工潮', '西欧金融渗透']
            .map(k => [k, Number(ext[k] || 0)])
            .sort((x, y) => y[1] - x[1])[0]
          let extNote = ''
          if (topExt && topExt[1] > 0) {
            ext[topExt[0]] = clamp0100(topExt[1] - 10)
            extNote = '、' + topExt[0] + ' −10'
          }
          effects.push('联合维稳落地：紧张度 −12、合法性 +8、军警控制 +6' + extNote)
        } else if (motion.type === 'ally_redbox_probe') {
          markMotionCooldown(g, 'ally_redbox_probe', '', 12, 2)
          const lockedKey = unlockRedBoxKey(g, motion.sponsor.split('·').at(-1) + '联名决议移交')
          let keyNote = ''
          if (lockedKey) {
            keyNote = '解锁红匣子「' + lockedKey.name + '」、'
          } else {
            money.合法性 = Math.min(100, money.合法性 + 6)
            keyNote = '三钥齐备获合法性额外 +6、'
          }
          money.合法性 = Math.min(100, money.合法性 + 6)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 8)
          for (const [n, a] of Object.entries(m)) {
            if (a.状态 === '在任' && !g.pacts?.[n] && n !== motion.sponsor) a.阴谋进度 = Math.max(0, (a.阴谋进度 || 0) - 8)
          }
          effects.push('红匣子协同核验：' + keyNote + '合法性 +6、非盟友对手阴谋 −8')
        } else {
          markMotionCooldown(g, 'ally_joint_law::' + motion.sponsor, '', 16, 3)
          if (g.seats?.[motion.sponsor]) g.seats[motion.sponsor].conditionMet = true
          money.合法性 = Math.min(100, money.合法性 + 8)
          money.政治资本 = Math.min(100, money.政治资本 + 5)
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 10)
          const allyBloc = g.profiles?.[motion.sponsor]?.bloc
          const blocStore = g.sd.地方与部门票仓
          if (allyBloc && blocStore?.[allyBloc]) {
            blocStore[allyBloc].倾向 = limit(blocStore[allyBloc].倾向 + 10)
            if (allyBloc === local && Array.isArray(g.provinces)) {
              for (const pv of g.provinces) pv.score = limit(pv.score + 10)
            }
            effects.push('共同立法落地：' + allyBloc + '倾向 +10，合法性 +8，政资 +5，' + motion.sponsor.split('·').at(-1) + '态度 +10')
          } else {
            effects.push('共同立法落地：合法性 +8，政资 +5，' + motion.sponsor.split('·').at(-1) + '态度 +10')
          }
        }
        g.resolutions = [...(g.resolutions || []), {
          title: motion.title, text: motion.text, by: motion.sponsor + '（同盟联名）', isCustom: true, isAlly: true,
          day: w.天数, time: w.时刻, turn: g.turn + 1, yes, no, effects
        }].slice(-12)
        receipts.push('【同盟联名议案通过】《' + motion.title + '》以 ' + yes + ' 赞成 / ' + no + ' 反对 / ' + abstain + ' 弃权通过！' + effects.join('；'))
      } else {
        effects.push('同盟联名提案未过半数（当前 ' + activeSeats + ' 席在任需 ' + threshold + ' 票），建议先拉拢摇摆委员再行推动')
        receipts.push('【同盟联名议案未获通过】《' + motion.title + '》仅获 ' + yes + '/' + activeSeats + ' 票（反对 ' + no + ' / 弃权 ' + abstain + '，需 ' + threshold + ' 票）未通过。')
      }
    } else if (passed) {
      if (motion.type === 'rival_restraint') {
        const target = m[motion.target]
        g.restraints ??= {}
        g.restraints[motion.target] = { title: motion.title, text: motion.text, turn: g.turn + 1, day: w.天数 }
        target.阴谋进度 = Math.max(0, target.阴谋进度 - 15)
        target.威信 = Math.max(0, target.威信 - 6)
        effects.push(motion.target + '受决议约束（阴谋 −15、威信 −6）')
      } else if (motion.type === 'restraint') {
        money.合法性 = Math.max(0, money.合法性 - 10)
        money.政治资本 = Math.max(0, money.政治资本 - 5)
        effects.push('我方受决议制约（合法性 −10，政资 −5）')
      } else if (motion.type === 'seize') {
        m[motion.sponsor].威信 = clamp0100(m[motion.sponsor].威信 + 8)
        m[motion.sponsor].阴谋进度 = clamp0100(m[motion.sponsor].阴谋进度 + 15)
        money.合法性 = Math.max(0, money.合法性 - 12)
        effects.push(motion.sponsor.split('·').at(-1) + '夺得阶段主导权（我方合法性 −12）')
      } else {
        m[motion.sponsor].威信 = clamp0100(m[motion.sponsor].威信 + 5)
        if (choice === '赞成') {
          m[motion.sponsor].对玩家态度 = limit(m[motion.sponsor].对玩家态度 + 14)
          effects.push('顺势附议换取' + motion.sponsor.split('·').at(-1) + '态度 +14')
        } else {
          effects.push(motion.sponsor.split('·').at(-1) + '借决议扩充威信（+5）')
        }
      }
      g.resolutions = [...(g.resolutions || []), {
        title: motion.title, text: motion.text, by: motion.sponsor, isCustom: true,
        day: w.天数, time: w.时刻, turn: g.turn + 1, yes, no, effects
      }].slice(-12)
      receipts.push('【政敌议案通过】《' + motion.title + '》以 ' + yes + ' 赞成 / ' + no + ' 反对 / ' + abstain + ' 弃权通过！' + effects.join('；'))
    } else {
      m[motion.sponsor].阴谋进度 = Math.max(0, m[motion.sponsor].阴谋进度 - 12)
      m[motion.sponsor].威信 = Math.max(0, m[motion.sponsor].威信 - 4)
      money.合法性 = Math.min(100, money.合法性 + 5)
      effects.push('挫败政敌提案（我方合法性 +5，提案人阴谋 −12）')
      receipts.push('【政敌议案遭否决】《' + motion.title + '》仅获 ' + yes + ' 票（反对 ' + no + ' / 弃权 ' + abstain + '）未通过！我方合法性 +5，' + motion.sponsor + '阴谋 −12。')
    }
    g.speeches ??= {}
    for (const [n, v] of Object.entries(votes)) {
      if (n !== h.姓名) g.speeches[n] = '关于《' + motion.title + '》，这一票我投' + v + '。'
    }
    g.sessions.push({
      type: 'vote', scope: '主席团', motion: motion.title + '（' + motion.sponsor.split('·').at(-1) + (isAlly ? '联名提案' : '提案') + '）',
      isRival: !isAlly, isAlly, isCustom: true,
      yes, no, abstain, threshold, activeSeats, passed, votes, reasons, motionText: motion.text, effects,
      turn: g.turn + 1, day: w.天数, time: w.时刻
    })
    // 记录提案冷却，避免同一限制法案/紧急提案反复刷屏
    if (motion.type === 'rival_restraint') markMotionCooldown(g, 'rival::' + motion.sponsor, motion.sponsor, 8, 1)
    if (['ally_restraint_enemy', 'rival_restraint'].includes(motion.type) && motion.target) {
      markMotionCooldown(g, 'ally_restraint_enemy::' + motion.target, motion.target, passed ? 24 : 10, passed ? 4 : 2)
    } else if (motion.type === 'ally_nominate') {
      markMotionCooldown(g, 'ally_nominate', '', passed ? 99 : 8, passed ? 9 : 1)
    } else if (motion.type === 'ally_joint_law') {
      markMotionCooldown(g, 'ally_joint_law::' + motion.sponsor, '', 12, 2)
    } else if (motion.isCrisis && motion.crisisData?.key) {
      markMotionCooldown(g, 'crisis::' + motion.crisisData.key, '', 8, 1)
    } else if (!isAlly) {
      markMotionCooldown(g, 'rival::' + motion.sponsor, motion.sponsor, 8, 1)
    }
    if (!isAlly && !passed) adjustFear(g, motion.sponsor, 8, 3)
    if (isAlly && passed && motion.target) adjustFear(g, motion.target, 10, 3)
    g.pendingMotion = null
    return { motion, passed, yes, no, abstain, threshold, activeSeats, votes, reasons, receipts, effects, choice, lobbied }
  }

  /**
   * 计算私聊「会间递纸条 / 走廊私语」主动提醒：盘活中后期私聊系统
   */
  function computePrivateWhispers(g, names) {
    const s = g.sd, w = s.世界状态, m = s.主席团成员
    if (!m || g.end) return []
    const lastSes = (g.sessions || []).at(-1)
    const closeVote = !!(lastSes && lastSes.scope === '主席团' && Math.abs((lastSes.yes || 0) - (lastSes.no || 0)) <= 1 && ((g.turn || 0) - (lastSes.turn || 0)) <= 6)
    const whispers = []
    for (const [n, a] of Object.entries(m)) {
      if (a.状态 !== '在任') continue
      const msgs = g.privateChats?.[n] || []
      const lastMsg = msgs.at(-1)
      const talkedRecently = !!(lastMsg && lastMsg.day === w.天数 && lastMsg.time === w.时刻)
      if (talkedRecently) continue
      const short = n.split('·').at(-1)
      const loc = g.locations?.[n] || '联邦大厦'
      const samePlace = loc === (w.地点 || '联邦大厦')
      let priority = 0, text = '', tag = ''
      if (closeVote && lastSes.votes?.[n]) {
        const vWord = String(lastSes.votes[n]).split('(')[0]
        if (vWord === '弃权' || (a.对玩家态度 >= -20 && a.对玩家态度 <= 35)) {
          priority = 95
          tag = '险票余波'
          text = short + '在散会走廊里放慢了脚步，似想就刚才「' + lastSes.yes + ':' + lastSes.no + '」的惊险唱票私下交换底牌。'
        }
      }
      if (!priority && a.对玩家态度 >= -18 && a.对玩家态度 <= 28 && !g.pacts?.[n]) {
        priority = samePlace ? 82 : 70
        tag = samePlace ? '走廊递话' : '红机暗号'
        const press = g.profiles?.[n]?.pressure || '核心政治条件'
        text = short + '托秘书转来一张便笺，暗示关于「' + press.slice(0, 18) + '」还有私下商量余地。'
      } else if (!priority && g.pacts?.[n] && !g.pendingMotion && (g.rivalAP?.[n]?.cur ?? 0) > 0 && w.天数 >= 2 && !msgs.some(x => x.day === w.天数)) {
        priority = 65
        tag = '同盟密电'
        text = short + '发来加密简讯：本时段尚有联名提案权，可随时通过红机商定下一步主席团动议。'
      }
      if (priority > 0) {
        whispers.push({ who: n, short, tag, text, samePlace, location: loc, priority })
      }
    }
    return whispers.sort((a, b) => b.priority - a.priority).slice(0, 2)
  }

  /**
   * 计算地方高危急电警报：让四大加盟共和国的工潮/专列滞留主动敲门
   */
  function computeMapAlerts(g) {
    const provs = g.provinces || []
    const alerts = []
    for (const p of provs) {
      const hasCrisis = p.crisis && p.crisis !== '局势暂稳'
      const severe = (p.labor ?? 60) < 50 || (p.rail ?? 70) < 60 || (p.industry ?? 60) < 55 || (p.loyalty ?? 50) < 42
      if (hasCrisis && (severe || (g.sd.世界状态.天数 >= 2 && (p.visits || 0) === 0))) {
        const urgency = (100 - Math.min(p.labor ?? 60, p.rail ?? 70, p.industry ?? 60)) + (p.seats || 4) * 2
        alerts.push({
          name: p.name, seats: p.seats, crisis: p.crisis, routeStatus: p.routeStatus,
          labor: p.labor, rail: p.rail, industry: p.industry, score: p.score, visits: p.visits || 0, urgency
        })
      }
    }
    return alerts.sort((a, b) => b.urgency - a.urgency).slice(0, 2)
  }

  function sanitizeArchiveTitles(g) {
    if (!g) return
    const fixOne = (title, rawText) => {
      const t = String(title || '').trim()
      const src = String(rawText || t).trim()
      // 仅对明显是旧版“口语对白硬截断”的历史标题进行规整（含引号/第一人称口语/22字以上生硬截断且未以决议/案/议案结尾）
      const looksRaw = /[“”"？?]/.test(t) || /我冷声|我沉声|我当场|接着等|提议立即发起/.test(t) || (t.length >= 22 && !/(?:决议|议案|案|提案）|授权)$/.test(t))
      if (!looksRaw) return t
      if (/治丧委员会|代理主席|治丧主席/.test(src) && /七号清查令|接班序列|遗嘱/.test(src)) return '关于借清查令组建治丧委员会的决议'
      if (/七号清查令|暗格|遗嘱|接班序列/.test(src)) return '关于启封核查遗嘱与七号清查令的决议'
      if (/假冒军警|军警|封锁|警卫|武装|二楼/.test(src)) return '关于彻查官邸警卫与军警权限的决议'
      if (/立案|双规|隔离审查|停职|罢免/.test(src)) return '关于启动中枢专案立案审查的决议'
      if (/限制|约束|报批|审批|权限/.test(src)) return '关于规范中枢部门报批与权限约束的决议'
      if (/治丧委员会|代理主席|治丧主席/.test(src)) return '关于推举治丧委员会临时代理主席的决议'
      const stripped = src.replace(/[“"「][^”"」]*[”"」]/g, '').replace(/我(?:冷声|沉声|当场|立刻|抬手|拍桌|看着|盯着|说|道|提出|提议|要求)[^，。；！？]{0,8}/g, '').replace(/[()（）,，。！？：:;；=<>@\r\n]/g, '').trim()
      return stripped.length >= 4 ? ('关于' + stripped.slice(0, 14) + '的临时议案') : '主席团紧急程序临时议案'
    }
    if (Array.isArray(g.sessions)) {
      for (const s of g.sessions) {
        if (s && s.isCustom && !s.isRival && s.motion) {
          s.motion = fixOne(s.motion, s.motionText || s.motion)
        }
      }
    }
    if (Array.isArray(g.resolutions)) {
      for (const r of g.resolutions) {
        if (r && r.isCustom && r.title) {
          r.title = fixOne(r.title, r.text || r.title)
        }
      }
    }
  }

  const isArmedSeat = n => /凯恩|霍恩|克劳斯/.test(String(n || ''))

  /** 各武装席位中局狗急跳墙调兵抢点与专属反击技能配置 */
  const ARMED_GRAB_SPECS = {
    '露西娅·凯恩': { deptId: 'security', unit: '凯恩内卫警备旅', morale: 78, nodes: ['灰楼', '电话总局', '联邦大厦'], loc: '灰楼', skills: ['枪套暗袭', '特工擒拿'] },
    '玛格丽特·霍恩': { deptId: 'guards', unit: '霍恩近卫装甲团', morale: 82, nodes: ['三号桥', '广播塔', '联邦大厦'], loc: '近卫军基地', skills: ['拔枪点射', '战术格斗'] },
    '海因里希·克劳斯': { deptId: 'military', unit: '克劳斯戒严警备团', morale: 80, nodes: ['联邦大厦', '三号桥', '广播塔'], loc: '联邦大厦', skills: ['佩剑重劈', '老兵格挡'] }
  }

  /** 判断某个席位是否仍掌握本部门实权（未被革职夺权且部门未被他人接管） */
  function seatHoldsArmedCommand(g, rName) {
    const spec = ARMED_GRAB_SPECS[rName]
    if (!spec) return false
    const a = g.sd.主席团成员?.[rName]
    if (!a || a.状态 !== '在任') return false
    const depts = g.departments
    const dept = Array.isArray(depts)
      ? depts.find(d => d && d.id === spec.deptId)
      : depts?.[spec.deptId]
    if (dept && dept.holder && dept.holder !== rName) return false
    return true
  }

  /**
   * 中局武装反扑抢点：当凯恩/霍恩/克劳斯阴谋憋满或手握兵权陷入劣势狗急跳墙时，
   * 实际调动直属部队强占 1 座首都节点并拉高紧张度 >= 64（使玩家随后可正当用军推平叛夺回）
   */
  function triggerArmedMidgameGrab(g, rName, receipts = [], reason = 'desperation') {
    const s = g.sd, w = s.世界状态, m = s.主席团成员 || {}
    const spec = ARMED_GRAB_SPECS[rName]
    if (!spec || g.end) return null
    if (!seatHoldsArmedCommand(g, rName) || g.pacts?.[rName]) return null
    g.midgameGrabs ??= {}
    if (g.midgameGrabs[rName]) return null

    s.战区 ??= {}
    // 优先抢尚未被我方攻占且未落入叛军的节点；若全在我方手里，则反扑夺走最前列的要冲
    const nodeName = spec.nodes.find(n => !isPlayerWarOwner(s.战区[n]?.归属) && !String(s.战区[n]?.归属 || '').includes('叛') && !String(s.战区[n]?.归属 || '').includes('团') && !String(s.战区[n]?.归属 || '').includes('旅') && !String(s.战区[n]?.归属 || '').includes('白鹰'))
      || spec.nodes.find(n => !String(s.战区[n]?.归属 || '').includes('团') && !String(s.战区[n]?.归属 || '').includes('旅') && !String(s.战区[n]?.归属 || '').includes('白鹰'))
      || spec.nodes[0]

    const prevRec = s.战区[nodeName] || { 单位: {} }
    prevRec.归属 = spec.unit
    prevRec.单位 ??= {}
    prevRec.单位[spec.unit] = { 兵力: 100, 士气: spec.morale, 断补: false, 主导: rName }
    prevRec.单位['守备部队'] = { 兵力: 100, 士气: spec.morale, 断补: false, 主导: rName }
    s.战区[nodeName] = prevRec

    w.局势紧张度 = clamp0100(Math.max(w.局势紧张度 || 0, 64))
    g.locations ??= {}
    g.locations[rName] = spec.loc
    g.midgameGrabs[rName] = { turn: g.turn || 0, node: nodeName, unit: spec.unit, reason, cleared: false }

    const whyTxt = reason === 'plot_100'
      ? '阴谋进度已憋满 100%，不惜孤注一掷调兵抢占首都战略要冲'
      : reason === 'anti_tyrant_revolt'
      ? '惊闻主席团竟有人当场开枪处决同僚，怒斥此举彻底粉碎法统，立即率部起兵抢占要冲护宪清君侧'
      : reason === 'player_blitz'
      ? '眼见你竟直接动兵强占首都核心要冲，立刻以「护宪反政变」为名紧急调兵反抢阵地'
      : '眼见中枢大势偏向我方且自身受逼，趁手中尚握实兵狗急跳墙抢占要冲施压'
    if (!s.待处理事件 || /的政治突袭/.test(s.待处理事件)) {
      s.待处理事件 = '【武装反扑·抢占「' + nodeName + '」】' + rName + whyTxt + '，已派「' + spec.unit + '」封锁该节点（紧张度跃升至 ' + w.局势紧张度 + '，现可直接用【军推】正当平叛夺回）！'
    }
    receipts.push('【中局武装抢点·军推警报】' + rName + whyTxt + '！「' + spec.unit + '」现已实控【' + nodeName + '】（兵力 100 / 士气 ' + spec.morale + '），局势紧张度跃升至 ' + w.局势紧张度 + '——现在可使用【首都军推】强攻/断补/策反夺回该节点（无越权扣分）！')
    g.chronicle ??= []
    g.chronicle.push('第' + (w.天数 || 1) + '天 · ' + rName + '调动' + spec.unit + '武装抢占「' + nodeName + '」')
    return { rName, node: nodeName, unit: spec.unit }
  }

  /** 检测手握实兵且陷入明显劣势/高敌意状态的武装席位，避免早期乱爆 */
  function findDesperateArmedRival(g) {
    const s = g.sd, w = s.世界状态, h = s.主角, m = s.主席团成员 || {}
    if (g.end || ((w.天数 || 1) < 2 && (g.turn || 0) < 8)) return null
    const purgedCount = Object.values(m).filter(a => a && a.状态 !== '在任').length
    const hasAdvantageSignals = (
      (g.auth ? 1 : 0) +
      (purgedCount >= 1 ? 1 : 0) +
      (Object.keys(g.pacts || {}).length >= 1 ? 1 : 0) +
      ((h.政治资源?.合法性 ?? 0) >= 65 ? 1 : 0) +
      (countPlayerWarNodes(g) >= 2 ? 1 : 0)
    )
    if (hasAdvantageSignals < 2) return null

    const cands = Object.entries(m).filter(([n, a]) => {
      if (!seatHoldsArmedCommand(g, n) || g.pacts?.[n]) return false
      if (g.midgameGrabs?.[n]) return false
      const hostile = (a.对玩家态度 ?? 0) <= -25 || !!g.restraints?.[n]
      return hostile && (a.阴谋进度 ?? 0) >= 68
    }).sort((x, y) => {
      const sx = (g.restraints?.[x[0]] ? 20 : 0) + (x[1].阴谋进度 || 0) - (x[1].对玩家态度 || 0)
      const sy = (g.restraints?.[y[0]] ? 20 : 0) + (y[1].阴谋进度 || 0) - (y[1].对玩家态度 || 0)
      return sy - sx
    })
    return cands[0]?.[0] || null
  }

  /** 同步中局武装抢点控制状态：被军推打回我方或中立即标记清剿完成，否则跨时段持续施压 */
  function syncMidgameGrabs(g, receipts = [], tick = false) {
    const grabs = g.midgameGrabs
    if (!grabs) return
    const wz = g.sd.战区 || {}, pr = g.sd.主角.政治资源
    for (const [rName, rec] of Object.entries(grabs)) {
      if (!rec || rec.cleared) continue
      const curOwner = wz[rec.node]?.归属
      const rival = g.sd.主席团成员?.[rName]
      const rAlive = rival?.状态 === '在任'
      if (isPlayerWarOwner(curOwner) || curOwner === '中立' || (!rAlive && curOwner !== rec.unit)) {
        rec.cleared = true
        if (wz[rec.node] && isPlayerWarOwner(curOwner)) wz[rec.node].rebelCleared = true
        if (rName === '维多利亚·兰伯特' && g.whiteEagle?.mode === 'ai_rival') {
          g.whiteEagle.active = false
          g.whiteEagle.exposed = true
        }
        if (rival && rAlive) {
          rival.阴谋进度 = Math.min(rival.阴谋进度 ?? 0, 35)
          adjustFear(g, rName, 18, 8)
        }
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + 5)
        if (g.sd.待处理事件 && (g.sd.待处理事件.includes(rName) || g.sd.待处理事件.includes(rec.node))) {
          g.sd.待处理事件 = ''
        }
        receipts.push('【平叛收复「' + rec.node + '」】' + rName + ' 的「' + rec.unit + '」武装占领已被彻底瓦解（其阴谋压降至 ≤35%，我方合法性 +5）！')
      } else if (tick) {
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 2)
        receipts.push('【要冲沦陷施压】「' + rec.node + '」仍在 ' + rec.unit + ' 控制之下，中枢威信持续失血（合法性 −2），建议尽快以【军推】或【隔离审查】清剿！')
      }
    }
  }

  /**
   * 触发敌对委员狗急跳墙 1v1 PVP 反扑：执行先攻对抗 + 敌方专属技能突袭主角，并强制保留至少 1 HP 防瞬间秒杀判负
   */
  function runRivalCounterPvp(g, rivalName, run, receipts = [], events = [], label = '拒捕武装反扑') {
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}
    const r = m[rivalName]
    const rHp = r?.基础状态?.HP?.当前 ?? 1
    if (!r || r.状态 !== '在任' || rHp <= 0 || rivalName === h.姓名) return { triggered: false }

    const beforeInit = events.length
    run('@init(主角) @init(' + rivalName + ')')
    const pair = events.slice(beforeInit).filter(ev => ev.type === 'init')
    g.combat ??= { target: rivalName, playerInit: null, rivalInit: null, winner: '', log: [] }
    g.combat.target = rivalName
    let initLine = ''
    if (pair.length >= 2) {
      const pInit = pair[0].total, rInit = pair[1].total
      const winner = pInit >= rInit ? h.姓名 : rivalName
      g.combat.playerInit = pInit
      g.combat.rivalInit = rInit
      g.combat.winner = winner
      initLine = '【' + label + '·先攻】' + h.姓名 + '(' + pInit + ') vs ' + rivalName + '(' + rInit + ') → ' + (pInit >= rInit ? '我方仓促抢占应对姿态' : rivalName.split('·').at(-1) + '抢先暴起出手')
      if (receipts.length && /^\d+(?:\s+\d+)+$/.test(String(receipts[receipts.length - 1]).trim())) {
        receipts[receipts.length - 1] = initLine
      } else {
        receipts.push(initLine)
      }
      g.combat.log = [...(g.combat.log || []), '第' + ((g.turn || 0) + 1) + '轮 · ' + initLine].slice(-12)
    }

    const prefSkills = ARMED_GRAB_SPECS[rivalName]?.skills || []
    const skillEntries = Object.entries(r.技能 || {})
    const chosenEntry = prefSkills.map(k => skillEntries.find(([name]) => name === k)).find(Boolean)
      || skillEntries.find(([, sk]) => sk?.类型 === '攻击')
      || skillEntries.find(([, sk]) => sk?.类型 === '控制')
      || skillEntries[0]
    if (!chosenEntry) return { triggered: true, initOnly: true }

    const [skillName, skSpec] = chosenEntry
    const needSp = parseInt(skSpec?.体力消耗 || 0, 10) || 0
    if (needSp > 0 && r.基础状态?.体力 && r.基础状态.体力.当前 < needSp) {
      r.基础状态.体力.当前 = Math.min(r.基础状态.体力.最大 || needSp, needSp)
    }
    const prevHp = h.基础状态?.HP?.当前 ?? 20
    const beforeSkillEv = events.length
    run('@skill(' + rivalName + ',' + skillName + ',主角)')
    const skEv = events.slice(beforeSkillEv).find(ev => ev.type === 'skill')
    const afterHp = h.基础状态?.HP?.当前 ?? prevHp
    if (prevHp > 1 && afterHp <= 0 && h.基础状态?.HP) {
      h.基础状态.HP.当前 = 1
      h.失能状态 = ''
      h.临时状态 = '重伤警戒'
      receipts.push('【险象环生·护卫舍身挡枪】' + rivalName + ' 狗急跳墙猛攻险些致命！你在贴身警卫掩护下勉强稳住（HP 降至 1 濒危，未直接阵亡），请立刻用【恢复】或【技能】反击！')
    } else if (skEv?.hit) {
      receipts.push('【贴身流血交锋】' + rivalName + ' 悍然以「' + skillName + '」暴力抗命，你当前 HP ' + (h.基础状态?.HP?.当前 ?? '?') + '/' + (h.基础状态?.HP?.最大 ?? '?') + '（可继续使用【技能】/【恢复】还击）！')
    } else {
      receipts.push('【拒捕拔枪未遂】' + rivalName + ' 狗急跳墙使出「' + skillName + '」偷袭被你闪身避开，现场已彻底撕破脸！')
    }
    const lastSkText = receipts.at(-1) || (rivalName + '「' + skillName + '」反扑')
    g.combat.log = [...(g.combat.log || []), '第' + ((g.turn || 0) + 1) + '轮 · ' + lastSkText].slice(-12)
    return { triggered: true, rival: rivalName, skill: skillName, event: skEv || null, hpAfter: h.基础状态?.HP?.当前 ?? prevHp }
  }

  const WHITE_EAGLE_UNIT = '白鹰乔装行动队'

  function isPlayerWarOwner(owner) {
    return owner === '进攻部队' || owner === WHITE_EAGLE_UNIT
  }

  function ensureWhiteEagle(g) {
    if (!g) return null
    if (!g.whiteEagle || typeof g.whiteEagle !== 'object') {
      g.whiteEagle = {
        unlocked: false,
        active: false,
        declined: false,
        exposed: false,
        mode: '',
        unitName: WHITE_EAGLE_UNIT,
        headcount: 380,
        node: '',
        wargameBonus: 4,
        uses: 0,
        day: 0,
        turn: 0
      }
    }
    return g.whiteEagle
  }

  function countPlayerWarNodes(g) {
    const wz = g.sd.战区 || {}
    return ['灰楼', '联邦大厦', '广播塔', '电话总局', '三号桥'].filter(n => isPlayerWarOwner(wz[n]?.归属)).length
  }

  function isRebelLiberatedNode(g, nodeName) {
    const wz = g?.sd?.战区 || {}
    if (wz[nodeName]?.rebelCleared) return true
    if (Object.values(g?.midgameGrabs || {}).some(r => r && r.node === nodeName)) return true
    if (g?.whiteEagle?.mode === 'ai_rival' && g?.whiteEagle?.node === nodeName) return true
    return false
  }

  /**
   * 玩家开局掀桌/端老窝的即时护宪武装反制：
   * 仅当玩家主动强占（排除平叛清剿叛占节点）「灰楼」「联邦大厦」或累计主动夺控 ≥ 2 座节点时，
   * 对玩家非友好（态度 < 15 且非本轮同盟联名发起方）且未停职、未结盟、尚握实兵的武装席位才调兵反抢要冲，
   * 避免正当平叛后莫名触发友军反叛与军推。
   */
  function checkPlayerBlitzCounter(g, receipts = []) {
    const s = g.sd, w = s.世界状态, h = s.主角, m = s.主席团成员 || {}, wz = s.战区 || {}
    if (g.end) return null
    const warNodeNames = ['灰楼', '联邦大厦', '广播塔', '电话总局', '三号桥']
    const aggressiveCaptured = warNodeNames.filter(n => isPlayerWarOwner(wz[n]?.归属) && !isRebelLiberatedNode(g, n)).length
    const hitGray = isPlayerWarOwner(wz['灰楼']?.归属) && !isRebelLiberatedNode(g, '灰楼')
    const hitHall = isPlayerWarOwner(wz['联邦大厦']?.归属) && !isRebelLiberatedNode(g, '联邦大厦')
    if (!hitGray && !hitHall && aggressiveCaptured < 2) return null

    const unmobilized = Object.keys(ARMED_GRAB_SPECS)
      .filter(n => {
        if (n === h.姓名 || !seatHoldsArmedCommand(g, n)) return false
        if (g.pacts?.[n] || g.midgameGrabs?.[n] || g.restraints?.[n]?.suspended) return false
        if ((m[n]?.对玩家态度 ?? 0) >= 15) return false
        if (g.pendingMotion?.isAlly && g.pendingMotion?.sponsor === n) return false
        return true
      })
      .sort((a, b) => {
        const pa = (hitGray && a === '露西娅·凯恩' ? 50 : 0) + (hitHall && (a === '海因里希·克劳斯' || a === '玛格丽特·霍恩') ? 40 : 0) - (m[a]?.对玩家态度 || 0)
        const pb = (hitGray && b === '露西娅·凯恩' ? 50 : 0) + (hitHall && (b === '海因里希·克劳斯' || b === '玛格丽特·霍恩') ? 40 : 0) - (m[b]?.对玩家态度 || 0)
        return pb - pa
      })

    let grabbed = null
    if (unmobilized.length) {
      const responder = unmobilized[0]
      grabbed = triggerArmedMidgameGrab(g, responder, receipts, 'player_blitz')
      if (grabbed && !g.pendingMotion) {
        const condemner = Object.entries(m)
          .filter(([n, a]) => a && a.状态 === '在任' && !g.pacts?.[n])
          .sort((x, y) => (y[1].威信 || 0) - (x[1].威信 || 0))[0]?.[0] || responder
        const playerDept = deptName(h)
        g.pendingMotion = {
          id: 'blitz_' + (g.turn || 0) + '_' + Math.floor(Math.random() * 9000),
          sponsor: condemner,
          type: 'restraint',
          isAlly: false,
          title: '护宪紧急谴责与解除' + playerDept + '擅调兵权案',
          text: condemner + '联合在京委员紧急动议：严厉谴责' + h.姓名 + '动用武装强占首都核心节点之违宪行径，责令立即撤军并剥夺其单方调兵权！',
          passHint: '护宪谴责 · 若通过：我方合法性 −10、政治资本 −5，并记入已生效决议',
          day: w.天数, time: w.时刻, turn: g.turn
        }
        receipts.push('【主席团护宪哗然】' + condemner + ' 借你强占首都节点之机，当场抛出《' + g.pendingMotion.title + '》，请立刻面对 0 AP 即时唱票！')
      }
    }
    return grabbed
  }

  /** 判断玩家是否已完成 5/5 首都节点全控且击溃了所有武装反扑（触发无授权刺刀军管特殊结局） */
  function hasFullMilitaryTakeover(g) {
    if (!g || g.end || !g.sd?.主角 || g.sd.主角.身份状态 !== '在任') return false
    if (countPlayerWarNodes(g) < 5) return false
    const hasUncleared = Object.values(g.midgameGrabs || {}).some(r => r && !r.cleared)
    return !hasUncleared
  }

  /**
   * 终局「午夜反扑」检测与推进：
   * 全会 61 票追认后，若仍有未清算、未结盟、未受约束的高威胁强力政敌在任，触发 3 轮首都午夜政变危机
   */
  function checkEndgameCoup(g, names, kind, receipts, actionOk = true) {
    const s = g.sd, w = s.世界状态, h = s.主角, m = s.主席团成员
    if (g.end) return ''
    if (!g.endgameCoup) {
      if (!(g.auth && g.ratified)) return ''
      const threats = Object.entries(m).filter(([n, a]) => {
        if (!a || a.状态 !== '在任') return false
        if (g.pacts?.[n] || g.restraints?.[n]) return false
        const isArmed = isArmedSeat(n)
        if (isArmed) return a.阴谋进度 >= 60 || (a.对玩家态度 <= -25 && a.阴谋进度 >= 40)
        return a.阴谋进度 >= 75 && a.对玩家态度 <= -20
      }).sort((x, y) => {
        const ax = (isArmedSeat(x[0]) ? 30 : 0) + x[1].阴谋进度 - x[1].对玩家态度
        const ay = (isArmedSeat(y[0]) ? 30 : 0) + y[1].阴谋进度 - y[1].对玩家态度
        return ay - ax
      })
      if (!threats.length) return ''
      const leader = threats[0][0]
      const conspirators = threats.slice(1).map(x => x[0])
      g.endgameCoup = {
        active: true,
        leader,
        conspirators,
        roundsLeft: 3,
        counterScore: 0,
        triggeredTurn: g.turn,
        result: ''
      }
      w.局势紧张度 = Math.max(w.局势紧张度 || 0, 78)
      w.当前阶段 = '终局反扑 · 午夜政变'
      s.待处理事件 = leader + ' 拒绝承认全会追认结果，宣布「国家紧急状态」并调动武装封锁华盛顿要冲！请于 3 轮内打赢首都军推（夺控 ≥ 3 节点）、隔离审查首脑或连克两次反制行动！'
      receipts.push('【终局午夜反扑！】全会虽已通过你的任命，但未获清算的 ' + leader + (conspirators.length ? '（联手 ' + conspirators.map(x => x.split('·').at(-1)).join('、') + '）' : '') + ' 悍然发动武装政变！必须在 3 轮内平定反扑，否则全会任命将沦为废纸！')
      return 'coup_started'
    }

    if (!g.endgameCoup.active) return ''
    const coup = g.endgameCoup
    const leader = coup.leader
    const lm = m[leader]
    const captured = countPlayerWarNodes(g)
    const counterKinds = ['军推', '隔离审查', '应对危机', '技能', '先攻', '调查政敌', '公开卷宗', '白令海威慑', '自由行动']
    if (counterKinds.includes(kind) && actionOk !== false) {
      coup.counterScore = (coup.counterScore || 0) + 1
    }
    const leaderDown = !lm || lm.状态 !== '在任' || (typeof lm.HP === 'number' && lm.HP <= 0) || (lm.阴谋进度 ?? 100) <= 20
    if (leaderDown || captured >= 3 || coup.counterScore >= 2) {
      coup.active = false
      coup.result = 'defeated'
      if (lm && lm.状态 === '在任') {
        lm.状态 = '隔离审查'
        lm.阴谋进度 = 0
      }
      s.待处理事件 = ''
      w.当前阶段 = '戡乱告捷 · 权柄落定'
      receipts.push('【午夜戡乱告捷！】' + leader + ' 发动的终局政变被彻底粉碎，主谋已移交隔离审查，华盛顿军政大权全面落定！')
      return 'coup_defeated'
    }

    const freeKinds = ['自由讨论', '表决政敌议案']
    if (!freeKinds.includes(kind)) {
      coup.roundsLeft = Math.max(0, (coup.roundsLeft ?? 3) - 1)
    }
    if (coup.roundsLeft <= 0 || (h.政治资源?.合法性 ?? 0) <= 0 || h.身份状态 !== '在任') {
      coup.active = false
      coup.result = 'lost'
      receipts.push('【终局政变失守】未能及时镇压 ' + leader + ' 的武装反扑，联邦大厦与广播塔相继失守，你的全会任命沦为废纸！')
      return 'coup_lost'
    }
    receipts.push('【午夜反扑僵持】' + leader + ' 的政变部队仍在首都施压（剩余 ' + coup.roundsLeft + ' 轮｜有效反制 ' + coup.counterScore + '/2｜掌控首都节点 ' + captured + '/3）。')
    return 'coup_ongoing'
  }

  /**
   * 多维度政治遗产与多结局结算引擎：
   * 综合评估「午夜政变」「权力独立度/盟友掣肘」「四大加盟共和国稳控（地方抗命）」「境外与黑料危机」，输出结构化结局档案与六席后日谈
   */
  function evaluateEnding(g, names) {
    const s = g.sd, w = s.世界状态, h = s.主角, m = s.主席团成员, money = h.政治资源 || {}
    const ext = s.境外态势 || {}
    const provinces = Array.isArray(g.provinces) ? g.provinces : []
    const captured = countPlayerWarNodes(g)
    const pactNames = Object.keys(g.pacts || {}).filter(k => m[k]?.状态 === '在任')
    const clausesCount = (g.motion?.clauses || []).length
    const rebelProvs = provinces.filter(p => p.score < 0 || p.loyalty < 42 || p.rail < 48)
    const localBlocScore = s.地方与部门票仓?.[local]?.倾向 ?? 0
    const stoneHostile = m['帕维尔·斯通']?.状态 === '在任' && m['帕维尔·斯通'].对玩家态度 <= -10 && !g.pacts?.['帕维尔·斯通']
    const regionalCrisis = rebelProvs.length >= 2 || (stoneHostile && localBlocScore < 0)
    const foreignCrisis = (ext.罗斯拉维亚战备 || 0) >= 70 || (ext.瓦尔登工潮 || 0) >= 70 || (ext.通敌留痕 || 0) >= 35
    const activeHostiles = Object.entries(m).filter(([n, a]) => a.状态 === '在任' && !g.pacts?.[n] && !g.restraints?.[n] && (a.对玩家态度 <= -15 || a.阴谋进度 >= 55))
    const entrenchedPower = Object.entries(m).filter(([n, a]) => a.状态 === '在任' && !g.restraints?.[n] && a.威信 >= 70 && ['亚历山德拉·格雷戈里', '维多利亚·兰伯特', '海因里希·克劳斯'].includes(n))
    const playerShort = h.姓名.split('·').at(-1)
    const coupRes = g.endgameCoup?.result || ''
    const coupLeader = g.endgameCoup?.leader || ''
    const executedList = Object.values(g.executions || {})
    const executedCount = executedList.length
    const publicExecCount = executedList.filter(x => x && x.mode === 'public').length

    const legacyTags = []
    if (executedCount >= 1) legacyTags.push('血色清洗（物理清除 ' + executedCount + ' 席）')
    if (g.bloodPurgeMode) legacyTags.push('大肃反戒严体制')
    if (coupRes === 'defeated') legacyTags.push('粉碎午夜政变')
    if (coupRes === 'lost') legacyTags.push('午夜反扑失守')
    if (pactNames.length >= 2) legacyTags.push('多派同盟执政（' + pactNames.length + ' 席）')
    if (clausesCount >= 2) legacyTags.push('妥协条款掣肘（' + clausesCount + ' 条）')
    if (regionalCrisis) legacyTags.push('地方四共和国离心（' + Math.max(rebelProvs.length, 1) + ' 区告急）')
    else if (g.auth && g.ratified) legacyTags.push('四大共和国稳控')
    if ((ext.罗斯拉维亚战备 || 0) >= 70) legacyTags.push('白令海战云密布')
    if ((ext.瓦尔登工潮 || 0) >= 70) legacyTags.push('瓦尔登工潮蔓延')
    if ((ext.通敌留痕 || 0) >= 35) legacyTags.push('境外密电留痕隐患')
    if (captured >= 2) legacyTags.push('首都军管节点（' + captured + '/5）')
    if ((money.合法性 ?? 0) >= 75) legacyTags.push('高法理正统')

    let ending = null
    if (g.externalCollapseEnding === 'bering_war') {
      ending = {
        id: 'bering_war_collapse', tier: 'C', badge: '外患崩盘 · 战时军管', cg: 'cold_sea_strait',
        title: '核阴影下的战时军管',
        subtitle: '白令海峡炮火划破极夜，联邦中枢文官接班程序被迫无限期中止',
        summary: '白令海峡战备长期飙至 100% 临界线而未能及时稳控，罗斯拉维亚舰机与联邦边防爆发实弹冲突，太平洋拉响一级核戒备。联邦军事委员会宣布全国转入战时紧急军管，七日国丧与主席团接班议程就此中断，文官政治在防空警报声中退出历史前台。'
      }
    } else if (g.externalCollapseEnding === 'labor_collapse') {
      ending = {
        id: 'labor_strike_collapse', tier: 'C', badge: '外患崩盘 · 红星风暴', cg: 'october_works',
        title: '红星风暴：全联邦大罢工与合法性崩解',
        subtitle: '瓦尔登工潮点燃五大湖与太平洋总罢工，铁路停摆、熔炉熄火',
        summary: '跨海工潮彻底失控并引爆本土全境大罢工，钢铁、粮食与铁路干线接连瘫痪。工人委员会拒绝承认华盛顿红木长桌上的任何密室任命，七日国丧演变为席卷新大陆的体制危机。'
      }
    } else if (g.externalCollapseEnding === 'finance_collapse') {
      ending = {
        id: 'finance_default_collapse', tier: 'C', badge: '外患崩盘 · 经济窒息', cg: 'ending_vacuum_split',
        title: '配给崩盘：主权违约与经济解体',
        subtitle: '西欧财团全面锁死外汇信贷，华盛顿与四省配给站一夜排起长龙',
        summary: '西欧金融渗透全面失控，联邦主权债务违约引发全境配给挤兑与黑市狂潮。财政枯竭令中枢彻底丧失对四大加盟共和国的调拨权威，联邦进入事实上的经济分裂时代。'
      }
    } else if (g.externalCollapseEnding === 'treason_trial') {
      ending = {
        id: 'treason_purge_collapse', tier: 'C', badge: '致命败局 · 叛国公审', cg: 'ending_purged',
        title: '里通外国：中枢专案公审清算',
        subtitle: '境外密电原件被拍在红木桌上，全场无人再敢替你投下一票',
        summary: '你与境外势力的秘密交易留痕彻底暴露（100%），保卫部与军委联合呈交无可辩驳的加密往来铁证。主席团当场通过叛国审查令，你的政治生命在铁证与震怒声中瞬间终结。'
      }
    } else if (coupRes === 'lost' || (((money.合法性 ?? 0) <= 0 || h.身份状态 !== '在任') && publicExecCount >= 1)) {
      if (publicExecCount >= 1) {
        ending = {
          id: 'september_storm_fall', tier: 'C', badge: '血色反噬败局 · 护宪清算', cg: 'ending_purged',
          title: '波托马克河的九月风暴',
          subtitle: '你第一个在主席团内开了杀戒，却没能压住反弹的枪口与法统怒火',
          summary: '当场枪决主席团委员彻底击碎了维尔纳时代留下的政治底线。军方元老与幸存委员结成「护宪救国紧急委员会」，以“反党暗杀与非法政变罪”迅速封锁联邦大厦并剥夺你的一切职务。在连夜召开的特别军事法庭上，你成为新大陆联邦史上第一个因当庭弑僚而被判极刑的高层人物。'
        }
      } else {
        ending = {
          id: 'coup_overthrown', tier: 'C', badge: '政变败局 · 终局翻盘', cg: 'ending_purged',
          title: '午夜政变失守：被软禁的「名义主席」',
          subtitle: '全会 61 票的掌声尚未散尽，装甲车已停在联邦大厦正门',
          summary: '你在纸面上赢得了中央全会追认，却留下了未获清算的强力对手。当夜 ' + coupLeader + ' 宣布国家紧急状态、接管广播塔与电话总局，将你软禁于联邦大厦顶层。历史档案里，你成了新大陆联邦任期最短的一任「十二小时主席」。'
        }
      }
    } else if ((money.合法性 ?? 0) <= 0 || h.身份状态 !== '在任') {
      const exiled = (w.局势紧张度 || 0) >= 75
      ending = {
        id: exiled ? 'exile_fall' : 'purged_fall', tier: 'C', badge: exiled ? '败局 · 仓皇流亡' : '败局 · 隔离清算', cg: exiled ? 'ending_exile' : 'ending_purged',
        title: exiled ? '首都失控：连夜撤离华盛顿' : '失去执政资格：灰楼铁窗与党内清算',
        subtitle: exiled ? '波托马克河桥面拉响防空警报，专车驶离灯火熄灭的中枢' : '主席团决议宣读完毕，你的办公室封条在十分钟内贴上了红蜡',
        summary: exiled
          ? '你的政治合法性在连番危机与激进博弈中彻底耗尽，中枢秩序滑向失控。在残部掩护下，你仓促撤离华盛顿，七日国丧成了旧秩序崩塌的序幕。'
          : '在红木长桌的残酷清算中，你失去了主席团的法理掩护与政治根基。一纸停职审查令落地，你在华盛顿二十年的政治生涯就此画上句号。'
      }
    } else if (g.auth && g.ratified) {
      const hasWhiteEagleEnd = !!(g.whiteEagle?.active && g.whiteEagle.mode === 'player_secret')
      if (hasWhiteEagleEnd) legacyTags.push('白鹰秘密干涉线（约' + (g.whiteEagle.headcount || 380) + '人）')
      if (hasWhiteEagleEnd && h.姓名.includes('兰伯特')) {
        const cleanTrace = (ext.通敌留痕 || 0) < 50
        ending = {
          id: 'white_eagle_lambert',
          tier: cleanTrace ? 'A' : 'B',
          badge: cleanTrace ? 'A 级隐藏线结局 · 白鹰翼下' : 'B 级隐藏线结局 · 危险借刀',
          cg: 'ending_reform_pact',
          title: cleanTrace ? '新奥尔良暗门：白鹰翼下的新中枢' : '白鹰暗桩：涉外密约下的过渡总理',
          subtitle: cleanTrace ? '三百八十名乔装特种人员替一位毫无兵权的文官杀穿了红木长桌，又在黎明前悄然隐入雾中' : '你借着罗斯拉维亚秘密行动队惊险登顶，但新西伯利亚的加密底档始终悬在头顶',
          summary: cleanTrace
            ? '当全城陷入武装对峙、纯文官政务院眼看即将出局之际，你果断启用了新奥尔良秘密通道，放行三百八十名乔装为外贸技术员的罗斯拉维亚「白鹰」干涉分队潜入华盛顿。他们替你啃下了最硬的武装防线，你又在全会追认前及时抹平了通敌底账。坐进一号官邸的这一刻，华盛顿没人知道你当年那张底牌究竟从何而来。'
            : '你凭借潜伏进华盛顿的白鹰乔装干涉军惊险度过了权力真空并拿下全会追认，但也由此与新西伯利亚之间留下了一条无法彻底洗净的暗线账簿。未来十年间，新大陆联邦的每一份白令海条约与外贸照会背后，都隐约投下那几百名不曾登记在册的外籍武装人员的阴影。'
        }
      } else if (executedCount >= 2 || (publicExecCount >= 1 && g.bloodPurgeMode)) {
        ending = {
          id: 'bloody_presidium', tier: 'A', badge: 'A 级暗黑结局 · 血色清洗', cg: 'ending_iron_hand',
          title: '血色主席团：寂静的联邦大厦',
          subtitle: '鲜血洗刷了红木长桌，掌声雷动的中央全会厅里再无任何反对声音',
          summary: '七日国丧之内，你亲手打破了党内“不杀高层同僚”的隐秘红线，以物理清除（共处决 ' + executedCount + ' 席）与铁血震慑生生压垮了所有反扑。当你在中央全会上宣读就职演说时，台下 120 名代表无一人敢低头私语。你独揽了堪比战时元帅的至高权力，但新大陆联邦也随之坠入长达十年的大肃反寒冬。'
        }
      } else if (coupRes === 'defeated' && !regionalCrisis && (money.合法性 ?? 0) >= 50) {
        ending = {
          id: 'iron_victory_coup', tier: 'S', badge: 'S 级真结局 · 铁血戡乱', cg: 'ending_iron_hand',
          title: '铁血戡乱，独揽乾坤',
          subtitle: '白天赢得全会选票，黑夜折断政变刺刀——双线加冕的新大陆最高领袖',
          summary: '全会追认当夜，' + coupLeader + ' 企图以武装戒严推翻决议，却被你雷霆反制彻底击溃。法理正统与铁血手腕在同一夜合二为一，华盛顿与四大加盟共和国再无任何人敢于质疑' + playerShort + '时代的到来。'
        }
      } else if (regionalCrisis) {
        ending = {
          id: 'regional_deadlock', tier: 'B', badge: 'B 级结局 · 地方离心僵局', cg: 'ending_vacuum_split',
          title: '政令不出波托马克河',
          subtitle: '你赢下了联邦大厦的 61 张选票，却输掉了钢厂、铁路与加盟共和国',
          summary: '尽管主席团与中央全会追认了你的最高主席任命，但五大湖等地方工业区陷入罢工、铁路梗阻与财政抗命（' + (rebelProvs.map(p => p.name).join('、') || '地方工业系统') + '态度恶化）。你坐进了维尔纳的办公室，迎接你的第一份急电却是全国钢煤配给停摆与地方书记联合讨价还价。'
        }
      } else if (foreignCrisis || (w.局势紧张度 || 0) >= 68 || captured >= 2) {
        ending = {
          id: 'martial_regime', tier: 'B', badge: 'B 级结局 · 铁幕戒严体制', cg: 'ending_iron_hand',
          title: '铁幕戒严，刺刀下的最高主席',
          subtitle: '紧急状态令代替了党章辩论，新大陆联邦滑入高度战备的军管时代',
          summary: '你凭借强硬手腕与资本/武装压制拿下了双重授权，但高企的首都紧张度' + (foreignCrisis ? '与白令海/瓦尔登境外危机' : '') + '迫使新政权长期维持戒严管制。你在恐惧与铁腕中坐稳了位置，却也将联邦绑上了随时擦枪走火的战车。'
        }
      } else if ((money.合法性 ?? 0) >= 72 && !activeHostiles.length && clausesCount <= 1) {
        ending = {
          id: 'supreme_consolidation', tier: 'S', badge: 'S 级真结局 · 法统独尊', cg: 'ending_successor',
          title: '铁腕大一统，法统独尊',
          subtitle: '未动一兵一卒而清肃强敌，以绝对合法性平稳接过维尔纳衣钵',
          summary: '七日国丧之内，你以无可挑剔的程序手腕折服主席团、横扫中央全会，将主要政敌逐一锁死或收编，同时稳住了四大加盟共和国与境外战线。华盛顿的红木长桌前，属于' + playerShort + '的新时代正式开幕。'
        }
      } else if (pactNames.length >= 2 && (money.合法性 ?? 0) >= 60 && (w.局势紧张度 || 0) <= 50) {
        ending = {
          id: 'collective_pact', tier: 'A', badge: 'A 级结局 · 集体领导共治', cg: 'ending_reform_pact',
          title: '集体领导，多派共治',
          subtitle: '告别一人独裁的威权时代，红木长桌达成脆弱而体面的新平衡',
          summary: '你与 ' + pactNames.map(x => x.split('·').at(-1)).join('、') + ' 组成的执政同盟顺利通过全会追认。你成了主席团「平等者中的首席」，虽无法像维尔纳般一言九鼎，却为联邦换来了和平过渡与集体纠错的制度空间。'
        }
      } else {
        ending = {
          id: 'puppet_compromise', tier: 'B', badge: 'B 级结局 · 权臣掣肘', cg: 'ending_reform_pact',
          title: '权臣掣肘的过渡主席',
          subtitle: '你戴上了最高主席的桂冠，人事与财政的印章却仍捏在同僚手中',
          summary: '靠着多轮修正案让步与险胜选票，你勉强跨过了主席团与中央全会的门槛。但' + (entrenchedPower.length ? entrenchedPower.map(x => x[0].split('·').at(-1)).join('、') + '等实权元老依旧根深蒂固，' : '主席团内部暗流未平，') + '你的一纸主席令往往需要多方副署，真正的权力角力将在就职典礼之后才刚刚开始。'
        }
      }
    } else if (captured >= 5 && h.身份状态 === '在任') {
      legacyTags.push('刺刀军管篡政', '无全会法理授权')
      ending = {
        id: 'military_junta_seizure', tier: 'B', badge: '特殊结局 · 刺刀军管篡政', cg: 'ending_iron_hand',
        title: '刺刀下的无授权摄政者',
        subtitle: '坦克占领了华盛顿全部五大要冲，却彻底碾碎了党章与全会程序',
        summary: '你绕过主席团法定授权与中央全会 120 席表决，直接以武力依次攻克灰楼、联邦大厦、广播塔、电话总局与三号桥，并强行压平了首都武装反扑。你以「国家紧急军管委员会」名义接管了华盛顿，但失去法理外衣的政权立刻引爆四大加盟共和国的公开抗命、全国大罢工与国际孤立——你赢下了首都，却把整个联邦推上了随时撕裂的火山口。'
      }
    } else {
      ending = {
        id: 'vacuum_expired', tier: 'C', badge: '败局 · 权力真空延续', cg: 'ending_vacuum_split',
        title: '七日国丧期满：悬而未决的权力真空',
        subtitle: '哀乐落幕，最高主席之位依旧空悬，联邦滑入漫长内耗',
        summary: '一百六十八小时国丧倒计时耗尽，你始终未能凑齐主席团与中央全会的双重法定授权。各派大员各自退回本系统筑垒自守，华盛顿陷入无人拍板的长期僵局，一场更惨烈的暗战已在所难免。'
      }
    }

    // 生成主席团其余 6 席专属 1975–1985 十年后日谈（附带差分立绘神态锚点 exprMood）
    const won = ending.tier === 'S' || ending.tier === 'A' || ending.tier === 'B'
    const epilogues = Object.entries(m).map(([n, a]) => {
      const short = n.split('·').at(-1)
      let fate = '留任观望', detail = '', exprMood = 'calm'
      if (n === coupLeader && coupRes === 'lost') {
        fate = '政变掌权'; exprMood = 'smirk'; detail = '1975 年以「国家紧急状态委员会」核心身份接管首都实权，改写了后维尔纳时代十年的铁腕走向。'
      } else if (n === coupLeader && coupRes === 'defeated') {
        fate = '叛乱清算'; exprMood = 'detained'; detail = '午夜政变败露后被剥夺全部党政军职务，1976 年秘密公审定罪，余生幽禁于北部冻原特殊疗养院。'
      } else if (isSeatDead(a)) {
        const ex = g.executions?.[n] || {}
        fate = a.状态 === '当场击毙' ? '拒捕伏法' : '清洗处决'
        exprMood = 'detained'
        if (ex.coverStory === 'medical') {
          detail = '1974 年冬官方通报其「因连日治丧操劳突发心梗抢救无效逝世」，风光国葬；直至 1988 年灰楼密档解密，外界才得知其真正死于中枢秘密清除。'
        } else if (ex.coverStory === 'treason') {
          detail = '被定性为「勾结境外势力图谋武装叛乱、拒捕伏法」，其生前照片与档案在 1975 年全境教材与报刊中被连夜抹去。'
        } else if (ex.coverStory === 'purge_terror') {
          detail = '在「肃清反党阴谋集团」紧急行动中遭当场处决，成为震慑全联邦各级干部的头号警示案例，其派系旧部在随后三年内悉数遭清查。'
        } else {
          detail = '在 1974 年权力真空最惨烈的流血冲突中命丧首都，空出的主席团席位与旧部震动成为后维尔纳时代挥之不去的阴影。'
        }
      } else if (a.状态 !== '在任') {
        fate = '隔离审查'; exprMood = 'detained'; detail = '国丧结束前即遭停职隔离，其派系网络在 1975–1977 年的干部轮岗中被彻底拆解，晚年被安置在郊外农场撰写未公开回忆录。'
      } else if (won && g.pacts?.[n]) {
        fate = '入阁共治'; exprMood = 'smirk'; detail = '作为你的核心执政盟友在 1975 年改组中获任要职，此后十年与你共同主导联邦大政，成为新秩序的股肱支柱。'
      } else if (won && g.restraints?.[n]) {
        fate = '架空受控'; exprMood = 'tense'; detail = '虽保留主席团虚衔体面，但人事与签批权被联署决议牢牢锁死，1978 年主动申请转任荣誉顾问体面退隐。'
      } else if (won && n === '帕维尔·斯通' && regionalCrisis) {
        fate = '地方坐大'; exprMood = 'angry'; detail = '凭借四大加盟共和国的工业与铁路命脉在华盛顿之外形成事实割据，直至 1982 年中央与地方签署新财政分权协定。'
      } else if (won && a.对玩家态度 <= -15) {
        fate = '潜伏待变'; exprMood = 'angry'; detail = '全会投票后表面宣誓效忠，却在原系统内暗保旧部人脉，直至 1980 年代初期仍在暗中等待你的政策失误。'
      } else if (!won && a.威信 >= 68) {
        fate = '趁势扩张'; exprMood = 'smirk'; detail = '在你出局或僵局之际迅速收编摇摆票仓，在 1975 年春季特别全会上成为新一轮权力洗牌的最大赢家。'
      } else {
        fate = '明哲保身'; exprMood = 'calm'; detail = '在 1974 年的风暴中精准拿捏进退分寸，成功保全自身与老部下体面，安稳留任至 1980 年代初荣休。'
      }
      return { name: n, short, fate, detail, attitude: a.对玩家态度, status: a.状态, exprMood }
    })

    // 国家十年编年史（1975 / 1979 / 1985）+ 主角评语 + 棋子去向 + 冷战历史勋章
    const rb = g.redBox || {}
    const decadeChronicle = buildDecadeChronicle(g, ending, won, regionalCrisis, foreignCrisis, rb)
    const pawnFates = buildPawnFates(g, won)
    const earnedMedals = computeEarnedMedals(g, ending)

    ending.legacyTags = legacyTags
    ending.epilogues = epilogues
    ending.decadeChronicle = decadeChronicle
    ending.pawnFates = pawnFates
    ending.earnedMedals = earnedMedals
    ending.heroName = h.姓名
    ending.daysUsed = w.天数 || 7
    const mandate=careerReport(g)
    ending.legacyTags=[...legacyTags,mandate.legacy,mandate.fulfilled?'践行席位纲领':'纲领尚未实现']
    g.ending = ending
    g.end = ending.title
    return ending
  }

  const DISPATCH_LIBRARY = {
    // 0: 格雷戈里（中央书记处）
    role_0: [
      {
        id: 'doc_greg_01', category: '部门呈批', stamp: '书记处 · 特急',
        sender: '中央组织部干部考察局', code: 'SEC-1974-01',
        title: '中央全会 120 席代表资格复核异常急报',
        body: '组织部连夜核对中央全会出席名单时发现，有 7 名来自地方工业与政务院系统的替补代表履历签章不全，疑有派系趁国丧期间突击塞人。距名单封存仅剩数小时，请书记处立即示下。',
        options: [
          { id: 'A', label: '严守党章，冻结存疑资格并追查签发人', hint: '立住组织法统：合法性 +6、党务票仓 +8，但会得罪兰伯特与斯通', fx: { legality: 6, bloc: ['中央党务系统', 8], att: { '兰伯特': -8, '斯通': -8 } } },
          { id: 'B', label: '暂予放行，以此换取政务院与地方的私下配合', hint: '务实交易：政资 +6、兰伯特/斯通态度 +9，但微损法理正统（合法性 −4）', fx: { capital: 6, legality: -4, att: { '兰伯特': 9, '斯通': 9 } } },
          { id: 'C', label: '暗中影印存疑原件归档，留作关键表决前的把柄', hint: '稳妥蓄力：合法性 +3、政资 +4、压制对手阴谋 −6，紧张度 +2', fx: { legality: 3, capital: 4, tension: 2, schemeAll: -6 } }
        ]
      },
      {
        id: 'doc_greg_02', category: '部门呈批', stamp: '机要 · 亲启',
        sender: '全国计算统筹局筹备组', code: 'SEC-1974-02',
        title: '全国计算统筹一期机房紧急外汇批件',
        body: '1967 年被迫搁置的全国计算统筹网络现已具备重启条件，但政务院计委卡住了晶体管与专线交换机的紧急预算。筹备组请示是否动用书记处特批通道强推落地。',
        options: [
          { id: 'A', label: '以书记处名义特批启动，重树中央统筹威信', hint: '党务票仓 +8、合法性 +4，耗 5 政资且惹恼兰伯特', fx: { legality: 4, capital: -5, bloc: ['中央党务系统', 8], att: { '兰伯特': -7 } } },
          { id: 'B', label: '暂缓机房拨款，将资金转补冬季民生配给', hint: '拉拢政务院：兰伯特态度 +10、政资 +5、紧张度 −4', fx: { capital: 5, tension: -4, att: { '兰伯特': 10 } } },
          { id: 'C', label: '改与国防军工口合建加密算力节点，拉军方入局', hint: '跨派结好：军方票仓 +7、霍恩态度 +8，紧张度 +3', fx: { tension: 3, bloc: ['军方代表团', 7], att: { '霍恩': 8 } } }
        ]
      }
    ],
    // 1: 凯恩（国家保卫部）
    role_1: [
      {
        id: 'doc_kane_01', category: '部门密报', stamp: '绝密 · 灰楼',
        sender: '国家保卫部技术侦听局', code: 'SSB-1974-01',
        title: '一号官邸 02:45–03:17 加密总机记录空白密报',
        body: '技术局复核维尔纳猝逝当夜的一号官邸红机磁带时，发现凌晨两点四十五分至三点十七分存在三十二分钟人为切断痕迹，值班接线员已被扣在灰楼地下室。请部长裁示处置口径。',
        options: [
          { id: 'A', label: '立即封存磁带原件、彻底封口并控制值班链条', hint: '死保暗牌：政资 +6、内务票仓 +8，但紧张度 +5、克劳斯猜忌加深', fx: { capital: 6, tension: 5, bloc: ['内务安全系统', 8], att: { '克劳斯': -8 } } },
          { id: 'B', label: '摘录部分线索密送书记处，换取党务系统背书', hint: '以情换权：格雷戈里态度 +10、合法性 +5，内务票仓 −4', fx: { legality: 5, bloc: ['内务安全系统', -4], att: { '格雷戈里': 10 } } },
          { id: 'C', label: '借彻查总机之名，全面加挂其余五席专线监听', hint: '强硬反制：全员对手阴谋 −7、政资 +4，但合法性 −5、紧张度 +6', fx: { capital: 4, legality: -5, tension: 6, schemeAll: -7 } }
        ]
      },
      {
        id: 'doc_kane_02', category: '部门密报', stamp: '特急 · 反间谍',
        sender: '国家保卫部反间谍司', code: 'SSB-1974-02',
        title: '西海岸「白鹰局」短波间谍网收网请示',
        body: '太平洋沿岸反间谍小组锁定一处境外加密发报点，截获的资金账本却意外牵出新奥尔良外贸试点的一名政务院副司长。若当场抓捕必将震动部长会议。',
        options: [
          { id: 'A', label: '雷霆收网连根拔起，借反间谍大案立威中枢', hint: '西欧渗透 −12、合法性 +6、内务票仓 +6，兰伯特态度 −10', fx: { legality: 6, foreign: ['西欧金融渗透', -12], bloc: ['内务安全系统', 6], att: { '兰伯特': -10 } } },
          { id: 'B', label: '放长线留存外贸牵连铁证，暂不打草惊蛇', hint: '捏住把柄：政资 +7、兰伯特阴谋 −8，但西欧渗透 +4', fx: { capital: 7, foreign: ['西欧金融渗透', 4], scheme: { '兰伯特': -8 } } },
          { id: 'C', label: '私下向兰伯特通气换取表决筹码，仅抓捕外围人员', hint: '幕后交易：兰伯特态度 +12、政资 +5，合法性 −4', fx: { capital: 5, legality: -4, foreign: ['西欧金融渗透', -4], att: { '兰伯特': 12 } } }
        ]
      }
    ],
    // 2: 霍恩（武装力量 / 近卫装甲一师）
    role_2: [
      {
        id: 'doc_horn_01', category: '军务呈批', stamp: '急件 · 近卫师',
        sender: '近卫装甲一师参谋部', code: 'MIL-1974-01',
        title: '冬季战备油料缺口与三号桥重装通行批文',
        body: '近卫装甲一师冬季战备油料仅余五日，政务院财计司却以“国丧期间避免惊扰市民”为由扣押了油料专列批条。师部请示是否直接启封战备油库并提升戒备。',
        options: [
          { id: 'A', label: '强令启封战备油库、全师二级战备展示军威', hint: '军方票仓 +9、合法性 +4，但紧张度 +6、兰伯特态度 −9', fx: { legality: 4, tension: 6, bloc: ['军方代表团', 9], att: { '兰伯特': -9 } } },
          { id: 'B', label: '暂缓重装调动，按程序与政务院协商换取拨款', hint: '缓和文武关系：兰伯特态度 +10、政资 +6、紧张度 −4', fx: { capital: 6, tension: -4, att: { '兰伯特': 10 } } },
          { id: 'C', label: '请克劳斯元帅联署军令，以国防法理压过文官', hint: '巩固军方同盟：克劳斯态度 +10、军方票仓 +7、合法性 +5', fx: { legality: 5, bloc: ['军方代表团', 7], att: { '克劳斯': 10 } } }
        ]
      },
      {
        id: 'doc_horn_02', category: '军务呈批', stamp: '特急 · 边防',
        sender: '白令海防空军前沿司令部', code: 'MIL-1974-02',
        title: '白令海峡不明侦察机群贴近防空线请示',
        body: '罗斯拉维亚两架远程电子侦察机于拂晓贴近白令海防空识别区试探国丧期间我军反应。前线截击机大队已挂弹待命，请司令决定应对尺度。',
        options: [
          { id: 'A', label: '实弹升空强势驱离，一雪 1962 年撤弹前耻', hint: '军方票仓 +10、合法性 +6，但白令海战备 +8、紧张度 +5', fx: { legality: 6, tension: 5, foreign: ['罗斯拉维亚战备', 8], bloc: ['军方代表团', 10] } },
          { id: 'B', label: '保持雷达锁定但严禁越线开火，稳控边疆', hint: '白令海战备 −10、克劳斯态度 +8、紧张度 −4', fx: { tension: -4, foreign: ['罗斯拉维亚战备', -10], att: { '克劳斯': 8 } } },
          { id: 'C', label: '将前线急报直送主席团，借外患逼批军费预算', hint: '政资 +7、紧张度 +4，但文官派格雷戈里/兰伯特不满', fx: { capital: 7, tension: 4, att: { '格雷戈里': -6, '兰伯特': -6 } } }
        ]
      }
    ],
    // 3: 兰伯特（部长会议 / 政务院）
    role_3: [
      {
        id: 'doc_lamb_01', category: '政务呈批', stamp: '政务院 · 特急',
        sender: '国家计划委员会与物资总局', code: 'CAB-1974-01',
        title: '全国冬季粮食与钢煤配给缺口紧急调拨',
        body: '受国丧交通管制与北方矿区怠工影响，首都与五大湖配给站库存仅够维持十日。计委呈报三套应急调拨方案，必须今日拍板否则下周即现断供。',
        options: [
          { id: 'A', label: '暂缓部分军工非急需拨款，全力补齐民生与工矿配给', hint: '瓦尔登工潮 −10、政务院票仓 +8、斯通态度 +9，霍恩态度 −10', fx: { foreign: ['瓦尔登工潮', -10], bloc: ['政务院官僚团', 8], att: { '斯通': 9, '霍恩': -10 } } },
          { id: 'B', label: '启封战略储备粮兜底，暂不动军方与地方份额', hint: '四平八稳：合法性 +6、紧张度 −5、克劳斯态度 +6，耗 5 政资', fx: { legality: 6, capital: -5, tension: -5, att: { '克劳斯': 6 } } },
          { id: 'C', label: '严查高干白票特供与黑市倒卖，拿特权经费补窟窿', hint: '合法性 +8、莫罗态度 +10，但政务院内部官僚不满（票仓 −5）', fx: { legality: 8, tension: 3, bloc: ['政务院官僚团', -5], att: { '莫罗': 10 } } }
        ]
      },
      {
        id: 'doc_lamb_02', category: '政务呈批', stamp: '绝密 · 外汇',
        sender: '对外贸易部新奥尔良试点办公室', code: 'CAB-1974-02',
        title: '西欧银行团低息设备信贷秘密试探电报',
        body: '西欧金融财团趁国丧发来加密试探：愿提供两亿美元工业设备紧急信贷缓解我方外汇枯竭，但要求扩大新奥尔良港自由结算权限。',
        options: [
          { id: 'A', label: '秘密签署初步备忘录，先把救命外汇拿到手', hint: '政资 +10、政务院票仓 +7，但通敌留痕 +8、保守派态度 −8', fx: { capital: 10, foreign: ['通敌留痕', 8], bloc: ['政务院官僚团', 7], att: { '莫罗': -8, '格雷戈里': -8 } } },
          { id: 'B', label: '严词回绝苛刻条款，通令捍卫联邦金融主权', hint: '西欧渗透 −12、合法性 +7、莫罗/克劳斯态度 +8，耗 4 政资', fx: { legality: 7, capital: -4, foreign: ['西欧金融渗透', -12], att: { '莫罗': 8, '克劳斯': 8 } } },
          { id: 'C', label: '拉上斯通与四大加盟共和国共审，分摊政治风险', hint: '斯通态度 +10、地方工业票仓 +7、政资 +5，西欧渗透 +3', fx: { capital: 5, foreign: ['西欧金融渗透', 3], bloc: ['地方工业诸侯', 7], att: { '斯通': 10 } } }
        ]
      }
    ],
    // 4: 莫罗（中央宣传部）
    role_4: [
      {
        id: 'doc_moro_01', category: '宣传终审', stamp: '中宣部 · 急件',
        sender: '《真理灯塔报》总编室', code: 'PRP-1974-01',
        title: '国丧头版核心社论清样最终审定',
        body: '距凌晨制版仅剩两小时，总编室送来两份截然不同的头版社论清样：一份重申「集体领导、稳定大局」，另一份则承袭维尔纳晚年口吻，矛头直指「特权膨胀与党内修正主义」。',
        options: [
          { id: 'A', label: '签发反修整风版，直斥高干特供与官僚蜕化', hint: '合法性 +7、党务票仓 +8，但紧张度 +6、兰伯特/凯恩态度 −10', fx: { legality: 7, tension: 6, bloc: ['中央党务系统', 8], att: { '兰伯特': -10, '凯恩': -10 } } },
          { id: 'B', label: '签发团结治丧版，稳住元老与书记处观感', hint: '克劳斯/格雷戈里态度 +9、紧张度 −5、合法性 +4', fx: { legality: 4, tension: -5, att: { '克劳斯': 9, '格雷戈里': 9 } } },
          { id: 'C', label: '头版求稳，但在三版刊发十月重工工人来信试探风向', hint: '政资 +6、地方票仓 +6、紧张度 +3', fx: { capital: 6, tension: 3, bloc: ['地方工业诸侯', 6] } }
        ]
      },
      {
        id: 'doc_moro_02', category: '宣传终审', stamp: '内参 · 亲启',
        sender: '中宣部工运调研室', code: 'PRP-1974-02',
        title: '十月重工夜班工人联名上书与特供质疑内参',
        body: '十月重工联合厂三千名产业工人联名上书，质问配给缩水与中枢特供清单膨胀。厂党委不敢擅动，请示宣传部是压下封口，还是印成《中枢内参》直送全会。',
        options: [
          { id: 'A', label: '编成《中枢内参》直送中央委员，以民意倒逼官僚', hint: '合法性 +6、瓦尔登工潮 −8、党务票仓 +6，兰伯特态度 −9', fx: { legality: 6, tension: 4, foreign: ['瓦尔登工潮', -8], bloc: ['中央党务系统', 6], att: { '兰伯特': -9 } } },
          { id: 'B', label: '先压下内参稳住工厂，私下向兰伯特换取政治筹码', hint: '兰伯特态度 +10、政资 +6、紧张度 −4，但工潮 +4', fx: { capital: 6, tension: -4, foreign: ['瓦尔登工潮', 4], att: { '兰伯特': 10 } } },
          { id: 'C', label: '将舆论火力精准引向灰楼特权经费，重击保卫部', hint: '凯恩威信 −7、阴谋 −8、合法性 +5，凯恩态度 −12', fx: { legality: 5, prestige: { '凯恩': -7 }, scheme: { '凯恩': -8 }, att: { '凯恩': -12 } } }
        ]
      }
    ],
    // 5: 克劳斯（军委元老）
    role_5: [
      {
        id: 'doc_klau_01', category: '军委呈阅', stamp: '元帅亲启',
        sender: '1945 战时老兵代表团办公处', code: 'CMC-1974-01',
        title: '三十位战时老将军联名呼吁整肃特权与监听',
        body: '一批曾与你并肩血战匹兹堡的老将联名致信军委，痛斥保卫部越权监听元老电话、高干特供腐化党风，恳请老元帅在国丧期间站出来重振 1933 年法度。',
        options: [
          { id: 'A', label: '亲笔回信公开支持老将诉求，立起军委正统大旗', hint: '合法性 +8、军方票仓 +8、凯恩阴谋 −7，凯恩态度 −10', fx: { legality: 8, bloc: ['军方代表团', 8], scheme: { '凯恩': -7 }, att: { '凯恩': -10 } } },
          { id: 'B', label: '派副官逐一安抚老战友暂勿串联，以大局稳定为重', hint: '紧张度 −6、格雷戈里/兰伯特态度 +8、合法性 +4', fx: { legality: 4, tension: -6, att: { '格雷戈里': 8, '兰伯特': 8 } } },
          { id: 'C', label: '将联名信抄送主席团作为筹码，要求规范强力部门权限', hint: '政资 +6、军方票仓 +6、紧张度 +3，凯恩态度 −8', fx: { capital: 6, tension: 3, bloc: ['军方代表团', 6], att: { '凯恩': -8 } } }
        ]
      },
      {
        id: 'doc_klau_02', category: '军委呈阅', stamp: '特急 · 首都防务',
        sender: '总参作战部首都警备值班室', code: 'CMC-1974-02',
        title: '三号桥防务摩擦：保卫部内卫旅试图单方接管',
        body: '拂晓前，保卫部内卫旅一个连未经军委核准便开赴三号桥北端要求接管检查站。守桥装甲团已拉响警报与对方对峙，请元帅立刻下达手令。',
        options: [
          { id: 'A', label: '下令装甲团死守桥头，严禁内卫部队越界半步', hint: '军方票仓 +9、霍恩态度 +10、凯恩阴谋 −10，紧张度 +5', fx: { tension: 5, bloc: ['军方代表团', 9], scheme: { '凯恩': -10 }, att: { '霍恩': 10, '凯恩': -10 } } },
          { id: 'B', label: '命令两军联合设卡执勤，避免首都桥面擦枪走火', hint: '紧张度 −5、合法性 +5、凯恩态度 +6', fx: { legality: 5, tension: -5, att: { '凯恩': 6 } } },
          { id: 'C', label: '留存越界记录并向书记处与政务院通电告状', hint: '格雷戈里/兰伯特态度 +8、合法性 +6、凯恩威信 −7', fx: { legality: 6, prestige: { '凯恩': -7 }, att: { '格雷戈里': 8, '兰伯特': 8 } } }
        ]
      }
    ],
    // 6: 斯通（五大湖 / 地方工业系统）
    role_6: [
      {
        id: 'doc_ston_01', category: '地方急电', stamp: '五大湖 · 特急',
        sender: '五大湖共和国重工业总局', code: 'REG-1974-01',
        title: '匹兹堡十月钢厂三号高炉夜班怠工急电',
        body: '因肉蛋与冬季取暖配给连续拖欠，匹兹堡十月钢厂夜班工人情绪激化，扬言明晨停炉。厂长急电请示是先动用地方留成垫发津贴，还是直接向华盛顿施压要拨款。',
        options: [
          { id: 'A', label: '拍板用地方留成立刻补发津贴，死保高炉不停', hint: '五大湖铁路/工人与倾向大涨 +10，耗 4 政资、兰伯特微有不满', fx: { capital: -4, province: ['五大湖共和国', 10], att: { '兰伯特': -6 } } },
          { id: 'B', label: '携四大共和国联名急电逼华盛顿即刻拨付补贴车皮', hint: '政资 +6、地方票仓 +8、紧张度 +4，兰伯特态度 −8', fx: { capital: 6, tension: 4, bloc: ['地方工业诸侯', 8], att: { '兰伯特': -8 } } },
          { id: 'C', label: '与兰伯特私下谈妥保供换留成，联手压住工潮', hint: '兰伯特态度 +10、合法性 +5、政资 +5，地方工人短期微降', fx: { legality: 5, capital: 5, att: { '兰伯特': 10 } } }
        ]
      },
      {
        id: 'doc_ston_02', category: '地方急电', stamp: '调度 · 加急',
        sender: '联邦东北铁路联合调度局', code: 'REG-1974-02',
        title: '地方代表赴华盛顿专列与煤粮货运运力冲突',
        body: '国丧期间各加盟共和国代表急需专列赶赴联邦大厦出席全会，但临时加开专列将严重挤压五大湖煤炭与南方粮食干线运力。调度局请示优先放行哪一路。',
        options: [
          { id: 'A', label: '全线绿灯优先放行四大共和国代表专列赴首都', hint: '地方票仓 +10、合法性 +6、五大湖铁路 +8', fx: { legality: 6, bloc: ['地方工业诸侯', 10], province: ['五大湖共和国', 8] } },
          { id: 'B', label: '优先保证全国煤粮货运，稳住工潮与首都供应', hint: '瓦尔登工潮 −10、兰伯特/克劳斯态度 +8、紧张度 −4', fx: { tension: -4, foreign: ['瓦尔登工潮', -10], att: { '兰伯特': 8, '克劳斯': 8 } } },
          { id: 'C', label: '卡住车皮配额，向华盛顿各派系待价而沽换取筹码', hint: '政资 +9，但合法性 −3、格雷戈里/霍恩态度 −6', fx: { capital: 9, legality: -3, att: { '格雷戈里': -6, '霍恩': -6 } } }
        ]
      }
    ],
    // 通用全国/外部突发急件
    external: [
      {
        id: 'ext_bering', cond: g => (g.sd.境外态势?.罗斯拉维亚战备 || 0) >= 38,
        category: '境外急电', stamp: '特急 · 边疆',
        sender: '外交部与边疆作战联合值班室', code: 'EXT-1974-B1',
        title: '白令海峡防区急电：罗斯拉维亚舰队越线巡航',
        body: '据白令海前哨站加密急报，罗斯拉维亚太平洋舰队两艘巡洋舰趁我联邦国丧之际逼近海上中线，试探华盛顿是否因最高主席猝逝而指挥瘫痪。前线请示中枢即刻定调。',
        options: [
          { id: 'A', label: '强硬示威：批准边防部队提升战备并派航空兵前出驱离', hint: '军方票仓 +8、霍恩/克劳斯态度 +8，但战备 +6、紧张度 +5', fx: { tension: 5, foreign: ['罗斯拉维亚战备', 6], bloc: ['军方代表团', 8], att: { '霍恩': 8, '克劳斯': 8 } } },
          { id: 'B', label: '暗线降温：启用秘密外交信道通报克制，避免擦枪走火', hint: '白令海战备 −16、紧张度 −5，但可能被鹰派指责软弱（霍恩态度 −8、通敌留痕 +5）', fx: { tension: -5, foreign: ['罗斯拉维亚战备', -16], foreign2: ['通敌留痕', 5], att: { '霍恩': -8, '兰伯特': 6 } } },
          { id: 'C', label: '批转军委限期处置，自己专心主持华盛顿政治大局', hint: '省心稳妥：合法性 +3、白令海战备 −8，但克劳斯/霍恩借机涨威信 +5', fx: { legality: 3, foreign: ['罗斯拉维亚战备', -8], prestige: { '克劳斯': 5, '霍恩': 5 } } }
        ]
      },
      {
        id: 'ext_walden', cond: g => (g.sd.境外态势?.瓦尔登工潮 || 0) >= 38,
        category: '全国急报', stamp: '特急 · 工运',
        sender: '中央总工会与瓦尔登工业区党委', code: 'EXT-1974-W2',
        title: '瓦尔登造船厂三万工人罢工蔓延急报',
        body: '瓦尔登造船厂因加班配给被克扣爆发大规模静坐罢工，周边港口与机修厂已出现声援迹象，境外短波正借机煽动。地方请示华盛顿是派钱安抚还是派兵清场。',
        options: [
          { id: 'A', label: '紧急调粮补发津贴，公开查处克扣配给的基层官僚', hint: '瓦尔登工潮 −18、合法性 +6、莫罗/斯通态度 +7，耗 5 政资', fx: { legality: 6, capital: -5, foreign: ['瓦尔登工潮', -18], att: { '莫罗': 7, '斯通': 7 } } },
          { id: 'B', label: '授权保卫部与当地警备队连夜清场，严禁串联扩散', hint: '瓦尔登工潮 −14、凯恩态度 +8，但合法性 −6、紧张度 +7、莫罗态度 −10', fx: { legality: -6, tension: 7, foreign: ['瓦尔登工潮', -14], att: { '凯恩': 8, '莫罗': -10 } } },
          { id: 'C', label: '将急件批转政务院与宣传部联合善后，自己抽身观望', hint: '保住自身资源：政资 +3，工潮 −6，但兰伯特/莫罗各涨威信 +4', fx: { capital: 3, foreign: ['瓦尔登工潮', -6], prestige: { '兰伯特': 4, '莫罗': 4 } } }
        ]
      },
      {
        id: 'ext_finance', cond: g => (g.sd.境外态势?.西欧金融渗透 || 0) >= 38,
        category: '外情密电', stamp: '绝密 · 金融',
        sender: '联邦央行与外贸监管局', code: 'EXT-1974-F3',
        title: '西欧财团暗市抛售与外汇结算异常密电',
        body: '国丧消息传出后，西欧多家商业银行突然收紧对我方信用证，黑市汇价一夜暴跌，新奥尔良口岸数批紧缺机床面临违约扣押。央行请示应对方针。',
        options: [
          { id: 'A', label: '全面封锁黑市外汇并严查涉外掮客，强硬稳住币值', hint: '西欧金融渗透 −16、合法性 +5、格雷戈里/凯恩态度 +7，耗 4 政资', fx: { legality: 5, capital: -4, foreign: ['西欧金融渗透', -16], att: { '格雷戈里': 7, '凯恩': 7 } } },
          { id: 'B', label: '授权政务院与西欧银行团紧急谈判续约，保住设备进口', hint: '政资 +8、政务院票仓 +6、兰伯特态度 +9，但西欧渗透 +6、通敌留痕 +5', fx: { capital: 8, foreign: ['西欧金融渗透', 6], foreign2: ['通敌留痕', 5], bloc: ['政务院官僚团', 6], att: { '兰伯特': 9 } } },
          { id: 'C', label: '动用部分黄金储备平稳接盘，低调化解金融风波', hint: '西欧渗透 −10、紧张度 −4、合法性 +3，耗 6 政资', fx: { legality: 3, capital: -6, tension: -4, foreign: ['西欧金融渗透', -10] } }
        ]
      },
      {
        id: 'ext_rail', cond: g => (g.provinces || []).some(p => (p.rail ?? 70) < 58 || (p.labor ?? 60) < 52),
        category: '地方急报', stamp: '加急 · 铁路',
        sender: '四大加盟共和国联合铁道调度中心', code: 'EXT-1974-R4',
        title: '地方工业区干线货运积压与铁路梗阻告急',
        body: '北部与中部两条核心工业铁路因恶劣天气与地方截留车皮出现大面积积压，若四十八小时内无法疏通，不仅钢煤断供，地方全会代表团也将延误抵达华盛顿。',
        options: [
          { id: 'A', label: '特批铁路抢修专款并让利地方留成，立刻疏通干线', hint: '地方铁路与倾向大幅回升 +12、斯通态度 +9、紧张度 −4，耗 5 政资', fx: { capital: -5, tension: -4, provinceAll: 10, att: { '斯通': 9 } } },
          { id: 'B', label: '以中枢铁道军管令强行征调地方车皮，立保华盛顿供应', hint: '合法性 +4、军方票仓 +5，但地方倾向 −8、斯通态度 −10、紧张度 +5', fx: { legality: 4, tension: 5, bloc: ['军方代表团', 5], provinceAll: -8, att: { '斯通': -10 } } },
          { id: 'C', label: '责成四大共和国第一书记自行统筹，中枢仅发通令督办', hint: '零耗费：政资 +3，但地方代表团略有怨言（地方倾向 −4、斯通威信 +5）', fx: { capital: 3, provinceAll: -4, prestige: { '斯通': 5 } } }
        ]
      }
    ]
  }

  /**
   * 构造 10 大一次性冷战历史名场面与体制内危机（每局至多各触发 1 次，带真实甩锅靶子与两难抉择）
   */
  function buildMilestoneCrisisCandidates(g, names) {
    const s = g.sd, w = s.世界状态, m = s.主席团成员 || {}, ext = s.境外态势 || {}
    const day = Number(w.天数 || 1)
    const tension = Number(w.局势紧张度 || 0)
    const activeRivals = Object.entries(m).filter(([, a]) => a && a.状态 === '在任')
    const pickActiveBySurnames = (surnames) => {
      for (const sn of surnames) {
        const hit = findSeatBySurname(m, [sn])
        if (hit && m[hit]?.状态 === '在任') return hit
      }
      return ''
    }
    const topHostile = activeRivals
      .filter(([n]) => !g.pacts?.[n])
      .sort((a, b) => ((b[1].阴谋进度 || 0) - (b[1].对玩家态度 || 0)) - ((a[1].阴谋进度 || 0) - (a[1].对玩家态度 || 0)))[0]?.[0] || activeRivals[0]?.[0] || ''
    const topHostileShort = topHostile ? topHostile.split('·').at(-1) : '反对派'
    const kaneName = pickActiveBySurnames(['凯恩'])
    const gregName = pickActiveBySurnames(['格雷戈里'])
    const lambName = pickActiveBySurnames(['兰伯特'])
    const stoneName = pickActiveBySurnames(['斯通'])
    const klausName = pickActiveBySurnames(['克劳斯', '霍恩'])
    const scapegoatSecurity = kaneName || gregName || topHostile
    const scapegoatSecShort = scapegoatSecurity ? scapegoatSecurity.split('·').at(-1) : '保卫口'
    const scapegoatBureaucrat = lambName || gregName || topHostile
    const scapegoatBurShort = scapegoatBureaucrat ? scapegoatBureaucrat.split('·').at(-1) : '官僚系'

    const recruitedKeys = Object.keys(g.recruitedPawns || {}).filter(k => g.recruitedPawns[k]?.active)
    const targetPawn = recruitedKeys.find(k => GREEDY_PAWNS.includes(k)) || recruitedKeys[0] || ''
    const targetPawnShort = targetPawn ? targetPawn.split('·').at(-1) : ''

    const redBoxUnopened = !g.redBox || g.redBox.status === 'sealed'
    const we = ensureWhiteEagle(g)
    const isPlayerLambert = g.i === 3 || String(s.主角?.姓名 || '').includes('兰伯特')
    const roslaviaAlert = Number(ext.罗斯拉维亚战备 || 0)
    const list = []

    // 0. 兰伯特专属隐藏线突发事件：内乱紧张度 >= 55 且 罗斯拉维亚战备 >= 50 时爆出「白鹰乔装干涉军」
    if (isPlayerLambert && we && !we.unlocked && tension >= 55 && roslaviaAlert >= 50) {
      list.push({
        id: 'ms_white_eagle_lambert',
        priority: 98,
        category: '绝密涉外密电 · 隐藏线爆发',
        stamp: '绝密·仅呈兰伯特',
        sender: '新奥尔良港外贸驻点 · 白鹰秘密联络官',
        code: 'WHT-EAG-1974',
        title: '突发密电：罗斯拉维亚「白鹰」三百八十人乔装分队抵近华盛顿外环',
        body: '趁华盛顿局势骤然紧绷、白令海戒备同步攀升之际，罗斯拉维亚对外情报局（「白鹰局」）通过新奥尔良设备货轮与西欧技术顾问掩护，将约 380 名退役空降兵与特种行动人员化整为零潜入华盛顿南郊安全屋。联络官密函直呈政务院兰伯特：只要你下令放行接应，「白鹰乔装行动队」即可立刻协助你发动首都军推、补足文官武力短板；但一旦风声走漏，通敌铁证足以引爆中枢公审。',
        options: [
          {
            id: 'A',
            label: '【隐藏线】秘密放行接应「白鹰乔装行动队（约380人）」并纳入首都军推编成',
            hint: '军警控制 +22、军推攻力永久 +4、双规支援 +16，但耗 12 秘密资金、通敌留痕骤增 +36 且每次动用军推留痕再 +10！',
            fx: {
              funds: -12,
              security: 22,
              foreign: ['通敌留痕', 36],
              foreign2: ['罗斯拉维亚战备', 8],
              whiteEagle: { mode: 'deploy_player', headcount: 380 }
            }
          },
          {
            id: 'B',
            label: '仅以保密费名义榨取对方携带的外贸黄金后驱离，不准任何外籍人员入城',
            hint: '稳赚秘密资金 +14、合法性 +4、政资 +5，仅留轻微通敌痕迹 +10 并缓和罗斯战备 −8',
            fx: {
              funds: 14,
              legality: 4,
              capital: 5,
              foreign: ['通敌留痕', 10],
              foreign2: ['罗斯拉维亚战备', -8],
              whiteEagle: { mode: 'decline' }
            }
          },
          {
            id: 'C',
            label: '大义灭亲！立刻将密函原件移交军委与保卫部联合封锁搜捕',
            hint: '赢得克劳斯/霍恩/凯恩高度好感 +10、合法性 +10、罗斯战备 −14，并获涉外反谍立功卷宗',
            fx: {
              legality: 10,
              foreign: ['罗斯拉维亚战备', -14],
              att: { '克劳斯': 10, '霍恩': 10, '凯恩': 10 },
              whiteEagle: { mode: 'expose' }
            }
          }
        ]
      })
    }

    // 1. 第 2 天｜一号官邸遗嘱/药瓶与抢救时间表外泄风波
    if (day >= 2 && day <= 4) {
      list.push({
        id: 'ms_day2_medical_leak',
        priority: day === 2 ? 96 : 70,
        category: '一号官邸密报',
        stamp: '绝密·亲启',
        sender: '中央保健局暨机要收发处',
        code: 'MED-1974-02',
        title: '一号官邸 03:17 抢救时间表影印件外泄风波',
        body: '清晨换班时，有人在联邦大厦走廊发现了维尔纳临终抢救记录的模糊复写件，上面赫然标着医疗车被二楼门禁延误 19 分钟的批注。中枢暗流瞬间沸腾，各席位正紧盯你是借此掀开死因调查，还是立刻压下风波。',
        options: [
          {
            id: 'A',
            label: '当即要求设立“医疗审查专案组”，将延误抢救的矛头直指 ' + scapegoatSecShort,
            hint: scapegoatSecShort + '威信与阴谋受重挫，直接获已核验立案卷宗（解锁合法双规依据），紧张度上升',
            fx: {
              legality: 6, tension: 8,
              prestige: scapegoatSecShort ? { [scapegoatSecShort]: -10 } : undefined,
              scheme: scapegoatSecShort ? { [scapegoatSecShort]: -12 } : undefined,
              att: scapegoatSecShort ? { [scapegoatSecShort]: -14 } : undefined,
              grantDossier: scapegoatSecurity ? {
                title: '03:17 医疗延误立案专函',
                target: scapegoatSecurity,
                summary: '由保健局影印件核实：一号官邸封锁期间急救车被强行滞留 19 分钟，' + scapegoatSecurity + '负有直接督办与封锁责任。',
                source: '医疗审查专案组初核',
                chain: '维尔纳死亡延误疑云',
                cred: 90
              } : undefined
            }
          },
          {
            id: 'B',
            label: '动用机要与宣传口径统一定调“正常心源性猝逝”，严令封存复写件',
            hint: '迅速为华盛顿降温（紧张度大幅下降、合法性小涨），但放过一次借机问责对手的窗口',
            fx: { legality: 5, capital: 4, tension: -8 }
          },
          {
            id: 'C',
            label: '暗中截留全部原始复写件，私下递话给涉事核心换取经费与票仓妥协',
            hint: '大赚秘密资金与政治资本，但局势微升且易引人猜忌',
            fx: { funds: 10, capital: 8, tension: 4, legality: -3 }
          }
        ]
      })
    }

    // 2. 第 2–4 天｜《真理灯塔报》排字房重大政治错版事故
    if (day >= 2 && day <= 5) {
      list.push({
        id: 'ms_press_misprint',
        priority: 76,
        category: '意识形态特急',
        stamp: '特急·政治事故',
        sender: '《真理灯塔报》排字房值班总编',
        code: 'PROP-1974-07',
        title: '《真理灯塔报》头版悼词排字房“重大政治错版事故”',
        body: '今日加印的十万份国丧号外惊现严重政治排错：本应置顶的“集体领导原则”段落被莫名抽换，且主席团排名顺序颠倒。印厂已紧急停机，但已有数千份流出华盛顿街头，反对派随时可能借题发难。',
        options: [
          {
            id: 'A',
            label: '抢先反咬此案系 ' + topHostileShort + ' 派系暗中干预口径，要求追查排字指令来源',
            hint: '重创' + topHostileShort + '威信并赚取政治资本，但双方彻底交恶、紧张度抬头',
            fx: {
              capital: 10, tension: 6,
              prestige: topHostileShort ? { [topHostileShort]: -9 } : undefined,
              att: topHostileShort ? { [topHostileShort]: -12 } : undefined
            }
          },
          {
            id: 'B',
            label: '连夜动用秘密经费秘密回收错版，并保下老排字工免遭整肃',
            hint: '消耗 6 秘密资金，大幅稳住工人与宣传阵线、降温局势',
            fx: { funds: -6, tension: -6, legality: 4, bloc: ['工人与工会代表', 10] }
          },
          {
            id: 'C',
            label: '顺水推舟借错版宣示“反对个人专断、回归集体接班”，稳住法理高地',
            hint: '大幅提升合法性与党务系好感，紧张度略升',
            fx: { legality: 9, tension: 4, bloc: ['中央党务系统', 8] }
          }
        ]
      })
    }

    // 3. 第 3–5 天｜华盛顿特供商店围堵与“黑市洋货特权丑闻”
    if (day >= 3 && day <= 6) {
      list.push({
        id: 'ms_special_supply_scandal',
        priority: 82,
        category: '首都民生急电',
        stamp: '特急·舆情预警',
        sender: '华盛顿特区商业与治安联席室',
        code: 'CIV-1974-19',
        title: '华盛顿特供商店后门遭市民围堵与“黑市洋货丑闻”',
        body: '国营副食店前市民凌晨四点仍买不到黄油和面包，却当众撞见高级干部黑色专车从特供商店后门装走整箱进口香烟与罐头。愤怒的十月重工工人已围住街口，罗斯拉维亚短波电台同步插播嘲讽。',
        options: [
          {
            id: 'A',
            label: '高调公开特供领用清单、顺势打“反官僚特权”民粹牌敲打 ' + scapegoatBurShort,
            hint: '合法性、工人与四大省倾向大涨，重挫' + scapegoatBurShort + '威信，但得罪政务院官僚团',
            fx: {
              legality: 10, provinceAll: 6,
              bloc: ['工人与工会代表', 10],
              bloc2: ['政务院官僚团', -9],
              prestige: scapegoatBurShort ? { [scapegoatBurShort]: -8 } : undefined,
              att: scapegoatBurShort ? { [scapegoatBurShort]: -10 } : undefined
            }
          },
          {
            id: 'B',
            label: '火速开仓向首都平价店投放战备肉糖，花钱消灾安抚民众',
            hint: '消耗政治资本与秘密资金各 6 点，大幅平息紧张度并拉高工人支持',
            fx: { capital: -6, funds: -6, tension: -10, bloc: ['工人与工会代表', 7] }
          },
          {
            id: 'C',
            label: '令巡警迅速清场并封锁涉事商店账册，力保高级干部体面',
            hint: '讨好政务院官僚团并增军警威慑，但合法性与工人情绪受损',
            fx: { security: 5, legality: -6, tension: 8, bloc: ['政务院官僚团', 9], bloc2: ['工人与工会代表', -6] }
          }
        ]
      })
    }

    // 4. 第 4 天｜红星广场 / 圆柱大厅瞻仰人潮踩踏惨剧（1953 莫斯科葬礼原型）
    if (day >= 4 && day <= 6) {
      list.push({
        id: 'ms_day4_funeral_stampede',
        priority: day === 4 ? 98 : 84,
        category: '国葬突发惨案',
        stamp: '绝密·最高特急',
        sender: '国葬治丧委员会现场指挥部',
        code: 'FUN-1974-04',
        title: '红星广场圆柱大厅瞻仰人潮突发严重踩踏惨剧',
        body: '数十万悼念群众涌向圆柱大厅，因广场北侧军车设卡收窄通道导致严重挤压踩踏，现场伤亡惨重、哀嚎一片。此刻全华盛顿都在看最高中枢由谁出面担责——这是一场随时能把政敌送上问责席的风暴。',
        options: [
          {
            id: 'A',
            label: '当场定性为安保与治丧调度渎职，将责任铁案扣向 ' + scapegoatSecShort,
            hint: scapegoatSecShort + '威信暴跌 −12、阴谋 −12，同时生成已核验问责卷宗可直接用于合法双规',
            fx: {
              legality: 6, tension: 6,
              prestige: scapegoatSecShort ? { [scapegoatSecShort]: -12 } : undefined,
              scheme: scapegoatSecShort ? { [scapegoatSecShort]: -12 } : undefined,
              att: scapegoatSecShort ? { [scapegoatSecShort]: -16 } : undefined,
              grantDossier: scapegoatSecurity ? {
                title: '红星广场国葬安全渎职调查报告',
                target: scapegoatSecurity,
                summary: '治丧指挥部核查证实：北侧警备封路指令失当酿成重大踩踏惨剧，' + scapegoatSecurity + '难辞其咎。',
                source: '治丧委员会事故核查组',
                chain: '权力越界与密谋链',
                cred: 92
              } : undefined
            }
          },
          {
            id: 'B',
            label: '亲赴现场撤除多余路障、公开致哀并调用急救力量安抚市民',
            hint: '消耗 6 政治资本，赢得极高合法性、地方民心并显著缓和首都紧张局势',
            fx: { legality: 12, capital: -6, tension: -9, provinceAll: 5 }
          },
          {
            id: 'C',
            label: '严密封锁伤亡数字，对外宣称“境外白鹰局破坏分子制造恐慌”',
            hint: '强化军警控制并转移内部矛盾，但推高局势紧张度与白令海戒备',
            fx: { security: 8, tension: 8, foreign: ['罗斯拉维亚战备', 6], legality: -4 }
          }
        ]
      })
    }

    // 5. 第 3–6 天｜切尔诺贝利前夜式·五大湖重化/矿井毒雾泄漏瞒报危机（带暗雷机制）
    if (day >= 3 && day <= 6) {
      list.push({
        id: 'ms_chemical_coverup',
        priority: 86,
        category: '绝密灾害密电',
        stamp: '绝密·限本人阅',
        sender: '五大湖共和国重工业安全督察组',
        code: 'HAZ-1974-11',
        title: '匹兹堡近郊重化厂毒雾泄漏：地方急电请求“国丧期间全面瞒报”',
        body: '五大湖重化工联合体夜间储罐爆裂，有毒氯气顺风飘过两座工人宿舍区。地方党委急电华盛顿恳求：“国葬当前绝不可外泄，请中央下封口令！”——瞒报能保住眼下体面，但一旦日后曝光将成致命死穴。',
        options: [
          {
            id: 'A',
            label: '铁面派中央巡视组公开追责撤职，顺势敲打五大湖工业系 ' + (stoneName ? '斯通' : topHostileShort),
            hint: '合法性与工人支持暴涨、五大湖进入 18h 稳控恢复期，但紧张度上升且激怒地方官僚',
            fx: {
              legality: 10, tension: 7,
              bloc: ['工人与工会代表', 10],
              prestige: stoneName ? { '斯通': -10 } : (topHostileShort ? { [topHostileShort]: -8 } : undefined),
              att: stoneName ? { '斯通': -12 } : undefined,
              stabilizeProvince: { name: '五大湖共和国', delta: 14, ticks: 3 }
            }
          },
          {
            id: 'B',
            label: '下达绝密封口令死压消息，对外称“常规防空烟幕演练”力保国葬体面',
            hint: '立竿见影降温（紧张度 −8）且获地方工业派感激，但会埋下一颗随时可能被对手挖出的瞒报暗雷！',
            fx: {
              tension: -8, capital: 5,
              att: stoneName ? { '斯通': 12 } : undefined,
              plantCoverupBomb: {
                id: 'bomb_pittsburgh_chem',
                title: '匹兹堡重化厂毒雾泄漏瞒报黑幕',
                summary: '你曾亲批绝密封口令掩盖匹兹堡毒雾泄漏事故，若被高敌意政敌截获将引发合法性重创。'
              }
            }
          },
          {
            id: 'C',
            label: '暗中拨付 10 秘密资金购入特效药并派医疗专列秘密救治疏散',
            hint: '花钱买稳：不留瞒报暗雷，五大湖三项指标大涨并进入稳控保护期',
            fx: {
              funds: -10, legality: 5, tension: -4,
              stabilizeProvince: { name: '五大湖共和国', delta: 16, ticks: 3 }
            }
          }
        ]
      })
    }

    // 6. 第 4–5 天｜外国吊唁团驻地·科研专家/高干子弟企图叛逃西欧
    if (day >= 4 && day <= 6) {
      list.push({
        id: 'ms_diplomat_defection',
        priority: 85,
        category: '外事安全急报',
        stamp: '绝密·外事特急',
        sender: '外交部礼宾司暨反谍外勤处',
        code: 'DIP-1974-09',
        title: '西欧吊唁团驻地突发叛逃风波：核心导弹材料专家翻墙求庇护',
        body: '趁外国吊唁团抵京出席国葬仪轨，一名掌握关键合金配方的国防所高干专家带着加密笔记本闯入西欧保守列强代表团下榻宾馆请求政治庇护。外勤已封锁路口，但强闯将引发重大外交危机。',
        options: [
          {
            id: 'A',
            label: '强令内卫包围宾馆施压交人，并借机追责 ' + scapegoatSecShort + ' 反谍失职',
            hint: '增军警威慑并重挫' + scapegoatSecShort + '威信，但西欧金融渗透与首都紧张度飙升',
            fx: {
              security: 7, tension: 8, foreign: ['西欧金融渗透', 10],
              prestige: scapegoatSecShort ? { [scapegoatSecShort]: -10 } : undefined,
              att: scapegoatSecShort ? { [scapegoatSecShort]: -10 } : undefined
            }
          },
          {
            id: 'B',
            label: '派密使与西欧特使私下交易：默许放行家眷换取对方交回笔记并批复外汇额度',
            hint: '秘密资金大涨 +12 且压低西欧渗透 −10，但会留下通敌留痕 +12',
            fx: { funds: 12, foreign: ['西欧金融渗透', -10], foreign2: ['通敌留痕', 12] }
          },
          {
            id: 'C',
            label: '在主席团与吊唁团间发出严正外交照会，依法定引渡程序体面封堵',
            hint: '稳健提升合法性与政治资本，局势小幅上升',
            fx: { legality: 8, capital: 6, tension: 4 }
          }
        ]
      })
    }

    // 7. 第 5 天｜南岭农工共和国突发政变求援急电
    if (day >= 5 && day <= 7) {
      list.push({
        id: 'ms_day5_southridge_coup',
        priority: day === 5 ? 95 : 80,
        category: '盟国军情急电',
        stamp: '绝密·最高战备',
        sender: '总参谋部南方联络处',
        code: 'ALL-1974-05',
        title: '南岭农工共和国突发亲西欧军变，盟国总统火急求援',
        body: '趁华盛顿权力真空，新大陆南方缓冲盟国「南岭农工共和国」爆发右翼军官政变，机场与电台已被包围。当地亲联邦派急电请求立刻空运轻武器与秘密经费，否则南方航道侧翼将在 48 小时内易手。',
        options: [
          {
            id: 'A',
            label: '火速批复军援专机与 8 点秘密经费稳住南方盟友阵线',
            hint: '消耗秘密资金与少量军警资源，赢得军方代表团狂热支持、克劳斯/霍恩好感并压制白令海试探',
            fx: {
              funds: -8, security: -4,
              bloc: ['军方代表团', 12],
              foreign: ['罗斯拉维亚战备', -8],
              att: klausName ? { [klausName.split('·').at(-1)]: 10 } : undefined
            }
          },
          {
            id: 'B',
            label: '按兵不动、声明“国丧期间以首都权力交接为最高优先”，拒绝涉险',
            hint: '保住全部筹码并省出政治资本 +8，但军方代表团与合法性因“软弱丧权”受损',
            fx: { capital: 8, legality: -6, bloc: ['军方代表团', -8] }
          },
          {
            id: 'C',
            label: '宣布外交调停并趁乱接管南岭经拿骚自由港的灰色结算渠道',
            hint: '大赚秘密资金 +10、政治资本 +6，并顺手截断部分西欧渗透',
            fx: { funds: 10, capital: 6, foreign: ['西欧金融渗透', -6], tension: 3 }
          }
        ]
      })
    }

    // 8. 第 6 天｜红匣子核密码值班超期警报（仅当尚未启封红匣子）
    if (day >= 6 && redBoxUnopened) {
      list.push({
        id: 'ms_day6_redbox_timeout',
        priority: 97,
        category: '战略核控警报',
        stamp: '绝密·核威慑级',
        sender: '战略火箭军值班指挥所',
        code: 'NUC-1974-06',
        title: '「红匣子」核密码周期值班超期，战略火箭军来电核问指挥链',
        body: '自维尔纳逝世已过去整整五昼夜，最高核密码箱「红匣子」仍未完成法定三方核验启封。太平洋导弹井值班指挥官刚刚发来暗语电报询问“最高军委签发权限是否中断”，军中焦虑正在快速蔓延。',
        options: [
          {
            id: 'A',
            label: '以主席团联席名义强令火箭军延展旧密码 48 小时，全力拖至全会闭幕',
            hint: '暂避冒险启封，但军方代表团信任下滑、局势紧张度攀升',
            fx: { bloc: ['军方代表团', -8], tension: 8, capital: 4 }
          },
          {
            id: 'B',
            label: '公开向军委与全会承诺 24 小时内依程序完成红匣子核验并邀军方监证',
            hint: '大幅赢得合法性、军方代表团拥戴与克劳斯系好感',
            fx: { legality: 8, bloc: ['军方代表团', 10], att: klausName ? { [klausName.split('·').at(-1)]: 8 } : undefined }
          },
          {
            id: 'C',
            label: '暗中调拨 6 秘密资金疏通总参与值班军官，提前建立临时军警授权链',
            hint: '消耗 6 秘密资金，显著拉升军警控制 +10',
            fx: { funds: -6, security: 10, tension: 4 }
          }
        ]
      })
    }

    // 9. 第 3–6 天｜配给券信用挤兑与首都日用品抢购潮
    if (day >= 3 && (Number(ext.西欧金融渗透 || 0) >= 42 || tension >= 58)) {
      list.push({
        id: 'ms_ration_bank_run',
        priority: 81,
        category: '财政配给急报',
        stamp: '特急·经济稳控',
        sender: '联邦物资配给总局暨国营商业委',
        code: 'FIN-1974-14',
        title: '华盛顿突发配给券信用挤兑：食糖、煤油与食盐抢购潮蔓延',
        body: '受境外金融做空与中枢动荡流言冲击，华盛顿与卫星城镇爆发大规模抢购潮，民众疯狂抛出储蓄券囤积食盐、火柴与煤油，多处配给站货架三小时即被抢空。',
        options: [
          {
            id: 'A',
            label: '立即开闸投放国家战略储备粮糖，稳住首都与工业区民心',
            hint: '消耗 6 政治资本，显著压低紧张度 −10、提升合法性 +8 与工人支持',
            fx: { capital: -6, legality: 8, tension: -10, bloc: ['工人与工会代表', 8] }
          },
          {
            id: 'B',
            label: '宣布首都凭票限量戒严并铁腕查抄黑市倒爷仓库',
            hint: '大幅打击西欧金融渗透 −10、提升军警控制 +8，但紧张度上升且民众不满',
            fx: { security: 8, foreign: ['西欧金融渗透', -10], tension: 6, bloc: ['工人与工会代表', -6] }
          },
          {
            id: 'C',
            label: '动用 10 秘密资金经拿骚自由港紧急外采紧俏商品连夜补货',
            hint: '迅速平抑恐慌（紧张度 −8、合法性 +6），但产生通敌留痕 +8',
            fx: { funds: -10, legality: 6, tension: -8, foreign: ['通敌留痕', 8] }
          }
        ]
      })
    }

    // 10. 第 3–6 天｜已招募中枢棋子遭对手反渗透告警（动态指向真实已招募棋子！）
    if (day >= 3 && targetPawn) {
      list.push({
        id: 'ms_pawn_compromised',
        priority: 88,
        category: '暗线绝密告警',
        stamp: '绝密·反渗透预警',
        sender: '加密死信箱紧急来电',
        code: 'PAWN-1974-08',
        title: '暗线告警：己方棋子「' + targetPawn + '」疑遭 ' + topHostileShort + ' 反向盯梢',
        body: '你费心收编的中枢关键棋子「' + targetPawn + '」（' + (PAWN_SPECS[targetPawn]?.role || '核心暗线') + '）刚刚通过加密死信箱急报：' + topHostileShort + ' 的人已摸到其私下往来线索，随时可能反手抓捕审讯并顺藤摸瓜咬出你。',
        options: [
          {
            id: 'A',
            label: '立刻划拨 10 秘密资金帮 ' + targetPawnShort + ' 擦净账目、收买核查员保住暗线',
            hint: '消耗 10 秘密资金，完整保住该棋子的所有强力光环并赚取政治资本 +6',
            fx: {
              funds: -10, capital: 6,
              pawnOutcome: { name: targetPawn, mode: 'protect' }
            }
          },
          {
            id: 'B',
            label: '果断“断尾弃子”：抢先向主席团抛出其违规材料彻底撇清关系',
            hint: '失去「' + targetPawn + '」的棋子光环，但保住零污点并反赚合法性 +8、降温局势',
            fx: {
              legality: 8, tension: -4,
              pawnOutcome: { name: targetPawn, mode: 'sacrifice' }
            }
          },
          {
            id: 'C',
            label: '将计就计，命令 ' + targetPawnShort + ' 向 ' + topHostileShort + ' 递送假情报反设陷阱',
            hint: '高风险高回报（手腕/机密暗判）：成功可保人并重创' + topHostileShort + '阴谋 −18；失手则暗线暴露出局',
            fx: {
              pawnOutcome: { name: targetPawn, mode: 'counterintel', rival: topHostile }
            }
          }
        ]
      })
    }

    return list
  }

  /**
   * 优先检测并触发一条尚未在本局出现过的一次性冷战里程碑危机（以红头特急公文形式落案，0 AP 批示）
   */
  function maybeTriggerMilestoneCrisis(g, names, rand, tick = false) {
    const w = g.sd.世界状态
    if (g.end || g.pendingDispatch || g.pendingMotion) return null
    if (g.dispatchPeriod === w.治丧倒计时小时) return null
    g.firedMilestoneCrises ??= []
    const fired = new Set(g.firedMilestoneCrises)
    const cands = buildMilestoneCrisisCandidates(g, names)
      .filter(c => !fired.has(c.id))
      .sort((a, b) => (b.priority || 50) - (a.priority || 50))
    if (!cands.length) return null

    const top = cands[0]
    // 当日核心历史大事件（priority >= 90）只要满足条件立即优先上桌；其余体制丑闻在跨时段或 55% 概率触发
    if (top.priority < 90 && !tick && rand(100) >= 55) return null

    g.dispatchPeriod = w.治丧倒计时小时
    g.firedMilestoneCrises.push(top.id)
    const doc = {
      id: top.id,
      category: top.category,
      stamp: top.stamp,
      sender: top.sender,
      code: top.code,
      title: top.title,
      body: top.body,
      options: top.options.map(o => ({ id: o.id, label: o.label, hint: o.hint })),
      milestoneFxMap: Object.fromEntries(top.options.map(o => [o.id, o.fx])),
      isMilestone: true,
      isAi: false,
      day: w.天数,
      time: w.时刻,
      turn: g.turn
    }
    g.pendingDispatch = doc
    return doc
  }

  /**
   * 瞒报暗雷反噬检测：若玩家此前在重化泄漏等危机选择了「封口瞒报」，跨时段推进时可能被高敌意对手挖出引爆
   */
  function checkCoverupBombs(g, rand, receipts = []) {
    const bombs = g.coverupBombs
    if (!Array.isArray(bombs) || !bombs.length || g.end) return null
    const s = g.sd, w = s.世界状态, m = s.主席团成员 || {}, pr = s.主角.政治资源
    const hostile = Object.entries(m)
      .filter(([n, a]) => a && a.状态 === '在任' && !g.pacts?.[n] && ((a.对玩家态度 ?? 0) <= -15 || (a.阴谋进度 ?? 0) >= 45))
      .sort((a, b) => (b[1].阴谋进度 || 0) - (a[1].阴谋进度 || 0))[0]
    if (!hostile) return null
    const bomb = bombs.find(b => b && !b.exploded && ((g.turn || 0) - (b.plantedTurn || 0)) >= 2)
    if (!bomb) return null
    if (rand(100) >= 38) return null

    bomb.exploded = true
    const [rName] = hostile
    if (bomb.type === 'execution_leak') {
      const targetShort = String(bomb.target || '').split('·').at(-1)
      pr.合法性 = Math.max(0, (pr.合法性 || 0) - 26)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 20)
      if (g.executions?.[bomb.target]) g.executions[bomb.target].exposed = true
      for (const [n, a] of Object.entries(m)) {
        if (a && a.状态 === '在任' && !g.pacts?.[n]) {
          a.对玩家态度 = limit((a.对玩家态度 || 0) - 18)
          a.阴谋进度 = clamp0100((a.阴谋进度 || 0) + 15)
        }
      }
      receipts.push('【秘密处决真相穿帮！】' + rName + ' 找到了活口证人（' + (bomb.witness || '内部目击者') + '），当众捅破了《' + bomb.title + '》！' + targetShort + '并非自然身亡的消息引爆中枢：合法性 −26，紧张度 +20，未结盟委员态度 −18、阴谋 +15！')
      g.chronicle ??= []
      g.chronicle.push('第' + (w.天数 || 1) + '天 · ' + rName + '揭穿' + targetShort + '遭秘密处决真相，华盛顿舆论大哗')
      s.待处理事件 = '【秘密处决穿帮危机】' + rName + ' 亮出活口证言指证你暗中处决了 ' + targetShort + '，主席团与全会代表团哗然，必须立刻强力稳局或反制！'
      return bomb
    }
    pr.合法性 = Math.max(0, (pr.合法性 || 0) - 12)
    w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 10)
    if (s.地方与部门票仓?.['工人与工会代表']) {
      s.地方与部门票仓['工人与工会代表'].倾向 = limit(s.地方与部门票仓['工人与工会代表'].倾向 - 10)
    }
    receipts.push('【瞒报暗雷被引爆！】' + rName + ' 暗中挖出了你此前压下的《' + bomb.title + '》并向中枢捅破！合法性 −12，紧张度 +10，工人票仓 −10！')
    g.chronicle ??= []
    g.chronicle.push('第' + (w.天数 || 1) + '天 · ' + rName + '引爆瞒报黑幕《' + bomb.title + '》')
    if (!s.待处理事件) {
      s.待处理事件 = '【瞒报黑幕曝光】' + rName + ' 截获并当众捅破了《' + bomb.title + '》，主席团与工人代表一片哗然，必须立刻压下风波！'
    }
    return bomb
  }

  function shouldTriggerDispatch(g, rand, tick = false) {
    const w = g.sd.世界状态
    if (g.end || g.pendingDispatch || g.pendingMotion) return false
    if (g.dispatchPeriod === w.治丧倒计时小时) return false
    g.handledDispatches ??= []
    if (g.handledDispatches.length === 0 && g.turn >= 1) return true
    if (tick) return true
    const extHot = (g.sd.境外态势?.罗斯拉维亚战备 || 0) >= 38 || (g.sd.境外态势?.瓦尔登工潮 || 0) >= 38 || (g.sd.境外态势?.西欧金融渗透 || 0) >= 38 || (g.provinces || []).some(p => (p.rail ?? 70) < 58 || (p.labor ?? 60) < 52)
    return !!(extHot && rand(100) < 42)
  }

  function maybeGenerateDispatch(g, names, rand, tick = false) {
    const w = g.sd.世界状态
    if (!shouldTriggerDispatch(g, rand, tick)) return null
    g.handledDispatches ??= []
    const handled = new Set(g.handledDispatches)
    const roleDocs = (DISPATCH_LIBRARY['role_' + g.i] || []).filter(d => !handled.has(d.id))
    const extDocs = DISPATCH_LIBRARY.external.filter(d => !handled.has(d.id) && (!d.cond || d.cond(g)))

    let picked = null
    if (g.handledDispatches.length === 0 && g.turn >= 1 && roleDocs.length) {
      picked = roleDocs[0]
    } else if (tick || (extDocs.length && rand(100) < 42)) {
      const wantRole = roleDocs.length && (!extDocs.length || g.handledDispatches.length % 2 === 0)
      picked = wantRole ? roleDocs[0] : (extDocs[0] || roleDocs[0] || null)
    }
    if (!picked) return null

    g.dispatchPeriod = w.治丧倒计时小时
    const doc = {
      id: picked.id,
      category: picked.category,
      stamp: picked.stamp,
      sender: picked.sender,
      code: picked.code,
      title: picked.title,
      body: picked.body,
      options: picked.options.map(o => ({ id: o.id, label: o.label, hint: o.hint })),
      isAi: false,
      day: w.天数,
      time: w.时刻,
      turn: g.turn
    }
    g.pendingDispatch = doc
    return doc
  }

  function resolveDispatch(g, names, choiceId, customNote = '', customFx = null, customSummary = '') {
    const doc = g.pendingDispatch
    if (!doc) throw Error('当前案头没有待签批的公文')
    const s = g.sd, h = s.主角, w = s.世界状态, m = s.主席团成员, money = h.政治资源, blocs = s.地方与部门票仓 || {}, ext = s.境外态势 || {}
    const pool = [...(DISPATCH_LIBRARY['role_' + g.i] || []), ...DISPATCH_LIBRARY.external]
    const tpl = pool.find(d => d.id === doc.id)
    let chosenLabel = '', fx = null
    if (choiceId === 'custom') {
      const note = String(customNote || '').trim().slice(0, 200)
      if (!note) throw Error('请输入你的手写批示内容')
      chosenLabel = '亲笔批示：「' + note + '」'
      fx = customFx && typeof customFx === 'object' ? customFx : { legality: 4, capital: 2 }
    } else {
      const docOpt = (doc.options || []).find(o => o.id === choiceId) || (doc.options || [])[0]
      const tplOpt = tpl?.options?.find(o => o.id === choiceId) || tpl?.options?.[0]
      const opt = docOpt || tplOpt
      if (!opt) throw Error('批示选项无效')
      chosenLabel = opt.label
      // 里程碑冷战专题危机优先执行专属确定性机制（防 AI 覆写掉甩锅卷宗/弃子/暗雷效果）
      const msFx = doc.isMilestone && doc.milestoneFxMap ? doc.milestoneFxMap[opt.id] : null
      fx = msFx || ((customFx && typeof customFx === 'object') ? customFx : (tplOpt?.fx || { legality: 3, capital: 2 }))
    }

    const notes = []
    if (fx.legality) {
      money.合法性 = Math.max(0, Math.min(100, money.合法性 + fx.legality))
      notes.push('合法性 ' + (fx.legality > 0 ? '+' : '') + fx.legality)
    }
    if (fx.capital) {
      money.政治资本 = Math.max(0, Math.min(100, money.政治资本 + fx.capital))
      notes.push('政治资本 ' + (fx.capital > 0 ? '+' : '') + fx.capital)
    }
    if (fx.security && typeof money.军警控制 === 'number') {
      money.军警控制 = Math.max(0, Math.min(100, money.军警控制 + fx.security))
      notes.push('军警控制 ' + (fx.security > 0 ? '+' : '') + fx.security)
    }
    if (fx.funds && typeof money.秘密资金 === 'number') {
      money.秘密资金 = Math.max(0, Math.min(100, money.秘密资金 + fx.funds))
      notes.push('秘密资金 ' + (fx.funds > 0 ? '+' : '') + fx.funds)
    }
    if (fx.tension) {
      w.局势紧张度 = clamp0100(w.局势紧张度 + fx.tension)
      notes.push('紧张度 ' + (fx.tension > 0 ? '+' : '') + fx.tension)
    }
    for (const fEntry of [fx.foreign, fx.foreign2].filter(Array.isArray)) {
      const [fk, fv] = fEntry
      if (fk && Number.isFinite(fv)) {
        ext[fk] = clamp0100((ext[fk] || 0) + fv)
        notes.push(fk + ' ' + (fv > 0 ? '+' : '') + fv)
      }
    }
    for (const bEntry of [fx.bloc, fx.bloc2].filter(Array.isArray)) {
      const [bk, bv] = bEntry
      if (bk && blocs[bk] && Number.isFinite(bv)) {
        blocs[bk].倾向 = limit(blocs[bk].倾向 + bv)
        if (bk === local && Array.isArray(g.provinces)) {
          for (const pv of g.provinces) pv.score = limit(pv.score + bv)
        }
        notes.push(bk + '倾向 ' + (bv > 0 ? '+' : '') + bv)
      }
    }
    if (fx.stabilizeProvince && fx.stabilizeProvince.name && Array.isArray(g.provinces)) {
      const sp = fx.stabilizeProvince
      const pv = g.provinces.find(p => p.name === sp.name)
      if (pv) {
        const d = Number(sp.delta || 14)
        pv.industry = clamp0100(Math.max((pv.industry ?? 50) + d, 36))
        pv.labor = clamp0100(Math.max((pv.labor ?? 50) + d, 36))
        pv.rail = clamp0100(Math.max((pv.rail ?? 55) + d, 50))
        pv.score = limit((pv.score || 0) + Math.round(d * 0.6))
        markProvinceStabilized(pv, Number(sp.ticks || 3), '局势暂稳', '专列与厂矿调度恢复顺畅')
        notes.push(pv.name + '三项指标 +' + d + '（进入稳控保护期）')
      }
    }
    if (fx.grantDossier && fx.grantDossier.title && fx.grantDossier.target) {
      const gd = fx.grantDossier
      grantVerifiedDossier(g, gd.title, gd.target, gd.summary || '专题核查实证', gd.source || '中枢专案组', gd.chain || '权力越界与密谋链', 0, gd.cred || 90)
      notes.push('获已核验立案卷宗《' + gd.title + '》（可作合法双规实证）')
    }
    if (fx.plantCoverupBomb && fx.plantCoverupBomb.id) {
      g.coverupBombs ??= []
      if (!g.coverupBombs.some(b => b.id === fx.plantCoverupBomb.id)) {
        g.coverupBombs.push({ ...fx.plantCoverupBomb, plantedTurn: g.turn || 0, exploded: false })
        notes.push('已埋下瞒报暗雷《' + fx.plantCoverupBomb.title + '》')
      }
    }
    if (fx.pawnOutcome && fx.pawnOutcome.name) {
      const po = fx.pawnOutcome
      const pName = po.name
      if (po.mode === 'protect') {
        notes.push('成功保住中枢棋子「' + pName + '」（光环继续生效）')
      } else if (po.mode === 'sacrifice') {
        if (g.recruitedPawns?.[pName]) delete g.recruitedPawns[pName]
        if (h.密谋承诺?.[pName]) delete h.密谋承诺[pName]
        notes.push('已断尾弃子，解除「' + pName + '」暗线与光环')
      } else if (po.mode === 'counterintel') {
        const statScore = Math.max(Number(h.属性?.手腕 || 12), Number(h.属性?.机密 || 12))
        const counterOk = statScore >= 14 || (money.军警控制 || 0) >= 45
        const rName = po.rival
        if (counterOk) {
          if (rName && m[rName]?.状态 === '在任') {
            m[rName].阴谋进度 = Math.max(0, (m[rName].阴谋进度 || 0) - 18)
            m[rName].威信 = clamp0100((m[rName].威信 || 50) - 8)
            notes.push('反间计大成！保住「' + pName + '」并重创' + rName.split('·').at(-1) + '阴谋 −18、威信 −8')
          } else {
            money.政治资本 = Math.min(100, money.政治资本 + 8)
            notes.push('反间计成功，保住「' + pName + '」并获政治资本 +8')
          }
        } else {
          if (g.recruitedPawns?.[pName]) delete g.recruitedPawns[pName]
          if (h.密谋承诺?.[pName]) delete h.密谋承诺[pName]
          money.合法性 = Math.max(0, money.合法性 - 6)
          notes.push('反间计失手！「' + pName + '」身份暴露出局，合法性 −6')
        }
      }
    }
    if (fx.whiteEagle && fx.whiteEagle.mode) {
      const we = ensureWhiteEagle(g)
      we.unlocked = true
      we.day = w.天数 || 1
      we.turn = g.turn || 0
      if (fx.whiteEagle.mode === 'deploy_player') {
        we.active = true
        we.declined = false
        we.mode = 'player_secret'
        we.headcount = Number(fx.whiteEagle.headcount) || 380
        we.unitName = WHITE_EAGLE_UNIT
        s.战区 ??= {}
        s.战区['华盛顿南郊'] = s.战区['华盛顿南郊'] || undefined
        g.chronicle ??= []
        g.chronicle.push('第' + (w.天数 || 1) + '天 · 维多利亚·兰伯特秘密放行「' + WHITE_EAGLE_UNIT + '（约' + we.headcount + '人）」乔装潜入华盛顿')
        notes.push('已解锁隐藏军事单位【' + WHITE_EAGLE_UNIT + '（约' + we.headcount + '人）】：首都军推攻力 +4、双规执行 +16')
      } else if (fx.whiteEagle.mode === 'decline') {
        we.declined = true
        we.active = false
        we.mode = 'declined'
        notes.push('已榨取外贸黄金并驱离白鹰特使')
      } else if (fx.whiteEagle.mode === 'expose') {
        we.declined = true
        we.exposed = true
        we.active = false
        we.mode = 'exposed'
        notes.push('已将白鹰渗透密函移交中枢查办，彻底撇清涉外干系')
      }
    }
    if (Array.isArray(fx.province)) {
      const [pn, pvDelta] = fx.province
      const pv = (g.provinces || []).find(p => p.name === pn)
      if (pv && Number.isFinite(pvDelta)) {
        pv.score = limit(pv.score + pvDelta)
        pv.rail = clamp0100((pv.rail ?? 65) + pvDelta)
        pv.labor = clamp0100((pv.labor ?? 60) + Math.round(pvDelta * 0.7))
        notes.push(pn + '稳控 ' + (pvDelta > 0 ? '+' : '') + pvDelta)
      }
    }
    if (Number.isFinite(fx.provinceAll) && fx.provinceAll !== 0 && Array.isArray(g.provinces)) {
      for (const pv of g.provinces) {
        pv.score = limit(pv.score + fx.provinceAll)
        if (fx.provinceAll > 0) pv.rail = clamp0100((pv.rail ?? 65) + fx.provinceAll)
      }
      notes.push('四大共和国倾向 ' + (fx.provinceAll > 0 ? '+' : '') + fx.provinceAll)
    }
    if (fx.att && typeof fx.att === 'object') {
      for (const [sn, dv] of Object.entries(fx.att)) {
        const hit = findSeatBySurname(m, [sn])
        if (hit && m[hit]?.状态 === '在任' && Number.isFinite(dv)) {
          m[hit].对玩家态度 = limit(m[hit].对玩家态度 + dv)
          notes.push(hit.split('·').at(-1) + '态度 ' + (dv > 0 ? '+' : '') + dv)
        }
      }
    }
    if (fx.prestige && typeof fx.prestige === 'object') {
      for (const [sn, dv] of Object.entries(fx.prestige)) {
        const hit = findSeatBySurname(m, [sn])
        if (hit && m[hit]?.状态 === '在任' && Number.isFinite(dv)) {
          m[hit].威信 = clamp0100((m[hit].威信 || 50) + dv)
          notes.push(hit.split('·').at(-1) + '威信 ' + (dv > 0 ? '+' : '') + dv)
        }
      }
    }
    if (fx.scheme && typeof fx.scheme === 'object') {
      for (const [sn, dv] of Object.entries(fx.scheme)) {
        const hit = findSeatBySurname(m, [sn])
        if (hit && m[hit]?.状态 === '在任' && Number.isFinite(dv)) {
          m[hit].阴谋进度 = clamp0100((m[hit].阴谋进度 || 0) + dv)
          notes.push(hit.split('·').at(-1) + '阴谋 ' + (dv > 0 ? '+' : '') + dv)
        }
      }
    }
    if (Number.isFinite(fx.schemeAll) && fx.schemeAll !== 0) {
      for (const a of Object.values(m)) {
        if (a.状态 === '在任') a.阴谋进度 = clamp0100((a.阴谋进度 || 0) + fx.schemeAll)
      }
      notes.push('诸席暗动阴谋 ' + (fx.schemeAll > 0 ? '+' : '') + fx.schemeAll)
    }

    g.handledDispatches ??= []
    if (!g.handledDispatches.includes(doc.id)) g.handledDispatches.push(doc.id)
    const summaryText = String(customSummary || '').trim().slice(0, 140)
    const record = {
      id: doc.id, code: doc.code, category: doc.category, title: doc.title,
      choice: chosenLabel, summary: summaryText, effects: notes, isAi: !!doc.isAi, day: w.天数, time: w.时刻, turn: g.turn
    }
    g.dispatchArchive = [...(g.dispatchArchive || []), record].slice(-14)
    g.chronicle = [...(g.chronicle || []), '第' + w.天数 + '天 ' + w.时刻 + '｜签批公文《' + doc.title + '》｜' + chosenLabel.slice(0, 42) + (summaryText ? '｜' + summaryText.slice(0, 48) : '') + (notes.length ? '（' + notes.slice(0, 3).join('，') + '）' : '')].slice(-28)
    g.pendingDispatch = null
    sync(g)
    return { record, notes }
  }

  /**
   * 筛选本轮最适合主动致电玩家串联/求结盟/做密室交易的委员
   */
  function pickProactiveCaller(g, names, rand) {
    const s = g.sd, w = s.世界状态, m = s.主席团成员
    if (!m || g.end || g.turn < 2) return null
    if (g.proactivePrivatePeriod === w.治丧倒计时小时) return null
    const unreadKeys = Object.keys(g.unreadPrivate || {}).filter(k => g.unreadPrivate[k])
    if (unreadKeys.length >= 2) return null

    const highEnemy = Object.entries(m)
      .filter(([, a]) => a.状态 === '在任' && (a.阴谋进度 >= 60 || a.对玩家态度 <= -40))
      .sort((x, y) => y[1].阴谋进度 - x[1].阴谋进度)[0]?.[0] || ''
    const lastSes = (g.sessions || []).at(-1)
    const closeVote = !!(lastSes && lastSes.scope === '主席团' && Math.abs((lastSes.yes || 0) - (lastSes.no || 0)) <= 1 && ((g.turn || 0) - (lastSes.turn || 0)) <= 4)

    const cands = []
    for (const [n, a] of Object.entries(m)) {
      if (a.状态 !== '在任') continue
      if (g.unreadPrivate?.[n]) continue
      const lastCallTurn = g.proactiveCallHistory?.[n] || -99
      if ((g.turn || 0) - lastCallTurn < 6) continue
      const hasPact = !!g.pacts?.[n]
      const press = g.profiles?.[n]?.pressure || '核心政治条件'
      const opposedEnemy = highEnemy && (g.profiles?.[n]?.opposes || []).includes(highEnemy)
      const commonEnemy = highEnemy && highEnemy !== n && (opposedEnemy || a.对玩家态度 >= 5) ? highEnemy : ''

      // 1. 主动求结盟：未结盟且态度友好，或面对共同高危强敌愿意抱团
      if (!hasPact && (a.对玩家态度 >= 12 || (commonEnemy && a.对玩家态度 >= -8))) {
        const score = 88 + Math.min(20, Math.max(0, a.对玩家态度)) + (commonEnemy ? 16 : 0) + (closeVote ? 10 : 0)
        cands.push({
          who: n, offerType: 'pact', targetEnemy: commonEnemy,
          defaultTerms: press + (commonEnemy ? '，并联手压制' + commonEnemy.split('·').at(-1) + '一系' : '，在主席团关键表决中互为声援'),
          score
        })
        continue
      }
      // 2. 主动串联倒敌 / 筹备联名提案：已有同盟或高好感，瞄准共同威胁
      if (hasPact && (commonEnemy || closeVote) && !g.pendingMotion) {
        const score = 78 + (commonEnemy ? 15 : 0) + (closeVote ? 12 : 0)
        cands.push({
          who: n, offerType: 'coalition', targetEnemy: commonEnemy,
          defaultTerms: commonEnemy ? ('联手在主席团串联压制' + commonEnemy.split('·').at(-1)) : '协调下一轮主席团联名议程',
          score
        })
        continue
      }
      // 3. 现实主义密室交易：摇摆或冷对峙席位在高压局势下主动试探交换筹码
      if (!hasPact && a.对玩家态度 >= -28 && a.对玩家态度 < 12 && (w.局势紧张度 >= 50 || closeVote)) {
        const score = 72 + (closeVote ? 16 : 0) + (w.局势紧张度 >= 75 ? 10 : 0)
        cands.push({
          who: n, offerType: 'deal', targetEnemy: commonEnemy,
          defaultTerms: '围绕「' + press + '」达成私下默契，换取下一次主席团关键票',
          score
        })
      }
    }
    if (!cands.length) return null
    cands.sort((a, b) => b.score - a.score)
    const topPool = cands.slice(0, Math.min(2, cands.length))
    return topPool[rand(topPool.length)]
  }

  /**
   * 在红机私聊中当场签署正式同盟（0 AP，消耗 8 或 10 政资），直接写入 g.pacts 并生效
   */
  function acceptPrivatePact(g, who, termsText, checkFn) {
    const s = g.sd, h = s.主角, w = s.世界状态, m = s.主席团成员, pr = h.政治资源
    const a = m[who]
    checkFn(a && a.状态 === '在任', '对方当前不在任，无法缔结同盟')
    checkFn(!g.pacts?.[who], '你与 ' + who + ' 已经存在正式同盟')
    const cost = a.对玩家态度 < 0 ? 10 : 8
    checkFn((pr.政治资本 ?? 0) >= cost, '缔结正式同盟需要至少 ' + cost + ' 点政治资本（当前 ' + (pr.政治资本 ?? 0) + '）')
    const fragile = a.对玩家态度 < 0
    pr.政治资本 -= cost
    const cleanTerms = String(termsText || g.profiles?.[who]?.pressure || '在主席团与中央全会关键表决中互为声援').trim().slice(0, 180)
    const curAction = g.actionTurn ?? g.turn
    const duration = fragile ? 6 : 8
    g.pacts ??= {}
    if(g.career)g.career.allies.push(who)
    g.pacts[who] = {
      terms: cleanTerms,
      since: g.turn,
      expiresTurn: curAction + duration,
      fragile
    }
    const attBoost = fragile ? 14 : 16
    a.对玩家态度 = limit((a.对玩家态度 || 0) + attBoost)
    if (g.profiles?.[who]) {
      g.profiles[who].trust = limit((g.profiles[who].trust || 0) + 12)
      g.profiles[who].history = [...(g.profiles[who].history || []), '第' + g.turn + '轮 · 红机密谈正式缔结同盟（' + cleanTerms.slice(0, 26) + '）'].slice(-16)
    }
    g.contacts = [...(g.contacts || []), { name: who, text: '第' + g.turn + '轮 · 红机密谈达成' + (fragile ? '脆弱同盟' : '正式同盟') + '（' + cleanTerms.slice(0, 32) + '）' }].slice(-24)
    g.chronicle = [...(g.chronicle || []), '第' + w.天数 + '天 ' + w.时刻 + '｜红机立约｜与' + who + '秘密缔结' + (fragile ? '脆弱利益同盟' : '正式政治同盟') + '（' + cleanTerms.slice(0, 42) + '）'].slice(-28)
    sync(g)
    return { cost, fragile, terms: cleanTerms, attBoost, expiresTurn: curAction + duration }
  }

  /**
   * 内忧外患实质爆发检查器（全途径覆盖，彻底告别“阴谋/外患满 100% 却无事发生”）：
   * 1. 内忧：任意在任政敌阴谋进度达到 100% → 必爆专属政治突袭/武装逼宫/联合弹劾危机
   * 2. 外患：白令海战备 / 瓦尔登工潮 / 西欧金融渗透 达 85% 警戒或 100% 失控 → 连锁重创国内四省/票仓/资金，连续两时段失控触发隐藏崩盘结局
   * 3. 暗雷：通敌留痕 ≥ 60% 触发叛国弹劾风暴，达到 100% 直接触发里通外国公审败局
   */
  function checkCrisisEscalation(g, names, receipts = [], tick = false) {
    const s = g.sd, w = s.世界状态, h = s.主角, m = s.主席团成员, pr = h.政治资源, ext = s.境外态势 || {}
    if (g.end) return ''
    g.externalCollapse ??= { bering: 0, labor: 0, finance: 0 }
    g.crisisAlertPeriod ??= {}
    const curPeriod = w.治丧倒计时小时
    const provs = Array.isArray(g.provinces) ? g.provinces : []

    // 0. 通敌留痕：100% 铁证直接公审败局；≥ 60% 触发叛国弹劾危机
    const treason = Number(ext.通敌留痕 || 0)
    if (treason >= 100) {
      g.externalCollapseEnding = 'treason_trial'
      h.身份状态 = '遭叛国审查'
      receipts.push('【致命危机·里通外国】涉外通敌留痕已达 100%，加密往来原件被当众拍上红木桌，主席团即刻启动叛国公审清算！')
      return 'treason_trial'
    }
    if (treason >= 60 && g.crisisAlertPeriod.treason !== curPeriod && ((g.turn || 0) - (g.crisisAlertPeriod.treasonTurn || -99)) >= 6) {
      g.crisisAlertPeriod.treason = curPeriod
      g.crisisAlertPeriod.treasonTurn = g.turn || 0
      pr.合法性 = Math.max(0, (pr.合法性 || 0) - 18)
      for (const [n, a] of Object.entries(m)) {
        if (a.状态 === '在任' && !g.pacts?.[n]) a.对玩家态度 = limit((a.对玩家态度 || 0) - 10)
      }
      s.待处理事件 = '【通敌铁证曝光·叛国弹劾】你与境外势力的秘密往来留痕已飙至 ' + treason + '%，反对派正在主席团发起叛国弹劾审查，必须立刻反驳或压下！'
      receipts.push('【中枢震动·通敌弹劾】涉外留痕突破 60% 红线！合法性 −18，未结盟委员态度 −10，已触发强制应对危机！')
    }

    // 1. 内忧：先同步中局抢点状态，再判定玩家掀桌端老窝即时反扑、阴谋 100% 引爆与武装派劣势抢点
    syncMidgameGrabs(g, receipts, tick)
    const blitzGrabbed = checkPlayerBlitzCounter(g, receipts)
    const readyRival = Object.entries(m)
      .filter(([, a]) => a.状态 === '在任' && (a.阴谋进度 || 0) >= 100)
      .sort((x, y) => (y[1].威信 || 0) - (x[1].威信 || 0))[0]
    if (!blitzGrabbed && readyRival && (!s.待处理事件 || /的政治突袭/.test(s.待处理事件))) {
      const [rName] = readyRival
      const armed = isArmedSeat(rName)
      const grabbed = armed ? triggerArmedMidgameGrab(g, rName, receipts, 'plot_100') : null
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + (armed ? 8 : 6))
      if (!s.待处理事件 || /的政治突袭/.test(s.待处理事件)) {
        s.待处理事件 = armed
          ? '【阴谋引爆·警卫逼宫】' + rName + '阴谋已达 100%，正借外环警卫与机要封锁发动武装逼宫突袭，必须立刻处置！'
          : '【阴谋引爆·联合弹劾】' + rName + '阴谋已达 100%，已串联暗线向主席团抛出致命倒阁弹劾案，必须立刻处置！'
      }
      if (!grabbed) {
        receipts.push('【阴谋引爆·100%】' + rName + ' 蓄谋已久的' + (armed ? '武装逼宫突袭' : '中枢联合弹劾') + '正式爆发（紧张度 +' + (armed ? 8 : 6) + '），请立即进行 0 AP 应对危机！')
      }
    } else if (!readyRival) {
      const desperateRival = findDesperateArmedRival(g)
      if (desperateRival) {
        triggerArmedMidgameGrab(g, desperateRival, receipts, 'desperation')
      }
    }

    // 1.5 AI 兰伯特专属突发事件：当紧张度 >= 58 且 罗斯战备 >= 52 时，在任且未结盟的兰伯特可趁乱引入约380名白鹰乔装行动队突袭首都节点
    const we = ensureWhiteEagle(g)
    const isPlayerLambert = g.i === 3 || String(h.姓名 || '').includes('兰伯特')
    const lambName = findSeatBySurname(m, ['兰伯特'])
    const lamb = lambName ? m[lambName] : null
    if (!isPlayerLambert && lamb && lamb.状态 === '在任' && !g.pacts?.[lambName] && !g.restraints?.[lambName] && we && !we.unlocked) {
      const beringNow = Number(ext.罗斯拉维亚战备 || 0)
      const tensNow = Number(w.局势紧张度 || 0)
      if (tensNow >= 58 && beringNow >= 52) {
        we.unlocked = true
        we.active = true
        we.mode = 'ai_rival'
        we.headcount = 380
        we.day = w.天数 || 1
        we.turn = g.turn || 0
        s.战区 ??= {}
        const targetNode = ['电话总局', '广播塔', '联邦大厦'].find(n => !isPlayerWarOwner(s.战区[n]?.归属)) || '电话总局'
        we.node = targetNode
        const unitLabel = WHITE_EAGLE_UNIT + '（约380人）'
        s.战区[targetNode] = s.战区[targetNode] || { 单位: {} }
        s.战区[targetNode].归属 = unitLabel
        s.战区[targetNode].单位 ??= {}
        s.战区[targetNode].单位[unitLabel] = { 兵力: 100, 士气: 80, 断补: false, 主导: lambName }
        s.战区[targetNode].单位['守备部队'] = { 兵力: 100, 士气: 80, 断补: false, 主导: lambName }
        lamb.威信 = clamp0100((lamb.威信 || 50) + 10)
        lamb.阴谋进度 = clamp0100((lamb.阴谋进度 || 0) + 18)
        w.局势紧张度 = clamp0100(Math.max(w.局势紧张度 || 0, 66))
        ext.罗斯拉维亚战备 = clamp0100(beringNow + 8)
        g.midgameGrabs ??= {}
        g.midgameGrabs[lambName] = { turn: g.turn || 0, node: targetNode, unit: unitLabel, reason: 'white_eagle', cleared: false }
        g.locations ??= {}
        g.locations[lambName] = targetNode
        s.待处理事件 = '【突发危机·白鹰乔装干涉军入城】趁局势动荡与白令海施压，' + lambName + '竟通过新奥尔良外贸通道将约 380 名罗斯拉维亚「' + WHITE_EAGLE_UNIT + '」秘密放入华盛顿，强占【' + targetNode + '】！（现可直接用【首都军推】清剿或【调查政敌】抓现行）'
        receipts.push('【突发隐藏危机·外国干涉军入城！】因局势紧张度与罗斯拉维亚战备双双越线，毫无直属兵权的 ' + lambName + ' 暗中引入约 380 名乔装特种人员（「' + unitLabel + '」）突袭接管【' + targetNode + '】！对方威信 +10、阴谋 +18，现可立即调兵平叛清剿！')
        g.chronicle ??= []
        g.chronicle.push('第' + (w.天数 || 1) + '天 · 突发：' + lambName + '秘密引入「' + unitLabel + '」入城强占' + targetNode)
      }
    }

    // 2. 外患 1：罗斯拉维亚白令海战备（85% 一级核戒备 / 100% 实弹冲突 → 连续两时段失控触发战时军管败局）
    const bering = Number(ext.罗斯拉维亚战备 || 0)
    if (bering >= 100) {
      if (tick || g.crisisAlertPeriod.bering100 !== curPeriod) {
        g.crisisAlertPeriod.bering100 = curPeriod
        g.externalCollapse.bering = (g.externalCollapse.bering || 0) + 1
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 10)
        w.局势紧张度 = clamp0100(Math.max(95, (w.局势紧张度 || 0) + 10))
        for (const p of provs) {
          p.rail = clamp0100((p.rail ?? 70) - 12)
          p.industry = clamp0100((p.industry ?? 60) - 8)
          p.routeStatus = '战时军运优先，民用干线全面管制'
        }
        if (g.externalCollapse.bering >= 2) {
          g.externalCollapseEnding = 'bering_war'
          receipts.push('【外患彻底失控·白令海开火】白令海峡实弹冲突持续恶化且未能降温，军委被迫宣布全国战时军管！')
          return 'bering_war'
        }
        s.待处理事件 = '【外患失控·白令海实弹冲突】罗斯拉维亚舰机越线交火，太平洋拉响一级核戒备！若下一时段仍无法压下战备（当前 100%），军方将接管中枢实行战时军管！'
        receipts.push('【外患失控·白令海实弹冲突】战备达 100%！合法性 −10、紧张度直逼 95+、四省铁路受军运挤压 −12，请立刻处置降温（再拖 1 时段将触发战时军管败局）！')
      }
    } else {
      if (bering < 90) g.externalCollapse.bering = 0
      if (bering >= 85 && g.crisisAlertPeriod.bering85 !== curPeriod) {
        g.crisisAlertPeriod.bering85 = curPeriod
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 6)
        if (s.地方与部门票仓?.['军方代表团']) s.地方与部门票仓['军方代表团'].倾向 = limit(s.地方与部门票仓['军方代表团'].倾向 - 6)
        if (!s.待处理事件) {
          s.待处理事件 = '【白令海一级核戒备】罗斯拉维亚战备飙升至 ' + bering + '%，高空侦察机越线试探，军方强烈要求中枢立刻表态处置！'
        }
        receipts.push('【边疆警报·一级核戒备】罗斯拉维亚战备达 ' + bering + '%！紧张度 +6、军方代表团动摇 −6，若飙至 100% 将引发边境实弹冲突！')
      }
    }

    // 3. 外患 2：瓦尔登工潮（85% 跨海蔓延 / 100% 全联邦总罢工 → 连续两时段失控触发红星风暴败局）
    const labor = Number(ext.瓦尔登工潮 || 0)
    if (labor >= 100) {
      if (tick || g.crisisAlertPeriod.labor100 !== curPeriod) {
        g.crisisAlertPeriod.labor100 = curPeriod
        g.externalCollapse.labor = (g.externalCollapse.labor || 0) + 1
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 10)
        for (const p of provs) {
          p.labor = clamp0100((p.labor ?? 55) - 14)
          p.loyalty = clamp0100((p.loyalty ?? 45) - 10)
          p.rail = clamp0100((p.rail ?? 70) - 10)
          p.crisis = '全联邦跨区总罢工'
          p.routeStatus = '工人纠察队封锁枢纽，专列停运'
        }
        if (g.externalCollapse.labor >= 2) {
          g.externalCollapseEnding = 'labor_collapse'
          receipts.push('【外患彻底失控·全联邦总罢工】瓦尔登工潮引爆全国总罢工且持续瘫痪，华盛顿政权合法性彻底崩解！')
          return 'labor_collapse'
        }
        s.待处理事件 = '【外患失控·全联邦总罢工】瓦尔登工潮达 100%，本土钢厂与港口全面爆发声援大罢工！若下一时段仍无法安抚平息，联邦将陷入全面瘫痪！'
        receipts.push('【外患失控·全联邦总罢工】瓦尔登工潮达 100%！合法性 −10、四省工人/忠诚/铁路全面受创，请立刻安抚降温（再拖 1 时段将引发政权崩解）！')
      }
    } else {
      if (labor < 90) g.externalCollapse.labor = 0
      if (labor >= 85 && g.crisisAlertPeriod.labor85 !== curPeriod) {
        g.crisisAlertPeriod.labor85 = curPeriod
        for (const p of provs) {
          p.labor = clamp0100((p.labor ?? 55) - 8)
          p.industry = clamp0100((p.industry ?? 60) - 6)
        }
        if (!s.待处理事件) {
          s.待处理事件 = '【跨海工潮蔓延】瓦尔登工潮飙至 ' + labor + '%，五大湖与太平洋工厂爆发连锁怠工抗议，必须迅速稳控舆论与民生！'
        }
        receipts.push('【工运蔓延警报】瓦尔登工潮达 ' + labor + '%！本土四省工人情绪 −8、工业 −6，逼近全联邦总罢工临界线！')
      }
    }

    // 4. 外患 3：西欧金融渗透（85% 做空抽血 / 100% 主权违约与配给挤兑 → 连续两时段失控触发经济解体败局）
    const finance = Number(ext.西欧金融渗透 || 0)
    if (finance >= 100) {
      if (tick || g.crisisAlertPeriod.finance100 !== curPeriod) {
        g.crisisAlertPeriod.finance100 = curPeriod
        g.externalCollapse.finance = (g.externalCollapse.finance || 0) + 1
        pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 18)
        pr.政治资本 = Math.max(0, (pr.政治资本 || 0) - 10)
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 8)
        for (const p of provs) {
          p.loyalty = clamp0100((p.loyalty ?? 45) - 10)
          p.industry = clamp0100((p.industry ?? 60) - 8)
        }
        if (g.externalCollapse.finance >= 2) {
          g.externalCollapseEnding = 'finance_collapse'
          receipts.push('【外患彻底失控·配给体系崩盘】外汇挤兑与主权违约持续失控，联邦经济与财政权威全面解体！')
          return 'finance_collapse'
        }
        s.待处理事件 = '【外患失控·外汇违约与配给挤兑】西欧金融渗透达 100%，外债信贷全面冻结、各省爆发抢购挤兑！若下一时段无法堵漏稳控，配给体系将彻底崩盘！'
        receipts.push('【外患失控·外汇挤兑】西欧金融渗透达 100%！秘密资金 −18、政资 −10、合法性 −8、四省忠诚骤降，请立刻出手反制！')
      }
    } else {
      if (finance < 90) g.externalCollapse.finance = 0
      if (finance >= 85 && g.crisisAlertPeriod.finance85 !== curPeriod) {
        g.crisisAlertPeriod.finance85 = curPeriod
        pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 8)
        if (s.地方与部门票仓?.['政务院官僚团']) s.地方与部门票仓['政务院官僚团'].倾向 = limit(s.地方与部门票仓['政务院官僚团'].倾向 - 6)
        if (!s.待处理事件) {
          s.待处理事件 = '【外汇做空警报】西欧金融渗透达 ' + finance + '%，黑市汇率与配给粮价剧烈震荡，政务院告急！'
        }
        receipts.push('【金融做空警报】西欧金融渗透达 ' + finance + '%！秘密资金 −8、政务院票仓动摇 −6，逼近外汇挤兑临界线！')
      }
    }

    sync(g)
    return ''
  }

  /**
   * 玩家在 0 AP「应对危机」中处置内忧/外患后的实质降温与回弹结算
   */
  function resolveEscalatedCrisis(g, crisisText, ok, receipts = []) {
    const s = g.sd, w = s.世界状态, ext = s.境外态势 || {}, pr = s.主角.政治资源, provs = g.provinces || []
    const text = String(crisisText || '')
    g.externalCollapse ??= { bering: 0, labor: 0, finance: 0 }
    if (/白令海|罗斯拉维亚|核戒备/.test(text)) {
      const drop = ok ? 22 : 8
      ext.罗斯拉维亚战备 = clamp0100((ext.罗斯拉维亚战备 || 0) - drop)
      if (ok) {
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 6)
        g.externalCollapse.bering = 0
        receipts.push('【白令海降温】成功稳住边疆热线，罗斯拉维亚战备 −' + drop + '（当前 ' + ext.罗斯拉维亚战备 + '%），解除战时军管倒计时！')
      } else {
        receipts.push('【边疆对峙暂缓】虽未能彻底平息，但紧急克制令使战备微降 −' + drop + '（当前 ' + ext.罗斯拉维亚战备 + '%），仍需尽快进一步降温！')
      }
      return 'cold_sea_strait'
    }
    if (/瓦尔登|总罢工|工潮/.test(text)) {
      const drop = ok ? 22 : 8
      ext.瓦尔登工潮 = clamp0100((ext.瓦尔登工潮 || 0) - drop)
      if (ok) {
        g.externalCollapse.labor = 0
        for (const p of provs) p.labor = clamp0100((p.labor ?? 50) + 8)
        receipts.push('【工潮平息】紧急调粮与安抚奏效，瓦尔登工潮 −' + drop + '（当前 ' + ext.瓦尔登工潮 + '%），本土四省工人情绪 +8！')
      } else {
        receipts.push('【工潮暂压】强硬弹压仅令工潮缓降 −' + drop + '（当前 ' + ext.瓦尔登工潮 + '%），基层暗流未消！')
      }
      return 'october_works'
    }
    if (/西欧|外汇|金融|挤兑/.test(text)) {
      const drop = ok ? 22 : 8
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) - drop)
      if (ok) {
        g.externalCollapse.finance = 0
        pr.秘密资金 = clamp0100((pr.秘密资金 || 0) + 6)
        receipts.push('【金融封堵成功】切断境外做空通道，西欧金融渗透 −' + drop + '（当前 ' + ext.西欧金融渗透 + '%），追回秘密资金 +6！')
      } else {
        receipts.push('【外汇勉强止血】西欧金融渗透仅降 −' + drop + '（当前 ' + ext.西欧金融渗透 + '%），配给压力仍高！')
      }
      return 'federal_hall'
    }
    if (/通敌|叛国/.test(text)) {
      const drop = ok ? 24 : 10
      ext.通敌留痕 = clamp0100((ext.通敌留痕 || 0) - drop)
      receipts.push(ok
        ? '【反击叛国指控成功】你当场拆穿证链漏洞并销毁外泄渠道，通敌留痕 −' + drop + '（当前 ' + ext.通敌留痕 + '%）！'
        : '【涉外指控余波未平】你虽勉强压下当场弹劾，通敌留痕降至 ' + ext.通敌留痕 + '%，但公信力已遭重创！')
      return 'council_clash'
    }
    return /警卫逼宫|武装/.test(text) ? 'capital_martial_law' : 'council_clash'
  }

  /**
   * 18 枚中枢实权棋子完整机制表（即时实权 + 持续光环 + 军推内应 + 双规支援）
   */
  const PAWN_SPECS = {
    '亚瑟·霍普金斯': {
      role: '中央保健局长·主治医',
      instant: '直接交付已核验 92%《03:17 原始抢救记录》进证据链，压制凯恩阴谋 −8',
      passive: '调查政敌获取的死亡疑云证据链可信度额外 +10%',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '沃尔特·芬奇': {
      role: '中央电话总局局长',
      instant: '切入红色总机立刻截获 2 条政敌秘密往来并曝光暗流',
      passive: '总机物理监听网（政敌暗动 55% 概率遭当场截获）；军推「电话总局」内应攻力 +6',
      purgeBonus: 0, warNode: '电话总局', warBonus: 6, globalWarBonus: 0
    },
    '理查德·曼宁': {
      role: '联邦总参谋长',
      instant: '军警控制 +15、白令海战备 −14、军方代表团倾向 +10',
      passive: '总参指挥链加持：双规支援 +18、首都军推全节点攻力 +3',
      purgeBonus: 18, warNode: '', warBonus: 0, globalWarBonus: 3
    },
    '雷蒙德·道尔': {
      role: '首都警察总局局长',
      instant: '军警控制 +10、局势紧张度 −6',
      passive: '首都巡警协同：双规支援 +14、军推「三号桥」内应开桥攻力 +5',
      purgeBonus: 14, warNode: '三号桥', warBonus: 5, globalWarBonus: 0
    },
    '克莱尔·温斯顿': {
      role: '书记处机要处长',
      instant: '直接交付已核验 90%《1967 计算机试点密档》（指向格雷戈里）',
      passive: '书记处原始底档直通：后续所有「核验卷宗」自动成功识破真伪',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '马丁·克鲁格': {
      role: '内卫旅一团团长',
      instant: '军警控制 +12、压制凯恩阴谋 −15',
      passive: '内卫团内应：双规支援 +15、军推「灰楼」内应破门攻力 +6',
      purgeBonus: 15, warNode: '灰楼', warBonus: 6, globalWarBonus: 0
    },
    '弗兰克·哈特曼': {
      role: '近卫装甲一师参谋长',
      instant: '军警控制 +12、压制霍恩阴谋 −15',
      passive: '装甲师油弹调度：双规支援 +15、首都军推全节点攻力 +4',
      purgeBonus: 15, warNode: '', warBonus: 0, globalWarBonus: 4
    },
    '爱德华·斯特林': {
      role: '财政部常务副部长',
      instant: '秘密资金 +14、西欧金融渗透 −10，交付已核验《西欧银行接触暗账》',
      passive: '国库闸门守护：每 6h 跨时段自动抵御西欧金融渗透 −3',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '卡门·瓦尔德斯': {
      role: '墨西哥湾第一书记',
      instant: '墨西哥湾共和国（6 席）倾向 +24、忠诚 +12，直接解除河港粮运危机',
      passive: '每 6h 跨时段自动稳固墨西哥湾忠诚度 +2、防票仓流失',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '乔治·米勒': {
      role: '十月重工工会主席',
      instant: '五大湖共和国（10 席）工人 +16 / 倾向 +14、合法性 +6，缓和钢厂怠工',
      passive: '三万工人纠察队：军推「广播塔」攻力 +5、持续缓冲五大湖工潮',
      purgeBonus: 0, warNode: '广播塔', warBonus: 5, globalWarBonus: 0
    },
    '亨利·范德堡': {
      role: '西欧银行团特使',
      instant: '秘密资金 +24、政治资本 +8（代价：西欧金融渗透 +5、通敌留痕 +4）',
      passive: '境外应急通道：再次联络可紧急融资补充秘密资金',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '扬·科瓦尔斯基': {
      role: '瓦尔登工人代表',
      instant: '瓦尔登工潮 −22、合法性 +5',
      passive: '每 6h 跨时段持续缓和跨海瓦尔登工潮 −3',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '罗伯特·哈兰': {
      role: '大平原第一书记',
      instant: '大平原共和国（6 席）倾向 +24、铁路运力 +15，解除货运积压危机',
      passive: '每 6h 跨时段稳固四省铁路运力 +3、保代表团专列准点',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '海伦·帕克': {
      role: '太平洋第一书记',
      instant: '太平洋共和国（4 席）倾向 +24、忠诚 +10，局势紧张度 −6，解除西岸危机',
      passive: '每 6h 跨时段稳固太平洋忠诚度 +2、缓和西岸渗漏',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '维克多·索科洛夫': {
      role: '中央监察委副主席',
      instant: '合法性 +10，交付已核验 90%《权力越界程序违纪卷宗》（指向霍恩）',
      passive: '法理程序复核：双规支援 +12，每 6h 跨时段合法性 +1',
      purgeBonus: 12, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '塞缪尔·布鲁克斯': {
      role: '《真理灯塔报》总编',
      instant: '合法性 +8、通敌留痕 −12、局势紧张度 −8',
      passive: '头版舆论定调：「公开卷宗」额外压制目标威信 −6/阴谋 −6，每 6h 合法性 +2',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '戴安娜·克罗斯': {
      role: '外交部常务副部长',
      instant: '白令海战备 −20、西欧金融渗透 −10（纯外交降温不推高紧张度）',
      passive: '白令海热线值守：每 6h 跨时段自动缓冲罗斯拉维亚战备 −3',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    },
    '奥托·韦伯': {
      role: '一号官邸总管',
      instant: '交付已核验 95%《维尔纳临终口述与红匣子暗格线索》并压制凯恩阴谋 −10',
      passive: '老总管阅档辨伪：「调查政敌」额外压制阴谋 −6，强化识破伪造卷宗',
      purgeBonus: 0, warNode: '', warBonus: 0, globalWarBonus: 0
    }
  }

  function grantVerifiedDossier(g, key, targetSurname, summary, source, chain, order, cred = 90) {
    const vault = g.sd.主角.机密档案库
    if (!vault || vault[key]) return false
    const target = findSeatBySurname(g.sd.主席团成员, [targetSurname]) || Object.keys(g.sd.主席团成员)[0]
    vault[key] = {
      目标: target, 摘要: summary, 可信度: cred, 已使用: false, 已销毁: false, 状态: '在库',
      来源: source, 时间: '第' + g.sd.世界状态.天数 + '天 · ' + g.sd.世界状态.时刻,
      关联人物: [target], 证据链: chain, 链序: order, 已核验: true, 可能伪造: false,
      阵营解读: buildDynamicCampNotes(key, target, summary, chain)
    }
    return true
  }

  function activatePawn(g, otherName, rawCard, receipts = []) {
    const s = g.sd, h = s.主角, pr = h.政治资源, w = s.世界状态, m = s.主席团成员, ext = s.境外态势 || {}
    g.recruitedPawns ??= {}
    const spec = PAWN_SPECS[otherName]
    const chip = rawCard?.match(/筹码\|([^\]]+)/)?.[1] || spec?.instant || '暗中协助'
    h.密谋承诺[otherName] = chip
    const firstTime = !g.recruitedPawns[otherName]
    if (!firstTime) {
      pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 3)
      if (otherName === '亨利·范德堡') {
        pr.秘密资金 = Math.min(100, (pr.秘密资金 || 0) + 10)
        ext.通敌留痕 = clamp0100((ext.通敌留痕 || 0) + 4)
        receipts.push('【动用暗线·范德堡】再次启用境外秘密账户应急融通：秘密资金 +10、政治资本 +3（通敌留痕 +4）。')
      } else {
        receipts.push('【巩固暗线·' + otherName.split('·').at(-1) + '】维持机密联络并核对最新动向：政治资本 +3（持续光环生效中：' + (spec?.passive || '暗中配合') + '）。')
      }
      return { firstTime: false, spec }
    }

    g.recruitedPawns[otherName] = { since: g.turn || 0, active: true }
    pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 5)
    const effects = ['政治资本 +5']

    if (otherName === '亚瑟·霍普金斯') {
      const added = grantVerifiedDossier(g, '03:17 原始抢救记录', '凯恩', '保健局长霍普金斯亲笔移交：03:17 发出首次急救呼叫，但医疗车被二楼门禁硬生生拦停 19 分钟。', '保健局长霍普金斯亲交', '维尔纳死亡延误疑云', 1, 92)
      const kane = findSeatBySurname(m, ['凯恩'])
      if (kane && m[kane].状态 === '在任') m[kane].阴谋进度 = Math.max(0, (m[kane].阴谋进度 || 0) - 8)
      effects.push(added ? '获已核验 92% 铁证《03:17 原始抢救记录》' : '深化死亡时间线证词', '凯恩阴谋 −8')
    } else if (otherName === '沃尔特·芬奇') {
      let revealed = 0
      for (const e of g.links || []) {
        if (!e.known && revealed < 2) { e.known = true; revealed++ }
      }
      effects.push('总机窃听揭露 ' + revealed + ' 条绝密往来', '开启「总机监听网」与电话总局内应光环')
    } else if (otherName === '理查德·曼宁') {
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 15)
      ext.罗斯拉维亚战备 = clamp0100((ext.罗斯拉维亚战备 || 0) - 14)
      if (s.地方与部门票仓?.['军方代表团']) s.地方与部门票仓['军方代表团'].倾向 = limit(s.地方与部门票仓['军方代表团'].倾向 + 10)
      effects.push('军警控制 +15', '白令海战备 −14', '军方票仓 +10')
    } else if (otherName === '雷蒙德·道尔') {
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 10)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 6)
      effects.push('军警控制 +10', '紧张度 −6', '激活三号桥内应与双规支援')
    } else if (otherName === '克莱尔·温斯顿') {
      const added = grantVerifiedDossier(g, '1967 计算机试点失败密档', '格雷戈里', '机要处长温斯顿调出的书记处封存底档：详载 1967 年统筹试点重大失误与责任签字。', '书记处机要处长温斯顿', '权力越界与密谋链', 2, 90)
      effects.push(added ? '获已核验 90%《1967 计算机试点失败密档》' : '接管机要履历核查通道', '后续「核验卷宗」必定成功')
    } else if (otherName === '马丁·克鲁格') {
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 12)
      const kane = findSeatBySurname(m, ['凯恩'])
      if (kane && m[kane].状态 === '在任') m[kane].阴谋进度 = Math.max(0, (m[kane].阴谋进度 || 0) - 15)
      effects.push('军警控制 +12', '凯恩阴谋 −15', '激活灰楼内应破门与双规支援')
    } else if (otherName === '弗兰克·哈特曼') {
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 12)
      const horn = findSeatBySurname(m, ['霍恩'])
      if (horn && m[horn].状态 === '在任') m[horn].阴谋进度 = Math.max(0, (m[horn].阴谋进度 || 0) - 15)
      effects.push('军警控制 +12', '霍恩阴谋 −15', '激活装甲师全节点军推支援')
    } else if (otherName === '爱德华·斯特林') {
      pr.秘密资金 = Math.min(100, (pr.秘密资金 || 0) + 14)
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) - 10)
      const added = grantVerifiedDossier(g, '西欧银行接触暗账', '兰伯特', '财政副部长斯特林提供的审计退件复印件：记录了政务院绕过常规审批向西欧银行团转出的外汇暗账。', '财政副部长斯特林', '权力越界与密谋链', 3, 88)
      effects.push('秘密资金 +14', '西欧金融渗透 −10', added ? '获已核验《西欧银行接触暗账》' : '掌握国库拨款闸门')
    } else if (otherName === '卡门·瓦尔德斯') {
      const p = (g.provinces || []).find(x => x.name.includes('墨西哥湾'))
      if (p) {
        p.score = limit((p.score || 0) + 24)
        p.loyalty = clamp0100((p.loyalty || 45) + 12)
        p.crisis = '局势暂稳'
        p.routeStatus = '新奥尔良代表团已倒向我方并加急赴华盛顿'
        p.visits = (p.visits || 0) + 1
        g.sd.地方与部门票仓[local].倾向 = weighted(g)
      }
      effects.push('墨西哥湾共和国（6 席）倾向 +24、忠诚 +12', '解除河港粮运危机')
    } else if (otherName === '乔治·米勒') {
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 6)
      const p = (g.provinces || []).find(x => x.name.includes('五大湖'))
      if (p) {
        p.labor = clamp0100((p.labor || 50) + 16)
        p.score = limit((p.score || 0) + 14)
        if (p.crisis && p.crisis.includes('钢厂')) p.crisis = '局势暂稳'
        p.visits = (p.visits || 0) + 1
        g.sd.地方与部门票仓[local].倾向 = weighted(g)
      }
      effects.push('五大湖（10 席）工人 +16 / 倾向 +14', '合法性 +6', '激活广播塔纠察队支援')
    } else if (otherName === '亨利·范德堡') {
      pr.秘密资金 = Math.min(100, (pr.秘密资金 || 0) + 24)
      pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 8)
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) + 5)
      ext.通敌留痕 = clamp0100((ext.通敌留痕 || 0) + 4)
      effects.push('秘密资金 +24', '政治资本额外 +8', '副作用：西欧渗透 +5 / 通敌留痕 +4')
    } else if (otherName === '扬·科瓦尔斯基') {
      ext.瓦尔登工潮 = clamp0100((ext.瓦尔登工潮 || 0) - 22)
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 5)
      effects.push('瓦尔登工潮 −22', '合法性 +5', '激活跨海工潮持续缓冲光环')
    } else if (otherName === '罗伯特·哈兰') {
      const p = (g.provinces || []).find(x => x.name.includes('大平原'))
      if (p) {
        p.score = limit((p.score || 0) + 24)
        p.rail = clamp0100((p.rail || 55) + 15)
        p.crisis = '局势暂稳'
        p.routeStatus = '中部干线全线绿灯，大平原专列加急赴首都'
        p.visits = (p.visits || 0) + 1
        g.sd.地方与部门票仓[local].倾向 = weighted(g)
      }
      effects.push('大平原（6 席）倾向 +24', '铁路运力 +15', '解除中部铁路积压危机')
    } else if (otherName === '海伦·帕克') {
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 6)
      const p = (g.provinces || []).find(x => x.name.includes('太平洋'))
      if (p) {
        p.score = limit((p.score || 0) + 24)
        p.loyalty = clamp0100((p.loyalty || 50) + 10)
        p.crisis = '局势暂稳'
        p.routeStatus = '太平洋代表团专机已起飞赴华盛顿'
        p.visits = (p.visits || 0) + 1
        g.sd.地方与部门票仓[local].倾向 = weighted(g)
      }
      effects.push('太平洋（4 席）倾向 +24、忠诚 +10', '紧张度 −6', '稳控西岸海防')
    } else if (otherName === '维克多·索科洛夫') {
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 10)
      const added = grantVerifiedDossier(g, '权力越界程序违纪卷宗', '霍恩', '中央监察委副主席索科洛夫移交的纪检底档：详载近卫军绕过主席团程序擅自调度战备油弹的违纪记录。', '监察委副主席索科洛夫', '权力越界与密谋链', 4, 90)
      effects.push('合法性 +10', added ? '获已核验 90%《权力越界程序违纪卷宗》' : '深化法理监督档案', '激活双规支援 +12')
    } else if (otherName === '塞缪尔·布鲁克斯') {
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 8)
      ext.通敌留痕 = clamp0100((ext.通敌留痕 || 0) - 12)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 8)
      effects.push('合法性 +8', '通敌留痕 −12', '紧张度 −8', '激活党报舆论放大光环')
    } else if (otherName === '戴安娜·克罗斯') {
      ext.罗斯拉维亚战备 = clamp0100((ext.罗斯拉维亚战备 || 0) - 20)
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) - 10)
      effects.push('罗斯拉维亚战备 −20', '西欧金融渗透 −10', '激活白令海热线值守光环')
    } else if (otherName === '奥托·韦伯') {
      const added = grantVerifiedDossier(g, '维尔纳临终口述与红匣子暗格线索', '凯恩', '维尔纳首席机要秘书韦伯保存的绝密口述本：记载了维尔纳生前对保卫部异常动向的最后警示与红匣子核验暗格密钥。', '一号官邸总管韦伯亲交', '维尔纳死亡延误疑云', 4, 95)
      const kane = findSeatBySurname(m, ['凯恩'])
      if (kane && m[kane].状态 === '在任') m[kane].阴谋进度 = Math.max(0, (m[kane].阴谋进度 || 0) - 10)
      effects.push(added ? '获已核验 95%《维尔纳临终口述与红匣子暗格线索》' : '深化维尔纳遗嘱线索', '凯恩阴谋 −10')
    }

    sync(g)
    receipts.push('【实权棋子收编成功 · ' + otherName + '】' + effects.join('，') + '！持续光环：' + (spec?.passive || chip) + '。')
    return { firstTime: true, spec, effects }
  }

  function computeWargamePawnBonus(g, nodeName) {
    let bonus = 0
    const notes = []
    for (const [pName, spec] of Object.entries(PAWN_SPECS)) {
      if (!g.recruitedPawns?.[pName]) continue
      if (spec.warNode && spec.warNode === nodeName && spec.warBonus > 0) {
        bonus += spec.warBonus
        notes.push(pName.split('·').at(-1) + '内应开门 +' + spec.warBonus)
      }
      if (spec.globalWarBonus > 0) {
        bonus += spec.globalWarBonus
        notes.push(pName.split('·').at(-1) + '重装/总参支援 +' + spec.globalWarBonus)
      }
    }
    return { bonus, notes }
  }

  function applyPawnTickAuras(g, receipts = []) {
    const ext = g.sd.境外态势 || {}
    const notes = []
    if (g.recruitedPawns?.['爱德华·斯特林'] && (ext.西欧金融渗透 || 0) > 0) {
      ext.西欧金融渗透 = clamp0100(ext.西欧金融渗透 - 3)
      notes.push('斯特林守住国库闸门（西欧渗透 −3）')
    }
    if (g.recruitedPawns?.['扬·科瓦尔斯基'] && (ext.瓦尔登工潮 || 0) > 0) {
      ext.瓦尔登工潮 = clamp0100(ext.瓦尔登工潮 - 3)
      notes.push('科瓦尔斯基安抚欧陆工运（瓦尔登工潮 −3）')
    }
    if (g.recruitedPawns?.['卡门·瓦尔德斯']) {
      const p = (g.provinces || []).find(x => x.name.includes('墨西哥湾'))
      if (p) { p.loyalty = clamp0100((p.loyalty || 45) + 2); notes.push('瓦尔德斯稳控墨西哥湾（忠诚 +2）') }
    }
    if (g.recruitedPawns?.['罗伯特·哈兰']) {
      let boosted = 0
      for (const p of (g.provinces || [])) {
        if ((p.rail || 0) < 100) { p.rail = clamp0100((p.rail || 50) + 3); boosted++ }
      }
      if (boosted) notes.push('哈兰保畅铁路专列（四省运力 +3）')
    }
    if (g.recruitedPawns?.['海伦·帕克']) {
      const p = (g.provinces || []).find(x => x.name.includes('太平洋'))
      if (p && (p.loyalty || 0) < 100) { p.loyalty = clamp0100((p.loyalty || 50) + 2); notes.push('帕克稳固太平洋海防（忠诚 +2）') }
    }
    if (g.recruitedPawns?.['维克多·索科洛夫']) {
      const pr = g.sd.主角?.政治资源
      if (pr && pr.合法性 < 100) { pr.合法性 = Math.min(100, (pr.合法性 || 0) + 1); notes.push('索科洛夫维护程序法统（合法性 +1）') }
    }
    if (g.recruitedPawns?.['塞缪尔·布鲁克斯']) {
      const pr = g.sd.主角?.政治资源
      if (pr && pr.合法性 < 100) { pr.合法性 = Math.min(100, (pr.合法性 || 0) + 2); notes.push('《真理灯塔报》正面定调（合法性 +2）') }
    }
    if (g.recruitedPawns?.['戴安娜·克罗斯'] && (ext.罗斯拉维亚战备 || 0) > 0) {
      ext.罗斯拉维亚战备 = clamp0100(ext.罗斯拉维亚战备 - 3)
      notes.push('克罗斯值守白令海热线（战备 −3）')
    }
    if (notes.length) receipts.push('【暗线棋子持续生效】' + notes.join('；') + '。')
  }

  // ===== 中枢协同协助鉴定（同场盟友帮腔 + 本职偏好共鸣，不含隔离审查/1v1单挑）=====
  const CO_ASSIST_EXCLUDED = new Set(['隔离审查', '先攻', '技能', '恢复', '休整', '自由讨论', '表决政敌议案', '全会表决'])
  const PRESIDIUM_DOMAIN_PREFS = {
    '亚历山德拉·格雷戈里': {
      actions: ['起草修正案', '核验卷宗', '主席团表决', '拉拢票仓'],
      kw: /程序|复核|名单|全会|书记处|档案|修正案|法统/,
      stat: '手腕', mod: 3,
      flavor: '动用中央书记处程序与复核渠道协办'
    },
    '露西娅·凯恩': {
      actions: ['调查政敌', '核验卷宗', '销毁卷宗'],
      kw: /情报|窃听|监听|保卫|黑料|查证|内务|暗线/,
      stat: '机密', mod: 4,
      flavor: '调动保卫部密档与情报网暗中策应'
    },
    '玛格丽特·霍恩': {
      actions: ['白令海威慑', '军推', '地方稳控'],
      kw: /近卫|装甲|戒严|战备|清场|军事|强硬|白令海/,
      stat: '威望', mod: 3,
      flavor: '以近卫装甲一师战备威慑与军警通道相助'
    },
    '维多利亚·兰伯特': {
      actions: ['西欧贷款', '缓和局势', '地方稳控', '交易卷宗'],
      kw: /财政|外汇|贷款|配给|车皮|政务院|经济|外贸|拨款|粮食/,
      stat: '手腕', mod: 3,
      flavor: '动用政务院财政拨款与外贸配给专签配合'
    },
    '埃琳娜·莫罗': {
      actions: ['公开卷宗', '议场发言', '安抚工潮', '拉拢票仓'],
      kw: /舆论|报纸|真理灯塔|社论|宣传|演讲|民意|造势|安抚/,
      stat: '威望', mod: 3,
      flavor: '通过《真理灯塔报》与宣传口径同步造势定调'
    },
    '海因里希·克劳斯': {
      actions: ['白令海威慑', '军推', '主席团表决'],
      kw: /军委|老将|总参|边防|稳定|防务|军心|白令海/,
      stat: '意志', mod: 4,
      flavor: '以军委元老威望与总参专线居中稳场'
    },
    '帕维尔·斯通': {
      actions: ['地方稳控', '争取地方', '安抚工潮'],
      kw: /地方|钢厂|工厂|工人|铁路|匹兹堡|工业|代表团|煤粮|工潮/,
      stat: '意志', mod: 3,
      flavor: '打通地方工业重镇与铁路调度专线亲自坐镇协助'
    }
  }

  function findAssistants(g, kind, targetWho = '', text = '') {
    if (!g?.sd?.主席团成员 || CO_ASSIST_EXCLUDED.has(kind)) return []
    const members = g.sd.主席团成员
    const curLoc = g.sd.世界状态?.地点 || '一号官邸'
    const rawText = String(text || '')
    const cands = []
    for (const [name, m] of Object.entries(members)) {
      if (!m || m.状态 !== '在任' || g.restraints?.[name]?.suspended) continue
      if (targetWho && name === targetWho) continue
      const att = Number(m.对玩家态度) || 0
      const hasPact = !!g.pacts?.[name]
      const loc = g.seats?.[name]?.location || ''
      const pref = PRESIDIUM_DOMAIN_PREFS[name]
      const isAllyHere = loc === curLoc && (hasPact || att >= 45)
      const inheritedDepts = Object.values(g.departments || {}).filter(d => d && d.mode === 'ally' && d.holder === name)
      const inheritedSpec = inheritedDepts.map(d => DEPT_SPECS[d.id]).find(sp => sp && (sp.actions.includes(kind) || (kind === '自由行动' && sp.kw.test(rawText))))
      const isDomainMatch = Boolean((hasPact || att >= 15) && (
        (pref && (pref.actions.includes(kind) || (kind === '自由行动' && pref.kw.test(rawText)))) ||
        inheritedSpec
      ))
      if (!isAllyHere && !isDomainMatch) continue
      const bonus = (isAllyHere && isDomainMatch) ? 3 : 2
      const tag = (isAllyHere && isDomainMatch) ? '同场盟友 · 本职契合' : inheritedSpec ? '托管部门协办 · ' + inheritedSpec.name : isAllyHere ? '同场盟友帮腔' : '本职偏好协办'
      const score = (isAllyHere && isDomainMatch ? 200 : isAllyHere ? 120 : 100) + (pref && pref.actions[0] === kind ? 15 : inheritedSpec ? 12 : 0) + att
      cands.push({
        name,
        short: name.split('·').at(-1),
        tag,
        bonus,
        stat: inheritedSpec?.stat || pref?.stat || '手腕',
        mod: pref?.mod ?? 3,
        flavor: inheritedSpec ? ('动用受托掌管的' + inheritedSpec.name + '渠道相助') : (pref?.flavor || '在场出面站台协办'),
        isAllyHere,
        isDomainMatch,
        score
      })
    }
    return cands.sort((a, b) => b.score - a.score).slice(0, 2)
  }

  function runCoAssist(g, kind, targetWho, text, rand) {
    const list = findAssistants(g, kind, targetWho, text)
    if (!list.length) return { totalBonus: 0, assistants: [], notes: [], events: [] }
    const members = g.sd.主席团成员 || {}
    const pr = g.sd.主角?.政治资源
    let totalBonus = 0
    const notes = [], events = [], assistants = []
    const dc = 12
    for (const a of list) {
      const d20 = (typeof rand === 'function' ? rand(20) : Math.floor(Math.random() * 20)) + 1
      const total = d20 + a.mod
      const crit = d20 === 20
      const ok = crit || total >= dc
      const gain = crit ? 4 : ok ? a.bonus : 0
      totalBonus += gain
      if (ok && members[a.name]) {
        members[a.name].对玩家态度 = Math.max(-100, Math.min(100, (members[a.name].对玩家态度 || 0) + (crit ? 3 : 2)))
      }
      if (crit && pr) {
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + 2)
      }
      const outcome = crit ? '大成功' : ok ? '成功' : '未果'
      events.push({
        type: 'assist',
        actor: a.name,
        tag: a.tag,
        stat: a.stat,
        d20,
        mod: a.mod,
        total,
        dc,
        outcome,
        bonus: gain,
        flavor: a.flavor
      })
      if (ok) {
        notes.push(
          '【中枢协同协助 · ' + a.name + '（' + a.tag + '）】' + a.flavor +
          '（' + a.stat + ' 1d20(' + d20 + ')+' + a.mod + '=' + total + ' vs DC' + dc + ' → ' + outcome +
          '），为主行动提供 +' + gain + ' 协同加值，' + a.short + '态度 +' + (crit ? 3 : 2) +
          (crit ? '，中枢协力合法性 +2' : '') + '。'
        )
      } else {
        notes.push(
          '【中枢协同协助 · ' + a.name + '（' + a.tag + '）】尝试出面帮腔（' +
          a.stat + ' 1d20(' + d20 + ')+' + a.mod + '=' + total + ' vs DC' + dc + '），但未能压住场子（不拖累主检定）。'
        )
      }
      assistants.push({ ...a, d20, total, ok, crit, gain })
    }
    totalBonus = Math.min(5, totalBonus)
    return { totalBonus, assistants, notes, events }
  }

  // ===== 部门继承与权力再分配（权力卡牌系统）=====
  const DEPT_SPECS = {
    secretariat: {
      id: 'secretariat', name: '中央书记处', owner: '亚历山德拉·格雷戈里', icon: 'council', art: 'art197x/depts/secretariat.webp',
      stat: '手腕', attrBonus: { 手腕: 1, 威望: 1 }, sixBonus: { 智力: 2 },
      resBonus: { 政治资本: 18, 合法性: 8 }, allyResBonus: { 政治资本: 7, 合法性: 4 },
      checkBonus: 2,
      perkLabel: '议案、复核与票仓检定 +2',
      actions: ['主席团表决', '起草修正案', '核验卷宗', '拉拢票仓'],
      kw: /程序|复核|名单|全会|书记处|档案|修正案|法统/,
      flavor: '掌控全会日程、人事复核与中央公文印信的权力总枢纽。'
    },
    security: {
      id: 'security', name: '国家保卫部', owner: '露西娅·凯恩', icon: 'lock', art: 'art197x/depts/security.webp',
      stat: '机密', attrBonus: { 机密: 2 }, sixBonus: { 感知: 2 },
      resBonus: { 军警控制: 18, 秘密资金: 10 }, allyResBonus: { 军警控制: 6, 秘密资金: 4 },
      checkBonus: 2,
      perkLabel: '调查、核验与审查检定 +2',
      actions: ['调查政敌', '核验卷宗', '销毁卷宗', '隔离审查'],
      kw: /情报|窃听|监听|保卫|黑料|查证|内务|暗线/,
      flavor: '灰楼地下档案库、内卫警卫与首都秘密监听网的最高实权机关。'
    },
    guards: {
      id: 'guards', name: '近卫军防务部', owner: '玛格丽特·霍恩', icon: 'compass', art: 'art197x/depts/guards.webp',
      stat: '威望', attrBonus: { 威望: 1, 意志: 1 }, sixBonus: { 力量: 2 },
      resBonus: { 军警控制: 25 }, allyResBonus: { 军警控制: 9 },
      checkBonus: 2,
      perkLabel: '首都军推攻力与威慑检定 +2',
      actions: ['军推', '白令海威慑', '地方稳控'],
      kw: /近卫|装甲|戒严|战备|清场|军事|强硬|白令海/,
      flavor: '拱卫首都外环与三号桥防线的近卫装甲劲旅指挥权。'
    },
    cabinet: {
      id: 'cabinet', name: '联邦政务院', owner: '维多利亚·兰伯特', icon: 'dossier', art: 'art197x/depts/cabinet.webp',
      stat: '手腕', attrBonus: { 手腕: 1, 机密: 1 }, sixBonus: { 智力: 2 },
      resBonus: { 秘密资金: 18, 政治资本: 10 }, allyResBonus: { 秘密资金: 6, 政治资本: 4 },
      checkBonus: 2,
      perkLabel: '财政、外贸与行政稳控检定 +2',
      actions: ['西欧贷款', '缓和局势', '地方稳控', '交易卷宗'],
      kw: /财政|外汇|贷款|配给|车皮|政务院|经济|外贸|拨款|粮食/,
      flavor: '总揽全国粮煤配给、外汇拨款与外贸试点的行政财政中枢。'
    },
    propaganda: {
      id: 'propaganda', name: '中央宣传部', owner: '埃琳娜·莫罗', icon: 'press', art: 'art197x/depts/propaganda.webp',
      stat: '威望', attrBonus: { 威望: 2 }, sixBonus: { 魅力: 2 },
      resBonus: { 合法性: 12, 政治资本: 10 }, allyResBonus: { 合法性: 5, 政治资本: 4 },
      checkBonus: 2,
      perkLabel: '舆论、发言与工潮安抚检定 +2',
      actions: ['公开卷宗', '议场发言', '安抚工潮', '拉拢票仓'],
      kw: /舆论|报纸|真理灯塔|社论|宣传|演讲|民意|造势|安抚/,
      flavor: '执掌《真理灯塔报》、广播塔社论口径与全国理论定调的喉舌机器。'
    },
    military: {
      id: 'military', name: '中央军事委员会', owner: '海因里希·克劳斯', icon: 'flag', art: 'art197x/depts/military.webp',
      stat: '意志', attrBonus: { 意志: 2 }, sixBonus: { 体质: 1 },
      resBonus: { 军警控制: 20, 合法性: 8 }, allyResBonus: { 军警控制: 7, 合法性: 4 },
      checkBonus: 2,
      perkLabel: '军事动员、威慑与危机应对 +2',
      actions: ['军推', '白令海威慑', '应对危机'],
      kw: /军委|老将|总参|边防|稳定|防务|军心|白令海/,
      flavor: '统辖联邦总参谋部与战时元老威望的最高军事领导机关。'
    },
    industry: {
      id: 'industry', name: '地方工业铁路委', owner: '帕维尔·斯通', icon: 'map', art: 'art197x/depts/industry.webp',
      stat: '威望', attrBonus: { 威望: 1, 意志: 1 }, sixBonus: { 体质: 1 },
      resBonus: { 政治资本: 14, 秘密资金: 10 }, allyResBonus: { 政治资本: 5, 秘密资金: 4 },
      checkBonus: 2,
      perkLabel: '地方稳控、争取地方与工潮 +2',
      actions: ['地方稳控', '争取地方', '安抚工潮'],
      kw: /地方|钢厂|工厂|工人|铁路|匹兹堡|工业|代表团|煤粮|工潮/,
      flavor: '扼守匹兹堡重工业与四大共和国煤粮铁路动脉的地方实权枢纽。'
    }
  }

  const SEAT_DEPT_ORDER = ['secretariat', 'security', 'guards', 'cabinet', 'propaganda', 'military', 'industry']

  function heroNativeDeptId(g) {
    if (!g?.sd) return ''
    const heroName = g.sd.主角?.姓名 || ''
    const replaced = g.sd.替位原名 || ''
    if (Number.isInteger(g.i) && g.i >= 0 && g.i < SEAT_DEPT_ORDER.length) {
      return SEAT_DEPT_ORDER[g.i]
    }
    for (const spec of Object.values(DEPT_SPECS)) {
      if (spec.owner === heroName || (replaced && spec.owner === replaced)) return spec.id
    }
    return ''
  }

  function ensureDepartments(g) {
    if (!g?.sd) return {}
    const heroName = g.sd.主角?.姓名 || ''
    const replaced = g.sd.替位原名 || ''
    const nativeId = heroNativeDeptId(g)
    const heroAlive = g.sd.主角?.身份状态 === '在任' || !g.sd.主角?.身份状态
    g.departments ??= {}
    for (const spec of Object.values(DEPT_SPECS)) {
      const isHeroNative = spec.id === nativeId || spec.owner === heroName || (!!replaced && spec.owner === replaced)
      if (!g.departments[spec.id]) {
        g.departments[spec.id] = {
          id: spec.id,
          holder: isHeroNative ? heroName : spec.owner,
          originalOwner: isHeroNative ? heroName : spec.owner,
          mode: isHeroNative ? 'native' : 'native_npc',
          grantedTurn: 0
        }
      } else if (isHeroNative && heroName) {
        // 兼容旧的自创人物存档：若本职部门此前因未匹配到自创姓名而被误标为空缺或仍挂替位原名，自动修复归属给当前主角
        const cur = g.departments[spec.id]
        const brokenCustom = cur.holder === replaced || cur.holder === spec.owner || (cur.mode === 'vacant' && heroAlive)
        if (brokenCustom) {
          cur.holder = heroName
          cur.originalOwner = heroName
          cur.mode = 'native'
        } else if (cur.originalOwner === replaced || cur.originalOwner === spec.owner) {
          cur.originalOwner = heroName
        }
      }
    }
    return g.departments
  }

  function syncDepartments(g) {
    if (!g?.sd) return
    const depts = ensureDepartments(g)
    const members = g.sd.主席团成员 || {}
    const hero = g.sd.主角
    const heroName = hero?.姓名 || ''
    const nativeId = heroNativeDeptId(g)
    for (const d of Object.values(depts)) {
      if (d.id === nativeId && d.mode === 'native' && heroName && (hero?.身份状态 === '在任' || !hero?.身份状态)) {
        d.holder = heroName
        continue
      }
      if (!d.holder || d.holder === heroName) continue
      const m = members[d.holder]
      const inactive = !m || m.状态 !== '在任' || !!g.restraints?.[d.holder]?.suspended
      if (inactive) {
        d.holder = null
        d.mode = 'vacant'
      }
    }
    // 计算兼任部门带来的实时属性加值（不重复叠加本职，失去部门时自动扣除）
    const nextAttr = {}, nextSix = {}, sources = {}
    for (const d of Object.values(depts)) {
      if (d.mode !== 'concurrent' || d.holder !== heroName) continue
      const sp = DEPT_SPECS[d.id]
      if (!sp) continue
      for (const [k, v] of Object.entries(sp.attrBonus || {})) {
        nextAttr[k] = (nextAttr[k] || 0) + v
        sources[k] = [...(sources[k] || []), sp.name + '（兼任 +' + v + '）']
      }
      for (const [k, v] of Object.entries(sp.sixBonus || {})) {
        nextSix[k] = (nextSix[k] || 0) + v
        sources[k] = [...(sources[k] || []), sp.name + '（兼任 +' + v + '）']
      }
    }
    const prevAttr = g._appliedDeptAttr || {}
    const prevSix = g._appliedDeptSix || {}
    if (hero?.属性) {
      const keys = new Set([...Object.keys(prevAttr), ...Object.keys(nextAttr)])
      for (const k of keys) {
        const diff = (nextAttr[k] || 0) - (prevAttr[k] || 0)
        if (diff && typeof hero.属性[k] === 'number') hero.属性[k] = Math.max(1, hero.属性[k] + diff)
      }
    }
    if (hero?.六维) {
      const keys = new Set([...Object.keys(prevSix), ...Object.keys(nextSix)])
      for (const k of keys) {
        const diff = (nextSix[k] || 0) - (prevSix[k] || 0)
        if (diff && typeof hero.六维[k] === 'number') hero.六维[k] = Math.max(1, hero.六维[k] + diff)
      }
    }
    g._appliedDeptAttr = nextAttr
    g._appliedDeptSix = nextSix
    g.deptBonuses = { attr: nextAttr, six: nextSix, sources }

    // 同步发放并补齐非本职部门（兼任/盟友代管）带来的中枢政治资源（军警控制/合法性/政治资本/秘密资金），含旧档一次性自动补发
    const pr = hero?.政治资源
    if (pr) {
      for (const d of Object.values(depts)) {
        const sp = DEPT_SPECS[d.id]
        if (!sp) continue
        if (d.mode === 'concurrent' && d.holder === heroName && d.resGranted !== 'concurrent') {
          const table = d.resGranted === 'ally' ? {} : (sp.resBonus || {})
          for (const [rk, rv] of Object.entries(table)) {
            if (typeof pr[rk] === 'number' || pr[rk] == null) pr[rk] = Math.min(100, (Number(pr[rk]) || 0) + rv)
          }
          d.resGranted = 'concurrent'
        } else if (d.mode === 'ally' && d.holder && d.resGranted !== 'ally' && d.resGranted !== 'concurrent') {
          for (const [rk, rv] of Object.entries(sp.allyResBonus || {})) {
            if (typeof pr[rk] === 'number' || pr[rk] == null) pr[rk] = Math.min(100, (Number(pr[rk]) || 0) + rv)
          }
          d.resGranted = 'ally'
        }
      }
    }
  }

  function getDeptCheckBonus(g, kind, text = '') {
    if (!g?.departments) return { bonus: 0, notes: [] }
    const heroName = g.sd?.主角?.姓名 || ''
    const raw = String(text || '')
    let bonus = 0
    const notes = []
    for (const d of Object.values(g.departments)) {
      const sp = DEPT_SPECS[d.id]
      if (!sp) continue
      const match = sp.actions.includes(kind) || (kind === '自由行动' && sp.kw.test(raw))
      if (!match) continue
      if(d.loyalty!=null && (d.holder===heroName||d.mode==='ally')){
        const extra=d.loyalty>=65?1:d.loyalty<45?-1:0
        bonus+=extra
        if(extra)notes.push(sp.name+'（内部忠诚 '+d.loyalty+' · '+(extra>0?'+1':'−1')+'）')
      }
      if (d.mode === 'native' && d.holder === heroName) {
        bonus += 1
        notes.push(sp.name + '（本职专精 +1）')
      } else if (d.mode === 'concurrent' && d.holder === heroName) {
        bonus += sp.checkBonus
        notes.push(sp.name + '（兼任特权 +' + sp.checkBonus + '）')
      } else if (d.mode === 'ally' && d.holder && g.sd?.主席团成员?.[d.holder]?.状态 === '在任') {
        bonus += 1
        notes.push(sp.name + '（' + d.holder.split('·').at(-1) + '受托协助 +1）')
      }
    }
    return { bonus: Math.min(5, bonus), notes }
  }

  function resolveDeptAppointment(g, names, deptId, assignMode, nominee, receipts) {
    syncDepartments(g)
    const d = g.departments?.[deptId]
    const sp = DEPT_SPECS[deptId]
    if (!d || !sp) return { ok: false, reason: '未知部门' }
    if (d.mode !== 'vacant') return { ok: false, reason: '该部门当前并非空缺状态' }

    const s = g.sd, h = s.主角, m = s.主席团成员, w = s.世界状态
    const active = names.filter(n => m[n]?.状态 === '在任' && !g.restraints?.[n]?.suspended)
    const activeSeats = active.length + 1
    const threshold = Math.floor(activeSeats / 2) + 1
    const isSelf = assignMode === 'self'
    const targetHolder = isSelf ? h.姓名 : nominee
    if (!isSelf && (!targetHolder || !active.includes(targetHolder))) {
      return { ok: false, reason: '请选择一位在任主席团同僚作为接管人' }
    }

    const title = isSelf
      ? '关于由' + h.姓名.split('·').at(-1) + '兼任' + sp.name + '负责人的任命案'
      : '关于任命' + targetHolder.split('·').at(-1) + '接管' + sp.name + '的人事案'
    let yes = 1, no = 0, abstain = 0
    const votes = { [h.姓名]: '赞成' }
    const reasons = { [h.姓名]: isSelf ? '由我方直接兼任统筹，确保中枢运转不断档。' : '提议交由' + targetHolder.split('·').at(-1) + '同志接管，维持集体领导平衡。' }
    for (const n of active) {
      const att = Number(m[n]?.对玩家态度) || 0
      const isAlly = !!g.pacts?.[n]
      let score = att + (isAlly ? 28 : 0) + (g.auth ? 8 : 0) + (isSelf ? (isAlly ? -4 : -14) : 8)
      if (!isSelf && n === targetHolder) score = 120
      let v = '弃权'
      if (score >= 18) { v = '赞成'; yes++ }
      else if (score <= -10) { v = '反对'; no++ }
      else { abstain++ }
      votes[n] = v
      reasons[n] = (!isSelf && n === targetHolder)
        ? '感谢主席团信任，我定当恪尽职守接管' + sp.name + '。'
        : v === '赞成'
          ? (isSelf ? '眼下非常时期，由你兼管可稳住大局，我赞成。' : '此项人事安排兼顾了中枢平衡，我投赞成。')
          : v === '反对'
            ? (isSelf ? '一人独揽多部大权违背集体领导原则，我坚决反对。' : '此项任命有结党分权之嫌，我反对。')
            : '人事兹事体大，我暂且弃权观望。'
    }

    const passed = yes >= threshold
    g.sessions ??= []
    g.sessions.push({
      turn: (g.turn || 0) + 1,
      day: w.天数 || 1,
      title,
      text: '原负责人' + d.originalOwner + '已退出在任，主席团就' + sp.name + '人事接管方案进行正式唱票表决。',
      passed, yes, no, abstain, threshold, votes, reasons
    })

    if (passed) {
      d.holder = targetHolder
      d.mode = isSelf ? 'concurrent' : 'ally'
      d.grantedTurn = (g.turn || 0) + 1
      g.resolutions ??= []
      g.resolutions.push({
        day: w.天数 || 1,
        title,
        summary: isSelf
          ? h.姓名 + '正式兼任' + sp.name + '（' + sp.perkLabel + '）'
          : targetHolder + '受命接管' + sp.name + '（我方获得相关检定 +1 协助）',
        yes, no, abstain
      })
      if (isSelf) {
        w.局势紧张度 = Math.min(100, (w.局势紧张度 || 0) + 5)
        for (const n of active) {
          if (!g.pacts?.[n] && m[n]) {
            m[n].对玩家态度 = Math.max(-100, Math.min(100, (m[n].对玩家态度 || 0) - 5))
          }
        }
        syncDepartments(g)
        const statStr = [...Object.entries(sp.attrBonus || {}), ...Object.entries(sp.sixBonus || {})].map(([k, v]) => k + ' +' + v).join(' · ')
        const resStr = Object.entries(sp.resBonus || {}).map(([k, v]) => k + ' +' + v).join(' · ')
        receipts.push('【人事任命通过 · 兼任' + sp.name + '】主席团以 ' + yes + ' 票赞成（门槛 ' + threshold + ' 票）批准由你兼任' + sp.name + '！获得实力加成「' + [resStr, statStr].filter(Boolean).join(' ｜ ') + '」及权力特权（' + sp.perkLabel + '）；集权震动引发局势紧张度 +5，非盟友委员态度 −5。')
      } else {
        if (m[targetHolder]) {
          m[targetHolder].对玩家态度 = Math.max(-100, Math.min(100, (m[targetHolder].对玩家态度 || 0) + 20))
        }
        syncDepartments(g)
        const allyResStr = Object.entries(sp.allyResBonus || {}).map(([k, v]) => k + ' +' + v).join(' · ')
        receipts.push('【人事任命通过 · 托付' + sp.name + '】主席团以 ' + yes + ' 票赞成（门槛 ' + threshold + ' 票）批准由 ' + targetHolder + ' 接管' + sp.name + '！' + targetHolder.split('·').at(-1) + '态度 +20' + (allyResStr ? '、中枢协助收益（' + allyResStr + '）' : '') + '，并在后续相关事务中为你提供 +1 检定加值。')
      }
    } else {
      receipts.push('【人事任命案未通过】《' + title + '》仅获 ' + yes + ' 票赞成（需 ' + threshold + ' 票，反对 ' + no + ' / 弃权 ' + abstain + '），' + sp.name + '继续保持职位空缺。')
    }
    return { ok: true, passed, title, yes, no, abstain, threshold, dept: sp, isSelf, targetHolder }
  }

  // =========================================================================
  // 系统 #2：红匣子三方密钥争夺 & 遗嘱篡改（The Red Box Three-Key Mechanism）
  // =========================================================================
  function ensureRedBox(g) {
    if (!g) return null
    if (!g.redBox || !g.redBox.keys) {
      g.redBox = {
        keys: {
          presidium: { id: 'presidium', name: '第一钥 · 主席团法统铜钥', holder: '书记处 / 主席团授权 / 一号官邸总管', owned: false, source: '' },
          military:  { id: 'military',  name: '第二钥 · 总参战备铁钥',   holder: '总参谋长曼宁 / 军委 / 克劳斯', owned: false, source: '' },
          security:  { id: 'security',  name: '第三钥 · 保卫部机要金钥', holder: '国家保卫部 / 凯恩 / 内卫旅克鲁格', owned: false, source: '' }
        },
        unlocked: {},
        status: 'sealed', // 'sealed' | 'opened_original' | 'forged_success' | 'forged_exposed'
        openedDay: 0,
        forged: false,
        note: ''
      }
    }
    g.redBox.unlocked ??= {}
    return g.redBox
  }

  function syncRedBox(g) {
    if (!g?.sd) return null
    const rb = ensureRedBox(g)
    const h = g.sd.主角, m = g.sd.主席团成员 || {}, depts = g.departments || {}, pawns = g.recruitedPawns || {}
    const heroName = h?.姓名 || ''
    const ownsDept = id => depts[id]?.holder === heroName && (depts[id]?.mode === 'native' || depts[id]?.mode === 'concurrent')
    const unlocked = rb.unlocked || {}

    // 第一钥：主席团授权 / 执掌书记处 / 收编一号官邸总管韦伯 / 格雷戈里同盟 / 暗线解锁记录
    const k1 = rb.keys.presidium
    if (g.auth) { k1.owned = true; k1.source = '主席团多数授权移交' }
    else if (ownsDept('secretariat')) { k1.owned = true; k1.source = '中央书记处本职/兼任掌管' }
    else if (pawns['奥托·韦伯']) { k1.owned = true; k1.source = '一号官邸总管韦伯暗交' }
    else if (g.pacts?.['亚历山德拉·格雷戈里']) { k1.owned = true; k1.source = '格雷戈里同盟协办' }
    else if (unlocked.presidium) { k1.owned = true; k1.source = unlocked.presidium.source || '暗线截获口令密件' }
    else if (rb.status === 'sealed') { k1.owned = false; k1.source = '尚未掌握（需主席团授权 / 书记处 / 收编韦伯）' }

    // 第二钥：收编总参谋长曼宁 / 执掌军委或近卫集群 / 与克劳斯同盟或态度>=45 / 暗线解锁记录
    const k2 = rb.keys.military
    const klaus = m['海因里希·克劳斯']
    if (pawns['理查德·曼宁']) { k2.owned = true; k2.source = '总参谋长曼宁核验交付' }
    else if (ownsDept('military') || ownsDept('guards')) { k2.owned = true; k2.source = '军方系统实权掌管' }
    else if (klaus && klaus.状态 === '在任' && (g.pacts?.['海因里希·克劳斯'] || (klaus.对玩家态度 || 0) >= 45)) { k2.owned = true; k2.source = '克劳斯元帅副署核验' }
    else if (unlocked.military) { k2.owned = true; k2.source = unlocked.military.source || '暗线截获战备密钥' }
    else if (rb.status === 'sealed') { k2.owned = false; k2.source = '尚未掌握（需收编曼宁 / 执掌军系 / 克劳斯≥45）' }

    // 第三钥：凯恩遭隔离审查收缴 / 执掌保卫部 / 收编内卫旅克鲁格 / 与凯恩同盟 / 暗线解锁记录
    const k3 = rb.keys.security
    const kane = m['露西娅·凯恩']
    if (ownsDept('security')) { k3.owned = true; k3.source = '国家保卫部实权掌管' }
    else if (kane && kane.状态 !== '在任') { k3.owned = true; k3.source = '保卫部审查收缴入库' }
    else if (pawns['马丁·克鲁格']) { k3.owned = true; k3.source = '内卫旅团长克鲁格暗取' }
    else if (g.pacts?.['露西娅·凯恩']) { k3.owned = true; k3.source = '凯恩同盟移交副本' }
    else if (unlocked.security) { k3.owned = true; k3.source = unlocked.security.source || '暗线截获机要密钥' }
    else if (rb.status === 'sealed') { k3.owned = false; k3.source = '尚未掌握（需执掌保卫部 / 双规凯恩 / 收编克鲁格）' }

    rb.ownedCount = [k1, k2, k3].filter(k => k.owned).length
    rb.canOpenOfficial = rb.status === 'sealed' && rb.ownedCount >= 3
    rb.canForge = rb.status === 'sealed' && rb.ownedCount >= 2 && (ownsDept('secretariat') || ownsDept('propaganda') || !!pawns['克莱尔·温斯顿'] || !!pawns['奥托·韦伯'])
    return rb
  }

  /**
   * 持久化解锁下一把尚未掌握的红匣子密钥，供自由行动奇谋或主席团联名核验调用
   */
  function unlockRedBoxKey(g, sourceText = '自由奇谋暗中截获口令密件') {
    const rb = syncRedBox(g)
    if (!rb?.keys) return null
    const locked = Object.values(rb.keys).find(k => !k.owned)
    if (!locked) return null
    rb.unlocked ??= {}
    rb.unlocked[locked.id] = { source: sourceText }
    syncRedBox(g)
    return rb.keys[locked.id] || locked
  }

  function resolveRedBoxAction(g, mode, roll, receipts = []) {
    const rb = syncRedBox(g)
    const s = g.sd, h = s.主角, pr = h.政治资源, w = s.世界状态, m = s.主席团成员, blocs = s.地方与部门票仓
    if (rb.status !== 'sealed') return { ok: false, reason: '红匣子已经启封处置完毕，无法重复启封。' }

    if (mode === 'forge') {
      if (!rb.canForge) return { ok: false, reason: '暗中篡改遗嘱须至少持有 2 把红匣子密钥，并执掌书记处/宣传部或收编温斯顿/韦伯。' }
      const pawns = g.recruitedPawns || {}
      let forgeDc = 16
      const helpers = []
      if (pawns['克莱尔·温斯顿']) { forgeDc -= 2; helpers.push('温斯顿暗换钢印') }
      if (pawns['奥托·韦伯']) { forgeDc -= 2; helpers.push('韦伯提供原笔迹底稿') }
      if (pawns['塞缪尔·布鲁克斯']) { forgeDc -= 1; helpers.push('布鲁克斯封锁内参风声') }
      const ok = roll('机密', Math.max(10, forgeDc))
      if (ok) {
        rb.status = 'forged_success'
        rb.forged = true
        rb.openedDay = w.天数
        rb.note = '已秘密改写维尔纳红匣子遗嘱正文，将你确立为「唯一法统接班人」（' + (helpers.join(' / ') || '孤身密室作假') + '）。'
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + 18)
        pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 10)
        for (const [k, v] of Object.entries(blocs || {})) v.倾向 = limit((v.倾向 || 0) + 16)
        for (const p of g.provinces || []) p.score = limit((p.score || 0) + 14)
        grantVerifiedDossier(g, '红匣子·先主席指定接班遗嘱（改写本）', Object.keys(m)[0], '经秘密置换钢印与笔迹而成的「维尔纳指定接班人绝密遗嘱」，在全会与主席团具有一锤定音的法统威慑。', '红匣子密室改写', '维尔纳死亡延误疑云', 4, 96)
        receipts.push('【红匣子惊天换诏 · 篡改成功！】依托' + (helpers.join('与') || '精密仿制') + '，你成功改写了维尔纳红匣子遗嘱正文！合法性 +18、政治资本 +10、全部票仓与四省倾向 +14~16！')
      } else {
        rb.status = 'forged_exposed'
        rb.forged = true
        rb.openedDay = w.天数
        rb.note = '暗中篡改红匣子遗嘱时纸墨与火漆破绽当场败露，引发中枢轩然大波！'
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 24)
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 20)
        for (const [n, a] of Object.entries(m)) {
          if (a.状态 === '在任' && !g.pacts?.[n]) a.对玩家态度 = limit((a.对玩家态度 || 0) - 22)
        }
        s.待处理事件 = '【伪造遗嘱败露】你在红匣子遗嘱上的篡改痕迹遭当场识破，主席团炸锅，必须立刻稳控局势！'
        receipts.push('【红匣子篡改败露 · 重大反噬！】钢印与墨迹破绽被当场识破！我方合法性 −24、局势紧张度 +20、所有未结盟委员态度 −22！')
      }
      sync(g)
      return { ok: true, mode: 'forge', succeeded: ok, status: rb.status }
    }

    // 路线 A：三钥合法启封原始遗嘱
    if (!rb.canOpenOfficial) return { ok: false, reason: '合法启封红匣子须集齐全部 3 把核验密钥（当前 ' + rb.ownedCount + '/3）。' }
    rb.status = 'opened_original'
    rb.forged = false
    rb.openedDay = w.天数
    rb.note = '第 ' + w.天数 + ' 天在主席团见证下三钥合法启封维尔纳红匣子，宣读原始政治遗嘱正本，法统大义归位。'
    pr.合法性 = Math.min(100, (pr.合法性 || 0) + 14)
    pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 10)
    for (const [k, v] of Object.entries(blocs || {})) v.倾向 = limit((v.倾向 || 0) + 10)
    for (const p of g.provinces || []) p.score = limit((p.score || 0) + 10)
    for (const a of Object.values(m)) {
      if (a.状态 === '在任') a.阴谋进度 = Math.max(0, (a.阴谋进度 || 0) - 10)
    }
    grantVerifiedDossier(g, '维尔纳红匣子原始遗嘱正本', '凯恩', '三钥合法启封所得的维尔纳原始政治遗嘱：严厉警告任何强力部门不得凌驾于主席团集体领导之上，并要求彻查异常封锁。', '三方核验红匣子正本', '维尔纳死亡延误疑云', 4, 98)
    receipts.push('【三钥合璧 · 合法启封红匣子！】三把核验密钥同时旋开，维尔纳原始政治遗嘱响彻联邦大厦！合法性 +14、政治资本 +10、全部票仓与四省倾向 +10、在任政敌阴谋 −10，获 98% 铁证《维尔纳红匣子原始遗嘱正本》！')
    sync(g)
    return { ok: true, mode: 'official', succeeded: true, status: rb.status }
  }

  // =========================================================================
  // 系统 #5：全联邦电视 / 广播实况讲话（National Broadcast System）
  // =========================================================================
  const BROADCAST_ROUTES = {
    iron_order: {
      id: 'iron_order',
      name: '铁腕维稳 · 紧急秩序演说',
      summary: '以中枢铁腕号令全联邦恢复纪律，强力压制瓦尔登工潮与幕后阴谋，但会推高紧张度。',
      needsTarget: false
    },
    people_reform: {
      id: 'people_reform',
      name: '温和民生 · 配给与地方留成宣言',
      summary: '向全联邦承诺死保面包配给与地方财政留成，大涨合法性与四省倾向，但耗费 6 秘密资金。',
      needsTarget: false
    },
    expose_rival: {
      id: 'expose_rival',
      name: '点名批判 · 公开清算指定政敌',
      summary: '在数千万观众面前点名揭露一名在任政敌的越权行径，重创其威信与阴谋（持有其核验卷宗威力倍增）。',
      needsTarget: true
    },
    external_rally: {
      id: 'external_rally',
      name: '爱国动员 · 白令海强硬示威讲话',
      summary: '将国内视线引向白令海前线，大涨军方代表团与政治资本，但推高罗斯拉维亚战备。',
      needsTarget: false
    }
  }

  function ensureBroadcast(g) {
    if (!g) return null
    if (!g.broadcast) {
      g.broadcast = { usedCount: 0, maxUses: 2, lastDay: 0, history: [] }
    }
    return g.broadcast
  }

  function computeBroadcastPower(g) {
    const h = g.sd?.主角, pr = h?.政治资源 || {}, depts = g.departments || {}, pawns = g.recruitedPawns || {}
    const heroName = h?.姓名 || ''
    let mult = 1.0
    const boosts = []
    if (depts.propaganda?.holder === heroName && (depts.propaganda.mode === 'native' || depts.propaganda.mode === 'concurrent')) {
      mult += 0.25; boosts.push('执掌中央宣传部 +25%')
    }
    const tower = (g.wargameNodes || []).find(n => n.name === '广播塔')
    if (tower && isPlayerWarOwner(tower.owner)) {
      mult += 0.25; boosts.push('掌控中央广播塔 +25%')
    }
    if (pawns['塞缪尔·布鲁克斯']) {
      mult += 0.25; boosts.push('《真理灯塔报》总编协同 +25%')
    }
    if ((pr.合法性 || 0) >= 65) {
      mult += 0.15; boosts.push('高法理声望 +15%')
    }
    return { mult: Math.round(mult * 100) / 100, boosts }
  }

  function resolveBroadcast(g, routeId, targetName, receipts = []) {
    const bc = ensureBroadcast(g)
    const s = g.sd, h = s.主角, pr = h.政治资源, w = s.世界状态, m = s.主席团成员, ext = s.境外态势 || {}, blocs = s.地方与部门票仓
    const route = BROADCAST_ROUTES[routeId]
    if (!route) return { ok: false, reason: '请选择有效的全国讲话定调路线。' }
    if ((w.天数 || 1) < 2) return { ok: false, reason: '国丧第一天仍在筹备治丧通告，第 2 天起方可发起全联邦实况广播讲话。' }
    if (bc.usedCount >= bc.maxUses) return { ok: false, reason: '本局 2 次全国实况广播讲话额度已全部用尽。' }
    if (bc.lastDay && (w.天数 - bc.lastDay) < 2) return { ok: false, reason: '全国广播通道冷却中，须间隔至少 2 天（第 ' + (bc.lastDay + 2) + ' 天起）方可再次讲话。' }

    const power = computeBroadcastPower(g)
    const sc = n => Math.round(n * power.mult)
    const reactions = []

    if (routeId === 'iron_order') {
      ext.瓦尔登工潮 = clamp0100((ext.瓦尔登工潮 || 0) - sc(18))
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 8)
      if (blocs['军方代表团']) blocs['军方代表团'].倾向 = limit(blocs['军方代表团'].倾向 + sc(10))
      if (blocs['中央党务系统']) blocs['中央党务系统'].倾向 = limit(blocs['中央党务系统'].倾向 + sc(10))
      for (const a of Object.values(m)) {
        if (a.状态 === '在任') a.阴谋进度 = Math.max(0, (a.阴谋进度 || 0) - sc(10))
      }
      reactions.push('十月重工与沿海港口急电：戒严通告播发后，罢工串联迅速降温（瓦尔登工潮 −' + sc(18) + '）。')
      reactions.push('国防部与党务代表团表态支持铁腕秩序（各倾向 +' + sc(10) + '），首都街头气氛骤然收紧（紧张度 +8）。')
    } else if (routeId === 'people_reform') {
      pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 6)
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + sc(10))
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - sc(8))
      for (const p of g.provinces || []) {
        p.score = limit((p.score || 0) + sc(12))
        p.loyalty = clamp0100((p.loyalty || 50) + sc(8))
      }
      blocs[local].倾向 = weighted(g)
      reactions.push('四大加盟共和国联名回电：基层面包配给与留成承诺广受欢呼（四省倾向 +' + sc(12) + ' / 忠诚 +' + sc(8) + '）。')
      reactions.push('华盛顿市民街头恐慌情绪显著回落（合法性 +' + sc(10) + '，紧张度 −' + sc(8) + '，拨付应急资金 6）。')
    } else if (routeId === 'expose_rival') {
      if (!targetName || !m[targetName] || m[targetName].状态 !== '在任') {
        return { ok: false, reason: '请选择一名在任主席团委员作为公开点名批判对象。' }
      }
      const hasProof = Object.values(h.机密档案库 || {}).some(f => f.目标 === targetName && f.已核验 && !f.伪造确认 && !f.已销毁)
      const hitMult = hasProof ? 1.35 : 1.0
      const pDrop = Math.round(sc(16) * hitMult)
      const sDrop = Math.round(sc(12) * hitMult)
      m[targetName].威信 = Math.max(0, (m[targetName].威信 || 50) - pDrop)
      m[targetName].阴谋进度 = Math.max(0, (m[targetName].阴谋进度 || 0) - sDrop)
      m[targetName].对玩家态度 = limit((m[targetName].对玩家态度 || 0) - 22)
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + sc(6))
      adjustFear(g, targetName, 14, 4)
      reactions.push('全国电台同步播报对 ' + targetName + ' 的路线批判' + (hasProof ? '（并附播已核验铁证摘要，杀伤暴增！）' : '') + '：对方威信 −' + pDrop + '、阴谋 −' + sDrop + '！')
      reactions.push('我方掌握舆论主动权（合法性 +' + sc(6) + '），' + targetName.split('·').at(-1) + '当场震怒（态度 −22）。')
    } else if (routeId === 'external_rally') {
      ext.罗斯拉维亚战备 = clamp0100((ext.罗斯拉维亚战备 || 0) + 10)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 6)
      pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + sc(8))
      if (blocs['军方代表团']) blocs['军方代表团'].倾向 = limit(blocs['军方代表团'].倾向 + sc(16))
      for (const p of g.provinces || []) {
        if (p.name.includes('五大湖') || p.name.includes('太平洋')) p.score = limit((p.score || 0) + sc(8))
      }
      blocs[local].倾向 = weighted(g)
      reactions.push('太平洋舰队与近卫军官兵通电请战（军方代表团 +' + sc(16) + '、政治资本 +' + sc(8) + '）。')
      reactions.push('罗斯拉维亚远东司令部随即提高戒备级别（白令海战备 +10、紧张度 +6）。')
    }

    bc.usedCount += 1
    bc.lastDay = w.天数
    const entry = {
      day: w.天数,
      turn: (g.turn || 0) + 1,
      route: routeId,
      title: route.name,
      target: targetName || '',
      power: power.mult,
      boosts: power.boosts,
      reactions
    }
    bc.history = [...(bc.history || []), entry].slice(-6)
    receipts.push('【全联邦电视/广播实况讲话 · ' + route.name + '（声量 ' + Math.round(power.mult * 100) + '%）】' + reactions.join(' '))
    sync(g)
    return { ok: true, entry }
  }

  // =========================================================================
  // 系统 #3：第 7 天（及第 5–6 天）中央全会三阶段决战预览与底牌博弈
  // =========================================================================
  function previewPlenum(g) {
    const s = g.sd, h = s.主角, pr = h.政治资源 || {}, w = s.世界状态, m = s.主席团成员 || {}, blocs = s.地方与部门票仓 || {}
    const earlyPlenum = (w.天数 || 1) < 7
    const delegations = []
    let estYes = 0
    for (const [k, v] of Object.entries(blocs)) {
      if (k === local) continue
      const terrorBonus = (g.bloodPurgeMode && (pr.军警控制 || 0) >= 65) ? 10 : 0
      const score = limit((v.倾向 || 0) - (earlyPlenum ? 10 : 0) + terrorBonus)
      const yes = Math.round((v.席位 || 0) * Math.max(0.08, Math.min(0.95, 0.5 + score / 145)))
      estYes += yes
      delegations.push({ name: k, seats: v.席位, score, estYes: yes })
    }
    for (const p of g.provinces || []) {
      const score = limit((p.score || 0) - (earlyPlenum ? 10 : 0))
      const yes = Math.round((p.seats || 0) * Math.max(0.08, Math.min(0.95, 0.5 + score / 145)))
      estYes += yes
      delegations.push({ name: p.name, seats: p.seats, score, estYes: yes })
    }

    // 找出头号竞选对手（在任、未结盟且威信最高）
    const activeRivals = Object.entries(m)
      .filter(([n, a]) => a.状态 === '在任' && !g.pacts?.[n])
      .sort((a, b) => ((b[1].威信 || 50) - (b[1].对玩家态度 || 0) * 0.4) - ((a[1].威信 || 50) - (a[1].对玩家态度 || 0) * 0.4))
    const topRival = activeRivals[0]?.[0] || ''
    const rivalAttack = topRival
      ? topRival.split('·').at(-1) + ' 准备在全会质询环节发难，质疑你的' + ((pr.合法性 || 0) < 60 ? '程序合法性' : (w.局势紧张度 || 0) >= 65 ? '高压戒严手段' : '执政根基与地方稳控') + '（预计撬走 6~10 票）'
      : '主席团内强敌均已清除或结盟，仅余部分摇摆地方代表在观望你的施政纲领。'

    const rb = syncRedBox(g)
    const verifiedFiles = Object.entries(h.机密档案库 || {})
      .filter(([, f]) => !f.已使用 && !f.已销毁 && f.已核验 && !f.伪造确认)
      .sort((a, b) => (b[1].可信度 || 0) - (a[1].可信度 || 0))
    const bestFile = verifiedFiles[0]?.[0] || ''

    const trumps = [
      {
        id: 'trump_redbox',
        name: '当庭宣读维尔纳红匣子遗嘱',
        available: rb.status === 'opened_original' || rb.status === 'forged_success',
        reason: rb.status === 'sealed' ? '须先启封红匣子（3 钥合法启封或 2 钥篡改）' : rb.status === 'forged_exposed' ? '遗嘱篡改已败露，无法使用' : '已启封可用！全会法统大义震慑全场',
        effect: '全会全团倾向大幅提振（预估逆转 +10~14 票）'
      },
      {
        id: 'trump_dossier',
        name: '终局甩出已核验王炸铁证',
        available: !!bestFile,
        reason: bestFile ? '将当场公开《' + bestFile + '》直击对手要害' : '档案库暂无未公开的已核验卷宗',
        effect: '彻底压垮对手质询，夺回摇摆代表（预估 +9~13 票）'
      },
      {
        id: 'trump_cabinet',
        name: '临场许诺「部长会议 / 地方留成」换倒戈',
        available: (pr.政治资本 || 0) >= 10 || (pr.秘密资金 || 0) >= 10,
        reason: '耗费 10 政治资本（不足则扣 10 秘密资金）定向收编摇摆团',
        effect: '强制拉拢最摇摆的两个代表团翻红（预估 +8~12 票，附加妥协条款）'
      },
      {
        id: 'trump_appeal',
        name: '脱稿法统演说 · 诉诸 1933 元勋传统',
        available: true,
        reason: '无资源门槛，发起终局「威望」高燃检定（DC 13）',
        effect: '检定成功全场起立鼓掌（预估 +7~11 票），失败则稳守基本盘'
      }
    ]

    return { earlyPlenum, estYes, gap: Math.max(0, 61 - estYes), delegations, rivalLeader: topRival, rivalAttack, bestFile, trumps }
  }

  function applyPlenumShowdown(g, b, roll, receipts = [], earlyPlenum = false) {
    const pv = previewPlenum(g)
    const s = g.sd, h = s.主角, pr = h.政治资源, m = s.主席团成员
    const trumpId = String(b?.plenumTrump || 'trump_appeal')
    const delegationAdjust = {}
    let globalShift = 0
    let trumpLabel = '脱稿法统演说'
    let trumpOutcome = ''

    // 头号对手先在全会质询压低票仓
    if (pv.rivalLeader) {
      globalShift -= 8
      receipts.push('【全会阶段① · 对手发难】' + pv.rivalAttack + '（全会初始风向 −8）。')
    }

    if (trumpId === 'trump_redbox' && (g.redBox?.status === 'opened_original' || g.redBox?.status === 'forged_success')) {
      trumpLabel = g.redBox.forged ? '宣读红匣子指定接班遗嘱（密改本）' : '宣读维尔纳红匣子原始遗嘱'
      globalShift += g.redBox.forged ? 26 : 22
      trumpOutcome = '红匣子遗嘱震慑全场 120 席代表，对手质询瞬间瓦解（全会风向 +' + (g.redBox.forged ? 26 : 22) + '）！'
    } else if (trumpId === 'trump_dossier' && pv.bestFile && h.机密档案库?.[pv.bestFile]) {
      const f = h.机密档案库[pv.bestFile]
      f.已使用 = true; f.状态 = '已公开'
      trumpLabel = '当场甩出绝密铁证《' + pv.bestFile + '》'
      globalShift += 20
      if (f.目标 && m[f.目标]) m[f.目标].威信 = Math.max(0, (m[f.目标].威信 || 50) - 18)
      trumpOutcome = '铁证当庭投影公映，全场哗然，对手阵营当场分裂（全会风向 +20）！'
    } else if (trumpId === 'trump_cabinet' && ((pr.政治资本 || 0) >= 10 || (pr.秘密资金 || 0) >= 10)) {
      if ((pr.政治资本 || 0) >= 10) pr.政治资本 -= 10
      else pr.秘密资金 -= 10
      trumpLabel = '临场许诺内阁与地方财政特许'
      const sortedSwing = [...pv.delegations].sort((a, c) => Math.abs(a.score) - Math.abs(c.score)).slice(0, 2)
      sortedSwing.forEach(d => { delegationAdjust[d.name] = 28 })
      globalShift += 10
      g.motion ??= { title: '全会接班协议', clauses: [] }
      g.motion.clauses = [...(g.motion.clauses || []), '全会临场财政与内阁席位特许承诺']
      trumpOutcome = '成功策反摇摆代表团「' + sortedSwing.map(d => d.name).join('、') + '」整团临场倒戈！'
    } else {
      trumpLabel = '脱稿法统演说 · 诉诸 1933 元勋传统'
      const ok = roll('威望', 13)
      if (ok) {
        globalShift += 18
        trumpOutcome = '演说铿锵有力、赢得全场经久不息的掌声，摇摆代表纷纷倒向我方（全会风向 +18）！'
      } else {
        globalShift += 4
        trumpOutcome = '演说虽稳住了核心基本盘，但未能彻底打消保守代表疑虑（全会风向 +4）。'
      }
    }

    receipts.push('【全会阶段② · 终局底牌·' + trumpLabel + '】' + trumpOutcome)
    return {
      baseEstYes: pv.estYes,
      rivalLeader: pv.rivalLeader,
      rivalAttack: pv.rivalAttack,
      trumpId,
      trumpLabel,
      trumpOutcome,
      globalShift,
      delegationAdjust
    }
  }

  // =========================================================================
  // 系统 #6：《1975–1985 十年后日谈》编年史、棋子去向与 12 枚冷战历史勋章
  // =========================================================================
  function buildDecadeChronicle(g, ending, won, regionalCrisis, foreignCrisis, rb) {
    const h = g.sd.主角, short = h.姓名.split('·').at(-1), faction = h.派系 || '中枢派系'
    if (!won) {
      return [
        { year: '1975 · 权力洗牌', text: '国丧落幕后的华盛顿迅速完成新一轮人事清洗。你的派系文件被封存入灰楼地下档案库，旧部或被调往边疆矿区，或被迫签下立场检讨。' },
        { year: '1979 · 体制阵痛', text: '失去平衡的联邦中枢在能源配给与四大加盟共和国分权争执中反复震荡，1974 年那七个雪夜成了党史学者讳莫如深的转折点。' },
        { year: '1985 · 历史回响', text: '十年后解密的内部简报重新提及' + short + '的名字——有人叹息一步之差，也有人认为那场风暴从维尔纳倒下的凌晨 03:17 起便已注定。' }
      ]
    }
    const y1975 = ending.id === 'bloody_presidium'
      ? '在血色国丧的震慑余波中，' + short + '于 1975 年春成立直属最高主席的「特别清查委员会」，各级干部人人自危，无人敢对中枢政令提出半句异议。'
      : rb.status === 'forged_success'
      ? '凭借「红匣子遗嘱」的至高法统，' + short + '在 1975 年春雷厉风行完成部长会议与书记处大改组；只有极少数知情者被永远封口，密匣原件沉入最高绝密保险库。'
      : rb.status === 'opened_original'
        ? '在三方密钥启封的维尔纳原始遗嘱加持下，' + short + '于 1975 年平稳完成政权交接，' + faction + '迅速确立核心施政路线。'
        : short + '正式入主联邦大厦最高办公室，1975 年起依据全会纲领重塑中枢权力格局，逐步消化七日国丧留下的派系裂痕。'
    const y1979 = ending.id === 'bloody_presidium'
      ? '1979 年，长期高压肃反造成大批技术官僚与科学家沉默或外逃，重工业增速放缓，但保卫部与卫戍部队把华盛顿守得铁桶一般。'
      : regionalCrisis
      ? '1979 年，五大湖与外围加盟共和国爆发激烈的财政留成博弈，华盛顿被迫签署《新联邦分权协定》，勉强维系住名义上的统一版图。'
      : foreignCrisis
        ? '1979 年，白令海冰线与欧陆工潮再度掀起冷战寒流，联邦依靠重工业战备体制硬生生顶住外部封锁，但国内消费品配给长期紧绷。'
        : '1979 年，四大加盟共和国铁路网与工业联合体步入稳定期，华盛顿借着和平过渡红利启动了五年统筹规划，社会秩序趋于稳固。'
    const y1985 = ending.id === 'bloody_presidium'
      ? '1985 年，' + short + '依旧以无人能撼动的铁腕统治着新大陆联邦。史学家在暗中将这十年称为「寂静的十年」——红木长桌再无争吵，也再无敢说真话的人。'
      : ending.tier === 'S'
      ? '1985 年，后世史家将这十年称为「' + short + '黄金十年」——那场 1974 年冬夜的七日权力真空，终以铁腕与法统的双重胜利载入新大陆联邦正史。'
      : ending.tier === 'A'
        ? '1985 年，主席团集体领导制度历经十年考验得以延续，联邦避免了血腥内耗，却也始终在多派妥协的钢丝上谨慎前行。'
        : '1985 年，尽管' + short + '稳坐最高位十年，但戒严惯性与派系暗流始终如影随形，新一代中枢接班人的暗战又在红木长桌下悄然酝酿。'
    return [
      { year: '1975 · 新政奠基', text: y1975 },
      { year: '1979 · 十年拐点', text: y1979 },
      { year: '1985 · 史笔定评', text: y1985 }
    ]
  }

  const PAWN_EPILOGUE_MAP = {
    '亚瑟·霍普金斯': ['升任中央卫生与保健委员会第一副主席，获准将全家迁入华盛顿特护别墅。', '因卷入维尔纳抢救证词风波被迫提前退休，隐居东部海滨小镇。'],
    '沃尔特·芬奇': ['执掌联邦国家电信安全总局，红色加密总机网在其手中扩建至全国四省。', '在总机审计案中被调离核心岗位，拿骚秘密账户始终成谜。'],
    '理查德·曼宁': ['晋升联邦国防部长兼总参谋长，成为新政权最坚定的军方压舱石。', '坚持军队国家化立场，在 1976 年的军改中体面退役撰写战史。'],
    '雷蒙德·道尔': ['由首都警察局长破格提拔为内务秩序总署署长，牢牢掌控华盛顿治安。', '在整顿黑市风波中顺势辞职，凭多年人脉转任地方顾问。'],
    '克莱尔·温斯顿': ['正式晋升中央书记处办公厅主任，成为新任最高主席最信赖的机要大管家。', '因掌握过多高层密档被调往国家历史档案馆担任馆长。'],
    '马丁·克鲁格': ['升任首都卫戍司令，将内卫旅一团整编为直属主席团的铁血近卫团。', '在强力部门改组中调往西部边境戍守。'],
    '弗兰克·哈特曼': ['接任近卫装甲一师师长，晋升中将军衔，成为新军方少壮派核心。', '因未能在危局中力挽狂澜，转任装甲兵学院教官。'],
    '爱德华·斯特林': ['出任联邦财政部长，稳稳把守国库闸门与外汇储备。', '在审计风波后被调任国有银行副行长。'],
    '卡门·瓦尔德斯': ['连任墨西哥湾第一书记并增补进入主席团候补席位，风光无两。', '退守新奥尔良港，在地方与中央的博弈中继续周旋。'],
    '乔治·米勒': ['当选全联邦总工会主席，推动写入《重工业工人保障法案》。', '带领十月重工老工人坚守工厂自治委员会，成为地方硬骨头。'],
    '亨利·范德堡': ['获准在华盛顿设立西欧银团常驻代表处，继续左右大西洋暗账。', '趁夜色乘外交专机撤离新大陆，从此销声匿迹。'],
    '扬·科瓦尔斯基': ['促成华盛顿与欧陆红星签署工团缓和协定，成为跨海工运传奇人物。', '返回格但斯克造船厂，继续投身波涛汹涌的欧陆工潮。'],
    '罗伯特·哈兰': ['晋升联邦交通与铁路部长，主持贯通四大共和国的电气化干线。', '留守大平原共和国，紧握中部粮仓与铁路筹码。'],
    '海伦·帕克': ['兼任太平洋海防委员会副主席，将西海岸港口打造成对外贸易枢纽。', '在太平洋沿岸强化地方海防，成为华盛顿不敢轻视的西岸大员。'],
    '维克多·索科洛夫': ['出任中央监察委员会主席，主持修订《联邦主席团程序法典》。', '坚持法理原则递交辞呈，成为党内备受敬重的法学元老。'],
    '塞缪尔·布鲁克斯': ['升任联邦国家新闻出版署署长，《真理灯塔报》成为新政权第一喉舌。', '卸任总编辑，晚年出版轰动一时的冷战新闻回忆录。'],
    '戴安娜·克罗斯': ['正式出任联邦外交部长，在 1977 年主持签署《白令海战略缓和条约》。', '转任驻日内瓦高级外交代表，继续在冷战夹缝中穿梭斡旋。'],
    '奥托·韦伯': ['获颁联邦荣誉勋章，主持整理《维尔纳全集》与一号官邸历史档案。', '带着对先主席的怀念悄然离京，带走了红匣子背后最后的秘密。']
  }

  function buildPawnFates(g, won) {
    const rec = Object.keys(g.recruitedPawns || {})
    return rec.slice(0, 6).map(name => {
      const pair = PAWN_EPILOGUE_MAP[name] || ['在新一轮中枢人事洗牌中获得重用，成为你的得力干将。', '在新旧交替的风暴中低调隐退，保全了自身与家人。']
      return {
        name,
        role: PAWN_SPECS[name]?.role || '中枢暗线',
        detail: won ? pair[0] : pair[1]
      }
    })
  }

  const scenarios = [
    ['权力真空','依照原有局势进入国丧期。'],
    ['遗嘱疑云','开启死因专案。两份交接记录相互矛盾，红匣子是核查遗嘱的关键。'],
    ['刺刀下的首都','军方控制三号桥和电话总局，紧张度升至 63。'],
    ['破产的联邦','西欧金融渗透升至 78，秘密资金减半，地方支持下降。'],
    ['红色风暴','瓦尔登工潮升至 80，地方铁路与劳工形势恶化。'],
    ['叛徒就在其中','一名委员与境外秘密联络。成功调查该委员可揭露联络网，降低渗透。'],
    ['最后的四十八小时','第六天，距国丧结束仅剩 48 小时，尚未取得授权。'],
    ['风暴前夜','20:00 最高主席维尔纳仍在任。四个时段后进入七日国丧，期间擅调武装将遭严惩。']
  ]
  const objectives = [
    ['取得主席团授权','合法性达到 72'],
    ['核验两份有效卷宗','掌握三枚红匣子密钥或合法启封'],
    ['军警控制达到 65','控制两处首都据点或平定政变'],
    ['西欧金融渗透低于 40','政治资本达到 65'],
    ['发表全国讲话','瓦尔登工潮低于 40'],
    ['维持两份盟约','局势紧张度不超过 50'],
    ['五大湖支持度达到 30','地方代表中至少三地支持度为正']
  ]
  // Only the starting position is seeded. Subsequent checks use the usual dice.
  function setupCampaign(g,names,b,seed,id) {
    const scenario=Number(b.scenario)||0
    if(!Number.isInteger(scenario)||!scenarios[scenario])throw Error('未知剧本')
    let state=2166136261
    for(const c of seed)state=Math.imul(state^c.charCodeAt(0),16777619)
    const draw=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return Math.floor(state/4294967296*n)}
    const s=g.sd,w=s.世界状态,e=s.境外态势,p=s.主角.政治资源
    g.career={id,scenario,seed,shuffle:!!b.shuffle,purges:[],captured:false,allies:[],ruptures:[]}
    if(scenario===1||b.mystery===true)g.caseKey=draw(b.caseCount||5)
    if(scenario===6)Object.assign(w,{天数:6,治丧倒计时小时:48,当前阶段:'全会前夕',当前纪元:'国丧第六天'})
    ensure(g,names)
    if(b.shuffle){
      for(const d of Object.values(g.departments))d.loyalty=35+draw(41)
      const actors=Object.keys(s.主席团成员)
      createInvestigationDossier(g,actors[draw(actors.length)],draw)
      for(const l of g.links)l.trust=limit(l.trust+draw(31)-15)
      const l=g.links[draw(g.links.length)]
      Object.assign(l,{allied:true,alliedUntil:5,trust:35,covert:true})
      for(const a of Object.values(s.主席团成员))a.对玩家态度=limit(a.对玩家态度+draw(21)-10)
      for(const bloc of Object.values(s.地方与部门票仓))bloc.倾向=limit(bloc.倾向+draw(25)-12)
      for(const r of g.provinces)r.score=limit(r.score+draw(25)-12)
    }
    if(scenario===1){
      g.story={records:[],clues:[],promises:[],trail:['交接簿称遗嘱已入柜，警卫日志却记载交接中止。']}
      g.redBox.note=g.story.trail[0]
      for(const [k,source,summary] of [['遗嘱交接簿','中央书记处','机要员签字确认原件已入柜。'],['官邸警卫日志','近卫值班室','交接途中奉命中止，未见原件入柜。']]){
        s.主角.机密档案库[k]={摘要:summary,来源:source,可信度:60,目标:'',已使用:false,已销毁:false,状态:'在库',已核验:false,关联人物:[],时间:'国丧前夜'}
      }
    }
    if(scenario===2){
      w.局势紧张度=63
      for(const node of ['三号桥','电话总局'])s.战区[node]={归属:'军方警备队'}
    }
    if(scenario===3){e.西欧金融渗透=78;p.秘密资金=Math.floor(p.秘密资金/2)
      for(const r of g.provinces)r.score=limit(r.score-20)}
    if(scenario===4){e.瓦尔登工潮=80
      for(const r of g.provinces){r.labor=Math.min(29,r.labor);r.rail=Math.max(0,r.rail-25)}}
    if(scenario===5){
      const pool=Object.keys(s.主席团成员)
      g.mole=pool[draw(pool.length)]
      e.西欧金融渗透=60
    }
    // Persist the scenario pressure in the world state used by the first turn.
    const pressure=[
      '治丧主持一席悬空，书记处等待各席就议程表态。',
      '书记处称遗嘱已入柜，警卫日志记载交接中止。红匣仍未开启。',
      '军方已控制三号桥与电话总局，首都通行与通信受到管制。',
      '秘密资金减半，地方补贴告急，西欧财团提出附带条件的贷款。',
      '瓦尔登工潮扩散，工业区铁路运输受阻，工人要求中央直接谈判。',
      '七席专用密钥曾被用于境外通信，联络人身份未知。',
      '距国丧期满仅余四十八小时，主席团授权仍未通过。',
      '最高主席逝世，前夜命令与人事安排继续有效。'
    ][scenario]
    w.政治气候=(w.天数===1?'死讯封锁。':'讣告已公开。')+pressure
    if(scenario===1)w.遗嘱与密档状态=pressure
    if([3,4,5].includes(scenario))e.最新外情=pressure
    if(scenario===4)for(const r of g.provinces)r.routeStatus='铁路受工潮阻滞，代表团等候调度'
    if(scenario===6)w.时刻='上午 10:00'
    s.地方与部门票仓[local].倾向=weighted(g)
    return g
  }
  function careerReport(g){
    const s=g.sd,p=s.主角.政治资源,e=s.境外态势||{},w=s.世界状态,c=g.career||{}
    const owned=Object.values(g.departments||{}).filter(d=>d.holder===s.主角.姓名).length
    const allies=Object.keys(g.pacts||{}).length,nodes=countPlayerWarNodes(g)
    const yes=g.lastPlenumReport?.yes??null
    const won=['S','A','B'].includes(g.ending?.tier)
    const title=g.ending?.id==='military_junta_seizure'?'军管委员会摄政者':won?'联邦总书记':g.end?'任期结束':g.ratified?'候任总书记':
      owned>=2&&p.军警控制>=65&&g.auth?'实际最高领导人':g.auth?'代理主席':
      allies>=2?'中央实力派':owned>=2?'实权委员':'主席团委员'
    const tests=[
      [!!g.auth,p.合法性>=72],
      [Object.values(s.主角.机密档案库||{}).filter(f=>f.已核验&&!f.已销毁&&!f.伪造确认).length>=2,g.redBox?.ownedCount>=3||g.redBox?.status==='opened_original'],
      [p.军警控制>=65,nodes>=2||g.endgameCoup?.result==='defeated'],
      [e.西欧金融渗透<40,p.政治资本>=65],
      [g.broadcast?.usedCount>0,e.瓦尔登工潮<40],
      [allies>=2,w.局势紧张度<=50],
      [g.provinces?.[0]?.score>=30,(g.provinces||[]).filter(r=>r.score>0).length>=3]
    ][g.i]||[]
    const fulfilled=tests.length===2&&tests.every(Boolean)
    const legacy=fulfilled?['法统守护者','档案守门人','首都卫士','财政改革者','工人代言人','共治倡议者','地方自治派'][g.i]:
      g.i===4&&e.瓦尔登工潮>=70?'背离工人运动':owned>=3?'集权派':allies>=2?'联盟政治家':nodes>=2?'军事强人':'务实派'
    return {title,owned,allies,nodes,yes,won,legacy,fulfilled,goal:goals[g.i],tests,criteria:objectives[g.i],
      pawns:Object.keys(g.recruitedPawns||{}).length,purges:c.purges?.length||0,
      coup:g.endgameCoup?.result==='defeated',scenario:scenarios[c.scenario||0][0]}
  }
  function auditSnapshot(g){
    const s=g.sd,p=s.主角.政治资源
    const office=careerReport(g)
    return {全会预估:previewPlenum(g).estYes,政治地位:office.title,授权:g.auth?'已获':'待定',纲领进度:office.tests.filter(Boolean).length+'/2',首都据点:office.nodes,
      盟约:office.allies,收编人物:office.pawns,工潮:s.境外态势?.瓦尔登工潮,金融渗透:s.境外态势?.西欧金融渗透,战备:s.境外态势?.罗斯拉维亚战备,
      合法性:p.合法性,政治资本:p.政治资本,军警控制:p.军警控制,秘密资金:p.秘密资金,紧张度:s.世界状态.局势紧张度,
      ...Object.fromEntries(Object.entries(g.departments||{}).map(([k,d])=>[DEPT_SPECS[k]?.name||k,d.holder||'空缺'])),
      ...Object.fromEntries(Object.entries(s.主席团成员).map(([n,a])=>[n.split('·').at(-1)+'态度',a.对玩家态度]))}
  }


  const MEDAL_SPECS = [
    { id: 'iron_law', name: '法统独尊', icon: '★', desc: '达成任意 S 级真结局通关' },
    { id: 'bloodless_crown', name: '不流血的加冕', icon: '🕊', desc: '未攻占任何首都军推节点且全会过半当选' },
    { id: 'midnight_crusher', name: '折断政变刺刀', icon: '⚔', desc: '粉碎终局午夜武装政变并稳固政权' },
    { id: 'redbox_keeper', name: '红匣子守钥人', icon: '🗝', desc: '集齐三方密钥合法启封先主席原始遗嘱' },
    { id: 'redbox_forger', name: '窃国换诏', icon: '🖋', desc: '成功暗中篡改维尔纳红匣子遗嘱且未被识破' },
    { id: 'voice_of_union', name: '红星之声', icon: '📻', desc: '发动全联邦电视/广播实况讲话改写局势' },
    { id: 'plenum_comeback', name: '全会惊天翻盘', icon: '🏛', desc: '在中央全会基本盘不足 61 票时靠终局底牌逆转胜出' },
    { id: 'chessmaster', name: '中枢棋手', icon: '♟', desc: '单局收编至少 6 枚中枢实权棋子' },
    { id: 'dept_monopoly', name: '大权独揽', icon: '🎖', desc: '同时执掌或兼任至少 3 个中央核心部门权力卡' },
    { id: 'purge_master', name: '铁腕清场', icon: '⚖', desc: '单局依法隔离审查至少 2 名主席团政敌' },
    { id: 'crisis_tamer', name: '定海神针', icon: '🧭', desc: '获胜时白令海、瓦尔登与西欧渗透均低于 40' },
    { id: 'doomsday_witness', name: '末日见证者', icon: '☢', desc: '见证任意 1 个外患崩盘隐藏结局' },
    { id: 'iron_executioner', name: '血色肃反', icon: '🩸', desc: '在单局内物理清除至少 1 名主席团政敌并最终执掌最高权力' },
    { id: 'coverup_architect', name: '完美封口', icon: '🕯', desc: '实施秘密处决并成功完成死因定性与证人封口，直至终局未被揭穿' }
  ]

  function computeEarnedMedals(g, ending) {
    const out = []
    const won = ending && (ending.tier === 'S' || ending.tier === 'A' || ending.tier === 'B')
    const ext = g.sd?.境外态势 || {}
    const heroName = g.sd?.主角?.姓名 || ''
    const ownedDepts = Object.values(g.departments || {}).filter(d => d.holder === heroName && (d.mode === 'native' || d.mode === 'concurrent')).length
    const purgedCount = g.career?.purges?.length || 0
    const execList = Object.values(g.executions || {})

    if (ending?.tier === 'S') out.push('iron_law')
    if (won && g.ratified && g.career?.captured===false && countPlayerWarNodes(g) === 0) out.push('bloodless_crown')
    if (g.endgameCoup?.result === 'defeated') out.push('midnight_crusher')
    if (g.redBox?.status === 'opened_original') out.push('redbox_keeper')
    if (g.redBox?.status === 'forged_success') out.push('redbox_forger')
    if ((g.broadcast?.usedCount || 0) >= 1) out.push('voice_of_union')
    if (g.lastPlenumReport?.comeback) out.push('plenum_comeback')
    if (Object.keys(g.recruitedPawns || {}).length >= 6) out.push('chessmaster')
    if (ownedDepts >= 3) out.push('dept_monopoly')
    if (purgedCount >= 2) out.push('purge_master')
    if (won && (ext.罗斯拉维亚战备 || 0) < 40 && (ext.瓦尔登工潮 || 0) < 40 && (ext.西欧金融渗透 || 0) < 40) out.push('crisis_tamer')
    if (['bering_war_collapse', 'labor_strike_collapse', 'finance_default_collapse', 'treason_purge_collapse'].includes(ending?.id)) out.push('doomsday_witness')
    if (won && execList.length >= 1) out.push('iron_executioner')
    if (won && execList.some(x => x && x.mode === 'secret' && !x.exposed && x.coverStory && x.coverStory !== 'pending')) out.push('coverup_architect')
    return out
  }

  /** 对特供礼单、拿骚外汇账户与灰色黑金敏感度极高的中枢棋子 */
  const GREEDY_PAWNS = [
    '亚瑟·霍普金斯',
    '沃尔特·芬奇',
    '雷蒙德·道尔',
    '爱德华·斯特林',
    '亨利·范德堡',
    '卡门·瓦尔德斯'
  ]

  /**
   * 执行秘密资金 0-AP 地下调拨操作（支持撤销）：
   * - hire_agents：暗钱雇佣外围暗桩与便衣线人（−10 秘密资金 → 军警控制 +7，每日限 1 次）
   * - wipe_traces：拿骚/灰楼暗线销毁密电（−12 秘密资金 → 通敌留痕 −20，西欧金融渗透 −5）
   */
  function execFundOperation(g, fundOp) {
    const s = g.sd, h = s.主角, w = s.世界状态, pr = h.政治资源 || {}
    s.境外态势 ??= {}
    const ext = s.境外态势
    g.fundCooldowns ??= {}
    if (fundOp === 'hire_agents') {
      if (g.fundCooldowns.hireDay === w.天数) throw Error('今日（第 ' + w.天数 + ' 天）已秘密招募过一批外围暗桩，请明日再启用该暗线')
      if ((pr.秘密资金 || 0) < 10) throw Error('秘密资金不足 10 点（当前 ' + (pr.秘密资金 || 0) + ' 点）')
      pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 10)
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 7)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 2)
      g.fundCooldowns.hireDay = w.天数
      return {
        op: 'hire_agents',
        title: '暗钱雇佣外围暗桩 · 0 AP',
        summary: '通过秘密经费在灰楼外围与首都警备区发展了一批可控线人与行动班子：秘密资金 −10，军警控制 +7，紧张度 +2。',
        notes: ['秘密资金 −10', '军警控制 +7', '局势紧张度 +2', '明日（第 ' + ((w.天数 || 1) + 1) + ' 天）可再次激活']
      }
    }
    if (fundOp === 'wipe_traces') {
      const curTrace = Number(ext.通敌留痕 || 0)
      if (curTrace <= 0) throw Error('当前通敌留痕为 0，无需花费秘密资金销毁密电')
      if ((pr.秘密资金 || 0) < 12) throw Error('秘密资金不足 12 点（当前 ' + (pr.秘密资金 || 0) + ' 点）')
      pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 12)
      const drop = Math.min(curTrace, 20)
      ext.通敌留痕 = clamp0100(curTrace - drop)
      ext.西欧金融渗透 = clamp0100((ext.西欧金融渗透 || 0) - 5)
      return {
        op: 'wipe_traces',
        title: '暗线销毁密电 · 0 AP',
        summary: '通过拿骚与中枢暗线买通转接员及档案封存人，成功烧毁并抹除了跨境秘密电报原件：秘密资金 −12，通敌留痕 −' + drop + '，西欧渗透 −5。',
        notes: ['秘密资金 −12', '通敌留痕 −' + drop, '西欧金融渗透 −5']
      }
    }
    throw Error('未知的秘密资金调拨指令')
  }

  /**
   * 终局后日谈：上台后执政纲领五轴配置与四章编年史元数据
   */
  const GOVERNANCE_PLATFORMS = {
    axes: [
      {
        id: 'politics',
        title: '政治与党政体制',
        desc: '决定新届中央书记处、主席团与全会权责分配的核心制度架构',
        options: [
          { id: 'central_iron', label: '强化中枢集权', summary: '由书记处与最高主席统揽党政军终审权，压减多头否决，建立强核心垂直体制。' },
          { id: 'collective_rule', label: '恢复集体领导', summary: '将重大人事与军警调动重新纳入主席团联署与任期制，避免一人独断的体制回潮。' },
          { id: 'cyber_technocracy', label: '全国计算统筹', summary: '重启 1967 年搁置的全国计算统筹网，让跨部门数据总台与技术官僚取代派系暗箱。' },
          { id: 'grassroots_rectify', label: '整风与工人监督', summary: '在《真理灯塔报》与各大联合厂推行整风反特权，引入产业工人代表列席审查委员会。' }
        ]
      },
      {
        id: 'economy',
        title: '经济与民生路线',
        desc: '塑造未来十年四大加盟共和国、钢煤铁路网与物资配给秩序的走向',
        options: [
          { id: 'heavy_plan', label: '重工军备优先', summary: '维持高度指令性五年计划，集中全国钢煤与电力投资于军工复合体与重型机械。' },
          { id: 'mixed_reform', label: '务实混合试点', summary: '扩大企业财务自主与新奥尔良外贸试点，以有限市场激励打破计划配给僵化。' },
          { id: 'livelihood_first', label: '民生配给倾斜', summary: '大规模裁撤高干特供体系，把预算和外汇优先投入住宅、谷物供应与日用轻工。' },
          { id: 'regional_compact', label: '联邦分权契约', summary: '大幅提高四大加盟共和国财政留成与铁路调度自治权，以地方实惠换取政治效忠。' }
        ]
      },
      {
        id: 'security',
        title: '军警与保卫部体制',
        desc: '划定灰楼、内卫部队与近卫装甲师在和平时期的权限红线',
        options: [
          { id: 'clip_mgb', label: '拆解灰楼独大', summary: '将保卫部监听与审查权切割移交党内法制复核机构，严禁内卫体系独立绕过书记处抓人。' },
          { id: 'iron_shield', label: '维持高压专政', summary: '保留强力部门先斩后奏特权与全面技术监听，将首都安全秩序置于一切争论之上。' },
          { id: 'military_reform', label: '职业化军改整编', summary: '把近卫重装部队调离首都政治舞台，重申野战军聚焦白令海与边疆防务的非政治化原则。' }
        ]
      },
      {
        id: 'diplomacy',
        title: '对外与冷战方略',
        desc: '回应罗斯拉维亚、瓦尔登红星运动与西欧金融财团的长期战略选择',
        options: [
          { id: 'bering_detente', label: '白令海务实缓和', summary: '与罗斯拉维亚谈判划定海空接触降温机制，压缩超额军备预算专心国内建设。' },
          { id: 'red_offensive', label: '强硬遏制与输出', summary: '以硬实力巡航白令海并全力声援瓦尔登左翼运动，在欧陆与大洋抢占意识形态攻势。' },
          { id: 'west_credit', label: '审慎引入西欧信贷', summary: '用受控的西欧设备信贷与港口贸易补充外汇短板，以经济杠杆制衡北方军事压力。' }
        ]
      },
      {
        id: 'rivalsPolicy',
        title: '旧同僚与政敌处置',
        desc: '定调后维尔纳时代高层的清算深度、退场体面与政治和解尺度',
        options: [
          { id: 'purge_thorough', label: '彻底清算追责', summary: '对国丧期间违宪密谋者与失职派系一查到底并移交特别法庭，永绝中枢翻案后患。' },
          { id: 'honorable_retire', label: '体面退居二线', summary: '保留落败元老的退休待遇、别墅与象征性荣誉头衔，换取各大系统的平稳交接。' },
          { id: 'coopt_balance', label: '留用分化制衡', summary: '吸收务实反对派与前同僚技术班底入阁戴罪立功，在红木长桌下维持可控派系平衡。' }
        ]
      }
    ],
    roleDefaults: {
      0: { politics: 'central_iron', economy: 'heavy_plan', security: 'clip_mgb', diplomacy: 'bering_detente', rivalsPolicy: 'coopt_balance' },
      1: { politics: 'central_iron', economy: 'heavy_plan', security: 'iron_shield', diplomacy: 'red_offensive', rivalsPolicy: 'purge_thorough' },
      2: { politics: 'central_iron', economy: 'heavy_plan', security: 'iron_shield', diplomacy: 'red_offensive', rivalsPolicy: 'purge_thorough' },
      3: { politics: 'cyber_technocracy', economy: 'mixed_reform', security: 'clip_mgb', diplomacy: 'west_credit', rivalsPolicy: 'coopt_balance' },
      4: { politics: 'grassroots_rectify', economy: 'livelihood_first', security: 'clip_mgb', diplomacy: 'red_offensive', rivalsPolicy: 'purge_thorough' },
      5: { politics: 'collective_rule', economy: 'livelihood_first', security: 'military_reform', diplomacy: 'bering_detente', rivalsPolicy: 'honorable_retire' },
      6: { politics: 'collective_rule', economy: 'regional_compact', security: 'clip_mgb', diplomacy: 'west_credit', rivalsPolicy: 'honorable_retire' }
    },
    defeatPerspectives: [
      { id: 'archives_objective', label: '联邦史学档案 · 客观编年实录', summary: '以冷峻、抽离的第三人称史家视角，依据解密档案忠实记录胜者新政、六席洗牌与联邦大变局。' },
      { id: 'protagonist_memoir', label: '当事者余生 · 铁窗或流亡回忆录', summary: '紧密追踪主角退场后的审讯、软禁、异乡漂泊或晚年口述史，写透政治失势者的心理余波与旧部浮沉。' },
      { id: 'world_aftershock', label: '地缘大震荡 · 联邦分裂与冷战剧变', summary: '将镜头拉向华盛顿之外，重点推演政局失控如何在未来十年里撕裂四大共和国并重塑全球冷战版图。' }
    ]
  }

  const EPILOGUE_CHAPTERS = [
    { index: 0, code: 'CH-01', title: '第一章 · 红木长桌的终局与六席沉浮', subtitle: '主席团政敌下场、核心配角去向与中枢权力交接', targetChars: '2400–2800' },
    { index: 1, code: 'CH-02', title: '第二章 · 新政纲领与华盛顿体制重组', subtitle: '1975–1982 年执政纲领落地、党政军改革与官僚震荡', defeatSubtitle: '华盛顿中枢洗牌、胜者新政与当事者余生轨迹', targetChars: '2400–2800' },
    { index: 2, code: 'CH-03', title: '第三章 · 山河回响：四大加盟共和国与联邦众生', subtitle: '五大湖、墨西哥湾、大平原与太平洋的经济转型与民间图景', targetChars: '2300–2700' },
    { index: 3, code: 'CH-04', title: '第四章 · 冷战棋盘与世界史余波（1975–199X）', subtitle: '白令海峡、瓦尔登、西欧博弈与历史学家的世纪总评', targetChars: '2300–2700' }
  ]

  function normalizeManifesto(g, raw = {}) {
    const endingTier = g?.ending?.tier || 'C'
    const isVictory = ['S', 'A', 'B'].includes(endingTier)
    const customDirective = String(raw?.customDirective || '').replace(/\r/g, '').trim().slice(0, 400)
    if (isVictory) {
      const defaults = GOVERNANCE_PLATFORMS.roleDefaults[g?.i] || GOVERNANCE_PLATFORMS.roleDefaults[0]
      const selections = {}
      const labels = []
      for (const axis of GOVERNANCE_PLATFORMS.axes) {
        const picked = raw?.[axis.id] || raw?.selections?.[axis.id] || defaults[axis.id]
        const opt = axis.options.find(o => o.id === picked) || axis.options.find(o => o.id === defaults[axis.id]) || axis.options[0]
        selections[axis.id] = opt.id
        labels.push({ axisId: axis.id, axisTitle: axis.title, optionId: opt.id, optionLabel: opt.label, summary: opt.summary })
      }
      return {
        isVictory: true,
        selections,
        labels,
        customDirective
      }
    }
    const pRaw = raw?.perspective || raw?.selections?.perspective
    const pObj = GOVERNANCE_PLATFORMS.defeatPerspectives.find(p => p.id === pRaw) || GOVERNANCE_PLATFORMS.defeatPerspectives[0]
    return {
      isVictory: false,
      perspective: pObj.id,
      perspectiveLabel: pObj.label,
      perspectiveSummary: pObj.summary,
      customDirective
    }
  }

  function buildEpilogueDossier(g, names, rawManifesto = null) {
    if (!g.ending) evaluateEnding(g, names)
    ensureDepartments(g)
    syncDepartments(g)
    const s = g.sd, h = s.主角, w = s.世界状态, m = s.主席团成员, pr = h.政治资源 || {}
    const ending = g.ending || {}
    const manifesto = normalizeManifesto(g, rawManifesto || g.epilogueManifesto || {})

    const heldDepartments = []
    const entrustedDepartments = []
    const vacantDepartments = []
    for (const d of Object.values(g.departments || {})) {
      const sp = DEPT_SPECS[d.id]
      if (!sp) continue
      if (d.holder === h.姓名 && (d.mode === 'native' || d.mode === 'concurrent')) {
        heldDepartments.push({ name: sp.name, mode: d.mode === 'native' ? '本职' : '兼任夺权', originalOwner: d.originalOwner, perk: sp.perkLabel })
      } else if (d.mode === 'ally' && d.holder) {
        entrustedDepartments.push({ name: sp.name, holder: d.holder, originalOwner: d.originalOwner })
      } else if (d.mode === 'vacant') {
        vacantDepartments.push({ name: sp.name, originalOwner: d.originalOwner })
      }
    }

    const baseEpiMap = Object.fromEntries((ending.epilogues || []).map(e => [e.name, e]))
    const rivals = Object.entries(m).map(([n, a]) => {
      const epi = baseEpiMap[n] || {}
      const priv = (g.privateChats?.[n] || []).slice(-4).map(x => (x.role === 'user' ? '主角' : n.split('·').at(-1)) + '：' + String(x.text || '').slice(0, 55))
      return {
        name: n,
        short: n.split('·').at(-1),
        dept: DEPT_SPECS[Object.keys(DEPT_SPECS).find(k => DEPT_SPECS[k].owner === n)]?.name || '主席团',
        status: a.状态,
        fate: epi.fate || '留任观望',
        fateDetail: epi.detail || '',
        attitude: a.对玩家态度,
        prestige: a.威信,
        scheme: a.阴谋进度,
        allied: !!g.pacts?.[n],
        pactClause: g.pacts?.[n]?.clause || '',
        restraint: g.restraints?.[n]?.title || '',
        lastLocation: g.locations?.[n] || '华盛顿',
        wasCoupLeader: g.endgameCoup?.leader === n,
        coupOutcome: g.endgameCoup?.leader === n ? (g.endgameCoup?.result || '') : '',
        privateTrace: priv
      }
    })

    const pawns = Object.keys(g.recruitedPawns || {}).map(pn => ({
      name: pn,
      role: PAWN_SPECS?.[pn]?.role || '中枢干才',
      domain: PAWN_SPECS?.[pn]?.domain || '',
      passive: PAWN_SPECS?.[pn]?.passive || ''
    }))

    const provinces = (g.provinces || []).map(p => ({
      name: p.name,
      score: p.score,
      loyalty: p.loyalty,
      rail: p.rail,
      labor: p.labor,
      crisis: p.crisis || '平稳',
      stanceDesc: p.score >= 25 ? '坚决拥护新中枢' : p.score >= 0 ? '总体稳定配合' : p.score >= -25 ? '存在离心摩擦' : '严重抗命与工潮梗阻'
    }))

    let totalPlenumSeats = 0, estPlenumYes = 0
    const blocs = Object.entries(s.地方与部门票仓 || {}).map(([k, v]) => {
      const seats = Number(v?.席位) || 0
      const tend = Number(v?.倾向) || 0
      const yes = Math.round(seats * Math.max(0.05, Math.min(0.95, (tend + 50) / 100)))
      totalPlenumSeats += seats
      estPlenumYes += yes
      return { name: k === local ? '四大共和国地方代表团' : k, seats, tend, estYes: yes }
    })

    const warNodes = ['灰楼', '联邦大厦', '广播塔', '电话总局', '三号桥'].map(name => ({
      name,
      owner: s.战区?.[name]?.归属 || '守备部队'
    }))

    const files = Object.entries(h.机密档案库 || {})
      .filter(([, v]) => v && !v.已销毁)
      .map(([title, v]) => ({ title, target: v.目标 || '', verified: !!v.已核验, used: !!v.已使用 }))

    return {
      protagonist: {
        name: h.姓名,
        role: h.职务,
        faction: h.派系 || '',
        replacedOriginal: s.替位原名 || '',
        status: h.身份状态,
        legality: pr.合法性 ?? 0,
        capital: pr.政治资本 ?? 0,
        security: pr.军警控制 ?? 0,
        funds: pr.秘密资金 ?? 0,
        stats: h.属性 || {},
        heldDepartments,
        entrustedDepartments,
        vacantDepartments
      },
      ending: {
        id: ending.id || '',
        tier: ending.tier || 'C',
        badge: ending.badge || '终局档案',
        title: ending.title || g.end || '',
        subtitle: ending.subtitle || '',
        summary: ending.summary || '',
        legacyTags: ending.legacyTags || [],
        isVictory: manifesto.isVictory,
        daysElapsed: w.天数 || 1,
        finalTime: w.时刻 || '',
        turnsPlayed: g.turn || 0,
        tension: w.局势紧张度 ?? 0,
        auth: !!g.auth,
        ratified: !!g.ratified,
        coup: g.endgameCoup ? { leader: g.endgameCoup.leader, result: g.endgameCoup.result || '' } : null
      },
      manifesto,
      rivals,
      recruitedPawns: pawns,
      provinces,
      blocs: { estYes: estPlenumYes, totalSeats: totalPlenumSeats || 120, breakdown: blocs },
      foreign: {
        roslaviaAlert: s.境外态势?.罗斯拉维亚战备 ?? 0,
        waldenLabor: s.境外态势?.瓦尔登工潮 ?? 0,
        westEuropeFinance: s.境外态势?.西欧金融渗透 ?? 0,
        treasonTrace: s.境外态势?.通敌留痕 ?? 0,
        capitalControl: warNodes
      },
      milestones: {
        resolutions: (g.resolutions || []).slice(-10).map(r => r.title + (r.summary ? '（' + r.summary + '）' : '')),
        dispatches: (g.dispatchArchive || []).slice(-10).map(d => '第' + d.day + '天 《' + d.title + '》→ 批示：' + d.choice),
        files: files.slice(0, 12),
        chronicle: (g.chronicle || []).slice(-24)
      },
      whiteEagle: g.whiteEagle || null,
      narrativeMemory: String(g.memory || '').slice(-1400)
    }
  }

  // =========================================================================
  // 系统 #7：现场处决 / 秘密处决 / 拒捕击毙状态机 & 死因定性 & 活口封口
  // =========================================================================
  const DEAD_STATUSES = ['已处决', '当场击毙', '已身亡']

  function isSeatDead(a) {
    return !!(a && DEAD_STATUSES.includes(a.状态))
  }

  const SEAT_BACKLASH = {
    '亚历山德拉·格雷戈里': { bloc: '中央党务系统', prov: '', witness: '书记处值班机要秘书' },
    '露西娅·凯恩': { bloc: '内务安全系统', prov: '', witness: '灰楼地下室押解上尉' },
    '玛格丽特·霍恩': { bloc: '军方代表团', prov: '太平洋共和国', witness: '近卫装甲师值班副官' },
    '维多利亚·兰伯特': { bloc: '政务院官僚团', prov: '墨西哥湾共和国', witness: '政务院特护保健医师' },
    '埃琳娜·莫罗': { bloc: '工人与工会代表', prov: '', witness: '真理灯塔报夜班校对员' },
    '海因里希·克劳斯': { bloc: '军方代表团', prov: '大平原共和国', witness: '总参作战室执勤少校' },
    '帕维尔·斯通': { bloc: local, prov: '五大湖共和国', witness: '匹兹堡专列随行警卫长' }
  }

  function executeSeat(g, targetName, mode = 'public', receipts = [], opts = {}) {
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}, pr = h.政治资源 || {}, w = s.世界状态
    const target = m[targetName]
    if (!target || isSeatDead(target)) return { ok: false, reason: '目标已不在人世' }
    const allowedSecret = mode === 'secret' && (target.状态 === '在任' || target.状态 === '隔离审查' || target.状态 === '被捕')
    if (!allowedSecret && target.状态 !== '在任') return { ok: false, reason: '目标当前无法执行现场清除' }

    const short = targetName.split('·').at(-1)
    const spec = SEAT_BACKLASH[targetName] || { bloc: '中央党务系统', prov: '', witness: '一号官邸值班卫兵' }
    const hasFormalBasis = !!(g.auth || g.restraints?.[targetName] || Object.values(h.机密档案库 || {}).some(f => f && f.目标 === targetName && f.已核验 && !f.伪造确认 && !f.已销毁))
    const finalStatus = mode === 'field_pvp' ? '当场击毙' : '已处决'

    target.状态 = finalStatus
    target.阴谋进度 = 0
    target.威信 = 0
    if (target.基础状态?.HP) target.基础状态.HP.当前 = 0
    if (typeof target.HP === 'number') target.HP = 0
    if (g.rivalAP?.[targetName]) g.rivalAP[targetName].cur = 0
    if (g.pacts?.[targetName]) delete g.pacts[targetName]
    if (g.restraints?.[targetName]) delete g.restraints[targetName]
    if (g.unreadPrivate?.[targetName]) delete g.unreadPrivate[targetName]
    if (g.pendingDeals?.[targetName]) delete g.pendingDeals[targetName]
    if (g.pendingMotion?.sponsor === targetName) g.pendingMotion = null
    if (g.endgameCoup?.active && g.endgameCoup.leader === targetName) {
      g.endgameCoup.active = false
      g.endgameCoup.result = 'defeated'
      receipts.push('【斩首平叛】午夜政变主谋 ' + targetName + ' 已被当场击毙，政变指挥链瞬间瓦解！')
    }

    syncDepartments(g)
    g.career ??= { purges: [], executions: [], allies: [], ruptures: [] }
    g.career.purges ??= []
    g.career.executions ??= []
    if (!g.career.purges.includes(targetName)) g.career.purges.push(targetName)
    if (!g.career.executions.includes(targetName)) g.career.executions.push(targetName)

    g.executions ??= {}
    const exRecord = {
      name: targetName,
      short,
      mode,
      day: w.天数 || 1,
      time: w.时刻 || '',
      turn: g.turn || 0,
      coverStory: mode === 'field_pvp' && hasFormalBasis ? 'resisted_arrest' : 'pending',
      witness: spec.witness,
      witnessSilenced: false,
      exposed: false
    }
    g.executions[targetName] = exRecord

    let legDelta = 0, tenDelta = 0
    if (mode === 'public') {
      legDelta = hasFormalBasis ? -22 : -30
      tenDelta = 28
      g.bloodPurgeMode = true
      w.局势紧张度 = clamp0100(Math.max(72, (w.局势紧张度 || 0) + tenDelta))
      pr.合法性 = Math.max(0, (pr.合法性 || 0) + legDelta)
    } else if (mode === 'secret') {
      legDelta = -4
      tenDelta = 10
      pr.合法性 = Math.max(0, (pr.合法性 || 0) + legDelta)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + tenDelta)
      g.coverupBombs ??= []
      g.coverupBombs.push({
        id: 'exec_leak_' + targetName + '_' + (g.turn || 0),
        type: 'execution_leak',
        target: targetName,
        witness: spec.witness,
        title: short + '秘密处决弹壳与未署名手令',
        plantedTurn: g.turn || 0,
        exploded: false
      })
    } else {
      legDelta = hasFormalBasis ? -4 : -18
      tenDelta = hasFormalBasis ? 12 : 20
      pr.合法性 = Math.max(0, (pr.合法性 || 0) + legDelta)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + tenDelta)
    }

    const aliveRivals = Object.keys(m).filter(n => n !== targetName && m[n]?.状态 === '在任')
    const terrifiedList = []
    const revoltList = []
    g.terrifiedSeats ??= {}
    for (const rn of aliveRivals) {
      const ra = m[rn]
      const fearAdd = mode === 'public' ? 36 : mode === 'field_pvp' ? 22 : 16
      adjustFear(g, rn, fearAdd, 0)
      if (mode === 'public') {
        if (g.pacts?.[rn] && (ra.对玩家态度 || 0) < 35) {
          delete g.pacts[rn]
          if (g.career && !g.career.ruptures.includes(rn)) g.career.ruptures.push(rn)
          receipts.push('【盟约震裂】' + rn + ' 惊骇于你当场枪决同僚的行径，连夜宣布中止与你的政治同盟！')
        }
        const isHardliner = isArmedSeat(rn) || (ra.威信 || 50) >= 68
        if (!g.pacts?.[rn] && isHardliner) {
          ra.对玩家态度 = limit((ra.对玩家态度 || 0) - 28)
          ra.阴谋进度 = clamp0100((ra.阴谋进度 || 0) + 25)
          revoltList.push(rn)
        } else if (!g.pacts?.[rn] && (pr.军警控制 || 0) >= 55 && !isArmedSeat(rn)) {
          ra.对玩家态度 = limit((ra.对玩家态度 || 0) - 16)
          g.terrifiedSeats[rn] = { turn: g.turn || 0, untilTurn: (g.turn || 0) + 6 }
          terrifiedList.push(rn)
        } else if (!g.pacts?.[rn]) {
          ra.对玩家态度 = limit((ra.对玩家态度 || 0) - 22)
          ra.阴谋进度 = clamp0100((ra.阴谋进度 || 0) + 12)
        }
      } else if (mode === 'field_pvp') {
        if (!g.pacts?.[rn]) {
          ra.对玩家态度 = limit((ra.对玩家态度 || 0) - (hasFormalBasis ? 8 : 16))
          ra.阴谋进度 = clamp0100((ra.阴谋进度 || 0) + (hasFormalBasis ? 6 : 14))
        }
      } else {
        if (!g.pacts?.[rn]) {
          ra.警戒度 = clamp0100((ra.警戒度 || 30) + 12)
        }
      }
    }

    if (mode === 'public' && revoltList.length >= 2) {
      const [rA, rB] = revoltList
      const link = (g.links || []).find(e => (e.a === rA && e.b === rB) || (e.a === rB && e.b === rA))
      if (link) {
        link.trust = Math.max(link.trust || 0, 62)
        link.allied = true
        link.known = true
        link.rumorRevealed = true
        link.rumorNote = '因震惊于现场枪决同僚，双方仓促缔结「护宪自保紧急密约」'
      }
      receipts.push('【反暴君自保密约】' + rA.split('·').at(-1) + ' 与 ' + rB.split('·').at(-1) + ' 感到唇亡齿寒，紧急停火并公开结成护宪自保阵线！')
    }
    if (mode === 'public') {
      const armedRevolter = revoltList.find(rn => isArmedSeat(rn) && seatHoldsArmedCommand(g, rn))
      if (armedRevolter) {
        triggerArmedMidgameGrab(g, armedRevolter, receipts, 'anti_tyrant_revolt')
      }
    }
    if (terrifiedList.length) {
      receipts.push('【血色震慑】' + terrifiedList.map(x => x.split('·').at(-1)).join('、') + ' 在强力军警威慑下陷入极度恐惧，短期表决将被迫屈服或弃权！')
    }

    const blocDrop = mode === 'public' ? -26 : mode === 'field_pvp' ? (hasFormalBasis ? -10 : -18) : -6
    if (spec.bloc && s.地方与部门票仓?.[spec.bloc]) {
      s.地方与部门票仓[spec.bloc].倾向 = limit((s.地方与部门票仓[spec.bloc].倾向 || 0) + blocDrop)
    }
    if (spec.prov && Array.isArray(g.provinces)) {
      const pv = g.provinces.find(p => p.name === spec.prov)
      if (pv) {
        const pvDrop = mode === 'public' ? -24 : mode === 'field_pvp' ? -14 : -5
        pv.score = limit((pv.score || 0) + pvDrop)
        pv.loyalty = clamp0100((pv.loyalty ?? 55) + pvDrop)
        if (mode === 'public' && spec.prov === '五大湖共和国') {
          pv.labor = clamp0100((pv.labor ?? 55) - 22)
          pv.rail = clamp0100((pv.rail ?? 55) - 18)
          pv.crisis = '惊闻斯通在华盛顿遭枪决，钢铁厂与铁路工潮全面爆发'
        }
      }
    }

    if (exRecord.coverStory === 'pending') {
      g.pendingCoverup = {
        target: targetName,
        short,
        mode,
        witness: spec.witness,
        day: w.天数 || 1,
        turn: g.turn || 0,
        deadlineTurn: (g.turn || 0) + 2
      }
    }

    const modeTitle = mode === 'public' ? '现场枪决政敌 · 中枢喋血' : mode === 'secret' ? '秘密处决政敌 · 暗室灭口' : '当场击毙拒捕政敌'
    receipts.push('【' + modeTitle + '】' + targetName + ' 已被物理清除（状态：' + finalStatus + '，其原属部门已转为「空缺」可发起人事任命）！合法性 ' + legDelta + '，紧张度 +' + tenDelta + '，' + (spec.bloc || '相关票仓') + ' ' + blocDrop + '。' + (exRecord.coverStory === 'pending' ? '【紧急】请在 2 轮内完成《死因通告定性》，否则流言将引爆全联邦！' : ''))
    g.chronicle ??= []
    g.chronicle.push('第' + (w.天数 || 1) + '天 · ' + h.姓名.split('·').at(-1) + (mode === 'public' ? '在首都当场枪决' : mode === 'secret' ? '下令秘密处决' : '在武装冲突中当场击毙') + targetName)
    s.待处理事件 = exRecord.coverStory === 'pending'
      ? '【紧急善后·死因定性】' + short + ' 已经身亡（目击活口：' + spec.witness + '），中枢内外风声鹤唳，必须立刻拍板官方死因通告！'
      : '【血色余波】' + short + ' 已被当场击毙，各派与原属系统震动剧烈，须迅速收编空缺部门并压制反扑！'
    return { ok: true, record: exRecord, terrifiedList, revoltList }
  }

  function resolveExecutionCoverup(g, targetName, choice, receipts = []) {
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}, pr = h.政治资源 || {}, w = s.世界状态
    const pending = g.pendingCoverup
    const tName = targetName || pending?.target || ''
    const ex = g.executions?.[tName]
    if (!ex) throw Error('当前没有待定性的政敌死因记录')
    if (!['medical', 'treason', 'purge_terror'].includes(choice)) throw Error('无效的死因定性口径')

    const short = tName.split('·').at(-1)
    const notes = []
    if (choice === 'medical') {
      const hasProp = Object.values(g.departments || {}).some(d => d.id === 'propaganda' && (d.holder === h.姓名 || (d.holder && g.pacts?.[d.holder])))
      const costFunds = hasProp ? 0 : 8
      if (!hasProp && (pr.秘密资金 || 0) >= costFunds) {
        pr.秘密资金 -= costFunds
        notes.push('动用 8 秘密资金买通保健局与通讯社统一口径')
      }
      if (ex.mode === 'public') {
        pr.合法性 = Math.max(0, (pr.合法性 || 0) - 8)
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 4)
        notes.push('当众开枪仍硬称「突发心梗」，中枢私下嗤之以鼻（合法性 −8，仅略压街头流言）')
      } else {
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + (hasProp ? 8 : 5))
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 9)
        notes.push('以「操劳过度突发心梗抢救无效」体面发丧，成功压住初步恐慌（合法性 +' + (hasProp ? 8 : 5) + '，紧张度 −9）')
      }
      g.coverupBombs ??= []
      if (!g.coverupBombs.some(b => b.type === 'execution_leak' && b.target === tName && !b.exploded)) {
        g.coverupBombs.push({
          id: 'exec_med_' + tName + '_' + (g.turn || 0),
          type: 'execution_leak',
          target: tName,
          witness: ex.witness || '值班保健医师',
          title: short + '伪造心梗尸检报告与弹孔底片',
          plantedTurn: g.turn || 0,
          exploded: false
        })
      }
      notes.push('警告：活口「' + (ex.witness || '保健医师') + '」仍掌握真相，可在自由行动中对其「封口/灭口」拆除穿帮暗雷')
    } else if (choice === 'treason') {
      const vault = h.机密档案库 || {}
      const matchingKey = Object.keys(vault).find(k => vault[k] && vault[k].目标 === tName && !vault[k].已销毁)
      if (matchingKey) {
        vault[matchingKey].已使用 = true
        vault[matchingKey].状态 = '已公开'
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + 12)
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 5)
        for (const [n, a] of Object.entries(m)) {
          if (a && a.状态 === '在任') a.对玩家态度 = limit((a.对玩家态度 || 0) + 6)
        }
        notes.push('当众抛出卷宗《' + matchingKey + '》坐实「勾结境外武装叛国、现场伏法」罪名：合法性 +12，紧张度 −5，在任委员态度 +6')
      } else {
        pr.合法性 = Math.min(100, (pr.合法性 || 0) + 4)
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 4)
        for (const [n, a] of Object.entries(m)) {
          if (a && a.状态 === '在任' && !g.pacts?.[n]) a.对玩家态度 = limit((a.对玩家态度 || 0) - 8)
        }
        notes.push('手中缺乏对应黑料强行定性「叛国伏法」，虽勉强止血（合法性 +4），但各派人人自危（未结盟态度 −8，紧张度 +4）')
      }
      if (Array.isArray(g.coverupBombs)) {
        for (const b of g.coverupBombs) if (b.type === 'execution_leak' && b.target === tName) b.exploded = true
      }
    } else if (choice === 'purge_terror') {
      g.bloodPurgeMode = true
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 8)
      pr.合法性 = Math.max(0, (pr.合法性 || 0) - 6)
      s.境外态势 ??= {}
      s.境外态势.罗斯拉维亚战备 = clamp0100((s.境外态势.罗斯拉维亚战备 || 0) + 14)
      s.境外态势.西欧金融渗透 = clamp0100((s.境外态势.西欧金融渗透 || 0) + 10)
      if (s.地方与部门票仓?.['工人与工会代表']) {
        s.地方与部门票仓['工人与工会代表'].倾向 = limit(s.地方与部门票仓['工人与工会代表'].倾向 - 8)
      }
      g.terrifiedSeats ??= {}
      for (const [n, a] of Object.entries(m)) {
        if (a && a.状态 === '在任') {
          adjustFear(g, n, 20, 0)
          if (!isArmedSeat(n) && !g.pacts?.[n]) {
            g.terrifiedSeats[n] = { turn: g.turn || 0, untilTurn: (g.turn || 0) + 8 }
          }
        }
      }
      if (Array.isArray(g.coverupBombs)) {
        for (const b of g.coverupBombs) if (b.type === 'execution_leak' && b.target === tName) b.exploded = true
      }
      notes.push('正式发布最高应急戒严令《肃清反党阴谋集团》：锁定血色大清洗路线！军警控制 +8，全员忌惮 +20，全会获刺刀威慑加成（军警≥65 时全团 +10）；代价：合法性 −6，罗斯战备 +14，西欧断贷渗透 +10')
    }

    ex.coverStory = choice
    if (g.pendingCoverup?.target === tName) g.pendingCoverup = null
    const labelMap = { medical: '突发心梗体面发丧', treason: '勾结境外叛国伏法', purge_terror: '肃清反党阴谋集团（铁血戒严）' }
    receipts.push('【死因通告已定调 · ' + labelMap[choice] + '】' + notes.join('；'))
    g.chronicle ??= []
    g.chronicle.push('第' + (w.天数 || 1) + '天 · 中枢就' + short + '身亡定调「' + labelMap[choice] + '」')
    return { ok: true, choice, label: labelMap[choice], notes }
  }

  function silenceExecutionWitness(g, targetName, method = 'bribe', receipts = []) {
    const s = g.sd, h = s.主角, pr = h.政治资源 || {}, w = s.世界状态
    const bombs = (g.coverupBombs || []).filter(b => b && b.type === 'execution_leak' && !b.exploded && (!targetName || b.target === targetName))
    const bomb = bombs[0]
    if (!bomb) return { ok: false, note: '当前没有活跃的处决目击暗雷需要封口' }
    const ex = g.executions?.[bomb.target]
    if (method === 'eliminate') {
      if ((pr.军警控制 || 0) < 35) return { ok: false, note: '军警控制不足 35，无法秘密灭口活口「' + bomb.witness + '」' }
      bomb.exploded = true
      if (ex) ex.witnessSilenced = true
      pr.合法性 = Math.max(0, (pr.合法性 || 0) - 8)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 8)
      const note = '已暗中清除活口「' + bomb.witness + '」，拆除穿帮暗雷（合法性 −8，紧张度 +8）'
      receipts.push('【灭口封锁】' + note)
      return { ok: true, note }
    }
    if ((pr.秘密资金 || 0) < 10) return { ok: false, note: '秘密资金不足 10 点，无法收买调离活口「' + bomb.witness + '」' }
    pr.秘密资金 -= 10
    bomb.exploded = true
    if (ex) ex.witnessSilenced = true
    const note = '拨付 10 秘密资金并外派高升，稳妥封口活口「' + bomb.witness + '」，彻底拆除穿帮暗雷'
    receipts.push('【重金封口】' + note)
    return { ok: true, note }
  }

  function checkPendingCoverupDeadline(g, receipts = []) {
    const pc = g.pendingCoverup
    if (!pc || g.end) return null
    if ((g.turn || 0) < (pc.deadlineTurn || 0)) return null
    const s = g.sd, pr = s.主角.政治资源 || {}, w = s.世界状态
    pr.合法性 = Math.max(0, (pr.合法性 || 0) - 16)
    w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 14)
    if (g.executions?.[pc.target]) {
      g.executions[pc.target].coverStory = 'leaked_uncontrolled'
      g.executions[pc.target].exposed = true
    }
    g.pendingCoverup = null
    receipts.push('【死因久拖未决 · 流言失控】你未能及时对 ' + pc.short + ' 身亡作出官方定性，活口「' + pc.witness + '」的风声传遍华盛顿与四大共和国：合法性 −16，紧张度 +14！')
    return pc
  }

  // =========================================================================
  // 系统 #8：AI 自由度受控规则底座（红机筹码交易 / 世界涌现钩子 / 政敌奇谋）
  // =========================================================================
  const DEAL_GIVE_LABELS = {
    give_dossier: '交出 1 份目标黑料卷宗',
    shift_bloc: '动用影响力拉升所属票仓 +12',
    lower_scheme: '销毁暗线计划（自身阴谋 −25 并停火）',
    boost_security: '调派心腹卫队协防（我方军警 +8）',
    boost_legality: '公开背书支持（我方合法性 +7）'
  }
  const DEAL_ASK_LABELS = {
    pay_funds: '拨付秘密资金',
    pay_capital: '让渡政治资本',
    entrust_dept: '将 1 个空缺核心部门交由其代管',
    destroy_dossier: '销毁手里针对对方的 1 份卷宗',
    promise_clause: '在主线修正案中写入对方核心政治条件'
  }

  function registerDealProposal(g, who, rawDeal) {
    if (!rawDeal || typeof rawDeal !== 'object') return null
    const m = g.sd?.主席团成员 || {}
    if (!m[who] || m[who].状态 !== '在任') return null
    const giveType = Object.hasOwn(DEAL_GIVE_LABELS, rawDeal.giveType) ? rawDeal.giveType : ''
    const askType = Object.hasOwn(DEAL_ASK_LABELS, rawDeal.askType) ? rawDeal.askType : ''
    if (!giveType || !askType) return null

    const giveVal = typeof rawDeal.giveVal === 'string' ? rawDeal.giveVal.trim().slice(0, 40) : ''
    const askValNum = Number(rawDeal.askVal)
    const askAmount = (askType === 'pay_funds' || askType === 'pay_capital')
      ? Math.max(6, Math.min(18, Number.isFinite(askValNum) ? Math.round(askValNum) : 10))
      : 0
    const askText = (askType === 'pay_funds' || askType === 'pay_capital')
      ? (DEAL_ASK_LABELS[askType] + ' ' + askAmount + ' 点')
      : DEAL_ASK_LABELS[askType]

    const deal = {
      id: 'deal_' + who.split('·').at(-1) + '_' + Date.now(),
      who,
      title: String(rawDeal.title || (who.split('·').at(-1) + '密室筹码交换')).trim().slice(0, 32),
      summary: String(rawDeal.summary || (DEAL_GIVE_LABELS[giveType] + ' ⇄ ' + askText)).trim().slice(0, 120),
      giveType,
      giveVal,
      giveLabel: DEAL_GIVE_LABELS[giveType] + (giveVal && giveType === 'give_dossier' ? '（指向 ' + giveVal.split('·').at(-1) + '）' : ''),
      askType,
      askAmount,
      askVal: typeof rawDeal.askVal === 'string' ? rawDeal.askVal.trim().slice(0, 40) : '',
      askLabel: askText,
      status: 'pending',
      turn: g.turn || 0,
      day: g.sd.世界状态?.天数 || 1
    }
    g.pendingDeals ??= {}
    g.pendingDeals[who] = deal
    return deal
  }

  function resolvePrivateDeal(g, who, accept, rand, receipts = []) {
    const s = g.sd, h = s.主角, m = s.主席团成员 || {}, pr = h.政治资源 || {}, w = s.世界状态
    g.pendingDeals ??= {}
    const deal = g.pendingDeals[who]
    if (!deal || deal.status !== 'pending') throw Error('当前没有待签署的筹码交换密约')
    if (!m[who] || m[who].状态 !== '在任') throw Error(who + ' 已不在任，无法履约')

    if (!accept) {
      deal.status = 'rejected'
      delete g.pendingDeals[who]
      return { accepted: false, deal, notes: ['你婉拒了 ' + who.split('·').at(-1) + ' 提出的筹码交换协议。'] }
    }

    const notes = []
    if (deal.askType === 'pay_funds') {
      if ((pr.秘密资金 || 0) < deal.askAmount) throw Error('秘密资金不足 ' + deal.askAmount + ' 点，无法签署此密约')
      pr.秘密资金 -= deal.askAmount
      notes.push('我方拨付秘密资金 −' + deal.askAmount)
    } else if (deal.askType === 'pay_capital') {
      if ((pr.政治资本 || 0) < deal.askAmount) throw Error('政治资本不足 ' + deal.askAmount + ' 点，无法签署此密约')
      pr.政治资本 -= deal.askAmount
      notes.push('我方让渡政治资本 −' + deal.askAmount)
    } else if (deal.askType === 'entrust_dept') {
      syncDepartments(g)
      const vacant = Object.values(g.departments || {}).find(d => d.mode === 'vacant')
      if (!vacant) throw Error('当前主席团暂无空缺的核心部门可供托付代管')
      vacant.holder = who
      vacant.mode = 'entrusted'
      notes.push('将空缺的「' + vacant.name + '」托付 ' + who.split('·').at(-1) + ' 代管')
    } else if (deal.askType === 'destroy_dossier') {
      const vault = h.机密档案库 || {}
      const hitKey = Object.keys(vault).find(k => vault[k] && vault[k].目标 === who && !vault[k].已销毁 && !vault[k].已使用)
      if (!hitKey) throw Error('档案库里没有未使用的针对 ' + who.split('·').at(-1) + ' 的在库卷宗可供销毁')
      vault[hitKey].已使用 = true
      vault[hitKey].已销毁 = true
      vault[hitKey].状态 = '已销毁'
      notes.push('当面销毁针对对方的卷宗《' + hitKey + '》')
    } else if (deal.askType === 'promise_clause') {
      const cond = g.seats?.[who]?.pressure || (who.split('·').at(-1) + '的核心政治诉求')
      g.motion ??= { title: '推举治丧主席', text: '', version: 1, clauses: [] }
      g.motion.clauses = (g.motion.clauses || []).filter(c => c.by !== who)
      g.motion.clauses.push({ by: who, condition: cond, turn: g.turn || 0 })
      g.motion.version = (g.motion.version || 1) + 1
      g.motion.text = '《治丧与交接程序修正案 v' + g.motion.version + '》：' + g.motion.clauses.map(c => '【' + c.by.split('·').at(-1) + '条文】' + c.condition).join('；') + '。'
      if (g.profiles?.[who]) g.profiles[who].conditionMet = true
      notes.push('已将「' + cond + '」写入主线修正案')
    }

    if (deal.giveType === 'give_dossier') {
      const candidates = Object.keys(m).filter(n => n !== who && m[n]?.状态 === '在任')
      const targetRival = candidates.find(n => deal.giveVal && n.includes(deal.giveVal)) || candidates[0] || who
      const got = createInvestigationDossier(g, targetRival, rand || (n => Math.floor(Math.random() * n)))
      if (got && h.机密档案库?.[got.key]) {
        h.机密档案库[got.key].已核验 = true
        h.机密档案库[got.key].可能伪造 = false
        h.机密档案库[got.key].可信度 = 90
        notes.push('对方秘密转交已核验卷宗《' + got.key + '》')
      }
    } else if (deal.giveType === 'shift_bloc') {
      const bKey = SEAT_BACKLASH[who]?.bloc || '中央党务系统'
      if (s.地方与部门票仓?.[bKey]) {
        s.地方与部门票仓[bKey].倾向 = limit((s.地方与部门票仓[bKey].倾向 || 0) + 12)
        notes.push(bKey + '倾向 +12')
      }
    } else if (deal.giveType === 'lower_scheme') {
      m[who].阴谋进度 = Math.max(0, (m[who].阴谋进度 || 0) - 25)
      notes.push(who.split('·').at(-1) + ' 撤回暗线（阴谋 −25）')
    } else if (deal.giveType === 'boost_security') {
      pr.军警控制 = Math.min(100, (pr.军警控制 || 0) + 8)
      notes.push('对方抽调心腹卫队协防（军警控制 +8）')
    } else if (deal.giveType === 'boost_legality') {
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 7)
      notes.push('对方表态公开背书（合法性 +7）')
    }

    m[who].对玩家态度 = limit((m[who].对玩家态度 || 0) + 10)
    deal.status = 'accepted'
    delete g.pendingDeals[who]
    g.chronicle ??= []
    g.chronicle.push('第' + (w.天数 || 1) + '天 · 与' + who.split('·').at(-1) + '秘密签署筹码交换协议《' + deal.title + '》')
    receipts.push('【密约交割完成 · ' + deal.title + '】' + notes.join('；') + '；' + who.split('·').at(-1) + '态度 +10。')
    return { accepted: true, deal, notes }
  }

  function applyAiWorldHook(g, rawHook, receipts = []) {
    if (!rawHook || typeof rawHook !== 'object' || g.end || g.eve?.active) return null
    const curTurn = g.turn || 0
    if (curTurn - (g.worldHookLastTurn ?? -10) < 3) return null
    g.worldHooks ??= []
    const activeHooks = g.worldHooks.filter(x => x && x.status === 'active')
    if (activeHooks.length >= 2) return null

    const type = ['witness_defect', 'rumor_wave', 'public_incident'].includes(rawHook.type) ? rawHook.type : ''
    const title = String(rawHook.title || '').trim().slice(0, 28)
    const detail = String(rawHook.detail || '').trim().slice(0, 140)
    if (!type || !title || !detail) return null
    if (g.worldHooks.some(x => x && x.title === title)) return null

    const m = g.sd?.主席团成员 || {}
    let targetSeat = ''
    if (typeof rawHook.targetSeat === 'string' && rawHook.targetSeat.trim()) {
      const hit = Object.keys(m).find(n => m[n]?.状态 === '在任' && (n === rawHook.targetSeat.trim() || n.includes(rawHook.targetSeat.trim())))
      if (hit) targetSeat = hit
    }
    const targetRegion = (g.provinces || []).find(p => rawHook.targetRegion && p.name.includes(String(rawHook.targetRegion).slice(0, 2)))?.name || ''
    const hook = {
      id: 'hook_' + curTurn + '_' + (g.worldHooks.length + 1),
      type,
      typeLabel: type === 'witness_defect' ? '线人投诚' : type === 'rumor_wave' ? '中枢流言' : '突发插曲',
      title,
      detail,
      targetSeat,
      targetRegion,
      status: 'active',
      createdTurn: curTurn,
      expiresTurn: curTurn + 2,
      day: g.sd.世界状态?.天数 || 1
    }
    g.worldHooks.push(hook)
    if (g.worldHooks.length > 10) g.worldHooks = g.worldHooks.slice(-10)
    g.worldHookLastTurn = curTurn
    receipts.push('【动态局势涌现 · ' + hook.typeLabel + '】《' + hook.title + '》——' + hook.detail + '（请在 2 轮内处置，否则可能进一步发酵）')
    return hook
  }

  function tickWorldHooks(g, receipts = []) {
    if (!Array.isArray(g.worldHooks) || !g.worldHooks.length || g.end) return
    const curTurn = g.turn || 0
    const pr = g.sd.主角.政治资源 || {}, w = g.sd.世界状态
    for (const hk of g.worldHooks) {
      if (!hk || hk.status !== 'active') continue
      if (curTurn >= (hk.expiresTurn || 0)) {
        hk.status = 'expired'
        if (hk.type === 'rumor_wave') {
          pr.合法性 = Math.max(0, (pr.合法性 || 0) - 6)
          w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 5)
          receipts.push('【流言发酵失控】《' + hk.title + '》久未平息，引发基层猜忌：合法性 −6，紧张度 +5。')
        } else if (hk.type === 'public_incident') {
          w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 6)
          receipts.push('【突发插曲升温】《' + hk.title + '》未获及时安抚，紧张度 +6。')
        } else {
          receipts.push('【线人失联】原本有意投诚的线报《' + hk.title + '》见久无回音，已悄然隐匿。')
        }
      }
    }
  }

  function resolveWorldHook(g, hookId, choice, rand, receipts = []) {
    const hk = (g.worldHooks || []).find(x => x && x.id === hookId && x.status === 'active')
    if (!hk) throw Error('该局势动态已过期或已处置')
    const s = g.sd, h = s.主角, pr = h.政治资源 || {}, w = s.世界状态, m = s.主席团成员 || {}
    const notes = []
    if (choice === 'suppress') {
      if ((pr.政治资本 || 0) < 4 && (pr.秘密资金 || 0) < 5) throw Error('压制处置需要至少 4 政治资本或 5 秘密资金')
      if ((pr.政治资本 || 0) >= 4) { pr.政治资本 -= 4; notes.push('政治资本 −4') }
      else { pr.秘密资金 -= 5; notes.push('秘密资金 −5') }
      pr.合法性 = Math.min(100, (pr.合法性 || 0) + 4)
      w.局势紧张度 = clamp0100((w.局势紧张度 || 0) - 5)
      notes.push('及时压下风波：合法性 +4，紧张度 −5')
    } else if (choice === 'exploit') {
      if (hk.type === 'witness_defect') {
        const tn = (hk.targetSeat && m[hk.targetSeat]?.状态 === '在任') ? hk.targetSeat : Object.keys(m).find(n => m[n]?.状态 === '在任')
        if (tn) {
          const got = createInvestigationDossier(g, tn, rand || (n => Math.floor(Math.random() * n)))
          notes.push('秘密接应线人，获取新卷宗《' + got.key + '》')
        }
        pr.秘密资金 = Math.max(0, (pr.秘密资金 || 0) - 4)
        notes.push('支付线人费（秘密资金 −4）')
      } else {
        pr.政治资本 = Math.min(100, (pr.政治资本 || 0) + 5)
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 3)
        if (hk.targetSeat && m[hk.targetSeat]?.状态 === '在任') {
          m[hk.targetSeat].威信 = Math.max(0, (m[hk.targetSeat].威信 || 50) - 6)
          notes.push('借势反击 ' + hk.targetSeat.split('·').at(-1) + '（对方威信 −6）')
        }
        notes.push('借题发挥造势：政治资本 +5，紧张度 +3')
      }
    } else {
      notes.push('选择冷处理并撤下该简报')
    }
    hk.status = 'resolved'
    hk.resolvedChoice = choice
    receipts.push('【处置动态事件 · ' + hk.title + '】' + notes.join('；'))
    return { ok: true, hook: hk, notes }
  }

  function resolveRivalCustomScheme(g, who, rawScheme, rand, receipts = []) {
    if (!rawScheme || typeof rawScheme !== 'object') return null
    const m = g.sd?.主席团成员 || {}, h = g.sd.主角, w = g.sd.世界状态
    const actor = m[who]
    if (!actor || actor.状态 !== '在任' || g.pacts?.[who]) return null
    const op = ['sow_discord', 'plant_fake_dossier', 'move_seat', 'bribe_pawn'].includes(rawScheme.op) ? rawScheme.op : ''
    if (!op) return null

    const d20 = (typeof rand === 'function' ? rand(20) + 1 : Math.floor(Math.random() * 20) + 1)
    const mod = Math.floor(((actor.威信 || 50) - 40) / 15) + 1
    const total = d20 + mod
    const success = total >= 13
    const leaked = d20 <= 6 || (total < 13 && d20 <= 11)
    const short = who.split('·').at(-1)
    const detail = String(rawScheme.detail || '').trim().slice(0, 48)

    if (!success) {
      if (leaked) {
        actor.阴谋进度 = Math.max(0, (actor.阴谋进度 || 0) - 6)
        receipts.push('【政敌奇谋败露】' + short + ' 暗中策划「' + (detail || op) + '」失手泄密（暗骰 ' + total + ' vs DC13），自身阴谋 −6！')
      }
      return { op, success: false, leaked }
    }

    if (op === 'sow_discord') {
      const ally = Object.keys(g.pacts || {}).find(n => m[n]?.状态 === '在任')
      if (ally) {
        m[ally].对玩家态度 = limit((m[ally].对玩家态度 || 0) - 10)
        if (leaked) receipts.push('【政敌暗招 · 离间盟友】' + short + ' 暗中离间你与 ' + ally.split('·').at(-1) + '（' + (detail || '散布密谈流言') + '），对方态度 −10！')
      }
    } else if (op === 'plant_fake_dossier') {
      const targetOther = Object.keys(m).find(n => n !== who && m[n]?.状态 === '在任' && (!rawScheme.target || n.includes(String(rawScheme.target))))
      if (targetOther && h.机密档案库) {
        const fakeKey = targetOther.split('·').at(-1) + '匿名密报（来源不明）'
        if (!h.机密档案库[fakeKey]) {
          h.机密档案库[fakeKey] = {
            目标: targetOther,
            来源: '匿名投递信封',
            摘要: detail || ('匿名举报' + targetOther.split('·').at(-1) + '私调密账的复印件，印章边缘略有模糊'),
            可能伪造: true,
            已核验: false,
            已使用: false,
            已销毁: false,
            可信度: 42,
            状态: '在库'
          }
          receipts.push('【匿名密信入库】有人悄然向你案头塞入一份《' + fakeKey + '》（请务必先【核验卷宗】以防政敌钓鱼栽赃！）')
        }
      }
    } else if (op === 'move_seat') {
      const dest = CAPITAL_LOCATIONS.find(loc => rawScheme.target && loc.includes(String(rawScheme.target)))
      if (dest && !/匹兹堡|途中|未抵/.test(g.locations?.[who] || '')) {
        g.locations[who] = dest
        if (leaked) receipts.push('【政敌密动】眼线回报 ' + short + ' 悄然转移至「' + dest + '」部署（' + (detail || '秘密联络') + '）。')
      }
    } else if (op === 'bribe_pawn') {
      const pawn = Object.keys(g.recruitedPawns || {})[0]
      if (pawn) {
        w.局势紧张度 = clamp0100((w.局势紧张度 || 0) + 4)
        receipts.push('【暗线渗透预警】' + short + ' 正在暗中接触你收编的棋子「' + pawn + '」（紧张度 +4），务必留意稳固人心！')
      }
    }
    return { op, success: true, leaked }
  }

  return {
    setupCampaign,careerReport,auditSnapshot,scenarios,objectives,goals,ensure, prepare, sync, privateView, finish, brief, relation, stance, publicStance,
    contact, voices, getSchedule, dossierChains, createInvestigationDossier, tickProvinces, ensureDossiers,
    ensureLocations, updateLocations, applyDirectorLocations, presenceMap, CAPITAL_LOCATIONS, deptName,
    refillRivalAP, spendRivalAP, createAllyMotion, submitAgentMotion, maybeProposeRivalMotion, resolveRivalMotion, checkPendingMotion, sanitizeArchiveTitles,
    checkEndgameCoup, evaluateEnding, detectActiveCrisis, runCrisisFirefighting,
    shouldTriggerDispatch, maybeGenerateDispatch, resolveDispatch,
    syncWorldNarrativeState, adjustFear, computePurgeSupport, executeAssistedPurge,
    DEAD_STATUSES, isSeatDead, executeSeat, resolveExecutionCoverup, silenceExecutionWitness, checkPendingCoverupDeadline,
    registerDealProposal, resolvePrivateDeal, applyAiWorldHook, tickWorldHooks, resolveWorldHook, resolveRivalCustomScheme,
    computePrivateWhispers, computeMapAlerts, pickProactiveCaller, acceptPrivatePact,
    checkCrisisEscalation, resolveEscalatedCrisis,
    PAWN_SPECS, GREEDY_PAWNS, activatePawn, computeWargamePawnBonus, applyPawnTickAuras,
    PRESIDIUM_DOMAIN_PREFS, findAssistants, runCoAssist,
    DEPT_SPECS, ensureDepartments, syncDepartments, getDeptCheckBonus, resolveDeptAppointment,
    ensureRedBox, syncRedBox, unlockRedBoxKey, resolveRedBoxAction,
    BROADCAST_ROUTES, ensureBroadcast, computeBroadcastPower, resolveBroadcast,
    previewPlenum, MEDAL_SPECS, computeEarnedMedals, execFundOperation, markProvinceStabilized,
    PROVINCE_CRISIS_POOLS, maybeTriggerMilestoneCrisis, checkCoverupBombs,
    isArmedSeat, triggerArmedMidgameGrab, findDesperateArmedRival, syncMidgameGrabs, runRivalCounterPvp,
    checkPlayerBlitzCounter, hasFullMilitaryTakeover, isRebelLiberatedNode,
    WHITE_EAGLE_UNIT, isPlayerWarOwner, ensureWhiteEagle,
    GOVERNANCE_PLATFORMS, EPILOGUE_CHAPTERS, normalizeManifesto, buildEpilogueDossier
  }
})
