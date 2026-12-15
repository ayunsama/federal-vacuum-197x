/**
 * 《联邦真空 197X》按需 3D 实物聚焦检视层 (配合 V3 精绘办公桌)
 * 常态零 WebGL 渲染器、零常驻动画循环；仅在点击道具或打开「3D 实物室」时按需创建单一 WebGL 渲染器，关闭即彻底释放。
 */
(function (global) {
  'use strict';

  const ARTIFACTS = [
    {
      id: 'red_box', wing: 'left', shortTitle: '红匣子', title: '最高主席团红匣子',
      code: '中央办公厅 · 绝密物证 001', glb: 'models/red_box.glb', render: 'img/ui/render_red_box.png',
      cam: { azim: 0.56, elev: 0.54 },
      desc: '防弹暗红烤漆钢制绝密手提匣，配备 8 枚拉丝黄铜护角与三方核验锁芯（主席团 / 总参谋部 / 保卫部），顶盖铸有立体棱脊五角星浮雕。'
    },
    {
      id: 'wax_dossier', wing: 'left', shortTitle: '机密卷宗', title: '中央绝密火漆卷宗',
      code: '中央档案室 · 绝密卷宗 002', glb: 'models/wax_dossier.glb', render: 'img/ui/render_wax_dossier.png',
      cam: { azim: 0.28, elev: 0.78 },
      desc: '做旧牛皮纸硬壳档案夹，含 6 层错落打字机密文抄件、黄铜书脊装订钉、斜盖绝密红墨印章与雕塑感融蜡五角星火漆封印。'
    },
    {
      id: 'presidium_seal', wing: 'left', shortTitle: '主席团印章', title: '主席团黄铜国徽印章',
      code: '中央书记处 · 签批印玺 003', glb: 'models/presidium_seal.glb', render: '',
      cam: { azim: 0.52, elev: 0.58 },
      desc: '深红木车床手柄配厚重拉丝黄铜底座，旁置敞开红木印泥盒。凡经主席团过半表决或案头机要公文宗卷，均须以此印落章生效。'
    },
    {
      id: 'chairman_watch', wing: 'left', shortTitle: '主席怀表', title: '老书记遗留银质怀表',
      code: '一号官邸 · 遗物计时 004', glb: 'models/chairman_watch.glb', render: '',
      cam: { azim: 0.34, elev: 0.74 },
      desc: '一号官邸病榻旁遗留的拉丝银质翻盖怀表，表针随国丧时间推移而走动。可随时核对七日倒计时或回溯上一轮决策。'
    },
    {
      id: 'red_phone', wing: 'right', shortTitle: '红机直线', title: 'VCh 红色加密直线电话机',
      code: '中央总机 · 加密专线 005', glb: 'models/red_phone.glb', render: 'img/ui/render_red_phone.png',
      cam: { azim: -0.52, elev: 0.54 },
      desc: '1974 年冷战高干红色直通加密胶木座机，流线机身、10 孔拉丝黄铜机械拨号盘、顶部红宝石来电警报灯与螺旋弹簧线。'
    },
    {
      id: 'wiretap_reel', wing: 'right', shortTitle: '双盘录音机', title: '盘式磁带窃听录音机',
      code: '保卫与监听 · 磁带记录 006', glb: 'models/wiretap_reel.glb', render: '',
      cam: { azim: -0.44, elev: 0.60 },
      desc: '冷灰拉丝铝面板便携式双盘磁带监听机，配双圆形 VU 电平表与红色录音键。接通暗线监听或播放录音时双盘转动。'
    },
    {
      id: 'tactical_compass', wing: 'right', shortTitle: '军用罗盘', title: '黄铜军用沙盘罗盘与折尺',
      code: '总参谋部 · 沙盘量具 007', glb: 'models/tactical_compass.glb', render: '',
      cam: { azim: -0.36, elev: 0.72 },
      desc: '厚重拉丝黄铜军用指北罗盘与折叠测距比例尺组合道具，常备于军委沙盘案头，用于研判联邦地图与突发警报。'
    }
  ];

  const resolveUrl = (rel) => { try { return new URL(rel, document.baseURI).href; } catch { return rel; } };
  const reducedMotion = () => global.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const stats = { rendererCount: 0, activeRafCount: 0, listenerCount: 0, loadedModels: [], failedModels: [] };
  const gltfCache = new Map();
  let shadowTex = null;
  let focusCtx = null;
  let clockMinutes = 204;

  function makeShadowTexture(THREE) {
    if (shadowTex) return shadowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(6, 4, 2, 0.78)');
    grad.addColorStop(0.55, 'rgba(8, 5, 3, 0.36)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
    return shadowTex;
  }

  function buildStudioEnvMap(THREE, renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x14100d);
    const addPanel = (color, intensity, pos, scale) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(scale[0], scale[1]),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    addPanel(0xffddb0, 3.0, [-6, 7, 5], [8, 6]);
    addPanel(0xd46b42, 1.3, [6, 3, -4], [6, 5]);
    addPanel(0x7c97b0, 0.9, [4, 6, 6], [5, 5]);
    addPanel(0x3a2618, 0.8, [0, -5, 0], [12, 12]);
    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  function thinAxis(THREE, node) {
    const s = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3());
    if (s.y <= s.x && s.y <= s.z) return 'y';
    if (s.z <= s.x && s.z <= s.y) return 'z';
    return 'x';
  }

  function collectAnimParts(THREE, root) {
    const p = { reels: [], needle: null, hour: null, minute: null };
    const rec = (n) => ({ node: n, axis: thinAxis(THREE, n), baseRot: n.rotation.clone() });
    root.traverse((n) => {
      if (!n.name) return;
      if (n.name === 'Reel_Left' || n.name === 'Reel_Right') p.reels.push(rec(n));
      else if (n.name === 'Compass_Needle') p.needle = rec(n);
      else if (n.name === 'Hand_Hour') p.hour = rec(n);
      else if (n.name === 'Hand_Minute') p.minute = rec(n);
    });
    return p;
  }

  function applyWatchClock(parts, minsVal) {
    if (!parts) return;
    const mins = (Number.isFinite(minsVal) ? minsVal : clockMinutes) % 720;
    if (parts.minute) parts.minute.node.rotation[parts.minute.axis] = parts.minute.baseRot[parts.minute.axis] - (mins % 60) / 60 * Math.PI * 2;
    if (parts.hour) parts.hour.node.rotation[parts.hour.axis] = parts.hour.baseRot[parts.hour.axis] - mins / 720 * Math.PI * 2;
  }

  function loadGlbCached(item) {
    if (gltfCache.has(item.id)) return gltfCache.get(item.id);
    const THREE = global.THREE;
    if (!THREE || !THREE.GLTFLoader) return Promise.reject(new Error('GLTFLoader unavailable'));
    const loader = new THREE.GLTFLoader();
    const p = new Promise((resolve, reject) => {
      loader.load(resolveUrl(item.glb), (gltf) => {
        if (!stats.loadedModels.includes(item.id)) stats.loadedModels.push(item.id);
        resolve(gltf.scene);
      }, undefined, (err) => {
        if (!stats.failedModels.includes(item.id)) stats.failedModels.push(item.id);
        reject(err);
      });
    });
    gltfCache.set(item.id, p);
    return p;
  }

  function setPageInert(flag, skipEl) {
    for (const node of document.body.children) {
      if (node === skipEl || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') continue;
      node.inert = !!flag;
    }
  }

  function destroyFocus(restoreFocus = true) {
    if (!focusCtx) return;
    const ctx = focusCtx;
    focusCtx = null;
    if (ctx.raf) { cancelAnimationFrame(ctx.raf); stats.activeRafCount = Math.max(0, stats.activeRafCount - 1); }
    global.removeEventListener('resize', ctx.onResize);
    global.removeEventListener('keydown', ctx.onKey);
    stats.listenerCount = Math.max(0, stats.listenerCount - 2);
    try { ctx.renderer?.dispose(); if (ctx.renderer) stats.rendererCount = Math.max(0, stats.rendererCount - 1); } catch {}
    setPageInert(false, ctx.overlay);
    ctx.overlay.remove();
    global.scrollTo(0, ctx.prevScrollY);
    if (restoreFocus) {
      if (typeof ctx.onClose === 'function') ctx.onClose();
      else if (ctx.prevFocus && typeof ctx.prevFocus.focus === 'function') {
        try { ctx.prevFocus.focus({ preventScroll: true }); } catch {}
      }
    }
  }

  function openInteractive(id, opts = {}) {
    destroyFocus(false);
    const item = ARTIFACTS.find(a => a.id === id) || ARTIFACTS[0];
    const actions = Array.isArray(opts.actions) ? opts.actions : [];
    const prevFocus = document.activeElement;
    const prevScrollY = global.scrollY || 0;
    if (Number.isFinite(opts.clockMinutes)) clockMinutes = opts.clockMinutes;

    const overlay = document.createElement('div');
    overlay.id = 'deskFocusOverlay';
    overlay.className = 'desk-focus-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', opts.title || item.title);
    overlay.innerHTML = `
      <div class="dfo-backdrop"></div>
      <div class="dfo-panel">
        <div class="dfo-stage-col">
          <div class="dfo-stage-head">
            <span class="dfo-code">${opts.badge || item.code}</span>
            <div class="dfo-light-bar">
              <button type="button" data-gl="warm">暖台灯</button>
              <button type="button" data-gl="alert">警戒光</button>
              <button type="button" data-gl="cold">冷档案光</button>
              ${item.id === 'wiretap_reel' ? `<button type="button" id="dfoPlayReel">${opts.reelPlaying ? '暂停磁带' : '播放磁带'}</button>` : ''}
              <button type="button" id="dfoReset">复位视角</button>
            </div>
          </div>
          <div id="dfoCanvasHost" class="dfo-canvas-host"></div>
          <div id="dfoStatus" class="dfo-status">正在载入 3D 实物模型...</div>
        </div>
        <div class="dfo-info-col">
          <div class="between dfo-title-bar">
            <h2>${opts.title || item.title}</h2>
            <button type="button" id="dfoClose" aria-label="关闭聚焦层">关闭 ×</button>
          </div>
          ${opts.subtitle ? `<div class="dfo-sub">${opts.subtitle}</div>` : ''}
          <div class="dfo-body">${opts.storyHtml || `<p>${item.desc}</p>`}</div>
          <div class="dfo-actions">
            <small>可执行操作（外层点击仅检视，此处确认才生效）</small>
            <div class="dfo-action-list">
              ${actions.map((a, idx) => `
                <button type="button" class="dfo-act-btn ${a.cls || ''}" data-act="${idx}" ${a.disabled ? 'disabled' : ''}>
                  <span class="dfo-act-main"><b>${a.label}</b>${a.cost ? `<em>${a.cost}</em>` : ''}</span>
                  ${a.reason ? `<small>${a.reason}</small>` : ''}
                </button>
              `).join('')}
            </div>
          </div>
          <div class="dfo-foot">
            <button type="button" id="dfoSwitchAll">切换其他案头实物 →</button>
            <small>按 Esc 或点遮罩返回正文，草稿与阅读位置不变</small>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    setPageInert(true, overlay);

    const closeBtn = overlay.querySelector('#dfoClose');
    closeBtn.focus({ preventScroll: true });

    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); destroyFocus(true); } };
    global.addEventListener('keydown', onKey);
    stats.listenerCount++;

    overlay.querySelector('.dfo-backdrop').onclick = () => destroyFocus(true);
    closeBtn.onclick = () => destroyFocus(true);
    overlay.querySelector('#dfoSwitchAll').onclick = () => { destroyFocus(false); openModal(item.id, opts.onClose); };

    overlay.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = () => {
        const act = actions[Number(btn.dataset.act)];
        if (!act || act.disabled || typeof act.onClick !== 'function') return;
        if (act.keepOpen !== true) destroyFocus(false);
        act.onClick();
      };
    });

    const host = overlay.querySelector('#dfoCanvasHost');
    const statusEl = overlay.querySelector('#dfoStatus');
    const THREE = global.THREE;
    let renderer = null, raf = 0, onResize = () => {};

    if (THREE && THREE.WebGLRenderer) {
      try {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1.3, 0.05, 80);
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        stats.rendererCount++;

        host.appendChild(renderer.domElement);
        scene.environment = buildStudioEnvMap(THREE, renderer);
        const amb = new THREE.AmbientLight(0xdec7a4, 0.62);
        const key = new THREE.DirectionalLight(0xffe1b2, 2.1);
        key.position.set(-3.8, 6.2, 4.2);
        const rim = new THREE.DirectionalLight(0xd64a34, 0.9);
        rim.position.set(4.2, 3.0, -3.5);
        scene.add(amb, key, rim);

        const shadowDisc = new THREE.Mesh(
          new THREE.PlaneGeometry(3.8, 3.8),
          new THREE.MeshBasicMaterial({ map: makeShadowTexture(THREE), transparent: true, depthWrite: false })
        );
        shadowDisc.rotation.x = -Math.PI / 2;
        shadowDisc.position.y = 0.002;
        scene.add(shadowDisc);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.78, 0.014, 10, 56),
          new THREE.MeshStandardMaterial({ color: 0x8a6d3f, roughness: 0.48, metalness: 0.72 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.004;
        scene.add(ring);

        let yaw = item.cam.azim || 0.5, pitch = item.cam.elev || 0.56, radius = 3.7, targetY = 0.45;
        let dragging = false, lx = 0, ly = 0, localParts = null, localPlay = !!opts.reelPlaying;

        const el = renderer.domElement;
        el.style.cursor = 'grab';
        el.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; el.style.cursor = 'grabbing'; el.setPointerCapture(e.pointerId); });
        el.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          yaw -= (e.clientX - lx) * 0.009;
          pitch = Math.max(0.08, Math.min(1.42, pitch + (e.clientY - ly) * 0.008));
          lx = e.clientX; ly = e.clientY;
        });
        const stopDrag = () => { dragging = false; el.style.cursor = 'grab'; };
        el.addEventListener('pointerup', stopDrag);
        el.addEventListener('pointercancel', stopDrag);
        el.addEventListener('wheel', (e) => { e.preventDefault(); radius = Math.max(2.0, Math.min(6.4, radius + e.deltaY * 0.003)); }, { passive: false });

        const setLight = (mode) => {
          if (mode === 'alert') { key.color.setHex(0xff624e); key.intensity = 2.2; rim.color.setHex(0xff1e14); rim.intensity = 1.6; amb.color.setHex(0x521d1a); }
          else if (mode === 'cold') { key.color.setHex(0xd6ecff); key.intensity = 1.9; rim.color.setHex(0x6da6cc); rim.intensity = 1.1; amb.color.setHex(0x889eb2); }
          else { key.color.setHex(0xffe1b2); key.intensity = 2.1; rim.color.setHex(0xd64a34); rim.intensity = 0.9; amb.color.setHex(0xdec7a4); }
        };
        if (opts.lightMode) setLight(opts.lightMode);
        overlay.querySelectorAll('[data-gl]').forEach(b => { b.onclick = () => setLight(b.dataset.gl); });
        overlay.querySelector('#dfoReset').onclick = () => { yaw = item.cam.azim || 0.5; pitch = item.cam.elev || 0.56; radius = 3.7; };
        const playBtn = overlay.querySelector('#dfoPlayReel');
        if (playBtn) {
          playBtn.onclick = () => {
            localPlay = !localPlay;
            playBtn.textContent = localPlay ? '暂停磁带' : '播放磁带';
            statusEl.textContent = localPlay ? '磁带播放中 · 左键拖拽旋转 / 滚轮缩放' : '磁带已暂停 · 左键拖拽旋转 / 滚轮缩放';
            if (typeof opts.onReelToggle === 'function') opts.onReelToggle(localPlay);
          };
        }

        onResize = () => {
          const w = host.clientWidth || 520, h = host.clientHeight || 380;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        global.addEventListener('resize', onResize);
        stats.listenerCount++;
        onResize();

        loadGlbCached(item).then((orig) => {
          if (!focusCtx || focusCtx.overlay !== overlay) return;
          const obj = orig.clone(true);
          const b = new THREE.Box3().setFromObject(obj);
          const c = b.getCenter(new THREE.Vector3());
          const sz = b.getSize(new THREE.Vector3());
          const maxDim = Math.max(sz.x, sz.y, sz.z) || 1;
          const s = 2.1 / maxDim;
          obj.scale.setScalar(s);
          obj.position.set(-c.x * s, -b.min.y * s + 0.005, -c.z * s);
          scene.add(obj);
          localParts = collectAnimParts(THREE, obj);
          if (item.id === 'chairman_watch') applyWatchClock(localParts, opts.clockMinutes);
          targetY = (sz.y * s) * 0.45;
          statusEl.textContent = '左键 360° 拖拽检视 · 滚轮缩放细节';
        }).catch(() => {
          host.innerHTML = item.render ? `<img class="dfo-fb-img" src="${resolveUrl(item.render)}" alt="${item.title}">` : `<div class="dfo-fb-box">模型资源暂不可用，可继续使用右侧功能操作</div>`;
          statusEl.textContent = '已启用静态兜底视图，右侧操作不受影响';
        });

        const clock = new THREE.Clock();
        let elap = 0;
        const loop = () => {
          if (!focusCtx || focusCtx.overlay !== overlay) return;
          raf = requestAnimationFrame(loop);
          focusCtx.raf = raf;
          const dt = Math.min(clock.getDelta(), 0.05);
          elap += dt;
          if (localParts && !reducedMotion()) {
            if (localPlay) for (const r of localParts.reels) r.node.rotation[r.axis] -= dt * 1.4;
            if (localParts.needle) localParts.needle.node.rotation[localParts.needle.axis] = localParts.needle.baseRot[localParts.needle.axis] + Math.sin(elap * 2.0) * 0.12;
          }
          camera.position.set(
            Math.sin(yaw) * Math.cos(pitch) * radius,
            Math.sin(pitch) * radius + targetY,
            Math.cos(yaw) * Math.cos(pitch) * radius
          );
          camera.lookAt(0, targetY, 0);
          renderer.render(scene, camera);
        };
        stats.activeRafCount++;
        raf = requestAnimationFrame(loop);
      } catch (e) {
        host.innerHTML = `<div class="dfo-fb-box">WebGL 暂不可用，右侧操作可正常使用</div>`;
      }
    }

    focusCtx = { overlay, renderer, raf, onResize, onKey, prevFocus, prevScrollY, onClose: opts.onClose };
  }

  function openModal(initialId = 'red_box', onClose) {
    const item = ARTIFACTS.find(a => a.id === initialId) || ARTIFACTS[0];
    openInteractive(item.id, {
      badge: item.code,
      title: item.title,
      subtitle: '中枢案头实物全览（共 7 件）',
      storyHtml: `<p>${item.desc}</p>`,
      onClose,
      actions: ARTIFACTS.filter(a => a.id !== item.id).map(a => ({
        label: `切换检视：${a.shortTitle}`,
        cost: a.wing === 'left' ? '左翼' : '右翼',
        onClick: () => openModal(a.id, onClose)
      }))
    });
  }

  global.FedGlbViewer = {
    ARTIFACTS,
    openModal,
    openInteractive,
    closeFocus: () => destroyFocus(false),
    _debugStats: () => ({ ...stats })
  };
})(window);
