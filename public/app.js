const $=q=>document.querySelector(q),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),val=id=>$('#'+id)?.value
const img=(id,cl='portrait')=>`<img class="${cl}" src="img/${esc(id)}.png" alt="">`
const sel=(id,a,v)=>`<select id="${id}">${a.map(x=>{let [k,n]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`}).join('')}</select>`
const field=(name,t)=>`<label>${name}${t}</label>`,info=(title,t)=>`<details><summary>${esc(title)}</summary>${t}</details>`
let data,g,slot=1,index=0,busy=false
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
$('#models').onclick=()=>{
 const c=data.config
 modal(`<h2>叙事与政敌</h2>${field('推演方式',sel('mode',modes,c.mode))}<small>多代理每轮最多 8 次请求。启用模型后，剧情、设定与行动会发往下方服务。密钥仅保留在本次服务进程。</small>${['url','model','agent','key'].map((k,i)=>field(['OpenAI 兼容接口根地址（含 /v1）','叙事模型','政敌及意图模型（留空复用）','API Key'][i],`<input id="${k}" type="${k==='key'?'password':'text'}" value="${esc(c[k])}" placeholder="${k==='key'&&c.hasKey?'已设置，留空沿用':''}">`)).join('')}<label><input id="clear" type="checkbox"> 清除此进程中的密钥</label>
 <div class="row">${field('基调',sel('tone',[['realist','冷峻写实'],['thriller','铁幕悬疑'],['anime-ensemble','二次元群像']],c.tone))}${field('文风',sel('style',[['chronicle','政治实录'],['noir','密室谍战'],['epic','宏大群像']],c.style))}${field('视角',sel('pov',[['second','第二人称'],['third','第三人称']],c.pov))}${field('难度',sel('difficulty',[['normal','常轨'],['hard','高压'],['story','剧情']],c.difficulty))}</div><br><button id="apply" class="red">应用设置</button> <button id="test">测试叙事模型</button> <button id="testAgent">测试政敌模型</button><p id="feedback"></p>`)
 for(const id of ['test','testAgent'])$('#'+id).onclick=()=>task(async()=>{
 const cfg={url:val('url').trim()||c.url,model:val('model').trim(),agent:val('agent').trim(),key:val('key').trim(),clear:$('#clear').checked,testAgent:id==='testAgent'}
 if(!cfg.model)throw Error('请输入叙事模型')
 if(cfg.clear)cfg.key=''
 $('#feedback').textContent='正在发送一条测试请求…'
 try{await api('test',{cfg});$('#feedback').textContent=(cfg.testAgent?'政敌':'叙事')+'模型已返回有效 JSON，请应用设置'}catch(e){$('#feedback').textContent=e.message}
 })
 $('#apply').onclick=()=>task(async()=>{
 let cfg=Object.fromEntries('url model agent key mode tone style difficulty pov'.split(' ').map(k=>[k,val(k).trim()]))
 if(cfg.mode!=='demo'&&!cfg.model)throw Error('请输入模型名称')
 if(!cfg.url)cfg.url=c.url
 if(new URL(cfg.url).origin!==new URL(c.url).origin&&!cfg.key)$('#clear').checked=true
 cfg.clear=$('#clear').checked;data.config=await api('config',{cfg});$('dialog').close();modeName();if($('#send'))$('#send').previousElementSibling.textContent=modes.find(x=>x[0]===cfg.mode)[1]+' · 自动存档'
 })
}
function modeName(){$('#models').textContent=modes.find(a=>a[0]===data.config.mode)[1]+' ⚙'}

async function home(){
 data=await api('init');modeName()
 document.body.classList.remove('reading','crisis-alert')
 document.body.removeAttribute('data-day')
 const hostBadge=data.hostMode==='web-static'?'网页直链引擎 · 浏览器存档':'本机服务 · 本地文件存档'
 $('main').innerHTML=`<div class="between top"><div><div class="meta">中央书记处　/　机密人事卷宗 · ${hostBadge}</div><h1>七日国丧 <i>谁将接掌联邦？</i></h1></div><div class="row tight">${sel('slot',data.slots.map((n,i)=>[i+1,'档案 0'+(i+1)+'　'+n]),slot)}<button id="load">继续本局 →</button><button id="exportSave" title="导出当前槽位存档 JSON">导出</button><button id="importSave" title="从 JSON 文件导入到当前槽位">导入</button><input id="importFile" type="file" accept=".json" hidden></div></div>
 <div class="desk"><section id="person"></section><section class="sign"><div class="meta">入局授权书　/　03 · 17</div><h2>签署任命</h2><p>1974 年，华盛顿。卡尔·维尔纳猝逝，遗嘱下落不明。争取主席团四票，在第七天赢得全会过半支持。</p>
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

