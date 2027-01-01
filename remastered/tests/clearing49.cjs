'use strict';
const {test,assert,make,play}=require('./tools/world.cjs');
const {inspect}=require('./tools/audit49.cjs');
const {sum}=World49;
test('the same failure redistributes deposits according to trust, including firms and remote offices',()=>{
 const base=play(make({events:'off',scenario:'regional',banks:3,maxBanks:3}),12,
  {nation:{reach:'nation'},scale:{wealth:{advisers:3},business:{bankers:3},insurance:{producers:3},acquiring:{sellers:3}}});
 function snapshot(trust,failure){
   const g=BW.clone(base),b=g.banks[0];
   // Hold the ordinary alternative at its neutral opening trust in both arms.
   // Whole operating accounts are won by the safest bank, not every strong one.
   b.trust=trust;g.banks[1].trust=75;g.banks[2].trust=25;
   if(failure)Events49.failure(g,g.banks[2],{log(){}});
   const price=Industry.price(g,b.id);
   const h=play(g),t=h.banks[0],x=Scale48.book(t);
   inspect(h);
   return {price,home:sum(h.districts,d=>d.deposits.b0),away:Nation.balance(t),
     company:sum(h.companies,c=>c.deposit==='b0'?c.cash:0),shops:sum(h.districts,d=>d.small.balances.b0||0),
     firms:x.firms.deposits,wealth:x.wealth.assets,linked:t.private.world.balances.links.deposits,total:t.deposits};
 }
 for(const trust of [94,28]){
   const normal=snapshot(trust,false),hit=snapshot(trust,true);
   for(const k in normal){
     const direction=k==='price'||trust<50?-1:1;
     assert.ok(direction*(hit[k]-normal[k])>0,trust+' trust · '+k+' '+normal[k]+' to '+hit[k]);
   }
 }
});
test('a safer competitor can take the uninsured account even from a high-trust runner-up',()=>{
 const g=make({banks:3,maxBanks:3}),[a,b,c]=g.banks;
 a.trust=94;b.trust=95;c.trust=25;
 const large=g.companies.find(d=>d.deposit===c.id);
 large.cash=1800000;
 const owners=g.companies.map(d=>d.deposit),sumBefore=sum(g.companies,d=>d.cash);
 const ctx={log(){},rng:()=>.999};
 Events49.flight(g,g.banks,ctx);
 assert.deepEqual(g.companies.map(d=>d.deposit),owners);
 Events49.failure(g,c,ctx);
 Events49.flight(g,g.banks,ctx);
 assert.equal(large.deposit,b.id);assert.equal(large.cash,1800000);
 assert.equal(sum(g.companies,d=>d.cash),sumBefore);
 assert.equal(g.companies.filter((d,i)=>d.deposit!==owners[i]).length,1);
});
test('a growing firm can outgrow the network without stranding deposits between turns',()=>{
 let g=make({banks:5,established:false});
 const c=g.companies.find(z=>z.deposit==='b0'&&z.id==='c0');
 c.growth={states:[Nation.local(g.opts)[0].state],stage:'Local'};c.age=11;
 c.due=50;c.risk=15;
 g=play(g);inspect(g);
 assert.equal(g.companies.find(z=>z.id===c.id).growth.states.length,2);
 assert.ok(g.history.some(r=>r.events.some(e=>JSON.stringify(e).includes('outgrew your branch'))));
});
test('an announced employer move leaves opening books intact until the destination is applied',()=>{
 const g=make({events:'normal'}),b=g.banks[0],c=g.companies.find(z=>z.deposit===b.id);
 const dest=Nation.states.find(s=>!Nation.local(g.opts).some(t=>t.state===s.id)&&!b.footprint.some(t=>Nation.stateFor(t).id===s.id));
 c.relocating={state:dest.id,district:'d3'};inspect(g);
 const h=play(g),moved=h.companies.find(z=>z.id===c.id);
 assert.equal(moved.awayState,dest.id);assert.equal(moved.relocating,undefined);
 assert.equal(c.deposit,b.id);assert.ok(h.events.some(e=>JSON.stringify(e).includes('without a local office')));
 inspect(h);
});
test('the archive remains independent after a new turn or private view',()=>{
 const g=play(make(),2),raw=JSON.stringify(g);
 const h=play(g),k=h.history[1];
 k.events[0].text='Changed in next turn only';
 k.stats.b0.income.fees=-1;k.stats.b0.share[0]=999;k.stats.b0.usCosts.branches=-1;
 const v=BW.view(g,'p0');v.history[1].stats.b0.income.fees=-1;
 assert.equal(JSON.stringify(g)===raw,true);
});
test('downside uses the opening public warning and follows the impact through recovery',()=>{
 const g=make(),safe=BW.clone(g);
 g.world.housing=148;
 const id=Events49.risks(g)[0].id,random=g.random;
 assert.equal(id,'housing');
 World49.drift(g,true);World49.drift(safe,false);
 assert.equal(g.world.event.id,id);
 assert.equal(g.world.event.left,3);assert.equal(safe.world.event,null);
 for(let i=0;i<3;i++)World49.drift(g);
 assert.equal(g.world.event.phase,'recovery');
 for(let i=0;i<4;i++)World49.drift(g);
 assert.equal(g.world.event,null);assert.equal(g.random,random);
});
