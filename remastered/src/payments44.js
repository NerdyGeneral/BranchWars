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
const tier=(b,p={})=>p.payments?.tier??b.private?.payments?.tier??defaults.tier;
const cost=(b,p={})=>b.private?.payments?(p.payments?.packs||0)*packPrice:0;
function policy(b,p={}){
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
 if(!enabled(g)||!p.payments)return [];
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
}
function transfer(a,b){
 // Inventory follows an entire bank, never a single site or service award.
 const from=a.private?.payments,to=b.private?.payments;
 if(!from||!to)return;
 to.terminals+=from.terminals;
 from.terminals=0;
}
const contracts=(g,b)=>g.companies.filter(c=>c.merchant===b.id&&c.status!=='Closed');
function capacity(b,p={}){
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
 const x=policy(b,p),cap=capacity(b,p),secure=x.fraud==='secure';
 const people=People.effects(b,p),strategy=Strategy.effects(b,p);
 const feesFactor=strategy.fees*(people.fees??1);
 const street=Street.enabled(g);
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
   const available=!suspended&&c.revenue>0&&enhanced<cap.merchants&&(!secure||enhanced<cap.screening);
   const terminal=available&&inStore&&used<x.terminals,checkout=available&&online;
   const active=terminal||checkout,screened=active&&enhanced<cap.screening;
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
   capacity:cap.merchants,screening:cap.screening,screened:min(cap.screening,enhanced),
   store:sum(rows,r=>r.store),web:sum(rows,r=>r.web),base,fees,chargebacks:charges,
   equipment,purchases,centerCost,payroll,net,matched:0,localSpend:0};
 if(street){
   statement.network=sum(rows,r=>r.network);statement.gross=fees+statement.network;
   statement.volume=sum(rows,r=>r.processed);statement.transactions=sum(rows,r=>r.transactions);
 }
 return {rows,statement,sites:cap.sites,baseDue,ending};
}
function forecast(g,b,p={}){
 if(!enabled(g))return {fees:0,overhead:0};
 const {statement:s,baseDue}=book(g,b,p);
 // Economy includes all basic merchant fees at face value. Replace only
 // that component, including current suspensions and available cash.
 return {fees:s.fees-baseDue,overhead:s.chargebacks+s.equipment};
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
 match(g,books);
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
   b.private.payments.last=s;
   if(s.enhanced||s.centerCost)ctx?.log?.('Payments · '+s.enhanced+' enhanced of '+s.contracts+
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
 const cap=capacity(b,p);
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
   const posts=People.autoPosts(b,trial,{site:s.id,merchants:clients.length});
   if(posts.length)trial={...trial,people:{...trial.people,posts:[...(trial.people?.posts||[]),...posts]}};
 }
 const next=capacity(b,trial);
 if(next.merchants&&clients.length){
   const target=min(next.merchants,clients.length);
   const packs=spare>60000?max(0,ceil((target-policy(b,p).terminals)/packSize)):0;
   trial={...trial,payments:{...p.payments,channel:'both',packs,
     tier:b.style==='Premium'?'premium':b.style==='Community'?'value':'standard',
     fraud:next.screening>=target?'secure':'growth'}};
 }
 return trial===p||Econ.validate(g,b,trial)?p:trial;
}


