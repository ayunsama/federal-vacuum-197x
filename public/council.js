/**
 * 政治机关交互界面模块：
 * 1. 主席团会议厅（议案文本、修正案谈判、政治压力条件、公开/真实立场分离、轮流发言与逐席亮灯唱票）
 * 2. 政敌四层关系网（公开/流言/已知秘密/绝密未明、资源互需、债务、盟约期限、拖拽平移与层级筛选）
 * 3. 机密卷宗与证据链档案室（打字机档案卡、红印章、证据链图谱、真伪核验、阵营解读、销毁、移动端左右滑动）
 * 4. 动态地图面板（五维指标条、突发危机、代表进京路线、地方稳控）
 * 5. 多渠道每日简报与 6 段政治日程（8 大媒体/机构视觉皮肤、矛盾口径对照）
 */

function politicalTools() {
  const count = Object.values(g.sd.主角.机密档案库).filter(f => !f.已使用 && !f.已销毁).length
  const chainReady = (g.chains || []).filter(c => c.corroborated).length
  const nodes = g.wargameNodes || []
  const taken = nodes.filter(n => n.owner === '进攻部队' || n.owner === '白鹰乔装行动队').length
  const engaged = nodes.filter(n => n.engaged).length
  const hp = g.sd.主角.基础状态?.HP
  const hpTag = hp ? `${hp.当前}/${hp.最大}` : '备战'
  const warTag = taken ? `已控 ${taken}/5` : engaged ? `交战 ${engaged}处` : (g.sd.世界状态.局势紧张度 >= 60 ? '戒严态' : '5节点')
  const mapAlertN = (g.mapAlerts || []).length
  return `<div class="toolrow icon-toolrow">
    <button onclick="meeting()" title="主席团会议厅：查看议案、修正案与唱票预估"><span class="tr-ico">${typeof ico === 'function' ? ico('council') : '🏛'}</span><b>会议</b><em>07</em></button>
    <button onclick="$('#map').click()" title="联邦地图：四大共和国 26 席地方态势与稳控"><span class="tr-ico">${typeof ico === 'function' ? ico('map') : '🗺'}</span><b>地图</b><em class="${mapAlertN ? 'warn' : ''}">${mapAlertN ? '▲' + mapAlertN : '26'}</em></button>
    <button onclick="network()" title="主席团四层谍报关系网"><span class="tr-ico">${typeof ico === 'function' ? ico('relations') : '🕸'}</span><b>关系</b><em>4层</em></button>
    <button onclick="vault()" title="机密卷宗与证据链联证档案室"><span class="tr-ico">${typeof ico === 'function' ? ico('dossier') : '📁'}</span><b>卷宗</b><em class="${chainReady ? 'good' : ''}">${count}${chainReady ? '⚡' : ''}</em></button>
    <button onclick="bulletin()" title="每日 8 渠道中央简报与日程"><span class="tr-ico">${typeof ico === 'function' ? ico('press') : '📰'}</span><b>简报</b><em>D${g.sd.世界状态.天数}</em></button>
    <button onclick="combatPanel()" title="1v1 战术交锋面板"><span class="tr-ico">${typeof ico === 'function' ? ico('lock') : '⚔'}</span><b>交锋</b><em>${esc(hpTag)}</em></button>
    <button onclick="wargamePanel()" title="首都五大战区军事推演"><span class="tr-ico">${typeof ico === 'function' ? ico('compass') : '🎯'}</span><b>军推</b><em>${esc(warTag)}</em></button>
  </div>`
}

function agency(title, content) {
  modal(`<div class="office"><div class="meta">联邦中央委员会　/　第 ${g.turn} 轮　·　${esc(g.sd.世界状态.时刻)}</div><h2>${title}</h2>${content}</div>`)
  $('dialog').scrollTop = 0
}

function delegate(kind, values = {}) {
  if (g.end) return
  $('dialog').close()
  if (!$('#kind')) play()
  $('#kind').value = kind
  $('#kind').onchange()
  for (const [id, value] of Object.entries(values)) {
    if ($('#' + id)) $('#' + id).value = value
  }
  if ($('#args')?.onchange) $('#args').onchange()
  $('#choice').scrollIntoView({ block: 'center' })
  $('#send').focus({ preventScroll: true })
}

function memberList() {
  return data.people
    .map((p, i) => ({ id: p.id, n: i === g.i ? g.sd.主角.姓名 : p.姓名, i }))
    .sort((a, b) => (a.i - g.i + 7) % 7 - (b.i - g.i + 7) % 7)
}

/**
 * 1. 主席团会议厅
 */
