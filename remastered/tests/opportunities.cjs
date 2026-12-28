'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
require('../src/opportunities.js');
const {BW,Opportunities:O}=globalThis;
const game=(options={})=>BW.create({duration:0,goals:[],...options});
const get=(g,kind)=>O.offers(g).find(o=>o.kind===kind);
const bid=o=>({opportunity:o.d.id});
const context=(draw=.01)=>({events:[],calls:0,rng(){this.calls++;return draw},log(...e){this.events.push(e)}});
test('three rotating choices are public and identical after reload without using the market RNG',()=>{
  for(const cities of [1,2,4]){
    const g=game({cities}),random=g.random,seen=new Set();
    for(let i=0;i<cities*2;i++){
      const listing=O.offers(g),view=O.offers(BW.view(g,'p0'));
      const terms=rows=>rows.map(({d,name,value})=>[d.id,name,value]);
      assert.deepEqual(terms(listing),terms(view));
      assert.deepEqual(terms(listing),terms(O.offers(JSON.parse(JSON.stringify(g)))));
      assert.equal(listing.length,3);
      listing.forEach(({d})=>seen.add(d.id));
      g.month++;
      for(const o of listing)assert.match(O.validate(g,g.banks[0],bid(o)),/this month/);
    }
    assert.equal(seen.size,g.districts.length);
    assert.equal(random,g.random);
  }
});
test('one offer fits each prepared team and unstaffed departments cannot bid',()=>{
  const g=game(),b=g.banks[0],deposit=get(g,'deposit');
  for(const o of O.offers(g))assert.equal(O.validate(g,b,bid(o)),'');
  for(const opportunity of [[],[deposit.d.id],17,'d100',{district:deposit.d.id}]){
    assert.ok(O.validate(g,b,{opportunity}));
  }
  assert.match(O.validate(g,b,{...bid(deposit),policy:{retail:0}}),/Retail/);
  assert.match(O.validate(g,b,{...bid(get(g,'fee')),policy:{service:0}}),/Business/);
  assert.match(O.validate(g,b,{...bid(get(g,'loyalty')),policy:{service:4,lending:2,retail:1}}),/Operations/);
  assert.equal(O.validate(g,b,{opportunity:null}),'');
});
test('no bids means no rivals, no event and no extra draw',()=>{
  const g=game(),before=structuredClone(g),ctx=context();
  O.settle(g,g.banks,{},ctx);
  assert.equal(ctx.calls,0);
  assert.equal(ctx.events.length,0);
  assert.deepEqual(g,before);
});
test('an uncontested win books each type of award exactly once in its proper account',()=>{
  for(const oType of ['deposit','fee','loyalty']){
    const g=game({mode:'pass',humans:3}),b=g.banks[0],o=get(g,oType),ctx=context();
    const d=o.d,cash=b.cash,deposits=b.deposits,local=d.deposits.b0,fees=b.income.fees,loyalty=b.strategy.loyalty[d.id];
    O.settle(g,g.banks,{b0:bid(o)},ctx);
    assert.equal(b.cash,cash);
    assert.equal(b.deposits,deposits);
    assert.equal(d.deposits.b0-local,oType==='deposit'?o.value:0);
    assert.equal(b.income.fees-fees,oType==='fee'?o.value:0);
    assert.equal(b.strategy.loyalty[d.id]-loyalty,oType==='loyalty'?o.value:0);
    assert.equal(ctx.events.length,1);
    assert.equal(ctx.events[0][1],'b0');
    assert.match(ctx.events[0][0],/You won/);
  }
});
test('a weak lone pitch may be declined',()=>{
  const g=game({mode:'pass',humans:3}),o=get(g,'fee'),ctx=context(.99);
  const before=structuredClone(g);
  O.settle(g,g.banks,{b0:bid(o)},ctx);
  assert.deepEqual(g,before);
  assert.match(ctx.events[0][0],/declined/);
});
test('each rival competes in at most one contest with no additional bid from a human seat',()=>{
  const g=game({mode:'pass',humans:2,banks:4}),ctx=context();
  O.settle(g,g.banks,{b1:bid(get(g,'deposit')),b0:bid(get(g,'fee'))},ctx);
  assert.equal(ctx.calls,4);
  assert.equal(ctx.events.length,4);
  assert.equal(new Set(ctx.events.map(e=>e[1])).size,4);
  assert.equal(ctx.events.filter(e=>e[0].includes('You won')).length,2);
});
test('full settlement preserves money, privacy and replay regardless of seat submission order',()=>{
  const g=game({mode:'pass',humans:3}),o=get(g,'deposit'),p=bid(o);
  const next=BW.settle(g,{p0:p,p1:p,p2:{}}),again=BW.settle(g,{p1:p,p2:{},p0:p});
  assert.deepEqual(next,again);
  const outcome=e=>e.text.includes(o.name);
  assert.equal(next.events.filter(outcome).length,2);
  assert.equal(BW.view(next,'p2').events.filter(outcome).length,0);
  assert.equal(BW.view(next,'p0').events.filter(outcome).length,1);
  for(const b of next.banks){
    const cash=next.companies.filter(c=>c.deposit===b.id).reduce((n,c)=>n+c.cash,0);
    assert.equal(b.deposits,next.districts.reduce((n,d)=>n+(d.deposits[b.id]||0),cash));
    assert.equal(b.cash+b.loans+b.securities,b.deposits+b.debt+b.equity);
  }
  for(const d of next.districts)assert.ok(Object.values(d.households).reduce((n,c)=>n+c,0)<=d.population);
});
test('market controls show the selected invitation, withdrawal and replacement',()=>{
  globalThis.UI={money:n=>'$'+n,esc:String};
  const g=game(),b=g.banks[0],o=get(g,'fee'),p=bid(o),html=O.render(g,b,p);
  assert.ok(html.includes('data-act="pursue:'+o.d.id+'"'));
  assert.match(html,/Withdraw bid/);
  assert.equal((html.match(/Switch bid/g)||[]).length,2);
  assert.match(O.summary(g,b,p)[0],/if won/);
});

