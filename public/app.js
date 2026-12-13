const $=q=>document.querySelector(q),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),val=id=>$('#'+id)?.value
const img=(id,cl='portrait')=>`<img class="${cl}" src="img/${esc(id)}.png" alt="">`
const sel=(id,a,v)=>`<select id="${id}">${a.map(x=>{let [k,n]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`}).join('')}</select>`
const field=(name,t)=>`<label>${name}${t}</label>`,info=(title,t)=>`<details><summary>${esc(title)}</summary>${t}</details>`
let data,g,slot=1,index=0,busy=false,currentLogIndex=0,directorOpen=false
let useStaticHost=location.protocol==='file:'||location.hostname.endsWith('.github.io')||location.hostname.endsWith('.pages.dev')||location.hostname.endsWith('.vercel.app')
const modes=[['demo','本地演示 · 无模型'],['single','单模型 · 规则政敌'],['multi','多代理 · 独立政敌']]

/**
 * 统一后端 API 请求封装（自动兼容本机 Node 服务与 GitHub Pages 纯静态网页直链引擎）
 */
async function api(op,args={}){
 if(!useStaticHost){
  try{
   const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,slot,...args})})
   const ct=r.headers.get('content-type')||''
   if(r.status===404||r.status===405||!ct.includes('application/json')){
    useStaticHost=true
   }else{
    const a=await r.json()
    if(!r.ok)throw Error(a.error);return a
   }
  }catch(e){
   if(op==='init'&&window.FedWebHost&&!(e instanceof SyntaxError)&&/Failed to fetch|NetworkError|JSON/i.test(e.message)){
    useStaticHost=true
   }else if(!useStaticHost){
    throw e
   }
  }
 }
 return window.FedWebHost.api(op,{slot,...args})
}
async function task(fn){
 if(busy)return;busy=true;document.body.classList.add('busy');$('#notice').hidden=false;$('#notice').textContent='正在处理 · 请稍候'
 try{await fn()}catch(e){alert(e.message)}finally{busy=false;document.body.classList.remove('busy');$('#notice').hidden=true}
}
function modal(html){$('dialog section').innerHTML=html;$('dialog').showModal()}
$('dialog').onclose=()=>{if(!$('dialog').open)$('dialog section').replaceChildren()}
$('#close').onclick=()=>$('dialog').close()

/**
 * 沉浸式转场与盖章提示（进入会议厅 / 电报地图 / 公开卷宗盖章 / 危机警报）
 */
function flashTransition(title,sub='',tone='gold'){
 let el=$('#transitionBanner')
 if(!el){el=document.createElement('div');el.id='transitionBanner';document.body.appendChild(el)}
 el.className='show '+tone
 el.innerHTML=`<div class="tb-inner"><b>${esc(title)}</b>${sub?'<small>'+esc(sub)+'</small>':''}</div>`
 clearTimeout(el._timer)
 el._timer=setTimeout(()=>el.classList.remove('show'),1850)
}

/**
 * 状态变化动画提示队列（展示 35 → 52 与原因）
 */
function showDeltaToasts(deltas){
 if(!Array.isArray(deltas)||!deltas.length)return
 let box=$('#deltaStack')
 if(!box){box=document.createElement('div');box.id='deltaStack';document.body.appendChild(box)}
 box.replaceChildren()
 deltas.slice(0,5).forEach((d,idx)=>{
  const positive=d.label==='紧张度'?d.delta<0:d.delta>0
  const item=document.createElement('div')
  item.className='delta-toast '+(positive?'good':'bad')
  item.style.animationDelay=(idx*90)+'ms'
  item.innerHTML=`<div class="dt-head"><b>${esc(d.label)}</b><span>${esc(d.from)} → <strong>${esc(d.to)}</strong> (${d.delta>0?'+':''}${esc(d.delta)})</span></div><small>原因：${esc(d.reason)}</small>`
  item.onclick=()=>item.remove()
  box.appendChild(item)
  setTimeout(()=>{item.classList.add('fade');setTimeout(()=>item.remove(),320)},4200+idx*350)
 })
}

const ARCHIVE_CATS=[
 ['all','全部卷宗','★'],
 ['历史','历史与格局','📜'],
 ['地理','山河与首都','🗺️'],
 ['体制','体制与路线','🏛️'],
 ['主席团','主席团七席','👤'],
 ['配角','中枢棋子','♟️']
]

const CORE_QUICK_ACTIONS=[
 ['自由讨论','💬 讨论 / 移动','0 AP · 不跳时间','赶路换场景或议论交谈，不耗 AP 不跳时间'],
 ['自由行动','⚡ 自由行动','1 AP · 万能政令','任意政令/外交/放风，自选四维检定'],
 ['主席团表决','🏛 自拟决议 / 表决','1 AP · 修正/限制/立案','留空=主线授权；填字=自拟决议直达对应程序'],
 ['游说委员','🤝 游说 / 结盟','1 AP · 拉拢同僚','拉近态度，可顺手勾选提议结盟'],
 ['调查政敌','🔍 调查挖料','1 AP · 压谋查证','压制阴谋、挖取黑料并揭露关系网'],
 ['休整','⏳ 休整','+6h 回满 AP','结束当前时段并回满 3 AP']
]
const CORE_KIND_SET=new Set(['自由讨论','自由行动','主席团表决','游说委员','缔结同盟','调查政敌','休整','应对危机','表决政敌议案','全会表决'])

const SCENE_PLACE_LIST=['一号官邸','联邦大厦','灰楼','中央广播塔','近卫军基地','十月工厂','治丧大厅','红星广场']

const CRISIS_STATS=[
 ['意志','意志 · 援引党章规程沉着抗辩'],
 ['威望','威望 · 以高位威望当场施压震慑'],
 ['手腕','手腕 · 临场周旋借力打力脱身'],
 ['机密','机密 · 亮出暗牌或程序漏洞反制']
]

const ACTION_GROUPS=[
 {label:'★ 核心常用（新手推荐）',items:['自由讨论','应对危机','表决政敌议案','自由行动','游说委员','调查政敌','议场发言','休整']},
 {label:'🏛 议会、结盟与票仓',items:['起草修正案','缔结同盟','主席团表决','拉拢票仓','全会表决']},
 {label:'🗂 卷宗与秘密情报',items:['核验卷宗','公开卷宗','交易卷宗','销毁卷宗','接触配角']},
 {label:'🗺 地方与国际局势',items:['争取地方','地方稳控','缓和局势','安抚工潮','西欧贷款','白令海威慑']},
 {label:'⚔ 强力审查与 1v1 对决',items:['隔离审查','军推','技能','先攻','恢复']}
]

const FREE_ACTION_STATS=[
 ['手腕','手腕 · 权谋周旋/私下做局'],
 ['威望','威望 · 公开施压/煽动动员'],
 ['机密','机密 · 暗线情报/隐蔽渗透'],
 ['意志','意志 · 强硬顶压/死守底线']
]

function deptLabel(h){
 const src=String((h?.职务||'')+' '+(h?.派系||''))
 if(/书记处|党务/.test(src))return '书记处'
 if(/保卫部|内务/.test(src))return '保卫部'
 if(/近卫/.test(src))return '近卫军'
 if(/部长会议|政务院|经济/.test(src))return '政务院'
 if(/宣传|舆论/.test(src))return '宣传部'
 if(/军事委员会|元老/.test(src))return '军委'
 if(/五大湖|地方/.test(src))return '五大湖代表团'
 return h?.派系||'中枢'
}

const TUTORIAL_STEPS=[
 {
  tag:'STEP 01 / 04 · 胜负规则',
  title:'七天两步接班：主席团 4 票 → 全会 61 票',
  lead:'1974 年凌晨 03:17，老书记维尔纳骤逝。你扮演七位主席团委员之一，需要在 7 天（168 小时）国丧内完成合法接班。',
  cards:[
   ['第一步 · 主席团授权（≥ 4 / 7 票）','通过游说、起草修正案或卷宗交易拉拢至少 3 名同僚（加上自己共 4 票），在「主席团会议厅」发起表决通过授权。'],
   ['第二步 · 中央全会追认（≥ 61 / 120 票）','前六天同时经营五大票仓与四大加盟共和国；到了第 7 天且已获主席团授权，发起「全会表决」过半即正式登顶。'],
   ['三条红线 · 切勿触碰','合法性跌至 0、遭到政敌隔离审查落马，或 168 小时倒计时归零仍未完成双重授权，都会直接出局。']
  ]
 },
 {
  tag:'STEP 02 / 04 · 回合节奏',
  title:'每时段 3 点行动点，点推荐指令就能直接玩',
  lead:'不必一开始就研究全部面板。每轮只需看清三件事：上方剧情与回执、右侧席位态度、下方拟定指令。',
  cards:[
   ['最省心的玩法','每轮剧情下方都会给出 01–04 条现成建议，点击即可填入输入框；也可以直接点快捷栏里的 5 个「核心常用」指令。'],
   ['行动点（AP）与时间推进','每次行动消耗 1 AP；用完 3 AP 或主动「休整」后，时间推进 6 小时并回满 AP，同时政敌会在暗中拉票、窃听或结盟。'],
   ['看懂右侧态势栏','重点关注「主席团席位」的态度与阴谋条：态度转正就能争取投票，阴谋条快满时务必用「调查政敌」打断。']
  ]
 },
 {
  tag:'STEP 03 / 04 · 指令分组指南',
  title:'25 个指令不用死记，按场景现用现找',
  lead:'下方指令已按用途分为 5 大组，平时 90% 的回合只用「核心常用」，其余专业手段在对应机关一键调用更顺手：',
  cards:[
   ['想锁死关键赞成票','点上方「主席团会议厅」查看各席政治压力，直接点击「写修正案」或「暂停私谈」就能自动填好对应指令。'],
   ['查到黑料怎么用','先去「机密卷宗」核验真伪（谨防伪造反噬）；核实后可「公开卷宗」重创对手，或「交易卷宗」直接换取赞成票。'],
   ['地方危机与掀桌手段','「联邦地图」亮起红点时再做「地方稳控 / 争取地方」；「军推」需紧张度 ≥ 60 解锁；「技能 / 先攻」仅在 1v1 撕破脸时使用。']
  ]
 },
 {
  tag:'STEP 04 / 04 · 演示模式与大模型',
  title:'不接 API 也能玩，接入模型解锁完整小说叙事',
  lead:'游戏内置完整本地规则引擎，随时可在右上角「模型设置」切换模式，进度全部自动存档。',
  cards:[
   ['本地演示 · 无模型','零配置直接游玩全部政治推演、投票唱票、证据链与地图事件；建议优先选择明确行动（如游说、调查、修正案）。'],
   ['单模型 / 多代理叙事','填入 OpenAI 兼容接口地址、模型名与 API Key 即可生成完整政斗小说剧情，并支持「自由行动」任意输入计策。'],
   ['随时回看与重开','顶部「世界书」可随时翻阅联邦史与七人档案；「新手教程」随时可再次打开。']
  ]
 }
]

function openTutorial(step=0){
 const idx=Math.max(0,Math.min(TUTORIAL_STEPS.length-1,step))
 const s=TUTORIAL_STEPS[idx]
 modal(`<div class="tut-box">
  <div class="tut-top">
   <div class="meta">${esc(s.tag)}</div>
   <h2>${esc(s.title)}</h2>
   <p class="tut-lead">${esc(s.lead)}</p>
  </div>
  <div class="tut-tabs">${TUTORIAL_STEPS.map((t,i)=>`<button type="button" class="${i===idx?'active':''}" onclick="openTutorial(${i})">0${i+1} ${esc(t.tag.split('·')[1].trim())}</button>`).join('')}</div>
  <div class="tut-cards">${s.cards.map(([h,p])=>`<div class="tut-card"><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('')}</div>
  <div class="tut-foot">
   <button type="button" ${idx===0?'disabled':''} onclick="openTutorial(${idx-1})">← 上一步</button>
   <span>${idx+1} / ${TUTORIAL_STEPS.length}</span>
   ${idx<TUTORIAL_STEPS.length-1
    ?`<button type="button" class="red" onclick="openTutorial(${idx+1})">下一步 →</button>`
    :`<button type="button" class="red" id="tutDone">明白了，开始执政 ✓</button>`}
  </div>
 </div>`)
 if($('#tutDone'))$('#tutDone').onclick=()=>{try{localStorage.setItem('fed197x_tutorial_seen','1')}catch{}$('dialog').close()}
}

