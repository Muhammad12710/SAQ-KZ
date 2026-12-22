const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const data=require('./data.json')
const lab=vm.runInNewContext(fs.readFileSync(__dirname+'/ui.js','utf8')+'\nLab',{BENCH_DATA:data})
const {tasks,runs,version}=data
assert.equal(new Set(tasks.map(t=>t.id)).size,128)
for(const lang of ['kk','ru','en','mix'])for(const group of 'IPFG'){
 const a=tasks.filter(t=>t.group===group&&t.lang===lang)
 assert.equal(a.length,8);assert.equal(a.filter(t=>t.key==='A').length,4)
}
for(const r of runs)assert.equal(Object.keys(r.answers).length,128)
const good={version,model:'fixture',protocol:'chat-1',answers:Object.fromEntries(tasks.map(t=>[t.id,t.key]))}
assert.equal(lab.rate(lab.validate(good),tasks),100)
const bad={...good,answers:{...good.answers,[tasks[0].id]:'A or B'}}
assert.equal(lab.rate(bad,tasks),127/128*100)
for(const invalid of [{answers:{}},{version:'old'},{protocol:'grouped-cv-4'},{model:''},{answers:{...good.answers,x:'A'}}])assert.throws(()=>lab.validate({...good,...invalid}))
console.log('Benchmark checks passed',version)
