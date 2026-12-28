'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
const {BW,Econ}=globalThis;
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const opts={duration:0,goals:[],maxBanks:5};
function check(g) {
  for(const b of g.banks.filter(b=>b.active)){
    const sumRetail=sum(g.districts,d=>d.loans[b.id]||0);
    assert.equal(b.cash+b.securities+b.loans,b.equity+b.debt+b.deposits,b.name+' assets');
    assert.equal(b.loans,sumRetail+sum(g.loans,l=>l.bank===b.id?l.principal:0));
    assert.equal(b.deposits,sum(g.districts,d=>d.deposits[b.id]||0)+sum(g.companies,c=>c.deposit===b.id?c.cash:0));
    const classes=['mortgage','consumer','cards','middle','business','property'];
    assert.equal(sumRetail,sum(classes,k=>b.household[k]));
    for(const k of classes)assert.equal(b.household[k],sum(g.districts,d=>b.private.book[d.id]?.[k]?.principal||0));
    assert.ok(b.policy.retail+b.policy.service+b.policy.lending<=b.staff);
    for(const k of ['cash','loans','securities','deposits','debt'])assert.ok(Number.isSafeInteger(b[k])&&b[k]>=0,b.name+' '+k);
  }
  for(const d of g.districts)assert.ok(sum(Object.values(d.households),n=>n)<=d.population);
  assert.equal(new Set(g.loans.map(l=>l.id)).size,g.loans.length);
}
const bid=(rate=7,amount=400000)=>({service:'loan',company:'c3',amount,rate});
test('Opening budgets, staff and lending authority are binding',()=>{
  const g=BW.create(opts);
  check(g);
  assert.equal(BW.validate(g,'p0',{bids:[bid()]}),'');
  for(const plan of [{bids:[bid(),bid()]},{policy:{reserve:49},bids:[bid()]},{policy:{lending:0},bids:[bid()]},
    {policy:{service:6,lending:2}},{bids:[bid(25)]},{bids:[bid(1,401000)]},{funding:'repay'},{branch:'d50'},
    {bids:[{service:'payroll',company:'c999'}]},{policy:{autoService:123}},{hire:1.1}])
    assert.notEqual(BW.validate(g,'p0',plan),'',JSON.stringify(plan));
  const forecast=Econ.forecast(BW.view(g,'p0'),g.banks[0],{bids:[bid()]});
  assert.equal(forecast.netLoans,400000);
  assert.equal(forecast.cash,g.banks[0].cash+forecast.profit+forecast.principal+forecast.income.losses-400000);
  assert.equal(forecast.margin,forecast.cash-forecast.reserve);
});
test('Atlas issues a single loan and independent service contracts',()=>{
  const g=BW.create({...opts,mode:'pass',humans:3});
  const manual={policy:{autoService:false,limit:0}};
  const a={...manual,bids:[bid(6.5,250000)]};
  const r=BW.settle(g,{p0:a,p1:manual,p2:manual});
  const rr=BW.settle(JSON.parse(JSON.stringify(g)),{p2:manual,p1:manual,p0:a});
  assert.deepEqual(r,rr);check(r);
  const atlas=r.companies[3],l=r.loans.filter(l=>l.company==='c3');
  assert.equal(l.length,1);assert.equal(l[0].principal,250000);
  assert.equal(atlas.request,150000);
  assert.equal(atlas.deposit,'b0');assert.equal(atlas.payroll,'b0');
  assert.ok(r.companies[9].employees>g.companies[9].employees);
  const s=BW.settle(r,{p0:manual,p1:{...manual,bids:[{service:'payroll',company:'c3'}]},p2:manual});
  check(s);
  assert.equal(s.companies[3].payroll,'b1');assert.equal(s.companies[3].deposit,'b0');
  const loan=s.loans.find(x=>x.id===l[0].id);
  assert.equal(loan.bank,'b0');assert.equal(loan.principal,250000-Math.ceil(250000/36));assert.equal(loan.term,35);
});
test('Restoring coverage on the final chance prevents contract termination',()=>{
  const g=BW.create({...opts,mode:'pass',humans:3});
  const quiet={policy:{autoService:false}};
  const turn=(g,service)=>BW.settle(g,{p0:{policy:{service,autoService:false}},p1:quiet,p2:quiet});
  const last=turn(turn(g,0),0);
  assert.equal(last.companies[3].misses.deposit,2);
  const fixed=turn(last,3),lost=turn(last,0);
  assert.equal(fixed.companies[3].misses.deposit,0);assert.equal(fixed.companies[3].deposit,'b0');
  assert.notEqual(lost.companies[3].deposit,'b0');
  check(last);check(fixed);check(lost);
});
test('Rapid project changes and acquisitions preserve customer identities',()=>{
  const g=BW.create(opts);
  const before=structuredClone(g);
  assert.equal(Econ.transfer(g,'b0','b0',{type:'bank'}),false);
  assert.deepEqual(before,g);
  for(const lot of [{type:'contract',company:'c3',service:'payroll'},{type:'branch',district:'d0'},
    {type:'loans',district:'d0'},{type:'deposits',district:'d3'},{type:'bank'}]){
    assert.ok(Econ.quote(g,'b0',lot));
    assert.ok(Econ.transfer(g,'b0','b1',lot),JSON.stringify(lot));
    assert.equal(Econ.transfer(g,'b0','b1',lot),false);
    check(g);
  }
  assert.ok(g.companies.every(c=>!['deposit','payroll','merchant'].some(k=>c[k]==='b0')));
});
test('Atlas failure writes off unrecovered principal once',()=>{
  const g=BW.create({...opts,mode:'pass',humans:3});
  const r=BW.settle(g,{p0:{bids:[bid()]},p1:{},p2:{}});
  const l=r.loans.find(l=>l.company==='c3');
  assert.ok(l);
  const c=r.companies[3];c.status='Closed';
  const t=BW.settle(r,{p0:{},p1:{},p2:{}});
  assert.ok(!t.loans.some(x=>x.id===l.id));assert.ok(t.banks[0].income.losses>=l.principal-l.collateral);check(t);
});
test('Sandbox capital and household repricing respect opening balances',()=>{
  for(const capital of [250000,2300000,50000000]){
    const g=BW.create({...opts,scenario:'sandbox',cities:4,capital});
    assert.equal(g.banks[0].equity,capital);check(g);
    const changed=BW.settle(g,{p0:{policy:{loanRate:20,autoRetail:false}}});
    const steady=BW.settle(g,{p0:{policy:{autoRetail:false}}});
    assert.equal(changed.banks[0].income.interest,steady.banks[0].income.interest);check(changed);
  }
});
test('Long regional campaigns reconcile every month',()=>{
  for(const [scenario,cities,banks] of [['community',1,3],['founder',1,2],['regional',2,4],['turnaround',1,3],['sandbox',4,16]]){
    let g=BW.create({...opts,scenario,cities,banks,seed:4168,hostile:true,governance:'full'});
    for(let k=0;k<72&&!g.over;k++){
      const p=scenario==='founder'&&!k?{hire:5,policy:{service:2,lending:2}}:{};
      g=BW.settle(g,{p0:p});check(g);
    }
    assert.ok(g.month>24);
  }
});

