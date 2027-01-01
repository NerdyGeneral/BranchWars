/* Main Street. Local shops compete in pools. Only a graduating firm has
   a company id. All money and all client counts are integer quantities. */
(function(root){
'use strict';
const {min,max,ceil,floor,round}=Math;
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const total=obj=>sum(Object.values(obj));
const enabled=g=>g.opts.mainStreet===true&&g.opts.boomtowns===true;
const modes={manual:'Manual',careful:'Conservative',balanced:'Balanced',growth:'Aggressive'};
const goals={profit:'Profit',deposits:'Deposits',loans:'Loans',share:'Market share'};
const defaults={mode:'balanced',priority:'profit',risk:48,spread:3,cushion:100000,renew:true,local:true,small:true};
// 4.8 adds a switch for each service, prices for each client and a minimum value.
const wider={loans:true,merchant:true,payroll:true,deposit:true,treasury:true,pricing:'client',minimum:0};
const pricings={client:'Price each client',house:'Use my standard rates'};
const config=(b,p={})=>({...defaults,...(b.private?.scale?wider:null),...b.private.bidding,...p.bidding});
const tierFor=(c,x)=>x.pricing==='client'?(Econ.priority(c)==='Price'?'value':'standard'):null;
// Safer firms get a lower rate. Riskier firms pay for their expected losses.
function offerRate(g,b,c,p={}){
 const x=config(b,p),pol=Econ.control(b,p);
 if(x.pricing!=='client')return pol.loanRate;
 const loss=(.00025+c.risk*c.risk/1250000)*1200,want=max(pol.depositRate+x.spread,pol.loanRate-2+loss);
 return min(g.baseRate+9,max(1,round(min(want,ceilingFor(g,c)-.25)*4)/4));
}
// The most a company will pay. Its first refusal reveals this number.
const ceilingFor=(g,c)=>round((g.baseRate+4.5+c.risk*.06+(Econ.priority(c)==='Price'?-.75:.25))*4)/4;
const valid=(x,limit)=>Number.isInteger(x)&&x>=0&&x<=limit;
const loanRate=(b,p={})=>Products.newRate(b,'business',p.policy?.loanRate??b.policy.loanRate,p);
const quote=(principal,rate,cost,risk)=>{
 const interest=round(principal*rate/1200),funding=round(principal*cost/1200);
 const loss=round(principal*(.00025+risk*risk/1250000));
 return {interest,funding,loss,net:interest-funding-loss};
};
// Loan purposes rotate with the sales cycle. These use the existing
// business cohorts, so principal and interest run off at the quoted term.
const purposes=[['Inventory',12,.8,1.15],['Working capital',18,.45,1.65],['Equipment',42,.20,2.8],['Shop improvements',36,0,2.3]];
const poolRate=(b,m,p={})=>round((loanRate(b,p)+m.markup)*100)/100;
const retailNames=['Clinic supplies','Cafés & shops','Print & design','Workshops','Home services','Local transport'];
const sectors=['Diagnostics','Catering','Printing','Logistics','Lumber','Fuel'];
const identity=['Care','Kitchen','Press','Works','Interiors','Delivery'];
const brands=['Cedar','Orchard','Harbor','Granite','Wren','Atlas','Birch','Linden','Aster','Ivy','Mosaic','Oak'];
const trade=d=>retailNames[Number(d.id.slice(1))%6];
function init(g){
 if(!enabled(g))return;
 for(const c of g.companies)c.localPricing=true;
 for(const d of g.districts){
   const i=+d.id.slice(1),count=round(d.population*[.028,.045,.029,.033,.025,.036][i%6]);
   d.small={count,base:count,jobs:count*2,accounts:{},merchants:{},balances:{},
     reserve:0,graduated:0,openings:0,closures:0,funded:0,need:0};
   d.jobs+=d.small.jobs;
   if(g.opts.migration)d.migration={base:d.population,jobs:d.jobs,trend:0,last:0};
 }
}
function market(g,d){
 const s=d.small,i=+d.id.slice(1),slump=g.phase==='Downturn',boom=g.phase==='Expansion';
 const cycle=g.world?World49.district(g,d).demand/100*(1-.19*World49.slump(g.world)):slump?.81:boom?1.09:1,stress=d.stress||0;
 const season=((g.seed+i*11+g.month*7)%17-8)/100;
 const sales=round([11500,14300,9400,17100,12000,15700][i%6]*max(.48,cycle+season-min(.3,stress/240))*(1+.05*(d.landmark?.tier||0)));
 const risk=min(92,round(17+(g.seed+i*13+g.month*5)%21+stress*.42+(g.world?16*World49.slump(g.world):slump?16:0)));
 const [purpose,months,markup,multiple]=purposes[(i+g.month+g.seed)%purposes.length];
 const ticket=max(5000,round(sales*multiple/1000)*1000);
 // A changing fraction of firms seek credit. Recent funding dampens demand.
 const applications=max(0,min(s.count,round(s.count*(.033+season*.17+(boom?.009:0))-.32*s.funded)));
 return {sales,risk,ticket,purpose,months,markup,applications,amount:applications*ticket};
}
function validate(g,b,p){
 if(p.bidding===undefined&&p.pitch===undefined)return '';
 if(!enabled(g))return 'Main Street requires a new campaign with the local business economy.';
 if(p.pitch!==undefined){
   const d=g.districts.find(d=>d.id===p.pitch);
   if(!d||!market(g,d).applications)return 'Choose a district with active small business applications.';
 }
 if(p.bidding===undefined)return '';
 if(!p.bidding||Array.isArray(p.bidding)||typeof p.bidding!=='object')return 'Check automatic bidding.';
 for(const [k,v] of Object.entries(p.bidding)){
   const good=k==='mode'?typeof v==='string'&&Object.hasOwn(modes,v):
     k==='priority'?typeof v==='string'&&Object.hasOwn(goals,v):
     k==='risk'?valid(v,100):k==='spread'?Number.isFinite(v)&&v>=0&&v<=22:
     k==='cushion'?valid(v,g.opts.scale?1e10:50000000):
     g.opts.scale&&k==='pricing'?typeof v==='string'&&Object.hasOwn(pricings,v):g.opts.scale&&k==='minimum'?valid(v,1000000):
     (['local','small','renew'].includes(k)||g.opts.scale&&['loans','merchant','payroll','deposit','treasury'].includes(k))&&typeof v==='boolean';
   if(!good)return 'Check your bidding strategy, risk, margin and cash cushion.';
 }
 return '';
}
function prepare(g,b,p){
 if(!enabled(g))return;
 b.private.bidding=config(b,p);
 if(g.world&&!p.ai&&g.players.some(a=>a.bank===b.id&&a.active)){
   // Only the Bid desk can commit a company or invitation bid in 4.9.
   Object.assign(b.private.bidding,{loans:false,merchant:false,payroll:false,deposit:false,treasury:false,local:false});
 }
 b.private.bidReport={month:g.month,won:0,lost:0,skipped:0,rows:[],smallLoans:0,borrowers:0,
   accountFees:0,accounts:0,deposits:0,merchants:0,volume:0,transactions:0,gross:0,network:0,fees:0,chargebacks:0};
}
function report(b,result,name,why){
 const r=b.private.bidReport;
 r[result]++;r.rows.push({name,result,why});
}
const paused=(b,p)=>!!p.hold||config(b,p).mode==='manual';
function credit(g,b,p,rate,risk,amount,automatic=true){
 const x=config(b,p),pol=Econ.control(b,p);
 if(automatic&&paused(b,p))return 'Automatic bidding paused';
 if(b.distress||b.controls.restrictions||b.compliance>=80||Econ.capital(b)<9)return 'Bank risk controls';
 if(risk>x.risk)return 'Borrower risk above limit';
 if(rate-pol.depositRate+1e-8<x.spread)return 'Below minimum spread';
 if(amount>pol.limit)return 'Above approval limit';
 if(rate>g.baseRate+9)return 'Rate too high for borrower';
 return '';
}
function protect(b,p,room){
 const spare=b.cash-b.income.projects-ceil(b.deposits*b.policy.reserve/100)-config(b,p).cushion;
 return min(room,max(0,spare));
}
// A bank's shortlist is selected before settlement, without access to rivals' offers.
function shortlist(g,b,p,slots,budget,room,service){
 const x=config(b),manual=new Set((p.bids||[]).map(q=>q.company+q.service));
 const names={merchant:'processing',payroll:'payroll',deposit:'deposits',treasury:'treasury'};
 const loans=[],services=[],book=new Set(),wide=!!g.opts.scale;
 book.rates={};book.tiers={};
 // Avoid a second route around the Bid desk's manual, suggestion or budget rules.
 if(g.world&&Bids49.rule(b,p,'company').mode!=='manager')return book;
 const rank=(c,k,net)=>net+(b.policy.focus===c.district?250:0)+(Works.hasFrontOffice(b,c.district)?160:0)+
    (x.priority==='deposits'&&k==='deposit'?5000:x.priority==='share'&&!Object.keys(names).some(t=>c[t]===b.id)?3000:0);
 const skip=(c,k,reason)=>report(b,'skipped',c.name+' · '+(names[k]||k),reason);
 for(const c of g.companies)if(c.status!=='Closed'){
   if(c.request&&!manual.has(c.id+'loan')){
     const rate=wide?offerRate(g,b,c):b.policy.loanRate,q=quote(c.request,rate,b.policy.depositRate,c.risk);
     if(wide)book.rates[c.id]=rate;
     const why=(wide&&!x.loans?'Automatic loans are off':'')||credit(g,b,p,rate,c.risk,c.request)|| (x.priority==='profit'&&q.net<=0?'No expected profit':'')||
       (wide&&q.net<x.minimum?q.net<0?'Would lose money each month':'Worth less than your minimum':'');
     if(why)skip(c,'loan',why);
     else loans.push({c,k:'loan',score:rank(c,'loan',q.net)-(x.mode==='careful'?c.risk*45:0)});
   }
   for(const k of Object.keys(names)){
     if(manual.has(c.id+k)||c[k]===b.id||c[k]&&c.due>g.month)continue;
     if(k==='treasury'&&(!g.opts.advanced||b.products.business!=='treasury'||!c[k]&&(c.due>g.month||g.month<2)))continue;
     const why=paused(b,p)||!b.policy.autoService?'Service bidding paused':
        wide&&!x[k]?'Automatic '+names[k]+' bids are off':!Development.wantsService(g,b,c)?'City set to observe':'';
     if(why){skip(c,k,why);continue}
     const tier=wide&&k!=='merchant'?tierFor(c,x)||'standard':k==='merchant'?Payments44.tier(b):'standard';
     const net=serviceValue(b,c,k,tier).net;
     if(wide){
       if(net<x.minimum){skip(c,k,net<0?'Would lose money each month':'Worth less than your minimum');continue}
       if(k!=='merchant')book.tiers[c.id+k]=tier;
     }
     services.push({c,k,score:rank(c,k,net)});
   }
 }
 const sort=(a,z)=>z.score-a.score||a.c.id.localeCompare(z.c.id);
 for(const {c,k} of loans.sort(sort)){
   const why=slots<1?'Loan processing full':c.request>budget?'Commercial budget':c.request>room?'Cash cushion or capital':'';
   if(why)skip(c,k,why);
   else {book.add(c.id+k);slots--;room-=c.request;budget-=c.request}
 }
 for(const {c,k} of services.sort(sort)){
   if(service<1)skip(c,k,'Service capacity reserved or full');
   else {book.add(c.id+k);service--}
 }
 return book;
}
function serviceValue(b,c,k,tier,p={}){
 const pol=Econ.control(b,p),factor=Strategy.effects(b,p).fees*(People.effects(b,p).fees??1);
 const fee=round(Econ.fees(c,k,tier)*factor);
 const funding=k==='deposit'?round(c.cash*pol.depositRate/1200):0;
 return {fee,funding,net:fee-funding};
}
function local(g,b,p,room,budget){
 if(p.opportunity||paused(b,p)||!config(b).local||g.world&&Bids49.rule(b,p,'invite').mode!=='manager')return 0;
 const x=config(b),matches=[];
 for(const o of Opportunities.offers(g)){
   const loan=o.kind==='loan',risk=market(g,o.d).risk;
   const why=Opportunities.shortage(g,b,o,{},room)||(loan?
      credit(g,b,p,loanRate(b),risk,o.value)||(o.value>budget?'Commercial budget':''):'');
   if(why){report(b,'skipped',o.name,why);continue}
   const fit=Opportunities.score(b,o).power;
   const deposits=['deposit','payroll','wealth','public','business'].includes(o.kind);
   const value=o.fee+(loan?quote(o.value,loanRate(b),b.policy.depositRate,risk).net:0);
   const pref=x.priority==='loans'&&loan||x.priority==='deposits'&&deposits||x.priority==='share'&&!b.branches.includes(o.d.id);
   matches.push({o,score:fit+(pref?40:0)+(x.priority==='profit'?value/280:0)-(loan&&x.mode==='careful'?10:0)});
 }
 matches.sort((a,z)=>z.score-a.score);
 if(matches.length)p.opportunity=matches[0].o.d.id;
 for(const {o} of matches.slice(1))report(b,'skipped',o.name,'Higher priority customer selected');
 // Only a manager's loan pitch can draw on the delegated commercial budget.
 return matches[0]?.o.kind==='loan'?matches[0].o.value:0;
}
function result(b,c,k,won,why){
 report(b,won?'won':'lost',c.name+' · '+k,won?'Selected':why||'Another offer scored higher');
}
function invoice(volume,tier='standard',factor=1,upgraded=false,extra=0){
 const transactions=round(volume/52),network=round(volume*.018+transactions*.05);
 // Upgraded sales earn another 0.45%. Round the combined bank share once.
 const enhanced=upgraded===true?volume:min(volume,max(0,Number(upgraded)));
 const fee=round(((volume+enhanced)*.0045+transactions*.05)*Econ.rates[tier]*factor+volume*extra/10000);
 return {volume,transactions,network,fee,gross:network+fee};
}
function companyBill(c,tier='standard',factor=1,upgraded=0,suspended=false){
 const volume=suspended?0:max(upgraded,round(c.revenue*.62));
 const bill=invoice(volume,tier,factor,upgraded);
 return {...bill,base:upgraded?invoice(volume,tier,factor).fee:bill.fee};
}
function transfer(d,src,dst,whole){
 if(!d.small)return;
 const s=d.small;
 for(const k of whole?['accounts','balances','merchants']:['accounts','balances']){
   const book=s[k];book[dst]=(book[dst]||0)+(book[src]||0);delete book[src];
 }
 if(s.lead===src)s.lead=dst;
}
// Business deposits live outside household savings. A portfolio sale moves
// the customer count, balances and any retained expansion savings together.
const serviceTarget=(s,key)=>key==='accounts'?s.count:Math.round(.82*s.count);
function retain(g,d,banks){
 const s=d.small;
 for(const key of ['accounts','merchants']){
   const clients=s[key],deposits=key==='accounts';
   const target=serviceTarget(s,key);
   // Only a sixth of customers shop around in a typical month.
   for(const b of banks){
     const have=clients[b.id]||0;
     const keep=(deposits&&s.lead===b.id?1:0);
     const flight=g.world?Events49.pressure(b,'firm')-(b.private.world.flight||0)/100:0;
     clients[b.id]=max(keep,have-floor((have+(g.month+(+b.id.slice(1)))%6)/6)-round(have*flight));
   }
   let spare=target-total(clients);
   if(spare<0)for(const b of banks){
     const cut=min(-spare,max(0,clients[b.id]-Number(deposits&&s.lead===b.id)));
     clients[b.id]-=cut;spare+=cut;
   }
   for(const b of banks)b.private.bidReport[key]+=clients[b.id];
 }
}
function service(g,d,banks,orders,m){
 const s=d.small,byId=(a,b)=>a.id.localeCompare(b.id);
 for(const key of ['accounts','merchants']){
   const clients=s[key],deposits=key==='accounts';
   const target=serviceTarget(s,key),spare=max(0,target-total(clients));
   const pool=banks.filter(b=>!paused(b,orders[b.id])&&b.policy.autoService&&config(b).small&&
     b.private.bidReport[key]<b.policy.service*150);
   const weight=b=>{
     const x=config(b);
     const appeal=1+b.rep/100+b.digital/160+Number(Works.hasFrontOffice(b,d.id))*.85+Number(b.policy.focus===d.id)*.35;
     const price=deposits?1+b.policy.depositRate/4:1/(Econ.rates[Payments44.tier(b)]*(1+Scale48.shopPrice(b,d)/55));
     return appeal*price*(g.world?max(.1,1+(b.private.world.flight||0)/30-Events49.pressure(b,'firm')):1)*(x.priority==='share'||deposits&&x.priority==='deposits'?1.35:1);
   };
   let weightLeft=sum(pool,weight);
   const batch=min(spare,ceil(target*.24));
   let left=batch;
   for(const b of pool.slice().sort(byId)){
     const weightNow=weight(b),r=b.private.bidReport;
     const cap=b.policy.service*150-r[key];
     const added=min(cap,left,round(left*weightNow/weightLeft));
     clients[b.id]+=added;r[key]+=added;left-=added;weightLeft-=weightNow;
   }
 }
 const count=total(s.accounts);
 if(count&&!s.accounts[s.lead]){
   s.lead=banks.slice().sort((a,b)=>s.accounts[b.id]-s.accounts[a.id]||byId(a,b))[0].id;
 }
 // One growing firm is tracked statistically inside the pool. Its savings
 // are already part of the deposit liability when it becomes a named client.
 if(count&&total(s.merchants)&&s.funded&&m.risk<56&&(g.world?World49.slump(g.world)<.45:g.phase!=='Downturn')){
   const rivals=g.companies.filter(c=>c.localOrigin&&c.district===d.id&&c.status!=='Closed').length;
   s.reserve+=round(m.sales*(.33+.07*min(4,s.funded))/(1+rivals));
 }
 const average=round(m.sales*.36);
 for(const b of banks){
   const r=b.private.bidReport,n=s.accounts[b.id]||0;
   s.balances[b.id]=n*average+(s.lead===b.id?s.reserve:0);
   r.deposits+=s.balances[b.id];
   r.accountFees+=n*12;
   const x=Payments44.policy(b);
   const sales=round((s.merchants[b.id]||0)*m.sales*.62);
   if(g.opts.divisions)(r.markets??={})[d.id]={sales:m.sales,risk:m.risk};
   const f=invoice(sales,x.tier,1,false,Scale48.shopPrice(b,d));
   for(const k of ['volume','transactions','network','gross'])r[k]+=f[k];
   r.fees+=f.fee;
   r.chargebacks+=round(sales*(x.fraud==='secure'?.00045:.0014)*(1+m.risk/100));
 }
}
function graduate(g,d,ctx){
 const s=d.small,i=+d.id.slice(1),id=s.lead;
 const merchant=Object.entries(s.merchants).filter(([,n])=>n).sort((a,z)=>z[1]-a[1]||a[0].localeCompare(z[0]))[0]?.[0];
 if(!id||!merchant||s.count<8||s.reserve<85000)return;
 const n=8,cash=s.reserve+round((s.balances[id]-s.reserve)/s.accounts[id]);
 const owner=g.banks.find(b=>b.id===id).private.bidReport;
 const name=brands[(i+3*s.graduated)%brands.length]+' '+identity[i%6]+' · '+Nation.towns(g)[d.city]+(s.graduated?' '+(s.graduated+1):'');
 const c={id:'c'+g.companies.length,name,district:d.id,sector:sectors[i%6],employees:n,baseJobs:n,
   cash,risk:24,age:0,status:'Trading',localOrigin:g.month,localPricing:true,supplier:g.companies.find(t=>t.district===d.id).id,
   deposit:id,payroll:null,merchant,treasury:null,due:g.month+1,terms:{merchant:Payments44.tier(g.banks.find(b=>b.id===merchant))},
   misses:{deposit:0,payroll:0,merchant:0,treasury:0},askAgain:g.month+4,request:0,
   revenue:n*8400,bonus:0,project:0,shortage:0};
 if(g.world)c.growth={states:[Nation.local(g.opts)[d.city].state],stage:'Local'};
 if(g.opts.groups)Groups44.register(c);
 g.companies.push(c);
 s.accounts[id]--;s.balances[id]-=cash;s.merchants[merchant]--;s.count--;s.jobs-=n;
 s.graduated++;s.reserve=0;delete s.lead;
 // The closing account balances transfer now. This month's processing
 // statement still includes the shop's sales before the transfer.
 owner.accounts--;owner.deposits-=cash;
 // The district has already traded. Start this firm's separate invoicing next month.
 ctx.log(name+' grew to eight jobs in '+d.name+'. Find it in Companies. Its accounts transfer and contracts open next month.',null,'jobs');
}
function tradeMonth(g,banks,orders,ctx,opening){
 for(const d of g.districts){
   const s=d.small,season=(g.month*13+(+d.id.slice(1))*11+g.seed)%19;
   const target=round(s.base*d.population/max(1,d.migration?.base||d.population)*(1+.06*(d.landmark?.tier||0)));
   s.openings=Number(s.count<target*1.24&&season<(g.world?5-3*World49.slump(g.world):g.phase==='Downturn'?2:5)+min(3,s.funded));
   s.closures=Number(s.count>target*.7&&season>=19-(g.world?3+5*World49.slump(g.world):g.phase==='Downturn'?8:3)-min(4,floor(d.stress/15)));
   s.count+=s.openings-s.closures;
   // Reserve surviving clients across the whole bank before taking on any
   // new ones. A staffing cut slows intake without cancelling existing accounts.
   retain(g,d,banks);
 }
 for(const d of g.districts){
   const s=d.small,m=opening[d.id];
   service(g,d,banks,orders,m);
   s.jobs=s.count*2+min(6,floor(s.reserve/14000));
   d.jobs+=s.jobs;
   s.sales=m.sales*s.count;s.need=m.amount;
 }
 for(const b of banks){
   const r=b.private.bidReport;
   b.income.fees+=r.fees+r.accountFees;
   b.income.overhead+=r.chargebacks;
 }
}
function finish(g,banks,ctx){
 for(const d of g.districts)graduate(g,d,ctx);
 for(const b of banks){
   const r=b.private.bidReport;
   ctx.log('Bids · '+r.won+' won, '+r.lost+' lost, '+r.skipped+' skipped. Small business · '+r.borrowers+' loans and '+r.merchants+' merchants.',b.id,'manager');
 }
}
function portfolio(g,b,p={}){
 const x=Payments44.policy(b,p);
 let fees=0,overhead=0,merchants=0,merchantFees=0,volume=0;
 for(const d of g.districts){
   const m=market(g,d),s=d.small;
   const sales=round((s.merchants[b.id]||0)*m.sales*.62);
   merchants+=s.merchants[b.id]||0;
   volume+=sales;
   merchantFees+=invoice(sales,x.tier,1,false,Scale48.shopPrice(b,d,p)).fee;
   fees+=(s.accounts[b.id]||0)*12;
   overhead+=round(sales*(x.fraud==='secure'?.00045:.0014)*(1+m.risk/100));
 }
 return {fees:fees+merchantFees,overhead,merchants,merchantFees,volume};
}
// Divide a finite number of whole applications. Reserve the same processing
// and funding room used by other loans, then post after opening-book payments.
function allocate(g,banks,orders,room,used,budget,opening){
 const work={},bids=new Map(),funded={};
 for(const d of g.districts)bids.set(d.id,{d,...opening[d.id],bidders:[]});
 for(const b of banks){
   const p=orders[b.id],x=config(b),id=b.id;
   const open=g.loans.filter(l=>l.bank===id&&l.opened===g.month).length;
   const slots=max(0,Econ.loanSlots(b)-open-(used[id]||0));
   let spare=min(room[id],budget[id],slots*210000);
   const speed=x.mode==='careful'?.25:x.mode==='growth'?.85:.5;
   spare=min(spare,max(0,floor(slots*210000*(x.priority==='loans'?1:speed))));
   const selections=[];
   for(const m of bids.values()){
     if(!m.applications)continue;
     const direct=p.pitch===m.d.id,rate=poolRate(b,m);
     if(!direct&&(!x.small||paused(b,p)))continue;
     const why=credit(g,b,p,rate,m.risk,m.ticket,!direct)||Products.gate(g,b,'business',{});
     const label=(g.opts.cities>1?Nation.towns(g)[m.d.city]+' · ':'')+m.d.name+' · local credit';
     if(why){report(b,'skipped',label,why);continue}
     const score=(direct?16:0)+(Works.hasFrontOffice(b,m.d.id)?5:0)+(b.policy.focus===m.d.id?4:0)+
       b.rep/14+b.digital/25-rate*2+(x.mode==='growth'?1:0);
     const net=quote(m.ticket,rate,b.policy.depositRate,m.risk).net;
     const rank=(direct?1e5:0)+score+(x.priority==='profit'?net/14:x.priority==='loans'?m.ticket/2500:
         x.priority==='share'&&!(m.d.small.accounts[id])?12:0)-(x.mode==='careful'?m.risk*.6:0);
     selections.push({m,score,rank,net,label});
   }
   for(const item of selections.sort((a,z)=>z.rank-a.rank)){
     const {m,score,net,label}=item;
     const amount=min(m.applications,floor(spare/m.ticket));
     if(!amount||x.priority==='profit'&&net<=0){
       report(b,'skipped',label,amount?'No expected profit':!slots?'Processing full':'Commercial budget, pace or cash limit');continue;
     }
     spare-=amount*m.ticket;m.bidders.push({b,score,amount,label});
   }
   work[id]=0;funded[id]=[];
 }
 for(const m of bids.values()){
   const d=m.d;let left=m.applications;
   d.small.funded=0;
   for(const {b,amount,label} of m.bidders.sort((a,z)=>z.score-a.score||a.b.id.localeCompare(z.b.id))){
     const n=min(amount,left),value=n*m.ticket;
     report(b,n?'won':'lost',label,n?n+' funded · $'+value.toLocaleString('en-US'):'Another bank won the pool');
     if(!n)continue;
     left-=n;d.small.funded+=n;
     const r=b.private.bidReport;
     r.smallLoans+=value;r.borrowers+=n;
     room[b.id]-=value;work[b.id]+=value;
     funded[b.id].push({district:d.id,value,rate:poolRate(b,m),months:m.months});
   }
 }
 // Pool underwriting in dollar units. Do not round every shop up to a full slot.
 return {work,funded};
}
function post(g,banks,allocation){
 for(const b of banks)for(const item of allocation.funded[b.id]){
   const d=g.districts.find(x=>x.id===item.district);
   Products.add(b.private.book[d.id],{business:{principal:item.value,rate:item.rate,late:0,
      cohorts:[[item.value,item.rate,item.months,b.policy.growth]]}});
   d.loans[b.id]+=item.value;
 }
}
root.Street={wider,pricings,offerRate,ceilingFor,enabled,serviceTarget,credit,poolRate,init,trade,config,modes,goals,quote,loanRate,market,validate,prepare,paused,protect,
  shortlist,local,result,report,invoice,companyBill,transfer,tradeMonth,finish,portfolio,allocate,post,serviceValue};
})(globalThis);
