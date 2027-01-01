/* Read-only financial planning. A path advances one copy of the visible bank.
   No settlement draws, undisclosed competitor orders or saved UI values are inputs. */
(function(root){
'use strict';
const {min,max,round,ceil}=Math;
const sum=(rows,fn=x=>x)=>rows.reduce((n,x,i)=>n+fn(x,i),0);
const copy=x=>JSON.parse(JSON.stringify(x));
const silent={log(){}};
const contracts=['deposit','payroll','merchant','treasury'];
function basis(g,b){
 const active=max(1,g.banks.filter(x=>x.active).length);
 const recent=(b.private.outlooks||[]).filter(t=>t.month>=g.month-3&&t.month<g.month).slice(-3).map(t=>t.bids).filter(Boolean);
 const won=sum(recent,x=>x.won),count=won+sum(recent,x=>x.lost);
 const account=g.companies.filter(c=>c.status!=='Closed'&&c.deposit===b.id&&c.cash>0)
   .sort((a,z)=>z.cash-a.cash)[0];
 return {active,won,count,share:count?won/count:1/active,account:account?.id,withdrawal:account?.cash||0};
}
// Opening headroom, spending controls and closing reserve surplus answer different questions.
function limits(g,b,p,f=Econ.forecast(g,b,p)){
 const pol=Econ.control(b,p),cushion=Street.enabled(g)?Street.config(b,p).cushion:0;
 const held=(p.bids||[]).filter(q=>q.service==='loan'&&q.amount>0).length;
 const slots=max(0,Econ.loanSlots(b,p)-held);
 const limits=[['Cash after commitments',f.lending.cash],['Capital above 8%',f.lending.capital],
   ['Household budget',pol.retailBudget??5000000],['Processing slots',slots*210000]];
 const risk=Econ.riskReport(g,b,p);
 if(!pol.autoRetail)limits.unshift(['Household lending off',0]);
 else if(risk.base>=80)limits.unshift(['Compliance freeze',0]);
 else if(!pol.lending)limits.unshift(['No credit analysts',0]);
 const [reason,room]=limits.reduce((low,x)=>x[1]<low[1]?x:low);
 return {room,reason,limits,slots,held,cushion,managerFloor:Managers.settings(b,p).floor||0,
   reserve:Econ.ratioReserve(b,pol),above:b.cash-Econ.ratioReserve(b,pol)};
}
function copyMarket(g,b){
 const local=copy({opts:g.opts,world:g.world?{...g.world,history:g.world.history.slice(-2)}:g.world,month:g.month,seed:g.seed,phase:g.phase,baseRate:g.baseRate,
   districts:g.districts,companies:g.companies,records:g.records,development:g.development,national:g.national,
   loans:g.loans.filter(l=>l.bank===b.id),loanSerial:g.loanSerial||0,
   players:g.players.map(({id,active,bank})=>({id,active,bank})),
   banks:g.banks.map(z=>z.id===b.id?{...b,private:{...b.private,outlooks:undefined}}:{id:z.id,active:z.active,rep:z.rep,digital:z.digital,training:z.training,staff:z.staff,branches:z.branches,footprint:z.footprint,...(g.world?{publicScale:z.publicScale,trust:z.trust,leader:z.leader,name:z.name,receivership:z.receivership,deposits:z.deposits}: {})})});
 return {g:local,b:local.banks.find(z=>z.id===b.id)};
}
function scheduled(g,b){
 let principal=0;
 for(const l of g.loans){
   if(l.opened===g.month)continue;
   if(l.line&&l.term<=1)l.term=13;
   const due=min(l.principal,(l.pastDue||0)+(l.line?0:ceil(max(0,l.principal-(l.pastDue||0))/max(1,l.term)))*(l.collect?2:1));
   b.income.interest+=(l.unpaid||0)+(l.arrears>=2?0:round(l.principal*l.rate/1200));
   l.principal-=due;principal+=due;l.term--;l.pastDue=l.unpaid=l.arrears=0;l.collect=false;
   l.collateral=min(l.collateral,l.principal);
   Products.track(b,0,{principal:due});
 }
 g.loans=g.loans.filter(l=>l.principal>0);
 return principal;
}
// Current contracts reserve full service capacity in the same order as settlement.
// A prospective account contributes only its probability-weighted balance and fee.
// Keep these separate so a bid cannot grant a real relationship or unlock products.
function serviceForecast(g,b,p,share,loans,book,withdrawn){
 const id=b.id,street=Street.enabled(g),pol=b.policy;
 const capacity={[id]:max(0,Econ.serviceSlots(b)-Products.serviceCost(g,b))};
 Econ.reserveServices(g,{[id]:p},capacity,silent,id);
 let left=capacity[id],pitches=People.pitches(g,b,p);
 const factor=Strategy.effects(b).fees*(People.effects(b).fees??1);
 const deposits=new Map();
 const fee=(c,k,tier)=>round(Econ.fees(c,k,tier)*factor);
 for(const {c,k,tier} of book.values()){
   if(left<share)break;
   left-=share;
   b.income.fees+=round(share*min(c.cash,fee(c,k,tier)));
   if(k==='deposit')deposits.set(c.id,round(c.cash*share));
 }
 left=Math.floor(left+1e-8);
 const floor=()=>max(pitches,pol.serviceReserve||0);
 const selected=street?Street.shortlist(g,b,p,loans.slots,loans.budget,loans.room,left-floor()):null;
 const renew=!street||p.hold||Street.config(b).renew;
 for(const c of g.companies){
   if(c.status==='Closed')continue;
   const due=c.due<=g.month;
   for(const k of contracts){
     const held=c[k]===id,key=c.id+k;
     const bid=p.bids?.find(q=>q.company===c.id&&q.service===k),manual=bid&&!bid.leave;
     if(book.has(key)||k==='deposit'&&c.id===withdrawn)continue;
     if(k==='treasury'&&(!g.opts.advanced||!held&&!manual&&(!due||g.month<2||b.products.business!=='treasury')))continue;
     const tier=bid?.price||(!held&&selected?.tiers?.[key])||(g.opts.boomtowns&&k==='merchant'&&(!held||due)?Payments44.tier(b):null)||
       (held&&c.terms?.[k])||'standard';
     if(held){
       if(manual&&c.decline)delete c.decline[k];
       if(due&&!manual&&(!renew||c.decline?.[k]===id)){
         if(!c.misses[k])left++;
         c[k]=null;c.misses[k]=0;
         continue;
       }
       (c.terms??={})[k]=tier;
       // Payments44.forecast replaces the whole basic merchant fee, including
       // suspended service, equipment costs and any enhanced payment terms.
       const billed=fee(c,k,tier);
       if(g.opts.boomtowns&&k==='merchant')b.income.fees+=billed;
       else if(!c.misses[k])b.income.fees+=min(c.cash,billed);
       continue;
     }
     if(manual)pitches=max(0,pitches-1);
     if(left<=0||!share||bid?.leave)continue;
     if(!manual&&(!pol.autoService||left<=floor()||c[k]&&!due||
       (street?!selected.has(key):g.opts.boomtowns&&!Development.wantsService(g,b,c))))continue;
     left--;
     book.set(key,{c,k,tier});
     b.income.fees+=round(share*min(c.cash,fee(c,k,tier)));
     if(k==='deposit')deposits.set(c.id,round(c.cash*share));
   }
   // Renewals are five to eight months apart, outside either forecast horizon.
   if(due)c.due=g.month+5;
 }
 return {selected,deposits};
}
// Book probability-weighted draws, but test the entire submitted amount against
// opening funds and approval limits before considering any routine application.
function credit(g,b,p,share,book,withdrawn){
 const id=b.id,street=Street.enabled(g),pol=b.policy;
 const power=Econ.lendingRoom(b,b.income.projects),total=min(power.cash,power.capital);
 const explicit=(p.bids||[]).filter(q=>q.service==='loan'&&q.amount>0);
 const reserve=sum(explicit,q=>q.amount);
 const spare=street?Street.protect(b,p,total):total;
 let slots=max(0,Econ.loanSlots(b)-explicit.length),budget=pol.commercialBudget??5000000;
 let maxDraw=0,draw=0,used=0,manual=0,automatic=0;
 function offer(c,amount,rate,term,direct=false,city){
   if(!amount||rate>g.baseRate+9)return;
   maxDraw+=amount;
   const value=round(amount*share);
   if(!direct){slots--;budget-=amount;automatic+=amount}
   else manual+=value;
   if(!value)return;
   const l=Econ.createLoan(g,b,c,value,rate,term);
   if(city!==undefined)l.projectCity=city;
   draw+=value;used+=share;
 }
 for(const q of explicit){
   const c=g.companies.find(x=>x.id===q.company);
   if(c)offer(c,q.amount,q.rate??pol.loanRate,q.term||36,true);
 }
 const room=()=>max(0,spare-reserve-automatic);
 if(g.opts.boomtowns&&!p.hold)for(const r of g.development.rounds){
   if(r.due>g.month)continue;
   const v=Development.policy(b,null,r.city);
   const choice=r.offers.filter(o=>!Development.reason(g,b,v,o,room(),slots,budget,p))
     .sort((a,z)=>Number(v.focus===z.kind)-Number(v.focus===a.kind))[0];
   if(choice)offer(g.companies.find(c=>c.id===choice.company),choice.amount,pol.loanRate,36,false,r.city);
   // A displayed round cannot be financed twice. Future, unpublished rounds are excluded.
   r.offers=[];
 }
 const {selected,deposits}=serviceForecast(g,b,p,share,{slots,budget,room:room()},book,withdrawn);
 for(const c of g.companies){
   if(c.status==='Closed')continue;
   if(!c.request||p.bids?.some(q=>q.company===c.id&&q.service==='loan'))continue;
   if(street?!selected.has(c.id+'loan'):c.request>pol.limit||c.risk>58||b.compliance>=80||Econ.capital(b)<9)continue;
   if(slots&&c.request<=min(budget,room()))offer(c,c.request,selected?.rates?.[c.id]??pol.loanRate,36);
 }
 // Only the displayed requests can be modelled. A fresh month has no known repeat applications.
 for(const c of g.companies)c.request=0;
 const remaining={[id]:max(0,spare-draw)},available={[id]:max(0,budget+automatic-(draw-manual))};
 let local=0;
 const delegated=street?Street.local(g,b,p,remaining,available[id]):0;
 const o=Opportunities.offers(g).find(x=>x.d.id===p.opportunity);
 if(o&&!Opportunities.shortage(g,b,o,{},remaining)){
   b.income.fees+=round(o.fee*share);
   if(o.kind==='loan'){
     local=round(o.value*share);remaining[id]-=local;used+=share;maxDraw+=o.value;
     if(delegated)available[id]-=local;
   }else if(!['fee','loyalty'].includes(o.kind))o.d.deposits[id]=(o.d.deposits[id]||0)+round(o.value*share);
 }
 let small=0,items=[];
 if(street){
   const opening=Object.fromEntries(g.districts.map(d=>[d.id,Street.market(g,d)]));
   const allocation=Street.allocate(g,[b],{[id]:p},remaining,{[id]:local?1:0},available,opening);
   items=allocation.funded[id].map(x=>({...x,value:round(x.value*share)})).filter(x=>x.value);
   small=sum(items,x=>x.value);maxDraw+=allocation.work[id];
 }
 if(local)items.push({district:o.d.id,value:local,rate:Products.newRate(b,'business',pol.loanRate),months:36});
 return {draw,manual,local,small,used,maxDraw,items,deposits,cash:max(0,spare-draw-local-small)};
}
// Rival rates and orders are private. Approximate a typical offer using the
// public branch network, reputation and technology of each staffed bank.
// A newly staffed entrant can compete even without a prior customer base.
function capture(g,b,d){
 const own=Econ.intakeWeight(g,d,b);
 const others=sum(g.banks,z=>{
   if(z.id===b.id||!z.active||!z.staff)return 0;
   const branch=z.branches.includes(d.id)?.8:0;
   const weight=1.12+(z.digital-48)*.004+(z.rep-65)*.007+branch+z.training*.02;
   return 100*weight**2;
 });
 return own/max(1,own+others);
}
function household(g,b,stress,awards){
 const id=b.id,asks=[],movement=Strategy.customerForecast(g,b,{},d=>capture(g,b,d));
 const {flows}=movement;
 const creditRisk=People.effects(b).loss*Strategy.effects(b).loss*Strategy.credit(g)*(1+(b.response?.loss||0)/100);
 let principal=0,net=0;
 for(const [i,d] of g.districts.entries()){
   const f=flows[i],count=[f.arrivals],cash=[f.incoming];
   Products.onboard(g,d,[b],count,cash,silent,[f.exits]);
   Markets43.track(g,d,b,count[0],cash[0]);
   d.households[id]=max(0,(d.households[id]||0)+count[0]-f.exits);
   d.deposits[id]=max(0,(d.deposits[id]||0)+cash[0]-f.out);
   net+=cash[0]-f.out;
   const cycle=Products.run(d,b,g.world?World49.slump(g.world):g.phase==='Downturn',creditRisk,stress?1.5:1);
   Products.track(b,f.out,cycle,d);
   b.income.fees+=d.households[id]*5;b.income.interest+=cycle.interest;
   b.income.losses+=cycle.loss;principal+=cycle.principal;
   d.loans[id]=cycle.remaining;b.private.book[d.id]=cycle.next;
   asks.push(Products.loanDemand(g,d,b,d.loans[id]));
 }
 const before=b.products.principal;
 const funded=Econ.fundRetail(g,b,asks,awards.cash,awards.used,awards.small,stress?1.5:1);
 if(g.opts.nation)principal+=b.products.principal-before;
 Street.post(g,[b],{funded:{[id]:awards.items}});
 return {funded,principal,net,departures:movement.left,leaving:movement.lost};
}
function path(game,bank,first,assumptions,stress,months){
 const {g,b}=copyMarket(game,bank),rows=[],book=new Map();
 let cumulative=0,lowest=Infinity;
 for(let i=0;i<months;i++){
   Strategy.setClimate(g);
   // Standing instructions are re-evaluated every month. A submitted order, approval
   // or pause applies to this close only. A budget is never itself an expense.
   const proposal=i?Managers.propose(g,b,{}):first;
   const p=copy(proposal.plan),opening={cash:b.cash,loans:b.loans,deposits:b.deposits,securities:b.securities,debt:b.debt,equity:b.equity};
   if(p.mandates)b.private.mandates=Managers.settings(b,p);
   Econ.prepare(g,b,p,silent);
   const withdrawal=stress&&!i?assumptions.withdrawal:0;
   if(withdrawal)g.companies.find(c=>c.id===assumptions.account).deposit=null;
   if(Street.enabled(g))for(const c of g.companies)c.localPricing=true;
   const awards=credit(g,b,p,assumptions.share,book,stress?assumptions.account:null);
   const bill=Payments44.forecast(g,b);
   if(Street.enabled(g)){
     const small=Street.portfolio(g,b);
     bill.fees+=small.fees;bill.overhead+=small.overhead;
   }
   b.income.fees+=bill.fees;b.income.overhead+=bill.overhead;
   const service=Products.serviceReport(g,b,{},true);
   b.products.clients=service.info;b.products.creditBoost=service.creditBoost;
   b.income.fees+=service.employerFees;b.products.employerFees=service.employerFees;
   const companyPrincipal=scheduled(g,b),retail=household(g,b,stress,awards);
   Markets43.finish(g,b,silent);Products.finish(g,b,silent);
   const debt=b.debt+Recovery.flow(g,b,p),holdings=b.securities;
   const balances=awards.deposits;
   // Apply pending business deposits at the close only. Opening lending capacity
   // and service eligibility cannot borrow against an account we may not win.
   const posting=balances.size?{...g,companies:g.companies.map(c=>balances.has(c.id)?
     {...c,deposit:b.id,cash:balances.get(c.id)}:c)}:g;
   if(g.opts.nation)Nation.project(g,b,silent);
   if(g.opts.scale)Scale48.post(g,b,Econ.nationalRoom(posting,b),silent,false);
   Econ.settleBank(posting,b,silent,p);
   const reserve=Econ.ratioReserve(b,b.policy),margin=b.cash-reserve,capital=Econ.capital(b);
   const warnings=Econ.distressReasons(b,capital);
   const sold=holdings-b.securities,emergency=b.debt-debt;
   lowest=min(lowest,margin);cumulative+=b.profit;
   // The payment forecast follows the opening client list. Equipment is
   // already in project spending, so allocate it once to this comparison.
   const businesses=g.opts.divisions?{businesses:{payments:bill.contribution-(b.private.payments.purchases||0)+(g.opts.scale?Scale48.book(b).last.acquiring.net:0),
     cards:g.opts.scale?Scale48.book(b).last.cards.net:b.products.statement.net,...(g.opts.scale?{insurance:Scale48.book(b).last.insurance.net,wealth:Scale48.book(b).last.wealth.net}:{}),advice:b.private.adviceReport.net,...(g.opts.nation?{network:b.private.nation.last.net}:{})}}:{};
   rows.push({month:g.month,...businesses,profit:b.profit,cumulative,cash:b.cash,reserve,margin,lowest,capital,
     income:{...b.income},cost:b.income.projects,loans:b.loans,deposits:b.deposits,debt:b.debt,
     securities:b.securities,treasury:opening.securities-b.securities,borrowing:b.debt-opening.debt,
     capitalFlow:b.equity-opening.equity-b.profit,equity:b.equity,compliance:b.compliance,distress:b.distress,warnings,withdrawal,emergency,sold,
     cashChange:b.cash-opening.cash,netLoans:b.loans-opening.loans,depositChange:b.deposits-opening.deposits,
     principal:companyPrincipal+retail.principal,households:retail.net,routine:retail.funded,unprocessed:b.private.processing.unprocessed,
     departures:retail.departures,leaving:retail.leaving,
     bids:awards.draw+awards.local+awards.small,maxDraw:awards.maxDraw,
     managers:sum(proposal.results,x=>x.applied?x.cost:0)});
   if(b.distress>=3&&g.opts.contest!=='sandbox')break;
   People.finish(g,b,silent);Council.finish(g,b,p);Strategy.finish(g,b,silent);
   Works.age(b);Works.finish(g,b,silent);
   if(g.world){
     if(i+1<months)Scale48.projectCover(g,b,stress);
     World49.drift(g,stress&&!i);
   }
   g.month++;
 }
 return rows;
}
// Quoting a full commitment and estimating an uncertain close are distinct.
// Both include the same managerial decisions as the submitted plan.
function commitment(g,b,p={}){
 return Econ.forecast(g,b,Managers.propose(g,b,p).plan);
}
function estimate(g,b,p={}){
 const proposal=Managers.propose(g,b,p);
 if(Econ.validate(g,b,proposal.plan))return Econ.forecast(g,b,proposal.plan);
 return path(g,b,proposal,basis(g,b),false,1)[0];
}
function project(g,b,draft={},months=3,includeDownside=true){
 if(months!==1&&months!==3&&!(g.world&&[6,12].includes(months)))throw new RangeError('Choose this month or three months.');
 const proposal=Managers.propose(g,b,draft);
 const committed=Econ.forecast(g,b,proposal.plan),assumptions=basis(g,b);
 const horizon=min(months,g.opts.duration?max(1,g.opts.duration-g.month+1):months);
 const error=Econ.validate(g,b,proposal.plan);
 const result={proposal,committed,assumptions,error,limits:limits(g,b,proposal.plan,committed)};
 if(!error){
    result.expected=path(g,b,proposal,assumptions,false,horizon);
    if(includeDownside)result.downside=path(g,b,proposal,assumptions,true,horizon);
 }
 return result;
}
function snapshot(report){
 if(!report.expected)return;
 const compact=({month,profit,cash,margin,capital,loans,deposits,bids,routine,households,principal})=>
    ({month,profit,cash,margin,capital,loans,deposits,bids,routine,households,principal});
 return {expected:report.expected.map(compact),downside:report.downside.map(compact),
    ...(report.expected[0].businesses?{businesses:report.expected[0].businesses}:{}),
    income:report.expected[0].income,managers:report.expected[0].managers,
    share:report.assumptions.share,withdrawal:report.assumptions.withdrawal,
    active:report.assumptions.active,count:report.assumptions.count,won:report.assumptions.won};
}
// Break-even is a sensitivity calculation, never a projection of new demand.
function investment(upfront,monthly,spread,balances=0){
 const hurdle=spread>0?ceil(monthly*1200/spread):null;
 const interest=round(balances*spread/1200),net=interest-monthly;
 return {upfront,monthly,hurdle,interest,net,months:net>0?ceil(upfront/net):null};
}
function variances(actual,estimate){
 if(!actual||!estimate)return [];
 const labels={interest:'Interest',fees:'Fees',funding:'Funding costs',payroll:'Payroll',overhead:'Operating costs',projects:'Projects',losses:'Loan losses'};
 return Object.keys(labels).map(key=>({key,label:labels[key],
   change:(actual[key]-estimate[key])*(['interest','fees'].includes(key)?1:-1)}))
   .filter(q=>q.change).sort((a,z)=>Math.abs(z.change)-Math.abs(a.change));
}
root.Outlook={copyMarket,path,basis,project,estimate,commitment,snapshot,limits,investment,variances};
})(globalThis);
