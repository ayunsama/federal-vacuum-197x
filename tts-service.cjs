/**
 * 本地多引擎 TTS 合成服务（供 server.cjs 与单文件 SEA 版 联邦真空197X.exe 共用）
 * 支持：
 * 1. 自动扫描可执行程序同级目录（tts/breeze、breeze、models 等）中的 Breeze TTS 2.0 引擎与 GGUF 权重，点开游戏即自动后台拉起并在退出时自动回收；
 * 2. Breeze TTS 2.0：优先使用 tts/voices/<id>.wav + .txt 零样本克隆，无参考音频时自动走 Voice Design + 实时神态指令；
 * 3. Edge-TTS (本机已装 python -m edge_tts)：零体积、23 角色分声线即时出声；
 * 4. Custom OpenAI /v1/audio/speech 兼容接口。
 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawn } = require('node:child_process')

function findFiles(dir, predicate, maxDepth = 3, depth = 0) {
  const out = []
  if (depth > maxDepth || !dir || !fs.existsSync(dir)) return out
  let entries = []
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'saves') continue
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) {
      if (depth < maxDepth) out.push(...findFiles(full, predicate, maxDepth, depth + 1))
    } else if (predicate(ent.name, full)) {
      out.push(full)
    }
  }
  return out
}

/**
 * 为 24kHz 16-bit mono PCM 封装标准 44 字节 RIFF/WAV 头（供浏览器 <audio> 直接播放）
 */
function wrapPcm24kToWav(pcmBuf) {
  if (pcmBuf.length >= 4 && pcmBuf.slice(0, 4).toString('ascii') === 'RIFF') return pcmBuf
  const header = Buffer.alloc(44)
  const sampleRate = 24000, channels = 1, bits = 16
  const byteRate = sampleRate * channels * bits / 8
  const blockAlign = channels * bits / 8
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcmBuf.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bits, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcmBuf.length, 40)
  return Buffer.concat([header, pcmBuf])
}

async function probeBreeze(breezeUrl) {
  try {
    const u = new URL(breezeUrl)
    const res = await fetch(u.origin + '/', { method: 'GET', signal: AbortSignal.timeout(1200) })
    return res.ok || res.status < 500
  } catch {
    return false
  }
}

let edgeCheckCache = null
function probeEdgeTts() {
  if (edgeCheckCache !== null) return Promise.resolve(edgeCheckCache)
  return new Promise(resolve => {
    const p = spawn('python', ['-c', 'import edge_tts; print("OK")'], { windowsHide: true })
    let out = ''
    p.stdout.on('data', d => { out += d.toString() })
    p.on('error', () => { edgeCheckCache = false; resolve(false) })
    p.on('close', code => { edgeCheckCache = code === 0 && out.includes('OK'); resolve(edgeCheckCache) })
  })
}

async function synthBreeze({ breezeUrl, text, profile, mood, ref, voicesLib }) {
  const endpoint = breezeUrl.replace(/\/+$/, '').endsWith('/audio/speech')
    ? breezeUrl.replace(/\/+$/, '')
    : breezeUrl.replace(/\/+$/, '') + '/v1/audio/speech'
  const instruction = voicesLib.buildInstruction(profile, mood)

  if (ref) {
    const form = new FormData()
    form.append('text', text)
    form.append('instructions', mood ? `保持参考声线，当前语气神态：${mood}。` : '保持参考声线，自然沉稳朗读。')
    form.append('ref_text', ref.refText)
    form.append('ref_audio', new Blob([fs.readFileSync(ref.wav)], { type: 'audio/wav' }), path.basename(ref.wav))
    const res = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw Error('Breeze TTS 2.0 克隆接口 HTTP ' + res.status)
    const raw = Buffer.from(await res.arrayBuffer())
    const ct = res.headers.get('content-type') || ''
    if (ct.includes('mpeg') || ct.includes('mp3')) return { buf: raw, mime: 'audio/mpeg', ext: '.mp3', engine: 'breeze-clone' }
    return { buf: wrapPcm24kToWav(raw), mime: 'audio/wav', ext: '.wav', engine: 'breeze-clone' }
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(60000),
    body: JSON.stringify({
      model: 'breeze-tts-2',
      input: text,
      instructions: instruction,
      response_format: 'wav',
      cfg_scale: 2.0,
      seed: profile.seed || 197400
    })
  })
  if (!res.ok) throw Error('Breeze TTS 2.0 接口 HTTP ' + res.status)
  const raw = Buffer.from(await res.arrayBuffer())
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('mpeg') || ct.includes('mp3')) return { buf: raw, mime: 'audio/mpeg', ext: '.mp3', engine: 'breeze' }
  return { buf: wrapPcm24kToWav(raw), mime: 'audio/wav', ext: '.wav', engine: 'breeze' }
}

