// Same opening, one order changed. 4.8 reference and 4.9 connection regression.
'use strict';
const {run}=require('./tools/lib2.cjs'),assert=require('node:assert/strict');
const changes={control:{},wealth:{wealth:{advisers:5}},merchants:{acquiring:{sellers:5}},policies:{insurance:{producers:5}},firms:{business:{bankers:5}},branches:{hire:3},ads:{cards:{marketing:24000}},savings:{policy:{depositRate:3.5}}};
const sum=x=>Object.values(x).reduce((s,v)=>s+v,0);
function trial(seed,key,world=true){
 const scale={cards:{marketing:8000,analysts:1},acquiring:{sellers:2},business:{bankers:2},wealth:{advisers:2},insurance:{producers:2},community:{compliance:1}};
 const c=changes[key],extra=c.policy||c.hire?c:{};
 if(c.cards)scale.cards.marketing=c.cards.marketing;
 else if(c!==extra)Object.assign(scale,c);
 const r=run({seed,scale:true,world,established:true,goals:[],duration:0,scenario:'regional',events:'off'},(g,b,m)=>m===1?{scale,policy:{depositRate:2},nation:{reach:'nation'},...extra}:{},24);
 assert.deepEqual(r.errs,[]);
 const {b,g}=r,x=Scale48.book(b);
 return {wealth:x.wealth.assets,merchants:sum(x.merchants),policies:sum(x.policies),firms:x.firms.count,cards:x.cards.accounts,
 home:g.districts.reduce((s,d)=>s+d.households[b.id],0),away:Nation.count(b),deposits:b.deposits,loans:b.loans,earnings:b.earnings};
}
function table(n=8,world=true){
 const out={};
 for(const key in changes){
  const row=out[key]={};
  for(let i=0;i<n;i++){
   const v=trial(11+i*23,key,world);
   for(const k in v)row[k]=(row[k]||0)+v[k]/n;
  }
 }
 const pct={};
 for(const key in out)pct[key]=Object.fromEntries(Object.keys(out[key]).map(k=>[k,Math.round(1000*(out[key][k]-out.control[k])/Math.max(1,Math.abs(out.control[k])))/10]));
 console.table(pct);
 return {out,pct};
}
if(require.main===module){
 const old=process.argv.includes('--old'),n=+process.env.BW_SEEDS||(process.env.NODE_TEST_CONTEXT?1:8);
 const {pct,out}=table(n,!old);
 if(old&&process.argv.includes('--capture'))require('fs').writeFileSync(__dirname+'/tools/reference48.json',JSON.stringify({out,pct},null,2)+'\n');
 if(!old&&n>=8)for(const k of ['wealth','merchants','policies','firms']){
   const links=Object.keys(pct[k]).filter(t=>![k,'earnings'].includes(t)&&Math.abs(pct[k][t])>=5);
   assert.ok(links.length>=2,k+' only moved '+links.join(', '));
   if(k==='wealth')assert.ok(pct[k].deposits>=5);
 }
}
module.exports={trial,table};