function meeting(replay = false) {
  const people = memberList()
  const latest = g.sessions.filter(x => x.scope === '主席团').at(-1)
  const current = latest?.turn === g.turn
  const motion = g.motion || { title: '推举治丧主席', version: 1, text: '依例推举治丧主席并筹备中央全会。', clauses: [] }
  const isCustomVote = current && (latest?.isCustom || latest?.isRival || (latest?.motion && latest.motion !== motion.title))
  const displayTitle = isCustomVote ? latest.motion : (motion.title || '推举治丧主席')
  const displayText = isCustomVote ? (latest.motionText || latest.motion) : (motion.text || '')
  const displayClauses = isCustomVote ? (latest.clauses || []) : (motion.clauses || [])
  const displayBadge = isCustomVote ? '本轮表决议案' : (displayClauses.length ? '已附加 ' + displayClauses.length + ' 项条款' : '原始草案')
  if (!replay) flashTransition('书记处通知 · 主席团会议', '第 ' + g.sd.世界状态.天数 + ' 天 · 请核对议案条款与各席政治条件', 'gold')
  if (window.FedBGM) FedBGM.setScene('council')

  const activePresSeats = 1 + Object.values(g.sd.主席团成员 || {}).filter(a => a && a.状态 === '在任').length
  const majorityThr = Math.floor(activePresSeats / 2) + 1
  const roomActions = g.end ? '' : `<div class="roomactions">
    <button id="callvote" class="red">主席团表决 · 1 AP</button>
    <button id="customMotion">自拟决议表决 · 1 AP</button>
    <button id="congress" ${!g.auth || g.sd.世界状态.天数 < 5 ? 'disabled' : ''}>${g.sd.世界状态.天数 < 7 ? '提前紧急全会 · 1 AP' : '全会表决 · 1 AP'}</button>
    <button id="replaySpeech">轮流发言念诵</button>
    ${current ? '<button id="replayVote">重播逐席唱票</button>' : ''}
    <small>当前主席团在任 ${activePresSeats} 席，过半通过须 ${majorityThr} 票。点击「轮流发言念诵」或发起表决时，将按委员专属声线逐席亮灯念诵发言与唱票宣言。</small>
  </div>`

  const resList = g.resolutions || []
  const resBox = resList.length ? `<section class="resolutions-card">
    <div class="meta">已通过并生效的主席团决议（${resList.length} 项 · 规则与 AI 全程执行）</div>
    ${resList.slice().reverse().map(r => `<div class="res-item"><b>《${esc(r.title)}》</b><span>第 ${r.day} 天 · ${r.yes} 赞成 / ${r.no} 反对</span><p>${esc(r.text)}</p>${r.effects?.length ? `<div class="res-eff">${r.effects.map(e => `<em>✓ ${esc(e)}</em>`).join('')}</div>` : ''}</div>`).join('')}
  </section>` : ''

  const motionBox = `<section class="motion-card">
    <div class="between"><div><span class="meta">${isCustomVote ? '本轮表决议案 · 第 ' + g.turn + ' 轮' : '当前主线议案 · 版本 v' + esc(motion.version || 1)}</span><h3>${esc(displayTitle)}</h3></div><span class="chip">${displayBadge}</span></div>
    <p>${esc(displayText)}</p>
    ${displayClauses.length ? `<div class="clause-list">${displayClauses.map(c => `<span class="clause-tag">✓ ${esc(c.by.split('·').at(-1))}：${esc(c.condition)}</span>`).join('')}</div>` : ''}
  </section>${resBox}`

  agency('主席团会议厅', `${motionBox}
  <div class="floor">
    <div class="oak"><div class="meta">${isCustomVote ? '本轮唱票' : '议案　/　0' + esc(motion.version || 1)}</div><b>${esc(displayTitle)}</b><div id="tally"></div></div>
    ${people.map(({ id, n }, i) => {
      const a = i * 2 * Math.PI / 7
      const seat = g.seats[n]
      const isSusp = !!g.restraints?.[n]?.suspended
      const seatImg = window.FedMeta ? FedMeta.renderExprPortrait(id, isSusp ? 'detained' : (seat?.publicStance || seat?.stance || ''), n, n) : img(id)
      return `<button class="chairseat ${isSusp ? 'suspended-seat' : ''}" data-chair="${i}" style="left:${50 + 38 * Math.sin(a)}%;top:${49 + 37 * Math.cos(a)}%">${seatImg}<b>${esc(n.split('·').at(-1))}</b><small>${i ? (isSusp ? '停职待查' : esc(seat?.publicStance || seat?.stance)) : '我方席位'}</small></button>`
    }).join('')}
  </div>
  <div id="speaker" aria-live="polite"></div>
  ${roomActions}
  ${(g.floorEvents || []).length ? `<div class="floor-feed"><div class="meta">近期议场交锋与打断记录</div>${g.floorEvents.slice(-4).reverse().map(ev => `<div class="result"><b>第 ${ev.turn} 轮 · ${esc(ev.type)}</b>　${esc(ev.text)}</div>`).join('')}</div>` : ''}
  <div class="minutes"><h3>会议记录与唱票档案</h3>
    ${g.debates.slice().reverse().map(d => info('第 ' + d.turn + ' 轮 · 致' + esc(d.who), '<p>' + esc(d.text) + '</p>' + Object.entries(d.replies).map(([n, x]) => '<div class="result">' + esc(n) + '　' + esc(x) + '</div>').join(''))).join('')}
    ${g.sessions.length ? g.sessions.slice().reverse().map(v => info('第 ' + v.turn + ' 轮 · ' + v.motion + '　' + (v.passed ? '通过' : '否决') + '　' + v.yes + ' 票赞成', (v.motionText ? '<p><small>' + esc(v.motionText) + '</small></p>' : '') + esc(v.detail || '') + (v.votes ? Object.entries(v.votes).map(([n, x]) => `<div class="result"><b>${esc(n)}</b> · ${esc(x)}${v.reasons?.[n] ? ' — ' + esc(v.reasons[n]) : ''}</div>`).join('') : ''))).join('') : '尚未正式表决'}
  </div>`)

  const nodes = [...document.querySelectorAll('[data-chair]')]
  let demoTimer = null
  let replaying = false
  let councilSeq = 0
  function stopDemo() {
    councilSeq++
    if (demoTimer) { clearTimeout(demoTimer); demoTimer = null }
    replaying = false
    if (window.FedTTS) FedTTS.stop()
    if ($('#replaySpeech')) $('#replaySpeech').textContent = '轮流发言念诵'
    if ($('#replayVote')) $('#replayVote').textContent = '重播逐席唱票'
  }
  $('dialog').addEventListener('close', stopDemo, { once: true })

  function seatSpokenLine(i, forVote = false) {
    const { n } = people[i], a = g.seats[n], m = g.sd.主席团成员[n]
    const activeSeat = !i || m?.状态 === '在任'
    if (!activeSeat) return '本席缺席。'
    if (forVote && current && latest?.votes) {
      const vText = latest.votes[n]?.split('(')[0] || '弃权'
      const reason = latest.reasons?.[n] ? latest.reasons[n].replace(/^[「“]|[」”]$/g, '') : ''
      if (!i) return `我方主持本案表决，这一票投${vText}。`
      return reason ? `这一票，我投${vText}。${reason}` : `这一票，我投${vText}。`
    }
    return i ? (a?.speech || '我方保留意见。') : `现在召开主席团会议，请各位委员就《${displayTitle}》依次亮明立场。`
  }

  function speak(i) {
    const { n, id } = people[i], a = g.seats[n], m = g.sd.主席团成员[n]
    nodes.forEach((x, j) => x.classList.toggle('talking', i === j))
    const activeSeat = !i || m?.状态 === '在任'
    const curVote = current && latest?.votes ? (latest.votes[n]?.split('(')[0] || '') : ''
    const speech = curVote
      ? (i ? `这一票，我投${curVote}。` : `我方在本案表决中投出${curVote}票。`)
      : (i ? (activeSeat ? a.speech : '本席缺席。') : '你可以先点选任意委员查看其政治压力，选择公开发言、暂停私谈或起草修正案回应条件。')
    const voteReason = current && i && latest.reasons?.[n] ? `<div class="vote-reason">唱票理由：${esc(latest.reasons[n])}</div>` : ''
    const pressureBox = i && activeSeat ? `<div class="pressure-box">
      <span>政治压力：<b>${esc(a.pressure)}</b> ${a.conditionMet ? '<strong class="good">[已写入修正案]</strong>' : '<strong class="warn">[未满足]</strong>'}</span>
      <small>公开口风：${esc(a.publicStance)} ｜ 私下真实态：${esc(a.stance)}（态度 ${m.对玩家态度}）</small>
    </div>` : ''
    const speakerMood = !activeSeat ? 'detained' : (curVote ? (curVote === '赞成' ? 'smirk' : curVote === '反对' ? 'angry' : 'tense') : (a?.publicStance || ''))
    const speakerImg = window.FedMeta ? FedMeta.renderExprPortrait(id, speakerMood, n, n) : img(id)
    $('#speaker').innerHTML = `${speakerImg}<div>
      <div class="talk-head"><em>${esc(n)}</em>　<small>${i ? esc(a.relation) : '我方主持'}</small><button type="button" class="tts-btn" id="seatSpeakBtn" data-idle="念诵本席">念诵本席</button></div>
      <div class="speech-line">“${esc(speech)}”</div>
      ${voteReason}${pressureBox}
    </div>
    ${i && !g.end && activeSeat ? `<div class="speaker-btns">
      <button id="privTalk">密室私聊(0 AP)</button>
      <button id="address">公开发言</button>
      <button id="persuade">正式游说(1 AP)</button>
      <button id="draft" ${a.conditionMet || g.sd.主角.政治资源.政治资本 < 5 ? 'disabled' : ''}>写修正案(5政资)</button>
    </div>` : ''}`
    if ($('#seatSpeakBtn')) $('#seatSpeakBtn').onclick = () => {
      if (window.FedTTS) FedTTS.speak({ actorId: id, actorName: n, mood: i ? (a?.publicStance || '冷静') : '沉稳主持', text: seatSpokenLine(i, current), el: $('#speaker'), force: true })
    }
    if ($('#privTalk')) $('#privTalk').onclick = () => { stopDemo(); $('dialog').close(); if (typeof openPrivateChat === 'function') openPrivateChat(n) }
    if ($('#address')) $('#address').onclick = () => { delegate('议场发言', { who: n }); $('#text').focus() }
    if ($('#persuade')) $('#persuade').onclick = () => delegate('游说委员', { who: n })
    if ($('#draft')) $('#draft').onclick = () => delegate('起草修正案', { who: n })
  }

  nodes.forEach((el, i) => el.onclick = () => { stopDemo(); speak(i) })
  const target = g.debates.at(-1)
  const start = target?.turn === g.turn ? people.findIndex(a => a.n === target.who) : people.findIndex((x, i) => i && g.sd.主席团成员[x.n].状态 === '在任')
  speak(Math.max(0, start))

  function count(k) {
    let yes = 0, no = 0, abstain = 0
    for (let j = 0; j < k; j++) {
      const vote = latest.votes[people[j].n]?.split('(')[0] || '缺席'
      const label = nodes[j].querySelector('small')
      label.textContent = vote
      label.className = vote === '赞成' ? 'good' : vote === '反对' ? 'bad' : ''
      nodes[j].classList.add('lit-seat')
      if (vote === '赞成') yes++
      if (vote === '反对') no++
      if (vote === '弃权') abstain++
    }
    $('#tally').innerHTML = `<span class="good">${yes} 赞成</span>　<span class="bad">${no} 反对</span>　${abstain} 弃权<br>${k === 7 ? (latest.passed ? '议案通过' : '议案未通过') : '逐席亮灯唱票中'}`
  }

  async function runRollCall() {
    stopDemo()
    const mySeq = councilSeq
    replaying = true
    if ($('#replayVote')) $('#replayVote').textContent = '停止唱票'
    const room = $('.floor')
    nodes.forEach((nEl, idx) => {
      nEl.classList.remove('lit-seat')
      const seat = g.seats[people[idx].n]
      const sm = nEl.querySelector('small')
      sm.className = ''
      sm.textContent = idx ? (seat?.publicStance || seat?.stance || '') : '我方席位'
    })
    const useVoice = !!(window.FedTTS && FedTTS.shouldAutoCouncil())
    for (let i = 0; i < 7; i++) {
      if (mySeq !== councilSeq || !room.isConnected || !$('dialog').open) return
      speak(i)
      count(i + 1)
      if (useVoice) {
        const p = people[i]
        const voteWord = latest.votes[p.n]?.split('(')[0] || '弃权'
        await FedTTS.speak({ actorId: p.id, actorName: p.n, mood: voteWord === '反对' ? '冷硬反对' : voteWord === '赞成' ? '郑重赞成' : '审慎保留', text: seatSpokenLine(i, true), el: $('#speaker') })
        if (mySeq !== councilSeq) return
        await new Promise(r => { demoTimer = setTimeout(r, 260) })
      } else {
        await new Promise(r => { demoTimer = setTimeout(r, 680) })
      }
    }
    if (mySeq === councilSeq) {
      replaying = false
      if ($('#replayVote')) $('#replayVote').textContent = '重播逐席唱票'
    }
  }

  if (current && replay) {
    runRollCall()
  } else if (current) {
    count(7)
  } else {
    $('#tally').textContent = g.auth ? '主席团已授权' : '等待表决（当前 ' + activePresSeats + ' 席在任，需 ' + majorityThr + ' 票）'
  }

  if ($('#replayVote')) {
    $('#replayVote').onclick = () => {
      if (replaying) { stopDemo(); count(7); return }
      runRollCall()
    }
  }

  if ($('#replaySpeech')) {
    $('#replaySpeech').onclick = async () => {
      if (replaying) { stopDemo(); return }
      stopDemo()
      const mySeq = councilSeq
      replaying = true
      $('#replaySpeech').textContent = '停止念诵'
      const room = $('.floor')
      const order = [0, 6, 5, 4, 3, 2, 1]
      const useVoice = !!(window.FedTTS && FedTTS.shouldAutoCouncil())
      for (let pos = 0; pos < order.length; pos++) {
        if (!replaying || mySeq !== councilSeq || !room.isConnected || !$('dialog').open) return
        const idx = order[pos]
        const p = people[idx]
        if (idx && g.sd.主席团成员[p.n]?.状态 !== '在任') continue
        speak(idx)
        if (useVoice) {
          await FedTTS.speak({ actorId: p.id, actorName: p.n, mood: idx ? (g.seats[p.n]?.publicStance || '严肃') : '沉稳主持', text: seatSpokenLine(idx, false), el: $('#speaker') })
          if (mySeq !== councilSeq) return
          await new Promise(r => { demoTimer = setTimeout(r, 320) })
        } else {
          await new Promise(r => { demoTimer = setTimeout(r, 950) })
        }
      }
      if (mySeq === councilSeq) {
        replaying = false
        if ($('#replaySpeech')) $('#replaySpeech').textContent = '轮流发言念诵'
      }
    }
  }
  if (!g.end) {
    $('#callvote').onclick = () => { stopDemo(); delegate('主席团表决') }
    if ($('#customMotion')) $('#customMotion').onclick = () => {
      stopDemo()
      delegate('主席团表决')
      if ($('#text')) {
        $('#text').placeholder = '填写自拟决议内容（如：规定保卫部一切拘捕与监听须经主席团三人联署审批 / 推举我方出任代理最高主席）'
        $('#text').focus()
      }
    }
    $('#congress').onclick = () => { stopDemo(); delegate('全会表决') }
  }
}

function shortDeptTag(roleText) {
  const s = String(roleText || '')
  if (/保卫|内务/.test(s)) return '国家保卫部'
  if (/近卫/.test(s)) return '首都近卫军'
  if (/书记处/.test(s)) return '中央书记处'
  if (/军委|元帅|总参/.test(s)) return '中央军委'
  if (/政务院|总理/.test(s)) return '联邦政务院'
  if (/宣传/.test(s)) return '中央宣传部'
  if (/工业|五大湖|地方/.test(s)) return '工业与地方'
  return s.slice(0, 6) || '主席团'
}

