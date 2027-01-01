'use strict';
const {test,assert,make,play}=require('./tools/world.cjs');
require('../src/world-ui.js');
test('skip checks the seat before advancing past an urgent decision',()=>{
 const g=make({scandals:true}),b=g.banks[0],x=b.private.world,h=x.leadership,a=h.heads.cards;
 const stop=()=>Events49.attention(BW.view(g,'p0'),'p0');
 const alert=(action,p={})=>WorldUI.alerts(g,b,p).some(row=>row[2]===action);
 assert.equal(stop(),'');
 g.banks[1].private.world.advisory.leaving='senior';
 assert.equal(stop(),'');
 assert.ok(!alert('w49:goto.services.advice'));
 h.offers.cards={name:a.name,raise:1200,from:'b1'};
 assert.match(stop(),/rival/);
 assert.ok(alert('w49:goto.people.heads'));
 assert.ok(!alert('w49:goto.people.heads',{world:{leaders:{raise:{cards:1200}}}}));
 delete h.offers.cards;
 x.advisory.leaving='junior';
 assert.match(stop(),/adviser/);
 assert.ok(alert('w49:goto.services.advice'));
 x.settings.advice.retain=true;
 assert.equal(stop(),'');assert.ok(!alert('w49:goto.services.advice'));
 h.investigation=1;
 assert.match(stop(),/investigation/);
 assert.ok(alert('w49:goto.people.conduct'));
 h.investigation=0;
 b.trust=50;
 assert.match(stop(),/risk/);assert.ok(alert('w49:goto.world.safety'));
 b.trust=90;
 g.world.event={id:'freeze',phase:'impact',national:true,start:g.month,left:2};
 assert.match(stop(),/risk/);assert.ok(alert('w49:goto.world.risks'));
 g.world.event=null;
 Bids49.receive(g,g.banks[1],{log(){}});
 assert.match(stop(),/resolution/);assert.ok(alert('w49:tender.failure'));
});
test('a pay request pauses on review, without blocking every subsequent month',()=>{
 let g=play(make(),4);
 const head=g=>g.banks[0].private.world.leadership.heads.cards;
 head(g).request=750;
 g.banks[0].private.world.leadership.heads.acquiring.ambition=45;
 assert.match(Events49.attention(g,'p0'),/pay request/);
 assert.ok(WorldUI.alerts(g,g.banks[0],{}).some(v=>v[0]==='Executive pay request'));
 g=play(g);
 assert.equal(head(g).request,750);
 assert.doesNotMatch(Events49.attention(g,'p0'),/pay request/);
});
test('bid suggestions use the same deposit interest as the player sees',()=>{
 const g=make(),b=g.banks[0];
 b.private.world.settings.desk.company={mode:'suggest'};
 const p={policy:{depositRate:7}},list=Bids49.offers(g,b,p,'company').filter(o=>o.bid.service==='deposit');
 assert.ok(list.some(o=>o.value<0));
 const q=Bids49.propose(g,b,p,'suggest');
 for(const o of list){
   const c=g.companies.find(z=>z.id===o.bid.company);
   assert.equal(o.value,Street.serviceValue(b,c,'deposit','standard',p).net);
   if(o.value<0)assert.ok(!Bids49.current(q,o));
 }
 assert.ok(WorldUI.alerts(g,b,p).some(v=>v[2]==='w49:tender.company'));
 assert.match(Events49.attention(g,'p0'),/suggested bids/);
});