function renderKindSelect(selected='自由行动'){
 const h=g.sd.主角,w=g.sd.世界状态
 const hasFile=Object.values(h.机密档案库||{}).some(f=>!f.已使用&&!f.已销毁)
 const used=new Set()
 const labelFor=k=>{
  if(k==='自由讨论')return '自由讨论（0 AP · 移动与交谈不跳时间）'
  if(k==='应对危机')return g.sd.待处理事件?'🚨 应对危机（0 AP · 突发反应检定）':'应对危机（当前无突发危机）'
  if(k==='表决政敌议案')return g.pendingMotion?'🏛 表决政敌议案（0 AP · 即时唱票）':'表决政敌议案（当前无待表决动议）'
  if(k==='自由行动')return '自由行动（1 AP · 自然语言执行）'
  if(k==='全会表决'&&(!g.auth||w.天数<5))return k+'（需主席团授权且第5天起）'
  if(k==='全会表决'&&g.auth&&w.天数>=5&&w.天数<7)return '全会表决（提前紧急召开 · 倾−10）'
  if(k==='军推'&&w.局势紧张度<60)return '军推（紧张度<60 · 越权政变高反噬）'
  if(['公开卷宗','交易卷宗','核验卷宗','销毁卷宗'].includes(k)&&!hasFile)return k+'（暂无在库卷宗）'
  return k
 }
 const groupsHtml=ACTION_GROUPS.map(gr=>{
  const opts=gr.items.filter(k=>data.actions.includes(k))
  opts.forEach(k=>used.add(k))
  return `<optgroup label="${esc(gr.label)}">${opts.map(k=>`<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(labelFor(k))}</option>`).join('')}</optgroup>`
 }).join('')
 const rest=data.actions.filter(k=>!used.has(k))
 const restHtml=rest.length?`<optgroup label="其他指令">${rest.map(k=>`<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(k)}</option>`).join('')}</optgroup>`:''
 return `<select id="kind">${groupsHtml}${restHtml}</select>`
}

function nextStepHint(){
 const w=g.sd.世界状态,h=g.sd.主角
 const hasUnverified=Object.values(h.机密档案库||{}).some(f=>!f.已使用&&!f.已销毁&&!f.已核验)
 const crisis=(g.provinces||[]).find(p=>p.crisis&&p.crisis!=='局势暂稳')
 const highPlot=Object.entries(g.sd.主席团成员).find(([,m])=>m.状态==='在任'&&m.阴谋进度>=65)
 if(g.auth&&w.天数===7)return '决战窗口已开：你已获主席团授权，请确认右侧 120 席预计赞成 ≥ 61 后，发起「全会表决」完成接班。'
 if(g.turn===0)return '开局指引：可直接点上方 01–04 推荐行动，或先用下方「游说委员 / 调查政敌」试探同僚口风。'
 if(highPlot)return '警报：'+highPlot[0].split('·').at(-1)+' 阴谋进度已达 '+highPlot[1].阴谋进度+'%，建议立刻使用「调查政敌」压制并挖料。'
 if(hasUnverified)return '档案提示：你手上有未核验的机密卷宗，公开前建议先执行「核验卷宗」避免伪造反噬。'
 if(crisis)return '地方急报：'+crisis.name+'出现「'+crisis.crisis+'」，可在「联邦地图」或下拉菜单中执行「地方稳控」。'
 if(!g.auth){
  const allies=Object.values(g.sd.主席团成员).filter(m=>m.状态==='在任'&&m.对玩家态度>=15).length
  if(allies>=3)return '表决窗口：已有 '+allies+' 位同僚倾向我方，可前往「主席团会议厅」检视条件并发起「主席团表决」。'
  return '阶段目标：先凑齐主席团 4 票授权——建议多用「游说委员」拉近态度，或在「主席团会议厅」起草修正案锁定赞成票。'
 }
 return '阶段目标：已获主席团授权！请利用剩余时间用「拉拢票仓 / 争取地方」将 120 席预计赞成票推过 61 票，等待第 7 天全会表决。'
}

function guideBanner(){
 if(g.end)return ''
 let hidden=false
 try{hidden=localStorage.getItem('fed197x_guide_hide')==='1'}catch{}
 if(hidden)return ''
 const s1=g.turn>0,s2=!!g.auth,s3=!!g.ratified
 return `<section class="guide-banner" id="guideBanner">
  <div class="gb-head">
   <div><span class="meta">新手执政向导 · 三步主线目标</span><b>${esc(nextStepHint())}</b></div>
   <div class="gb-btns"><button type="button" onclick="openTutorial(0)">30 秒图文教程</button><button type="button" id="hideGuide">收起指引</button></div>
  </div>
  <div class="gb-steps">
   <span class="${s1?'done':'now'}">${s1?'✓':'01'} 熟悉局势并完成首次行动</span>
   <span class="${s2?'done':s1?'now':''}">${s2?'✓':'02'} 争取同僚，赢得主席团 4 票授权</span>
   <span class="${s3?'done':s2?'now':''}">${s3?'✓':'03'} 第 7 天赢下中央全会 61 票追认</span>
  </div>
 </section>`
}

function formatArchiveBody(item){
 if(item.fields&&item.fields.length){
  return `<div class="arc-kv-grid">${item.fields.map(([k,v])=>`<div class="arc-kv-card ${/筹码|弱点|秘密|黑料/.test(k)?'highlight':''}"><span>${esc(k)}</span><p>${esc(v)}</p></div>`).join('')}</div>`
 }
 const lines=String(item.body||'').split('\n').map(l=>l.trim()).filter(Boolean)
 const out=[]
 for(const line of lines){
  if(/^【[^】]+】/.test(line)){
   const m=line.match(/^(【[^】]+】)(.*)$/)
   out.push(`<h4 class="arc-sec">${esc(m[1])}</h4>`+(m[2].trim()?`<p class="arc-p">${esc(m[2].trim())}</p>`:''))
  }else if(/^[-•·]\s*/.test(line)){
   const body=line.replace(/^[-•·]\s*/,'')
   const kv=body.match(/^([^:：]{1,18})[:：]\s*(.+)$/)
   out.push(kv?`<div class="arc-li"><b>${esc(kv[1])}</b><span>${esc(kv[2])}</span></div>`:`<div class="arc-li"><span>${esc(body)}</span></div>`)
  }else{
   const kv=line.match(/^([^:：]{1,16})[:：]\s*(.+)$/)
   if(kv&&!/^(?:http|https)/.test(kv[1])){
    out.push(`<div class="arc-row"><b>${esc(kv[1])}</b><span>${esc(kv[2])}</span></div>`)
   }else{
    out.push(`<p class="arc-p">${esc(line)}</p>`)
   }
  }
 }
 return out.join('')
}