function synthEdge({ text, profile, speed = 1, cacheDir }) {
  return new Promise((resolve, reject) => {
    const tmpFile = path.join(cacheDir, 'tmp-' + crypto.randomUUID() + '.mp3')
    const baseRate = parseInt(String(profile.edgeRate || '0'), 10) || 0
    const deltaRate = Math.round((Number(speed) - 1) * 40)
    const totalRate = Math.max(-40, Math.min(50, baseRate + deltaRate))
    const rateArg = (totalRate >= 0 ? '+' : '') + totalRate + '%'
    const pitchArg = profile.edgePitch || '+0Hz'
    const pyCode = [
      'import asyncio, sys, edge_tts',
      'async def main():',
      '  c = edge_tts.Communicate(sys.argv[1], sys.argv[2], rate=sys.argv[3], pitch=sys.argv[4])',
      '  await c.save(sys.argv[5])',
      'asyncio.run(main())'
    ].join('\n')
    const p = spawn('python', ['-c', pyCode, text, profile.edgeVoice || 'zh-CN-YunyangNeural', rateArg, pitchArg, tmpFile], { windowsHide: true })
    let err = ''
    p.stderr.on('data', d => { err += d.toString() })
    p.on('error', e => reject(Error('无法启动 Python Edge-TTS：' + e.message)))
    p.on('close', code => {
      if (code !== 0 || !fs.existsSync(tmpFile)) {
        try { fs.unlinkSync(tmpFile) } catch {}
        return reject(Error('Edge-TTS 合成失败：' + (err.trim().slice(0, 160) || ('退出码 ' + code))))
      }
      const buf = fs.readFileSync(tmpFile)
      try { fs.unlinkSync(tmpFile) } catch {}
      resolve({ buf, mime: 'audio/mpeg', ext: '.mp3', engine: 'edge' })
    })
  })
}

async function synthCustom({ customUrl, apiKey, model, text, profile, mood, voicesLib }) {
  const res = await fetch(customUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: 'Bearer ' + apiKey } : {}) },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      model: model || 'tts-1',
      input: text,
      voice: profile.id || 'alloy',
      instructions: voicesLib.buildInstruction(profile, mood),
      response_format: 'mp3'
    })
  })
  if (!res.ok) throw Error('自定义 TTS 接口 HTTP ' + res.status)
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = res.headers.get('content-type') || 'audio/mpeg'
  return { buf, mime: ct.includes('wav') ? 'audio/wav' : 'audio/mpeg', ext: ct.includes('wav') ? '.wav' : '.mp3', engine: 'custom' }
}

