/* Visual-only event reader for Federal Vacuum 197X. */
(function(root){
'use strict'
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const short=x=>esc(String(x||'主角').split('·').pop())
const crew=[
["gregory","格雷戈里",28,20,[["厉声喝止","控制","魅力","", "令对手下一次行动犹豫"],["公文包重击","攻击","力量","1d6","装满卷宗的皮箱迎面而来"],["抽屉里的手枪","攻击","敏捷","2d6","桌下传来一声轻响"]]],
["kane","凯恩",44,26,[["枪套暗袭","攻击","敏捷","2d6","谈话戛然而止"],["特工擒拿","攻击","力量","1d8","对方被按在了会议桌上"],["阴冷注视","控制","感知","","令对手下一次行动失准"]]],
["horn","霍恩",38,22,[["战术格斗","攻击","力量","2d6","军靴踏碎了走廊的寂静"],["拔枪点射","攻击","敏捷","2d8","两声脆响划破长廊"],["战场威压","控制","魅力","","令对手下一次行动迟滞"]]],
["lambert","兰伯特",28,18,[["手杖敲击","攻击","力量","1d4","手杖一响，趁乱脱身"],["官腔拖延","控制","智力","","令对手下一次行动落空"],["速效药片","恢复","体质","1d6+3","稳住呼吸，恢复生命"]]],
["moro","莫罗",26,18,[["裁纸刀突刺","攻击","敏捷","1d6+1","一道银光掠过桌面"],["当众羞辱","控制","魅力","","令对手下一次行动失态"],["躲到警卫身后","战术","敏捷","","提高本场对决的防御"]]],
["klaus","克劳斯",42,26,[["佩剑重劈","攻击","力量","2d6+1","礼仪结束，老兵归来"],["老兵格挡","战术","感知","","提高本场对决的防御"],["元帅的怒斥","控制","魅力","","令对手下一次行动停滞"]]],
["stone","斯通",52,34,[["矿工铁拳","攻击","力量","2d6","矿井里练就的铁拳"],["熊抱摔投","控制","力量","","令对手下一次行动落空"],["抄起酒瓶","攻击","力量","1d6+1","酒宴在这一刻散场"]]]
]

const locate=key=>root.PresidiumMedia?.[key]||'presidium/'+key
const cardIndex=new Map(crew.flatMap(([id,who,,,sk])=>sk.map(([name,kind,stat,dice,desc],j)=>[name,{id:id+j,who,kind,stat,dice,desc}])))
const art=(name,kind)=>{
 const card=cardIndex.get(name)
 return '<img class="fv-plate" src="'+locate(card?'web/'+card.id+'.webp':'art/bonus'+(/整备|恢复/.test(name)?0:/审查/.test(name)?1:2)+'.webp')+'" alt="'+esc(name)+'">'
}
function die(n){
 if(n==null)return ''
 if(!Number.isInteger(+n)||n<1||n>20)return esc(n)
 return '<span class="fv-tray"><img class="v4-still" alt="" src="'+locate('still/'+Number(n)+'.webp')+'"><video preload="none" playsinline disablepictureinpicture data-point="'+Number(n)+'" aria-label="D20 '+Number(n)+'"></video><b>D20　'+Number(n)+'</b></span>'
}
const member=who=>crew.find(p=>String(who).includes(p[1]))
function portrait(who,hero){
 const name=who==='主角'?hero:who,c=member(name)
 return '<div class="fx-face">'+(c?'<img alt="" src="'+locate('portraits/'+c[0]+'.webp')+'">':'')+'<b>'+short(name)+'</b></div>'
}
const roll=e=>portrait(e.actor,e.actor==='主角'?e.display:e.actor)+die(e.d20)+'<span>总值 '+esc(e.total??'—')+'</span>'
function panel(e,hero){
 const c=cardIndex.get(e.skill),who=e.actor==='主角'?hero:e.actor
 const damage=e.dmg??e.damage??e.amount
 const value=(e.hit===false?'未命中':e.kind==='恢复'?'恢复生效':e.kind==='战术'?'战术生效':'命中生效')+(damage!=null&&e.hit!==false&&e.kind==='攻击'?'　−'+esc(damage)+' HP':'')+(e.hit===false?'':e.kind==='恢复'&&damage!=null?'　+'+esc(damage)+' HP':e.defBonus!=null?'　防御 +'+esc(e.defBonus):'')
 const label=[e.d20!=null?'掷值 '+esc(e.d20):'',e.total!=null?'总值 '+esc(e.total):'',e.dc!=null?'难度 '+esc(e.dc):''].filter(Boolean).join('　')
 return '<div class="v4-stage"><div class="v4-art">'+art(e.skill,e.kind)+'</div><div class="v4-read"><div class="v4-agents">'+portrait(who,hero)+(e.target?'<i>VS</i>'+portrait(e.target,hero):'')+'</div><div class="v4-roll">'+(die(e.d20)||'<strong>'+esc(e.skill)+'</strong>')+'</div><div class="v4-result"><small>'+label+'</small><strong>'+value+'</strong><span>'+esc(e.status||(e.hit===false?'':c?.desc)||'')+'</span></div></div></div>'
}
let uid=0
function map(e,nodes){
 const m=root.FedWargameMap
 if(!m||!Object.hasOwn(m.NODE_GEO,e.node))return ''
 const {x,y}=m.NODE_GEO[e.node],pre='fxmap'+(++uid)+'-'
 const known=Array.isArray(nodes)&&nodes.length&&nodes.every(a=>Object.hasOwn(m.NODE_GEO,a.name))
 let svg=m.buildCapitalSvg(known?nodes:[],e.node,e.mode||'强攻',{routes:!!known})
 svg=svg.replace(/id="([\w-]+)"/g,'id="'+pre+'$1"').replaceAll('url(#','url(#'+pre).replaceAll('data-node=','data-fx-node=')
 if(!known)svg=svg.replace('</svg>',Object.entries(m.NODE_GEO).map(([label,g])=>'<circle cx="'+g.x+'" cy="'+g.y+'" r="10" fill="#dec898"/><text x="'+g.x+'" y="'+(g.y+42)+'" text-anchor="middle" font-size="22" fill="#fff">'+esc(label)+'</text>').join('')+'</svg>')
 return '<div class="fx-map">'+svg.replace('</svg>','<g transform="translate('+x+' '+y+')"><circle class="fx-ping" r="46" fill="none" stroke="#ffce79" stroke-width="5"/></g></svg>')+'<small>'+(known?'本轮结束时':'节点示意')+'</small></div>'
}
const signed=x=>x==null?'—':(Number(x)>0?'+':'')+esc(x)
function frames(events,hero,nodes){
 let out=[]
 for(let i=0;i<events.length;i++){
 const e=events[i];if(!e)continue
 let title='',content='',verdict='',details=''
 if(e.type==='init'){
  const f=events[i+1]?.type==='init'?events[++i]:null
  title='先攻对抗';content='<div class="fx-pair"><div>'+roll({...e,display:hero})+'</div>'+(f?'<em>VS</em><div>'+roll({...f,display:hero})+'</div>':'')+'</div>'
  verdict=f?short(Number(e.total)>=Number(f.total)?e.actor:f.actor)+' 取得先手':'先攻总值 '+esc(e.total)
 }else if(e.type==='roll'||e.type==='purge'){
  title=short(e.actor)+' · '+(e.type==='purge'?'清洗':esc(e.stat||'属性'))+'检定'
  content=die(e.d20)
  verdict=e.type==='purge'?(e.success?'成功':'失败'):esc(e.outcome||'检定结束')
  details='总值 '+esc(e.total)+' ／ DC '+esc(e.dc)
 }else if(e.type==='skill'){
  title='技能 · '+esc(e.kind||'战术')
  content=panel(e,hero)
 }else if(e.type==='dmg'||e.type==='heal'){
  const heal=e.type==='heal'
  title=heal?'战地整备':e.attacker||e.target?'战损冲击':'独立伤害掷骰'
  content=art(heal?'整备':'重击',heal?'恢复':'攻击')
  verdict=(heal?'+':'−')+esc(e.amount)+(heal?' 恢复掷值':' 伤害')
  details=(e.target?short(e.target):'')+(e.before!=null&&e.after!=null?'　'+esc(e.before)+' → '+esc(e.after):'')
 }else if(e.type==='wargame'){
  const opposed=e.atkTotal!=null&&e.defTotal!=null
  title='首都军推 · '+esc(e.node)+' / '+esc(e.mode||(opposed?'强攻':'策反'))
  content=map(e,nodes)
  const ok=e.ok??(opposed&&e.mode!=='断补'&&Number(e.atkTotal)>Number(e.defTotal))
  verdict=!opposed?(ok?'守军倒戈':'策反败露'):e.mode==='断补'?(ok?'补给切断':'破交受阻'):e.ok==null&&Number(e.atkTotal)===Number(e.defTotal)?'焦灼拉锯':ok?'攻方突破':'守军固守'
  details=opposed?'攻方 '+esc(e.atkTotal)+'　对　守方 '+esc(e.defTotal):die(e.d20)+' 总值 '+esc(e.total)+' ／ DC '+esc(e.dc)
  if(e.atkLoss!=null||e.defLoss!=null)details+='<br>兵损　攻 −'+esc(e.atkLoss??'—')+'　守 −'+esc(e.defLoss??'—')+'　｜　士气　攻 '+signed(e.atkMorale)+'　守 '+signed(e.defMorale)
 }else continue
 out.push({title,content,verdict,details})
 }
 return out
}
function render(events,hero,nodes){
 if(!Array.isArray(events))return ''
 try{
 const list=frames(events,hero,nodes)
 if(!list.length)return ''
 return '<div class="fv-fx"><div class="fx-controls"><strong>交锋回放</strong><span aria-live="polite"></span><button type="button" data-fx="sound">音效 开</button><button type="button" data-fx="play">播放</button><button type="button" data-fx="next">下一项</button><button type="button" data-fx="end">跳过</button></div>'+list.map((f,i)=>'<div class="fx-frame" '+(i?'hidden':'')+'><div class="fx-title">'+f.title+'</div>'+f.content+'<div class="fx-out"><strong>'+f.verdict+'</strong><div>'+f.details+'</div></div></div>').join('')+'</div>'
 }catch(err){console.warn('战报演出已降级',err);return ''}
}
let audible=true
function mount(el){
 if(el.dataset.ready)return
 el.dataset.ready='1'
 const items=[...el.querySelectorAll('.fx-frame')],btn=el.querySelector('[data-fx=play]'),status=el.querySelector('.fx-controls span'),audioBtn=el.querySelector('[data-fx=sound]')
 let index=0,timer=null,serial=0,observer,flip
 const update=()=>audioBtn.textContent=audible?'音效 开':'音效 关'
 function stop(){
  clearTimeout(timer);timer=null;serial++
  if(flip)flip.pause()
  el.querySelectorAll('video').forEach(v=>v.pause())
  btn.textContent='重播';el.classList.remove('fx-active')
 }
 function view(i,run){
  stop();index=i;items.forEach((v,j)=>v.hidden=j!==i);status.textContent=(i+1)+' / '+items.length
  const item=items[i],videos=[...item.querySelectorAll('video')]
  videos.forEach(v=>v.style.visibility='hidden')
  if(!run)return
  const seq=serial
  void el.offsetWidth;el.classList.add('fx-active');btn.textContent='暂停'
  if(item.querySelector('.v4-stage')&&audible){flip=new Audio(locate('sound/deal.wav'));flip.volume=.42;flip.play().catch(()=>{})}
  videos.forEach((v,j)=>{
   if(!v.src)v.src=locate('rolls/'+v.dataset.point+'.mp4')
   v.currentTime=0;v.muted=!audible||j>0;v.volume=.78
   v.onplaying=()=>{if(seq===serial)v.style.visibility='visible';else v.pause()}
   v.play().catch(()=>{if(seq!==serial)return;v.muted=true;v.play().catch(()=>{v.style.visibility='hidden'})})
  })
  timer=setTimeout(()=>{if(!el.isConnected||index+1>=items.length)stop();else view(index+1,true)},item.querySelector('.fx-map')?4500:videos.length?3650:2450)
 }
 el.addEventListener('click',ev=>{
 const action=ev.target.closest('[data-fx]')?.dataset.fx
 if(!action)return
 observer?.disconnect()
 if(action==='sound'){audible=!audible;update();el.querySelectorAll('video').forEach(v=>v.muted=!audible);if(flip)flip.muted=!audible}
 if(action==='play'){if(timer!=null){stop();btn.textContent='继续'}else view(btn.textContent==='继续'?index:0,true)}
 if(action==='next')view((index+1)%items.length,true)
 if(action==='end')view(items.length-1,false)
 })
 view(0,false);update()
 el._unwatch=()=>{observer?.disconnect();stop()}
 if(!root.PresidiumMedia&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof IntersectionObserver!=='undefined'){
 observer=new IntersectionObserver(entries=>{if(entries.some(v=>v.isIntersecting)){observer.disconnect();if(index===0&&timer==null)view(0,true)}})
 observer.observe(el)
 }
}
root.FedCombatFx={render,art,frames,mount}
if(typeof document!=='undefined'){
 const scan=(node,fn)=>{if(node.nodeType!==1)return;if(node.matches('.fv-fx'))fn(node);node.querySelectorAll('.fv-fx').forEach(fn)}
 new MutationObserver(changes=>changes.forEach(c=>{c.addedNodes.forEach(n=>scan(n,mount));c.removedNodes.forEach(n=>scan(n,e=>e._unwatch?.()))})).observe(document.body,{childList:true,subtree:true})
 document.querySelectorAll('.fv-fx').forEach(mount)
}
})(globalThis)