test('all six classic kinds coexist with the two 4.1 alternatives, and a win increases reputation',()=>{
  const g=game({mode:'pass',humans:3}),b=g.banks[0],seen=new Set();
  for(g.month=1;g.month<=6;g.month++)for(const o of O.offers(g))seen.add(o.kind);
  assert.deepEqual([...seen].sort(),['business','deposit','fee','loan','loyalty','payroll','public','wealth']);
  g.month=3;
  const o=get(g,'business'),at=b.rep,fee=b.income.fees,cash=o.d.deposits.b0;
  O.settle(g,g.banks,{b0:bid(o)},context());
  assert.equal(b.income.fees-fee,Math.round(.025*o.value));
  assert.equal(o.d.deposits.b0-cash,o.value);
  assert.equal(b.rep-at,3);
  assert.equal(b.strategy.wins,1);
});
test('an opportunity loan reserves one slot and cash once, with principal drawn after repayments',()=>{
  const g=game({mode:'pass',humans:3}),b=g.banks[0];g.month=2;
  const o=get(g,'loan'),d=o.d,order={b0:bid(o)},original=d.loans.b0,start=b.compliance;
  const denied=context(),short={b0:o.value-1};
  assert.deepEqual(O.settle(g,g.banks,order,denied,short),{});
  assert.match(denied.events[0][0],/insufficient/);
  const room={b0:o.value},slots=O.settle(g,g.banks,order,context(),room);
  assert.deepEqual(slots,{b0:1});assert.equal(room.b0,0);assert.equal(d.loans.b0,original);
  assert.equal(b.compliance,start+4);assert.equal(b.income.fees,o.fee);
  O.fund(g,g.banks,order,context(),slots);
  assert.equal(d.loans.b0,original+o.value);
  assert.equal(b.private.book[d.id].business.principal,o.value);
  assert.equal(b.private.book[d.id].business.late,0);
  b.compliance=80;assert.match(O.validate(g,b,bid(o)),/risk/);
  b.compliance=10;g.opts.productRules='classic';
  assert.match(O.validate(g,b,bid(o)),/Requires/);
});
test('full opportunity lending settlement reconciles principal and cash with no opening-month repayment',()=>{
  const g=game({mode:'pass',humans:3});g.month=2;
  const o=get(g,'loan');
  const plans={p0:bid(o),p1:bid(o),p2:bid(o)};
  const next=BW.settle(g,plans),winner=next.banks.find(b=>b.strategy.wins);
  assert.ok(winner);
  assert.equal(winner.private.book[o.d.id].business.principal,o.value);
  assert.equal(winner.cash+winner.securities+winner.loans,winner.deposits+winner.debt+winner.equity);
});
test('public bids bring scrutiny and wealth referrals reach active advice programs',()=>{
  const g=game({mode:'pass',humans:3}),b=g.banks[0];
  b.products.wealth='advice';g.month=2;
  const o=get(g,'wealth');
  O.settle(g,g.banks,{b0:bid(o)},context());
  assert.equal(b.products.assets,Math.round(.25*o.value));
  g.month=3;const before=b.controls.attention;
  O.settle(g,g.banks,{b0:bid(get(g,'public'))},context());
  assert.equal(b.controls.attention,before+2);
});