function createTtsService(saveDir, opts = {}) {
  const voicesLib = opts.voicesLib || require('./public/engine/voices.js')
  const baseDir = opts.baseDir || __dirname
  const cacheDir = path.join(saveDir, 'tts_cache')
  fs.mkdirSync(cacheDir, { recursive: true })

  let spawnedChild = null
  let autoStarted = false

  function searchRoots() {
    const parent = path.dirname(baseDir)
    return [
      path.join(baseDir, 'tts', 'breeze'),
      path.join(baseDir, 'breeze'),
      path.join(baseDir, 'models'),
      baseDir,
      path.join(parent, 'tts', 'breeze')
    ]
  }

  function voiceRoots() {
    const parent = path.dirname(baseDir)
    return [
      path.join(baseDir, 'tts', 'voices'),
      path.join(baseDir, 'voices'),
      path.join(parent, 'tts', 'voices')
    ]
  }

  function locateBreezeAssets() {
    let exe = '', model = ''
    for (const dir of searchRoots()) {
      const depth = dir === baseDir ? 1 : 3
      if (!exe) {
        const hit = findFiles(dir, n => n.toLowerCase() === 'breeze-server.exe', depth)[0]
        if (hit) exe = hit
      }
      if (!model) {
        const hit = findFiles(dir, n => n.toLowerCase().endsWith('.gguf') && !n.toLowerCase().includes('mmproj'), depth)[0]
        if (hit) model = hit
      }
      if (exe && model) break
    }
    return { exe, model }
  }

  function getLocalRefVoice(actorId) {
    const cleanId = String(actorId || '').replace(/[^a-z0-9_-]/gi, '')
    if (!cleanId) return null
    for (const vDir of voiceRoots()) {
      const wav = path.join(vDir, cleanId + '.wav')
      const txt = path.join(vDir, cleanId + '.txt')
      if (fs.existsSync(wav) && fs.existsSync(txt)) {
        const refText = fs.readFileSync(txt, 'utf8').trim()
        if (refText) return { wav, refText }
      }
    }
    return null
  }

  function listCustomVoices() {
    const found = new Set()
    for (const vDir of voiceRoots()) {
      if (!fs.existsSync(vDir)) continue
      for (const f of fs.readdirSync(vDir)) {
        if (f.endsWith('.wav') && fs.existsSync(path.join(vDir, f.replace(/\.wav$/, '.txt')))) {
          found.add(f.replace(/\.wav$/, ''))
        }
      }
    }
    return [...found]
  }

  function stopManagedBreeze() {
    if (spawnedChild && !spawnedChild.killed) {
      try { spawnedChild.kill() } catch {}
      spawnedChild = null
    }
  }

  /**
   * 点开游戏时自动识别同级目录的 Breeze TTS 2.0 引擎与模型，若尚未运行则静默拉起并在退出时自动回收
   */
  async function autoStartBreeze(breezeUrl = 'http://127.0.0.1:8080') {
    const { exe, model } = locateBreezeAssets()
    if (!exe || !model) return { started: false, reason: 'not_found', exe: !!exe, model: !!model }
    const already = await probeBreeze(breezeUrl)
    if (already) return { started: false, alreadyOnline: true, model: path.basename(model) }
    if (spawnedChild && !spawnedChild.killed) return { started: true, model: path.basename(model) }
    let portStr = '8080'
    try { portStr = String(new URL(breezeUrl).port || 8080) } catch {}
    try {
      spawnedChild = spawn(exe, [model, '--port', portStr, '--webui'], {
        cwd: path.dirname(exe),
        windowsHide: true,
        stdio: 'ignore'
      })
      spawnedChild.on('exit', () => { spawnedChild = null })
      if (!autoStarted) {
        autoStarted = true
        process.on('exit', stopManagedBreeze)
        process.on('SIGINT', () => { stopManagedBreeze(); process.exit(0) })
        process.on('SIGTERM', () => { stopManagedBreeze(); process.exit(0) })
      }
      return { started: true, pid: spawnedChild.pid, model: path.basename(model), port: portStr }
    } catch (e) {
      return { started: false, error: e.message }
    }
  }

  async function status(breezeUrl = 'http://127.0.0.1:8080') {
    const { exe, model } = locateBreezeAssets()
    const [breezeOnline, edgeAvailable] = await Promise.all([probeBreeze(breezeUrl), probeEdgeTts()])
    return {
      breezeOnline,
      breezeInstalled: Boolean(exe && model),
      breezeExe: Boolean(exe),
      breezeModel: model ? path.basename(model) : '',
      managedByGame: Boolean(spawnedChild && !spawnedChild.killed),
      edgeAvailable,
      customVoices: listCustomVoices(),
      breezeUrl
    }
  }

  async function synthesize(reqBody) {
    const rawText = voicesLib.cleanSpokenText(reqBody?.text)
    if (!rawText) throw Error('朗读文本为空')
    const provider = String(reqBody?.provider || 'auto')
    const breezeUrl = String(reqBody?.breezeUrl || 'http://127.0.0.1:8080').trim()
    const customUrl = String(reqBody?.customUrl || '').trim()
    const speed = Math.max(0.7, Math.min(1.5, Number(reqBody?.speed) || 1))
    const mood = String(reqBody?.mood || '').trim().slice(0, 40)
    const profile = voicesLib.resolve(reqBody?.actorId, reqBody?.actorName)
    const ref = getLocalRefVoice(profile.id)

    let active = provider
    if (provider === 'auto') {
      const breezeOk = await probeBreeze(breezeUrl)
      active = breezeOk ? 'breeze' : 'edge'
    }

    const cacheKey = crypto.createHash('sha1').update(JSON.stringify([active, profile.id, mood, speed, rawText, !!ref])).digest('hex')
    for (const ext of ['.wav', '.mp3']) {
      const hit = path.join(cacheDir, cacheKey + ext)
      if (fs.existsSync(hit)) {
        return { buf: fs.readFileSync(hit), mime: ext === '.wav' ? 'audio/wav' : 'audio/mpeg', engine: active + '-cache' }
      }
    }

    let result
    if (active === 'breeze') {
      result = await synthBreeze({ breezeUrl, text: rawText, profile, mood, ref, voicesLib })
    } else if (active === 'custom') {
      if (!customUrl) throw Error('请先填写自定义 TTS 接口地址')
      result = await synthCustom({ customUrl, apiKey: reqBody?.apiKey, model: reqBody?.model, text: rawText, profile, mood, voicesLib })
    } else {
      result = await synthEdge({ text: rawText, profile, speed, cacheDir })
    }

    try { fs.writeFileSync(path.join(cacheDir, cacheKey + result.ext), result.buf) } catch {}
    return result
  }

  return { status, synthesize, autoStartBreeze, stopManagedBreeze, locateBreezeAssets }
}

module.exports = { createTtsService }