function render(g,b,p={}){
 if(!enabled(g))return '';
 const {esc,money}=UI;
 const {rows,sites,statement:s,ending}=book(g,b,p),x=policy(b,p),last=b.private.payments?.last;
 const street=Street.enabled(g),shops=street?Street.portfolio(g,b,p):null;
 // Small businesses use ordinary processing. Their operating account fees
 // belong to the deposits business and do not improve processor margins.
 const sales=shops?s.volume+shops.volume:s.store+s.web;
 const net=shops?s.net+shops.merchantFees-shops.overhead:s.net;
 const counts=shops?(s.contracts-s.missed)+' named · '+shops.merchants+' small':s.contracts+' contracts · All cities';
 const district=id=>g.districts.find(d=>d.id===id);
 const name=d=>esc((g.opts.cities>1?BW.cities[d.city]+' · ':'')+d.name);
 const firms=new Map(g.companies.map(c=>[c.id,c]));
 const plans=Works.schedule(b,p).list.filter(j=>j.type==='payments');
 const places=locations(g,b,p);
 const options=(names,value)=>Object.entries(names).map(([k,v])=>
   `<option value="${k}"${k===String(value)?' selected':''}>${v}</option>`).join('');
 const select=(k,label,names,value=x[k])=>`<label>${label}<select data-pay44="${k}">${options(names,value)}</select></label>`;
 const packs=p.payments?.packs||0;
 const metric=(label,value,sub)=>`<div><small>${label}</small><b>${value}</b><small>${sub}</small></div>`;
 const guide=!s.contracts?'Bid for merchant contracts in Companies. Each uses one ordinary Business service slot.':
   x.channel==='basic'?'Basic processing stays available at every branch. Select a channel to upgrade your merchants.':
   !sites.length?'A staffed Payments Center upgrades contracts in every city. Basic processing continues while you build.':
   !s.capacity?'Assign a Business banker here to upgrade four merchants. Operations can screen eight.':
   x.fraud==='secure'&&s.screening<min(s.capacity,s.contracts-s.missed)?'Secure leaves unscreened merchants on basic processing. Assign Operations to cover more.':
   x.channel==='store'&&!s.terminals?'Buy terminals for in-store sales, or choose online checkout to start without equipment.':
   s.enhanced>s.screened?'Growth allows unscreened sales. Extra Operations cover reduces chargebacks.':
   s.contracts-s.missed>s.capacity?'Add another Business banker for four more merchants. Uncovered merchants stay on basic processing.':
   'Terminals follow your highest sales automatically. A merchant using both channels needs one terminal and one check.';
 const choose=places.length?`<div class="pay44-build">
    <label>New site · ${b.instantBuild?1:2} mo<select data-pay44-location>${places.map(d=>`<option value="${esc(d.id)}">${name(d)} · ${money(d.build)} + ${money(d.rent)}/mo</option>`).join('')}</select></label>
    <button class="primary" data-pay44-build>Build Payments Center</button></div>`:
    '<small>No available sites. Open Projects to convert an existing office.</small>';
 const siteRows=sites.map(site=>`<div class="pay44-site"><div><b>${name(district(site.district))}</b>
    <small>${site.staff.length} / ${site.capacity} bankers · ${site.merchants} merchants · ${site.screening} fraud checks</small></div>
    <div class="chiprow"><button class="primary" data-act="autostaff" data-site="${esc(site.id)}">Auto-assign here</button>
    <button data-act="staff" data-site="${esc(site.id)}">Assign bankers</button></div></div>`).join('');
 const columns=[['In-store sales',t=>t.store],['Online sales',t=>t.web],['Basic fees',t=>t.base],['Upgrade fees',t=>t.fees-t.base],
   ['Chargebacks',t=>-t.chargebacks],['Terminals in use',t=>-t.equipment],['Center overhead',t=>-t.centerCost],
   ['Staff time',t=>-t.payroll],['Equipment bought',t=>-t.purchases],['Net contribution',t=>t.net]];
 if(shops){
   const actual=b.private.bidReport||{volume:0,fees:0,chargebacks:0};
   const small=t=>t===s?shops:actual;
   const shopFees=t=>t===s?shops.merchantFees:actual.fees;
   const shopCost=t=>t===s?shops.overhead:actual.chargebacks;
   columns.splice(2,0,['Named card sales',t=>t.volume],['Merchant payments',t=>t.gross],['Network cost',t=>-t.network]);
   columns.pop();
   columns.push(['Named net',t=>t.net],['Small firm sales',t=>small(t).volume],['Small firm fees',shopFees],
     ['Small chargebacks',t=>-shopCost(t)],['Combined net',t=>t.net+shopFees(t)-shopCost(t)]);
 }
 const statement=`<div class="pay44-report"><div><small>Processing</small><small>${last?'Month '+last.month:'Last month'}</small><small>Estimate</small></div>
    ${columns.map(([label,value])=>`<div><span>${label}</span><span>${last?money(value(last)):'—'}</span><span>${money(value(s))}</span></div>`).join('')}</div>`;
 return `<section id="pay44" class="panel stack">
   <div class="between"><h3>Merchant services</h3><span class="pill">${counts}</span></div>
   <div class="pay44-metrics">
     ${metric('Upgraded',s.enhanced+' / '+s.capacity,'Business capacity')}
     ${metric('Screened',s.screened+' / '+s.screening,'Operations capacity')}
     ${metric('In use',s.used+' / '+s.terminals,'Terminals')}
     ${metric(shops?'Est. combined net':'Est. net',money(net),money(sales)+' processed')}
   </div>
   <div data-topic45="Pricing & staff" class="merchantDesk45">
    <div class="stack">
     <div class="pay44-controls">
       ${select('channel','Processing channel',channels)}
       ${select('tier',shops?'Pricing for renewals, bids & small firms':'Pricing for renewals & bids',prices)}
       ${select('fraud','Fraud policy',policies)}
       <label class="packs45">Terminal packs
         <input id="packCount45" type="number" min="0" max="12" step="1" value="${packs}" data-pay44="packs">
         <span>${packSize} for ${money(packPrice)} each pack</span>
         <output for="packCount45" class="packQuote45">${packs*packSize} terminals · ${money(packPrice*packs)} once</output>
       </label>
     </div>
     <small>Secure screens each upgrade. Growth accepts more sales with higher chargebacks. Online checkout needs no terminal. Each active terminal costs ${money(terminalUpkeep)}/mo.</small>
     <div class="stack paymentCenters45">
   <div class="between"><b>Payments Center</b><div class="chiprow"><button data-act="page:firms">Find merchants</button><button data-act="queue45">Construction</button></div></div>
   ${siteRows}
   ${plans.map(j=>`<div class="hint">${name(district(j.district))} · ${j.wait||'Opening in '+(b.instantBuild?1:2-j.progress)+' mo'} · ${j.id?'Funded':money(j.paid)+' planned'}</div>`).join('')}
   ${!plans.length&&!sites.length?choose:`<section class="art45" id="pay44-more"><h4>Add another center</h4>${choose}</section>`}
   <small>Three bankers per center, five when expanded. Each Business banker supports four merchants. Each Operations banker screens eight. Capacity is shared across all cities.</small>
   </div>
    </div>
    <div class="stack">
   <p class="pay44-guide">${guide}</p>
   ${ending?`<small>${ending} merchant contract${ending===1?'':'s'} set to end this month. The estimate excludes these fees.</small>`:''}
   ${shops?'<small>Center capacity and terminals serve named companies. Small firms use basic processing as a group. Pricing and fraud controls apply to both.</small>':''}
   ${s.missed?`<small class="warn">${s.missed} merchant contracts lack service coverage. Assign Business bankers to collect fees.</small>`:''}
     ${street?StreetUI.processor(b,p):''}
   <div class="pay44-rewards"><b>Local Cashback</b><span>${b.private.localRewards||0} partner merchants</span>
    <small>Cashback cards and enhanced merchants match automatically in cities you serve. Last month your cardholders spent ${money(last?.localSpend||0)} locally. Your merchants accepted ${money(last?.matched||0)} from all participating banks.</small></div>
    </div>
   </div>
   <section class="art45" data-topic45="Processing statement" id="pay44-fees"><h4>Processing statement · ${money(s.fees+(shops?.merchantFees||0))} estimated fees</h4>
     ${statement}
     <p class="small">The estimate uses current sales and applies your bids and renewal prices when contracts reopen. ${shops?'The first two rows show upgraded sales. Bank fees already exclude network costs. Your standard share is 0.45% + 5¢ per payment, rising to 0.90% + 5¢ on upgraded sales.':'Standard fees are 0.22% of revenue plus 1.3% of enhanced sales before bonuses.'} Competitive cuts your share 20% to attract clients. Premium raises it 25%.</p>
     <small>Net includes 25% of posted salaries and center overhead already in your bank budget. Construction costs are separate.</small>
   </section>
   <section class="art45" data-topic45="Merchant coverage" id="pay44-list"><h4>${shops?'Named companies':'Merchant coverage'} · ${s.contracts-s.enhanced-s.missed} basic · ${s.enhanced} upgraded</h4>
    <div class="pay44-list">${rows.map(r=>{
      const c=firms.get(r.id),channel=r.suspended?'Missed service':r.terminal?(r.checkout?'Both':'Terminal'):r.checkout?'Online':'Basic';
      return `<div class="pay44-site"><div><button class="inlinelink" data-act="company:${esc(r.id)}">${esc(c.name)}</button>
       <small>${name(district(c.district))} · ${prices[r.price]}</small></div>
       <div><b>${channel}${r.volume?(r.screened?' · Screened':' · Unscreened'):''}</b>
       <small>${shops?money(r.processed)+' processed':money(r.volume)+' enhanced'} · ${money(r.paid)} fees</small></div></div>`;
    }).join('')||'<small>Win your first contract in Companies.</small>'}</div>
   </section>

  </section>`;
}
function bind(g,b,p,change,readonly){
 if(!enabled(g))return;
 const panel=document.getElementById('pay44');
 if(!panel)return;
 if(readonly){
   for(const el of panel.querySelectorAll('select,input,[data-pay44-build]'))el.disabled=true;
   return;
 }
 const commit=patch=>{
   const error=Econ.validate(g,b,{...p,...patch});
   if(error){change({});UI.toast(error);return}
   change(patch);
 };
 const amount=panel.querySelector('#packCount45');
 if(amount?.tagName==='INPUT')amount.oninput=()=>{
   const n=amount.valueAsNumber;
   panel.querySelector('.packQuote45').textContent=Number.isInteger(n)&&n>=0&&n<=12?
     (n*packSize)+' terminals · '+UI.money(n*packPrice)+' once':'Choose 0 to 12 packs.';
 };
 for(const el of panel.querySelectorAll('[data-pay44]'))el.onchange=()=>{
   const key=el.dataset.pay44,settings={...p.payments},value=key==='packs'?Number(el.value):el.value;
   if(value===(key==='packs'?0:policy(b)[key]))delete settings[key];
   else settings[key]=value;
   commit({payments:Object.keys(settings).length?settings:undefined});
 };
 const add=panel.querySelector('[data-pay44-build]');
 if(add)add.onclick=()=>commit(build(b,p,panel.querySelector('[data-pay44-location]').value));
}
root.Payments44={init,policy,channels,policies,prices,tier,cost,capacity,book,validate,summary,prepare,transfer,settle,forecast,ai,render,bind};
})(globalThis);
