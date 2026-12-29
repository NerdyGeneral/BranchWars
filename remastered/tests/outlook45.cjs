'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Econ,Outlook,Recovery}=globalThis;
const game=(overrides={})=>BW.create({...BW.defaults,boomtowns:true,mainStreet:true,groups:true,...overrides});
const seat=(g,pid='p0')=>{
 const v=BW.view(g,pid);
 return [v,v.banks.find(b=>b.id===v.players.find(x=>x.id===pid).bank)];
};
const plan={mandates:{research:{mode:'auto',budget:40000},queue:[{path:'network',tier:2,model:0,route:0}]}};
const one=(g,b,p)=>Outlook.project(g,b,p,1).expected[0];

test('A preview is deterministic, has only one- and three-month horizons and never advances settlement',()=>{
 const g=game(),[v,b]=seat(g),copy=structuredClone(v),input=structuredClone(plan);
 const result=Outlook.project(v,b,plan);
 assert.deepEqual(v,copy);assert.deepEqual(plan,input);
 assert.deepEqual(Outlook.project(v,b,plan),result);
 assert.deepEqual(result.expected[0],one(v,b,plan));
 assert.deepEqual(Outlook.estimate(v,b,plan),result.expected[0]);
 assert.deepEqual(Outlook.commitment(v,b,plan),result.committed);
 assert.throws(()=>Outlook.project(v,b,plan,2),RangeError);
 assert.equal(Outlook.project({...v,month:v.opts.duration},b).expected.length,1);
 assert.deepEqual(BW.settle(g,{p0:plan}),BW.settle(g,{p0:plan}));
});

test('Manager costs are counted once, recalculated at milestones, and recorded as quoted',()=>{
 const g=game(),[v,b]=seat(g),baseline=one(v,b,{}),r=Outlook.project(v,b,plan);
 assert.deepEqual(r.expected.map(x=>x.managers),[40000,15000,40000]);
 assert.equal(baseline.profit-r.expected[0].profit,40000);
 assert.equal(r.expected[0].cost,40000);
 const pending=structuredClone(plan);pending.mandates.research.mode='suggest';
 assert.equal(one(v,b,pending).cost,0);
 const hold=Outlook.project(v,b,{...plan,hold:true});
 assert.equal(hold.expected[0].cost,0);
 assert.equal(hold.expected[1].cost,40000);
 const state=BW.settle(g,{p0:plan}),priv=state.banks[0].private,record=priv.outlooks[0];
 assert.deepEqual(record.expected,Outlook.snapshot(r).expected);
 assert.deepEqual(record.downside,Outlook.snapshot(r).downside);
 assert.equal(priv.bridge.forecast,record.expected[0].profit);
 assert.equal(record.income.projects,state.banks[0].income.projects);
 const gaps=Outlook.variances(state.history.at(-1).stats.b0.income,record.income);
 assert.equal(gaps.reduce((s,x)=>s+x.change,0),state.banks[0].profit-record.expected[0].profit);
 assert.deepEqual(gaps,gaps.slice().sort((a,z)=>Math.abs(z.change)-Math.abs(a.change)));
});

test('Expected movement responds to rate changes, founding staff, policy limits and direct loan commitments',()=>{
 const [v,b]=seat(game()),r=one(v,b,{});
 assert.ok(r.principal>0&&r.routine>0&&r.bids>0&&r.bids<r.maxDraw);
 const offer=one(v,b,{policy:{depositRate:4}});
 assert.ok(offer.households>r.households);
 assert.ok(offer.income.funding>r.income.funding);
 assert.ok(one(v,b,{policy:{growth:100}}).routine>r.routine);
 assert.equal(one(v,b,{policy:{autoRetail:false}}).routine,0);
 assert.equal(one(v,b,{policy:{retailBudget:15000}}).routine,15000);
 assert.equal(one(v,b,{hold:true}).bids,0);
 assert.equal(one(v,b,{bidding:{mode:'manual'}}).bids,0);
 const direct=Outlook.project(v,b,{hold:true,bids:[{service:'loan',company:'c3',amount:400000}]});
 assert.equal(direct.committed.netLoans,400000);assert.equal(direct.limits.held,1);
 assert.equal(direct.expected[0].bids,Math.round(400000/3));
 assert.equal(direct.expected[0].maxDraw,400000);
 const [start,founder]=seat(game({scenario:'founder'}));
 assert.equal(one(start,founder,{}).households,0);
 assert.ok(one(start,founder,{hire:1,policy:{retail:1}}).households>0);
});

