'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,Econ,Opportunities}=globalThis;
const fresh=opts=>BW.create({contest:'sandbox',boomtowns:true,mainStreet:true,
  mode:'pass',banks:2,maxBanks:2,humans:2,...opts});
const quiet={bidding:{mode:'manual'},policy:{autoRetail:false}};
const step=(g,p=quiet)=>BW.settle(g,{p0:p,p1:quiet});
const bid=rate=>({company:'c3',service:'loan',amount:120000,rate});

test('A cash cushion exception funds only the explicit company offer, even on rejection',()=>{
  const g=fresh(),b=g.banks[0];
  for(const rate of [8,22]){
    const p={bidding:{cushion:50000000},bids:[bid(rate)]};
    assert.equal(BW.validate(g,'p0',p),'');
    assert.equal(Econ.forecast(g,b,p).lending.cash,0);
    const h=step(g,p),x=h.banks[0];
    const loans=h.loans.filter(l=>l.bank===b.id&&l.opened===g.month);
    assert.deepEqual(loans.map(l=>[l.company,l.principal]),rate===8?[['c3',120000]]:[]);
    assert.equal(x.private.bidReport.smallLoans,0);
    assert.equal(x.private.processing.amount,0);
    assert.equal(x.products.statement.financed,0);
  }
});

test('A rejected offer releases only ordinary spare cash, and routine forecasts respect the cushion',()=>{
  const g=fresh(),b=g.banks[0];
  const free=Econ.forecast(g,b,{bidding:{cushion:0}}).lending.cash;
  const bidding={cushion:free-60000};
  assert.equal(Econ.forecast(g,b,{bidding}).lending.cash,60000);
  const h=step(g,{bidding,bids:[bid(22)],policy:{growth:100}});
  assert.equal(h.banks[0].private.processing.amount,60000);
  assert.equal(Econ.forecast(h,h.banks[0]).lending.cash,
    Math.max(0,Econ.forecast(h,h.banks[0],{bidding:{cushion:0}}).lending.cash-bidding.cushion));
  const old=fresh({mainStreet:false}),q=old.banks[0];
  assert.equal(Econ.forecast(old,q).lending.cash,q.cash-Math.ceil(q.deposits*q.policy.reserve/100));
});

test('Small business onboarding reserves existing customers in every district before filling free places',()=>{
  for(const cities of [1,4]){
    let g=fresh({cities});
    for(let i=0;i<5;i++){
      g=step(g,{policy:{service:1,lending:0},bidding:{local:false}});
      const r=g.banks[0].private.bidReport;
      for(const key of ['accounts','merchants']){
        const total=g.districts.reduce((n,d)=>n+(d.small[key].b0||0),0);
        assert.equal(r[key],total);
        assert.ok(total<=150);
        if(i>=2)assert.equal(total,150);
      }
    }
  }
});

test('Downsizing keeps clients above capacity until normal turnover makes room',()=>{
  const g=step(fresh({cities:4}),{policy:{service:3,lending:0},bidding:{local:false}});
  const policy={service:1,lending:0};
  const automatic=step(g,{policy,bidding:{local:false}});
  const paused=step(g,{policy,bidding:{mode:'manual'}});
  for(const key of ['accounts','merchants']){
    const clients=h=>h.districts.map(d=>d.small[key].b0||0);
    assert.deepEqual(clients(automatic),clients(paused));
    assert.ok(automatic.banks[0].private.bidReport[key]>150);
  }
});

function localLoan(seed){
  const g=step(fresh({seed})),offer=Opportunities.offers(g).find(o=>o.kind==='loan');
  // Decline named company loans so the entire budget is available to the
  // local opportunity and the small business pool that follows it.
  const bids=g.companies.filter(c=>c.request).map(c=>({company:c.id,service:'loan',amount:0}));
  function run(commercialBudget,manual=false){
    const h=step(g,{bids,policy:{autoRetail:false,commercialBudget},
      bidding:{mode:'balanced',local:true,risk:100,priority:'loans'},...(manual?{opportunity:offer.d.id}:{})});
    const {bidReport:r,processing}=h.banks[0].private;
    const {result}=r.rows.find(z=>z.name===offer.name);
    return {result,loans:r.smallLoans,slots:processing.committed};
  }
  return {run,amount:offer.value};
}

test('A direct local loan uses a slot and cash but leaves the delegated budget available',()=>{
  const {run,amount}=localLoan(3);
  const direct=run(90000,true);
  assert.equal(direct.result,'won');
  assert.equal(direct.slots,1);
  assert.ok(direct.loans>0&&direct.loans<=90000);
  const skipped=run(90000);
  assert.equal(skipped.result,'skipped');
  assert.equal(skipped.slots,0);
  assert.equal(skipped.loans,direct.loans);
  assert.deepEqual(run(amount),{result:'won',loans:0,slots:1});
  assert.deepEqual(run(amount+90000),direct);
});

test('An unsuccessful automatic local loan leaves its entire budget and slot available',()=>{
  const {run,amount}=localLoan(1);
  const r=run(amount);
  assert.equal(r.result,'lost');
  assert.equal(r.slots,0);
  assert.equal(r.loans,amount);
});

test('City bids respect the same manual, risk, spread and cash instructions shown in Review',()=>{
  const policy={role:'finance',focus:'commercial',cap:500000};
  const g=step(fresh({groups:true}),{development:{0:policy}});
  const bank=g.banks[0],offer=g.development.rounds[0].offers[0];
  for(const [bidding,reason] of [[{mode:'manual'},'Automatic bidding paused'],
       [{risk:0},'Borrower risk above limit'],[{spread:18},'Below minimum spread'],
       [{cushion:50000000},'Cash or capital buffer']]){
    const plan={bidding},f=Econ.forecast(g,bank,plan);
    assert.equal(Development.reason(g,bank,policy,offer,Math.min(f.lending.cash,f.lending.capital),4,500000,plan),reason);
    const h=step(g,plan);
    assert.equal(h.development.projects.length,0);
    assert.equal(h.banks[0].private.cityReport[0].text,reason);
  }
  const h=step(g,{});
  assert.equal(h.development.projects[0].financier,bank.id);
  assert.equal(Development.exposure(h,h.banks[0],0),offer.amount);
});

test('The card statement estimate respects the same cash cushion as settlement',()=>{
  const g=fresh(),b=g.banks[0],plan={bidding:{cushion:50000000}};
  assert.ok(Products.effects(g,b).cardStatement.financed>0);
  assert.equal(Products.effects(g,b,plan).cardStatement.financed,0);
  assert.equal(step(g,plan).banks[0].products.statement.financed,0);
});
