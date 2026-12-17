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
 clearTimeout(active.timer)
 active.el.remove()
 active=null
}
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
  if(r){const t=show(r);settle(t,r)}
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
 const r={kind,hero,people,skill,who,title:skill||a.opCase||kind,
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
function show(r){
 clear()
 const el=document.createElement('div')
 el.className='af-stage'+(reduced()?' af-quiet':'')
 el.setAttribute('role','status')
 el.setAttribute('aria-live','polite')
 const art=r.skill&&window.FedCombatFx?.art(r.skill)||face(r,r.hero)
 el.innerHTML=`<div class="af-source">${art||'令'}</div><div class="af-copy"><small>${safe(short(r.hero))}　／　${safe(r.title)}</small><strong>${safe(short(r.subject)||'中央书记处')}</strong><span>正在处理指令…</span></div><div class="af-target">${destination(r)}</div><div class="af-line"></div>`
 if(el.showPopover)el.popover='manual'
 document.body.append(el)
 if(el.showPopover)el.showPopover()
 const t=active={el,r,pending:true,at:performance.now()}
 if(!reduced()&&origin&&origin.y&&t.at-origin.time<1000){
  const card=el.firstElementChild,b=card.getBoundingClientRect()
  card.animate([{transform:`translate(${origin.x-b.left-b.width/2}px,${origin.y-b.top-b.height/2}px) rotate(-16deg) scale(.6)`},{transform:'none'}],{duration:360,easing:'cubic-bezier(.18,.8,.3,1)'})
 }
 sound(310)
 return t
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
 return {...r,verdict,tone,detail,subject:r.who||r.subject}
}
function settle(t,r){
 if(active!==t)return
 t.pending=false
 t.timer=setTimeout(()=>{
  const el=t.el
  el.classList.add('af-done','af-'+r.tone)
  const target=el.querySelector('.af-target')
  target.innerHTML=destination(r)+`<b>${safe(r.verdict)}</b>`
  el.querySelector('strong').textContent=r.winner||[short(r.subject),r.verdict].filter(Boolean).join(' · ')
  el.querySelector('span').textContent=r.detail||r.title
  if(el.showPopover){el.hidePopover();el.showPopover()}
  if(!reduced()){
   const seat=[...document.querySelectorAll('.rivals .line')].find(row=>r.who&&row.innerText.startsWith(short(r.who)))
   seat?.animate([{backgroundColor:r.tone==='miss'?'#963f39':'#967747',translate:'-5px 0'},{backgroundColor:'transparent',translate:'0 0'}],{duration:1000})
   const dx=target.offsetLeft-el.firstElementChild.offsetLeft
   if(r.skill&&r.who!==r.hero)el.firstElementChild.animate([{transform:'none'},{transform:`translateX(${dx-34}px) rotate(9deg)`,offset:.36},{transform:'none'}],{duration:440})
   for(let i=0;i<10;i++){
    const p=document.createElement('i')
    target.append(p)
    p.animate([{transform:'none'},{transform:`rotate(${i*36}deg) translateX(${36+i%3*14}px)`,opacity:0}],{duration:430,delay:160,fill:'both'})
   }
  }
  sound(r.tone==='miss'?117:205,.24)
  t.timer=setTimeout(clear,2850)
 },reduced()?0:Math.max(0,460-performance.now()+t.at))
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
 return `<div class="af-receipt"><b>${safe(r.verdict)}</b><span>${safe([r.title,r.subject,r.detail].filter(Boolean).join(' · '))}</span><button type="button" data-af-replay>回放</button></div>`
}
window.ActionFX={settings,begin,finish,receipt}
})()
