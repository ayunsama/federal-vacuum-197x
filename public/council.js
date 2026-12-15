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
  const taken = nodes.filter(n => n.owner === '进攻部队').length
  const engaged = nodes.filter(n => n.engaged).length
  const hp = g.sd.主角.基础状态?.HP
  const hpTag = hp ? `${hp.当前}/${hp.最大}` : '备战'
  const warTag = taken ? `已控 ${taken}/5` : engaged ? `交战 ${engaged}处` : (g.sd.世界状态.局势紧张度 >= 60 ? '戒严态' : '5节点')
  const mapAlertN = (g.mapAlerts || []).length
  return `<div class="toolrow">
    <button onclick="meeting()">主席团会议厅 <em>07</em></button>
    <button onclick="$('#map').click()">联邦地图 <em class="${mapAlertN ? 'warn' : ''}">${mapAlertN ? '▲ ' + mapAlertN + '急电' : '26 席'}</em></button>
    <button onclick="network()">人物关系网 <em>4层</em></button>
    <button onclick="vault()">机密卷宗 <em>${count}${chainReady ? ' · 联证' : ''}</em></button>
    <button onclick="bulletin()">中央简报 <em>第 ${g.sd.世界状态.天数} 天</em></button>
    <button onclick="combatPanel()">战术交锋 <em>${esc(hpTag)}</em></button>
    <button onclick="wargamePanel()">首都军推 <em>${esc(warTag)}</em></button>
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

function myNetwork() {
  const people = memberList(), edges = [], dots = []
  const color = { 敌对: '#e17963', 盟友: '#77cfac', 友好: '#a4c5cd', 观望: '#c2a57b' }
  people.forEach(({ id, n }, i) => {
    const angle = (i - 1) * Math.PI / 3, x = i ? 50 + 36 * Math.sin(angle) : 50, y = i ? 50 - 36 * Math.cos(angle) : 50
    const type = i ? g.seats[n].relation : '我方'
    const stroke = color[type] || '#91897c'
    if (i) edges.push(`<line x1="50" y1="50" x2="${x}" y2="${y}" stroke="${stroke}" stroke-width="${g.pacts[n] ? 1.3 : .6}" ${type === '观望' ? 'stroke-dasharray="2 1"' : ''}/>`)
    dots.push(`<button class="chairseat" data-person="${i}" style="left:${x}%;top:${y}%;border-color:${stroke}">${img(id)}<b>${esc(n.split('·').at(-1))}</b><small style="color:${stroke}">${esc(type)}</small></button>`)
  })
  agency('我方关系与密约', `<button onclick="network()">返回四层政敌关系网 →</button><div class="links"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${edges.join('')}</svg>${dots.join('')}</div><div id="connection"></div>`)
  function select(i) {
    const { n } = people[i], s = g.seats[n], m = g.sd.主席团成员[n], pledges = g.sd.主角.密谋承诺
    document.querySelectorAll('[data-person]').forEach((el, j) => el.classList.toggle('talking', j === i))
    const history = g.contacts.filter(x => !i || x.name === n).slice(-6).reverse()
    const promises = Object.entries(pledges).filter(([k]) => !i || n === k)
    $('#connection').innerHTML = `<div class="between"><h3>${esc(n)}</h3><em>${i ? '态度 ' + esc(m.对玩家态度) + '　/　' + esc(s.relation) : '我方全部承诺'}</em></div>
    ${i ? '<p>政治目标：' + esc(s.goal) + '<br>会议条件：' + esc(s.pressure) + (s.conditionMet ? ' <strong class="good">✓ 已满足</strong>' : '') + '</p>' : ''}
    ${g.pacts[n] ? '<p>盟约：' + esc(g.pacts[n].terms) + (g.pacts[n].expiresTurn ? '（有效期至第 ' + g.pacts[n].expiresTurn + ' 轮）' : '') + '</p>' : ''}
    ${promises.map(([k, v]) => '<p>密约：' + esc(k) + ' · ' + esc(v) + '</p>').join('')}
    ${history.map(x => '<div class="result">' + esc(x.name) + '　' + esc(x.text) + '</div>').join('') || '<small>尚无交往记录</small>'}
    ${i && !g.end && m.状态 === '在任' ? `<div class="roomactions"><button id="lobby">游说</button><button id="draftClause" ${s.conditionMet || g.sd.主角.政治资源.政治资本 < 5 ? 'disabled' : ''}>写修正案</button><button id="ally" ${m.对玩家态度 < -15 || g.pacts[n] || g.sd.主角.政治资源.政治资本 < (m.对玩家态度 < 0 ? 10 : 8) ? 'disabled' : ''}>${m.对玩家态度 < 0 ? '脆弱结盟(10政资)' : '提议结盟(8政资)'}</button><small>正常结盟需态度 ≥ 0（8 政资）；−15 ~ −1 可耗 10 政资尝试脆弱利益同盟。均可在输入框自写条款。</small></div>` : ''}`
    if ($('#ally')) {
      $('#ally').onclick = () => delegate('缔结同盟', { who: n })
      $('#lobby').onclick = () => delegate('游说委员', { who: n })
      $('#draftClause').onclick = () => delegate('起草修正案', { who: n })
    }
  }
  document.querySelectorAll('[data-person]').forEach((el, i) => el.onclick = () => select(i))
  select(0)
}

/**
 * 2. 四层政敌关系网（支持拖拽平移 + 层级过滤 + 债务/期限/资源互需展示）
 */
function network() {
  const members = memberList().slice(1), points = members.map((x, i) => [50 + 36 * Math.sin(i * Math.PI / 3), 50 - 36 * Math.cos(i * Math.PI / 3)])
  const color = { 结盟: '#6bd1a8', 交易: '#e7bd72', 密谋: '#ba99f2', 背叛: '#ff7868', 流言: '#c99b4f', 未明: '#666b6e', 离任: '#4d5052' }
  const layers = ['全部', '公开关系', '流言关系', '已知秘密', '绝密未明']
  let currentLayer = '全部', currentMember = -1

  agency('主席团四层关系网', `<div class="between"><small>六席 · 十五组关系（支持拖动平移与点选）</small><button onclick="myNetwork()">我方关系与承诺 →</button></div>
  <div class="areas" id="layerFilter">${layers.map((l, idx) => `<button data-layer="${esc(l)}" class="${idx === 0 ? 'active' : ''}">${esc(l)}</button>`).join('')}</div>
  <div class="links-viewport" id="netViewport"><div class="links" id="netCanvas" style="margin-top:8px"><svg viewBox="0 0 100 100" preserveAspectRatio="none"></svg>${members.map(({ id, n }, i) => `<button class="chairseat" data-rival="${i}" style="left:${points[i][0]}%;top:${points[i][1]}%">${img(id)}<b>${esc(n.split('·').at(-1))}</b><small>${esc(g.sd.主席团成员[n].状态)}</small></button>`).join('')}</div></div>
  <div class="between legend-row">${Object.entries(color).map(([k, c]) => `<span style="color:${c}">━ ${k}</span>`).join('')}</div>
  <div id="pairbook"></div>`)

  // 触摸/鼠标拖拽平移支持（优化移动端操作）
  const vp = $('#netViewport'), cv = $('#netCanvas')
  let drag = null, pan = { x: 0, y: 0 }
  vp.onpointerdown = e => { if (e.target.closest('button')) return; drag = { sx: e.clientX - pan.x, sy: e.clientY - pan.y } }
  vp.onpointermove = e => { if (!drag) return; pan = { x: Math.max(-90, Math.min(90, e.clientX - drag.sx)), y: Math.max(-70, Math.min(70, e.clientY - drag.sy)) }; cv.style.transform = `translate(${pan.x}px,${pan.y}px)` }
  vp.onpointerup = vp.onpointercancel = () => { drag = null }

  const idx = n => members.findIndex(x => x.n === n)
  function draw(selected) {
    currentMember = selected
    const n = members[selected]?.n
    $('#netCanvas svg').innerHTML = g.links.map(e => {
      const [x, y] = points[idx(e.a)], [u, v] = points[idx(e.b)]
      const focusMember = !n || [e.a, e.b].includes(n)
      const focusLayer = currentLayer === '全部' || e.layer === currentLayer
      const focus = focusMember && focusLayer
      const dashed = e.state === '未明' || e.state === '流言'
      return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color[e.state] || '#797d80'}" opacity="${focus ? 1 : .12}" stroke-width="${dashed ? .45 : 1.05}" stroke-dasharray="${e.state === '未明' ? '1 1.3' : e.state === '流言' ? '2.2 1.2' : 'none'}"/>`
    }).join('')
    document.querySelectorAll('[data-rival]').forEach((el, i) => el.classList.toggle('talking', selected === i))

    const list = g.links
      .filter(e => (!n || [e.a, e.b].includes(n)) && (currentLayer === '全部' || e.layer === currentLayer))
      .sort((a, b) => (b.history.at(-1)?.turn || 0) - (a.history.at(-1)?.turn || 0))

    $('#pairbook').innerHTML = `<div class="between"><h3>${esc(n || '全部四层关系')}</h3><div>${n ? '<button id="allpairs">全部关系</button> ' : ''}${n && !g.end && g.sd.主席团成员[n].状态 === '在任' ? '<button id="trace" class="red">调查此人 · 1 AP</button>' : ''}</div></div>
    <small>四层情报：公开关系（盟约/翻脸）→ 流言关系（风声试探）→ 已知秘密（调查揭露的交易与人情债）→ 绝密未明（仅后台知晓）。</small>` +
    list.map(e => {
      const title = `${e.a.split('·').at(-1)} × ${e.b.split('·').at(-1)} · [${e.layer}] · ${e.state}${e.debt ? ' · 欠人情' : ''}`
      const meta = `<div class="pair-meta">
        <div><b>公开态势：</b>${esc(e.publicNote)}</div>
        <div><b>流言传闻：</b>${esc(e.rumor)}</div>
        <div><b>资源互需：</b>${esc(e.resourceExchange)}</div>
        ${e.alliedUntil ? `<div><b>盟约期限：</b>第 ${e.alliedUntil} 轮到期</div>` : ''}
        ${e.debt ? `<div class="warn"><b>政治债务：</b>${esc(e.debt)} 欠下人情（${esc(e.debtReason)}）</div>` : ''}
        ${e.hiddenHint ? '<small>提示：后台仍存在未公开绝密往来，可通过「调查政敌」撬开。</small>' : ''}
      </div>`
      const logs = e.history.slice().reverse().map(x => `<div class="result">第 ${x.turn} 轮 [${esc(x.layer === 'public' ? '公开' : x.layer === 'rumor' ? '流言' : '秘密')}] ${esc(x.n)} → ${esc(x.b)} · ${esc(x.action)}<br>${esc(x.detail)}</div>`).join('') || '<small>尚无已核实秘密记录</small>'
      return info(title, meta + logs)
    }).join('')

    if ($('#allpairs')) $('#allpairs').onclick = () => draw(-1)
    if ($('#trace')) $('#trace').onclick = () => delegate('调查政敌', { who: n })
  }

  document.querySelectorAll('[data-rival]').forEach((el, i) => el.onclick = () => draw(i))
  document.querySelectorAll('#layerFilter button').forEach(btn => btn.onclick = () => {
    currentLayer = btn.dataset.layer
    document.querySelectorAll('#layerFilter button').forEach(x => x.classList.toggle('active', x === btn))
    draw(currentMember)
  })
  draw(-1)
}

