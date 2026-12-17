const assert = require('node:assert/strict')
const fs = require('node:fs')
const { parse } = require('./bridge.cjs')
const ids = ['gregory','kane','horn','lambert','moro','klaus','stone']
const actors = require('./data/start.json').filter(s => !s.late && s.mode === 'preset')
  .map((s,i) => ({...s.sd.主角, id:ids[i]}))
const raw = ['会议记录：全会表决', ...actors.map(a => a.姓名+'：赞成。'), '**凯恩**: （冷静）继续。', '时间：上午九点'].join('\n')
const blocks = parse(raw, [], actors).blocks
assert.deepEqual(blocks.filter(b => b.type === 'speech').map(b => b.id), [...ids,'kane'])
assert.equal(blocks.at(-2).mood, '冷静')
assert.equal(blocks.filter(b => b.type === 'text').length, 2)
require('./public/combat-fx.js')
for (const a of actors) Object.keys(a.技能).forEach((name,i) => {
  const path = 'presidium/web/'+a.id+i+'.webp'
  assert.ok(FedCombatFx.art(name).includes(path), name)
  assert.ok(fs.existsSync(__dirname+'/public/'+path))
})
console.log('Speaker recognition and preset artwork passed')
const vm = require('node:vm')
const source = fs.readFileSync(__dirname+'/public/app.js','utf8')
const box = {}
const context = {window:globalThis, esc:String, g:{sd:{主角:actors[2]}}, $:()=>box, document:{querySelectorAll:()=>[]}}
vm.runInNewContext(source.slice(source.indexOf('function buildSkillInspectorHtml'),source.indexOf('function status()'))+
  source.slice(source.indexOf('function plenumEstimate(g)'),source.indexOf('function formatArchiveBody')),context)
assert.match(context.guideBanner(),/调查老书记之死[\s\S]*获得主席团授权[\s\S]*获得61票过半上位/)
const deck = context.renderHeroSkillCards(actors[2])
for (let i=0;i<3;i++) assert.ok(deck.includes('web/horn'+i+'.webp'))
previewHeroSkill('拔枪点射','click')
assert.match(box.innerHTML,/web\/horn1.webp/)
previewHeroSkill('拔枪点射','click')
assert.equal(box.hidden,true)
console.log('Objectives, Horn deck and click toggle passed')
context.val=()=> '拔枪点射'
context.sel=()=> ''
assert.match(context.actionSkillDeck(actors[2]), /data-tactic="拔枪点射" aria-pressed="true"/)
vm.runInNewContext(source.slice(source.indexOf('function renderEventCards'),source.indexOf('function highlightReceiptText')),context)
const healing={type:'skill',actor:'主角',skill:'速效药片',kind:'恢复',amount:7}
const defense={type:'skill',actor:'主角',skill:'老兵格挡',kind:'战术',defBonus:2}
for(const html of [context.renderEventCards([healing,defense]),FedCombatFx.render([healing,defense],'霍恩')]){
 assert.match(html,/\+7 HP/)
 assert.match(html,/防御 \+2/)
 assert.doesNotMatch(html,/VS|−7 HP/)
}
const entry=fs.readFileSync(__dirname+'/public/index.html','utf8')
const nav=entry.match(/<nav>([\s\S]*?)<\/nav>/)[1]
assert.doesNotMatch(nav,/AI 锦标赛|3D 实物室|酒馆试算/)
for(const id of ['tmArena','tmArtifacts','tmLab']){
 assert.ok(source.includes('id="'+id+'"'))
 assert.ok(source.includes("$('#"+id+"').onclick"))
}
console.log('Title-only tools passed')
context.g.sd.地方与部门票仓={甲:{席位:120,倾向:0}}
assert.match(context.guideBanner(),/aria-valuenow="60"[\s\S]*还差 1 票/)
context.g.sd.地方与部门票仓.甲.倾向=1
assert.match(context.guideBanner(),/aria-valuenow="61"[\s\S]*预计过半/)
assert.doesNotMatch(context.guideBanner(),/表决通过/)
assert.ok(source.includes("'雇佣暗桩'")&&source.includes("'销毁密电'"))
assert.doesNotMatch(source,/<div class="fund-ops">/)
assert.match(source,/全部 30 项专业指令/)
assert.match(source,/手腕检定失败仍扣 5 政治资本/)
console.log('Fund ops migration and UI regressions passed')
vm.runInNewContext(source.slice(source.indexOf('function openingBrief('),source.indexOf('const SEAT_PLAIN_POWER')),context)
const eveBrief=context.openingBrief({day:0,hours:null,seat:'格雷戈里'})
assert.match(eveBrief,/维尔纳在任/)
assert.doesNotMatch(eveBrief,/余 .*小时|undefined|null/)
assert.equal(context.openingBrief({day:1}), '')
assert.match(context.openingBrief({day:1,hours:168,facts:['授权','未取得','预计','60票']}),/168 小时.*60票/)
