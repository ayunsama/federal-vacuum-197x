const $=q=>document.querySelector(q),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),val=id=>$('#'+id)?.value
const img=(id,cl='portrait')=>`<img class="${cl}" src="img/${esc(id)}.png" alt="" onerror="this.style.display='none'">`
const sel=(id,a,v)=>`<select id="${id}">${a.map(x=>{let [k,n]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`}).join('')}</select>`
const field=(name,t)=>`<label>${name}${t}</label>`,info=(title,t,helpKey='')=>`<details><summary><span class="sum-row"><span>${esc(title)}</span>${helpKey?helpBtn(helpKey):''}</span></summary>${t}</details>`
let data,g,slot=1,index=0,busy=false,currentLogIndex=0,directorOpen=false,privateChatOpen=false,privateChatTarget='',lastShownDispatchKey=''
let epilogueRun={active:false,abort:false,current:-1,error:''}
let epilogueDraft={saveKey:'',selections:{},perspective:'',customDirective:''}
let arenaState=null
let arenaUi={tab:'seats',logIdx:-1,auto:false,stepping:false,showRoster:false,rotation:0,useAi:false,error:''}
let useStaticHost=location.protocol==='file:'||location.hostname.endsWith('.github.io')||location.hostname.endsWith('.pages.dev')||location.hostname.endsWith('.vercel.app')
const modes=[['demo','本地演示 · 无模型'],['single','单模型 · 规则政敌'],['multi','多代理 · 共同代理模型'],['multi_sym','多代理 · 多模型对称对抗']]

/**
 * 统一后端 API 请求封装（自动兼容本机 Node 服务与 GitHub Pages 纯静态网页直链引擎）
 */
async function api(op,args={}){
 const fx=window.ActionFX
 if(!g||!fx||(op==='turn'&&args.kind==='军推')||!(op==='turn'||op==='dispatch'||(op==='privateChat'&&args.action!=='markRead')))return transport(op,args)
 let ticket
 try{ticket=fx.begin(op,args,g,data.people)}catch(e){console.warn(e)}
 let result
 try{return result=await transport(op,args)}
 finally{
  try{if(ticket)fx.finish(ticket,result)}catch(e){console.warn(e)}
 }
}
async function transport(op,args={}){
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
function modal(html){const d=$('dialog');$('dialog section').innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0}
function syncSceneBgm(){
 if(!window.FedBGM)return
 if(!g||!document.body.classList.contains('reading')){FedBGM.setScene('ambient');return}
 const w=g.sd?.世界状态||{},latest=g.log?.at(-1)||{}
 if(latest.kind==='军推'||(Number(w.局势紧张度)||0)>=60){FedBGM.setScene('wargame');return}
 if(g.sd?.待处理事件||['应对危机','先攻','技能','隔离审查','公开卷宗'].includes(latest.kind)){FedBGM.setScene('dispute');return}
 if(g.pendingMotion||['主席团表决','表决政敌议案','全会表决','议场发言'].includes(latest.kind)){FedBGM.setScene('council');return}
 FedBGM.setScene('ambient')
}
$('dialog').onclose=()=>{if(!$('dialog').open){$('dialog section').replaceChildren();syncSceneBgm()}}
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

const ico=(name,cls='')=>`<span class="ico${cls?' '+cls:''}" style="--ico:url(art197x/icons/${name}.svg)" aria-hidden="true"></span>`
const ARCHIVE_CATS=[
 ['all','全部卷宗','archive'],
 ['历史','历史与格局','dossier'],
 ['地理','山河与首都','map'],
 ['体制','体制与路线','council'],
 ['主席团','主席团七席','profile'],
 ['配角','中枢棋子','relations']
]

const HELP_TOPICS={
 turn_flow:{
  title:'拟定指令与行动点（AP）',
  tag:'核心操作',
  what:'这里是你每轮下达政治指令的指挥台。每 6 小时你拥有 3 点行动点（AP）。',
  steps:[
   '0 AP 指令（免费不跳时间）：先用「赶路 / 现场议事」或顶栏「红机私聊」摸清同僚底细、换好地点，不扣行动点。',
   '1 AP 指令（正式拍板）：谈妥条件或看准破绽后，再点「自由行动」「自拟决议」「游说」「调查」正式出手。',
   '推进时间：用完 3 点 AP 或点击「休整」，国丧时钟前进 6 小时并回满 AP，政敌暗动与地方动态同步结算。'
  ],
  tip:'手头只剩最后 1 点 AP 时别白白点休整——直接办一件最要紧的事，办完一样会自动推进 6 小时并回满 AP。'
 },
 action_自由讨论:{
  title:'赶路 / 现场议事（0 AP）',
  tag:'免费行动 · 不跳时间',
  what:'免费前往华盛顿各权力地标，并与当前同场的委员当面公开讨论。',
  steps:[
   '想切换地点（如从一号官邸赶往联邦大厦或灰楼），直接在下方「前往地点」里选好就能免费动身。',
   '议事范围默认「全体在场委员」，适合公开试探口风、质询同僚，切中要害还能小幅撬动态度。',
   '若想单独找某位委员说绝密悄悄话，直接点旁边的「打开红机私聊小窗」。'
  ],
  tip:'每次正式表决或游说前，先赶到现场免费聊几句摸清动向，几乎零成本。'
 },
 action_自由行动:{
  title:'自由行动（1 AP · 30 种全沙盘奇谋原子 · 含高危风险核验）',
  tag:'全沙盘高自由度奇谋',
  what:'你想干的任何政治奇谋都能直接打字下令——支持 24 种沙盘原子组合效果，几乎能撬动游戏里的每一块核心系统。',
  steps:[
   '支持操作举例：造谣抹黑 / 挑拨离间双人秘密关系（拆散暗盟）/ 假传调令调虎离山改变委员位置 / 敲山震虎抬高忌惮或麻痹警戒度 / 暗中搞钱筹黑金或安插哨卡涨军警 / 渗透削弱首都节点守军 / 调拨铁路抢险地方危机 / 查抄新卷宗或摸清红匣子线索 / 紧急服药回血回体。',
   '下方属性默认「自动判定」，会按你的做法挑选最贴切的属性并叠加部门特权与中枢协同加成；也可手动指定四维。',
   '掷骰成功后会并发触发 1~5 个真实的沙盘后果并弹出数值明细；失败则会承受警戒飙升、合法性受损或紧张度上升反噬。'
  ],
  tip:'想干什么直接用大白话写细「对谁 + 手段 + 目的」（如：伪造调令把霍恩支回近卫基地，再派人离间她和凯恩），大模型或规则引擎会自动把它编译成真实生效的复合奇谋。'
 },
 action_主席团表决:{
  title:'自拟决议 / 主席团表决（1 AP）',
  tag:'红木长桌正式唱票',
  what:'在 7 人主席团发起正式表决，拿到 ≥ 4 票即通过生效。',
  steps:[
   '输入框留空：直接表决主线「推举治丧/代理主席」，过 4 票即可取得主席团授权。',
   '输入框写文字：可自拟任意主席团决议——如限制某部门调警须报批、写入盟友修正案条款、或对某政敌合法立案审查。',
   '表决通过的决议会正式归档，并持续约束相关委员的后续行动；默认通过加密红机专线就地发起（不强行调动异地同僚瞬移），也可在下方「参会方式」切换为正式召集赴会。'
  ],
  tip:'别在没把握时硬表决！先看右侧栏各位委员的态度，至少稳住 3 位同僚（加上你自己刚好 4 票）再拍桌。'
 },
 action_游说委员:{
  title:'游说 / 缔结同盟（1 AP）',
  tag:'拉票与结盟',
  what:'花 1 AP 正式拉拢某位委员，大幅提升对方态度；勾选下方开关可直接提议结盟。',
  steps:[
   '选中目标委员，在输入框写明你准备给出的条件、岗位承诺或政策交换。',
   '若勾选「同时正式提议结盟」（需 8–10 政治资本），成盟后对方会在关键表决时坚定站你这边。',
   '同盟委员在手头有行动点时，还会在主席团主动为你发起联名推举或限制共同政敌的提案。'
  ],
  tip:'先打开「红机私聊」问出对方最在意的底线条件，再转正式游说，成功率会明显提高。'
 },
 action_调查政敌:{
  title:'调查挖料（1 AP）',
  tag:'打断阴谋 · 获取卷宗',
  what:'暗中调查某位对手的动向，既能压低对方阴谋进度，又能挖出新的机密卷宗。',
  steps:[
   '盯紧右侧栏政敌最右边的红色进度条——一旦接近或超过 60%，立刻用「调查挖料」打断他的幕后布局。',
   '调查成功可挖出新卷宗入库，或揭开对手之间私下串联的隐蔽关系。'
  ],
  tip:'军警强硬派的阴谋进度过高时，即使全会表决通过，仍可能发生政变。'
 },
 action_休整:{
  title:'休整（推进 6 小时）',
  tag:'切换时段 · 回满 AP',
  what:'主动结束当前 6 小时时段，进入下一时段并立刻回满 3 点行动点。',
  steps:[
   '当当前时段没有急事、或者想推进时间等待外地委员抵达华盛顿、或者等到第 5–7 天召开全会时使用。',
   '休整同时会小幅缓和首都局势紧张度并恢复自身状态。'
  ],
  tip:'如果手头刚好剩 1 点 AP，做任意 1 AP 行动同样会自动推进 6 小时并回满 AP，不必浪费。'
 },
 ballot_sheet:{
  title:'主席团即时唱票表（0 AP）',
  tag:'突发 / 同盟 / 紧急提案',
  what:'有委员在主席团拍桌递案时，这里会直接展开 7 席实时唱票预估表，表决不消耗 AP。',
  steps:[
   '先读清议案正文与提案人——遇到「紧急提案」要自己从措辞和提案人立场辨别，是真心救火还是借危机夺权。',
   '直接在表格第 1 行点选「赞成 / 反对 / 弃权」，顶部的 4 票过半预估条会实时变化。',
   '若差 1 票就能翻盘，可直接点表格里摇摆委员旁的「+ 紧急拉拢 (5政资)」稳住这一席，再点下方按钮正式唱票。'
  ],
  tip:'紧急拉票不耗行动点、只花 5 政治资本，在 3:3 僵局时非常致命。'
 },
 rivals_panel:{
  title:'主席团六席状态栏',
  tag:'局势监控',
  what:'集中展示除你之外另外 6 位中枢实权人物的当前位置、行动点、态度与阴谋动向。',
  steps:[
   '地点标签：绿色「同场」表示和你在一处，可当面交谈；橙色表示在外地，只能打红机电话。',
   'AP 标签：显示对方本 6 小时时段还剩几点行动点，决定他还能否暗动或发起提案。',
   '数字与红条：右侧数字是对你的态度（越高越容易投赞成）；最右红条是阴谋进度，超 65% 务必尽快调查压制。',
   '密谈 / 红机按钮：点击即可免费打开与该委员的一对一加密私聊小窗。'
  ],
  tip:'把鼠标悬停在某位委员行上，可以直接看到他当前的约束状态与核心诉求。'
 },
 plenum_blocs:{
  title:'全会票仓 · 120 席',
  tag:'最终接班决战',
  what:'展示联邦大厦二层 120 名中央委员的阵营倾向，第 5–7 天召开全会拿到 ≥ 61 票即可正式接任最高主席。',
  steps:[
   '顶部进度条实时估算「如果现在召开全会」你能拿到的赞成票数，虚线是 61 票过半线。',
   '绿色倾向偏向你，红色偏向政敌；展开下方「专业指令」可用「拉拢票仓」「争取地方」「地方稳控」拉高对应系统支持率。'
  ],
  tip:'别只顾着在 7 人主席团里凑 4 票！如果四大加盟共和国票仓跌成负数，赢了全会也会面临地方抗命僵局。'
 },
 dossiers_panel:{
  title:'机密档案与承诺',
  tag:'底牌与证据链',
  what:'保存你手头的先主席秘闻、政敌黑料卷宗与密室承诺。',
  steps:[
   '核验真伪：新到手的卷宗可能有伪造破绽，公开前建议先展开专业指令做一次「核验卷宗」，贸然公开假材料会严重反噬自己。',
   '三种用法：真卷宗可以「公开卷宗」当众重创对手，也可以「交易卷宗」送给第三方换票，或直接拿去私下要挟当事人本人。',
   '销毁伪件：若核验出是假卷宗，尽早「销毁卷宗」以免惹祸上身。'
  ],
  tip:'同一条证据链下的两份真卷宗同时核验后公开，会触发威力翻倍的联证爆破！'
 },
 foreign_panel:{
  title:'境外与首都战区',
  tag:'外部危机与武装态势',
  what:'监控白令海战备、瓦尔登工潮、西欧金融渗透等境外压力，以及华盛顿五处战略节点的武装控制情况。',
  steps:[
   '境外危机过高（≥ 65）会推高紧张度、触发主席团紧急提案，甚至影响最终结局走向。',
   '展开下方「专业指令」可用「安抚工潮」「白令海威慑」「缓和局势」主动降温；局势失控或遭遇终局政变时，可打开顶栏「首都军推」争夺华盛顿要冲。'
  ],
  tip:'局势紧张度未到 60 前强行调兵军推会被视作越权政变，招致强烈反噬。'
 },
 private_chat:{
  title:'红机加密私聊（0 AP）',
  tag:'一对一密谈 · 不跳时间',
  what:'与单名委员建立绝对保密的一对一红机专线，不花 AP、不推进时间。',
  steps:[
   '这里的所有对话严格保密，其余 5 位委员绝对不会知道你们谈了什么。',
   '适合先摸清对方真实底线、打听别派风声、谈妥利益交换后，再点下方按钮一键转正式游说或结盟。',
   '面对同盟或友善委员（态度 ≥ 25），可以直接请他出面在主席团发起联名提案（如推举你当代理主席）。'
  ],
  tip:'聊到对方心坎上能直接涨态度，聊崩了也会扣态度，出言试探时注意分寸。'
 },
 dispatch_desk:{
  title:'案头机要公文宗卷（0 AP）',
  tag:'本职政务 · 外部急电',
  what:'根据你当前扮演的实权职务（书记处/保卫部/军方/政务院/宣传部/地方工业）及全国外部危机，机要处会定期将需要你亲自拍板的急件公文送到案头。',
  steps:[
   '签批公文完全不消耗行动点（0 AP），也不推进 6 小时时钟。',
   '你可以直接点选三套拟办批示之一，也可以在下方手写亲笔批示，点击落印立刻生效。',
   '如果不确定该偏袒哪一派，可以先点「先放案头，稍后签批」，去右侧栏看清各方态度与票仓后再回来签字。'
  ],
  tip:'你的每一次签批都会写入联邦编年与后续剧情，既能体现你的本职作为，也会直接改变同僚态度与外部危机！'
 },
 director_studio:{
  title:'导演室（0 AP）',
  tag:'场外编剧台',
  what:'你可以随时跳出角色，直接指挥幕后导演修逻辑、改正文、补全议案或调整局势。',
  steps:[
   '遇到人物出戏、地点穿帮、议案条款想修改、或想手动调整同盟与决议时，直接用大白话告诉导演即可。',
   '只想讨论剧情不想改数据，点「仅讨论不改文」或直接说明「先别改」。',
   '每次修改都会自动保存快照，不满意随时点顶栏「回退上一轮」一键撤回。'
  ],
  tip:'可以切到历史任意一轮再打开导演室，精准锚定并修订那一轮的内容。'
 }
}
function helpBtn(key,extraCls=''){
 return `<span role="button" tabindex="0" class="help-q ${extraCls}" onclick="event.preventDefault();event.stopPropagation();openHelp('${esc(key)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();openHelp('${esc(key)}')}" title="点击查看使用说明" aria-label="查看使用说明">?</span>`
}
function openHelp(key){
 const h=HELP_TOPICS[key]
 if(!h)return
 modal(`<div class="help-sheet">
  <div class="hs-head"><span class="hs-tag">${esc(h.tag||'使用说明')}</span><h3>${esc(h.title)}</h3></div>
  <div class="hs-block"><div class="hs-sub">这里是做什么的</div><p>${esc(h.what)}</p></div>
  <div class="hs-block"><div class="hs-sub">怎么使用最顺手</div><ol class="hs-steps">${h.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div>
  ${h.tip?`<div class="hs-tip"><b>实战小贴士：</b>${esc(h.tip)}</div>`:''}
  <div class="hs-foot"><button type="button" onclick="$('dialog').close()">明白了</button><button type="button" onclick="openTutorial(0)">查看完整图文手册 →</button></div>
 </div>`)
}
const CORE_QUICK_ACTIONS=[
 ['自由讨论','议事','0 AP','免费赶路换场景，或在现场与在场委员公开讨论（1v1密谈请用红机）','travel'],
 ['自由行动','政令','1 AP','任意政令 / 外交 / 放风，自选四维检定','pen'],
 ['主席团表决','表决','1 AP','留空=主线授权；填字=自拟主席团决议直达对应程序','vote'],
 ['游说委员','拉拢','1 AP','拉近同僚态度，可顺手勾选提议结盟','relations'],
 ['调查政敌','调查','1 AP','压制对手阴谋、挖取黑料并揭露秘密关系网','search'],
 ['休整','休整','+6h','结束当前时段推进 6 小时并回满 3 AP','watch']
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
 {label:'核心常用（新手推荐）',items:['自由讨论','应对危机','表决政敌议案','自由行动','游说委员','调查政敌','议场发言','休整']},
 {label:'议会、结盟与票仓',items:['起草修正案','缔结同盟','主席团表决','拉拢票仓','全会表决']},
 {label:'卷宗、暗桩与秘密经费',items:['核验卷宗','公开卷宗','交易卷宗','销毁卷宗','接触配角','雇佣暗桩','销毁密电']},
 {label:'地方与国际局势',items:['争取地方','地方稳控','缓和局势','安抚工潮','西欧贷款','白令海威慑']},
 {label:'强力审查与 1v1 对决',items:['隔离审查','军推','技能','先攻','恢复']}
]

const FREE_ACTION_STATS=[
 ['','自动判定'],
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

// ===== 图文并茂 · 实机截图箭头标注教学手册（6 章交互式图解） =====
const TUTORIAL_STEPS=[
 {
  code:'01',
  nav:'胜负规则与时钟',
  sub:'两步路线图 · AP 与资源图解',
  tag:'第一章 · 01 / 06 · 一张图看懂怎么赢、怎么输',
  title:'7 天两步合法接班：主席团过半 → 全会 61 票',
  lead:'别背说明书，先看懂下方「胜负路线图」与右侧实机仪表盘的 5 处箭头：只要保住合法性、在 7 天内走完两步投票就赢。',
  flowDiagram:true,
  boards:[
   {
    id:'b1_clock',
    layout:'split',
    img:'img/guide/g1_hud_clock.jpg',
    w:1000,h:1452,
    caption:'实机图解 · 右侧核心仪表盘（点击图上编号或右侧图注高亮对照）',
    pins:[
     {n:1,color:'gold',label:'7天倒计时',box:[24,18,952,220],pin:[640,305],to:[560,238],title:'7 日国丧倒计时（168 小时）',what:'当前处于第几天与剩余总时限。',effect:'第 7 天倒计时归零前没拿到「主席团过半 + 全会 61 票」即出局。'},
     {n:2,color:'green',label:'行动点 AP',box:[275,500,310,92],pin:[765,546],to:[585,546],title:'行动点 ◆◆◆（每时段 3 点）',what:'本时段能下的正式政令次数（议事/看面板/应对危机为 0 AP 免费）。',effect:'3 点用完或点「休整」会推进 +6 小时并回满 AP，但政敌也会同步暗中出招。'},
     {n:3,color:'gold',label:'四大命脉资源',box:[60,662,880,188],pin:[255,622],to:[290,662],title:'合法性 / 政资 / 军警 / 秘资',what:'你的政治生命线与四类筹码数值。',effect:'合法性跌至 0 立刻下台；政资/秘资用来拉票、写修正案、稳控地方；军警决定双规与军推实力。'},
     {n:4,color:'gold',label:'秘资筹码（暗线已收归下栏）',box:[78,882,860,104],pin:[735,850],to:[640,884],title:'秘密资金（已移入下方专业指令）',what:'用于暗钱拉票、收买配角，或去下方「更多指令 → 雇佣暗桩 / 销毁密电」调拨。',effect:'「雇佣暗桩」0 AP +7 军警；「销毁密电」0 AP 压减通敌留痕 −20，也可直接写进自由行动奇谋！'},
     {n:5,color:'red',label:'紧张度红线60',box:[72,1005,860,132],pin:[680,1275],to:[610,1137],title:'局势紧张度（戒严线 60）',what:'全联邦动荡程度温度计。',effect:'低于 60 时强推军推或无证抓人会遭惨烈反噬；达到 60 以上进入紧急状态可强硬清场。'}
    ]
   }
  ]
 },
 {
  code:'02',
  nav:'开局建档与顶栏',
  sub:'首页全控件图解 · 模型与存档',
  tag:'第二章 · 02 / 06 · 开局首页与顶部导航逐块标注',
  title:'开局点哪里？看懂首页 5 大功能区',
  lead:'进局前挑好阵营与属性；页面最顶部的全局导航按钮在游戏任何时刻都能免费点开，不会打断当前回合。',
  boards:[
   {
    id:'b2_home',
    layout:'wide',
    img:'img/guide/g2_home.jpg',
    w:1000,h:733,
    caption:'实机图解 · 档案室首页与全局导航栏（点击编号联动说明）',
    pins:[
     {n:1,color:'green',label:'顶栏免费入口',box:[226,10,740,56],pin:[108,88],to:[245,42],title:'顶部全局导航栏（随时 0 AP 可点）',what:'档案室 / 历史馆 / 新手教程 / 世界书 / 语音配乐 / 模型设置（AI锦标赛与3D实物室见主标题页）。',effect:'点「模型设置」可切本地演示或接大模型；点「世界书」查背景；都不会消耗回合。'},
     {n:2,color:'gold',label:'3存档槽+导入导出',box:[514,102,450,42],pin:[395,118],to:[514,122],title:'3 组独立自动存档与备份',what:'切换档案 01–03，或把存档导出为 .json 文件。',effect:'每轮自动存盘；换电脑或手机时点「导出 / 导入」无损迁移进度。'},
     {n:3,color:'gold',label:'四维属性微调',box:[388,386,288,92],pin:[222,422],to:[388,430],title:'手腕 / 威望 / 机密 / 意志配点',what:'自由分配总点数：威望管公开发言、手腕管游说交易、机密管调查、意志扛危机。',effect:'对应属性越高，每次 d20 检定加值越大，检定更容易过线。'},
     {n:4,color:'red',label:'切入点与签署开局',box:[710,168,254,398],pin:[575,532],to:[728,512],title:'入局授权书 & 签署密令',what:'可选「第一夜」完整 7 天或「第三天」中局激战，也可自创角色或勾选高难。',effect:'点红色「签署入局密令 →」立即进入凌晨 03:17 权斗现场（覆盖当前槽位会先弹窗确认）。'},
     {n:5,color:'gold',label:'七席选角条',box:[36,610,928,108],pin:[145,576],to:[210,612],title:'选择主席团七席之一',what:'7 位不同派系、不同直属部门与天然敌友关系的开局人物。',effect:'不同角色初始部门自带专属 +1 检定专精、独家技能卡与不同起步资源。'}
    ]
   }
  ]
 },
 {
  code:'03',
  nav:'主界面与手机抽屉',
  sub:'桌面五大区 · 手机折叠与抽屉',
  tag:'第三章 · 03 / 06 · 桌面工作台 & 手机端操作全图解',
  title:'一屏分清主界面的 5 块区域（含手机端抽屉）',
  lead:'桌面端左看剧情下指令、右看仪表盘；手机端已把复杂面板收进抽屉和底部大图标栏，首屏干干净净直出剧情。',
  boards:[
   {
    id:'b3_desktop',
    layout:'wide',
    img:'img/guide/g3_desktop.jpg',
    w:1000,h:641,
    caption:'实机图解 A · 桌面端主工作台 5 大分区',
    pins:[
     {n:1,color:'green',label:'回退/红机/导演室',box:[476,84,434,34],pin:[298,94],to:[476,100],title:'防呆工具条（0 AP）',what:'含「回退上一轮」「红机私聊」「导演室」与「下达指令 ↓」。',effect:'走错步立刻回退（最多连撤 10 轮）；点红机 0 AP 找人密谈；接大模型可用导演室改文。'},
     {n:2,color:'gold',label:'极简进度胶囊',box:[92,124,816,42],pin:[128,100],to:[175,126],title:'三步进度灯与当下提示',what:'用「1 摸底 → 2 拿授权 → 3 赢61票」提示你这一刻该干嘛。',effect:'熟悉玩法后点最右侧「×」即可隐藏，腾出更大阅读空间。'},
     {n:3,color:'gold',label:'七大中央机关',box:[92,172,816,56],pin:[182,258],to:[225,228],title:'7 大机关图标条（0 AP 随便看）',what:'会议 / 地图 / 关系 / 卷宗 / 简报 / 交锋 / 军推一键入口，角标显示危机数或卷宗数。',effect:'点开查情报不耗 AP，面板里点操作按钮会自动跳回下方帮你填好对应指令。'},
     {n:4,color:'gold',label:'左侧：剧情+检定回执',box:[92,240,565,392],pin:[365,330],to:[365,425],title:'剧情档案纸与书记处回执',what:'上面看沉浸剧情与语音朗读，下面紧跟 d20 检定条、唱票结果与指令输入台。',effect:'每次掷骰加值、部门特权与政敌暗动全透明公开，绝不黑箱。'},
     {n:5,color:'red',label:'右侧：局势仪表盘',box:[669,238,240,395],pin:[548,500],to:[669,500],title:'政务态势侧栏（向下滚看六席）',what:'集齐时钟、AP、四维、紧张度、主席团六席红条与 120 席全会票仓预测。',effect:'每轮扫一眼即可发现谁在偷偷攒阴谋、还差几票过半。'}
    ]
   },
   {
    id:'b3_mobile',
    layout:'dual',
    caption:'实机图解 B · 手机端极简首屏（左）与一键滑出局势抽屉（右）',
    left:{
     img:'img/guide/g3_mobile.jpg',
     w:1000,h:2163,
     pins:[
      {n:1,color:'gold',label:'☰ 菜单',box:[790,26,185,105],pin:[430,80],to:[790,78]},
      {n:2,color:'green',label:'吸顶精简 HUD',box:[22,455,955,120],pin:[165,640],to:[280,575]},
      {n:3,color:'red',label:'点开局势抽屉',box:[738,472,226,86],pin:[610,640],to:[845,558]},
      {n:4,color:'gold',label:'5键大图标 Dock',box:[6,2005,988,152],pin:[220,1880],to:[460,2005]}
     ]
    },
    right:{
     img:'img/guide/g3_mobile_drawer.jpg',
     w:1000,h:2163,
     pins:[
      {n:5,color:'gold',label:'完整状态抽屉',box:[84,155,906,1880],pin:[360,1115],to:[190,1115]},
      {n:6,color:'red',label:'点此收起 ×',box:[790,34,180,92],pin:[420,82],to:[790,80]}
     ]
    },
    legend:[
     {n:1,color:'gold',title:'顶栏「☰ 菜单」抽屉',what:'收纳模型设置、世界书、历史馆、语音配乐与存档切换等全局入口。',effect:'点一下展开网格菜单，点选任意功能后自动收起，不挤占屏幕。'},
     {n:2,color:'green',title:'吸顶精简 HUD 数条',what:'单行图标常驻显示天数、AP 宝石、四维资源与紧张度。',effect:'无论划到多下面，抬头一眼就能看到自己还剩几点 AP。'},
     {n:3,color:'red',title:'「局势抽屉 ▾」按钮（对应图右 ⑤⑥）',what:'把原本占两屏的侧栏收进右侧滑出全屏抽屉。',effect:'想查六席阴谋条或全会票数时点它滑出，看完点右上「收起 ×」立刻回正文。'},
     {n:4,color:'gold',title:'底部 5 键大图标 Dock',what:'会议 / 地图 / 关系 / 卷宗 / 局势五大高频入口固定贴底。',effect:'单手大拇指一键直达全部中央机关，绝不遮挡正文和底部发送钮。'}
    ]
   }
  ]
 },
 {
  code:'04',
  nav:'七大中央机关',
  sub:'点选切换 5 大实景机关图解',
  tag:'第四章 · 04 / 06 · 切换下方标签看各大机关实机标注',
  title:'每个机关点进去看什么、怎么一键出招',
  lead:'不用死记规则——点击下方 5 个机关图标标签，直接看每个面板的实机箭头标注（打开所有机关均 0 AP 免费）。',
  tabs:[
   {
    id:'t_meeting',icon:'council',label:'主席团会议厅',sub:'拉票与修正案',
    board:{
     id:'b4_meeting',layout:'wide',img:'img/guide/g4_meeting.jpg',w:1000,h:840,
     caption:'机关实景 01 · 主席团会议厅（核心拉票与表决中枢）',
     pins:[
      {n:1,color:'gold',label:'主线议案与过半线',box:[32,124,936,148],pin:[510,84],to:[490,124],title:'当前主线议案与表决门槛',what:'显示「推举治丧主席」草案与当前法定过半票数（7 席在任需 4 票，有人落马后自动按实际在任减半）。',effect:'攒够赞成票后直接发起「主席团表决」，过半即完成第一步合法授权。'},
      {n:2,color:'green',label:'点圆桌任意委员',box:[705,522,148,140],pin:[570,560],to:[705,585],title:'红木圆桌 7 席互动头像',what:'点击任意一位在任同僚（如图中选中的斯通）查看其真实算盘。',effect:'立刻揭晓对方「公开口风 vs 私下真实态度」，避免被表面客套骗走关键一票。'},
      {n:3,color:'red',label:'看政治压力条件',box:[114,775,622,52],pin:[155,705],to:[260,775],title:'委员的「政治压力条件」',what:'每个委员手里都有一条最在乎的硬条件（未满足标红）。',effect:'在指令台选「起草修正案」（耗 5 政资）满足该条件，可直接强力锁住对方的赞成票！'},
      {n:4,color:'gold',label:'一键私聊/游说',box:[822,718,144,116],pin:[680,720],to:[822,758],title:'面板内一键直达按钮',what:'密室私聊（0 AP）、公开发言、正式游说（1 AP）。',effect:'点击直接关闭弹窗并帮你自动切好下方指令与目标人物，省去手动翻找。'}
     ]
    }
   },
   {
    id:'t_map',icon:'map',label:'联邦地图',sub:'26 席与危机点',
    board:{
     id:'b4_map',layout:'wide',img:'img/guide/g4_map.jpg',w:1000,h:861,
     caption:'机关实景 02 · 联邦地图（四大加盟共和国 26 席票仓与危机）',
     pins:[
      {n:1,color:'red',label:'红色危机预警点',box:[172,182,635,342],pin:[132,148],to:[235,285],title:'四省动态危机标记（▲ 红标）',what:'实时标出罢工、铁路堵塞、粮食吃紧、西岸短波渗透等地方突发事态。',effect:'放任不管会让代表团倒向政敌、合法性持续失血；及时扑灭可大涨全会赞成票！'},
      {n:2,color:'gold',label:'切换四大地方团',box:[34,595,932,56],pin:[160,545],to:[240,595],title:'四大共和国（26 席）+ 首都特区切换条',what:'北方 10 席 / 南方 6 席 / 中部 6 席 / 西部 4 席，共占全会 120 席中的 26 席。',effect:'点击任意区域查看当地工人、铁路、忠诚度五维指标与代表团专列动向。'},
      {n:3,color:'green',label:'一键争取/稳控',box:[624,804,338,52],pin:[430,785],to:[624,830],title:'快捷出招：争取该团 / 稳控局势',what:'直接下达「争取地方（1 AP）」拉票或「地方稳控（5 政资/8 秘资）」灭火。',effect:'稳控成功后该地区进入冷却保护窗，短期不会再反复炸雷。'}
     ]
    }
   },
   {
    id:'t_network',icon:'relations',label:'四层关系网',sub:'谍报连线图谱',
    board:{
     id:'b4_network',layout:'wide',img:'img/guide/g4_network.jpg',w:1000,h:840,
     caption:'机关实景 03 · 主席团四层谍报关系网（拆台与结盟指南）',
     pins:[
      {n:1,color:'gold',label:'四层情报滤镜',box:[34,238,932,48],pin:[585,186],to:[535,238],title:'公开 → 流言 → 已知秘密 → 绝密未明',what:'把六席间 15 组两两关系按情报揭露层级清晰过滤。',effect:'多用「调查政敌」会把虚线「绝密未明」逐步翻成「已知秘密」，挖出致命背叛把柄。'},
      {n:2,color:'red',label:'六席态度与阴谋卡',box:[730,540,162,138],pin:[615,540],to:[730,585],title:'图钉档案卡（实时态度 + 阴谋）',what:'每张卡片直观挂出对方对你的好感条与当前紫色/红色阴谋条。',effect:'点击任意委员卡片，画布只高亮与 TA 有关的所有连线，一眼看穿谁和谁是一伙的。'},
      {n:3,color:'green',label:'点连线印章看细节',box:[315,462,76,36],pin:[180,342],to:[332,462],title:'连线状态印章与色标图例',what:'绿=结盟、黄=交易、紫=密谋、红=背叛翻脸、虚线=未查明。',effect:'点连线或印章可在下方看清两人的利益交换和政治债务，精准挑拨离间。'}
     ]
    }
   },
   {
    id:'t_dossier',icon:'dossier',label:'机密卷宗',sub:'核验与联证爆破',
    board:{
     id:'b4_dossier',layout:'wide',img:'img/guide/g4_dossier.jpg',w:1000,h:840,
     caption:'机关实景 04 · 机密卷宗与联证爆破档案室',
     pins:[
      {n:1,color:'green',label:'联证爆破拼图',box:[42,222,916,286],pin:[155,176],to:[235,222],title:'什么是「联证爆破」？（同链 ≥ 2 份）',what:'同一证据链里凑齐至少 2 份「已核验且无伪造」的在库卷宗即自动就绪。',effect:'公开任意一张自动触发「联证重创」：伤害由 2d6+4 暴涨到 3d6+6，并额外送你合法性 +8！'},
      {n:2,color:'gold',label:'先看「已核验」绿章',box:[380,546,108,52],pin:[242,572],to:[380,570],title:'核验印章与可信度防坑红线',what:'显示该卷宗指向谁、可信度多少，以及是否已盖「已核验」绿章。',effect:'没盖绿章的「机密待核」可能是对手塞的假料！先点「核验卷宗」再公开，防止被反咬 −12 合法性。'},
      {n:3,color:'red',label:'一键去挖新料',box:[754,120,212,56],pin:[575,146],to:[754,146],title:'「调查政敌搜集新证 →」快捷钮',what:'快速跳转至「调查政敌」指令。',effect:'既能把对手快蓄满的阴谋打掉 −22%，又能同步挖出新卷宗拼齐证据链。'}
     ]
    }
   },
   {
    id:'t_wargame',icon:'compass',label:'首都军推',sub:'五防区兵棋沙盘',
    board:{
     id:'b4_wargame',layout:'wide',img:'img/guide/g4_wargame.jpg',w:1000,h:704,
     caption:'机关实景 05 · 华盛顿 1:25000 首都军事推演沙盘',
     pins:[
      {n:1,color:'red',label:'紧张度60戒严红线',box:[658,96,316,104],pin:[515,148],to:[658,148],title:'戒严 60 线警告框（务必先看！）',what:'对比你当前推算攻力、已夺节点数，以及最关键的「紧张度是否达 60」。',effect:'低于 60 硬推军推会触发政变反噬（合法性暴跌）；达 60 以上或平叛期可无反噬夺控首都！'},
      {n:2,color:'gold',label:'图层与缩放控制',box:[34,210,932,36],pin:[155,278],to:[215,246],title:'地图图层开关 & 放大缩小',what:'可自由开关防区着色、铁路干线、等高线与突击补给箭头，支持拖拽缩放。',effect:'方便在手机或小屏上看清各防区守军兵力与交通要道。'},
      {n:3,color:'gold',label:'五大防区与突击箭头',box:[410,382,182,168],pin:[222,455],to:[410,468],title:'五大战略防区（夺控 3/5 锁定胜势）',what:'灰楼、联邦大厦、广播塔、电话总局、三号桥，配 NATO 兵牌与守军百分比。',effect:'点选任意防区后，在下方选「强攻夺点 / 切断补给 / 政治策反」即可预演箭头并直接出兵。'}
     ]
    }
   }
  ],
  extraCards:[
   ['📰 中央简报（D1）','查看当日清晨至深夜 6 段日程，对比《真理灯塔报》、广播、红机、境外短波等 8 渠道矛盾口径，识破烟雾弹。'],
   ['⚔ 战术交锋（HP）','与政敌撕破脸近身对抗时打开：对比双方 HP/SP/六维，点选主角技能卡出招，或发动「抢占先攻 / 隔离审查」。']
  ]
 },
 {
  code:'05',
  nav:'下达指令实操',
  sub:'指令台 6 处箭头全标注',
  tag:'第五章 · 05 / 06 · 照着 6 个箭头学会出每一招',
  title:'指令台怎么点？6 步看懂 0 AP 与 1 AP 下令流程',
  lead:'不用去背 28 个指令名——平时 90% 的回合只需点「建议选项」或「6 格图标卡」，出招前看一眼底部的后果预览条绝不踩雷。',
  boards:[
   {
    id:'b5_choice',
    layout:'split',
    img:'img/guide/g5_choice.jpg',
    w:1000,h:1968,
    caption:'实机图解 · 下达指令台完整工作流（从上到下 1→6）',
    pins:[
     {n:1,color:'green',label:'右上剩余 AP',box:[818,48,144,50],pin:[560,72],to:[818,72],title:'本时段剩余行动点',what:'随时提醒你还剩几点 AP（每时段 3 点）。',effect:'降到 1/3 时下一次 1 AP 行动会让时间推进 +6 小时并触发对手暗动。'},
     {n:2,color:'gold',label:'建议选项+AP标',box:[40,486,920,408],pin:[225,442],to:[265,486],title:'01–04 智能建议选项（自带 0/1 AP 徽章）',what:'每轮根据当前局势现写的 4 条破局点子，右侧直接标明绿标 0 AP 或红标 1 AP。',effect:'点一下只是把文字填进下方输入框、不会立刻发出，放心点选查看预览再决定！'},
     {n:3,color:'gold',label:'6格图标核心卡',box:[40,896,920,104],pin:[745,1044],to:[655,1000],title:'6 大高频指令图标卡（带 ? 帮助）',what:'议事(0 AP) / 政令(1 AP) / 表决 / 拉拢 / 调查 / 休整(+6h)。',effect:'点一下即切换当前操作模式；点卡片右上角小「?」可看该指令单条说明。'},
     {n:4,color:'green',label:'手写与对象/红机',box:[40,1124,920,520],pin:[255,1084],to:[315,1124],title:'自由手写指令 & 目标参数栏',what:'写下你的话术或奇谋（支持离间、窃听、抢险、调虎离山），并挑选地点/目标/红机。',effect:'「议事(0 AP)」选地点可免费赶路；「拉拢」可勾选同时结盟或砸秘密资金。'},
     {n:5,color:'gold',label:'28项高级抽屉',box:[40,1650,920,58],pin:[765,1615],to:[645,1652],title:'「更多专业 / 掀桌指令」折叠抽屉',what:'收纳全部 28 项进阶指令（核验/公开/交易卷宗、修正案、地方稳控、外交、双规、军推、1v1 技能）。',effect:'新手前期不用管它，需要掀桌、抓人或处理卷宗时再点开选用。'},
     {n:6,color:'red',label:'后果预览+落子键',box:[40,1716,920,224],pin:[265,1932],to:[500,1880],title:'实时后果预览条 + 红色最终执行键',what:'预览条会在你落子前提前算好消耗、部门/棋子协助加值与风险警告。',effect:'确认无误后点右下角红色按钮正式掷骰结算；真点错了还能点页面顶部「回退上一轮」。'}
    ]
   }
  ]
 },
 {
  code:'06',
  nav:'第一天 5 步起手',
  sub:'对手雷达图解 · 3 大避坑红线',
  tag:'第六章 · 06 / 06 · 照着做完第一天，彻底上手',
  title:'第一天 5 步起手 + 看懂右侧「对手雷达」',
  lead:'第一次进局不知先点啥？先对照左侧这张「主席团六席雷达图」抓重点，再照着右侧 5 个动作打完第一天！',
  boards:[
   {
    id:'b6_rivals',
    layout:'split',
    img:'img/guide/g6_rivals.jpg',
    w:1000,h:2503,
    caption:'实机图解 · 右侧「主席团六席实时雷达」怎么看？',
    pins:[
     {n:1,color:'green',label:'看所在地点',box:[215,418,215,66],pin:[710,340],to:[430,448],title:'对手当前真实地点',what:'显示对方此刻人在哪里（如一号官邸、中央广播塔、近卫军基地）。',effect:'和你「同场」可直接 0 AP 面对面议事；不在同场则走红机专线或 0 AP 免费赶过去。'},
     {n:2,color:'gold',label:'红机1v1私聊',box:[408,495,112,68],pin:[755,585],to:[520,530],title:'「红机」加密私聊按钮（0 AP）',what:'不耗 AP 的 1v1 独立保密密聊窗口，拥有专属私人记忆。',effect:'用来私下试探底牌、交易卷宗或约盟友发起联名提案，绝不惊动外人。'},
     {n:3,color:'gold',label:'看态度选盟友',box:[565,756,120,86],pin:[340,945],to:[565,815],title:'对玩家态度数字（正数好拉、负数警惕）',what:'如图中霍恩 +35 偏友好、凯恩 −40 明显敌对。',effect:'开局优先挑态度最高的 3 个人做主攻盟友（加上你自己刚好凑满主席团 4 票）。'},
     {n:4,color:'red',label:'盯紧红色阴谋条',box:[702,772,248,74],pin:[765,675],to:[820,772],title:'最危险指标：红色阴谋进度条！',what:'每个对手背地里搞政变、串通或给你下套的蓄力条。',effect:'只要看到谁的红条冲过 60–65%，立刻用 1 AP「调查政敌」打掉 −22% 并顺手挖黑料，否则蓄满会把你双规出局！'},
     {n:5,color:'gold',label:'未抵京代表提醒',box:[218,2122,340,124],pin:[725,2048],to:[558,2155],title:'异地滞留提醒（如匹兹堡未抵华盛顿）',what:'说明地方工潮或铁路中断拖住了这位委员的进京专列。',effect:'去「联邦地图」帮他稳控地方或发密电，能直接赚一大波好感与地方票仓！'}
    ]
   }
  ],
  quickSteps:[
   ['STEP 1','0 AP 免费摸底','点 01–04 建议选项或用「议事 (0 AP)」先和同场委员聊一轮，不花 AP 先摸口风。'],
   ['STEP 2','会议厅圈 3 盟友','点开「会议」看 6 位同僚的态度与政治压力，挑 3 个最容易拉拢的当主攻目标。'],
   ['STEP 3','盯红条打阴谋','扫一眼右侧雷达：谁的红色阴谋条涨最快，立刻花 1 AP「调查政敌」压下去顺带挖卷宗。'],
   ['STEP 4','锁票拿 4 票授权','用「拉拢」或「起草修正案（5 政资）」拉正 3 席后，早点「表决」锁定主席团过半授权。'],
   ['STEP 5','推过全会 61 票','拿授权后盯「联邦地图」灭火拉票，把全会预计赞成推过 61 席，第 7 天稳赢登顶！']
  ],
  pitfalls:[
   ['🚫 坑 1：别没核验就公开黑料','没盖「已核验」绿章的卷宗可能是伪造陷阱，直接公开被拆穿会反噬 −12 合法性。先核验再亮证！'],
   ['🚫 坑 2：紧张度 < 60 别手滑军推/硬抓人','和平期无授权抓捕或越权军推会直接引爆全员反水、合法性暴跌。铁腕路线请等紧张度 ≥ 60 或先拿授权。'],
   ['💡 宝藏功能：回退 + 导演室','手滑点错？点顶部「回退上一轮」最多连撤 10 轮！接大模型后若 AI 写穿帮，用「导演室」0 AP 直接改文。']
  ]
 }
]

function renderTutorialFlowSvg(){
 return `<div class="tut-flow-box">
  <div class="tut-flow-head"><span>⚡ 两步合法接班总览 · 0 AP 免费 vs 1 AP 推时钟</span></div>
  <svg class="tut-flow-svg" viewBox="0 0 1000 315" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="七日两步接班流程图">
   <defs>
    <marker id="tfArrGold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#f3c46b"/></marker>
    <marker id="tfArrGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#6ee6ab"/></marker>
   </defs>
   <!-- 主线三阶段 -->
   <rect x="14" y="14" width="286" height="128" rx="8" fill="#172026" stroke="#d4b274" stroke-width="2"/>
   <rect x="14" y="14" width="286" height="30" rx="8" fill="#2a2115"/>
   <text x="28" y="34" fill="#f7d58d" font-size="15" font-weight="700">第 1 阶段 · 摸底与锁票</text>
   <text x="28" y="68" fill="#efe4cf" font-size="14">• 0 AP 免费议事 / 红机 / 查 7 机关</text>
   <text x="28" y="94" fill="#efe4cf" font-size="14">• 1 AP 游说、写修正案、查政敌阴谋</text>
   <text x="28" y="120" fill="#a8d8be" font-size="13">目标：除自己外，再拉拢 3 位在任委员</text>

   <line x1="304" y1="78" x2="346" y2="78" stroke="#f3c46b" stroke-width="3.5" marker-end="url(#tfArrGold)"/>

   <rect x="356" y="14" width="288" height="128" rx="8" fill="#1d1b16" stroke="#f3c46b" stroke-width="2.5"/>
   <rect x="356" y="14" width="288" height="30" rx="8" fill="#3a2714"/>
   <text x="370" y="34" fill="#ffe4a3" font-size="15" font-weight="700">第一步过关 · 主席团 ≥ 4/7 票</text>
   <text x="370" y="68" fill="#f5ead4" font-size="14">• 发起「主席团表决」过半即拿授权</text>
   <text x="370" y="94" fill="#f5ead4" font-size="14">• 获权主持国丧，解锁中央全会资格</text>
   <text x="370" y="120" fill="#f3c46b" font-size="13">提示：有人落马时过半线自动下调！</text>

   <line x1="648" y1="78" x2="690" y2="78" stroke="#6ee6ab" stroke-width="3.5" marker-end="url(#tfArrGreen)"/>

   <rect x="700" y="14" width="286" height="128" rx="8" fill="#13241d" stroke="#5fd89c" stroke-width="2.5"/>
   <rect x="700" y="14" width="286" height="30" rx="8" fill="#183a2b"/>
   <text x="714" y="34" fill="#a3f7cb" font-size="15" font-weight="700">第二步登顶 · 全会 ≥ 61/120 票</text>
   <text x="714" y="68" fill="#eaf8f0" font-size="14">• 中央五大系统 94 席 + 四大省 26 席</text>
   <text x="714" y="94" fill="#eaf8f0" font-size="14">• 第 5–6 天可冒险提前开，第 7 天无惩罚</text>
   <text x="714" y="120" fill="#7ee8b2" font-size="13">★ 过 61 票追认即正式就任最高主席！</text>

   <!-- 下半区：0 AP vs 1 AP + 三条失败红线 -->
   <rect x="14" y="164" width="474" height="136" rx="8" fill="#111a1e" stroke="#4da68277" stroke-width="1.8"/>
   <text x="30" y="191" fill="#8ff0be" font-size="15" font-weight="700">⏱ 回合铁律：0 AP 免费 vs 1 AP 推时钟</text>
   <rect x="30" y="205" width="70" height="24" rx="12" fill="#163b2a" stroke="#5fd89c"/><text x="65" y="222" text-anchor="middle" fill="#a8f5ce" font-size="13" font-weight="700">0 AP 免费</text>
   <text x="110" y="222" fill="#dfd7c8" font-size="13.5">议事/赶路 · 红机私聊 · 看 7 机关 · 应对危机 · 回退</text>
   <rect x="30" y="240" width="70" height="24" rx="12" fill="#3c1b18" stroke="#e86a5a"/><text x="65" y="257" text-anchor="middle" fill="#ffc4bc" font-size="13" font-weight="700">1 AP 扣点</text>
   <text x="110" y="257" fill="#dfd7c8" font-size="13.5">政令 · 拉拢 · 调查 · 修正案 · 卷宗 · 稳控 · 表决 · 军推</text>
   <text x="30" y="286" fill="#d9be89" font-size="12.5">▶ 用完第 3 点 AP 或点「休整」→ 时钟 +6h、补满 3 AP、政敌同步暗动</text>

   <rect x="506" y="164" width="480" height="136" rx="8" fill="#1e1314" stroke="#e55a4b88" stroke-width="1.8"/>
   <text x="522" y="191" fill="#ff9487" font-size="15" font-weight="700">🚨 三条即死红线（碰一条就出局）</text>
   <text x="522" y="222" fill="#f3dcd7" font-size="14">① 合法性跌到 0 → 威信彻底崩盘被迫下台</text>
   <text x="522" y="252" fill="#f3dcd7" font-size="14">② 政敌红色阴谋条蓄满 → 发动隔离审查把你拿下</text>
   <text x="522" y="282" fill="#f3dcd7" font-size="14">③ 第 7 天 168H 归零仍未过「主席团 + 全会」双授权</text>
  </svg>
 </div>`
}

function renderAnnotatedPhoto(photo,boardId,scaleMode='wide'){
 const {img:src,w,h,pins}=photo
 const sc=scaleMode==='dual'?1.95:scaleMode==='split'?1.62:1
 const r=Math.round(16*sc),fsNum=Math.round(16*sc),fsLbl=Math.round(15*sc),swBox=+(3*sc).toFixed(1),swArr=+(3.6*sc).toFixed(1)
 const padX=Math.round(10*sc),bh=Math.round(30*sc)
 const palette={
  gold:{main:'#f4c462',fill:'rgba(244,196,98,0.14)',bg:'#271c0d',txt:'#fff0ca'},
  red:{main:'#ff6355',fill:'rgba(255,99,85,0.15)',bg:'#331210',txt:'#ffe0dc'},
  green:{main:'#5be0a0',fill:'rgba(91,224,160,0.14)',bg:'#0f2b1f',txt:'#d6ffea'}
 }
 const svgItems=pins.map(p=>{
  const c=palette[p.color||'gold']||palette.gold
  const [bx,by,bw,bhBox]=p.box
  const [px,py]=p.pin
  const [tx,ty]=p.to
  const estTxtW=Math.round((p.label.length*fsLbl*0.92)+padX*2+r*2.2)
  const pillW=Math.min(w-16,Math.max(Math.round(92*sc),estTxtW))
  const pillX=Math.max(8,Math.min(w-pillW-8,Math.round(px-pillW/2)))
  const pillY=Math.max(8,Math.min(h-bh-8,Math.round(py-bh/2)))
  const cx=pillX+r+Math.round(4*sc),cy=pillY+Math.round(bh/2)
  // 箭头从气泡边缘平滑指向目标框内点
  const sx=Math.max(pillX+8,Math.min(pillX+pillW-8,tx))
  const sy=ty<pillY?pillY:(ty>pillY+bh?pillY+bh:cy)
  const mx=Math.round((sx+tx)/2),my=Math.round((sy+ty)/2)
  const arrId=`arr_${boardId}_${p.n}`
  return `<g class="tut-pin-g" data-board="${esc(boardId)}" data-pin="${p.n}">
   <rect class="tut-hl-box" x="${bx}" y="${by}" width="${bw}" height="${bhBox}" rx="${Math.round(6*sc)}" fill="${c.fill}" stroke="${c.main}" stroke-width="${swBox}"/>
   <path d="M ${sx} ${sy} Q ${mx} ${sy} ${tx} ${ty}" fill="none" stroke="#080b0e" stroke-width="${+(swArr+3.2).toFixed(1)}" stroke-linecap="round"/>
   <path class="tut-arrow" d="M ${sx} ${sy} Q ${mx} ${sy} ${tx} ${ty}" fill="none" stroke="${c.main}" stroke-width="${swArr}" stroke-linecap="round" marker-end="url(#${arrId})"/>
   <rect class="tut-pill-bg" x="${pillX}" y="${pillY}" width="${pillW}" height="${bh}" rx="${Math.round(bh/2)}" fill="${c.bg}" stroke="${c.main}" stroke-width="${+(2.2*sc).toFixed(1)}"/>
   <circle cx="${cx}" cy="${cy}" r="${Math.round(r*0.78)}" fill="${c.main}"/>
   <text x="${cx}" y="${cy+Math.round(fsNum*0.34)}" text-anchor="middle" fill="#121417" font-size="${fsNum}" font-weight="900" font-family="Consolas,sans-serif">${p.n}</text>
   <text x="${cx+r+Math.round(4*sc)}" y="${cy+Math.round(fsLbl*0.34)}" fill="${c.txt}" font-size="${fsLbl}" font-weight="700" font-family="sans-serif">${esc(p.label)}</text>
  </g>`
 }).join('')

 const defs=pins.map(p=>{
  const c=(palette[p.color||'gold']||palette.gold).main
  return `<marker id="arr_${esc(boardId)}_${p.n}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${c}" stroke="#080b0e" stroke-width="0.9"/></marker>`
 }).join('')

 return `<div class="tut-shot-frame" style="aspect-ratio:${w}/${h}">
  <img src="${esc(src)}" alt="${esc(boardId)}" loading="eager">
  <svg class="tut-svg-ov" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${svgItems}</svg>
  <button type="button" class="tut-zoom-btn" data-zoom-src="${esc(src)}" title="放大原图仔细查看">🔍 放大</button>
 </div>`
}

function renderLegendItem(item,boardId){
 const colCls=item.color||'gold'
 return `<div class="tut-anno-card ${colCls}" data-board="${esc(boardId)}" data-pin="${item.n}">
  <div class="tut-anno-head"><span class="tut-anno-num ${colCls}">${item.n}</span><b>${esc(item.title)}</b></div>
  <div class="tut-anno-line"><span class="tut-tag what">是什么</span><span>${esc(item.what)}</span></div>
  <div class="tut-anno-line"><span class="tut-tag eff">会怎样</span><span>${esc(item.effect)}</span></div>
 </div>`
}

function renderTutorialBoard(b){
 if(b.layout==='dual'){
  return `<div class="tut-board tut-board-dual" data-board="${esc(b.id)}">
   <div class="tut-board-cap">${esc(b.caption)}</div>
   <div class="tut-dual-phones">
    <div class="tut-phone-col"><div class="tut-phone-tag">📱 首屏状态（直出剧情）</div>${renderAnnotatedPhoto(b.left,b.id,'dual')}</div>
    <div class="tut-phone-col"><div class="tut-phone-tag">📂 点「局势抽屉」滑出</div>${renderAnnotatedPhoto(b.right,b.id,'dual')}</div>
   </div>
   <div class="tut-anno-grid">${b.legend.map(x=>renderLegendItem(x,b.id)).join('')}</div>
  </div>`
 }
 if(b.layout==='split'){
  return `<div class="tut-board tut-board-split" data-board="${esc(b.id)}">
   <div class="tut-board-cap">${esc(b.caption)}</div>
   <div class="tut-split-body">
    <div class="tut-split-photo">${renderAnnotatedPhoto(b,b.id,'split')}</div>
    <div class="tut-split-legend">${b.pins.map(x=>renderLegendItem(x,b.id)).join('')}</div>
   </div>
  </div>`
 }
 return `<div class="tut-board tut-board-wide" data-board="${esc(b.id)}">
  <div class="tut-board-cap">${esc(b.caption)}</div>
  ${renderAnnotatedPhoto(b,b.id,'wide')}
  <div class="tut-anno-grid">${b.pins.map(x=>renderLegendItem(x,b.id)).join('')}</div>
 </div>`
}

function openTutorial(step=0){
 let curIdx=Math.max(0,Math.min(TUTORIAL_STEPS.length-1,step))
 let activeTabIdx=0
 let query=''
 modal(`<div class="tut-shell">
  <div class="tut-header">
   <div><div class="meta">中央书记处 · 实机图文操作手册（共 ${TUTORIAL_STEPS.length} 章 · 带箭头标注）</div><h2>联邦真空 197X · 图文并茂新手指南</h2></div>
   <input id="tutSearch" type="search" placeholder="搜索按钮、面板或后果（如：阴谋、军推、AP、卷宗、手机）…">
  </div>
  <div class="tut-layout">
   <aside class="tut-nav" id="tutNav"></aside>
   <div class="tut-main" id="tutMain"></div>
  </div>
  <div class="tut-foot">
   <button type="button" id="tutPrev">← 上一章</button>
   <span id="tutPage"></span>
   <div class="tut-foot-r">
    <button type="button" id="tutNext" class="red">下一章 →</button>
   </div>
  </div>
  <div class="tut-lightbox" id="tutLightbox" hidden><img id="tutLbImg" alt="放大预览"><button type="button" id="tutLbClose">关闭预览 ×</button></div>
 </div>`)

 const bindBoardInteractions=()=>{
  const main=$('#tutMain')
  const focusPin=(boardId,pinNum)=>{
   main.querySelectorAll(`.tut-pin-g[data-board="${boardId}"]`).forEach(el=>el.classList.toggle('is-active',el.dataset.pin===String(pinNum)))
   main.querySelectorAll(`.tut-anno-card[data-board="${boardId}"]`).forEach(el=>el.classList.toggle('is-active',el.dataset.pin===String(pinNum)))
  }
  main.querySelectorAll('.tut-pin-g').forEach(gEl=>{
   const hit=()=>{
    focusPin(gEl.dataset.board,gEl.dataset.pin)
    const card=main.querySelector(`.tut-anno-card[data-board="${gEl.dataset.board}"][data-pin="${gEl.dataset.pin}"]`)
    if(card)card.scrollIntoView({behavior:'smooth',block:'nearest'})
   }
   gEl.addEventListener('click',hit)
   gEl.addEventListener('mouseenter',()=>focusPin(gEl.dataset.board,gEl.dataset.pin))
  })
  main.querySelectorAll('.tut-anno-card').forEach(card=>{
   card.addEventListener('click',()=>focusPin(card.dataset.board,card.dataset.pin))
   card.addEventListener('mouseenter',()=>focusPin(card.dataset.board,card.dataset.pin))
  })
  main.querySelectorAll('.tut-zoom-btn').forEach(btn=>{
   btn.onclick=(e)=>{
    e.stopPropagation()
    const lb=$('#tutLightbox'),im=$('#tutLbImg')
    if(lb&&im){im.src=btn.dataset.zoomSrc;lb.hidden=false}
   }
  })
  const lb=$('#tutLightbox')
  if(lb)lb.onclick=()=>{lb.hidden=true}
  if($('#tutLbClose'))$('#tutLbClose').onclick=(e)=>{e.stopPropagation();if(lb)lb.hidden=true}
 }

 const render=()=>{
  const q=query.trim().toLowerCase()
  $('#tutNav').innerHTML=TUTORIAL_STEPS.map((t,i)=>`<button type="button" class="tut-nav-btn ${!q&&i===curIdx?'active':''}" data-step="${i}">
   <span class="tut-code">${esc(t.code)}</span>
   <span class="tut-nav-txt"><b>${esc(t.nav)}</b><small>${esc(t.sub)}</small></span>
  </button>`).join('')
  $('#tutNav').querySelectorAll('button').forEach(b=>b.onclick=()=>{
   query='';$('#tutSearch').value='';curIdx=+b.dataset.step;render()
  })

  if(q){
   const hits=[]
   TUTORIAL_STEPS.forEach((ch,chIdx)=>{
    const collectBoard=(b,tabIdx=-1)=>{
     const list=b.layout==='dual'?b.legend:(b.pins||[])
     for(const item of list){
      const hay=(ch.nav+item.title+item.what+item.effect+(item.label||'')).toLowerCase()
      if(hay.includes(q))hits.push({ch,chIdx,tabIdx,item})
     }
    }
    ;(ch.boards||[]).forEach(b=>collectBoard(b,-1))
    ;(ch.tabs||[]).forEach((t,ti)=>collectBoard(t.board,ti))
    ;(ch.quickSteps||[]).forEach(([st,h,p])=>{if((ch.nav+st+h+p).toLowerCase().includes(q))hits.push({ch,chIdx,tabIdx:-1,item:{n:'★',color:'gold',title:st+' · '+h,what:p,effect:'点击跳转到第 '+ch.code+' 章查看实机配图'}})})
    ;(ch.pitfalls||[]).forEach(([h,p])=>{if((ch.nav+h+p).toLowerCase().includes(q))hits.push({ch,chIdx,tabIdx:-1,item:{n:'!',color:'red',title:h,what:p,effect:'点击跳转到第 '+ch.code+' 章查看避坑图解'}})})
    ;(ch.extraCards||[]).forEach(([h,p])=>{if((ch.nav+h+p).toLowerCase().includes(q))hits.push({ch,chIdx,tabIdx:-1,item:{n:'i',color:'gold',title:h,what:p,effect:'点击跳转到第 '+ch.code+' 章查看全机关说明'}})})
   })
   $('#tutMain').innerHTML=hits.length
    ? `<div class="tut-search-meta">检索「<b>${esc(query)}</b>」共找到 <strong>${hits.length}</strong> 条图解说明（点击任意卡片直达对应章节大图）</div>
       <div class="tut-anno-grid">${hits.map((x,idx)=>`<div class="tut-anno-card tut-hit-jump ${x.item.color||'gold'}" data-hit="${idx}">
        <div class="tut-card-ch">第 ${esc(x.ch.code)} 章 · ${esc(x.ch.nav)} → 点此看图</div>
        <div class="tut-anno-head"><span class="tut-anno-num ${x.item.color||'gold'}">${esc(x.item.n)}</span><b>${esc(x.item.title)}</b></div>
        <div class="tut-anno-line"><span class="tut-tag what">是什么</span><span>${esc(x.item.what)}</span></div>
        <div class="tut-anno-line"><span class="tut-tag eff">会怎样</span><span>${esc(x.item.effect)}</span></div>
       </div>`).join('')}</div>`
    : `<div class="tut-empty">未找到与「${esc(query)}」相关的图解，试试搜：AP、阴谋、地图、卷宗、联证、军推、红机、手机、抽屉。</div>`
   $('#tutMain').querySelectorAll('.tut-hit-jump').forEach(el=>el.onclick=()=>{
    const h=hits[+el.dataset.hit]
    if(!h)return
    query='';$('#tutSearch').value='';curIdx=h.chIdx
    if(h.tabIdx>=0)activeTabIdx=h.tabIdx
    render()
   })
   $('#tutPage').textContent='检索模式 · 共 '+hits.length+' 条结果'
   $('#tutPrev').disabled=true
   $('#tutNext').textContent='清空搜索'
   $('#tutNext').onclick=()=>{query='';$('#tutSearch').value='';render()}
   return
  }

  const s=TUTORIAL_STEPS[curIdx]
  let bodyHtml=`<div class="tut-ch-head">
   <div class="meta">${esc(s.tag)}</div>
   <h3>${esc(s.title)}</h3>
   <p class="tut-lead">${esc(s.lead)}</p>
  </div>`

  if(s.flowDiagram)bodyHtml+=renderTutorialFlowSvg()
  if(s.boards)bodyHtml+=s.boards.map(renderTutorialBoard).join('')

  if(s.tabs){
   const tIdx=Math.max(0,Math.min(s.tabs.length-1,activeTabIdx))
   bodyHtml+=`<div class="tut-organ-tabs">${s.tabs.map((t,i)=>`<button type="button" class="tut-organ-tab ${i===tIdx?'active':''}" data-tab="${i}">
    <span class="tot-ico">${typeof ico==='function'?ico(t.icon):'◆'}</span>
    <span class="tot-txt"><b>${esc(t.label)}</b><small>${esc(t.sub)}</small></span>
   </button>`).join('')}</div>`
   bodyHtml+=renderTutorialBoard(s.tabs[tIdx].board)
   if(s.extraCards){
    bodyHtml+=`<div class="tut-extra-row">${s.extraCards.map(([h,p])=>`<div class="tut-card"><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('')}</div>`
   }
  }

  if(s.quickSteps){
   bodyHtml+=`<div class="tut-sec"><h4>一、第一天 5 步起手路线（跟着做不迷路）</h4>
    <div class="tut-steps-strip">${s.quickSteps.map(([st,h,p])=>`<div class="tut-step-pill"><span class="tsp-code">${esc(st)}</span><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('')}</div>
   </div>`
  }
  if(s.pitfalls){
   bodyHtml+=`<div class="tut-sec"><h4>二、三条避坑铁律 & 救命功能</h4>
    <div class="tut-pit-grid">${s.pitfalls.map(([h,p])=>`<div class="tut-pit-card"><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('')}</div>
   </div>`
  }

  $('#tutMain').innerHTML=bodyHtml
  $('#tutMain').scrollTop=0
  $('#tutMain').querySelectorAll('.tut-organ-tab').forEach(btn=>btn.onclick=()=>{
   activeTabIdx=+btn.dataset.tab
   render()
  })
  bindBoardInteractions()

  $('#tutPage').textContent=`第 ${curIdx+1} / ${TUTORIAL_STEPS.length} 章`
  $('#tutPrev').disabled=curIdx===0
  $('#tutPrev').onclick=()=>{if(curIdx>0){curIdx--;render()}}
  if(curIdx<TUTORIAL_STEPS.length-1){
   $('#tutNext').textContent='下一章：'+TUTORIAL_STEPS[curIdx+1].nav+' →'
   $('#tutNext').onclick=()=>{curIdx++;render()}
  }else{
   $('#tutNext').textContent='全部看懂了，立即开始执政 →'
   $('#tutNext').onclick=()=>{try{localStorage.setItem('fed197x_tutorial_seen','1')}catch{}$('dialog').close()}
  }
 }
 $('#tutSearch').oninput=e=>{query=e.target.value;render()}
 render()
}

function renderKindSelect(selected='自由行动'){
 const h=g.sd.主角,w=g.sd.世界状态
 const hasFile=Object.values(h.机密档案库||{}).some(f=>!f.已使用&&!f.已销毁)
 const used=new Set()
 const labelFor=k=>{
  if(k==='自由讨论')return '赶路 / 现场议事（0 AP · 移动与多人公开交谈）'
  if(k==='应对危机')return g.sd.待处理事件?'[急] 应对危机（0 AP · 突发反应检定）':'应对危机（当前无突发危机）'
  if(k==='表决政敌议案')return g.pendingMotion?(g.pendingMotion.isCrisis?'[急] 表决紧急提案（0 AP · 即时唱票）':g.pendingMotion.isAlly?'[联名] 表决同盟议案（0 AP · 联名唱票）':'[唱票] 表决政敌议案（0 AP · 即时唱票）'):'表决突发议案（当前无待表决动议）'
  if(k==='自由行动')return '自由行动（1 AP）'
  if(k==='全会表决'&&(!g.auth||w.天数<5))return k+'（需主席团授权且第5天起）'
  if(k==='全会表决'&&g.auth&&w.天数>=5&&w.天数<7)return '全会表决（提前紧急召开 · 倾−10）'
  if(k==='军推'&&w.局势紧张度<60)return '军推（紧张度<60 · 越权政变高反噬）'
  if(k==='雇佣暗桩'){
   if(g.fundCooldowns?.hireDay===w.天数)return '雇佣暗桩（今日已用 · 明日可再启用）'
   return (Number(h.政治资源?.秘密资金)||0)<10?'雇佣暗桩（0 AP · 秘密资金不足 10）':'雇佣暗桩（0 AP · −10秘资 → 军警+7）'
  }
  if(k==='销毁密电'){
   const tr=Number(g.sd?.境外态势?.通敌留痕||0)
   if(tr<=0)return '销毁密电（0 AP · 当前无通敌留痕）'
   return (Number(h.政治资源?.秘密资金)||0)<12?'销毁密电（0 AP · 秘密资金不足 12）':'销毁密电（0 AP · −12秘资 → 留痕−20）'
  }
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

function plenumEstimate(g){
 return (g.ratified?g.lastPlenumReport?.yes:null)??g.plenumPreview?.estYes??Object.values(g.sd.地方与部门票仓||{}).reduce((sum,v)=>sum+blocSupport(v),0)
}

function guideBanner(){
 if(g.end)return ''
 let hidden=false
 try{hidden=localStorage.getItem('fed197x_guide_hide')==='1'}catch{}
 if(hidden)return '<button class="cabRestore" id="restoreGuide">显示进度条</button>'
 if(g.endgameCoup?.active)return `<section class="guide-banner cabAudit"><strong>午夜政变 · 剩余 ${g.endgameCoup.roundsLeft} 轮</strong>首都控制 ${g.office.nodes}/5 · 夺取三处据点、隔离首脑或反制两次 <button onclick="wargamePanel()">军推</button></section>`
 const active=Object.entries(g.sd.主席团成员||{}).filter(([,a])=>a.状态==='在任')
 const support=1+active.filter(([n])=>['公开呼应','程序支持','口头友善'].includes(g.seats?.[n]?.publicStance)).length
 const threshold=Math.floor((active.length+1)/2)+1
 const estimate=plenumEstimate(g)
 return `<section class="guide-banner compact-guide" id="guideBanner">
  <div class="gb-compact-row">
   <div class="mandate">
    <div class="mandate-goals"><span>调查老书记之死${g.caseEnabled?' · '+(g.story?.disposition||('复核 '+(g.story?.records?.length||0)+'/3')):''}</span><span>${g.auth?'已获得主席团授权':'待获得主席团授权'+(active.length?' · 预计支持 '+support+'/'+threshold:'')}</span><span>获得61票过半上位</span></div>
    <div class="mandate-track" role="progressbar" aria-label="全会预计赞成票，61 票过半" aria-valuemin="0" aria-valuemax="120" aria-valuenow="${Math.min(120,estimate)}">
     <i style="width:${Math.min(100,estimate/120*100)}%"></i>
    </div>
   </div>
   <div class="mandate-count">${g.ratified?'正式赞成':'预计赞成'} <b>${g.ratified?g.lastPlenumReport?.yes??estimate:estimate}</b> / 120 席 <span>${g.ratified?'表决通过':estimate>=61?'预计过半':'还差 '+(61-estimate)+' 票'}</span></div>
   <div class="gb-btns">
    <button type="button" class="gb-ico-btn" onclick="openTutorial(0)" title="打开图解新手指南">？指南</button>
    <button type="button" class="gb-ico-btn" id="hideGuide" title="收起顶部向导">×</button>
   </div>
  </div>
 </section>`
}

function blocSupport(v){
 const seats=Number(v.席位)||0,tend=Number(v.倾向)||0
 return Math.round(seats*Math.max(.05,Math.min(.95,(tend+50)/100)))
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
   return `<button type="button" data-cat="${k}" class="${curCat===k?'active':''}">${ico(icon)}${label} <span>${cnt}</span></button>`
  }).join('')
  $('#arcTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{curCat=b.dataset.cat;render()})

  const nav=$('#arcNav')
  if(!filtered.length){
   nav.innerHTML='<div class="arc-empty">未检索到匹配档案</div>'
   $('#arcReader').innerHTML='<div class="arc-empty">请更换关键词或切换分类</div>'
   return
  }
  const groups=curCat==='all'?ARCHIVE_CATS.slice(1).map(([k,label,icon])=>({k,label:ico(icon)+label,list:filtered.filter(x=>x.cat===k)})).filter(g=>g.list.length):[{k:curCat,label:'',list:filtered}]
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
function urlOriginKey(u){try{return new URL(String(u||'').trim()).origin}catch{return ''}}
function getModelsCacheMap(){
 try{const o=JSON.parse(localStorage.getItem('fed197x_models_by_origin')||'{}');return o&&typeof o==='object'?o:{}}catch{return {}}
}
function getModelsForUrl(urlStr,extras=[]){
 const map=getModelsCacheMap()
 const ori=urlOriginKey(urlStr)
 const byOri=ori&&Array.isArray(map[ori])?map[ori]:[]
 let globalCache=[]
 try{const raw=JSON.parse(localStorage.getItem('fed197x_models_cache')||'[]');if(Array.isArray(raw))globalCache=raw}catch{}
 const allByOri=Object.values(map).flat().filter(Boolean)
 return [...new Set([...byOri,...extras,...globalCache,...allByOri,...PRESET_MODELS].map(x=>String(x||'').trim()).filter(Boolean))]
}
function saveModelsForUrl(urlStr,models){
 const clean=[...new Set((Array.isArray(models)?models:[]).map(x=>String(x||'').trim()).filter(Boolean))]
 if(!clean.length)return
 const ori=urlOriginKey(urlStr)
 if(ori){
  const map=getModelsCacheMap()
  map[ori]=clean
  try{localStorage.setItem('fed197x_models_by_origin',JSON.stringify(map))}catch{}
 }
 try{
  const prev=JSON.parse(localStorage.getItem('fed197x_models_cache')||'[]')
  const merged=[...new Set([...clean,...(Array.isArray(prev)?prev:[])])].slice(0,200)
  localStorage.setItem('fed197x_models_cache',JSON.stringify(merged))
 }catch{}
}

$('#models').onclick=()=>{
 const c=data.config
 let cachedModels=[]
 try{const raw=JSON.parse(localStorage.getItem('fed197x_models_cache')||'[]');if(Array.isArray(raw))cachedModels=raw}catch{}
 const savedSeats=Array.isArray(c.seatModels)?c.seatModels:[]
 const seatMeta=window.FedArena?.SEAT_META||[
  {index:0,short:'格雷戈里',dept:'中央书记处',portrait:'gregory'},
  {index:1,short:'凯恩',dept:'国家保卫部',portrait:'kane'},
  {index:2,short:'霍恩',dept:'近卫装甲一师',portrait:'horn'},
  {index:3,short:'兰伯特',dept:'联邦政务院',portrait:'lambert'},
  {index:4,short:'莫罗',dept:'中央宣传部',portrait:'moro'},
  {index:5,short:'克劳斯',dept:'中央军委',portrait:'klaus'},
  {index:6,short:'斯通',dept:'五大湖共和国',portrait:'stone'}
 ]
 let modelList=getModelsForUrl(c.url,[c.model,c.agent,...savedSeats.map(s=>s?.model)])
 const combo=(id,labelText,curVal,allowEmpty)=>`<label>${labelText}<div class="model-combo"><select id="${id}Pick">${allowEmpty?'<option value="">（留空复用叙事模型）</option>':'<option value="">-- 下拉选择模型 --</option>'}${modelList.map(m=>`<option value="${esc(m)}" ${m===curVal?'selected':''}>${esc(m)}</option>`).join('')}</select><input id="${id}" type="text" autocomplete="off" value="${esc(curVal)}" placeholder="${allowEmpty?'留空则复用叙事模型，或下拉/手填':'下拉选择或直接输入模型名称'}"></div></label>`
 const seatRowsHtml=seatMeta.map(sm=>{
  const cur=savedSeats[sm.index]||{}
  const sModels=getModelsForUrl(cur.url||c.url,[cur.model,c.model,c.agent])
  return `<div class="seat-cfg-row" data-seat-idx="${sm.index}">
   <div class="seat-cfg-id">${img(sm.portrait,'seat-cfg-ava')}<div><b>${esc(sm.short)}</b><small>${esc(sm.dept)}</small></div></div>
   <div class="seat-cfg-fields">
    <div class="seat-cfg-top">
     <select class="seat-m-pick" data-sidx="${sm.index}"><option value="">（留空复用主代理/叙事模型）</option>${sModels.map(m=>`<option value="${esc(m)}" ${m===(cur.model||'')?'selected':''}>${esc(m)}</option>`).join('')}</select>
     <input class="seat-m-inp" data-sidx="${sm.index}" type="text" autocomplete="off" value="${esc(cur.model||'')}" placeholder="独立模型名（留空复用）">
     <input class="seat-lbl-inp" data-sidx="${sm.index}" type="text" autocomplete="off" value="${esc(cur.label||'')}" placeholder="简称/战队名（选填）">
     <button type="button" class="seat-test-btn" data-sidx="${sm.index}">测试</button>
    </div>
    <div class="seat-cfg-adv">
     <input class="seat-url-inp" data-sidx="${sm.index}" type="text" autocomplete="off" value="${esc(cur.url||'')}" placeholder="独立接口 URL（选填，留空复用上方主接口）">
     <input class="seat-key-inp" data-sidx="${sm.index}" type="password" autocomplete="new-password" value="" placeholder="${cur.hasKey?'已存独立密钥，留空沿用':'独立 API Key（选填，留空复用主密钥）'}">
     <button type="button" class="seat-fetch-btn" data-sidx="${sm.index}">拉取模型</button>
    </div>
   </div>
  </div>`
 }).join('')
 modal(`<h2>叙事与政敌模型</h2>${field('推演方式',sel('mode',modes,c.mode))}
 <div id="modeHintBox" class="mode-hint-box"></div>
 <label>主接口根地址（支持 OpenAI 兼容 / PG 反代 / Google Gemini 原生地址）<div class="model-url-row"><input id="url" type="text" autocomplete="off" value="${esc(c.url)}" placeholder="如 https://api.openai.com/v1 或 http://127.0.0.1:2048/v1 或 https://generativelanguage.googleapis.com/v1beta"><button type="button" id="fetchModels">拉取模型列表</button></div></label>
 ${field('主接口协议格式',sel('apiFormat',[['auto','自动识别（推荐 · 兼容 OpenAI / PG反代 / Gemini原生）'],['openai','OpenAI 兼容格式（/v1/chat/completions）'],['gemini','Google Gemini 原生格式（/v1beta/models/:generateContent）']],c.apiFormat||'auto'))}
 ${combo('model','主叙事导演模型（写正史、旁白与后日谈）',c.model,false)}
 <div id="sharedAgentWrap">${combo('agent','副模型 / 共同代理模型（多代理下政敌共用；其他模式用于选项补全与议案解析；留空复用叙事模型）',c.agent,true)}
 <div class="agent-api-box">
   <label>副模型独立接口地址（选填，留空复用主接口；支持 PG 反代或 Gemini 原生地址）<div class="model-url-row"><input id="agentUrl" type="text" autocomplete="off" value="${esc(c.agentUrl||'')}" placeholder="如 http://127.0.0.1:2048/v1 或 https://generativelanguage.googleapis.com/v1beta"><button type="button" id="fetchAgentModels">拉取副模型列表</button></div></label>
   ${field('副模型协议格式',sel('agentApiFormat',[['auto','自动识别（推荐）'],['openai','OpenAI 兼容格式'],['gemini','Google Gemini 原生格式']],c.agentApiFormat||'auto'))}
  ${field('副模型 API Key',`<input id="agentKey" type="password" autocomplete="new-password" value="" placeholder="${c.hasAgentKey?'已设置，留空沿用':'选填；与主接口同源时留空复用主密钥'}">`)}
  <label><input id="clearAgent" type="checkbox"> 清除已保存的副模型密钥</label>
 </div></div>
 ${field('主接口 API Key',`<input id="key" type="password" autocomplete="new-password" value="${esc(c.key||'')}" placeholder="${c.hasKey?'已设置，留空沿用':''}">`)}
 <label><input id="clear" type="checkbox"> 清除此进程中的主密钥</label>
 <div id="symSeatsWrap" class="sym-seats-wrap" ${c.mode==='multi_sym'?'':'hidden'}>
  <div class="between sym-seats-head">
   <div><b>七席独立模型配置 · 对称对抗独立模式</b><small>切换为此模式后，六位政敌 AI 将获得与主角对等的 3 AP、独立资金/卷宗/军推与 AI 间密信串联能力，并可分别接入不同大模型。</small></div>
   <div class="row tight"><button type="button" id="seatCopyFirst">第1席接口/Key同步全席</button><button type="button" id="seatFillMain">全填主模型</button><button type="button" id="seatClearAll">全部留空复用</button></div>
  </div>
  <div class="seat-cfg-list">${seatRowsHtml}</div>
 </div>
 <details class="story-settings"><summary>模型高级参数 · 留空自动匹配</summary>
 <p>Gemini 4 Hydrogen 默认 8192 / 3072 Tokens、低推理、150 秒。其他模型默认 4096 / 1024、90 秒，不发送推理参数。重试与选项补全可能增加用量。</p>
 <div class="row">${[['storyLimit','叙事上限',1024,32768],['judgeLimit','判定上限',256,16384],['storyTemp','叙事温度',0,2],['timeoutSec','超时秒数',10,300],['retryCount','自动重试',0,2]].map(([key,label,min,max])=>field(label,`<input type="number" min="${min}" max="${max}" step="${key==='storyTemp'?0.01:1}" id="${key}" placeholder="自动" value="${esc(c[key]||'')}">`)).join('')}
 ${field('推理强度',sel('effort',[['auto','自动'],['off','不发送'],['low','低'],['medium','中'],['high','高']],c.effort||'auto'))}</div></details>
 <div class="row">${field('基调',sel('tone',[['realist','冷峻写实'],['thriller','铁幕悬疑'],['anime-ensemble','二次元群像']],c.tone))}${field('文风',sel('style',[['chronicle','政治实录'],['noir','密室谍战'],['epic','宏大群像']],c.style))}${field('视角',sel('pov',[['second','第二人称'],['third','第三人称']],c.pov))}${field('难度',sel('difficulty',[['normal','常轨'],['hard','高压'],['story','剧情']],c.difficulty))}</div><br><button id="apply" class="red">应用设置</button> <button id="test">测试叙事模型</button> <button id="testAgent">测试副模型</button><p id="feedback"></p>`)
 function syncModeUI(){
  const mVal=val('mode')
  const isSym=mVal==='multi_sym',isSharedMulti=mVal==='multi'
  const hintMap={
   demo:'离线演示模式：无需模型，纯本地规则与纪实模板运行。',
   single:'单模型模式：1 个叙事模型负责剧情演出，政敌由规则引擎驱动。',
   multi:'共同代理多代理模式（已全面优化）：全并发唤醒有 AP 委员（跳过空转提速省流），各代理互看上轮公开动向、多线暗动、友军代理落地助力并可结合局势自主拟定主席团议案。',
   multi_sym:'独立模式 · 多模型对称对抗：可为七席分别接入不同大模型与接口，且所有政敌 AI 升级为与主角完全对称的 3 AP、独立卷宗、战区军推、秘密资金与 AI 间加密私信串联！'
  }
  $('#modeHintBox').textContent=hintMap[mVal]||''
  $('#symSeatsWrap').hidden=!isSym
  if($('#sharedAgentWrap'))$('#sharedAgentWrap').hidden=mVal==='demo'
  if($('#testAgent'))$('#testAgent').hidden=mVal==='demo'
 }
 $('#mode').onchange=syncModeUI;syncModeUI()
 function collectSeatModels(){
  const list=[]
  for(let i=0;i<7;i++){
   list.push({
    model:(document.querySelector(`.seat-m-inp[data-sidx="${i}"]`)?.value||'').trim(),
    url:(document.querySelector(`.seat-url-inp[data-sidx="${i}"]`)?.value||'').trim(),
    key:(document.querySelector(`.seat-key-inp[data-sidx="${i}"]`)?.value||'').trim(),
    label:(document.querySelector(`.seat-lbl-inp[data-sidx="${i}"]`)?.value||'').trim()
   })
  }
  return list
 }
 function bindCombo(id,allowEmpty){
  const pick=$('#'+id+'Pick'),inp=$('#'+id)
  pick.onchange=()=>{inp.value=pick.value}
  inp.oninput=()=>{const v=inp.value.trim();pick.value=modelList.includes(v)?v:''}
  if(allowEmpty&&!inp.value)pick.value=''
 }
 function bindSeatCombos(){
  document.querySelectorAll('.seat-m-pick').forEach(pick=>{
   const idx=pick.dataset.sidx
   const inp=document.querySelector(`.seat-m-inp[data-sidx="${idx}"]`)
   pick.onchange=()=>{if(inp)inp.value=pick.value}
   if(inp)inp.oninput=()=>{const v=inp.value.trim();pick.value=modelList.includes(v)?v:''}
  })
 }
 function refillSeatSelect(idx,extraList=[]){
  const pick=document.querySelector(`.seat-m-pick[data-sidx="${idx}"]`)
  const inp=document.querySelector(`.seat-m-inp[data-sidx="${idx}"]`)
  const urlInp=document.querySelector(`.seat-url-inp[data-sidx="${idx}"]`)
  if(!pick)return
  const cur=inp?inp.value.trim():''
  const list=getModelsForUrl((urlInp?.value||'').trim()||val('url').trim()||c.url,[...extraList,cur,...modelList])
  pick.innerHTML='<option value="">（留空复用主代理/叙事模型）</option>'+list.map(m=>`<option value="${esc(m)}" ${m===cur?'selected':''}>${esc(m)}</option>`).join('')
  if(cur&&list.includes(cur))pick.value=cur
 }
 function refillSelects(){
  for(const [id,allowEmpty] of [['model',false],['agent',true]]){
   const pick=$('#'+id+'Pick'),cur=$('#'+id).value.trim()
   pick.innerHTML=(allowEmpty?'<option value="">（留空复用叙事模型）</option>':'<option value="">-- 下拉选择模型 --</option>')+modelList.map(m=>`<option value="${esc(m)}" ${m===cur?'selected':''}>${esc(m)}</option>`).join('')
   if(cur&&modelList.includes(cur))pick.value=cur
  }
  for(let i=0;i<7;i++)refillSeatSelect(i)
 }
 bindCombo('model',false)
 bindCombo('agent',true)
 bindSeatCombos()
 if($('#seatCopyFirst'))$('#seatCopyFirst').onclick=()=>{
  const u0=(document.querySelector('.seat-url-inp[data-sidx="0"]')?.value||'').trim()
  const k0=(document.querySelector('.seat-key-inp[data-sidx="0"]')?.value||'').trim()
  for(let i=1;i<7;i++){
   const ui=document.querySelector(`.seat-url-inp[data-sidx="${i}"]`)
   const ki=document.querySelector(`.seat-key-inp[data-sidx="${i}"]`)
   if(ui&&u0)ui.value=u0
   if(ki&&k0)ki.value=k0
  }
  refillSelects()
  $('#feedback').textContent='已将第 1 席接口地址与密钥同步到全部席位，可直接下拉分别挑选不同模型'
 }
 $('#seatFillMain').onclick=()=>{
  const mv=val('model').trim()||val('agent').trim()
  if(!mv){$('#feedback').textContent='请先在上方填写或选择主叙事模型';return}
  document.querySelectorAll('.seat-m-inp').forEach(inp=>{inp.value=mv})
  refillSelects()
 }
 $('#seatClearAll').onclick=()=>{
  document.querySelectorAll('.seat-m-inp,.seat-url-inp,.seat-key-inp,.seat-lbl-inp').forEach(inp=>{inp.value=''})
  refillSelects()
 }
 document.querySelectorAll('.seat-fetch-btn').forEach(btn=>btn.onclick=()=>task(async()=>{
  const sidx=Number(btn.dataset.sidx)
  const seatUrl=(document.querySelector(`.seat-url-inp[data-sidx="${sidx}"]`)?.value||'').trim()||val('url').trim()||c.url
  const seatKey=(document.querySelector(`.seat-key-inp[data-sidx="${sidx}"]`)?.value||'').trim()||val('key').trim()
  $('#feedback').textContent='正在从 '+seatMeta[sidx].short+' 的接口拉取可用模型列表…'
  try{
   const res=await api('models',{cfg:{url:seatUrl,key:seatKey},seatIndex:sidx})
   saveModelsForUrl(seatUrl,res.models)
   modelList=getModelsForUrl(val('url').trim()||c.url,[...res.models,...modelList])
   for(let i=0;i<7;i++)refillSeatSelect(i,res.models)
   const inp=document.querySelector(`.seat-m-inp[data-sidx="${sidx}"]`)
   const pick=document.querySelector(`.seat-m-pick[data-sidx="${sidx}"]`)
   if(inp&&!inp.value.trim()&&res.models.length){inp.value=res.models[0];if(pick)pick.value=res.models[0]}
   $('#feedback').textContent=seatMeta[sidx].short+' 已拉取 '+res.models.length+' 个可用模型并加入下拉栏！'
  }catch(e){$('#feedback').textContent=seatMeta[sidx].short+' 拉取模型失败：'+e.message}
 }))
 document.querySelectorAll('.seat-test-btn').forEach(btn=>btn.onclick=()=>task(async()=>{
  const sidx=Number(btn.dataset.sidx)
  const cfgObj={url:val('url').trim()||c.url,model:val('model').trim(),agent:val('agent').trim(),key:val('key').trim()}
  $('#feedback').textContent='正在测试第 '+(sidx+1)+' 席（'+seatMeta[sidx].short+'）模型接口…'
  try{
   const res=await api('testSeat',{seatIndex:sidx,seatModels:collectSeatModels(),cfg:cfgObj})
   $('#feedback').textContent=seatMeta[sidx].short+' 独立模型 ['+res.model+'] 已返回有效 JSON！'
  }catch(e){$('#feedback').textContent=seatMeta[sidx].short+' 测试失败：'+e.message}
 }))
 $('#fetchModels').onclick=()=>task(async()=>{
  const cfg={url:val('url').trim()||c.url,key:val('key').trim(),apiFormat:val('apiFormat')||'auto',clear:$('#clear').checked}
  if(cfg.clear)cfg.key=''
  $('#feedback').textContent='正在从接口拉取可用模型列表…'
  try{
   const res=await api('models',{cfg})
   saveModelsForUrl(cfg.url,res.models)
   modelList=getModelsForUrl(cfg.url,[...res.models,...modelList])
   refillSelects()
   if(!val('model').trim()&&res.models.length){$('#model').value=res.models[0];$('#modelPick').value=res.models[0]}
   $('#feedback').textContent='已拉取 '+res.models.length+' 个可用模型，请在下方下拉框选择'
  }catch(e){$('#feedback').textContent=e.message}
 })
 $('#fetchAgentModels').onclick=()=>task(async()=>{
  const au=val('agentUrl').trim()
  const cfg={url:au||val('url').trim()||c.url,key:val('agentKey').trim()||(au?'':val('key').trim()),apiFormat:val('agentApiFormat')||'auto',agentApiFormat:val('agentApiFormat')||'auto',clear:$('#clearAgent').checked}
  $('#feedback').textContent='正在从副模型接口拉取可用模型列表…'
  try{
   const res=await api('models',{cfg,agentApi:true})
   saveModelsForUrl(cfg.url,res.models)
   modelList=getModelsForUrl(cfg.url,[...res.models,...modelList])
   refillSelects()
   if(!val('agent').trim()&&res.models.length){$('#agent').value=res.models[0];$('#agentPick').value=res.models[0]}
   $('#feedback').textContent='副模型接口已拉取 '+res.models.length+' 个可用模型，请在「副模型」下拉框选择'
  }catch(e){$('#feedback').textContent=e.message}
 })
 for(const id of ['test','testAgent'])$('#'+id).onclick=()=>task(async()=>{
 const cfg={...Object.fromEntries('storyLimit judgeLimit storyTemp timeoutSec retryCount effort'.split(' ').map(k=>[k,val(k)])),url:val('url').trim()||c.url,model:val('model').trim(),agent:val('agent').trim(),key:val('key').trim(),apiFormat:val('apiFormat')||'auto',agentUrl:val('agentUrl').trim(),agentApiFormat:val('agentApiFormat')||'auto',agentKey:val('agentKey').trim(),clearAgent:$('#clearAgent').checked,clear:$('#clear').checked,testAgent:id==='testAgent'}
 if(!cfg.model)throw Error('请输入或选择叙事模型')
 if(cfg.clear)cfg.key=''
 $('#feedback').textContent='正在发送一条测试请求…'
 try{await api('test',{cfg});$('#feedback').textContent=(cfg.testAgent?'副':'叙事')+'模型已返回有效 JSON，请应用设置'}catch(e){$('#feedback').textContent=e.message}
 })
 $('#apply').onclick=()=>task(async()=>{
 let cfg=Object.fromEntries('url apiFormat model agent agentUrl agentApiFormat agentKey key mode tone style difficulty pov storyLimit judgeLimit storyTemp timeoutSec retryCount effort'.split(' ').map(k=>[k,val(k).trim()]))
 cfg.seatModels=collectSeatModels()
 if(cfg.mode!=='demo'&&!cfg.model)throw Error('请输入或选择叙事模型名称')
 if(!cfg.url)cfg.url=c.url
 if(new URL(cfg.url).origin!==new URL(c.url).origin&&!cfg.key)$('#clear').checked=true
 cfg.clear=$('#clear').checked;cfg.clearAgent=$('#clearAgent').checked;data.config=await api('config',{cfg});$('dialog').close();modeName();if($('#send'))$('#send').previousElementSibling.textContent=(modes.find(x=>x[0]===cfg.mode)?.[1]||cfg.mode)+' · 自动存档';if(directorOpen)renderDirectorDrawer()
 })
}
function modeName(){const cur=modes.find(a=>a[0]===data.config.mode)||modes[0];$('#models').innerHTML=esc(cur[1])+ico('settings','ico-r')}

let titleDismissed=false
function stampSvg(kind){
 const map={绝密:'stamp_secret',特急:'stamp_urgent',核准:'stamp_approved',封存:'stamp_sealed',待审:'stamp_review',内部:'stamp_internal'}
 const f=map[kind]||'stamp_secret'
 return `<img class="official-stamp" src="art197x/ui/${f}.svg" alt="${esc(kind)}">`
}
function clientVersion(){
 const host={'web-static':'网页端','exe-standalone':'单文件 EXE','node-local':'本地 Node.js 服务'}
 return 'UI 2026.12.18-Y · '+(host[data.hostMode]||'未知运行方式')
}
function campaignSetup(){
 return `<div class="cabSetup">${field('开局剧本',sel('scenario',FedCouncil.scenarios.map(([n],i)=>[String(i),n])))}<small id="scenarioBrief"></small>
 <details><summary>局势与随机种子</summary>
 <label><input type="checkbox" id="shuffle"> 随机化盟约、信任、地方支持、部门忠诚及线索</label>
 <input id="seed" maxlength="40" placeholder="开局种子 · 留空随机"><small>相同席位、剧本和选项可复现开局。后续检定独立。</small></details>
 <div id="seatGoal"></div></div>`
}
function setupScenarios(){
 const pick=$('#scenario'),late=$('#late'),m=$('#mystery')
 let savedLate=late.value,savedMystery=m.checked
 pick.onchange=()=>{
  const i=+pick.value
  if(!late.disabled)savedLate=late.value
  if(!m.disabled)savedMystery=m.checked
  if(late.options.length>2)late.remove(2)
  late.value=savedLate
  m.checked=savedMystery
  late.disabled=i===6||i===7
  if(i===7){late.add(new Option('前夜 · 20:00','7'));late.value='7'}
  m.disabled=i===1||i===6
  if(m.disabled)m.checked=i===1
  $('#scenarioBrief').textContent=FedCouncil.scenarios[i][1]
  if(i===6){late.add(new Option('第六天 · 全会前夕','6'));late.value='6';$('#scenarioBrief').textContent+=' 切入时间固定，无法完成三日专案。'}
 }
 pick.onchange()
}
function openCoverupModal(){
 const pc=g?.pendingCoverup
 if(!pc)return
 const left=Math.max(0,(pc.deadlineTurn||0)-(g.turn||0))
 const vault=g.sd?.主角?.机密档案库||{}
 const hasDossier=Object.values(vault).some(f=>f&&f.目标===pc.target&&!f.已销毁)
 modal(`<div class="office cab coverup-modal">
  <div class="meta" style="color:#b83c2e;font-weight:700">中枢绝密急件 · 0 AP 应急定性（距流言失控余 ${left} 轮）</div>
  <h2>《死因通告定性》· ${esc(pc.short)} 身亡善后</h2>
  <p style="margin:6px 0 12px;line-height:1.65"><b>${esc(pc.target)}</b> 已在中枢行动中身亡（方式：${pc.mode==='public'?'公开现场枪决':pc.mode==='secret'?'暗室秘密处决':'流血交锋击毙'}）。现场目击活口：<b>${esc(pc.witness||'内部值班人员')}</b>。你必须立即拍板官方对外口径，否则流言将于 ${left} 轮后引爆全联邦。</p>
  <div class="coverup-opts">
   <button type="button" class="cabItem coverup-opt" data-cover="medical"><b>A. 宣布「突发心梗 / 医疗抢救无效」体面发丧</b><small>${pc.mode==='public'?'警告：当众开枪硬称心梗将遭中枢嗤笑（合法性 −8）；':'无宣传部配合需耗 8 秘密资金，可压住初步恐慌（合法性 +5~+8，紧张度 −9）；'}保留活口暗雷，须后续封口。</small></button>
   <button type="button" class="cabItem coverup-opt" data-cover="treason"><b>B. 宣布「勾结境外武装叛国，现场伏法」</b><small>${hasDossier?'档案库存在目标卷宗！可顺势抛出坐实罪名（合法性 +12，紧张度 −5，委员态度 +6）并拆除隐瞒暗雷。':'当前缺乏目标卷宗，强行栽赃仅小幅止血（合法性 +4），未结盟委员态度 −8、紧张度 +4。'}</small></button>
   <button type="button" class="cabItem coverup-opt danger" data-cover="purge_terror"><b>C. 发布最高应急戒严令「肃清反党阴谋集团」</b><small>正式锁定【血色大清洗】路线：军警控制 +8，全员忌惮 +20，全会获刺刀威慑加成（军警≥65 全团 +10）；代价：合法性 −6，罗斯战备 +14，西欧渗透 +10。</small></button>
  </div>
 </div>`)
 document.querySelectorAll('.coverup-opt').forEach(btn=>btn.onclick=()=>task(async()=>{
  const choice=btn.dataset.cover
  $('dialog').close()
  g=await api('resolveCoverup',{id:g.id,turn:g.turn,target:pc.target,choice})
  play()
  flashTransition('官方死因通告已签发',choice==='purge_terror'?'最高应急戒严令生效 · 联邦进入血色肃反态':'中枢口径已统一 · 请留意后续暗流','red')
 }))
}
function openWitnessModal(bomb){
 if(!bomb)return
 const pr=g.sd?.主角?.政治资源||{}
 modal(`<div class="office cab coverup-modal">
  <div class="meta" style="color:#b83c2e;font-weight:700">绝密暗雷预警 · 0 AP 封口处置</div>
  <h2>活口目击威胁 · ${esc(bomb.witness||'内部证人')}</h2>
  <p style="margin:6px 0 12px;line-height:1.65">围绕《${esc(bomb.title)}》，活口证人 <b>${esc(bomb.witness||'内部证人')}</b> 随时可能被敌对派系挖出并当众捅破（穿帮将导致合法性 −26、紧张度 +20）。</p>
  <div class="coverup-opts">
   <button type="button" class="cabItem wit-opt" data-m="bribe" ${(pr.秘密资金||0)<10?'disabled':''}><b>重金收买并外派高升封口（耗 10 秘密资金）</b><small>稳妥彻底拆除穿帮暗雷，不损合法性。（当前秘资：${esc(pr.秘密资金||0)}）</small></button>
   <button type="button" class="cabItem wit-opt danger" data-m="eliminate" ${(pr.军警控制||0)<35?'disabled':''}><b>秘密灭口清除活口（需军警控制 ≥ 35）</b><small>不花秘密资金，直接拆除暗雷，但合法性 −8、紧张度 +8。（当前军警：${esc(pr.军警控制||0)}）</small></button>
  </div>
 </div>`)
 document.querySelectorAll('.wit-opt').forEach(btn=>btn.onclick=()=>task(async()=>{
  const method=btn.dataset.m
  $('dialog').close()
  g=await api('silenceWitness',{id:g.id,turn:g.turn,target:bomb.target,method})
  play()
  flashTransition(method==='eliminate'?'活口已被清除':'重金封口完成','秘密处决穿帮暗雷已拆除','gold')
 }))
}
function openWorldHookModal(hk){
 if(!hk)return
 modal(`<div class="office cab coverup-modal">
  <div class="meta" style="color:#8f6b32;font-weight:700">动态局势涌现 · ${esc(hk.typeLabel||'中枢风波')}（0 AP 应急处置）</div>
  <h2>${esc(hk.title)}</h2>
  <p style="margin:6px 0 12px;line-height:1.65">${esc(hk.detail)}</p>
  <div class="coverup-opts">
   <button type="button" class="cabItem hk-opt" data-c="suppress"><b>迅速压制平息（耗 4 政治资本或 5 秘密资金）</b><small>稳住局势：合法性 +4，紧张度 −5。</small></button>
   <button type="button" class="cabItem hk-opt" data-c="exploit"><b>${hk.type==='witness_defect'?'秘密接应线人（耗 4 秘密资金）':'借题发挥反击造势'}</b><small>${hk.type==='witness_defect'?'直接获取 1 份指向目标政敌的新卷宗入库。':'借势打击对手威信 −6，我方政治资本 +5，紧张度 +3。'}</small></button>
   <button type="button" class="cabItem hk-opt" data-c="ignore"><b>冷处理并撤下简报</b><small>不耗资源，立即消除该提示。</small></button>
  </div>
 </div>`)
 document.querySelectorAll('.hk-opt').forEach(btn=>btn.onclick=()=>task(async()=>{
  const choice=btn.dataset.c
  $('dialog').close()
  g=await api('resolveHook',{id:g.id,turn:g.turn,hookId:hk.id,choice})
  play()
  flashTransition('动态局势已处置','《'+hk.title+'》处理完毕','gold')
 }))
}
function openHighRiskConfirmModal(risk,payload,onConfirmed){
 const isExtreme=risk.level==='EXTREME'
 modal(`<div class="office cab highrisk-modal ${isExtreme?'extreme':''}">
  <div class="meta" style="color:#b83c2e;font-weight:700">机要秘书紧急风险核验 · 尚未扣除行动点</div>
  <h2>${esc(risk.title||'高危指令确认')}</h2>
  <div class="hr-meta"><span>主检定属性：<b>${esc(risk.stat||'机密')}</b></span><span>预估难度：<b>DC ${esc(risk.dc||14)}</b></span>${risk.targetName?`<span>指向目标：<b>${esc(risk.targetName)}</b></span>`:''}</div>
  <div class="hr-quote">「首长，您刚下达的指令——『${esc(risk.actionText||'')}』——已触及中枢极高风险红线，一旦落印将不可逆转，请您最后核准！」</div>
  <ul class="hr-list">${(risk.consequences||[]).map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
  <div class="hr-btns">
   <button type="button" class="red" id="hrConfirmBtn">执意签发执行（扣 1 AP 掷骰）</button>
   <button type="button" id="hrCancelBtn">撤回指令 · 重新权衡</button>
  </div>
 </div>`)
 $('#hrCancelBtn').onclick=()=>$('dialog').close()
 $('#hrConfirmBtn').onclick=()=>{
  $('dialog').close()
  onConfirmed({ ...payload, confirmed: true, cachedPlan: risk.cachedPlan })
 }
}
function affairs(){
 const rows=[],add=(text,go)=>rows.push({text,go})
 if(g.pendingCoverup)add('【紧急】死因定性 · '+g.pendingCoverup.short+'（余 '+Math.max(0,(g.pendingCoverup.deadlineTurn||0)-(g.turn||0))+' 轮）',openCoverupModal)
 for(const bm of g.activeWitnessBombs||[])add('【暗雷】活口证人 · '+(bm.witness||'内部目击者'),()=>openWitnessModal(bm))
 for(const hk of g.worldHooks||[])add('【动态】'+hk.typeLabel+' · '+hk.title,()=>openWorldHookModal(hk))
 if(g.pendingMotion)add('待表决 · '+(g.pendingMotion.title||g.pendingMotion.text||'主席团议案'),()=>delegate('表决政敌议案'))
 if(g.pendingDispatch)add('待签批 · '+g.pendingDispatch.title,openDispatchModal)
 if(g.endgameCoup?.active)add('平定政变 · 剩余 '+g.endgameCoup.roundsLeft+' 轮',()=>wargamePanel())
 for(const [n,u] of Object.entries(g.unreadPrivate||{}))if(u)add('红机留言 · '+n,()=>openPrivateChat(n))
 for(const [n,p] of Object.entries(g.pacts||{})){
  const t=p.expiresTurn-(g.actionTurn??g.turn)
  if(t<=2)add('盟约 · '+n+' · '+(t<=0?'本轮到期':'余 '+t+' 行动轮'),()=>openPrivateChat(n))
 }
 for(const a of g.mapAlerts||[])add(a.name+' · '+a.crisis,()=>$('#map').click())
 const a=g.story||{}
 if(g.caseEnabled&&!a.disposition&&(a.conclusion||a.checkedDay!==g.sd.世界状态.天数))add(a.conclusion?'处置专案结论':'调阅今日专案记录',()=>{vault();$('#storyDesk').open=true})
 const count=Object.values(g.sd.主角.机密档案库||{}).filter(x=>!x.已使用&&!x.已核验&&!x.已销毁).length
 if(count)add('待核验卷宗 · '+count+' 份',()=>delegate('核验卷宗'))
 if(g.career?.scenario===5&&!g.career.exposed)add('追查境外联络人',()=>delegate('调查政敌'))
 return rows
}
function showAffairs(){
 const rows=affairs(),ps=(g.story?.promises||[]).filter(x=>x.speaker===g.sd.主角.姓名)
 const key='fed-done-'+(g.career?.id||g.id)
 let done=[]
 try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))done=saved}catch{}
 const id=p=>[p.day,p.audience,p.text].join('|').split('').reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,7)
 modal(`<div class="office cab"><h2>政务待办</h2>${rows.map((x,i)=>`<button class="cabItem" data-job="${i}">${esc(x.text)}　→</button>`).join('')||'暂无待办'}
 <h3>我的承诺</h3><small>勾选表示已履行，仅在本机标记。</small>
 ${ps.slice().reverse().map(p=>`<label class="cabItem"><input type="checkbox" data-promise="${id(p)}" ${done.includes(id(p))?'checked':''}> 第 ${esc(p.day)} 天 · ${esc(p.audience||'公开')}　${esc(p.text)}</label>`).join('')||'暂无记录'}
 <button id="reviewPromises">查看承诺与行踪</button></div>`)
 document.querySelectorAll('[data-job]').forEach(el=>el.onclick=()=>{$('dialog').close();rows[+el.dataset.job].go()})
 document.querySelectorAll('[data-promise]').forEach(el=>el.onchange=()=>{
  const n=+el.dataset.promise
  done=done.filter(x=>x!==n);if(el.checked)done.push(n)
  try{localStorage.setItem(key,JSON.stringify(done))}catch{}
 })
 $('#reviewPromises').onclick=()=>{vault();$('#pledgeLog').open=true;$('#pledgeLog').scrollIntoView()}
}
function cabinet(){
 const o=g.office
 const groups=['中央党务','军警系统','经济与地方'].map((label,i)=>{
  const list=Object.values(g.departments).filter(d=>[['secretariat','propaganda'],['security','guards','military'],['cabinet','industry']][i].includes(d.id))
  return `<section><h3>${label} · ${list.length}</h3>${list.map(d=>{
   const sp=FedCouncil.DEPT_SPECS[d.id],n=d.holder,person=data.people.find(p=>p.姓名===n)
   if(!sp)return ''
   const tag=({native:'直接掌控 · 本职',concurrent:'直接掌控 · 兼任',ally:'盟友代管',vacant:'空缺'})[d.mode]||(g.pacts[n]?'政治同盟':g.seats[n]?.publicStance)
   return `<article class="${d.holder===g.sd.主角.姓名?'cabOwned':''}" style="cursor:pointer" onclick="openEntityCard('dept:${esc(d.id)}')" title="${esc(sp.perkLabel)}｜点击查看部门详细职能与主管档案"><img src="${person?'img/'+person.id+'.png':sp.art}" alt=""><div><b>${esc(sp.name)}</b><br>${esc(n||'待任命')}<br><small>${esc(tag||'在任')}${d.loyalty!=null?' · 忠诚 '+esc(d.loyalty):''}</small></div>${d.grantedTurn?'<em>任命</em>':''}</article>`
  }).join('')}</section>`
 }).join('')
 modal(`<div class="office cab"><small>第 ${g.turn} 轮　/　${esc(o.scenario)}${g.career?.shuffle?' · 随机局势':''} · 种子 ${esc(g.career?.seed||'旧档')}</small>
 <h2>中央权力架构</h2><div class="cabRoot">${esc(g.sd.主角.姓名)}　·　${esc(o.title)}</div>
 <div class="cabTree">${groups}</div><h3>政治纲领 · ${esc(o.goal)}</h3>
 ${o.criteria.map((t,i)=>`<p>${o.tests[i]?'✓':'○'}　${esc(t)}</p>`).join('')}
 <small>${g.career?.shuffle?'部门忠诚达到 65 时对应检定 +1，低于 45 时 −1。':''}地位随授权、部门、盟约与军警控制变化。纲领影响历史评价，胜负仍按全会和危机规则判定。</small>
 <p>已收编 ${o.pawns} 人　·　首都控制 ${o.nodes}/5</p>
 ${g.career?.exposed?'已查明境外联络人 · '+esc(g.career.exposed):''}</div>`)
}
function auditPanel(v){
 const list=v.audit||[],news=v.publicNews||[]
 if(!list.length&&!news.length)return ''
 const item=([k,a,b])=>`<span>${esc(k)}　${esc(a)} → <b>${esc(b)}</b></span>`
 return `<section class="cabAudit"><strong>本轮政务摘要</strong>${news.map(n=>'<span>'+esc(n)+'</span>').join('')}${list.slice(0,3).map(item).join('')}${list.length>3?'<details><summary>另 '+(list.length-3)+' 项</summary>'+list.slice(3).map(item).join('')+'</details>':''}</section>`
}
function careerLines(){
 const o=g.office,c=g.career
 return [g.sd.主角.姓名+' · '+o.legacy,g.ending.title+'　'+g.ending.tier+' 级',o.scenario+'　/　第 '+g.ending.daysUsed+' 天　/　'+g.turn+' 轮',
 '全会得票　'+(o.yes==null?'未表决':o.yes+' / 120')+'　　直接掌控　'+o.owned+' 个部门',
 '签订盟约　'+(c?.allies?.length??'—')+'　　关系破裂　'+(c?.ruptures?.length??'—'),
 '收编人物　'+o.pawns+'　　合法审查　'+o.purges+'　　平叛　'+(o.coup?'成功':'无'),
 '个人纲领　'+o.goal,'履行情况　'+o.tests.filter(Boolean).length+' / 2 · '+(o.fulfilled?'践行纲领':'未完全实现'),
 ...o.criteria.map((k,i)=>(o.tests[i]?'✓ ':'○ ')+k),c?.partial?'旧档仅统计可核实记录':'生涯档案　·　'+(c?.seed||'')]
}
function saveCareer(){
 const cv=document.createElement('canvas');cv.width=1260;cv.height=1140
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#191d1f';ctx.fillRect(0,0,1260,1140)
 ctx.strokeStyle='#bd9862';ctx.strokeRect(38,38,1184,1064)
 ctx.fillStyle='#d9b67a';ctx.font='32px serif';ctx.fillText('联邦历史档案馆　 /　 个人政治生涯',100,133)
 careerLines().forEach((line,i)=>{ctx.font=i?'34px serif':'bold 54px serif';ctx.fillStyle=i?'#ece3cf':'#dfbc7c';ctx.fillText(line,100,240+i*77,1060)})
 const a=document.createElement('a');a.download='联邦政治生涯.png';a.href=cv.toDataURL();a.click()
}
function careerPanel(){
 return `<div class="cab"><h3>个人政治生涯</h3>${careerLines().map(t=>'<div>'+esc(t)+'</div>').join('')}<button onclick="saveCareer()">保存生涯图 · PNG</button> <button onclick="cabinet()">中央权力架构</button></div>`
}


function renderTitleMenu(){
 document.body.classList.add('title-menu')
 const firstSlot=data.slots.findIndex(n=>n&&n!=='空白')
 const hasSave=firstSlot>=0
 const activeSlot=hasSave&&data.slots[slot-1]==='空白'?firstSlot+1:slot
 $('main').innerHTML=`<section class="title-stage" aria-label="联邦真空 197X 标题菜单">
  <div class="title-col">
   <img class="title-crest" src="img/ui/crest_emblem.jpg" alt="新大陆社会主义联邦国徽">
   <img class="title-wordmark" src="art197x/menu/title.svg" alt="联邦真空 197X">
   <p class="title-quote">主席已经死去，而联邦尚未决定明天属于谁。</p>
   <img class="title-rule" src="art197x/ui/menu_rule.svg" alt="">
   <div class="title-nav">
    ${hasSave?`<button type="button" class="title-btn primary" id="tmContinue">继续执政<small>档案 0${activeSlot} · ${esc(data.slots[activeSlot-1])}</small></button>`:''}
    <button type="button" class="title-btn ${hasSave?'':'primary'}" id="tmNew">开始新局<small>进入中枢档案室 · 七席选角与入局签署</small></button>
    <button type="button" class="title-btn" id="tmBook">世界设定<small>1974 联邦政体、六席谱系与历史档案</small></button>
    <button type="button" class="title-btn" id="tmSettings">系统设置<small>模型接口、离线演示与语音配乐</small></button>
   </div>
   <div class="title-extras" role="group" aria-label="扩展功能">
    <button type="button" id="tmArena">AI 锦标赛</button>
    <button type="button" id="tmArtifacts">3D 实物室</button>
    <button type="button" id="tmLab">酒馆试算</button>
   </div>
   <small class="client-version">${esc(clientVersion())}</small>
  </div>
 </section>`
 if($('#tmContinue'))$('#tmContinue').onclick=()=>{slot=activeSlot;titleDismissed=true;document.body.classList.remove('title-menu');task(async()=>{g=await api('load');play()})}
 $('#tmNew').onclick=()=>{titleDismissed=true;document.body.classList.remove('title-menu');home(true)}
 if($('#tmArena'))$('#tmArena').onclick=()=>{titleDismissed=true;document.body.classList.remove('title-menu');openArenaView()}
 $('#tmBook').onclick=()=>$('#book')?.click()
 $('#tmArtifacts').onclick=()=>window.FedGlbViewer?.openModal?.('red_box')
 $('#tmLab').onclick=async()=>{
  slot=activeSlot
  let ready=false
  await task(async()=>{g=hasSave?await api('load'):null;ready=true})
  if(ready)openLab()
 }
 $('#tmSettings').onclick=()=>$('#models')?.click()
}
async function home(skipTitle=false){
 arenaUi.auto=false
 directorOpen=false;$('#directorDrawer')?.remove();privateChatOpen=false;$('#privateChatDrawer')?.remove()
 data=await api('init');modeName()
 document.body.classList.remove('reading','crisis-alert','title-menu')
 document.body.removeAttribute('data-day')
 window.FedGlbViewer?.closeFocus?.()
 leaveDesk()
 if(!skipTitle&&!titleDismissed){renderTitleMenu();return}
 const hostBadge=clientVersion()+(data.hostMode==='web-static'?' · 浏览器存档':' · 本地文件存档')
 $('main').innerHTML=`<div class="between top"><div><div class="meta">中央书记处　/　机密人事卷宗 · ${hostBadge}</div><h1>七日国丧 <i>谁将接掌联邦？</i></h1></div><div class="row tight"><button type="button" id="backToTitle">返回主标题</button>${sel('slot',data.slots.map((n,i)=>[i+1,'档案 0'+(i+1)+'　'+n]),slot)}<button id="load">继续本局 →</button><button id="exportSave" title="导出当前槽位存档 JSON">导出</button><button id="importSave" title="从 JSON 文件导入到当前槽位">导入</button><input id="importFile" type="file" accept=".json" hidden></div></div>
 <div class="desk"><section id="person"></section><section class="sign"><div class="meta">入局授权书　/　03 · 17</div><h2>签署任命</h2><p>1974 年，华盛顿。卡尔·维尔纳猝逝，遗嘱下落不明。争取主席团四票，在第七天赢得全会过半支持。</p>
 <div class="home-tut-row"><button type="button" id="homeTut">第一次玩？打开完整玩法与全界面指南 →</button></div>
 ${campaignSetup()}${field('切入时间',sel('late',[['0','第一夜 · 死讯封锁'],['1','第三天 · 讣告公开']]))}${field('身份',sel('role',[['preset','原角色'],['inherit','自创 · 沿用能力'],['bureaucrat','自创 · 文官'],['officer','自创 · 军人'],['agent','自创 · 特工'],['worker','自创 · 工人']]))}<div hidden id="custom"><input id="name" placeholder="自创姓名"><input id="bio" placeholder="人物履历"></div><label title="每天在卷宗调阅一份独立记录，三份可形成结论。"><input type="checkbox" id="mystery"> 启用隐藏死因专案</label><label><input id="hard" type="checkbox"> 政敌初始阴谋 +10</label><button class="red" id="launch">签署入局密令　 →</button></section></div>
 <div class="between roster"><h3>选择主席团席位</h3><small>07 名委员　/　120 席中央全会</small></div><div class="seats">${data.people.map((a,i)=>`<button data-i="${i}">${img(a.id,'')}<span>0${i+1}</span><b>${a.姓名.split('·')[1]}</b></button>`).join('')}</div>`
 setupScenarios()
 $('#backToTitle').onclick=()=>{titleDismissed=false;task(()=>home(false))}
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
 $('#seatGoal').innerHTML='<b>席位纲领 · '+esc(FedCouncil.goals[i])+'</b><small>'+esc(FedCouncil.objectives[i].join(' · '))+'</small>'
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
 $('#notice').textContent=data.config.mode==='demo'?'正在载入剧本序幕…':'正在根据剧本与席位生成序幕…'
 g=await api('start',{i,scenario:+val('scenario'),shuffle:$('#shuffle').checked,seed:val('seed'),late:val('late')==='1',mode:val('role'),name:val('name'),bio:val('bio'),mystery:$('#mystery').checked,hard:$('#hard').checked,overwrite:true,stats:Object.fromEntries(Object.keys(h.属性).map(k=>[k,+val(k)]))});play()
 })
}

function renderBlocsPanel(blocs){
 const entries=Object.entries(blocs||{})
 let total=0,est=0
 const rows=entries.map(([k,v])=>{
  const seats=Number(v.席位)||0,tend=Number(v.倾向)||0
  total+=seats
  const py=blocSupport(v)
  est+=py
  const cls=tend>=15?'good':tend<=-15?'bad':'warn'
  const w=Math.min(50,Math.abs(tend)/2)
  const fill=tend>=0?`left:50%;width:${w}%`:`left:${50-w}%;width:${w}%`
  return `<div class="sb-bloc"><div class="sb-bloc-top"><b>${esc(k)}</b><span class="sb-seats">${seats} 席</span><span class="sb-tend ${cls}">${tend>0?'+':''}${tend}</span></div><div class="sb-bi-bar"><i class="sb-mid"></i><i class="sb-bi-fill ${cls}" style="${fill}"></i></div></div>`
 }).join('')
 est=g.plenumPreview?.estYes??est
 const pct=total?Math.min(100,est/total*100):0
 const head=`<div class="sb-plenum-sum"><div class="between"><small>预计赞成</small><strong class="${est>=61?'good':'warn'}">${est} / ${total||120} 席（过半 61）</strong></div><div class="sb-plenum-bar"><i style="width:${pct}%"></i><span title="61 票法定线"></span></div></div>`
 return info('全会票仓 · 120 席',head+rows,'plenum_blocs')
}

function storyDesk(){
 const a=g.story||{},clues=a.clues||[],records=a.records||[],day=g.sd.世界状态.天数
 const button=(name,id='',disabled=false)=>g.end?'':`<button type="button" data-case="${name}" data-clue="${id}" ${disabled?'disabled':''}>${name}</button>`
 const cases=clues.map(x=>`<article class="witness">
  <div class="between"><b>#${x.id}　${esc(x.speaker)} · ${x.confidential?'私聊':'现场记录'}</b><small>${x.published?'已公开':x.sealed?'已封存':x.checked?'原话已核对':'待核对'}</small></div>
  <small>第 ${esc(x.day)} 天 · ${esc(x.at)} · 记录地点 ${esc(x.place)}</small>
  <p>${esc(x.quote)}</p>
  ${x.time?`<div>口供提及 ${esc(x.time)}　${esc(x.finding||'未获独立印证')}</div>`:''}
  ${x.conflicts?.length?`<div class="warn">疑似冲突 · ${esc(x.conflicts.map(i=>'#'+i).join('、'))}，请核实日期与说法</div>`:''}
  <div class="case-buttons">${x.checked&&x.finding==='与值班簿相符'&&!x.traded&&!x.sealed&&!x.published&&!g.end?sel('partner'+x.id,Object.entries(g.sd.主席团成员).filter(([n,m])=>n!==x.speaker&&m.状态==='在任').map(([n])=>n))+button('换取支持',x.id):''}${!x.checked?button('核验',x.id):''}
  ${g.sd.主席团成员[x.speaker]?.状态==='在任'?button('追问',x.id):''}
  ${!x.published?button(x.sealed?'解封':'封存',x.id)+(!x.sealed?button('公开',x.id,a.publishedDay===day):''):''}</div>
 </article>`).join('')
 const times=clues.filter(x=>x.time).sort((x,y)=>x.time.localeCompare(y.time))
 return `<details class="case-desk" id="storyDesk"><summary>死亡调查 · 口供 ${clues.length} 份　${g.caseEnabled?'复核 '+records.length+'/3':'自由调查'}</summary>
 ${a.hold?'<p>通行受阻 · 等待下一时段，或协调通行（政治资本 2）、改道（秘密资金 3）。</p>'+button('协调通行')+button('改道'):''}
 <p>口供仅代表发言人陈述。核验确认记录来源，交叉比对只标记疑点。每天可公开一份口供。仅在隐藏专案中，核对原话且与 22:40 值班簿相符的口供可获得正面收益。</p>
 ${a.last?`<p class="case-note">${esc(a.last)}</p>`:''}
 ${g.caseEnabled?`<h3>维尔纳专案</h3><ol>${records.map(r=>'<li>'+esc(r)+'</li>').join('')}</ol>
 ${a.conclusion?`<p>复核结论 · ${esc(a.conclusion)}</p>${a.disposition?esc(a.disposition):button('公布结论')+button('封存结论')}`:button('查档','',a.checkedDay===day)+' <small>每日一次 · '+(a.checkedDay===day?'今日已调阅':'下一份：'+['官邸值班簿','总机与机要记录','联合复核报告'][records.length])+'</small>'}`:''}
 <details><summary>时间轴与证词比对</summary>${times.map(x=>`<p>${esc(x.time)}　#${x.id} ${esc(x.speaker)} · ${esc(x.state||'时间线索')}</p>`).join('')||'尚无带时间的口供'}<small>按口供提及的钟点排列，未推断日期。</small></details>
 ${cases||'<p>可向委员询问先主席最后一次会面、病情或值班记录。</p>'}
 <details><summary>专案处置记录</summary>${(a.trail||[]).map(x=>'<p>'+esc(x)+'</p>').join('')||'暂无记录'}</details></details>
 <details id="pledgeLog" class="case-desk"><summary>承诺与行踪</summary>
 ${(a.promises||[]).slice().reverse().map(x=>`<p>第 ${x.day} 天 · ${esc(x.speaker)}${x.confidential?'（私密）':''}　${esc(x.text)}</p>`).join('')||'尚无承诺'}
 <h3>最近行踪</h3>${(a.moves||[]).slice().reverse().map(x=>`<details><summary>第 ${x.turn} 轮 · ${esc(x.place)} ${x.blocked?'· 通行受阻':''}</summary>${esc(Object.entries(x.people).map(([n,p])=>n+' · '+p).join(' ｜ '))}<p>${esc(x.events.join('；'))}</p></details>`).join('')}</details>`
}
function bindCaseDesk(){
 const host=$('#storyDesk')
 if(!host)return
 if(g.story?.hold)host.open=true
 host.onclick=e=>{
  const btn=e.target.closest('[data-case]')
  if(!btn)return
  const clue=Number(btn.dataset.clue),opCase=btn.dataset.case
  const x=g.story?.clues?.find(x=>x.id===clue)
  if(opCase==='追问'){
   $('dialog').close();openPrivateChat(x.speaker)
   if($('#pcText'))$('#pcText').value='关于你提到的「'+x.quote.slice(0,90)+'」，哪些是你亲眼所见？有谁能独立证明？'
   return
  }
  const warning={'换取支持':'此委员将得知口供，态度 +4。','公布结论':'公开结论后合法性 +6，各票仓倾向 +3。','封存结论':'永久封存结论，政治资本 +8。','公开':'公开后所有委员均可知晓。已核验且有值班簿印证时合法性 +2，否则 −4。'}[opCase]
  if(warning&&!confirm(warning+'确定继续？'))return
  task(async()=>{
   g=await api('turn',{id:g.id,turn:g.turn,kind:'专案操作',opCase:opCase==='解封'?'封存':opCase,clue,partner:val('partner'+clue)})
   $('dialog').close();play();vault();$('#storyDesk').open=true
  })
 }
}

function renderDossiersPanel(lib,pacts,lastAudience){
 const memHtml=lastAudience?`<div class="sb-private-memo"><div class="sb-pm-head"><b>个人秘闻 · 与先主席的最后一面</b><span>${esc(lastAudience.time)}</span></div><blockquote>${esc(lastAudience.quote)}</blockquote><p>${esc(lastAudience.memo)}</p><button type="button" class="sb-doc-3d-btn" onclick="inspectLastAudience3D()">${ico('artifact')}3D 检视先主席遗物</button></div>`:''
 const docs=Object.entries(lib||{})
 const docHtml=docs.length?docs.map(([k,v])=>{
  const st=v.状态||(v.已销毁?'已销毁':v.已使用?'已处置':'在库')
  const cls=st==='在库'?'ok':st==='已销毁'?'muted':'warn'
  const stampKind=v.已销毁||v.已使用?'封存':v.已核验?'核准':'绝密'
  return `<div class="sb-doc ${cls}"><div class="sb-doc-head"><b>${esc(k)}</b><div class="sb-doc-badges">${stampSvg(stampKind)}<span class="sb-pill ${cls}">${esc(st)}</span><span class="sb-pill cred">${esc(v.可信度??60)}%</span></div></div><p>${esc(v.摘要||'')}</p><button type="button" class="sb-doc-3d-btn" onclick="inspectDossier3D('${esc(k)}')">${ico('eye')}3D 拆封检视</button></div>`
 }).join(''):'<div class="sb-empty">暂无在库机密卷宗</div>'
 const pactList=Object.entries(pacts||{})
 const recruitedMap=g?.recruitedPawns||{},pawnSpecs=g?.pawnSpecs||{}
 const pawnTotal=Object.keys(pawnSpecs).length||18
 const pawnHtml=Object.keys(recruitedMap).length?`<div class="sb-pacts"><div class="sb-subhead">已收编中枢实权棋子（${Object.keys(recruitedMap).length}/${pawnTotal} · 光环生效中）</div>${Object.keys(recruitedMap).map(n=>{const sp=pawnSpecs[n];return `<div class="sb-pact"><b>✓ ${esc(n.split('·').at(-1))} · ${esc(sp?.role||'暗线')}</b><span>${esc(sp?.passive||pacts?.[n]||'暗中配合')}</span></div>`}).join('')}</div>`:''
 const nonPawnPacts=pactList.filter(([k])=>!recruitedMap[k])
 const pactHtml=nonPawnPacts.length?`<div class="sb-pacts"><div class="sb-subhead">密室承诺</div>${nonPawnPacts.map(([k,v])=>`<div class="sb-pact"><b>${esc(k.split('·').at(-1))}</b><span>${esc(v)}</span></div>`).join('')}</div>`:''
 return info('机密档案与承诺',memHtml+docHtml+pawnHtml+pactHtml,'dossiers_panel')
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
 const we=g?.whiteEagle
 const weBadge=we?.active?`<div class="sb-intel"><span>隐藏军事编制</span><p>${esc(we.unitName||'白鹰乔装行动队')}（约${esc(we.headcount||380)}人 · ${we.mode==='player_secret'?'我方潜伏协同 · 攻力+'+(we.wargameBonus||4):'兰伯特私引驻守 '+(we.node||'首都节点')}）</p></div>`:''
 const wzHtml=wzEntries.length?`<div class="sb-wz">${wzEntries.map(([k,v])=>`<span class="chip">${esc(k)} · ${esc(typeof v==='object'?v.归属:v)}</span>`).join('')}</div>`:'<div class="sb-wz-empty">战区态势 · 暂无武装异动</div>'
 return info('境外与战区',gauges.join('')+weBadge+notes.join('')+wzHtml,'foreign_panel')
}

function renderDeptDrawer(){
 const depts=g.departments||{},specs=g.deptSpecs||window.FedCouncil?.DEPT_SPECS||{}
 const heroName=g.sd?.主角?.姓名||''
 const list=Object.values(depts)
 const owned=list.filter(d=>d.holder===heroName&&(d.mode==='native'||d.mode==='concurrent'))
 const allied=list.filter(d=>d.mode==='ally'&&d.holder)
 const vacant=list.filter(d=>d.mode==='vacant')
 const fmtStats=(sp)=>[...Object.entries(sp.attrBonus||{}),...Object.entries(sp.sixBonus||{})].map(([k,v])=>`${k} +${v}`).join(' · ')
 const fmtRes=(sp,ally=false)=>Object.entries((ally?sp.allyResBonus:sp.resBonus)||{}).map(([k,v])=>`${k} +${v}`).join(' · ')
 const makeCard=(d)=>{
  const sp=specs[d.id];if(!sp)return ''
  const isNative=d.mode==='native',isConc=d.mode==='concurrent',isAlly=d.mode==='ally',isVac=d.mode==='vacant'
  const cls=isConc?'conc':isAlly?'ally':isVac?'vacant':'native'
  const badge=isNative?'本职':isConc?'兼任':isAlly?'盟友代管':'职位空缺'
  const holderLine=isAlly?`托管人：${d.holder.split('·').at(-1)}`:isVac?`原主管：${d.originalOwner.split('·').at(-1)}`:`执掌：${heroName.split('·').at(-1)}`
  const statsStr=fmtStats(sp),resStr=fmtRes(sp,isAlly)
  let perkHtml=''
  if(isNative){
   perkHtml=`<div class="dc-perk-list">
    ${statsStr?`<div class="dc-perk-row base">初始属性底盘：${esc(statsStr)}</div>`:''}
    ${resStr?`<div class="dc-perk-row base">部门权力底盘：${esc(resStr)}</div>`:''}
    <div class="dc-perk-row good">本职专精生效：${esc((sp.actions||[]).join(' / '))} 检定 +1</div>
   </div>`
  }else if(isConc){
   perkHtml=`<div class="dc-perk-list">
    ${statsStr?`<div class="dc-perk-row good">兼任属性：${esc(statsStr)}</div>`:''}
    ${resStr?`<div class="dc-perk-row good">接管资源：${esc(resStr)}</div>`:''}
    <div class="dc-perk-row good">兼任特权：${esc(sp.perkLabel)}</div>
   </div>`
  }else if(isAlly){
   perkHtml=`<div class="dc-perk-list">
    ${resStr?`<div class="dc-perk-row good">托管收益：${esc(resStr)}</div>`:''}
    <div class="dc-perk-row good">盟友协办：${esc((sp.actions||[]).join(' / '))} 检定 +1</div>
   </div>`
  }else{
   perkHtml=`<div class="dc-perk-list">
    ${statsStr?`<div class="dc-perk-row">兼任可得：${esc(statsStr)}</div>`:''}
    ${resStr?`<div class="dc-perk-row">部门资源：${esc(resStr)}</div>`:''}
    <div class="dc-perk-row">专项加值：${esc(sp.perkLabel)}</div>
   </div>`
  }
  return `<div class="dept-card ${cls}" title="${esc(sp.flavor)}">
   <div class="dc-art">
    <img src="${esc(sp.art)}" alt="${esc(sp.name)}" onerror="this.remove()">
    <div class="dc-emblem">${ico(sp.icon||'council')}</div>
    <span class="dc-badge ${cls}">${badge}</span>
   </div>
   <div class="dc-body">
    <b>${esc(sp.name)}</b>
    <small class="dc-holder">${esc(holderLine)}</small>
    ${perkHtml}
    ${isVac&&!g.end?`<button type="button" class="dc-act-btn" onclick="openDeptAppointCard('${esc(d.id)}')">发起人事任命 →</button>`:''}
   </div>
  </div>`
 }
 const cardsHtml=[...owned,...allied,...vacant].map(makeCard).join('')
 const summaryTag=`掌控部门 · ${owned.length} 张权力卡${allied.length?' · '+allied.length+' 托管':''}${vacant.length?` <span class="dc-vac-pill">${vacant.length} 空缺</span>`:''}`
 return `<details class="dept-drawer" ${vacant.length?'open':''}><summary>${ico('council')}<span>${summaryTag}</span></summary><div class="dept-card-grid">${cardsHtml||'<div class="sb-empty">暂无部门卡牌</div>'}</div></details>`
}
window.openDeptAppointCard=(deptId)=>{
 window._shelvedDepts?.delete?.(deptId)
 window._focusDeptId=deptId
 play()
 setTimeout(()=>$('#deptAppointCard')?.scrollIntoView({behavior:'smooth',block:'center'}),60)
}
window._pinnedHeroSkill=''
function buildSkillInspectorHtml(name){
 const h=g?.sd?.主角,sk=h?.技能?.[name]
 if(!sk)return ''
 const kind=sk.类型||'攻击'
 const stat=sk.属性||(kind==='恢复'?'体质':'力量')
 const rawVal=Number(h.六维?.[stat]??h.属性?.[stat]??10)
 const mod=Math.floor((rawVal-10)/2)
 const modTxt=`${stat} ${rawVal} (${mod>=0?'+':''}${mod})`
 const spCost=Number(sk.体力消耗||0)
 const tags=[`<span class="hsi-tag">类型：${esc(kind)}</span>`,spCost>0?`<span class="hsi-tag">消耗体力 ${spCost}</span>`:'<span class="hsi-tag">0 体力消耗</span>']
 let effectTip=''
 if(kind==='攻击'){
  tags.push(`<span class="hsi-tag">判定：${esc(modTxt)}</span>`)
  if(sk.骰式)tags.push(`<span class="hsi-tag">伤害：${esc(sk.骰式)}${stat==='力量'||stat==='敏捷'?(mod>=0?'+'+mod:mod):''}</span>`)
  effectTip='命中后直接削减目标 HP（d20 掷出 20 触发双倍骰暴击）。'
 }else if(kind==='控制'){
  tags.push(`<span class="hsi-tag">判定：${esc(modTxt)} vs 感知</span>`)
  effectTip=`命中效果：${sk.效果||'压制目标，使其下次行动失准 (−2)'}。`
 }else if(kind==='战术'){
  const defAdd=Number(sk.防御加成||2)
  tags.push(`<span class="hsi-tag">本场防御 +${defAdd}</span>`)
  effectTip=`无需对抗直接生效，本场对决防御 +${defAdd}（可提高敌方反扑命中门槛）。`
 }else if(kind==='恢复'){
  tags.push(`<span class="hsi-tag">恢复：${esc(sk.骰式||'1d6')} HP</span>`)
  effectTip='立即回复自身生命值，关键时刻保命防重伤。'
 }
 return `${window.FedCombatFx?.art(name,kind)||''}<div class="hsi-head"><b>${esc(name)}</b><small style="color:#b8aa90">${window._pinnedHeroSkill===name?'已锁定':'预览'}</small></div>
  <div class="hsi-tags">${tags.join('')}</div>
  ${sk.说明?`<p class="hsi-desc">${esc(sk.说明)}</p>`:''}
  <div class="hsi-tip">${esc(effectTip)}</div>`
}
window.previewHeroSkill=(name,mode='hover')=>{
 const box=$('#heroSkillInspector')
 if(!box)return
 if(mode==='click'){
  window._pinnedHeroSkill=window._pinnedHeroSkill===name?'':name
  name=window._pinnedHeroSkill
 }else if(mode==='leave'){
  name=window._pinnedHeroSkill
 }
 document.querySelectorAll('.hero-skill-card').forEach(el=>{
  el.classList.toggle('active',Boolean(name&&el.dataset.skill===name))
 })
 if(!name){box.hidden=true;box.innerHTML='';return}
 box.innerHTML=buildSkillInspectorHtml(name)
 box.hidden=false
}
function renderHeroSkillCards(h){
 const entries=Object.entries(h?.技能||{})
 if(!entries.length)return ''
 const kindCls=k=>k==='控制'?'sk-ctrl':k==='战术'?'sk-tac':k==='恢复'?'sk-heal':'sk-atk'
 const quickSpec=(sk)=>{
  const k=sk.类型||'攻击'
  if(k==='攻击')return `${sk.属性||'力量'} · ${sk.骰式||'1d6'}`
  if(k==='控制')return `${sk.属性||'感知'} · 控场压制`
  if(k==='战术')return `防御 +${sk.防御加成||2}`
  if(k==='恢复')return `回复 ${sk.骰式||'1d6'} HP`
  return sk.属性||'特技'
 }
 const cards=entries.map(([name,sk])=>{
  const k=sk.类型||'攻击'
  const sp=Number(sk.体力消耗||0)
  const pinned=window._pinnedHeroSkill===name
  return `<button type="button" class="hero-skill-card ${kindCls(k)} ${pinned?'active':''}" data-skill="${esc(name)}" onclick="previewHeroSkill(this.dataset.skill,'click')">
   ${window.FedCombatFx?.art(name,k)||''}
   <div class="hsc-top">
    <div class="hsc-title"><span class="hsc-type">${esc(k)}</span><b>${esc(name)}</b></div>
    <span class="hsc-sp">${sp>0?'SP '+sp:'0 SP'}</span>
   </div>
   <div class="hsc-quick"><span>${esc(quickSpec(sk))}</span></div>
  </button>`
 }).join('')
 const initHtml=window._pinnedHeroSkill&&h.技能[window._pinnedHeroSkill]?buildSkillInspectorHtml(window._pinnedHeroSkill):''
 return `<div class="hero-skills-box"><div class="hero-skills-head"><span>战术卡（${entries.length}）</span><small>点击查看详情</small></div><div class="hero-skill-deck">${cards}</div><div id="heroSkillInspector" class="hsc-inspector" ${initHtml?'':'hidden'}>${initHtml}</div></div>`
}
function actionSkillDeck(h){
 const names=Object.keys(h.技能||{})
 const selected=names.includes(val('skill'))?val('skill'):names.find(n=>n===window._pinnedHeroSkill)||names[0]
 return `<div class="action-deck" role="group" aria-label="选择战术卡">
  <div hidden>${sel('skill',names,selected)}</div>
  ${names.map(name=>{
   const sk=h.技能[name],cost=Number(sk.体力消耗)||0
   const low=cost>Number(h.基础状态?.体力?.当前)
   return `<button type="button" data-tactic="${esc(name)}" aria-pressed="${name===selected}">
    ${window.FedCombatFx?.art(name,sk.类型)||''}
    <b>${esc(name)}</b><span>${esc(sk.类型)} · ${cost} SP${low?' · 体力不足':''}</span>
   </button>`
  }).join('')}
 </div>`
}
function personalPanel(h,bonuses={}){
 const icons={
  合法性:'M3 8l9-5 9 5H3zm3 3v6m6-6v6m6-6v6M3 20h18',
  政治资本:'M4 17v-4m5 4v-7m5 7v-5m5 5V7M3 8l6-4 5 3 6-5M2 21h20',
  军警控制:'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 11l3 3 5-6',
  秘密资金:'M4 9h16v12H4zM7 9V7a5 5 0 0 1 10 0v2m-5 5v3',
  HP:'M12 21L3 12C-2 5 7 0 12 7c5-7 14-2 9 5zM5 12h4l2-3 2 6 2-3h4',
  体力:'M14 2L4 14h7l-1 8 10-13h-7z'
 }
 function meter(k,value,limit=100){
  const max=Math.max(1,Number(limit)||1),v=Number(value)||0
  const pct=Math.max(0,Math.min(100,100*v/max))
  return `<div class="resource-meter" data-resource="${esc(k)}">
   <div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]||'M12 3l9 9-9 9-9-9z'}"/></svg>${esc(k)}
   <strong>${esc(v)}</strong><small>/ ${esc(max)}</small></div>
   <div class="resource-track" aria-hidden="true"><i style="width:${pct}%"></i></div>
  </div>`
 }
 function stats(title,values){
  return `<div class="attribute-title">${title}</div><div class="attribute-grid">${Object.entries(values||{}).map(([k,v])=>{
   const add=(bonuses.attr?.[k]||0)+(bonuses.six?.[k]||0)
   const tip=add&&bonuses.sources?.[k]?.length?'加成来源：'+bonuses.sources[k].join('；'):''
   return `<div ${tip?`title="${esc(tip)}"`:''}><span>${esc(k)}</span><b>${esc(v)}</b>${add?`<small class="stat-plus">${add>0?'+':''}${esc(add)}</small>`:''}</div>`
  }).join('')}</div>`
 }
 return `<div class="personal-panel">
  ${Object.entries(h.政治资源).filter(([k])=>k!=='AP').map(([k,v])=>meter(k,v)).join('')}
  <div class="vital-pair">${Object.entries(h.基础状态).map(([k,v])=>meter(k,v.当前,v.最大)).join('')}</div>
  ${stats('政治属性',h.属性)}${stats('个人六维',h.六维)}
 </div>`
}
function status(){
 const s=g.sd,h=s.主角,p=h.政治资源,w=s.世界状态
 const pct=(v,max=100)=>Math.min(100,Math.max(0,(Number(v)||0)/max*100))
 const bar=(k,v,max=100)=>`<div class="between">${esc(k)}<em>${esc(v)} / ${esc(max)}</em></div><div class="bar"><i style="width:${pct(v,max)}%"></i></div>`
 const alertTag=w.局势紧张度>=70?'<span class="badge-alert">红色警戒</span>':w.局势紧张度>=45?'<span class="badge-warn">局势紧绷</span>':'<span class="badge-ok">秩序受控</span>'
 const apCur=Math.max(0,Math.min(6,Number(p.AP?.当前)||0))
 return `<aside class="status" id="statusAside"><div class="status-drawer-head"><b>政务与局势总览</b><button type="button" onclick="toggleMobileStatusDrawer(false)">收起 ×</button></div><div class="box clock"><div class="days">${Array.from({length:7},(_,j)=>'<span class="'+(j+1===w.天数?'now':j<w.天数?'done':'')+'">0'+(j+1)+'</span>').join('')}</div><div class="between"><div class="meta">DAY 0${esc(w.天数)} · ${esc(w.时刻)} · ${w.治丧倒计时小时!=null?esc(w.治丧倒计时小时)+'H':'风暴前夜'}</div>${alertTag}</div><div class="chair">${img(data.people[g.i]?.id||'gregory')}<div><h3>${esc(h.姓名)}</h3><em>行动点　${'◆ '.repeat(apCur)}${'◇ '.repeat(Math.max(0,3-apCur))}</em></div></div><div class="funds">${Object.entries(p).filter(([k])=>k!=='AP').map(([k,v])=>'<span>'+esc(k)+'<b>'+esc(v)+'</b></span>').join('')}</div>${bar('局势紧张度',w.局势紧张度)}<small>主席团${g.auth?'已授权':'需过半'} · 全会${g.ratified?'已追认':'第7天需61票'}</small><details><summary>如何接班</summary>按每日日程推进：清晨读简报、上午批文核验、午后议场谈判并起草修正案、傍晚稳控地方票仓、深夜处理密谋与证据链。每次行动用 1 AP，用尽或休整推进 6 小时并回满。雇佣暗桩与销毁密电已移至下方「更多指令」及自由行动原子引擎。</details><div class="warn">${esc(s.待处理事件)}</div></div>
 ${info('我方资源 · 个人能力',personalPanel(h,g.deptBonuses)+renderHeroSkillCards(h))}
 ${renderDeptDrawer()}
 ${window.FedMeta?FedMeta.renderSidebarHub(g):''}
 <div class="rivals"><div class="meta between"><span>主席团席位　/　地点 · AP · 态度 · 阴谋 · 私聊</span>${helpBtn('rivals_panel')}</div>${Object.entries(s.主席团成员).map(([k,m])=>{const seat=g.seats?.[k];const symSeat=g.symView?.seats?.find(x=>x.name===k);const loc=seat?.location||'联邦大厦';const same=m.状态==='在任'&&loc===(w.地点||'一号官邸');const res=g.restraints?.[k];const rap=seat?.ap??2,rapMax=seat?.apMax??2;const pid=data.people.find(a=>a.姓名===k)?.id||'gregory';const ri=seatRoleInfo(k);const pCnt=(g.privateChats?.[k]||[]).length;const canChat=m.状态==='在任'&&!g.end;const isDead=['已处决','当场击毙','已身亡'].includes(m.状态);const seatAvatar=window.FedMeta?FedMeta.renderExprPortrait(pid,seat?.publicStance||m.状态,k,k):img(pid);const symBadge=data?.config?.mode==='multi_sym'&&symSeat?`<span class="loc-tag sym-ai-tag" title="独立模型对称政敌：合法性 ${symSeat.legality} / 资本 ${symSeat.capital} / 军警 ${symSeat.security} / 资金 ${symSeat.funds} / 持卷 ${symSeat.dossierCount}">${esc(symSeat.modelLabel||'对称AI')}</span>`:'';return `<div class="line ${isDead?'seat-dead':''}" title="${esc(ri.label)}｜所在地点：${esc(loc)}｜政敌剩余行动点：${esc(rap)}/${esc(rapMax)}${res?'｜受决议约束：'+esc(res.title):''}｜政治压力：${esc(seat?.pressure||'')}">${seatAvatar}<div>${esc(k.split('·').at(-1))} ${symBadge}<span class="loc-tag ${same?'here':/匹兹堡|途中|未抵京|未抵华盛顿|未抵首都/.test(loc)?'far':''}">${same?'同场·':''}${esc(loc)}</span><span class="loc-tag ${rap>0?'rap':'rap-zero'}" title="本 6 小时时段政敌剩余行动点">AP ${esc(rap)}/${esc(rapMax)}</span>${isDead?'<span class="loc-tag dead-tag">'+esc(m.状态)+'</span>':''}${res?'<span class="loc-tag bound">受约束</span>':''}${canChat?`<button type="button" class="pc-mini-btn ${pCnt?'has-msg':''}" onclick="openPrivateChat('${esc(k)}')" title="打开与 ${esc(k)}（${esc(ri.label)}）的一对一独立私聊小窗（0 AP，独立记忆）">${same?'密谈':'红机'}${pCnt?'·'+Math.ceil(pCnt/2):''}</button>`:''}<small>${ri.deptShort?esc(ri.deptShort)+' · ':''}${esc(seat?.publicStance||m.状态)}${seat?.conditionMet?' · 已允条件':''}${data?.config?.mode==='multi_sym'&&symSeat?' · 合法'+symSeat.legality+' 资'+symSeat.capital+' 军'+symSeat.security+' 卷'+symSeat.dossierCount:''}</small></div><em>${esc(m.对玩家态度)}</em><span class="bar" title="阴谋 ${esc(m.阴谋进度)}%"><i style="width:${pct(m.阴谋进度)}%"></i></span></div>`}).join('')}</div>
 ${data?.config?.mode==='multi_sym'&&g.symView?.visibleWhispers?.length?info('多模型对称截获密电 · '+g.symView.visibleWhispers.length,g.symView.visibleWhispers.slice().reverse().map(w=>`<div class="sym-whisper-item"><b>${esc(w.from.split('·').at(-1))} → ${esc(w.to.split('·').at(-1))}</b><small>第${w.turn}轮</small><p>${esc(w.message)}</p></div>`).join('')):''}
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
 const fmtS=n=>{const v=Number(n)||0;return (v>=0?'+':'−')+Math.abs(v)}
 for(let i=0;i<events.length;i++){
  const ev=events[i]
  if(!ev||!ev.type)continue
  if(ev.type==='init'){
   const next=events[i+1]
   if(next&&next.type==='init'){
    i++
    const p1=ev,p2=next
    const m1=(Number(p1.total)||0)-(Number(p1.d20)||0)
    const m2=(Number(p2.total)||0)-(Number(p2.d20)||0)
    const sum=Math.max(1,(Number(p1.total)||0)+(Number(p2.total)||0))
    const leftPct=Math.max(18,Math.min(82,Math.round((Number(p1.total)||0)/sum*100)))
    const p1Win=Number(p1.total)>=Number(p2.total)
    cards.push(`<div class="ev-card ev-init">
     <div class="ev-head"><span class="ev-tag gold">先攻对抗</span><span class="ev-stamp ${p1Win?'good':'bad'}">${esc(shortName(p1Win?p1.actor:p2.actor))}${p1Win?'夺得先手':'抢占先机'}</span></div>
     <div class="ev-vs-row">
      <div class="ev-side ${p1Win?'win':''}"><b>${esc(shortName(p1.actor))}</b><span>d20(${esc(p1.d20)}) ${fmtS(m1)} = <strong>${esc(p1.total)}</strong></span></div>
      <div class="ev-side right ${!p1Win?'win':''}"><b>${esc(shortName(p2.actor))}</b><span>d20(${esc(p2.d20)}) ${fmtS(m2)} = <strong>${esc(p2.total)}</strong></span></div>
     </div>
     <div class="ev-tug"><i class="ev-tug-l" style="width:${leftPct}%"></i><i class="ev-tug-r" style="width:${100-leftPct}%"></i><span class="ev-tug-mid">VS</span></div>
    </div>`)
   }else{
    const m1=(Number(ev.total)||0)-(Number(ev.d20)||0)
    cards.push(`<div class="ev-card ev-roll">
     <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
     <div class="ev-body">
      <div class="ev-head"><span class="ev-tag gold">先攻检定</span><b>${esc(shortName(ev.actor))}</b><span class="ev-stamp good">先攻 ${esc(ev.total)}</span></div>
      <div class="ev-sub">掷骰 <b>${esc(ev.d20)}</b> + 敏捷修正 <b>${fmtS(m1)}</b> = <strong>${esc(ev.total)}</strong>（用于本轮先手顺位）</div>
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
   const totalMod=(Number(ev.total)||0)-(Number(ev.d20)||0)
   const hasDetail=ev.mod!=null
   const extraVal=Number(ev.extra)||0
   const modFormula=hasDetail
    ?`${esc(ev.stat||'属性')}修正 <b>${fmtS(ev.mod)}</b>${ev.statVal!=null?`<small>（${esc(ev.statVal)}）</small>`:''}${extraVal?` + 附加 <b>${fmtS(extraVal)}</b>`:''}`
    :`综合修正 <b>${fmtS(totalMod)}</b>`
   const tagsHtml=Array.isArray(ev.bonusNotes)&&ev.bonusNotes.length
    ?`<div class="ev-bonus-tags">${ev.bonusNotes.map(n=>`<span>${esc(n)}</span>`).join('')}</div>`:''
   cards.push(`<div class="ev-card ev-roll ${ok?'ok':'fail'}">
    <div class="ev-d20 ${crit?'crit':fumble?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag">${esc(ev.stat||'属性')}检定</span><b>${esc(shortName(ev.actor))}</b><span class="ev-stamp ${ok?'good':'bad'}">${esc(ev.outcome||(ok?'成功':'失败'))}</span></div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${fillPct}%"></div><span class="ev-dc-mark" style="left:${dcPct}%" title="难度 DC ${esc(ev.dc)}">DC ${esc(ev.dc)}</span></div>
     <div class="ev-sub">掷骰 <b>${esc(ev.d20)}</b> + ${modFormula} = <strong>${esc(ev.total)}</strong> ／ 难度 <b>DC ${esc(ev.dc)}</b></div>
     ${tagsHtml}
    </div>
   </div>`)
   continue
  }
  if(ev.type==='purge'){
   const ok=!!ev.success
   const maxScale=Math.max(25,Number(ev.dc)||15,Number(ev.total)||0)+3
   const totalMod=(Number(ev.total)||0)-(Number(ev.d20)||0)
   const purgeFormula=ev.mod!=null
    ?`${esc(ev.statName||'机敏')} <b>${fmtS(ev.mod)}</b> + 军警控制 <b>${fmtS(ev.secBonus)}</b>${ev.extra?` + 协同支援 <b>${fmtS(ev.extra)}</b>`:''}`
    :`综合修正 <b>${fmtS(totalMod)}</b>`
   cards.push(`<div class="ev-card ev-purge ${ok?'ok':'fail'}">
    <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>d20</small><b>${esc(ev.d20)}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag red">${esc(ev.mode||'双规审查')}</span><b>目标：${esc(shortName(ev.target))}</b><span class="ev-stamp ${ok?'good':'bad'}">${ok?'审查拿下':'审查受阻'}</span></div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'bad'}" style="width:${pct(Number(ev.total)||0,maxScale)}%"></div><span class="ev-dc-mark" style="left:${pct(Number(ev.dc)||15,maxScale)}%">DC ${esc(ev.dc)}</span></div>
     <div class="ev-sub">掷骰 <b>${esc(ev.d20)}</b> + ${purgeFormula} = <strong>${esc(ev.total)}</strong> ／ 抗辩难度 <b>DC ${esc(ev.dc)}</b></div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='assist'){
   const ok=(ev.bonus||0)>0
   const maxScale=Math.max(24,Number(ev.dc)||12,Number(ev.total)||0)+2
   cards.push(`<div class="ev-card ev-assist ${ok?'ok':'fail'}">
    <div class="ev-d20 ${ev.d20===20?'crit':''}"><small>协办</small><b>${esc(ev.d20)}</b></div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag assist">${ico('relations')}中枢协同 · ${esc(ev.tag||'协办')}</span><b>${esc(ev.actor)}</b><span class="ev-stamp ${ok?'good':'warn'}">${ok?'协助成功 +'+esc(ev.bonus):'帮腔未果（不拖累）'}</span></div>
     <div class="ev-sub">${esc(ev.flavor||'')}（${esc(ev.stat||'手腕')} <strong>${esc(ev.total)}</strong> / DC ${esc(ev.dc||12)}）</div>
     <div class="ev-meter"><div class="ev-meter-fill ${ok?'good':'warn'}" style="width:${pct(Number(ev.total)||0,maxScale)}%"></div><span class="ev-dc-mark" style="left:${pct(Number(ev.dc)||12,maxScale)}%">DC ${esc(ev.dc||12)}</span></div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='skill'){
   const ok=ev.hit!==false
   const hasDc=ev.dc!=null&&ev.total!=null
   const maxScale=Math.max(25,Number(ev.dc)||14,Number(ev.total)||0)+3
   const heal=ev.kind==='恢复',defend=ev.kind==='战术'
   const dmgVal=ev.dmg??ev.damage??ev.amount
   const outcome=!ok?'未能命中':heal?'恢复生效':defend?'战术生效':'命中生效'
   cards.push(`<div class="ev-card ev-skill ${ok?'ok':'fail'}">
    <div class="ev-d20 ${ev.d20===20?'crit':ev.d20===1?'fumble':''}"><small>${ev.d20!=null?'d20':'技'}</small><b>${esc(ev.d20??'★')}</b></div>
    <div class="ev-body">
     ${window.FedCombatFx?.art(ev.skill,ev.kind)||''}
     <div class="ev-head"><span class="ev-tag red">技能 · ${esc(ev.kind||'战术')}</span><b>${esc(ev.skill)}</b><span class="ev-stamp ${ok?'good':'bad'}">${outcome}</span></div>
     <div class="ev-sub">${esc(shortName(ev.actor))}${ev.target?` → <b>${esc(shortName(ev.target))}</b>`:''}${ok&&dmgVal!=null?` · <strong class="${heal?'good':'bad'}">${heal?'+':'−'}${esc(dmgVal)} HP</strong>`:''}${ok&&ev.defBonus!=null?` · 防御 +${esc(ev.defBonus)}`:''}</div>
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
     <div class="ev-head"><span class="ev-tag red">战损冲击</span><b>${esc(label)}</b></div>
     <div class="ev-sub">造成 <strong>${esc(ev.amount)}</strong> 点生命/冲击伤害</div>
    </div>
   </div>`)
   continue
  }
  if(ev.type==='heal'){
   cards.push(`<div class="ev-card ev-heal">
    <div class="ev-num good">+${esc(ev.amount)}</div>
    <div class="ev-body">
     <div class="ev-head"><span class="ev-tag good">战地整备</span><b>${esc(shortName(ev.target||'主角'))}</b>${ev.revived?'<span class="ev-stamp good">脱离濒危</span>':''}</div>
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
     <div class="ev-head"><span class="ev-tag mil">首都军推 · ${esc(ev.mode||'强攻')}</span><b>${esc(ev.node)}</b><span class="ev-stamp ${atkWin?'good':isTie?'warn':'bad'}">${verdict}</span></div>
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
     <div class="ev-head"><span class="ev-tag mil">首都军推 · ${esc(ev.mode||'策反')}</span><b>${esc(ev.node)}</b><span class="ev-stamp ${ok?'good':'bad'}">${ok?'守军倒戈':'策反败露'}</span></div>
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
    <div class="ev-head"><span class="ev-tag gold">${esc(ev.scope||'主席团')}唱票</span><b>《${esc(ev.motion||'议案表决')}》</b><span class="ev-stamp ${ev.passed?'good':'bad'}">${ev.passed?'法定通过':'遭到否决'}</span></div>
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
     <div class="ev-head"><span class="ev-tag red">${esc(ev.kind||'黑料曝光')}</span><b>${esc(shortName(ev.target))}</b></div>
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
   pills.push(`<span class="ev-pill">时间推进 +${esc(ev.hours||ev.delta||6)}h</span>`)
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
    <div class="rf-main">
     <div class="rf-head"><span class="rf-tag gold">${esc(tagText||'地方与境外急电')}</span></div>
     <div class="rf-body">${highlightReceiptText(restText)}</div>
    </div>
   </div>`)
   continue
  }
  // 4. 暖金书记处批复 / 常规行动通报卡
  feed.push(`<div class="rf-item rf-memo">
   <div class="rf-main">
    ${tagText?`<div class="rf-head"><span class="rf-tag gold">${esc(tagText)}</span></div>`:''}
    <div class="rf-body">${highlightReceiptText(restText)}</div>
   </div>
  </div>`)
 }
 const apBadge=apList.length?`<span class="rf-ap-pill">◆ ${esc(apList[0])}</span>`:''
 const feedHtml=feed.length?`<div class="rf-feed">${feed.join('')}</div>`:''
 const ledgerHtml=rawLedger.length?`<details class="raw-ledger"><summary>展开原始掷骰与规则明细账本（${rawLedger.length} 条）</summary><div class="raw-ledger-body">${rawLedger.map(t=>`<div class="raw-line">${highlightReceiptText(t)}</div>`).join('')}</div></details>`:''
 return {apBadge,feedHtml,ledgerHtml}
}

const STAFF_IDS=new Set(['aide','archivist','commission_aide','council_aide','courier','doctor','driver','guard','guards_aide','interior_aide','media_aide','nurse','operator','regional_aide','reporter','secretariat_aide','soldier','worker'])
const STAFF_ROLE_MATCHERS=[
 [/书记处.*(副手|秘书|参谋)/,'secretariat_aide'],
 [/军委.*(副手|参谋|秘书)/,'commission_aide'],
 [/(内务部|保卫部).*(副手|专员|干事)/,'interior_aide'],
 [/政务院.*(副手|参事|秘书)/,'council_aide'],
 [/(宣创处|宣传部).*(副手|干事|编辑)/,'media_aide'],
 [/近卫军.*(副手|参谋|副官)/,'guards_aide'],
 [/地方.*(书记)?副手/,'regional_aide'],
 [/机要交通员|交通员/,'courier'],
 [/档案员/,'archivist'],
 [/通讯员|话务员|总机员/,'operator'],
 [/记者/,'reporter'],
 [/司机/,'driver'],
 [/护士/,'nurse'],
 [/士兵|战士|哨兵/,'soldier'],
 [/警卫|卫兵|连长/,'guard'],
 [/医生|大夫|军医/,'doctor'],
 [/工人|矿工|炉工/,'worker'],
 [/副手|副官|秘书|幕僚/,'aide']
]
function resolveStaffPortrait(id,name){
 const rawId=String(id||'').trim()
 const rawName=String(name||'').trim()
 if(rawId==='chairman'||/^(卡尔[·・]?)?维尔纳$|^老书记$/.test(rawName))return 'chairman'
 if(rawName&&window.FedVoices?.resolve){
  const v=window.FedVoices.resolve(rawId||'aide',rawName)
  if(v?.id&&v.id!=='narrator'&&!STAFF_IDS.has(v.id))return v.id
 }
 if(rawId&&!STAFF_IDS.has(rawId))return rawId
 if(rawId&&STAFF_IDS.has(rawId)&&!['aide','guard','doctor','worker'].includes(rawId))return rawId
 for(const [re,sid] of STAFF_ROLE_MATCHERS){if(re.test(rawName))return sid}
 return rawId
}
function openingBrief(a){
 if(!a)return ''
 // 前夜尚未启动治丧倒计时，旧存档也没有普通剧本的 facts。
 if(a.day===0 && a.hours==null)return '<section class="openingBrief"><small>'+esc(a.seat)+'　·　风暴前夜</small><div><span>最高主席　<b>卡尔·维尔纳在任</b></span><span>召见地点　<b>一号官邸</b></span></div></section>'
 if(!Array.isArray(a.facts)||a.facts.length<4)return ''
 const [first,x,second,y]=a.facts
 return '<section class="openingBrief"><small>'+esc(a.seat)+'　·　第 '+esc(a.day)+' 天　·　余 '+esc(a.hours)+' 小时</small><div><span>'+esc(first)+'　<b>'+esc(x)+'</b></span><span>'+esc(second)+'　<b>'+esc(y)+'</b></span></div><small>'+esc(a.source)+'</small></section>'
}
const SEAT_PLAIN_POWER={
 '亚历山德拉·格雷戈里':{shortRole:'中央书记处',plain:'管人事、议程排座与全会流程，手握最高行政程序合法性，适合稳扎稳打推进表决。'},
 '露西娅·凯恩':{shortRole:'国家保卫部',plain:'掌管秘密档案、监听总机与隔离审查权，擅长挖黑料、抓政敌把柄与压制对手阴谋。'},
 '玛格丽特·霍恩':{shortRole:'近卫装甲一师',plain:'手握首都近卫装甲师与三号桥实兵控制权，军事威慑极强，逼急了会直接武装政变。'},
 '维多利亚·兰伯特':{shortRole:'联邦政务院',plain:'管全国经济配给、国库与西欧外汇信贷，资金雄厚，对经济票仓和地方补贴影响大。'},
 '埃琳娜·莫罗':{shortRole:'中央宣传部',plain:'掌管《真理灯塔报》与全国广播塔，不直接带兵，擅长带舆论节奏、定调讣告与公开揭黑。'},
 '海因里希·克劳斯':{shortRole:'中央军委',plain:'军中老帅，对军官团与老干部票仓极具号召力，能制衡装甲部队并左右军方立场。'},
 '帕维尔·斯通':{shortRole:'五大湖工业区',plain:'坐镇钢铁与工人产区，牵动四大加盟共和国地方代表团票仓，是全会61票的关键压舱石。'}
}
const DEPT_PLAIN_GUIDE={
 secretariat:{
  id:'secretariat',name:'中央书记处',shortTag:'党务与议程中枢',
  aliases:['中央书记处','书记处'],
  duty:'联邦中枢的日常运转总枢纽，主管中央全会日程排座、120名代表资格复核、人事任命审核与中央红头文件印信。',
  inGame:'掌控书记处等于握住了「程序合法性」：发起主席团表决、起草修正案、核验真伪卷宗和拉拢系统票仓时都有硬核检定加成，且能左右议程节奏。',
  facilities:'联邦大厦机要收发室、全会会务组、中央档案复核处'
 },
 security:{
  id:'security',name:'国家保卫部',shortTag:'情报与审查机器',
  aliases:['国家保卫部','保卫部','灰楼'],
  duty:'俗称「灰楼」，主管国家安全、秘密档案库、电话监听网、官邸门禁政审以及对高官立案的「隔离审查」（双规抓人）。',
  inGame:'专门用来挖黑料、识破对手密谋和送政敌下台：调查政敌、核验/销毁卷宗、发起隔离审查均有强力加成；一旦被对手借此拿到实证，极易被立案拿下。',
  facilities:'灰楼地下档案库、内卫旅警卫部队、首都秘密监听网'
 },
 guards:{
  id:'guards',name:'近卫军防务部',shortTag:'首都实兵与装甲威慑',
  aliases:['近卫军防务部','近卫装甲一师','近卫一师','近卫集群','近卫师','首都警备司令部','国防部'],
  duty:'直辖驻守华盛顿外环的近卫装甲一师与城防哨卡，负责首都战备戒严、三号桥交通封控与紧急武装维稳。',
  inGame:'全场最直接的「枪杆子」：大幅拉高军警控制度，在首都军推抢占节点和对外白令海威慑中极具优势；若把执掌者逼到绝境，对方可能直接开坦克入城掀桌子。',
  facilities:'近卫军基地、外环三号桥防线、首都城防值班室'
 },
 cabinet:{
  id:'cabinet',name:'联邦政务院',shortTag:'经济财政与行政拨款',
  aliases:['联邦政务院','政务院','财政部'],
  duty:'联邦最高行政与经济管理机关，管全国粮食煤钢配给、国库财政拨款、地方补贴调度以及对西欧财团的外汇信贷谈判。',
  inGame:'全场最大的「钱袋子」：掌控大量秘密资金与政治资本，擅长用拨款和外汇稳控地方工潮、拉拢经济票仓、跟西欧谈贷款，或在表决前砸钱疏通摇摆席。',
  facilities:'联邦财政国库、全国物资配给署、对外经贸信贷司'
 },
 propaganda:{
  id:'propaganda',name:'中央宣传部',shortTag:'舆论喉舌与定调机器',
  aliases:['中央宣传部','中宣部','宣传部','宣创处','《真理灯塔报》','真理灯塔报','中央广播塔','广播塔'],
  duty:'掌控《真理灯塔报》头版社论、首都中央广播塔与全国意识形态口径，决定讣告怎么写、谁排在治丧名单前排、外界如何看待中枢变动。',
  inGame:'打舆论战与合法性大义的核心：公开政敌黑料卷宗、议场公开发言、安抚全国工潮和发起全国广播讲话都有加成，能把对手的实权打成“违宪越权”。',
  facilities:'《真理灯塔报》报社、中央广播塔、内参清样核发室'
 },
 military:{
  id:'military',name:'中央军事委员会',shortTag:'全军统帅与军委元老',
  aliases:['中央军事委员会','中央军委','军委','总参谋部','总参'],
  duty:'联邦最高军事领导机关，统筹总参谋部、各战区调兵权限与战时老将体系，负责边境战备（白令海）并从法理上节制首都部队。',
  inGame:'既管军心法统也管全军调度：提升军警控制与合法性，在军事动员、应对突发危机和白令海威慑中优势显著，同时能以军委名义震慑近卫师不许妄动。',
  facilities:'联邦总参谋部、战区指挥值班室、老将军联席会'
 },
 industry:{
  id:'industry',name:'地方工业铁路委',shortTag:'地方票仓与煤粮命脉',
  aliases:['地方工业铁路委','五大湖工业区','五大湖共和国','十月重工'],
  duty:'代表以匹兹堡重工业为首的四大加盟共和国地方势力，管钢铁工厂、工人代表团与通往华盛顿的铁路煤粮干线。',
  inGame:'决战第 7 天全会 61 票的压舱石：直接牵动地方代表团能否准点进京与投票倾向，擅长地方稳控、平息罢工和拉拢地方票仓。',
  facilities:'匹兹堡十月重工、四大共和国铁路干线、联合车站代表专列'
 }
}
const INST_PLAIN_GUIDE=[
 {key:'inst:presidium',name:'主席团',art:'art197x/lore/presidium.svg',aliases:['主席团'],role:'中枢七人核心决策机构',plain:'联邦最高常设权力核心，由掌握党、政、军、情报、宣传、地方的 7 位委员组成。维尔纳逝世后，你必须先在这里争取至少 4 票授权，才能合法主持中枢。'},
 {key:'inst:plenum',name:'中央全会',art:'art197x/lore/plenum.svg',aliases:['中央全会','全会'],role:'120 席最高权力表决大会',plain:'由党政军各系统与四大加盟共和国共 120 名代表组成，定于国丧第 7 天召开。拿到 61 票以上追认即可正式当选联邦最高领导人（合法接班胜利）。'},
 {key:'inst:redbox',name:'红匣子',art:'art197x/lore/redbox.svg',aliases:['红匣子','红色密码匣'],role:'先主席临终密档匣',plain:'锁着最高主席卡尔·维尔纳生前遗嘱与人事备份的绝密密码匣，需要集齐书记处、军方、保卫部三方密钥才可合法启封，一旦当众打开将大幅扭转法统大义。'},
 {key:'inst:telecom',name:'电话总局',art:'art197x/lore/telecom.svg',aliases:['电话总局','红色总机'],role:'首都加密通信枢纽',plain:'掌管华盛顿全部红色加密直线电话的转接与记录。若收编总局局长沃尔特·芬奇或在军推中占领此地，就能物理监听政敌暗中串联。'}
]
const AIDE_ROLE_CATALOG=[
 {match:/书记处.*(副手|秘书|参谋)/,name:'书记处机要副手',id:'secretariat_aide',dept:'中央书记处',plain:'协助处理主席团议程排座、代表资格复核与机要签发流转，熟悉中枢一切程序细则。'},
 {match:/(内务部|保卫部).*(副手|专员|干事)/,name:'保卫部行动专员',id:'interior_aide',dept:'国家保卫部（灰楼）',plain:'负责门禁核验、秘密监听与档案封存，直接听命于保卫部系统。'},
 {match:/近卫军.*(副手|参谋|副官)/,name:'近卫师值班副官',id:'guards_aide',dept:'近卫装甲一师',plain:'负责装甲集群战备通信与首都桥头哨位调防联络，反映军方一线动向。'},
 {match:/政务院.*(副手|参事|秘书)/,name:'政务院经济参事',id:'council_aide',dept:'联邦政务院',plain:'经手全国粮煤调配、财政拨款与对外信贷对接，掌握一线民生与经济账目。'},
 {match:/(宣创处|宣传部).*(副手|干事|编辑)/,name:'宣传部核稿干事',id:'media_aide',dept:'中央宣传部',plain:'负责《真理灯塔报》清样核发、广播塔播音排班与内参简报整理。'},
 {match:/军委.*(副手|参谋|秘书)/,name:'军委办公厅参谋',id:'commission_aide',dept:'中央军事委员会',plain:'联络各战区与总参值班室，核对部队调令签发权限与战备名册。'},
 {match:/地方.*(书记)?副手/,name:'地方代表团联络副手',id:'regional_aide',dept:'地方共和国联络组',plain:'协调四大加盟共和国专列进驻、地方诉求汇总与全会地方票仓沟通。'},
 {match:/机要秘书|值班秘书|贴身秘书/,name:'机要秘书',id:'aide',dept:'主席团办公厅',plain:'负责贴身传达密电、汇总值班动态与起草紧急批文，是你在中枢最直接的耳目与传声筒。'},
 {match:/值班医师|保健医|医生|大夫|军医/,name:'中央保健值班医师',id:'doctor',dept:'中央保健局',plain:'参与一号官邸医疗值守与抢救记录签署，掌握维尔纳生前健康与死亡时间线细节。'},
 {match:/档案员/,name:'中枢机要档案员',id:'archivist',dept:'中央机要档案馆',plain:'负责绝密档案出入库登记与铅封核对，知晓哪些密档曾被调阅或补签。'},
 {match:/话务员|总机员|通讯员/,name:'红色总机话务员',id:'operator',dept:'中央电话总局',plain:'值守中枢加密专线转接，掌握各委员夜间通话频次与专线去向。'},
 {match:/警卫|卫兵|连长/,name:'官邸警卫军官',id:'guard',dept:'首都警备内卫连',plain:'负责一号官邸与联邦大厦走廊警戒、通行证查验与值班换岗记录。'}
]
window.getUiMode=function(){try{return localStorage.getItem('fed197x_ui_mode')||'focus'}catch{return 'focus'}}
window.setUiMode=function(mode){try{localStorage.setItem('fed197x_ui_mode',mode==='dense'?'dense':'focus')}catch{};if(g)play(currentLogIndex)}
window.isFocusBriefVisible=function(){try{return localStorage.getItem('fed197x_hide_brief')!=='1'}catch{return true}}
window.toggleFocusBrief=function(show){try{localStorage.setItem('fed197x_hide_brief',show?'0':'1')}catch{};if(g)play(currentLogIndex)}
window._focusStepAction=null
window._focusStepTab='seats'

function buildEntityRegistry(){
 const map=new Map(),aliases=[]
 const add=(key,info,namesList)=>{
  if(!map.has(key))map.set(key,info)
  for(const nm of namesList){if(nm&&nm.length>=2)aliases.push({text:nm,key})}
 }
 const s=g?.sd||{},m=s.主席团成员||{},h=s.主角||{}
 for(const p of (data?.people||[])){
  const full=p.姓名,short=full.split('·').at(-1),pd=SEAT_PLAIN_POWER[full]||{}
  const key='seat:'+full
  add(key,{type:'seat',key,id:p.id,name:full,short,role:p.职务||pd.shortRole||'主席团委员',shortRole:pd.shortRole||(p.职务||'').slice(0,5),plain:pd.plain||p.简介||'主席团核心委员。'},[full,short])
 }
 if(h.姓名&&!map.has('seat:'+h.姓名)){
  const short=h.姓名.split('·').at(-1)
  add('seat:'+h.姓名,{type:'seat',key:'seat:'+h.姓名,id:data?.people?.[g?.i]?.id||'gregory',name:h.姓名,short,role:h.职务||'主席团委员',shortRole:(h.职务||'').slice(0,5),plain:h.简介||'你当前扮演的主席团委员。'},[h.姓名,short])
 }
 add('chairman',{type:'chairman',key:'chairman',id:'chairman',name:'卡尔·维尔纳',short:'维尔纳',role:'北美社会主义联邦最高主席',shortRole:'最高主席',plain:'执掌联邦多年的最高领导人。他在任时压制七席制衡，其骤逝直接引爆七日权力真空与接班之争。'},['卡尔·维尔纳','维尔纳','老书记'])
 const pawnSpecs=g?.pawnSpecs||window.FedCouncil?.PAWN_SPECS||{}
 const npcAvatarMap={'罗伯特·哈兰':'harlan','海伦·帕克':'parker','维克多·索科洛夫':'sokolov','塞缪尔·布鲁克斯':'brooks','戴安娜·克罗斯':'cross','奥托·韦伯':'weber'}
 for(const n of (data?.npc||[])){
  const full=n.name,short=full.split('·').at(-1),sp=pawnSpecs[full]||{}
  const key='npc:'+full
  const role=sp.role||n.role||'中枢配角'
  add(key,{type:'npc',key,id:npcAvatarMap[full]||n.id,name:full,short,role,shortRole:role.split(/[·、/]/)[0].slice(0,6),instant:sp.instant||'',passive:sp.passive||'',raw:n.raw||'',plain:n.raw?String(n.raw).replace(/\s+/g,' ').slice(0,160):role},[full,short])
 }
 for(const a of AIDE_ROLE_CATALOG){
  const key='aide:'+a.id
  add(key,{type:'aide',key,id:a.id,name:a.name,short:a.name,role:a.dept,shortRole:a.dept.slice(0,5),plain:a.plain},[a.name])
 }
 for(const extra of ['书记处副手','保卫部副手','内务部副手','政务院副手','宣传部副手','宣创处副手','近卫军副手','军委副手','地方副手','值班秘书','值班医师','警卫军官']){
  const cat=AIDE_ROLE_CATALOG.find(a=>a.match.test(extra))
  if(cat)aliases.push({text:extra,key:'aide:'+cat.id})
 }
 for(const d of Object.values(DEPT_PLAIN_GUIDE)){
  add('dept:'+d.id,{type:'dept',key:'dept:'+d.id,deptId:d.id,name:d.name,short:d.name,role:d.shortTag,shortRole:'',plain:d.duty,inGame:d.inGame,facilities:d.facilities},d.aliases)
 }
 for(const ins of INST_PLAIN_GUIDE){
  add(ins.key,{type:'inst',key:ins.key,art:ins.art,name:ins.name,short:ins.name,role:ins.role,shortRole:'',plain:ins.plain},ins.aliases)
 }
 for(const term of (window.FedCodex?.WORLD_TERMS_GUIDE||[])){
  add('lore:'+term.id,{type:'lore',key:'lore:'+term.id,loreId:term.id,art:term.art||('art197x/lore/'+term.id+'.svg'),cat:term.cat,name:term.name,short:term.name,role:term.cat+'词条 · '+term.short,shortRole:'',plain:term.detail,inGame:term.inGame},term.aliases||[term.name])
 }
 aliases.sort((a,b)=>b.text.length-a.text.length)
 return {map,aliases}
}
function linkifyEntities(rawText,reg,hints=true){
 const safe=esc(rawText||'')
 if(!reg||!reg.aliases.length||!safe)return safe
 if(!reg._re){
  const uniq=[...new Set(reg.aliases.map(a=>a.text))].filter(Boolean)
  reg._aliasMap=Object.fromEntries(reg.aliases.map(a=>[a.text,a.key]))
  reg._re=new RegExp(uniq.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g')
 }
 const hinted=new Set()
 return safe.replace(reg._re,match=>{
  const key=reg._aliasMap[match],info=reg.map.get(key)
  if(!info)return match
  const showHint=hints&&!hinted.has(key)&&info.shortRole
  if(showHint)hinted.add(key)
  const hintHtml=showHint?`<span class="ec-hint">（${esc(info.shortRole)}）</span>`:''
  return `<button type="button" class="entity-chip ec-${esc(info.type)}" onclick="openEntityCard('${esc(key)}','${esc(match)}')" title="点击查看 ${esc(info.name)}（${esc(info.role)}）档案">${match}${hintHtml}</button>`
 })
}
function openEntityCard(key,fallbackName='',fallbackId='',fallbackTier=''){
 const reg=buildEntityRegistry()
 let info=reg.map.get(key)
 if(info&&info.type==='aide'&&fallbackName&&fallbackName!==info.name){
  info={...info,name:fallbackName,role:info.role+' · '+info.name}
 }
 if(!info&&fallbackName){
  for(const [k,v] of reg.map.entries()){
   if(v.name===fallbackName||v.short===fallbackName||(fallbackId&&v.id===fallbackId)){info=v;break}
  }
 }
 if(!info){
  const cat=AIDE_ROLE_CATALOG.find(a=>a.match.test(fallbackName||'')||a.id===fallbackId)
  const rid=fallbackId||cat?.id||'aide'
  info={
   type:'aide',key:'aide:'+rid,id:rid,
   name:fallbackName||cat?.name||'中枢副手 / 幕僚',
   role:cat?cat.dept+' · '+cat.name:'中枢随行副手 / 办公厅幕僚',
   plain:cat?.plain||'中枢部门值班副手与机要幕僚，负责传递急电、核对档案、协调会务与落实委员指令。'
  }
 }
 const s=g?.sd||{},m=s.主席团成员||{},h=s.主角||{},w=s.世界状态||{}
 const isCardArt=['dept','inst','lore'].includes(info.type)
 const avatarSrc=info.type==='dept'?(g?.deptSpecs?.[info.deptId]?.art||window.FedCouncil?.DEPT_SPECS?.[info.deptId]?.art||''):isCardArt?(info.art||''):info.id==='chairman'?'img/chairman.webp':(info.id&&window.FedMeta&&info.type==='seat'?FedMeta.resolveExprSrc(info.id,'',info.name):info.id?`img/${info.id}.png`:'')
 const avatarHtml=avatarSrc?`<img class="ec-avatar ${isCardArt?'is-card':''}" src="${esc(avatarSrc)}" alt="${esc(info.name)}" ${isCardArt?'onclick="this.classList.toggle(\'zoomed\')" title="点击放大/还原档案卡牌"':''} onerror="this.style.display='none'">`:''
 let detailHtml='',actionsHtml=''
 if(info.type==='seat'){
  const isSelf=info.name===h.姓名
  const pIdx=(data?.people||[]).findIndex(x=>x.姓名===info.name)
  const prof=pIdx>=0?(window.FedCodex?.PRESIDIUM_PROFILES?.[pIdx]||{}):{}
  const route=pIdx>=0?(window.FedCodex?.ROUTE_LABELS?.[pIdx]||''):''
  const mem=m[info.name],seat=g?.seats?.[info.name],ri=seatRoleInfo(info.name)
  const loc=isSelf?(w.地点||'一号官邸'):(seat?.location||'联邦大厦')
  const att=mem?Number(mem.对玩家态度??0):null
  const attCls=att==null?'':att>=15?'good':att<=-15?'bad':'mid'
  const statusTxt=isSelf?'当前由你扮演':(mem?.状态||'在任')+(g?.pacts?.[info.name]?' · 我方同盟':'')+(g?.restraints?.[info.name]?' · 受决议约束':'')
  const relSummary=isSelf
   ?'当前主角本人 · '+(route||'主席团核心')
   :(g?.pacts?.[info.name]?'已与你缔结正式政治同盟，共同推进核心议案。':att>=25?'对你持友善合作态度，是当前可重点争取的同盟对象。':att<=-20?'与你的政治路线或利益冲突尖锐，极可能暗中串联阻击你。':'与你处于审慎试探与利益博弈阶段，取决于你开出的条件与筹码。')
  const selfAudience=isSelf?(window.FedCodex?.LAST_AUDIENCES?.[g?.i]||null):null
  detailHtml=`<div class="ec-stats">
   <span><b>职务与派系路线</b>${esc(ri.label||info.role)}${route?' · '+esc(route):''}</span>
   <span><b>当前所在</b>${esc(loc)}</span>
   <span><b>政治状态</b>${esc(statusTxt)}</span>
   ${att!=null?`<span><b>对你的态度</b><em class="ec-att ${attCls}">${att>0?'+':''}${att}（${esc(seat?.publicStance||mem.状态)}）</em></span>`:''}
   ${mem?`<span><b>阴谋警觉与威信</b>阴谋 ${esc(mem.阴谋进度||0)}% ｜ 威信 ${esc(mem.威信??50)}</span>`:''}
  </div>
  <div class="ec-plain"><b>负责什么与实权筹码：</b>${esc(info.plain)}${prof.leverage?' '+esc(prof.leverage):''}</div>
  <div class="ec-note"><b>与你的关系：</b>${esc(relSummary)}${seat?.pressure?' 近期核心诉求：'+esc(seat.pressure):''}</div>
  ${prof.bio?`<div class="ec-note"><b>生平经历与由来：</b>${esc(prof.bio)}</div>`:''}
  ${prof.werner?`<div class="ec-note"><b>与先主席卡尔·维尔纳的渊源：</b>${esc(prof.werner)}</div>`:''}
  ${prof.tension?`<div class="ec-note"><b>核心矛盾与处事底色：</b>${esc(prof.tension)}</div>`:''}
  ${selfAudience?`<div class="ec-quote-box"><div class="ec-qb-head">先主席卡尔·维尔纳生前最后一面 · ${esc(selfAudience.time)}</div><blockquote>${esc(selfAudience.quote)}</blockquote><p>${esc(selfAudience.memo)}</p></div>`:''}`
  const ownDeptSpec=Object.values(g?.deptSpecs||window.FedCouncil?.DEPT_SPECS||{}).find(d=>d.owner===info.name)
  const deptJumpBtn=ownDeptSpec?`<button type="button" onclick="openEntityCard('dept:${esc(ownDeptSpec.id)}')">查看「${esc(ownDeptSpec.name)}」职能 →</button>`:''
  if(!isSelf&&mem?.状态==='在任'&&!g?.end){
   actionsHtml=`<div class="ec-actions">
    <button type="button" onclick="$('dialog').close();openPrivateChat('${esc(info.name)}')">${ico('phone')}红机私聊（0 AP）</button>
    <button type="button" class="red" onclick="$('dialog').close();focusPickTargetAction('自由讨论','${esc(info.name)}')">当面 / 专线交谈（0 AP）</button>
    <button type="button" onclick="$('dialog').close();focusPickTargetAction('调查政敌','${esc(info.name)}')">调查其底细（1 AP）</button>
    ${deptJumpBtn}
   </div>`
  }else if(deptJumpBtn){
   actionsHtml=`<div class="ec-actions">${deptJumpBtn}<button type="button" onclick="openEntityCard('chairman')">查看卡尔·维尔纳档案</button></div>`
  }
 }else if(info.type==='chairman'){
  const wd=window.FedCodex?.WERNER_DOSSIER||{}
  const myProf=window.FedCodex?.PRESIDIUM_PROFILES?.[g?.i]||{}
  const myAud=window.FedCodex?.LAST_AUDIENCES?.[g?.i]||null
  detailHtml=`<div class="ec-stats">
   <span><b>历史定位</b>${esc(wd.role||info.role)}</span>
   <span><b>当前状态</b>${esc(g?.sd?.最高主席?.状态==='在任'?'在任统筹中枢（风暴前夜）':'已逝世 · 凌晨 03:17')}</span>
  </div>
  <div class="ec-plain"><b>生平由来：</b>${esc(wd.origin||info.plain)}</div>
  ${wd.milestones?`<div class="ec-note"><b>执政二十八年关键大事：</b>${esc(wd.milestones)}</div>`:''}
  ${myProf.werner?`<div class="ec-note"><b>生前与你的关系（${esc(h.姓名||'你')}）：</b>${esc(myProf.werner)}</div>`:''}
  ${myAud?`<div class="ec-quote-box"><div class="ec-qb-head">生前最后一面对你说过的话 · ${esc(myAud.time)}</div><blockquote>${esc(myAud.quote)}</blockquote><p>${esc(myAud.memo)}</p></div>`:''}`
  actionsHtml=`<div class="ec-actions"><button type="button" onclick="openDeptGuideModal('history')">查看联邦编年史与核心体制词典 →</button></div>`
 }else if(info.type==='dept'){
  const liveDept=g?.departments?.[info.deptId]
  const sp=g?.deptSpecs?.[info.deptId]||window.FedCouncil?.DEPT_SPECS?.[info.deptId]||{}
  const holderName=liveDept?.mode==='vacant'?'职位空缺（可发起人事任命接管）':(liveDept?.holder||sp.owner||'待定')
  const modeMap={native:'本职执掌',concurrent:'兼任执掌',ally:'盟友代管',vacant:'空缺待任命'}
  const modeLabel=liveDept?.mode?(modeMap[liveDept.mode]||'在任执掌'):'在任执掌'
  detailHtml=`<div class="ec-stats">
   <span><b>核心定位</b>${esc(info.role)}</span>
   <span><b>当前掌管者</b>${esc(holderName)}（${esc(modeLabel)}）</span>
   ${sp.perkLabel?`<span><b>掌控实权加成</b><em class="ec-att good">${esc(sp.perkLabel)}</em></span>`:''}
  </div>
  <div class="ec-plain"><b>这个部门平时干什么：</b>${esc(info.plain)}</div>
  <div class="ec-note"><b>在游戏里有什么用：</b>${esc(info.inGame)}</div>
  ${info.facilities?`<div class="ec-note"><b>关键要害与下属单位：</b>${esc(info.facilities)}</div>`:''}`
  if(liveDept?.holder&&liveDept.mode!=='vacant'){
   actionsHtml=`<div class="ec-actions"><button type="button" onclick="openEntityCard('seat:${esc(liveDept.holder)}')">查看当前主管「${esc(liveDept.holder.split('·').at(-1))}」→</button><button type="button" onclick="openDeptGuideModal('depts')">查看全部七大部门速查表</button></div>`
  }else{
   actionsHtml=`<div class="ec-actions"><button type="button" onclick="openDeptGuideModal('depts')">查看全部七大部门速查表</button></div>`
  }
 }else if(info.type==='inst'||info.type==='lore'){
  detailHtml=`<div class="ec-stats">
   <span><b>词条分类</b>${esc(info.role)}</span>
  </div>
  <div class="ec-plain"><b>详细说明与历史由来：</b>${esc(info.plain)}</div>
  ${info.inGame?`<div class="ec-note"><b>在游戏局势中的影响：</b>${esc(info.inGame)}</div>`:''}`
  actionsHtml=`<div class="ec-actions"><button type="button" onclick="openDeptGuideModal('${info.cat==='地理'||info.cat==='境外'?'geo':'history'}')">打开联邦世界词典与七大部门手册 →</button></div>`
 }else if(info.type==='npc'){
  const recruited=!!g?.recruitedPawns?.[info.name]
  const pl=window.FedCodex?.PAWN_LORE?.[info.name]||{}
  const rawFields=Object.fromEntries([...String(info.raw||'').matchAll(/\[([^|\]]+)\|([^\]]+)\]/g)].map(([,k,v])=>[k.trim(),v.trim()]))
  detailHtml=`<div class="ec-stats">
   <span><b>身份职务</b>${esc(info.role)}</span>
   <span><b>初始依附阵营</b>${esc(rawFields['依附']||'中枢实务系统')}</span>
   <span><b>棋子状态</b><em class="ec-att ${recruited?'good':'mid'}">${recruited?'✓ 已被你收编效力':'尚未收编（可接触拉拢）'}</em></span>
   ${rawFields['操控']?`<span><b>接触难度</b>${esc(rawFields['操控'])}</span>`:''}
  </div>
  <div class="ec-plain"><b>负责什么：</b>${esc(pl.duty||info.plain)}</div>
  ${pl.origin?`<div class="ec-note"><b>经历与由来：</b>${esc(pl.origin)}</div>`:''}
  ${pl.relation?`<div class="ec-note"><b>跟你的关系与拉拢思路：</b>${esc(pl.relation)}</div>`:''}
  ${rawFields['筹码']?`<div class="ec-note"><b>手中核心筹码：</b>${esc(rawFields['筹码'])}${rawFields['弱点']?' ｜ 弱点：'+esc(rawFields['弱点']):''}</div>`:''}
  ${info.instant?`<div class="ec-plain"><b>收编即时收益：</b>${esc(info.instant)}</div>`:''}
  ${info.passive?`<div class="ec-note"><b>长期在位光环：</b>${esc(info.passive)}</div>`:''}`
  if(!recruited&&!g?.end){
   actionsHtml=`<div class="ec-actions">
    <button type="button" class="red" onclick="$('dialog').close();focusPickNpcAction('${esc(info.name)}')">立即前往接触收编（1 AP）→</button>
   </div>`
  }
 }else{
  detailHtml=`<div class="ec-stats">
   <span><b>身份归属</b>${esc(info.role)}</span>
   <span><b>角色定位</b>中枢实务副手 / 幕僚</span>
  </div>
  <div class="ec-plain"><b>职责说明：</b>${esc(info.plain)}</div>`
 }
 modal(`<div class="entity-modal">
  <div class="ec-head">${avatarHtml}<div><div class="ec-tag">${info.type==='seat'?'主席团核心成员':info.type==='npc'?'中枢实权棋子 / 副手':info.type==='dept'?'联邦中枢七大部门职能':info.type==='lore'?'联邦世界书词条':info.type==='inst'?'联邦中枢核心机构':info.type==='chairman'?'最高主席绝密档案':'中枢部门副手 / 幕僚'}</div><h3>${esc(info.name)}</h3><small>${esc(info.role)}</small></div></div>
  ${detailHtml}${actionsHtml}
 </div>`)
}
window.openEntityCard=openEntityCard
window.focusPickTargetAction=function(kindName,whoName){
 window._focusStepAction=null
 const fold=$('#proToolsFold')
 if(fold&&kindName!=='自由讨论'&&kindName!=='调查政敌')fold.open=true
 delegate(kindName,{who:whoName})
 $('#choice')?.scrollIntoView({behavior:'smooth',block:'center'})
 $('#text')?.focus()
}
window.focusPickNpcAction=function(npcName){
 window._focusStepAction=null
 const fold=$('#proToolsFold')
 if(fold)fold.open=true
 delegate('接触配角',{other:npcName})
 $('#choice')?.scrollIntoView({behavior:'smooth',block:'center'})
 $('#text')?.focus()
}
window.openDeptGuideModal=function(activeTab='depts'){
 const specs=g?.deptSpecs||window.FedCouncil?.DEPT_SPECS||{}
 const terms=window.FedCodex?.WORLD_TERMS_GUIDE||[]
 const cards=Object.values(DEPT_PLAIN_GUIDE).map(d=>{
  const live=g?.departments?.[d.id],sp=specs[d.id]||{}
  const holder=live?.mode==='vacant'?'职位空缺':(live?.holder||sp.owner||'待定')
  const isMine=holder===g?.sd?.主角?.姓名
  return `<div class="dg-card ${isMine?'is-mine':''}" onclick="openEntityCard('dept:${esc(d.id)}')">
   <div class="dg-head">${sp.art?`<img src="${esc(sp.art)}" alt="" onerror="this.style.display='none'">`:''}<div><div class="between"><b>${esc(d.name)}</b><span class="dg-tag">${esc(d.shortTag)}</span></div><small>当前主管：${esc(holder)}${isMine?'（你的本职/兼任）':''}</small></div></div>
   <p><b>管什么：</b>${esc(d.duty)}</p>
   <p class="dg-game"><b>怎么用：</b>${esc(sp.perkLabel?sp.perkLabel+'。':'')}${esc(d.inGame)}</p>
  </div>`
 }).join('')
 const geoTerms=terms.filter(t=>t.cat==='地理'||t.cat==='境外')
 const histTerms=terms.filter(t=>t.cat==='历史'||t.cat==='体制')
 const renderTermCards=list=>list.map(t=>`<div class="dg-card" onclick="openEntityCard('lore:${esc(t.id)}')">
  <div class="dg-head">${t.art?`<img src="${esc(t.art)}" alt="" onerror="this.style.display='none'">`:''}<div><div class="between"><b>${esc(t.name)}</b><span class="dg-tag">${esc(t.cat)}</span></div><small>${esc(t.short)}</small></div></div>
  <p><b>概况：</b>${esc(t.detail)}</p>
  <p class="dg-game"><b>局势影响：</b>${esc(t.inGame)}</p>
 </div>`).join('')
 const insts=INST_PLAIN_GUIDE.map(x=>`<div class="dg-inst dg-inst-card" style="cursor:pointer" onclick="openEntityCard('${esc(x.key)}')">${x.art?`<img src="${esc(x.art)}" alt="" onerror="this.style.display='none'">`:''}<div><b>${esc(x.name)} · <small>${esc(x.role)}</small></b><p>${esc(x.plain)}</p></div></div>`).join('')
 const tabBody=activeTab==='geo'
  ? `<div class="dg-grid">${renderTermCards(geoTerms)}</div>`
  : activeTab==='history'
  ? `<div class="dg-inst dg-inst-card" style="margin-bottom:10px;cursor:pointer;border-color:#b89256" onclick="openEntityCard('chairman')"><img src="img/chairman.webp" alt="" style="object-fit:cover" onerror="this.style.display='none'"><div><b>卡尔·维尔纳 · <small>先主席绝密档案（点击查看他生前与你的关系及最后一面原话 →）</small></b><p>${esc(window.FedCodex?.WERNER_DOSSIER?.origin||'')}</p></div></div><div class="dg-grid">${renderTermCards(histTerms)}</div><div class="meta" style="margin:14px 0 6px">四个必懂的核心政治机构</div><div class="dg-inst-grid">${insts}</div>`
  : `<div class="dg-grid">${cards}</div><div class="meta" style="margin:14px 0 6px">四个必懂的核心政治机构</div><div class="dg-inst-grid">${insts}</div>`
 modal(`<div class="dept-guide-modal">
  <div class="between" style="margin-bottom:10px"><div><small>联邦体制与世界书速查</small><h3 style="margin:2px 0">中枢七大部门、加盟共和国与世界词典</h3></div></div>
  <div class="dg-tabs">
   <button type="button" class="${activeTab==='depts'?'active':''}" onclick="openDeptGuideModal('depts')">中枢七大部门</button>
   <button type="button" class="${activeTab==='geo'?'active':''}" onclick="openDeptGuideModal('geo')">四大共和国与境外势力</button>
   <button type="button" class="${activeTab==='history'?'active':''}" onclick="openDeptGuideModal('history')">大坍塌·历史与核心词典</button>
  </div>
  ${tabBody}
 </div>`)
}
window.openFocusOverview=function(){
 if(!g||!g.sd)return
 const s=g.sd,h=s.主角,w=s.世界状态,p=h.政治资源||{}
 const m=s.主席团成员||{}
 const seatsHtml=Object.entries(m).map(([n,a])=>{
  const seat=g.seats?.[n],ri=seatRoleInfo(n),pd=SEAT_PLAIN_POWER[n]||{}
  const att=Number(a.对玩家态度??0)
  return `<div class="fo-seat-card" onclick="openEntityCard('seat:${esc(n)}')">
   <div class="between"><b>${esc(n.split('·').at(-1))} · <small>${esc(ri.deptShort||pd.shortRole||'')}</small></b><span class="ec-att ${att>=15?'good':att<=-15?'bad':'mid'}">态度 ${att>0?'+':''}${att}</span></div>
   <div class="fo-seat-meta">${esc(seat?.location||'联邦大厦')} · ${esc(seat?.publicStance||a.状态)} · 阴谋 ${esc(a.阴谋进度||0)}%</div>
   <p>${esc(pd.plain||'')}</p>
  </div>`
 }).join('')
 const pawns=data?.npc||[],recruitedCnt=Object.keys(g.recruitedPawns||{}).length
 modal(`<div class="focus-overview-modal">
  <div class="between" style="margin-bottom:10px"><div><small>中枢局势一图总览</small><h3 style="margin:2px 0">第 ${esc(w.天数)} 天 · ${esc(w.时刻)} · ${esc(w.当前阶段)}</h3></div><button type="button" onclick="$('dialog').close();toggleMobileStatusDrawer(true)">展开完整侧栏 →</button></div>
  <div class="fo-res-grid">
   <div><span>合法性</span><b>${esc(p.合法性)}</b></div>
   <div><span>政治资本</span><b>${esc(p.政治资本)}</b></div>
   <div><span>军警控制</span><b>${esc(p.军警控制)}</b></div>
   <div><span>秘密资金</span><b>${esc(p.秘密资金)}</b></div>
   <div><span>局势紧张度</span><b>${esc(w.局势紧张度)}/100</b></div>
  </div>
  <div class="fo-shortcuts">
   <button type="button" onclick="meeting()">${ico('council')}主席团会议厅</button>
   <button type="button" onclick="$('#map')?.click()">${ico('map')}联邦地图</button>
   <button type="button" onclick="network()">${ico('relations')}人物关系网</button>
   <button type="button" onclick="vault()">${ico('dossier')}机密档案库</button>
   <button type="button" onclick="bulletin()">${ico('press')}中央简报</button>
   <button type="button" onclick="combatPanel()">${ico('lock')}战术交锋</button>
   <button type="button" onclick="wargamePanel()">${ico('compass')}首都军推</button>
   <button type="button" onclick="cabinet()">${ico('seal')}权力架构</button>
   <button type="button" onclick="openDeptGuideModal('depts')">${ico('archive')}部门与世界词典</button>
  </div>
  <div class="meta" style="margin:12px 0 6px">中枢七大核心部门职能速查（点击看该部门管什么、归谁管、有何实权）</div>
  <div class="fo-npc-chips">${Object.values(DEPT_PLAIN_GUIDE).map(d=>{
   const live=g.departments?.[d.id],holder=live?.mode==='vacant'?'空缺':(live?.holder||window.FedCouncil?.DEPT_SPECS?.[d.id]?.owner||'').split('·').at(-1)
   const isMine=live?.holder===h.姓名
   return `<button type="button" class="fo-npc-chip ${isMine?'recruited':''}" onclick="openEntityCard('dept:${esc(d.id)}')"><b>${esc(d.name)}</b><small>${esc(d.shortTag)} · ${esc(holder)}</small></button>`
  }).join('')}</div>
  <div class="meta" style="margin:12px 0 6px">主席团其余六席（点击任意一位查看实权与快捷互动）</div>
  <div class="fo-seat-grid">${seatsHtml}</div>
  <div class="meta" style="margin:12px 0 6px">中枢关键副手与配角（已收编 ${recruitedCnt} / ${pawns.length}，点击查看收编效果）</div>
  <div class="fo-npc-chips">${pawns.map(n=>{
   const rec=!!g.recruitedPawns?.[n.name]
   const role=(g.pawnSpecs?.[n.name]?.role||n.role||'').split(/[·、/]/)[0]
   return `<button type="button" class="fo-npc-chip ${rec?'recruited':''}" onclick="openEntityCard('npc:${esc(n.name)}')"><b>${esc(n.name.split('·').at(-1))}</b><small>${esc(role)}${rec?' · 已收编':''}</small></button>`
  }).join('')}</div>
 </div>`)
}
function renderRoleOnboardingCard(){
 if(!g||!g.sd||getUiMode()!=='focus')return ''
 const h=g.sd.主角,pd=SEAT_PLAIN_POWER[h.姓名]||{}
 if(!isFocusBriefVisible()){
  return `<div class="focus-brief-restore"><button type="button" onclick="toggleFocusBrief(true)">展开「我是谁 · 怎么赢」10 秒速览 ▾</button></div>`
 }
 return `<section class="focus-onboard">
  <div class="between"><span class="fo-kicker">开局 10 秒速览：我是谁 · 我怎么赢</span><button type="button" class="fo-close-btn" onclick="toggleFocusBrief(false)">知道了，收起 ×</button></div>
  <div class="fo-lines">
   <div><b>你的身份：</b>${esc(h.姓名)}（${esc(h.职务)}）—— ${esc(pd.plain||h.简介||'执掌中枢关键部门，在七日国丧期内争取最高领导权。')}</div>
   <div><b>取胜目标：</b>先在主席团凑够 <b>4 票授权</b>，再在第 7 天中央全会拿下 <b>61 票过半</b>${g.eve?.active?'（当前为风暴前夜第 0 天，入夜后正式开启国丧 7 天倒计时）':''}。</div>
   <div><b>遇到不熟的人名或部门：</b>直接点击正文或对白里<b>带虚线的人名、中枢副手、以及书记处/保卫部等机构名称</b>，当场弹出「它是干什么的、归谁管、怎么用」。 <button type="button" class="fo-inline-btn" onclick="openDeptGuideModal()">查看七大部门职能速查手册 →</button></div>
  </div>
 </section>`
}
const MOOD_EN_TO_ZH={
 serious:'严肃',stern:'严厉',grave:'凝重',grim:'阴沉',solemn:'肃穆',
 angry:'震怒',furious:'暴怒',enraged:'大怒',mad:'动怒',annoyed:'愠怒',irritated:'不耐',impatient:'焦躁',
 calm:'平静',composed:'沉稳',neutral:'淡然',steady:'克制',quiet:'沉静',
 cold:'冷峻',icy:'冰冷',frosty:'冷漠',aloof:'疏离',indifferent:'漠然',
 smirk:'冷笑',smirking:'冷笑',smug:'得意',mocking:'讥讽',sarcastic:'嘲讽',cynical:'讥诮',scornful:'轻蔑',
 smile:'微笑',smiling:'微笑',polite:'客套',warm:'温和',gentle:'缓和',pleased:'欣慰',
 tense:'紧绷',nervous:'紧张',anxious:'焦虑',uneasy:'不安',worried:'忧虑',concerned:'关切',
 shocked:'错愕',surprised:'惊讶',stunned:'怔住',startled:'一惊',alarmed:'警觉',
 suspicious:'怀疑',wary:'戒备',cautious:'谨慎',guarded:'防备',vigilant:'警惕',
 urgent:'急切',rushed:'匆忙',hurried:'仓促',desperate:'焦急',panicked:'惊慌',fearful:'惊恐',scared:'惶恐',
 firm:'坚决',determined:'果决',resolute:'坚定',defiant:'强硬',sharp:'锋利',harsh:'厉声',blunt:'直白',
 whisper:'低声',whispering:'低声',hushed:'压低声音',low:'低沉',soft:'轻声',murmur:'喃喃',
 thoughtful:'沉思',thinking:'思索',pensive:'若有所思',hesitant:'迟疑',reluctant:'犹豫',doubtful:'存疑',
 tired:'疲惫',weary:'倦怠',exhausted:'憔悴',detained:'落魄',defeated:'颓丧',sad:'黯然',
 confident:'从容',assured:'胸有成竹',proud:'傲然',relieved:'松气',pleading:'恳切',earnest:'郑重'
}
function localizeMood(raw){
 const s=String(raw||'').trim()
 if(!s||!/[A-Za-z]/.test(s))return s
 const parts=s.split(/[\s,;/|·、-]+/).filter(Boolean)
 const mapped=parts.map(tok=>{
  const low=tok.toLowerCase()
  return MOOD_EN_TO_ZH[low]||(/[a-z]/i.test(tok)?'':tok)
 }).filter(Boolean)
 return mapped.length?[...new Set(mapped)].slice(0,2).join('·'):'沉稳'
}
function report(v,fxNodes){
 const actors=[...(data?.people||[]),...(data?.npc||[]),g?.sd?.主角,{id:'chairman',姓名:'卡尔·维尔纳',别名:['维尔纳','老书记']}].filter(Boolean)
 const blocks=(v.blocks?.length?v.blocks:[{type:'text',text:v.body}]).flatMap(b=>{
  if(b.type!=='text'||!b.text)return [b]
  const lines=b.text.split(/\r?\n/).map(text=>FedBridge.plainSpeech(text,actors)||{type:'text',text})
  return lines.some(x=>x.type==='speech')?lines.filter(x=>x.text.trim()):[b]
 })
 const bios=blocks.filter(x=>x.type==='bio')
 const entityReg=buildEntityRegistry()
 function block(b){
 const t=linkifyEntities(b.text,entityReg,b.id!=='chairman')
 if(b.type==='bio')return b===bios[0]?info('履历与筹码　/　展开个人档案',bios.map(x=>'<p>'+linkifyEntities(x.text,entityReg)+'</p>').join('')):''
 if(b.type==='lead'){const ps=String(b.text||'').split(/\n+/).map(p=>p.trim()).filter(Boolean);return ps.length?ps.map(p=>'<p class="lead">'+linkifyEntities(p,entityReg)+'</p>').join(''):'<p class="lead">'+t+'</p>'}
 if(b.type==='speech'){
  const resolvedId=resolveStaffPortrait(b.id,b.name)
  const tier=resolvedId==='chairman'?'presidium':b.tier||(['gregory','kane','horn','lambert','moro','klaus','stone'].includes(resolvedId)?'presidium':resolvedId&&!STAFF_IDS.has(resolvedId)?'npc':'aide')
  const badge=tier==='npc'?'<span class="talk-tier npc">中枢配角</span>':tier==='aide'?'<span class="talk-tier aide">副手 / 幕僚</span>':''
  const moodZh=localizeMood(b.mood)
  const exprSrc=resolvedId==='chairman'?'img/chairman.webp':resolvedId&&window.FedMeta?FedMeta.resolveExprSrc(resolvedId,moodZh,b.name):(resolvedId?`img/${resolvedId}.png`:'')
  const avatarHtml=resolvedId?`<img class="portrait" src="${esc(exprSrc)}" alt="${esc(b.name)}" onerror="if(this.src.includes('/expr/')){this.src='img/${esc(resolvedId)}.png';return}this.replaceWith(Object.assign(document.createElement('span'),{className:'anon',textContent:this.alt?.[0]||'?'}))">`:`<span class="anon">${esc(b.name[0])}</span>`
  const entKey=resolvedId==='chairman'?'chairman':tier==='presidium'?'seat:'+b.name:tier==='npc'?'npc:'+b.name:'aide:'+resolvedId
  const openFn=`openEntityCard('${esc(entKey)}','${esc(b.name||'')}','${esc(resolvedId||'')}','${esc(tier)}')`
  return `<div class="talk ${tier}" data-tts-id="${esc(resolvedId||'')}" data-tts-name="${esc(b.name||'')}" data-tts-mood="${esc(moodZh)}" data-tts-text="${esc(b.text||'')}"><div class="talk-avatar talk-clickable" onclick="${openFn}" title="点击查看 ${esc(b.name)} 档案与职能">${avatarHtml}</div><div class="talk-body"><div class="talk-head"><b class="talk-clickable" onclick="${openFn}" title="点击查看 ${esc(b.name)} 档案与职能">${esc(b.name)}</b>${badge}${moodZh?` <small>${esc(moodZh)}</small>`:''}<button type="button" class="tts-btn" data-idle="朗读" title="用该角色专属声线朗读此句">朗读</button></div><div class="talk-line">${t}</div></div></div>`
 }
 if(b.type==='cg')return `<figure>${img(b.id,'')}<figcaption>${t}</figcaption></figure>`
 if(b.type==='person')return `<div class="persondata"><b>${esc(b.label)}</b>${esc(b.text).split('[').filter(Boolean).map(a=>'<div>'+a.replace(/\]/g,'').replace('|','　·　')+'</div>').join('')}</div>`
 const ps=String(b.text||'').split(/\n+/).map(p=>p.trim()).filter(Boolean)
 return ps.length?ps.map(p=>'<p>'+linkifyEntities(p,entityReg)+'</p>').join(''):'<p>'+t+'</p>'
 }
 const deltaHtml=(v.deltas||[]).length
  ? `<div class="delta-strip">${v.deltas.map(d=>{const good=d.label==='紧张度'?d.delta<0:d.delta>0;return `<span class="delta-pill ${good?'good':'bad'}"><b>${esc(d.label)}</b> ${esc(d.from)} → ${esc(d.to)}</span>`}).join('')}</div>`
  : ''
 const cardsHtml=renderEventCards(v.events)
 const {apBadge,feedHtml,ledgerHtml}=renderReceiptFeed(v.receipts,v.events)
 const hasReceiptBox=!!(v.receipts?.length||cardsHtml)
 const speechCount=blocks.filter(x=>x.type==='speech').length
 const voiceBar=speechCount?`<div class="paper-voice-bar"><span>本轮角色对白 · ${speechCount} 句（点击单句旁「朗读」或一键连播）</span><div><button type="button" id="playAllDialogue" data-idle="连播本轮对白">连播本轮对白</button><button type="button" onclick="window.FedTTS&&FedTTS.openSettings()">语音配置</button></div></div>`:''
 const pinnedDeltaItems=(v.deltas||[]).length
  ? v.deltas.map(d=>{const good=d.label==='紧张度'?d.delta<0:d.delta>0;const diff=(d.delta>0?'+':'−')+Math.abs(d.delta);return `<span class="sb-pill ${good?'good':'bad'}"><b>${esc(d.label)}</b> ${esc(d.from)} → ${esc(d.to)} <em>(${diff})</em></span>`}).join('')
  : (v.changes||[]).map(([k,n])=>{const good=k==='紧张度'?n<0:n>0;return `<span class="sb-pill ${good?'good':'bad'}"><b>${esc(k)}</b> ${n>0?'+':'−'}${Math.abs(n)}</span>`}).join('')
 const showPinnedSettlement=!v.opening&&(pinnedDeltaItems||cardsHtml||v.receipts?.length)
 const pinnedSettlementHtml=showPinnedSettlement?`<div class="settlement-banner">
  <div class="sb-head"><span class="sb-title">上步行动结算结果</span><span class="sb-meta">${apBadge||''}${v.action?`<small>${esc(v.action.slice(0,36))}</small>`:''}</span></div>
  ${pinnedDeltaItems?`<div class="sb-pills">${pinnedDeltaItems}</div>`:'<div class="sb-empty">本轮未造成数值直接增减（0 AP 议事或状态维持）。</div>'}
  ${(cardsHtml||feedHtml||ledgerHtml)?`<details class="sb-details"><summary>展开本轮检定详情与幕后政敌动态（${(v.receipts||[]).length} 条）▾</summary><div class="sb-details-body">${cardsHtml}${feedHtml}${ledgerHtml}</div></details>`:''}
 </div>`:''
 return `<article><div class="still">${v.cg?img(v.cg,''):''}<div class="subtitle"><div class="meta">${esc(v.location||'中央书记处')}　 /　${esc(v.time)}　${esc(v.mood)}${v.editedByDirector?'　·　🎬 导演已修订':''}</div><h2>${esc(v.title)}</h2></div></div><div class="paper">${window.ActionFX?.receipt(v)||''}${pinnedSettlementHtml}${openingBrief(v.opening)}${v.action?'<small>上轮指令　/　'+esc(v.action)+'</small>':''}${v.modelUsage?`<small class="story-cost">模型请求 ${esc(v.modelUsage.calls)} 次 · ${(v.modelUsage.ms/1000).toFixed(1)} 秒 · ${esc(v.modelUsage.tokens||'未报告')} Tokens · 重试 ${esc(v.modelUsage.retries)} 次</small>`:''}${voiceBar}${blocks.map(block).join('')}${window.FedCombatFx?.render(v.events,g?.sd?.主角?.姓名,fxNodes)||''}<div class="entity-read-tip">提示：点击正文或对白中带虚线的人物、中枢配角与部门副手，可随时查看身份职能与态度名片。</div></div></article>
 ${v.dispatch?.length?info('平行密电　/　仅玩家可见 · '+v.dispatch.length,v.dispatch.map(a=>'<div class="wire">'+esc(a).replace('|','<br>')+'</div>').join('')):''}
 ${hasReceiptBox&&getUiMode()==='dense'?`<section class="box receipt"><div class="between receipt-top"><h3>${esc(deptLabel(g?.sd?.主角))}回执</h3><span class="receipt-chips">${apBadge}${(v.changes||[]).map(([k,n])=>'<span class="chip '+(k==='紧张度'?(n<0?'good':'bad'):(n>0?'good':'bad'))+'">'+esc(k)+(n>0?' +':' ')+esc(n)+'</span>').join('')}</span></div>${deltaHtml}${cardsHtml}${feedHtml}${ledgerHtml}</section>`:''}`
}

const LAB_PRESETS={
 all:{
  label:'01 · 综合全览',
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
  label:'02 · 战斗轮专场',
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
  label:'03 · 首都军推专场',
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
  label:'04 · 议场与唱票专场',
  text:`<scene location="联邦大厦" time="午后 14:10" mood="暗流汹涌" cg="federal_hall">七把高背橡木椅已坐满，书记员按下唱票铃，黑料卷宗被直接摊在红木长桌上。</scene>
<content>{维多利亚·兰伯特}：<lambert|审视>“程序可以走，但各席的政治条件与这份绝密账本，今天必须当场见个真章。”</lambert></content>
<检定结算>@roll(主角,威望,DC=13)</检定结算>
<检定结算>@leak(露西娅·凯恩,力度=2d6+4)</检定结算>
<检定结算>@vote(推举治丧主席,范围=主席团)</检定结算>
<options>1. 乘胜追击，宣布进入第七天中央全会筹备
2. 休会半小时，私下拉拢摇摆委员</options>`
 }
}

if($('#chronicleBtn'))$('#chronicleBtn').onclick=()=>window.FedMeta?.openChronicleModal()
window.FedAppBridge={getG:()=>g,setG:v=>(g=v),getData:()=>data,api,play,modal,task,showDeltaToasts,flashTransition}

function openLab(){
 modal(`<div class="office"><h2>酒馆原文试算 · 规则与战报审查页</h2><small>${g?'使用档案 0'+slot+' 的副本':'使用初始角色数据'}独立掷骰，不调用模型、不改存档。点击下方预设可一键预览战斗轮、首都军推与唱票可视化卡片。</small><div class="lab-presets">${Object.entries(LAB_PRESETS).map(([k,p])=>`<button type="button" data-preset="${k}">${p.label}</button>`).join('')}</div><textarea id="raw" rows="8" maxlength="8000"></textarea><div class="between"><small>支持 @roll / @init / @skill / @dmg / @heal / @purge / @wargame / @vote 等全部规则宏</small><button class="red" id="preview">预览与试算 →</button></div><div id="out"></div></div>`)
 const runPreview=()=>task(async()=>{
  const v=await api('preview',{text:val('raw')})
  $('#out').innerHTML=report(v)+v.options.map(x=>'<p>◇ '+esc(x)+'</p>').join('')
  if(window.FedTTS)FedTTS.bindPageDialogues(false)
  $('#out').scrollIntoView({block:'nearest'})
 })
 document.querySelectorAll('.lab-presets button').forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll('.lab-presets button').forEach(b=>b.classList.toggle('active',b===btn))
  const firstSkill=Object.keys(g?.sd?.主角?.技能||{})[0]||'厉声喝止'
  $('#raw').value=LAB_PRESETS[btn.dataset.preset].text.replaceAll('厉声喝止',firstSkill)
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
 const tactic=h.技能?.[val('skill')]
 const specs={
  '技能':{
   cost:apCost+' · '+(Number(tactic?.体力消耗)||0)+' SP',
   ok:[val('skill'),tactic?.属性,tactic?.骰式,tactic?.效果||tactic?.说明].filter(Boolean).join(' · '),
   fail:'检定未通过时，效果不生效',
   risk:Number(tactic?.体力消耗)>Number(h.基础状态?.体力?.当前)?'体力不足':''
  },
  '自由讨论':{
   cost:'0 AP（赶路移动与现场公开议事，不消耗行动点，不推进 6 小时时钟）',
   ok:'可免费动身前往华盛顿各权力地标，并与全体在场委员公开交锋（切中要害可实时小幅松动态度 ±3）',
   fail:'无检定失败惩罚，也不会触发政敌暗动',
   risk:'如需 1v1 保密密谈、维护专属私人记忆或请同盟发起联名提案，请点下方「打开红机私聊小窗」'
  },
  '表决政敌议案':g.pendingMotion?.isCrisis?{
   cost:'0 AP（主席团紧急提案即时唱票，不耗行动点，不跳时间）',
   ok:'请结合提案人立场、条款措辞与当前局势自行研判：投赞成、反对或弃权，并可耗 5 政资在唱票前紧急拉拢 1 席',
   fail:'紧急提案的真实政治后果（缓解危机、借机扩权或错失救灾）将在唱票结果落地后显现',
   risk:'注意审读条款细则——紧急授权往往与真实救火交织在一起'
  }:g.pendingMotion?.isAlly?{
   cost:'0 AP（同盟联名提案即时唱票，不耗行动点，不跳时间）',
   ok:'投赞成并可耗 5 政资紧急拉拢 1 席促成过半；通过后直接落实代理主席授权、限制共同政敌或共同立法收益',
   fail:'若未获 ≥ 4 票则暂未通过，不会反噬同盟；若我方当场投反对将令提案同盟态度 −12',
   risk:'这是盟友消耗自身 AP 为你发起的友好提案，默认建议投赞成'
  }:{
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
  '雇佣暗桩':{
   cost:'0 AP · 10 秘密资金（每日限 1 次，不推进 6 小时时钟）',
   ok:'在灰楼外围与警备区招募可控暗桩与线人：军警控制 +7，局势紧张度 +2',
   fail:'需满足秘密资金 ≥ 10 且当日尚未使用过该暗线',
   risk:'也可直接在「自由行动」写“雇暗桩顺便震慑政敌”作为原子规则复合出招'
  },
  '销毁密电':{
   cost:'0 AP · 12 秘密资金（不推进 6 小时时钟）',
   ok:'买通拿骚与灰楼转接档案员销毁跨境密电原件：通敌留痕 −20，西欧金融渗透 −5',
   fail:'需当前通敌留痕 > 0 且秘密资金 ≥ 12',
   risk:'在西欧贷款、私吞外汇或调用白鹰干涉军后请留意留痕数值及时清痕'
  },
  '起草修正案':{
   cost:apCost+'、5 政治资本（需过手腕 D20 检定）',
   ok:'若手腕检定过关，可写入预设条件或输入框自拟条款：目标态度 +16 且下次表决获得强力加成',
   fail:'手腕检定失败仍会扣除 5 政治资本，且对方嫌敷衍导致态度 −4',
   risk:'手腕检定失败仍扣 5 政治资本且态度 −4；满足一方条件亦可能引发其对立阵营委员当场抗议（态度 −7）'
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
  '地方稳控':(()=>{
   const useFunds=val('payMode')==='funds'
   return {
    cost:apCost+(useFunds?'、8 秘密资金':'、5 政治资本'),
    ok:useFunds?'秘密资金直拨地方（手腕检定 +2）：解除当地危机，代表团倾向 +18、工业/工人/铁路/忠诚度大幅回升':'解除当地危机，全面拉升工业/工人/铁路/忠诚度，倾向 +14、紧张度 −4',
    fail:'地方官僚拖延塞责，工人情绪下滑',
    risk:useFunds?'需耗费 8 秘密资金，真金白银直达矿区与铁路局，成功率更高':'政资不足时可切换改用 8 秘密资金拨款稳控'
   }
  })(),
  '安抚工潮':(()=>{
   const useFunds=val('payMode')==='funds'
   return {
    cost:apCost+(useFunds?'、8 秘密资金':''),
    ok:useFunds?'拨付 8 秘密资金补贴格但斯克与本土工会：跨海工潮 −25、紧张度 −3、五大湖工人情绪 +8':'通过外交与工会暗线缓和欧陆红星工潮（−15）',
    fail:'无检定失败风险（必定生效）',
    risk:useFunds?'耗费 8 秘密资金换取几乎翻倍的工潮降温与本土安抚效果':'若同时遇到本土罢工压力，可勾选秘密外汇补贴'
   }
  })(),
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
   ok:'依主席团授权或已核验实证可合法双规对手（自动借力在场盟友、军委副署与已收编军警棋子修正，不再受文官个人军警短板拖累）；无授权也可强行越权抓捕',
   fail:'行动受阻未能立刻押走目标（若已通过停职决议则维持法定停职与程序约束）',
   risk:'无授权且无实证越权抓人将引发中枢哗然：合法性 −14、紧张度 +14、未结盟委员态度 −12'
  },
  '接触配角':(()=>{
   const selOther=val('other')||data.npc?.[0]?.name||''
   const sp=g.pawnSpecs?.[selOther]
   const recruited=!!g.recruitedPawns?.[selOther]
   const npcObj=data.npc?.find(a=>a.name===selOther)
   const dcNum=npcObj?.raw?.match(/收买DC\s*(\d+)/)?.[1]||'13'
   const isBribe=!!$('#bribeSwitch')?.checked
   const isGreedy=Array.isArray(g.greedyPawns)&&g.greedyPawns.includes(selOther)
   const bribeBonus=isBribe?(isGreedy?6:4):0
   return {
    cost:apCost+' · 手腕检定 DC '+dcNum+(isBribe?'（附 8 秘密资金 → +'+bribeBonus+' 加值）':'')+(recruited?'（已收编·巩固联络）':''),
    ok:sp?(recruited?'已收编：巩固暗线政治资本 +3；持续光环生效中 → '+sp.passive:'收编即效：'+sp.instant+'；持续光环：'+sp.passive):'联络中枢关键配角获取暗线助力与政治资本 +5',
    fail:'对方有所顾忌暂未松口，空耗 1 AP',
    risk:isGreedy?'提示：该人物对特供礼单与秘密外汇高度受用，动用 8 秘密资金可获 +6 检定加成':'不同中枢棋子握有截然不同的实权（直接掉铁证、降外患、稳票仓、总机监听或军推内应开门）'
   }
  })(),
  '白令海威慑':{
   cost:apCost,
   ok:'对白令海峡/罗斯拉维亚提升战备姿态，转移国内焦点并拉升军方代表团倾向 +8',
   fail:'无检定失败风险（必定生效）',
   risk:'局势紧张度 +4、罗斯拉维亚战备 +12，过度升级可能引发边境危机'
  },
  '军推':{
   cost:apCost,
   ok:'夺取或策反首都关键封锁节点',
   fail:'行动受阻，局势进一步恶化',
   risk:w.局势紧张度<60?'警戒：当前紧张度 < 60，强行军推属公然政变：立刻紧张度 +18、合法性 −15、未结盟委员态度 −10！':'高烈度危机动作，直接影响首都控制权与结局走向'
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
 if(!confirm('确定撤销最近 1 步操作，回到第 '+Math.max(0,g.turn-1)+' 轮时的状态？本轮剧情、掷骰结果与状态变动将被撤销。'))return
 epilogueRun.abort=true
 task(async()=>{
  $('#notice').textContent='正在撤销第 '+g.turn+' 轮操作…'
  g=await api('undo',{id:g.id,turn:g.turn})
  play()
  flashTransition('已回退至上一节点','已恢复第 '+g.turn+' 轮结束时的完整存档状态','gold')
 })
}

function toggleDirector(force){
 directorOpen=typeof force==='boolean'?force:!directorOpen
 if(directorOpen){privateChatOpen=false;renderPrivateChatDrawer()}
 renderDirectorDrawer()
}

function openPrivateChat(targetName){
 if(!g)return
 const rivals=Object.keys(g.sd.主席团成员)
 const activeFirst=rivals.find(n=>g.sd.主席团成员[n]?.状态==='在任')||rivals[0]
 if(targetName&&rivals.includes(targetName))privateChatTarget=targetName
 else if(!privateChatTarget||!rivals.includes(privateChatTarget))privateChatTarget=activeFirst
 directorOpen=false;renderDirectorDrawer()
 privateChatOpen=true
 renderPrivateChatDrawer()
}

function togglePrivateChat(force){
 privateChatOpen=typeof force==='boolean'?force:!privateChatOpen
 if(privateChatOpen)openPrivateChat(privateChatTarget)
 else renderPrivateChatDrawer()
}

function seatRoleInfo(name){
 const pObj=data.people.find(a=>a.姓名===name)||{}
 const specsMap=g?.deptSpecs||window.FedCouncil?.DEPT_SPECS||{}
 const specs=Object.values(specsMap)
 const ownDept=specs.find(d=>d.owner===name)
 const heldDepts=Object.values(g?.departments||{}).filter(d=>d.holder===name&&d.mode!=='vacant').map(d=>specsMap[d.id]?.name).filter(Boolean)
 const dept=heldDepts[0]||ownDept?.name||''
 const deptShort=dept
  .replace('中央军事委员会','军委')
  .replace('地方工业铁路委','地方工业')
  .replace('近卫军防务部','近卫防务')
  .replace('中央书记处','书记处')
  .replace('国家保卫部','保卫部')
  .replace('联邦政务院','政务院')
  .replace('中央宣传部','宣传部')
 const role=pObj.职务||g?.sd?.主席团成员?.[name]?.职务||'主席团委员'
 const label=dept&&!role.includes(dept)?`${dept} · ${role}`:role
 return {pObj,dept,deptShort:deptShort||role.slice(0,4),role,label}
}
function renderPrivateChatDrawer(){
 let el=$('#privateChatDrawer')
 if(!privateChatOpen||!g){el?.remove();return}
 if(!el){el=document.createElement('aside');el.id='privateChatDrawer';document.body.appendChild(el)}
 const s=g.sd,w=s.世界状态,rivals=Object.keys(s.主席团成员)
 if(!privateChatTarget||!rivals.includes(privateChatTarget)){
  privateChatTarget=rivals.find(n=>s.主席团成员[n]?.状态==='在任')||rivals[0]
 }
 const who=privateChatTarget
 const m=s.主席团成员[who]
 const seat=g.seats?.[who]||{}
 const ri=seatRoleInfo(who)
 const pObj=ri.pObj?.id?ri.pObj:(data.people.find(a=>a.姓名===who)||{id:'gregory',职务:'主席团委员'})
 const loc=seat.location||'联邦大厦'
 const active=m?.状态==='在任'
 const samePlace=active&&loc===(w.地点||'一号官邸')
 const viaLabel=samePlace?('密室单独面谈 · '+loc):('红机加密专线 · 对方在'+loc)
 const msgs=g.privateChats?.[who]||[]
 const privMem=g.privateMemories?.[who]||''
 const isDemo=data?.config?.mode==='demo'

 const whispers=g.privateWhispers||[]
 const whisperMap=Object.fromEntries(whispers.map(x=>[x.who,x]))
 const unreadMap=g.unreadPrivate||{}
 const curWhisper=whisperMap[who]||null
 if(unreadMap[who]){
  delete unreadMap[who]
  api('privateChat',{id:g.id,turn:g.turn,who,action:'markRead'}).then(ng=>{if(ng&&ng.unreadPrivate)g.unreadPrivate=ng.unreadPrivate}).catch(()=>{})
 }
 const tabs=rivals.map(n=>{
  const st=s.主席团成员[n],sp=data.people.find(a=>a.姓名===n)||{id:'gregory'}
  const rInfo=seatRoleInfo(n)
  const cnt=(g.privateChats?.[n]||[]).length
  const locN=g.seats?.[n]?.location||'联邦大厦'
  const here=st?.状态==='在任'&&locN===(w.地点||'一号官邸')
  const off=st?.状态!=='在任'
  const hasUnread=!!unreadMap[n]
  const hasWh=!!whisperMap[n]
  return `<button type="button" class="pc-tab ${n===who?'active':''} ${off?'off':''}" data-who="${esc(n)}" title="${esc(n)} · ${esc(rInfo.label)}（${esc(st?.状态||'在任')} · ${esc(locN)}）">${img(sp.id)}<span>${esc(n.split('·').at(-1))}</span><small class="pc-tab-dept">${esc(rInfo.deptShort)}</small>${hasUnread?'<i class="dot incoming" title="主动红机加密来电（未读）"></i>':hasWh?'<i class="dot whisper" title="有私下传话/递纸条"></i>':here?'<i class="dot here" title="同场"></i>':''}${cnt?`<em>${Math.ceil(cnt/2)}</em>`:''}</button>`
 }).join('')

 const pactCost=m&&m.对玩家态度<0?10:8
 const canAffordPact=(s.主角?.政治资源?.政治资本??0)>=pactCost
 const msgHtml=msgs.length?msgs.map((item,idx)=>{
  const isUser=item.role==='user'
  const deltaTag=!isUser&&item.delta?`<span class="pc-delta ${item.delta>0?'pos':'neg'}">态度 ${item.delta>0?'+':''}${item.delta}</span>`:''
  const proTag=!isUser&&item.proactive?`<span class="pc-pro-tag">${ico('phone')}主动来电 · ${item.offerType==='pact'?'求结盟':item.offerType==='coalition'?'串联倒敌':'密室交易'}</span>`:''
  const ttsBtn=!isUser?`<button type="button" class="pc-speak-btn" data-msg-idx="${idx}">朗读</button>`:''
  const motionBtn=!isUser&&item.proposedTitle?`<div class="pc-hint"><button type="button" class="pc-goto-vote" style="margin-top:4px">${ico('relations')}已在主席团发起联名议案《${esc(item.proposedTitle)}》→ 立即 0 AP 表决</button></div>`:''
  const pactOfferBox=!isUser&&item.offerType==='pact'?(
   item.offerState==='accepted'||g.pacts?.[who]
    ?`<div class="pc-pact-card signed"><b>✓ 已在红机密室正式立约结盟</b><small>条款：${esc(g.pacts?.[who]?.terms||item.offerTerms||'互为声援、共进退')}</small></div>`
    :item.offerState==='declined'
     ?`<div class="pc-pact-card declined"><b>已暂缓本次结盟邀约</b><small>仍可随时通过对话继续讨价还价</small></div>`
     :!g.end&&active
      ?`<div class="pc-pact-card"><div><b>${ico('relations')}对方发出正式结盟邀约（0 AP 当场立约）</b><small>拟定条款：${esc(item.offerTerms||'在主席团关键表决中互为声援、共进退')}</small></div><div class="pc-pact-btns"><button type="button" class="red pc-accept-pact" data-terms="${esc(item.offerTerms||'')}" ${!canAffordPact?'disabled title="政治资本不足 '+pactCost+'"':''}>签字缔结同盟（耗 ${pactCost} 政资）</button><button type="button" class="pc-decline-pact">暂缓婉拒</button></div></div>`
      :''
  ):''
  const dp=!isUser&&item.dealProposal?item.dealProposal:null
  const dealBox=dp?(
   dp.status==='accepted'
    ?`<div class="pc-pact-card signed pc-deal-card"><b>✓ 已完成密约筹码交割 · ${esc(dp.title)}</b><small>${esc(dp.summary)}</small></div>`
    :dp.status==='rejected'
     ?`<div class="pc-pact-card declined pc-deal-card"><b>已婉拒此项筹码交换</b><small>${esc(dp.title)}</small></div>`
     :!g.end&&active
      ?`<div class="pc-pact-card pc-deal-card"><div><b>⚖ 结构化密约交换（0 AP 原子交割）· ${esc(dp.title)}</b><small>对方筹码：${esc(dp.giveLabel||dp.summary)}<br>索要条件：${esc(dp.askLabel||'')}</small></div><div class="pc-pact-btns"><button type="button" class="red pc-accept-deal">签署密约交割</button><button type="button" class="pc-reject-deal">婉拒条件</button></div></div>`
      :''
  ):''
  return `<div class="pc-msg ${isUser?'user':'rival'} ${item.proactive?'proactive':''}">
   <div class="pc-meta"><b>${isUser?esc(s.主角.姓名.split('·').at(-1))+'（我方私密）':esc(who)+(item.mood?' · '+esc(item.mood):'')}</b>${proTag}<span>${item.day?'第'+item.day+'天 ':''}${esc(item.time||'')}</span>${deltaTag}${ttsBtn}</div>
   <div class="pc-txt">${esc(item.text)}</div>
   ${!isUser&&item.stanceHint?`<div class="pc-hint">私下口风：${esc(item.stanceHint)}</div>`:''}
   ${pactOfferBox}
   ${dealBox}
   ${motionBtn}
  </div>`
 }).join(''):`<div class="dir-empty">这是你与 <b>${esc(who)}</b> 的一对一加密红机频道（<b>0 AP · 不推进时间</b>）：<br>• 本频道严格保密，其余委员无从知晓；AI 委员也会在关键局势下<b>主动拨通你的红机串联或求结盟</b><br>• 谈妥条件后可在窗内当场签字立约，盟友还可在此受邀发起主席团联名提案</div>`

 el.innerHTML=`<div class="dir-head pc-head">
  <div><div class="meta">一对一加密频道 · 0 AP${ri.dept?' · '+esc(ri.dept):''}</div><h3 class="inline-title">红机密谈 · ${esc(who)} ${helpBtn('private_chat')}</h3></div>
  <button type="button" id="pcClose">关闭 ×</button>
 </div>
 <div class="pc-tabs">${tabs}</div>
 <div class="pc-profile">
  ${window.FedMeta?FedMeta.renderExprPortrait(pObj.id,msgs.filter(x=>x.role==='npc').at(-1)?.mood||seat.publicStance||m?.状态||'',who,who):img(pObj.id)}
  <div class="pc-prof-body">
   <div class="pc-prof-top"><b>${esc(who)}</b><span class="pc-via ${samePlace?'here':'wire'}">${esc(viaLabel)}</span></div>
   <div class="pc-prof-role">${esc(ri.label)}</div>
   <div class="pc-prof-stats"><span>态度 <b>${esc(m?.对玩家态度??0)}</b></span><span>阴谋 <b>${esc(m?.阴谋进度??0)}%</b></span><span>口风 <b>${esc(seat.publicStance||m?.状态||'')}</b></span></div>
   <div class="pc-prof-press">底线条件：${esc(seat.pressure||'暂无公开条件')}${seat.conditionMet?' <em>[已写入修正案]</em>':''}</div>
  </div>
 </div>
 <details class="pc-mem-box"><summary>密谈纪要（${privMem?'已归档 '+privMem.length+' 字':'暂无记录'}）</summary><div class="pc-mem-txt">${privMem?esc(privMem):'尚未与该委员进行过加密私聊；重要约定与试探结果将自动归档于此。'}</div></details>
 ${curWhisper?`<div class="pc-whisper-note"><span>${esc(curWhisper.tag)}</span>${esc(curWhisper.text)}</div>`:''}
 ${isDemo?'<div class="dir-warn">当前为本地演示模式，私聊仅提供预设回复；接入大模型即可启用完整独立记忆与深度心理博弈。<button type="button" id="pcOpenCfg">去配置模型</button></div>':''}
 ${!active?'<div class="dir-warn">该委员当前处于「'+esc(m?.状态||'缺席')+'」状态，无法建立私密通信。</div>':''}
 <div class="dir-log pc-log" id="pcLog">${msgHtml}</div>
 <div class="dir-quick pc-quick">
  <button type="button" data-q="私下里我们把话说透：要你在主席团表决时站到我这边，你真正想要的底线条件是什么？">试探真实底线</button>
  <button type="button" data-q="这几天主席团暗流很急，你那边听到了哪些关于其他委员私下串联的风声？">打听同僚暗流</button>
  <button type="button" data-q="我可以保证在修正案和后续人事安排里兑现你的核心诉求，但你必须在关键表决上给我明确承诺。">提出私下交换</button>
  ${(g.pacts?.[who]||(m?.对玩家态度??0)>=25)?`<button type="button" data-q="${!g.auth?'既然我们立场一致，不如由你出面在主席团联名动议推举我出任代理主席，我来配合把赞成票稳住。':'既然我们立场一致，不如由你出面在主席团发起联名草案，把我们的共同纲领写进决议，或者联手限制对手越权。'}">${ico('relations')}请同盟发起联名提案</button>`:'<button type="button" data-q="有些档案要是公之于众，对谁都不体面。不如我们各自退一步，把程序稳下来。">暗示筹码施压</button>'}
 </div>
 <div class="pc-convert">
  <span>私下谈妥后一键落定（主线）：</span>
  <button type="button" data-act="游说委员" ${!active||g.end?'disabled':''}>转正式游说(1AP)</button>
  <button type="button" data-act="缔结同盟" ${!active||g.end?'disabled':''}>转缔结同盟(1AP)</button>
  <button type="button" data-act="交易卷宗" ${!active||g.end?'disabled':''}>转交易卷宗(1AP)</button>
 </div>
 <div class="dir-input">
  <textarea id="pcText" rows="3" placeholder="向 ${esc(who)} 发送一对一私密消息（0 AP，不推时间；Ctrl+Enter 发送）" ${!active||g.end?'disabled':''}></textarea>
  <button type="button" class="red" id="pcSend" ${!active||g.end?'disabled':''}>加密发送（0 AP）→</button>
 </div>`

 $('#pcClose').onclick=()=>togglePrivateChat(false)
 if($('#pcOpenCfg'))$('#pcOpenCfg').onclick=()=>$('#models').click()
 el.querySelectorAll('.pc-tab').forEach(b=>b.onclick=()=>{privateChatTarget=b.dataset.who;renderPrivateChatDrawer()})
 el.querySelectorAll('.pc-quick button').forEach(b=>b.onclick=()=>{if($('#pcText')&&!$('#pcText').disabled){$('#pcText').value=b.dataset.q;$('#pcText').focus()}})
 el.querySelectorAll('.pc-convert button').forEach(b=>b.onclick=()=>{
  const act=b.dataset.act
  togglePrivateChat(false)
  delegate(act,{who})
 })
 el.querySelectorAll('.pc-speak-btn').forEach(b=>b.onclick=()=>{
  const item=msgs[+b.dataset.msgIdx]
  if(item&&window.FedTTS)FedTTS.speak({actorId:pObj.id,actorName:who,mood:item.mood||'低沉克制',text:item.text,el:b.closest('.pc-msg'),force:true})
 })
 el.querySelectorAll('.pc-goto-vote').forEach(b=>b.onclick=()=>{
  togglePrivateChat(false)
  play()
  document.getElementById('choice')?.scrollIntoView({behavior:'smooth'})
 })
 el.querySelectorAll('.pc-accept-pact').forEach(b=>b.onclick=()=>task(async()=>{
  const terms=b.dataset.terms||''
  $('#notice').textContent='正在与 '+who.split('·').at(-1)+' 密室签署同盟…'
  const prevAtt=g.sd.主席团成员[who]?.对玩家态度||0
  g=await api('privateChat',{id:g.id,turn:g.turn,who,action:'acceptPact',terms})
  const sideEl=$('aside.status');if(sideEl){const tmp=document.createElement('div');tmp.innerHTML=status();if(tmp.firstElementChild)sideEl.replaceWith(tmp.firstElementChild)}
  renderPrivateChatDrawer()
  const newAtt=g.sd.主席团成员[who]?.对玩家态度||prevAtt
  flashTransition('红机密室立约生效','已与 '+who+' 正式缔结同盟 · 态度 '+(newAtt>=prevAtt?'+':'')+(newAtt-prevAtt),'gold')
 }))
 el.querySelectorAll('.pc-decline-pact').forEach(b=>b.onclick=()=>task(async()=>{
  g=await api('privateChat',{id:g.id,turn:g.turn,who,action:'declinePact'})
  renderPrivateChatDrawer()
 }))
 el.querySelectorAll('.pc-accept-deal').forEach(b=>b.onclick=()=>task(async()=>{
  $('#notice').textContent='正在与 '+who.split('·').at(-1)+' 交割密约筹码…'
  g=await api('privateChat',{id:g.id,turn:g.turn,who,action:'acceptDeal'})
  play()
  renderPrivateChatDrawer()
  flashTransition('红机密约交割生效','双方筹码已按协议严格落盘','gold')
 }))
 el.querySelectorAll('.pc-reject-deal').forEach(b=>b.onclick=()=>task(async()=>{
  g=await api('privateChat',{id:g.id,turn:g.turn,who,action:'rejectDeal'})
  renderPrivateChatDrawer()
 }))
 const logBox=$('#pcLog');if(logBox)logBox.scrollTop=logBox.scrollHeight

 const sendPriv=()=>task(async()=>{
  const message=val('pcText').trim()
  if(!message)throw Error('请输入私聊内容')
  $('#notice').textContent='正在与 '+who.split('·').at(-1)+' 加密连线…'
  g=await api('privateChat',{id:g.id,turn:g.turn,who,message})
  const latestMsg=(g.privateChats?.[who]||[]).at(-1)
  if(latestMsg?.proposedTitle){
   play()
   flashTransition('同盟已发起联名议案','《'+latestMsg.proposedTitle+'》已挂上主席团议程 · 可立即 0 AP 表决','gold')
  }else{
   const sideEl=$('aside.status');if(sideEl){const tmp=document.createElement('div');tmp.innerHTML=status();if(tmp.firstElementChild)sideEl.replaceWith(tmp.firstElementChild)}
   renderPrivateChatDrawer()
  }
  if(latestMsg?.delta){
   showDeltaToasts([{label:who.split('·').at(-1)+'态度',from:(g.sd.主席团成员[who]?.对玩家态度||0)-latestMsg.delta,to:g.sd.主席团成员[who]?.对玩家态度||0,delta:latestMsg.delta,reason:'加密私聊密谈',category:'attitude'}])
  }
 })
 $('#pcSend').onclick=sendPriv
 $('#pcText').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(active&&!g.end)sendPriv()}}
}

function renderDirectorDrawer(){
 let el=$('#directorDrawer')
 if(!directorOpen||!g){el?.remove();return}
 if(!el){el=document.createElement('aside');el.id='directorDrawer';document.body.appendChild(el)}
 const target=g.log[currentLogIndex]||g.log.at(-1)
 const msgs=g.directorChat||[]
 const isDemo=data?.config?.mode==='demo'
 el.innerHTML=`<div class="dir-head">
  <div><div class="meta">场外编剧台 · 0 AP</div><h3 class="inline-title">${ico('eye')}导演室 ${helpBtn('director_studio')}</h3></div>
  <button type="button" id="dirClose">关闭 ×</button>
 </div>
 <div class="dir-target"><span>当前锚定：第 ${currentLogIndex} 轮 · ${esc(target?.title||'')}</span><small>支持直改原文、议案/唱票档案、生效决议/程序约束、同盟/态度/地点/资源，均可一键「回退上一轮」撤销</small></div>
 ${isDemo?'<div class="dir-warn">当前为本地演示模式，需接入外部大模型才可与导演对话。<button type="button" id="dirOpenCfg">去配置模型</button></div>':''}
 <div class="dir-log" id="dirLog">${msgs.length?msgs.map(m=>`<div class="dir-msg ${m.role}"><div class="dir-role">${m.role==='user'?'你（场外导演指令）':'幕后导演 AI'}${Number.isInteger(m.logIndex)?' · 第 '+m.logIndex+' 轮':''}</div><div class="dir-txt">${esc(m.text)}</div>${m.applied?.length?`<div class="dir-patches">${m.applied.map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>`:''}</div>`).join(''):'<div class="dir-empty">在这里你可以以「场外全权限导演」身份直接下令修改任意剧情与沙盘数据：<br>• 修改待表决议案、主线议案条款、历史唱票档案或已生效主席团决议<br>• 调整程序约束、同盟关系、委员态度/地点、突发危机或专属私聊记忆<br>• 重写本轮正文、修正 OOC 语气或地点穿帮（如未抵华盛顿却出场）<br>• 所有修改自动保留快照，随时可点「回退上一轮」撤销</div>'}</div>
 <div class="dir-quick">
  <button type="button" data-q="请补全并修正当前议案或最新唱票档案里被截断/不完整的议案正文与条款，并同步修正对应正文与生效决议。">改议案/唱票档案</button>
  <button type="button" data-q="请帮我直接调整以下沙盘状态（已生效决议 / 程序约束 / 同盟关系 / 委员态度与地点）：">改决议/约束/关系</button>
  <button type="button" data-q="检查本轮正文的人物地点与逻辑穿帮，修正后直接输出完整重写原文，并同步校对记忆摘要。">修逻辑/地点穿帮</button>
  <button type="button" data-q="本轮部分人物台词偏 OOC 或出戏，请严格按人设与 1974 冷战政治实录腔重写本轮原文。">修人设 OOC</button>
  <button type="button" data-q="先不要改数据与原文，帮我分析一下目前各派伏笔和逻辑有没有隐患。">仅讨论不改文</button>
 </div>
 <div class="dir-input">
  <textarea id="dirText" rows="3" placeholder="直接下达任意修改指令（如：把最新唱票档案里的第四条议案补全 / 给凯恩加上内务部须报批约束 / 重写本轮正文；Ctrl+Enter 发送）"></textarea>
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

function openDispatchModal(){
 const doc=g?.pendingDispatch
 if(!doc)return
 const h=g.sd.主角,w=g.sd.世界状态
 const arch=(g.dispatchArchive||[]).slice(-5).reverse()
 modal(`<div class="dispatch-folio">
  <div class="df-redhead">
   <div>
    <div class="df-org">新大陆联邦中枢机要公文 · ${esc(doc.sender)}</div>
    <div class="df-code">文号 ${esc(doc.code||'URG-1974')}　｜　呈报于第 ${esc(doc.day)} 天 ${esc(doc.time)}（当前第 ${esc(w.天数)} 天 ${esc(w.时刻)}）　｜　0 AP 签批 ${doc.isAi?'｜　动态局势拟文':''} ${helpBtn('dispatch_desk')}</div>
   </div>
   <div class="df-stamp-wrap">${stampSvg(/绝密/.test(doc.stamp||'')?'绝密':/待审/.test(doc.stamp||'')?'待审':/内部/.test(doc.stamp||'')?'内部':'特急')}</div>
  </div>
  <div class="df-meta-grid">
   <span><b>主送：</b>${esc(h.姓名)}（${esc(h.职务)}）</span>
   <span><b>类别：</b>${esc(doc.category||'机要急件')}</span>
  </div>
  <div class="df-paper">
   <h3 class="df-title">《${esc(doc.title)}》</h3>
   <p class="df-body">${esc(doc.body)}</p>
  </div>
  <div class="df-sec-title">拟办批示意见（点击即由中枢实时裁定执行后果 · 0 AP）</div>
  <div class="df-opts">
   ${(doc.options||[]).map(o=>`<button type="button" class="df-opt" data-dc="${esc(o.id)}"><span class="df-opt-id">${esc(o.id)}</span><div><b>${esc(o.label)}</b><small>${esc(o.hint||'')}</small></div></button>`).join('')}
  </div>
  <div class="df-custom">
   <input id="dispatchCustom" placeholder="或亲笔手写你的专属批示（例如：责成副手连夜密查并封锁消息，暂不惊动主席团）">
   <button type="button" class="red" id="dispatchCustomSend">落印亲笔批示（0 AP）</button>
  </div>
  ${arch.length?`<details class="df-archive"><summary>近期已批红头归档（${arch.length} 件）</summary><div class="df-arch-list">${arch.map(r=>`<div class="df-arch-item"><b>第${esc(r.day)}天 · 《${esc(r.title)}》</b><div>批示：${esc(r.choice)}</div>${r.summary?`<p>${esc(r.summary)}</p>`:''}${r.effects?.length?`<small>${esc(r.effects.join(' ｜ '))}</small>`:''}</div>`).join('')}</div></details>`:''}
  <div class="df-foot">
   <small>签批后将实时生成执行反馈与局势变化并写入编年，可随时「回退上一轮」撤销</small>
   <button type="button" onclick="$('dialog').close()">先放案头，稍后签批</button>
  </div>
 </div>`)
 const submitChoice=(choiceId,customNote='')=>task(async()=>{
  $('#notice').textContent=doc.isAi||choiceId==='custom'?'正在落印签批并实时裁定执行反馈…':'正在落印归档公文批示…'
  g=await api('dispatch',{id:g.id,turn:g.turn,choiceId,customNote})
  const res=g.lastDispatchResult
  $('dialog').close()
  play()
  if(res){
   const desc=res.summary?(res.summary+(res.notes?.length?'（'+res.notes.slice(0,3).join('，')+'）':'')):('《'+res.title+'》：'+(res.notes?.slice(0,3).join('，')||'已批复归档'))
   flashTransition('公文已落印签批 · 0 AP',desc,'gold')
   if(res.deltas?.length)showDeltaToasts(res.deltas)
  }
 })
 $('dialog').querySelectorAll('[data-dc]').forEach(btn=>btn.onclick=()=>submitChoice(btn.dataset.dc))
 const cs=$('#dispatchCustomSend')
 if(cs)cs.onclick=()=>submitChoice('custom',val('dispatchCustom'))
}
function nightOffice(i){
 leaveDesk()
 document.body.classList.remove('reading','crisis-alert')
 document.body.removeAttribute('data-day')
 privateChatOpen=false;directorOpen=false
 $('#privateChatDrawer')?.remove();$('#directorDrawer')?.remove()
 const e=g.eve,h=g.sd.主角,p=h.政治资源,c=g.sd.最高主席
 const row=g.log[i],past=i!==g.log.length-1
 const step=i,late=e.rebels.includes(h.姓名)
 const milestones=['20:00 召见','22:00 复核','00:00 换防','02:00 联署','03:17']
 const action=(k,title,sub,locked=false)=>'<button type="button" data-night="'+k+'" '+(locked?'disabled':'')+'><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></button>'
 const members=Object.entries(g.sd.主席团成员).filter(([,a])=>a.状态==='在任')
 const actions=past?'<button onclick="play()">返回当前进度</button>':
  '<div class="eveOrder"><div class="between"><h3>值夜指令</h3><small>每时段可行动一次</small></div>'+
  action('order',e.order[0],late?'签令权已撤销':e.order[1],late)+
  field('联络或核查对象',sel('eveTarget',members.map(([n,a])=>[n,n+' · 态度 '+a.对玩家态度])))+
  '<div class="eveTwo">'+action('talk','私下联络','对方态度 +12')+action('probe','核查动向','对方阴谋 −20')+'</div>'+
  '<details><summary>越权行动 · 叛乱风险</summary><p>主席在任，武装夺权将被镇压。合法性 −50，政治资本 −40，军警控制 −45，各席态度 −35，撤销本夜签令权。其他委员叛乱将被隔离审查，威信 −70，阴谋清零。</p>'+action('revolt','擅调武装夺权','失去签令权 · 主席信任降至 −4',late)+'</details></div>'
 $('main').innerHTML=`<section class="eveOffice">
 <div class="between"><div><small>一号官邸　/　主席专线　·　${esc(row.time)}</small><h2>风暴前夜</h2></div>
 ${!past&&g.canUndo?'<button onclick="undoTurn()">↶ 回退上一时段</button>':''}</div>
 <div class="eveTime" role="progressbar" aria-label="前夜进度" aria-valuenow="${step}" aria-valuemin="0" aria-valuemax="4">
 <div><i style="width:${step*25}%"></i></div>${milestones.map((x,j)=>'<span class="'+(j===step?'now':'')+'">'+x+'</span>').join('')}</div>
 <div class="eveGrid"><section class="eveChair">
 <img src="img/chairman.webp" alt="最高主席执笔"><div><small>最高主席　/　在任</small><h2>${esc(c.姓名)}</h2>
 <b>合法性　${c.合法性} / 100</b><meter value="100" max="100"></meter>
 <div class="eveStats">${['威望','手腕','意志','机密'].map(k=>'<span>'+k+'　'+c[k]+' / 20</span>').join('')}</div>
 <details><summary>主席权力</summary>军警控制 100　政治资本 100　秘密资金 100</details></div></section>
 <div><section class="evePaper"><small>第 ${step+1} 时段　/　${row.live?'专线通话':'值班记录'}</small><h2>${esc(row.title)}</h2>
 <p>${esc(row.blocks[0].text)}</p><blockquote><b>${esc(c.姓名)}</b><br>“${esc(row.blocks[1].text)}”</blockquote>
 ${row.receipts.length?'<details open><summary>上一时段回执</summary>'+row.receipts.map(n=>'<div>'+esc(n)+'</div>').join('')+'</details>':''}</section>
 ${past?'':`<div class="eveResources"><b>${esc(h.姓名)}</b>　${esc(h.职务)}<br>合法性 ${p.合法性}　政治资本 ${p.政治资本}　军警控制 ${p.军警控制}　主席信任 ${e.trust}<br><small>信任达到 2，转入第一夜时合法性 +8。全会与授权程序暂未开放。</small></div>`}
 ${actions}</div></div></section>`
 document.querySelectorAll('[data-night]').forEach(btn=>btn.onclick=()=>task(async()=>{
  const choice=btn.dataset.night
  if(choice==='revolt'&&!confirm('最高主席仍在任。叛乱必遭镇压，合法性 −50、政治资本 −40、军警控制 −45、各席态度 −35，并撤销签令权。确定发动？'))return
  $('#notice').textContent='正在接通主席专线并结算本时段…'
  g=await api('turn',{id:g.id,turn:g.turn,kind:'前夜',choice,who:val('eveTarget'),confirm:choice==='revolt'})
  play()
 }))
 window.scrollTo(0,0)
}


function play(i=g.log.length-1){
 currentLogIndex=i
 document.body.classList.toggle('blood-purge-mode',!!(g&&g.bloodPurgeMode))
 const s=g.sd,h=s.主角,w=s.世界状态,v=g.log[i],past=i!==g.log.length-1
 document.body.classList.add('reading')
 const uiMode=getUiMode(),isFocus=uiMode==='focus'
 document.body.classList.toggle('ui-focus-mode',isFocus)
 document.body.dataset.day=String(w.天数||1)
 document.body.classList.toggle('crisis-alert',w.局势紧张度>=65||!!s.待处理事件)
 const undoBtn=`<button type="button" onclick="undoTurn()" ${g.canUndo?'':'disabled'} title="${g.canUndo?'撤销最近一轮或导演修订（可连续回退 '+g.undoCount+' 轮）':'当前已在最早可回退节点'}">${ico('undo')}回退上一轮${g.canUndo?' ('+g.undoCount+')':''}</button>`
 const dirBtn=`<button type="button" onclick="toggleDirector()" title="在右侧开启元叙事导演室，直接要求 AI 修正逻辑并改写原文">${ico('eye')}导演室</button>`
 const whispers=g.privateWhispers||[]
 const unreadCalls=Object.values(g.unreadPrivate||{}).filter(Boolean).sort((a,b)=>(b.ts||0)-(a.ts||0))
 const badgeCount=unreadCalls.length||whispers.length
 const privBtn=`<button type="button" onclick="${unreadCalls.length?`openPrivateChat('${esc(unreadCalls[0].who)}')`:'togglePrivateChat()'}" class="${unreadCalls.length?'has-incoming-call':''}" title="开启与中央委员的一对一红机密谈小窗（0 AP，AI 委员也会主动拨号串联/求结盟）">${ico('phone')}${unreadCalls.length?'红机来电':'红机私聊'}${badgeCount?` <span class="nav-badge-dot ${unreadCalls.length?'ringing':''}">${badgeCount}</span>`:''}</button>`
 const hasCrisis=!!s.待处理事件
 const pm=g.pendingMotion||null
 const pd=g.pendingDispatch||null
 const pdStrip=pd?`<div class="dispatch-strip"><div><span class="ds-stamp">${esc(pd.stamp||'特急')}</span><b>案头待批公文（0 AP）：《${esc(pd.title)}》</b><small>${esc(pd.sender)} · 需以「${esc(h.职务)}」身份签署批示</small></div><button type="button" class="red" id="openDispatchBtn">展开宗卷签批 →</button></div>`:''
 window._shelvedDepts??=new Set()
 const vacantDepts=!past&&!g.end?Object.values(g.departments||{}).filter(d=>d.mode==='vacant'&&!window._shelvedDepts.has(d.id)):[]
 const activeVac=vacantDepts.find(d=>d.id===window._focusDeptId)||vacantDepts[0]||null
 const activeVacSpec=activeVac?(g.deptSpecs?.[activeVac.id]||window.FedCouncil?.DEPT_SPECS?.[activeVac.id]):null
 const activeAllies=Object.entries(s.主席团成员||{}).filter(([,m])=>m?.状态==='在任').map(([n])=>n)
 const activeVacStatTxt=activeVacSpec?[...Object.entries(activeVacSpec.attrBonus||{}),...Object.entries(activeVacSpec.sixBonus||{})].map(([k,v])=>k+' +'+v).join(' · '):''
 const activeVacResTxt=activeVacSpec?Object.entries(activeVacSpec.resBonus||{}).map(([k,v])=>k+' +'+v).join(' · '):''
 const activeVacAllyResTxt=activeVacSpec?Object.entries(activeVacSpec.allyResBonus||{}).map(([k,v])=>k+' +'+v).join(' · '):''
 const vacBox=activeVac&&activeVacSpec?`<div id="deptAppointCard" class="dept-appoint-card">
  <div class="between"><div class="dac-head">${stampSvg('待审')}<div><b>人事任命案 · ${esc(activeVacSpec.name)}</b><small>原负责人：${esc(activeVac.originalOwner)}（已离任） · 当前状态：职位空缺</small></div></div>${vacantDepts.length>1?`<select id="dacDeptSel">${vacantDepts.map(d=>{const sp=g.deptSpecs?.[d.id]||window.FedCouncil?.DEPT_SPECS?.[d.id];return `<option value="${esc(d.id)}" ${d.id===activeVac.id?'selected':''}>${esc(sp?.name||d.id)}</option>`}).join('')}</select>`:''}</div>
  <div class="dac-perks"><span>兼任实权：<b>${esc([activeVacResTxt,activeVacStatTxt].filter(Boolean).join(' ｜ '))}</b> ｜ ${esc(activeVacSpec.perkLabel)}</span></div>
  <div class="dac-controls">
   <label class="dac-opt"><input type="radio" name="dacMode" value="self" checked><span><b>本人兼任</b><small>获全部四维/资源加成 · 紧张度 +5 · 非盟友 −5</small></span></label>
   <label class="dac-opt"><input type="radio" name="dacMode" value="ally" ${activeAllies.length?'':'disabled'}><span><b>任命同僚</b><select id="dacNominee" ${activeAllies.length?'':'disabled'}>${activeAllies.map(n=>`<option value="${esc(n)}">${esc(n)}${g.pacts?.[n]?'（盟友）':''}</option>`).join('')}</select><small>对方态度 +20 · 相关检定 +1${activeVacAllyResTxt?' · '+esc(activeVacAllyResTxt):''}</small></span></label>
  </div>
  <div class="dac-foot"><button type="button" id="dacShelve">暂时搁置（0 AP）</button><button type="button" class="red" id="dacSubmit" ${(h.政治资源?.AP?.当前||0)<=0?'disabled':''}>提交主席团表决（1 AP）→</button></div>
 </div>`:''
 const storyArt=!past?detectStoryArtifact(v,g):null
 const storyArtStrip=storyArt?`<div class="story-artifact-strip"><div><span class="sa-tag">3D 现场实物</span><b>${esc(storyArt.label)}</b><small>${esc(storyArt.hint)}</small></div><button type="button" id="openStoryArtBtn">3D 拆封与互动 →</button></div>`:''
 const topCall=!past&&!g.end&&unreadCalls.length?unreadCalls[0]:null
 const topWhisper=!past&&!g.end&&!topCall&&whispers.length?whispers[0]:null
 const whisperStrip=(()=>{
  const contact=topCall||topWhisper
  if(!contact)return ''
  const message=String(topCall?topCall.preview||'收到加密通话请求。':topWhisper.text||'')
  const label=topCall?'红机来电':topWhisper.tag||'密信'
  const sender=topCall?[topCall.who,topCall.tag,topCall.via].filter(Boolean).join(' · '):topWhisper.short
  const body=message.length>64
   ?`<details class="brief-full"><summary><span>${esc(message.slice(0,50))}…</span><em>全文</em></summary><p>${esc(message)}</p></details>`
   :`<p>${esc(message)}</p>`
  return `<div class="order-row">
   <span class="order-label">${esc(label)}</span>
   <div class="order-text"><b>${esc(sender)}</b>${body}</div>
   <button type="button" id="openWhisperBtn" data-who="${esc(contact.who)}">${topCall?'接听 · 0 AP':'查看密信'}</button>
  </div>`
 })()
 const regionAlert=!past&&!g.end?g.mapAlerts?.[0]:null
 const mapAlertStrip=regionAlert?`<div class="order-row">
  <span class="order-label">地方急电</span>
  <div class="order-text"><b>${esc(regionAlert.name)}（${esc(regionAlert.seats)}席） <span class="order-subject">${esc(regionAlert.crisis)}</span></b>
   <p>工人 ${esc(regionAlert.labor)}　铁路 ${esc(regionAlert.rail)}${regionAlert.routeStatus?'　'+esc(regionAlert.routeStatus):''}</p></div>
  <button type="button" id="openMapAlertBtn">查看地图</button>
 </div>`:''
 const lastDiscussText=v?.isDiscuss?String(v.action||'').replace(/^(?:前往[^\s]+\s*·\s*)?自由讨论\s+\S+\s*/,'').trim():''
 const bridgeStrip=!past&&!g.end&&v?.isDiscuss&&!pm&&!hasCrisis?`<div class="order-row order-next">
  <span class="order-label">议事结束</span>
  <div class="order-options">
   <button type="button" id="bridgeVoteBtn">主席团表决</button>
   <button type="button" id="bridgePurgeBtn">隔离审查<small>${g.auth?'已授权':'需授权'}</small></button>
   <button type="button" id="bridgeLobbyBtn">游说或结盟</button>
  </div>
  <small>每项 1 AP</small>
 </div>`:''
 const orderBrief=whisperStrip+mapAlertStrip+bridgeStrip

 // 议场快捷亮证按钮：在库未公开卷宗指向当前在任委员时直接亮出快捷徽章
 const curLoc=w.地点||'联邦大厦'
 const readyDossiers=!past&&!g.end?Object.entries(h.机密档案库||{}).filter(([,f])=>f&&!f.已使用&&!f.已销毁&&s.主席团成员[f.目标]?.状态==='在任').sort((a,b)=>((g.seats?.[b[1].目标]?.location===curLoc?1:0)-(g.seats?.[a[1].目标]?.location===curLoc?1:0))||((b[1].已核验?1:0)-(a[1].已核验?1:0))).slice(0,2):[]
 const dossierBar=readyDossiers.length?`<div class="dossier-quick-bar"><span>${ico('dossier')}在库可用卷宗：</span>${readyDossiers.map(([k,f])=>`<button type="button" class="dq-btn" data-file="${esc(k)}" data-verified="${f.已核验?'1':'0'}" title="${esc(f.摘要||'')}"><b>亮证《${esc(k.slice(0,16))}》</b><small>${esc(f.目标.split('·').at(-1))} · ${f.已核验?'已核验可公开':'待核验'}</small></button>`).join('')}</div>`:''
 const coup=g.endgameCoup?.active?g.endgameCoup:null
 const canPlenum=!!(g.auth&&w.天数>=5&&!g.ratified)
 const defaultKind=pm?'表决政敌议案':hasCrisis?'应对危机':coup?'军推':'自由讨论'
 const pmSponsorObj=pm?data.people.find(p=>p.姓名===pm.sponsor):null
 const pmIsCrisis=!!pm?.isCrisis
 const pmBox=pm?`<div id="pmBallotHost"></div>`:''
 const coupLeaderObj=coup?data.people.find(p=>p.姓名===coup.leader):null
 const coupCaptured=coup?(g.wargameNodes||[]).filter(n=>n.owner==='进攻部队'||n.owner==='白鹰乔装行动队').length:0
 const coupBox=coup?`<div class="rival-motion-box" style="border-color:rgba(232,76,61,.85);background:rgba(180,32,24,.18)">${coupLeaderObj?img(coupLeaderObj.id):''}<div><b>${ico('alert')}终局午夜反扑 · ${esc(coup.leader)} 发动武装政变！（剩余 ${esc(coup.roundsLeft)} 轮）</b><p>全会虽已追认你的任命，但未获清算的 ${esc(coup.leader)} 悍然宣布「国家紧急状态」封锁首都！你必须平定反扑才能真正坐稳最高主席之位。</p><small>平叛条件（任选其一）：掌控首都军推节点 <b>${coupCaptured}/3</b> ｜ 连续成功反制行动 <b>${esc(coup.counterScore||0)}/2</b>（军推/隔离审查/应对危机/1v1 技能/调查） ｜ 直接隔离抓捕或击溃主谋</small></div></div>`:''
 const crisisBox=hasCrisis?`<div class="crisis-alert-box"><b>${ico('alert')}突发危机 · 需先进行反应检定（0 AP）</b><p>${esc(s.待处理事件)}</p><small>已自动切至「应对危机」：成功则化解危机并保住剩余 AP，失败才会承受合法性或时间代价。</small></div>`:''
 const specialBtns=(coup?`<button type="button" class="qa-pill special-crisis" data-kind="军推"><b>${ico('compass')}首都军推平叛</b><small>夺控 3 节点即胜</small></button><button type="button" class="qa-pill special-crisis" data-kind="隔离审查"><b>${ico('lock')}抓捕政变首脑</b><small>直取主谋破局</small></button>`:'')+(pm?`<button type="button" class="qa-pill ${pmIsCrisis?'special-crisis':pm.isAlly?'special-plenum':'special-crisis'}" data-kind="表决政敌议案"><b>${pmIsCrisis?ico('alert')+'表决紧急提案':pm.isAlly?ico('relations')+'表决同盟议案':ico('vote')+'表决政敌议案'}</b><small>0 AP · ${pmIsCrisis?'即时唱票':pm.isAlly?'联名唱票':'即时唱票'}</small></button>`:'')+(hasCrisis?`<button type="button" class="qa-pill special-crisis" data-kind="应对危机"><b>${ico('alert')}应对危机</b><small>0 AP · 反应检定</small></button>`:'')+(canPlenum?`<button type="button" class="qa-pill special-plenum" data-kind="全会表决"><b>${ico('council')}召开全会表决</b><small>${w.天数<7?'提前紧急全会':'最终接班决战'}</small></button>`:'')
 const renderEndingCard=()=>{
  const ed=g.ending
  if(!ed)return `<section class="box"><div class="between"><h2>${esc(g.end)}</h2>${g.canUndo?'<button type="button" class="red" onclick="undoTurn()">↶ 回退上一轮重选</button>':''}</div></section>`
  const tierColor=ed.tier==='S'?'#f3c969':ed.tier==='A'?'#6ed19c':ed.tier==='B'?'#e09d52':'#e8655a'
  const tagsHtml=(ed.legacyTags||[]).map(t=>`<span style="display:inline-block;padding:3px 9px;border:1px solid rgba(255,255,255,.16);border-radius:999px;font-size:12px;margin:0 6px 6px 0;background:rgba(255,255,255,.04)">${esc(t)}</span>`).join('')
  const epiHtml=(ed.epilogues||[]).map(ep=>{
   const pObj=data.people.find(a=>a.姓名===ep.name)||{id:'gregory'}
   const portraitHtml=window.FedMeta?FedMeta.renderExprPortrait(pObj.id,ep.exprMood,ep.name):img(pObj.id)
   return `<div style="display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid rgba(255,255,255,.08);border-radius:6px;background:rgba(0,0,0,.22)">${portraitHtml}<div style="flex:1;min-width:0"><div class="between"><b>${esc(ep.name)}</b><span style="font-size:12px;padding:1px 7px;border-radius:4px;background:rgba(255,255,255,.08);color:${tierColor}">${esc(ep.fate)}</span></div><p style="margin:5px 0 0;font-size:13px;line-height:1.55;opacity:.88">${esc(ep.detail)}</p></div></div>`
  }).join('')
  const decadeBlock=window.FedMeta?FedMeta.renderDecadeEpilogueBlock(g,ed,tierColor):''
  return `<section class="box" style="border-color:${tierColor}">
   <div class="between" style="align-items:flex-start;gap:12px">
    <div>
     <div style="font-size:12px;letter-spacing:.08em;color:${tierColor};font-weight:700;margin-bottom:4px">★ ${esc(ed.badge||'终局档案')}</div>
     <h2 style="margin:0 0 6px">${esc(ed.title)}</h2>
     ${ed.subtitle?`<div style="font-size:13px;opacity:.78;margin-bottom:10px">${esc(ed.subtitle)}</div>`:''}
    </div>
    <div style="display:flex;gap:8px;flex-shrink:0">${g.canUndo?'<button type="button" class="red" onclick="undoTurn()">↶ 回退上一轮重选</button>':''}<button type="button" onclick="home(true)">开启新局</button></div>
   </div>
   <p style="margin:0 0 12px;line-height:1.75">${esc(ed.summary)}</p>
   ${tagsHtml?`<div style="margin-bottom:14px">${tagsHtml}</div>`:''}
   ${epiHtml?`<div style="border-top:1px solid rgba(255,255,255,.1);padding-top:12px"><div class="meta" style="margin-bottom:8px">联邦历史档案 · 主席团六席 1975–1985 最终去向</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${epiHtml}</div></div>`:''}
   ${careerPanel()}${decadeBlock}
   <div id="epilogueStudioHost"></div>
  </section>`
 }
 const apCurHud=Math.max(0,Math.min(6,Number(h.政治资源?.AP?.当前)||0))
 const prHud=h.政治资源||{}
 const mobileHud=`<div class="mobile-hud">
  <div class="mh-left">
   <span class="mh-day">D${esc(w.天数)}</span>
   <span class="mh-ap" title="剩余行动点">${'◆'.repeat(apCurHud)}${'◇'.repeat(Math.max(0,3-apCurHud))}</span>
   <span class="mh-stat" title="合法性">${ico('seal')}${esc(prHud.合法性)}</span>
   <span class="mh-stat" title="政治资本">${ico('council')}${esc(prHud.政治资本)}</span>
   <span class="mh-stat" title="军警控制">${ico('compass')}${esc(prHud.军警控制)}</span>
   <span class="mh-stat" title="秘密资金">${ico('dossier')}${esc(prHud.秘密资金)}</span>
   <span class="mh-stat ${w.局势紧张度>=65?'warn':''}" title="局势紧张度">${ico('alert')}${esc(w.局势紧张度)}</span>
  </div>
  <button type="button" class="mh-drawer-btn" onclick="toggleMobileStatusDrawer(true)">局势抽屉 ▾</button>
 </div>`
 const renderOptBtn=(o,k)=>{
  const raw=String(o||'').trim()
  const tagM=raw.match(/[（(]([^（）()]{1,22}(?:AP|ap)[^（）()]*)[）)]\s*$/)
  const defaultZero=/^(继续追问|试探|询问|和.+谈|与.+讨论)/.test(raw)
  const tagTxt=tagM?tagM[1].trim():(defaultZero?'0 AP':'1 AP')
  const bodyTxt=tagM?raw.slice(0,tagM.index).trim():raw
  const isZero=/0\s*AP/i.test(tagTxt)
  return `<button type="button" class="opt opt-card" data-k="${k}"><span class="opt-num">0${k+1}</span><span class="opt-body">${esc(bodyTxt)}</span><span class="opt-ap ${isZero?'free':''}">${esc(tagTxt)}</span></button>`
 }
 const modeSwitchHtml=`<span class="ui-mode-switch" role="group" aria-label="界面密度切换"><button type="button" class="${isFocus?'active':''}" onclick="setUiMode('focus')" title="纵向渐进聚焦布局：更少干扰，随文点击认人">聚焦模式</button><button type="button" class="${!isFocus?'active':''}" onclick="setUiMode('dense')" title="参谋全量控制台：同屏显示全部工具栏、侧栏与30项指令">参谋全量</button></span>`
 const focusHudBar=isFocus&&!past?`<div class="focus-hud-bar">
  <div class="fh-left">
   <span class="fh-day">第 ${esc(w.天数)} 天 · ${esc(w.时刻)}</span>
   <span class="fh-cd">${w.治丧倒计时小时!=null?'距全会 '+esc(w.治丧倒计时小时)+'h':'风暴前夜'}</span>
   <span class="fh-ap">行动点 ${'◆'.repeat(apCurHud)}${'◇'.repeat(Math.max(0,3-apCurHud))} (${apCurHud}/${h.政治资源.AP.上限||3})</span>
   <span class="fh-res">合法 ${esc(prHud.合法性)} · 资本 ${esc(prHud.政治资本)} · 军警 ${esc(prHud.军警控制)} · 资金 ${esc(prHud.秘密资金)}</span>
  </div>
  <button type="button" class="fh-overview-btn" onclick="openFocusOverview()">查看七席与局势全局 ▾</button>
 </div>`:''
 const focusStepHtml=()=>{
  if(!isFocus||past||g.end||pm||hasCrisis||coup)return ''
  const stepAct=window._focusStepAction
  if(stepAct){
   const tab=stepAct.mode==='npc'?'npc':(window._focusStepTab||'seats')
   const seatCards=Object.entries(s.主席团成员||{}).filter(([,a])=>a?.状态==='在任').map(([n,a])=>{
    const pd=SEAT_PLAIN_POWER[n]||{},ri=seatRoleInfo(n),seat=g.seats?.[n]
    const att=Number(a.对玩家态度??0),pid=data.people.find(x=>x.姓名===n)?.id||'gregory'
    return `<button type="button" class="fs-target-card" data-fs-kind="${esc(stepAct.kind)}" data-fs-who="${esc(n)}">
     <div class="fs-tc-head"><img src="img/${esc(pid)}.png" alt="" onerror="this.style.display='none'"><div><b>${esc(n.split('·').at(-1))}</b><small>${esc(ri.deptShort||pd.shortRole||'')}</small></div><span class="ec-att ${att>=15?'good':att<=-15?'bad':'mid'}">${att>0?'+':''}${att}</span></div>
     <div class="fs-tc-loc">${esc(seat?.location||'联邦大厦')} · ${esc(seat?.publicStance||a.状态)}</div>
     <p>${esc(pd.plain||'')}</p>
    </button>`
   }).join('')
   const npcCards=(data.npc||[]).map(n=>{
    const sp=g.pawnSpecs?.[n.name]||window.FedCouncil?.PAWN_SPECS?.[n.name]||{}
    const rec=!!g.recruitedPawns?.[n.name]
    return `<button type="button" class="fs-target-card ${rec?'is-rec':''}" data-fs-kind="接触配角" data-fs-other="${esc(n.name)}">
     <div class="fs-tc-head"><img src="img/${esc(n.id)}.png" alt="" onerror="this.style.display='none'"><div><b>${esc(n.name)}</b><small>${esc(sp.role||n.role||'中枢配角')}</small></div><span class="ec-att ${rec?'good':'mid'}">${rec?'已收编':'未接触'}</span></div>
     <p>${esc(sp.instant||sp.passive||n.role||'')}</p>
    </button>`
   }).join('')
   return `<div class="focus-step-panel">
    <div class="between fs-step-head">
     <div><span class="fs-step-kicker">第二步 · 选择你要针对谁执行</span><b>${esc(stepAct.title)}</b></div>
     <button type="button" id="fsCancelStep">← 返回重选行动</button>
    </div>
    ${stepAct.allowNpc?`<div class="fs-step-tabs"><button type="button" class="${tab==='seats'?'active':''}" data-fs-tab="seats">主席团委员（6席）</button><button type="button" class="${tab==='npc'?'active':''}" data-fs-tab="npc">中枢配角 / 副手（${(data.npc||[]).length}人）</button></div>`:''}
    <div class="fs-target-grid">${tab==='npc'?npcCards:seatCards}</div>
   </div>`
  }
  const optCards=(v.options||[]).slice(0,3).map((o,k)=>{
   const raw=String(o||'').trim()
   const tagM=raw.match(/[（(]([^（）()]{1,22}(?:AP|ap)[^（）()]*)[）)]\s*$/)
   const defaultZero=/^(继续追问|试探|询问|和.+谈|与.+讨论)/.test(raw)
   const tagTxt=tagM?tagM[1].trim():(defaultZero?'0 AP':'1 AP')
   const bodyTxt=tagM?raw.slice(0,tagM.index).trim():raw
   const isZero=/0\s*AP/i.test(tagTxt)
   return `<button type="button" class="fs-card opt" data-k="${k}">
    <div class="between"><span class="fs-badge">剧情推荐 0${k+1}</span><span class="opt-ap ${isZero?'free':''}">${esc(tagTxt)}</span></div>
    <b>${esc(bodyTxt)}</b>
    <small>点击填入下方并可立即执行</small>
   </button>`
  }).join('')
  const quickStepCards=`
   <button type="button" class="fs-card fs-step-trigger" data-step="talk">
    <div class="between"><span class="fs-badge free">零成本试探 · 0 AP</span><span class="opt-ap free">不耗 AP</span></div>
    <b>找一位委员当面谈或专线摸底</b>
    <small>先了解对方诉求与态度 · 下一步选择具体对象 →</small>
   </button>
   <button type="button" class="fs-card fs-step-trigger" data-step="probe">
    <div class="between"><span class="fs-badge">查底细 / 招揽棋子 · 1 AP</span><span class="opt-ap">1 AP</span></div>
    <b>调查一位政敌，或联络收编中枢配角 / 副手</b>
    <small>收集黑料把柄，或收编总参/保卫/报社等实权副手 · 下一步选人 →</small>
   </button>`
  return `<div class="focus-step-deck"><div class="between fs-deck-head"><h3>接下来你打算怎么做？</h3><small>点选下方卡片，或直接写一句自己的命令</small></div><div class="fs-card-list">${optCards}${quickStepCards}</div></div>`
 }
 $('main').innerHTML=`${mobileHud}<div class="between rail"><div class="meta">档案 0${slot}　/　${esc(w.当前阶段)}　/　${past?'回看第 '+i+' 轮':'第 '+esc(g.turn)+' 轮'}</div><div class="rail-btns">${modeSwitchHtml} ${window.ActionFX?.settings()||''} <button onclick="play()">最新 · 第${esc(g.turn)}轮</button> ${undoBtn} ${privBtn} ${dirBtn} ${past||g.end?'':'<button class="red" onclick="document.getElementById(\'choice\').scrollIntoView({behavior:\'smooth\'})">下达指令 ↓</button>'}</div></div>${focusHudBar}${renderRoleOnboardingCard()}${past||isFocus?'':`<div class="cabStrip"><button onclick="cabinet()">${ico('council')} ${esc(g.office.title)} · 权力架构</button><small>${esc(g.office.scenario)}　/　${esc(g.office.goal)}　${g.office.tests.filter(Boolean).length}/2</small>${g.end?'':'<button onclick="showAffairs()">政务待办　'+affairs().length+'</button>'}</div>`+guideBanner()}${isFocus?'':politicalTools()}<div class="two"><div>${report(v,past?null:g.wargameNodes)}${auditPanel(v)}${!past&&!g.turn&&!v.opening&&g.career?.scenario?'<div class="cabAudit">'+esc(FedCouncil.scenarios[g.career.scenario][1])+'</div>':''}
 ${past?'<button onclick="play()">返回最新进度</button>':g.end?renderEndingCard():`<section id="choice" class="box"><div class="between"><h2 class="inline-title">拟定${esc(deptLabel(h))}指令 ${helpBtn('turn_flow')}</h2><span class="ap-pill-badge">剩余 ${h.政治资源.AP.当前} / ${h.政治资源.AP.上限||3} AP</span></div>${g.blockedRoute?`<div class="route-mode">通行受阻 · ${esc(g.blockedRoute)}${field('会议安排',sel('attendance',[['远程','红机远程参会'],['委托','委托所选盟友代读（仅发言）'],['延期','申请延期 · 休整'],['缺席','缺席 · 休整并扣 2 政治资本']]))}<small>仅影响议场发言、主席团表决和全会表决。请先签批公文；如选择等待，可休整 6 小时，或在卷宗中协调通行。</small></div>`:''}${pdStrip}${vacBox}${storyArtStrip}${coupBox}${pmBox}${crisisBox}${focusStepHtml()}${isFocus?'':(orderBrief?`<details class="cabBrief"><summary>政务简报 · 展开处理</summary><div class="order-brief">${orderBrief}</div></details>`:'')}${!isFocus&&v.options.length?`<details class="cabBrief" ${g.turn<2?'open':''}><summary>建议指令 · ${v.options.length} 项</summary><div class="opt-list">${v.options.map(renderOptBtn).join('')}</div></details>`:''}<div class="text-wrap"><textarea id="text" rows="2" maxlength="1500" placeholder="${isFocus?'或直接写一句自己的命令（如：私下找兰伯特谈粮食贷款 / 公开霍恩的越权调令）…':'点选上方建议选项，或直接手写指令…'}"></textarea><div class="text-counter" id="textCounter">0 / 1500 字</div></div><div class="between focus-send-row"><small>${data.config.mode==='demo'?'离线演示':'实时推演'} · 自动存档</small><button class="red" id="send">发起讨论（0 AP）→</button></div><details id="proToolsFold" class="pro-tools-fold" ${!isFocus||pm||hasCrisis||coup?'open':''}><summary>${isFocus?'展开高级参谋指令与参数选项（含全部 30 项专业手段）▾':'专业指令与细项参数面板'}</summary><div class="pro-tools-body"><div class="core-grid icon-core-grid">${specialBtns}${CORE_QUICK_ACTIONS.map(([k,label,sub,tip,icon])=>`<button type="button" class="qa-pill icon-qa-pill" data-kind="${esc(k)}" title="${esc(tip)}">${HELP_TOPICS['action_'+k]?helpBtn('action_'+k,'qa-q'):''}<span class="qa-ico">${ico(icon)}</span><span class="qa-txt"><b>${esc(label)}</b><small>${esc(sub)}</small></span></button>`).join('')}</div>${dossierBar}<div class="cabKinds">${['政治','情报','军事','外事','内务'].map((n,i)=>`<button type="button" data-group="${i}" aria-expanded="false">${n}</button>`).join('')}</div><div id="cabChoices" hidden></div><div class="row" id="args"></div><details id="advActions" class="adv-drawer"><summary>更多指令</summary><div class="adv-inner">${field('全部 30 项专业指令（已分组）',renderKindSelect(defaultKind))}</div></details><div id="actionPreview"></div></div></details></section>`}</div>${status()}</div>
 <div id="statusBackdrop" class="status-backdrop" hidden onclick="toggleMobileStatusDrawer(false)"></div>
 ${past||g.end?'':`<div class="mobile-dock icon-dock"><button onclick="meeting()">${ico('council')}<span>会议</span></button><button onclick="$('#map').click()">${ico('map')}<span>地图</span></button><button onclick="network()">${ico('relations')}<span>关系</span></button><button onclick="vault()">${ico('dossier')}<span>卷宗</span></button><button class="red" onclick="toggleMobileStatusDrawer(true)">${ico('eye')}<span>局势</span></button></div>`}`
 window.toggleMobileStatusDrawer=(open)=>{
  const aside=$('#statusAside'),bd=$('#statusBackdrop')
  if(!aside)return
  const next=typeof open==='boolean'?open:!aside.classList.contains('drawer-open')
  aside.classList.toggle('drawer-open',next)
  if(bd)bd.hidden=!next
  document.body.classList.toggle('drawer-lock',next)
 }
 document.querySelectorAll('header nav button').forEach(btn=>btn.addEventListener('click',()=>document.querySelector('header nav')?.classList.remove('open')))
 function switchGuide(){
  const old=$('#restoreGuide')||$('#guideBanner')
  if(!old)return
  try{localStorage.setItem('fed197x_guide_hide',old.id==='restoreGuide'?'0':'1')}catch{}
  old.outerHTML=guideBanner()
  bindGuide()
 }
 function bindGuide(){
  const button=$('#restoreGuide')||$('#hideGuide')
  if(button)button.onclick=switchGuide
 }
 bindGuide()
 if($('#openDispatchBtn'))$('#openDispatchBtn').onclick=()=>openDispatchModal()
 if($('#dacDeptSel'))$('#dacDeptSel').onchange=()=>{window._focusDeptId=$('#dacDeptSel').value;play()}
 if($('#dacShelve')&&activeVac)$('#dacShelve').onclick=()=>{window._shelvedDepts.add(activeVac.id);play()}
 if($('#dacSubmit')&&activeVac)$('#dacSubmit').onclick=()=>task(async()=>{
  const mode=document.querySelector('input[name="dacMode"]:checked')?.value||'self'
  const nominee=$('#dacNominee')?.value||''
  $('#notice').textContent='正在向主席团提交人事任命案并唱票表决…'
  const prevDay=g.sd?.世界状态?.天数
  g=await api('turn',{id:g.id,turn:g.turn,kind:'人事任命',deptId:activeVac.id,assignMode:mode,nominee,who:Object.keys(s.主席团成员)[0],bloc:data.blocs[0],text:''})
  play()
  const latest=g.log.at(-1)
  if(latest?.deltas)showDeltaToasts(latest.deltas)
  flashTransition(mode==='self'?'人事兼任案已表决':'同僚任命案已表决','主席团已完成唱票并更新部门权力卡','gold')
 })
 if($('#openStoryArtBtn')&&storyArt)$('#openStoryArtBtn').onclick=()=>openDeskProp(storyArt.id,storyArt.context)
 syncDeskWingsUI()
 if($('#openWhisperBtn'))$('#openWhisperBtn').onclick=()=>openPrivateChat($('#openWhisperBtn').dataset.who)
 if($('#openMapAlertBtn'))$('#openMapAlertBtn').onclick=()=>$('#map')?.click()
 if($('#bridgeVoteBtn'))$('#bridgeVoteBtn').onclick=()=>{
  delegate('主席团表决')
  if($('#text')&&lastDiscussText&&!$('#text').value.trim()){$('#text').value='依据方才议事共识，提请主席团正式决议：'+lastDiscussText;$('#text').dispatchEvent(new Event('input'))}
  $('#text')?.focus()
 }
 if($('#bridgePurgeBtn'))$('#bridgePurgeBtn').onclick=()=>{
  const hitTarget=Object.keys(s.主席团成员).find(n=>s.主席团成员[n].状态==='在任'&&(lastDiscussText.includes(n.split('·').at(-1))||g.restraints?.[n]?.suspended))||Object.keys(s.主席团成员).find(n=>s.主席团成员[n].状态==='在任'&&s.主席团成员[n].对玩家态度<0)
  delegate('隔离审查',hitTarget?{who:hitTarget}:{})
  if($('#text')&&lastDiscussText&&!$('#text').value.trim()){$('#text').value=lastDiscussText;$('#text').dispatchEvent(new Event('input'))}
  $('#text')?.focus()
 }
 if($('#bridgeLobbyBtn'))$('#bridgeLobbyBtn').onclick=()=>{
  const hitWho=Object.keys(s.主席团成员).find(n=>s.主席团成员[n].状态==='在任'&&lastDiscussText.includes(n.split('·').at(-1)))
  delegate('游说委员',hitWho?{who:hitWho}:{})
  $('#text')?.focus()
 }
 document.querySelectorAll('.dq-btn').forEach(btn=>btn.onclick=()=>{
  const file=btn.dataset.file,verified=btn.dataset.verified==='1'
  delegate(verified?'公开卷宗':'核验卷宗',{file})
  flashTransition(verified?'已装载在库实证':'建议先核验防伪造','已选中《'+file+'》'+(verified?'，可直接当众亮证公开':'，也可在下拉菜单切换为直接公开'),'gold')
 })
 if($('#text')&&$('#textCounter')){
  const syncCount=()=>{const len=$('#text').value.length;$('#textCounter').textContent=len+' / 1500 字';$('#textCounter').classList.toggle('near',len>=1200)}
  $('#text').addEventListener('input',syncCount)
  syncCount()
 }
 if(!past&&!g.end&&pd){
  const dKey=g.id+'::'+pd.id+'::'+pd.turn
  let alreadySeen=false
  try{alreadySeen=localStorage.getItem('fed197x_seen_dispatch_'+dKey)==='1'}catch{}
  if(!alreadySeen&&lastShownDispatchKey!==dKey&&!$('dialog').open){
   lastShownDispatchKey=dKey
   try{localStorage.setItem('fed197x_seen_dispatch_'+dKey,'1')}catch{}
   setTimeout(()=>{if(g?.pendingDispatch?.id===pd.id&&!$('dialog').open)openDispatchModal()},260)
  }
 }
 if(directorOpen)renderDirectorDrawer()
 if(privateChatOpen)renderPrivateChatDrawer()
 if(!past&&g.end)renderEpilogueStudio()
 if(window.FedTTS){FedTTS.stop();FedTTS.bindPageDialogues(!past)}
 syncSceneBgm()
 window.scrollTo(0,0);if(!$('#kind'))return
 function syncQuickPills(){
  const cur=val('kind'),isDis=cur==='自由讨论',isCri=cur==='应对危机',isRm=cur==='表决政敌议案',isFund=cur==='雇佣暗桩'||cur==='销毁密电'
  const pillMatch=cur==='缔结同盟'?'游说委员':cur
  document.querySelectorAll('.qa-pill').forEach(b=>b.classList.toggle('active',b.dataset.kind===pillMatch))
  if(!CORE_KIND_SET.has(cur)&&$('#advActions'))$('#advActions').open=true
  const ap=h.政治资源.AP.当前
  const sendBtn=$('#send')
  if(sendBtn){
   if(isRm)sendBtn.innerHTML=g.pendingMotion?.isCrisis?ico('alert')+'立刻表决紧急提案（0 AP）→':g.pendingMotion?.isAlly?ico('relations')+'立刻表决同盟议案（0 AP）→':ico('vote')+'立刻表决政敌议案（0 AP）→'
   else if(isCri)sendBtn.innerHTML=ico('alert')+'应对危机（0 AP 反应检定）→'
   else if(isFund)sendBtn.textContent='执行'+cur+'（0 AP）→'
   else if(isDis){
    const pl=val('place')
    sendBtn.textContent=pl&&pl!==w.地点?'动身前往'+pl+'并议事（0 AP）→':'发起现场议事（0 AP）→'
   }
   else if(cur==='休整'||ap===1)sendBtn.innerHTML=ico('watch')+'执行'+esc(cur)+'（将推进 +6h）→'
   else sendBtn.textContent='执行'+cur+'（1 AP）→'
  }
 }
 function args(){
 const k=val('kind'),arg=(a,b,c)=>field(a,sel(b,c))
 $('#text').placeholder=k==='表决政敌议案'?'补充你在红木长桌上的当场表态或反驳发言（可选，0 AP 即时唱票）。':k==='应对危机'?'描述你如何反驳、周旋或亮出底牌化解危机（可选，0 AP 反应检定）。':k==='雇佣暗桩'?'可选：交代外围暗桩重点渗透方向（0 AP · 消耗 10 秘密资金，军警控制 +7，每日限 1 次）。':k==='销毁密电'?'可选：交代销毁拿骚/灰楼跨境密电的细节（0 AP · 消耗 12 秘密资金，通敌留痕 −20）。':k==='主席团表决'?'留空=表决「推举治丧主席」；输入文字=自拟主席团决议（如限制部门、写入修正案、立案审查、推举代理主席）。':k==='自由讨论'?'输入想议论或质询的话，或选右侧地点直接动身前往（0 AP，不推进时间）。':k==='自由行动'?'输入任何奇谋（1 AP · 支持离间/调虎离山/窃听/雇暗桩与销毁密电/红匣子线索/渗透首都节点/抢险地方/回血调息等）。':k==='游说委员'||k==='缔结同盟'?'输入你想向对方提出的条件或承诺（若勾选「同时提议结盟」，将写入正式盟约条款）。':'补充本轮行动的具体话术或要求（可选）。'
 const unusedFiles=Object.keys(h.机密档案库).filter(x=>!h.机密档案库[x].已使用&&!h.机密档案库[x].已销毁)
 const placeOpts=[['','保持原地（当前：'+(w.地点||'中央书记处')+'）'],...(g.blockedRoute?[]:SCENE_PLACE_LIST).map(p=>[p,p+(p===w.地点?'（当前）':'')])]
 const discussWhoOpts=[['全体在场','全体在场委员（仅与同处「'+(w.地点||'当前地点')+'」者面对面议事）'],...Object.keys(s.主席团成员).map(n=>{const loc=g.seats?.[n]?.location||'联邦大厦';const same=loc===(w.地点||'一号官邸');return [n,n+'（'+(same?'同场 · '+loc:loc+' · 红机专线')+'）']})]
 const curWho=val('who')||Object.keys(s.主席团成员)[0]
 const allyToggle=(k==='游说委员'||k==='缔结同盟')?`<label class="inline-check"><input type="checkbox" id="allySwitch" ${k==='缔结同盟'?'checked':''}> 同时正式提议结盟（耗 8~10 政资）</label>`:''
 const lobbyOpts=[['','不额外拉票（省钱）'],...Object.keys(s.主席团成员).filter(n=>s.主席团成员[n].状态==='在任'&&n!==g.pendingMotion?.sponsor).map(n=>[n,'紧急拉拢 '+n.split('·').at(-1)])]
 const curLobbyPay=val('lobbyPayMode')||((h.政治资源?.政治资本??0)<5&&(h.政治资源?.秘密资金??0)>=8?'funds':'capital')
 const lobbyPayOpts=[['capital','政治资本 (耗 5 政资)'],['funds','秘密资金 · 白票疏通 (耗 8 秘资)']]
 const curPayMode=val('payMode')||(k==='地方稳控'&&((h.政治资源?.政治资本??0)<5&&(h.政治资源?.秘密资金??0)>=8)?'funds':k==='地方稳控'?'capital':'')
 const localPayOpts=[['capital','政治资本拨款（耗 5 政资）'],['funds','秘密资金直拨（耗 8 秘资 · 检定 +2）']]
 const laborPayOpts=[['','常规外交安抚（工潮 −15）'],['funds','秘密外汇补贴工会（耗 8 秘资 · 工潮 −25 / 紧张度 −3）']]
 const canBribeFunds=(h.政治资源?.秘密资金??0)>=8
 const curBribe=!!$('#bribeSwitch')?.checked&&canBribeFunds
 const selNpcForBribe=val('other')||data.npc?.[0]?.name||''
 const isGreedyNpc=Array.isArray(g.greedyPawns)&&g.greedyPawns.includes(selNpcForBribe)
 const bribeToggle=k==='接触配角'?`<label class="inline-check" title="${canBribeFunds?'消耗 8 秘密资金打点特供礼单或外汇账户':'当前秘密资金不足 8 点'}"><input type="checkbox" id="bribeSwitch" ${curBribe?'checked':''} ${canBribeFunds?'':'disabled'}> 附特供礼单/外汇（−8 秘资，检定 +${isGreedyNpc?6:4}）</label>`:''
 const voteOpts=g.pendingMotion?.isCrisis
  ?[['赞成','赞成（支持通过该紧急提案）'],['反对','反对（否决该紧急提案）'],['弃权','弃权（暂且观望）']]
  :g.pendingMotion?.isAlly
  ?[['赞成','赞成（附议通过同盟联名提案）'],['弃权','弃权（暂且观望）'],['反对','反对（否决同盟提案，会降对方态度）']]
  :[['反对','反对（力阻对方提案通过）'],['赞成','赞成（顺水推舟换妥协）'],['弃权','弃权（观望避锋芒）']]
 const defaultSessionMode=k==='全会表决'?'summon':'remote'
 const curSessionMode=(['主席团表决','议场发言','全会表决'].includes(k)?val('sessionMode'):'')||defaultSessionMode
 const sessionModeOpts=k==='全会表决'
  ?[['summon','联邦大厦大会堂正式全会（在京赴会）'],['remote','加密红机专线远程全会（各守驻地不移动）']]
  :[['remote','红机专线连线（原地议事，不瞬移调人）'],['summon','正式召集赴会（在京无异议委员到场）']]
 const privShortcut=k==='自由讨论'?`<div class="field"><label>1v1 加密私聊 / 约同盟提案</label><button type="button" id="openPrivShortcut" style="width:100%">${ico('phone')}打开红机私聊小窗（独立记忆）</button></div>`:''
 $('#args').innerHTML=
  (k==='表决政敌议案'?arg('我方表态','voteChoice',voteOpts)+arg('会前紧急拉票','lobbyTarget',lobbyOpts)+arg('拉票支付方式','lobbyPayMode',lobbyPayOpts,curLobbyPay):'')+
  (k==='应对危机'?arg('应对属性（反应检定）','stat',CRISIS_STATS):k==='自由行动'?arg('主检定属性','stat',FREE_ACTION_STATS):'')+
  (k==='自由讨论'?arg('议事范围','who',discussWhoOpts):['议场发言','起草修正案','缔结同盟','交易卷宗','技能','先攻','调查政敌','隔离审查','游说委员','自由行动'].includes(k)?arg('对象','who',Object.keys(s.主席团成员),curWho):'')+
  (['主席团表决','议场发言','全会表决'].includes(k)?arg('参会方式','sessionMode',sessionModeOpts,curSessionMode):'')+
  allyToggle+
  (k==='自由讨论'?arg('前往地点（0 AP 移动）','place',placeOpts)+privShortcut:'')+
  (['拉拢票仓'].includes(k)?arg('票仓','bloc',data.blocs):'')+
  (k==='接触配角'?arg(`配角（${data.npc.length} 枚实权棋子）`,'other',data.npc.map(a=>[a.name,(g.recruitedPawns?.[a.name]?'✓[已收编] ':'')+(a.name)+'（'+(g.pawnSpecs?.[a.name]?.role||a.role)+'）']))+bribeToggle:
   k==='技能'?actionSkillDeck(h):
   ['争取地方','地方稳控'].includes(k)?arg('代表团','region',g.provinces.map(p=>p.name))+(k==='地方稳控'?arg('稳控经费','payMode',localPayOpts,curPayMode):''):
   k==='安抚工潮'?arg('安抚方式','payMode',laborPayOpts,curPayMode):
   ['交易卷宗','公开卷宗','核验卷宗','销毁卷宗'].includes(k)?arg('卷宗','file',unusedFiles.length?unusedFiles:['（无在库卷宗）']):
   k==='军推'?arg('节点','node',['联邦大厦','广播塔','电话总局','灰楼','三号桥'])+arg('方式','method',['强攻','断补','策反']):'')
 if(k==='技能')$('#args').querySelectorAll('[data-tactic]').forEach(btn=>btn.onclick=()=>{
  $('#skill').value=btn.dataset.tactic
  $('#skill').dispatchEvent(new Event('change',{bubbles:true}))
 })
 if($('#lobbyPayMode'))$('#lobbyPayMode').value=curLobbyPay
 if($('#payMode'))$('#payMode').value=curPayMode
 if($('#bribeSwitch'))$('#bribeSwitch').onchange=()=>previewAction()
 if(k==='接触配角'&&$('#other'))$('#other').addEventListener('change',()=>{
  const lbl=$('#bribeSwitch')?.parentElement
  if(lbl){
   const greedy=Array.isArray(g.greedyPawns)&&g.greedyPawns.includes(val('other'))
   lbl.lastChild.textContent=` 附特供礼单/外汇（−8 秘资，检定 +${greedy?6:4}）`
  }
 })
 if($('#who')&&curWho&&k!=='自由讨论'&&[...$('#who').options].some(o=>o.value===curWho))$('#who').value=curWho
 if($('#openPrivShortcut'))$('#openPrivShortcut').onclick=()=>{const wv=val('who');openPrivateChat(wv&&wv!=='全体在场'?wv:'')}
 if($('#allySwitch'))$('#allySwitch').onchange=()=>{$('#kind').value=$('#allySwitch').checked?'缔结同盟':'游说委员';syncQuickPills();previewAction()}
 syncQuickPills()
 }
 function previewAction(){
  $('#args').querySelectorAll('[data-tactic]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.tactic===val('skill'))))
  const spec=buildActionSpec(val('kind'))
  const warnClass=spec.dossier&&(spec.dossier.可能伪造||spec.dossier.伪造确认)?'warn':''
  const assists=window.FedCouncil?.findAssistants?.(g,spec.k,val('who'),$('#text')?.value||'')||[]
  const dBonus=window.FedCouncil?.getDeptCheckBonus?.(g,spec.k,$('#text')?.value||'')||{bonus:0,notes:[]}
  const assistHtml=(assists.length||dBonus.bonus>0)?`<div class="ap-assist">${ico('relations')}${dBonus.bonus>0?`<b>掌控部门特权：</b><span>${esc(dBonus.notes.join('、'))}</span>${assists.length?' ｜ ':''}`:''}${assists.length?`<b>预计协同协助：</b>${assists.map(a=>`<span>${esc(a.name)}（${esc(a.tag)} · 协助成功 +${a.bonus}）</span>`).join('、')}`:''}</div>`:''
  $('#actionPreview').innerHTML=`<div class="ap-compact"><span class="ap-tag">${esc(spec.k)} · ${esc(spec.cost)}</span><span>${esc(spec.ok)}</span>${spec.fail?'<span class="cabFail">未达成 · '+esc(spec.fail)+'</span>':''}${spec.risk||assistHtml?`<details class="${warnClass}" ${warnClass||/越权|反噬|政变/.test(spec.risk)?'open':''}><summary>风险与协助</summary>${esc(spec.risk)}${assistHtml}</details>`:''}</div>`
 }
 function renderBallotSheet(){
  const host=$('#pmBallotHost')
  if(!host||!pm)return
  const defChoice=pm.isCrisis?'赞成':pm.isAlly?'赞成':'反对'
  const curChoice=val('voteChoice')||defChoice
  const curLobby=val('lobbyTarget')||''
  const curLobbyPay=val('lobbyPayMode')||((h.政治资源?.政治资本??0)<5&&(h.政治资源?.秘密资金??0)>=8?'funds':'capital')
  const useFundsLobby=curLobbyPay==='funds'
  const lobbyCostLabel=useFundsLobby?'8 秘资':'5 政资'
  const canAffordLobby=useFundsLobby?(h.政治资源?.秘密资金??0)>=8:(h.政治资源?.政治资本??0)>=5
  const sponsorShort=pm.sponsor.split('·').at(-1)
  const playerObj=data.people.find(p=>p.姓名===h.姓名)||{id:'gregory'}
  const themeCls=pm.isCrisis?'crisis':pm.isAlly?'ally':'rival'
  const badgeText=pm.isCrisis?'紧急提案 · 0 AP 即时唱票':pm.isAlly?'同盟联名提案 · 0 AP 即时唱票':'主席团突发提案 · 0 AP 即时唱票'
  const docketNo='PRES-'+String(w.天数||1).padStart(2,'0')+'-'+String(g.turn||1).padStart(2,'0')

  // 智能拆解条款（把「一、...；二、...」或分号隔开的议案拆为规范公文条款行）
  const rawClauses=String(pm.text||'').split(/[；;]\s*(?=[一二三四五六七八九十\d]+[、.．])|[；;]\s*/).map(x=>x.trim()).filter(Boolean)
  const clausesHtml=rawClauses.length>1
   ?`<ol class="ballot-clauses">${rawClauses.map(c=>`<li>${esc(c.replace(/^[一二三四五六七八九十\d]+[、.．]\s*/,''))}</li>`).join('')}</ol>`
   :`<p class="ballot-body-txt">${esc(pm.text)}</p>`

  // 逐席预测（与 council.js 唱票逻辑对齐，实时响应玩家表态与紧急拉票）
  let estYes=curChoice==='赞成'?1:0,estNo=curChoice==='反对'?1:0,estSwing=curChoice==='弃权'?1:0
  const seatRows=[]
  // 第 1 行：我方表态（带内置快捷切换按钮）
  seatRows.push(`<tr class="bs-row self">
   <td><div class="bs-who">${img(playerObj.id)}<div><b>${esc(h.姓名)}</b><small>${esc(h.职务||'我方席位')} · <b>我方</b></small></div></div></td>
   <td><span class="bs-meta-tag self">本席表决</span><span class="bs-meta-sub">${esc(w.地点||'华盛顿')}</span></td>
   <td><div class="bs-choice-pills">${['赞成','反对','弃权'].map(ch=>`<button type="button" class="bs-pill ${curChoice===ch?'on '+({赞成:'yes',反对:'no',弃权:'abs'}[ch]):''}" data-bs-vote="${ch}">${ch}</button>`).join('')}</div></td>
   <td><span class="bs-note">${curChoice==='赞成'?'我方附议支持，可带动同盟与摇摆席位':curChoice==='反对'?'我方明确反对，力阻该项提案通过':'我方暂且弃权观望，静观其余六席角力'}</span></td>
  </tr>`)

  // 其余 6 席：提案人置顶，其余按在任状态排列
  const otherNames=Object.keys(s.主席团成员).sort((a,b)=>(a===pm.sponsor?-1:b===pm.sponsor?1:0))
  for(const n of otherNames){
   const a=s.主席团成员[n]
   const pObj=data.people.find(p=>p.姓名===n)||{id:'gregory'}
   const loc=g.seats?.[n]?.location||'联邦大厦'
   const isSp=n===pm.sponsor
   const isPact=!!g.pacts?.[n]
   const isRestr=!!g.restraints?.[n]
   const isLob=curLobby===n
   if(a.状态!=='在任'){
    seatRows.push(`<tr class="bs-row off">
     <td><div class="bs-who">${img(pObj.id)}<div><b>${esc(n)}</b><small>${esc(a.状态)}</small></div></div></td>
     <td><span class="bs-meta-tag off">${esc(a.状态)}</span></td>
     <td><span class="bs-lean off">缺席无票</span></td>
     <td><span class="bs-note">当前已不在任，不计入有效唱票</span></td>
    </tr>`)
    continue
   }
   if(isSp){
    estYes++
    seatRows.push(`<tr class="bs-row sponsor">
     <td><div class="bs-who">${img(pObj.id)}<div><b>${esc(n)}</b><small>本案提案人</small></div></div></td>
     <td><span class="bs-meta-tag ${isPact?'ally':'sp'}">${isPact?'我方同盟':'提案发起方'}</span><span class="bs-meta-sub">态度 ${esc(a.对玩家态度)} · ${esc(loc)}</span></td>
     <td><span class="bs-lean yes">确定赞成</span></td>
     <td><span class="bs-note">消耗 1 AP 正式递案，必然投赞成票</span></td>
    </tr>`)
    continue
   }
   const link=(g.links||[]).find(e=>[e.a,e.b].includes(n)&&[e.a,e.b].includes(pm.sponsor))
   let score=0
   if(pm.isAlly){
    score=(isPact?28:0)+Math.round(a.对玩家态度*0.5)+(link?.allied?18:0)+Math.round((link?.trust||0)*0.3)+(pm.type==='crisis_truce'?12:0)-(n===pm.target?45:0)
    if(curChoice==='反对')score-=25
    if(isLob)score+=(curChoice==='赞成'?32:curChoice==='反对'?-30:0)
   }else{
    score=(link?.allied?30:0)+Math.round((link?.trust||0)*0.45)-Math.round(a.对玩家态度*0.45)-(isPact?24:0)
    if(curChoice==='赞成')score+=16
    if(isLob)score+=(curChoice==='反对'?-30:curChoice==='赞成'?30:0)
   }
   let leanCls='swing',leanTxt='摇摆观望',reasonTxt='双方拉锯，临场表态存在变数'
   if(score>=14){
    estYes++;leanCls='yes';leanTxt=isLob?'拉拢→赞成':'倾向赞成'
    reasonTxt=isLob?`已投入 ${lobbyCostLabel} 会前稳住，大概率投赞成`:pm.isAlly?(isPact?'同盟立场一致，支持联名提案':'对当前局势持配合态度'):(link?.allied?'与提案人结盟，大概率附议':'对我方态度偏冷，倾向附议提案')
   }else if(score<=-10){
    estNo++;leanCls='no';leanTxt=isLob?'拉拢→反对':'倾向反对'
    reasonTxt=isLob?`已投入 ${lobbyCostLabel} 会前稳住，大概率投反对`:n===pm.target?'本案矛头直指该席，必然强烈抵制':isPact?'基于我方同盟默契，大概率站队我方':'对提案动机存疑，倾向反对'
   }else{
    estSwing++
   const activeSeatsCount=1+Object.values(s.主席团成员||{}).filter(a=>a&&a.状态==='在任').length
   const majorityThr=Math.floor(activeSeatsCount/2)+1
   reasonTxt=isLob?`已投入 ${lobbyCostLabel} 施压，但仍受临场波动影响`:'态度居中，是决定是否过 '+majorityThr+' 票的关键摇摆席'
   }
   const relTag=isPact?'<span class="bs-meta-tag ally">同盟</span>':isRestr?'<span class="bs-meta-tag bound">受约束</span>':link?.allied?'<span class="bs-meta-tag warn">连线提案方</span>':`<span class="bs-meta-tag">态度 ${esc(a.对玩家态度)}</span>`
   const lobBtn=`<button type="button" class="bs-lobby-btn ${isLob?'active':''}" data-bs-lobby="${esc(n)}" ${!isLob&&!canAffordLobby?`disabled title="${useFundsLobby?'秘密资金不足 8':'政治资本不足 5（可在下方切换 8 秘密资金疏通）'}"`:''}>${isLob?'✓ 已选拉拢（点此取消）':`+ 紧急拉拢 (${lobbyCostLabel})`}</button>`
   seatRows.push(`<tr class="bs-row ${isLob?'lobbied':''}">
    <td><div class="bs-who">${img(pObj.id)}<div><b>${esc(n)}</b><small>${esc(loc)}</small></div></div></td>
    <td>${relTag}<span class="bs-meta-sub">${esc(g.seats?.[n]?.publicStance||'观望')}</span></td>
    <td><span class="bs-lean ${leanCls}">${leanTxt}</span></td>
    <td><div class="bs-action-cell"><span class="bs-note">${esc(reasonTxt)}</span>${lobBtn}</div></td>
   </tr>`)
  }

  // 影响研判矩阵（严格遵守大危机紧急提案去剧透原则）
  let passEff='',failEff=''
  if(pm.isCrisis){
   const cLabel=pm.crisisData?.label||'当前危局'
   passEff=`<ul><li>可能迅速缓解<b>「${esc(cLabel)}」</b>，稳住短期局势</li><li>提案方 <b>${esc(sponsorShort)}</b> 将按条款获得相应政治声望或特别授权</li><li>决议正式写入《主席团生效决议》，持续约束后续局势</li></ul>`
   failEff=`<ul><li>维持现有主席团程序制衡，阻断条款所涉新增权限</li><li><b>「${esc(cLabel)}」</b>在短期内仍未解决，可能继续发酵并考验各方应对</li><li>我方表态将直接影响提案方与同僚对我方「大局观」的观感</li></ul>`
  }else if(pm.type==='ally_nominate'){
   passEff=`<ul><li>直接授予我方<b>主席团正式授权（代理主席）</b>，解锁中央全会决战</li><li>我方<b>合法性 +12、政治资本 +6</b>，${esc(sponsorShort)} 态度 +8</li><li>决议归档生效，稳固同盟执政势能</li></ul>`
   failEff=`<ul><li>未能凑齐过半 4 票，代理主席授权暂缓</li><li>同盟阵营暂遇阻力（若我方当场投反对，${esc(sponsorShort)} 态度 −12）</li><li>建议继续拉拢摇摆席位或耗 5 政资会前稳票</li></ul>`
  }else if(pm.type==='ally_restraint_enemy'){
   const tgtShort=(pm.target||'敌对委员').split('·').at(-1)
   passEff=`<ul><li>对 <b>${esc(tgtShort)}</b> 施加程序约束，其<b>阴谋 −15、威信 −6</b></li><li>我方<b>合法性 +6</b>，${esc(sponsorShort)} 态度 +6</li><li>若对方后续违反禁令擅自暗动，将大概率遭程序截获曝光</li></ul>`
   failEff=`<ul><li>未能锁定目标越权行为，对方仍可在幕后自由活动</li><li>同盟联名提案未过半（若我方投反对，${esc(sponsorShort)} 态度 −12）</li></ul>`
  }else if(pm.type==='ally_plenum_pact'){
   passEff=`<ul><li><b>${esc(sponsorShort)}</b> 联合造势：其对应系统票仓 <b>+10</b>、四大加盟共和国倾向 <b>+8</b></li><li>我方<b>政治资本 +8、合法性 +4</b>，${esc(sponsorShort)} 态度 +8</li><li>直接抬升第 7 天中央全会 120 席胜率</li></ul>`
   failEff=`<ul><li>全会联席筹备动议未获通过，票仓暂维持现状</li><li>若我方投反对否决盟友提案，${esc(sponsorShort)} 态度 −12</li></ul>`
  }else if(pm.type==='ally_stabilize_order'){
   passEff=`<ul><li>迅速压低<b>局势紧张度 −12</b>，我方<b>合法性 +8、军警控制 +6</b></li><li>同步压减当前最高外部压力指标（战备/工潮/金融渗透）<b>−10</b></li><li>写入稳定秩序联合声明，${esc(sponsorShort)} 态度 +6</li></ul>`
   failEff=`<ul><li>首都戒备与外患降温举措搁浅</li><li>若我方投反对否决盟友提案，${esc(sponsorShort)} 态度 −12</li></ul>`
  }else if(pm.type==='ally_redbox_probe'){
   passEff=`<ul><li>主席团督查核验：直接解锁 <b>1 把红匣子核验密钥</b>（若三钥已齐则额外加合法性 +6）</li><li>我方<b>合法性 +6</b>，在任非盟友对手<b>阴谋 −8</b>，${esc(sponsorShort)} 态度 +8</li><li>加速抢占先主席政治遗嘱的正统解释权</li></ul>`
   failEff=`<ul><li>红匣子联合核验案暂未过半，钥匙仍分散于各系统</li><li>若我方投反对否决盟友提案，${esc(sponsorShort)} 态度 −12</li></ul>`
  }else if(pm.type==='ally_joint_law'){
   passEff=`<ul><li>满足 <b>${esc(sponsorShort)}</b> 核心政治诉求，其<b>态度 +10</b></li><li>我方<b>合法性 +8、政治资本 +5</b>，并拉动其对应全会票仓 <b>+10</b></li><li>正式写入共同执政决议，巩固长线同盟</li></ul>`
   failEff=`<ul><li>共同立法未能过半落地，对应票仓与政治红利落空</li><li>若我方投反对否决盟友提案，${esc(sponsorShort)} 态度 −12</li></ul>`
  }else if(pm.type==='restraint'){
   passEff=`<ul><li>写入生效决议制约我方职权，我方<b>合法性 −10、政治资本 −5</b></li><li>大幅削弱我方在主席团的主动话语权</li></ul>`
   failEff=`<ul><li>成功挫败政敌发难，我方<b>合法性 +5</b></li><li>提案人 <b>${esc(sponsorShort)} 阴谋 −12、威信 −4</b></li></ul>`
  }else if(pm.type==='seize'){
   passEff=`<ul><li><b>${esc(sponsorShort)}</b> 夺取阶段主导权（<b>威信 +8、阴谋 +15</b>）</li><li>我方<b>合法性 −12</b>，对方将主导后续国丧议程</li></ul>`
   failEff=`<ul><li>打断对方抢权企图，我方<b>合法性 +5</b></li><li><b>${esc(sponsorShort)} 阴谋 −12、威信 −4</b></li></ul>`
  }else{
   passEff=`<ul><li><b>${esc(sponsorShort)}</b> 借决议扩充本系威信 <b>+5</b></li><li>若我方顺势投<b>赞成</b>，可换取对方<b>态度 +14</b> 达成妥协</li></ul>`
   failEff=`<ul><li>否决对方派系提案，我方<b>合法性 +5</b></li><li><b>${esc(sponsorShort)} 阴谋 −12、威信 −4</b></li></ul>`
  }

  const totalSeats=Math.max(1,estYes+estNo+estSwing)
  const majorityThr=Math.floor(totalSeats/2)+1
  const thrPct=(majorityThr/totalSeats*100).toFixed(2)
  const pYes=Math.round(estYes/totalSeats*100),pSw=Math.round(estSwing/totalSeats*100),pNo=Math.max(0,100-pYes-pSw)
  const passVerdict=estYes>=majorityThr?`<span class="bs-verdict pass">预估过半（≥ ${majorityThr} 票）</span>`:(estYes+estSwing>=majorityThr?'<span class="bs-verdict close">胜负悬一线（看摇摆席）</span>':`<span class="bs-verdict fail">预估未过半（&lt; ${majorityThr} 票）</span>`)

  host.innerHTML=`<div class="ballot-sheet ${themeCls}">
   <div class="bs-head">
    <div class="bs-head-l">
     <span class="bs-docket">${esc(docketNo)} · 第 ${esc(w.天数)} 天 ${esc(w.时刻)}</span>
     <span class="bs-badge ${themeCls}">${esc(badgeText)}</span>
     ${helpBtn('ballot_sheet')}
    </div>
    <div class="bs-head-r">${passVerdict}</div>
   </div>
   <div class="bs-agenda">
    <div class="bs-sponsor-col">${pmSponsorObj?img(pmSponsorObj.id):''}</div>
    <div class="bs-agenda-body">
     <div class="bs-agenda-meta">提案席位：<b>${esc(pm.sponsor)}</b>　｜　表决范围：主席团在任 ${totalSeats} 席（≥ ${majorityThr} 票生效）</div>
     <h3 class="bs-title">《${esc(String(pm.title||'').replace(/《/g,'「').replace(/》/g,'」'))}》</h3>
     ${clausesHtml}
    </div>
   </div>
   <div class="bs-meter">
    <div class="bs-meter-top">
     <span>战前票数预估（含临场波动）</span>
     <span><b class="c-yes">赞成 ${estYes}</b> · <b class="c-sw">观望 ${estSwing}</b> · <b class="c-no">反对 ${estNo}</b>　｜　过半门槛：${majorityThr}/${totalSeats} 票</span>
    </div>
    <div class="bs-bar-track">
     <i class="seg-yes" style="width:${pYes}%"></i>
     <i class="seg-sw" style="width:${pSw}%"></i>
     <i class="seg-no" style="width:${pNo}%"></i>
     <span class="bs-threshold" style="left:${thrPct}%" title="法定过半线：${majorityThr} / ${totalSeats} 席"></span>
    </div>
   </div>
   <div class="bs-table-wrap">
    <table class="ballot-table">
     <thead><tr><th>主席团席位</th><th>立场 / 所在</th><th>预估倾向</th><th>动因与会前紧急拉票</th></tr></thead>
     <tbody>${seatRows.join('')}</tbody>
    </table>
   </div>
   <div class="bs-impact-grid">
    <div class="bs-impact-card pass"><div class="bs-imp-head">▲ 若议案通过（≥ ${majorityThr} 票）可能施加的影响</div>${passEff}</div>
    <div class="bs-impact-card fail"><div class="bs-imp-head">▼ 若议案否决（&lt; ${majorityThr} 票）可能施加的影响</div>${failEff}</div>
   </div>
  </div>`

  host.querySelectorAll('[data-bs-vote]').forEach(btn=>btn.onclick=()=>{
   if($('#kind')&&$('#kind').value!=='表决政敌议案'){$('#kind').value='表决政敌议案';args()}
   if($('#voteChoice'))$('#voteChoice').value=btn.dataset.bsVote
   syncQuickPills();previewAction();renderBallotSheet()
  })
  host.querySelectorAll('[data-bs-lobby]').forEach(btn=>btn.onclick=()=>{
   if($('#kind')&&$('#kind').value!=='表决政敌议案'){$('#kind').value='表决政敌议案';args()}
   if($('#lobbyTarget')){
    $('#lobbyTarget').value=$('#lobbyTarget').value===btn.dataset.bsLobby?'':btn.dataset.bsLobby
   }
   syncQuickPills();previewAction();renderBallotSheet()
  })
 }
 const groups=[['游说委员','议场发言','起草修正案','缔结同盟','主席团表决','拉拢票仓','全会表决'],['调查政敌','接触配角','核验卷宗','公开卷宗','交易卷宗','销毁卷宗','雇佣暗桩','销毁密电'],['军推','隔离审查','技能','先攻','恢复'],['西欧贷款','白令海威慑','缓和局势'],['争取地方','地方稳控','安抚工潮','自由讨论','自由行动','休整']]
 document.querySelectorAll('.cabKinds button').forEach(btn=>btn.onclick=()=>{
  const list=$('#cabChoices'),close=btn.getAttribute('aria-expanded')==='true'
  document.querySelectorAll('.cabKinds button').forEach(el=>el.setAttribute('aria-expanded',String(el===btn&&!close)))
  list.hidden=close
  list.innerHTML=groups[+btn.dataset.group].filter(k=>data.actions.includes(k)).map(k=>`<button type="button">${k}</button>`).join('')
  list.querySelectorAll('button').forEach(el=>el.onclick=()=>{btn.click();delegate(el.textContent)})
 })
 $('#kind').onchange=()=>{args();previewAction();renderBallotSheet()}
 $('#args').onchange=()=>{syncQuickPills();previewAction();renderBallotSheet()}
 document.querySelectorAll('.qa-pill').forEach(b=>b.onclick=()=>{
  if(b.dataset.kind==='全会表决'&&window.FedMeta){FedMeta.openPlenumModal();return}
  $('#kind').value=b.dataset.kind;args();previewAction();renderBallotSheet()
 })
 args();previewAction();renderBallotSheet()
 document.querySelectorAll('.opt').forEach(el=>el.onclick=()=>{
  const txt=v.options[+el.dataset.k]||''
  $('#text').value=txt;$('#text').dispatchEvent(new Event('input'));$('#text').focus()
  $('#kind').value=/^(继续追问|试探|询问|和.+谈|与.+讨论)/.test(txt)?'自由讨论':'自由行动'
  args();previewAction()
 })
 document.querySelectorAll('.fs-step-trigger').forEach(btn=>btn.onclick=()=>{
  const st=btn.dataset.step
  if(st==='talk'){window._focusStepAction={kind:'自由讨论',title:'找一位委员当面谈或专线摸底（0 AP）',allowNpc:false};window._focusStepTab='seats'}
  else{window._focusStepAction={kind:'调查政敌',title:'调查政敌底细，或接触收编中枢配角 / 副手（1 AP）',allowNpc:true};window._focusStepTab='seats'}
  play(currentLogIndex)
  $('#choice')?.scrollIntoView({behavior:'smooth',block:'nearest'})
 })
 if($('#fsCancelStep'))$('#fsCancelStep').onclick=()=>{window._focusStepAction=null;play(currentLogIndex)}
 document.querySelectorAll('[data-fs-tab]').forEach(btn=>btn.onclick=()=>{window._focusStepTab=btn.dataset.fsTab;play(currentLogIndex)})
 document.querySelectorAll('.fs-target-card').forEach(card=>card.onclick=()=>{
  const k=card.dataset.fsKind,wName=card.dataset.fsWho,oName=card.dataset.fsOther
  window._focusStepAction=null
  if(k==='接触配角'&&oName){
   $('#kind').value='接触配角';args()
   if($('#other'))$('#other').value=oName
   if($('#text')&&!$('#text').value.trim())$('#text').value='联络并争取 '+oName+' 站到我方一边'
  }else if(wName){
   $('#kind').value=k||'自由讨论';args()
   if($('#who'))$('#who').value=wName
   if($('#text')&&!$('#text').value.trim())$('#text').value=k==='调查政敌'?('秘密调查 '+wName.split('·').at(-1)+' 近期动向与把柄'):('与 '+wName.split('·').at(-1)+' 交流当前局势与条件')
  }
  $('#text')?.dispatchEvent(new Event('input'))
  syncQuickPills();previewAction()
  const deck=document.querySelector('.focus-step-panel')
  if(deck)deck.remove()
  if($('#proToolsFold'))$('#proToolsFold').open=true
  $('#send')?.scrollIntoView({behavior:'smooth',block:'center'})
  $('#text')?.focus()
 })
 $('#send').onclick=()=>issueOrder()
}
function issueOrder(war){
 return task(async()=>{
 const s=g.sd
 const nextTurn=g.turn+1
 const isAiMode=data?.config?.mode&&data.config.mode!=='demo'
 $('#notice').textContent='正在掷骰结算第 '+nextTurn+' 轮并推演局势…'
 const timers=[]
 if(isAiMode){
  timers.push(setTimeout(()=>{if(!$('#notice').hidden)$('#notice').textContent='第 '+nextTurn+' 轮 · 正在请求大模型撰写 1974 政治实录正文…'},5500))
  timers.push(setTimeout(()=>{if(!$('#notice').hidden)$('#notice').textContent='第 '+nextTurn+' 轮 · 大模型仍在深度构思对白与暗线（思考模型通常耗时 25–55 秒）…'},20000))
  timers.push(setTimeout(()=>{if(!$('#notice').hidden)$('#notice').textContent='第 '+nextTurn+' 轮 · 正在校验结构化回执并生成建议选项（请勿刷新）…'},42000))
 }
 const b=war?{kind:'军推',node:war.node,method:war.method,text:''}:Object.fromEntries('kind text who attendance sessionMode bloc other skill file node method region place stat voteChoice lobbyTarget lobbyPayMode payMode'.split(' ').map(k=>[k,val(k)]))
 b.bribeWithFunds=!war&&$('#bribeSwitch')?.checked?'1':''
 const beforeWar=b.kind==='军推'?g.wargameNodes:null
 const prevDay=g.sd.世界状态.天数
 const turnPayload={...b,id:g.id,turn:g.turn,who:b.who||Object.keys(s.主席团成员)[0],bloc:b.bloc||data.blocs[0]}
 const runTurnReq=async(payload)=>{
  const res=await api('turn',payload)
  if(res&&res.needsConfirmation&&res.riskPreview){
   openHighRiskConfirmModal(res.riskPreview,payload,(confirmedPayload)=>task(async()=>{
    $('#notice').textContent='已核准高危指令，正在掷骰结算第 '+nextTurn+' 轮…'
    const finalRes=await api('turn',confirmedPayload)
    g=finalRes
    const lat=g.log.at(-1)
    play()
    if(lat?.deltas)showDeltaToasts(lat.deltas)
    if(g.pendingCoverup)flashTransition('中枢喋血 · 须定性死因','请立刻点击政务待办拍板《死因通告定性》','red')
    else flashTransition('高危奇谋已落印','已按确定性规则引擎完成结算','red')
   }))
   return false
  }
  g=res
  return true
 }
 let committed=false
 try{
  committed=await runTurnReq(turnPayload)
 }finally{
  timers.forEach(clearTimeout)
 }
 if(!committed)return
 if(g._mode&&data.config&&data.config.mode!==g._mode){
  data.config.mode=g._mode;modeName()
  if(g._mode==='demo')flashTransition('当前已处于「本地演示」无模型模式','请点右上角「模型设置」重新启用大模型（已升级为自动持久化保存）','red')
 }
 const latest=g.log.at(-1)
 play()
 showDeltaToasts(latest.deltas)
 if(latest.kind==='军推'&&typeof wargamePanel==='function'){
  const battle={before:beforeWar,node:b.node,method:b.method,view:war?.view}
  if(!war||war.room.isConnected&&$('dialog').open)wargamePanel(battle)
 }
 else if(latest.kind==='议场发言')meeting(false)
 else if(latest.kind==='主席团表决'||latest.kind==='表决政敌议案')meeting(true)
 else if(latest.kind==='全会表决')meeting(false)
 else if(prevDay&&prevDay!==g.sd.世界状态.天数){flashTransition('国丧进入第 '+g.sd.世界状态.天数+' 天','《真理灯塔报》清晨版已印制完成','gold');bulletin()}
 })
}
$('#home').onclick=()=>task(()=>home(true));task(()=>home(false))

$('#book').insertAdjacentHTML('beforebegin','<button id="map">联邦地图</button>')
$('#map').onclick=()=>{
 if($('.eveOffice')){alert('最高主席在任，地方调度暂未开放。');return}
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

function detectStoryArtifact(v,state){
 if(!v||!state)return null
 const txt=String(v.story||'')+String(v.title||'')+String(v.action||'')
 if(state.turn===0||/红匣子|绝密红盒|先主席遗嘱|三方锁/.test(txt)){
  return {id:'red_box',label:'现场发现实物：最高主席团红匣子',hint:'老书记猝逝后留下的绝密钢匣，可 3D 检视锁芯并决定处置方式',context:{badge:'STORY ARTIFACT // 老书记之死现场',title:'检视：最高主席团红匣子'}}
 }
 if(/火漆|密信|绝密卷宗|医疗记录|病历|尸检/.test(txt)){
  return {id:'wax_dossier',label:'现场触及机密文件：火漆封印卷宗',hint:'可当场 3D 拆封审视火漆印记，并跳转核验真伪或查阅档案室',context:{badge:'STORY ARTIFACT // 机密卷宗',title:'拆封：中央绝密火漆卷宗'}}
 }
 if(/窃听|监听|总机|录音带/.test(txt)){
  return {id:'wiretap_reel',label:'截获通讯异动：盘式磁带监听机',hint:'可 3D 检视监听磁带并调阅政敌暗流与暗线情报',context:{badge:'STORY ARTIFACT // 通讯监听',title:'调阅：盘式磁带窃听录音机'}}
 }
 return null
}

function inspectDossier3D(name){
 if(!window.FedGlbViewer||!g?.sd)return
 const lib=g.sd.主角?.机密档案库||{}
 const d=lib[name]
 if(!d)return
 const isRed=/红匣|遗嘱|密盒/.test(name+(d.摘要||''))
 const st=d.状态||(d.已销毁?'已销毁':d.已使用?'已处置':'在库')
 const canAct=!d.已使用&&!d.已销毁&&!g.end
 const actions=[]
 if(canAct&&!d.已核验){
  actions.push({label:'立即核验卷宗真伪',cost:'1 AP',cls:'red',onClick:()=>{delegate('核验卷宗');const sel=document.querySelector('#args select[data-k="file"]');if(sel)sel.value=name;$('#choice')?.scrollIntoView({behavior:'smooth'})}})
 }
 if(canAct){
  actions.push({label:'议场公开指控此卷宗',cost:'1 AP',cls:d.已核验?'red':'',onClick:()=>{delegate('公开卷宗');const sel=document.querySelector('#args select[data-k="file"]');if(sel)sel.value=name;$('#choice')?.scrollIntoView({behavior:'smooth'})}})
 }
 actions.push({label:'打开机密档案室全览',cost:'0 AP',onClick:()=>{if(typeof vault==='function')vault()}})
 window.FedGlbViewer.openInteractive(isRed?'red_box':'wax_dossier',{
  badge:`ARCHIVE DOSSIER // 状态：${st} · 可信度 ${d.可信度??60}%`,
  title:`《${name}》`,
  subtitle:`指向目标：${d.目标||'中枢机密'}`,
  storyHtml:`<p>${esc(d.摘要||'该卷宗尚未拆封核验，可旋转 3D 实物检查火漆与封签状态。')}</p>`,
  lightMode:d.已核验?'warm':'cold',
  actions
 })
}

function inspectLastAudience3D(){
 if(!window.FedGlbViewer||!g?.lastAudience)return
 const la=g.lastAudience
 window.FedGlbViewer.openInteractive('chairman_watch',{
  badge:`LAST AUDIENCE // ${la.time||'先主席生前最后一面'}`,
  title:'先主席遗物 · 银质翻盖怀表',
  subtitle:'一号官邸病榻前的最后叮嘱',
  storyHtml:`<blockquote style="margin:0 0 8px;padding-left:10px;border-left:2px solid #d4a24c;color:#f4dfae">“${esc(la.quote)}”</blockquote><p>${esc(la.memo)}</p>`,
  lightMode:'warm',
  actions:[
   {label:'转看最高主席团红匣子',cost:'0 AP',onClick:()=>openDeskProp('red_box')},
   {label:'查阅机密档案室',cost:'0 AP',onClick:()=>{if(typeof vault==='function')vault()}}
  ]
 })
}

function renderChronicleProse(raw){
 const safe=esc(String(raw||'').replace(/\r\n/g,'\n')).replace(/\*\*([^*\n]{1,120})\*\*/g,'<strong>$1</strong>')
 const blocks=[]
 let paraBuf=[],quoteBuf=[]
 const flushPara=()=>{if(paraBuf.length){blocks.push('<p>'+paraBuf.join('<br>')+'</p>');paraBuf=[]}}
 const flushQuote=()=>{if(quoteBuf.length){blocks.push('<blockquote class="ep-quote">'+quoteBuf.join('<br>')+'</blockquote>');quoteBuf=[]}}
 for(const rawLine of safe.split('\n')){
  const line=rawLine.trim()
  if(!line){flushPara();flushQuote();continue}
  if(/^#{2,4}\s+/.test(line)){
   flushPara();flushQuote()
   blocks.push('<h4 class="ep-subhead">'+line.replace(/^#{2,4}\s+/,'')+'</h4>')
  }else if(/^&gt;\s*/.test(line)){
   flushPara()
   quoteBuf.push(line.replace(/^&gt;\s*/,''))
  }else{
   flushQuote()
   paraBuf.push(line)
  }
 }
 flushPara();flushQuote()
 return blocks.join('')
}

function syncEpilogueDraft(){
 if(!g?.end)return
 const key=slot+'::'+(g.sd?.主角?.姓名||'')+'::'+(g.ending?.id||g.end||'')
 const gp=g.governancePlatforms||{}
 const isVic=['S','A','B'].includes(g.ending?.tier)
 if(epilogueDraft.saveKey!==key){
  const savedMf=g.epilogueManifesto
  const roleDef=gp.roleDefaults?.[g.i]||gp.roleDefaults?.[0]||{}
  const baseSel=savedMf?.selections?{...roleDef,...savedMf.selections}:{...roleDef}
  epilogueDraft={
   saveKey:key,
   selections:isVic?baseSel:{},
   perspective:!isVic?(savedMf?.perspective||gp.defeatPerspectives?.[0]?.id||'archives_objective'):'',
   customDirective:String(savedMf?.customDirective||'').slice(0,400)
  }
 }
}

function buildManifestoPayload(){
 syncEpilogueDraft()
 const isVic=['S','A','B'].includes(g.ending?.tier)
 return isVic
  ?{...epilogueDraft.selections,customDirective:epilogueDraft.customDirective}
  :{perspective:epilogueDraft.perspective,customDirective:epilogueDraft.customDirective}
}

function buildEpilogueMarkdownExport(){
 const ed=g.ending||{},h=g.sd?.主角||{},chron=g.epilogueChronicle
 const mf=chron?.manifesto||g.epilogueManifesto
 const lines=[
  '# 联邦真空：197X — 终局历史编年与后日谈',
  '',
  '- **结局归属**：'+(ed.title||g.end||'')+'（'+(ed.badge||ed.tier||'')+'）',
  '- **当政核心 / 视角角色**：'+(h.姓名||'')+'（'+(h.职务||'')+'）',
  '- **生成时间**：'+new Date(chron?.updatedAt||Date.now()).toLocaleString(),
  '',
  '## 一、终局提要',
  '',
  ed.summary||'',
  ''
 ]
 if(mf?.isVictory&&Array.isArray(mf.labels)){
  lines.push('## 二、上台后执政纲领','','')
  for(const l of mf.labels)lines.push('- **'+l.axisTitle+'**：'+l.optionLabel+' — '+l.summary)
  if(mf.customDirective)lines.push('- **最高主席亲笔补充纲领**：'+mf.customDirective)
  lines.push('')
 }else if(mf?.perspectiveLabel){
  lines.push('## 二、历史编年视角','', '- **选定视角**：'+mf.perspectiveLabel,'')
  if(mf.customDirective)lines.push('- **补充关注焦点**：'+mf.customDirective,'')
 }
 const chs=(chron?.chapters||[]).filter(Boolean)
 if(chs.length){
  lines.push('## 三、万字后日谈正文（共 '+(chron?.totalChars||0)+' 字）','')
  for(const ch of chs){
   lines.push('---','','## '+ch.title,'','*'+ch.subtitle+'（'+ch.chars+' 字）*','',ch.content,'')
  }
 }
 return lines.join('\n')
}

async function runEpilogueChapters(indices,resetFirst=false){
 if(busy||epilogueRun.active||!g?.end||!indices.length)return
 let expectedId=g.id
 epilogueRun={active:true,abort:false,current:indices[0],error:''}
 renderEpilogueStudio()
 try{
  const manifesto=buildManifestoPayload()
  for(let k=0;k<indices.length;k++){
   const idx=indices[k]
   if(epilogueRun.abort||!g?.end||g.id!==expectedId)break
   epilogueRun.current=idx
   epilogueRun.error=''
   renderEpilogueStudio()
   const res=await api('epilogue',{
    id:g.id,
    turn:g.turn,
    chapterIndex:idx,
    reset:!!(resetFirst&&k===0),
    manifesto
   })
   g=res
   expectedId=g.id
   renderEpilogueStudio()
   await new Promise(r=>setTimeout(r,60))
  }
 }catch(e){
  epilogueRun.error=e?.message||'生成章节失败'
 }finally{
  epilogueRun.active=false
  epilogueRun.current=-1
  epilogueRun.abort=false
  renderEpilogueStudio()
 }
}

function renderEpilogueStudio(){
 const host=$('#epilogueStudioHost')
 if(!host||!g?.end)return
 syncEpilogueDraft()
 const ed=g.ending||{},h=g.sd?.主角||{},gp=g.governancePlatforms||{},chMetas=g.epilogueChaptersMeta||[]
 const isVic=['S','A','B'].includes(ed.tier)
 const chron=g.epilogueChronicle||null
 const chapters=Array.isArray(chron?.chapters)?chron.chapters:[null,null,null,null]
 const doneCount=chapters.filter(Boolean).length
 const totalChars=chron?.totalChars||chapters.reduce((sum,ch)=>sum+(ch?.chars||0),0)
 const missingIndices=[0,1,2,3].filter(i=>!chapters[i])
 const depts=Object.values(g.departments||{}).map(d=>{
  const sp=g.deptSpecs?.[d.id]
  if(!sp)return null
  if(d.holder===h.姓名&&(d.mode==='native'||d.mode==='concurrent'))return {name:sp.name,tag:d.mode==='native'?'本职':'兼任'}
  if(d.mode==='ally'&&d.holder)return {name:sp.name,tag:'托付 '+d.holder.split('·').at(-1)}
  return null
 }).filter(Boolean)

 const deptTagsHtml=isVic&&depts.length
  ?`<div class="ep-dept-strip"><b>${ico('seal')}接班格局已掌握部门：</b>${depts.map(d=>`<span class="ep-dept-pill">${esc(d.name)}<em>${esc(d.tag)}</em></span>`).join('')}</div>`
  :''

 const axesHtml=isVic
  ?`<div class="ep-axis-grid">${(gp.axes||[]).map(ax=>{
   const curId=epilogueDraft.selections[ax.id]||ax.options?.[0]?.id
   const curOpt=ax.options.find(o=>o.id===curId)||ax.options[0]
   return `<div class="ep-axis-card">
    <div class="ep-axis-head"><b>${esc(ax.title)}</b><small>${esc(ax.desc)}</small></div>
    <div class="ep-opt-grid">${ax.options.map(o=>`<button type="button" class="ep-opt-btn ${o.id===curId?'active':''}" data-ep-axis="${esc(ax.id)}" data-ep-opt="${esc(o.id)}" ${epilogueRun.active?'disabled':''}>${esc(o.label)}</button>`).join('')}</div>
    <div class="ep-axis-summary" data-ep-sum="${esc(ax.id)}">${esc(curOpt?.summary||'')}</div>
   </div>`
  }).join('')}</div>`
  :`<div class="ep-axis-grid">${(gp.defeatPerspectives||[]).map(p=>`<button type="button" class="ep-persp-card ${epilogueDraft.perspective===p.id?'active':''}" data-ep-persp="${esc(p.id)}" ${epilogueRun.active?'disabled':''}>
   <b>${esc(p.label)}</b>
   <small>${esc(p.summary)}</small>
  </button>`).join('')}</div>`

 const customBoxHtml=`<div class="ep-custom-box">
  <div class="between"><label for="epCustomDirective">${ico('pen')}${isVic?'最高主席亲笔补充纲领（选填 · 将直接注入施政改革章节）':'历史编年重点补充指示（选填 · 限 400 字）'}</label><small id="epCustomCount">${epilogueDraft.customDirective.length} / 400 字</small></div>
  <textarea id="epCustomDirective" rows="2" maxlength="400" ${epilogueRun.active?'disabled':''} placeholder="${isVic?'例如：上台三年内把五大湖钢产翻倍，并成立全国劳动监督院公开审查灰楼积案…':'例如：重点交代我与兰伯特在国丧末夜密约暴露后，政务院文官体系如何被全面洗牌…'}">${esc(epilogueDraft.customDirective)}</textarea>
 </div>`

 const demoNote=data?.config?.mode==='demo'
  ?`<div class="ep-mode-note">${ico('dossier')}<span>当前处于「离线演示模式」：将基于本局终局全量档案生成四章完整纪实编年。若需生成近万字长篇深度历史文献，请在顶栏「模型设置」接入叙事模型后再点击生成。</span></div>`
  :''

 const pillsHtml=[0,1,2,3].map(idx=>{
  const meta=chMetas[idx]||{code:'CH-0'+(idx+1),title:'第'+(idx+1)+'章'}
  const ch=chapters[idx]
  const isRunning=epilogueRun.active&&epilogueRun.current===idx
  const cls=isRunning?'running':ch?'done':'pending'
  const shortTitle=meta.title.replace(/^第[一二三四]章\s*·\s*/,'')
  return `<button type="button" class="ep-chap-pill ${cls}" data-ep-jump="${idx}" ${ch?'':'disabled'}>
   <span>${esc(meta.code)}</span>
   <b>${esc(shortTitle)}</b>
   <small>${isRunning?'撰写中…':ch?(ch.chars+' 字'):'待生成'}</small>
  </button>`
 }).join('')

 const chaptersHtml=chapters.some(Boolean)
  ?`<div class="ep-chapters-list">${chapters.map((ch,idx)=>{
   if(!ch)return ''
   return `<article class="ep-chapter" id="epChap_${idx}">
    <header class="ep-chapter-head">
     <div>
      <span class="ep-chap-tag">${esc(ch.code)} · ${esc(ch.mode==='demo'?'本地纪实版':'AI 历史编年版')}</span>
      <h3>${esc(ch.title)}</h3>
      ${ch.subtitle?`<small>${esc(ch.subtitle)}</small>`:''}
     </div>
     <div class="ep-chap-meta">
      <span>${ch.chars.toLocaleString()} 字</span>
      <button type="button" class="ep-regen-btn" data-ep-regen="${idx}" ${epilogueRun.active?'disabled':''}>${ico('undo')}重写本章</button>
     </div>
    </header>
    <div class="ep-chapter-body">${renderChronicleProse(ch.content)}</div>
   </article>`
  }).join('')}</div>`
  :`<div class="ep-empty-state">${ico('archive')}<b>尚未编纂终局历史编年卷</b><p>请先在上方拟定${isVic?'上台后的执政纲领（可沿用默认推荐或自由组合五大路线）':'编年史切入视角'}，随后点击下方按钮，由史官按四章顺序逐卷撰写近万字完整后日谈。</p></div>`

 let primaryBtnText='签发执政纲领 · 生成万字后日谈（四章连载）'
 if(epilogueRun.active)primaryBtnText='正在编纂第 '+(epilogueRun.current+1)+' / 4 章，请稍候…'
 else if(!isVic&&doneCount===0)primaryBtnText='按选定视角编纂万字历史后日谈（四章连载）'
 else if(doneCount>0&&doneCount<4)primaryBtnText='续写剩余章节（还差 '+(4-doneCount)+' 章）'
 else if(doneCount===4)primaryBtnText='按当前纲领重新全篇撰稿（全四章）'

 host.innerHTML=`<div class="ep-studio">
  <div class="ep-studio-head">
   <div>
    <div class="ep-kicker">${ico('archive')}${isVic?'执政纲领与后日谈编年档案馆':'终局编年与万字后日谈档案馆'}</div>
    <h3>${isVic?'拟定上台后执政纲领 & 推演万字历史后日谈':'选定历史观察视角 & 生成万字历史后日谈'}</h3>
    <p>${isVic?'你的五项施政选择与亲笔补充政令，将直接决定 1975–199X 年间华盛顿、四大加盟共和国与冷战格局的历史演进。':'即便未能最终坐稳最高主席之位，联邦六席与四大共和国在国丧后的十年变局仍将在此完整记录。'}</p>
   </div>
   <div class="ep-total-counter">
    <strong>${totalChars.toLocaleString()} 字</strong>
    <small>已成文 ${doneCount} / 4 章</small>
   </div>
  </div>
  ${demoNote}
  ${deptTagsHtml}
  ${axesHtml}
  ${customBoxHtml}
  <div class="ep-actions">
   <button type="button" class="red" id="epRunAllBtn" ${epilogueRun.active?'disabled':''}>${ico('press')}${esc(primaryBtnText)}</button>
   ${epilogueRun.active?`<button type="button" id="epStopBtn">${ico('pause')}停止余下章节</button>`:''}
   ${!epilogueRun.active&&doneCount>0&&doneCount<4?`<button type="button" id="epResetAllBtn">${ico('undo')}按当前纲领重头撰写</button>`:''}
   <button type="button" id="epExportBtn" ${doneCount>0&&!epilogueRun.active?'':'disabled'}>${ico('save')}导出完整后日谈 (.md)</button>
  </div>
  <div class="ep-progress-wrap">
   <div class="ep-chap-pills">${pillsHtml}</div>
   ${epilogueRun.error?`<div class="ep-error-banner">${ico('alert')}<span>${esc(epilogueRun.error)}</span></div>`:''}
  </div>
  ${chaptersHtml}
 </div>`

 host.querySelectorAll('[data-ep-axis]').forEach(btn=>btn.onclick=()=>{
  if(epilogueRun.active)return
  const axId=btn.dataset.epAxis,optId=btn.dataset.epOpt
  epilogueDraft.selections[axId]=optId
  host.querySelectorAll(`[data-ep-axis="${CSS.escape(axId)}"]`).forEach(b=>b.classList.toggle('active',b.dataset.epOpt===optId))
  const axObj=(gp.axes||[]).find(a=>a.id===axId)
  const optObj=axObj?.options?.find(o=>o.id===optId)
  const sumEl=host.querySelector(`[data-ep-sum="${CSS.escape(axId)}"]`)
  if(sumEl&&optObj)sumEl.textContent=optObj.summary
 })
 host.querySelectorAll('[data-ep-persp]').forEach(btn=>btn.onclick=()=>{
  if(epilogueRun.active)return
  epilogueDraft.perspective=btn.dataset.epPersp
  host.querySelectorAll('[data-ep-persp]').forEach(b=>b.classList.toggle('active',b.dataset.epPersp===epilogueDraft.perspective))
 })
 const ta=$('#epCustomDirective')
 if(ta){
  ta.oninput=()=>{
   epilogueDraft.customDirective=ta.value.slice(0,400)
   if($('#epCustomCount'))$('#epCustomCount').textContent=epilogueDraft.customDirective.length+' / 400 字'
  }
 }
 if($('#epRunAllBtn'))$('#epRunAllBtn').onclick=()=>{
  if(doneCount>0&&doneCount<4&&missingIndices.length)runEpilogueChapters(missingIndices,false)
  else runEpilogueChapters([0,1,2,3],true)
 }
 if($('#epResetAllBtn'))$('#epResetAllBtn').onclick=()=>{
  if(confirm('将按当前选定的执政纲领重新从第一章开始撰写并覆盖已有后日谈，确定继续？'))runEpilogueChapters([0,1,2,3],true)
 }
 if($('#epStopBtn'))$('#epStopBtn').onclick=()=>{epilogueRun.abort=true}
 host.querySelectorAll('[data-ep-regen]').forEach(btn=>btn.onclick=()=>{
  const idx=Number(btn.dataset.epRegen)
  if(Number.isInteger(idx))runEpilogueChapters([idx],false)
 })
 host.querySelectorAll('[data-ep-jump]').forEach(btn=>btn.onclick=()=>{
  const idx=Number(btn.dataset.epJump)
  document.getElementById('epChap_'+idx)?.scrollIntoView({behavior:'smooth',block:'start'})
 })
 if($('#epExportBtn'))$('#epExportBtn').onclick=()=>{
  const md=buildEpilogueMarkdownExport()
  const blob=new Blob([md],{type:'text/markdown;charset=utf-8'})
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download='federal-197x-epilogue-slot0'+slot+'.md'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
 }
}

function openDeskProp(id,extraCtx={}){
 if(!window.FedGlbViewer)return
 const inGame=document.body.classList.contains('reading')&&g&&g.sd
 if(!inGame){window.FedGlbViewer.openModal(id);return}
 const s=g.sd,h=s.主角,w=s.世界状态
 const ap=Number(h.政治资源?.AP?.当前)||0
 const noAp=ap<=0||!!g.end
 const apReason=g.end?'本局已结束':noAp?'本时段行动点已耗尽，请休整或进入下一时段':''
 const docs=Object.entries(h.机密档案库||{}).filter(([,v])=>v&&!v.已使用&&!v.已销毁)
 const unreadCalls=Object.values(g.unreadPrivate||{}).filter(Boolean)
 const recruited=Object.keys(g.recruitedPawns||{})
 const onClose=()=>deskV3?.restoreFocus()
 const clockMinutes=parseClockMinutes(w.时刻)

 if(id==='red_box'){
  const la=g.lastAudience
  window.FedGlbViewer.openInteractive('red_box',{
   badge:extraCtx.badge||'中央办公厅 · 绝密物证 001',
   title:extraCtx.title||'最高主席团红匣子',
   subtitle:`权限：${g.auth?'主席团已授权':'尚待主席团 4 票授权'} · 在库可查档案 ${docs.length} 份`,
   storyHtml:`<p>先主席猝逝后，装有政治遗嘱与中枢核心密档的暗红钢匣牵动七席神经。${la?`<br><br><b>先主席生前最后一面：</b>“${esc(la.quote)}”`:''}</p>`,
   lightMode:w.局势紧张度>=65?'alert':'warm',
   onClose,
   actions:[
    {label:'查证红匣子 / 调查挖料',cost:'1 AP',cls:'red',disabled:noAp,reason:apReason||'调动部门线索追查核心密档',onClick:()=>{delegate('调查');$('#choice')?.scrollIntoView({behavior:'smooth'})}},
    {label:'打开机密档案室全览',cost:'0 AP',reason:'查阅全部卷宗与在库密件',onClick:()=>{if(typeof vault==='function')vault()}},
    docs.length
     ?{label:`拆封审视《${docs[0][0].slice(0,12)}》`,cost:'0 AP',reason:'仅预览卷宗摘要与真伪状态',onClick:()=>inspectDossier3D(docs[0][0])}
     :{label:'拆封在库卷宗',cost:'0 AP',disabled:true,reason:'当前档案库暂无未处置卷宗'}
   ]
  })
 }else if(id==='wax_dossier'){
  const first=docs[0]
  window.FedGlbViewer.openInteractive('wax_dossier',{
   badge:extraCtx.badge||'中央档案室 · 绝密卷宗 002',
   title:extraCtx.title||'中央绝密火漆卷宗',
   subtitle:`在库可用卷宗：${docs.length} 份`,
   storyHtml:first?`<p>当前最紧急在库卷宗：<b>《${esc(first[0])}》</b>（目标：${esc(first[1].目标||'未知')}，可信度 ${first[1].可信度??60}%）。<br>${esc(first[1].摘要||'')}</p>`:'<p>目前档案库中暂无未处置卷宗，可通过调查或收编暗线获取新线索。</p>',
   lightMode:'cold',
   onClose,
   actions:[
    first
     ?{label:`拆封处置《${first[0].slice(0,12)}》`,cost:'0 AP',cls:'red',reason:'打开卷宗详情并选择核验或公开',onClick:()=>inspectDossier3D(first[0])}
     :{label:'拆封在库卷宗',cost:'0 AP',disabled:true,reason:'当前暂无在库卷宗可拆封'},
    {label:'进入机密档案室',cost:'0 AP',reason:'翻阅全部档案、暗线与承诺',onClick:()=>{if(typeof vault==='function')vault()}},
    {label:'发起调查挖料',cost:'1 AP',disabled:noAp,reason:apReason||'搜集政敌黑料与关键证据',onClick:()=>{delegate('调查');$('#choice')?.scrollIntoView({behavior:'smooth'})}}
   ]
  })
 }else if(id==='presidium_seal'){
  const hasDoc=!!g.pendingDispatch,hasMotion=!!g.pendingMotion
  window.FedGlbViewer.openInteractive('presidium_seal',{
   badge:'中央书记处 · 签批印玺 003',
   title:'主席团黄铜国徽印章',
   subtitle:hasDoc?`待批公文：《${g.pendingDispatch.title}》`:hasMotion?`待表决议案：《${g.pendingMotion.title}》`:'当前无待签公文或即时唱票',
   storyHtml:`<p>凡经主席团过半表决或以「${esc(h.职务)}」名义签署的红头机要公文，均须落此黄铜国徽印。</p>`,
   lightMode:(hasDoc||hasMotion)?'alert':'warm',
   onClose,
   actions:[
    hasDoc
     ?{label:`展开待签公文《${g.pendingDispatch.title.slice(0,14)}》`,cost:'0 AP',cls:'red',reason:'审阅并决定是否签署，外层点击不会直接落印',onClick:()=>openDispatchModal()}
     :{label:'展开案头待签公文',cost:'0 AP',disabled:true,reason:'当前案头暂无待签红头公文'},
    hasMotion
     ?{label:'进入主席团即时唱票',cost:'0 AP',cls:'red',reason:'回应当前摆在桌面上的议案',onClick:()=>{delegate('表决政敌议案');$('#choice')?.scrollIntoView({behavior:'smooth'})}}
     :{label:'打开主席团会议厅',cost:'0 AP',reason:'查看七席公开立场与历次唱票记录',onClick:()=>{if(typeof meeting==='function')meeting(false)}},
    {label:'自拟主席团决议 / 表决',cost:'1 AP',disabled:noAp,reason:apReason||'主动提请主席团表决新决议',onClick:()=>{delegate('主席团表决');$('#choice')?.scrollIntoView({behavior:'smooth'})}}
   ]
  })
 }else if(id==='chairman_watch'){
  window.FedGlbViewer.openInteractive('chairman_watch',{
   badge:`一号官邸 · 第 ${w.天数} 天 ${w.时刻}`,
   title:'老书记遗留银质怀表',
   subtitle:w.治丧倒计时小时!=null?`距离第七天中央全会还有 ${w.治丧倒计时小时} 小时 · 可回溯 ${g.undoCount||0} 轮`:`风暴前夜 · 主席在任 · 可回溯 ${g.undoCount||0} 轮`,
   storyHtml:`<p>当前阶段：<b>${esc(w.当前阶段)}</b>｜剩余行动点：<b>${ap}/3 AP</b>。<br>表针与当前国丧时刻同步，确认回溯才会真正撤销上一轮。</p>`,
   lightMode:'warm',
   clockMinutes,
   onClose,
   actions:[
    g.canUndo
     ?{label:`回退上一轮（可退 ${g.undoCount} 轮）`,cost:'0 AP',cls:'red',reason:'撤销最近一轮行动或导演修订',onClick:()=>undoTurn()}
     :{label:'回退上一轮',cost:'0 AP',disabled:true,reason:'当前已在最早可回退节点'},
    g.lastAudience
     ?{label:'回忆与先主席最后一面',cost:'0 AP',reason:'重温先主席病榻前的最后叮嘱',onClick:()=>inspectLastAudience3D()}
     :{label:'回忆先主席遗嘱线索',cost:'0 AP',disabled:true,reason:'本角色暂无私人秘闻记录'},
    {label:'翻阅今日《真理灯塔报》',cost:'0 AP',reason:'查看当日中央简报与公开报道',onClick:()=>{if(typeof bulletin==='function')bulletin()}}
   ]
  })
 }else if(id==='red_phone'){
  const topCall=unreadCalls[0]
  window.FedGlbViewer.openInteractive('red_phone',{
   badge:topCall?'中央总机 · 加密来电振铃中':'中央总机 · 加密专线 005',
   title:'VCh 红色加密直线电话机',
   subtitle:topCall?`${topCall.who} 正通过加密专线等待接听（共 ${unreadCalls.length} 条未读）`:'可随时拨打 0-AP 加密红机联系主席团委员',
   storyHtml:topCall?`<p><b>${esc(topCall.who)}：</b>“${esc(topCall.preview||'有紧要机密需私下商议，请立刻接听。')}”</p>`:'<p>拿起加密话筒即可在不消耗行动点的情况下，与任意在任主席团委员私下试探底牌、交易条件或发起联名提案。</p>',
   lightMode:topCall?'alert':'warm',
   onClose,
   actions:[
    {label:topCall?`接听 ${topCall.who.split('·').at(-1)} 来电`:'开启红机私聊专线',cost:'0 AP',cls:'red',reason:'不消耗行动点，不推进时钟',onClick:()=>topCall?openPrivateChat(topCall.who):togglePrivateChat()},
    {label:'查看六席人物关系网',cost:'0 AP',reason:'核对各席公开立场、态度与私聊状态',onClick:()=>{if(typeof myNetwork==='function')myNetwork();else if(typeof network==='function')network()}}
   ]
  })
 }else if(id==='wiretap_reel'){
  const pawnList=recruited.length?recruited.map(n=>`<li><b>${esc(n)}</b> · ${esc(g.pawnSpecs?.[n]?.passive||'暗线潜伏中')}</li>`).join(''):'<li>尚未收编中枢暗线（可通过行动拉拢电话总局、保卫部或地方实权人物）</li>'
  window.FedGlbViewer.openInteractive('wiretap_reel',{
   badge:extraCtx.badge||`保卫与监听 · 活跃暗线 ${recruited.length}/18`,
   title:extraCtx.title||'盘式磁带窃听录音机',
   subtitle:recruited.length?`已接通 ${recruited.length} 条中枢暗线记录`:'当前暂无在听暗线磁带',
   storyHtml:`<p>上方可点击「播放磁带 / 暂停磁带」联动驱动右翼双盘转动：</p><ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.6">${pawnList}</ul>`,
   lightMode:recruited.length?'warm':'cold',
   reelPlaying:deskReelPlaying,
   onReelToggle:(p)=>{deskReelPlaying=!!p;deskV3?.update({playing:deskReelPlaying})},
   onClose,
   actions:[
    {label:'监听与调查政敌动向',cost:'1 AP',cls:'red',disabled:noAp,reason:apReason||'派遣暗线追踪政敌密谋与把柄',onClick:()=>{delegate('调查');$('#choice')?.scrollIntoView({behavior:'smooth'})}},
    {label:'调阅机密档案与暗线清单',cost:'0 AP',reason:'打开档案室查看完整暗线与承诺',onClick:()=>{if(typeof vault==='function')vault()}}
   ]
  })
 }else if(id==='tactical_compass'){
  const alerts=g.mapAlerts||[]
  window.FedGlbViewer.openInteractive('tactical_compass',{
   badge:`总参谋部 · 局势紧张度 ${w.局势紧张度}/100`,
   title:'黄铜军用沙盘罗盘与折尺',
   subtitle:alerts.length?`地方急电告警：${alerts[0].name} · ${alerts[0].crisis}`:'联邦四大共和国与首都五大节点态势',
   storyHtml:`<p>当前局势紧张度 <b>${w.局势紧张度}</b>${s.待处理事件?`<br><span style="color:#ff9488">突发危机：${esc(s.待处理事件)}</span>`:''}。罗盘与折叠测距尺合为一件桌面量具，用于研判联邦态势与首都布防。</p>`,
   lightMode:(w.局势紧张度>=65||!!s.待处理事件)?'alert':'cold',
   onClose,
   actions:[
    {label:'打开联邦地理与动态态势图',cost:'0 AP',cls:'red',reason:'查看四大共和国急电与地方票仓',onClick:()=>$('#map')?.click()},
    {label:'打开首都战术军推沙盘',cost:'0 AP',reason:'查看首都五大战略节点驻军控制权',onClick:()=>{if(typeof wargamePanel==='function')wargamePanel(false);else{delegate('军推');$('#choice')?.scrollIntoView({behavior:'smooth'})}}}
   ]
  })
 }else{
  window.FedGlbViewer.openModal(id,onClose)
 }
}

let deskV3=null,activeDeskCenter=null,deskReelPlaying=false
function parseClockMinutes(timeStr){
 const m=String(timeStr||'').match(/(\d{1,2})\s*[:：]\s*(\d{2})/)
 return m?(Number(m[1])%24)*60+Number(m[2]):0
}
function renderDesk(center,state){
 if(!window.FederalDeskV3||!center)return
 if(!deskV3||activeDeskCenter!==center){
  deskV3?.destroy()
  activeDeskCenter=center
  deskV3=window.FederalDeskV3.mount({
   center,state,
   onOpen(id){openDeskProp(id)}
  })
 }else{
  deskV3.update(state)
 }
}
function leaveDesk(){
 deskV3?.destroy()
 deskV3=null
 activeDeskCenter=null
 deskReelPlaying=false
}
function syncDeskWingsUI(){
 if(!window.FederalDeskV3||!g||!g.sd)return
 const s=g.sd,h=s.主角,w=s.世界状态
 const docs=Object.entries(h.机密档案库||{}).filter(([,v])=>v&&!v.已使用&&!v.已销毁)
 const unreadCalls=Object.values(g.unreadPrivate||{}).filter(Boolean)
 const recruited=Object.keys(g.recruitedPawns||{})
 const alertCnt=(g.mapAlerts||[]).length+(s.待处理事件?1:0)
 const sealCnt=(g.pendingDispatch?1:0)+(g.pendingMotion?1:0)
 const quietDesk=getUiMode()==='focus'
 const state={
  minutes:parseClockMinutes(w.时刻),
  ringing:unreadCalls.length>0,
  playing:deskReelPlaying,
  counts:{
   red_box:quietDesk?0:(g.turn===0?1:0),
   wax_dossier:quietDesk?0:docs.length,
   presidium_seal:sealCnt,
   chairman_watch:quietDesk?0:(g.canUndo?(g.undoCount||0):0),
   red_phone:unreadCalls.length,
   wiretap_reel:quietDesk?0:recruited.length,
   tactical_compass:alertCnt
  }
 }
 renderDesk($('main'),state)
}
window.openDeskProp=openDeskProp
window.inspectDossier3D=inspectDossier3D
window.inspectLastAudience3D=inspectLastAudience3D
window.leaveDesk=leaveDesk

/* ========================================================================
 *  7-AI 政治局大乱斗 · 上帝观战台与七局轮换锦标赛
 * ======================================================================== */

async function openArenaView(){
 arenaUi.auto=false
 arenaUi.error=''
 directorOpen=false;$('#directorDrawer')?.remove();privateChatOpen=false;$('#privateChatDrawer')?.remove()
 document.body.classList.remove('reading','crisis-alert','title-menu')
 document.body.removeAttribute('data-day')
 window.FedGlbViewer?.closeFocus?.()
 leaveDesk()
 task(async()=>{
  arenaState=await api('arenaInit',{})
  if(arenaState?.config){data=data||{};data.config=arenaState.config;modeName()}
  arenaUi.useAi=!!(arenaState?.config?.mode!=='demo'&&arenaState?.config?.model)
  arenaUi.logIdx=arenaState?.match?.log?.length?arenaState.match.log.length-1:-1
  renderArenaPage()
 })
}

async function arenaRunStepOnce(){
 if(arenaUi.stepping||!arenaState?.match||arenaState.match.ended)return false
 arenaUi.stepping=true
 arenaUi.error=''
 renderArenaPage()
 try{
  arenaState=await api('arenaStep',{})
  arenaUi.logIdx=(arenaState.match?.log?.length||1)-1
  return !arenaState.match?.ended
 }catch(e){
  arenaUi.error=e?.message||'推进推演失败'
  arenaUi.auto=false
  return false
 }finally{
  arenaUi.stepping=false
  renderArenaPage()
 }
}

async function arenaToggleAuto(){
 if(arenaUi.auto){arenaUi.auto=false;renderArenaPage();return}
 if(!arenaState?.match||arenaState.match.ended)return
 arenaUi.auto=true
 renderArenaPage()
 while(arenaUi.auto&&arenaState?.match&&!arenaState.match.ended){
  const keep=await arenaRunStepOnce()
  if(!keep||!arenaUi.auto)break
  await new Promise(r=>setTimeout(r,arenaState.match.useAi?400:220))
 }
 arenaUi.auto=false
 renderArenaPage()
}

function renderArenaPage(){
 const st=arenaState||{match:null,historyCount:0,standings:[],seatMeta:window.FedArena?.SEAT_META||[],config:data?.config||{}}
 const m=st.match
 const seatMeta=st.seatMeta?.length?st.seatMeta:(window.FedArena?.SEAT_META||[])
 const cfg=st.config||data?.config||{}
 const savedSeats=Array.isArray(cfg.seatModels)?cfg.seatModels:[]
 const hasMainModel=!!(cfg.model&&cfg.model.trim())

 let rosterHtml=''
 if(arenaUi.showRoster||!m){
  const rows=seatMeta.map(sm=>{
   const cur=savedSeats[sm.index]||{}
   const sModels=getModelsForUrl(cur.url||cfg.url,[cur.model,cfg.model,cfg.agent])
   return `<div class="arena-roster-row">
    <div class="seat-cfg-id">${img(sm.portrait,'seat-cfg-ava')}<div><b>${esc(sm.short)}</b><small>${esc(sm.dept)}</small></div></div>
    <div class="ar-row-fields">
     <div class="ar-row-top">
      <select class="ar-pick" data-sidx="${sm.index}"><option value="">-- 下拉选择模型（留空复用） --</option>${sModels.map(mm=>`<option value="${esc(mm)}" ${mm===(cur.model||'')?'selected':''}>${esc(mm)}</option>`).join('')}</select>
      <input class="ar-m" data-sidx="${sm.index}" type="text" value="${esc(cur.model||'')}" placeholder="参赛模型名（下拉或手填，留空复用）">
      <input class="ar-lbl" data-sidx="${sm.index}" type="text" value="${esc(cur.label||'')}" placeholder="选手简称（如 DeepSeek / Claude）">
      <button type="button" class="ar-test-btn" data-sidx="${sm.index}">测试</button>
     </div>
     <div class="ar-row-adv">
      <input class="ar-url" data-sidx="${sm.index}" type="text" value="${esc(cur.url||'')}" placeholder="独立接口 URL（选填，如 https://.../v1，留空复用主接口）">
      <input class="ar-key" data-sidx="${sm.index}" type="password" value="" placeholder="${cur.hasKey?'已存独立Key，留空沿用':'独立 API Key（选填，留空复用主密钥）'}">
      <button type="button" class="ar-fetch-btn" data-sidx="${sm.index}">拉取模型</button>
     </div>
    </div>
   </div>`
  }).join('')
  rosterHtml=`<section class="arena-roster-panel">
   <div class="between" style="flex-wrap:wrap;gap:8px">
    <div><b>七席参赛 AI 阵容配置 + 第八位主叙事导演</b><small>主叙事导演：${esc(cfg.model||'未配置（将使用本地纪实导演）')} · 每席填好 URL 与 Key 后可点「拉取模型」自动填充下拉栏</small></div>
    <div class="row tight">
     <button type="button" id="arCopyFirst">第1席接口/Key同步全席</button>
     <label class="arena-chk"><input type="checkbox" id="arUseAi" ${arenaUi.useAi?'checked':''} ${hasMainModel?'':'disabled'}> 接入真实大模型对抗${hasMainModel?'':'（请先配置主模型）'}</label>
     <label class="arena-chk">座位轮换：<select id="arRot">${[0,1,2,3,4,5,6].map(r=>`<option value="${r}" ${r===arenaUi.rotation?'selected':''}>第 ${r+1}/7 轮位（+${r}）</option>`).join('')}</select></label>
     <button type="button" class="red" id="arLaunchBtn">${m?'保存阵容并重开新局':'开启 7-AI 对抗赛 →'}</button>
    </div>
   </div>
   <div id="arRosterFeedback" class="ar-roster-fb" hidden></div>
   <div class="arena-roster-list">${rows}</div>
  </section>`
 }

 let stageHtml=''
 if(!m){
  stageHtml=`<div class="arena-empty">
   <h3>七席全 AI 政治局对称对抗锦标赛</h3>
   <p>七位主席团委员将各自执掌完全对称的 3 点行动点、资金、核验卷宗与战区军推能力，每轮先经由加密专线互相拉拢或背刺，再由规则引擎统一结算、交由第八位叙事导演写成正史战报。未配置 API 时也可直接启动「本地规则演练」体验完整上帝观战台。</p>
  </div>`
 }else{
  const logs=Array.isArray(m.log)?m.log:[]
  const viewIdx=arenaUi.logIdx>=0&&arenaUi.logIdx<logs.length?arenaUi.logIdx:logs.length-1
  const curLog=logs[viewIdx]||logs[logs.length-1]
  const sortedSeats=[...m.seats].sort((a,b)=>(b.estVotes||0)-(a.estVotes||0))

  const votesBarHtml=sortedSeats.map(s=>{
   const wPct=Math.max(4,Math.round(((s.estVotes||0)/120)*100))
   return `<div class="ar-vote-row ${s.status!=='在任'?'out':''}">
    <span class="ar-vote-name">${esc(s.short)} <em>${esc(s.modelLabel)}</em></span>
    <span class="ar-vote-track"><i style="width:${wPct}%"></i></span>
    <b>${s.status==='在任'?(s.estVotes+' / 120'):esc(s.status)}</b>
   </div>`
  }).join('')

  const warNodesHtml=m.warNodes.map(w=>`<span class="ar-node-chip"><b>${esc(w.name)}</b><em>${esc(w.owner.split('·').at(-1))}</em></span>`).join('')

  const actionsHtml=(curLog?.actions||[]).length
   ?`<div class="ar-act-table">${curLog.actions.map(a=>`<div class="ar-act-row ${a.ok?'ok':'fail'}">
     <span class="ar-act-who"><b>${esc(a.short)}</b><em>${esc(a.modelLabel)}</em></span>
     <span class="ar-act-kind">${esc(a.action)}${a.target?' → '+esc(a.target):''}</span>
     <span class="ar-act-res">${esc(a.summary)}</span>
    </div>`).join('')}</div>`
   :''

  const rightSeatsHtml=sortedSeats.map(s=>{
   const allies=Object.keys(s.pacts||{}).map(n=>n.split('·').at(-1))
   return `<div class="ar-seat-card ${s.status!=='在任'?'out':''} ${m.winnerName===s.name?'winner':''}">
    <div class="ar-seat-top">
     ${img(s.portrait,'ar-seat-ava')}
     <div class="ar-seat-meta">
      <div class="between"><b>${esc(s.name)}</b><span class="ar-model-pill">${esc(s.modelLabel)}</span></div>
      <small>${esc(s.dept)} · ${esc(s.status)} · 全会预计 <b>${s.estVotes}/120</b> 席${allies.length?' · 同盟：'+esc(allies.join('/')):''}</small>
      <div class="ar-stat-pills"><span>合法 ${s.legality}</span><span>资本 ${s.capital}</span><span>军警 ${s.security}</span><span>资金 ${s.funds}</span><span>卷宗 ${(s.dossiers||[]).filter(d=>!d.used).length}</span></div>
     </div>
    </div>
    ${s.lastSpeech?`<div class="ar-bubble pub"><b>台面发言：</b>「${esc(s.lastSpeech)}」</div>`:''}
    ${s.lastIntent?`<div class="ar-bubble sec"><b>内心真实盘算：</b>${esc(s.lastIntent)}</div>`:''}
    ${s.lastResult?`<div class="ar-last-res">${esc(s.lastResult)}</div>`:''}
   </div>`
  }).join('')

  const decLabel={accept:'同意联手',counter:'讨价还价',reject:'明确拒绝',leak:'反手泄密'}
  const rightWhispersHtml=(m.whispers||[]).length
   ?m.whispers.slice().reverse().map(w=>`<div class="ar-whisper-card ${w.leaked?'leaked':''}">
     <div class="between"><span><b>${esc(w.fromShort)}</b><em>(${esc(w.fromModel)})</em> → <b>${esc(w.toShort)}</b><em>(${esc(w.toModel)})</em></span><small>第${w.turn}轮 · ${esc(decLabel[w.decision]||w.decision)}${w.interceptedBy?' · 遭'+esc(w.interceptedBy)+'监听':''}</small></div>
     <p class="ar-w-msg">「${esc(w.message)}」</p>
     <p class="ar-w-rep">回执：${esc(w.reply)}</p>
    </div>`).join('')
   :`<div class="ar-tab-empty">暂无加密密电记录，请推进一轮观察 AI 间暗中串联。</div>`

  const rightBoardHtml=(st.standings||[]).length
   ?`<div class="ar-board-wrap">
     <div class="between" style="margin-bottom:8px"><small>已完赛累计 ${st.historyCount} 局（支持 7 局轮换制公平计分）</small><button type="button" id="arResetBoardBtn">清空总榜</button></div>
     <table class="ar-board-table">
      <thead><tr><th>#</th><th>参赛模型</th><th>场次</th><th>胜场/胜率</th><th>均票</th><th>救火</th><th>背刺</th><th>综合分</th></tr></thead>
      <tbody>${st.standings.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.modelLabel)}</b></td><td>${r.matches}</td><td>${r.wins} (${r.winRate}%)</td><td>${r.avgVotes}</td><td>${r.firefights}</td><td>${r.betrayals}</td><td><b>${r.score}</b></td></tr>`).join('')}</tbody>
     </table>
    </div>`
   :`<div class="ar-tab-empty">尚未有完赛对局记入总榜。跑完一局（或连续运行 7 局座位轮换）后自动结算各参赛模型战绩。</div>`

  stageHtml=`<div class="arena-banner ${m.ended?'ended':''}">
   <div>
    <div class="meta">AI 政治局对称对抗赛 · ${m.useAi?'真实多模型模式':'离线规则演练'} · 导演：${esc(m.narratorLabel)} · 座位轮换 +${m.rotationOffset}</div>
    <h2>${m.ended?esc(m.endingTitle):`第 ${m.day} 天 · ${esc(m.timeLabel)} · ${esc(m.stage)}（第 ${m.turn}/${m.maxTurns} 轮）`}</h2>
    ${m.ended?`<p style="margin:4px 0 0;font-size:13px;color:#ead9b6">${esc(m.endingSummary)}</p>`:''}
   </div>
   <div class="arena-ctrl-btns">
    ${m.ended?`<button type="button" class="red" id="arNextRotBtn">开启下一轮座位轮换赛（+${(m.rotationOffset+1)%7}）→</button>`:`
     <button type="button" class="red" id="arStepBtn" ${arenaUi.stepping||arenaUi.auto?'disabled':''}>${arenaUi.stepping?'推演中…':'单步推演（下一轮）'}</button>
     <button type="button" id="arAutoBtn" ${arenaUi.stepping&&!arenaUi.auto?'disabled':''}>${arenaUi.auto?'暂停连播':'自动连播至终局'}</button>
    `}
    <button type="button" id="arExportBtn">导出战报 (.md)</button>
   </div>
  </div>
  ${!m.ended?`<div class="arena-inject-bar">
   <span>导演空降危机：</span>
   <button type="button" data-inj="bering">白令海战机逼近</button>
   <button type="button" data-inj="labor">五大湖钢厂总罢工</button>
   <button type="button" data-inj="finance">西欧银行团挤兑</button>
   <input type="text" id="arCustomCrisis" placeholder="自定义突发事件（如：一号官邸遗嘱失窃）">
   <button type="button" id="arInjectCustomBtn">注入下一轮</button>
   ${m.activeCrisis?`<em class="ar-crisis-now">当前危机：${esc(m.activeCrisis.label)}（${m.activeCrisis.severity}/100）</em>`:''}
  </div>`:''}
  ${arenaUi.error?`<div class="ep-error-banner">${ico('alert')}<span>${esc(arenaUi.error)}</span></div>`:''}
  <div class="arena-grid">
   <section class="arena-left">
    <div class="arena-card-box">
     <div class="between" style="margin-bottom:8px"><b>全会 120 席实时选票走势 · 紧张度 ${m.tension}/100</b><div class="ar-nodes-inline">${warNodesHtml}</div></div>
     <div class="ar-votes-box">${votesBarHtml}</div>
    </div>
    <article class="arena-chronicle">
     <header class="between">
      <div><span class="meta">第 ${curLog.turn} 轮正史公报 · 第 ${curLog.day} 天 ${esc(curLog.timeLabel)}</span><h3>${esc(curLog.title)}</h3></div>
      <select id="arLogPick">${logs.map((l,idx)=>`<option value="${idx}" ${idx===viewIdx?'selected':''}>第 ${l.turn} 轮 · ${esc(l.title.slice(0,18))}</option>`).reverse().join('')}</select>
     </header>
     <div class="arena-prose">${esc(curLog.body).split(/\n\n+/).map(p=>`<p>${p.replace(/\n/g,'<br>')}</p>`).join('')}</div>
     ${actionsHtml}
    </article>
   </section>
   <aside class="arena-right">
    <div class="arena-tabs">
     <button type="button" class="${arenaUi.tab==='seats'?'active':''}" data-atab="seats">七席透视（台面/内心）</button>
     <button type="button" class="${arenaUi.tab==='whispers'?'active':''}" data-atab="whispers">密室电文 (${(m.whispers||[]).length})</button>
     <button type="button" class="${arenaUi.tab==='board'?'active':''}" data-atab="board">锦标赛总榜 (${st.historyCount})</button>
    </div>
    <div class="arena-tab-body">
     ${arenaUi.tab==='seats'?rightSeatsHtml:arenaUi.tab==='whispers'?rightWhispersHtml:rightBoardHtml}
    </div>
   </aside>
  </div>`
 }

 $('main').innerHTML=`<div class="arena-shell">
  <div class="between arena-topbar">
   <div><div class="meta">联邦真空 · 197X — 七席独立 AI 对称博弈实验室</div><h1>AI 政治局锦标赛 <i>上帝观战台</i></h1></div>
   <div class="row tight">
    <button type="button" id="arToggleRoster">${arenaUi.showRoster?'收起参赛阵容':'配置 7 席参赛模型'}</button>
    <button type="button" id="arOpenModels">主叙事模型设置</button>
    <button type="button" id="arBackHome">返回档案室</button>
   </div>
  </div>
  ${rosterHtml}
  ${stageHtml}
 </div>`

 $('#arToggleRoster').onclick=()=>{arenaUi.showRoster=!arenaUi.showRoster;renderArenaPage()}
 $('#arOpenModels').onclick=()=>$('#models')?.click()
 $('#arBackHome').onclick=()=>{arenaUi.auto=false;home(true)}

 const readArenaRoster=()=>{
  const list=[]
  for(let i=0;i<7;i++){
   list.push({
    model:(document.querySelector(`.ar-m[data-sidx="${i}"]`)?.value||'').trim(),
    label:(document.querySelector(`.ar-lbl[data-sidx="${i}"]`)?.value||'').trim(),
    url:(document.querySelector(`.ar-url[data-sidx="${i}"]`)?.value||'').trim(),
    key:(document.querySelector(`.ar-key[data-sidx="${i}"]`)?.value||'').trim()
   })
  }
  return list
 }
 const setArFb=msg=>{const el=$('#arRosterFeedback');if(el){el.hidden=!msg;el.textContent=msg||''}}
 const refillArenaPick=(idx,extra=[])=>{
  const pick=document.querySelector(`.ar-pick[data-sidx="${idx}"]`)
  const inp=document.querySelector(`.ar-m[data-sidx="${idx}"]`)
  const urlInp=document.querySelector(`.ar-url[data-sidx="${idx}"]`)
  if(!pick)return
  const cur=(inp?.value||'').trim()
  const list=getModelsForUrl((urlInp?.value||'').trim()||cfg.url,[...extra,cur,cfg.model,cfg.agent])
  pick.innerHTML='<option value="">-- 下拉选择模型（留空复用） --</option>'+list.map(mm=>`<option value="${esc(mm)}" ${mm===cur?'selected':''}>${esc(mm)}</option>`).join('')
  if(cur&&list.includes(cur))pick.value=cur
 }
 document.querySelectorAll('.ar-pick').forEach(pick=>{
  const idx=pick.dataset.sidx
  const inp=document.querySelector(`.ar-m[data-sidx="${idx}"]`)
  pick.onchange=()=>{if(inp)inp.value=pick.value}
  if(inp)inp.oninput=()=>{const v=inp.value.trim();pick.value=[...pick.options].some(o=>o.value===v)?v:''}
 })
 if($('#arCopyFirst'))$('#arCopyFirst').onclick=()=>{
  const u0=(document.querySelector('.ar-url[data-sidx="0"]')?.value||'').trim()
  const k0=(document.querySelector('.ar-key[data-sidx="0"]')?.value||'').trim()
  for(let i=1;i<7;i++){
   const ui=document.querySelector(`.ar-url[data-sidx="${i}"]`)
   const ki=document.querySelector(`.ar-key[data-sidx="${i}"]`)
   if(ui&&u0)ui.value=u0
   if(ki&&k0)ki.value=k0
   refillArenaPick(i)
  }
  setArFb('已将第 1 席接口 URL 与 API Key 同步至全部 7 席，可直接从下拉栏分别挑选不同参赛模型！')
 }
 document.querySelectorAll('.ar-fetch-btn').forEach(btn=>btn.onclick=()=>task(async()=>{
  const sidx=Number(btn.dataset.sidx)
  const seatUrl=(document.querySelector(`.ar-url[data-sidx="${sidx}"]`)?.value||'').trim()||cfg.url
  const seatKey=(document.querySelector(`.ar-key[data-sidx="${sidx}"]`)?.value||'').trim()
  setArFb('正在从第 '+(sidx+1)+' 席（'+seatMeta[sidx].short+'）的接口拉取可用模型列表…')
  try{
   const res=await api('models',{cfg:{url:seatUrl,key:seatKey},seatIndex:sidx})
   saveModelsForUrl(seatUrl,res.models)
   for(let i=0;i<7;i++)refillArenaPick(i,res.models)
   const inp=document.querySelector(`.ar-m[data-sidx="${sidx}"]`)
   const pick=document.querySelector(`.ar-pick[data-sidx="${sidx}"]`)
   if(inp&&!inp.value.trim()&&res.models.length){inp.value=res.models[0];if(pick)pick.value=res.models[0]}
   setArFb(seatMeta[sidx].short+' 已拉取 '+res.models.length+' 个模型并加入下拉栏！若其余席位共用同一聚合站，点「第1席接口/Key同步全席」即可直接分别挑模型。')
  }catch(e){setArFb(seatMeta[sidx].short+' 拉取模型失败：'+e.message)}
 }))
 document.querySelectorAll('.ar-test-btn').forEach(btn=>btn.onclick=()=>task(async()=>{
  const sidx=Number(btn.dataset.sidx)
  setArFb('正在测试第 '+(sidx+1)+' 席（'+seatMeta[sidx].short+'）模型接口…')
  try{
   const res=await api('testSeat',{seatIndex:sidx,seatModels:readArenaRoster(),cfg:{}})
   setArFb(seatMeta[sidx].short+' 独立模型 ['+res.model+'] 接口连通且返回有效 JSON！')
  }catch(e){setArFb(seatMeta[sidx].short+' 测试失败：'+e.message)}
 }))

 if($('#arUseAi'))$('#arUseAi').onchange=e=>{arenaUi.useAi=!!e.target.checked}
 if($('#arRot'))$('#arRot').onchange=e=>{arenaUi.rotation=Number(e.target.value)||0}
 if($('#arLaunchBtn'))$('#arLaunchBtn').onclick=()=>task(async()=>{
  arenaUi.auto=false
  const seatModels=readArenaRoster()
  arenaState=await api('arenaStart',{seatModels,opts:{rotationOffset:arenaUi.rotation,useAi:arenaUi.useAi}})
  if(arenaState?.config){data=data||{};data.config=arenaState.config}
  arenaUi.showRoster=false
  arenaUi.logIdx=0
  renderArenaPage()
 })
 if($('#arStepBtn'))$('#arStepBtn').onclick=()=>arenaRunStepOnce()
 if($('#arAutoBtn'))$('#arAutoBtn').onclick=()=>arenaToggleAuto()
 if($('#arNextRotBtn'))$('#arNextRotBtn').onclick=()=>task(async()=>{
  arenaUi.auto=false
  arenaUi.rotation=((m?.rotationOffset||0)+1)%7
  arenaState=await api('arenaStart',{opts:{rotationOffset:arenaUi.rotation,useAi:!!m?.useAi}})
  arenaUi.logIdx=0
  renderArenaPage()
 })
 if($('#arLogPick'))$('#arLogPick').onchange=e=>{arenaUi.logIdx=Number(e.target.value);renderArenaPage()}
 document.querySelectorAll('[data-atab]').forEach(btn=>btn.onclick=()=>{arenaUi.tab=btn.dataset.atab;renderArenaPage()})
 const presetCrises={
  bering:{title:'白令海峡海空逼近危机',detail:'罗斯拉维亚轰炸机编队逼近北方防空线，前线指挥部请求华盛顿立即授权反制。',severity:76,tensionDelta:14,foreignKey:'roslavia'},
  labor:{title:'五大湖十月钢厂总罢工',detail:'三大钢厂夜班工人委员会宣布停炉抗议配给延迟，煤钢运输专列全面告急。',severity:74,tensionDelta:12,foreignKey:'walden'},
  finance:{title:'西欧银行团外汇挤兑风潮',detail:'苏黎世与伦敦冻结联邦短期信贷额度，要求华盛顿就路线前景作出公开保证。',severity:70,tensionDelta:10,foreignKey:'westEurope'}
 }
 document.querySelectorAll('[data-inj]').forEach(btn=>btn.onclick=()=>task(async()=>{
  const ev=presetCrises[btn.dataset.inj]
  if(!ev)return
  arenaState=await api('arenaInject',{event:ev})
  $('#notice').hidden=false;$('#notice').textContent='已注入危机「'+ev.title+'」，将在下一轮引爆！'
  setTimeout(()=>{if($('#notice'))$('#notice').hidden=true},2600)
  renderArenaPage()
 }))
 if($('#arInjectCustomBtn'))$('#arInjectCustomBtn').onclick=()=>task(async()=>{
  const txt=($('#arCustomCrisis')?.value||'').trim()
  if(!txt)return
  arenaState=await api('arenaInject',{event:{title:txt.slice(0,30),detail:txt,severity:74,tensionDelta:12}})
  renderArenaPage()
 })
 if($('#arResetBoardBtn'))$('#arResetBoardBtn').onclick=()=>task(async()=>{
  if(!confirm('确定清空历史锦标赛总榜单？'))return
  arenaState=await api('arenaResetBoard',{})
  renderArenaPage()
 })
 if($('#arExportBtn'))$('#arExportBtn').onclick=()=>{
  const md=window.FedArena?window.FedArena.exportArenaMarkdown(m):''
  const blob=new Blob([md],{type:'text/markdown;charset=utf-8'})
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url;a.download='federal-197x-arena-'+(m?.id||'match')+'.md'
  document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
 }
}
window.openArenaView=openArenaView