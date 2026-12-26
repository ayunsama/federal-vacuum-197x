const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const source=fs.readFileSync(__dirname+'/public/council.js','utf8')
const ctx={}
vm.runInNewContext(source.slice(source.indexOf('const warOwned'),source.indexOf('function wargamePanel')),ctx)
const {warRisk,warOutcome}=ctx
const guards={owner:'守备部队'}, ours={owner:'进攻部队'}
assert.equal(warRisk(guards.owner,59),'越权调兵')
assert.equal(warRisk(guards.owner,60),'戒严行动')
assert.equal(warRisk('中立',20),'越权调兵')
assert.equal(warRisk('叛军',20),'正当平叛')
assert.equal(warRisk('白鹰乔装行动队',10),'我方控制')
const assault={mode:'强攻',atkTotal:23,defTotal:16,atkLoss:4,defLoss:7}
assert.equal(warOutcome(assault,guards,guards).label,'攻方占优')
assert.equal(warOutcome(assault,guards,ours).label,'我方接管')
assert.equal(warOutcome({...assault,atkTotal:16},guards,guards).label,'双方僵持')
assert.equal(warOutcome({...assault,mode:'断补',ok:false},guards,guards).label,'断补受阻')
assert.equal(warOutcome({mode:'策反',ok:true,total:18,dc:16},guards,ours).label,'守军倒戈')
assert.equal(warOutcome(null,guards,guards).label,'战区已更新')
console.log('War room risk and battle outcomes passed')
