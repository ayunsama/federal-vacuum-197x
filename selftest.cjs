const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fed197x-'))
process.env.FED_SAVES=tmp
process.env.PORT='19776'
require('./server.cjs')
async function api(op,b={}){
 const r=await fetch('http://127.0.0.1:19776/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...b})})
 const a=await r.json();if(!r.ok)throw Error(a.error)
 return a
}
;(async()=>{
 const data=await api('init')
 for(const x of require('./data/start.json')){
 const g=await api('start',{mode:x.mode,i:x.i,late:x.late,name:'新任委员',bio:'履历',overwrite:true})
 const v=g.log[0]
 assert.equal(v.options.length,4)
 assert.ok(v.blocks.find(b=>b.type==='speech'&&b.name&&b.text))
 assert.ok(v.location&&v.time&&v.mood)
 assert(!v.body.includes('CUSTOMNAME'))
 }
 console.log('84 openings OK')
 const g=await api('start',{i:0,mode:'preset',overwrite:true})
 const file=path.join(tmp,'slot1.json'),before=fs.readFileSync(file,'utf8')
 const script=['init(主角)','roll(主角,手腕,DC=12)','cost(主角,AP=1)','dmg(2d6+1)','heal(主角,1d6)','skill(主角,厉声喝止,露西娅·凯恩)','vote(测试,范围=主席团)','leak(露西娅·凯恩,力度=2d6+4)','plot(露西娅·凯恩,行动=拉票串联,票仓=中央党务系统,隐蔽=是)','purge(露西娅·凯恩,方式=双规审查)','tick(小时=6)','tension(变化=-8)','foreign(势力=西欧联盟,行动=暗中交易,变化=+10)','wargame(节点=联邦大厦,方式=策反,攻力=10,守力=12,地形=2)']
 for(const cmd of script){
 const v=await api('preview',{text:'@'+cmd})
 assert(v.receipts.length===1&&v.receipts[0]&&!v.receipts[0].includes('@'),cmd)
 console.log(cmd.split('(')[0],v.receipts[0].slice(0,24))
 }
 for(const a of [...data.people,...data.npc]){
 const name=a.name||a.姓名
 const v=await api('preview',{text:'{'+name+'}：<'+a.id+'|微笑>你好</'+a.id+'>'})
 assert.equal(v.blocks[0].id,a.id)
 assert.equal(v.blocks[0].mood,'微笑')
 }
 const v=await api('preview',{text:'<!--HIDDEN--><思维链>HIDDEN</思维链><content>{{setvar::主题::会议}}{{getvar::主题}}{{trim}} {{roll 1d20}} {{roll 2d6}}</content><cg|werner_memorial|追悼><fed_dispatch>塔|消息</fed_dispatch><人物卡>[名称|书记]</人物卡><UpdateVariable>HIDDEN</UpdateVariable>'})
 assert.match(v.body,/会议 \d+ \d+/)
 assert(!JSON.stringify(v).includes('HIDDEN'))
 assert(v.blocks.some(x=>x.type==='cg'&&x.id==='werner_memorial'))
 assert(v.blocks.some(x=>x.type==='person'))
 assert.deepEqual(v.dispatch,['塔|消息'])
 assert.equal(fs.readFileSync(file,'utf8'),before)
 const t=await api('turn',{id:g.id,turn:0,who:data.people[1].姓名,bloc:data.blocs[0],kind:'西欧贷款'})
 assert(t.log[1].changes.length)
 assert.equal(t.sd.主角.政治资源.AP.当前,2)
 console.log('19 portraits, template tags, preview isolation, game commit OK')
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
