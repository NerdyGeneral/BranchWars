/* Referral funnels use last month's client populations. Each receiving team
   can service only a bounded number of referrals in addition to cold leads. */
(function(root){
'use strict';
const {sum,bound,plain}=World49,{min,max,round}=Math;
const extras=['payroll','treasury','equipment','line'];
const settings=(b,p={})=>({...b.private.world.settings.links,...p.world?.links});
function products(b,c,p,base){
 const set=settings(b,p)[c.id]||[];
 return [...new Set([base,...set])].filter(k=>k!=='deposit'&&!(k==='treasury'&&c.treasury));
}
function work(b,c,p,base){return sum(products(b,c,p,base),k=>Products.plans[k][1]-.25)}
function serve(g,b,p,settling){
 const id=b.id,slots=Econ.serviceSlots(b,p),reserved=Products.serviceCost(g,b,p);
 const held=sum(g.companies,c=>c.status==='Closed'?0:['deposit','merchant','payroll','treasury'].filter(k=>c[k]===id).length);
 const teams=Products.people(b,p),info={},load=reserved-Products.treasuryLoad(b,p);
 const capacity=load?bound((slots-held-Products.treasuryLoad(b,p))/load,0,1):1;
 let employerFees=0,creditBoost=0;
 for(const c of g.companies)if(c.status!=='Closed'&&c.deposit===id){
   const prev=b.products.clients?.[c.id]||{},plan=p.products?.services?.[c.id]||prev.plan||'deposit';
   const list=products(b,c,p,plan);
   const coverage=!teams.service||settling&&c.misses.deposit?0:list.length?capacity:1;
   const earns=k=>!['equipment','line'].includes(k)||teams.lending&&g.loans.some(l=>l.company===c.id&&l.bank===id&&l.principal>0&&l.opened===g.month&&!!l.line===(k==='line'));
   const billed=list.filter(earns),revenue=min(c.cash,round(min(c.cash,c.baseJobs*27500)*sum(billed,k=>Products.plans[k][2])*coverage));
   const score=bound((prev.score??75)+round(coverage*8)-5,0,100);
   const penetration=bound((prev.penetration||0)+(list.includes('payroll')?round(5*coverage):-2),0,80);
   const misses=list.length&&(coverage<.75||score<40)?(prev.misses||0)+1:0;
   creditBoost+=sum(billed,k=>k==='equipment'?.15:k==='line'?.08:0)*coverage;
   info[c.id]={plan,score,penetration,revenue,misses,coverage,list,billed};
   employerFees+=revenue;
 }
 return {info,held,slots,reserved,employerFees,creditBoost:min(.8,creditBoost)};
}
function leads(g,b,x){
 const families=b.private.world.family||{};
 const merchants=Scale48.merchants(x),policies=Scale48.policies(x),firms=x.firms.count;
 const owners=x.wealth.mix.owners,assets=x.wealth.assets;
 const accounts=Scale48.customers(g,b)+Partners49.customers(b),mortgages=b.household.mortgage||0;
 const workers=sum(g.companies,c=>c.payroll===b.id||b.products.clients?.[c.id]?.list?.includes('payroll')?c.employees:0);
 const renewals=x.last?.business,departed=renewals?.left||0;
 const accounts49=b.private.world.last.services?.lines||{};
 const publicJobs=((accounts49.payroll?.units||0)+(accounts49.benefits?.units||0))*175;
 const corporate=(accounts49.invoices?.units||0)+(accounts49.health?.units||0)+(accounts49.equipment?.units||0);
 const branches=b.branches.length,service=bound((b.staff+branches)/15,.5,1.5);
 const interviews=bound((b.policy.retail||0)-1,0,8)*min(1,accounts/1500);
 const shops=bound((firms*.016+corporate*.28+owners/5000000+policies*.002-departed*.15),0,x.staff.sellers*32);
 const business=bound((interviews*1.6+merchants*.031+corporate*.1+policies*.0036+assets/9500000),0,x.staff.bankers*48);
 const cover=bound(interviews*5+firms*.042+merchants*.052+corporate*.12+mortgages/600000+(families.graduate||0)*.22+assets/2450000,0,x.staff.producers*180);
 return {shops,business,cover,workers,policies,firms,merchants,service,
   cards:round(((families.young||0)*.045+firms*.26+(workers+publicJobs)*.2+policies*.06+assets/350000)*service),
   wealth:round(interviews*1250000+Partners49.customers(b)*625+firms*5500+merchants*3300+policies*1150+(families.retired||0)*1750+mortgages*.18+workers*2200)};
}
const market=g=>max(0,g.baseRate-2.25);
function savings(g,b,rate=b.policy.depositRate){
 const gap=rate-market(g);
 return bound(1+min(.042,gap*.047)+min(0,gap+.25)*.115,.49,1.042);
}
function demand(g,d,b){
 const q=World49.district(g,d),own=d.households[b.id]||0;
 const firms=d.small?.accounts?.[b.id]||0,workers=sum(g.companies,c=>c.district===d.id&&c.payroll===b.id?c.employees:0);
 const opportunity=(own*.68+d.population*.32/max(1,g.banks.filter(z=>z.active).length))*7500;
 return round((opportunity+firms*18000+workers*2100+(b.private.world.family?.graduate||0)*14000/g.districts.length)*(.52+b.policy.growth*.006)*bound((q.housing+q.jobs)/200,.6,1.4)*(.55+.45*g.world.credit/100));
}
function quote(g,b,order,r,room,actual,p,prior){
 const x=Scale48.book(b),l=leads(g,b,x),rate=p.policy?.depositRate??b.policy.depositRate;
 const payroll=round(min(r.business.count,b.staff*150)*.55);
 // Idle cash balances are separate customer deposits, never client securities.
 const target=round((r.wealth.assets*(.14+bound(-g.world.change,0,.14)*.5)+payroll*2600+l.workers*900+r.insurance.count*620)*savings(g,b,rate));
 const deposits=max(0,round((prior.deposits*.72+target*.28)*(1-Events49.pressure(b,'wealth')+(b.private.world.flight||0)/160)));
 const fees=payroll*12,overhead=payroll*4;
 return {deposits,fees,overhead,payroll,workers:l.workers,change:deposits-prior.deposits,assets:r.wealth.assets,shops:round(l.shops),cover:round(l.cover),firms:round(l.business)};
}
function validate(g,b,v){
 if(!plain(v,g.companies.filter(c=>c.status!=='Closed'&&c.deposit===b.id).map(c=>c.id)))return 'Keep the operating account to sell company services.';
 for(const [id,list] of Object.entries(v)){
   if(!Array.isArray(list)||list.length!==new Set(list).size||list.some(k=>!extras.includes(k)))return 'Choose each company service once.';
   if(list.includes('treasury')&&g.companies.find(c=>c.id===id).treasury)return 'Treasury is already contracted.';
 }
 return '';
}
function commit(g,b,r,ctx){
 const q=b.private.world.settings.links;
 for(const id of Object.keys(q)){
   const c=g.companies.find(c=>c.id===id);
   if(!c||c.deposit!==b.id||c.status==='Closed')delete q[id];
 }
 if(Math.abs(r.change)>50000)ctx.log('Payroll for '+r.payroll+' firms, insurance customers and wealth clients '+(r.change>0?'brought in ':'withdrew ')+World49.money(Math.abs(r.change))+' in linked deposits.',b.id,'receipt');
}
function ai(g,b,p){
 const clients=g.companies.filter(c=>c.deposit===b.id&&c.status!=='Closed'),links={};
 let free=Econ.serviceSlots(b,p)-sum(g.companies,c=>['deposit','payroll','merchant','treasury'].filter(k=>c[k]===b.id).length);
 for(const c of clients){
   const choices=['payroll',...(!c.treasury?['treasury']:[]),...(c.request?[c.need==='line'?'line':'equipment']:[])];
   links[c.id]=choices.filter(k=>{const n=(Products.plans[k][1]-.25)*1.5;if(free<n)return false;free-=n;return true});
 }
 return {...p,world:{...p.world,links}};
}
function ordered(g){
 const shift=g.month%max(1,g.companies.length);
 return [...g.companies.slice(shift),...g.companies.slice(0,shift)].sort((a,b)=>max(...Object.values(b.misses))-max(...Object.values(a.misses)));
}
function fix(g,b,p,s){
 const q=Scale48.config(b,p,s),k=Scale48.teamOf[s],n=q[k]+1;
 const hire={s,k,n,fields:{[k]:n},name:Scale48.teamNames[k]+' +1',cost:Scale48.pay[k],setup:3500};
 const option=(fields,name,cost=0)=>({s,k,n,fields,name,cost,setup:0});
 return limit=>{
   if(s==='cards'){
     if(!q.open)return option({open:true},'Resume applications');
     if(limit.includes('card limit')&&q.cap<Scale48.maxCap)return option({cap:min(Scale48.maxCap,q.cap+500000)},'Raise card limit by up to $500,000');
     if(['applications','marketing budget'].includes(limit)&&q.marketing<=499997000)return option({marketing:q.marketing+3000},'Advertise cards',3000);
   }
   if(['insurance','acquiring'].includes(s)&&limit==='market share'&&q.reach!=='nation')return option({reach:'nation'},'Sell nationwide',2600-(q.reach==='region'?700:0));
   if(s==='insurance'&&limit==='no policies on sale')return option({home:true},'Offer home insurance');
   if(s==='wealth'){
     if(limit==='no clients sought')return option({households:true},'Serve households');
     if(['idle advisers','client pool'].includes(limit)&&q.fee>=45)return option({fee:q.fee-5},'Cut advice fees by 5 bp');
   }
   if(s==='business'&&limit==='cash or capital'&&q.offer!=='deposits')return option({offer:'deposits'},'Prioritize deposit accounts');
   return hire;
 };
}
function fixes(g,b,p,months=3){
 const start=Outlook.project(g,b,p,months,false),base=start.expected?.at(-1);
 if(!base)return [];
 return Object.entries(Scale48.teamOf).filter(([s])=>s!=='community').map(([s,k])=>{
   const limit=start.committed.national[s].limit.join(', ');
   const change=fix(g,b,p,s)(limit);
   const draft={...p,scale:{...p.scale,[s]:{...p.scale?.[s],...change.fields}}};
   const report=Outlook.project(g,b,draft,months,false),row=report.expected?.at(-1);
   return {...change,limit,change:row&&row.month===base.month?row.cumulative-base.cumulative:null,
     quarter:start.expected[2]&&report.expected?.[2]?report.expected[2].cumulative-start.expected[2].cumulative:null,
     months:base.month-g.month+1,error:report.error};
 });
}
root.Links49={settings,extras,products,work,serve,leads,savings,demand,market,ordered,fix,fixes};
World49.register({id:'links',init(g,b,x){x.settings.links??={}},validate,quote,commit,ai,
 prepare(g,b,x,order){if(order)Object.assign(x.settings.links,order)},
 transfer(g,a,b){Object.assign(b.private.world.settings.links,a.private.world.settings.links)}});
})(globalThis);
