const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const s=fs.readFileSync('assets/app.js','utf8')
const api=vm.runInNewContext(s.slice(s.indexOf('function lastSunday'),s.indexOf('/** Kullanıcının elle'))+';const normTeam=s=>s.toLowerCase(),lgName=s=>s;'+fs.readFileSync('assets/surprise.js','utf8')+';({htFixtures,htCompare,htPool,htCodes,halfResult})')
const c={},keys='hh ha fh fa oH oD oA cH cD cA src rel dt'.split(' ')
for(const k of keys)c[k]=[]
let n=0
for(const code in require('../data/manifest.json').leagues){
 const {cols,rows}=require('../data/leagues/'+code+'.json')
 for(const r of rows){
  for(const k of keys)c[k].push(k==='dt'?+r[0].replaceAll('-',''):k==='src'?0:k==='rel'?2:r[cols.indexOf(k)]??-1)
  n++
 }
}
const now=Date.now(),cut=+new Date(now+10800000).toISOString().slice(0,10).replaceAll('-','')
const pool=api.htPool(c,n,cut)
console.log(n,pool.codes.length,pool.counts)
assert.equal(pool.counts.reduce((a,b)=>a+b),pool.codes.length)
const fixtures=api.htFixtures({...require('../data/fixtures.json'),live:require('../data/live/fixtures.json')},now)
console.log(fixtures.length)
for(const f of fixtures.filter(x=>x.start>now)){
 const {n,counts}=api.htCompare(pool,f.odds,.03)
 assert.equal(n,counts.reduce((a,b)=>a+b))
 console.log(f.day,f.h,f.a,f.odds.join('/'),n,counts.slice(0,4).join('/'),counts.slice(0,4).map(x=>(100*x/n).toFixed(2)).join('/'))
}
for(const [i,code] of api.htCodes.entries()){
 const [h,a]=code.split('/').map(Number)
 const result=api.halfResult(+(h===1),+(h===2))+'/'+api.halfResult(+(a===1),+(a===2))
 assert.equal(result,code)
}
const exact={codes:[0,1,2],indices:[7,8,9],raw:[200,300,400,200,300,401,300,450,600]}
assert.deepEqual([...api.htCompare(exact,[2,3,4],0,true).rows],[7])
assert.equal(api.htCompare(exact,[2,3,4.02],0).n,0)
const i=pool.indices[0]
const sample=['H','D','A'].map(k=>c[(c.cH[i]>1&&c.cD[i]>1&&c.cA[i]>1?'c':'o')+k][i])
assert.ok(api.htCompare(pool,sample,0,true).rows.includes(i))
const openPool=api.htPool(c,n,cut,false),closePool=api.htPool(c,n,cut,true)
for(const [set,prefix] of [[openPool,'o'],[closePool,'c']]){
 set.indices.forEach((idx,j)=>{
  for(const [k,key] of ['H','D','A'].entries()){
   assert.ok(c[prefix+key][idx]>1)
   assert.equal(set.raw[j*3+k],Math.round(c[prefix+key][idx]*100))
  }
 })
 console.log(prefix,set.codes.length)
}
