'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,People,Works,Econ,Payments44:P}=globalThis;
const game=(patch={})=>BW.create({boomtowns:true,scenario:'network',banks:2,maxBanks:2,
  cities:2,mode:'pass',humans:2,contest:'sandbox',boardCalls:'off',...patch});
const turn=(g,p={},other={})=>BW.settle(g,{p0:p,p1:other});
const center=(b,id=b.branches[0])=>{b.facilities[id]='payments';return id};
const posts=(b,site)=>({people:{posts:People.autoPosts(b,{},{site})}});
const contracts=(g,b)=>g.companies.filter(c=>c.merchant===b.id&&c.status!=='Closed');
const sum=(a,f)=>a.reduce((v,x)=>v+f(x),0);
function staff(b,site,roles=['service','operations']){
 for(const role of roles)b.people.roster.find(x=>x.team===role&&!x.site).site=site;
}
function reconciles(g){
 for(const b of g.banks){
  assert.equal(b.equity,b.cash+b.loans+b.securities-b.deposits-b.debt);
  assert.equal(b.deposits,sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0))+sum(g.companies,c=>c.deposit===b.id?c.cash:0));
 }
}
test('Classic campaigns reject all payment orders and center construction paths',()=>{
 const g=game({boomtowns:false,construction:'rapid'}),b=g.banks[0],site=b.branches[0];
 assert.equal(b.private.payments,undefined);
 assert.equal(Works.catalog(g).payments,undefined);
 assert.equal(P.render(g,b,{}),'');
 for(const p of [{payments:{packs:1}},{works:[{district:site,type:'payments'}]},
   {branch:g.districts.find(d=>!b.branches.includes(d.id)).id,office:'payments'},
   {refit:{site,district:site,action:'payments'}}])assert.match(BW.validate(g,'p0',p),/Boomtowns/);
 assert.equal(turn(g).banks[0].private.payments,undefined);
 const x=game();
 assert.equal(Works.catalog(x).payments,Works.offices.payments);
 for(const payments of [null,[],true,{packs:-1},{packs:0.5},{packs:13},{packs:'1'},{fraud:'none'},
  {tier:'constructor'},{channel:'__proto__'},{terminalCount:99},{terminals:8},{last:{fees:42}}])
   assert.ok(BW.validate(x,'p0',{payments}));
});
test('Center construction, staffing and expansion pool slots without granting local reach or extra service slots',()=>{
 let g=game(),b=g.banks[0];
 const district=b.branches[0],before=Econ.serviceSlots(b);
 const p={works:[{district,type:'payments'}],payments:{packs:1}};
 assert.equal(Econ.forecast(g,b,p).cost,64000);
 g=turn(g,p);
 assert.equal(g.banks[0].income.projects,64000);
 assert.equal(g.banks[0].private.payments.terminals,4);
 assert.equal(g.banks[0].private.payments.last.enhanced,0);
 g=turn(BW.clone(g));
 b=g.banks[0];
 const site=Works.sites(b).find(s=>s.type==='payments');
 assert.equal(Works.bankerCapacity(site),3);
 assert.equal(Works.monthly(site),1800);
 assert.equal(Works.customerFacing(site),false);
 assert.equal(b.private.payments.last.purchases,0);
 assert.equal(b.income.projects,0);
 assert.equal(Econ.serviceSlots(b),before);
 const plan=posts(b,site.id),team=plan.people.posts.map(j=>b.people.roster.find(x=>x.id===j.id).team);
 assert.deepEqual(team.slice(0,2),['service','operations']);
 assert.equal(team.length,3);
 assert.equal(P.capacity(b,plan).merchants,8);
 assert.equal(P.capacity(b,plan).screening,8);
 assert.equal(People.effects(b,plan).offices[district],undefined);
 assert.match(BW.validate(g,'p0',{people:{office:{site:site.id,upgrade:'suite'}}}),/customer-facing/);
 const refit={district,site:site.id,action:'expand'};
 assert.equal(P.capacity(b,{...plan,refit}).sites[0].capacity,5);
 assert.equal(P.capacity(b,{refit:{...refit,action:'close'}}).sites.length,0);
 const after=turn(g,plan);
 const out=after.banks[0].private.payments.last;
 assert.ok(out.enhanced>0&&out.enhanced<=8);
 assert.equal(out.used,Math.min(4,out.enhanced));
 assert.equal(out.net,out.fees-out.purchases-out.centerCost-out.payroll-out.chargebacks-out.equipment);
 assert.equal(BW.view(after,'p1').banks[0].private,undefined);
 assert.equal(BW.view(after,'p0').banks[0].private.payments.last.net,out.net);
 reconciles(after);
});
test('Basic service is collected once, capped by merchant cash and invoiced only for shortfalls',()=>{
 const g=game(),b=g.banks[0],clients=contracts(g,b);
 clients[0].cash=1;
 clients[1].misses.merchant=1;
 clients[2].status='Closed';
 const factor=Strategy.effects(b).fees*(People.effects(b).fees??1);
 const due=c=>Math.round(Econ.fees(c,'merchant')*factor);
 const fees=sum(clients,c=>c.status==='Closed'||c.misses.merchant?0:Math.min(due(c),c.cash));
 const before=sum(clients,c=>c.cash);
 P.prepare(g,b,{});P.settle(g,[b]);
 assert.equal(b.income.fees,fees);
 assert.equal(sum(clients,c=>c.cash),before-fees);
 assert.equal(b.income.overhead,0);
 assert.equal(b.private.payments.last.base,fees);
 assert.deepEqual(b.private.invoices,[{month:g.month,id:clients[0].id,k:'merchant',amount:due(clients[0])-1}]);
});
test('Screening, channel choice and reusable terminal inventory remain independent of contract ownership',()=>{
 const g=game(),b=g.banks[0],site=center(b);
 staff(b,site,['service','service']);
 const balance=JSON.stringify(g),settings={channel:'both',packs:1};
 let book=P.book(g,b,{payments:settings});
 assert.equal(book.statement.enhanced,0);
 book=P.book(g,b,{payments:{...settings,fraud:'growth'}});
 const growth=book.statement;
 assert.equal(growth.enhanced,8);
 assert.equal(growth.used,4);
 assert.equal(growth.screened,0);
 assert.ok(growth.web>0&&growth.store>0&&growth.chargebacks>0);
 assert.ok(book.rows.every(r=>r.volume<=g.companies.find(c=>c.id===r.id).revenue));
 assert.equal(JSON.stringify(g),balance);
 staff(b,site,['operations']);
 const preview=q=>P.book(g,b,{payments:{...settings,...q}});
 const secure=preview({}).statement;
 assert.equal(secure.screened,8);
 assert.ok(secure.chargebacks<growth.chargebacks);
 assert.equal(secure.equipment,4*95);
 assert.equal(preview({channel:'online'}).statement.used,0);
 assert.equal(preview({channel:'store'}).statement.enhanced,4);
 assert.equal(preview({channel:'basic'}).statement.enhanced,0);
 const {rows}=preview({});
 const highest=rows[0].id,fifth=rows[4].id;
 assert.equal(rows[0].terminal,true);
 assert.equal(rows[4].terminal,false);
 g.companies.find(c=>c.id===highest).merchant=g.banks[1].id;
 const shifted=preview({});
 assert.equal(shifted.statement.used,4);
 assert.ok(shifted.rows.find(r=>r.id===fifth).terminal);
 const next=preview({}).statement,inc=P.forecast(g,b,{payments:settings});
 assert.equal(inc.fees,next.fees-next.base);
 assert.equal(inc.overhead,next.equipment+next.chargebacks);
});
test('Pricing applies at renewal and equipment is expensed once including in forecasts',()=>{
 const g=game(),b=g.banks[0],site=center(b);
 staff(b,site);
 for(const c of g.companies)c.due=g.month;
 for(const rival of g.banks)rival.policy.autoService=false;
 const change={payments:{tier:'premium',packs:1,channel:'both',fraud:'growth'}};
 const hold={payments:{channel:'basic'}};
 const enhanced=turn(g,change),base=turn(g,hold);
 const x=enhanced.banks[0],y=base.banks[0],s=x.private.payments.last;
 assert.ok(contracts(enhanced,x).every(c=>c.terms.merchant==='premium'));
 assert.equal(x.income.projects-y.income.projects,4000);
 assert.equal(x.income.overhead-y.income.overhead,s.equipment+s.chargebacks);
 assert.equal(x.income.fees-y.income.fees,s.fees-y.private.payments.last.fees);
 assert.equal(sum(base.companies,c=>c.cash)-sum(enhanced.companies,c=>c.cash),s.fees-y.private.payments.last.fees);
 assert.equal(x.private.payments.fraud,'growth');
 assert.equal(P.policy(x).tier,'premium');
 const future=turn(enhanced);
 assert.equal(future.banks[0].private.payments.last.purchases,0);
 assert.equal(future.banks[0].private.payments.terminals,4);
 reconciles(future);
});
test('Cashback matches only cleared sales across local partners, once, without moving cash twice',()=>{
 const g=game(),[b,issuer]=g.banks,site=center(b);
 staff(b,site);
 for(const d of g.districts)d.households[issuer.id]=d.city===1?100:0;
 const clients=contracts(g,b);
 for(const c of clients)c.revenue=10000;
 clients[0].revenue=100000;
 clients[1].revenue=90000;
 Object.assign(issuer.products,{cardOffers:['cashback','premium'],statement:{program:'partner',cleared:35000,lineup:{cashback:{cleared:8000}}}});
 P.prepare(g,b,{payments:{packs:1}});
 P.prepare(g,issuer,{});
 const copy=BW.clone(g);
 copy.banks[1].products.cardOffers=['premium'];
 P.settle(copy,copy.banks);
 P.settle(g,g.banks);
 const partners=P.book(g,b).rows.filter(r=>r.volume&&g.districts.find(d=>d.id===r.district).city===1);
 assert.ok(partners.length>0);
 assert.equal(issuer.private.localRewards,partners.length);
 assert.equal(b.private.payments.last.matched,8000);
 assert.equal(issuer.private.payments.last.localSpend,8000);
 assert.equal(copy.banks[1].private.localRewards,0);
 assert.deepEqual(g.companies,copy.companies);
 assert.deepEqual(g.banks.map(x=>x.income),copy.banks.map(x=>x.income));
});
test('Rivals build, staff and equip a viable center with no player orders',()=>{
 let g=game({banks:3,maxBanks:3,cities:1,scenario:'community',mode:'solo',humans:1});
 for(let i=0;i<7;i++)g=BW.settle(g,{p0:{}});
 assert.ok(g.banks.slice(1).some(b=>b.private.payments.last.enhanced>0&&b.private.payments.terminals>=4));
 reconciles(g);
});

