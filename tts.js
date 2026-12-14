/**
 * 《联邦真空 197X》前端语音调度引擎与「语音设置」面板
 * 支持：Breeze TTS 2.0（本地离线/克隆/Voice Design）、本机 Edge-TTS、自定义 OpenAI TTS API、以及纯网页浏览器语音兜底。
 */
(function (root) {
  const STORAGE_KEY = 'fed197x_tts_cfg_v1'
  const DEFAULT_CFG = {
    enabled: true,
    provider: 'auto', // auto | breeze | edge | custom | browser | off
    breezeUrl: 'http://127.0.0.1:8080',
    customUrl: '',
    customModel: 'tts-1',
    customKey: '',
    speed: 1.0,
    volume: 0.92,
    autoPlayDialogue: false,
    autoPlayCouncil: true
  }

  let cfg = loadCfg()
  let currentAudio = null
  let currentUrl = ''
  let activeToken = 0
  let queueRunning = false
  let activeEl = null

  function loadCfg() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      return { ...DEFAULT_CFG, ...(saved && typeof saved === 'object' ? saved : {}) }
    } catch {
      return { ...DEFAULT_CFG }
    }
  }

  function saveCfg(patch = {}) {
    cfg = { ...cfg, ...patch }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)) } catch {}
    syncNavLabel()
    return cfg
  }

  function isStaticHost() {
    return typeof useStaticHost !== 'undefined' ? !!useStaticHost : (location.protocol === 'file:' || location.hostname.endsWith('.github.io'))
  }

  function isEnabled() {
    return !!(cfg.enabled && cfg.provider !== 'off')
  }

  function clearActiveHighlight() {
    if (activeEl) {
      activeEl.classList.remove('tts-speaking')
      const btn = activeEl.querySelector('.tts-btn')
      if (btn) btn.textContent = btn.dataset.idle || '朗读'
      activeEl = null
    }
  }

  function stop() {
    activeToken++
    queueRunning = false
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.src = '' } catch {}
      currentAudio = null
    }
    if (currentUrl) {
      try { URL.revokeObjectURL(currentUrl) } catch {}
      currentUrl = ''
    }
    if (root.speechSynthesis) {
      try { root.speechSynthesis.cancel() } catch {}
    }
    if (root.FedBGM) root.FedBGM.setDucking(false)
    clearActiveHighlight()
    const playAllBtn = document.querySelector('#playAllDialogue')
    if (playAllBtn) playAllBtn.textContent = playAllBtn.dataset.idle || '连播本轮对白'
  }

  function speakBrowser(text, profile, token) {
    return new Promise(resolve => {
      if (!root.speechSynthesis) return resolve(false)
      try { root.speechSynthesis.cancel() } catch {}
      const ut = new SpeechSynthesisUtterance(text)
      ut.lang = 'zh-CN'
      ut.volume = Math.max(0, Math.min(1, Number(cfg.volume) || 0.9))
      ut.rate = Math.max(0.7, Math.min(1.5, (profile.browserRate || 1) * (Number(cfg.speed) || 1)))
      ut.pitch = Math.max(0.5, Math.min(1.5, profile.browserPitch || 1))
      const voices = root.speechSynthesis.getVoices?.() || []
      const zh = voices.filter(v => /zh|cmn|chinese/i.test(v.lang))
      if (zh.length) {
        const picked = zh.find(v => profile.gender === 'male' ? /male|yun|kangkang|男/i.test(v.name) : /female|xiao|huihui|yaoyao|女/i.test(v.name)) || zh[0]
        ut.voice = picked
      }
      ut.onend = () => resolve(token === activeToken)
      ut.onerror = () => resolve(false)
      root.speechSynthesis.speak(ut)
    })
  }

  function playBlob(blob, token) {
    return new Promise(resolve => {
      if (token !== activeToken) return resolve(false)
      const url = URL.createObjectURL(blob)
      currentUrl = url
      const audio = new Audio(url)
      audio.volume = Math.max(0, Math.min(1, Number(cfg.volume) || 0.92))
      audio.playbackRate = cfg.provider === 'edge' ? 1 : Math.max(0.75, Math.min(1.4, Number(cfg.speed) || 1))
      currentAudio = audio
      const done = ok => {
        if (currentAudio === audio) currentAudio = null
        if (currentUrl === url) { try { URL.revokeObjectURL(url) } catch {}; currentUrl = '' }
        resolve(ok && token === activeToken)
      }
      audio.onended = () => done(true)
      audio.onerror = () => done(false)
      audio.play().catch(() => done(false))
    })
  }

  /**
   * 朗读单句台词（自动选择本机 Breeze TTS 2.0 / Edge-TTS / 自定义接口 / 浏览器语音）
   */
  async function speak({ text, actorId = '', actorName = '', mood = '', el = null, force = false } = {}) {
    const clean = root.FedVoices ? root.FedVoices.cleanSpokenText(text) : String(text || '').trim()
    if (!clean) return false
    if (!force && !isEnabled()) return false

    // 若点击正在播放的同一条气泡，则切换为停止
    if (el && activeEl === el) {
      stop()
      return false
    }

    stop()
    const token = activeToken
    const profile = root.FedVoices ? root.FedVoices.resolve(actorId, actorName) : { id: actorId || 'narrator', name: actorName || '中枢', browserPitch: 1, browserRate: 1 }

    if (el) {
      activeEl = el
      el.classList.add('tts-speaking')
      const btn = el.querySelector('.tts-btn')
      if (btn) btn.textContent = '合成中…'
    }
    if (root.FedBGM) root.FedBGM.setDucking(true)

    const useBrowserOnly = cfg.provider === 'browser' || (isStaticHost() && cfg.provider !== 'custom' && cfg.provider !== 'breeze')
    try {
      if (useBrowserOnly) {
        if (el) { const btn = el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
        const ok = await speakBrowser(clean, profile, token)
        if (token === activeToken) { clearActiveHighlight(); if (root.FedBGM) root.FedBGM.setDucking(false) }
        return ok
      }

      if (!isStaticHost()) {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: cfg.provider === 'off' ? 'auto' : cfg.provider,
            breezeUrl: cfg.breezeUrl,
            customUrl: cfg.customUrl,
            model: cfg.customModel,
            apiKey: cfg.customKey,
            speed: cfg.speed,
            actorId: profile.id,
            actorName: actorName || profile.name,
            mood,
            text: clean
          })
        })
        if (!res.ok) {
          let errMsg = 'HTTP ' + res.status
          try { const j = await res.json(); if (j?.error) errMsg = j.error } catch {}
          throw Error(errMsg)
        }
        if (token !== activeToken) return false
        const blob = await res.blob()
        if (token !== activeToken) return false
        if (el) { const btn = el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
        const ok = await playBlob(blob, token)
        if (token === activeToken) { clearActiveHighlight(); if (root.FedBGM) root.FedBGM.setDucking(false) }
        return ok
      }

      // 纯静态模式下直连本地 Breeze / 自定义 TTS（需对方允许 CORS）
      const targetUrl = cfg.provider === 'custom'
        ? cfg.customUrl
        : (cfg.breezeUrl.replace(/\/+$/, '') + '/v1/audio/speech')
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cfg.customKey ? { Authorization: 'Bearer ' + cfg.customKey } : {}) },
        body: JSON.stringify({
          model: cfg.provider === 'custom' ? (cfg.customModel || 'tts-1') : 'breeze-tts-2',
          input: clean,
          instructions: root.FedVoices ? root.FedVoices.buildInstruction(profile, mood) : undefined,
          response_format: 'wav',
          cfg_scale: 2.0,
          seed: profile.seed || 197400
        })
      })
      if (!res.ok) throw Error('TTS HTTP ' + res.status)
      const blob = await res.blob()
      if (token !== activeToken) return false
      if (el) { const btn = el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
      const ok = await playBlob(blob, token)
      if (token === activeToken) { clearActiveHighlight(); if (root.FedBGM) root.FedBGM.setDucking(false) }
      return ok
    } catch (e) {
      // 后端失败时自动平滑回退到浏览器语音，绝不打断流程
      if (token !== activeToken) return false
      console.warn('[FedTTS] fallback to browser speech:', e?.message || e)
      if (el) { const btn = el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
      const ok = await speakBrowser(clean, profile, token)
      if (token === activeToken) { clearActiveHighlight(); if (root.FedBGM) root.FedBGM.setDucking(false) }
      return ok
    }
  }

  /**
   * 顺序连播一组台词（用于正文对白连播或会议厅轮流念诵）
   */
  async function playQueue(items, { pauseMs = 260, onItemStart = null, onDone = null } = {}) {
    if (!Array.isArray(items) || !items.length) return
    stop()
    const myToken = activeToken
    queueRunning = true
    if (root.FedBGM) root.FedBGM.setDucking(true)
    for (let i = 0; i < items.length; i++) {
      if (!queueRunning || myToken !== activeToken) break
      const item = items[i]
      if (typeof onItemStart === 'function') onItemStart(item, i)
      // 内部调用单句播放，但不递增外层队列取消检查
      const ok = await speakInternal(item, myToken)
      if (!ok || !queueRunning || myToken !== activeToken) break
      if (pauseMs > 0 && i < items.length - 1) {
        await new Promise(r => setTimeout(r, pauseMs))
      }
    }
    if (myToken === activeToken) {
      queueRunning = false
      if (root.FedBGM) root.FedBGM.setDucking(false)
      clearActiveHighlight()
      if (typeof onDone === 'function') onDone()
    }
  }

  async function speakInternal(item, token) {
    const clean = root.FedVoices ? root.FedVoices.cleanSpokenText(item.text) : String(item.text || '').trim()
    if (!clean) return true
    const profile = root.FedVoices ? root.FedVoices.resolve(item.actorId, item.actorName) : { id: 'narrator', name: '中枢', browserPitch: 1, browserRate: 1 }
    clearActiveHighlight()
    if (item.el) {
      activeEl = item.el
      item.el.classList.add('tts-speaking')
      const btn = item.el.querySelector('.tts-btn')
      if (btn) btn.textContent = '合成中…'
    }
    const useBrowserOnly = cfg.provider === 'browser' || (isStaticHost() && cfg.provider !== 'custom' && cfg.provider !== 'breeze')
    try {
      if (useBrowserOnly) {
        if (item.el) { const btn = item.el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
        return await speakBrowser(clean, profile, token)
      }
      if (!isStaticHost()) {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: cfg.provider === 'off' ? 'auto' : cfg.provider,
            breezeUrl: cfg.breezeUrl,
            customUrl: cfg.customUrl,
            model: cfg.customModel,
            apiKey: cfg.customKey,
            speed: cfg.speed,
            actorId: profile.id,
            actorName: item.actorName || profile.name,
            mood: item.mood || '',
            text: clean
          })
        })
        if (!res.ok) throw Error('HTTP ' + res.status)
        if (token !== activeToken) return false
        const blob = await res.blob()
        if (token !== activeToken) return false
        if (item.el) { const btn = item.el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
        return await playBlob(blob, token)
      }
      return await speakBrowser(clean, profile, token)
    } catch {
      if (token !== activeToken) return false
      if (item.el) { const btn = item.el.querySelector('.tts-btn'); if (btn) btn.textContent = '停止' }
      return await speakBrowser(clean, profile, token)
    }
  }

  async function fetchStatus() {
    if (isStaticHost()) {
      return { staticHost: true, breezeOnline: false, breezeInstalled: false, edgeAvailable: false, customVoices: [] }
    }
    try {
      const res = await fetch('/api/tts/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ breezeUrl: cfg.breezeUrl })
      })
      if (!res.ok) throw Error('status fail')
      return await res.json()
    } catch {
      return { staticHost: false, breezeOnline: false, breezeInstalled: false, edgeAvailable: false, customVoices: [] }
    }
  }

  function syncNavLabel() {
    const btn = document.querySelector('#voiceBtn')
    if (!btn) return
    const map = { auto: '语音 · 自动', breeze: '语音 · Breeze 2.0', edge: '语音 · Edge', custom: '语音 · 自定义', browser: '语音 · 浏览器', off: '语音 · 静音' }
    btn.textContent = !cfg.enabled || cfg.provider === 'off' ? '语音 · 静音' : (map[cfg.provider] || '语音设置')
  }

  function openSettings() {
    const e = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    const providers = [
      ['auto', '自动择优（优先 Breeze TTS 2.0，未启自动切本机 Edge-TTS）'],
      ['breeze', 'Breeze TTS 2.0（本地 C++/GGUF 离线引擎 + Voice Design / 声源克隆）'],
      ['edge', 'Edge-TTS（本机神经语音 · 零权重即时分角色配音）'],
      ['custom', '自定义本地 TTS 接口（OpenAI /v1/audio/speech 兼容）'],
      ['browser', '浏览器内置语音（公网直链免后端兜底）'],
      ['off', '静音关闭']
    ]
    const samples = [
      ['gregory', '亚历山德拉·格雷戈里', '冷静', '主席团程序必须严格依章推进，请各位同志先坐回席位。'],
      ['kane', '露西娅·凯恩', '压低声音', '保卫部愿意尊重书记处的安排，前提是二楼封锁权不能交给军方。'],
      ['horn', '玛格丽特·霍恩', '果断', '三号桥与电台必须在一小时内控住，军方不接受空头支票。'],
      ['lambert', '维多利亚·兰伯特', '审视', '外贸与外汇调拨权必须写进修正案，否则政务院投反对票。'],
      ['moro', '埃琳娜·莫罗', '坚定', '今晚的广播稿已经排好，全联邦都在听华盛顿的声音。'],
      ['klaus', '海因里希·克劳斯', '沉重', '老书记走得太急，这时候绝不能让中枢自己先乱了阵脚。'],
      ['stone', '帕维尔·斯通', '直率', '五大湖的钢厂和工人们等不了官僚扯皮，先给地方一个准话。']
    ]

    const bgmCfg = root.FedBGM ? root.FedBGM.getConfig() : { enabled: true, volume: 0.42, autoSwitch: true }
    const bgmCur = root.FedBGM ? root.FedBGM.getCurrent() : null
    const bgmTracks = root.FedBGM ? Object.values(root.FedBGM.TRACKS) : []

    modal(`<div class="office tts-panel">
      <div class="meta">中央广电与机要配音室 · Breeze TTS 2.0 / 原创程序合成冷战配乐</div>
      <h2>全角色语音与原声配乐控制台</h2>
      <div class="bgm-deck">
        <div class="between">
          <div><div class="meta">零版权程序实时合成原声 · 4 首冷战配乐（点击曲目立刻试听，人声念诵时自动压低闪避）</div><h3>场景背景音乐（BGM）</h3></div>
          <div class="bgm-ctrls">
            <button type="button" id="bgmStopBtn">停止配乐</button>
            <button type="button" id="bgmAutoBtn" class="${bgmCfg.autoSwitch ? 'active' : ''}">${bgmCfg.autoSwitch ? '场景自动切歌：开' : '场景自动切歌：关'}</button>
          </div>
        </div>
        <div class="bgm-track-grid">
          ${bgmTracks.map(tr => `<button type="button" class="bgm-track-btn ${bgmCur === tr.id && bgmCfg.enabled ? 'active' : ''}" data-bgm-track="${tr.id}"><b>${e(tr.name)}</b><small>${e(tr.sub)}</small></button>`).join('')}
        </div>
        <div class="bgm-vol-row">
          <label>配乐音量 <em id="bgmVolVal">${Math.round((bgmCfg.volume || 0.42) * 100)}%</em><input id="bgmVol" type="range" min="0" max="0.9" step="0.03" value="${bgmCfg.volume ?? 0.42}"></label>
          <small>打开「主席团会议厅」「战术交锋」「首都军推」时会自动平滑交叉切歌；若你手动点选了某首试听，点击「恢复自动切歌」即可重新跟随场景。</small>
        </div>
      </div>
      <div class="tts-status-box" id="ttsStatusBox">正在检测本机 Breeze TTS 2.0 与语音引擎状态…</div>
      <div class="tts-grid">
        <label>语音引擎模式
          <select id="ttsProvider">${providers.map(([k, n]) => `<option value="${k}" ${cfg.provider === k ? 'selected' : ''}>${e(n)}</option>`).join('')}</select>
        </label>
        <label>Breeze TTS 2.0 本地服务地址
          <input id="ttsBreezeUrl" type="text" value="${e(cfg.breezeUrl)}" placeholder="http://127.0.0.1:8080">
        </label>
        <label>自定义 TTS 接口地址（选「自定义」时生效）
          <input id="ttsCustomUrl" type="text" value="${e(cfg.customUrl)}" placeholder="http://127.0.0.1:9880/v1/audio/speech">
        </label>
        <div class="tts-sliders">
          <label>语速 <em id="ttsSpeedVal">${Number(cfg.speed).toFixed(2)}x</em><input id="ttsSpeed" type="range" min="0.75" max="1.35" step="0.05" value="${cfg.speed}"></label>
          <label>音量 <em id="ttsVolVal">${Math.round(cfg.volume * 100)}%</em><input id="ttsVol" type="range" min="0.1" max="1" step="0.05" value="${cfg.volume}"></label>
        </div>
      </div>
      <div class="tts-checks">
        <label><input type="checkbox" id="ttsAutoCouncil" ${cfg.autoPlayCouncil ? 'checked' : ''}> 主席团会议厅「轮流发言」与「逐席唱票」自动按角色声线轮流念诵</label>
        <label><input type="checkbox" id="ttsAutoDialogue" ${cfg.autoPlayDialogue ? 'checked' : ''}> 新回合出剧情后自动连播本轮全部对白（关闭时仍可点击每句旁「朗读」按钮点播）</label>
      </div>
      <div class="roomactions">
        <button type="button" class="red" id="ttsSave">应用语音设置</button>
        <button type="button" id="ttsRefresh">重新检测本地引擎</button>
        <button type="button" id="ttsStop">停止当前播报</button>
      </div>
      <div class="tts-samples">
        <div class="meta">主席团七席独立声线试听（点击即试听该委员专属台词）</div>
        <div class="tts-sample-grid">${samples.map(([id, name, mood, line]) => `<button type="button" class="tts-sample-btn" data-id="${id}" data-name="${e(name)}" data-mood="${e(mood)}" data-line="${e(line)}"><b>${e(name.split('·').at(-1))}</b><small>${e(mood)} · 试听</small></button>`).join('')}</div>
      </div>
      <div class="tts-guide">
        <b>如何把 Breeze TTS 2.0 轻量离线模型载入本地安装包？</b>
        <p>1. 在项目根目录运行 <code>.\\tts\\setup-breeze-tts.ps1</code>，会自动下载 Windows Vulkan 版 <code>breeze-server.exe</code>（约 70MB）与 <code>breeze-tts-2-Q4_MIXED.gguf</code> 到 <code>tts\\breeze\\</code>（整包拷贝即可离线带走）；</p>
        <p>2. 运行 <code>.\\tts\\start-breeze-tts.ps1</code> 启动本地 8080 端口，游戏会自动识别并切换至 Breeze TTS 2.0 神经声线；</p>
        <p>3. 无需放参考音即可通过内置 23 角色 Voice Design 声线表发声；如需定制某人克隆声源，只需往 <code>tts\\voices\\</code> 放入 <code>&lt;角色id&gt;.wav</code> + 同名 <code>.txt</code>。</p>
      </div>
    </div>`)

    const paintStatus = async () => {
      const box = document.querySelector('#ttsStatusBox')
      if (!box) return
      const st = await fetchStatus()
      if (st.staticHost) {
        box.innerHTML = '当前为公网静态直链模式：默认使用浏览器内置语音；若需启用本机 <b>Breeze TTS 2.0</b> 或 <b>Edge-TTS</b> 高清神经多声线，请访问本地版 <code>http://127.0.0.1:19773/</code>。'
        return
      }
      const bTxt = st.breezeOnline
        ? `<span class="good">在线就绪（${e(st.breezeUrl)}）</span>`
        : st.breezeInstalled
          ? `<span class="warn">本地包已载入（${e(st.breezeModel)}），请运行 start-breeze-tts.ps1 启动</span>`
          : `<span class="muted">尚未载入模型（可运行 tts\\setup-breeze-tts.ps1 一键安装）</span>`
      const eTxt = st.edgeAvailable ? '<span class="good">可用（零体积 23 角色分声线即时生效）</span>' : '<span class="bad">未检测到 Python edge-tts</span>'
      const vTxt = st.customVoices?.length ? `<span class="good">已载入 ${st.customVoices.length} 个克隆声源（${e(st.customVoices.join('、'))}）</span>` : '0 个（默认使用 Breeze 2.0 Voice Design 自然语言声线）'
      box.innerHTML = `<div><b>Breeze TTS 2.0：</b>${bTxt}</div><div><b>本机 Edge-TTS：</b>${eTxt}</div><div><b>自定义克隆声源：</b>${vTxt}</div>`
    }

    document.querySelectorAll('.bgm-track-btn').forEach(btn => {
      btn.onclick = () => {
        if (!root.FedBGM) return
        root.FedBGM.play(btn.dataset.bgmTrack, { manual: true })
      }
    })
    if (document.querySelector('#bgmStopBtn')) {
      document.querySelector('#bgmStopBtn').onclick = () => {
        if (!root.FedBGM) return
        root.FedBGM.saveConfig({ enabled: false })
        root.FedBGM.stop()
      }
    }
    if (document.querySelector('#bgmAutoBtn')) {
      document.querySelector('#bgmAutoBtn').onclick = e => {
        if (!root.FedBGM) return
        const next = !root.FedBGM.getConfig().autoSwitch
        root.FedBGM.saveConfig({ autoSwitch: next })
        if (next) root.FedBGM.releaseManualLock()
        e.target.classList.toggle('active', next)
        e.target.textContent = next ? '场景自动切歌：开' : '场景自动切歌：关'
      }
    }
    if (document.querySelector('#bgmVol')) {
      document.querySelector('#bgmVol').oninput = e => {
        const v = Number(e.target.value)
        document.querySelector('#bgmVolVal').textContent = Math.round(v * 100) + '%'
        if (root.FedBGM) root.FedBGM.saveConfig({ enabled: v > 0, volume: v })
      }
    }
    document.querySelector('#ttsSpeed').oninput = e => { document.querySelector('#ttsSpeedVal').textContent = Number(e.target.value).toFixed(2) + 'x' }
    document.querySelector('#ttsVol').oninput = e => { document.querySelector('#ttsVolVal').textContent = Math.round(Number(e.target.value) * 100) + '%' }
    document.querySelector('#ttsRefresh').onclick = () => {
      saveCfg({ breezeUrl: document.querySelector('#ttsBreezeUrl').value.trim() || 'http://127.0.0.1:8080' })
      paintStatus()
    }
    document.querySelector('#ttsStop').onclick = stop
    document.querySelector('#ttsSave').onclick = () => {
      const prov = document.querySelector('#ttsProvider').value
      saveCfg({
        enabled: prov !== 'off',
        provider: prov,
        breezeUrl: document.querySelector('#ttsBreezeUrl').value.trim() || 'http://127.0.0.1:8080',
        customUrl: document.querySelector('#ttsCustomUrl').value.trim(),
        speed: Number(document.querySelector('#ttsSpeed').value) || 1,
        volume: Number(document.querySelector('#ttsVol').value) || 0.92,
        autoPlayCouncil: document.querySelector('#ttsAutoCouncil').checked,
        autoPlayDialogue: document.querySelector('#ttsAutoDialogue').checked
      })
      document.querySelector('dialog').close()
      if (typeof flashTransition === 'function') flashTransition('语音配音配置已更新', prov === 'off' ? '已切换为静音模式' : '已启用分角色声线朗读与会议厅唱票念诵', 'gold')
    }
    document.querySelectorAll('.tts-sample-btn').forEach(btn => {
      btn.onclick = () => {
        const prov = document.querySelector('#ttsProvider').value
        saveCfg({
          enabled: prov !== 'off',
          provider: prov === 'off' ? 'auto' : prov,
          breezeUrl: document.querySelector('#ttsBreezeUrl').value.trim() || 'http://127.0.0.1:8080',
          customUrl: document.querySelector('#ttsCustomUrl').value.trim(),
          speed: Number(document.querySelector('#ttsSpeed').value) || 1,
          volume: Number(document.querySelector('#ttsVol').value) || 0.92
        })
        speak({ actorId: btn.dataset.id, actorName: btn.dataset.name, mood: btn.dataset.mood, text: btn.dataset.line, force: true })
      }
    })
    paintStatus()
  }

  /**
   * 绑定当前页面中所有角色对白气泡的「朗读」按钮与「连播本轮对白」按钮
   */
  function bindPageDialogues(autoTrigger = false) {
    const talks = [...document.querySelectorAll('.paper .talk[data-tts-text]')]
    talks.forEach(el => {
      const btn = el.querySelector('.tts-btn')
      if (!btn) return
      btn.onclick = () => speak({
        actorId: el.dataset.ttsId || '',
        actorName: el.dataset.ttsName || '',
        mood: el.dataset.ttsMood || '',
        text: el.dataset.ttsText || '',
        el,
        force: true
      })
    })
    const playAllBtn = document.querySelector('#playAllDialogue')
    if (playAllBtn) {
      playAllBtn.onclick = () => {
        if (queueRunning) { stop(); return }
        playAllBtn.textContent = '停止连播'
        playQueue(talks.map(el => ({
          actorId: el.dataset.ttsId || '',
          actorName: el.dataset.ttsName || '',
          mood: el.dataset.ttsMood || '',
          text: el.dataset.ttsText || '',
          el
        })), {
          onDone: () => { playAllBtn.textContent = playAllBtn.dataset.idle || '连播本轮对白' }
        })
      }
      if (autoTrigger && isEnabled() && cfg.autoPlayDialogue && talks.length) {
        playAllBtn.click()
      }
    }
  }

  root.FedTTS = {
    getConfig: () => ({ ...cfg }),
    isEnabled,
    shouldAutoCouncil: () => isEnabled() && !!cfg.autoPlayCouncil,
    speak,
    playQueue,
    stop,
    openSettings,
    bindPageDialogues,
    syncNavLabel
  }

  root.addEventListener('DOMContentLoaded', () => {
    syncNavLabel()
    const btn = document.querySelector('#voiceBtn')
    if (btn) btn.onclick = openSettings
  })
})(typeof globalThis !== 'undefined' ? globalThis : window)