test('Downside loses one company account once and applies higher charge-offs per loan group',()=>{
 const [v,b]=seat(game()),report=Outlook.project(v,b);
 const top=Math.max(0,...v.companies.filter(c=>c.deposit===b.id).map(c=>c.cash));
 assert.ok(top>0);
 assert.deepEqual(report.downside.map(q=>q.withdrawal),[top,0,0]);
 assert.equal(report.expected[0].deposits-report.downside[0].deposits,top);
 const x=report.expected[0],stress=report.downside[0];
 assert.ok(Math.abs(stress.income.losses-1.5*x.income.losses)<=v.districts.length*4);
 assert.ok(stress.margin<x.margin&&stress.profit<x.profit);
 const [v2,b2]=seat(game({scenario:'founder'}));
 assert.equal(Outlook.project(v2,b2).assumptions.withdrawal,0);
});
test('Only decided bids from the last three months inform both scenarios',()=>{
 const [v,b]=seat(game());v.month=5;
 b.private.outlooks=[{month:1,bids:{won:300,lost:1}},{month:2,bids:{won:2,lost:1,skipped:100}},
   {month:3,bids:{won:1,lost:0}},{month:4,bids:{won:0,lost:1,skipped:0}}];
 const r=Outlook.project(v,b);
 assert.equal(r.assumptions.count,5);assert.equal(r.assumptions.share,.6);
 for(const rows of [r.expected,r.downside])assert.ok(Math.abs(rows[0].bids-.6*rows[0].maxDraw)<10);
 b.private.outlooks[1].bids={won:0,lost:0};v.month=8;
 assert.equal(Outlook.project(v,b).assumptions.share,1/3);
});
test('Classic and Boomtowns learn bid odds without enabling Main Street or changing rules',()=>{
 for(const boomtowns of [false,true]){
   const g=game({seed:8127,boomtowns,mainStreet:false,groups:false});
   const [v,b]=seat(BW.settle(g,{p0:{}}));
   assert.equal(b.private.bidReport,undefined);
   const {won,lost}=b.private.outlooks[0].bids;
   assert.ok(won>0&&lost>0);
   const next=Outlook.project(v,b).assumptions;
   assert.equal(next.count,won+lost);
   assert.equal(next.share,won/(won+lost));
   assert.notEqual(next.share,1/next.active);
 }
});
test('Closed estimates are private to the submitting seat, bank, and tenure, including after reload',()=>{
 const g=game({mode:'pass',humans:2});
 const after=BW.settle(g,{p0:plan,p1:{funding:'sell'}});
 for(const pid of ['p0','p1']){
   const [v,b]=seat(JSON.parse(JSON.stringify(after)),pid);
   assert.equal(b.private.outlooks.length,1);
   assert.equal(b.private.outlooks[0].seat,pid);
   assert.equal(b.private.bridge.forecast,b.private.outlooks[0].expected[0].profit);
   const other=v.banks.find(z=>z.id!==b.id);
   assert.equal(other.private,undefined);
   for(const name of ['cash','debt','income','compliance','capital'])assert.equal(v.history.at(-1).stats[other.id][name],undefined);
   const [initial,bank]=seat(g,pid);
   assert.deepEqual(b.private.outlooks[0].expected,Outlook.snapshot(Outlook.project(initial,bank,pid==='p0'?plan:{funding:'sell'})).expected);
 }
 const missed=BW.settle(g,{p0:{}});
 assert.equal(missed.banks[1].private.outlooks,undefined);
 after.players[0].started=2;assert.deepEqual(seat(after)[1].private.outlooks,[]);
 assert.equal(seat(after)[1].private.bridge.forecast,undefined);
 after.players[0].bank='b1';after.players[0].started=1;
 assert.deepEqual(seat(after)[1].private.outlooks,[]);
 assert.equal(seat(after)[1].private.bridge.forecast,undefined);
});
test('Cash, income and cumulative balances reconcile through normal funding, sales and emergency funding',()=>{
 const [v,b]=seat(game());
 for(const draft of [{},{funding:'invest'},{funding:'borrow'},{policy:{reserve:50}},plan]){
   const report=Outlook.project(v,b,draft);
   for(const rows of [report.expected,report.downside]){
     let previous=b,profit=0,minimum=Infinity;
     for(const q of rows){
       assert.equal(q.cash-previous.cash,q.cashChange);
       assert.equal(q.cashChange,q.profit+q.depositChange-q.netLoans+q.treasury+q.borrowing+q.capitalFlow);
       assert.equal(q.margin,q.cash-q.reserve);
       assert.equal(q.lowest,minimum=Math.min(minimum,q.margin));
       assert.equal(q.cumulative,profit+=q.profit);
       const x=q.income;
       assert.equal(q.profit,x.interest+x.fees-x.payroll-x.overhead-x.projects-x.losses-x.funding);
       assert.equal(q.loans-previous.loans,q.netLoans);
       assert.equal(q.deposits-previous.deposits,q.depositChange);
       assert.equal(q.equity,previous.equity+q.profit);
       previous=q;
     }
   }
 }
 const short=one(v,b,{policy:{reserve:50}});
 assert.ok(short.emergency>0&&short.sold>0);assert.equal(short.margin,0);
 for(const row of Recovery.plans(v,b,{}))if(!row.reason)assert.equal(row.margin,one(v,b,row.patch).margin);
});
test('At-risk forecasts stop at the third warning, except in sandbox. A clean close resets the streak',()=>{
 for(const contest of ['classic','sandbox']){
   const [v,b]=seat(game({contest}));
   b.distress=2;
   assert.equal(one(v,b,{}).distress,0);
   b.compliance=100;
   const r=Outlook.project(v,b);
   assert.equal(r.expected[0].distress,3);
   assert.equal(r.expected.length,contest==='sandbox'?3:1);
   assert.equal(r.limits.room,0);
   assert.match(r.expected[0].warnings.join(' '),/95/);
 }
});
test('Older saves retain the original systems, and edited rival-only information has no forecast effect',()=>{
 for(const flags of [{boomtowns:false,mainStreet:false,groups:false},{boomtowns:true,mainStreet:false,groups:false},{}]){
   const g=game(flags),original=structuredClone(g),bank=g.banks[0],baseline=Outlook.project(g,bank);
   const [v,b]=seat(g);
   assert.deepEqual(Outlook.snapshot(baseline),Outlook.snapshot(Outlook.project(v,b)));
   const rival=g.banks[1];
   rival.policy.depositRate=9;rival.cash=0;rival.private.outlooks=[{month:1,bids:{won:15,lost:0}}];
   assert.deepEqual(Outlook.snapshot(baseline),Outlook.snapshot(Outlook.project(g,bank)));
   const next=BW.settle(original,{p0:{}});
   assert.equal(next.opts.boomtowns,g.opts.boomtowns);assert.equal(next.opts.mainStreet,g.opts.mainStreet);
   assert.ok(!!next.banks[0].private.outlooks[0]);
 }
});

