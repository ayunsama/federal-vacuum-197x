const assert=require('node:assert/strict')
const vm=require('node:vm')
const {createRuntime}=require('./public/engine/runtime.js')
const requests=[]
let replies=[]
const rt=createRuntime({
 card:require('./data/card.json').data,preset:require('./data/preset.json'),
 starts:require('./data/start.json'),lakes:require('./data/lakes.json'),regions:require('./data/regions.json'),
 rand:n=>Math.floor(n/2),uuid:()=>crypto.randomUUID(),isBrowser:false,
 evalEngine(src){
   const ctx={console};ctx.window=ctx;vm.runInNewContext(src,ctx)
   return {E:ctx.HeavyRulesEngine.createEngine(),guard:ctx.__FEDERAL_POLITICS_DAEMON__.guardPoliticsBoundaries}
 },
 fetchFn:async(url,options)=>{
   const packet=JSON.parse(options.body)
   requests.push(packet)
   const response=replies.shift()
   if(response==='timeout')throw new Error('timeout')
   if(!response)throw new Error('unexpected query')
   return Response.json({usage:{total_tokens:100},choices:[{finish_reason:response==='length'?'length':'stop',message:{content:response==='length'?'':JSON.stringify(response)}}]})
 }
})
const config={mode:'single',url:'https://example.invalid/v1',model:'gemini-4-hydrogen',style:'chronicle',tone:'realist',difficulty:'normal',pov:'second'}
async function main(){
 let g=rt.start({mode:'preset',i:2,mystery:true})
 const key=g.caseKey
 rt.ensureCommit(g)
 assert.equal(rt.view(g).caseKey,undefined)
 assert.equal(rt.normalizeSave(structuredClone(g)).caseKey,key)
 const who='埃琳娜·莫罗', place=g.sd.世界状态.地点
 g.privateMemories={甲:'PRIVATE-TEST'}
 replies=['length',{body:'莫罗：昨晚二十二点四十分，老书记神志清醒。\n凯恩：22:40 老书记已经昏迷。',location:'联邦大厦',seatLocations:{[who]:'灰楼'}},{options:['一','二','三','四']}]
 const turn={kind:'自由讨论',who,text:'确认最后的会面时间'}
 g=await rt.turn(g,turn,config)
 assert.equal(requests[0].reasoning_effort,'low')
 assert.equal(requests[0].max_tokens,8192)
 assert.equal(requests[1].max_tokens,16384)
 assert.deepEqual(requests[0].messages,requests[1].messages)
 assert.equal(requests[2].max_tokens,3072)
 assert(!JSON.stringify(requests).includes('PRIVATE-TEST'))
 assert.equal(g.turn,1)
 assert.equal(g.log.at(-1).modelUsage.tokens,300)
 assert.equal(g.sd.世界状态.地点,place)
 assert.equal(g.story.clues.length,2)
 assert.deepEqual(g.story.clues[0].conflicts,[2])
 assert.equal(g.log.at(-1).options.length,4)
 const apply=async(opCase,clue)=>{g=await rt.turn(g,{kind:'专案操作',opCase,clue},config)}
 await apply('查档')
 await assert.rejects(apply('查档'),/今日/)
 assert.equal(g.story.clues[0].finding,'与值班簿相符')
 await apply('核验',1)
 await apply('公开',1)
 await assert.rejects(apply('公开',1))
 for(let i=2;i<=3;i++){g.sd.世界状态.天数=i;await apply('查档')}
 assert(g.story.conclusion)
 await apply('公布结论')
 await assert.rejects(apply('封存结论'))
 assert(!rt.undo(g).story.disposition)
 g.pendingDispatch={title:'十四公里路障设卡阻拦请示'}
 await assert.rejects(rt.turn(structuredClone(g),{...turn,place:'联邦大厦'},config),/受阻/)
 const prev=g.sd.世界状态.地点
 g=await rt.turn(g,{kind:'议场发言',who,text:'请求核对交接簿'}, {...config,mode:'demo'})
 assert.equal(g.sd.世界状态.地点,prev)
 assert(g.log.at(-1).receipts.some(x=>x.includes('远程')))
 replies=['timeout',{ok:true}]
 await rt.llm({...config,model:'test',storyLimit:'5000'},'test',{})
 assert.equal(requests.at(-1).max_tokens,5000)
 assert.equal(requests.at(-1).reasoning_effort,undefined)
 // 专业指令 0-AP 雇佣暗桩 / 销毁密电 & 原子规则 + 红匣子第一钥持久化回归
 let kane=rt.start({mode:'preset',i:1})
 assert.equal(rt.view(kane).redBox.ownedCount,1)
 const sec0=kane.sd.主角.政治资源.军警控制, funds0=kane.sd.主角.政治资源.秘密资金, ap0=kane.sd.主角.政治资源.AP.当前
 kane=await rt.turn(kane,{kind:'雇佣暗桩',text:'发展灰楼外围暗桩'},{...config,mode:'demo'})
 assert.equal(kane.sd.主角.政治资源.AP.当前,ap0)
 assert.equal(kane.sd.主角.政治资源.秘密资金,funds0-10)
 assert.equal(kane.sd.主角.政治资源.军警控制,Math.min(100,sec0+7))
 kane.sd.境外态势.通敌留痕=28
 kane=await rt.turn(kane,{kind:'销毁密电',text:'焚毁拿骚跨境电报原件'},{...config,mode:'demo'})
 assert.equal(kane.sd.主角.政治资源.AP.当前,ap0)
 assert.equal(kane.sd.境外态势.通敌留痕,8)
 // 自由行动（含 redbox_clue + hire_agents + wipe_traces）后钥匙状态同步持久化，不被 sync 洗回 false
 kane.fundCooldowns.hireDay=0
 kane.sd.主角.政治资源.秘密资金=30
 replies=[
  {kind:'自由行动',stat:'机密',dcOffset:-2,atomsSuccess:[{op:'redbox_clue',delta:1},{op:'hire_agents',delta:1},{op:'wipe_traces',delta:1}],atomsFail:[{op:'tension',delta:2}]},
  {body:'克鲁格从老书记遗留密档夹中摸出主席团法统铜钥副本，并顺手清理了电报底单。',options:['一','二','三','四']}
 ]
 kane=await rt.turn(kane,{kind:'自由行动',who:'维多利亚·兰伯特',text:'趁乱截获红匣子第一钥线索，并雇暗桩销密电'},config)
 assert.equal(kane.redBox.keys.presidium.owned,true)
 assert.equal(kane.redBox.ownedCount,2)
 const kaneView=rt.view(kane)
 assert.equal(kaneView.redBox.keys.presidium.owned,true)
 assert.equal(kaneView.redBox.ownedCount,2)
 const undone=rt.undo(kane)
 assert.equal(undone.redBox.keys.presidium.owned,false)
 assert.equal(undone.redBox.ownedCount,1)
 console.log('PASS story continuity, model retry, privacy, evidence, undo and meeting')
}
main().catch(e=>{console.error(e);process.exitCode=1})