function myNetwork() {
  const people = memberList()
  const color = { 敌对: '#e26a5a', 盟友: '#4fc89a', 友好: '#7ebad4', 观望: '#d1a862', 我方: '#dfb670' }
  const W = 1000, H = 520
  const coords = people.map((_, i) => {
    if (i === 0) return [500, 260]
    const angle = (i - 1) * Math.PI / 3
    return [Math.round(500 + 345 * Math.sin(angle)), Math.round(260 - 190 * Math.cos(angle))]
  })
  const edges = []
  const badges = []
  const dots = []
  const allyCnt = people.slice(1).filter(p => g.pacts?.[p.n]).length
  const activeCnt = people.slice(1).filter(p => g.sd.主席团成员?.[p.n]?.状态 === '在任').length

  people.forEach(({ id, n }, i) => {
    const [cx, cy] = coords[i]
    const m = i ? g.sd.主席团成员[n] : null
    const isOut = !!(m && m.状态 !== '在任')
    const isAlly = !!(i && g.pacts?.[n])
    const isRestrained = !!(i && g.restraints?.[n])
    const type = i ? (isOut ? '离任' : isAlly ? '盟友' : g.seats[n].relation) : '我方'
    const stroke = isOut ? '#576066' : (color[type] || '#91897c')
    if (i) {
      const mx = Math.round((500 + cx) / 2), my = Math.round((260 + cy) / 2)
      const dash = isOut ? '4 5' : type === '观望' ? '7 5' : type === '敌对' ? '9 4' : 'none'
      edges.push(`<line x1="500" y1="260" x2="${cx}" y2="${cy}" stroke="${stroke}" stroke-width="${isAlly ? 3.2 : isOut ? 1.2 : 2.1}" opacity="${isOut ? .3 : .92}" stroke-dasharray="${dash}"/>`)
      const lbl = isOut ? '已离任' : `${isAlly ? '★同盟' : type} ${m.对玩家态度 >= 0 ? '+' : ''}${m.对玩家态度}`
      badges.push(`<g class="intel-edge-badge" data-person-edge="${i}" transform="translate(${mx},${my})">
        <rect x="-42" y="-11" width="84" height="22" rx="2" fill="#10161be8" stroke="${stroke}" stroke-width="1.2"/>
        <text y="3.5" text-anchor="middle" fill="${isOut ? '#8b9398' : '#f4e6c8'}" font-size="11" font-weight="700" font-family="Consolas,sans-serif">${esc(lbl)}</text>
      </g>`)
    }
    const att = m ? Number(m.对玩家态度 || 0) : 100
    const attPct = Math.round((Math.max(-100, Math.min(100, att)) + 100) / 2)
    const scheme = m ? Number(m.阴谋进度 || 0) : 0
    const pillCls = isOut ? 'out' : isAlly ? 'ally' : isRestrained ? 'restrained' : ''
    const pillTxt = !i ? '我方中枢' : isOut ? m.状态 : isAlly ? '★ 正式同盟' : isRestrained ? '受约束' : g.seats[n].relation
    dots.push(`<button class="intel-node ${!i ? 'is-self' : ''} ${isAlly ? 'is-ally' : ''} ${isOut ? 'is-out' : ''}" data-person="${i}" style="left:${(cx / W * 100).toFixed(2)}%;top:${(cy / H * 100).toFixed(2)}%">
      <span class="intel-pin"></span>
      <div class="intel-node-top">${img(id)}<div class="intel-node-id"><b>${esc(n.split('·').at(-1))}</b><span class="dept-tag">${esc(shortDeptTag(i ? m.职务 : g.sd.主角.职务))}</span><span class="intel-status-pill ${pillCls}">${esc(pillTxt)}</span></div></div>
      ${i && !isOut ? `<div class="intel-bars">
        <div class="intel-bar-row"><span>态度</span><div class="intel-bar-track"><i class="intel-bar-fill" style="width:${attPct}%;background:${att >= 20 ? '#2f966a' : att <= -20 ? '#c44233' : '#b88a3a'}"></i></div><b class="intel-bar-val">${att >= 0 ? '+' : ''}${att}</b></div>
        <div class="intel-bar-row"><span>阴谋</span><div class="intel-bar-track"><i class="intel-bar-fill" style="width:${scheme}%;background:${scheme >= 70 ? '#c43b2b' : '#7b55a8'}"></i></div><b class="intel-bar-val">${scheme}%</b></div>
      </div>` : ''}
    </button>`)
  })

  agency('我方关系与密约档案', `<div class="intel-header">
    <div class="intel-stamp-row"><span class="intel-stamp">绝密 · 中枢人脉辐射图</span><span class="intel-code">FILE // PRES-MY-${g.sd.世界状态.天数}D · 第 ${g.turn} 轮</span></div>
    <div class="intel-kpis"><span class="intel-kpi">在任同僚<b>${activeCnt}/6</b></span><span class="intel-kpi">正式同盟<b>${allyCnt}</b></span><button onclick="network()">切换：六席四层谍报关系网 →</button></div>
  </div>
  <div class="intel-viewport"><div class="intel-board">
    <svg class="intel-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      <ellipse cx="500" cy="260" rx="345" ry="190" fill="none" stroke="#b5925828" stroke-dasharray="6 6"/>
      <ellipse cx="500" cy="260" rx="185" ry="102" fill="none" stroke="#b592581c" stroke-dasharray="3 5"/>
      <line x1="60" y1="260" x2="940" y2="260" stroke="#b5925816"/><line x1="500" y1="24" x2="500" y2="496" stroke="#b5925816"/>
      ${edges.join('')}${badges.join('')}
    </svg>${dots.join('')}
  </div></div>
  <div id="connection"></div>`)

  function select(i) {
    const { n } = people[i], s = g.seats[n], m = g.sd.主席团成员[n], pledges = g.sd.主角.密谋承诺
    document.querySelectorAll('[data-person]').forEach((el, j) => el.classList.toggle('talking', j === i))
    const history = g.contacts.filter(x => !i || x.name === n).slice(-6).reverse()
    const promises = Object.entries(pledges).filter(([k]) => !i || n === k)
    $('#connection').innerHTML = `<div class="between"><h3>${esc(n)}</h3><em>${i ? '态度 ' + esc(m.对玩家态度) + '　｜　阴谋 ' + esc(m.阴谋进度) + '%　｜　' + esc(s.relation) : '我方全部密谋承诺与暗线汇总'}</em></div>
    ${i ? '<p><b>政治目标：</b>' + esc(s.goal) + '<br><b>会议条件：</b>' + esc(s.pressure) + (s.conditionMet ? ' <strong class="good">✓ 已满足</strong>' : '') + '</p>' : ''}
    ${g.pacts[n] ? '<p><b>正式盟约：</b>' + esc(g.pacts[n].terms) + (g.pacts[n].expiresTurn ? '（有效期至第 ' + g.pacts[n].expiresTurn + ' 轮）' : '') + '</p>' : ''}
    ${promises.map(([k, v]) => '<p><b>暗线承诺：</b>' + esc(k) + ' · ' + esc(v) + '</p>').join('')}
    ${history.map(x => '<div class="result">' + esc(x.name) + '　' + esc(x.text) + '</div>').join('') || '<small>尚无交往记录</small>'}
    ${i && !g.end && m.状态 === '在任' ? `<div class="roomactions"><button id="lobby">游说委员 · 1 AP</button><button id="draftClause" ${s.conditionMet || g.sd.主角.政治资源.政治资本 < 5 ? 'disabled' : ''}>写修正案 · 1 AP</button><button id="ally" ${m.对玩家态度 < -15 || g.pacts[n] || g.sd.主角.政治资源.政治资本 < (m.对玩家态度 < 0 ? 10 : 8) ? 'disabled' : ''}>${m.对玩家态度 < 0 ? '脆弱结盟(10政资)' : '提议结盟(8政资)'}</button><small>正常结盟需态度 ≥ 0（8 政资）；−15 ~ −1 可耗 10 政资尝试脆弱利益同盟。</small></div>` : ''}`
    if ($('#ally')) {
      $('#ally').onclick = () => delegate('缔结同盟', { who: n })
      $('#lobby').onclick = () => delegate('游说委员', { who: n })
      $('#draftClause').onclick = () => delegate('起草修正案', { who: n })
    }
  }
  document.querySelectorAll('[data-person]').forEach((el, i) => el.onclick = () => select(i))
  document.querySelectorAll('[data-person-edge]').forEach(el => el.onclick = () => select(+el.dataset.personEdge))
  select(0)
}

/**
 * 2. 冷战谍报公文式·主席团四层关系网（精确矢量坐标 + 贝塞尔曲线防重叠 + 连线中点印章 + 档案纸明细）
 */
