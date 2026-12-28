'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
for(const f of ['economy','industry','core'])require('../src/'+f+'.js');
const fresh=(opts={})=>BW.create({contest:'classic',duration:60,banks:3,maxBanks:3,...opts});
const budget=(amount,mode='auto')=>({budget:amount,mode});
const next=(g,plan={})=>BW.settle(g,{p0:plan});
const balanced=g=>g.banks.filter(b=>b.active).forEach(b=>{
 assert.equal(b.equity,b.cash+b.loans+b.securities-b.deposits-b.debt);
 assert.ok(Treasury.balances(b)<=b.securities);
});
test('Classic rivals train specialists and fund prerequisites before using advanced products without reading submitted orders',()=>{
 for(const difficulty of ['standard','expert','relaxed']){
   let g=fresh({difficulty,productRules:'classic'});
   const first=BW.clone(g);
   for(const r of g.banks.slice(1))assert.equal(Econ.validate(g,r,Econ.aiPlan(g,r)),'');
   assert.deepEqual(g,first);
   for(let i=0;i<18;i++){g=next(g);balanced(g)}
   for(const b of g.banks.slice(1)){
     assert(b.people.roster.some(x=>x.skill));
     assert(Object.values(b.strategy.research).some(x=>x.paid>0));
     assert(b.lastNews?.month);
     assert(b.products.retail!=='essential'||b.products.business!=='relationship');
   }
   const view=BW.view(g,'p0');
   assert(view.banks[1].lastNews&&!view.banks[1].people&&!view.banks[1].strategy&&!view.banks[1].private);
 }
});
test('legacy planner remains selectable and higher settings apply no economic grants',()=>{
 let a=fresh({difficulty:'legacy'}),b=fresh({difficulty:'expert'});
 assert.deepEqual(a.banks,b.banks);
 for(let i=0;i<8;i++)a=next(a);
 assert.equal(Object.keys(a.banks[1].strategy.research).length,0);
});
test('manager suggestions, caps, paused mandates, precedence and unsubmitted absences',()=>{
 const g=fresh(),b=g.banks[0];
 const p={mandates:{development:budget(35000),research:budget(30000,'suggest'),queue:[{path:'digital',tier:1,model:1,route:0}]}};
 const rec=Managers.propose(g,b,p);
 assert.equal(rec.plan,p);
 assert.ok(rec.results.find(x=>x.key==='development').blocked);
 assert.equal(rec.results.find(x=>x.key==='research').cost,30000);
 let state=next(g,p);assert.equal(Object.keys(state.banks[0].strategy.research).length,0);
 state=next(state,{mandates:{research:budget(30000),development:budget(36000)},hold:true});
 assert.equal(Object.keys(state.banks[0].strategy.research).length,0);
 state=BW.settle(state,{});assert.equal(state.banks[0].strategy.research.digital.paid,30000);
 assert(state.banks[0].people.roster.some(x=>x.training));
 state=next(state,{strategy:{research:{risk:{fund:1000}}}});
 assert.equal(state.banks[0].strategy.research.digital.paid,30000);
 state=next(state,{mandates:{floor:50000000}});assert.equal(state.banks[0].strategy.research.digital.paid,30000);
 assert(BW.validate(g,'p0',{mandates:{research:budget(-1)}}));
 assert(BW.validate(g,'p0',{mandates:{unlisted:budget(1000)}}));
 assert(BW.validate(g,'p0',{mandates:{queue:[{path:'network',tier:22}]}}));
 assert(BW.validate(g,'p0',{policy:{groupBudget:250001}}));
 assert.equal(BW.view(state,'p0').banks[1].private,undefined);
});
test('commercial contracts are independent, honor quoted fees and can be declined at renewal',()=>{
 let g=fresh({mode:'pass',humans:3}),c=g.companies[3];
 const offers={bids:[{company:c.id,service:'treasury',price:'value'},{company:c.id,service:'loan',amount:400000,rate:4,term:24}]};
 const wait={policy:{autoService:false,limit:0}};
 g=BW.settle(g,{p0:offers,p1:wait,p2:wait});
 const customer=g.companies[3];
 assert.equal(customer.treasury,'b0');
 assert.equal(customer.terms.treasury,'value');
 assert.equal(g.loans.find(l=>l.company===customer.id).term,24);
 assert.equal(customer.deposit,'b0');
 customer.due=g.month;
 g=BW.settle(g,{p0:{bids:[{company:c.id,service:'treasury',leave:true}]},p1:wait,p2:wait});
 assert.equal(g.companies[3].treasury,null);
 assert.equal(g.companies[3].deposit,'b0');balanced(g);
});
test('fixed Treasury tranches mature at par and realize price moves once if sold',()=>{
 let g=fresh({policyRates:true}),b=g.banks[0];
 const original=b.securities;
 g=next(g,{funding:'six'});b=g.banks[0];balanced(g);
 assert.equal(Treasury.balances(b),250000);
 assert.equal(Treasury.tranches(b)[0].due,7);
 assert(Treasury.shock(g,b,{},1).value<Treasury.shock(g,b,{},-1).value);
 for(let k=0;k<6;k++){g=next(g);balanced(g)}
 assert.equal(Treasury.balances(g.banks[0]),0);
 assert(g.events.some(e=>e.bank==='b0'&&/at maturity/.test(e.text)));
 const pre=fresh();pre.banks[0].cash+=original;pre.banks[0].securities=0;
 let sold=next(pre,{funding:'long'});
 sold=next(sold,{funding:'sell'});balanced(sold);
 assert.equal(Treasury.balances(sold.banks[0]),0);
 assert(sold.events.some(e=>e.bank==='b0'&&/Early sale/.test(e.text)));
});
test('one private receipt per executive and optional public statements survive replay without leaking orders',()=>{
 let g=fresh({mode:'pass',humans:2});
 const p={p0:{statement:'We are hiring!',strategy:{research:{risk:{fund:22000}}}},p1:{policy:{depositRate:2.5}}};
 const a=BW.settle(g,p),z=BW.settle(g,{p1:p.p1,p0:p.p0});
 assert.deepEqual(a,z);
 assert(BW.view(a,'p0').events.some(e=>e.kind==='receipt'&&e.text.includes('22,000')));
 assert(BW.view(a,'p1').events.some(e=>e.kind==='announcement'));
 assert(!BW.view(a,'p1').events.some(e=>e.kind==='receipt'&&e.bank==='b0'));
});
test('seat colours are unique and the new options survive setup',()=>{
 const seats=Array.from({length:8},()=>({badge:'!bar lo',color:1}));
 const g=fresh({cities:2,banks:8,maxBanks:8,roster:seats,difficulty:'expert',recall:true});
 assert.equal(g.opts.difficulty,'expert');
 assert.equal(g.opts.recall,true);
 assert.equal(new Set(g.banks.map(b=>b.color)).size,8);
 assert.ok(g.opts.roster.every(s=>s.badge==='BAR'));
});
test('fixed advances are excluded from the floating component of a rate shock',()=>{
 const g=fresh(),b=g.banks[0],before=Treasury.shock(g,b,{},2);
 b.private.advances=[{amount:250000,due:g.month+1}];b.debt+=250000;
 assert.deepEqual(Treasury.shock(g,b,{},2),before);
});
test('long local saves round-trip multilingual names and old uncompressed data',()=>{
 require('../src/storage.js');
 const data=JSON.stringify({names:Array.from({length:35000},(_,i)=>i+' — Montréal · 南区 · 🏦 / office '+(i%23))});
 const compressed=BWStorage.pack(data);
 assert(compressed.length<data.length);
 assert.equal(BWStorage.unpack(compressed)===data,true);
 assert.equal(BWStorage.unpack(data)===data,true);
});