function openArchive(){
 const items=Array.isArray(data?.bookArchive)&&data.bookArchive.length?data.bookArchive:data.books.map(([n,t],i)=>({id:i,cat:'历史',code:'DOC-'+String(i+1).padStart(2,'0'),title:n,sub:'',body:t}))
 let curCat='all',query='',curId=items[0]?.id
 modal(`<div id="archive">
  <div class="arc-top">
   <div><div class="meta">中央书记处 · 机要资料室</div><h2>联邦机要档案馆</h2></div>
   <input id="arcSearch" type="search" placeholder="搜索人名、地名、机构或关键词…">
  </div>
  <div class="arc-tabs" id="arcTabs"></div>
  <div class="arc-layout">
   <aside class="arc-nav" id="arcNav"></aside>
   <div class="arc-reader" id="arcReader"></div>
  </div>
 </div>`)
 const render=()=>{
  const q=query.trim().toLowerCase()
  const filtered=items.filter(it=>(curCat==='all'||it.cat===curCat)&&(!q||(it.title+it.sub+it.body+it.code).toLowerCase().includes(q)))
  if(!filtered.some(x=>x.id===curId))curId=filtered[0]?.id
  $('#arcTabs').innerHTML=ARCHIVE_CATS.map(([k,label,icon])=>{
   const cnt=k==='all'?items.length:items.filter(x=>x.cat===k).length
   return `<button type="button" data-cat="${k}" class="${curCat===k?'active':''}">${icon} ${label} <span>${cnt}</span></button>`
  }).join('')
  $('#arcTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{curCat=b.dataset.cat;render()})

  const nav=$('#arcNav')
  if(!filtered.length){
   nav.innerHTML='<div class="arc-empty">未检索到匹配档案</div>'
   $('#arcReader').innerHTML='<div class="arc-empty">请更换关键词或切换分类</div>'
   return
  }
  const groups=curCat==='all'?ARCHIVE_CATS.slice(1).map(([k,label,icon])=>({k,label:icon+' '+label,list:filtered.filter(x=>x.cat===k)})).filter(g=>g.list.length):[{k:curCat,label:'',list:filtered}]
  nav.innerHTML=groups.map(gr=>`${gr.label?`<div class="arc-group-title">${gr.label}</div>`:''}${gr.list.map(it=>`<button type="button" class="arc-item ${it.id===curId?'active':''}" data-id="${esc(it.id)}">${it.avatar?`<img class="arc-thumb" src="img/${esc(it.avatar)}.png" alt="">`:`<span class="arc-code">${esc(it.code)}</span>`}<span class="arc-item-txt"><b>${esc(it.title)}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</span></button>`).join('')}`).join('')
  nav.querySelectorAll('.arc-item').forEach(b=>b.onclick=()=>{curId=items.find(x=>String(x.id)===b.dataset.id)?.id;render()})

  const active=filtered.find(x=>x.id===curId)||filtered[0]
  $('#arcReader').innerHTML=`<div class="arc-paper">
   <div class="arc-paper-head">
    <div class="arc-paper-meta"><span class="arc-stamp">${esc(active.code)}</span><span class="arc-cat-pill">${esc(active.cat)}归档</span></div>
    ${active.avatar?`<div class="arc-profile"><img src="img/${esc(active.avatar)}.png" alt="${esc(active.title)}"><div><h3>${esc(active.title)}</h3><div class="arc-sub">${esc(active.sub||'')}</div>${active.tags?.length?`<div class="arc-tags">${active.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}</div></div>`:`<h3>${esc(active.title)}</h3>${active.sub?`<div class="arc-sub">${esc(active.sub)}</div>`:''}`}
   </div>
   <div class="arc-paper-body">${formatArchiveBody(active)}</div>
  </div>`
 }
 $('#arcSearch').oninput=e=>{query=e.target.value;render()}
 render()
}
$('#book').onclick=openArchive
if($('#guide'))$('#guide').onclick=()=>openTutorial(0)
const PRESET_MODELS=['gemini-2.5-pro','gemini-2.5-flash','deepseek-chat','deepseek-reasoner','gpt-4o','gpt-4.1','claude-sonnet-4-20250514','qwen-plus']

$('#models').onclick=()=>{
 const c=data.config
 let cachedModels=[]
 try{const raw=JSON.parse(localStorage.getItem('fed197x_models_cache')||'[]');if(Array.isArray(raw))cachedModels=raw}catch{}
 let modelList=[...new Set([c.model,c.agent,...cachedModels,...PRESET_MODELS].map(x=>String(x||'').trim()).filter(Boolean))]
 const combo=(id,labelText,curVal,allowEmpty)=>`<label>${labelText}<div class="model-combo"><select id="${id}Pick">${allowEmpty?'<option value="">（留空复用叙事模型）</option>':'<option value="">-- 下拉选择模型 --</option>'}${modelList.map(m=>`<option value="${esc(m)}" ${m===curVal?'selected':''}>${esc(m)}</option>`).join('')}</select><input id="${id}" type="text" autocomplete="off" value="${esc(curVal)}" placeholder="${allowEmpty?'留空则复用叙事模型，或下拉/手填':'下拉选择或直接输入模型名称'}"></div></label>`
 modal(`<h2>叙事与政敌</h2>${field('推演方式',sel('mode',modes,c.mode))}<small>多代理每轮最多 8 次请求。启用模型后，剧情、设定与行动会发往下方服务。密钥仅保留在本次服务进程。</small>
 <label>OpenAI 兼容接口根地址（含 /v1）<div class="model-url-row"><input id="url" type="text" autocomplete="off" value="${esc(c.url)}"><button type="button" id="fetchModels">拉取模型列表</button></div></label>
 ${combo('model','叙事模型',c.model,false)}
 ${combo('agent','政敌及意图模型（留空复用）',c.agent,true)}
 ${field('API Key',`<input id="key" type="password" autocomplete="new-password" value="${esc(c.key)}" placeholder="${c.hasKey?'已设置，留空沿用':''}">`)}
 <label><input id="clear" type="checkbox"> 清除此进程中的密钥</label>
 <div class="row">${field('基调',sel('tone',[['realist','冷峻写实'],['thriller','铁幕悬疑'],['anime-ensemble','二次元群像']],c.tone))}${field('文风',sel('style',[['chronicle','政治实录'],['noir','密室谍战'],['epic','宏大群像']],c.style))}${field('视角',sel('pov',[['second','第二人称'],['third','第三人称']],c.pov))}${field('难度',sel('difficulty',[['normal','常轨'],['hard','高压'],['story','剧情']],c.difficulty))}</div><br><button id="apply" class="red">应用设置</button> <button id="test">测试叙事模型</button> <button id="testAgent">测试政敌模型</button><p id="feedback"></p>`)
 function bindCombo(id,allowEmpty){
  const pick=$('#'+id+'Pick'),inp=$('#'+id)
  pick.onchange=()=>{inp.value=pick.value}
  inp.oninput=()=>{const v=inp.value.trim();pick.value=modelList.includes(v)?v:''}
  if(allowEmpty&&!inp.value)pick.value=''
 }
 function refillSelects(){
  for(const [id,allowEmpty] of [['model',false],['agent',true]]){
   const pick=$('#'+id+'Pick'),cur=$('#'+id).value.trim()
   pick.innerHTML=(allowEmpty?'<option value="">（留空复用叙事模型）</option>':'<option value="">-- 下拉选择模型 --</option>')+modelList.map(m=>`<option value="${esc(m)}" ${m===cur?'selected':''}>${esc(m)}</option>`).join('')
   if(cur&&modelList.includes(cur))pick.value=cur
  }
 }
 bindCombo('model',false)
 bindCombo('agent',true)
 $('#fetchModels').onclick=()=>task(async()=>{
  const cfg={url:val('url').trim()||c.url,key:val('key').trim(),clear:$('#clear').checked}
  if(cfg.clear)cfg.key=''
  $('#feedback').textContent='正在从接口拉取可用模型列表…'
  try{
   const res=await api('models',{cfg})
   modelList=[...new Set([...res.models,...PRESET_MODELS].filter(Boolean))]
   try{localStorage.setItem('fed197x_models_cache',JSON.stringify(res.models))}catch{}
   refillSelects()
   if(!val('model').trim()&&res.models.length){$('#model').value=res.models[0];$('#modelPick').value=res.models[0]}
   $('#feedback').textContent='已拉取 '+res.models.length+' 个可用模型，请在下方下拉框选择'
  }catch(e){$('#feedback').textContent=e.message}
 })
 for(const id of ['test','testAgent'])$('#'+id).onclick=()=>task(async()=>{
 const cfg={url:val('url').trim()||c.url,model:val('model').trim(),agent:val('agent').trim(),key:val('key').trim(),clear:$('#clear').checked,testAgent:id==='testAgent'}
 if(!cfg.model)throw Error('请输入或选择叙事模型')
 if(cfg.clear)cfg.key=''
 $('#feedback').textContent='正在发送一条测试请求…'
 try{await api('test',{cfg});$('#feedback').textContent=(cfg.testAgent?'政敌':'叙事')+'模型已返回有效 JSON，请应用设置'}catch(e){$('#feedback').textContent=e.message}
 })
 $('#apply').onclick=()=>task(async()=>{
 let cfg=Object.fromEntries('url model agent key mode tone style difficulty pov'.split(' ').map(k=>[k,val(k).trim()]))
 if(cfg.mode!=='demo'&&!cfg.model)throw Error('请输入或选择模型名称')
 if(!cfg.url)cfg.url=c.url
 if(new URL(cfg.url).origin!==new URL(c.url).origin&&!cfg.key)$('#clear').checked=true
 cfg.clear=$('#clear').checked;data.config=await api('config',{cfg});$('dialog').close();modeName();if($('#send'))$('#send').previousElementSibling.textContent=modes.find(x=>x[0]===cfg.mode)[1]+' · 自动存档';if(directorOpen)renderDirectorDrawer()
 })
}
function modeName(){$('#models').textContent=modes.find(a=>a[0]===data.config.mode)[1]+' ⚙'}

async function home(){
 directorOpen=false;$('#directorDrawer')?.remove()
 data=await api('init');modeName()
 document.body.classList.remove('reading','crisis-alert')
 document.body.removeAttribute('data-day')
 const hostBadge=data.hostMode==='web-static'?'网页直链引擎 · 浏览器存档':'本机服务 · 本地文件存档'
 $('main').innerHTML=`<div class="between top"><div><div class="meta">中央书记处　/　机密人事卷宗 · ${hostBadge}</div><h1>七日国丧 <i>谁将接掌联邦？</i></h1></div><div class="row tight">${sel('slot',data.slots.map((n,i)=>[i+1,'档案 0'+(i+1)+'　'+n]),slot)}<button id="load">继续本局 →</button><button id="exportSave" title="导出当前槽位存档 JSON">导出</button><button id="importSave" title="从 JSON 文件导入到当前槽位">导入</button><input id="importFile" type="file" accept=".json" hidden></div></div>
 <div class="desk"><section id="person"></section><section class="sign"><div class="meta">入局授权书　/　03 · 17</div><h2>签署任命</h2><p>1974 年，华盛顿。卡尔·维尔纳猝逝，遗嘱下落不明。争取主席团四票，在第七天赢得全会过半支持。</p>
 <div class="home-tut-row"><button type="button" id="homeTut">第一次玩？查看 30 秒新手教程 →</button></div>
 ${field('切入时间',sel('late',[['0','第一夜 · 死讯封锁'],['1','第三天 · 讣告公开']]))}${field('身份',sel('role',[['preset','原角色'],['inherit','自创 · 沿用能力'],['bureaucrat','自创 · 文官'],['officer','自创 · 军人'],['agent','自创 · 特工'],['worker','自创 · 工人']]))}<div hidden id="custom"><input id="name" placeholder="自创姓名"><input id="bio" placeholder="人物履历"></div><label><input id="hard" type="checkbox"> 政敌初始阴谋 +10</label><button class="red" id="launch">签署入局密令　 →</button></section></div>
 <div class="between roster"><h3>选择主席团席位</h3><small>07 名委员　/　120 席中央全会</small></div><div class="seats">${data.people.map((a,i)=>`<button data-i="${i}">${img(a.id,'')}<span>0${i+1}</span><b>${a.姓名.split('·')[1]}</b></button>`).join('')}</div>`
 function slots(){slot=+val('slot');const empty=data.slots[slot-1]==='空白';$('#load').disabled=empty;$('#exportSave').disabled=empty}
 $('#slot').onchange=slots;slots()
 $('#load').onclick=()=>task(async()=>{g=await api('load');play()})
 $('#exportSave').onclick=()=>task(async()=>{
  const res=await api('export')
  const blob=new Blob([JSON.stringify(res.save,null,2)],{type:'application/json'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`fed197x-slot${slot}.json`;a.click();URL.revokeObjectURL(a.href)
 })
 $('#importSave').onclick=()=>$('#importFile').click()
 $('#importFile').onchange=e=>{
  const file=e.target.files?.[0];if(!file)return
  task(async()=>{
   const save=JSON.parse(await file.text())
   g=await api('import',{save});play()
  })
 }
 document.querySelectorAll('.seats button').forEach((el,i)=>el.onclick=()=>choose(i));choose(index)
 if($('#homeTut'))$('#homeTut').onclick=()=>openTutorial(0)
}

function choose(i){
 index=i;const h=data.people[i]
 document.querySelectorAll('.seats button').forEach((n,k)=>n.classList.toggle('selected',i===k))
 $('#person').innerHTML=`<div class="identity">${img(h.id,'full')}<div class="caption"><span class="meta">NCSF　/　0${i+1}</span><h2>${h.姓名}</h2><div>${h.职务}</div></div></div><div class="resume"><div class="between"><div class="meta">人事档案　0${i+1}</div><span class="seal">绝 密</span></div><h2>${h.派系}</h2><div class="muted">${h.简介}</div><div class="attributes">${Object.entries(h.属性).map(([k,v])=>`<label>${k}<input aria-label="${k}" type="number" id="${k}" min="8" max="20" value="${v}"><span class="bar"><i style="width:${v*5}%"></i></span></label>`).join('')}</div><small id="points"></small></div>`
 const total=Object.values(h.属性).reduce((a,b)=>a+b)
 function points(){let used=0;for(const el of document.querySelectorAll('.attributes input')){used+=+el.value;el.nextElementSibling.firstChild.style.width=Math.min(100,Math.max(0,+el.value*5))+'%'}
 $('#points').textContent='四维配点　'+used+' / '+total+(used===total?'　·　可直接调整':'　·　请保持总数不变')
 $('#launch').disabled=used!==total}
 $('#person').oninput=points;points()
 $('#role').onchange=()=>$('#custom').hidden=val('role')==='preset'
 $('#launch').onclick=()=>task(async()=>{
 if(data.slots[slot-1]!=='空白'&&!confirm('覆盖档案 0'+slot+' ？原有进度将被替换。'))return
 g=await api('start',{i,late:val('late')==='1',mode:val('role'),name:val('name'),bio:val('bio'),hard:$('#hard').checked,overwrite:true,stats:Object.fromEntries(Object.keys(h.属性).map(k=>[k,+val(k)]))});play()
 })
}

function renderBlocsPanel(blocs){
 const entries=Object.entries(blocs||{})
 let total=0,est=0
 const rows=entries.map(([k,v])=>{
  const seats=Number(v.席位)||0,tend=Number(v.倾向)||0
  total+=seats
  const py=Math.round(seats*Math.max(.05,Math.min(.95,(tend+50)/100)))
  est+=py
  const cls=tend>=15?'good':tend<=-15?'bad':'warn'
  const w=Math.min(50,Math.abs(tend)/2)
  const fill=tend>=0?`left:50%;width:${w}%`:`left:${50-w}%;width:${w}%`
  return `<div class="sb-bloc"><div class="sb-bloc-top"><b>${esc(k)}</b><span class="sb-seats">${seats} 席</span><span class="sb-tend ${cls}">${tend>0?'+':''}${tend}</span></div><div class="sb-bi-bar"><i class="sb-mid"></i><i class="sb-bi-fill ${cls}" style="${fill}"></i></div></div>`
 }).join('')
 const pct=total?Math.min(100,est/total*100):0
 const head=`<div class="sb-plenum-sum"><div class="between"><small>预计赞成</small><strong class="${est>=61?'good':'warn'}">${est} / ${total||120} 席（过半 61）</strong></div><div class="sb-plenum-bar"><i style="width:${pct}%"></i><span title="61 票法定线"></span></div></div>`
 return info('全会票仓 · 120 席',head+rows)
}

function renderDossiersPanel(lib,pacts,lastAudience){
 const memHtml=lastAudience?`<div class="sb-private-memo"><div class="sb-pm-head"><b>个人秘闻 · 与先主席的最后一面</b><span>${esc(lastAudience.time)}</span></div><blockquote>${esc(lastAudience.quote)}</blockquote><p>${esc(lastAudience.memo)}</p></div>`:''
 const docs=Object.entries(lib||{})
 const docHtml=docs.length?docs.map(([k,v])=>{
  const st=v.状态||(v.已销毁?'已销毁':v.已使用?'已处置':'在库')
  const cls=st==='在库'?'ok':st==='已销毁'?'muted':'warn'
  return `<div class="sb-doc ${cls}"><div class="sb-doc-head"><b>${esc(k)}</b><div><span class="sb-pill ${cls}">${esc(st)}</span><span class="sb-pill cred">${esc(v.可信度??60)}%</span></div></div><p>${esc(v.摘要||'')}</p></div>`
 }).join(''):'<div class="sb-empty">暂无在库机密卷宗</div>'
 const pactList=Object.entries(pacts||{})
 const pactHtml=pactList.length?`<div class="sb-pacts"><div class="sb-subhead">密室承诺</div>${pactList.map(([k,v])=>`<div class="sb-pact"><b>${esc(k.split('·').at(-1))}</b><span>${esc(v)}</span></div>`).join('')}</div>`:''
 return info('机密档案与承诺',memHtml+docHtml+pactHtml)
}

function renderForeignPanel(foreign,warzone){
 const f=foreign||{}
 const gauges=[],notes=[]
 for(const [k,v] of Object.entries(f)){
  if(typeof v==='number'){
   const cls=v>=65?'bad':v>=35?'warn':'good'
   gauges.push(`<div class="sb-gauge"><div class="between"><span>${esc(k)}</span><b class="${cls}">${v}</b></div><div class="bar"><i class="sb-g-fill ${cls}" style="width:${Math.min(100,Math.max(0,v))}%"></i></div></div>`)
  }else if(v){
   notes.push(`<div class="sb-intel"><span>${esc(k)}</span><p>${esc(v)}</p></div>`)
  }
 }
 const wzEntries=Object.entries(warzone||{})
 const wzHtml=wzEntries.length?`<div class="sb-wz">${wzEntries.map(([k,v])=>`<span class="chip">${esc(k)} · ${esc(typeof v==='object'?JSON.stringify(v):v)}</span>`).join('')}</div>`:'<div class="sb-wz-empty">战区态势 · 暂无武装异动</div>'
 return info('境外与战区',gauges.join('')+notes.join('')+wzHtml)
}

function status(){
 const s=g.sd,h=s.主角,p=h.政治资源,w=s.世界状态
 const pct=(v,max=100)=>Math.min(100,Math.max(0,(Number(v)||0)/max*100))
 const bar=(k,v,max=100)=>`<div class="between">${esc(k)}<em>${esc(v)} / ${esc(max)}</em></div><div class="bar"><i style="width:${pct(v,max)}%"></i></div>`
 const alertTag=w.局势紧张度>=70?'<span class="badge-alert">红色警戒</span>':w.局势紧张度>=45?'<span class="badge-warn">局势紧绷</span>':'<span class="badge-ok">秩序受控</span>'
 const apCur=Math.max(0,Math.min(6,Number(p.AP?.当前)||0))
 return `<aside class="status"><div class="box clock"><div class="days">${Array.from({length:7},(_,j)=>'<span class="'+(j+1===w.天数?'now':j<w.天数?'done':'')+'">0'+(j+1)+'</span>').join('')}</div><div class="between"><div class="meta">DAY 0${esc(w.天数)} · ${esc(w.时刻)} · ${esc(w.治丧倒计时小时)}H</div>${alertTag}</div><div class="chair">${img(data.people[g.i]?.id||'gregory')}<div><h3>${esc(h.姓名)}</h3><em>行动点　${'◆ '.repeat(apCur)}${'◇ '.repeat(Math.max(0,3-apCur))}</em></div></div><div class="funds">${Object.entries(p).filter(([k])=>k!=='AP').map(([k,v])=>'<span>'+esc(k)+'<b>'+esc(v)+'</b></span>').join('')}</div>${bar('局势紧张度',w.局势紧张度)}<small>主席团${g.auth?'已授权':'需4票'} · 全会${g.ratified?'已追认':'第7天需61票'}</small><details><summary>如何接班</summary>按每日日程推进：清晨读简报、上午批文核验、午后议场谈判并起草修正案、傍晚稳控地方票仓、深夜处理密谋与证据链。每次行动用 1 AP，用尽或休整推进 6 小时并回满。</details><div class="warn">${esc(s.待处理事件)}</div><button class="mobile" onclick="this.closest('aside').classList.toggle('show')">展开 / 收起政务侧栏</button></div>
 ${info('我方资源 · 个人能力',Object.entries(p).slice(1).map(([k,v])=>bar(k,v)).join('')+Object.entries(h.基础状态).map(([k,v])=>bar(k,v.当前,v.最大)).join('')+Object.entries({...h.属性,...h.六维}).map(([k,v])=>`<span class="chip">${esc(k)} ${esc(v)}</span>`).join('')+'<p>技能 · '+esc(Object.keys(h.技能).join('、'))+'</p>')}
 <div class="rivals"><div class="meta">主席团席位　/　地点 · 政敌AP · 口风 · 态度 · 阴谋</div>${Object.entries(s.主席团成员).map(([k,m])=>{const seat=g.seats?.[k];const loc=seat?.location||'联邦大厦';const same=m.状态==='在任'&&loc===(w.地点||'一号官邸');const res=g.restraints?.[k];const rap=seat?.ap??2,rapMax=seat?.apMax??2;const pid=data.people.find(a=>a.姓名===k)?.id||'gregory';return `<div class="line" title="所在地点：${esc(loc)}｜政敌剩余行动点：${esc(rap)}/${esc(rapMax)}${res?'｜受决议约束：'+esc(res.title):''}｜政治压力：${esc(seat?.pressure||'')}">${img(pid)}<div>${esc(k.split('·').at(-1))} <span class="loc-tag ${same?'here':/匹兹堡|途中|未抵京/.test(loc)?'far':''}">${same?'同场·':''}${esc(loc)}</span><span class="loc-tag ${rap>0?'rap':'rap-zero'}" title="本 6 小时时段政敌剩余行动点">AP ${esc(rap)}/${esc(rapMax)}</span>${res?'<span class="loc-tag bound">受约束</span>':''}<small>${esc(seat?.publicStance||m.状态)}${seat?.conditionMet?' · 已允条件':''}</small></div><em>${esc(m.对玩家态度)}</em><span class="bar" title="阴谋 ${esc(m.阴谋进度)}%"><i style="width:${pct(m.阴谋进度)}%"></i></span></div>`}).join('')}</div>
 ${renderBlocsPanel(s.地方与部门票仓)}
 ${renderDossiersPanel(h.机密档案库,h.密谋承诺,g.lastAudience)}
 ${renderForeignPanel(s.境外态势,s.战区)}
 ${info('本局记录 · '+g.log.length,`<div id="record">${g.log.map((v,i)=>`<button onclick="play(${i})">${i} · ${esc(v.title)}</button>`).reverse().join('')}</div>`)}</aside>`
}

/**
 * 将引擎返回的结构化 events 渲染为可视化检定、先攻、技能、军推与唱票卡片
 */
function renderEventCards(events){
 if(!Array.isArray(events)||!events.length)return ''
 const cards=[],pills=[]
 const pct=(a,b)=>Math.max(0,Math.min(100,b>0?Math.round(a/b*100):0))
 const shortName=s=>String(s||'').includes('·')?String(s).split('·').at(-1):String(s||'')
 for(let i=0;i<events.length;i++){
  const ev=events[i]
  if(!ev||!ev.type)continue
  if(ev.type==='init'){
   const next=events[i+1]
   if(next&&next.type==='init'){
    i++
    const p1=ev,p2=next
    const sum=Math.max(1,(Number(p1.total)||0)+(Number(p2.total)||0))
    const leftPct=Math.max(18,Math.min(82,Math.round((Number(p1.total)||0)/sum*100)))
    const p1Win=Number(p1.total)>=Number(p2.total)
    cards.push(`<div class="ev-card ev-init">
     <div class="ev-head"><span class="ev-tag gold">⚡ 先攻对抗</span><span class="ev-stamp ${p1Win?'good':'bad'}">${esc(shortName(p1Win?p1.actor:p2.actor))}${p1Win?'夺得先手':'抢占先机'}</span></div>
     <div class="ev-vs-row">
      <div class="ev-side ${p1Win?'win':''}"><b>${esc(shortName(p1.actor))}</b><span>d20=${esc(p1.d20)} · 总值 <strong>${esc(p1.total)}</strong></span></div>
      <div class="ev-side right ${!p1Win?'win':''}"><b>${esc(shortName(p2.actor))}</b><span>d20=${esc(p2.d20)} · 总值 <strong>${esc(p2.total)}</strong></span></div>
     </div>
     <div class="ev-tug"><i class="ev-tug-l" style="width:${leftPct}%"></i><i class="ev-tug-r" style="width:${100-leftPct}%"></i><span class="ev-tug-mid">VS</span></div>
    </div>`)
   }else{
    cards.push(`<div class="ev-card ev-roll">
     <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
     <div class="ev-body">
      <div class="ev-head"><span class="ev-tag gold">⚡ 先攻检定</span><b>${esc(shortName(ev.actor))}</b><span class="ev-stamp good">先攻 ${esc(ev.total)}</span></div>
      <div class="ev-sub">先攻投掷结果已锁定，用于本轮出手顺位判定。</div>
     </div>
    </div>`)
   }
   continue
  }
  if(ev.type==='roll'){
   const ok=/成功/.test(ev.outcome||'')
   const crit=ev.outcome==='大成功'||ev.d20===20
   const fumble=ev.outcome==='大失败'||ev.d20===1
   const maxScale=Math.max(25,Number(ev.dc)||15,Number(ev.total)||0)+3
   const fillPct=pct(Number(ev.total)||0,maxScale)
   const dcPct=pct(Number(ev.dc)||13,maxScale)
   cards.push(`<div class="ev-card ev-roll ${ok?'ok':'fail'}">
    <div class="ev-d20 ${crit?'crit':fumble?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag">${esc(ev.stat||'属性')}检定</span><b>${esc(shortName(ev.actor))}</b><span class="ev-stamp ${ok?'good':'bad'}">${esc(ev.outcome||(ok?'成功':'失败'))}</span></div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${fillPct}%"></div><span class="ev-dc-mark" style="left:${dcPct}%" title="难度 DC ${esc(ev.dc)}">DC ${esc(ev.dc)}</span></div>
     <div class="ev-sub">掷骰 <b>${esc(ev.d20)}</b> → 总值 <strong>${esc(ev.total)}</strong> ／ 目标难度 <b>DC ${esc(ev.dc)}</b></div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='purge'){
   const ok=!!ev.success
   const maxScale=Math.max(25,Number(ev.dc)||15,Number(ev.total)||0)+3
   cards.push(`<div class="ev-card ev-purge ${ok?'ok':'fail'}">
    <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag red">⚖️ ${esc(ev.mode||'双规审查')}</span><b>目标：${esc(shortName(ev.target))}</b><span class="ev-stamp ${ok?'good':'bad'}">${ok?'审查拿下':'审查受阻'}</span></div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${pct(Number(ev.total)||0,maxScale)}%"></div><span class="ev-dc-mark" style="left:${pct(Number(ev.dc)||15,maxScale)}%">DC ${esc(ev.dc)}</span></div>
     <div class="ev-sub">审查总值 <strong>${esc(ev.total)}</strong> ／ 抗辩难度 <b>DC ${esc(ev.dc)}</b></div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='skill'){
   const ok=ev.hit!==false
   const hasDc=ev.dc!=null&&ev.total!=null
   const maxScale=Math.max(25,Number(ev.dc)||14,Number(ev.total)||0)+3
   const dmgVal=ev.dmg??ev.damage??ev.amount
   cards.push(`<div class="ev-card ev-skill ${ok?'ok':'fail'}">
    <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>${ev.d20!=null?'d20':'技'}</small><b>${esc(ev.d20??'★')}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag red">⚔️ ${esc(ev.kind||'技能')}</span><b>${esc(ev.skill)}</b><span class="ev-stamp ${ok?'good':'bad'}">${ok?'命中生效':'未能命中'}</span></div>
     <div class="ev-sub">${esc(shortName(ev.actor))} → <b>${esc(shortName(ev.target||'目标'))}</b>${dmgVal!=null?` · <strong class="bad">-${esc(dmgVal)} HP</strong>`:''}</div>
     ${hasDc?`<div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${pct(Number(ev.total)||0,maxScale)}%"></div><span class="ev-dc-mark" style="left:${pct(Number(ev.dc)||14,maxScale)}%">DC ${esc(ev.dc)}</span></div>`:''}
     ${ev.status?`<div class="ev-status-note">状态效果：${esc(ev.status)}</div>`:''}
    </div>
   </div>`)
   continue
  }
  if(ev.type==='dmg'){
   const label=ev.attacker||ev.target?`${shortName(ev.attacker||'攻击')} → ${shortName(ev.target||'目标')}`:'独立伤害掷骰'
   cards.push(`<div class="ev-card ev-dmg">
    <div class="ev-num bad">-${esc(ev.amount)}</div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag red">💥 战损冲击</span><b>${esc(label)}</b></div>
     <div class="ev-sub">造成 <strong>${esc(ev.amount)}</strong> 点生命/冲击伤害</div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='heal'){
   cards.push(`<div class="ev-card ev-heal">
    <div class="ev-num good">+${esc(ev.amount)}</div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag good">✚ 战地整备</span><b>${esc(shortName(ev.target||'主角'))}</b>${ev.revived?'<span class="ev-stamp good">脱离濒危</span>':''}</div>
     <div class="ev-sub">恢复 <strong>+${esc(ev.amount)}</strong>${ev.before!=null&&ev.after!=null?`（${esc(ev.before)} → <b>${esc(ev.after)}</b>）`:''}</div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='wargame'){
   if(ev.atkTotal!=null&&ev.defTotal!=null){
    const sum=Math.max(1,(Number(ev.atkTotal)||0)+(Number(ev.defTotal)||0))
    const leftPct=Math.max(16,Math.min(84,Math.round((Number(ev.atkTotal)||0)/sum*100)))
    const atkWin=ev.ok!=null?!!ev.ok:(Number(ev.atkTotal)>Number(ev.defTotal))
    const isTie=ev.ok==null&&Number(ev.atkTotal)===Number(ev.defTotal)
    const verdict=ev.mode==='断补'?(ev.ok?'补给切断':'破交受阻'):(isTie?'焦灼拉锯':atkWin?'攻方突破':'守军固守')
    cards.push(`<div class="ev-card ev-war">
     <div class="ev-head"><span class="ev-tag mil">🪖 首都军推 · ${esc(ev.mode||'强攻')}</span><b>${esc(ev.node)}</b><span class="ev-stamp ${atkWin?'good':isTie?'warn':'bad'}">${verdict}</span></div>
     <div class="ev-vs-row">
      <div class="ev-side ${atkWin?'win':''}"><b>${esc(ev.atkName||'进攻部队')}</b><span>战力 <strong>${esc(ev.atkTotal)}</strong></span></div>
      <div class="ev-side right ${!atkWin&&!isTie?'win':''}"><b>${esc(ev.defName||'守备部队')}</b><span>防力 <strong>${esc(ev.defTotal)}</strong></span></div>
     </div>
     <div class="ev-tug mil"><i class="ev-tug-l" style="width:${leftPct}%"></i><i class="ev-tug-r" style="width:${100-leftPct}%"></i><span class="ev-tug-mid">${ev.diff!=null?(ev.diff>0?'+'+ev.diff:ev.diff):'VS'}</span></div>
     ${ev.atkLoss!=null||ev.defLoss!=null?`<div class="ev-war-stats">
      <span>攻方兵损 <b class="bad">-${esc(ev.atkLoss)}</b></span>
      <span>守方兵损 <b class="good">-${esc(ev.defLoss)}</b></span>
      <span>攻方士气 <b>${ev.atkMorale>0?'+':''}${esc(ev.atkMorale)}</b></span>
      <span>守方士气 <b>${ev.defMorale>0?'+':''}${esc(ev.defMorale)}</b></span>
     </div>`:`<div class="ev-sub">${ev.ok?'已切断该节点后勤补给线，守军下轮防守与士气受挫。':'守备部队稳住补给走廊，断补行动未果。'}</div>`}
    </div>`)
   }else{
    const ok=!!ev.ok
    const maxScale=Math.max(25,Number(ev.dc)||16,Number(ev.total)||0)+3
    cards.push(`<div class="ev-card ev-war">
     <div class="ev-head"><span class="ev-tag mil">🪖 首都军推 · ${esc(ev.mode||'策反')}</span><b>${esc(ev.node)}</b><span class="ev-stamp ${ok?'good':'bad'}">${ok?'守军倒戈':'策反败露'}</span></div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${pct(Number(ev.total)||0,maxScale)}%"></div><span class="ev-dc-mark" style="left:${pct(Number(ev.dc)||16,maxScale)}%">DC ${esc(ev.dc)}</span></div>
     <div class="ev-sub">目标：${esc(ev.target||'守备部队')} · d20=${esc(ev.d20)} → 总值 <strong>${esc(ev.total)}</strong> ／ <b>DC ${esc(ev.dc)}</b></div>
    </div>`)
   }
   continue
  }
  if(ev.type==='vote'){
   const yes=Number(ev.yes)||0,no=Number(ev.no)||0,abstain=Number(ev.abstain)||0
   const total=Math.max(1,yes+no+abstain)
   const thr=Number(ev.threshold)||Math.floor(total/2)+1
   const yesP=yes/total*100,noP=no/total*100,abP=Math.max(0,100-yesP-noP)
   const thrP=Math.min(98,Math.max(2,thr/total*100))
   const seatChips=Array.isArray(ev.votes)&&ev.votes.length<=9?`<div class="ev-vote-seats">${ev.votes.map(s=>{const [n,st='']=String(s).split(':');const cls=/赞成/.test(st)?'yes':/反对/.test(st)?'no':'ab';return `<span class="ev-seat ${cls}"><b>${esc(shortName(n))}</b><em>${esc(st)}</em></span>`}).join('')}</div>`:''
   cards.push(`<div class="ev-card ev-vote">
    <div class="ev-head"><span class="ev-tag gold">🏛 ${esc(ev.scope||'主席团')}唱票</span><b>《${esc(ev.motion||'议案表决')}》</b><span class="ev-stamp ${ev.passed?'good':'bad'}">${ev.passed?'法定通过':'遭到否决'}</span></div>
    <div class="ev-vote-nums"><span class="good">赞成 <b>${yes}</b></span><span class="bad">反对 <b>${no}</b></span><span class="muted">弃权 <b>${abstain}</b></span><small>过半门槛 ${thr} 票</small></div>
    <div class="ev-vote-bar"><i class="vb-yes" style="width:${yesP}%"></i><i class="vb-no" style="width:${noP}%"></i><i class="vb-ab" style="width:${abP}%"></i><span class="vb-line" style="left:${thrP}%" title="通过门槛 ${thr} 票"></span></div>
    ${seatChips}
   </div>`)
   continue
  }
  if(ev.type==='leak'){
   cards.push(`<div class="ev-card ev-leak">
    <div class="ev-num warn">!${esc(ev.impact)}</div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag red">📂 ${esc(ev.kind||'黑料曝光')}</span><b>${esc(shortName(ev.target))}</b></div>
     <div class="ev-sub">舆论与政治威信遭受 <strong>${esc(ev.impact)}</strong> 点冲击</div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='tension'){
   pills.push(`<span class="ev-pill ${ev.delta>0?'bad':'good'}">紧张度 ${ev.before}→${ev.after}（${ev.delta>0?'+':''}${ev.delta} · ${esc(ev.tier||'')}）</span>`)
  }else if(ev.type==='foreign'){
   pills.push(`<span class="ev-pill warn">境外·${esc(ev.power||ev.field)} ${ev.delta>0?'+':''}${ev.delta}（${ev.before}→${ev.after}）</span>`)
  }else if(ev.type==='tick'){
   pills.push(`<span class="ev-pill">⏱ 时间推进 +${esc(ev.hours||ev.delta||6)}h</span>`)
  }else if(ev.type==='cost'&&ev.cost){
   pills.push(`<span class="ev-pill">消耗 ${esc(Object.entries(ev.cost).map(([k,v])=>k+v).join(' '))}</span>`)
  }
 }
 if(!cards.length&&!pills.length)return ''
 return `${cards.length?`<div class="ev-grid">${cards.join('')}</div>`:''}${pills.length?`<div class="ev-pills">${pills.join('')}</div>`:''}`
}

/**
 * 高亮正文里的成败词与数值增减（严格在 esc 转义后处理，防 XSS）
 */
function highlightReceiptText(raw){
 return esc(raw)
  .replace(/【(大?成功|通过|命中|联证生效|攻方突破[^】]*|大?失败|否决|反噬|未命中|守军固守[^】]*)】/g,(_,x)=>`<strong class="rf-verdict ${/失败|否决|反噬|未命中|守军/.test(x)?'bad':'good'}">${x}</strong>`)
  .replace(/((?:紧张度|合法性|政治资本|军警控制|秘密资金|态度|阴谋|威信|倾向|兵力|士气|战备)\s*)([+\-−]\d+%?)/g,(_,k,n)=>{
   const isNeg=/^[-−]/.test(n)
   const good=/紧张度|阴谋|战备/.test(k)?isNeg:!isNeg
   return `${k}<span class="rf-num ${good?'good':'bad'}">${n}</span>`
  })
}

/**
 * 将引擎回执数组智能去重并渲染为结构化通报卡片（警报/主席团暗流/电传/批复）+ 折叠原始骰点账本
 */
function renderReceiptFeed(receipts,events){
 if(!Array.isArray(receipts)||!receipts.length)return {apBadge:'',feedHtml:'',ledgerHtml:''}
 const hasEvents=Array.isArray(events)&&events.length>0
 const apList=[],feed=[],rawLedger=[]
 const isCoveredByCard=line=>{
  if(!hasEvents)return false
  return /^(?:d20\(|【先攻对抗】|\[军推|【技能·|【主席团唱票|【中央全会表决|【双规审查|\[黑料曝光\]|\[国丧时钟|\[局势紧张度|\[境外介入|\d+d\d+\[)/.test(line)
 }
 for(const item of receipts){
  const line=String(item||'').trim()
  if(!line)continue
  if(/^AP\s*[-−]\d+/i.test(line)){
   apList.push(line)
   rawLedger.push(line)
   continue
  }
  if(isCoveredByCard(line)){
   rawLedger.push(line)
   continue
  }
  // 1. 主席团动态 / 政敌暗流情报卡（按空白中点「 · 」精准分段，不误拆外国姓名中的间隔号）
  if(/^主席团动态\s+·\s+/.test(line)){
   const parts=line.split(/\s+·\s+/)
   const pair=parts[1]||''
   const [actor,target='']=pair.split(/\s*→\s*/)
   const tag=parts.length>=4?parts[2]:'幕后动向'
   const desc=parts.length>=4?parts.slice(3).join(' · '):(parts[2]||'')
   const badTag=/密谋|拆台|反水|背叛|打压|串联|突袭/.test(tag)
   feed.push(`<div class="rf-item rf-plot">
    <div class="rf-icon">🕵️</div>
    <div class="rf-main">
     <div class="rf-head">
      <span class="rf-tag ${badTag?'red':'gold'}">主席团暗流 · ${esc(tag.trim())}</span>
      <b class="rf-actors">${esc(actor.trim())}${target?` <em>→</em> ${esc(target.trim())}`:''}</b>
     </div>
     <div class="rf-body">${highlightReceiptText(desc.trim())}</div>
    </div>
   </div>`)
   continue
  }
  // 2. 红色警报 / 越权政变 / 反噬卡
  const headTag=line.match(/^【([^】]+)】\s*(.*)$/)
  const tagText=headTag?headTag[1]:''
  const restText=headTag?headTag[2]:line
  if(/越权|政变|反噬|伪造|警报|危机|落马|哗然|抓捕/.test(tagText||line)){
   feed.push(`<div class="rf-item rf-alert">
    <div class="rf-icon">🚨</div>
    <div class="rf-main">
     <div class="rf-head"><span class="rf-tag red">${esc(tagText||'中枢警报')}</span></div>
     <div class="rf-body">${highlightReceiptText(restText)}</div>
    </div>
   </div>`)
   continue
  }
  // 3. 地方 / 外交 / 舆论急电卡
  if(/地方|代表团|共和国|工潮|铁路|白令海|西欧|罗斯拉维亚|外交|电报/.test(tagText||line)){
   feed.push(`<div class="rf-item rf-wire">
    <div class="rf-icon">📡</div>
    <div class="rf-main">
     <div class="rf-head"><span class="rf-tag cyan">${esc(tagText||'地方与境外急电')}</span></div>
     <div class="rf-body">${highlightReceiptText(restText)}</div>
    </div>
   </div>`)
   continue
  }
  // 4. 暖金书记处批复 / 常规行动通报卡
  feed.push(`<div class="rf-item rf-memo">
   <div class="rf-icon">📜</div>
   <div class="rf-main">
    ${tagText?`<div class="rf-head"><span class="rf-tag gold">${esc(tagText)}</span></div>`:''}
    <div class="rf-body">${highlightReceiptText(restText)}</div>
   </div>
  </div>`)
 }
 const apBadge=apList.length?`<span class="rf-ap-pill">◆ ${esc(apList[0])}</span>`:''
 const feedHtml=feed.length?`<div class="rf-feed">${feed.join('')}</div>`:''
 const ledgerHtml=rawLedger.length?`<details class="raw-ledger"><summary>📋 原始掷骰与规则明细账本（${rawLedger.length} 条）</summary><div class="raw-ledger-body">${rawLedger.map(t=>`<div class="raw-line">${highlightReceiptText(t)}</div>`).join('')}</div></details>`:''
 return {apBadge,feedHtml,ledgerHtml}
}

function report(v){
 const blocks=v.blocks||[{type:'text',text:v.body}]
 const bios=blocks.filter(x=>x.type==='bio')
 function block(b){
 const t=esc(b.text)
 if(b.type==='bio')return b===bios[0]?info('履历与筹码　/　展开个人档案',bios.map(x=>'<p>'+esc(x.text)+'</p>').join('')):''
 if(b.type==='lead')return '<p class="lead">'+t+'</p>'
 if(b.type==='speech'){
  const tier=b.tier||(['gregory','kane','horn','lambert','moro','klaus','stone'].includes(b.id)?'presidium':b.id&&!['aide','guard','doctor','worker'].includes(b.id)?'npc':'aide')
  const badge=tier==='npc'?'<span class="talk-tier npc">中枢配角</span>':tier==='aide'?'<span class="talk-tier aide">副手 / 幕僚</span>':''
  const avatarHtml=b.id?`<img class="portrait" src="img/${esc(b.id)}.png" alt="${esc(b.name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'anon',textContent:this.alt?.[0]||'?'}))">`:`<span class="anon">${esc(b.name[0])}</span>`
  return `<div class="talk ${tier}">${avatarHtml}<div><div class="talk-head"><b>${esc(b.name)}</b>${badge}${b.mood?` <small>${esc(b.mood)}</small>`:''}</div><div>${t}</div></div></div>`
 }
 if(b.type==='cg')return `<figure>${img(b.id,'')}<figcaption>${t}</figcaption></figure>`
 if(b.type==='person')return `<div class="persondata"><b>${esc(b.label)}</b>${t.split('[').filter(Boolean).map(a=>'<div>'+a.replace(/\]/g,'').replace('|','　·　')+'</div>').join('')}</div>`
 return '<p>'+t+'</p>'
 }
 const deltaHtml=(v.deltas||[]).length
  ? `<div class="delta-strip">${v.deltas.map(d=>{const good=d.label==='紧张度'?d.delta<0:d.delta>0;return `<span class="delta-pill ${good?'good':'bad'}"><b>${esc(d.label)}</b> ${esc(d.from)} → ${esc(d.to)}</span>`}).join('')}</div>`
  : ''
 const cardsHtml=renderEventCards(v.events)
 const {apBadge,feedHtml,ledgerHtml}=renderReceiptFeed(v.receipts,v.events)
 const hasReceiptBox=!!(v.receipts?.length||cardsHtml)
 return `<article><div class="still">${v.cg?img(v.cg,''):''}<div class="subtitle"><div class="meta">${esc(v.location||'中央书记处')}　 /　${esc(v.time)}　${esc(v.mood)}${v.editedByDirector?'　·　🎬 导演已修订':''}</div><h2>${esc(v.title)}</h2></div></div><div class="paper">${v.action?'<small>上轮指令　/　'+esc(v.action)+'</small>':''}${blocks.map(block).join('')}</div></article>
 ${v.dispatch?.length?info('平行密电　/　仅玩家可见 · '+v.dispatch.length,v.dispatch.map(a=>'<div class="wire">'+esc(a).replace('|','<br>')+'</div>').join('')):''}
 ${hasReceiptBox?`<section class="box receipt"><div class="between receipt-top"><h3>${esc(deptLabel(g?.sd?.主角))}回执</h3><span class="receipt-chips">${apBadge}${(v.changes||[]).map(([k,n])=>'<span class="chip '+(k==='紧张度'?(n<0?'good':'bad'):(n>0?'good':'bad'))+'">'+esc(k)+(n>0?' +':' ')+esc(n)+'</span>').join('')}</span></div>${deltaHtml}${cardsHtml}${feedHtml}${ledgerHtml}</section>`:''}`
}

const LAB_PRESETS={
 all:{
  label:'★ 综合全览（全卡片）',
  text:`<scene location="联邦大厦" time="凌晨 03:28" mood="剑拔弩张" cg="federal_hall">红木会议桌两侧灯光骤暗，保卫部专员守在门外，各方同时摊牌。</scene>
<content>{露西娅·凯恩}：<kane|压低声音>“这份名单归保卫部封存。若书记处坚持越权动议，就别怪我们按战时条例接管走廊。”</kane></content>
<检定结算>@roll(主角,手腕,DC=13)</检定结算>
<检定结算>@init(主角) @init(露西娅·凯恩)</检定结算>
<检定结算>@skill(主角,厉声喝止,露西娅·凯恩)</检定结算>
<检定结算>@dmg(2d6+1) @heal(主角,1d6)</检定结算>
<检定结算>@wargame(节点=联邦大厦,方式=强攻,攻力=15,守力=12,地形=2)</检定结算>
<检定结算>@vote(推举治丧主席,范围=主席团)</检定结算>
<fed_dispatch>广播塔|值班室收到一封没有署名的紧急电报。</fed_dispatch>
<options>1. 顺势推进主席团正式唱票
2. 调动近卫军控制三号桥咽喉</options>`
 },
 combat:{
  label:'⚔️ 战斗轮专场',
  text:`<scene location="灰楼" time="深夜 23:40" mood="短兵相接" cg="gray_house">走廊尽头熄灭了半数顶灯，双方警卫的手同时按在了大衣内侧。</scene>
<content>{露西娅·凯恩}：<kane|冷笑>“你带着书记处的签令闯进灰楼，是打算在这里分出胜负？”</kane></content>
<检定结算>@init(主角) @init(露西娅·凯恩)</检定结算>
<检定结算>@skill(主角,厉声喝止,露西娅·凯恩)</检定结算>
<检定结算>@dmg(2d6+2) @heal(主角,1d6+2)</检定结算>
<检定结算>@purge(露西娅·凯恩,方式=双规审查)</检定结算>
<options>1. 趁对方失衡，立刻宣读双规隔离审查令
2. 稳住呼吸恢复体力，退回联邦大厦召集票数</options>`
 },
 wargame:{
  label:'🪖 首都军推专场',
  text:`<scene location="中央广播塔" time="凌晨 04:15" mood="红色警戒" cg="broadcast_tower">装甲输送车沿波托马克河岸展开，首都五大战略节点进入武装对峙态。</scene>
<content>{玛格丽特·霍恩}：<horn|冷静>“三号桥与电话总局必须在一小时内见分晓，否则地方代表专列进不了华盛顿。”</horn></content>
<检定结算>@wargame(节点=联邦大厦,方式=强攻,攻力=15,守力=12,地形=2)</检定结算>
<检定结算>@wargame(节点=广播塔,方式=断补,攻力=14,守力=10,地形=1)</检定结算>
<检定结算>@wargame(节点=三号桥,方式=策反,攻力=13,守力=11,地形=1)</检定结算>
<检定结算>@tension(变化=+12) @foreign(势力=西欧联盟,行动=暗中施压,变化=+8)</检定结算>
<options>1. 集中兵力强攻联邦大厦
2. 切断广播塔补给并封锁短波频道</options>`
 },
 vote:{
  label:'🏛 议场与唱票专场',
  text:`<scene location="联邦大厦" time="午后 14:10" mood="暗流汹涌" cg="federal_hall">七把高背橡木椅已坐满，书记员按下唱票铃，黑料卷宗被直接摊在红木长桌上。</scene>
<content>{维多利亚·兰伯特}：<lambert|审视>“程序可以走，但各席的政治条件与这份绝密账本，今天必须当场见个真章。”</lambert></content>
<检定结算>@roll(主角,威望,DC=13)</检定结算>
<检定结算>@leak(露西娅·凯恩,力度=2d6+4)</检定结算>
<检定结算>@vote(推举治丧主席,范围=主席团)</检定结算>
<options>1. 乘胜追击，宣布进入第七天中央全会筹备
2. 休会半小时，私下拉拢摇摆委员</options>`
 }
}

$('#lab').onclick=()=>{
 modal(`<div class="office"><h2>酒馆原文试算 · 规则与战报审查页</h2><small>使用档案 0${slot} 的副本独立掷骰，不调用模型、不改存档。点击下方预设可一键预览战斗轮、首都军推与唱票可视化卡片。</small><div class="lab-presets">${Object.entries(LAB_PRESETS).map(([k,p])=>`<button type="button" data-preset="${k}">${p.label}</button>`).join('')}</div><textarea id="raw" rows="8" maxlength="8000"></textarea><div class="between"><small>支持 @roll / @init / @skill / @dmg / @heal / @purge / @wargame / @vote 等全部规则宏</small><button class="red" id="preview">预览与试算 →</button></div><div id="out"></div></div>`)
 const runPreview=()=>task(async()=>{
  const v=await api('preview',{text:val('raw')})
  $('#out').innerHTML=report(v)+v.options.map(x=>'<p>◇ '+esc(x)+'</p>').join('')
  $('#out').scrollIntoView({block:'nearest'})
 })
 document.querySelectorAll('.lab-presets button').forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll('.lab-presets button').forEach(b=>b.classList.toggle('active',b===btn))
  $('#raw').value=LAB_PRESETS[btn.dataset.preset].text
  runPreview()
 })
 $('#preview').onclick=runPreview
 const firstBtn=document.querySelector('.lab-presets button[data-preset="all"]')
 if(firstBtn)firstBtn.click()
}

/**
 * 构建行动预览元数据（消耗、成功/失败结果与政治风险）
 */
function buildActionSpec(k){
 const h=g.sd.主角,p=h.政治资源,w=g.sd.世界状态
 const who=val('who'),bloc=val('bloc'),other=val('other'),region=val('region'),file=val('file'),node=val('node'),method=val('method')
 const target=who||region||file||bloc||other||(node?node+' · '+method:'')||'由当前局势判定'
 const apCost=k==='休整'||p.AP.当前===1?'1 AP（结算后推进 6 小时并回满 AP）':'1 AP'
 const dossier=file?h.机密档案库[file]:null
 const chain=dossier?(g.chains||[]).find(c=>c.name===dossier.证据链):null
 const specs={
  '自由讨论':{
   cost:'0 AP（场景与讨论轮，不消耗行动点，不推进 6 小时时钟）',
   ok:'可免费动身前往华盛顿各权力地标，并与目标委员无限次议论交谈、试探口风',
   fail:'无检定失败惩罚，也不会触发政敌暗动',
   risk:'不直接改写票数或数值；赶到现场谈妥条件后，请切回「行动轮」正式拍板'
  },
  '表决政敌议案':{
   cost:'0 AP（政敌突发提案即时表决，不耗行动点，不跳时间）',
   ok:'投反对并可耗 5 政资紧急拉拢 1 席翻盘；否决对方提案可得合法性 +5 且压制其阴谋 −12',
   fail:'若对方提案获 ≥ 4 票通过，将写入正式决议并对我方施加制约或扩大对方威信',
   risk:'面对派系分肥型提案，也可选择顺势投赞成换取对方态度 +14'
  },
  '应对危机':{
   cost:'0 AP（突发危机独立反应检定，成功不耗 AP）',
   ok:'化解突发审查或政敌突袭，压低幕后主使阴谋进度，保住本时段剩余行动点',
   fail:'危机处置受挫，损失合法性（若剩余 AP > 1 则周旋耗费 1 AP，绝不意外跳时段）',
   risk:'请根据你角色最高的核心四维（意志/威望/手腕/机密）选择最稳妥的应对方式'
  },
  '交易卷宗':{
   cost:apCost+'、1 份在库卷宗',
   ok:'交给第三方：提升态度并锁赞成票；交给当事人本人：私下摊牌要挟（过手腕，成则压阴谋 −15 并逼其表决投赞成）',
   fail:'对当事人摊牌失败会当场翻脸（态度 −14，紧张度 +4）；持伪造件要挟将反噬合法性 −8',
   risk:'原件交出后不可再公开，对方若已有未兑现承诺则无法重复交易'
  },
  '公开卷宗':{
   cost:apCost+'、1 份在库卷宗',
   ok:chain?.corroborated?'触发「'+chain.name+'」联证爆破！重创当事人威信、我方合法性 +8':'削弱当事人威信并触发各阵营舆论震荡',
   fail:dossier?.可能伪造||dossier?.伪造确认?'极高反噬风险：伪造破绽将导致我方合法性 −12！':'当事人态度暴跌 −15，彻底结怨',
   risk:dossier&&!dossier.已核验?'该卷宗尚未核验真伪，公开前建议先在档案室核验':'公开后原件归档失效，涉事派系将转向强硬对抗'
  },
  '核验卷宗':{
   cost:apCost,
   ok:'核实来源与底档，真实证据可信度大幅提升；若系伪造则提前揭穿',
   fail:'未能调出原始底档，可信度维持原状',
   risk:'低风险情报动作，可有效防止公开伪造卷宗带来的威信反噬'
  },
  '销毁卷宗':{
   cost:apCost+'、1 份在库卷宗',
   ok:'永久销毁敏感或伪造证据，局势紧张度 −4',
   fail:'无检定失败风险（必定成功）',
   risk:'销毁后原件不可恢复，可能错失未来证据链拼合机会'
  },
  '起草修正案':{
   cost:apCost+'、5 政治资本',
   ok:'写入预设条件或你在输入框自拟的交换条款，目标态度 +16 且下次表决获得强力加成',
   fail:'条款被批缺乏诚意，目标态度 −4',
   risk:'满足一方条件可能引发其对立阵营委员当场抗议（态度 −7）'
  },
  '缔结同盟':{
   cost:apCost+'、8 政资（态度 < 0 脆弱同盟需 10 政资）',
   ok:'缔结限时同盟（支持输入框自写盟约条件），态度 +16~20，表决额外 +12 倾向',
   fail:'政治资本仍会扣除，且目标态度 −6',
   risk:'同盟按实际行动轮计时（0 AP 讨论不消耗盟约轮数），态度跌破底线或期满解体'
  },
  '议场发言':{
   cost:apCost,
   ok:'在主席团公开发声定调，目标态度 +12 并促使各席表态',
   fail:'发言反遭打断质疑，目标态度 −4',
   risk:'所有在任委员均会听见并记录，可能激发隐蔽反对派联合'
  },
  '游说委员':{
   cost:apCost,
   ok:'私下达成妥协共识，态度 +18、信任提升',
   fail:'谈话不欢而散，态度 −5',
   risk:'私下往来不会直接暴露，但政敌仍可能在背后暗算'
  },
  '调查政敌':{
   cost:apCost,
   ok:'压制目标阴谋 −22，按证据链获取新卷宗并揭示秘密同僚往来',
   fail:'未查获实证，空耗 1 AP',
   risk:'高阴谋政敌可能察觉风声并加速串联'
  },
  '争取地方':{
   cost:apCost,
   ok:'回应地方诉求，该共和国代表团倾向 +26、忠诚度 +10',
   fail:'地方代表敷衍推诿，倾向 −6',
   risk:'仅改善单团政治意向，若当地爆发工潮/铁路危机需同步稳控'
  },
  '地方稳控':{
   cost:apCost+'、5 政治资本',
   ok:'解除当地危机，全面拉升工业/工人/铁路/忠诚度，倾向 +14、紧张度 −4',
   fail:'地方官僚拖延塞责，工人情绪下滑',
   risk:'需耗费 5 政治资本，适合用于化解罢工与进京受阻危机'
  },
  '拉拢票仓':{
   cost:apCost,
   ok:'指定系统或地方联合票仓倾向 +18',
   fail:'游说遇冷，票仓倾向 −4',
   risk:'为第七天中央全会 120 席表决提前蓄票'
  },
  '主席团表决':{
   cost:apCost,
   ok:'留空=表决主线授权（≥4票解锁第7天全会）；填入文字=自拟约束决议（如当代理主席、限制内务部须报批），通过后规则与 AI 双重生效',
   fail:'议案未过半，暴露我方票数短板（不会撤销已取得的主线授权）',
   risk:'表决受政敌盟约、已兑现修正案与卷宗交易共同影响，将逐席唱票'
  },
  '全会表决':{
   cost:apCost,
   ok:'在 120 席中央全会获得 ≥ 61 票即正式接任最高主席（第 5 天起即可提前召开）',
   fail:'未过半线，痛失接班窗口',
   risk:'第 5–6 天提前召开紧急全会将导致紧张度 +8 且全会倾向 −10；第 7 天为无惩罚正式全会'
  },
  '隔离审查':{
   cost:apCost,
   ok:'依主席团授权或已核验实证可合法双规对手；无授权也可强行越权抓捕',
   fail:'行动受阻未能拿下目标',
   risk:'无授权且无实证越权抓人将引发中枢哗然：合法性 −14、紧张度 +14、未结盟委员态度 −12'
  },
  '白令海威慑':{
   cost:apCost,
   ok:'对白令海峡/罗斯拉维亚提升战备姿态，转移国内焦点并拉升军方代表团倾向 +8',
   fail:'无检定失败风险（必定生效）',
   risk:'局势紧张度 +4、罗斯拉维亚战备 +12，过度升级可能引发边境危机'
  },
  '军推':{
   cost:apCost,
   ok:'夺取或策反首都关键封锁节点（随时可强行掀桌）',
   fail:'行动受阻，局势进一步恶化',
   risk:w.局势紧张度<60?'⚠️ 当前紧张度 < 60，强行军推属公然政变：立刻紧张度 +18、合法性 −15、未结盟委员态度 −10！':'高烈度危机动作，直接影响首都控制权与结局走向'
  }
 }
 const s=specs[k]||{cost:apCost,ok:'按规则检定推进局势并更新对应资源或关系',fail:'检定失利，可能损失态度或推进倒计时',risk:'请结合当前日程与右侧政局状态综合判断'}
 return {k,target,dossier,chain,...s}
}

/**
 * 中央书记处工作台顶部日程与态势横幅
 */
function workbenchBar(){
 const sch=g.schedule,w=g.sd.世界状态
 if(!sch)return ''
 const cur=sch.current||sch.items[0]
 const crisisCount=(g.provinces||[]).filter(p=>p.crisis&&p.crisis!=='局势暂稳').length
 return `<section class="workbench-bar">
  <div class="wb-head">
   <div><span class="meta">中央${esc(deptLabel(g.sd.主角))}工作台 · 第 ${sch.day} 天 · ${esc(sch.time)}</span><div class="wb-stage"><b>${esc(cur.title)}</b><small>${esc(cur.place)} — ${esc(cur.desc)}</small></div></div>
   <div class="wb-quick"><span class="chip">待处地方危机 ${crisisCount}</span><button onclick="bulletin()">多源简报 & 日程</button>${!g.end&&cur.suggest?`<button class="red" onclick="delegate('${esc(cur.suggest)}')">按日程处理：${esc(cur.suggest)}</button>`:''}</div>
  </div>
  <div class="wb-timeline">${sch.items.map((it,idx)=>`<button class="wb-step ${it.status}" onclick="bulletin()" title="${esc(it.desc)}"><span>0${idx+1}</span><b>${esc(it.title.split(' · ')[0])}</b><small>${esc(it.title.split(' · ')[1]||it.time)}</small></button>`).join('')}</div>
 </section>`
}

function undoTurn(){
 if(!g?.canUndo)return
 if(!confirm('确定回退到第 '+(g.turn-1)+' 轮？本轮剧情、掷骰结果与状态变动将被撤销。'))return
 task(async()=>{
  $('#notice').textContent='正在回退至第 '+(g.turn-1)+' 轮…'
  g=await api('undo',{id:g.id,turn:g.turn})
  play()
  flashTransition('已回退至上一轮','已恢复第 '+g.turn+' 轮行动前的完整存档状态','gold')
 })
}

function toggleDirector(force){
 directorOpen=typeof force==='boolean'?force:!directorOpen
 renderDirectorDrawer()
}

function renderDirectorDrawer(){
 let el=$('#directorDrawer')
 if(!directorOpen||!g){el?.remove();return}
 if(!el){el=document.createElement('aside');el.id='directorDrawer';document.body.appendChild(el)}
 const target=g.log[currentLogIndex]||g.log.at(-1)
 const msgs=g.directorChat||[]
 const isDemo=data?.config?.mode==='demo'
 el.innerHTML=`<div class="dir-head">
  <div><div class="meta">OOC 元叙事控制台 · 0 AP</div><h3>🎬 导演室（直改原文）</h3></div>
  <button type="button" id="dirClose">关闭 ×</button>
 </div>
 <div class="dir-target"><span>当前锚定：第 ${currentLogIndex} 轮 · ${esc(target?.title||'')}</span><small>支持直接重写原文、修穿帮、改摘要，且可一键「回退上一轮」撤销</small></div>
 ${isDemo?'<div class="dir-warn">当前为本地演示模式，需接入外部大模型才可与导演对话。<button type="button" id="dirOpenCfg">去配置模型</button></div>':''}
 <div class="dir-log" id="dirLog">${msgs.length?msgs.map(m=>`<div class="dir-msg ${m.role}"><div class="dir-role">${m.role==='user'?'你（场外导演指令）':'幕后导演 AI'}${Number.isInteger(m.logIndex)?' · 第 '+m.logIndex+' 轮':''}</div><div class="dir-txt">${esc(m.text)}</div>${m.applied?.length?`<div class="dir-patches">${m.applied.map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>`:''}</div>`).join(''):'<div class="dir-empty">在这里你可以直接以「场外编剧」身份和导演 AI 对话：<br>• 指出剧情逻辑漏洞、人物地点穿帮（如未抵京却出场）<br>• 要求修正某位委员的 OOC 语气或压缩水词<br>• 导演会自动调用内置修订指令直接替换左侧正文，并保留回退快照</div>'}</div>
 <div class="dir-quick">
  <button type="button" data-q="检查本轮正文的人物地点与逻辑穿帮，修正后直接输出完整重写原文，并同步校对记忆摘要。">修逻辑/地点穿帮</button>
  <button type="button" data-q="本轮部分人物台词偏 OOC，请严格按人设与冷战政治实录腔重写本轮原文。">修人设 OOC</button>
  <button type="button" data-q="压缩本轮正文里的水词与解释腔，保留冷峻细节与核心冲突，直接重写原文。">去水词收节奏</button>
  <button type="button" data-q="先不要改原文，帮我分析一下目前各派伏笔和逻辑有没有隐患。">仅讨论不改文</button>
 </div>
 <div class="dir-input">
  <textarea id="dirText" rows="3" placeholder="向导演提出修改意见（如：凯恩这句太出戏，改成冷峻官腔并重写原文；Ctrl+Enter 发送）"></textarea>
  <button type="button" class="red" id="dirSend" ${isDemo?'disabled':''}>发送给导演 →</button>
 </div>`
 $('#dirClose').onclick=()=>toggleDirector(false)
 if($('#dirOpenCfg'))$('#dirOpenCfg').onclick=()=>$('#models').click()
 el.querySelectorAll('.dir-quick button').forEach(b=>b.onclick=()=>{$('#dirText').value=b.dataset.q;$('#dirText').focus()})
 const logBox=$('#dirLog');if(logBox)logBox.scrollTop=logBox.scrollHeight
 const sendDir=()=>task(async()=>{
  const message=val('dirText').trim()
  if(!message)throw Error('请输入给导演的意见')
  $('#notice').textContent='导演 AI 正在审稿与修订原文…'
  const prevLen=g.directorChat?.length||0
  g=await api('director',{id:g.id,turn:g.turn,logIndex:currentLogIndex,message})
  const latestReply=g.directorChat?.at(-1)
  play(currentLogIndex)
  renderDirectorDrawer()
  if(latestReply?.applied?.length){
   flashTransition('导演室已完成修订',latestReply.applied.join(' · ')+'（可随时点击回退撤销）','gold')
  }else if((g.directorChat?.length||0)>prevLen){
   flashTransition('导演 AI 已回复','本次仅作元叙事讨论，未改动原文','gold')
  }
 })
 $('#dirSend').onclick=sendDir
 $('#dirText').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(!isDemo)sendDir()}}
}

function play(i=g.log.length-1){
 currentLogIndex=i
 const s=g.sd,h=s.主角,w=s.世界状态,v=g.log[i],past=i!==g.log.length-1
 document.body.classList.add('reading')
 document.body.dataset.day=String(w.天数||1)
 document.body.classList.toggle('crisis-alert',w.局势紧张度>=65||!!s.待处理事件)
 const undoBtn=`<button type="button" onclick="undoTurn()" ${g.canUndo?'':'disabled'} title="${g.canUndo?'撤销最近一轮或导演修订（可连续回退 '+g.undoCount+' 轮）':'当前已在最早可回退节点'}">↶ 回退上一轮${g.canUndo?' ('+g.undoCount+')':''}</button>`
 const dirBtn=`<button type="button" onclick="toggleDirector()" title="在右侧开启元叙事导演室，直接要求 AI 修正逻辑并改写原文">🎬 导演室</button>`
 const hasCrisis=!!s.待处理事件
 const pm=g.pendingMotion||null
 const canPlenum=!!(g.auth&&w.天数>=5)
 const defaultKind=pm?'表决政敌议案':hasCrisis?'应对危机':'自由讨论'
 const pmSponsorObj=pm?data.people.find(p=>p.姓名===pm.sponsor):null
 const pmBox=pm?`<div class="rival-motion-box">${pmSponsorObj?img(pmSponsorObj.id):''}<div><b>🏛 政敌突发提案（0 AP 即时表决）· ${esc(pm.sponsor)} 动议《${esc(pm.title)}》</b><p>${esc(pm.text)}</p><small>${esc(pm.passHint||'请在下方选择反对/赞成/弃权，可耗 5 政资紧急拉拢 1 席。')}</small></div></div>`:''
 const crisisBox=hasCrisis?`<div class="crisis-alert-box"><b>🚨 突发危机 · 需先进行反应检定（0 AP）</b><p>${esc(s.待处理事件)}</p><small>已自动切至「应对危机」：成功则化解危机并保住剩余 AP，失败才会承受合法性或时间代价。</small></div>`:''
 const specialBtns=(pm?`<button type="button" class="qa-pill special-crisis" data-kind="表决政敌议案"><b>🏛 表决政敌议案</b><small>0 AP · 即时唱票</small></button>`:'')+(hasCrisis?`<button type="button" class="qa-pill special-crisis" data-kind="应对危机"><b>🚨 应对危机</b><small>0 AP · 反应检定</small></button>`:'')+(canPlenum?`<button type="button" class="qa-pill special-plenum" data-kind="全会表决"><b>🏆 召开全会表决</b><small>${w.天数<7?'提前紧急全会':'最终接班决战'}</small></button>`:'')
 $('main').innerHTML=`<div class="between rail"><div class="meta">档案 0${slot}　/　${esc(w.当前阶段)}　/　${past?'回看第 '+i+' 轮 · 侧栏为当前局势':'第 '+esc(g.turn)+' 轮'}</div><div><button onclick="play()">最新进度 · 第 ${esc(g.turn)} 轮</button> ${undoBtn} ${dirBtn} ${past||g.end?'':'<button class="red" onclick="document.getElementById(\'choice\').scrollIntoView({behavior:\'smooth\'})">拟定指令 ↓</button>'}</div></div>${past?'':guideBanner()}${politicalTools()}<div class="two"><div>${report(v)}
 ${past?'<button onclick="play()">返回最新进度</button>':g.end?`<section class="box"><div class="between"><h2>${esc(g.end)}</h2>${g.canUndo?'<button type="button" class="red" onclick="undoTurn()">↶ 回退上一轮重选</button>':''}</div></section>`:`<section id="choice" class="box"><div class="between"><h2>拟定${esc(deptLabel(h))}指令</h2><span class="ap-pill-badge">剩余 ${h.政治资源.AP.当前}/3 AP</span></div>${pmBox}${crisisBox}<div class="choice-hint">${esc(nextStepHint())}</div>${v.options.map((o,k)=>`<button class="opt" data-k="${k}">0${k+1}　${esc(o)}</button>`).join('')}<div class="core-grid">${specialBtns}${CORE_QUICK_ACTIONS.map(([k,label,sub,tip])=>`<button type="button" class="qa-pill" data-kind="${esc(k)}" title="${esc(tip)}"><b>${esc(label)}</b><small>${esc(sub)}</small></button>`).join('')}</div><textarea id="text" rows="3" placeholder="输入行动，或点选上方建议后修改。"></textarea><div class="row" id="args"></div><details id="advActions" class="adv-drawer"><summary>展开专业 / 掀桌指令（卷宗 · 地方 · 外交 · 军推 · 1v1 技能）</summary><div class="adv-inner">${field('全部 28 项指令（已分组）',renderKindSelect(defaultKind))}</div></details><div id="actionPreview"></div><div class="between"><small>${data.config.mode==='demo'?'本地演示模式 · 建议点选明确按钮':'已接入模型叙事'} · 自动存档</small><button class="red" id="send">发起讨论（0 AP）→</button></div></section>`}</div>${status()}</div>
 ${past||g.end?'':`<div class="mobile-dock"><button onclick="meeting()">会议厅</button><button onclick="$('#map').click()">地图</button><button onclick="vault()">档案室</button><button onclick="bulletin()">简报</button><button class="red" onclick="document.getElementById('choice').scrollIntoView({behavior:'smooth'})">下达指令</button></div>`}`
 if($('#hideGuide'))$('#hideGuide').onclick=()=>{try{localStorage.setItem('fed197x_guide_hide','1')}catch{}$('#guideBanner')?.remove()}
 if(directorOpen)renderDirectorDrawer()
 window.scrollTo(0,0);if(!$('#kind'))return
 function syncQuickPills(){
  const cur=val('kind'),isDis=cur==='自由讨论',isCri=cur==='应对危机',isRm=cur==='表决政敌议案'
  const pillMatch=cur==='缔结同盟'?'游说委员':cur
  document.querySelectorAll('.qa-pill').forEach(b=>b.classList.toggle('active',b.dataset.kind===pillMatch))
  if(!CORE_KIND_SET.has(cur)&&$('#advActions'))$('#advActions').open=true
  const ap=h.政治资源.AP.当前
  const sendBtn=$('#send')
  if(sendBtn){
   if(isRm)sendBtn.textContent='🏛 立刻表决政敌议案（0 AP）→'
   else if(isCri)sendBtn.textContent='🚨 应对危机（0 AP 反应检定）→'
   else if(isDis){
    const pl=val('place')
    sendBtn.textContent=pl&&pl!==w.地点?'动身前往'+pl+'并交谈（0 AP）→':'发起讨论（0 AP）→'
   }
   else if(cur==='休整'||ap===1)sendBtn.textContent='⚠️ 执行'+cur+'（将推进 +6h）→'
   else sendBtn.textContent='执行'+cur+'（1 AP）→'
  }
 }
 function args(){
 const k=val('kind'),arg=(a,b,c)=>field(a,sel(b,c))
 $('#text').placeholder=k==='表决政敌议案'?'补充你在红木长桌上的当场反驳或表态发言（可选，本轮 0 AP 立即逐席唱票）。':k==='应对危机'?'描述你如何反驳、周旋或亮出底牌化解眼前危机（可选，将按下方所选属性过 0 AP 反应检定）。':k==='主席团表决'?'留空=表决主线「推举治丧主席」授权；输入文字=自拟决议（如：限制保卫部须报批 / 写入修正案 / 对凯恩合法立案审查 / 推举代理主席），AI与规则将自动识别并执行！':k==='自由讨论'?'输入想讨论或质询的话，或选右侧地点直接动身前往（0 AP，不跳时间）。':k==='自由行动'?'直接用自然语言下达任意政令、外交、放风或布局，并选下方主检定属性（耗 1 AP）。':k==='游说委员'||k==='缔结同盟'?'输入你想向对方提出的条件或承诺（若勾选「同时提议结盟」，将写入正式盟约条款）。':'补充本轮行动的具体话术或要求（可选）。'
 const unusedFiles=Object.keys(h.机密档案库).filter(x=>!h.机密档案库[x].已使用&&!h.机密档案库[x].已销毁)
 const placeOpts=[['','保持原地（当前：'+(w.地点||'中央书记处')+'）'],...SCENE_PLACE_LIST.map(p=>[p,p+(p===w.地点?'（当前）':'')])]
 const discussWhoOpts=[['全体在场','全体在场委员（仅与同处「'+(w.地点||'当前地点')+'」者面对面议事）'],...Object.keys(s.主席团成员).map(n=>{const loc=g.seats?.[n]?.location||'联邦大厦';const same=loc===(w.地点||'一号官邸');return [n,n+'（'+(same?'同场 · '+loc:loc+' · 红机专线')+'）']})]
 const curWho=val('who')||Object.keys(s.主席团成员)[0]
 const allyToggle=(k==='游说委员'||k==='缔结同盟')?`<label class="inline-check"><input type="checkbox" id="allySwitch" ${k==='缔结同盟'?'checked':''}> 同时正式提议结盟（耗 8~10 政资）</label>`:''
 const lobbyOpts=[['','不额外拉票（省 5 政资）'],...Object.keys(s.主席团成员).filter(n=>s.主席团成员[n].状态==='在任'&&n!==g.pendingMotion?.sponsor).map(n=>[n,'紧急拉拢 '+n.split('·').at(-1)+'（耗 5 政资）'])]
 $('#args').innerHTML=
  (k==='表决政敌议案'?arg('我方表态','voteChoice',[['反对','反对（力阻对方提案通过）'],['赞成','赞成（顺水推舟换妥协）'],['弃权','弃权（观望避锋芒）']])+arg('会前紧急拉票','lobbyTarget',lobbyOpts):'')+
  (k==='应对危机'?arg('应对属性（反应检定）','stat',CRISIS_STATS):k==='自由行动'?arg('主检定属性','stat',FREE_ACTION_STATS):'')+
  (k==='自由讨论'?arg('讨论对象','who',discussWhoOpts):['议场发言','起草修正案','缔结同盟','交易卷宗','技能','先攻','调查政敌','隔离审查','游说委员','自由行动'].includes(k)?arg('对象','who',Object.keys(s.主席团成员),curWho):'')+
  allyToggle+
  (k==='自由讨论'?arg('前往地点（0 AP 移动）','place',placeOpts):'')+
  (['拉拢票仓'].includes(k)?arg('票仓','bloc',data.blocs):'')+
  (k==='接触配角'?arg('配角','other',data.npc.map(a=>a.name)):
   k==='技能'?arg('技能','skill',Object.keys(h.技能)):
   ['争取地方','地方稳控'].includes(k)?arg('代表团','region',g.provinces.map(p=>p.name)):
   ['交易卷宗','公开卷宗','核验卷宗','销毁卷宗'].includes(k)?arg('卷宗','file',unusedFiles.length?unusedFiles:['（无在库卷宗）']):
   k==='军推'?arg('节点','node',['联邦大厦','广播塔','电话总局','灰楼','三号桥'])+arg('方式','method',['强攻','断补','策反']):'')
 if($('#who')&&curWho&&k!=='自由讨论'&&[...$('#who').options].some(o=>o.value===curWho))$('#who').value=curWho
 if($('#allySwitch'))$('#allySwitch').onchange=()=>{$('#kind').value=$('#allySwitch').checked?'缔结同盟':'游说委员';syncQuickPills();previewAction()}
 syncQuickPills()
 }
 function previewAction(){
  const spec=buildActionSpec(val('kind'))
  const warnClass=spec.dossier&&(spec.dossier.可能伪造||spec.dossier.伪造确认)?'warn':''
  $('#actionPreview').innerHTML=`<div class="ap-compact"><span class="ap-tag">${esc(spec.k)} · ${esc(spec.cost)}</span><span><b>效果：</b>${esc(spec.ok)}</span><span class="${warnClass}"><b>提示：</b>${esc(spec.risk)}</span></div>`
 }
 $('#kind').onchange=()=>{args();previewAction()}
 $('#args').onchange=()=>{syncQuickPills();previewAction()}
 document.querySelectorAll('.qa-pill').forEach(b=>b.onclick=()=>{$('#kind').value=b.dataset.kind;args();previewAction()})
 args();previewAction()
 document.querySelectorAll('.opt').forEach(el=>el.onclick=()=>{
  const txt=v.options[+el.dataset.k]||''
  $('#text').value=txt;$('#text').focus()
  $('#kind').value=/^(继续追问|试探|询问|和.+谈|与.+讨论)/.test(txt)?'自由讨论':'自由行动'
  args();previewAction()
 })
 $('#send').onclick=()=>task(async()=>{
 $('#notice').textContent='正在推演第 '+(g.turn+1)+' 轮…'
 const b=Object.fromEntries('kind text who bloc other skill file node method region place stat voteChoice lobbyTarget'.split(' ').map(k=>[k,val(k)]))
 const prevDay=g.sd.世界状态.天数
 g=await api('turn',{...b,id:g.id,turn:g.turn,who:b.who||Object.keys(s.主席团成员)[0],bloc:b.bloc||data.blocs[0]})
 const latest=g.log.at(-1)
 play()
 showDeltaToasts(latest.deltas)
 if(latest.kind==='公开卷宗')flashTransition('绝密卷宗已公开','红色印章落印 · 舆论与主席团震动','red')
 else if(latest.kind==='起草修正案')flashTransition('议案修正案已提交','主席团条款更新 · 政治压力重新洗牌','gold')
 else if(latest.kind==='先攻')flashTransition('先攻判定完成','双方已展开 1v1 先手对峙','gold')
 else if(latest.kind==='技能')flashTransition('战术技能已结算','交锋战报与目标状态已更新','red')
 else if(latest.kind==='隔离审查')flashTransition('双规隔离审查已执行','中枢震动 · 请查看回执检定卡','red')
 else if(latest.kind==='军推'){flashTransition('首都军事推演战报回传','五大战略节点兵力与控制态势已更新','red');if(typeof wargamePanel==='function')wargamePanel(true)}
 else if(latest.kind==='议场发言')meeting(false)
 else if(latest.kind==='主席团表决'||latest.kind==='表决政敌议案')meeting(true)
 else if(latest.kind==='全会表决')meeting(false)
 else if(prevDay&&prevDay!==g.sd.世界状态.天数){flashTransition('国丧进入第 '+g.sd.世界状态.天数+' 天','《真理灯塔报》清晨版已印制完成','gold');bulletin()}
 })
}
$('#home').onclick=()=>task(home);task(home)

$('#book').insertAdjacentHTML('beforebegin','<button id="map">联邦地图</button>')
$('#map').onclick=()=>{
 const points=[[592,185],[469,353],[349,207],[137,254],[632,210]]
 const labels=[[586,146],[469,396],[348,185],[136,198],[684,243]]
 const colors=['#96654a','#716147','#526f68','#495d70','#c24732']
 const current=document.body.classList.contains('reading')?g:null
 const local=current?.sd.地方与部门票仓['地方工业诸侯']
 if(current)flashTransition('联席电报室 · 联邦态势图','已接入四大加盟共和国动态电传信号','gold')
 modal(`<div id="atlas"><div class="meta">联邦地理与动态态势　/　1974</div><h2>四个共和国与首都特区</h2><small>架空行政区划　·　地方 26 席　/　中央 94 席${local?'　·　地方联合票仓倾向 '+esc(local.倾向):''}</small>
 <svg viewBox="0 0 820 522" role="img" aria-label="联邦各区和首府，阿拉斯加和夏威夷位于左下插图">
 <defs><pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M0 36V0H36" fill="none" stroke="#ffffff11"/></pattern></defs>
 <rect width="820" height="522" fill="url(#grid)"/>
 ${data.shapes.map((d,i)=>`<path d="${d}" fill="${colors[i]}" stroke="#151d20" stroke-width="0.8" data-area="${i}"/>`).join('')}
 <path d="${data.lakes}" fill="#151e23" stroke="#738792" stroke-width=".8" pointer-events="none"/>
 ${data.regions.map((r,i)=>{const prov=current&&i<4?current.provinces[i]:null;const hasCrisis=prov&&prov.crisis&&prov.crisis!=='局势暂稳';return `<g data-area="${i}"><line x1="${points[i][0]}" y1="${points[i][1]}" x2="${labels[i][0]}" y2="${labels[i][1]-7}" stroke="#ebd7ae"/>${hasCrisis?`<circle class="pulse-ring" cx="${points[i][0]}" cy="${points[i][1]}" r="14" fill="none" stroke="#ff6c57" stroke-width="2"/>`:''}<circle cx="${points[i][0]}" cy="${points[i][1]}" r="${i===4?8:5}" fill="${i===4?'#fb6351':hasCrisis?'#ff865c':'#ffe4ad'}" stroke="#231d1a" stroke-width="2"/><text x="${labels[i][0]}" y="${labels[i][1]}" text-anchor="middle">${r.city}</text>${hasCrisis?`<text x="${labels[i][0]}" y="${labels[i][1]+18}" text-anchor="middle" class="crisis-tag">▲ ${esc(prov.crisis.slice(0,8))}</text>`:''}</g>`}).join('')}
 <text x="25" y="507" class="inset">阿拉斯加　 /　 夏威夷　　缩放插图</text>
 </svg>
 <div class="areas">${data.regions.map((r,i)=>{const prov=current&&i<4?current.provinces[i]:null;const warn=prov&&prov.crisis&&prov.crisis!=='局势暂稳'?' ▲':'';return `<button data-area="${i}">${r.zone}　${r.seats?r.seats+' 席':'特区'}${warn}</button>`}).join('')}</div>
 <div id="region"></div><small>底图 Natural Earth · 州界用作分区参考，人口及政治设定均为虚构。四地动态指标随国丧与紧张度实时演化。</small></div>`)
 function show(i){
 const r=data.regions[i]
 document.querySelectorAll('[data-area]').forEach(el=>el.classList.toggle('active',Number(el.dataset.area)===i))
 $('#region').innerHTML=`<div class="between"><h3>${r.name}　·　${r.city}</h3><em>${r.pop} 万人　 /　 ${r.seats} 地方席</em></div><small>${r.trade}</small><p>${r.note}</p>${current?provincePanel(i):''}`
 }
 document.querySelectorAll('[data-area]').forEach(el=>el.onclick=()=>show(+el.dataset.area))
 show(current?0:4)
}
