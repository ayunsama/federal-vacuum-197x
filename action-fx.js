/* Transient presentation only. Never mutate the campaign or resubmit a command. */
(() => {
'use strict'
const modes=['标准','静音','简约','关闭']
let mode=0, audio, active, origin
try{mode=Math.max(0,modes.indexOf(localStorage.getItem('fv.feedback')))}catch{}
const reduced=()=>mode===2||matchMedia('(prefers-reduced-motion: reduce)').matches
const records=new WeakMap()
const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const short=n=>String(n||'').split('·').at(-1)
function sound(note,duration=.12){
 if(mode!==0||!window.AudioContext)return
 try{
  audio ||= new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
  const at=audio.currentTime, osc=audio.createOscillator(),gain=audio.createGain()
  osc.type='triangle'
  osc.frequency.setValueAtTime(note,at)
  osc.frequency.exponentialRampToValueAtTime(note*.44,at+duration)
  gain.gain.setValueAtTime(.14,at)
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(gain).connect(audio.destination)
  osc.start();osc.stop(at+duration)
 }catch{}
}
function settings(){
 return `<button type="button" data-af-mode title="切换行动反馈 · 标准含音效 / 静音 / 简约 / 关闭">反馈 · ${modes[mode]}</button>`
}
function clear(){
 if(!active)return
 active.jobs.forEach(clearTimeout)
 active.el.remove()
 active=null
}
document.addEventListener('pointerdown',()=>{if(active&&!active.pending)clear()},true)
document.addEventListener('click',e=>{
 origin={x:e.clientX,y:e.clientY,time:performance.now()}
 const btn=e.target.closest('[data-af-mode]')
 if(btn){
  clear()
  mode=(mode+1)%modes.length
  try{localStorage.setItem('fv.feedback',modes[mode])}catch{}
  btn.textContent='反馈 · '+modes[mode]
  sound(500)
  return
 }
 if(mode===3)return
 const replay=e.target.closest('[data-af-replay]')
 if(replay){
  if(active?.pending)return
  const r=records.get(g.log[currentLogIndex])
  if(r){const t=show(r,true);settle(t,r)}
  return
 }
 const card=e.target.closest('.hero-skill-card,[data-tactic],.opt,.qa-pill')
 if(card&&!card.disabled&&!reduced()){
  card.animate([{scale:'.95',filter:'brightness(1.6)'},{scale:'1.025'},{scale:'1'}],{duration:260})
  sound(530,.075)
 }
},true)
function begin(op,a,g,people){
 if(mode===3)return
 const hero=g.sd.主角.姓名
 const kind=op==='privateChat'?'红机密谈':op==='dispatch'?'公文签批':a.kind
 const who=kind==='人事任命'?a.nominee:kind==='接触配角'?a.other:
  /^(技能|先攻|隔离审查|调查政敌|红机密谈|议场发言|起草修正案|缔结同盟|游说委员|交易卷宗)$/.test(kind)?a.who:''
 const skill=kind==='技能'?a.skill:''
 const m=g.sd.主席团成员?.[who]
 const r={before:estimate(g),kind,hero,people,skill,who,title:skill||a.opCase||kind,
  subject:who||a.node||a.file||a.region||(kind==='拉拢票仓'?a.bloc:''),pact:!!g.pacts?.[who],plot:m?.阴谋进度,att:m?.对玩家态度,state:m?.状态,
  time:g.sd.世界状态.时刻,count:g.log.length,turn:g.turn,action:a.action}
 return show(r)
}
function face(r,who){
 const id=r.people.find(p=>p.姓名===who)?.id
 return id?`<img src="img/${safe(id)}.png" alt="">`:''
}
function destination(r){
 const icon=/表决|任命/.test(r.kind)?'vote':/休整|前夜/.test(r.kind)?'watch':/卷宗|专案/.test(r.kind)?'dossier':r.kind==='军推'?'map':r.kind==='公文签批'?'pen':'seal'
 return face(r,r.who)||`<img class="af-icon" src="art197x/icons/${icon}.svg" alt="">`
}
// A flight always starts from a visible card, or from the issuing control.
function center(node){
 const b=node?.getBoundingClientRect()
 if(!b||!b.width||!b.height||b.bottom<=0||b.top>=innerHeight||b.right<=0||b.left>=innerWidth)return null
 return {x:b.left+b.width/2,y:b.top+b.height/2}
}
function later(t,ms,fn){
 t.jobs.push(setTimeout(()=>{if(active===t)fn()},ms))
}
function estimate(g){
 if(g.eve?.active||g.endgameCoup?.active)return null
 return typeof plenumEstimate==='function'?plenumEstimate(g):g.plenumPreview?.estYes
}
function docket(r){
 return `<div class="af-document"><em>中央书记处</em><strong>${safe(r.title)}</strong>
 <svg viewBox="0 0 120 48" aria-hidden="true"><path pathLength="1" d="M9 36Q46 -14 39 11T16 39Q72 -4 53 24T74 18Q64 34 105 17L24 42"/></svg>
 <i></i></div>`
}
function show(r,replay=false){
 clear()
 const el=document.createElement('div')
 const full=!reduced()
 const paper=!r.skill&&/签批|议案|修正案|卷宗|表决|任命|专案|授权|审查|同盟|调查|红匣/.test(r.kind)
 el.className='af-stage'+(full?' af-scene':' af-quiet')+(paper?' af-paper':'')
 el.setAttribute('role','status')
 el.setAttribute('aria-live','polite')
 const art=full&&paper?docket(r):r.skill&&window.FedCombatFx?.art(r.skill)||face(r,r.hero)
 el.innerHTML=`<div class="af-source">${art||'令'}</div><div class="af-copy"><small>${safe(short(r.hero))}　／　${safe(r.title)}</small><strong>${safe(short(r.subject)||'中央书记处')}</strong><span>正在处理指令…</span></div><div class="af-target">${destination(r)}</div><div class="af-line"></div>`
 if(el.showPopover)el.popover='manual'
 document.body.append(el)
 if(el.showPopover)el.showPopover()
 const t=active={el,r,pending:true,at:performance.now(),jobs:[],replay,paper}
 if(full){
  const hand=!replay&&r.skill&&[...document.querySelectorAll('[data-tactic],.hero-skill-card')].find(n=>(n.dataset.tactic||n.dataset.skill)===r.skill&&center(n))
  const from=(hand&&center(hand))||(origin&&origin.y&&t.at-origin.time<1100&&origin)
  const card=el.firstElementChild,b=center(card)
  if(b&&from)card.animate([
   {transform:`translate(${from.x-b.x}px,${from.y-b.y}px) rotate(-12deg) scale(.62)`},
   {transform:'translateY(-12px) rotate(-5deg) scale(1.08)',offset:.78},
   {transform:'none'}],{duration:410,easing:'cubic-bezier(.18,.75,.35,1)'})
  later(t,1250,()=>{if(t.pending)el.classList.remove('af-scene')})
 }
 sound(310)
 return t
}
function respond(t,r){
 const {el}=t,target=el.querySelector('.af-target'),source=el.firstElementChild
 const miss=r.tone==='miss',strike=r.attack&&r.who!==r.hero
 const contact=strike?270:t.paper?480:180
 const seat=[...document.querySelectorAll('.rivals .line')].find(row=>r.who&&row.innerText.startsWith(short(r.who)))
 el.style.setProperty('--contact',contact+'ms')
 if(strike){
  const dx=target.offsetLeft-source.offsetLeft-source.offsetWidth*.65
  source.animate([{transform:'none'},{transform:'translate(-10%,8%) rotate(-13deg)',offset:.23},
   {transform:`translate(${dx}px,-6%) rotate(13deg) scale(1.08)`,offset:.5},
   {transform:`translate(${dx}px,-6%) rotate(13deg)`,offset:.56},{transform:'none'}],
   {duration:540,easing:'linear'})
  sound(460,.19)
 }
 if(miss)target.animate([{transform:'none'},{transform:'translate(14%,-18%) rotate(10deg)',opacity:.52},{transform:'none'}],{delay:Math.max(0,contact-170),duration:405})
 else if(strike)target.animate([{translate:'0'},{translate:'12px -3px',filter:'brightness(2.6)'},{translate:'-6px 2px'},{translate:'3px 0'},{translate:'0'}],{delay:contact,duration:300})
 const id=r.people.find(p=>p.姓名===r.who)?.id
 const mood=r.expression
 if(id&&mood&&window.FedMeta?.renderExprPortrait){
  target.insertAdjacentHTML('beforeend',window.FedMeta.renderExprPortrait(id,mood,'',r.who,'af-mood'))
 }
 later(t,contact,()=>{
  sound(miss?108:t.paper?146:230,.22)
  if(!t.replay)seat?.animate([{backgroundColor:miss?'#963f39':'#967747',translate:'-5px 0'},{backgroundColor:'transparent',translate:'0 0'}],{duration:1150})
  if(!miss)for(let i=0;i<14;i++){
   const p=document.createElement('i')
   target.append(p)
   p.animate([{transform:'none'},{transform:`rotate(${i*26}deg) translateX(${48+i%4*18}px)`,opacity:0}],{duration:490,fill:'both'})
  }
 })
 if(r.shift)later(t,contact+360,()=>ballots(t,r))
}
function ballots(t,r){
 const {el}=t,up=r.shift>0
 const track=!t.replay&&document.querySelector('.mandate-track')
 const visible=track&&center(track)&&track.getBoundingClientRect().bottom<el.getBoundingClientRect().top&&!document.querySelector('dialog[open]')
 const rail=document.createElement('div')
 rail.className='af-votes'
 rail.innerHTML=`<span>${r.ratified?'全会实得':'全会预计'}　${r.before} → ${r.after} 票</span><div><i></i></div>`
 el.append(rail)
 const bar=rail.querySelector('i')
 const a=center(el.querySelector('.af-target')),b=center(visible?track:bar.parentNode)
 const before=r.before/120*100+'%',after=r.after/120*100+'%'
 bar.style.width=after
 if(a&&b){
  const base=el.getBoundingClientRect()
  for(let i=0;i<Math.min(5,Math.abs(r.shift));i++){
   const vote=document.createElement('em')
   vote.className='af-ballot'
   el.append(vote)
   const start=up?a:b,end=up?b:a
   const frame=(x,y,angle)=>({transform:`translate(${x-base.left}px,${y-base.top}px) rotate(${angle}deg)`})
   vote.animate([frame(start.x,start.y,-14),frame((a.x+b.x)/2,(a.y+b.y)/2-48-i*6,22),{...frame(end.x,end.y,0),opacity:0}],{duration:460,delay:55*i,fill:'both'})
  }
 }
 for(const fill of [bar,visible&&track.querySelector('i')]){
  if(fill)fill.animate([{width:before},{width:after,filter:'brightness(1.65)'}],{duration:620,delay:320,fill:'backwards'})
 }
 later(t,440,()=>sound(up?760:280,.18))
}
function resolve(r,v,next){
 const events=v?.events||[]
 const mine=e=>e.actor===r.hero||e.actor==='主角'
 const pick=type=>events.find(e=>e.type===type)
 const skill=events.find(e=>e.type==='skill'&&mine(e)&&(!r.skill||e.skill===r.skill))
 const vote=pick('vote'),war=pick('wargame'),purge=pick('purge')
 const pair=events.filter(e=>e.type==='init')
 const roll=events.find(e=>e.type==='roll'&&mine(e))
 let verdict='已回执',tone='neutral',detail=v?.title||''
 function judge(ok,yes,no){verdict=ok?yes:no;tone=ok?'hit':'miss'}
 if(skill){
  const self=['恢复','战术'].includes(skill.kind)
  r.who=self?r.hero:skill.target||r.who
  judge(skill.hit!==false,({恢复:'恢复',战术:'防御',控制:'受控'})[skill.kind]||'命中','落空')
  detail=skill.hit===false?'未命中目标':skill.status||({恢复:'恢复生命',战术:'加强防御'})[skill.kind]||''
 }else if(r.kind==='先攻'&&pair.length>=2&&mine(pair[0])){
  judge(pair[0].total>=pair[1].total,'先手','后手')
  r.winner=short(tone==='hit'?r.hero:r.who)+'先行动'
  detail=tone==='hit'?'我方取得先手':'对方取得先手'
 }else if(r.kind==='恢复'&&pick('heal')){
  verdict='整备';detail='体力已恢复'
 }else if(purge&&r.kind==='隔离审查')judge(purge.success,'已隔离','受阻')
 else if(war&&r.kind==='军推'){
  detail=war.node
  if(war.ok!=null)judge(war.ok,war.mode==='断补'?'断补':'得手','受阻')
  else if(war.mode!=='断补'&&war.atkTotal!=null&&war.defTotal!=null){
   if(+war.atkTotal===+war.defTotal)verdict='拉锯'
   else judge(+war.atkTotal>+war.defTotal,'突破','固守')
  }
 }else if(vote&&/表决|任命/.test(r.kind)){
  judge(vote.passed,'通过','否决');detail=vote.motion
 }else if(roll?.outcome){
  verdict=roll.outcome;tone=/失败/.test(verdict)?'miss':/成功/.test(verdict)?'hit':'neutral'
  detail=roll.stat?roll.stat+'检定':detail
 }else if(r.kind==='休整'){
  verdict='休整完毕';detail=r.time+' → '+next.sd.世界状态.时刻
 }else if(r.kind==='红机密谈'){
  verdict=r.action==='acceptPact'?'缔约':r.action==='declinePact'?'婉拒':'回电'
 }else if(r.kind==='公文签批')verdict='签批'
 const member=next.sd.主席团成员?.[r.who]
 if(!r.pact&&next.pacts?.[r.who]){verdict='结盟';tone='hit';detail='盟约已生效'}
 else if(r.kind==='调查政敌'&&member?.阴谋进度<r.plot)detail='对方的密谋受挫'
 else if(!r.winner&&!skill&&member&&member.状态&&r.state&&member.状态!==r.state)detail=member.状态
 else if(!r.winner&&!skill&&member&&member.对玩家态度!=null&&r.att!=null&&member.对玩家态度!==r.att){
  detail=member.对玩家态度>r.att?'态度转暖':'态度转冷'
 }
 const after=estimate(next)
 const shift=Number.isFinite(r.before)&&Number.isFinite(after)?after-r.before:0
 const attack=skill&&['控制','攻击'].includes(skill.kind)
 const expression=member?.状态==='被隔离'?'detained':attack&&skill.hit===true?'tense':
  detail==='态度转冷'?'angry':detail==='态度转暖'||verdict==='结盟'?'smirk':''
 return {...r,verdict,tone,detail,subject:r.who||r.subject,expression,attack,shift,after,ratified:!!next.ratified}
}
function settle(t,r){
 if(active!==t)return
 t.pending=false
 later(t,reduced()?0:Math.max(0,455-performance.now()+t.at),()=>{
  const el=t.el
  const full=!reduced()
  if(full)el.classList.add('af-scene')
  el.classList.add('af-done','af-'+r.tone)
  const target=el.querySelector('.af-target')
  target.innerHTML=destination(r)+'<b>'+safe(r.verdict)+'</b>'
  el.querySelector('.af-copy strong').textContent=r.winner||[short(r.subject),r.verdict].filter(Boolean).join(' · ')
  el.querySelector('.af-copy span').textContent=r.detail||r.title
  if(el.showPopover){el.hidePopover();el.showPopover()}
  const hold=full?(r.shift?2750:1950):2600
  later(t,hold,()=>{
   if(full)el.animate([{opacity:1},{opacity:0}],{duration:240,fill:'forwards'})
   later(t,full?240:0,clear)
  })
  if(full)respond(t,r)
 })
}
function finish(t,next){
 if(!next){if(active===t)clear();return}
 const v=next.log?.at(-1)
 const fresh=v&&!['红机密谈','公文签批'].includes(t.r.kind)&&(next.log.length>t.r.count||next.turn>t.r.turn)
 if(fresh&&v.kind&&v.kind!==t.r.kind){t.r.kind=t.r.title=v.kind;t.el.querySelector('small').textContent=short(t.r.hero)+' ／ '+v.kind}
 const result=resolve(t.r,fresh?v:null,next)
 if(fresh&&mode!==3)records.set(v,result)
 settle(t,result)
}
function receipt(v){
 const r=records.get(v)
 if(!r||mode===3)return ''
 return `<div class="af-receipt"><b>${safe(r.verdict)}</b><span>${safe([r.title,r.subject,r.detail,r.shift&&('全会'+(r.ratified?'实得':'预计')+' '+r.before+' → '+r.after+' 票')].filter(Boolean).join(' · '))}</span><button type="button" data-af-replay>回放</button></div>`
}
window.ActionFX={settings,begin,finish,receipt,sound}
})()