function renderDossiersPanel(lib,pacts){
 const docs=Object.entries(lib||{})
 const docHtml=docs.length?docs.map(([k,v])=>{
  const st=v.状态||(v.已销毁?'已销毁':v.已使用?'已处置':'在库')
  const cls=st==='在库'?'ok':st==='已销毁'?'muted':'warn'
  return `<div class="sb-doc ${cls}"><div class="sb-doc-head"><b>${esc(k)}</b><div><span class="sb-pill ${cls}">${esc(st)}</span><span class="sb-pill cred">${esc(v.可信度??60)}%</span></div></div><p>${esc(v.摘要||'')}</p></div>`
 }).join(''):'<div class="sb-empty">暂无在库机密卷宗</div>'
 const pactList=Object.entries(pacts||{})
 const pactHtml=pactList.length?`<div class="sb-pacts"><div class="sb-subhead">密室承诺</div>${pactList.map(([k,v])=>`<div class="sb-pact"><b>${esc(k.split('·').at(-1))}</b><span>${esc(v)}</span></div>`).join('')}</div>`:''
 return info('机密档案与承诺',docHtml+pactHtml)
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
 const bar=(k,v,max=100)=>`<div class="between">${esc(k)}<em>${v} / ${max}</em></div><div class="bar"><i style="width:${Math.min(100,Math.max(0,v/max*100))}%"></i></div>`
 const alertTag=w.局势紧张度>=70?'<span class="badge-alert">红色警戒</span>':w.局势紧张度>=45?'<span class="badge-warn">局势紧绷</span>':'<span class="badge-ok">秩序受控</span>'
 return `<aside class="status"><div class="box clock"><div class="days">${Array.from({length:7},(_,j)=>'<span class="'+(j+1===w.天数?'now':j<w.天数?'done':'')+'">0'+(j+1)+'</span>').join('')}</div><div class="between"><div class="meta">DAY 0${w.天数} · ${w.时刻} · ${w.治丧倒计时小时}H</div>${alertTag}</div><div class="chair">${img(data.people[g.i].id)}<div><h3>${esc(h.姓名)}</h3><em>行动点　${'◆ '.repeat(p.AP.当前)}${'◇ '.repeat(Math.max(0,3-p.AP.当前))}</em></div></div><div class="funds">${Object.entries(p).filter(([k])=>k!=='AP').map(([k,v])=>'<span>'+k+'<b>'+esc(v)+'</b></span>').join('')}</div>${bar('局势紧张度',w.局势紧张度)}<small>主席团${g.auth?'已授权':'需4票'} · 全会${g.ratified?'已追认':'第7天需61票'}</small><details><summary>如何接班</summary>按每日日程推进：清晨读简报、上午批文核验、午后议场谈判并起草修正案、傍晚稳控地方票仓、深夜处理密谋与证据链。每次行动用 1 AP，用尽或休整推进 6 小时并回满。</details><div class="warn">${esc(s.待处理事件)}</div><button class="mobile" onclick="this.closest('aside').classList.toggle('show')">展开 / 收起政务侧栏</button></div>
 ${info('我方资源 · 个人能力',Object.entries(p).slice(1).map(([k,v])=>bar(k,v)).join('')+Object.entries(h.基础状态).map(([k,v])=>bar(k,v.当前,v.最大)).join('')+Object.entries({...h.属性,...h.六维}).map(([k,v])=>`<span class="chip">${k} ${v}</span>`).join('')+'<p>技能 · '+esc(Object.keys(h.技能).join('、'))+'</p>')}
 <div class="rivals"><div class="meta">主席团席位　/　公开口风 · 态度 · 阴谋</div>${Object.entries(s.主席团成员).map(([k,m])=>{const seat=g.seats?.[k];return `<div class="line" title="政治压力：${esc(seat?.pressure||'')}">${img(data.people.find(a=>a.姓名===k).id)}<div>${k.split('·')[1]} <small>${esc(seat?.publicStance||m.状态)}${seat?.conditionMet?' · 已允条件':''}</small></div><em>${m.对玩家态度}</em><span class="bar" title="阴谋 ${m.阴谋进度}%"><i style="width:${m.阴谋进度}%"></i></span></div>`}).join('')}</div>
 ${renderBlocsPanel(s.地方与部门票仓)}
 ${renderDossiersPanel(h.机密档案库,h.密谋承诺)}
 ${renderForeignPanel(s.境外态势,s.战区)}
 ${info('本局记录 · '+g.log.length,`<div id="record">${g.log.map((v,i)=>`<button onclick="play(${i})">${i} · ${esc(v.title)}</button>`).reverse().join('')}</div>`)}</aside>`
}