function network() {
  const members = memberList().slice(1)
  const W = 1000, H = 520
  // 舒展的六角情报站布局（防名牌重叠，预留中点连线标签空间）
  const coords = [
    [500, 86],   // 顶
    [835, 178],  // 右上
    [835, 358],  // 右下
    [500, 446],  // 底
    [165, 358],  // 左下
    [165, 178]   // 左上
  ]
  const color = { 结盟: '#4fc89a', 交易: '#e8b960', 密谋: '#b88ef5', 背叛: '#eb6454', 流言: '#c99b4f', 未明: '#6a7982', 离任: '#4c5459' }
  const layers = ['全部', '公开关系', '流言关系', '已知秘密', '绝密未明']
  let currentLayer = '全部', currentMember = -1, selectedPairKey = ''

  const activeCount = members.filter(x => g.sd.主席团成员?.[x.n]?.状态 === '在任').length
  const layerCounts = Object.fromEntries(layers.map(l => [l, l === '全部' ? g.links.length : g.links.filter(e => e.layer === l).length]))
  const knownSecCnt = g.links.filter(e => e.layer === '已知秘密').length
  const hiddenCnt = g.links.filter(e => e.hiddenHint || e.layer === '绝密未明').length

  agency('主席团四层关系网', `<div class="intel-header">
    <div class="intel-stamp-row">
      <span class="intel-stamp">绝密 · 灰楼情报关系图谱</span>
      <span class="intel-code">DOSSIER // KGB-PRES-74 · 第 ${g.sd.世界状态.天数} 天 · 第 ${g.turn} 轮</span>
    </div>
    <div class="intel-kpis">
      <span class="intel-kpi">在任<b>${activeCount}/6</b></span>
      <span class="intel-kpi">已破秘密<b>${knownSecCnt}</b></span>
      <span class="intel-kpi">未明暗线<b>${hiddenCnt}</b></span>
      <button onclick="myNetwork()">我方关系与密约 →</button>
    </div>
  </div>
  <div class="areas" id="layerFilter">${layers.map((l, idx) => `<button data-layer="${esc(l)}" class="${idx === 0 ? 'active' : ''}">${esc(l)} (${layerCounts[l]})</button>`).join('')}</div>
  <div class="intel-viewport" id="netViewport"><div class="intel-board" id="netCanvas">
    <svg class="intel-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"></svg>
    ${members.map(({ id, n }, i) => {
      const m = g.sd.主席团成员[n]
      const isOut = m.状态 !== '在任'
      const isAlly = !!g.pacts?.[n]
      const isRestrained = !!g.restraints?.[n]
      const att = Number(m.对玩家态度 || 0)
      const attPct = Math.round((Math.max(-100, Math.min(100, att)) + 100) / 2)
      const scheme = Number(m.阴谋进度 || 0)
      const pillCls = isOut ? 'out' : isAlly ? 'ally' : isRestrained ? 'restrained' : ''
      const pillTxt = isOut ? m.状态 : isAlly ? '★ 同盟' : isRestrained ? '受约束' : '在任'
      const [cx, cy] = coords[i]
      return `<button class="intel-node ${isAlly ? 'is-ally' : ''} ${isOut ? 'is-out' : ''}" data-rival="${i}" style="left:${(cx / W * 100).toFixed(2)}%;top:${(cy / H * 100).toFixed(2)}%">
        <span class="intel-pin"></span>
        <div class="intel-node-top">${img(id)}<div class="intel-node-id"><b>${esc(n.split('·').at(-1))}</b><span class="dept-tag">${esc(shortDeptTag(m.职务))}</span><span class="intel-status-pill ${pillCls}">${esc(pillTxt)}</span></div></div>
        ${!isOut ? `<div class="intel-bars">
          <div class="intel-bar-row"><span>态度</span><div class="intel-bar-track"><i class="intel-bar-fill" style="width:${attPct}%;background:${att >= 20 ? '#2f966a' : att <= -20 ? '#c44233' : '#b88a3a'}"></i></div><b class="intel-bar-val">${att >= 0 ? '+' : ''}${att}</b></div>
          <div class="intel-bar-row"><span>阴谋</span><div class="intel-bar-track"><i class="intel-bar-fill" style="width:${scheme}%;background:${scheme >= 70 ? '#c43b2b' : '#7b55a8'}"></i></div><b class="intel-bar-val">${scheme}%</b></div>
        </div>` : ''}
      </button>`
    }).join('')}
  </div></div>
  <div class="intel-legend">
    <div class="intel-legend-items">
      <span class="intel-legend-item" style="color:${color.结盟}"><i class="intel-swatch double"></i>结盟</span>
      <span class="intel-legend-item" style="color:${color.交易}"><i class="intel-swatch"></i>交易</span>
      <span class="intel-legend-item" style="color:${color.密谋}"><i class="intel-swatch dashed"></i>密谋</span>
      <span class="intel-legend-item" style="color:${color.背叛}"><i class="intel-swatch dashed"></i>背叛/翻脸</span>
      <span class="intel-legend-item" style="color:${color.流言}"><i class="intel-swatch dotted"></i>流言试探</span>
      <span class="intel-legend-item" style="color:${color.未明}"><i class="intel-swatch dotted"></i>绝密未明</span>
      <span class="intel-legend-item" style="color:${color.离任}"><i class="intel-swatch"></i>离任淡化</span>
    </div>
    <small style="color:#a89b84">点委员卡片或连线印章可聚焦脉络 · 拖拽画布可平移</small>
  </div>
  <div id="pairbook"></div>`)

  const vp = $('#netViewport'), cv = $('#netCanvas')
  let drag = null, pan = { x: 0, y: 0 }
  vp.onpointerdown = e => { if (e.target.closest('button') || e.target.closest('.intel-edge-badge')) return; drag = { sx: e.clientX - pan.x, sy: e.clientY - pan.y } }
  vp.onpointermove = e => { if (!drag) return; pan = { x: Math.max(-90, Math.min(90, e.clientX - drag.sx)), y: Math.max(-70, Math.min(70, e.clientY - drag.sy)) }; cv.style.transform = `translate(${pan.x}px,${pan.y}px)` }
  vp.onpointerup = vp.onpointercancel = () => { drag = null }

  const idx = n => members.findIndex(x => x.n === n)
  const pairKeyOf = e => e.a + '||' + e.b

  function draw(selected, focusPair = '') {
    currentMember = selected
    selectedPairKey = focusPair
    const n = members[selected]?.n

    const bgGrid = `<g pointer-events="none">
      <ellipse cx="500" cy="266" rx="345" ry="188" fill="none" stroke="#b5925824" stroke-dasharray="6 6"/>
      <ellipse cx="500" cy="266" rx="190" ry="102" fill="none" stroke="#b5925818" stroke-dasharray="3 5"/>
      <line x1="60" y1="266" x2="940" y2="266" stroke="#b5925814"/>
      <line x1="500" y1="22" x2="500" y2="500" stroke="#b5925814"/>
      <text x="500" y="270" text-anchor="middle" fill="#b5925826" font-size="13" font-weight="700" letter-spacing="4" font-family="Consolas,monospace">TOP SECRET // PRESIDIUM MATRIX</text>
    </g>`

    const edgePaths = []
    const badgeEls = []
    g.links.forEach((e, ei) => {
      const ia = idx(e.a), ib = idx(e.b)
      if (ia < 0 || ib < 0) return
      const [x1, y1] = coords[ia], [x2, y2] = coords[ib]
      const pk = pairKeyOf(e)
      const focusMember = !n || [e.a, e.b].includes(n)
      const focusLayer = currentLayer === '全部' || e.layer === currentLayer
      const focusExact = !selectedPairKey || selectedPairKey === pk
      const focus = focusMember && focusLayer && focusExact
      const isOutEdge = e.state === '离任'
      const isDim = !focus || isOutEdge
      const stColor = color[e.state] || '#797d80'

      // 弦心微弧曲线：对角线略微偏折防止 15 条线在圆心堆叠成糊团
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
      const dx = x2 - x1, dy = y2 - y1
      const len = Math.hypot(dx, dy) || 1
      const isDiag = Math.abs(ia - ib) === 3
      const bend = isDiag ? ((ei % 2 === 0 ? 1 : -1) * 44) : ((mx - 500) * 0.08 + (my - 266) * 0.08)
      const nx = -dy / len, ny = dx / len
      const qx = mx + nx * (isDiag ? bend : 16), qy = my + ny * (isDiag ? bend : 16)
      // 二次贝塞尔 t=0.5 中点坐标
      const bx = Math.round(0.25 * x1 + 0.5 * qx + 0.25 * x2)
      const by = Math.round(0.25 * y1 + 0.5 * qy + 0.25 * y2)

      const dash = e.state === '未明' ? '4 5' : e.state === '流言' ? '7 4 2 4' : (e.state === '密谋' || e.state === '背叛') ? '9 5' : 'none'
      const width = selectedPairKey === pk ? 3.8 : isOutEdge ? 1.1 : (e.state === '结盟' || e.state === '背叛' || e.state === '密谋') ? 2.6 : e.state === '未明' ? 1.35 : 2.1
      const op = selectedPairKey === pk ? 1 : isOutEdge ? (focus ? .24 : .08) : (focus ? (e.state === '未明' ? .55 : .92) : .11)

      edgePaths.push(`<g class="intel-edge-hit" data-edge-key="${esc(pk)}">
        <path d="M ${x1} ${y1} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2} ${y2}" fill="none" stroke="transparent" stroke-width="14"/>
        ${e.state === '结盟' && focus && !isOutEdge ? `<path d="M ${x1} ${y1} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2} ${y2}" fill="none" stroke="${stColor}" stroke-width="6.5" opacity=".18"/>` : ''}
        <path d="M ${x1} ${y1} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2} ${y2}" fill="none" stroke="${stColor}" stroke-width="${width}" stroke-dasharray="${dash}" opacity="${op}"/>
      </g>`)

      // 焦点内非离任关系（或在单一成员/单一连线聚焦时）显示中点谍报印章标签
      const showBadge = focus && !isOutEdge && (e.state !== '未明' || !!n || selectedPairKey === pk)
      if (showBadge) {
        const badgeText = e.state + (e.debt ? '·债' : e.hiddenHint ? '?' : '')
        const bw = Math.max(40, badgeText.length * 11 + 12)
        badgeEls.push(`<g class="intel-edge-badge" data-edge-key="${esc(pk)}" transform="translate(${bx},${by})" opacity="${isDim ? .35 : 1}">
          <rect x="${-bw / 2}" y="-10" width="${bw}" height="20" rx="2" fill="#0f1519ee" stroke="${stColor}" stroke-width="${selectedPairKey === pk ? 1.8 : 1.1}"/>
          <text y="3.5" text-anchor="middle" fill="${stColor}" font-size="10.5" font-weight="700">${esc(badgeText)}</text>
        </g>`)
      }
    })

    $('#netCanvas svg').innerHTML = bgGrid + edgePaths.join('') + badgeEls.join('')
    document.querySelectorAll('[data-rival]').forEach((el, i) => el.classList.toggle('talking', selected === i))
    document.querySelectorAll('[data-edge-key]').forEach(el => {
      el.onclick = ev => {
        ev.stopPropagation()
        const k = el.dataset.edgeKey
        draw(currentMember, selectedPairKey === k ? '' : k)
      }
    })

    const list = g.links
      .filter(e => (!n || [e.a, e.b].includes(n)) && (currentLayer === '全部' || e.layer === currentLayer) && (!selectedPairKey || pairKeyOf(e) === selectedPairKey))
      .sort((a, b) => {
        const aOut = a.state === '离任' ? 1 : 0, bOut = b.state === '离任' ? 1 : 0
        if (aOut !== bOut) return aOut - bOut
        return (b.history.at(-1)?.turn || 0) - (a.history.at(-1)?.turn || 0)
      })

    const selM = n ? g.sd.主席团成员[n] : null
    const headerStrip = `<div class="intel-profile-strip">
      <div>
        <h3>${esc(selectedPairKey ? selectedPairKey.split('||').map(x => x.split('·').at(-1)).join(' × ') + ' · 双人关系专卷' : (n ? n + ' · 情报专档' : '主席团全部四层情报关系卷宗（' + list.length + ' 组）'))}</h3>
        <div class="intel-profile-meta">${selM
          ? `${esc(selM.职务)} ｜ 状态：${esc(selM.状态)} ｜ 对我态度 ${selM.对玩家态度 >= 0 ? '+' : ''}${selM.对玩家态度} ｜ 阴谋 ${selM.阴谋进度}% ｜ 威信 ${selM.威信} ｜ 所在：${esc(g.seats?.[n]?.location || g.locations?.[n] || '联邦大厦')}`
          : '情报四层递进：Ⅰ 公开关系（盟约/翻脸） → Ⅱ 流言关系（风声试探） → Ⅲ 已知秘密（调查揭露的交易与人情债） → Ⅳ 绝密未明（需用「调查政敌」撬开）。'}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${n || selectedPairKey ? '<button id="allpairs">显示全部 15 组</button>' : ''}
        ${n && !g.end && selM?.状态 === '在任' ? '<button id="trace" class="red">调查此人 · 1 AP</button>' : ''}
      </div>
    </div>`

    const cardsHtml = list.length ? `<div class="intel-dossier-grid" ${list.length === 1 ? 'style="grid-template-columns:1fr"' : ''}>${list.map(e => {
      const aShort = e.a.split('·').at(-1), bShort = e.b.split('·').at(-1)
      const stColor = color[e.state] || '#797d80'
      const logs = e.history.slice(-4).reverse().map(x => `<div class="intel-log-item"><b>第 ${x.turn} 轮 [${esc(x.layer === 'public' ? '公开' : x.layer === 'rumor' ? '流言' : '秘密')}]</b> ${esc(x.n)} → ${esc(x.b)} · ${esc(x.action)}：${esc(x.detail)}</div>`).join('')
      return `<article class="intel-dossier-card st-${esc(e.state)} ${selectedPairKey === pairKeyOf(e) ? 'focused-pair' : ''}">
        <div class="intel-dossier-head">
          <div>
            <div class="intel-dossier-names">${esc(aShort)} × ${esc(bShort)}</div>
            <small style="color:#695843">${esc(e.layer)}${e.alliedUntil ? ' · 盟约至第 ' + e.alliedUntil + ' 行动轮（约剩 ' + Math.max(1, e.alliedUntil - (g.actionTurn || 0)) + ' 轮）' : ''}</small>
          </div>
          <span class="intel-dossier-stamp" style="color:${stColor === '#6a7982' || stColor === '#4c5459' ? '#5c5246' : stColor}">${esc(e.state)}</span>
        </div>
        <div class="intel-dossier-rows">
          <div><b>公开态势：</b>${esc(e.publicNote)}</div>
          <div><b>流言风声：</b>${esc(e.rumor)}</div>
          <div><b>资源互需：</b>${esc(e.resourceExchange)}</div>
        </div>
        ${e.debt ? `<div class="intel-dossier-warn">政治人情债：${esc(e.debt)} 欠下人情（${esc(e.debtReason)}）</div>` : ''}
        ${e.hiddenHint ? '<div class="intel-dossier-secret">绝密暗线提示：灰楼监听显示两人仍有未破译秘密往来，可用「调查政敌」或拉拢电话总局局长「芬奇」撬开。</div>' : ''}
        ${logs ? `<div class="intel-dossier-logs">${logs}</div>` : '<div class="intel-dossier-logs"><small style="color:#7c6c56">尚无已核实秘密往来记录</small></div>'}
      </article>`
    }).join('')}</div>` : '<div class="result">当前筛选层级下暂无匹配关系记录。</div>'

    $('#pairbook').innerHTML = headerStrip + cardsHtml
    if ($('#allpairs')) $('#allpairs').onclick = () => draw(-1, '')
    if ($('#trace')) $('#trace').onclick = () => delegate('调查政敌', { who: n })
  }

  document.querySelectorAll('[data-rival]').forEach((el, i) => el.onclick = () => draw(currentMember === i && !selectedPairKey ? -1 : i, ''))
  document.querySelectorAll('#layerFilter button').forEach(btn => btn.onclick = () => {
    currentLayer = btn.dataset.layer
    document.querySelectorAll('#layerFilter button').forEach(x => x.classList.toggle('active', x === btn))
    draw(currentMember, '')
  })
  draw(-1, '')
}

