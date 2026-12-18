const assert=require('node:assert/strict'),{bank,make}=require('./bank')
for(let i=0;i<5;i++){
 const t=make(i)
 assert.equal(t.length,55)
 assert.equal(new Set(t.map(x=>x.d)).size,8)
 assert(t.some(x=>x.count===2))
 for(const x of t){
 const original=bank[i].find(y=>y.q===x.q&&y.code===x.code)
 assert.equal(x.key.length,x.count)
 assert.deepEqual(x.key.map(j=>x.options[j]).sort(),original.options.slice(0,x.count).sort())
 assert(x.why&&x.options.every(Boolean))
 }
}