function report(v){
 const blocks=v.blocks||[{type:'text',text:v.body}]
 const bios=blocks.filter(x=>x.type==='bio')
 function block(b){
 const t=esc(b.text)
 if(b.type==='bio')return b===bios[0]?info('履历与筹码　/　展开个人档案',bios.map(x=>'<p>'+esc(x.text)+'</p>').join('')):''
 if(b.type==='lead')return '<p class="lead">'+t+'</p>'
 if(b.type==='speech')return `<div class="talk">${b.id?img(b.id):'<span class="anon">'+esc(b.name[0])+'</span>'}<div><b>${esc(b.name)}</b> <small>${esc(b.mood)}</small><div>${t}</div></div></div>`
 if(b.type==='cg')return `<figure>${img(b.id,'')}<figcaption>${t}</figcaption></figure>`
 if(b.type==='person')return `<div class="persondata"><b>${esc(b.label)}</b>${t.split('[').filter(Boolean).map(a=>'<div>'+a.replace(/\]/g,'').replace('|','　·　')+'</div>').join('')}</div>`
 return '<p>'+t+'</p>'
 }
 const deltaHtml=(v.deltas||[]).length
  ? `<div class="delta-strip">${v.deltas.map(d=>{const good=d.label==='紧张度'?d.delta<0:d.delta>0;return `<span class="delta-pill ${good?'good':'bad'}"><b>${esc(d.label)}</b> ${esc(d.from)} → ${esc(d.to)}</span>`}).join('')}</div>`
  : ''
 return `<article><div class="still">${v.cg?img(v.cg,''):''}<div class="subtitle"><div class="meta">${esc(v.location||'中央书记处')}　 /　${esc(v.time)}　${esc(v.mood)}</div><h2>${esc(v.title)}</h2></div></div><div class="paper">${v.action?'<small>上轮指令　/　'+esc(v.action)+'</small>':''}${blocks.map(block).join('')}</div></article>
 ${v.dispatch?.length?info('平行密电　/　仅玩家可见 · '+v.dispatch.length,v.dispatch.map(a=>'<div class="wire">'+esc(a).replace('|','<br>')+'</div>').join('')):''}
 ${v.receipts?.length?`<section class="box receipt"><div class="between"><h3>书记处回执</h3><span>${(v.changes||[]).map(([k,n])=>'<span class="chip">'+esc(k)+(n>0?' +':' ')+esc(n)+'</span>').join('')}</span></div>${deltaHtml}${v.receipts.map(t=>'<div class="result">'+esc(t).replace(/【(大?成功|通过|命中|联证生效|大?失败|否决|反噬)】/g,(_,x)=>'<strong class="'+(/失败|否决|反噬/.test(x)?'bad':'good')+'">'+x+'</strong>')+'</div>').join('')}</section>`:''}`
}