/**
 * 3. 机密卷宗与证据链档案室（含完整「联证爆破」规则透出与精确节点/有效卷宗计数）
 */
function vault() {
  const files = Object.entries(g.sd.主角.机密档案库)
  const chains = g.chains || []
  const chainMap = Object.fromEntries(chains.map(c => [c.name, c]))
  const hasBrooks = !!g.recruitedPawns?.['塞缪尔·布鲁克斯']

  const chainBox = `<section class="chain-board">
    <div class="meta">政治证据链拼图 · 联证爆破机制</div>
    <div class="corrob-guide">
      <b>什么是「联证」？如何触发？</b><br>
      当<b>同一条证据链</b>下同时存有 <b>≥ 2 份未使用且无伪造风险的有效卷宗</b>在库时，该链自动激活「⚡ 联证就绪」。无需额外按钮——直接点击该链下任意一张有效卷宗的 <b>「公开证据 / ⚡ 联证公开」</b>（1 AP）即可自动引爆互相印证！
      <div class="corrob-pills">
        <span class="corrob-pill">打击力度：2d6+4 → 3d6+6 重创</span>
        <span class="corrob-pill">额外奖励：我方合法性 +8</span>
        <span class="corrob-pill">震慑翻倍：目标态度 −23 / 忌惮 +16</span>
        <span class="corrob-pill">${hasBrooks ? '✓ 已联动布鲁克斯：头版再砸威信−6/阴谋−6' : '提示：拉拢总编布鲁克斯可再叠头版 −6 威信'}</span>
      </div>
    </div>
    <div class="chain-grid">${chains.map(c => {
      const steps = c.blueprint.length ? c.blueprint : c.collected.map(x => x.key)
      const hitNodes = steps.filter((stepName, idx) => c.collected.some(x => x.key === stepName || x.order === idx + 1)).length
      const validCnt = Number(c.validUnusedCount || 0)
      const badgeCls = c.corroborated ? 'ready' : validCnt === 1 ? 'near' : 'idle'
      const badgeTxt = c.corroborated ? '⚡ 联证就绪（公开即触发）' : validCnt === 1 ? '差 1 份有效证即可联证' : '待搜集有效卷宗'
      return `<div class="chain-card ${c.corroborated ? 'ready' : ''}">
        <div class="between"><b>${esc(c.name)}</b><span class="chain-badge ${badgeCls}">${esc(badgeTxt)}</span></div>
        <div class="chain-submeta">主线拼图 ${hitNodes}/${c.total} 节点 ｜ 累计入库 ${c.collected.length} 份 ｜ 当前可触发联证的有效未用卷宗 <b>${validCnt}</b> 份</div>
        <div class="chain-steps">${steps.map((stepName, idx) => {
          const hit = c.collected.find(x => x.key === stepName || x.order === idx + 1)
          return `<span class="chain-node ${hit ? 'hit' : ''}">${idx > 0 ? '→ ' : ''}${esc(stepName)}${hit ? ' ✓' : ''}</span>`
        }).join('')}</div>
      </div>`
    }).join('')}</div>
  </section>`

  agency('机密卷宗与证据链档案室', `${storyDesk()}<div class="between"><small>每份卷宗含来源、时间、可信度与阵营解读。点击有效卷宗的「公开证据」即可在主席团引爆黑料。</small>${g.end ? '' : '<button id="investigate" class="red">调查政敌搜集新证 →</button>'}</div>
  ${chainBox}
  <div class="folders">${files.map(([key, f], i) => {
    const statusText = f.已销毁 ? '已销毁' : f.转交 ? '已转交' : f.已使用 ? '已公开' : f.伪造确认 ? '伪造破绽' : f.已核验 ? '已核验' : '机密待核'
    const stampClass = f.伪造确认 ? 'bad' : f.已核验 ? 'good' : ''
    const cInfo = chainMap[f.证据链 || '权力越界与密谋链']
    const isUsable = !f.已使用 && !f.已销毁 && !f.转交
    const isRisky = !!(f.伪造确认 || (f.可能伪造 && !f.已核验))
    const canCorrob = !!(isUsable && !isRisky && cInfo?.corroborated)
    const camps = f.阵营解读 ? Object.entries(f.阵营解读).map(([k, v]) => `<div><em>${esc(k)}：</em>${esc(v)}</div>`).join('') : ''
    return `<section class="folder typewriter-card">
      <div class="between"><small>档案 № ${i + 1} · ${esc(f.证据链 || '权力越界与密谋链')}${canCorrob ? '<span class="corrob-tag">⚡ 可触发联证</span>' : ''}</small><b class="${stampClass}">${esc(statusText)}</b></div>
      <h3>${esc(key)}</h3>
      <div class="dossier-meta">指向：${esc(f.目标)} ｜ 可信度 <strong>${esc(f.可信度)}%</strong> ｜ 来源：${esc(f.来源 || '书记处')}</div>
      <small>时间：${esc(f.时间 || '国丧期间')} ｜ 关联：${esc((f.关联人物 || [f.目标]).join('、'))}</small>
      <p>${esc(f.摘要)}</p>
      ${camps ? `<div class="camp-notes">${camps}</div>` : ''}
      ${f.可能伪造 && !f.已核验 ? '<div class="warn">警戒：来源可信度偏低，未核验前不计入联证且公开可能反噬合法性 −12，请先「核验真伪」。</div>' : ''}
      ${f.转交 ? '<div class="result">接收人：' + esc(f.转交) + '</div>' : !f.已使用 && !f.已销毁 && !g.end ? `<div class="roomactions">
        <button data-verify="${i}" ${f.已核验 ? 'disabled' : ''}>核验真伪</button>
        <button data-leak="${i}" class="${canCorrob ? 'corrob-btn' : 'red'}">${canCorrob ? '⚡ 联证公开 (3d6+6 · 合法性+8)' : '公开证据'}</button>
        <select data-swap-who="${i}" aria-label="选择交易对象">${Object.keys(g.seats).filter(n => g.sd.主席团成员[n].状态 === '在任' && !g.sd.主角.密谋承诺[n]).map(n => `<option value="${esc(n)}">${esc(n.split('·').at(-1))}${n === f.目标 ? '（当事人·私下摊牌）' : ''}</option>`).join('')}</select>
        <button data-swap="${i}">交易/摊牌</button>
        <button data-burn="${i}">销毁</button>
      </div>` : ''}
    </section>`
  }).join('') || '<p>尚无卷宗。</p>'}</div>
  <small>提示：同链 ≥ 2 份有效未用卷宗即可激活「联证」；若误公开伪造或未核验存疑卷宗将反噬合法性 −12。</small>`)

  bindCaseDesk()
  if ($('#investigate')) $('#investigate').onclick = () => delegate('调查政敌')
  document.querySelectorAll('[data-verify]').forEach(el => el.onclick = () => delegate('核验卷宗', { file: files[+el.dataset.verify][0] }))
  document.querySelectorAll('[data-leak]').forEach(el => el.onclick = () => delegate('公开卷宗', { file: files[+el.dataset.leak][0] }))
  document.querySelectorAll('[data-burn]').forEach(el => el.onclick = () => delegate('销毁卷宗', { file: files[+el.dataset.burn][0] }))
  document.querySelectorAll('[data-swap]').forEach(el => el.onclick = () => {
    const idx = +el.dataset.swap
    const [file] = files[idx]
    const selEl = document.querySelector('[data-swap-who="' + idx + '"]')
    const who = selEl?.value
    if (!who) return alert('当前没有合适的接收人')
    delegate('交易卷宗', { file, who })
  })
}

/**
 * 4. 每日 6 段政治日程 + 8 渠道多媒体简报（机构纸张与视觉皮肤）
 */