/**
 * 3. 机密卷宗与证据链档案室
 */
function vault() {
  const files = Object.entries(g.sd.主角.机密档案库)
  const chains = g.chains || []
  const chainBox = `<section class="chain-board">
    <div class="meta">政治证据链拼图（同链 2 份以上在库可触发「联证爆破」，合法性 +8）</div>
    <div class="chain-grid">${chains.map(c => `<div class="chain-card ${c.corroborated ? 'ready' : ''}">
      <div class="between"><b>${esc(c.name)}</b><span>${c.collected.length} / ${c.total} 节点${c.corroborated ? ' · 可联证' : ''}</span></div>
      <div class="chain-steps">${(c.blueprint.length ? c.blueprint : c.collected.map(x => x.key)).map((stepName, idx) => {
        const hit = c.collected.find(x => x.key === stepName || x.order === idx + 1)
        return `<span class="chain-node ${hit ? 'hit' : ''}">${idx > 0 ? '→ ' : ''}${esc(stepName)}${hit ? ' ✓' : ''}</span>`
      }).join('')}</div>
    </div>`).join('')}</div>
  </section>`

  agency('机密卷宗与证据链档案室', `<div class="between"><small>每份卷宗含来源、时间、可信度与阵营解读。移动端可左右滑动卡片。</small>${g.end ? '' : '<button id="investigate" class="red">调查政敌搜集新证 →</button>'}</div>
  ${chainBox}
  <div class="folders">${files.map(([key, f], i) => {
    const statusText = f.已销毁 ? '已销毁' : f.转交 ? '已转交' : f.已使用 ? '已公开' : f.伪造确认 ? '伪造破绽' : f.已核验 ? '已核验' : '机密待核'
    const stampClass = f.伪造确认 ? 'bad' : f.已核验 ? 'good' : ''
    const camps = f.阵营解读 ? Object.entries(f.阵营解读).map(([k, v]) => `<div><em>${esc(k)}：</em>${esc(v)}</div>`).join('') : ''
    return `<section class="folder typewriter-card">
      <div class="between"><small>档案 № ${i + 1} · ${esc(f.证据链 || '独立密件')}</small><b class="${stampClass}">${esc(statusText)}</b></div>
      <h3>${esc(key)}</h3>
      <div class="dossier-meta">指向：${esc(f.目标)} ｜ 可信度 <strong>${esc(f.可信度)}%</strong> ｜ 来源：${esc(f.来源 || '书记处')}</div>
      <small>时间：${esc(f.时间 || '国丧期间')} ｜ 关联：${esc((f.关联人物 || [f.目标]).join('、'))}</small>
      <p>${esc(f.摘要)}</p>
      ${camps ? `<div class="camp-notes">${camps}</div>` : ''}
      ${f.可能伪造 && !f.已核验 ? '<div class="warn">警戒：来源可信度偏低，建议先「核验」防反噬</div>' : ''}
      ${f.转交 ? '<div class="result">接收人：' + esc(f.转交) + '</div>' : !f.已使用 && !f.已销毁 && !g.end ? `<div class="roomactions">
        <button data-verify="${i}" ${f.已核验 ? 'disabled' : ''}>核验真伪</button>
        <button data-leak="${i}" class="red">公开证据</button>
        <select data-swap-who="${i}" aria-label="选择交易对象">${Object.keys(g.seats).filter(n => g.sd.主席团成员[n].状态 === '在任' && !g.sd.主角.密谋承诺[n]).map(n => `<option value="${esc(n)}">${esc(n.split('·').at(-1))}${n === f.目标 ? '（当事人·私下摊牌）' : ''}</option>`).join('')}</select>
        <button data-swap="${i}">交易/摊牌</button>
        <button data-burn="${i}">销毁</button>
      </div>` : ''}
    </section>`
  }).join('') || '<p>尚无卷宗。</p>'}</div>
  <small>提示：公开「互相印证」的证据链威力更强并提升合法性；若误用伪造卷宗将反噬合法性 −12。</small>`)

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
function wargamePanel(fromAction = false) {
  const nodes = g.wargameNodes || []
  if (!nodes.length) return
  const w = g.sd.世界状态, pr = g.sd.主角.政治资源
  const atkPower = Math.round(9 + (Number(pr.军警控制) || 0) / 12)
  const martial = (Number(w.局势紧张度) || 0) >= 60
  const nodeMap = Object.fromEntries(nodes.map(n => [n.name, n]))
  let selectedName = (nodes.find(n => n.engaged) || nodes.find(n => n.name === '联邦大厦') || nodes[0]).name
  let previewMethod = '强攻'
  const layers = { sectors: true, urban: true, topo: true, routes: true }
  let zoom = 1, panX = 0, panY = 0

  if (!fromAction) flashTransition('首都戒严态势 · 1:25000 作战沙盘', martial ? '局势已进入武装戒严态 · 可直接夺取首都五大战区' : '紧张度未满 60 · 越权军推将引发剧烈政变反噬', martial ? 'red' : 'gold')
  if (window.FedBGM) FedBGM.setScene('wargame')

  agency('华盛顿首都特区 · 1:25000 军事推演沙盘', `<div class="war-room">
    <div class="war-hud">
      <div class="war-metric"><span>我方推算攻力</span><b>${atkPower}</b><small>军警控制 ${esc(pr.军警控制)} · 含机动加成</small></div>
      <div class="war-metric"><span>已夺战略防区</span><b>${nodes.filter(n => n.owner === '进攻部队').length} / ${nodes.length}</b><small>交火战区 ${nodes.filter(n => n.engaged).length} 处 · 断补 ${nodes.filter(n => n.defSupplyCut && n.owner !== '进攻部队').length} 处</small></div>
      <div class="war-metric ${martial ? 'ok' : 'danger'}"><span>局势紧张度 · 戒严线 60</span><b>${esc(w.局势紧张度)} / 100</b><small>${martial ? '武装戒严态（无越权反噬）' : '未达 60 线 · 越权军推触发政变反噬'}</small></div>
    </div>

    <div class="war-toolbar">
      <div class="war-layers">
        <button type="button" class="active" data-layer="sectors">防区着色</button>
        <button type="button" class="active" data-layer="urban">街区与铁路</button>
        <button type="button" class="active" data-layer="topo">地形等高线</button>
        <button type="button" class="active" data-layer="routes">补给与突击箭</button>
      </div>
      <div class="war-zoom">
        <button type="button" id="warZoomIn" title="放大地图">＋ 放大</button>
        <button type="button" id="warZoomOut" title="缩小地图">－ 缩小</button>
        <button type="button" id="warZoomReset" title="重置地图视角">重置视角</button>
      </div>
    </div>

    <div class="war-map-viewport" id="warViewport">
      <div class="war-map-canvas" id="warMapCanvas"></div>
    </div>

    <div class="war-legend">
      <span><i class="lg-dot mine"></i>我方控制防区</span>
      <span><i class="lg-dot hold"></i>守备部队防区</span>
      <span><i class="lg-dot hot"></i>交火冲突区</span>
      <span><i class="lg-line rail"></i>北方进京铁路</span>
      <span><i class="lg-line atk"></i>主攻/包抄/渗透预演箭</span>
      <span class="war-legend-tip">支持点击防区/兵牌选点 · 拖拽平移地图</span>
    </div>

    <div class="areas" id="warNodeBtns">${nodes.map(n => `<button type="button" data-node="${esc(n.name)}">${esc(n.name)} · ${n.owner === '进攻部队' ? '★我控' : '守军' + n.defStrength + '%'}${n.defSupplyCut && n.owner !== '进攻部队' ? ' [断补]' : ''}</button>`).join('')}</div>
    <div id="warDetail"></div>
  </div>`)

  function applyTransform() {
    const cv = $('#warMapCanvas')
    if (cv) cv.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`
  }

  function renderMap() {
    const cv = $('#warMapCanvas')
    if (!cv) return
    if (window.FedWargameMap && typeof window.FedWargameMap.buildCapitalSvg === 'function') {
      cv.innerHTML = window.FedWargameMap.buildCapitalSvg(nodes, selectedName, previewMethod, layers)
    }
    cv.querySelectorAll('[data-node]').forEach(el => {
      el.onclick = e => {
        e.stopPropagation()
        selectNode(el.dataset.node)
      }
    })
    applyTransform()
  }

  function selectNode(name) {
    selectedName = name
    const cur = nodeMap[name] || nodes[0]
    const geo = window.FedWargameMap?.NODE_GEO?.[cur.name] || {}
    document.querySelectorAll('#warNodeBtns button').forEach(el => el.classList.toggle('active', el.dataset.node === cur.name))
    const mine = cur.owner === '进攻部队'
    const effDef = cur.def + cur.terrain - (cur.defSupplyCut ? 3 : 0)

    $('#warDetail').innerHTML = `<div class="war-detail-card">
      <div class="between">
        <div>
          <div class="meta">${esc(geo.code || 'SEC')} · ${esc(geo.sectorName || '首都战区')} · ${mine ? '我方已控制' : '守备部队控制'}${cur.defSupplyCut && !mine ? ' · 补给线已切断' : ''}</div>
          <h3>${esc(cur.name)} <small>基础防力 ${cur.def} · 地形掩体 +${cur.terrain}${cur.defSupplyCut && !mine ? ' · 断补 -3' : ''}（综合防力 ${effDef}）</small></h3>
          <p>${esc(cur.role)}</p>
        </div>
        ${g.end ? '' : `<div class="roomactions">
          <button type="button" class="red" id="warAssault" data-preview="强攻">强攻夺点 · 1 AP</button>
          <button type="button" id="warCut" data-preview="断补">切断补给 · 1 AP</button>
          <button type="button" id="warDefect" data-preview="策反">政治策反 · 1 AP</button>
        </div>`}
      </div>
      <div class="war-forces">
        <div class="wf-box">
          <div class="between"><b>${esc(geo.unitTag || '守备部队')}（守方）</b><span class="${cur.defSupplyCut ? 'bad' : ''}">${cur.defSupplyCut ? '补给中断' : '补给正常'}</span></div>
          <div class="between"><small>残余兵力</small><em>${esc(cur.defStrength)}%</em></div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, cur.defStrength))}%"></i></div>
          <div class="between"><small>部队士气</small><em>${esc(cur.defMorale)}</em></div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, cur.defMorale))}%"></i></div>
        </div>
        <div class="wf-box mine">
          <div class="between"><b>我方进攻集群（攻方）</b><span class="good">推算攻力 ${atkPower} vs 防力 ${effDef}</span></div>
          <div class="between"><small>残余兵力</small><em>${esc(cur.atkStrength)}%</em></div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, cur.atkStrength))}%"></i></div>
          <div class="between"><small>部队士气</small><em>${esc(cur.atkMorale)}</em></div>
          <div class="bar"><i style="width:${Math.max(0, Math.min(100, cur.atkMorale))}%"></i></div>
        </div>
      </div>
      ${!martial ? `<div class="war-warn">警戒提示：当前局势紧张度（${esc(w.局势紧张度)}）尚未达到 60 戒严线。此时下达军推命令将被视作武装政变，触发「紧张度 +18、合法性 -15、未结盟委员态度 -10」的剧烈反噬；建议先通过政治博弈或危机升级，或做好一举夺权准备后再动手。</div>` : ''}
    </div>`

    if ($('#warAssault')) $('#warAssault').onclick = () => delegate('军推', { node: cur.name, method: '强攻' })
    if ($('#warCut')) $('#warCut').onclick = () => delegate('军推', { node: cur.name, method: '断补' })
    if ($('#warDefect')) $('#warDefect').onclick = () => delegate('军推', { node: cur.name, method: '策反' })
    document.querySelectorAll('#warDetail [data-preview]').forEach(btn => {
      btn.onmouseenter = () => {
        if (previewMethod !== btn.dataset.preview) {
          previewMethod = btn.dataset.preview
          renderMap()
        }
      }
    })
    renderMap()
  }

  // 图层开关、缩放与拖拽平移交互
  document.querySelectorAll('.war-layers button').forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.layer
      layers[key] = !layers[key]
      btn.classList.toggle('active', layers[key])
      renderMap()
    }
  })
  $('#warZoomIn').onclick = () => { zoom = Math.min(2.1, +(zoom + 0.25).toFixed(2)); applyTransform() }
  $('#warZoomOut').onclick = () => { zoom = Math.max(1, +(zoom - 0.25).toFixed(2)); if (zoom === 1) { panX = 0; panY = 0 } applyTransform() }
  $('#warZoomReset').onclick = () => { zoom = 1; panX = 0; panY = 0; applyTransform() }

  const vp = $('#warViewport')
  if (vp) {
    let dragging = false, sx = 0, sy = 0
    vp.onpointerdown = e => {
      if (e.target.closest('[data-node]')) return
      dragging = true; sx = e.clientX - panX; sy = e.clientY - panY
      vp.classList.add('dragging')
    }
    vp.onpointermove = e => {
      if (!dragging) return
      const limX = (zoom - 1) * 320 + 60, limY = (zoom - 1) * 200 + 40
      panX = Math.max(-limX, Math.min(limX, e.clientX - sx))
      panY = Math.max(-limY, Math.min(limY, e.clientY - sy))
      applyTransform()
    }
    const stopDrag = () => { dragging = false; vp.classList.remove('dragging') }
    vp.onpointerup = stopDrag
    vp.onpointerleave = stopDrag
  }

  document.querySelectorAll('#warNodeBtns button').forEach(el => el.onclick = () => selectNode(el.dataset.node))
  selectNode(selectedName)
}
