/* Financial services, 4.6. One Main Street sales pool per district. A named
   merchant uses a full service place, twelve small shops share one. */
(function(root){
'use strict';
const {floor,ceil,min,max,round}=Math;
const enabled=g=>g?.opts?.divisions===true&&g.opts.mainStreet===true&&g.opts.boomtowns===true;
const setups={basic:'Basic',online:'Checkout',store:'Lease',both:'Both'};
const priorities={companies:'Companies first',balanced:'Share capacity',shops:'Shops first'};
const allocations=g=>g.opts?.nation?{...priorities,brands:'Brands first'}:priorities;
const defaults={mode:'online',margin:15};
const terms={gateway:59,hosting:9,lease:145,upkeep:95,size:12};
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const has=(x,k)=>typeof k==='string'&&Object.hasOwn(x,k);
const cash=n=>'$'+n.toLocaleString('en-US');
function init(g,b){
 if(!enabled(g)||!b.private)return;
 const ai=!g.players.some(p=>p.bank===b.id);
 const newDesk=!b.private.commerce;
 b.private.commerce??={priority:ai&&b.style==='Commercial'?'companies':'balanced',cities:{}};
 if(newDesk&&ai&&b.style==='Digital'){
   for(let i=0;i<g.opts.cities;i++)b.private.commerce.cities[i]={mode:'both',margin:20};
 }
 root.Affiliates46.init(b,ai);
}
function validate(g,b,p){
 if(p.commerce===undefined)return '';
 if(!enabled(g))return 'Shop packages require a new 4.6 or later campaign.';
 const x=p.commerce;
 const err='Choose a service priority, city package and minimum monthly margin of $0–$250 per shop.';
 if(!record(x)||Object.keys(x).some(k=>!['priority','cities'].includes(k)))return err;
 if('priority' in x&&!has(allocations(g),x.priority))return err;
 if('cities' in x){
   if(!record(x.cities))return err;
   for(const [city,v] of Object.entries(x.cities)){
     if(!/^[0-3]$/.test(city)||+city>=g.opts.cities||!record(v)||Object.keys(v).some(k=>k!=='mode'&&k!=='margin')||
        !has(setups,v.mode)||!Number.isInteger(v.margin)||v.margin<0||v.margin>250)return err;
   }
 }
 return '';
}
function config(b,p={},city){
 if(b.private.scale)return city===undefined?'brands':{mode:Payments44.policy(b,p).channel,margin:0};
 const old=b.private.commerce||{},q=p.commerce||{};
 return city===undefined?q.priority??old.priority??'balanced':{...defaults,...(q.cities?.[city]??old.cities?.[city])};
}
function prepare(g,b,p){
 if(!enabled(g))return;
 const x=b.private.commerce;
 if(!b.private.scale)x.priority=config(b,p);
 for(const [id,v] of Object.entries(p.commerce?.cities||{}))x.cities[id]={...v};
 root.Affiliates46.prepare(b,p);
}
// Quote incremental revenue on existing sales. Gateway, terminal and risk costs
// are per active customer. Upgrading a sale must not bill its basic fee again.
function quote(m,x,web,store,screened){
 const sales=m.sales*.62,part=(web?.44:0)+(store?.56:0),volume=sales*part;
 const extra=volume*.0045*Econ.rates[x.tier];
 const rate=x.fraud==='secure'?.00050:screened?.0017:.006;
 const basic=x.fraud==='secure'?.00045:.0014;
 const risk=(1+m.risk/100)*sales*((rate-basic)*part+(web?.44*rate*.35:0));
 const rent=store?terms.lease:0,subscription=web?terms.gateway:0;
 const cost=(store?terms.upkeep:0)+(web?terms.hosting:0);
 return {net:floor(extra+rent+subscription-cost-risk),risk,part};
}
function demand(g,b,p,x,settling){
 const rows=[];
 for(const d of g.districts){
   const clients=d.small.merchants[b.id]||0;
   const m=settling&&b.private.bidReport?.markets?.[d.id]||Street.market(g,d);
   const rule=config(b,p,d.city),sales=round(clients*m.sales*.62);
   const web=['both','online'].includes(x.channel)&&['both','online'].includes(rule.mode);
   const store=['both','store'].includes(x.channel)&&['both','store'].includes(rule.mode);
   const offer=quote(m,x,web,store,true);
   // Willingness to pay is bounded by the current customer count. Shops that
   // decline a package keep basic processing at their existing fee tier.
   const fit=(x.tier==='value'?.93:x.tier==='premium'?.62:.80)*(web&&store?.93:1);
   const eligible=(web||store)&&offer.net>=rule.margin?round(clients*fit):0;
   rows.push({id:d.id,bp:Scale48.shopPrice(b,d,p),city:d.city,clients,web,store,eligible,sales,margin:rule.margin,m,score:offer.net});
 }
 return rows.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
const empty=()=>({customers:0,eligible:0,active:0,screened:0,web:0,leased:0,volume:0,enhanced:0,extra:0,
  gateway:0,rent:0,expenses:0,risk:0,net:0,baseFees:0,baseLoss:0,network:0,transactions:0});
function assign(rows,x,slots,screen,terminals){
 const total=empty(),cities={},sales=[];
 let room=max(0,slots)*terms.size,checks=max(0,screen)*terms.size;
 const secure=x.fraud==='secure';
 for(const d of rows){
   const q=empty(),original=Street.invoice(d.sales,x.tier,1,false,d.bp);
   q.customers=d.clients;q.eligible=d.eligible;q.volume=d.sales;
   q.baseFees=original.fee;q.network=original.network;q.transactions=original.transactions;
   q.baseLoss=round(d.sales*(secure?.00045:.0014)*(1+d.m.risk/100));
   if(d.eligible&&room){
     // Margins and fraud costs can differ when the last device or check is
     // used. Allocate the better combined offer before falling back to web.
     for(const screened of [true,false]){
       if(!screened&&secure)break;
       for(const store of d.store?[true,false]:[false]){
         if(!store&&!d.web)continue;
         const n=min(d.eligible-q.active,room,screened?checks:Infinity,store?terminals:Infinity);
         if(n<=0)continue;
         const v=quote(d.m,x,d.web,store,screened);
         if(v.net<d.margin)continue;
         room-=n;q.active+=n;
         if(screened){checks-=n;q.screened+=n}
         if(store){terminals-=n;q.leased+=n}
         if(d.web)q.web+=n;
         q.risk+=v.risk*n;
       }
     }
     q.risk=round(q.risk);
     q.enhanced=min(d.sales,round(d.m.sales*.62*(q.web*.44+q.leased*.56)));
     q.extra=Street.invoice(d.sales,x.tier,1,q.enhanced,d.bp).fee-original.fee;
     q.gateway=q.web*terms.gateway;q.rent=q.leased*terms.lease;
     q.expenses=q.web*terms.hosting+q.leased*terms.upkeep;
     q.net=q.extra+q.gateway+q.rent-q.expenses-q.risk;
   }
   const city=cities[d.city]??=empty();
   for(const k of Object.keys(q)){city[k]+=q[k];total[k]+=q[k]}
   if(q.volume)sales.push({district:d.id,processed:q.volume,network:q.network,volume:q.enhanced,matched:0,small:true});
 }
 return {...total,cities,sales,slots:ceil(total.active/terms.size),checks:ceil(total.screened/terms.size)};
}
function reserve(g,b,p,x,cap,settling){
 const rows=demand(g,b,p,x,settling),order=config(b,p);
 // Reserve only for active national contracts that can actually be served.
 // Pending bids, expired deals and offline channels leave the local pool intact.
 const brandFirst=g.opts.nation&&order==='brands'&&['online','both'].includes(x.channel);
 const safe=x.fraud==='secure',total=safe?min(cap.merchants,cap.screening):cap.merchants;
 const reserved=brandFirst?min(total,Nation.contracts(g,b,'merchant').length):0;
 const places=total-reserved,screening=max(0,cap.screening-reserved);
 const limit=order==='companies'?0:order==='shops'?places:floor(places/2);
 const stock=order==='balanced'||order==='brands'?floor(x.terminals/2):x.terminals;
 const preferred=assign(rows,x,limit,screening,stock);
 return {rows,named:places-preferred.slots,screening:screening-preferred.checks,devices:x.terminals-preferred.leased,
   finish:(n,used,checked)=>assign(rows,x,cap.merchants-reserved-n,screening-checked,x.terminals-used)};
}
function post(b,s){
 const r=b.private.bidReport,q=s.shops;
 if(!r||!q)return;
 const income=q.extra+q.gateway+q.rent;
 r.fees+=income;r.gross+=income;r.chargebacks+=q.risk;r.shopCosts=q.expenses;
 b.income.fees+=income;b.income.overhead+=q.risk+q.expenses;
 // Repeated sales and demand inputs are only needed during this close.
 delete r.markets;delete q.sales;
}
function combine(s){
 const q=s.shops;
 const income=q.extra+q.gateway+q.rent;
 const total={volume:s.volume+q.volume,clients:s.contracts+q.customers,transactions:s.transactions+q.transactions,
   gross:s.gross+q.network+q.baseFees+income,network:s.network+q.network,fees:s.fees+q.baseFees+income,
   equipment:s.equipment+q.expenses,chargebacks:s.chargebacks+q.baseLoss+q.risk,
   direct:s.net+s.payroll+s.purchases+q.baseFees-q.baseLoss+q.net,net:s.net+q.baseFees-q.baseLoss+q.net};
 const n=s.national;
 if(n){
   for(const k of ['volume','transactions','gross','network','fees','net'])total[k]+=n[k];
   total.clients+=n.used;total.guarantees=n.rent;
   total.chargebacks+=n.losses;total.direct+=n.net;
 }
 return total;
}
function workload(s){
 if(s.workload!==undefined)return s.workload;
 return s.contracts+(s.national?.rows.length||0)+(s.shops?ceil(s.shops.eligible/terms.size):0);
}
// Compare recurring income on two copies of today's service book. Give
// existing empty seats first claim on staff when testing extra space.
function impact(s,t,cost){
 const a=s.shops?combine(s):s,z=t.shops?combine(t):t;
 const extra=z.fees-a.fees,rent=t.centerCost-s.centerCost;
 const expense=z.chargebacks+z.equipment-a.chargebacks-a.equipment;
 const direct=extra-rent-expense,net=direct-t.payroll+s.payroll;
 // Monthly upgrade sales required to cover the added operating costs.
 // Hold the active customers, fixed subscriptions and devices constant.
 // Only the variable processing revenue and losses scale with sales.
 const enhanced=v=>v.store+v.web+(v.shops?.enhanced||0)+(v.national?.volume||0);
 const subscriptions=v=>v.shops?v.shops.gateway+v.shops.rent:0;
 const volume=enhanced(t)-enhanced(s),fixedFees=subscriptions(t)-subscriptions(s);
 const variable=extra-fixedFees-(z.chargebacks-a.chargebacks);
 const fixed=rent+z.equipment-a.equipment-fixedFees;
 const breakEven=volume<=0||variable<=0?null:ceil(max(0,fixed)*volume/variable);
 return {s,t,cost,extra,rent,expense,net,direct,months:direct>0?ceil(cost/direct):null,volume,breakEven};
}
function staffed(g,b,p,site,merchants){
 const posts=People.autoPosts(b,p,{site,merchants});
 const people={...p.people,posts:[...(p.people?.posts||[]),...posts]};
 return {posts,statement:Payments44.book(g,b,{...p,people}).statement};
}
function investment(g,b,p={},opening,location){
 const before=opening||Payments44.book(g,b,p),first=!before.sites.length;
 const plan=BW.clone(p),bank=BW.clone(b);
 const building=Works.schedule(b,plan).list.find(j=>j.type==='payments');
 const d=location||building?.district||Payments44.locations(g,b,plan)[0]?.id;
 if(!d)return null;
 const id='quote46',upfront=building?.paid??Works.branchPrice(b,p,'payments',d);
 bank.sites[id]={district:d,age:0,level:1,condition:100};bank.facilities[id]='payments';
 const x=Payments44.policy(b,p),store=x.channel==='both'||x.channel==='store';
 const pack=store&&x.terminals<4?1:0;
 bank.private.payments.terminals+=pack*Payments44.packSize;
 const demand=workload(before.statement);
 let existing=0;
 for(const site of before.sites)if(site.room){
   const posts=People.autoPosts(b,plan,{site:site.id,merchants:demand});
   if(posts.length){
     existing+=posts.length;
     plan.people={...plan.people,posts:[...(plan.people?.posts||[]),...posts]};
   }
 }
 const s=existing?Payments44.book(g,b,plan).statement:before.statement;
 const {posts,statement:t}=staffed(g,bank,plan,id,demand);
 const cost=upfront+(pack+(first?p.payments?.packs||0:0))*Payments44.packPrice;
 return {...impact(s,t,cost),first,upfront,pack,existing,staff:posts.length,place:d,paid:!!building?.id};
}
function expansionReturn(g,b,p,id){
 const base={...p,refit:undefined},old=Works.site(b,id);
 if(!old||old.type!=='payments'||old.level!==1||People.capacityIssue(b,base))return null;
 const refit={site:id,district:old.district,action:'expand'};
 const clients=workload(Payments44.book(g,b,base).statement);
 const a=staffed(g,b,base,id,clients),z=staffed(g,b,{...base,refit},id,clients);
 return {...impact(a.statement,z.statement,Works.refitCost(b,id,'expand',p)),
   existing:a.posts.length,added:z.posts.length-a.posts.length};
}
function packReturn(g,b,p,book){
 const n=p.payments?.packs||0;
 const alt={...p,payments:{...p.payments,packs:n?0:1}};
 const other=Payments44.book(g,b,alt).statement;
 return {...impact(n?other:book.statement,n?book.statement:other,Payments44.packPrice*(n||1)),packs:n||1};
}
function expansion(b,p,site){
 const original=Works.site(b,site.id),on=Works.siteId(p.refit)===site.id&&p.refit?.action==='expand';
 if(!original||original.type!=='payments'||original.level>=2)return null;
 const full={...original,level:2},factor=Strategy.effects(b,p).overhead*People.effects(b,p).overhead;
 const monthly=round(Works.monthly(full)*factor)-round(Works.monthly(original)*factor);
 const conflict=!!(p.refit&&!on||p.branch);
 return {on,monthly,conflict,upfront:Works.refitCost(b,site.id,'expand',p),capacity:Works.bankerCapacity(full),
   available:max(0,Works.bankerCapacity(original)-site.staff.length)};
}
root.Commerce46={enabled,init,config,defaults,validate,prepare,priorities,allocations,setups,terms,reserve,post,combine,investment,workload,expansion,expansionReturn,packReturn};
})(globalThis);
