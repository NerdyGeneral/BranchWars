'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Industry,Products,Groups44,Specialists46:S}=globalThis;
const game=opts=>BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',...opts});
const launch={industry:[{type:'agency'},{type:'brokerage'}]};
const strategy={type:'rebalance',kind:'Growth',buffer:15,custody:'independent',fee:'Premium',retirement:true,strategy:{focus:'private',team:1,rollover:true}};
const retain={type:'outreach',mode:'underwrite',kind:'Liability',policy:{lines:['Property','Liability','Benefits'],limit:6000,floor:1000,treaty:'half',overflow:true,producers:1,adjusters:1}};
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const parent=(g,i=0)=>g.banks[i].private.group;
const policy=(g,x)=>BW.validate(g,'p0',{industry:[x]});
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const ctx={log(){},rng:()=>.5};
function reconcile(g){
 for(const b of g.banks){
   if(!b.active)continue;
   const h=b.private.group,a=h.agency,m=h.brokerage,s=Industry.groupStats(g,b);
   assert.equal(b.cash+b.securities+b.loans-b.debt-b.deposits,b.equity);
   assert.equal(b.deposits,sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small.balances[b.id]||0))+sum(g.companies,c=>c.deposit===b.id?c.cash:0));
   assert.equal(s.net,h.cash+s.subs+s.companies-s.borrowed);
   if(a){
     const all=g.companies.flatMap(c=>Object.values(c.register.cover)).filter(q=>q.bank===b.id);
     assert.equal(a.count,all.length);assert.equal(a.ownCount,all.filter(q=>q.own).length);
     assert.equal(a.reserve,sum(all,q=>S.retained(q)));
     assert.equal(a.reserve,sum(Object.values(a.breakdown),x=>x.reserve));
     assert(a.cash>=a.reserve&&a.reserve>=0);
     assert.equal(a.earned,a.commission+a.premiums-a.ceded-a.claims);
     assert.equal(a.claims+a.recovered,a.grossClaims);
     assert.equal(a.ownCount,sum(Object.values(a.breakdown),x=>x.own));
   }
   if(m){
     assert.equal(s.client,m.opening+m.net+m.returns);
     assert.equal(m.net,m.contributions+m.depositFlow-m.transferred);
     assert.equal(m.earned,m.assetFee+m.admin);
     assert.equal(m.workers*24,m.contributions);
     assert.equal(m.pensions,sum(Object.values(m.employers),q=>q.balance));
     const subaccounts=['pensions','trusts','privateAssets','departing','rollovers'];
     assert(subaccounts.every(k=>Number.isSafeInteger(m[k])&&m[k]>=0));
     assert(sum(subaccounts,k=>m[k])<=s.client);
     assert(m.cashHeld>=0&&m.fund>=0&&m.cash>=0);
   }
 }
}
test('Parent commitments show cash left, launch spending, manager priority and separate incoming funds',()=>{
 const g=game(),b=g.banks[0],s=Industry.commitments(g,b,launch);
 assert.equal(s.opening,120000);assert.equal(s.setup,24000);assert.equal(s.transfers,80000);
 assert.equal(s.remaining,16000);assert.equal(s.automatic,0);assert.equal(s.rows.length,2);
 const auto={policy:{groupBudget:104000}};
 const manager=Industry.commitments(g,b,auto);
 assert.equal(manager.automatic,104000);assert.equal(manager.remaining,s.remaining);
 assert.equal(Industry.commitments(g,b,{...auto,hold:true}).automatic,0);
 assert.match(BW.validate(g,'p0',{industry:[...launch.industry,{type:'support',amount:25000}]}),/9,000/);
 const manual=turn(g,launch),delegated=turn(g,auto);
 assert.equal(parent(manual).cash,parent(delegated).cash);
 assert.equal(parent(manual).cash,16000+parent(manual).agency.dividend+parent(manual).brokerage.dividend);
 assert.equal(parent(manual).history[0].profit,Industry.groupStats(manual,manual.banks[0]).net-120000);
 reconcile(manual);
 parent(g).debts.push({balance:30000,installment:20000});
 assert.equal(Industry.commitments(g,b,launch).debt,20200);
 assert.match(BW.validate(g,'p0',launch),/4,200/);
});
test('Specialist plans require an active licensed business and valid client and risk controls',()=>{
 const g=turn(game(),launch);
 for(const q of [{treaty:'outside'},{producers:6},{adjusters:.5},{floor:-100},{limit:120000},
    {lines:['Benefits','Benefits']},{lines:['Property','Disaster']},{cash:99999},{overflow:'yes'}])
   assert(policy(g,{...retain,policy:q}));
 for(const q of [{focus:'daytrading'},{team:-1},{team:6},{rollover:1},{fund:900000}])
   assert(policy(g,{...strategy,strategy:q}));
 for(const q of [{team:8},{focus:'admin'},{price:1},{rate:1}])assert(BW.validate(g,'p0',{advisory:q}));
 assert(policy(g,{type:'fundAgency',amount:1e9}));assert(policy(g,{type:'fundFirm',amount:0}));
 assert(BW.validate(g,'p0',{industry:[{type:'fundFirm',amount:50},{type:'withdrawBroker'}]}));
 assert.equal(BW.validate(g,'p0',{industry:[retain,strategy,{type:'renew'},{type:'fundAgency',amount:2000}]}),'');
 for(const old of [turn(game({divisions:false}),launch),turn(game({boomtowns:false}),launch)]){
   assert(policy(old,retain));assert(policy(old,strategy));assert(policy(old,{type:'fundAgency',amount:300}));
 }
});
test('Risk appetite changes only new quotes. Commission overflow fills seats when the reserve limit binds',()=>{
 const g=turn(game(),launch),a=parent(g).agency;
 assert.equal(a.count,9);assert.equal(a.ownCount,0);
 const low={...retain,policy:{...retain.policy,limit:1}};
 const n=turn(g,{industry:[low]}),z=parent(n).agency;
 assert.equal(z.count,15);assert.equal(z.ownCount,0);assert(z.fallbacks>0&&z.reasons['Per-policy limit']>0);
 const hard=turn(g,{industry:[{...low,policy:{...low.policy,overflow:false}}]});
 assert(parent(hard).agency.count<z.count);
 const live=turn(g,{industry:[retain]}),under=parent(live).agency;
 assert(under.ownCount>0&&under.reserve>0&&under.ceded>0&&under.commission>0);
 assert.match(policy(live,{type:'withdrawAgency'}),/reserve/);
 const change=turn(live,{industry:[{type:'outreach',kind:'Benefits',mode:'agency',policy:{treaty:'full'}}]});
 assert(parent(change).agency.reserve>0);
 for(const c of change.companies)for(const q of Object.values(c.register.cover))if(q.own)assert.equal(q.cede,50);
 assert.equal(BW.view(change,'p1').banks[0].private,undefined);
 assert(BW.view(change,'p1').companies.every(c=>Object.values(c.register.cover).every(q=>!('cede' in q))));
 for(const run of [n,hard,live,change])reconcile(run);
});
test('Reinsurance settles the gross claim once, including the last odd dollar, with reserves protected',()=>{
 const g=turn(game(),launch),a=parent(g).agency,c=g.companies[0];
 for(const x of g.companies)x.register.cover={};
 a.until=g.month;c.shock=true;
 const q=c.register.cover.Property={bank:'b0',own:true,price:1500,fee:500,limit:10001,remaining:10001,cede:75,cessionCost:80,due:g.month+4};
 const initial=a.cash,prior=c.cash;
 const debit=(g,c,v)=>{c.cash-=v;return true};
 Groups44.insure(g,g.banks,ctx,debit);
 assert.equal(a.grossClaims,6001);assert.equal(a.reserve,1000);
 assert.equal(a.claims,1501);assert.equal(a.recovered,4500);
 assert.equal(a.ceded,1200);assert.equal(a.cash,initial-1501+300);
 assert.equal(c.cash,prior+6001-1500);
 g.month++;Groups44.insure(g,g.banks,ctx,debit);
 assert.equal(a.reserve,0);assert.equal(a.claims,1000);assert.equal(a.recovered,3000);
 assert.equal(q.remaining,0);assert.equal(a.cash,initial-2501+300);
 assert.equal(g.groupMarket.reinsurance.claims,7500);
});
test('Reserve floor, per-policy ceiling and claims staffing are different reasons for declining exposure',()=>{
 const a={cash:30000,reserve:28000,mode:'underwrite',ownCount:4,policy:{...S.underwriting}};
 assert.equal(S.assess(a,'Liability',6000).reason,'Reserve floor');
 a.cash+=6000;a.policy.floor=1000;assert.equal(S.assess(a,'Liability',6000).reason,'Reserve floor');
 a.policy.treaty='half';assert(S.assess(a,'Liability',6000).own);
 a.policy.limit=2500;assert.equal(S.assess(a,'Liability',6000).reason,'Per-policy limit');
 a.policy.treaty='shield';a.ownCount=5;assert.equal(S.assess(a,'Liability',6000).reason,'Adjuster capacity');
 a.policy.adjusters=1;assert(S.assess(a,'Liability',6000).own);
 a.policy.lines=['Benefits'];const sold=S.assess(a,'Liability',6000);
 assert(!sold.own&&!sold.skip);
});
test('Top-ups transfer parent cash without counting funding as new profit, income or a bank deposit',()=>{
 const g=turn(game(),launch),p={industry:[{type:'fundFirm',amount:5000},{type:'fundAgency',amount:5000}]};
 const n=turn(g,p),z=turn(g);
 const stats=x=>Industry.groupStats(x,x.banks[0]);
 assert.equal(parent(n).agency.capital,35000);assert.equal(parent(n).brokerage.capital,55000);
 assert.equal(stats(n).client,stats(z).client);assert.equal(stats(n).net,stats(z).net);
 assert.equal(parent(n).income,parent(z).income);
 assert.equal(parent(n).cash,parent(z).cash-10000);assert.equal(n.banks[0].cash,z.banks[0].cash);reconcile(n);
});
test('Bank advice discloses the opening ceiling. Staffing, audience and pricing change income without sweeping deposits',()=>{
 const g=game({mode:'solo',banks:3,maxBanks:3}),b=g.banks[0],p={products:{wealth:'managed'}};
 const q=S.advice(b,p),cap=Products.wealthCapacity(b,p);
 assert.equal(cap,1650000);assert.equal(Math.round(cap*q.rate),1980);assert.equal(q.support,2300);assert(q.needed>cap);
 const next={...p,advisory:{team:1,price:'premium',focus:'private'}};
 assert.equal(Products.wealthCapacity(b,next),cap+2250000);
 assert(S.advice(b,next).rate>q.rate);assert.equal(Products.effects(g,b,next).wealthCost,S.advice(b,next).support);
 const x=turn(g,next),y=turn(g,p);
 assert.equal(x.banks[0].deposits,y.banks[0].deposits);assert(x.banks[0].products.wealthFees>y.banks[0].products.wealthFees);
 assert.equal(Industry.groupStats(x,x.banks[0]).client,0);
});
test('Employer contributions enter client custody intact. Contract pricing and plan seats last until renewal',()=>{
 const g=turn(game(),launch),m=parent(g).brokerage;
 assert.equal(m.plans,3);assert(m.planWait>0);
 assert.equal(m.admin,m.plans*60+m.workers*3);
 assert.equal(m.contributions,m.workers*24);assert.equal(m.earned,m.admin+m.assetFee);
 const next=turn(g,{industry:[{...strategy,strategy:{focus:'workplace',team:0},retirement:false}]});
 const z=parent(next).brokerage;assert.equal(z.plans,3);
 assert.equal(z.admin,z.plans*60+z.workers*3);
 assert.equal(S.capacity(z).plans,5);assert(z.admin>0);
 const repriced=turn(next,{industry:[{...strategy,strategy:{focus:'workplace',team:0}}]});
 assert(parent(repriced).brokerage.plans>3);reconcile(repriced);
});
test('Departing workers can roll over, or redeem once. Locked notes never draw on bank cash',()=>{
 const g=turn(game(),launch),b=g.banks[0],m=parent(g).brokerage;
 const save=b.cash,prior=g.groupMarket.redeemed;
 m.employers={left:{balance:100000,workers:50}};m.rollovers=0;m.departing=0;m.fee='Standard';
 m.cashHeld=9000;m.fund=1000;S.begin(m);S.rollover(g,b,m);
 assert.equal(m.pensions,0);assert.equal(m.retainedFlow,75000);assert.equal(m.rollovers,75000);
 assert.equal(m.transferred,10000);assert.equal(m.departing,15000);
 assert.equal(g.groupMarket.redeemed-prior,10000);assert.equal(S.cashFloor(m),100);
 m.cashHeld=30000;S.begin(m);S.rollover(g,b,m);
 assert.equal(m.transferred,15000);assert.equal(m.departing,0);assert.equal(m.cashHeld,15000);assert.equal(b.cash,save);
 m.employers={gone:{balance:5000,workers:1}};m.strategy.rollover=false;S.begin(m);S.rollover(g,b,m);
 assert.equal(m.retainedFlow,0);assert.equal(m.transferred,5000);
});
test('Employer exits, trust balances, nonvoting assets and parent funds reconcile through fee and staffing changes',()=>{
 let g=game({cities:2,scenario:'network'});
 for(let i=1;i<=19;i++){
   const choices=i===1?launch:i===2?{industry:[strategy,retain]}:
     i===7?{industry:[{...strategy,retirement:false,strategy:{focus:'trusts',rollover:true,team:0}}]}:
     i===12?{industry:[{type:'renew'}]}:i===16?{industry:[{type:'cashout'}]}:{};
   g=turn(g,choices,i===1?launch:i===2?{industry:[{...strategy,strategy:{focus:'workplace'}}]}:{});
   reconcile(g);
   if(i>8){
     const m=parent(g).brokerage;
     assert(m.trusts>0);assert(m.rollovers>0);
     assert(S.cashFloor(m)>=35);
   }
 }
});
test('Adviser and fee comparisons are three monthly deltas on a fixed market with no hidden capital transfer',()=>{
 const g=game(),b=g.banks[0],p={products:{wealth:'managed'},advisory:{focus:'private',team:1}};
 const before=structuredClone(g),stats=S.compareAdvice(g,b,p);
 const direct=plan=>{
   const options=Products.options(b,plan),state={...options};
   const months=[];
   for(let m=1;m<=3;m++){
     const q=Products.clientFlow(g,b,state,plan);
     months.push(q.wealthFees-S.advice(b,plan).support);state.assets=q.assets;
   }
   return {now:months[0],total:sum(months,n=>n)};
 };
 const initial=direct(p);
 for(const choice of stats){
   const edit=choice.team?{team:2}:{price:'premium'};
   const next=direct({...p,advisory:{...p.advisory,...edit}});
   assert.deepEqual(choice,{...edit,now:next.now-initial.now,total:next.total-initial.total});
 }
 assert.equal(stats.length,2);
 assert.equal(S.compareAdvice(g,b,{...p,advisory:{team:5}}).length,1);
 assert.deepEqual(S.compareAdvice(g,b,{}),[]);
 assert.deepEqual(g,before);
});
test('The surviving parent inherits employer subaccounts, policy details and signed card contracts after receivership',()=>{
 const orders={...launch,affiliates:{mode:'auto'}};
 const cfg={industry:[retain,{...strategy,strategy:{team:1,focus:'trusts'}}]};
 let g=game({contest:'custom',ownership:true,governance:'full',career:true,goals:[],duration:0});
 g=turn(turn(g,orders,orders),cfg,cfg);
 const contracts=g.companies.filter(c=>c.brand).length;
 assert(contracts>0);
 const failed=structuredClone(g);
 for(const b of failed.banks)b.distress=3;
 Industry.step(failed,{},ctx,{});
 assert(!failed.banks.some(b=>b.active||b.private.group));
 assert(!failed.companies.some(c=>c.brand||c.register.retirement||Object.keys(c.register.cover).length));
 g.banks[0].distress=3;
 Industry.step(g,{},ctx,{});
 assert(!g.banks[0].active&&g.banks[1].active);
 assert.equal(g.companies.filter(c=>c.brand?.bank==='b1').length,contracts);
 assert.equal(parent(g,1).agency.capital,60000);
 assert.equal(parent(g,1).brokerage.capital,100000);
 assert(!g.companies.some(c=>c.register.retirement?.bank==='b0'));
 assert.equal(BW.validate(g,'p1',{}),'');
 reconcile(g);reconcile(turn(g));
});
