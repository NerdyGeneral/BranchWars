'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
test('events are gated, create warnings and end after the recovery window',()=>{
 const g=make({events:'off'});assert.equal(World49.sum(Events49.risks(g),v=>v.chance),0);
 g.opts.events='severe';g.world.housing=150;
 assert.equal(Events49.risks(g)[0].id,'housing');
 const trigger=World49.modules.find(m=>m.id==='safety').beforeMove,ctx={rng:()=>0,log(){}},shocks={};
 trigger(g,g.banks,ctx,{},shocks);assert.ok(shocks.housing<0);
 assert.equal(g.world.event.phase,'impact');
 const h=play(g,7);assert.equal(h.world.event,null);
});
test('trust drains large accounts before retail and public assistance is conditional',()=>{
 const g=make(),b=g.banks[0];b.trust=55;
 assert.ok(Events49.pressure(b,'company')>Events49.pressure(b,'firm'));assert.equal(Events49.pressure(b),0);
 const p={world:{safety:{action:'rescue'}}},h=play(g,1,p);
 assert.ok(h.banks[0].private.world.rescue>0);
 assert.ok(BW.validate(h,'p0',{industry:[{type:'dividend'}]}));
 assert.ok(BW.validate(h,'p0',{people:{care:'bonus'}}));
 assert.ok(Recovery.quote(g,b).available>250000);
});
test('manual, suggest, automatic and fill bids respect category and total limits',()=>{
 const g=make(),b=g.banks[0];
 const draft={world:{desk:{total:100000,rules:{company:{mode:'suggest'}}}}};
 assert.equal(Bids49.propose(g,b,draft),draft);
 const next=Bids49.propose(g,b,draft,'suggest');assert.ok(next.bids.length);
 assert.equal(next.bids.filter(o=>o.amount>100000).length,0);
 draft.world.desk.rules.company.mode='auto';
 assert.ok(Managers.propose(g,b,draft).plan.bids.length);
 assert.ok(BW.validate(g,'p0',{world:{desk:{offers:{ghost:{price:0}}}}}));
 play(g,2,Bids49.propose(g,b,draft,'fill'));
});
test('a receiver publishes whole and split lots before resolving, preserving balance sheets',()=>{
 const g=make({maxBanks:3}),z=g.banks[1];z.distress=3;
 Bids49.receive(g,z,{log(){}});
 const v=BW.view(g,'p0'),offers=Bids49.offers(v,v.banks[0],{},'failure');
 assert.ok(offers.some(a=>a.lot.type==='loans'));assert.ok(offers.some(a=>a.lot.type==='bank'));
 const whole=offers.find(a=>a.lot.type==='bank');
 const h=play(g,1,Bids49.put({},whole,Bids49.defaults(whole)));
 assert.equal(h.banks[1].active,false);
});