test('Deposits follow service bids, renewals, notice dates and lost coverage without spending projected awards',()=>{
 const [v,b]=seat(game()),unchanged=structuredClone(v);
 const held=v.companies.find(x=>x.deposit===b.id&&x.due===1);
 const target=v.companies.find(x=>x.deposit!==b.id&&x.due===2);
 const baseline=one(v,b,{hold:true});
 const bid={hold:true,bids:[{company:target.id,service:'deposit'}]};
 const offer=one(v,b,bid);
 assert.equal(offer.deposits-baseline.deposits,Math.round(target.cash/3));
 assert.equal(offer.routine,baseline.routine);
 assert.equal(offer.bids,0);
 assert.ok(offer.income.fees>baseline.income.fees);
 const decline={company:held.id,service:'deposit',leave:true};
 const ending=one(v,b,{hold:true,bids:[decline]});
 assert.equal(baseline.deposits-ending.deposits,held.cash);
 assert.equal(one(v,b,{bidding:{mode:'manual',renew:false}}).deposits,ending.deposits);
 const noStaff=Outlook.project(v,b,{policy:{service:0},bidding:{mode:'manual'}});
 assert.ok(noStaff.expected[0].income.fees<ending.income.fees);
 const businessDeposits=v.companies.filter(c=>c.deposit===b.id).reduce((n,c)=>n+c.cash,0);
 assert.deepEqual(noStaff.expected.map(q=>q.households-q.depositChange),[0,0,businessDeposits]);
 assert.deepEqual(v,unchanged);
 held.due=2;
 const pause={bidding:{mode:'manual'}},p=Outlook.project(v,b,pause).expected;
 const d=Outlook.project(v,b,{...pause,bids:[decline]}).expected;
 assert.equal(p[0].deposits,d[0].deposits);
 assert.equal(p[1].deposits-d[1].deposits,held.cash);
 assert.equal(p[2].deposits-d[2].deposits,held.cash);
});

test('Invalid proposed commitments give a reason and cannot create a saved outlook',()=>{
 const [v,b]=seat(game());
 for(const p of [{policy:{service:40}},{bids:[{company:'c3',service:'loan',amount:4000000}]}]){
   const r=Outlook.project(v,b,p);
   assert.match(r.error,/Staff|requested/);
   assert.equal(Outlook.snapshot(r),undefined);
   assert.equal(r.expected,undefined);
   assert.equal(r.downside,undefined);
 }
});

test('Investment cases annualize the spread and distinguish a monthly hurdle from recovering startup costs',()=>{
 assert.deepEqual(Outlook.investment(60000,1000,6,400000),{
   upfront:60000,monthly:1000,hurdle:200000,interest:2000,net:1000,months:60});
 assert.equal(Outlook.investment(60000,1000,6,200000).months,null);
 assert.equal(Outlook.investment(60000,1000,0,50000).hurdle,null);
 assert.equal(Outlook.investment(250000,1000,-1,50000).months,null);
});

test('Autosaving a draft reuses the completed game without changing the existing compressed format',()=>{
 require('../src/storage.js');
 const {BWStorage}=globalThis;
 for(const head of ['','{"type":"BW4","game":'+JSON.stringify(game())+',',
   Array.from({length:35000},(_,i)=>i+'銀行'+i*83).join('')]){
   const append=BWStorage.packPrefix(head);
   for(const suffix of ['a','"plan":{"policy":{"growth":82}}}', 'Río • $100 🏦','a']){
     const saved=append(suffix);
     assert.equal(saved===BWStorage.pack(head+suffix),true);
     assert.equal(BWStorage.unpack(saved)===head+suffix,true);
   }
 }
});
