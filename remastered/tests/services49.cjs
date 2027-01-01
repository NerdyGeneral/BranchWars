'use strict';
const {test,assert,make,play}=require('./tools/world.cjs');
const orders=(lines,teams={},sell=0)=>({world:{services:{lines,teams,sell}}});
const forecast=(g,p)=>Econ.forecast(g,g.banks[0],p).national;
const staff={count:2,auto:false};
test('whole-dollar mortgage sales release cash and remove the original cohort principal once',()=>{
 const g=make({events:'off'}),p=orders({}, {},200000);
 assert.ok(BW.validate(g,'p0',orders({}, {},1e10)));
 const a=forecast(g,{}),z=forecast(g,p);
 assert.equal(a.loans-z.loans,200000);
 const x=play(g,1),y=play(g,1,p),b=y.banks[0],r=b.private.world.last.services;
 assert.equal(x.banks[0].loans-b.loans,r.sold);
 assert.equal(b.cash-x.banks[0].cash,r.sold+r.premium);
 for(const d of y.districts){
   const m=b.private.book[d.id].mortgage;
   assert.ok(m.principal>=m.late);
   if(m.cohorts)assert.equal(World49.sum(m.cohorts,z=>z[0]),m.principal);
 }
 assert.equal(play(y,1).banks[0].private.world.last.services.sold,0);
});
test('specialists, demand, runoff and cash bound products, with real links to other teams',()=>{
 const g=make({events:'off'}),empty=forecast(g,orders({equity:true}));
 assert.equal(empty.connected.book.services.loans,0);
 const p=orders({equity:true,payroll:true,health:true},{home:{auto:true,count:3},business:staff,cards:staff});
 const z=forecast(g,p);
 assert.ok(z.cards.capacity.total>empty.cards.capacity.total);
 const h=play(g,1,p),x=h.banks[0].private.world.last.services;
 assert.ok(x.loans>0&&x.deposits>0&&x.teams.home===1);
 const same=play(g,1,orders({equity:true,health:true},p.world.services.teams));
 assert.ok(forecast(h,{}).cards.fromOwn>forecast(same,{}).cards.fromOwn);
 const end=play(h,1,orders({equity:false})).banks[0].private.world.last.services;
 assert.ok(end.loans<x.loans&&end.loans>0&&end.losses>0);
});
test('shared credit is a company loan and servicing rights confer no mortgage principal',()=>{
 const g=make(),b=g.banks[0];let p=orders({},{home:staff,business:staff});
 for(const k of ['syndicate','rights']){
   const o=Bids49.offers(g,b,p,k)[0];p=Bids49.put(p,o,Bids49.defaults(o));
 }
 const h=play(g,1,p),r=h.banks[0].private.world.last.services;
 assert.ok(h.loans.some(l=>l.bank===b.id&&l.syndicate&&l.principal>0));
 assert.equal(r.serviced,10e6);assert.ok(r.serviceFee>0);assert.equal(r.loans,0);
});
test('a bank client pays for clearing, and failure leaves its provider exposed',()=>{
 const g=play(make(),2,orders({checks:true},{business:staff}));
 const bank=g.banks[0],client=g.banks.find(t=>g.world.interbank.some(v=>v.bank===bank.id&&t.id===v.client));
 assert.ok(client&&bank.private.world.last.services.fees>0);
 Services49.failure(g,client);
 assert.ok(bank.private.world.services.defaulted>0);
});
