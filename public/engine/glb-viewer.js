/**
 * 《联邦真空 197X》Blender PBR .glb 离线 3D 实物检视器
 * 通过本地内嵌 Three.js + GLTFLoader 原汁原味加载 Blender 5.3 建模导出的 .glb 资产，
 * 支持 360° 轨道拖拽、滚轮缩放、冷战工作室环境反射贴图与「实时 3D / Blender 棚拍渲染」双模式切换。
 */
(function (global) {
  'use strict';

  const ARTIFACTS = [
    {
      id: 'red_box',
      title: '最高主席团红匣子',
      code: 'BLENDER-PBR // ARTIFACT-01',
      glb: 'models/red_box.glb',
      render: 'img/ui/render_red_box.png',
      scale: 1.05,
      camPos: [2.4, 1.95, 3.1],
      desc: '防弹暗红烤漆钢制绝密手提匣，配备 8 枚拉丝黄铜护角与三方核验锁芯（主席团 / 总参谋部 / 保卫部），顶盖铸有立体棱脊五角星浮雕。'
    },
    {
      id: 'red_phone',
      title: 'VCh 红色加密直线电话机',
      code: 'BLENDER-PBR // ARTIFACT-02',
      glb: 'models/red_phone.glb',
      render: 'img/ui/render_red_phone.png',
      scale: 1.12,
      camPos: [2.0, 1.85, 3.05],
      desc: '1974 年冷战高干红色直通加密胶木座机，细分曲面流线机身、10 孔拉丝黄铜机械拨号盘、顶部红宝石来电警报灯与高精螺旋弹簧线。'
    },
    {
      id: 'wax_dossier',
      title: '中央绝密火漆卷宗',
      code: 'BLENDER-PBR // ARTIFACT-03',
      glb: 'models/wax_dossier.glb',
      render: 'img/ui/render_wax_dossier.png',
      scale: 1.08,
      camPos: [1.5, 2.65, 2.35],
      desc: '做旧牛皮纸硬壳档案夹，含 6 层错落打字机密文抄件、黄铜书脊装订钉、斜盖绝密红墨印章与雕塑感融蜡五角星火漆封印。'
    }
  ];

  let activeCtx = null;

  /**
   * 构造冷战暖光工作室程序化 HDRI 环境反射（无需外链 HDR 文件即可赋予 Blender 金属/烤漆逼真高光）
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
      hostEl.innerHTML = '<div style="padding:32px;text-align:center;color:#e6c48c">未检测到离线 Three.js / GLTFLoader 模块，请切换至「Blender 棚拍静帧」浏览。</div>';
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

    const amb = new THREE.AmbientLight(0xd9c7aa, 0.55);
    scene.add(amb);
    const key = new THREE.DirectionalLight(0xffe2b5, 2.0);
    key.position.set(3.5, 6.2, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd64532, 0.95);
    rim.position.set(-4.2, 3.0, -3.5);
    scene.add(rim);

    // 暗绿皮革 + 黄铜镶边展台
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
      if (statusEl) statusEl.textContent = '正在加载 Blender PBR 模型：' + item.glb + ' ...';
      loader.load(item.glb, (gltf) => {
        const obj = gltf.scene;
        obj.traverse((n) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
          }
        });
        // 自动居中并把模型底部稳稳落在展台表面 y=0
        const box = new THREE.Box3().setFromObject(obj);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const normScale = (2.15 / maxDim) * (item.scale || 1);
        obj.scale.setScalar(normScale);
        obj.position.set(-center.x * normScale, -box.min.y * normScale + 0.005, -center.z * normScale);
        modelGroup.add(obj);

        targetY = (size.y * normScale) * 0.45;
        yaw = 0.62;
        pitch = item.id === 'wax_dossier' ? 0.78 : 0.48;
        radius = 3.85;
        autoSpin = true;
        if (statusEl) statusEl.textContent = '已加载 Blender 5.3 原生 PBR 模型 · 左键 360° 拖拽 / 滚轮缩放';
      }, undefined, (err) => {
        console.error('[glb-viewer] 模型加载失败:', err);
        if (statusEl) statusEl.textContent = 'GLB 加载失败，请切换至「Blender 棚拍静帧」浏览。';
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
        key.color.setHex(0xffe2b5); key.intensity = 2.0;
        rim.color.setHex(0xd64532); rim.intensity = 0.95;
        amb.color.setHex(0xd9c7aa);
      }
    }

    const clock = new THREE.Clock();
    const ctx = { renderer, raf: 0, onResize, loadArtifact, setLight, resetView: () => { yaw = 0.62; pitch = 0.5; radius = 3.85; autoSpin = true; } };
    activeCtx = ctx;

    function loop() {
      ctx.raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (autoSpin) yaw += dt * 0.34;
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
   * 借用正式版现有 <dialog> 弹出「Blender 3D 中枢实物室」
   */
  function openModal(initialId = 'red_box') {
    const dlg = document.querySelector('dialog');
    const sec = dlg && dlg.querySelector('section');
    if (!dlg || !sec) return;

    let current = ARTIFACTS.find(a => a.id === initialId) || ARTIFACTS[0];
    let viewMode = 'glb'; // 'glb' | 'render'

    sec.innerHTML = `
      <div class="office glb-studio">
        <div class="between" style="margin-bottom:10px">
          <div>
            <small class="meta">BLENDER 5.3 PBR ARCHIVE // 中枢绝密器物室</small>
            <h2 style="margin:2px 0 0">3D 实物检视（Blender 建模）</h2>
          </div>
          <div class="tight row" style="gap:6px">
            <button type="button" id="glbMode3d" class="red">实时 3D (.glb)</button>
            <button type="button" id="glbModeImg">Blender 棚拍静帧</button>
          </div>
        </div>
        <div class="glb-layout">
          <div class="glb-stage">
            <div id="glbCanvasHost" class="glb-canvas-host"></div>
            <img id="glbRenderImg" class="glb-render-img" src="${current.render}" alt="${current.title}" hidden>
            <div id="glbStatus" class="glb-status">正在初始化 Blender PBR 展台...</div>
          </div>
          <div class="glb-sidebar">
            <div class="glb-tabs" id="glbTabs">
              ${ARTIFACTS.map(a => `
                <button type="button" class="glb-tab ${a.id === current.id ? 'active' : ''}" data-art="${a.id}">
                  <img src="${a.render}" alt="${a.title}">
                  <div><b>${a.title}</b><small>${a.code}</small></div>
                </button>
              `).join('')}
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

    const viewer = mountViewer(host, statusEl);
    if (viewer) viewer.loadArtifact(current);

    const syncMode = () => {
      const is3d = viewMode === 'glb';
      host.hidden = !is3d;
      imgEl.hidden = is3d;
      sec.querySelector('#glbMode3d').classList.toggle('red', is3d);
      sec.querySelector('#glbModeImg').classList.toggle('red', !is3d);
      if (is3d && viewer) setTimeout(() => viewer.onResize(), 30);
      if (!is3d) statusEl.textContent = 'Blender 5.3 离线棚拍静帧：' + current.render;
    };

    sec.querySelector('#glbMode3d').onclick = () => { viewMode = 'glb'; syncMode(); };
    sec.querySelector('#glbModeImg').onclick = () => { viewMode = 'render'; syncMode(); };
    sec.querySelectorAll('[data-art]').forEach(btn => {
      btn.onclick = () => {
        current = ARTIFACTS.find(a => a.id === btn.dataset.art) || ARTIFACTS[0];
        sec.querySelectorAll('[data-art]').forEach(b => b.classList.toggle('active', b === btn));
        sec.querySelector('#glbArtTitle').textContent = current.title;
        sec.querySelector('#glbArtDesc').textContent = current.desc;
        imgEl.src = current.render;
        imgEl.alt = current.title;
        if (viewer) viewer.loadArtifact(current);
        if (viewMode === 'render') statusEl.textContent = 'Blender 5.3 离线棚拍静帧：' + current.render;
      };
    });
    sec.querySelectorAll('[data-gl]').forEach(btn => {
      btn.onclick = () => viewer && viewer.setLight(btn.dataset.gl);
    });
    sec.querySelector('#glbReset').onclick = () => viewer && viewer.resetView();

    dlg.addEventListener('close', destroyViewer, { once: true });
  }

  global.FedGlbViewer = { openModal, ARTIFACTS };
})(window);