test('Returning from three deposit misses and a closure remains possible remotely',()=>{
  let g=BW.create({...opts,mode:'pass',humans:3});
  const noOffers={policy:{autoService:false,limit:0}};
  g=BW.settle(g,{p0:{branch:'d0',policy:{service:0,autoService:false}},p1:noOffers,p2:noOffers});
  for(let i=0;i<2;i++)g=BW.settle(g,{p0:noOffers,p1:noOffers,p2:noOffers});
  assert.equal(g.companies[3].deposit,null);assert.deepEqual(g.banks[0].branches,[]);
  g=BW.settle(g,{p0:{policy:{service:3},bids:[{company:'c3',service:'deposit'}]},p1:noOffers,p2:noOffers});
  assert.equal(g.companies[3].deposit,'b0');assert.deepEqual(g.banks[0].branches,[]);
  g=BW.settle(g,{p0:{branch:'d0'},p1:noOffers,p2:noOffers});
  assert.equal(g.banks[0].queue.length,1);check(g);
  g=BW.settle(g,{p0:{},p1:noOffers,p2:noOffers});
  assert.ok(g.banks[0].branches.includes('d0'));check(g);
});
test('Treasury can liquidate holdings, repay emergency debt and pass an examination',()=>{
  let g=BW.create(opts);
  const b=g.banks[0],cash=b.cash;
  b.cash=0;b.securities+=cash;
  b.compliance=70;g.month=6;
  g=BW.settle(g,{p0:{policy:{reserve:20,autoTreasury:true}}});
  assert.ok(g.events.some(e=>e.bank==='b0'&&e.text.includes('Treasury sold')));
  assert.ok(g.events.some(e=>e.bank==='b0'&&e.text.includes('Examination found')));
  assert.equal(g.banks[0].cash,Math.ceil(g.banks[0].deposits*.20));
  g=BW.settle(g,{p0:{policy:{reserve:3},funding:'borrow',invest:'audit'}});
  assert.ok(g.banks[0].compliance<55);assert.ok(g.banks[0].debt>=250000);
  const debt=g.banks[0].debt;
  g=BW.settle(g,{p0:{funding:'repay'}});check(g);
  assert.equal(g.banks[0].debt,debt-250000);
});
test('Cash left by losing a manual offer can fund routine lending but cannot duplicate a draw',()=>{
  const g=BW.create(opts);
  const p={policy:{lending:1,growth:100},bids:[bid(6.5),{service:'loan',company:'c0',amount:120000,rate:4}]};
  const g2=BW.settle(g,{p0:p});check(g2);
  assert.equal(g2.loans.filter(l=>l.bank==='b0'&&l.opened===1).length,2);
  const q=Econ.forecast(g,g.banks[0],p);
  assert.equal(g2.banks[0].loans,g.banks[0].loans+q.netLoans-q.principal-g2.banks[0].income.losses);
});