$('#lab').onclick=()=>{
 modal(`<h2>酒馆原文试算</h2><small>使用档案 0${slot} 的副本。空档默认用格雷戈里。试算独立掷骰，不调用模型，不修改游戏。</small><textarea id="raw" rows="7" maxlength="8000"></textarea><div class="between"><button id="sample">载入示例</button><button class="red" id="preview">预览与试算 →</button></div><div id="out"></div>`)
 $('#sample').onclick=()=>$('#raw').value=`<scene location="灰楼" time="凌晨 03:28" mood="寂静" cg="gray_house">走廊尽头的电话响了三声。</scene>
<content>{露西娅·凯恩}：<kane|压低声音>“我只想知道，这份名单是谁签的。”</kane></content>
<检定结算>@roll(主角,手腕,DC=13) @tick(小时=6)</检定结算>
<fed_dispatch>广播塔|值班室收到一封没有署名的电报。</fed_dispatch>
<options>1. 核对名单
2. 暂不答复</options>`
 $('#sample').click()
 $('#preview').onclick=()=>task(async()=>{
 const v=await api('preview',{text:val('raw')})
 $('#out').innerHTML=report(v)+v.options.map(x=>'<p>◇ '+esc(x)+'</p>').join('')
 $('#out').scrollIntoView({block:'nearest'})
 })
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
  '交易卷宗':{
   cost:apCost+'、1 份在库卷宗',
   ok:'提升目标态度，并锁定其下一次主席团表决赞成票',
   fail:'卷宗原件消耗，对方若已有未兑现承诺则无法交易',
   risk:'原件转移后不可再公开，其他政敌可能通过情报网察觉交易'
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
   ok:'吸纳目标政治条件入议案，目标态度 +16 且下次表决获得强力加成',
   fail:'条款被批缺乏诚意，目标态度 −4',
   risk:'满足一方条件可能引发其对立阵营委员当场抗议（态度 −7）'
  },
  '缔结同盟':{
   cost:apCost+'、8 政治资本',
   ok:'缔结限时政治同盟，态度 +20，主席团表决额外 +12 倾向',
   fail:'政治资本仍会扣除，且目标态度 −6',
   risk:'若后续态度跌破 0 或盟约期满，同盟会自动瓦解'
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
   ok:'获得 ≥ 4 票即取得主席团正式授权，解锁第七天全会决战',
   fail:'授权未通过，暴露我方当前票数短板',
   risk:'表决受政敌盟约、已兑现修正案与卷宗交易共同影响，将逐席唱票'
  },
  '全会表决':{
   cost:apCost,
   ok:'在 120 席中央全会获得 ≥ 61 票即正式接任最高主席',
   fail:'未过半线，痛失接班窗口',
   risk:'仅限第 7 天且已获主席团授权后启用'
  },
  '军推':{
   cost:apCost,
   ok:'夺取或策反首都关键封锁节点（紧张度 ≥ 60 解锁）',
   fail:'行动受阻，局势进一步恶化',
   risk:'高烈度危机动作，直接影响首都控制权与结局走向'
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
   <div><span class="meta">中央书记处工作台 · 第 ${sch.day} 天 · ${esc(sch.time)}</span><div class="wb-stage"><b>${esc(cur.title)}</b><small>${esc(cur.place)} — ${esc(cur.desc)}</small></div></div>
   <div class="wb-quick"><span class="chip">待处地方危机 ${crisisCount}</span><button onclick="bulletin()">多源简报 & 日程</button>${!g.end&&cur.suggest?`<button class="red" onclick="delegate('${esc(cur.suggest)}')">按日程处理：${esc(cur.suggest)}</button>`:''}</div>
  </div>
  <div class="wb-timeline">${sch.items.map((it,idx)=>`<button class="wb-step ${it.status}" onclick="bulletin()" title="${esc(it.desc)}"><span>0${idx+1}</span><b>${esc(it.title.split(' · ')[0])}</b><small>${esc(it.title.split(' · ')[1]||it.time)}</small></button>`).join('')}</div>
 </section>`
}

function play(i=g.log.length-1){
 const s=g.sd,h=s.主角,w=s.世界状态,v=g.log[i],past=i!==g.log.length-1
 document.body.classList.add('reading')
 document.body.dataset.day=String(w.天数||1)
 document.body.classList.toggle('crisis-alert',w.局势紧张度>=65||!!s.待处理事件)
 $('main').innerHTML=`<div class="between rail"><div class="meta">档案 0${slot}　/　${w.当前阶段}　/　${past?'回看第 '+i+' 轮 · 侧栏为当前局势':'第 '+g.turn+' 轮'}</div><div><button onclick="play()">最新进度 · 第 ${g.turn} 轮</button> ${past||g.end?'':'<button class="red" onclick="document.getElementById(\'choice\').scrollIntoView({behavior:\'smooth\'})">拟定指令 ↓</button>'}</div></div>${workbenchBar()}${politicalTools()}<div class="two"><div>${report(v)}
 ${past?'<button onclick="play()">返回最新进度</button>':g.end?'<h2>'+esc(g.end)+'</h2>':`<section id="choice" class="box"><h2>拟定书记处指令</h2>${v.options.map((o,k)=>`<button class="opt" data-k="${k}">0${k+1}　${esc(o)}</button>`).join('')}<textarea id="text" rows="3" placeholder="输入行动，或点选上方建议后修改。"></textarea><div class="row">${field('行动类型',sel('kind',data.actions))}<div class="row" id="args"></div></div><div id="actionPreview"></div><div class="between"><small>${data.config.mode==='demo'?'本地演示仅提供结算，建议手选行动类型':'已选择模型叙事'} · 自动存档</small><button class="red" id="send">执行行动 →</button></div></section>`}</div>${status()}</div>
 ${past||g.end?'':`<div class="mobile-dock"><button onclick="meeting()">会议厅</button><button onclick="$('#map').click()">地图</button><button onclick="vault()">档案室</button><button onclick="bulletin()">简报</button><button class="red" onclick="document.getElementById('choice').scrollIntoView({behavior:'smooth'})">下达指令</button></div>`}`
 window.scrollTo(0,0);if(!$('#kind'))return
 function args(){
 const k=val('kind'),arg=(a,b,c)=>field(a,sel(b,c))
 $('#text').placeholder=k==='议场发言'?'向选定的委员公开发言，所有在场委员都会听到并回应。':'输入行动，或点选上方建议后修改。'
 const unusedFiles=Object.keys(h.机密档案库).filter(x=>!h.机密档案库[x].已使用&&!h.机密档案库[x].已销毁)
 $('#args').innerHTML=
  (['议场发言','起草修正案','缔结同盟','交易卷宗','技能','先攻','调查政敌','隔离审查','游说委员','自由行动'].includes(k)?arg('对象','who',Object.keys(s.主席团成员)):'')+
  (['拉拢票仓','自由行动'].includes(k)?arg('票仓','bloc',data.blocs):'')+
  (k==='接触配角'?arg('配角','other',data.npc.map(a=>a.name)):
   k==='技能'?arg('技能','skill',Object.keys(h.技能)):
   ['争取地方','地方稳控'].includes(k)?arg('代表团','region',g.provinces.map(p=>p.name)):
   ['交易卷宗','公开卷宗','核验卷宗','销毁卷宗'].includes(k)?arg('卷宗','file',unusedFiles.length?unusedFiles:['（无在库卷宗）']):
   k==='军推'?arg('节点','node',['联邦大厦','广播塔','电话总局','灰楼','三号桥'])+arg('方式','method',['强攻','断补','策反']):'')
 }
 function previewAction(){
  const spec=buildActionSpec(val('kind'))
  const warnClass=spec.dossier&&(spec.dossier.可能伪造||spec.dossier.伪造确认)?'warn':''
  $('#actionPreview').innerHTML=`<div class="ap-head"><b>行动预览 · ${esc(spec.k)}</b><span>目标：${esc(spec.target)}</span></div>
  <div class="ap-grid"><div><em>消耗</em>${esc(spec.cost)}</div><div><em>成功</em>${esc(spec.ok)}</div><div><em>失败</em>${esc(spec.fail)}</div><div class="${warnClass}"><em>风险</em>${esc(spec.risk)}</div></div>`
 }
 $('#kind').onchange=()=>{args();previewAction()}
 $('#args').onchange=previewAction
 args();previewAction()
 document.querySelectorAll('.opt').forEach(el=>el.onclick=()=>{$('#text').value=v.options[+el.dataset.k];$('#text').focus();$('#kind').value='自由行动';args();previewAction()})
 $('#send').onclick=()=>task(async()=>{
 $('#notice').textContent='正在推演第 '+(g.turn+1)+' 轮…'
 const b=Object.fromEntries('kind text who bloc other skill file node method region'.split(' ').map(k=>[k,val(k)]))
 const prevDay=g.sd.世界状态.天数
 g=await api('turn',{...b,id:g.id,turn:g.turn,who:b.who||Object.keys(s.主席团成员)[0],bloc:b.bloc||data.blocs[0]})
 const latest=g.log.at(-1)
 play()
 showDeltaToasts(latest.deltas)
 if(latest.kind==='公开卷宗')flashTransition('绝密卷宗已公开','红色印章落印 · 舆论与主席团震动','red')
 else if(latest.kind==='起草修正案')flashTransition('议案修正案已提交','主席团条款更新 · 政治压力重新洗牌','gold')
 else if(latest.kind==='议场发言')meeting(false)
 else if(latest.kind==='主席团表决')meeting(true)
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
