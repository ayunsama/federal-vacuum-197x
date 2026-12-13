/**
 * 《联邦真空 197X》纯程序生成冷战配乐引擎（Web Audio API · 100% 原创无版权风险）
 * 内置 4 套风格鲜明的无限循环原声轨道 + 程序卷积大厅混响 + 平滑交叉淡入淡出 + TTS 语音自动闪避（Ducking）：
 *   1. ambient  — 寻常 · 一号官邸深夜（64 BPM · D 小调弦乐长音 + 弱音钢琴 + 机械钟摆）
 *   2. dispute  — 争执 · 密室交锋对峙（108 BPM · C 弗里吉亚小二度紧绷脉冲 + 心悸闷鼓 + 悬疑拨弦）
 *   3. council  — 主席团表决 · 庄严唱票仪式（76 BPM · G 小调管风琴铜管和声 + 定音鼓 + 政权号角）
 *   4. wargame  — 首都军推 · 华盛顿戒严推进（126 BPM · E 小调冷战军鼓行军 + 重铜管推进 + 加密电报短波）
 */
(function (root) {
  const STORAGE_KEY = 'fed197x_bgm_cfg_v1'
  const TRACKS = {
    ambient: { id: 'ambient', name: '寻常 · 深夜政务', sub: '64 BPM · D小调弦乐与钟摆', bpm: 64 },
    dispute: { id: 'dispute', name: '争执 · 密室交锋', sub: '108 BPM · 紧绷小二度与心悸鼓', bpm: 108 },
    council: { id: 'council', name: '主席团表决 · 唱票仪式', sub: '76 BPM · 庄严铜管与定音鼓', bpm: 76 },
    wargame: { id: 'wargame', name: '首都军推 · 戒严沙盘', sub: '126 BPM · 冷战军鼓与电报短波', bpm: 126 }
  }

  const DEFAULT_CFG = {
    enabled: true,
    volume: 0.42,
    autoSwitch: true
  }

  let cfg = loadCfg()
  let ctx = null
  let masterGain = null
  let duckGain = null
  let dryBus = null
  let wetBus = null
  let reverbNode = null
  let noiseBuf = null

  let currentTrack = null
  let targetTrack = 'ambient'
  let manualLock = false
  let schedulerTimer = null
  let nextStepTime = 0
  let stepIndex = 0
  let isDucking = false
  let activeTrackBus = null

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
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(cfg.enabled ? cfg.volume : 0, ctx.currentTime, 0.12)
    }
    syncUi()
    return cfg
  }

  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12)

  function ensureAudio() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext
      if (!AC) return false
      ctx = new AC()

      masterGain = ctx.createGain()
      masterGain.gain.value = cfg.enabled ? cfg.volume : 0

      duckGain = ctx.createGain()
      duckGain.gain.value = 1

      dryBus = ctx.createGain()
      dryBus.gain.value = 0.85

      wetBus = ctx.createGain()
      wetBus.gain.value = 0.42

      // 程序生成冷战石材大厅立体声卷积混响（2.6 秒自然衰减）
      reverbNode = ctx.createConvolver()
      const rate = ctx.sampleRate
      const len = Math.floor(rate * 2.6)
      const ir = ctx.createBuffer(2, len, rate)
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch)
        let lp = 0
        for (let i = 0; i < len; i++) {
          const decay = Math.pow(1 - i / len, 2.7)
          const raw = (Math.random() * 2 - 1) * decay
          lp = lp * 0.72 + raw * 0.28
          data[i] = lp * 0.55
        }
      }
      reverbNode.buffer = ir

      // 白噪声缓冲（供军鼓、钟摆、模拟磁带底噪使用）
      noiseBuf = ctx.createBuffer(1, rate * 2, rate)
      const nd = noiseBuf.getChannelData(0)
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1

      dryBus.connect(duckGain)
      wetBus.connect(reverbNode)
      reverbNode.connect(duckGain)
      duckGain.connect(masterGain)
      masterGain.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    return true
  }

  function makeTrackBus() {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(1.0, ctx.currentTime + 0.9)
    g.connect(dryBus)
    const send = ctx.createGain()
    send.gain.value = 0.65
    g.connect(send)
    send.connect(wetBus)
    return g
  }

  // ===== 乐器合成原语 =====

  // 1. 温暖模拟弦乐/铜管长音铺底（双失谐锯齿 + 低通包络）
  function playPad(bus, midiNotes, t, dur, gainVal = 0.12, cutoff = 900, type = 'sawtooth') {
    for (const m of midiNotes) {
      const f = midiToFreq(m)
      const g = ctx.createGain()
      const filt = ctx.createBiquadFilter()
      filt.type = 'lowpass'
      filt.frequency.setValueAtTime(cutoff * 0.65, t)
      filt.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.35)
      filt.frequency.linearRampToValueAtTime(cutoff * 0.55, t + dur)
      filt.Q.value = 1.2

      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(gainVal / Math.max(1, midiNotes.length * 0.72), t + Math.min(0.65, dur * 0.28))
      g.gain.setValueAtTime(gainVal / Math.max(1, midiNotes.length * 0.75), t + dur * 0.78)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15)

      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator()
        osc.type = type
        osc.frequency.setValueAtTime(f, t)
        osc.detune.setValueAtTime(detune, t)
        osc.connect(filt)
        osc.start(t)
        osc.stop(t + dur + 0.2)
      }
      filt.connect(g)
      g.connect(bus)
    }
  }

  // 2. 弱音钢琴 / 孤寂冷战钟琴单音
  function playPiano(bus, midi, t, dur = 1.6, gainVal = 0.16) {
    const f = midiToFreq(midi)
    const g = ctx.createGain()
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(Math.min(3200, f * 4.5), t)
    filt.frequency.exponentialRampToValueAtTime(Math.max(360, f * 1.4), t + dur)

    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)

    const o1 = ctx.createOscillator()
    o1.type = 'triangle'
    o1.frequency.setValueAtTime(f, t)
    const o2 = ctx.createOscillator()
    o2.type = 'sine'
    o2.frequency.setValueAtTime(f * 2, t)
    const o2g = ctx.createGain()
    o2g.gain.value = 0.24

    o1.connect(filt)
    o2.connect(o2g)
    o2g.connect(filt)
    filt.connect(g)
    g.connect(bus)
    o1.start(t); o2.start(t)
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05)
  }

  // 3. 庄严法国号 / 冷战铜管主旋律
  function playBrass(bus, midi, t, dur = 0.9, gainVal = 0.14, cutoff = 1250) {
    const f = midiToFreq(midi)
    const g = ctx.createGain()
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(260, t)
    filt.frequency.exponentialRampToValueAtTime(cutoff, t + Math.min(0.22, dur * 0.35))
    filt.frequency.exponentialRampToValueAtTime(420, t + dur)
    filt.Q.value = 1.8

    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.09)
    g.gain.setValueAtTime(gainVal * 0.85, t + dur * 0.72)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)

    for (const det of [-5, 5]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f, t)
      osc.detune.setValueAtTime(det, t)
      osc.connect(filt)
      osc.start(t)
      osc.stop(t + dur + 0.12)
    }
    filt.connect(g)
    g.connect(bus)
  }

  // 4. 紧绷弦乐脉冲 / 重低音 Ostinato
  function playPulseBass(bus, midi, t, dur = 0.22, gainVal = 0.19, cutoff = 680) {
    const f = midiToFreq(midi)
    const osc = ctx.createOscillator()
    const filt = ctx.createBiquadFilter()
    const g = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(f, t)
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(cutoff, t)
    filt.frequency.exponentialRampToValueAtTime(160, t + dur)
    filt.Q.value = 2.4
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(filt); filt.connect(g); g.connect(bus)
    osc.start(t); osc.stop(t + dur + 0.03)
  }

  // 5. 定音鼓 / 低频战鼓（Timpani / Kick）
  function playDrum(bus, t, freqStart = 115, freqEnd = 42, dur = 0.36, gainVal = 0.32) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freqStart, t)
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur * 0.55)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g); g.connect(bus)
    osc.start(t); osc.stop(t + dur + 0.03)
  }

  // 6. 冷战行军军鼓 / 机械钟摆嘀嗒（带通噪声）
  function playNoiseHit(bus, t, freq = 1800, q = 1.6, dur = 0.09, gainVal = 0.14) {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.setValueAtTime(freq, t)
    filt.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filt); filt.connect(g); g.connect(bus)
    src.start(t, Math.random() * 1.2, dur + 0.02)
  }

  // 7. 远景冷战加密电报短波脉冲
  function playMorse(bus, t, dur = 0.055, freq = 1180, gainVal = 0.035) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gainVal, t + 0.006)
    g.gain.setValueAtTime(gainVal, t + dur - 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g); g.connect(bus)
    osc.start(t); osc.stop(t + dur + 0.01)
  }

  // ===== 4 首冷战原声步进编曲（每步 = 1/2 拍，16 步 = 2 小节，64 步 = 8 小节完整乐段） =====

  function scheduleStep(trackId, bus, step, t, stepDur) {
    const s = step % 64
    const bar = Math.floor(s / 8) // 0..7
    const beatInBar = s % 8       // 0..7（每 2 步为 1 拍）

    if (trackId === 'ambient') {
      // 【寻常 · 深夜政务】D 小调冷峻大提琴长音 + 168h 钟摆 + 孤寂弱音钢琴
      const chords = [
        [50, 57, 62, 65], // Dm
        [50, 57, 60, 64], // Dm9 / Am7/D
        [46, 53, 58, 62], // Bbmaj7
        [45, 52, 57, 61], // A7(b9 feel)
        [50, 57, 62, 65], // Dm
        [43, 50, 55, 58], // Gm
        [46, 53, 58, 60], // Bbadd9
        [45, 52, 57, 64]  // A5
      ]
      if (beatInBar === 0) {
        playPad(bus, chords[bar], t, stepDur * 8.2, 0.14, 720, 'sawtooth')
        playDrum(bus, t, 68, 38, 0.55, 0.11)
      }
      // 极轻老式机械摆钟（每拍一次，强弱交替）
      if (beatInBar % 2 === 0) {
        playNoiseHit(bus, t, beatInBar % 4 === 0 ? 3400 : 2600, 5.5, 0.028, beatInBar % 4 === 0 ? 0.042 : 0.025)
      }
      // 稀疏孤寂弱音钢琴动机
      const melody = {
        0: 74, 3: 69, 6: 65,
        10: 64, 14: 69,
        16: 70, 20: 69, 22: 65,
        24: 64, 28: 61,
        32: 74, 35: 76, 38: 77,
        42: 74, 46: 70,
        48: 69, 52: 65, 54: 64,
        56: 62, 60: 69
      }
      if (melody[s]) playPiano(bus, melody[s], t, stepDur * 4.5, 0.14)
      return
    }

    if (trackId === 'dispute') {
      // 【争执 · 密室交锋】C 弗里吉亚小二度（C - Db - Eb - F - G - Ab - Bb）紧绷切分推进
      const bassRoots = [36, 36, 37, 36, 43, 41, 37, 36]
      const rootNote = bassRoots[bar]
      const pattern = [0, 0, 1, 0, 7, 0, 1, 3]
      playPulseBass(bus, rootNote + pattern[beatInBar], t, stepDur * 0.85, beatInBar % 2 === 0 ? 0.21 : 0.14, beatInBar === 0 ? 920 : 580)

      // 心悸闷鼓与审讯室金属压迫
      if (beatInBar === 0 || beatInBar === 3) playDrum(bus, t, 108, 40, 0.28, beatInBar === 0 ? 0.34 : 0.22)
      if (beatInBar === 4) playNoiseHit(bus, t, 1500, 1.4, 0.11, 0.11)
      if (beatInBar === 6) playNoiseHit(bus, t, 2800, 3.2, 0.04, 0.06)

      // 小二度/三全音悬疑高音点奏与紧张弦乐铺底
      if (beatInBar === 0 && bar % 2 === 0) {
        const padCh = bar === 2 || bar === 6 ? [49, 55, 61] : [48, 55, 60]
        playPad(bus, padCh, t, stepDur * 15.5, 0.11, 880, 'sawtooth')
      }
      const stabs = {
        2: 73, 5: 72, 11: 79, 14: 73,
        18: 72, 22: 78, 27: 73, 30: 72,
        34: 75, 38: 73, 43: 72, 46: 67,
        50: 73, 54: 72, 58: 66, 62: 67
      }
      if (stabs[s]) playPiano(bus, stabs[s], t, stepDur * 1.9, 0.13)
      return
    }

    if (trackId === 'council') {
      // 【主席团表决 · 庄严唱票仪式】G 小调管风琴铜管 + 定音鼓落槌 + 历史政权号角
      const chords = [
        [43, 50, 55, 58], // Gm
        [39, 46, 51, 55], // Eb
        [48, 55, 60, 63], // Cm
        [50, 54, 57, 62], // D
        [43, 50, 55, 62], // Gm
        [41, 48, 53, 57], // F
        [39, 46, 51, 58], // Eb
        [50, 54, 57, 60]  // D7
      ]
      if (beatInBar === 0) {
        playPad(bus, chords[bar], t, stepDur * 8.3, 0.17, 1050, 'sawtooth')
        // 管风琴纯低八度底座
        playPad(bus, [chords[bar][0] - 12], t, stepDur * 8.1, 0.13, 340, 'triangle')
      }
      // 仪式定音鼓（每小节第一拍与第五拍沉重落槌，尾小节双连滚奏）
      if (beatInBar === 0) playDrum(bus, t, 98, 46, 0.52, 0.34)
      if (beatInBar === 4) playDrum(bus, t, 88, 44, 0.42, 0.22)
      if ((bar === 3 || bar === 7) && (beatInBar === 6 || beatInBar === 7)) {
        playDrum(bus, t, 92, 46, 0.24, 0.2)
      }
      // 庄严黄铜号角主题
      const horn = {
        0: [67, 3.5], 4: [70, 2], 6: [69, 2],
        8: [67, 3.5], 12: [62, 3.5],
        16: [63, 3], 20: [67, 2], 22: [65, 2],
        24: [66, 6],
        32: [74, 3.5], 36: [70, 2], 38: [72, 2],
        40: [69, 3.5], 44: [65, 3.5],
        48: [67, 3], 52: [63, 2], 54: [62, 2],
        56: [66, 6]
      }
      if (horn[s]) {
        const [note, lenSteps] = horn[s]
        playBrass(bus, note, t, stepDur * lenSteps, 0.14, 1380)
      }
      return
    }

    if (trackId === 'wargame') {
      // 【首都军推 · 华盛顿戒严沙盘】E 小调冷战军鼓行军 + 装甲推进重低音 + 远景短波莫尔斯
      const riff = [40, 40, 43, 42, 40, 40, 38, 35] // E E G F# E E D B
      const barShift = bar === 2 || bar === 3 ? 3 : bar === 4 || bar === 5 ? 5 : bar === 6 ? 2 : 0
      const bassNote = riff[beatInBar] + (bar === 7 ? 0 : barShift === 5 && beatInBar > 3 ? 2 : barShift)
      playPulseBass(bus, bassNote, t, stepDur * 0.85, beatInBar % 2 === 0 ? 0.23 : 0.15, beatInBar % 4 === 0 ? 960 : 620)

      // 装甲行军低鼓 + 经典冷战军鼓切分
      if (beatInBar === 0 || beatInBar === 4) playDrum(bus, t, 122, 42, 0.26, 0.36)
      if (beatInBar === 2 || beatInBar === 6) playNoiseHit(bus, t, 1950, 1.3, 0.11, 0.16)
      if (beatInBar === 5 || beatInBar === 7) playNoiseHit(bus, t, 2300, 1.8, 0.055, 0.085)

      // 冷峻战地铜管号令
      if (beatInBar === 0) {
        const chordMap = [
          [52, 59, 64], [52, 59, 64],
          [55, 62, 67], [55, 62, 67],
          [57, 64, 69], [55, 62, 67],
          [54, 61, 66], [59, 63, 66]
        ]
        playBrass(bus, chordMap[bar][0], t, stepDur * 3.2, 0.12, 1180)
        if (bar % 2 === 0) playPad(bus, chordMap[bar], t, stepDur * 15, 0.11, 920, 'sawtooth')
      }
      if (bar % 2 === 1 && beatInBar === 4) {
        const highCall = [71, 74, 76, 71][Math.floor(bar / 2)]
        playBrass(bus, highCall, t, stepDur * 3.5, 0.11, 1450)
      }
      // 远景冷战电报短波点缀
      if (s % 16 === 3 || s % 16 === 4 || s % 16 === 11) {
        playMorse(bus, t, s % 16 === 11 ? 0.11 : 0.045, 1180, 0.028)
      }
    }
  }

  function startScheduler(trackId) {
    if (schedulerTimer) { clearInterval(schedulerTimer); schedulerTimer = null }
    if (activeTrackBus && ctx) {
      const oldBus = activeTrackBus
      try {
        oldBus.gain.cancelScheduledValues(ctx.currentTime)
        oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), ctx.currentTime)
        oldBus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9)
        setTimeout(() => { try { oldBus.disconnect() } catch {} }, 1100)
      } catch {}
    }

    currentTrack = trackId
    activeTrackBus = makeTrackBus()
    stepIndex = 0
    nextStepTime = ctx.currentTime + 0.06
    const bpm = TRACKS[trackId]?.bpm || 72
    const stepDur = 60 / bpm / 2 // 半拍（八分音符）时长

    schedulerTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || !cfg.enabled) return
      while (nextStepTime < ctx.currentTime + 0.18) {
        scheduleStep(trackId, activeTrackBus, stepIndex, nextStepTime, stepDur)
        nextStepTime += stepDur
        stepIndex++
      }
    }, 55)
    syncUi()
  }

  function play(trackId = targetTrack, { manual = false } = {}) {
    if (!TRACKS[trackId]) trackId = 'ambient'
    targetTrack = trackId
    if (manual) manualLock = true
    if (!cfg.enabled) {
      if (!manual) return
      saveCfg({ enabled: true })
    }
    if (!ensureAudio()) return
    if (currentTrack === trackId && schedulerTimer) {
      syncUi()
      return
    }
    startScheduler(trackId)
  }

  function setScene(trackId) {
    if (!TRACKS[trackId]) return
    targetTrack = trackId
    if (!cfg.enabled || !cfg.autoSwitch || manualLock) return
    if (!ctx) return // 浏览器尚未有用户交互解锁音频前不强行启动
    if (currentTrack !== trackId) startScheduler(trackId)
  }

  function stop() {
    if (schedulerTimer) { clearInterval(schedulerTimer); schedulerTimer = null }
    if (activeTrackBus && ctx) {
      try {
        activeTrackBus.gain.cancelScheduledValues(ctx.currentTime)
        activeTrackBus.gain.setValueAtTime(Math.max(0.0001, activeTrackBus.gain.value), ctx.currentTime)
        activeTrackBus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
      } catch {}
      activeTrackBus = null
    }
    currentTrack = null
    manualLock = false
    syncUi()
  }

  function setDucking(duck) {
    isDucking = !!duck
    if (!duckGain || !ctx) return
    duckGain.gain.cancelScheduledValues(ctx.currentTime)
    duckGain.gain.setTargetAtTime(isDucking ? 0.28 : 1.0, ctx.currentTime, isDucking ? 0.08 : 0.35)
  }

  function unlockOnGesture() {
    if (!cfg.enabled || currentTrack) return
    play(targetTrack)
  }

  function syncUi() {
    document.querySelectorAll('[data-bgm-track]').forEach(btn => {
      btn.classList.toggle('active', currentTrack === btn.dataset.bgmTrack && cfg.enabled)
    })
    const toggleBtn = document.querySelector('#bgmToggleBtn')
    if (toggleBtn) {
      toggleBtn.textContent = currentTrack && cfg.enabled ? ('配乐 · ' + TRACKS[currentTrack].name.split(' · ')[0]) : '配乐 · 已静音'
    }
  }

  root.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true })

  root.FedBGM = {
    TRACKS,
    getConfig: () => ({ ...cfg }),
    saveConfig: saveCfg,
    getCurrent: () => currentTrack,
    play,
    stop,
    setScene,
    releaseManualLock: () => { manualLock = false },
    setDucking,
    syncUi
  }
})(typeof globalThis !== 'undefined' ? globalThis : window)
