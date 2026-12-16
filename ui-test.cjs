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
  source.slice(source.indexOf('function guideBanner()'),source.indexOf('function formatArchiveBody')),context)
assert.match(context.guideBanner(),/调查老书记之死[\s\S]*获得主席团授权[\s\S]*获得61票过半上位/)
const deck = context.renderHeroSkillCards(actors[2])
for (let i=0;i<3;i++) assert.ok(deck.includes('web/horn'+i+'.webp'))
previewHeroSkill('拔枪点射','click')
assert.match(box.innerHTML,/web\/horn1.webp/)
previewHeroSkill('拔枪点射','click')
assert.equal(box.hidden,true)
console.log('Objectives, Horn deck and click toggle passed')
