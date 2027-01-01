'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
const enter={world:{international:{0:'partner'}}},open={world:{international:{0:'office'}}};
const report=(g,p={})=>Econ.forecast(g,g.banks[0],p).national;
test('exports, transfers and currency exchange are earned by the serving businesses once',()=>{
 const g=make(),a=report(g),z=report(g,enter),r=z.connected.book.international;
 assert.ok(r.loans>0&&r.income.cards>0&&r.income.business>0);
 assert.equal(z.total.fees-a.total.fees,r.fees);
 assert.equal(z.total.overhead-a.total.overhead,r.overhead);
 assert.equal(z.cards.fees-a.cards.fees,r.income.cards);
 assert.equal(z.business.fees-a.business.fees,r.income.business);
 for(const c of g.companies)c.exporter=false;
 assert.ok(report(g,enter).connected.book.international.income.business<r.income.business);
});
test('trade freezes interrupt customers, existing exposure stays and money seeks safety',()=>{
 const g=play(make({events:'off'}),1,enter);
 const old=g.banks[0].private.world.routes[0];assert.ok(old.loans>0);
 g.world.foreign[0].freeze=2;
 const r=report(g).connected.book.international;
 assert.ok(r.loans>0&&r.loans<old.loans&&r.losses>0);
 assert.equal(r.fees,0);assert.ok(r.deposits>0);
 g.banks[0].trust=35;assert.equal(report(g).connected.book.international.deposits,0);
 play(g,2);
});
test('offices need six active months and cost money only on opening',()=>{
 const g=make({events:'off'});
 assert.match(BW.validate(g,'p0',open),/six months/);
 const h=play(g,6,enter);
 assert.equal(report(h,open).connected.book.international.setup,95000);
 const z=play(h,1,open);
 assert.equal(report(z).connected.book.international.setup,0);
 const a=report(z);
 z.random+=5;assert.deepEqual(report(z),a);
 assert.ok(z.banks.slice(1).some(b=>b.private.world.routes.some(r=>r.mode==='partner')));
});
