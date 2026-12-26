/**
 * 《联邦真空 197X》四大核心玩法前端交互与跨档档案馆模块：
 *  #2 红匣子三方密钥进度仪 & 合法启封/遗嘱篡改控制台
 *  #3 第 7 天（及提前第 5-6 天）中央全会三阶段决战舞台与逐团跳票演出
 *  #5 全联邦电视 / 广播实况讲话控制台与电报反响墙
 *  #6 跨档「联邦历史档案馆」（16 结局收集 + 7 主角通关墙 + 12 枚冷战历史勋章）
 */
(function (global) {
  'use strict';

  const CHRONICLE_KEY = 'fed197x_chronicle_v1';

  const ALL_ENDINGS_CATALOG = [
    { id: 'supreme_consolidation', tier: 'S', title: '铁腕大一统，法统独尊', tag: 'S级真结局' },
    { id: 'iron_victory_coup', tier: 'S', title: '铁血戡乱，独揽乾坤', tag: 'S级平叛真结局' },
    { id: 'collective_pact', tier: 'A', title: '集体领导，多派共治', tag: 'A级共治结局' },
    { id: 'bloody_presidium', tier: 'A', title: '血色主席团：寂静的联邦大厦', tag: 'A级暗黑清洗' },
    { id: 'martial_regime', tier: 'B', title: '铁幕戒严，刺刀下的最高主席', tag: 'B级戒严结局' },
    { id: 'regional_deadlock', tier: 'B', title: '政令不出波托马克河', tag: 'B级地方离心' },
    { id: 'puppet_compromise', tier: 'B', title: '权臣掣肘的过渡主席', tag: 'B级妥协结局' },
    { id: 'military_junta_seizure', tier:'B', title:'刺刀下的无授权摄政者',tag:'特殊结局 · 军管' },
    { id: 'white_eagle_lambert', tier:'A', title:'白鹰秘密干涉',tag:'隐藏结局 · 白鹰' },
    { id: 'vacuum_expired', tier: 'C', title: '七日国丧期满：权力真空延续', tag: 'C级僵局败局' },
    { id: 'coup_overthrown', tier: 'C', title: '午夜政变失守：十二小时主席', tag: 'C级政变败局' },
    { id: 'september_storm_fall', tier: 'C', title: '波托马克河的九月风暴', tag: 'C级血色反噬' },
    { id: 'purged_fall', tier: 'C', title: '灰楼铁窗与党内清算', tag: 'C级清算败局' },
    { id: 'exile_fall', tier: 'C', title: '首都失控：连夜撤离华盛顿', tag: 'C级流亡败局' },
    { id: 'bering_war_collapse', tier: 'C', title: '核阴影下的战时军管', tag: '外患崩盘·核危机' },
    { id: 'labor_strike_collapse', tier: 'C', title: '红星风暴：全联邦大罢工', tag: '外患崩盘·总罢工' },
    { id: 'finance_default_collapse', tier: 'C', title: '配给崩盘：主权违约解体', tag: '外患崩盘·违约' },
    { id: 'treason_purge_collapse', tier: 'C', title: '里通外国：中枢专案公审', tag: '外患崩盘·通敌' }
  ];

  const TIER_RANK = { S: 4, A: 3, B: 2, C: 1 };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const bridge = () => global.FedAppBridge || {};
  const getG = () => bridge().getG ? bridge().getG() : global.g;
  const setG = v => { if (bridge().setG) bridge().setG(v); else global.g = v; };
  const getData = () => bridge().getData ? bridge().getData() : global.data;
  const callApi = (op, args) => (bridge().api || global.api)(op, args);
  const callPlay = () => (bridge().play || global.play)();
  const callModal = html => (bridge().modal || global.modal)(html);
  const callTask = fn => (bridge().task || global.task)(fn);

  function loadChronicle() {
    try {
      const raw = global.localStorage?.getItem(CHRONICLE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.endings ??= {};
          parsed.heroes ??= {};
          parsed.medals ??= {};
          parsed.runs ??= [];
          return parsed;
        }
      }
    } catch {}
    return { endings: {}, heroes: {}, medals: {}, runs: [] };
  }

  function saveChronicle(db) {
    try {
      global.localStorage?.setItem(CHRONICLE_KEY, JSON.stringify(db));
    } catch {}
  }

  /**
   * 结局落定时自动记录跨档成就与历史档案（幂等防重复写入同一局）
   */
  function recordEnding(g) {
    if (!g?.ending?.id) return [];
    const ed = g.ending;
    const db = loadChronicle();
    const runKey = (g.career?.id || g.id || '') + '::' + ed.id + '::' + (g.turn || 0);
    const o=g.office||global.FedCouncil.careerReport(g)
    const votes=o.yes??-1
    const nowStr = new Date().toLocaleDateString('zh-CN');
    const heroName = ed.heroName || g.sd?.主角?.姓名 || '未知主角';
    const newMedals = [];

    if (!db.endings[ed.id]) {
      db.endings[ed.id] = { firstDate: nowStr, hero: heroName, title: ed.title, tier: ed.tier, count: 1 };
    } else if (!db.runs.some(r => r.runKey === runKey)) {
      db.endings[ed.id].count = (db.endings[ed.id].count || 1) + 1;
    }

    const curHero = db.heroes[heroName];
    const rank = TIER_RANK[ed.tier] || 0;
    const prior=TIER_RANK[curHero?.bestTier]||0
    if (!curHero || rank > prior || (rank===prior && (votes>(curHero.votes??-1) ||
        (votes===(curHero.votes??-1) && (ed.daysUsed<curHero.days || (ed.daysUsed===curHero.days && g.turn<(curHero.turns??Infinity))))))) {
      db.heroes[heroName] = { votes, turns:g.turn, bestTier: ed.tier, bestTitle: ed.title, days: ed.daysUsed || 7, date: nowStr };
    }

    for (const mid of (ed.earnedMedals || [])) {
      if (!db.medals[mid]) {
        db.medals[mid] = { unlockedAt: nowStr, hero: heroName, ending: ed.title };
        newMedals.push(mid);
      }
    }

    if (!db.runs.some(r => r.runKey === runKey)) {
      db.runs.unshift({
        runKey,
        date: nowStr,
        hero: heroName,
        tier: ed.tier,
        title: ed.title,
        days: ed.daysUsed || 7,
        turns: g.turn || 0,
        votes:o.yes, route:o.legacy, scenario:o.scenario, seed:g.career?.seed,
        allies:g.career?.allies||[], ruptures:g.career?.ruptures||[],
        medals: (ed.earnedMedals || []).length
      });

    }

    saveChronicle(db);
    return newMedals;
  }

  /**
   * 侧栏「红匣子三方密钥 + 全国实况讲话」紧凑面板
   */
  function renderSidebarHub(g) {
    if (!g?.sd) return '';
    const rb = g.redBox || { keys: {}, ownedCount: 0, status: 'sealed' };
    const bc = g.broadcast || { usedCount: 0, maxUses: 2, lastDay: 0 };
    const pwr = g.broadcastPower || { mult: 1 };
    const keys = [rb.keys?.presidium, rb.keys?.military, rb.keys?.security].filter(Boolean);
    const rbStateLabel = rb.status === 'opened_original'
      ? '已三钥合法启封'
      : rb.status === 'forged_success'
        ? '已密室换诏生效'
        : rb.status === 'forged_exposed'
          ? '篡改败露封存'
          : (rb.ownedCount || 0) + '/3 钥就绪';
    const rbCls = rb.status === 'opened_original' || rb.status === 'forged_success' ? 'good' : rb.status === 'forged_exposed' ? 'bad' : rb.canOpenOfficial ? 'good' : 'warn';
    const day = g.sd?.世界状态?.天数 || 1;
    const bcLeft = Math.max(0, (bc.maxUses || 2) - (bc.usedCount || 0));
    const bcReady = !g.end && day >= 2 && bcLeft > 0 && (!bc.lastDay || day - bc.lastDay >= 2);

    return `
      <details class="sb-meta-hub" open>
        <summary>中枢秘钥与舆论大招 <em class="${rbCls}">${esc(rbStateLabel)}</em></summary>
        <div class="meta-hub-body">
          <div class="rb-mini-card">
            <div class="between">
              <b>维尔纳红匣子 · 三方核验</b>
              <span class="sb-pill ${rbCls}">${esc(rbStateLabel)}</span>
            </div>
            <div class="rb-key-row">
              ${keys.map(k => `<span class="rb-key-dot ${k.owned ? 'on' : ''}" title="${esc(k.name + '：' + (k.source || k.holder))}">${k.owned ? '🗝' : '🔒'} ${esc(k.name.split('·')[0].trim())}</span>`).join('')}
            </div>
            <div class="meta-btn-row">
              <button type="button" onclick="FedMeta.openRedBoxModal()">${rb.status === 'sealed' ? '启封 / 篡改红匣子' : '查看遗嘱档案'}</button>
              ${global.FedGlbViewer ? '<button type="button" onclick="FedGlbViewer.openModal(\'red_box\')">3D 红匣</button>' : ''}
            </div>
          </div>
          <div class="bc-mini-card">
            <div class="between">
              <b>全联邦实况广播讲话</b>
              <span class="sb-pill ${bcReady ? 'ok' : 'muted'}">剩 ${bcLeft}/${bc.maxUses || 2} · 声量 ${Math.round((pwr.mult || 1) * 100)}%</span>
            </div>
            <small>${bcReady ? '可消耗 1 AP 面向全国发表定调演说' : day < 2 ? '第 2 天起解锁全国广播通道' : bcLeft <= 0 ? '本局全国讲话额度已用尽' : '冷却中（第 ' + ((bc.lastDay || 0) + 2) + ' 天可用）'}</small>
            <div class="meta-btn-row">
              <button type="button" onclick="FedMeta.openBroadcastModal()">${bcReady ? '发表全国讲话 →' : '查看广播记录'}</button>
            </div>
          </div>
        </div>
      </details>
    `;
  }

  /**
   * 弹窗 #2：红匣子三方密钥争夺与遗嘱启封/篡改控制台
   */
  function openRedBoxModal() {
    const g = getG();
    if (!g) return;
    const rb = g.redBox || { keys: {}, ownedCount: 0, status: 'sealed' };
    const keys = [rb.keys?.presidium, rb.keys?.military, rb.keys?.security].filter(Boolean);
    const ap = g.sd?.主角?.政治资源?.AP?.当前 ?? 0;

    const statusBanner = rb.status === 'opened_original'
      ? `<div class="meta-banner good"><b>★ 已合法启封维尔纳红匣子</b><p>${esc(rb.note)}</p></div>`
      : rb.status === 'forged_success'
        ? `<div class="meta-banner warn"><b>★ 已暗中完成「窃国换诏」</b><p>${esc(rb.note)}</p></div>`
        : rb.status === 'forged_exposed'
          ? `<div class="meta-banner bad"><b>✖ 遗嘱篡改已败露</b><p>${esc(rb.note)}</p></div>`
          : `<div class="meta-banner"><b>当前已掌握 ${rb.ownedCount || 0} / 3 把核验密钥</b><p>集齐 3 把密钥即可合法宣读维尔纳原始遗嘱（全会票仓 +10、合法性 +14）；若掌握 ≥2 钥且控制书记处/宣传部或收编温斯顿/韦伯，亦可孤注一掷暗中篡改遗嘱！</p></div>`;

    const keysHtml = keys.map(k => `
      <div class="rb-key-card ${k.owned ? 'owned' : ''}">
        <div class="between">
          <b>${k.owned ? '🗝 ' : '🔒 '}${esc(k.name)}</b>
          <span class="sb-pill ${k.owned ? 'ok' : 'muted'}">${k.owned ? '已掌控' : '未掌控'}</span>
        </div>
        <small>归属渠道：${esc(k.holder)}</small>
        <div class="rb-src">${esc(k.source || '')}</div>
      </div>
    `).join('');

    const actionsHtml = rb.status === 'sealed' && !g.end ? `
      <div class="meta-act-grid">
        <div class="meta-act-box">
          <b>路线 A · 三钥合法启封原始遗嘱（1 AP）</b>
          <p>当众旋开三方锁芯，合法性 +14、政资 +10、全会全部票仓倾向 +10、压制敌对阴谋 −10，并获 98% 铁证《维尔纳红匣子原始遗嘱正本》。</p>
          <button type="button" class="red" id="rbOfficialBtn" ${rb.canOpenOfficial && ap > 0 ? '' : 'disabled'}>
            ${rb.canOpenOfficial ? (ap > 0 ? '合法启封红匣子（1 AP）→' : '行动点不足') : '需集齐 3/3 密钥（当前 ' + (rb.ownedCount || 0) + '/3）'}
          </button>
        </div>
        <div class="meta-act-box danger">
          <b>路线 B · 暗中篡改遗嘱正文（1 AP · 机密检定）</b>
          <p>孤注一掷改写接班人名单！成功：合法性 +18、全会全团倾向 +16；败露：合法性 −24、紧张度 +20、未结盟席位集体震怒 −22！</p>
          <button type="button" id="rbForgeBtn" ${rb.canForge && ap > 0 ? '' : 'disabled'}>
            ${rb.canForge ? (ap > 0 ? '铤而走险 · 篡改遗嘱（1 AP）' : '行动点不足') : '需 ≥2 钥且掌书记处/宣传部或收编温斯顿/韦伯'}
          </button>
        </div>
      </div>
    ` : '';

    callModal(`
      <div class="office">
        <div class="between">
          <div><small class="meta">TOP SECRET // THE RED BOX THREE-KEY PROTOCOL</small><h2>维尔纳红匣子 · 三方密钥与遗嘱控制台</h2></div>
          ${global.FedGlbViewer ? '<button type="button" onclick="FedGlbViewer.openModal(\'red_box\')">3D 检视红匣子</button>' : ''}
        </div>
        ${statusBanner}
        <div class="rb-keys-grid">${keysHtml}</div>
        ${actionsHtml}
      </div>
    `);

    const execRedBox = mode => callTask(async () => {
      const curG = getG();
      document.querySelector('dialog')?.close();
      const nextG = await callApi('turn', { id: curG.id, turn: curG.turn, kind: '启封红匣子', redBoxMode: mode, text: '' });
      setG(nextG);
      callPlay();
      const latest = nextG.log.at(-1);
      if (latest?.deltas && bridge().showDeltaToasts) bridge().showDeltaToasts(latest.deltas);
      if (bridge().flashTransition) bridge().flashTransition(mode === 'forge' ? '红匣子密室改写结算' : '三钥合璧 · 红匣子已启封', '先主席政治遗嘱已震撼华盛顿中枢', mode === 'forge' ? 'red' : 'gold');
    });

    const b1 = document.getElementById('rbOfficialBtn');
    const b2 = document.getElementById('rbForgeBtn');
    if (b1) b1.onclick = () => execRedBox('official');
    if (b2) b2.onclick = () => execRedBox('forge');
  }

  /**
   * 弹窗 #5：全联邦电视 / 广播实况讲话控制台
   */
  function openBroadcastModal() {
    const g = getG();
    if (!g) return;
    const bc = g.broadcast || { usedCount: 0, maxUses: 2, lastDay: 0, history: [] };
    const pwr = g.broadcastPower || { mult: 1, boosts: [] };
    const routes = Object.values(g.broadcastRoutes || {});
    const day = g.sd?.世界状态?.天数 || 1;
    const ap = g.sd?.主角?.政治资源?.AP?.当前 ?? 0;
    const activeRivals = Object.entries(g.sd?.主席团成员 || {}).filter(([, a]) => a.状态 === '在任').map(([n]) => n);
    const bcLeft = Math.max(0, (bc.maxUses || 2) - (bc.usedCount || 0));
    const canSpeak = !g.end && ap > 0 && day >= 2 && bcLeft > 0 && (!bc.lastDay || day - bc.lastDay >= 2);

    const historyHtml = (bc.history || []).length
      ? `<div class="bc-hist"><div class="meta" style="margin-bottom:6px">历史实况讲话与四省电报反响</div>${bc.history.slice().reverse().map(h => `
          <div class="bc-hist-item">
            <div class="between"><b>第 ${h.day} 天 · ${esc(h.title)}${h.target ? ' → ' + esc(h.target.split('·').at(-1)) : ''}</b><span class="sb-pill ok">声量 ${Math.round((h.power || 1) * 100)}%</span></div>
            ${(h.reactions || []).map(r => `<p>• ${esc(r)}</p>`).join('')}
          </div>
        `).join('')}</div>`
      : '';

    callModal(`
      <div class="office">
        <small class="meta">FEDERAL BROADCASTING NETWORK // 中央广播塔实况频道</small>
        <h2>全联邦电视 / 广播实况讲话</h2>
        <div class="meta-banner">
          <b>当前舆论声量倍率：${Math.round((pwr.mult || 1) * 100)}%</b> · 剩余次数：${bcLeft} / ${bc.maxUses || 2}（每 2 天可发 1 次，消耗 1 AP）
          <p>${pwr.boosts?.length ? '已生效增益：' + esc(pwr.boosts.join(' ｜ ')) : '提示：执掌宣传部、攻占广播塔或收编《真理灯塔报》总编布鲁克斯可大幅放大广播威力！'}</p>
        </div>
        <div class="bc-route-grid" id="bcRouteGrid">
          ${routes.map((r, idx) => `
            <label class="bc-route-card ${idx === 1 ? 'selected' : ''}">
              <input type="radio" name="bcRoute" value="${esc(r.id)}" ${idx === 1 ? 'checked' : ''}>
              <div><b>${esc(r.name)}</b><p>${esc(r.summary)}</p></div>
            </label>
          `).join('')}
        </div>
        <div id="bcTargetWrap" style="margin:10px 0;display:none">
          <label>选择全国点名批判的在任政敌：</label>
          <select id="bcTargetSel">${activeRivals.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
        </div>
        <div class="between" style="margin-top:12px">
          <small>${canSpeak ? '将立即切入全联邦电视与短波频道实况播发' : day < 2 ? '第 2 天起开放全国讲话' : bcLeft <= 0 ? '本局额度已耗尽' : ap <= 0 ? '当前行动点不足' : '冷却中：须等到第 ' + ((bc.lastDay || 0) + 2) + ' 天'}</small>
          <button type="button" class="red" id="bcFireBtn" ${canSpeak ? '' : 'disabled'}>切入实况频道 · 发表讲话（1 AP）→</button>
        </div>
        ${historyHtml}
      </div>
    `);

    const syncTarget = () => {
      const checked = document.querySelector('input[name="bcRoute"]:checked')?.value;
      document.querySelectorAll('.bc-route-card').forEach(el => {
        el.classList.toggle('selected', el.querySelector('input')?.value === checked);
      });
      const tw = document.getElementById('bcTargetWrap');
      if (tw) tw.style.display = checked === 'expose_rival' ? 'block' : 'none';
    };
    document.querySelectorAll('input[name="bcRoute"]').forEach(inp => inp.onchange = syncTarget);
    syncTarget();

    const fireBtn = document.getElementById('bcFireBtn');
    if (fireBtn) {
      fireBtn.onclick = () => callTask(async () => {
        const curG = getG();
        const route = document.querySelector('input[name="bcRoute"]:checked')?.value || 'people_reform';
        const target = document.getElementById('bcTargetSel')?.value || '';
        document.querySelector('dialog')?.close();
        const nextG = await callApi('turn', { id: curG.id, turn: curG.turn, kind: '全国讲话', broadcastRoute: route, broadcastTarget: target, text: '' });
        setG(nextG);
        callPlay();
        const latest = nextG.log.at(-1);
        if (latest?.deltas && bridge().showDeltaToasts) bridge().showDeltaToasts(latest.deltas);
        if (bridge().flashTransition) bridge().flashTransition('全联邦实况广播已播发', '四大加盟共和国与首都各界反响急电已送达', 'red');
      });
    }
  }

  /**
   * 弹窗 #3：第 7 天（及第 5-6 天）中央全会三阶段终局决战舞台
   */
  function openPlenumModal() {
    const g = getG();
    if (!g?.plenumPreview) return;
    const pv = g.plenumPreview;
    const ap = g.sd?.主角?.政治资源?.AP?.当前 ?? 0;
    const pct = Math.min(100, Math.round((pv.estYes / 120) * 100));

    callModal(`
      <div class="office plenum-stage">
        <div class="between">
          <div>
            <small class="meta">CENTRAL COMMITTEE PLENUM // 120 席终局决战 · 过半需 61 票</small>
            <h2>${pv.earlyPlenum ? '提前紧急中央全会 · 三阶段决战台' : '第 7 天正式中央全会 · 终局接班决战'}</h2>
          </div>
          <span class="sb-pill ${pv.estYes >= 61 ? 'ok' : 'warn'}">当前预估 ${pv.estYes} / 120 票</span>
        </div>

        <div class="plenum-sec">
          <div class="plenum-step-tag">阶段 ① · 提名基本盘与对手质询预告</div>
          <div class="plenum-meter">
            <div class="plenum-bar"><i style="width:${pct}%"></i><span class="plenum-line61" title="61票法定过半线"></span></div>
            <div class="between"><small>当前基本盘预估：<b>${pv.estYes} 票</b>${pv.gap > 0 ? '（尚差 <b class="bad">' + pv.gap + ' 票</b> 过半，需靠阶段②底牌逆转！）' : '（已达过半线，仍需防对手质询撬票）'}</small><small>法定过半门槛：<b>61 / 120</b></small></div>
          </div>
          <div class="plenum-rival-alert">
            <b>⚡ 临场发难预警：</b>${esc(pv.rivalAttack)}
          </div>
          <div class="plenum-del-grid">
            ${(pv.delegations || []).map(d => `
              <div class="plenum-del">
                <b>${esc(d.name)}</b>
                <span>${d.estYes} / ${d.seats} 票</span>
                <small>倾向 ${d.score > 0 ? '+' + d.score : d.score}</small>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="plenum-sec">
          <div class="plenum-step-tag">阶段 ② · 选择你的终局王炸底牌（反击对手发难、撬动摇摆代表团）</div>
          <div class="plenum-trump-grid">
            ${(pv.trumps || []).map((tr, i) => `
              <label class="plenum-trump ${tr.available ? '' : 'disabled'} ${tr.available && i === 0 ? 'selected' : ''}">
                <input type="radio" name="plenumTrump" value="${esc(tr.id)}" ${tr.available ? '' : 'disabled'}>
                <div>
                  <b>${esc(tr.name)}</b>
                  <small>${esc(tr.reason)}</small>
                  <div class="pt-eff">${esc(tr.effect)}</div>
                </div>
              </label>
            `).join('')}
          </div>
        </div>

        <div id="plenumRollCallHost"></div>

        <div class="between" style="margin-top:12px" id="plenumFooter">
          <small>${pv.earlyPlenum ? '提前召开紧急全会将带来紧张度 +8 与初期 −10 仓促波动' : '第 7 天正式全会无仓促惩罚，一锤定音决定新大陆联邦最高领袖'}</small>
          <button type="button" class="red" id="plenumFireBtn" ${ap > 0 ? '' : 'disabled'}>
            ${ap > 0 ? '踏上主席台 · 甩出底牌并开始全会唱票（1 AP）→' : '行动点不足（需 1 AP）'}
          </button>
        </div>
      </div>
    `);

    // 默认选中第一张可用底牌
    const availInputs = [...document.querySelectorAll('input[name="plenumTrump"]:not(:disabled)')];
    if (availInputs[0]) availInputs[0].checked = true;
    const syncSel = () => {
      const val = document.querySelector('input[name="plenumTrump"]:checked')?.value;
      document.querySelectorAll('.plenum-trump').forEach(el => {
        el.classList.toggle('selected', el.querySelector('input')?.value === val);
      });
    };
    availInputs.forEach(inp => inp.onchange = syncSel);
    syncSel();

    const fireBtn = document.getElementById('plenumFireBtn');
    if (fireBtn) {
      fireBtn.onclick = () => callTask(async () => {
        const curG = getG();
        const trump = document.querySelector('input[name="plenumTrump"]:checked')?.value || 'trump_appeal';
        fireBtn.disabled = true;
        fireBtn.textContent = '全会正在激烈辩论与计票中…';
        const nextG = await callApi('turn', { id: curG.id, turn: curG.turn, kind: '全会表决', plenumTrump: trump, text: '' });
        setG(nextG);
        const rep = nextG.lastPlenumReport;
        if (rep && rep.delegations?.length) {
          await animatePlenumRollCall(rep);
        } else {
          document.querySelector('dialog')?.close();
          callPlay();
        }
      });
    }
  }

  /**
   * 阶段 ③：七大代表团逐块亮灯跳票唱票演出
   */
  async function animatePlenumRollCall(rep) {
    const host = document.getElementById('plenumRollCallHost');
    const footer = document.getElementById('plenumFooter');
    if (!host) {
      document.querySelector('dialog')?.close();
      callPlay();
      return;
    }
    host.innerHTML = `
      <div class="plenum-sec rollcall-live">
        <div class="plenum-step-tag">阶段 ③ · 各代表团实时唱票（${esc(rep.trumpLabel)}）</div>
        <p style="margin:4px 0 10px;font-size:13px;color:#ebd8b3">${esc(rep.trumpOutcome)}</p>
        <div class="plenum-meter">
          <div class="plenum-bar"><i id="rcBar" style="width:0%"></i><span class="plenum-line61"></span></div>
          <div class="between"><span>实时累计赞成：<b id="rcCount" style="font-size:20px;color:#f3cf80">0</b> / 120 票</span><span id="rcVerdict">唱票进行中…</span></div>
        </div>
        <div class="plenum-del-grid" id="rcGrid"></div>
      </div>
    `;
    const grid = document.getElementById('rcGrid');
    const bar = document.getElementById('rcBar');
    const cnt = document.getElementById('rcCount');
    const verdict = document.getElementById('rcVerdict');

    let acc = 0;
    for (const d of rep.delegations) {
      await new Promise(r => setTimeout(r, 240));
      acc += d.yes;
      const card = document.createElement('div');
      card.className = 'plenum-del live-hit ' + (d.yes >= Math.ceil(d.seats * 0.55) ? 'yes' : 'no');
      card.innerHTML = `<b>${esc(d.name)}</b><span>+${d.yes} 赞成 / ${d.no} 反对</span><small>${esc(d.swingNote)}</small>`;
      grid.appendChild(card);
      cnt.textContent = String(acc);
      bar.style.width = Math.min(100, Math.round((acc / 120) * 100)) + '%';
    }

    verdict.innerHTML = rep.passed
      ? `<b class="good">${rep.comeback ? '★ 惊天翻盘！' : '★ '}以 ${rep.yes} 票通过中央全会法定追认！</b>`
      : `<b class="bad">✖ 仅获 ${rep.yes} 票，未达 61 票法定过半线</b>`;

    if (footer) {
      footer.innerHTML = `<small>唱票档案已永久写入中央全会正式会议记录</small><button type="button" class="red" id="rcFinishBtn">确认唱票结果并进入后续演进 →</button>`;
      document.getElementById('rcFinishBtn').onclick = () => {
        document.querySelector('dialog')?.close();
        callPlay();
      };
    }
  }

  /**
   * 弹窗 #6：跨档「联邦历史档案馆」（16 结局图鉴 + 7 主角通关墙 + 12 冷战勋章）
   */
  function openChronicleModal() {
    const db = loadChronicle();
    const curG = getG();
    const curData = getData();
    const medals = curG?.medalSpecs || global.FedCouncil?.MEDAL_SPECS || [];
    const unlockedEndings = Object.keys(db.endings || {}).length;
    const unlockedMedals = Object.keys(db.medals || {}).length;
    const heroesList = (curData?.people || []).map(p => p.姓名);

    const endingsHtml = ALL_ENDINGS_CATALOG.map(e => {
      const rec = db.endings[e.id];
      return `
        <div class="chr-card ${rec ? 'unlocked tier-' + e.tier : 'locked'}">
          <div class="between">
            <b>${rec ? esc(rec.title||e.title) : '？？？ · 未解锁历史分支'}</b>
            <span class="sb-pill ${rec ? 'ok' : 'muted'}">${esc(e.tag)}</span>
          </div>
          <small>${rec ? '首次达成：' + esc(rec.firstDate) + ' · 主角：' + esc(rec.hero.split('·').at(-1)) + '（累计 ' + (rec.count || 1) + ' 次）' : '尚未在任意存档中触发该终局路线'}</small>
        </div>
      `;
    }).join('');

    const medalsHtml = medals.map(m => {
      const rec = db.medals[m.id];
      return `
        <div class="chr-medal ${rec ? 'unlocked' : 'locked'}">
          <div class="chr-m-ico">${esc(m.icon)}</div>
          <div>
            <b>${esc(m.name)}</b>
            <small>${esc(m.desc)}</small>
            ${rec ? `<div class="chr-m-meta">已授勋 · ${esc(rec.unlockedAt)}（${esc(rec.hero.split('·').at(-1))}）</div>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const runs=db.runs,winners=runs.filter(r=>r.tier!=='C')
    const top=key=>{
      const counts=new Map()
      for(const r of runs)for(const name of r[key]||[])counts.set(name,(counts.get(name)||0)+1)
      const best=[...counts.entries()].sort((a,b)=>b[1]-a[1])[0]
      return best?esc(best[0])+' × '+best[1]:'—'
    }
    const fastest=winners.reduce((a,r)=>Math.min(a,r.days),Infinity)
    const highest=runs.reduce((a,r)=>Math.max(a,r.votes??-1),-1)
    const history=`<details class="cabBrief"><summary>生涯记录 · ${runs.length} 局　/　通关 ${winners.length} 局</summary>
      <p>最高得票 ${highest<0?'—':highest}　最快通关 ${isFinite(fastest)?fastest+' 天':'—'}　常用路线 ${topRoute()}</p>
      <p>常结盟 ${top('allies')}　关系破裂最多 ${top('ruptures')}</p>
      <small>按本机保留记录统计。旧版未保存的对局与数据无法追溯。</small>
      <input type="search" id="runFilter" placeholder="筛选人物、剧本、结局或种子">
      <div class="cabRuns">${runs.map(r=>`<div class="cabItem">${esc([r.date,r.hero,r.scenario,r.title,r.route,r.tier+' 级',r.days+' 天',r.turns+' 轮',r.votes!=null?r.votes+' 票':'',r.seed].filter(Boolean).join('　·　'))}</div>`).join('')}</div></details>`
    function topRoute(){
      const routes=runs.map(r=>r.route).filter(Boolean)
      const counts=new Map()
      for(const name of routes)counts.set(name,(counts.get(name)||0)+1)
      return esc([...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—')
    }
    const heroesHtml = heroesList.map(hn => {
      const best=db.heroes[hn],rec=best&&best.bestTier!=='C'?best:null;
      const games=db.runs.filter(r=>r.hero===hn)
      const wins=games.filter(r=>r.tier!=='C').length
      const pObj = (curData?.people || []).find(p => p.姓名 === hn);
      return `
        <div class="chr-hero ${rec ? 'unlocked' : 'locked'}">
          ${pObj ? `<img src="img/${esc(pObj.id)}.png" alt="${esc(hn)}">` : ''}
          <div>
            <b>${esc(hn.split('·').at(-1))}</b>
            <small>${rec ? '最高评级 ' + rec.bestTier + ' · ' + esc(rec.bestTitle) : best?'已游玩 · 未通关':'尚未游玩'}</small>
            <small>${games.length?`${wins}/${games.length} 胜 · ${Math.round(100*wins/games.length)}%`:''}${rec&&rec.votes>=0?' · '+rec.votes+'票 · '+rec.days+'天':''}</small>
          </div>
        </div>
      `;
    }).join('');

    callModal(`
      <div class="office chronicle-hall">
        <div class="between">
          <div>
            <small class="meta">FEDERAL HISTORICAL ARCHIVE // 跨存档永久纪念馆</small>
            <h2>联邦历史档案馆 · 结局图鉴与冷战勋章</h2>
          </div>
          <div class="tight row" style="gap:6px">
            <span class="sb-pill ok">结局 ${unlockedEndings}/${ALL_ENDINGS_CATALOG.length}</span>
            <span class="sb-pill ok">勋章 ${unlockedMedals}/${medals.length || 12}</span>
          </div>
        </div>

        ${history}
        <h3 style="margin:14px 0 8px">中枢七席通关墙</h3>
        <div class="chr-hero-grid">${heroesHtml}</div>

        <h3 style="margin:16px 0 8px">12 枚冷战历史勋章</h3>
        <div class="chr-medal-grid">${medalsHtml}</div>

        <h3 style="margin:16px 0 8px">全部 ${ALL_ENDINGS_CATALOG.length} 种历史终局图鉴</h3>
        <div class="chr-end-grid">${endingsHtml}</div>
      </div>
    `);
    const input=global.document?.querySelector('#runFilter')
    if(input)input.oninput=()=>input.nextElementSibling.querySelectorAll('.cabItem').forEach(row=>{
      row.style.display=row.textContent.includes(input.value.trim())?'':'none'
    })
  }

  /**
   * 渲染强化版《1975–1985 十年后日谈》区块（供 app.js renderEndingCard 直接调用）
   */
  function renderDecadeEpilogueBlock(g, ed, tierColor) {
    const newMedals = recordEnding(g);
    const medals = g.medalSpecs || global.FedCouncil?.MEDAL_SPECS || [];
    const earned = (ed.earnedMedals || []).map(id => medals.find(m => m.id === id)).filter(Boolean);

    const chronHtml = (ed.decadeChronicle || []).length ? `
      <div class="dec-chronicle">
        <div class="meta" style="margin-bottom:8px">《联邦密史：1975–1985 十年编年》</div>
        <div class="dec-grid">
          ${ed.decadeChronicle.map(c => `<div class="dec-node"><b>${esc(c.year)}</b><p>${esc(c.text)}</p></div>`).join('')}
        </div>
      </div>
    ` : '';

    const pawnHtml = (ed.pawnFates || []).length ? `
      <div class="dec-pawns">
        <div class="meta" style="margin-bottom:8px">已收编中枢实权棋子 · 十年去向录</div>
        <div class="dec-pawn-grid">
          ${ed.pawnFates.map(p => `<div class="dec-pawn"><b>${esc(p.name)} <span>${esc(p.role)}</span></b><p>${esc(p.detail)}</p></div>`).join('')}
        </div>
      </div>
    ` : '';

    const medalHtml = earned.length ? `
      <div class="dec-medals">
        <div class="between" style="margin-bottom:8px">
          <span class="meta">本局授勋 · 冷战历史勋章（${earned.length} 枚${newMedals.length ? ' · 新增 ' + newMedals.length + ' 枚' : ''}）</span>
          <button type="button" onclick="FedMeta.openChronicleModal()">打开联邦历史档案馆 →</button>
        </div>
        <div class="dec-medal-row">
          ${earned.map(m => `<span class="dec-medal-chip ${newMedals.includes(m.id) ? 'is-new' : ''}" title="${esc(m.desc)}">${esc(m.icon)} ${esc(m.name)}</span>`).join('')}
        </div>
      </div>
    ` : `<div style="margin-top:10px;text-align:right"><button type="button" onclick="FedMeta.openChronicleModal()">查看联邦历史档案馆 →</button></div>`;

    return chronHtml + pawnHtml + medalHtml;
  }

  const PRESIDIUM_EXPR_IDS = new Set(['gregory', 'kane', 'horn', 'lambert', 'moro', 'klaus', 'stone']);

  /**
   * 将中文神态词或角色当前政治状态映射为 4 套差分代号：smirk / angry / tense / detained / calm
   */
  function resolveExprMood(id, moodText = '', seatName = '') {
    if (!PRESIDIUM_EXPR_IDS.has(id)) return 'calm';
    const curG = getG();
    const members = curG?.sd?.主席团成员 || {};
    const resolvedName = seatName && members[seatName]
      ? seatName
      : Object.keys(members).find(n => (getData()?.people || []).some(p => p.id === id && p.姓名 === n)) || '';
    const mObj = resolvedName ? members[resolvedName] : null;
    const isDetained = !!(mObj && mObj.状态 !== '在任') || !!curG?.restraints?.[resolvedName]?.suspended;

    const mt = String(moodText || '').trim();
    if (/软禁|落魄|憔悴|颓|失势|被捕|审讯|押解|摘章|惨败|灰败|戴铐|停职|隔离|缺席/.test(mt)) return 'detained';
    if (isDetained) return 'detained';
    if (mt) {
      if (/震怒|暴怒|大怒|怒|厉声|斥责|拍案|喝止|冷喝|森冷|杀意|强硬|逼视|警告|愤|斥|压迫|激昂|铁青|反对|质疑|严厉|锋利/.test(mt)) return 'angry';
      if (/冷笑|嘲讽|讥笑|得意|微笑|玩味|挑眉|俯视|轻笑|似笑非笑|胜券|胸有成竹|阴笑|嗤笑|狡黠|从容|赞成|欣慰|笑/.test(mt)) return 'smirk';
      if (/惊|疑|慌|紧绷|动摇|失色|汗|苍白|焦虑|凝重|沉重|戒备|警惕|迟疑|犹豫|不安|紧张|担忧|僵住|错愕|观望|保留|顾虑/.test(mt)) return 'tense';
      if (/平静|淡然|克制|沉稳|温和|肃穆/.test(mt)) return 'calm';
    }
    if (mObj) {
      const att = Number(mObj.对玩家态度 ?? 0);
      const sch = Number(mObj.阴谋进度 ?? 0);
      if (att <= -30) return 'angry';
      if (sch >= 75 || (att < 0 && (curG?.sd?.世界状态?.局势紧张度 || 0) >= 80)) return 'tense';
      if (curG?.pacts?.[resolvedName] || att >= 45) return 'smirk';
    }
    return 'calm';
  }

  function resolveExprSrc(id, moodText = '', seatName = '') {
    const mood = resolveExprMood(id, moodText, seatName);
    return mood === 'calm' ? `img/${id}.png` : `img/expr/${id}_${mood}.png`;
  }

  /**
   * 差分立绘安全渲染器：优先加载 public/img/expr/<id>_<mood>.png，异常时无缝回退 img/<id>.png
   */
  function renderExprPortrait(id, mood, alt = '', seatName = '', cl = 'portrait') {
    const safeId = esc(id || 'gregory');
    const resolvedMood = ['smirk', 'angry', 'tense', 'detained', 'calm'].includes(mood)
      ? (PRESIDIUM_EXPR_IDS.has(id) ? mood : 'calm')
      : resolveExprMood(id, mood, seatName || alt);
    if (resolvedMood === 'calm') return `<img class="${esc(cl)}" src="img/${safeId}.png" alt="${esc(alt)}" onerror="this.style.display='none'">`;
    return `<img class="${esc(cl)}" src="img/expr/${safeId}_${esc(resolvedMood)}.png" onerror="this.onerror=null;this.src='img/${safeId}.png'" alt="${esc(alt)}">`;
  }

  global.FedMeta = {
    loadChronicle,
    recordEnding,
    renderSidebarHub,
    openRedBoxModal,
    openBroadcastModal,
    openPlenumModal,
    openChronicleModal,
    renderDecadeEpilogueBlock,
    resolveExprMood,
    resolveExprSrc,
    renderExprPortrait,
    ALL_ENDINGS_CATALOG
  };
})(window);