test('Issued and partner Cashback share sales without adding a second card balance',()=>{
 const g=game({cities:1}),[b]=g.banks;
 staff(b,center(b),['service','service','operations']);
 const result=turn(g,
  {payments:{packs:2},products:{cards:'issued',cardOffers:['cashback','lowRate']}},
  {products:{cards:'partner',cardOffers:['cashback','premium']}});
 const [merchant,partner]=result.banks;
 const statement=merchant.private.payments.last;
 assert.equal(partner.products.statement.financed,0);
 assert.ok(partner.products.statement.partnerFunded>0);
 assert.equal(statement.matched,sum(result.banks,x=>x.private.payments.last.localSpend));
 assert.ok(statement.matched<=statement.web+statement.store);
 for(const x of result.banks){
   const cleared=x.products.statement.lineup.cashback.cleared;
   assert.ok(cleared>0&&x.private.payments.last.localSpend<=cleared);
   assert.equal(x.private.localRewards,statement.enhanced);
   assert.equal(Products.cardTerms(result,x,x.products).local,statement.enhanced);
 }
 reconciles(result);
});
test('Limited sales are shared fairly even if the order of settlement is reversed',()=>{
 const g=game({cities:1}),[b]=g.banks;
 staff(b,center(b));
 for(const x of g.banks)Object.assign(x.products,{cardOffers:['cashback'],statement:{program:'partner',cleared:1e7}});
 const other=BW.clone(g);
 P.settle(g,g.banks);
 P.settle(other,[...other.banks].reverse());
 assert.deepEqual(other,g);
 const [a,z]=g.banks.map(x=>x.private.payments.last);
 assert.ok(Math.abs(a.localSpend-z.localSpend)<=1);
 assert.ok(a.localSpend>0&&z.localSpend>0);
 assert.equal(a.localSpend+z.localSpend,a.store+a.web);
});
test('Whole-bank acquisitions move terminals once. Selling one center keeps the fleet with the bank',()=>{
 const g=game(),[b,x]=g.banks,site=center(b);
 b.private.payments.terminals=8;
 x.private.payments.terminals=4;
 assert.equal(Econ.transfer(g,b.id,x.id,{type:'branch',site,district:b.sites[site].district}),true);
 assert.equal(x.private.payments.terminals,4);
 assert.equal(b.private.payments.terminals,8);
 assert.equal(Econ.transfer(g,b.id,x.id,{type:'bank'}),true);
 assert.equal(x.private.payments.terminals,12);
 assert.equal(b.private.payments.terminals,0);
});
test('A private-seat preview can build, set processing policy and buy packs without changing game state',()=>{
 const g=BW.view(game(),'p0'),b=g.banks[0],snapshot=JSON.stringify(g);
 const p={};
 globalThis.UI={money:n=>'$'+n,esc:String,toast:error=>assert.fail(error)};
 const choose={value:'d0'},build={},select={dataset:{pay44:'packs'},value:'1'};
 const panel={querySelector:k=>k==='[data-pay44-build]'?build:choose,
   querySelectorAll:k=>k==='[data-pay44]'?[select]:[select,build]};
 globalThis.document={getElementById:()=>panel};
 try{
   const markup=P.render(g,b,p);
   assert.match(markup,/Build Payments Center/);
   assert.match(markup,/Online checkout/);
   assert.match(markup,/Local Cashback/);
   const change=patch=>Object.assign(p,patch);
   P.bind(g,b,p,change,false);
   select.onchange();
   assert.deepEqual(p.payments,{packs:1});
   build.onclick();
   assert.deepEqual(p.works,[{district:'d0',type:'payments'}]);
   assert.equal(Econ.moneyCost(b,p),64000);
   assert.match(P.render(g,b,p),/Opening in 2 mo/);
   P.bind(g,b,p,change,true);
   assert.equal(select.disabled,true);
   assert.equal(build.disabled,true);
   assert.equal(JSON.stringify(g),snapshot);
 }finally{
   delete globalThis.UI;
   delete globalThis.document;
 }
});

