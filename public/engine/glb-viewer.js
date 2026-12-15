/**
 * 《联邦真空 197X》Blender PBR .glb 离线 3D 实物检视器 & 左右两翼互动桌面台
 * 支持 7 件 Blender PBR 实物（3 件原有 + 4 件可动部件互动实物），
 * 内置自动轴向识别动画、单 WebGL 上下文侧翼 3D 实时渲染缩略图、以及剧情/档案室上下文互动弹窗。
 */
(function (global) {
  'use strict';

  const ARTIFACTS = [
    {
      id: 'red_box',
      wing: 'left',
      shortTitle: '红匣子',
      title: '最高主席团红匣子',
      code: 'ARTIFACT-01 // 绝密遗嘱',
      glb: 'models/red_box.glb',
      render: 'img/ui/render_red_box.png',
      scale: 1.05,
      camPos: [2.4, 1.95, 3.1],
      desc: '防弹暗红烤漆钢制绝密手提匣，配备 8 枚拉丝黄铜护角与三方核验锁芯（主席团 / 总参谋部 / 保卫部），顶盖铸有立体棱脊五角星浮雕。'
    },
    {
      id: 'wax_dossier',
      wing: 'left',
      shortTitle: '火漆卷宗',
      title: '中央绝密火漆卷宗',
      code: 'ARTIFACT-02 // 机密档案',
      glb: 'models/wax_dossier.glb',
      render: 'img/ui/render_wax_dossier.png',
      scale: 1.08,
      camPos: [1.5, 2.65, 2.35],
      desc: '做旧牛皮纸硬壳档案夹，含 6 层错落打字机密文抄件、黄铜书脊装订钉、斜盖绝密红墨印章与雕塑感融蜡五角星火漆封印。'
    },
    {
      id: 'presidium_seal',
      wing: 'left',
      shortTitle: '主席团印章',
      title: '主席团黄铜国徽印章',
      code: 'ARTIFACT-03 // 公文签批',
      glb: 'models/presidium_seal.glb',
      render: '',
      scale: 1.08,
      camPos: [2.2, 2.0, 2.8],
      desc: '深红木车床手柄配厚重拉丝黄铜底座，旁置敞开红木印泥盒。凡经主席团过半表决或案头机要公文宗卷，均须以此印落章生效。'
    },
    {
      id: 'chairman_watch',
      wing: 'left',
      shortTitle: '先主席怀表',
      title: '老书记遗留银质怀表',
      code: 'ARTIFACT-04 // 七日国丧',
      glb: 'models/chairman_watch.glb',
      render: '',
      scale: 1.12,
      camPos: [1.8, 2.4, 2.5],
      desc: '一号官邸病榻旁遗留的拉丝银质翻盖怀表，表针停走前最后一次上弦距今不足七日。可随时核对国丧倒计时或回溯上一轮决策。'
    },
    {
      id: 'red_phone',
      wing: 'right',
      shortTitle: '红机直线',
      title: 'VCh 红色加密直线电话机',
      code: 'ARTIFACT-05 // 红机私聊',
      glb: 'models/red_phone.glb',
      render: 'img/ui/render_red_phone.png',
      scale: 1.12,
      camPos: [2.0, 1.85, 3.05],
      desc: '1974 年冷战高干红色直通加密胶木座机，细分曲面流线机身、10 孔拉丝黄铜机械拨号盘、顶部红宝石来电警报灯与高精螺旋弹簧线。'
    },
    {
      id: 'wiretap_reel',
      wing: 'right',
      shortTitle: '监听录音机',
      title: '盘式磁带窃听录音机',
      code: 'ARTIFACT-06 // 暗流窃听',
      glb: 'models/wiretap_reel.glb',
      render: '',
      scale: 1.06,
      camPos: [2.3, 2.15, 2.95],
      desc: '冷灰拉丝铝面板便携式双盘磁带监听机，配双圆形 VU 电平表与红色录音键。接通电话总局或保卫部暗线后，双盘持续转动截录政敌密谈。'
    },
    {
      id: 'tactical_compass',
      wing: 'right',
      shortTitle: '军用罗盘',
      title: '黄铜军用沙盘指挥罗盘',
      code: 'ARTIFACT-07 // 联邦军图',
      glb: 'models/tactical_compass.glb',
      render: '',
      scale: 1.1,
      camPos: [1.9, 2.55, 2.4],
      desc: '厚重拉丝黄铜军用指北罗盘与金属包边军事比例尺，常备于军委与近卫装甲一师沙盘案头，用于研判首都布防与白令海危机。'
    }
  ];

  let activeCtx = null;
  const thumbCache = new Map();
  let thumbQueueRunning = false;

  /**
   * 构造冷战暖光工作室程序化 HDRI 环境反射
   */
  function buildStudioEnvMap(THREE, renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x161210);

    const addPanel = (color, intensity, pos, scale) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(scale[0], scale[1]),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    addPanel(0xffe0b0, 3.2, [6, 7, 5], [8, 6]);
    addPanel(0xff5238, 1.8, [-7, 3, -4], [6, 5]);
    addPanel(0x9ec0e0, 1.4, [-4, 6, 6], [6, 6]);
    addPanel(0x523922, 1.0, [0, -5, 0], [12, 12]);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  /**
   * 自动检测可动部件的最薄轴作为旋转轴，并驱动物理微动画
   */
  function collectAnimParts(THREE, root) {
    const parts = { reels: [], needle: null, hour: null, minute: null, seal: null };
    const thinAxis = (node) => {
      const b = new THREE.Box3().setFromObject(node);
      const s = b.getSize(new THREE.Vector3());
      if (s.y <= s.x && s.y <= s.z) return 'y';
      if (s.z <= s.x && s.z <= s.y) return 'z';
      return 'x';
    };
    root.traverse((n) => {
      if (!n.name) return;
      if (n.name === 'Reel_Left' || n.name === 'Reel_Right') {
        parts.reels.push({ node: n, axis: thinAxis(n) });
      } else if (n.name === 'Compass_Needle') {
        parts.needle = { node: n, axis: thinAxis(n), base: n.rotation[thinAxis(n)] };
      } else if (n.name === 'Hand_Hour') {
        parts.hour = { node: n, axis: thinAxis(n) };
      } else if (n.name === 'Hand_Minute') {
        parts.minute = { node: n, axis: thinAxis(n) };
      } else if (n.name === 'Seal_Body') {
        parts.seal = { node: n, baseY: n.position.y };
      }
    });
    return parts;
  }

  function destroyViewer() {
    if (!activeCtx) return;
    cancelAnimationFrame(activeCtx.raf);
    window.removeEventListener('resize', activeCtx.onResize);
    try { activeCtx.renderer.dispose(); } catch {}
    activeCtx = null;
  }

  function mountViewer(hostEl, statusEl) {
    destroyViewer();
    const THREE = global.THREE;
    if (!THREE || !THREE.GLTFLoader) {
      hostEl.innerHTML = '<div style="padding:32px;text-align:center;color:#e6c48c">未检测到离线 Three.js / GLTFLoader 模块。</div>';
      return null;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 16 / 11, 0.05, 80);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    hostEl.innerHTML = '';
    hostEl.appendChild(renderer.domElement);

    scene.environment = buildStudioEnvMap(THREE, renderer);

    const amb = new THREE.AmbientLight(0xd9c7aa, 0.58);
    scene.add(amb);
    const key = new THREE.DirectionalLight(0xffe2b5, 2.05);
    key.position.set(3.5, 6.2, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd64532, 0.95);
    rim.position.set(-4.2, 3.0, -3.5);
    scene.add(rim);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.95, 2.08, 0.14, 56),
      new THREE.MeshStandardMaterial({ color: 0x16241d, roughness: 0.72, metalness: 0.12 })
    );
    pedestal.position.y = -0.07;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.96, 0.028, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xc9a056, roughness: 0.25, metalness: 0.9 })
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.005;
    scene.add(brassRing);

    const loader = new THREE.GLTFLoader();
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    let yaw = 0.62, pitch = 0.52, radius = 3.9, targetY = 0.35;
    let dragging = false, lastX = 0, lastY = 0, autoSpin = true;
    let animParts = null;
    let elapsed = 0;

    const el = renderer.domElement;
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', (e) => {
      dragging = true; autoSpin = false;
      lastX = e.clientX; lastY = e.clientY;
      el.style.cursor = 'grabbing';
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.0085;
      pitch = Math.max(0.08, Math.min(1.42, pitch + (e.clientY - lastY) * 0.0075));
      lastX = e.clientX; lastY = e.clientY;
    });
    const endDrag = () => { dragging = false; el.style.cursor = 'grab'; };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      radius = Math.max(2.1, Math.min(6.8, radius + e.deltaY * 0.003));
    }, { passive: false });

    function onResize() {
      const w = hostEl.clientWidth || 560;
      const h = hostEl.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function loadArtifact(item) {
      while (modelGroup.children.length) modelGroup.remove(modelGroup.children[0]);
      animParts = null;
      if (statusEl) statusEl.textContent = '正在加载 3D 实物模型：' + item.title + ' ...';
      loader.load(item.glb, (gltf) => {
        const obj = gltf.scene;
        obj.traverse((n) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
          }
        });
        const box = new THREE.Box3().setFromObject(obj);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const normScale = (2.15 / maxDim) * (item.scale || 1);
        obj.scale.setScalar(normScale);
        obj.position.set(-center.x * normScale, -box.min.y * normScale + 0.005, -center.z * normScale);
        modelGroup.add(obj);
        animParts = collectAnimParts(THREE, obj);

        targetY = (size.y * normScale) * 0.45;
        yaw = 0.62;
        pitch = (item.id === 'wax_dossier' || item.id === 'tactical_compass' || item.id === 'chairman_watch') ? 0.72 : 0.48;
        radius = 3.85;
        autoSpin = true;
        if (statusEl) statusEl.textContent = '左键 360° 拖拽检视 · 滚轮缩放细节';
      }, undefined, (err) => {
        console.error('[glb-viewer] 模型加载失败:', err);
        if (statusEl) statusEl.textContent = '3D 模型加载失败，请检查网络连接。';
      });
    }

    function setLight(mode) {
      if (mode === 'alert') {
        key.color.setHex(0xff624e); key.intensity = 2.2;
        rim.color.setHex(0xff1e14); rim.intensity = 1.65;
        amb.color.setHex(0x521d1a);
      } else if (mode === 'cold') {
        key.color.setHex(0xd6ecff); key.intensity = 1.9;
        rim.color.setHex(0x6da6cc); rim.intensity = 1.1;
        amb.color.setHex(0x889eb2);
      } else {
        key.color.setHex(0xffe2b5); key.intensity = 2.05;
        rim.color.setHex(0xd64532); rim.intensity = 0.95;
        amb.color.setHex(0xd9c7aa);
      }
    }

    const clock = new THREE.Clock();
    const ctx = {
      renderer, raf: 0, onResize, loadArtifact, setLight,
      resetView: () => { yaw = 0.62; pitch = 0.5; radius = 3.85; autoSpin = true; }
    };
    activeCtx = ctx;

    function loop() {
      ctx.raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      if (autoSpin) yaw += dt * 0.34;
      if (animParts) {
        for (const r of animParts.reels) r.node.rotation[r.axis] -= dt * 1.15;
        if (animParts.needle) animParts.needle.node.rotation[animParts.needle.axis] = animParts.needle.base + Math.sin(elapsed * 2.1) * 0.14;
        if (animParts.minute) animParts.minute.node.rotation[animParts.minute.axis] -= dt * 0.28;
        if (animParts.hour) animParts.hour.node.rotation[animParts.hour.axis] -= dt * 0.025;
        if (animParts.seal) animParts.seal.node.position.y = animParts.seal.baseY + Math.sin(elapsed * 1.8) * 0.012;
      }
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * radius,
        Math.sin(pitch) * radius + targetY,
        Math.cos(yaw) * Math.cos(pitch) * radius
      );
      camera.lookAt(0, targetY, 0);
      renderer.render(scene, camera);
    }

    onResize();
    loop();
    window.addEventListener('resize', onResize);
    return ctx;
  }

  /**
   * 单 WebGL 上下文离屏生成 3D 实物预览图（避免超出浏览器 WebGL 上下文上限）
   */
  async function renderWingThumbs() {
    if (thumbQueueRunning) return;
    const THREE = global.THREE;
    if (!THREE || !THREE.GLTFLoader) return;
    const pending = ARTIFACTS.filter(a => !thumbCache.has(a.id));
    if (!pending.length) return;
    thumbQueueRunning = true;

    let renderer;
    try {
      const size = 220;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(size, size);
      renderer.setPixelRatio(1);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;

      const scene = new THREE.Scene();
      scene.environment = buildStudioEnvMap(THREE, renderer);
      scene.add(new THREE.AmbientLight(0xe2d0b4, 0.65));
      const key = new THREE.DirectionalLight(0xffe2b5, 2.1);
      key.position.set(3.2, 5.5, 4.0);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xd64532, 1.0);
      rim.position.set(-4.0, 2.5, -3.5);
      scene.add(rim);

      const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50);
      const loader = new THREE.GLTFLoader();

      for (const item of pending) {
        if (item.render) {
          thumbCache.set(item.id, item.render);
          updateWingThumbEl(item.id, item.render);
          continue;
        }
        await new Promise((resolve) => {
          loader.load(item.glb, (gltf) => {
            const obj = gltf.scene;
            const box = new THREE.Box3().setFromObject(obj);
            const center = box.getCenter(new THREE.Vector3());
            const sz = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(sz.x, sz.y, sz.z) || 1;
            const s = (2.05 / maxDim) * (item.scale || 1);
            obj.scale.setScalar(s);
            obj.position.set(-center.x * s, -center.y * s, -center.z * s);
            scene.add(obj);
            const cp = item.camPos || [2.1, 2.0, 2.7];
            camera.position.set(cp[0], cp[1], cp[2]);
            camera.lookAt(0, 0, 0);
            renderer.render(scene, camera);
            const url = renderer.domElement.toDataURL('image/png');
            thumbCache.set(item.id, url);
            updateWingThumbEl(item.id, url);
            scene.remove(obj);
            resolve();
          }, undefined, () => resolve());
        });
      }
    } catch (e) {
      console.warn('[glb-viewer] 侧翼缩略图渲染异常:', e);
    } finally {
      try { renderer && renderer.dispose(); } catch {}
      thumbQueueRunning = false;
    }
  }

  function updateWingThumbEl(id, src) {
    const img = document.querySelector(`.desk-wing-item[data-art="${id}"] .dw-thumb img`);
    if (img && src) {
      img.src = src;
      img.classList.add('ready');
    }
  }

  /**
   * 常规「3D 实物室」全馆检视窗（支持 7 件全部实物）
   */
  function openModal(initialId = 'red_box') {
    const dlg = document.querySelector('dialog');
    const sec = dlg && dlg.querySelector('section');
    if (!dlg || !sec) return;

    let current = ARTIFACTS.find(a => a.id === initialId) || ARTIFACTS[0];
    let viewMode = 'glb';

    sec.innerHTML = `
      <div class="office glb-studio">
        <div class="between" style="margin-bottom:10px">
          <div>
            <small class="meta">FEDERAL ARTIFACT ARCHIVE // 中枢绝密器物室（共 ${ARTIFACTS.length} 件）</small>
            <h2 style="margin:2px 0 0">3D 实物检视台</h2>
          </div>
          <div class="tight row" style="gap:6px">
            <button type="button" id="glbMode3d" class="red">实时 3D (.glb)</button>
            <button type="button" id="glbModeImg" ${current.render ? '' : 'hidden'}>棚拍静帧</button>
          </div>
        </div>
        <div class="glb-layout">
          <div class="glb-stage">
            <div id="glbCanvasHost" class="glb-canvas-host"></div>
            <img id="glbRenderImg" class="glb-render-img" src="${current.render || ''}" alt="${current.title}" hidden>
            <div id="glbStatus" class="glb-status">正在初始化 3D 展台...</div>
          </div>
          <div class="glb-sidebar">
            <div class="glb-tabs" id="glbTabs">
              ${ARTIFACTS.map(a => {
                const thumb = thumbCache.get(a.id) || a.render || '';
                return `
                  <button type="button" class="glb-tab ${a.id === current.id ? 'active' : ''}" data-art="${a.id}">
                    ${thumb ? `<img src="${thumb}" alt="${a.title}">` : `<span class="glb-tab-ph">3D</span>`}
                    <div><b>${a.title}</b><small>${a.code}</small></div>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="glb-info">
              <b id="glbArtTitle">${current.title}</b>
              <p id="glbArtDesc">${current.desc}</p>
            </div>
            <div class="glb-lights">
              <small>展台灯光方案</small>
              <div class="row tight" style="gap:6px;margin-top:6px">
                <button type="button" data-gl="warm">暖台灯</button>
                <button type="button" data-gl="alert">警戒红光</button>
                <button type="button" data-gl="cold">冷档案光</button>
                <button type="button" id="glbReset">复位</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (!dlg.open) dlg.showModal();
    const host = sec.querySelector('#glbCanvasHost');
    const imgEl = sec.querySelector('#glbRenderImg');
    const statusEl = sec.querySelector('#glbStatus');
    const imgBtn = sec.querySelector('#glbModeImg');

    const viewer = mountViewer(host, statusEl);
    if (viewer) viewer.loadArtifact(current);

    const syncMode = () => {
      const is3d = viewMode === 'glb' || !current.render;
      host.hidden = !is3d;
      imgEl.hidden = is3d;
      sec.querySelector('#glbMode3d').classList.toggle('red', is3d);
      imgBtn.hidden = !current.render;
      imgBtn.classList.toggle('red', !is3d);
      if (is3d && viewer) setTimeout(() => viewer.onResize(), 30);
      if (!is3d) statusEl.textContent = '离线棚拍静帧：' + current.title;
    };

    sec.querySelector('#glbMode3d').onclick = () => { viewMode = 'glb'; syncMode(); };
    imgBtn.onclick = () => { if (!current.render) return; viewMode = 'render'; syncMode(); };
    sec.querySelectorAll('[data-art]').forEach(btn => {
      btn.onclick = () => {
        current = ARTIFACTS.find(a => a.id === btn.dataset.art) || ARTIFACTS[0];
        sec.querySelectorAll('[data-art]').forEach(b => b.classList.toggle('active', b === btn));
        sec.querySelector('#glbArtTitle').textContent = current.title;
        sec.querySelector('#glbArtDesc').textContent = current.desc;
        imgEl.src = current.render || '';
        imgEl.alt = current.title;
        if (!current.render) viewMode = 'glb';
        syncMode();
        if (viewer) viewer.loadArtifact(current);
      };
    });
    sec.querySelectorAll('[data-gl]').forEach(btn => {
      btn.onclick = () => viewer && viewer.setLight(btn.dataset.gl);
    });
    sec.querySelector('#glbReset').onclick = () => viewer && viewer.resetView();

    dlg.addEventListener('close', destroyViewer, { once: true });
  }

  /**
   * 剧情 / 档案室 / 侧翼专用「上下文 3D 实物互动弹窗」
   * @param {string} id 实物 ID
   * @param {object} opts { badge, title, subtitle, storyHtml, lightMode, actions: [{ label, cls, onClick }] }
   */
  function openInteractive(id, opts = {}) {
    const dlg = document.querySelector('dialog');
    const sec = dlg && dlg.querySelector('section');
    if (!dlg || !sec) return;
    const item = ARTIFACTS.find(a => a.id === id) || ARTIFACTS[0];
    const actions = Array.isArray(opts.actions) ? opts.actions : [];

    sec.innerHTML = `
      <div class="office glb-studio glb-interactive">
        <div class="between" style="margin-bottom:10px">
          <div>
            <small class="meta">${opts.badge || item.code}</small>
            <h2 style="margin:2px 0 0">${opts.title || item.title}</h2>
          </div>
          <div class="tight row" style="gap:6px">
            <button type="button" id="glbOpenAll">全部 7 件实物</button>
          </div>
        </div>
        <div class="glb-layout">
          <div class="glb-stage">
            <div id="glbCanvasHost" class="glb-canvas-host"></div>
            <div id="glbStatus" class="glb-status">正在提取 3D 实物...</div>
          </div>
          <div class="glb-sidebar">
            <div class="glb-info glb-ctx-box">
              <b>${opts.subtitle || item.title}</b>
              <div class="glb-ctx-body">${opts.storyHtml || `<p>${item.desc}</p>`}</div>
            </div>
            ${actions.length ? `
              <div class="glb-ctx-actions">
                <small>现场交互指令</small>
                <div class="glb-action-list">
                  ${actions.map((a, idx) => `<button type="button" class="${a.cls || ''}" data-act="${idx}">${a.label}</button>`).join('')}
                </div>
              </div>
            ` : ''}
            <div class="glb-lights">
              <small>审视灯光</small>
              <div class="row tight" style="gap:6px;margin-top:6px">
                <button type="button" data-gl="warm">暖台灯</button>
                <button type="button" data-gl="alert">警戒红光</button>
                <button type="button" data-gl="cold">冷档案光</button>
                <button type="button" id="glbReset">复位</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (!dlg.open) dlg.showModal();
    const host = sec.querySelector('#glbCanvasHost');
    const statusEl = sec.querySelector('#glbStatus');
    const viewer = mountViewer(host, statusEl);
    if (viewer) {
      if (opts.lightMode) viewer.setLight(opts.lightMode);
      viewer.loadArtifact(item);
    }

    sec.querySelector('#glbOpenAll').onclick = () => openModal(item.id);
    sec.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = () => {
        const act = actions[Number(btn.dataset.act)];
        if (act && typeof act.onClick === 'function') {
          if (act.keepOpen !== true && dlg.open) dlg.close();
          act.onClick();
        }
      };
    });
    sec.querySelectorAll('[data-gl]').forEach(btn => {
      btn.onclick = () => viewer && viewer.setLight(btn.dataset.gl);
    });
    sec.querySelector('#glbReset').onclick = () => viewer && viewer.resetView();

    dlg.addEventListener('close', destroyViewer, { once: true });
  }

  /**
   * 渲染并维护左右两翼 3D 交互展柜（宽屏桌面端自动贴合左右留白，绝不遮挡正文）
   */
  function ensureDeskWings(onSelect) {
    if (document.getElementById('deskWingLeft')) return;
    const makeWing = (side, label) => {
      const el = document.createElement('aside');
      el.id = side === 'left' ? 'deskWingLeft' : 'deskWingRight';
      el.className = `desk-wing desk-wing-${side}`;
      const list = ARTIFACTS.filter(a => a.wing === side);
      el.innerHTML = `
        <div class="dw-head">${label}</div>
        ${list.map(a => {
          const thumb = thumbCache.get(a.id) || a.render || '';
          return `
            <button type="button" class="desk-wing-item" data-art="${a.id}" title="${a.title}：点击 3D 检视与互动">
              <span class="dw-badge" data-badge="${a.id}" hidden></span>
              <div class="dw-thumb">
                <img src="${thumb}" alt="${a.shortTitle}" class="${thumb ? 'ready' : ''}">
              </div>
              <div class="dw-meta">
                <b>${a.shortTitle}</b>
                <small data-sub="${a.id}">${a.code.split('//')[1]?.trim() || '3D 实物'}</small>
              </div>
            </button>
          `;
        }).join('')}
      `;
      el.querySelectorAll('.desk-wing-item').forEach(btn => {
        btn.onclick = () => onSelect && onSelect(btn.dataset.art);
      });
      document.body.appendChild(el);
    };
    makeWing('left', '案头机要');
    makeWing('right', '军警监听');
    setTimeout(() => renderWingThumbs(), 450);
  }

  function syncDeskWings(statusMap) {
    if (!statusMap) return;
    for (const [id, st] of Object.entries(statusMap)) {
      const card = document.querySelector(`.desk-wing-item[data-art="${id}"]`);
      if (!card) continue;
      card.classList.toggle('is-alert', !!st.alert);
      card.classList.toggle('is-active', !!st.active);
      const badge = card.querySelector(`[data-badge="${id}"]`);
      if (badge) {
        if (st.badge) { badge.textContent = st.badge; badge.hidden = false; }
        else { badge.hidden = true; }
      }
      const sub = card.querySelector(`[data-sub="${id}"]`);
      if (sub && st.sub) sub.textContent = st.sub;
    }
  }

  global.FedGlbViewer = { openModal, openInteractive, ensureDeskWings, syncDeskWings, ARTIFACTS };
})(window);
