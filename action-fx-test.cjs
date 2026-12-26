const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
// Exercise the same submit/settle boundary as the static client without playing audio.
const el={style:{},classList:{add(){}},setAttribute(){},remove(){},querySelector(){return {}}}
const ctx={window:{},document:{addEventListener(){},createElement:()=>el,body:{append(){}}},
 performance,matchMedia:()=>({matches:true}),setTimeout:fn=>fn(),clearTimeout(){}}
vm.runInNewContext(fs.readFileSync(__dirname+'/public/action-fx.js','utf8'),ctx)
const fx=ctx.window.ActionFX
function run(kind,events,args={},after=53){
 const before={plenumPreview:{estYes:53},sd:{主角:{姓名:'甲'},主席团成员:{乙:{对玩家态度:0}},世界状态:{}},turn:1,log:[]}
 const t=fx.begin('turn',{kind,who:'乙',...args},before,[])
 const v={kind,events}
 const next=structuredClone(before)
 next.log.push(v)
 next.plenumPreview.estYes=after
 next.sd.主席团成员.乙.对玩家态度=-5
 fx.finish(t,next)
 assert.equal(next.turn,1)
 return fx.receipt(v)
}
const rival={type:'roll',actor:'乙',outcome:'大成功'}
assert.match(run('游说委员',[rival,{type:'roll',actor:'主角',outcome:'失败'}]),/失败.*态度转冷/)
assert.doesNotMatch(run('休整',[rival],{bloc:'默认票仓'}),/大成功|默认票仓|乙/)
assert.match(run('先攻',[{type:'init',actor:'甲',total:12},{type:'init',actor:'乙',total:12}]),/我方取得先手/)
const card={type:'skill',kind:'控制',actor:'甲',skill:'喝止',target:'乙',hit:true,status:'犹豫'}
assert.match(run('技能',[card],{skill:'喝止'}),/受控.*犹豫/)
assert.match(run('技能',[{...card,hit:false}],{skill:'喝止'}),/落空.*未命中/)
assert.match(run('主席团表决',[{type:'vote',passed:false,motion:'<议案>'}]),/否决.*&lt;议案&gt;/)
assert.match(run('军推',[{type:'wargame',mode:'断补',ok:true}]),/断补/)
assert.doesNotMatch(run('游说委员',[]),/全会预计/)
assert.match(run('拉拢票仓',[],{},61),/全会预计 53 → 61 票/)
assert.match(run('拉拢票仓',[],{},48),/全会预计 53 → 48 票/)
console.log('Action feedback checks passed')
