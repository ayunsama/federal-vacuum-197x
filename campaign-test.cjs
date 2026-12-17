const assert=require('node:assert/strict')
const vm=require('node:vm')
const {createRuntime}=require('./public/engine/runtime.js')
const rt=createRuntime({
 card:require('./data/card.json').data,preset:require('./data/preset.json'),
 starts:require('./data/start.json'),lakes:require('./data/lakes.json'),regions:require('./data/regions.json'),
 rand:n=>Math.floor(n/2),uuid:()=>crypto.randomUUID(),isBrowser:false,
 evalEngine(src){
   const ctx={console};ctx.window=ctx;vm.runInNewContext(src,ctx)
   return {E:ctx.HeavyRulesEngine.createEngine(),guard:ctx.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries}
 },
 fetchFn:async()=>{throw Error('offline test')}
})
const council=require('./public/engine/council.js')
const start=(scenario,i=0)=>rt.start({mode:'preset',i,scenario,seed:'12AB',shuffle:true})
async function test(){
 const titles=new Set()
 for(let scenario=0;scenario<7;scenario++){
  for(const late of scenario===6?[true]:[false,true]){
   const g=rt.start({mode:'preset',i:2,scenario,late})
   const climate=g.sd.世界状态.政治气候
   rt.ensureCommit(g)
   const restored=rt.view(rt.normalizeSave(structuredClone(g)))
   assert.equal(restored.sd.世界状态.政治气候,climate)
   const v=restored.log[0]
   titles.add(v.title)
   assert.equal(v.opening.day,scenario===6?6:late?3:1)
   assert.equal(v.opening.hours,scenario===6?48:late?120:168)
   assert.ok(v.blocks.some(b=>b.type==='speech'))
   assert.equal(v.options.length,4)
   assert.ok(require('fs').existsSync('./public/img/'+v.cg+'.png'))
  }
 }
 assert.equal(titles.size,13)
 const opts={mode:'preset',i:2,scenario:2}
 const cfg={mode:'single',model:'test',url:'https://example.invalid/v1'}
 const fallback=await rt.startWithNarrative(opts,cfg)
 assert.equal(fallback.log[0].title,'三号桥的探照灯')
 assert.match(fallback.log[0].opening.source,/未完成/)
 const preview=await rt.startWithNarrative(opts,{mode:'demo'})
 assert.equal(preview.log[0].opening.source,'剧本序幕')
 console.log('13 distinct prologues, persisted state, assets and fallback OK')
 for(let scenario=0;scenario<7;scenario++){
  for(let i=0;i<7;i++){
   const g=start(scenario,i),other=start(scenario,i)
   assert.deepEqual(g.links,other.links)
   assert.deepEqual(g.provinces,other.provinces)
   assert.equal(g.mole,other.mole)
   assert.equal(rt.view(g).mole,undefined)
   assert.equal(rt.view(g).office.goal,council.goals[i])
   assert.equal(rt.view(g).office.tests.length,2)
   assert.equal(rt.view(g).links.some(l=>l.state==='结盟'),false)
   assert.equal(rt.normalizeSave(structuredClone(g)).career.id,g.career.id)
   if(scenario===6)assert.equal(g.sd.世界状态.天数,6)
   if(scenario===1)assert.equal(rt.view(g).caseEnabled,true)
   if(scenario===2)assert.equal(g.sd.战区.三号桥.归属,'军方警备队')
   if(scenario===5)assert.ok(g.sd.主席团成员[g.mole])
  }
  let g=start(scenario,scenario),id=g.career.id
  for(let i=0;i<36&&!g.end;i++){
    rt.ensureCommit(g)
    g=await rt.turn(g,{kind:'休整',text:'休整'},{mode:'demo'})
    assert.equal(g.career.id,id)
    assert.ok(g.log.at(-1).audit)
    if(!i)assert.equal(rt.undo(structuredClone(g)).turn,0)
  }
  console.log(scenario,g.turn,g.end||g.sd.世界状态.天数)
  assert.ok(g.end)
 }
 const legacy=start(0)
 delete legacy.career
 const old=rt.normalizeSave(legacy)
 assert.equal(old.career.partial,true)
 assert.equal(old.career.captured,null)
 const g=start(0)
 g.ratified=true
 const medals=()=>council.computeEarnedMedals(g,{tier:'A'})
 assert.ok(medals().includes('bloodless_crown'))
 g.career.captured=true
 assert.ok(!medals().includes('bloodless_crown'))
 for(const m of Object.values(g.sd.主席团成员))m.状态='辞职'
 assert.ok(!medals().includes('purge_master'))
 g.career.purges=['a','b']
 assert.ok(medals().includes('purge_master'))
 const values=new Map(),window={FedCouncil:council,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}}
 vm.runInNewContext(require('fs').readFileSync('./public/engine/meta-systems.js','utf8'),{window})
 const {recordEnding,loadChronicle}=window.FedMeta
 g.ending={id:'test',title:'测试',tier:'A',daysUsed:6}
 for(let i=0;i<15;i++){
  g.turn=i;g.lastPlenumReport={yes:61+i}
  recordEnding(g);g.id='changed';recordEnding(g)
 }
 assert.equal(loadChronicle().runs.length,15)
 assert.equal(loadChronicle().heroes[g.sd.主角.姓名].votes,75)
 console.log('49 starts, 7 endings, undo, medals and archive passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