const street=()=>game({mainStreet:true,cities:1});
test('Named merchants pay chargebacks on basic and upgraded card sales exactly once',()=>{
 const g=street(),b=g.banks[0],[c,...others]=contracts(g,b);
 for(const other of others)other.merchant=null;
 Object.assign(c,{cash:100000,revenue:100000,risk:20});
 const estimate=payments=>P.book(g,b,{payments}).statement;
 const plain=estimate({channel:'basic'});
 assert.equal(plain.volume,62000);
 assert.equal(plain.chargebacks,Math.round(62000*.00045*1.2));
 assert.equal(estimate({fraud:'growth'}).chargebacks,Math.round(62000*.0014*1.2));
 staff(b,center(b));
 const partial=estimate({packs:1,channel:'store'});
 assert.equal(partial.volume,62000);
 assert.equal(partial.store,50000);
 assert.equal(partial.chargebacks,Math.round(50000*.0005*1.2)+Math.round(12000*.00045*1.2));
 const both=estimate({packs:1,channel:'both'});
 assert.equal(both.volume,82000);
 assert.equal(both.chargebacks,Math.round((50000+32000*1.35)*.0005*1.2));
 c.misses.merchant=1;
 const missed=estimate({packs:1});
 assert.equal(missed.volume+missed.fees+missed.network+missed.chargebacks+missed.used,0);
});
test('Network takes cash first and only unpaid bank fees become overdue invoices',()=>{
 for(const budget of [10,1200,5000]){
  const g=street(),b=g.banks[0],[c,...others]=contracts(g,b);
  for(const other of others)other.merchant=null;
  Object.assign(c,{cash:budget,revenue:100000});
  const bill=Street.companyBill(c,'standard',Strategy.effects(b).fees*(People.effects(b).fees??1));
  const kept=Math.min(bill.fee,Math.max(0,budget-bill.network));
  P.settle(g,[b]);
  const s=b.private.payments.last;
  assert.equal(s.network,Math.min(budget,bill.network));
  assert.equal(s.fees,kept);
  assert.equal(c.cash,budget-s.network-kept);
  assert.equal(b.income.fees,kept);
  assert.equal(b.income.overhead,s.chargebacks);
  assert.equal(s.purchases,0);
  assert.equal(s.net,kept-s.chargebacks);
  assert.equal(sum(b.private.invoices||[],i=>i.amount),bill.fee-kept);
 }
});
test('Opening terms, renewal tiers, direct price overrides and expiring contracts reconcile to the forecast',()=>{
 const g=street(),b=g.banks[0],[due,later,manual]=contracts(g,b);
 for(const c of contracts(g,b))c.due=g.month+1;
 due.due=manual.due=g.month;
 const p={payments:{tier:'premium'},bids:[{service:'merchant',company:manual.id,price:'value'}]};
 const before=JSON.stringify(g);
 const projected=P.book(g,b,p),prices=Object.fromEntries(projected.rows.map(r=>[r.id,r.price]));
 assert.equal(prices[due.id],'premium');
 assert.equal(prices[later.id],'standard');
 assert.equal(prices[manual.id],'value');
 const base=P.book(g,b,{}),margin=Econ.forecast(g,b,{}).income.fees;
 assert.equal(Econ.forecast(g,b,p).income.fees-margin,projected.statement.fees-base.statement.fees);
 assert.notEqual(projected.statement.fees,base.statement.fees);
 const stop={...p,bidding:{renew:false}},after=P.book(g,b,stop);
 assert.equal(after.ending,1);
 assert.ok(!after.rows.some(r=>r.id===due.id));
 assert.ok(after.rows.some(r=>r.id===manual.id));
 assert.equal(Econ.forecast(g,b,stop).income.fees-margin,after.statement.fees-base.statement.fees);
 assert.equal(JSON.stringify(g),before);
});
test('Small firms never consume center places or earn Cashback partnerships without an enhanced named merchant',()=>{
 const p={products:{cards:'partner',cardOffers:['cashback']}};
 const g=turn(street(),p,p),[b]=g.banks;
 assert.ok(b.private.bidReport.merchants>0&&b.private.bidReport.volume>0);
 assert.ok(b.private.payments.last.volume>0);
 assert.equal(b.private.localRewards,0);
 assert.equal(b.private.payments.last.matched,0);
 staff(b,center(b));
 const next=turn(g,{...p,payments:{packs:1}},p),[merchant]=next.banks,s=merchant.private.payments.last;
 assert.ok(s.enhanced>0&&s.enhanced<=4);
 assert.equal(s.enhanced,merchant.private.localRewards);
 assert.equal(s.matched,sum(next.banks,x=>x.private.payments.last.localSpend));
 assert.ok(s.matched>0&&s.matched<=s.store+s.web);
 assert.ok(merchant.private.bidReport.merchants>s.enhanced);
 reconciles(next);
});
test('The combined projection includes basic sales and small merchant margins but excludes operating account fees',()=>{
 require('../src/street-ui.js');
 const source=turn(street()),g=BW.view(source,'p0'),b=g.banks[0];
 const p={payments:{tier:'value',fraud:'growth'}},s=P.book(g,b,p).statement,pool=Street.portfolio(g,b,p);
 assert.ok(pool.fees>pool.merchantFees&&pool.merchantFees>0);
 assert.ok(pool.volume>0&&s.volume>0&&s.store+s.web===0);
 const net=s.net+pool.merchantFees-pool.overhead,prior=b.private.payments.last,r=b.private.bidReport;
 globalThis.UI={money:n=>{assert.ok(Number.isFinite(n));return '$'+n},esc:String};
 try{
   const html=P.render(g,b,p);
   assert.ok(html.includes('Est. combined net</small><b>$'+net+'</b>'));
   assert.ok(html.includes('$'+(s.volume+pool.volume)+' processed'));
   assert.ok(html.includes('Combined net</span><span>$'+(prior.net+r.fees-r.chargebacks)+'</span><span>$'+net+'</span>'));
   assert.ok(html.includes('Competitive pricing'));
   assert.doesNotMatch(html,/NaN|undefined/);
 }finally{delete globalThis.UI}
});

test('A staffing change reprices only merchant contracts that still fit the service book',()=>{
 const g=street(),b=g.banks[0];
 for(const c of g.companies)c.due=g.month+5;
 for(const service of [0,1,4]){
   const p={policy:{service,autoService:false}};
   const preview=P.book(g,b,p);
   const after=turn(g,p,{policy:{autoService:false}});
   const actual=after.companies.filter(c=>c.merchant===b.id&&c.misses.merchant).map(c=>c.id).sort();
   assert.deepEqual(preview.rows.filter(r=>r.suspended).map(r=>r.id).sort(),actual);
   if(!service){
     assert.equal(preview.statement.fees+preview.statement.network+preview.statement.chargebacks,0);
     const restored=P.book(after,after.banks[0],{policy:{service:4}}).statement;
     assert.equal(restored.missed,0);
     assert.ok(restored.fees>0);
   }
 }
});