function bulletin() {
  const sch = g.schedule || { day: g.sd.世界状态.天数, phase: g.sd.世界状态.当前阶段, countdown: g.sd.世界状态.治丧倒计时小时, items: [] }
  const agendaHtml = sch.items.map((x, idx) => `<div class="schedule-row ${x.status}">
    <b>${esc(x.time)}</b>
    <span>0${idx + 1}. ${esc(x.title)}</span>
    <small>${esc(x.place)} · ${esc(x.desc)}</small>
  </div>`).join('')

  agency('每日中央简报与政治日程', `<div class="schedule">
    <div class="between"><div class="meta">第 ${sch.day} 天 / ${esc(sch.phase)} / 倒计时 ${sch.countdown} 小时</div>${!g.end && sch.current?.suggest ? `<button onclick="delegate('${esc(sch.current.suggest)}')">进入当前日程推荐行动 →</button>` : ''}</div>
    ${agendaHtml}
  </div>
  <div class="areas" id="dayTabs">${g.bulletins.map((b, i) => `<button data-day="${i}">第 ${b.day} 天</button>`).join('')}</div>
  <section id="pressArea"></section>`)

  const buttons = [...document.querySelectorAll('#dayTabs [data-day]')]
  let activeChannel = 'all'

  function renderDay(i) {
    buttons.forEach((btn, j) => btn.classList.toggle('active', i === j))
    const b = g.bulletins[i]
    const channels = b.channels || []
    const filterBar = channels.length ? `<div class="channel-tabs">
      <button data-ch="all" class="${activeChannel === 'all' ? 'active' : ''}">全部 8 渠道对照</button>
      ${channels.map(ch => `<button data-ch="${esc(ch.id)}" class="${activeChannel === ch.id ? 'active' : ''}">${esc(ch.name)}</button>`).join('')}
    </div>` : ''
    const shown = activeChannel === 'all' ? channels : channels.filter(c => c.id === activeChannel)
    const cardsHtml = shown.map(ch => `<article class="intel-card style-${esc(ch.style)}">
      <div class="between"><span class="intel-name">${esc(ch.name)}</span><small class="intel-tag">${esc(ch.tag)} · ${esc(ch.reliability)}</small></div>
      <p>${ch.style === 'redacted' ? esc(ch.text).replaceAll('【已遮挡】', '<span class="redacted-bar">████</span>') : esc(ch.text)}</p>
    </article>`).join('')

    $('#pressArea').innerHTML = `${filterBar}
    <div id="press">
      <div class="mast">真理灯塔报</div>
      <div class="dateline">华盛顿　/　国丧第 ${b.day} 天　·　截至 ${esc(b.time)}</div>
      <h2>${esc(b.headline)}</h2>
      <div class="columns"><div><h3>地方急电</h3><p>${esc(b.wire)}</p></div><div><h3>秘书汇报</h3><p>${esc(b.secretary)}</p></div></div>
      <h3>当日政局大事纪要</h3>${(() => {
        const rawEv = b.events || []
        const notes = rawEv.filter(x => String(x).startsWith('议事磋商 · '))
        const major = rawEv.filter(x => !String(x).startsWith('议事磋商 · ') && !/^第\d+轮\s+自由讨论$/.test(String(x).trim()))
        const discussLegacy = rawEv.filter(x => /^第\d+轮\s+自由讨论$/.test(String(x).trim())).length
        const summaryLine = notes[0] || (discussLegacy ? '议事磋商 · 当日累计进行了 ' + discussLegacy + ' 轮中枢闭门交谈与试探' : '')
        return (major.length ? major.map(x => '<div class="press-ev-major">• ' + esc(x) + '</div>').join('') : '<div class="press-ev-muted">当日尚无正式表决或重大政令记录</div>') + (summaryLine ? '<div class="press-ev-muted">' + esc(summaryLine) + '</div>' : '')
      })()}
    </div>
    ${cardsHtml ? `<div class="intel-grid">${cardsHtml}</div>` : ''}`

    document.querySelectorAll('.channel-tabs button').forEach(btn => btn.onclick = () => {
      activeChannel = btn.dataset.ch
      renderDay(i)
    })
  }

  buttons.forEach((el, i) => el.onclick = () => renderDay(i))
  renderDay(buttons.length - 1)
}

/**
 * 5. 动态地图联邦各共和国状态面板
 */