test('protect service capacity, price temporary help and still allow executive bids',()=>{
 const g=fresh(),b=g.banks[0],base={policy:{serviceReserve:12}},bid={company:'c3',service:'treasury',price:'value'};
 assert(Econ.validate(g,b,{policy:{serviceReserve:-1}}));
 assert(Econ.validate(g,b,{policy:{serviceReserve:1.5}}));
 const help=People.recommend(g,b,base,{sites:true,reallocations:true,vendor:12000});
 assert.equal(help.cover.task,'service');
 assert.equal(People.cost(b,{people:help}),12000);
 assert.equal(Econ.serviceSlots(b,{people:help}),Econ.serviceSlots(b)+4);
 assert.equal(People.pitches(g,b,{bids:[bid,{company:'c0',service:'payroll'}]}),1);
 const after=next(g,{...base,bids:[bid]});
 assert.equal(after.companies.find(c=>c.id==='c3').treasury,b.id);
 assert.equal(after.banks[0].policy.serviceReserve,12);
 balanced(after);
});

test('the withdrawal test uses the chosen reserve and sale cap without placing orders',()=>{
 const g=fresh(),b=g.banks[0];
 b.cash=100000;b.deposits=1500000;b.securities=500000;
 b.private.ladder=[{face:500000,due:g.month+24,coupon:g.baseRate}];
 const prior=BW.clone(b),p={policy:{reserve:10,treasuryBudget:200000,autoTreasury:true}};
 const w=Treasury.withdrawal(g,b,p,20,1);
 assert.deepEqual(w,{out:300000,floor:120000,face:200000,diff:-4000,headroom:-124000});
 p.policy.autoTreasury=false;
 assert.equal(Treasury.withdrawal(g,b,p,20,1).headroom,-320000);
 assert.deepEqual(b,prior);
});
