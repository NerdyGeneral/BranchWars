'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const {base}=require('./lib2.cjs');
const make=(o={})=>BW.create({...base,scale:true,world:true,established:true,goals:[],duration:0,seed:31,...o});
function audit(g){
 for(const b of g.banks.filter(b=>b.active)){
   const x=b.private.world;
   assert.equal(b.equity,b.cash+b.loans+b.securities-b.deposits-b.debt,b.name+' balance M'+g.month);
   for(const k of ['loans','deposits']){
     assert.ok(Number.isSafeInteger(b[k])&&b[k]>=0,b.name+' '+k);
     assert.equal(Object.values(x.balances).reduce((s,r)=>s+r[k],0),x[k],b.name+' linked '+k);
   }
 }
 assert.equal(g.month,g.world.month);
 assert.equal(g.world.history.length,g.month-1);
}
function play(g,n=1,first={}){
 for(let i=0;i<n&&!g.over;i++){
   const plan=typeof first==='function'?first(g,i):i?{}:first;
   if(BW.players(g).includes('p0'))assert.equal(BW.validate(g,'p0',plan),'');
   g=BW.settle(g,{p0:plan});audit(g);
 }
 return g;
}
module.exports={make,play,audit,test,assert};
