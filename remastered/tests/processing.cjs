'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,People,Works,Econ,Products}=globalThis;
const setup=()=>BW.create({scenario:'network',cities:4,banks:2,maxBanks:2,
  mode:'pass',humans:2,contest:'sandbox',boardCalls:'off'});
const turn=(g,p={})=>BW.settle(g,{p0:p,p1:{}});
const order=posts=>({people:{posts}});
const convert=(b,site,action)=>({site,district:b.sites[site].district,action});

test('A queued processing center begins idle and only adds slots for local processing staff',()=>{
  let g=setup();
  const district=g.banks[0].branches[0],base=Econ.loanSlots(g.banks[0]);
  g=turn(g,{works:[{district,type:'processing'}]});
  assert.equal(g.banks[0].income.projects,90000);
  assert.equal(Econ.loanSlots(g.banks[0]),base);
  g=turn(BW.clone(g));
  const b=g.banks[0],s=Works.sites(b).find(x=>x.type==='processing');
  assert.equal(Works.monthly(s),3000);
  assert.equal(Econ.loanSlots(b),base);
  const posts=People.autoPosts(b,{},{site:s.id}),p=order(posts);
  assert.deepEqual(posts.map(o=>b.people.roster.find(x=>x.id===o.id).team),['lending','operations']);
  assert.equal(Econ.loanSlots(b,order([posts[1]])),base);
  assert.equal(Econ.loanSlots(b,order([posts[0]])),base+1);
  assert.equal(Econ.loanSlots(b,p),base+2);
  assert.equal(Econ.serviceSlots(b,p),Econ.serviceSlots(b));
  assert.equal(Products.reviewCapacity(b,p),Products.reviewCapacity(b));
  assert.equal(People.effects(b,p).offices[district],undefined);
  assert.equal(BW.validate(g,'p0',p),'');
  const after=turn(g,p).banks[0];
  assert.equal(Econ.loanSlots(after),base+2);
  assert.deepEqual(People.autoPosts(after,{},{site:s.id}),[]);
  assert.equal(Econ.loanSlots(after,{refit:convert(after,s.id,'close')}),base);
  assert.equal(Econ.loanSlots(after,{refit:convert(after,s.id,'retail')}),base);
  assert.equal(Econ.serviceSlots(after,{refit:convert(after,s.id,'expand')}),Econ.serviceSlots(after));
  assert.match(BW.validate(g,'p0',{people:{office:{site:s.id,upgrade:'suite'}}}),/customer-facing/);
});

test('Back offices have no storefront, cannot borrow HQ roles, and process independently',()=>{
  const g=setup(),b=g.banks[0],[a,z,h]=b.branches;
  b.facilities[a]=b.facilities[z]='processing';
  b.facilities[h]='hq';
  const staff=k=>b.people.roster.filter(x=>x.team===k);
  staff('operations')[0].site=h;
  staff('operations')[1].site=z;
  staff('lending')[0].site=a;
  assert.equal(Works.hasFrontOffice(b,a),false);
  assert.equal(Works.appeal(b,a,'commercial'),0);
  assert.equal(Works.appeal(b,a,'retail'),0);
  const sites=People.coverage(b);
  assert.ok(!sites.find(x=>x.id===a).help);
  assert.equal(People.effects(b).processing,1);
  const p=order([{id:staff('lending')[1].id,site:a},{id:staff('operations')[2].id,site:a}]);
  assert.equal(People.effects(b,p).processing,3);
  const second=order([{id:staff('lending')[1].id,site:z}]);
  assert.equal(People.effects(b,second).processing,3);
  assert.equal(People.effects(b).processing,1);
});

