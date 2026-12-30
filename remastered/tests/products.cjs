'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
require('../src/products-ui.js');
const {BW,Econ,Products:P,ProductsUI:U}=globalThis;
const game=(opts={})=>BW.create({duration:0,goals:[],mode:'pass',humans:3,...opts});
const next=(g,p={})=>BW.settle(g,{p0:p,p1:{},p2:{}});
const total=arr=>arr.reduce((s,v)=>s+v,0);
const plan=products=>({products});
const order=(offer,method='license')=>plan({order:{offer,method}});
function check(g) {
  for(const b of g.banks){
    assert.equal(total(Object.values(b.household)),total(g.districts.map(d=>d.loans[b.id]||0)));
    assert.equal(b.cash+b.loans+b.securities,b.deposits+b.debt+b.equity);
    for(const d of g.districts){
      const locked=total(b.products.cds.filter(t=>t.district===d.id).map(t=>t.amount));
      assert.equal(locked+P.liquid(d,b),d.deposits[b.id]||0);
    }
  }
}
test('Product orders validate before cash and customer records can change',()=>{
  const g=game(),b=g.banks[0],before=structuredClone(g);
  for(const products of [null,[],{retail:'x'},{mix:[1,1,1,1,1]},{mix:[101,0,0,-1,0]},
    {mix:[20,20,20,20.5,19.5]},{cards:'constructor'},{wealth:[]},{order:null},{order:{offer:'everyday',method:'retire'}},
    {order:{offer:'cd',method:'build'}},{owned:{cd:'license'}},{scope:'d999'},{audience:'foo'},{premium:-25},{collections:1},
    {offer:'student'},{renew:1},{assets:1000000},{accounts:1000000},{cds:[]}]){
    assert.ok(BW.validate(g,'p0',plan(products)),JSON.stringify(products));
  }
  const p=plan({cards:'partner',wealth:'managed',order:{offer:'cd',method:'license'}});
  assert.equal(BW.validate(g,'p0',p),'');
  assert.equal(Econ.forecast(g,b,p).cost,148000);
  assert.equal(P.effects(g,b,p).platform,6000);
  assert.deepEqual(g,before);
});
test('Old three-product saves keep existing balances, rates, and missed payments',()=>{
  const g=game(),b=g.banks[0],d=g.districts[0];
  delete b.products;
  for(const key of ['business','middle','property'])delete b.household[key];
  const book=b.private.book[d.id];book.cards.late=230;
  const saved=structuredClone(b.private.book);
  P.init(g,b);
  P.totals(g,b);
  assert.deepEqual(saved,b.private.book);
  const changed=P.run(d,{...b,policy:{...b.policy,loanRate:20}},false),base=P.run(d,b,false);
  assert.equal(base.interest,changed.interest);
  assert.equal(base.remaining+base.principal+base.loss,d.loans[b.id]);
  const draw=P.split(100,8,b);
  assert.deepEqual([draw.mortgage.principal,draw.consumer.principal,draw.cards.principal],[68,24,8]);
  check(g);
});
test('Loan mix sliders preserve exactly 100%, even at 0 and 100',()=>{
  for(const mix of [P.standard,[10,15,5,65,5],[0,0,100,0,0],[0,90,5,5,0]]){
    for(let i=0;i<5;i++)for(let n=0;n<=100;n++){
      const result=U.rebalance(mix,i,n);
      assert.equal(result[i],n);assert.equal(total(result),100);
      assert.ok(result.every(x=>x>=0&&x<=100&&Number.isInteger(x)));
    }
  }
});
test('New credit is allocated across five products, accounts remain after issuer switch and transfer',()=>{
  const g=game(),b=g.banks[0];
  const p={policy:{growth:100},products:{mix:[0,50,0,25,25],cards:'partner'}};
  const r=next(g,p),bank=r.banks[0];
  assert.ok(bank.household.middle>0&&bank.household.business>0&&bank.household.property>0);
  assert.ok(bank.household.cards>0&&bank.household.cards<b.household.cards);
  assert.equal(P.split(10000,8,bank).cards.principal,0);
  assert.equal(P.split(10000,8,bank).middle.principal,5000);
  check(r);
  const prior=bank.household.business+r.banks[1].household.business;
  assert.ok(Econ.transfer(r,'b0','b1',{type:'loans',district:'d0'}));
  assert.equal(bank.household.business+r.banks[1].household.business,prior);
  check(r);
});
test('Card partnerships, owned cards and wealth programs carry distinct fees, costs and eligibility',()=>{
  const g=game(),b=g.banks[0];
  const baseline=P.effects(g,b),off=P.effects(g,b,plan({cards:'off'}));
  const partner=P.effects(g,b,plan({cards:'partner'}));
  assert.ok(baseline.cardFees>partner.cardFees&&partner.cardFees>off.cardFees);
  assert.ok(baseline.cardCost>partner.cardCost&&partner.cardCost>off.cardCost);
  assert.equal(off.cardFees,0);
  const r=next(g,plan({cards:'partner',wealth:'managed',retail:'rewards'})),x=r.banks[0];
  assert.ok(x.products.accounts>b.products.accounts);
  assert.ok(x.products.assets>0&&x.products.assets<=P.people(x).advisers*1650000);
  assert.ok(P.effects(r,x).wealthFees>P.effects(r,x,plan({wealth:'advice'})).wealthFees);
  assert.ok(P.validate(r,{...x,equity:0},plan({cards:'issued'})));
  assert.ok(P.validate(g,{...b,branches:[]},plan({wealth:'managed'})));
  const y=next(r,plan({cards:'off',wealth:'off'})).banks[0];
  assert.ok(y.products.accounts<x.products.accounts&&y.products.assets<x.products.assets);
  check(r);
});
test('Collections slow losses only with a lending banker, and cost remains visible',()=>{
  const g=game(),b=g.banks[0],d=g.districts[0];
  const before=P.run(d,b,true),cost=P.effects(g,b).overhead;
  b.products.collections=true;
  assert.ok(P.run(d,b,true).loss<before.loss);
  assert.equal(P.effects(g,b).overhead,cost+3800);
  b.policy.lending=0;
  assert.equal(P.run(d,b,true).loss,before.loss);
});
test('Licensing, building and retiring offers respond to staffing and district fit',()=>{
  let g=game();
  const p=order('student','build');
  g.banks[0].strategy.research.digital={paid:65000,model:0,route:0};
  assert.equal(BW.validate(g,'p0',p),'');
  g=next(g,{...p,policy:{retail:2}});
  assert.equal(g.banks[0].products.project.left,3);
  g=next(g,{policy:{retail:1}});
  assert.equal(g.banks[0].products.project.left,2);
  assert.ok(BW.validate(g,'p0',order('mobile')));
  g=next(next(g));
  const b=g.banks[0];
  assert.equal(b.products.offer,'student');
  assert.equal(P.effects(g,b).platform,1800);
  assert.ok(P.affinity(g.districts[2],b)>P.affinity(g.districts[3],b));
  const target={...b.products,audience:'Small firms'};
  assert.ok(P.reach(g.districts[3],target)>P.reach(g.districts[2],target));
  assert.ok(BW.validate(g,'p0',order('student','retire')));
  g=next(g,plan({offer:'everyday',order:{method:'retire',offer:'student'}}));
  assert.equal(P.effects(g,g.banks[0]).platform,0);
  check(g);
});
test('Targeted six-month CDs protect principal and coupons through transfer, repricing and release',()=>{
  let g=game();
  g=next(g,plan({order:{method:'license',offer:'cd'},scope:'d0',premium:25}));
  const b=g.banks[0];
  assert.equal(b.products.cds.length,1);
  const t=b.products.cds[0];
  assert.equal(t.rate,2.75);assert.equal(t.due,7);
  assert.equal(P.liquid(g.districts[0],b),g.districts[0].deposits.b0-t.amount);
  assert.ok(Econ.transfer(g,'b0','b1',{type:'deposits',district:'d0'}));
  assert.equal(b.products.cds.length,0);
  assert.deepEqual(g.banks[1].products.cds[0],t);
  check(g);
  while(g.month<7){
    g=BW.settle(g,{p0:plan({offer:'everyday'}),p1:{policy:{depositRate:3.5}},p2:{}});
    assert.deepEqual(g.banks[1].products.cds[0],t);
    check(g);
  }
  g=next(g);
  assert.equal(g.banks[1].products.cds.length,0);
  check(g);
});
test('Product pages and full monthly settlement survive a save round-trip',()=>{
  const g=game(),p=plan({order:{method:'license',offer:'cd'},mix:[10,20,30,30,10],collections:true});
  const r=next(g,p);
  assert.deepEqual(next(r),next(JSON.parse(JSON.stringify(r))));
  globalThis.UI={esc:String,money:String};
  const v=BW.view(r,'p0'),b=v.banks[0];
  for(const pane of ['cards','products','loans']){
    const html=U.render(v,b,{},pane);
    assert.ok(html.includes('data-product-'));
    assert.doesNotMatch(html,/undefined|NaN/);
  }
  assert.match(U.render(v,b,{},'loans'),/type="range"/);
  assert.match(U.render(v,b,{},'cards'),/Bank-issued cards/);
  assert.match(U.render(v,b,{},'products'),/Six-month CD/);
});
test('Recurring CDs renew at the new rate without repricing other vintages',()=>{
  let g=next(game(),plan({order:{method:'license',offer:'cd'},scope:'d0'}));
  while(g.month<7)g=next(g);
  const b=g.banks[0],before=structuredClone(b.products);
  const oldest=b.products.cds.find(t=>t.due===7);
  const p={policy:{depositRate:3},products:{premium:50}};
  assert.ok(oldest.amount>0);
  Econ.forecast(g,b,p);
  assert.deepEqual(b.products,before);
  const r=next(g,p),cds=r.banks[0].products.cds;
  const renewed=cds.find(t=>t.due===13);
  assert.ok(renewed.amount>=oldest.amount);
  assert.equal(renewed.rate,4);
  assert.ok(cds.filter(t=>t.due<13).every(t=>t.rate===2.5));
  check(r);
});
test('Fees, larger household balances and business contract priorities respond to program choices',()=>{
  const g=game(),b=g.banks[0],d=g.districts[2],c=g.companies[1];
  const changed=products=>({...b,products:{...b.products,...products}});
  const rewards=changed({retail:'rewards'}),saving=changed({retail:'highYield'});
  assert.ok(P.effects(g,rewards).cardFees>P.effects(g,b).cardFees);
  assert.ok(P.effects(g,saving).funding>P.effects(g,b).funding);
  assert.ok(P.weight(d,saving)>P.weight(d,b));
  const treasury=changed({business:'treasury'}),startup=changed({business:'entrepreneur'});
  assert.ok(P.contract(c,treasury,'merchant',false)>P.contract(c,b,'merchant',false));
  assert.ok(P.contract(c,startup,'deposit',false)>P.contract(c,b,'deposit',false));
  assert.ok(P.contract(c,startup,'deposit',true)<P.contract(c,b,'deposit',true));
  assert.equal(BW.view(g,'p0').banks[1].products,undefined);
});


