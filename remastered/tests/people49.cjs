'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
const leaders=q=>({world:{leaders:q}});
const risk=action=>leaders({action});
test('the conduct switch is opt-in and rival personnel files are private',()=>{
 const g=make(),v=BW.view(g,'p0');
 assert.equal(g.opts.scandals,false);
 assert.ok(BW.validate(g,'p0',risk('hide')));
 assert.ok(v.banks[1].executives.business.name);
 assert.equal(v.banks[1].executives.business.honesty,undefined);
 assert.equal(v.banks[1].private,undefined);
 const on=make({scandals:true});
 assert.ok(BW.validate(on,'p0',risk('bribe')));
 const o=Bids49.offers(on,on.banks[0],{},'project')[0];
 assert.equal(BW.validate(on,'p0',Bids49.put(risk('bribe'),o,Bids49.defaults(o))),'');
});
test('standing orders respect budgets, manual choices and the monthly pause',()=>{
 const g=make(),b=g.banks[0];
 const offer=(mode,budget)=>leaders({rules:{wealth:{mode,budget}}});
 assert.ok(Managers.propose(g,b,offer('auto',900)).results[0].blocked);
 assert.equal(Managers.propose(g,b,offer('suggest',15000)).results[0].applied,false);
 const p=offer('auto',15000);
 assert.equal(Managers.propose(g,b,p).plan.scale.wealth.advisers,1);
 assert.equal(Managers.propose(g,b,{...p,hold:true}).plan.scale,undefined);
 assert.equal(Managers.propose(g,b,{...p,scale:{wealth:{advisers:2}}}).plan.scale.wealth.advisers,2);
});
test('a bank can counter a competing offer, a successful move changes loyalty and rival memory',()=>{
 const g=make({mode:'online',humans:2});
 const target=g.banks[1],head=target.private.world.leadership.heads.wealth;
 head.loyalty=45;head.ambition=68;
 const h=BW.settle(g,{p0:leaders({recruit:{line:'wealth',bank:'b1',raise:3600}}),p1:{}});
 assert.equal(h.banks[1].private.world.leadership.offers.wealth.from,'b0');
 const z=BW.settle(h,{p0:{},p1:{}}),saved=BW.settle(h,{p0:{},p1:leaders({raise:{wealth:5000}})});
 assert.equal(z.banks[0].executives.wealth.name,head.name);
 assert.equal(saved.banks[1].executives.wealth.name,head.name);
 assert.ok(z.banks[1].private.mind.history.b0.score<0);
});
test('a whistleblower triggers a fine, resignation, loss of trust and payment on the next close',()=>{
 const g=play(make({scandals:true,events:'off'}),1,risk('insider')),bank=g.banks[0],h=bank.private.world.leadership;
 assert.ok(h.insider>0&&bank.private.world.last.leaders.gain>0);
 const first=bank.executives.business.name;
 let z=g,hit=0;
 for(let i=0;i<14;i++){
   z=play(z,1);
   const a=z.banks[0];
   if(a.private.world.leadership.fine){
     hit=a.private.world.leadership.fine;assert.notEqual(a.executives.business.name,first);
     assert.ok(a.trust<bank.trust);break;
   }
 }
 assert.ok(hit>110000);
 const r=play(z,1).banks[0];
 assert.equal(r.private.world.last.leaders.fine,hit);assert.equal(r.private.world.leadership.cases.length,0);
});
test('concealed losses are restored by a voluntary disclosure without creating cash',()=>{
 const g=make({scandals:true,events:'off'}),base=play(g,1),a=play(g,1,risk('hide'));
 const n=a.banks[0].private.world.leadership.hidden;assert.ok(n>0);
 assert.equal(a.banks[0].cash,base.banks[0].cash);
 assert.equal(a.banks[0].equity-base.banks[0].equity,n);
 const b=play(a,1,leaders({audit:true})).banks[0];
 assert.equal(b.private.world.leadership.hidden,0);assert.ok(b.private.world.last.leaders.losses>=n);
});