test('Extra slots reach actual household originations only when demand, budget and funding allow',()=>{
  const g=setup(),b=g.banks[0],site=b.branches[0];
  b.facilities[site]='processing';
  const posts=People.autoPosts(b,{},{site});
  const run=(assigned,retailBudget=5000000)=>turn(g,{...order(assigned),policy:{growth:100,loanRate:6,limit:0,retailBudget}});
  const empty=run([]),active=run(posts),limited=run(posts,100000);
  const receipt=state=>state.banks[0].private.processing;
  assert.equal(receipt(empty).amount,840000);
  assert.equal(receipt(active).amount,1260000);
  assert.equal(active.banks[0].loans-empty.banks[0].loans,420000);
  assert.equal(receipt(limited).amount,100000);
  assert.equal(receipt(limited).unprocessed,0);
  assert.ok(receipt(empty).unprocessed>0);
  assert.equal(BW.view(active,'p1').banks[0].private,undefined);
  assert.equal(BW.view(active,'p0').banks[0].private.processing.slots,6);
  const disabled=turn(g,{...order(posts),policy:{autoRetail:false,limit:0}});
  assert.equal(receipt(disabled).amount,0);
  assert.equal(receipt(disabled).unprocessed,0);
  const constrained=BW.clone(g),bank=constrained.banks[0];
  bank.cash=Math.ceil(bank.deposits*.1)+50000;
  bank.equity=bank.cash+bank.loans+bank.securities-bank.deposits-bank.debt;
  assert.equal(Econ.forecast(constrained,bank).lending.cash,50000);
  assert.ok(receipt(turn(constrained,{...order(posts),policy:{limit:0}})).amount<=50000);
});

test('Underwriting preview uses actual forecast losses, handles milestones and stops at level ten',()=>{
  const g=setup(),b=g.banks[0];
  for(let n=0;n<=10;n++){
    b.training=n;
    const snapshot=BW.clone(g),p={invest:'training'},t=Econ.trainingPreview(g,b,p);
    assert.equal(t.cut,Math.min(32,n*3.5));
    assert.equal(t.saved,Econ.forecast(g,b).income.losses-Econ.forecast(g,b,p).income.losses);
    assert.equal(t.extraService,[2,5,8].includes(n)?b.policy.service:0);
    assert.equal(Econ.loanSlots(b,p),Econ.loanSlots(b));
    assert.deepEqual(g,snapshot);
  }
  assert.match(BW.validate(g,'p0',{invest:'training'}),/level 10/);
  b.training=9;
  assert.equal(Econ.trainingPreview(g,b).nextCut,32);
  const next=turn(g,{invest:'training'}).banks[0];
  assert.equal(next.training,10);
  assert.equal(next.income.projects,60000);
});

test('Review warnings use the same four distress boundaries as the monthly close',()=>{
  const healthy={equity:100,debt:200,compliance:94};
  assert.deepEqual(Econ.distressReasons(healthy,6),[]);
  assert.equal(Econ.distressReasons({...healthy,equity:0,compliance:95},5.9).length,4);
  const g=setup(),b=g.banks[0];
  b.compliance=99;
  assert.match(Econ.forecast(g,b).warnings.join(' '),/compliance/);
  const bad=turn(g);
  assert.equal(bad.banks[0].distress,1);
  assert.deepEqual(Econ.forecast(bad,bad.banks[0],{invest:'audit'}).warnings,[]);
  assert.equal(turn(bad,{invest:'audit'}).banks[0].distress,0);
});

test('Company bids share the same processing slots, lending freeze and cash reserve',()=>{
  const g=setup(),b=g.banks[0],site=b.branches[0];
  b.facilities[site]='processing';
  const bids=g.companies.filter(c=>c.request).slice(0,6).map(c=>({
    company:c.id,service:'loan',amount:10000,rate:5
  }));
  assert.equal(bids.length,6);
  assert.match(BW.validate(g,'p0',{bids}),/4 loan slots/);
  const p={bids,...order(People.autoPosts(b,{},{site}))};
  assert.equal(BW.validate(g,'p0',p),'');
  assert.equal(Econ.forecast(g,b,p).lending.cash,Econ.forecast(g,b).lending.cash-60000);
  b.compliance=80;
  assert.match(BW.validate(g,'p0',p),/frozen/);
  b.compliance=0;
  b.cash=Math.ceil(b.deposits*.1);
  assert.match(BW.validate(g,'p0',p),/cash minimum/);
});