test('Classic product rules control new issuance while legacy books are still serviced',()=>{
  const g=game({productRules:'classic'}),b=g.banks[0];
  assert.deepEqual(b.products.mix,[100,0,0,0,0]);
  const households=total(g.districts.map(d=>d.households.b0));
  assert.equal(P.shares(b.products)[5],Math.min(8,households/600));
  assert.equal(P.shares(game().banks[0].products)[5],8);
  assert.ok(b.household.consumer>0);
  const choose=products=>BW.validate(g,'p0',plan(products));
  for(const item of [{retail:'rewards'},{retail:'highYield'},{business:'treasury'},
    {business:'entrepreneur'},{mix:[10,10,10,40,30]},{wealth:'managed'}])assert.ok(choose(item));
  assert.equal(choose({mix:[100,0,0,0,0]}),'');
  const later=next(g).banks[0];
  assert.ok(later.household.consumer<b.household.consumer&&later.household.consumer>0);
  b.strategy.research.commercial={paid:70000,model:0,route:0};
  assert.equal(choose({business:'treasury',mix:[0,60,0,40,0]}),'');
  assert.match(choose({mix:[0,0,0,0,100]}),/Risk/);
  const draft={strategy:{research:{risk:{fund:55000,model:0,route:0}}},products:{mix:[0,0,0,0,100]}};
  assert.equal(BW.validate(g,'p0',draft),'');
  assert.ok(next(g,draft).banks[0].household.property>0);
  const open=game();
  assert.equal(BW.validate(open,'p0',plan({business:'entrepreneur',mix:[0,0,0,0,100]})),'');
});
test('A company plan reserves capacity and fees are collected exactly once from its employer',()=>{
  const g=game(),b=g.banks[0],base=next(g),c=g.companies[3];
  for(const services of [null,[],{c3:'invalid'},{c1:'treasury'},{c4:'deposit'},{c3:{plan:'line'}}]){
    assert.ok(BW.validate(g,'p0',plan({services})));
  }
  for(const key of Object.keys(P.plans)){
    const p=plan({services:{c3:key}});
    assert.equal(BW.validate(g,'p0',p),'');
    const start=structuredClone(g);
    const forecast=Econ.forecast(g,b,p);
    assert.equal(forecast.income.fees-Econ.forecast(g,b).income.fees,P.serviceReport(g,b,p).employerFees);
    assert.deepEqual(g,start);
    const r=next(g,p),s=r.banks[0].products,account=s.clients[c.id];
    assert.equal(account.plan,key);
    assert.equal(account.revenue,s.employerFees);
    assert.equal(r.banks[0].income.fees-base.banks[0].income.fees,s.employerFees);
    assert.equal(base.companies[3].cash-r.companies[3].cash,s.employerFees);
    assert.equal(r.companies[3].payroll,base.companies[3].payroll);
    assert.equal(r.companies[3].merchant,base.companies[3].merchant);
    assert.equal(account.penetration,key==='payroll'?5:0);
    assert.equal(s.creditBoost,key==='equipment'?.15:key==='line'?.08:0);
    assert.equal(P.serviceCost(g,b,p)>0,key!=='deposit');
    assert.equal(BW.view(r,'p1').banks[0].products,undefined);
    check(r);
  }
});
test('An uncovered credit service gets a recovery month then returns to the basic account',()=>{
  const g=game(),p={policy:{lending:0},products:{services:{c3:'line'}}};
  const one=next(g,p),client=one.banks[0].products.clients.c3;
  assert.equal(client.misses,1);
  assert.equal(client.coverage,0);
  assert.equal(client.revenue,0);
  const saved=next(one,{policy:{lending:1}});
  assert.equal(saved.banks[0].products.clients.c3.plan,'line');
  assert.equal(saved.banks[0].products.clients.c3.misses,0);
  const failed=next(one);
  assert.equal(failed.banks[0].products.clients.c3.plan,'deposit');
  assert.equal(failed.companies[3].deposit,'b0');
  assert.ok(failed.events.some(e=>e.text.includes('ended its credit line service plan')));
});
test('Multiple wealth centers split one fee per district and managed funds require a qualifying site',()=>{
  const g=game({productRules:'classic'}),b=g.banks[0];
  const p=plan({wealth:'managed'});
  assert.ok(BW.validate(g,'p0',p));
  b.facilities.d0='private';
  assert.equal(BW.validate(g,'p0',p),'');
  const flow=P.clientFlow(g,b,P.options(b,p),p);
  b.sites.second={...b.sites.d0};
  b.facilities.second='private';
  const flow2=P.clientFlow(g,b,P.options(b,p),p);
  assert.equal(flow2.capacity,flow.capacity+900000);
  assert.equal(flow2.byDistrict.d0.centers,2);
  assert.equal(flow2.byOffice.d0+flow2.byOffice.second,flow2.byDistrict.d0.fee);
  assert.ok(Math.abs(flow2.byOffice.d0-flow2.byOffice.second)<=1);
  assert.equal(total(Object.values(flow2.byDistrict).map(d=>d.fee)),flow2.wealthFees);
  assert.equal(total(Object.values(flow2.byDistrict).map(d=>d.assets)),flow2.assets);
  const r=next(g,p),owner=r.banks[0];
  assert.equal(owner.products.wealth,'managed');
  owner.facilities.second=owner.facilities.d0='retail';
  assert.equal(next(r).banks[0].products.wealth,'advice');
  check(r);
});
test('Runoff and principal use actual flows and rate-sensitive balances follow deposit sales',()=>{
  const g=game(),p={policy:{depositRate:5},products:{retail:'highYield'}};
  const r=next(g,p),b=r.banks[0],d=r.districts[0];
  assert.ok(b.products.runoff>0&&b.products.principal>0);
  assert.equal(b.products.principal,Econ.forecast(g,g.banks[0],p).principal);
  const hot=b.products.sensitive.d0,other=r.banks[1].products.sensitive.d0;
  assert.ok(hot>0&&P.sensitivity(d,b)>0);
  assert.ok(hot<=P.liquid(d,b));
  assert.ok(Econ.transfer(r,'b0','b1',{type:'deposits',district:'d0'}));
  assert.equal(b.products.sensitive.d0,undefined);
  assert.equal(r.banks[1].products.sensitive.d0,hot+other);
  assert.equal(b.products.clients.c0,undefined);
  assert.equal(r.banks[1].products.clients.c0.plan,'deposit');
  check(r);
});
test('Strategy, deposit products and new district loans interact without repricing old balances',()=>{
  const g=game(),b=g.banks[0];
  assert.ok(P.newRate(b,'mortgage',8)>P.newRate({...b,style:'Digital'},'mortgage',8));
  assert.ok(P.newRate({...b,style:'Commercial'},'middle',8)>P.newRate(b,'middle',8));
  assert.ok(P.effects(g,b).platformFees>0);
  const p={strategy:{style:'Digital'},products:{retail:'rewards'}};
  assert.ok(P.effects(g,b,p).retailFees>P.effects(g,b,plan({retail:'rewards'})).retailFees);
  const book=structuredClone(b.private.book);
  assert.equal(P.serviceCost(g,b,plan({business:'treasury'})),1);
  const coupon=P.newRate(b,'mortgage',8);
  for(const [k,n] of Object.entries({digital:2,commercial:2,risk:2,network:3})){
    b.strategy.research[k]={paid:Strategy.paths[k].costs[n-1],route:0,model:0};
  }
  assert.equal(P.serviceCost(g,b,plan({business:'treasury'})),0);
  assert.ok(P.newRate(b,'mortgage',8)>coupon);
  assert.ok(P.effects(g,b).funding<0);
  assert.deepEqual(b.private.book,book);
});
test('The product interface renders classic gates, policy shortcuts, service plans and financial detail',()=>{
  const g=BW.view(game({productRules:'classic'}),'p0'),b=g.banks[0],c=g.companies[3];
  globalThis.UI={esc:String,money:String};
  assert.match(U.policies(g,b,{}),/Protect margin/);
  assert.deepEqual(U.adjust([74,0,26,0,0],0,1,[]),[84,0,16,0,0]);
  assert.deepEqual(U.adjust([5,30,65,0,0],0,-1,[]),[0,30,70,0,0]);
  assert.deepEqual(U.adjust([100,0,0,0,0],0,-1,['','lock','lock','','lock']),[90,0,0,10,0]);
  assert.match(U.service(g,b,{},c),/Employer service plan/);
  assert.match(U.health(g,b,{}),/Rate-sensitive deposits/);
  assert.match(U.render(g,b,{},'loans'),/Research unlocks/);
  const cards=U.render(g,b,{},'cards'),wealth=U.render(g,b,{},'wealth');
  assert.match(cards,/Credit cards/);
  assert.doesNotMatch(cards,/wealth center/);
  assert.match(wealth,/wealth center/);
  assert.doesNotMatch(wealth,/New cardholders/);
  for(const [,choices] of Object.values(U.policyOptions(g)))for(const [,policy] of choices){
    assert.equal(BW.validate(g,'p0',{policy}),'');
  }
});
