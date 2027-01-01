'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
test('4.9 requires 4.8 and early saves initialize missing books',()=>{
 const old=make({scale:false});assert.ok(!old.world&&!old.opts.world);
 assert.ok(BW.validate(old,'p0',{world:{links:{}}}));
 const g=make();delete g.banks[0].private.world;Econ.upgrade(g);
 assert.equal(g.banks[0].private.world.loans,0);
});
test('public world moves once, past months persist and forecasts cannot read hidden draws',()=>{
 const g=play(make(),6),v=BW.view(g,'p0'),b=v.banks[0],saved=JSON.stringify(v);
 const f=Outlook.project(v,b,{},12);
 assert.equal(f.expected.length,12);assert.equal(JSON.stringify(v),saved);
 assert.equal(Strategy.cycle(g,1).rate,4.25);
 assert.equal(g.world.regions.length,8);
 const copy=BW.clone(g);copy.random=773999;
 assert.deepEqual(Outlook.project(BW.view(copy,'p0'),b,{},12),f);
 assert.deepEqual(Econ.runway(g,g.banks[0]),Econ.runway(copy,copy.banks[0]));
 assert.equal(g.world.history.length,6);
 assert.equal(v.random,undefined);assert.equal(v.banks[1].private,undefined);
});
test('multiple company services share staff and referrals depend on a funded loan',()=>{
 const g=make(),b=g.banks[0],c=g.companies.find(c=>c.deposit===b.id);
 const p={world:{links:{[c.id]:['payroll','equipment']}}};
 assert.equal(BW.validate(g,'p0',p),'');
 const before=Products.serviceReport(g,b,p).info[c.id];
 assert.deepEqual(before.list,['payroll','equipment']);assert.deepEqual(before.billed,['payroll']);
 Econ.createLoan(g,b,c,40000,8,12);
 assert.ok(Products.serviceReport(g,b,p).info[c.id].billed.includes('equipment'));
 assert.ok(BW.validate(g,'p0',{world:{links:{[c.id]:['fake']}}}));
 assert.ok(BW.validate(g,'p0',{world:{unknown:1}}));
});
test('linked deposits remain distinct from wealth assets through save and reload',()=>{
 const g=play(make(),6,{scale:{wealth:{advisers:3},business:{bankers:2},acquiring:{sellers:1},insurance:{producers:1}}});
 const b=g.banks[0],x=b.private.world;
 assert.ok(x.deposits>0&&x.deposits<Scale48.book(b).wealth.assets);
 assert.deepEqual(play(g),play(BW.clone(g)));
});