function provincePanel(i) {
  if (i === 4) {
    return Object.entries(g.sd.地方与部门票仓)
      .filter(([k]) => k !== '地方工业诸侯')
      .map(([k, v]) => `<div class="between">${esc(k)}　${v.席位} 席<em>倾向 ${v.倾向}</em></div>`)
      .join('')
  }
  const p = g.provinces[i]
  const last = g.sessions.filter(v => v.scope === '全会').at(-1)
  const result = last?.detail?.split(p.name + ':')[1]?.split(/[；→]/)[0]
  const metrics = [
    ['工业稳定度', p.industry ?? 60],
    ['工人情绪', p.labor ?? 50],
    ['地方忠诚度', p.loyalty ?? 45],
    ['铁路运输', p.rail ?? 70],
    ['代表团态度', Math.round(((p.score ?? 0) + 100) / 2)]
  ]
  const crisisFlag = p.crisis && p.crisis !== '局势暂稳'
  return `<div class="province-box">
    <div class="between"><div><b>${esc(p.force)}</b><div class="${crisisFlag ? 'warn' : 'good'}">实时局势：${esc(p.crisis || '局势暂稳')} · ${esc(p.routeStatus || '专列通行中')}</div><small>核心诉求：${esc(p.issue)} · 当前倾向 ${p.score}${result ? ' · 上次全会 ' + esc(result) : ''}</small></div>
    ${g.end ? '' : `<div class="roomactions"><button onclick="delegate('争取地方',{region:g.provinces[${i}].name})">争取该团 · 1AP</button><button class="red" onclick="delegate('地方稳控',{region:g.provinces[${i}].name})" ${g.sd.主角.政治资源.政治资本 < 5 ? 'disabled' : ''}>稳控局势 · 5政资</button></div>`}</div>
    <div class="prov-metrics">${metrics.map(([label, valNum]) => `<div><div class="between"><small>${label}</small><em>${label === '代表团态度' ? p.score : valNum}</em></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, valNum))}%"></i></div></div>`).join('')}</div>
  </div>`
}

/**
 * 6. 1v1 战术交锋面板（敌我实时血条/体力/防御/先攻对抗条 + 技能卡牌一键释放）
 */
function combatPanel(initialTarget = '') {
  const s = g.sd, h = s.主角
  const rivals = Object.entries(s.主席团成员)
  const activeRivals = rivals.filter(([, m]) => m.状态 === '在任')
  const roster = activeRivals.length ? activeRivals : rivals
  let targetName = (initialTarget && s.主席团成员[initialTarget])
    ? initialTarget
    : (g.combat?.target && s.主席团成员[g.combat.target] ? g.combat.target : roster[0][0])

  const pct = (cur, max) => Math.max(0, Math.min(100, max > 0 ? Math.round((Number(cur) || 0) / max * 100) : 0))
  const heroId = data.people[g.i]?.id || 'gregory'
  const idOf = name => data.people.find(p => p.姓名 === name)?.id || 'kane'
  const shortN = name => String(name || '').split('·').at(-1)
  if (window.FedBGM) FedBGM.setScene('dispute')

  agency('1v1 战术交锋 · 权力短兵相接', `<div class="combat-wrap">
    <div class="combat-picker">
      <span class="meta">选定交锋目标（点击切换对手）</span>
      <div class="combat-tabs" id="combatTabs"></div>
    </div>
    <div id="combatStage"></div>
  </div>`)

  function render() {
    const m = s.主席团成员[targetName]
    const seat = g.seats?.[targetName] || {}
    const hHP = h.基础状态?.HP || { 当前: 24, 最大: 24 }
    const hSP = h.基础状态?.体力 || { 当前: 20, 最大: 20 }
    const mHP = m.基础状态?.HP || { 当前: 24, 最大: 24 }
    const mSP = m.基础状态?.体力 || { 当前: 20, 最大: 20 }
    const cb = g.combat || {}
    const hasInit = cb.playerInit && cb.rivalInit && (!cb.target || cb.target === targetName)
    const pInit = cb.playerInit?.total ?? 0
    const rInit = cb.rivalInit?.total ?? 0
    const initSum = Math.max(1, pInit + rInit)
    const pPct = Math.max(18, Math.min(82, Math.round(pInit / initSum * 100)))
    const pFirst = pInit >= rInit
    const targetDead = m.状态 !== '在任'

    $('#combatTabs').innerHTML = rivals.map(([name, infoObj]) => {
      const dead = infoObj.状态 !== '在任'
      return `<button type="button" class="cb-tab ${name === targetName ? 'active' : ''} ${dead ? 'out' : ''}" data-who="${esc(name)}">
        ${img(idOf(name))}
        <span><b>${esc(shortN(name))}</b><small>${dead ? esc(infoObj.状态) : 'HP ' + (infoObj.基础状态?.HP?.当前 ?? '?') + '/' + (infoObj.基础状态?.HP?.最大 ?? '?')}</small></span>
      </button>`
    }).join('')

    const rivalSkills = Object.entries(m.技能 || {})
    const heroSkills = Object.entries(h.技能 || {})

    $('#combatStage').innerHTML = `
      <div class="combat-arena">
        <div class="fighter-card hero">
          <div class="fc-head">
            ${img(heroId, 'portrait')}
            <div>
              <span class="fc-role">我方 · ${esc(h.战斗定位 || '中枢政斗家')}</span>
              <h3>${esc(h.姓名)}</h3>
              <small>防御 <b>${esc(h.防御 ?? 12)}</b> · 剩余 AP <b>${esc(h.政治资源.AP.当前)}/3</b></small>
            </div>
          </div>
          <div class="fc-bars">
            <div class="between"><small>生命 HP</small><em>${esc(hHP.当前)} / ${esc(hHP.最大)}</em></div>
            <div class="fc-bar hp"><i style="width:${pct(hHP.当前, hHP.最大)}%"></i></div>
            <div class="between"><small>体力 SP</small><em>${esc(hSP.当前)} / ${esc(hSP.最大)}</em></div>
            <div class="fc-bar sp"><i style="width:${pct(hSP.当前, hSP.最大)}%"></i></div>
          </div>
          <div class="fc-stats">${Object.entries(h.六维 || {}).map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div>
        </div>

        <div class="combat-vs-col">
          <div class="vs-emblem">VS</div>
          ${hasInit ? `<div class="cb-init-box">
            <div class="meta">当前先攻对抗</div>
            <div class="cb-init-nums"><b class="${pFirst ? 'good' : ''}">${esc(pInit)}</b><span>vs</span><b class="${!pFirst ? 'bad' : ''}">${esc(rInit)}</b></div>
            <div class="ev-tug"><i class="ev-tug-l" style="width:${pPct}%"></i><i class="ev-tug-r" style="width:${100 - pPct}%"></i></div>
            <small class="${pFirst ? 'good' : 'bad'}">${pFirst ? '我方掌握先手' : esc(shortN(targetName)) + '抢占先机'}</small>
          </div>` : `<div class="cb-init-box empty"><div class="meta">先攻尚未判定</div><small>先手压制可打乱对手节奏</small></div>`}
          ${g.end || targetDead ? '' : `<button type="button" class="red" id="cbInitBtn">抢占先攻 · 1 AP</button>`}
        </div>

        <div class="fighter-card rival ${targetDead ? 'out' : ''}">
          <div class="fc-head">
            ${img(idOf(targetName), 'portrait')}
            <div>
              <span class="fc-role bad">对手 · ${esc(m.战斗定位 || m.状态)}</span>
              <h3>${esc(targetName)}</h3>
              <small>防御 <b>${esc(m.防御 ?? 12)}</b> · 态 <b>${esc(m.对玩家态度)}</b> · 谋 <b>${esc(m.阴谋进度)}%</b></small>
            </div>
          </div>
          <div class="fc-bars">
            <div class="between"><small>生命 HP</small><em>${esc(mHP.当前)} / ${esc(mHP.最大)}</em></div>
            <div class="fc-bar hp rival"><i style="width:${pct(mHP.当前, mHP.最大)}%"></i></div>
            <div class="between"><small>体力 SP</small><em>${esc(mSP.当前)} / ${esc(mSP.最大)}</em></div>
            <div class="fc-bar sp"><i style="width:${pct(mSP.当前, mSP.最大)}%"></i></div>
          </div>
          <div class="fc-stats">${Object.entries(m.六维 || {}).map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join('')}</div>
          ${rivalSkills.length ? `<div class="rival-threats"><div class="meta">对手已知战术技能威胁</div>${rivalSkills.map(([sn, sk]) => `<div class="rt-item">${window.FedCombatFx?.art(sn,sk.类型)||''}<b>${esc(sn)}</b><em>${esc(sk.类型 || '技能')} · ${esc(sk.属性 || '')}${sk.骰式 ? ' · ' + esc(sk.骰式) : ''}</em><p>${esc(sk.效果 || sk.说明 || '')}</p></div>`).join('')}</div>` : ''}
        </div>
      </div>

      <section class="skill-deck-wrap">
        <div class="between">
          <div><div class="meta">我方战术牌组 · 点击技能直接预填并出招</div><h3>选择交锋手段（目标：${esc(shortN(targetName))} · ${esc(seat.location || '华盛顿')}）</h3></div>
          ${g.end ? '' : `<div class="roomactions">
            <button type="button" id="cbHealBtn">战地整备 · 1 AP</button>
            <button type="button" class="red" id="cbPurgeBtn" ${targetDead ? 'disabled' : ''}>双规隔离审查 · 1 AP</button>
          </div>`}
        </div>
        <div class="skill-deck">
          ${heroSkills.map(([sn, sk]) => {
            const cost = Number(sk.体力消耗) || 0
            const lowSp = cost > (Number(hSP.当前) || 0)
            const kindCls = /攻击/.test(sk.类型) ? 'atk' : /控制/.test(sk.类型) ? 'ctrl' : /恢复/.test(sk.类型) ? 'heal' : 'tac'
            return `<button type="button" class="skill-card ${kindCls}" data-skill="${esc(sn)}" ${g.end || targetDead || lowSp ? 'disabled' : ''}>
              <div class="between"><span class="sk-badge ${kindCls}">${esc(sk.类型 || '技能')}</span><small class="${lowSp ? 'bad' : ''}">耗体力 ${cost}</small></div>
              ${window.FedCombatFx?.art(sn,sk.类型)||''}<b>${esc(sn)}</b>
              <div class="sk-meta">判定：${esc(sk.属性 || '综合')}${sk.骰式 ? ' · 骰式 ' + esc(sk.骰式) : ''}</div>
              <p>${esc(sk.效果 || sk.说明 || '对目标发动政治或战术压制')}</p>
            </button>`
          }).join('')}
        </div>
      </section>

      ${(cb.log || []).length ? `<section class="cb-log"><div class="meta">本局交锋战报记录（最近 ${cb.log.length} 条）</div>${cb.log.slice().reverse().map(l => `<div class="result"><b>第 ${esc(l.turn)} 轮 · ${esc(l.kind)}</b>（${esc(shortN(l.target))}）— ${esc(l.text)}</div>`).join('')}</section>` : ''}
    `

    document.querySelectorAll('#combatTabs .cb-tab').forEach(btn => btn.onclick = () => {
      targetName = btn.dataset.who
      render()
    })
    if ($('#cbInitBtn')) $('#cbInitBtn').onclick = () => delegate('先攻', { who: targetName })
    if ($('#cbHealBtn')) $('#cbHealBtn').onclick = () => delegate('恢复')
    if ($('#cbPurgeBtn')) $('#cbPurgeBtn').onclick = () => delegate('隔离审查', { who: targetName })
    document.querySelectorAll('.skill-card[data-skill]').forEach(btn => btn.onclick = () => {
      delegate('技能', { who: targetName, skill: btn.dataset.skill })
    })
  }

  render()
}

/**
 * 7. 首都五节点军推沙盘（高精度 2D 华盛顿特区 1:25000 军事地形沙盘 + 图层开关 + 缩放平移 + 军标兵牌 + 战术箭头预演）
 */
const warOwned = owner => ['进攻部队','白鹰乔装行动队'].includes(owner)
function warRisk(owner,tension) {
  if (warOwned(owner)) return '我方控制'
  if (owner && !['守备部队','中立'].includes(owner)) return '正当平叛'
  return tension < 60 ? '越权调兵' : '戒严行动'
}
function warOutcome(event, before, after) {
  if (!event || !after) return { label:'战区已更新', detail:after?.owner || '' }
  const captured = !!before && !warOwned(before.owner) && warOwned(after.owner)
  const cut = event.mode === '断补'
  const defect = event.mode === '策反'
  const diff = event.atkTotal - event.defTotal
  const label = captured ? (defect?'守军倒戈':'我方接管') :
    defect ? (event.ok?'策反成功':'策反失败') :
    cut ? (event.ok?'补给切断':'断补受阻') :
    diff > 0 ? '攻方占优' : diff < 0 ? '守军占优' : diff === 0 ? '双方僵持' : '交锋结束'
  const detail = defect ? '策反检定 '+event.total+' / 难度 '+event.dc :
    '攻 '+event.atkTotal+'　对　守 '+event.defTotal
  const losses = event.atkLoss!=null && event.defLoss!=null ? ' · 战损 我 '+event.atkLoss+' / 敌 '+event.defLoss : ''
  return { label, detail:detail+losses, captured, good:captured || (event.ok ?? diff>0) }
}

const warHistory = new WeakMap()
function wargamePanel(battle = null) {
  const nodes = g.wargameNodes || []
  if (!nodes.length) return
  const w = g.sd.世界状态, pr = g.sd.主角.政治资源
  const we = g.whiteEagle?.active && g.whiteEagle.mode==='player_secret'
  const strength = Math.round(9 + Number(pr.军警控制||0)/12 + (we ? g.whiteEagle.wargameBonus||4 : 0))
  const log = g.log.at(-1)
  const ev = log?.kind==='军推' && log.events?.find(e=>e.type==='wargame' && (!battle?.node || e.node===battle.node))
  const get = name => nodes.find(n=>n.name===name)
  const last = ev && get(ev.node)
  if (battle?.before && last) warHistory.set(log,battle.before)
  const prior = warHistory.get(log)
  const first = prior?.find(n=>n.name===ev?.node)
  const result = last && warOutcome(ev,first,last)
  let cur = get(battle?.node) || last || nodes.find(n=>n.engaged&&!warOwned(n.owner)) || get('联邦大厦') || nodes[0]
  const tactics = {
    强攻:['强攻夺点','推进至目标，与守军正面对抗。战斗占优仍可能未夺控。','突击集群推进'],
    断补:['切断补给','迂回拦截补给。断补后守军综合防力降低 3。','截击分队迂回'],
    策反:['政治策反','联络守军，检定成功可使其倒戈。','向守军发送密电']
  }
  let method = battle?.method || ev?.mode || '强攻'
  const layers = {...(battle?.view?.layers || {sectors:true,urban:true,topo:true,routes:true})}
  let {zoom=1,x=0,y=0} = battle?.view || {}
  let pending=false, playing=false, clock=[], compact=false
  try {
    const mode=localStorage.getItem('fv.feedback')
    compact=mode==='关闭'||mode==='简约'
  }catch{}
  const motion=()=>!compact&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  window.FedBGM?.setScene('wargame')
  agency('华盛顿首都特区 · 军事推演',`<div class="war-room" id="warLive">
    <div class="wl-top"><span>我方控制 <b>${nodes.filter(n=>warOwned(n.owner)).length} / ${nodes.length}</b></span>
      <span>局势紧张度 <b>${esc(w.局势紧张度)}</b></span><span>行动点 <b>${esc(pr.AP.当前)} AP</b></span>
      ${last?'<button type="button" id="warReplay">回看上次军推</button>':''}</div>
    <div class="wl-layout"><div class="wl-board">
      <div class="war-toolbar">
        <div class="war-layers">${['防区','街区','地形','路线'].map((v,i)=>`<button type="button" data-layer="${['sectors','urban','topo','routes'][i]}">${v}</button>`).join('')}</div>
        <div class="war-zoom"><button id="warZoomIn" aria-label="放大">＋</button><button id="warZoomOut" aria-label="缩小">－</button><button id="warZoomReset">复位</button></div>
      </div>
      <div class="war-map-viewport" id="warViewport"><div class="war-map-canvas" id="warMapCanvas"></div><div class="wl-tip" hidden></div></div>
      <div id="warRadio" role="status" aria-live="polite"></div>
      <div class="areas" id="warNodeBtns">${nodes.map(n=>`<button type="button" data-node="${esc(n.name)}">${esc(n.name)}<small>${warOwned(n.owner)?'我控':n.defSupplyCut?'断补':n.engaged?'交火':'守备'}</small></button>`).join('')}</div>
    </div>
    <div id="warDetail"></div></div>
    ${we?'<div class="war-warn">白鹰乔装行动队参战 · 每次出击增加通敌留痕 10、罗斯拉维亚战备 4。</div>':''}
    <div class="war-legend"><span><i class="lg-dot mine"></i>我方控制</span><span><i class="lg-dot hold"></i>守备防区</span><span><i class="lg-dot hot"></i>交火</span><span>点选战区或兵牌 · 拖动平移 · 路线为战术示意</span></div>
  </div>`)
  const room=$('#warLive'), vp=$('#warViewport'), cv=$('#warMapCanvas'), detail=$('#warDetail')
  room.classList.toggle('wl-quiet',!motion())
  const radio=(title,text,tone='')=>{
    const bar=room.querySelector('#warRadio')
    bar.className=tone
    bar.innerHTML=`<b>${esc(title)}</b><span>${esc(text)}</span>`
  }
  function later(ms,fn){
    clock.push(setTimeout(()=>{if(room.isConnected&&$('dialog').open)fn()},ms))
  }
  function cancel(){
    clock.forEach(clearTimeout);clock=[]
    playing=false
    room.classList.remove('wl-playing')
  }
  function transform(){
    vp.classList.toggle('zoomed',zoom>1)
    cv.style.transform=`translate(${x}px,${y}px) scale(${zoom})`
  }
  function draw(list=nodes){
    cv.innerHTML=FedWargameMap.buildCapitalSvg(list,cur.name,method,layers)
    if(warOwned(cur.owner)&&!playing)cv.querySelector('.tac-arrow-group')?.remove()
    transform()
  }
  function focusTarget(){
    const geo=FedWargameMap.NODE_GEO[cur.name]
    if(!geo||zoom===1)return
    const limit=(zoom-1)/2
    const clamp=n=>Math.min(limit,Math.max(-limit,n*zoom))
    x=clamp(.5-geo.x/1000)*vp.clientWidth
    y=clamp(.5-geo.y/620)*vp.clientHeight
  }
  function maneuver(action){
    if(!motion()||!layers.routes||(!action&&warOwned(cur.owner)))return
    const route=cv.querySelector('.tac-arrow-flow')
    if(!route)return
    const group=route.parentNode
    const color=route.getAttribute('stroke')
    const path=esc(route.getAttribute('d'))
    const symbol=method==='强攻'?'<rect x="-11" y="-8" width="22" height="16" rx="2"/><path d="M-10 -7L10 7M-10 7L10 -7"/>':
      method==='断补'?'<path d="M-10 -8L0 0L-10 8M0 -8L10 0L0 8"/>':
      '<rect x="-11" y="-7" width="22" height="14"/><path d="M-11 -7L0 2L11 -7"/>'
    group.querySelectorAll('.wl-unit').forEach(n=>n.remove())
    const count=method==='强攻'?3:2
    for(let i=0;i<count;i++){
      group.insertAdjacentHTML('beforeend',`<g class="wl-unit" stroke="${color}" fill="#10191d" stroke-width="2.7" opacity="0">
        ${symbol}<animateMotion path="${path}" dur="${action?'.78s':'1.7s'}" begin="indefinite" repeatCount="${action?1:'indefinite'}"/>
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.91;1" dur="${action?'.78s':'1.7s'}" begin="indefinite" repeatCount="${action?1:'indefinite'}"/></g>`)
      for(const anim of group.lastElementChild.querySelectorAll('animateMotion,animate'))anim.beginElementAt?.(i*(action ? .13 : .42))
    }
  }
  function panel(prev){
    const mine=warOwned(cur.owner), risk=warRisk(cur.owner,w.局势紧张度)
    const eff=cur.def+cur.terrain-(cur.defSupplyCut?3:0)
    const blocked = g.end?'本局已结束':g.eve?.active?'最高主席在任':!$('#send')?'请返回最新轮次':mine?'我方已控制':pr.AP.当前<1?'行动点不足':''
    const bars=(side,title)=>`<div class="wl-force ${side}"><b>${esc(title)}</b>${['Strength','Morale'].map((attr,i)=>{
      const k=side+attr,n=cur[k],old=prev?.[k]
      const changed=old!=null&&old!==n&&(side==='atk'||prev.owner===cur.owner)
      return `<div><span>${i?'士气':'兵力'}</span><i><u style="width:${Math.max(0,Math.min(100,n))}%"></u></i><em>${changed?esc(old)+' → ':''}${esc(n)}${i?'':'%'}</em></div>`
    }).join('')}</div>`
    detail.innerHTML=`<div class="wl-title"><small>${esc(FedWargameMap.NODE_GEO[cur.name].code)}　/　${esc(cur.owner)}</small><h3>${esc(cur.name)}</h3><p>${esc(cur.role)}</p></div>
      <div class="wl-methods">${Object.entries(tactics).map(([m,v],i)=>`<button type="button" id="${['warAssault','warCut','warDefect'][i]}" data-preview="${m}" aria-pressed="${m===method}">${v[0]}</button>`).join('')}</div>
      <p class="wl-hint">${tactics[method][1]}</p>
      <div class="wl-risk ${risk==='越权调兵'?'warn':''}">${risk}${risk==='越权调兵'?' · 紧张度 +18、合法性 −15、未结盟委员态度 −10':risk==='正当平叛'?' · 免越权惩罚':''}</div>
      <button type="button" id="warCommit" ${blocked||pending||playing?'disabled':''}>${blocked||('下令'+method+' · 1 AP')}</button>
      ${bars('atk',(we?'白鹰行动队':'我方集群')+' · 预计攻力 '+strength)}
      ${mine?'':bars('def','守方 · 防力 '+cur.def+' + 地形 '+cur.terrain+(cur.defSupplyCut?' − 断补 3':'')+' = '+eff)}
      <details><summary>更多指令</summary><button id="warDraft" ${blocked?'disabled':''}>转入书记处补充命令</button></details>`
    room.querySelectorAll('#warNodeBtns button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.node===cur.name))
  }
  function preview(){
    cancel()
    draw();panel();maneuver(false)
    radio('路线预演 · '+method,cur.name+'　/　'+(warOwned(cur.owner)?'我方控制':cur.defSupplyCut?'守军补给中断':'守军补给正常'))
  }
  // Coordinates live in the same SVG as the sector, so effects track pan and zoom.
  function contact(){
    const {x,y}=FedWargameMap.NODE_GEO[cur.name]
    const sg=cv.querySelector('svg')
    const color=method==='强攻'?'#ffab78':method==='断补'?'#ffd78b':'#8ad8ff'
    const mark=method==='强攻'?
      Array.from({length:12},(_,i)=>`<path transform="rotate(${i*30})" d="M0 -37V-${61+i%3*12}" stroke-width="4"/>`).join(''):
      method==='断补'?'<path d="M-30 -28L29 28M-30 28L29 -28" stroke-width="8"/>':
      '<circle r="23"/><circle r="43"/><circle r="64"/>'
    sg.insertAdjacentHTML('beforeend',`<g pointer-events="none" transform="translate(${x} ${y})"><g class="wl-impact" fill="none" stroke="${color}" stroke-width="3">${mark}</g></g>`)
    window.ActionFX?.sound?.(method==='强攻'?128:method==='断补'?310:680,.18)
  }
  function stamp(){
    const geo=FedWargameMap.NODE_GEO[cur.name]
    const tag=document.createElement('div')
    tag.className='wl-stamp'+(result.good?' won':'')
    tag.style.left=geo.x/10+'%'
    tag.style.top=(geo.y+(geo.y<300?100:-94))/6.2+'%'
    tag.innerHTML=`<b>${esc(result.label)}</b><small>${method==='策反'?'检定 '+esc(ev.total)+' / '+esc(ev.dc):'攻 '+esc(ev.atkTotal)+'　守 '+esc(ev.defTotal)}</small>`
    cv.append(tag)
    later(2350,()=>tag.remove())
    window.ActionFX?.sound?.(result.good?465:135,.24)
  }
  function inspect(e){
    const n=get(e.target.closest('[data-node]')?.dataset.node)
    const tip=vp.querySelector('.wl-tip')
    if(!n||pending||playing||drag){tip.hidden=true;return}
    const mine=warOwned(n.owner)
    const bounds=vp.getBoundingClientRect()
    tip.hidden=false
    tip.textContent=n.name+' · '+n.owner+'　兵力 '+(mine?n.atkStrength:n.defStrength)+'%　士气 '+(mine?n.atkMorale:n.defMorale)+(n.defSupplyCut&&!mine?' · 断补':'')
    tip.style.left=Math.max(3,Math.min(bounds.width-tip.offsetWidth-5,e.clientX-bounds.left+12))+'px'
    tip.style.top=(e.clientY-bounds.top>60?e.clientY-bounds.top-44:e.clientY-bounds.top+20)+'px'
  }
  function report(replay=false){
    if(!last)return
    cancel()
    cur=last;method=ev.mode
    focusTarget()
    const finish=()=>{
      playing=false
      draw();panel(first)
      room.classList.remove('wl-playing')
      radio(cur.name+' · '+result.label,result.detail,result.good?'won':'held')
      if(!motion())return
      stamp()
      const node=cv.querySelector('.war-node.selected')
      if(!node)return
      const ring=node.querySelector('.war-ring')
      const color=result.good?'#8ef0bb':'#f79c75'
      node.insertAdjacentHTML('beforeend',`<circle class="wl-wave" cx="${ring.getAttribute('cx')}" cy="${ring.getAttribute('cy')}" r="31" stroke="${color}" stroke-width="4" fill="none"/>`)
      if(method==='强攻')cv.querySelector('svg').animate([{translate:'0'},{translate:'-4px 2px'},{translate:'4px -2px'},{translate:'0'}],{duration:250})
      if(first)for(const [i,k] of ['atkStrength','atkMorale','defStrength','defMorale'].entries()){
        if(i>=2&&first.owner!==cur.owner)continue
        detail.querySelectorAll('.wl-force u')[i]?.animate([{width:first[k]+'%'},{width:cur[k]+'%'}],{duration:780})
      }
    }
    if(!motion()){finish();return}
    playing=true
    room.classList.add('wl-playing')
    draw(prior||nodes)
    panel()
    maneuver(true)
    radio((replay?'战况回放 · ':'战报 · ')+cur.name,tactics[method][2])
    later(735,contact)
    later(680,()=>radio(method+' · '+cur.name,method==='强攻'?'双方接战':method==='断补'?'补给线争夺':'守军回应密电'))
    later(1160,finish)
  }
  async function issue(){
    if(pending||busy||detail.querySelector('#warCommit').disabled)return
    cancel()
    pending=true
    window.ActionFX?.sound?.(395,.12)
    room.classList.add('wl-pending')
    detail.querySelector('#warCommit').disabled=true
    detail.querySelector('#warCommit').textContent='已发令 · 等待战报'
    radio(cur.name+' · '+method,'命令已发出，等待裁定…')
    draw();maneuver(false)
    try{
      await issueOrder({node:cur.name,method,view:{zoom,x,y,layers},room})
    }finally{
      if(room.isConnected){
        pending=false
        room.classList.remove('wl-pending')
        panel()
        radio('未完成','请核对指令与当前局势')
      }
    }
  }
  room.addEventListener('click',e=>{
    const b=e.target.closest('button,[data-node]')
    if(!b||pending)return
    if(b.id==='warReplay'){report(true);return}
    if(b.id==='warCommit'){issue();return}
    if(b.id==='warDraft'){delegate('军推',{node:cur.name,method});return}
    if(b.dataset.node){
      cur=get(b.dataset.node)
      focusTarget();preview()
      window.ActionFX?.sound?.(545,.075)
      return
    }
    if(b.dataset.preview){
      window.ActionFX?.sound?.(360,.07)
      method=b.dataset.preview
      preview()
      detail.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
      return
    }
    if(b.dataset.layer){
      const key=b.dataset.layer
      layers[key]=!layers[key]
      b.classList.toggle('active',layers[key])
      b.setAttribute('aria-pressed',layers[key])
      preview();return
    }
    if(b.id==='warZoomIn'||b.id==='warZoomOut'||b.id==='warZoomReset'){
      zoom=b.id==='warZoomReset'?1:Math.max(1,Math.min(2.5,zoom+(b.id==='warZoomIn' ? .25 : -.25)))
      if(zoom===1){x=0;y=0}else focusTarget()
      transform()
    }
  })
  room.querySelectorAll('[data-layer]').forEach(b=>{
    b.classList.toggle('active',layers[b.dataset.layer])
    b.setAttribute('aria-pressed',layers[b.dataset.layer])
  })
  let drag
  vp.onpointerleave=()=>{vp.querySelector('.wl-tip').hidden=true}
  vp.onpointerdown=e=>{vp.querySelector('.wl-tip').hidden=true;if(zoom>1){drag=[e.clientX,e.clientY,x,y];vp.classList.add('dragging')}}
  vp.onpointermove=e=>{
    if(!drag){if(e.pointerType==='mouse')inspect(e);return}
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
    if(Math.abs(dx)+Math.abs(dy)<6)return
    vp.setPointerCapture(e.pointerId)
    const limit=(zoom-1)/2
    x=Math.max(-limit*vp.clientWidth,Math.min(limit*vp.clientWidth,drag[2]+dx))
    y=Math.max(-limit*vp.clientHeight,Math.min(limit*vp.clientHeight,drag[3]+dy))
    transform()
  }
  vp.onpointerup=vp.onpointercancel=()=>{drag=null;vp.classList.remove('dragging')}
  if(battle&&last)report()
  else preview()
}
