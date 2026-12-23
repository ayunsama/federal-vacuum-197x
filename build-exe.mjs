#!/usr/bin/env node
/**
 * 将《联邦真空 · 197X》打包为单文件 Windows 离线可执行程序（Node.js 22/24 SEA）
 * 特点：
 *   1. 内嵌全部 data/*.json、public/*（含 tts.js）、public/engine/*.js（含 wargame-map.js、voices.js）、public/img/*.png 与 tts-service.cjs，免安装 Node.js；
 *   2. 双击即启动本地服务（19773），并自动扫描 exe 同级目录（tts/breeze、breeze、models 等）中的 Breeze TTS 2.0 引擎与 .gguf 模型，识别到即自动无弹窗后台拉起（退出游戏时自动回收进程）；
 *   3. 自动识别同级 tts/voices/<角色id>.wav + .txt 零样本克隆声源，未放本地模型时自动平滑降级为本机 Edge-TTS / 浏览器语音；
 *   4. 用法：node build-exe.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(ROOT, 'dist-exe')
const EXE_NAME = '联邦真空197X.exe'
const EXE_PATH = path.join(OUT_DIR, EXE_NAME)

function collectAssets() {
  const assets = {}
  const addFile = (rel) => {
    const abs = path.join(ROOT, rel)
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      assets[rel.replace(/\\/g, '/')] = abs
    }
  }
  addFile('tts-service.cjs')
  for (const dir of ['data', 'public', 'public/engine', 'public/vendor', 'public/models', 'public/img', 'public/img/ui', 'public/img/expr', 'public/img/guide', 'public/desk-v3', 'public/desk-v3/art', 'public/art197x/menu', 'public/art197x/ui', 'public/art197x/textures', 'public/art197x/icons', 'public/art197x/depts', 'public/presidium/art', 'public/presidium/web', 'public/presidium/portraits', 'public/presidium/sound', 'public/presidium/rolls', 'public/presidium/still', 'public/audio']) {
    const absDir = path.join(ROOT, dir)
    if (!fs.existsSync(absDir)) continue
    for (const f of fs.readdirSync(absDir)) {
      const rel = path.posix.join(dir, f)
      const abs = path.join(absDir, f)
      if (fs.statSync(abs).isFile()) assets[rel] = abs
    }
  }
  return assets
}

function generateEntrySource(assetKeys) {
  return `'use strict';
const fs = require('node:fs');
const http = require('node:http');
const vm = require('node:vm');
const crypto = require('node:crypto');
const path = require('node:path');
const sea = require('node:sea');

const ASSET_KEYS = new Set(${JSON.stringify(assetKeys)});
const readBin = (k) => Buffer.from(sea.getRawAsset(k));
const readText = (k) => readBin(k).toString('utf8');

// 通过内置资源加载 public/engine/*.js UMD 模块
const engineCache = {};
function loadEngine(name) {
  const key = 'public/engine/' + name.replace(/^\\.\\//, '');
  if (engineCache[key]) return engineCache[key];
  const mod = { exports: {} };
  const fn = new Function('module', 'exports', 'require', readText(key));
  fn(mod, mod.exports, (req) => {
    if (req.startsWith('./') && req.endsWith('.js')) return loadEngine(req);
    return require(req);
  });
  engineCache[key] = mod.exports;
  return mod.exports;
}

function loadEmbeddedModule(key) {
  const mod = { exports: {} };
  const fn = new Function('module', 'exports', 'require', '__dirname', '__filename', readText(key));
  fn(mod, mod.exports, (req) => {
    if (req === './public/engine/voices.js') return loadEngine('voices.js');
    return require(req);
  }, path.dirname(process.execPath), process.execPath);
  return mod.exports;
}

const { createRuntime } = loadEngine('runtime.js');
const voicesLib = loadEngine('voices.js');
const { createTtsService } = loadEmbeddedModule('tts-service.cjs');

const card = JSON.parse(readText('data/card.json')).data;
const preset = JSON.parse(readText('data/preset.json'));
const starts = JSON.parse(readText('data/start.json'));
const lakes = JSON.parse(readText('data/lakes.json'));
const regions = JSON.parse(readText('data/regions.json'));
const imgScenes = [...ASSET_KEYS]
  .filter((k) => k.startsWith('public/img/') && k.endsWith('.png'))
  .map((k) => k.slice('public/img/'.length, -4))
  .filter((n) => n.includes('_'));
const scenes = imgScenes.length ? imgScenes : undefined;

let cfg = {
  url: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  model: process.env.OPENAI_MODEL || '',
  agent: '',
  apiFormat: 'auto',
  agentUrl: '',
  agentApiFormat: 'auto',
  agentKey: '',
  key: process.env.OPENAI_API_KEY || '',
  mode: 'demo',
  style: 'chronicle',
  difficulty: 'normal',
  pov: 'second',
  tone: 'realist',
  seatModels: []
};
const config = () => ({ ...cfg, key: undefined, hasKey: !!cfg.key, agentKey: undefined, hasAgentKey: !!cfg.agentKey, seatModels: rt.sanitizeSeatModelsPublic(cfg.seatModels) });

const rt = createRuntime({
  card, preset, starts, lakes, regions, scenes,
  isBrowser: false,
  rand: (n) => crypto.randomInt(n),
  uuid: () => crypto.randomUUID(),
  evalEngine: (source) => {
    const ctx = { console };
    ctx.window = ctx;
    vm.runInNewContext(source, ctx);
    return {
      E: ctx.HeavyRulesEngine.createEngine(),
      guard: ctx.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries
    };
  }
});
const check = rt.check;

const exeDir = path.dirname(process.execPath);
const port = Number(process.env.PORT || 19773);
const dir = process.env.FED_SAVES || path.join(exeDir, 'saves');
fs.mkdirSync(dir, { recursive: true });
const cfgFile = path.join(dir, 'model-config.json');
try {
  if (fs.existsSync(cfgFile)) {
    const saved = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    if (saved && typeof saved === 'object') {
      for (const k of ['url', 'model', 'agent', 'apiFormat', 'agentUrl', 'agentApiFormat', 'agentKey', 'key', 'mode', 'style', 'difficulty', 'pov', 'tone', 'storyLimit', 'judgeLimit', 'storyTemp', 'timeoutSec', 'retryCount', 'effort']) {
        if (typeof saved[k] === 'string' && (saved[k] || k === 'key' || k === 'agent' || k === 'agentUrl' || k === 'agentKey' || k === 'apiFormat' || k === 'agentApiFormat')) cfg[k] = saved[k];
      }
      if (Array.isArray(saved.seatModels)) cfg.seatModels = rt.normalizeSeatModels(saved.seatModels, cfg.seatModels);
    }
  }
} catch {}
const persistConfig = () => {
  try {
    fs.writeFileSync(cfgFile + '.tmp', JSON.stringify(cfg, null, 2), 'utf8');
    fs.renameSync(cfgFile + '.tmp', cfgFile);
  } catch {}
};
const tts = createTtsService(dir, { baseDir: exeDir, voicesLib });
const arenaFile = path.join(dir, 'arena-state.json');
const readArena = () => {
  try {
    if (!fs.existsSync(arenaFile)) return { match: null, history: [] };
    const d = JSON.parse(fs.readFileSync(arenaFile, 'utf8'));
    return { match: d?.match || null, history: Array.isArray(d?.history) ? d.history : [] };
  } catch { return { match: null, history: [] }; }
};
const writeArena = (st) => {
  fs.writeFileSync(arenaFile + '.tmp', JSON.stringify(st));
  fs.renameSync(arenaFile + '.tmp', arenaFile);
};
const arenaPayload = (st) => ({
  match: st.match,
  historyCount: st.history.length,
  standings: rt.arenaStandings(st.history),
  seatMeta: rt.arenaSeatMeta,
  config: config()
});

const slot = (i) => path.join(dir, 'slot' + i + '.json');
const read = (i) => {
  if (!fs.existsSync(slot(i))) return null;
  return rt.normalizeSave(JSON.parse(fs.readFileSync(slot(i), 'utf8')));
};
const readSummary = (i) => {
  try { return rt.slotSummary(read(i)); } catch { return '存档损坏（可覆盖或导入修复）'; }
};
const pickConfig = (raw) => {
  const out = {};
  for (const k of ['url', 'model', 'agent', 'apiFormat', 'agentUrl', 'agentApiFormat', 'mode', 'style', 'difficulty', 'pov', 'tone', 'storyLimit', 'judgeLimit', 'storyTemp', 'timeoutSec', 'retryCount', 'effort']) {
    if (typeof raw?.[k] === 'string') out[k] = raw[k];
  }
  return out;
};
const safeOrigin = (u) => {
  try { return new URL(u).origin; } catch { throw Error('接口地址格式无效，请以 https:// 或 http://127.0.0.1 开头'); }
};

let busy = false;
async function api(b) {
  const i = b.slot || 1;
  check([1, 2, 3].includes(i), '存档错误');
  if (b.op === 'preview') {
    let old = null; try { old = read(i); } catch {}
    return rt.preview(b, old);
  }
  if (b.op === 'init') {
    const slots = [1, 2, 3].map((idx) => readSummary(idx));
    return { ...rt.initPayload(slots, config()), hostMode: 'exe-standalone' };
  }
  if (b.op === 'models') {
    const patch = pickConfig(b.cfg);
    const idx = Number(b.seatIndex);
    const seatSaved = (Number.isInteger(idx) && idx >= 0 && idx < 7 && Array.isArray(cfg.seatModels)) ? (cfg.seatModels[idx] || {}) : null;
    const targetUrl = (patch.url && patch.url.trim()) || (seatSaved?.url && seatSaved.url.trim()) || cfg.url;
    const c = { ...cfg, ...patch, url: targetUrl, key: typeof b.cfg?.key === 'string' ? b.cfg.key.trim() : '' };
    if (!c.key && !b.cfg?.clear) {
      if (seatSaved?.key && (!seatSaved.url || safeOrigin(seatSaved.url) === safeOrigin(c.url))) c.key = seatSaved.key;
      else if (b.agentApi && cfg.agentUrl && cfg.agentKey && safeOrigin(cfg.agentUrl) === safeOrigin(c.url)) c.key = cfg.agentKey;
      else if (safeOrigin(c.url) === safeOrigin(cfg.url)) c.key = cfg.key;
    }
    if (b.agentApi && patch.agentApiFormat) c.apiFormat = patch.agentApiFormat;
    return await rt.listModels(c);
  }
  if (b.op === 'test') {
    const patch = pickConfig(b.cfg);
    const c = { ...cfg, ...patch, key: typeof b.cfg?.key === 'string' ? b.cfg.key : '' };
    if (!c.key && !b.cfg?.clear && safeOrigin(c.url) === safeOrigin(cfg.url)) c.key = cfg.key;
    if (!b.cfg?.testAgent) { c.agent = ''; c.agentUrl = ''; c.agentKey = ''; c.agentApiFormat = ''; }
    else {
      const rawAk = typeof b.cfg?.agentKey === 'string' ? b.cfg.agentKey.trim() : '';
      c.agentUrl = typeof c.agentUrl === 'string' ? c.agentUrl.trim() : '';
      c.agentKey = b.cfg?.clearAgent ? '' : (rawAk || (c.agentUrl && cfg.agentUrl && safeOrigin(c.agentUrl) === safeOrigin(cfg.agentUrl) ? (cfg.agentKey || '') : ''));
    }
    const reply = await rt.llm(c, '接口测试，返回 {"ok":true}', { test: true }, true);
    check(reply.ok === true, '模型未按要求回复 JSON');
    return { ok: true };
  }
  if (b.op === 'testSeat') {
    const idx = Number(b.seatIndex);
    check(Number.isInteger(idx) && idx >= 0 && idx < 7, '无效席位序号');
    const mergedSeats = rt.normalizeSeatModels(b.seatModels || [], cfg.seatModels);
    const baseCfg = { ...cfg, ...pickConfig(b.cfg || {}) };
    if (typeof b.cfg?.key === 'string' && b.cfg.key) baseCfg.key = b.cfg.key;
    baseCfg.seatModels = mergedSeats;
    const sc = rt.resolveSeatConfig(baseCfg, idx, 0);
    check(sc.model && sc.model.trim(), '请先为该席位或主设置指定模型');
    const reply = await rt.llm(sc, '接口测试，返回 {"ok":true}', { test: true, seat: idx }, true);
    check(reply.ok === true, '席位模型未按要求回复 JSON');
    return { ok: true, model: sc.model, label: sc.displayLabel };
  }
  if (b.op === 'config') {
    const raw = b.cfg || {}, patch = pickConfig(raw);
    check(['demo', 'single', 'multi', 'multi_sym'].includes(patch.mode), '未知模式');
    if (patch.mode !== 'demo') check(patch.model?.trim(), '请填写叙事模型');
    if (!patch.url) patch.url = cfg.url;
    if (raw.clear || safeOrigin(patch.url) !== safeOrigin(cfg.url)) cfg = { ...cfg, key: '' };
    const nextKey = raw.clear ? '' : (typeof raw.key === 'string' && raw.key ? raw.key : cfg.key);
    const nextAgentUrl = typeof patch.agentUrl === 'string' ? patch.agentUrl.trim() : (cfg.agentUrl || '');
    const rawAgentKey = typeof raw.agentKey === 'string' ? raw.agentKey.trim() : '';
    let nextAgentKey = raw.clearAgent ? '' : (rawAgentKey || cfg.agentKey || '');
    if (!nextAgentUrl || (!rawAgentKey && cfg.agentUrl && safeOrigin(nextAgentUrl) !== safeOrigin(cfg.agentUrl))) nextAgentKey = '';
    const nextSeats = raw.seatModels !== undefined ? rt.normalizeSeatModels(raw.seatModels, cfg.seatModels) : cfg.seatModels;
    cfg = { ...cfg, ...patch, key: nextKey, agentUrl: nextAgentUrl, agentKey: nextAgentKey, seatModels: nextSeats };
    persistConfig();
    return config();
  }
  if (b.op === 'arenaInit') {
    return arenaPayload(readArena());
  }
  if (b.op === 'arenaResetBoard') {
    const st = readArena();
    st.history = [];
    writeArena(st);
    return arenaPayload(st);
  }
  if (b.op === 'arenaInject') {
    const st = readArena();
    check(st.match && !st.match.ended, '当前没有进行中的锦标赛对局');
    rt.arenaInject(st.match, b.event || {});
    writeArena(st);
    return arenaPayload(st);
  }
  if (b.op === 'arenaStart') {
    check(!busy, '当前有推演任务进行中');
    busy = true;
    try {
      const st = readArena();
      if (Array.isArray(b.seatModels)) {
        cfg = { ...cfg, seatModels: rt.normalizeSeatModels(b.seatModels, cfg.seatModels) };
        persistConfig();
      }
      st.match = rt.arenaStart(b.opts || {}, cfg);
      writeArena(st);
      return arenaPayload(st);
    } finally {
      busy = false;
    }
  }
  if (b.op === 'arenaStep') {
    check(!busy, '上一轮推演尚未结束');
    busy = true;
    try {
      const st = readArena();
      check(st.match && !st.match.ended, '对局已结束或未开始');
      const wasEnded = !!st.match.ended;
      await rt.arenaStep(st.match, cfg);
      if (!wasEnded && st.match.ended) {
        st.history.push({
          id: st.match.id,
          rotationOffset: st.match.rotationOffset,
          winnerName: st.match.winnerName,
          winnerModel: st.match.winnerModel,
          endingTitle: st.match.endingTitle,
          seats: st.match.seats.map((s) => ({ name: s.name, modelSlot: s.modelSlot, modelLabel: s.modelLabel, status: s.status, estVotes: s.estVotes, telemetry: s.telemetry })),
          finishedAt: Date.now()
        });
        if (st.history.length > 60) st.history = st.history.slice(-60);
      }
      writeArena(st);
      return arenaPayload(st);
    } finally {
      busy = false;
    }
  }
  if (b.op === 'load') {
    const g = read(i);
    check(g, '空白存档');
    return { ...rt.view(g), _mode: cfg.mode };
  }
  if (b.op === 'export') {
    const g = read(i);
    check(g, '当前槽位为空，无法导出');
    return { save: g };
  }
  if (b.op === 'import') {
    const parsed = rt.normalizeSave(b.save);
    rt.ensureCommit(parsed);
    const outView = rt.view(parsed);
    fs.writeFileSync(slot(i) + '.tmp', JSON.stringify(parsed));
    fs.renameSync(slot(i) + '.tmp', slot(i));
    return outView;
  }
  check(['turn', 'start', 'undo', 'director', 'privateChat', 'dispatch', 'funds', 'epilogue'].includes(b.op), '未知操作');
  check(!busy, '本轮尚未结束');
  busy = true;
  try {
    let old = null;
    if (b.op === 'start') {
      try { old = read(i); } catch { old = null; }
    } else {
      old = read(i);
    }
    let g;
    if (b.op === 'start') {
      check(!old || b.overwrite, '已有存档');
      g = await rt.startWithNarrative(b, cfg);
    } else if (b.op === 'undo') {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = rt.undo(old);
    } else if (b.op === 'director') {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = await rt.directorChat(old, b, cfg);
    } else if (b.op === 'privateChat') {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = await rt.privateChat(old, b, cfg);
    } else if (b.op === 'dispatch') {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = await rt.signDispatch(old, b, cfg);
    } else if (b.op === 'funds') {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = rt.execFunds(old, b);
    } else if (b.op === 'epilogue') {
      check(old && old.id === b.id, '存档已切换，请刷新页面后重试');
      g = await rt.generateEpilogueChapter(old, b, cfg);
    } else {
      check(old && old.turn === b.turn && old.id === b.id, '进度已变，请重新读档');
      g = await rt.turn(old, b, cfg);
    }
    rt.ensureCommit(g);
    fs.writeFileSync(slot(i) + '.tmp', JSON.stringify(g));
    fs.renameSync(slot(i) + '.tmp', slot(i));
    return { ...rt.view(g), _mode: cfg.mode };
  } finally {
    busy = false;
  }
}

const MIME = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  html: 'text/html; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  glb: 'model/gltf-binary',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  json: 'application/json; charset=utf-8'
};

const openBrowser = (url) => {
  if (process.argv.includes('--no-open') || process.platform !== 'win32') return;
  require('node:child_process').spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore', detached: true }).unref();
};

const url = 'http://127.0.0.1:' + port + '/';
http.createServer(async (req, res) => {
  try {
    check(req.headers.host === '127.0.0.1:' + port, '请从本机地址访问');
    const pathname = req.url.split('?')[0];
    if (pathname === '/api/tts/status' && req.method === 'POST') {
      check(!req.headers.origin || req.headers.origin === 'http://127.0.0.1:' + port, '请求错误');
      let body = '';
      req.setEncoding('utf8');
      for await (const part of req) { body += part; check(body.length < 16000, '请求过长'); }
      const parsed = body ? JSON.parse(body) : {};
      const st = await tts.status(parsed.breezeUrl || 'http://127.0.0.1:8080');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(st));
      return;
    }
    if (pathname === '/api/tts' && req.method === 'POST') {
      check(/^application\\/json\\b/i.test(req.headers['content-type'] || '') && (!req.headers.origin || req.headers.origin === 'http://127.0.0.1:' + port), '请求错误');
      let body = '';
      req.setEncoding('utf8');
      for await (const part of req) { body += part; check(body.length < 32000, '请求过长'); }
      const audio = await tts.synthesize(JSON.parse(body));
      res.setHeader('Content-Type', audio.mime);
      res.setHeader('X-TTS-Engine', audio.engine);
      res.end(audio.buf);
      return;
    }
    if (pathname === '/api') {
      check(req.method === 'POST' && /^application\\/json\\b/i.test(req.headers['content-type'] || '') && (!req.headers.origin || req.headers.origin === 'http://127.0.0.1:' + port), '请求错误');
      let body = '';
      req.setEncoding('utf8');
      for await (const part of req) {
        body += part;
        check(body.length < 15000000, '请求过长');
      }
      const data = await api(JSON.parse(body));
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
      return;
    }
    const f = pathname === '/' ? 'index.html' : pathname.slice(1);
    const assetKey = 'public/' + f;
    check(/^(index\\.html|app\\.js|council\\.js|combat-fx\\.js|action-fx\\.js|tts\\.js|bgm\\.js|council\\.css|style\\.css|combat-fx\\.css|action-fx\\.css|web-host\\.js|engine\\/[A-Za-z0-9_-]+\\.js|vendor\\/[A-Za-z0-9._-]+\\.js|models\\/[A-Za-z0-9_.-]+\\.glb|img\\/[A-Za-z0-9_\\/-]+\\.(png|jpg|jpeg|webp)|art197x\\/[A-Za-z0-9_\\/-]+\\.(png|jpg|jpeg|webp|svg|glb|hdr)|desk-v3\\/[A-Za-z0-9_\\/-]+\\.(css|js|webp|png|svg)|presidium\\/[A-Za-z0-9_\\/-]+\\.(webp|mp4|wav|png|jpg)|audio\\/[A-Za-z0-9_-]+\\.(mp3|ogg|wav))$/.test(f) && !f.includes('..') && ASSET_KEYS.has(assetKey), '未找到');
    if (/[.](html|js|css)$/.test(f)) res.setHeader('Cache-Control', 'no-store');
    const ext = f.split('.').pop();
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.end(readBin(assetKey));
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.message }));
  }
}).listen(port, '127.0.0.1', () => {
  console.log('=======================================================');
  console.log('  联邦真空 · 197X 离线单文件版已启动');
  console.log('  访问地址: ' + url);
  console.log('  存档目录: ' + dir);
  console.log('  模型扫描: 同级 tts\\\\breeze\\\\ / breeze\\\\ / models\\\\');
  console.log('  关闭此窗口将自动停止游戏与随行拉起的语音引擎');
  console.log('=======================================================');
  tts.autoStartBreeze().then((r) => {
    if (r?.started) console.log('[语音引擎] 已自动识别并后台拉起 Breeze TTS 2.0：' + r.model + ' (127.0.0.1:' + r.port + ')');
    else if (r?.alreadyOnline) console.log('[语音引擎] 检测到本地 Breeze TTS 2.0 已在线：' + r.model);
    else console.log('[语音引擎] 未在同级目录检测到 Breeze 2.0 权重，将自动启用备选语音（把模型放入 tts\\\\breeze\\\\ 即可自动拉起）');
  }).catch(() => {});
  openBrowser(url);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' })
      .then(r => r.text())
      .then(html => {
        if (html !== readText('public/index.html')) throw new Error('版本不一致');
        openBrowser(url);
      })
      .catch(() => {
        console.error('端口已被其他版本或程序占用，请关闭旧服务后重新启动。');
        process.exitCode = 1;
      });
  } else {
    console.error(err.message);
    process.exitCode = 1;
  }
});
`
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const assets = collectAssets()
  const keys = Object.keys(assets)
  const imgCount = keys.filter((k) => k.startsWith('public/img/')).length
  console.log(`已收集 ${keys.length} 个内嵌资源（含 ${imgCount} 张立绘/场景图 + TTS 服务模块）`)
  if (imgCount === 0) {
    console.warn('警告：未检测到 public/img/*.png，打包出的 EXE 将缺少图片资源！')
  }

  const entryPath = path.join(OUT_DIR, 'sea-entry.cjs')
  const blobPath = path.join(OUT_DIR, 'sea-prep.blob')
  const cfgPath = path.join(OUT_DIR, 'sea-config.json')

  fs.writeFileSync(entryPath, generateEntrySource(keys), 'utf8')
  fs.writeFileSync(cfgPath, JSON.stringify({
    main: entryPath,
    output: blobPath,
    disableExperimentalSEAWarning: true,
    useCodeCache: false,
    assets
  }, null, 2), 'utf8')

  console.log('正在生成 Node.js SEA 资源包...')
  execFileSync(process.execPath, ['--experimental-sea-config', cfgPath], { stdio: 'inherit' })

  console.log('正在复制 Node 运行时并注入单文件资源...')
  fs.copyFileSync(process.execPath, EXE_PATH)
  const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  execFileSync(npxBin, [
    '--yes', 'postject',
    EXE_PATH,
    'NODE_SEA_BLOB',
    blobPath,
    '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
    '--overwrite'
  ], { stdio: 'inherit', shell: process.platform === 'win32' })

  const sizeMB = (fs.statSync(EXE_PATH).size / 1024 / 1024).toFixed(2)
  console.log(`\n离线单文件版已生成: ${EXE_PATH} (${sizeMB} MB)`)
  console.log('将 tts/breeze/（含 breeze-server.exe 与 .gguf 模型）放到 EXE 同级目录，双击即可自动识别并拉起本地配音！')
}

main()