test('Department budgets cap monthly automation independently from signed executive orders',()=>{
  const g=BW.create({...opts,mode:'pass',humans:3});
  for(const key of ['commercialBudget','retailBudget','treasuryBudget']) {
    assert.equal(g.banks[0].policy[key],5000000);
    for(const bad of [-1,50_000_001,2.75])assert.ok(BW.validate(g,'p0',{policy:{[key]:bad}}));
  }
  const hold={policy:{autoService:false,limit:0}};
  const b=g.banks[0],plan={policy:{commercialBudget:120000,retailBudget:3000,growth:100},bids:[bid(6)]};
  const before=Econ.forecast(g,b,plan);
  const settled=BW.settle(g,{p0:plan,p1:hold,p2:hold});check(settled);
  const draws=settled.loans.filter(l=>l.bank===b.id&&l.opened===1);
  assert.equal(sum(draws,l=>l.principal),400000+120000);
  assert.equal(settled.banks[0].loans,b.loans+520000+3000-before.principal-settled.banks[0].income.losses);
  const blocked={policy:{commercialBudget:0,retailBudget:0}};
  const noNew=BW.settle(g,{p0:blocked,p1:hold,p2:hold});
  assert.equal(noNew.banks[0].loans,b.loans-before.principal-noNew.banks[0].income.losses);
  b.securities+=b.cash;b.cash=0;
  const t=BW.settle(g,{p0:{policy:{reserve:20,treasuryBudget:6000}},p1:hold,p2:hold});
  assert.equal(t.banks[0].securities,b.securities-6000);
  const stop=BW.settle(g,{p0:{policy:{reserve:20,treasuryBudget:0}},p1:hold,p2:hold});
  assert.equal(stop.banks[0].securities,b.securities);
});
