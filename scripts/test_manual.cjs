const fs=require('fs'), assert=require('node:assert/strict');
const js=fs.readFileSync('assets/app.js','utf8');
function section(start,end){return js.slice(js.indexOf(start),js.indexOf(end,js.indexOf(start)))}
const code = section('const manualKey','let FIX') + section('const TF =','const fmtV') + section('function todayConds','function renderToday') + 'let lastResult,page,sortKey,sortDir; ({T,runToday,get:()=>lastResult})';
for(const dir of ['data','data/books/b365r']){
 const cols={},lgIdx=new Map();
 let n=0;
 for(const code of Object.keys(require('../'+dir+'/manifest.json').leagues)){
  const data=require('../'+dir+'/leagues/'+code+'.json');
  lgIdx.set(code,lgIdx.size);
  for(const r of data.rows){
   data.cols.forEach((k,j)=>(cols[k]??=[]).push(r[j]));
   (cols.lg??=[]).push(lgIdx.get(code)); (cols.rel??=[]).push(2); n++;
  }
 }
 const api=require('node:vm').runInNewContext(code,{DB:{n,cols,lgIdx},BOOK:'b365',ls:{get:()=>({})},pf:parseFloat,okVal:(k,v)=>v>1,VIEW:'manual',stats:()=>{},renderToday:()=>{}});
 api.T.h='2.00';
 api.runToday(false);
 const count=api.get().idx.length;
 assert.equal(count,cols.oH.filter(v=>v===2).length);
 api.runToday(false,{...api.T,basis:'c',lg:'T1',tol:0.03});
 assert.equal(api.get().cs[0][0],'cH');
 assert.equal(api.T.lg,'');assert.equal(api.T.basis,'o');
 api.runToday(false);assert.equal(api.get().idx.length,count);
 api.T.tol=0.05;api.runToday(false);
 assert.equal(api.get().idx.length,cols.oH.filter(v=>v>=1.95&&v<=2.05).length);
 console.log(dir,n,count,api.get().idx.length);
}
