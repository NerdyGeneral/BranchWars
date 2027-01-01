/* Boomtowns · Merchant processing. The service auction still owns each
   contract and uses its one ordinary Business slot. This ledger upgrades
   a subset of those contracts using bank-wide capacity and equipment. */
(function(root){
'use strict';
const {min,max,round,floor,ceil}=Math;
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
const enabled=g=>g?.opts?.boomtowns===true;
const channels={basic:'Basic only',store:'In-store terminals',online:'Online checkout',both:'In-store + online'};
const prices={value:'Competitive',standard:'Standard',premium:'Premium'};
const policies={secure:'Secure',growth:'Growth'};
const defaults={channel:'both',tier:'standard',fraud:'secure'};
const packSize=4,packPrice=4000,terminalUpkeep=95;
const init=b=>b.private.payments??={...defaults,terminals:0};
const wide=b=>!!b.private?.scale;
// In 4.8 one set of merchant controls covers every city and the whole country.
const desk=(b,p)=>Scale48.config(b,p,'acquiring');
const tier=(b,p={})=>wide(b)?desk(b,p).price:p.payments?.tier??b.private?.payments?.tier??defaults.tier;
const cost=(b,p={})=>b.private?.payments&&!wide(b)?(p.payments?.packs||0)*packPrice:0;
function policy(b,p={}){
 if(wide(b)){
   const x=desk(b,p);
   // Equipment is leased, so the bank never runs out of terminals.
   return {channel:x.pos==='basic'?'online':'both',tier:x.price,fraud:x.disputes==='merchant'?'growth':'secure',terminals:1e9};
 }
 const old=b.private?.payments||{},q=p.payments||{};
 return {channel:q.channel??old.channel??defaults.channel,tier:tier(b,p),
   fraud:q.fraud??old.fraud??defaults.fraud,terminals:(old.terminals||0)+packSize*(q.packs||0)};
}
function validate(g,b,p={}){
 const q=p.payments;
 if(q===undefined)return '';
 if(!enabled(g))return 'Merchant upgrades require Boomtowns.';
 if(!q||typeof q!=='object'||Array.isArray(q))return 'Check merchant processing settings.';
 for(const [k,v] of Object.entries(q)){
   if(k==='packs'){
     if(!Number.isInteger(v)||v<0||v>12)return 'Buy up to 12 packs of four terminals at once.';
   }else{
     const names=k==='tier'?prices:k==='fraud'?policies:k==='channel'?channels:null;
     if(!names||typeof v!=='string'||!Object.hasOwn(names,v))return 'Check merchant processing settings.';
   }
 }
 return '';
}
function summary(g,b,p={}){
 if(!enabled(g)||!p.payments||wide(b))return [];
 const q=p.payments,items=[];
 if(q.channel||q.tier||q.fraud){
   const x=policy(b,p);
   items.push('Merchant processing · '+channels[x.channel]+' · '+prices[x.tier]+' · '+policies[x.fraud]);
 }
 if(q.packs)items.push('Buy '+q.packs*packSize+' terminals · $'+cost(b,p).toLocaleString('en-US'));
 return items;
}
function prepare(g,b,p={},ctx){
 if(!enabled(g))return;
 const x=init(b);
 for(const line of summary(g,b,p))ctx?.log?.(line,b.id,'project');
 Object.assign(x,policy(b,p),{purchases:cost(b,p)});
 if(wide(b))x.terminals=0;
}
function transfer(a,b){
 // Inventory follows an entire bank, never a single site or service award.
 const from=a.private?.payments,to=b.private?.payments;
 if(!from||!to)return;
 to.terminals+=from.terminals;
 from.terminals=0;
}
const contracts=(g,b)=>g.companies.filter(c=>c.merchant===b.id&&c.status!=='Closed');
function capacity(b,p={},g){
 if(wide(b)){
   const r=Scale48.room48(g,b,p),all=r.sites.length?r.total:0;
   return {sites:r.sites,merchants:all,screening:all,brands:sum(r.sites,s=>s.merchants)};
 }
 const sites=People.coverage(b,p).filter(s=>s.type==='payments');
 return {sites,merchants:sum(sites,s=>s.merchants),screening:sum(sites,s=>s.screening)};
}
// If staffing changes the available service slots, replay the opening
// reservation pass in Econ.auctions. Sales order only applies to upgrades.
function projectedMisses(g,b,p){
 if(!Object.keys(p).length)return null;
 const slots=plan=>max(0,Econ.serviceSlots(b,plan)-Products.serviceCost(g,b,plan));
 let remaining=slots(p);
 if(remaining===slots({}))return null;
 const missed=new Set();
 for(const c of g.companies)if(c.status!=='Closed'){
   for(const service of ['deposit','payroll','merchant','treasury'])if(c[service]===b.id){
     if(remaining>0)remaining--;
     else if(service==='merchant')missed.add(c.id);
   }
 }
 return missed;
}
// A terminal is a reusable asset. Prioritizing sales before assignment lets
// the same device follow a new contract after a loss, suspension or closure.
function book(g,b,p={},settling=false){
 const x=policy(b,p),cap=capacity(b,p,g),secure=x.fraud==='secure';
 const people=People.effects(b,p),strategy=Strategy.effects(b,p);
 const feesFactor=strategy.fees*(people.fees??1);
 const street=Street.enabled(g);
 const pool=g.opts.divisions?Commerce46.reserve(g,b,p,x,cap,settling):null;
 // Project changes only to contracts we already hold. Settlement uses the
 // actual winning terms recorded by the service auction.
 const bids=new Map((p.bids||[]).filter(q=>q.service==='merchant').map(q=>[q.company,q]));
 const renew=!street||p.hold||Street.config(b,p).renew;
 const uncovered=settling?null:projectedMisses(g,b,p);
 const merchants=contracts(g,b).sort((a,b)=>b.revenue-a.revenue||Number(a.id.slice(1))-Number(b.id.slice(1)));
 const rows=[],online=['online','both'].includes(x.channel),inStore=['store','both'].includes(x.channel);
 let enhanced=0,used=0,missed=0,baseDue=0,ending=0;
 for(const c of merchants){
   // Economy adds nominal fees on the opening contracts at current terms.
   // Back out that exact amount, including any non-renewals below.
   baseDue+=round(Econ.fees(c,'merchant')*feesFactor);
   const due=!settling&&c.due<=g.month,bid=bids.get(c.id),manual=bid&&!bid.leave;
   if(due&&!manual&&(bid?.leave||c.decline?.merchant===b.id||!renew)){ending++;continue}
   const price=(manual&&bid.price)||(due?x.tier:c.terms?.merchant)||'standard';
   const suspended=uncovered?uncovered.has(c.id):!!c.misses.merchant;
   if(suspended)missed++;
   const available=!suspended&&c.revenue>0&&enhanced<(pool?.named??cap.merchants)&&(!secure||enhanced<cap.screening);
   const terminal=available&&inStore&&used<(pool?.devices??x.terminals),checkout=available&&online;
   const active=terminal||checkout,screened=active&&enhanced<(pool?.screening??cap.screening);
   if(active)enhanced++;
   if(terminal)used++;
   // Both channels share one sales pool, one contract and one fraud check.
   const store=terminal?floor(c.revenue*(secure?.50:.56)):0;
   const web=checkout?floor(c.revenue*(secure?.32:.40)):0;
   const volume=store+web;
   const fraud=secure?.0005:screened?.0017:.006;
   const risk=min(100,max(0,c.risk||0))/100;
   const chargebacks=round((store+web*1.35)*fraud*(1+risk));
   if(street){
     const inv=Street.companyBill(c,price,feesFactor,volume,suspended);
     // A named company can have both basic and upgraded sales. Apply the
     // pooled basic fraud rate only to the remainder, never to both amounts.
     const basicLoss=round((inv.volume-volume)*(secure?.00045:.0014)*(1+risk));
     // The network bills the merchant first. Only the bank's receivable
     // enters overdue invoices. No issuer income is posted a second time.
     const network=min(max(c.cash,0),inv.network),paid=min(max(0,c.cash-network),inv.fee);
     rows.push({id:c.id,district:c.district,price,terminal,checkout,screened,suspended,store,web,
       volume,chargebacks:chargebacks+basicLoss,billed:inv.fee,paid,base:inv.base,extra:inv.fee-inv.base,matched:0,
       network,transactions:inv.transactions,processed:inv.volume});
     continue;
   }
   const base=suspended?0:round(Econ.fees(c,'merchant',price)*feesFactor);
   const extra=round(volume*.013*Econ.rates[price]*feesFactor);
   const billed=base+extra,paid=min(max(c.cash,0),billed);
   rows.push({id:c.id,district:c.district,price,terminal,checkout,screened,suspended,store,web,
     volume,chargebacks,billed,paid,base,extra,matched:0});
 }
 const charges=sum(rows,r=>r.chargebacks),equipment=used*terminalUpkeep;
 const purchases=settling?(b.private.payments.purchases??0):cost(b,p);
 const centerCost=round(sum(cap.sites,Works.monthly)*strategy.overhead*(people.overhead??1));
 // Payroll and building costs already post through Economy. Attribute the
 // 25% time commitment here for comparison without billing a second time.
 const payroll=round(sum(cap.sites,s=>sum(s.staff,People.salary))*.25*strategy.payroll);
 const fees=sum(rows,r=>r.paid),base=sum(rows,r=>min(r.paid,r.base));
 const net=fees-charges-equipment-purchases-centerCost-payroll;
 const statement={month:g.month,contracts:rows.length,missed,enhanced,used,terminals:x.terminals,
   capacity:cap.merchants,screening:cap.screening,screened:min(pool?.screening??cap.screening,enhanced),
   store:sum(rows,r=>r.store),web:sum(rows,r=>r.web),base,fees,chargebacks:charges,
   equipment,purchases,centerCost,payroll,net,matched:0,localSpend:0};
 if(street){
   statement.network=sum(rows,r=>r.network);statement.gross=fees+statement.network;
   statement.volume=sum(rows,r=>r.processed);statement.transactions=sum(rows,r=>r.transactions);
 }
 if(wide(b))statement.workload=Scale48.centerNeed(g,b,p);
 if(pool)statement.shops=pool.finish(enhanced,used,statement.screened);
 // Include a single national breakdown for display, capacity and clearing.
 // Nation posts the income and guarantee once, alongside the branch network.
 if(g.opts.nation)statement.national=Nation.checkout(g,b,p,statement);
 return {rows,statement,sites:cap.sites,baseDue,ending};
}
function forecast(g,b,p={}){
 if(!enabled(g))return {fees:0,overhead:0};
 const {statement:s,baseDue}=book(g,b,p);
 // Economy includes all basic merchant fees at face value. Replace only
 // that component, including current suspensions and available cash.
 const q=s.shops;
 return {fees:s.fees-baseDue+(q?q.extra+q.rent+q.gateway:0),overhead:s.chargebacks+s.equipment+(q?q.risk+q.expenses:0),
   ...(q?{contribution:Commerce46.combine(s).net}:{})};
}
// Split an integer total without creating money through repeated rounding.
function split(total,items,weight,assign){
 const denominator=sum(items,weight);
 if(!denominator||!total)return;
 let cumulative=0,prior=0;
 for(const item of items){
   cumulative+=weight(item);
   const next=floor(total*cumulative/denominator);
   if(next>prior)assign(item,next-prior);
   prior=next;
 }
}
// Match cleared Cashback purchases to enhanced merchants in the issuer's
// actual markets. Attribution creates no additional sales or fees.
function match(g,books){
 const cities=new Map(g.districts.map(d=>[d.city,{shops:[],issuers:[]}]));
 const where=new Map(g.districts.map(d=>[d.id,d.city]));
 const byId=(a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1));
 for(const {bank:b,rows,statement} of books.slice().sort((a,b)=>byId(a.bank,b.bank))){
   for(const row of rows)if(row.volume)cities.get(where.get(row.district)).shops.push({row,statement});
   b.private.localRewards=0;
   const product=b.products,card=product?.statement;
   if(!product?.cardOffers?.includes('cashback')||!card?.program||card.program==='off')continue;
   const cleared=card.lineup?card.lineup.cashback?.cleared:card.cleared;
   const markets=[...cities].map(([city,market])=>({market,customers:sum(g.districts,d=>d.city===city?d.households[b.id]||0:0)}));
   split(cleared,markets,m=>m.customers,({market},spend)=>market.issuers.push({bank:b,statement,spend}));
 }
 // Share a city's limited sales proportionally so the first bank to settle
 // cannot claim every merchant before its competitors get a chance.
 for(const {shops,issuers} of cities.values()){
   const room=x=>x.row.volume-x.row.matched;
   const limit=min(sum(shops,room),sum(issuers,x=>x.spend));
   split(limit,issuers,x=>x.spend,({bank,statement},spend)=>{
     statement.localSpend+=spend;
     // One row per merchant even when both channels are active.
     split(spend,shops,room,(x,amount)=>{
       x.row.matched+=amount;
       x.statement.matched+=amount;
       bank.private.localRewards++;
     });
   });
 }
}
function settle(g,banks,ctx){
 if(!enabled(g))return;
 const books=banks.filter(b=>b.active).map(bank=>({bank,...book(g,bank,{},true)}));
 if(g.opts.divisions)Affiliates46.clear(g,books);else match(g,books);
 const firms=new Map(g.companies.map(c=>[c.id,c]));
 for(const {bank:b,rows,statement:s} of books){
   for(const r of rows){
     const c=firms.get(r.id);
     c.cash-=r.paid+(r.network||0);
     if(g.opts.advanced&&r.paid<r.billed)
       (b.private.invoices??=[]).push({id:c.id,k:'merchant',month:g.month,amount:r.billed-r.paid});
   }
   b.income.fees+=s.fees;
   b.income.overhead+=s.chargebacks+s.equipment;
   if(s.shops){
     s.companies=rows.map(({id,processed,paid,network,chargebacks,terminal,checkout,matched})=>
       ({id,processed,paid,network,chargebacks,terminal,checkout,matched}));
     Commerce46.post(b,s);
   }
   b.private.payments.last=s;
   if(s.shops&&(s.enhanced||s.centerCost)){
     const v=Commerce46.combine(s);
     ctx?.log?.('Payments · '+s.enhanced+' companies and '+s.shops.active+' shops upgraded · $'+v.fees.toLocaleString('en-US')+
       ' after network fees · $'+v.chargebacks.toLocaleString('en-US')+' chargebacks.',b.id,'deal');
   }else if(s.enhanced||s.centerCost)ctx?.log?.('Payments · '+s.enhanced+' enhanced of '+s.contracts+
     ' merchants · $'+s.fees.toLocaleString('en-US')+' collected · $'+s.chargebacks.toLocaleString('en-US')+' in chargebacks.',b.id,'deal');
 }
}
function locations(g,b,p){
 const used=new Map(g.districts.map(d=>[d.id,0]));
 for(const s of Works.sites(b,p))used.set(s.district,used.get(s.district)+1);
 for(const j of Works.schedule(b,p).list)if(Works.isOffice(j.type))used.set(j.district,used.get(j.district)+1);
 return g.districts.filter(d=>used.get(d.id)<Works.limit&&NetworkOffice.market(g,d.id).available)
   .map(d=>({...d,build:Works.branchPrice(b,p,'payments',d.id),rent:Works.newRent(b,'payments',d.id)}))
   .sort((a,b)=>a.build-b.build||a.rent-b.rent);
}
function build(b,p,district){
 // Keep legacy p.branch separate. Works.draft adds it during scheduling.
 return {works:[...(p.works??Works.draft(b,{})),{type:'payments',district}]};
}
function ai(g,b,p={}){
 if(!enabled(g)||b.distress||b.controls.restrictions||p.aid||Econ.capital(b)<10)return p;
 const clients=contracts(g,b).filter(c=>!c.misses.merchant);
 const spare=b.cash-b.deposits*Econ.control(b,p).reserve/100-Econ.moneyCost(b,p);
 const cap=capacity(b,p,g);
 if(!cap.sites.length){
   if(g.month<3||spare<260000||clients.length<2||sum(clients,c=>c.revenue)<560000||
      Works.draft(b,p).length||!People.counts(b,p).service)return p;
   const place=locations(g,b,p)[0];
   if(!place)return p;
   const trial={...p,...build(b,p,place.id)};
   return Econ.validate(g,b,trial)?p:trial;
 }
 let trial=p;
 for(const s of cap.sites){
   const clientsNeeded=g.opts.divisions?Commerce46.workload(book(g,b,trial).statement):clients.length;
   const posts=People.autoPosts(b,trial,{site:s.id,merchants:clientsNeeded});
   if(posts.length)trial={...trial,people:{...trial.people,posts:[...(trial.people?.posts||[]),...posts]}};
 }
 const next=capacity(b,trial,g);
 if(!wide(b)&&next.merchants&&clients.length){
   const target=min(next.merchants,clients.length);
   const packs=spare>60000?max(0,ceil((target-policy(b,p).terminals)/packSize)):0;
   trial={...trial,payments:{...p.payments,channel:'both',packs,
     tier:b.style==='Premium'?'premium':b.style==='Community'?'value':'standard',
     fraud:next.screening>=target?'secure':'growth'}};
 }
 return trial===p||Econ.validate(g,b,trial)?p:trial;
}


// Keep the public rendering hooks for the portable build and tools that
// render a single statement directly in Node.
function ui(){
 if(!root.PaymentsUI&&typeof module==='object'&&module.exports)require('./payments-ui.js');
 return root.PaymentsUI;
}
function render(...args){return ui().render(...args)}
function bind(...args){return ui().bind(...args)}
root.Payments44={packSize,packPrice,terminalUpkeep,init,policy,channels,policies,prices,tier,cost,capacity,book,validate,summary,prepare,transfer,settle,forecast,ai,render,bind,locations,build};
})(globalThis);
