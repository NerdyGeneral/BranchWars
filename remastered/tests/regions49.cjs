'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
test('six regional hires grow remote customers, fund three loan classes and remain private',()=>{
 const g=make({events:'off'}),b=g.banks[0],regional={};
 for(const site of b.footprint){
   const i=Regions49.region(site);
   regional[i]={team:(regional[i]?.team||0)+2,budget:600000,train:true};
 }
 const h=play(g,24,{world:{regional}}),base=play(g,24);
 const z=h.banks[0],x=z.private.world.last.regional;
 assert.ok(Nation.count(z)>1.1*Nation.count(base.banks[0]),[Nation.count(z),Nation.count(base.banks[0])]);
 assert.equal(World49.sum(z.private.world.teams),6);
 assert.ok(Object.values(x.byType).every(v=>v>0));
 assert.equal(World49.sum(Object.values(z.private.nation.offices),o=>Regions49.bookTotal(o.loans)),x.loans);
 assert.equal(BW.view(h,'p0').banks[1].private,undefined);
});
test('branch closure releases regional loans and an unsupported staff transfer fails',()=>{
 const g=play(make(),3),b=g.banks[0],site=b.footprint[0],i=Regions49.region(site);
 const invalid={world:{regional:{[i]:{move:1,team:1}}}};
 assert.ok(BW.validate(g,'p0',invalid));
 const h=play(g,1,{network:[{type:'exit',site}]});
 assert.ok(h.banks[0].private.world.last.regional.sold>0);
 assert.equal(h.banks[0].private.nation.offices[site],undefined);
});
test('regional staff moves use an existing home job and team budgets cap origination',()=>{
 const g=make(),b=g.banks[0],i=Regions49.region(b.footprint[0]);
 const h=play(g,1,{hire:-1,world:{regional:{[i]:{move:1,team:1,budget:15000}}}});
 assert.equal(h.banks[0].staff,b.staff-1);
 assert.equal(h.banks[0].private.world.teams[i],1);
 assert.ok(h.banks[0].private.world.last.regional.data[i].newLoans<=15000);
});
