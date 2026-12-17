(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.FedFactions = factory()
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const clamp = x => Math.max(-100, Math.min(100, x))

  const RIVAL_RESOURCES = [
    '书记处人事档案与议程排期权',
    '保卫部窃听网络与二楼封锁权',
    '首都近卫师调动与警备通行证',
    '政务院外汇配额与煤钢调拨单',
    '《真理灯塔报》版面与广播电台',
    '元老院旧案卷宗与组织部人脉',
    '四大加盟共和国财政与铁路专列'
  ]

  function init(g, names) {
    const list = Object.keys(g.sd.主席团成员)
    if (!g.links) {
      g.links = []
      for (const [i, a] of list.entries()) {
        for (const b of list.slice(i + 1)) {
          const idxA = names.indexOf(a), idxB = names.indexOf(b)
          const key = [idxA, idxB].sort((x, y) => x - y).join('')
          const trust = ['05', '25', '36', '04'].includes(key) ? 28 : ['15', '23', '34', '06'].includes(key) ? -30 : 0
          const publicNote = trust >= 20 ? '往日多有协同，台面气氛尚算融洽' : trust <= -20 ? '曾在旧案与预算问题上公开顶撞' : '表面维持礼节，真实立场未明'
          const rumorNote = trust >= 20 ? '秘书圈传闻双方常在会前核对口径' : trust <= -20 ? '传言两派私下互相拦截对方的人事签呈' : '走廊传闻双方都在试探对方底牌'
          g.links.push({
            a, b, trust, allied: false, alliedUntil: null, history: [], debt: null, debtReason: '',
            resourceExchange: (RIVAL_RESOURCES[idxA] || '政治资源') + ' ⇄ ' + (RIVAL_RESOURCES[idxB] || '地方票仓'),
            publicNote, rumorNote, rumorRevealed: Math.abs(trust) >= 20, betrayalEvidence: null
          })
        }
      }
      return
    }
    for (const e of g.links) {
      const idxA = names.indexOf(e.a), idxB = names.indexOf(e.b)
      e.alliedUntil ??= null
      e.debtReason ??= e.debt ? '早年政治人情' : ''
      e.resourceExchange ??= (RIVAL_RESOURCES[idxA] || '机构权限') + ' ⇄ ' + (RIVAL_RESOURCES[idxB] || '派系支持')
      e.publicNote ??= e.allied ? '已在台面上形成协同阵线' : e.trust <= -20 ? '公开场合多次发生摩擦' : '表面维持程序往来'
      e.rumorNote ??= e.trust >= 15 ? '电报室流言称双方私下互通消息' : e.trust <= -15 ? '传闻双方在背后互相拆台' : '尚无明确流言'
      e.rumorRevealed ??= e.allied || Math.abs(e.trust) >= 20 || e.history.some(x => x.known)
      e.betrayalEvidence ??= null
    }
  }

  function active(g, e) {
    return [e.a, e.b].every(n => g.sd.主席团成员[n]?.状态 === '在任')
  }

  function own(g, n) {
    return g.links
      .filter(e => active(g, e) && [e.a, e.b].includes(n))
      .map(e => ({
        对象: e.a === n ? e.b : e.a, 信任: e.trust, 结盟: e.allied,
        盟约到期轮次: e.alliedUntil, 欠人情者: e.debt, 资源互需: e.resourceExchange, 最近: e.history.slice(-2)
      }))
  }

  function allowed(e) {
    if (e.allied) return ['交易', '密谋', '背叛']
    if (e.trust >= 20) return ['结盟', '交易', '密谋']
    return e.trust < 0 ? ['密谋', '交易'] : ['交易', '密谋']
  }

  function proposal(g, n, model, rand) {
    const pairs = g.links.filter(e => active(g, e) && [e.a, e.b].includes(n))
    if (!pairs.length) return null
    const e = pairs.find(x => model.partner !== n && [x.a, x.b].includes(model.partner)) || pairs[rand(pairs.length)]
    const choices = allowed(e)
    const action = choices.includes(model.move) ? model.move : choices[rand(choices.length)]
    return { e, n, action }
  }

  function settle(g, decisions, rand) {
    const m = g.sd.主席团成员, used = new Set(), done = []
    const curTurn = g.actionTurn ?? g.turn
    const playerDept = g.sd?.主角?.派系 || '我方'
    for (const e of g.links) {
      if (e.allied && e.alliedUntil && curTurn >= e.alliedUntil) {
        e.allied = false
        e.alliedUntil = null
        e.covert = false
        e.publicNote = '原有盟约期满，双方暂缓联合行动'
      }
    }
    for (const d of decisions) {
      const p = d.pair
      if (!p || done.length >= 2) continue
      const { e, n, action } = p, b = e.a === n ? e.b : e.a
      if (!active(g, e) || used.has(n) || used.has(b) || !allowed(e).includes(action)) continue
      if (g.rivalAP?.[n] && g.rivalAP[n].cur <= 0) continue
      if (g.rivalAP?.[n]) g.rivalAP[n].cur = Math.max(0, g.rivalAP[n].cur - 1)
      used.add(n); used.add(b)
      const a = m[n], v = m[b]
      const plot = (x, delta) => { x.阴谋进度 = Math.min(Math.max(99, x.阴谋进度), Math.max(0, x.阴谋进度 + delta)) }
      let detail = '', visibility = 'top_secret', nextRumor = ''
      if (action === '结盟') {
        e.allied = true; e.alliedUntil = curTurn + 5; e.trust += 18
        e.publicNote = n.split('·').at(-1) + '与' + b.split('·').at(-1) + '达成临时同盟（有效期至第' + e.alliedUntil + '行动轮）'
        detail = '缔结限时盟约，下次表决相互影响'; visibility = 'public'
      } else if (action === '背叛') {
        e.covert = false; e.allied = false; e.alliedUntil = null; e.debt = null; e.debtReason = ''; e.trust = -45
        plot(v, -15); plot(a, 6)
        e.publicNote = '盟约破裂，双方在走廊与会议室公然翻脸'
        e.betrayalEvidence = {
          key: '背叛密录·' + n.split('·').at(-1) + '倒戈' + (g.turn + 1),
          target: n, victim: b, turn: g.turn + 1,
          summary: n + '暗中出卖原盟友' + b + '的串联名单，换取自身脱身与压制对手。'
        }
        detail = '撕毁盟约，对方阴谋受挫并留下背叛痕迹'; visibility = 'public'
      } else if (action === '交易') {
        e.trust += 14
        if (e.debt) {
          const debtor = e.debt, creditor = debtor === n ? b : n
          plot(m[creditor], 8); plot(m[debtor], -4)
          e.debt = null; e.debtReason = ''
          detail = debtor + '归还人情，为对方串联'
        } else {
          e.debt = b
          e.debtReason = '第' + (g.turn + 1) + '轮交换「' + e.resourceExchange.split(' ⇄ ')[0] + '」'
          plot(v, 5)
          detail = b + '获得情报与资源，欠下一次政治人情'
        }
        nextRumor = '秘书处传言' + n.split('·').at(-1) + '与' + b.split('·').at(-1) + '近期有过私下资源交换'
      } else if (e.trust >= 0) {
        const candidates = Object.keys(m).filter(x => x !== n && x !== b && m[x].状态 === '在任')
        const target = candidates[rand(candidates.length || 1)]
        const hitPlayer = !target || (a.对玩家态度 < -10 && v.对玩家态度 < -10 && rand(100) < 40)
        if (hitPlayer) {
          detail = '合谋在议程与舆论上共同排挤' + playerDept + '（玩家）'
          nextRumor = '走廊风声称' + n.split('·').at(-1) + '与' + b.split('·').at(-1) + '正准备联手夹击我方'
        } else {
          plot(m[target], -9)
          detail = '联合排挤' + target
          nextRumor = '传闻' + n.split('·').at(-1) + '与' + b.split('·').at(-1) + '正联手压制' + target.split('·').at(-1)
        }
        e.trust += 6; plot(a, 4); plot(v, 4)
      } else {
        plot(v, -7); e.trust -= 6
        detail = '暗中拆台，削弱对方的串联'
        nextRumor = '机要员私语称' + n.split('·').at(-1) + '暗中破坏了' + b.split('·').at(-1) + '的票仓联系'
      }
      e.trust = clamp(e.trust)
      const known = ['结盟', '背叛'].includes(action) || rand(100) < 28
      if (known && visibility !== 'public') visibility = 'secret'
      const rumored = !known && rand(100) < 45
      if (rumored) { e.rumorRevealed = true; visibility = 'rumor' }
      // 仅公开或流言层级才写入 rumorNote，严防绝密行动内容直泄
      if ((known || rumored) && nextRumor) e.rumorNote = nextRumor
      const event = { turn: g.turn + 1, n, b, action, detail, known, rumored, layer: visibility }
      e.history.push(event)
      for (const name of [n, b]) {
        g.profiles[name].history.push('第' + event.turn + '轮 ' + n + '与' + b + ' · ' + action + ' · ' + detail)
      }
      done.push(event)
    }
    return done
  }

  function publicLinks(g) {
    return g.links.map(e => {
      const history = e.history.filter(x => x.known)
      const rumors = e.history.filter(x => !x.known && x.rumored)
      const isActive = active(g, e)
      const visibleAlliance=e.allied&&!e.covert
      const state = !isActive ? '离任' : visibleAlliance ? '结盟' : history.at(-1)?.action || (e.rumorRevealed || rumors.length ? '流言' : '未明')
      const layer = !isActive ? '离任' : visibleAlliance || history.some(x => x.layer === 'public') ? '公开关系' : history.length ? '已知秘密' : (e.rumorRevealed || rumors.length) ? '流言关系' : '绝密未明'
      const debtVisible = history.some(x => x.action === '交易') ? e.debt : null
      return {
        a: e.a, b: e.b, state, layer,
        alliedUntil: visibleAlliance ? e.alliedUntil : null,
        publicNote: e.publicNote,
        rumor: (e.rumorRevealed || rumors.length || history.length) ? e.rumorNote : '尚无可靠流言，需派人调查',
        resourceExchange: history.length ? e.resourceExchange : '需调查后确认双方资源筹码',
        debt: debtVisible, debtReason: debtVisible ? e.debtReason : '',
        secretCount: history.filter(x => x.layer === 'secret').length,
        rumorCount: rumors.length, hiddenHint: rumors.length > 0, history
      }
    })
  }

  function investigate(g, n) {
    let k = 0
    for (const e of g.links) {
      if ([e.a, e.b].includes(n)) {
        if(e.covert&&e.allied){e.covert=false;e.publicNote='调查证实双方有秘密盟约';k++}
        e.rumorRevealed = true
        for (const x of e.history) {
          if (!x.known) { x.known = true; x.layer = 'secret'; k++ }
        }
        if (e.betrayalEvidence && !e.betrayalEvidence.collected && g.sd?.主角?.机密档案库) {
          const ev = e.betrayalEvidence
          g.sd.主角.机密档案库[ev.key] = {
            目标: ev.target, 摘要: ev.summary, 可信度: 88, 已使用: false, 已销毁: false, 状态: '在库',
            来源: '政敌关系调查 · 内部密录', 时间: '第' + ev.turn + '轮', 关联人物: [ev.target, ev.victim],
            证据链: '主席团派系背叛录', 链序: 2, 已核验: true
          }
          ev.collected = true
        }
      }
    }
    return k
  }

  function influence(g, n, original) {
    let total = 0
    for (const e of g.links.filter(x => active(g, x) && x.allied && [x.a, x.b].includes(n))) {
      const other = e.a === n ? e.b : e.a
      total += Math.sign(original[other] - original[n]) * 8
    }
    return Math.min(16, Math.max(-16, total))
  }

  return { init, own, proposal, settle, publicLinks, investigate, influence }
})
