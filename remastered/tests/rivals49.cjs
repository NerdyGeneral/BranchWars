'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
test('planning uses only the public market and the acting bank’s own book',()=>{
 const g=play(make(),1),h=BW.clone(g);
 h.banks[0].cash+=6500000;h.banks[0].private.secret='confidential';h.random=444;
 const a=Econ.aiPlan(g,g.banks[1]),z=Econ.aiPlan(h,h.banks[1]);
 assert.deepEqual(a,z);
 const v=Rivals49.market(h,h.banks[1]);
 assert.equal(v.banks[0].private,undefined);assert.equal(v.random,undefined);
 assert.equal(v.banks[0].cash,undefined);
 assert.ok(!JSON.stringify(v).includes('confidential'));
 assert.equal(g.banks[1].private.mind.tested,6);
});
test('harder rivals review more alternatives over a longer horizon and publish completed moves',()=>{
 const expert=play(make({difficulty:'expert'}),3),slow=play(make({difficulty:'relaxed'}),3);
 const a=expert.banks[1],z=slow.banks[1];
 assert.ok(a.private.mind.tested>z.private.mind.tested);assert.equal(a.private.mind.horizon,6);
 const v=BW.view(expert,'p0');
 assert.ok(v.banks[1].leader.moves.length);assert.ok(!v.banks[1].private);
 assert.equal(v.banks[1].leader.goal,a.leader.goal);
});
test('negotiating a partnership proposes half the financing, and a truce is visible',()=>{
 const g=play(make(),1,{world:{diplomacy:{kind:'joint',target:'b1'}}});
 assert.equal(Bids49.offers(g,g.banks[0],{},'project')[0].terms.share,50);
 const h=play(g,1,{world:{diplomacy:{kind:'truce',target:'b1'}}});
 assert.equal(h.banks[1].leader.relations.b0,'Truce');
});
