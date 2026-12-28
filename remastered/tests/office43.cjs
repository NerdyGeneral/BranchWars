'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');require('../src/industry.js');require('../src/core.js');
const {BW,Econ,Works,NetworkOffice:N,Products}=globalThis;
const campaign=opts=>BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',boardCalls:'off',...opts});
const step=(g,p={})=>BW.settle(g,{p0:p,p1:{}});
const site=(district,type='retail')=>({works:[{district,type}]});
test('Regional construction and rent scale only when selected, using each site and each quoted order',()=>{
 const a=campaign(),base=a.banks[0],g=campaign({regionalCosts:true}),b=g.banks[0];
 assert.equal(Works.cost(base,site('d1')),180000);
 assert.equal(Works.newRent(base,'retail','d1'),6200);
 assert.equal(Works.cost(b,site('d1')),216000);
 assert.equal(Works.newRent(b,'retail','d1'),8060);
 const p={works:[...site('d1').works,...site('d3').works]};
 const before=structuredClone(g);
 assert.equal(Works.cost(b,p),216000+153000);
 assert.equal(Works.branchPrice(b,p,'retail','d1'),216000);
 assert.equal(Econ.forecast(g,b,p).income.projects,369000);
 assert.deepEqual(g,before);
 const started=step(g,p),next=step(JSON.parse(JSON.stringify(started))).banks[0];
 assert.equal(started.banks[0].income.projects,369000);
 assert.equal(next.income.projects,0);
 assert.equal(Works.monthly(Works.resolve(next,'d1')),8060);
 assert.equal(Works.monthly(Works.resolve(next,'d3')),4960);
 assert.equal(Works.refitCost(next,Works.resolve(next,'d1').id,'expand'),118800);
 assert.equal(Works.cost(b,site('d1','advertising')),85000);
});
test('Staging restricts only new sites until their opening date, including rapid construction',()=>{
 for(const construction of ['rapid','standard']){
   let g=campaign({staged:true,construction,cities:2});
   assert.equal(N.market(g,'d6').opens,4);
   assert.equal(N.market(g,'d5').opens,10);
   assert.match(BW.validate(g,'p0',site('d2')),/month 4/);
   assert.match(BW.validate(g,'p0',{branch:'d2'}),/month 4/);
   assert.equal(BW.validate(g,'p0',site('d2','advertising')),'');
   const firm=g.companies.find(c=>c.district==='d2');
   assert.equal(BW.validate(g,'p0',{bids:[{company:firm.id,service:'deposit'}]}),'');
   for(let i=0;i<3;i++)g=step(g);
   assert.ok(g.districts[2].deposits.b0>0);
   assert.ok(g.districts[2].loans.b0>0);
   assert.equal(BW.validate(g,'p0',site('d2')),'');
 }
});
test('Digital delivery is optional, has finite staff capacity and starts charging only after activation',()=>{
 for(const platform of ['build','license']){
   let g=campaign(),b=g.banks[0];
   const def=N.programs[platform],order={platform},before=JSON.stringify(g);
   assert.equal(Works.capacity(b,order),Works.capacity(b)-def.load);
   assert.equal(Econ.forecast(g,b,order).income.projects,def.cost);
   assert.equal(N.upkeep(b,order),0);
   assert.equal(Econ.forecast(g,b,order).income.overhead,Econ.forecast(g,b).income.overhead);
   assert.equal(JSON.stringify(g),before);
   for(let i=0;i<def.time;i++){
     g=step(g,i?{}:order);b=g.banks[0];
     assert.equal(b.income.projects,i?0:def.cost);
     assert.equal(b.private.platform.left,def.time-i-1);
     assert.ok(BW.validate(g,'p0',order));
     if(b.private.platform.left)assert.equal(N.files(b),0);
   }
   assert.equal(N.upkeep(b),def.monthly);
   assert.equal(N.files(b),20);
   assert.equal(N.files(b,{hire:6}),40);
   assert.equal(N.files(b,{policy:{service:4}}),0);
   assert.equal(Products.reviewCapacity(b)-Products.reviewCapacity(b,{platform:'cancel'}),20);
   assert.equal(Works.appeal(b,'d5','retail'),.05);
   assert.equal(Econ.forecast(g,b).income.overhead-Econ.forecast(g,b,{platform:'cancel'}).income.overhead,def.monthly);
   assert.equal(BW.view(g,'p1').banks[0].private,undefined);
   const ended=step(g,{platform:'cancel'}).banks[0];
   assert.equal(N.files(ended),0);assert.equal(ended.private.platform,undefined);
 }
});
test('Platform validation rejects unsupported actions, repeat billing and unstaffed launch',()=>{
 const g=campaign(),b=g.banks[0];
 for(const platform of ['cancel','free','constructor',true,{kind:'build',left:0}])assert.ok(BW.validate(g,'p0',{platform}));
 assert.ok(BW.validate(g,'p0',{platform:'build',policy:{service:4}}));
 assert.equal(BW.validate(g,'p0',{platform:'build',invest:'digital'}),'');
 assert.equal(Econ.forecast(g,b,{platform:'build',invest:'digital'}).income.projects,205000);
 const next=step(g,{platform:'build'});
 assert.equal(N.upkeep(next.banks[0]),0);
 const cancelled=step(next,{platform:'cancel'}).banks[0];
 assert.equal(cancelled.income.projects,0);assert.equal(cancelled.private.platform,undefined);
});

