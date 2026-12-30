'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Econ,Works,Nation:N,Government47:L,CashOps47:C,Outlook}=globalThis;
const game=(o={})=>BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,
 banks:2,maxBanks:2,humans:2,mode:'pass',boardCalls:'off',contest:'sandbox',...o});
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const plan=(settings,region=0)=>({cashOps:{[region]:settings}});
const sum=(rows,f)=>rows.reduce((v,r)=>v+f(r),0);
const dry=()=>N.regions.map(()=>({cash:0,checks:0,vans:0,customers:0,branches:0,small:0}));
const all={cash:1,checks:1,vans:1};
const money=b=>assert.equal(b.loans+b.securities+b.cash,b.equity+b.deposits+b.debt);
function balance(q){
 for(const key of C.keys){
   assert.equal(sum(q.rows,r=>r[key].volume),sum(q.rows,r=>r[key].used+r[key].outsourced));
   assert.equal(sum(q.rows,r=>r[key].routed),sum(q.rows,r=>r[key].received));
   for(const r of q.rows){
     const v=r[key];
     assert(v.used>=0&&v.used<=v.capacity&&v.outsourced>=0);
     assert.equal(v.used+v.outsourced+v.routed-v.received,v.volume);
     assert.equal(v.handling+v.payroll+v.fixed+v.vendor,v.cost);
     if(key!=='checks'){assert(!v.received);assert(!v.routed)}
   }
 }
 assert.equal(q.cost,q.fixed+q.payroll+q.vendor+q.handling);
 assert.equal(q.cost,sum(q.rows,r=>r.cost));
 assert.equal(q.baseline-q.cost,q.saving);
}
test('Break-even estimates cover the operating expense of added capacity before setup',()=>{
 assert.equal(C.breakEven('cash',0,1),1177);
 assert.equal(C.breakEven('checks',0,1),3000);
 assert.equal(C.breakEven('vans',0,1),20);
 for(const key of C.keys){
   const k=C.kinds[key];
   for(let owned=0;owned<=6;owned++)for(let count=0;count<=6;count++){
     const needed=C.breakEven(key,owned,count);
     if(count<=owned){assert.equal(needed,0);continue}
     const fixed=k.pay*(count-owned)+(owned?0:k.fixed);
     assert(needed*(k.vendor-k.variable)>=fixed);
     assert((needed-1)*(k.vendor-k.variable)<fixed);
     assert(needed<=k.capacity*(count-owned));
   }
 }
});
test('Every state offers a real small-town start, with distinct districts, discounted offices, smaller population and more paper',()=>{
 const city=game(),big=city.banks[0];
 for(const s of N.states){
   const places=s.cities.filter(c=>c.small);assert.equal(places.length,1);
   const t=places[0];
   assert.equal(N.cityFor(t.id*6).state,s.id);
   assert.equal(N.cityScale(city,t.id),70);
   assert.equal(N.districtNames(t)[1],'Main Street');
   for(let i=0;i<6;i++)assert.equal(N.market(city,t.id*6+i).part,N.districtNames(t)[i]);
 }
 const g=game({hometown:9,cities:2}),b=g.banks[0];
 assert.equal(N.towns(g)[0],'Astoria');assert.equal(b.townMarket,0);
 assert.deepEqual(g.districts.slice(0,6).map(d=>d.name),['Old Town','Main Street','School Hill','Mill Road','Farm Belt','Town Square']);
 assert.equal(g.districts[7].name,'Downtown');
 const size=d=>sum(d.districts.slice(0,6),x=>x.population);
 assert(size(g)<.76*size(city)&&size(g)>.64*size(city));
 for(const k of ['retail','satellite','processing']){
   assert.equal(Works.branchPrice(b,{},k,'d0'),Math.round(.7*Works.branchPrice(big,{},k,'d0')));
   assert.equal(Works.newRent(b,k,'d0'),Math.round(.72*Works.newRent(big,k,'d0')));
   assert.equal(Works.newRent(b,k,'d6'),Works.newRent(big,k,'d0'));
 }
 assert.equal(Works.sites(b)[0].rentIndex,72);
 assert.equal(Works.monthly(Works.sites(b)[0]),Works.newRent(b,'retail','d0'));
 assert.deepEqual(C.units(false,1000,0,1),{cash:210,checks:720,vans:5});
 assert.deepEqual(C.units(true,1000,0,1),{cash:350,checks:1260,vans:7});
 assert.deepEqual(C.units(true,0,1,0),{cash:7,checks:24,vans:1});
 const h=turn(g);money(h.banks[0]);assert.equal(h.banks[0].townMarket,0);
});
test('Managed towns discount setup, factor local demand and include processing and insurance in steady net only',()=>{
 const g=game(),b=g.banks[0],id=9*6+4,q=N.siteQuote(g,b,{},id);
 assert(q.rural);assert.equal(q.part,'Farm Belt');assert(q.rent<.7);assert(q.upfront<43000);
 assert.equal(q.processing,C.outsource(C.units(true,q.target,0,1)));
 assert.equal(q.assessment,Math.round(q.target*q.value*.0004/12));
 assert.equal(q.stable,q.target*9-q.monthly-Math.round(q.target*q.value*b.policy.depositRate/1200)-q.processing-q.assessment);
 // Hold pitches so a won reputation bonus cannot move demand after the quote.
 const actual=turn(g,{hold:true,network:[{type:'open',site:id}]},{hold:true}),a=actual.banks[0],last=a.private.nation.last;
 assert.equal(last.net,q.net);
 assert.equal(last.processing.cost,C.estimate(g,b).cost);
 const demand=C.workload(actual,a),r=N.stateFor(id).region;
 assert.equal(demand[r].small,1);
 assert.equal(sum(demand,t=>t.branches),2);
 assert.equal(sum(demand,t=>t.customers),sum(actual.districts,t=>t.households[a.id]||0)+N.count(a));
 const estimate=C.estimate(actual,a);
 const close=turn(actual,{network:[{type:'exit',site:id}]}),z=close.banks[0];
 assert.equal(z.private.nation.last.processing.cost,estimate.cost);
 assert.equal(C.workload(close,z)[r].small,0);
 money(z);
});
test('Real merchants, households and customer-facing locations drive demand. A processing site adds no pickup stops',()=>{
 const g=game({cities:4,established:true}),b=g.banks[0],d=g.districts[0];
 const start=C.workload(g,b),r=start[0],q=BW.clone(g);
 q.districts[0].small.accounts.b0=(d.small.accounts.b0||0)+1;
 const revised=C.workload(q,q.banks[0])[0];
 assert.equal(revised.cash-r.cash,5);assert.equal(revised.checks-r.checks,15);
 const owners=g.companies.filter(x=>x.deposit===b.id);
 assert(owners.length);owners[0].deposit=null;
 const without=C.workload(g,b)[0];
 assert.equal(r.cash-without.cash,5);assert.equal(r.checks-without.checks,15);
 const count=sum(start,x=>x.branches);
 assert.equal(count,Works.sites(b).filter(Works.customerFacing).length+b.footprint.length);
 const user=BW.view(g,'p0');
 assert.deepEqual(C.workload(user,user.banks[0]),C.workload(g,b));
 b.facilities.d0='processing';
 assert.equal(sum(C.workload(g,b),x=>x.branches),count-1);
 assert.equal(L.tally(g,b).branchFee,L.rule(g,'CA').supervision*(Works.sites(b).filter(Works.customerFacing).length));
});
test('Only imaging shares capacity across regions. Outsourcing covers overflow and a routed check is billed once',()=>{
 const g=game(),b=g.banks[0],d=dry();
 Object.assign(d[0],{cash:3500,checks:9500,vans:50});
 Object.assign(d[1],{cash:400,checks:700,vans:4});
 d[2].checks=8000;
 const s=C.run(d,b,{cashOps:{0:all,1:all}});
 balance(s);
 const [a,z,l]=s.rows;
 assert.equal(a.cash.used,2400);assert.equal(a.cash.outsourced,1100);
 assert.equal(a.vans.outsourced,8);assert.equal(z.vans.used,4);
 assert.equal(a.checks.routed,3000);assert.equal(z.checks.received,5800);
 assert.equal(z.checks.used,6500);assert.equal(z.checks.vendor,0);
 assert.equal(l.checks.routed,2800);assert.equal(l.checks.outsourced,5200);
 assert.equal(l.checks.vendor,Math.round(.39*5200));
 assert.equal(z.checks.handling,Math.round(6500*.035));
 assert.equal(s.payroll,2*(950+775+1280));assert.equal(s.fixed,2*(380+290+260));
 const idle=C.run(dry(),b,plan(all));
 assert.equal(idle.vendor,0);assert.equal(idle.saving,-idle.cost);
 const base=C.run(d,b,{});
 assert.equal(base.baseline,base.vendor);assert.equal(base.cost,base.baseline);assert.equal(base.saving,0);
});
test('Adding, expanding and closing crews charges startup once, never refunds downsizing, and persists other services',()=>{
 const g=game(),b=g.banks[0],p=plan(all),q=C.estimate(g,b,p),base=turn(g),h=turn(g,p),a=h.banks[0];
 assert.equal(q.setup,46000+34000+36000);assert.equal(Econ.moneyCost(b,p),q.setup);
 const prior=h.history.at(-1).stats.b0.usCosts;
 assert.equal(prior.setup,q.setup);assert.equal(prior.vendor+prior.internal,q.cost);
 assert.equal(a.income.projects,q.setup);
 assert.equal(a.profit-base.banks[0].profit,q.saving-q.setup);
 assert.equal(a.cash-base.banks[0].cash,q.saving-q.setup);
 assert.deepEqual(C.mix(a,{},0),all);
 const again=turn(h),z=again.banks[0];
 assert.equal(z.private.nation.last.processing.setup,0);
 assert.equal(z.income.projects,0);
 assert.equal(z.private.nation.last.processing.cost,C.estimate(h,a).cost);
 const add=plan({checks:3,cash:0}),more=turn(h,add),m=more.banks[0];
 assert.equal(C.setup(a,add),29000);
 assert.equal(m.income.projects,29000);
 assert.deepEqual(C.mix(m,{},0),{checks:3,vans:1,cash:0});
 assert.equal(C.setup(m,plan({checks:1})),0);
 const closed=turn(more,plan({checks:0,vans:0})),f=closed.banks[0];
 assert.deepEqual(f.private.nation.centers,{});
 assert.equal(f.income.projects,0);assert.equal(f.private.nation.last.processing.saving,0);
 assert.equal(C.setup(f,p),q.setup);
 for(const z of [a,m,f])money(z);
});
test('A price preview includes cross-region changes. At high volume all three services can pay for themselves',()=>{
 const g=game(),b=g.banks[0];
 assert.equal(C.best(g,b),null);
 for(const key of C.keys){
   const spec=C.kinds[key],d=dry();
   d[0][key]=spec.capacity;
   const q=C.quote(g,b,{},0,key,1,d);
   assert.equal(q.extra,spec.open);assert(q.saving>0);assert.equal(q.months,Math.ceil(spec.open/q.saving));
   const top=C.best(g,b,{},d);
   assert.equal(top.key,key);assert.equal(top.id,0);assert(top.months<=36);
   const more=C.quote(g,b,plan({[key]:1}),0,key,2,d);
   assert.equal(more.extra,spec.expand);assert(more.saving<0);assert.equal(more.months,null);
   d[0][key]=0;
   const idle=C.quote(g,b,{},0,key,1,d);
   assert(idle.saving<0&&idle.months===null);
 }
 const d=dry();d[3].checks=8000;
 const q=C.quote(g,b,{},1,'checks',1,d),z=C.estimate(g,b,plan({checks:1},1),d);
 assert.equal(q.saving,C.run(d,b,{}).cost-z.cost);
 assert.equal(q.next.received,6500);assert.equal(q.next.outsourced,0);
 assert.equal(C.best(g,b,{},d).id,3);
});
test('Forecast, review and close agree on setup, lobbying and current costs. Projecting either path never spends real money',()=>{
 const g=game(),view=BW.view(g,'p0'),b=view.banks[0],before=JSON.stringify(view);
 const p={...plan({cash:2,checks:1}),lobbying:[{area:'CA',spend:6000,stance:'support',vote:3}]};
 const q=C.estimate(view,b,p),a=Outlook.project(view,b,p,3),base=Outlook.project(view,b,{},3);
 assert.equal(a.error,'');
 assert.equal(JSON.stringify(view),before);
 assert.equal(a.committed.cost,q.setup+6000);
 for(const name of ['expected','downside']){
   const rows=a[name];
   assert.equal(rows[0].income.overhead-base[name][0].income.overhead,-q.saving);
   assert.equal(rows[0].cost,q.setup+6000);
   assert.equal(rows[1].cost,0);assert.equal(rows[2].cost,0);
   for(const row of rows)money(row);
 }
 const h=turn(g,p),z=h.banks[0].private.nation.last;
 assert.equal(z.processing.cost,q.cost);assert.equal(z.processing.setup,q.setup);
 assert.equal(z.advocacy,6000);
 assert.deepEqual(turn(h),turn(JSON.parse(JSON.stringify(h))));
});
test('Cost-efficient AI can build its own crews, and a whole-bank transfer keeps at most six of each kind',()=>{
 const g=game({mode:'solo',humans:1}),a=g.banks[1],b=g.banks[0];
 g.month=8;a.profit=75000;
 g.districts[0].households.b1=30000;
 const q=N.ai(g,a,{});
 assert(q.cashOps&&C.setup(a,q)>0);
 assert.equal(BW.validate(g,'p0',q),'');
 assert(!N.ai(g,b,{}).cashOps);
 a.private.nation.centers[0]={cash:6,checks:1,vans:2};
 b.private.nation.centers[0]={cash:2,checks:3,vans:0};
 C.transfer(a,b);
 assert.deepEqual(C.mix(b,{},0),{cash:6,checks:4,vans:2});
 assert.deepEqual(a.private.nation.centers,{});
});
test('Invalid crews, forged prices, spending under distress or in old campaigns fail validation. Closing still works',()=>{
 const g=game(),b=g.banks[0];
 for(const cashOps of [{},[],null,42,{'00':all},{8:all},{0:{}},{0:{cash:1.4}},{0:{checks:-1}},
    {0:{cash:'1'}},{3:{vans:7}},{1:{check:1}},{2:{cash:1,cost:0}},{1:{cash:1,price:1}},{1:{constructor:1}}]){
   assert(BW.validate(g,'p0',{cashOps}),JSON.stringify(cashOps));
 }
 assert(BW.validate(game({nation:false}),'p0',plan(all)));
 b.private.nation.centers[0]=all;b.controls.restrictions=2;
 assert(BW.validate(g,'p0',plan({vans:2})));
 assert.equal(BW.validate(g,'p0',plan({vans:0})), '');
 b.controls.restrictions=0;b.cash=0;
 assert(BW.validate(g,'p0',plan({checks:5})));
});
