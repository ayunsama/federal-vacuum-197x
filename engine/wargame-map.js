/**
 * 首都特区 1:25000 平面 2D 军事推演沙盘渲染器
 * 纯矢量代码绘制华盛顿特区地形等高线、波托马克河/阿纳科斯蒂亚河水域、
 * 朗方放射状干道与街区网格、北方进京铁路、五大战区控制着色、建筑平面图与冷战军事兵牌。
 */
(function (root) {
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

  // 1000x620 精密 2D 战术坐标布局（贴合华盛顿特区实际方位关系）
  const NODE_GEO = {
    '灰楼': {
      x: 245, y: 195, code: 'SEC-01', sectorName: '西北内务戒严区', unitTag: '内务警备旅',
      poly: '54,48 410,48 422,265 268,295 162,285 78,242 54,160',
      counterPos: [148, 165],
      icon: 'gray_house'
    },
    '联邦大厦': {
      x: 515, y: 245, code: 'SEC-02', sectorName: '中枢行政核心区', unitTag: '中枢卫戍团',
      poly: '410,48 672,48 665,332 455,355 422,265',
      counterPos: [442, 172],
      icon: 'federal_hall'
    },
    '广播塔': {
      x: 805, y: 185, code: 'SEC-03', sectorName: '东北高地电台区', unitTag: '电台防卫营',
      poly: '672,48 946,48 946,356 765,378 665,332',
      counterPos: [892, 138],
      icon: 'broadcast_tower'
    },
    '电话总局': {
      x: 340, y: 365, code: 'SEC-04', sectorName: '西南机要通讯区', unitTag: '通信守备营',
      poly: '162,285 268,295 422,265 455,355 462,462 292,475 186,408',
      counterPos: [232, 392],
      icon: 'telecom'
    },
    '三号桥': {
      x: 615, y: 455, code: 'SEC-05', sectorName: '波托马克桥头堡', unitTag: '桥防装甲连',
      poly: '455,355 665,332 765,378 785,558 430,558 462,462',
      counterPos: [715, 488],
      icon: 'bridge3'
    }
  }

  // 战略补给与机动走廊（含弯曲贝塞尔控制点，贴合真实道路与跨河走向）
  const ROUTES = [
    { a: '灰楼', b: '联邦大厦', ctrl: [380, 192], kind: 'avenue', label: '宾夕法尼亚大道' },
    { a: '联邦大厦', b: '广播塔', ctrl: [665, 195], kind: 'avenue', label: '东北军用干线' },
    { a: '灰楼', b: '电话总局', ctrl: [255, 295], kind: 'road', label: '内务专线走廊' },
    { a: '电话总局', b: '联邦大厦', ctrl: [435, 315], kind: 'avenue', label: '宪法大道' },
    { a: '联邦大厦', b: '三号桥', ctrl: [580, 355], kind: 'rail', label: '南下公铁干道' },
    { a: '广播塔', b: '三号桥', ctrl: [735, 340], kind: 'road', label: '东岸环城路' },
    { a: '电话总局', b: '三号桥', ctrl: [480, 425], kind: 'road', label: '滨河防线公路' }
  ]

  // 2D 城市街区矩阵（围绕中心大道排布的真实建筑街区多边形）
  const CITY_BLOCKS = [
    // 西北灰楼片区街区
    [130, 92, 52, 26], [192, 92, 58, 26], [262, 92, 54, 26], [326, 92, 48, 26],
    [126, 130, 44, 30], [295, 130, 48, 28], [352, 130, 40, 28],
    [118, 226, 48, 24], [178, 232, 56, 24], [298, 224, 52, 24], [360, 222, 42, 24],
    // 中枢联邦大厦与红星大道两侧部委大楼
    [438, 102, 56, 28], [506, 102, 62, 28], [580, 102, 54, 28],
    [442, 146, 48, 30], [582, 146, 52, 30],
    [446, 296, 54, 24], [520, 304, 62, 22], [592, 294, 48, 26],
    // 东北高地电台区街区与货场
    [688, 96, 48, 26], [748, 96, 52, 26], [858, 96, 46, 26],
    [694, 142, 46, 28], [860, 144, 48, 28],
    [696, 238, 52, 24], [762, 244, 46, 24], [856, 290, 50, 22],
    // 西南机要通讯区街区
    [224, 304, 46, 24], [282, 306, 44, 24], [386, 314, 44, 22],
    [264, 396, 44, 22], [384, 396, 50, 22],
    // 南岸阿灵顿/五角区防务建筑群
    [156, 492, 52, 26], [224, 504, 58, 24], [312, 514, 54, 24],
    [515, 516, 48, 24], [692, 518, 54, 24], [795, 496, 48, 26]
  ]

  // 2D 建筑平面顶视图图标（冷战石板与哑光黄铜军图配色）
  function renderBuildingPlan(type, x, y, mine) {
    const stroke = mine ? '#b4d6c4' : '#e6d3ad'
    const fill = mine ? '#254236' : '#232b30'
    if (type === 'gray_house') {
      // 灰楼：封闭回字形保卫部大楼平面图
      return `<g transform="translate(${x},${y})">
        <rect x="-20" y="-15" width="40" height="30" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <rect x="-10" y="-7" width="20" height="14" fill="#12181c" stroke="${stroke}" stroke-width="1.1"/>
        <line x1="-20" y1="0" x2="-10" y2="0" stroke="${stroke}" stroke-width="1.1"/>
        <line x1="10" y1="0" x2="20" y2="0" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="0" cy="0" r="2.5" fill="#c75243"/>
      </g>`
    }
    if (type === 'federal_hall') {
      // 联邦大厦：国会式中央圆顶 + 对称东西翼楼 + 五角红星
      return `<g transform="translate(${x},${y})">
        <path d="M-26,-11 L-12,-11 L-12,-16 L12,-16 L12,-11 L26,-11 L26,11 L12,11 L12,16 L-12,16 L-12,11 L-26,11 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <circle cx="0" cy="0" r="9.5" fill="#141b20" stroke="${stroke}" stroke-width="1.3"/>
        <polygon points="0,-6 1.8,-1.8 6.2,-1.8 2.6,0.9 4,5.4 0,2.7 -4,5.4 -2.6,0.9 -6.2,-1.8 -1.8,-1.8" fill="${mine ? '#8ec4a8' : '#b8483b'}"/>
      </g>`
    }
    if (type === 'broadcast_tower') {
      // 广播塔：高地发射塔基座 + 同心无线电波
      return `<g transform="translate(${x},${y})">
        <circle cx="0" cy="0" r="24" fill="none" stroke="${stroke}" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.45"/>
        <circle cx="0" cy="0" r="16" fill="none" stroke="${stroke}" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.7"/>
        <polygon points="0,-16 12,12 -12,12" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="-7" y1="2" x2="7" y2="2" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="0" cy="-16" r="3" fill="${mine ? '#9cccb2' : '#d6b170'}"/>
      </g>`
    }
    if (type === 'telecom') {
      // 电话总局：U型机要大楼 + 红色交叉通讯线
      return `<g transform="translate(${x},${y})">
        <path d="M-19,-14 H19 V14 H10 V-4 H-10 V14 H-19 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
        <line x1="-12" y1="-9" x2="12" y2="-9" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="0" cy="6" r="5" fill="#131a1f" stroke="#c75243" stroke-width="1.2"/>
        <path d="M-3,6 H3 M0,3 V9" stroke="#c75243" stroke-width="1.2"/>
      </g>`
    }
    // 三号桥：跨河双幅桥面 + 桥头堡
    return `<g transform="translate(${x},${y})">
      <rect x="-24" y="-9" width="48" height="18" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
      <line x1="-24" y1="0" x2="24" y2="0" stroke="${stroke}" stroke-width="1.1" stroke-dasharray="4 3"/>
      <rect x="-28" y="-12" width="7" height="24" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
      <rect x="21" y="-12" width="7" height="24" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
      <line x1="-10" y1="-9" x2="-10" y2="9" stroke="${stroke}" stroke-width="1.1"/>
      <line x1="10" y1="-9" x2="10" y2="9" stroke="${stroke}" stroke-width="1.1"/>
    </g>`
  }

  // NATO / 苏式冷战军事兵牌（含标准兵种符号、兵力条、断补标志）
  const isMineOwner = owner => owner === '进攻部队' || owner === '白鹰乔装行动队'

  function renderMilitaryCounter(node, geo) {
    const [cx, cy] = geo.counterPos
    const mine = isMineOwner(node.owner)
    const isWhiteEagleMine = node.owner === '白鹰乔装行动队'
    const isWhiteEagleEnemy = String(node.owner || '').includes('白鹰乔装行动队') && !isWhiteEagleMine
    const bg = isWhiteEagleMine ? '#1c2b35' : mine ? '#1b2d27' : node.engaged ? '#2d1c1b' : '#20262b'
    const bd = isWhiteEagleMine ? '#86bfe3' : mine ? '#7fb398' : node.engaged ? '#c96254' : '#b89a67'
    const str = mine ? node.atkStrength : node.defStrength
    const mor = mine ? node.atkMorale : node.defMorale
    const unitLabel = isWhiteEagleMine ? '白鹰行动队' : isWhiteEagleEnemy ? '白鹰干涉队' : (mine ? '近卫突击部' : geo.unitTag)
    const unitSymbol = node.name === '三号桥'
      ? `<rect x="-11" y="-5" width="22" height="10" rx="5" fill="none" stroke="${bd}" stroke-width="1.3"/>`
      : node.name === '电话总局' || node.name === '广播塔'
        ? `<polyline points="-12,-6 2,1 -2,-1 12,6" fill="none" stroke="${bd}" stroke-width="1.3"/>`
        : `<line x1="-13" y1="-7" x2="13" y2="7" stroke="${bd}" stroke-width="1.2"/><line x1="13" y1="-7" x2="-13" y2="7" stroke="${bd}" stroke-width="1.2"/>`

    return `<g class="war-counter" data-node="${esc(node.name)}" transform="translate(${cx},${cy})">
      <line x1="0" y1="0" x2="${geo.x - cx}" y2="${geo.y - cy}" stroke="${bd}" stroke-width="1" stroke-dasharray="2 2" opacity="0.5"/>
      <rect x="-38" y="-23" width="76" height="46" rx="2" fill="${bg}" stroke="${bd}" stroke-width="1.4" filter="url(#counterShadow)"/>
      <rect x="-30" y="-17" width="44" height="16" fill="#11171b" stroke="${bd}" stroke-width="0.9"/>
      <g transform="translate(-8,-9)">${unitSymbol}</g>
      <text x="25" y="-6" text-anchor="middle" fill="${bd}" font-size="7.5" font-weight="700">士${mor}</text>
      <text x="0" y="9" text-anchor="middle" fill="#ece4d4" font-size="8.5" font-weight="700">${esc(unitLabel)}</text>
      <rect x="-30" y="13" width="60" height="4" fill="#0d1216"/>
      <rect x="-30" y="13" width="${Math.round(Math.max(0, Math.min(100, str)) * 0.6)}" height="4" fill="${mine ? '#6ea68a' : str < 50 ? '#c45648' : '#bfa069'}"/>
      ${node.defSupplyCut && !mine ? `<g transform="translate(34,-21)"><circle r="8" fill="#a83b2f" stroke="#f0d9c8" stroke-width="1.1"/><text y="3" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">断</text></g>` : ''}
    </g>`
  }

  // 计算指向当前选中节点的动态军事突击/包抄/策反箭头
  function renderTacticalArrow(nodes, selectedName, previewMethod = '强攻') {
    const targetGeo = NODE_GEO[selectedName]
    if (!targetGeo) return ''
    const targetNode = nodes.find(n => n.name === selectedName)
    if (!targetNode) return ''

    const owned = nodes.filter(n => isMineOwner(n.owner) && n.name !== selectedName)
    let sx = 515, sy = 62, fromLabel = '北郊集结区'
    if (owned.length) {
      owned.sort((a, b) => {
        const ga = NODE_GEO[a.name], gb = NODE_GEO[b.name]
        const da = Math.hypot(ga.x - targetGeo.x, ga.y - targetGeo.y)
        const db = Math.hypot(gb.x - targetGeo.x, gb.y - targetGeo.y)
        return da - db
      })
      const best = NODE_GEO[owned[0].name]
      sx = best.x; sy = best.y; fromLabel = owned[0].name
    }
    const tx = targetGeo.x, ty = targetGeo.y
    const dx = tx - sx, dy = ty - sy, len = Math.max(1, Math.hypot(dx, dy))
    const ux = dx / len, uy = dy / len
    const startX = sx + ux * 30, startY = sy + uy * 30
    const endX = tx - ux * 36, endY = ty - uy * 36
    const nx = -uy, ny = ux
    const bend = previewMethod === '断补' ? 58 : previewMethod === '策反' ? -52 : 24
    const cx = (startX + endX) / 2 + nx * bend
    const cy = (startY + endY) / 2 + ny * bend

    const color = previewMethod === '断补' ? '#d4ad69' : previewMethod === '策反' ? '#86a9bf' : '#c95446'
    const marker = previewMethod === '断补' ? 'url(#arrowAmber)' : previewMethod === '策反' ? 'url(#arrowSteel)' : 'url(#arrowRed)'
    const tag = previewMethod === '断补' ? `断补包抄 · ${fromLabel}→` : previewMethod === '策反' ? `地下渗透 · 策反` : `主攻突击 · ${fromLabel}→`

    return `<g class="tac-arrow-group" pointer-events="none">
      <path d="M ${startX.toFixed(1)},${startY.toFixed(1)} Q ${cx.toFixed(1)},${cy.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}"
        fill="none" stroke="${color}" stroke-width="5" stroke-opacity="0.18" stroke-linecap="round"/>
      <path class="tac-arrow-flow" d="M ${startX.toFixed(1)},${startY.toFixed(1)} Q ${cx.toFixed(1)},${cy.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}"
        fill="none" stroke="${color}" stroke-width="2.6" stroke-dasharray="10 6" marker-end="${marker}"/>
      <g transform="translate(${((startX + endX) / 2 + nx * (bend * 0.62)).toFixed(1)},${((startY + endY) / 2 + ny * (bend * 0.62)).toFixed(1)})">
        <rect x="-56" y="-11" width="112" height="20" rx="2" fill="#10171be8" stroke="${color}" stroke-width="1"/>
        <text y="3" text-anchor="middle" fill="${color}" font-size="9.5" font-weight="700">${esc(tag)}</text>
      </g>
    </g>`
  }

  /**
   * 渲染完整 2D 华盛顿首都 1:25000 军事地形沙盘 SVG 字符串（冷战石板档案风）
   */
  function buildCapitalSvg(nodes, selectedName, previewMethod = '强攻', layers = {}) {
    const showSectors = layers.sectors !== false
    const showUrban = layers.urban !== false
    const showTopo = layers.topo !== false
    const showRoutes = layers.routes !== false
    const nodeMap = Object.fromEntries(nodes.map(n => [n.name, n]))
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
    const rows = ['01', '02', '03', '04', '05']

    return `<svg id="capitalWarSvg" viewBox="0 0 1000 620" role="img" aria-label="华盛顿首都特区 1:25000 平面 2D 作战沙盘">
      <defs>
        <radialGradient id="mapBgGrad" cx="50%" cy="42%" r="68%">
          <stop offset="0%" stop-color="#1b2328"/>
          <stop offset="100%" stop-color="#11171b"/>
        </radialGradient>
        <linearGradient id="riverGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#182a34"/>
          <stop offset="55%" stop-color="#13222b"/>
          <stop offset="100%" stop-color="#0e1a21"/>
        </linearGradient>
        <pattern id="milGrid" width="112" height="108" patternUnits="userSpaceOnUse" x="54" y="48">
          <path d="M112 0H0V108" fill="none" stroke="#d4b27418" stroke-width="1"/>
          <path d="M28 0V108 M56 0V108 M84 0V108 M0 27H112 M0 54H112 M0 81H112" fill="none" stroke="#ffffff08" stroke-width="0.6"/>
        </pattern>
        <pattern id="combatHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#c9544638" stroke-width="2.5"/>
        </pattern>
        <pattern id="ownedHatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="14" stroke="#6ea68a24" stroke-width="2.2"/>
        </pattern>
        <filter id="counterShadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity="0.6"/>
        </filter>
        <marker id="arrowRed" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#c95446"/>
        </marker>
        <marker id="arrowAmber" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#d4ad69"/>
        </marker>
        <marker id="arrowSteel" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#86a9bf"/>
        </marker>
        <clipPath id="mapFrameClip">
          <rect x="54" y="48" width="892" height="510" rx="2"/>
        </clipPath>
      </defs>

      <!-- 图幅外框与军事坐标标尺 -->
      <rect width="1000" height="620" fill="#0d1215"/>
      <rect x="54" y="48" width="892" height="510" fill="url(#mapBgGrad)" stroke="#9a855d88" stroke-width="1.5"/>
      ${cols.map((c, idx) => `<text x="${110 + idx * 112}" y="38" text-anchor="middle" fill="#a89879" font-size="11" font-family="Consolas,monospace">${c}</text>
        <text x="${110 + idx * 112}" y="574" text-anchor="middle" fill="#a89879" font-size="11" font-family="Consolas,monospace">${c}</text>`).join('')}
      ${rows.map((r, idx) => `<text x="38" y="${106 + idx * 102}" text-anchor="middle" fill="#a89879" font-size="11" font-family="Consolas,monospace">${r}</text>
        <text x="964" y="${106 + idx * 102}" text-anchor="middle" fill="#a89879" font-size="11" font-family="Consolas,monospace">${r}</text>`).join('')}

      <!-- 主裁剪地图内容 -->
      <g clip-path="url(#mapFrameClip)">
        <rect x="54" y="48" width="892" height="510" fill="url(#milGrid)"/>

        <!-- 1. 地形等高线与公园绿带 -->
        ${showTopo ? `<g class="layer-topo" opacity="0.9">
          <path d="M 74,76 Q 170,58 250,96 T 275,188 Q 190,224 106,192 Z" fill="#222a2e44" stroke="#8a7a5c44" stroke-width="1"/>
          <path d="M 102,94 Q 170,82 222,110 T 236,166 Q 178,190 122,168 Z" fill="#27303544" stroke="#9e8c6a4d" stroke-width="1"/>
          <text x="115" y="114" fill="#9c9382" font-size="9">▲ 78m 岩溪高地</text>
          <path d="M 702,82 Q 815,56 916,118 T 908,248 Q 812,282 718,228 Z" fill="#222a2e4a" stroke="#8a7a5c4a" stroke-width="1"/>
          <path d="M 738,110 Q 812,92 882,138 T 872,216 Q 812,238 748,202 Z" fill="#2831364a" stroke="#9e8c6a55" stroke-width="1"/>
          <text x="862" y="118" fill="#a89f8d" font-size="9">▲ 94m 东北台地</text>
          <path d="M 86,472 Q 210,458 310,502 L 340,558 L 62,558 Z" fill="#20282c44" stroke="#8a7a5c40" stroke-width="1"/>
          <text x="112" y="544" fill="#918a7b" font-size="9">▲ 66m 阿灵顿南岸高地</text>
          <polygon points="278,246 588,246 588,274 278,274" fill="#25363055" stroke="#6c8c7d44" stroke-width="1"/>
          <text x="415" y="264" text-anchor="middle" fill="#9bb2a7" font-size="9.5" letter-spacing="3">红星林荫大道 · 中枢广场轴线</text>
        </g>` : ''}

        <!-- 2. 五大战区动态控制着色层 -->
        ${showSectors ? `<g class="layer-sectors">
          ${nodes.map(n => {
            const geo = NODE_GEO[n.name]
            if (!geo) return ''
            const mine = isMineOwner(n.owner)
            const isSel = n.name === selectedName
            const fill = mine ? '#497d642e' : n.engaged ? '#ad443728' : '#8f754d16'
            const stroke = isSel ? '#ebd7aecc' : mine ? '#76ab9080' : n.engaged ? '#c95c4e99' : '#9c86614d'
            return `<g class="war-sector" data-node="${esc(n.name)}">
              <polygon points="${geo.poly}" fill="${fill}" stroke="${stroke}" stroke-width="${isSel ? 2 : 1.1}" stroke-dasharray="${isSel ? '' : '6 4'}"/>
              ${mine ? `<polygon points="${geo.poly}" fill="url(#ownedHatch)" pointer-events="none"/>` : n.engaged ? `<polygon points="${geo.poly}" fill="url(#combatHatch)" pointer-events="none"/>` : ''}
            </g>`
          }).join('')}
        </g>` : ''}

        <!-- 3. 华盛顿双河水系（波托马克河 + 潮汐湖 + 阿纳科斯蒂亚河） -->
        <g class="layer-water">
          <path d="M 48,258 C 122,288 188,358 242,418 C 308,488 386,472 470,458 C 548,445 618,452 676,492 C 724,524 736,552 746,574 L 664,574 C 654,536 626,506 564,498 C 482,488 398,518 308,504 C 218,490 152,418 106,368 C 82,342 64,318 48,308 Z"
            fill="url(#riverGrad)" stroke="#5c798766" stroke-width="1.5"/>
          <path d="M 358,432 Q 392,398 432,424 Q 440,452 406,464 Q 368,468 358,432 Z"
            fill="#13222b" stroke="#5c798755" stroke-width="1.1"/>
          <path d="M 956,348 C 896,386 832,418 776,464 C 734,498 708,528 692,568 L 656,558 C 678,510 716,468 766,430 C 826,384 888,352 956,312 Z"
            fill="url(#riverGrad)" stroke="#5c79875e" stroke-width="1.3"/>
          <path d="M 62,286 C 148,328 214,424 316,478 C 414,496 518,466 618,478 C 676,494 698,526 708,560"
            fill="none" stroke="#85a6b528" stroke-width="1.1" stroke-dasharray="10 8"/>
          <text x="172" y="426" transform="rotate(38 172 426)" fill="#7d9aa8" font-size="10.5" letter-spacing="3" opacity="0.85">POTOMAC RIVER · 波托马克河</text>
          <text x="845" y="424" transform="rotate(-33 845 424)" fill="#7d9aa8" font-size="9.5" letter-spacing="2" opacity="0.8">阿纳科斯蒂亚河</text>
          <text x="396" y="446" text-anchor="middle" fill="#88a5b3" font-size="8.5" opacity="0.78">潮汐湖</text>
        </g>

        <!-- 4. 城市街区平面建筑群、放射状干道与北方进京铁路 -->
        ${showUrban ? `<g class="layer-urban">
          ${CITY_BLOCKS.map(([bx, by, bw, bh]) => `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="1.5" fill="#1e272c" stroke="#55666e48" stroke-width="0.9"/>`).join('')}
          <g stroke="#78878f3d" stroke-width="1.9" fill="none">
            <line x1="82" y1="195" x2="915" y2="195"/>
            <line x1="108" y1="245" x2="896" y2="245"/>
            <line x1="158" y1="365" x2="825" y2="365"/>
            <line x1="245" y1="62" x2="245" y2="412"/>
            <line x1="515" y1="62" x2="515" y2="452"/>
            <line x1="755" y1="62" x2="755" y2="438"/>
            <line x1="120" y1="88" x2="665" y2="388" stroke-width="2.2" stroke="#96896f4d"/>
            <line x1="230" y1="380" x2="875" y2="92" stroke-width="2" stroke="#96896f44"/>
            <line x1="340" y1="82" x2="652" y2="490" stroke-width="1.6" stroke="#858f9438"/>
          </g>
          ${[[245, 245], [380, 195], [645, 245], [515, 365]].map(([rx, ry]) => `<circle cx="${rx}" cy="${ry}" r="7" fill="#161e22" stroke="#96896f58" stroke-width="1.4"/>`).join('')}
          <path d="M 885,48 Q 768,125 658,188 T 572,332 Q 594,398 615,455 T 648,558"
            fill="none" stroke="#bda27077" stroke-width="3"/>
          <path d="M 885,48 Q 768,125 658,188 T 572,332 Q 594,398 615,455 T 648,558"
            fill="none" stroke="#11171b" stroke-width="1.9" stroke-dasharray="3 5"/>
          <text x="722" y="132" transform="rotate(-29 722 132)" fill="#cbb384" font-size="9" font-weight="700">══ 五大湖/北方进京铁路干线 ══</text>
          <line x1="126" y1="312" x2="156" y2="340" stroke="#93a5ad" stroke-width="3.8"/>
          <line x1="258" y1="444" x2="292" y2="482" stroke="#93a5ad" stroke-width="3.8"/>
          <line x1="744" y1="436" x2="774" y2="466" stroke="#93a5ad" stroke-width="3.8"/>
          <g transform="translate(515,66)">
            <rect x="-52" y="-11" width="104" height="20" rx="2" fill="#182226" stroke="#a8906477" stroke-width="1"/>
            <text y="3" text-anchor="middle" fill="#dfd0b2" font-size="9.5" font-weight="700">▼ 北郊集结区</text>
          </g>
        </g>` : ''}

        <!-- 5. 节点间战略补给与机动走廊 -->
        ${showRoutes ? `<g class="layer-routes">
          ${ROUTES.map(r => {
            const ga = NODE_GEO[r.a], gb = NODE_GEO[r.b]
            const na = nodeMap[r.a], nb = nodeMap[r.b]
            if (!ga || !gb) return ''
            const bothMine = isMineOwner(na?.owner) && isMineOwner(nb?.owner)
            const hot = na?.engaged || nb?.engaged || r.a === selectedName || r.b === selectedName
            const cut = (na?.defSupplyCut || nb?.defSupplyCut) && !bothMine
            const color = bothMine ? '#79ad92' : cut ? '#c45243' : hot ? '#cfb076' : '#78898f55'
            return `<path d="M ${ga.x},${ga.y} Q ${r.ctrl[0]},${r.ctrl[1]} ${gb.x},${gb.y}"
              fill="none" stroke="${color}" stroke-width="${bothMine ? 2.4 : hot ? 1.9 : 1.3}"
              stroke-dasharray="${bothMine ? '' : cut ? '3 6' : '7 5'}" opacity="${hot || bothMine ? 0.9 : 0.6}"/>`
          }).join('')}
        </g>` : ''}

        <!-- 6. 五大核心战略节点（建筑平面图 + 防区铭牌 + 冷战军事兵牌） -->
        <g class="layer-nodes">
          ${nodes.map(n => {
            const geo = NODE_GEO[n.name]
            if (!geo) return ''
            const mine = isMineOwner(n.owner)
            const rebel = !mine && n.owner && n.owner !== '守备部队' && n.owner !== '中立'
            const isSel = n.name === selectedName
            const ringColor = isSel ? '#f4e6c8' : n.owner === '白鹰乔装行动队' ? '#86bfe3' : mine ? '#7db397' : rebel ? '#e05646' : n.engaged ? '#c95c4d' : '#bda06b'
            const statusTxt = n.owner === '白鹰乔装行动队' ? '★ 白鹰接管' : mine ? '★ 我方控制' : (rebel ? `${n.owner} ${n.defStrength}%` : `守军 ${n.defStrength}%`)
            return `<g class="war-node ${isSel ? 'selected' : ''}" data-node="${esc(n.name)}">
              ${n.engaged || isSel ? `<circle class="war-pulse" cx="${geo.x}" cy="${geo.y}" r="34" fill="none" stroke="${ringColor}" stroke-width="1.6"/>` : ''}
              <circle class="war-ring" cx="${geo.x}" cy="${geo.y}" r="30" fill="${mine ? '#1c332b' : n.engaged ? '#381e1c' : '#192227'}" fill-opacity="0.94" stroke="${ringColor}" stroke-width="${isSel ? 2.6 : 1.8}"/>
              ${renderBuildingPlan(geo.icon, geo.x, geo.y, mine)}
              <g transform="translate(${geo.x},${geo.y + 44})">
                <rect x="-56" y="-12" width="112" height="29" rx="2" fill="#10171be8" stroke="${ringColor}" stroke-width="${isSel ? 1.4 : 0.9}"/>
                <text y="0" text-anchor="middle" fill="#efe6d6" font-size="11" font-weight="700">${esc(n.name)} <tspan fill="#b3a68e" font-size="9">防${n.def}+${n.terrain}</tspan></text>
                <text y="12" text-anchor="middle" fill="${mine ? '#91c9ac' : n.defSupplyCut ? '#e07a6d' : '#d6bc8b'}" font-size="9.5" font-weight="700">${esc(statusTxt)}${n.defSupplyCut && !mine ? ' · 断补' : ''}</text>
              </g>
              <text x="${geo.x}" y="${geo.y - 36}" text-anchor="middle" fill="#a69c8a" font-size="8.5" font-family="Consolas,monospace">${geo.code} · ${esc(geo.sectorName)}</text>
            </g>
            ${renderMilitaryCounter(n, geo)}`
          }).join('')}
        </g>

        <!-- 6.5 顶层动态战术突击/包抄/策反箭头（不被兵牌遮挡） -->
        ${showRoutes ? renderTacticalArrow(nodes, selectedName, previewMethod) : ''}

        <!-- 7. 图幅角落军事装饰：指北针、比例尺、参谋部绝密印章 -->
        <g transform="translate(96,92)" pointer-events="none">
          <circle r="22" fill="#10171bd8" stroke="#9a855d77" stroke-width="1.1"/>
          <polygon points="0,-17 5,3 0,-2 -5,3" fill="#b84a3d"/>
          <polygon points="0,17 5,-3 0,2 -5,-3" fill="#8b9aa3"/>
          <text y="-25" text-anchor="middle" fill="#dfd2ba" font-size="10" font-weight="700">N</text>
        </g>
        <g transform="translate(80,536)" pointer-events="none">
          <rect x="-10" y="-16" width="154" height="26" rx="2" fill="#10171bd9" stroke="#9a855d55" stroke-width="1"/>
          <rect x="0" y="-5" width="32" height="5" fill="#d8ccb4"/>
          <rect x="32" y="-5" width="32" height="5" fill="#1b2429" stroke="#d8ccb4" stroke-width="0.8"/>
          <rect x="64" y="-5" width="32" height="5" fill="#d8ccb4"/>
          <text x="0" y="7" fill="#a89e8c" font-size="8.5" font-family="Consolas,monospace">0</text>
          <text x="32" y="7" text-anchor="middle" fill="#a89e8c" font-size="8.5" font-family="Consolas,monospace">1</text>
          <text x="96" y="7" text-anchor="middle" fill="#a89e8c" font-size="8.5" font-family="Consolas,monospace">3 KM</text>
          <text x="138" y="3" text-anchor="end" fill="#d4b274" font-size="8.5" font-family="Consolas,monospace">1:25000</text>
        </g>
        <g transform="translate(848,530)" pointer-events="none">
          <rect x="-82" y="-20" width="164" height="34" rx="2" fill="#231515d9" stroke="#b84a3d" stroke-width="1.3"/>
          <text y="-5" text-anchor="middle" fill="#e29488" font-size="9.5" font-weight="700" letter-spacing="2">绝密 · 首都战区沙盘</text>
          <text y="8" text-anchor="middle" fill="#bfb4a2" font-size="8" font-family="Consolas,monospace">WASHINGTON DC / 1974</text>
        </g>
      </g>
    </svg>`
  }

  root.FedWargameMap = { NODE_GEO, buildCapitalSvg }
})(typeof globalThis !== 'undefined' ? globalThis : window)
