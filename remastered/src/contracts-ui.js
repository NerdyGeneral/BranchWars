/* Repeated quotes stay on the same service, company list and price sheet.
   A filter is view state. Only a bid, pass or mandate enters the plan. */
(function(root){
'use strict';
const {max,min,round}=Math;
const A=Affiliates46,P=Payments44;
const cash=n=>UI.money(n),esc=x=>UI.esc(x);
const signed=n=>(n>0?'+':'')+cash(n),tone=n=>n<0?'neg45':n>0?'pos45':'';
const kv=(name,v,cls='')=>`<div class="kv"><span>${name}</span><b class="${cls}">${v}</b></div>`;
const btn=(a,label,cls='',disabled=false)=>`<button type="button" data-act="${esc(a)}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
const alert=(msg,warn=false)=>`<p class="dNote46${warn?' caution46':''}">${msg}</p>`;
const where=(g,c)=>{
 const d=g.districts.find(d=>d.id===c.district);
 return (g.opts.cities>1?esc(Nation.towns(g)[d.city])+' · ':'')+esc(d.name);
};
const name=(g,id)=>esc(g.banks.find(b=>b.id===id)?.name||'No provider');
const merchantBid=(p,c)=>p.bids?.find(q=>q.company===c.id&&q.service==='merchant');
const priceNames={value:'Value',standard:'Standard',premium:'Premium'};
const sets={
 merchantBids:{all:'All firms',open:'Prospects',client:'Ours',due:'Renewing'},
 affiliates:{all:'Open brands',major:'Major',attention:'Decisions',signed:'Signed'}
};
function list(g,b,p,pane,filter){
 let entries=null;
 if(pane==='affiliates')entries=new Map(A.proposals(g,b,p).entries.map(x=>[x.company,x]));
 return g.companies.filter(c=>{
   if(c.status==='Closed')return false;
   if(!entries)return filter==='client'?c.merchant===b.id:filter==='due'?c.due<=g.month:filter==='open'?c.merchant!==b.id:true;
   const row=entries.get(c.id);
   if(filter==='signed')return !!c.brand;
   if(!row)return false;
   return filter==='major'?row.major:filter==='attention'?
     ['Major brand','Over signing limit','Your decision','Review risk','Passed','In plan'].includes(row.reason):true;
 });
}
// Re-run the actual capacity allocator under the condition that this bid
// wins. A contract can displace an upgrade but cannot create service slots.
function quote(g,b,p,c,tier){
 const bid={company:c.id,service:'merchant',price:tier};
 const next={...c,merchant:b.id,misses:{...c.misses,merchant:0},decline:{...c.decline,merchant:null}};
 const market={...g,companies:g.companies.map(x=>x.id===c.id?next:x)};
 const plan={...p,bids:[...(p.bids||[]).filter(z=>!(z.company===c.id&&z.service==='merchant')),bid]};
 const book=P.book(market,b,plan),r=book.rows.find(x=>x.id===c.id);
 const stat=book.statement;
 const base=Econ.fees(c,'merchant',tier),factor=Strategy.effects(b,p).fees*(People.effects(b,p).fees??1);
 const gear=r.terminal?P.terminalUpkeep:0;
 return {base,factor,r,stat,gear,net:r.paid-r.chargebacks-gear};
}
function merchant(g,b,p,c,locked){
 const v=merchantBid(p,c),own=c.merchant===b.id,pricing=Street.enabled(g);
 const price=v?.price||(own&&c.due>g.month?c.terms?.merchant:null)||P.tier(b,p);
 const all=Object.keys(priceNames).map(tier=>[tier,quote(g,b,p,c,tier)]);
 const pick=all.find(([t])=>t===price)[1],{r,base,factor,gear}=pick;
 // Price the entire book with and without this relationship. A scarce
 // device or upgrade can move away from a different company or shop.
 const without=own?{...g,companies:g.companies.map(x=>x.id===c.id?{...x,merchant:null}:x)}:g;
 const contribution=s=>s.shops?Commerce46.combine(s).net:s.net;
 const other=contribution(P.book(without,b,p).statement);
 const marginal=contribution(pick.stat)-other;
 const displaced=marginal-pick.net;
 const network=pricing?Street.companyBill(c,price,factor,r.volume,r.suspended).network:0;
 const seats=Econ.serviceSlots(b,p),busy=People.contracts(g,b,p),asked=People.pitches(g,b,p);
 const slots=seats-busy-asked,service=Econ.control(b,p).service;
 const current=own?'Your contract':name(g,c.merchant);
 const plan=v?v.leave?'Leaving at renewal':priceNames[price]+' in Review':own?'Current provider':'No direct bid';
 const approach=own?'Renew your quote':'Offer a price';
 const status=r.suspended?'Insufficient service coverage':r.terminal&&r.checkout?'Terminal and checkout':r.terminal?'Terminal':r.checkout?'Online checkout':'Basic';
 const explain=!service?'Assign a Business banker before bidding.':slots<0?busy>seats?'Existing commitments already exceed your capacity. Add Business staff before taking more clients.':'If every offer wins, add '+(-slots)+' more service slots.':
   !own&&!v&&slots===0?'No spare service slot. Add coverage or undo another bid before committing.':
   'Each new contract takes one service slot. Defending an existing account needs no extra slot.';
 const last=b.private.payments.last?.companies?.find(x=>x.id===c.id);
 return `<div class="quoteBody46">
 <section class="panel dData46">
 <div class="between"><h3>Merchant processing</h3><span class="flag46" role="status">${plan}</span></div>
 ${kv('Provider · review M'+c.due,current)}
 ${kv('Buyer priority',esc(Econ.priority(c)))}
 <div class="between"><h4>${approach}</h4><small>Choose a price to bid</small></div>
 <div id="merchantQuote46" class="priceButtons46">
 ${all.map(([tier,q])=>`<button data-act="quote46:${tier}" aria-pressed="${v&&!v.leave&&tier===price?'true':'false'}" ${locked||!service?'disabled':''}>
 <span>${priceNames[tier]}</span><b>${cash(q.r.billed)}</b><small>${cash(q.net)} net</small></button>`).join('')}
 </div>
 <div class="quoteActions46"><small>Monthly fee and net after chargebacks and device costs. A lower price helps win.</small>
 ${own&&!c.decline?.merchant&&!v?.leave?btn('quote46:leave','Leave at renewal','flat',locked):''}
 ${v?btn('quote46:undo',v.leave?'Undo exit':'Undo offer','',locked):''}</div>
 ${kv('Service slots · '+busy+' used + '+asked+' bids',slots<0?-slots+' short / '+seats:slots+' free / '+seats,slots<0?'neg45':'')}
 ${alert(explain,!service||slots<0||!own&&!v&&slots===0)}
 <div class="chiprow">${btn('pane:team','Business staff')+btn('pane:payments','Manage processing')+btn('service46:'+c.id,'Other services','flat')}</div>
 </section>
 <section class="panel dData46">
 <div class="between"><h3>${priceNames[price]} · if won</h3><small>${status}</small></div>
 ${pricing?kv('Sales processed',cash(r.processed))+kv('Merchant bill',cash(r.billed+network))+kv('Network portion',cash(-network)):kv('Enhanced sales',cash(r.volume))}
 ${kv('Your fee',cash(r.billed))+kv('Uncollected',cash(r.paid-r.billed))+kv('Chargebacks',cash(-r.chargebacks))+kv('Device cost',cash(-gear))}
 ${kv('From this client',signed(pick.net),tone(pick.net))}
 ${displaced?kv('Change at other merchants',signed(displaced),tone(displaced)):''}
 ${kv('Gain vs. losing this contract',signed(marginal),tone(marginal))}
 ${displaced?alert((g.opts.scale?'Merchants share your Payments Centers.':'Terminals and processing slots are shared.')+' This quote changes the service available to other clients.',marginal<0):''}
 <small>${cash(base)} base × ${factor.toFixed(2)} for bank strategy and staff = ${cash(round(base*factor))}. ${r.extra?cash(r.extra)+' in upgrade fees. ':''}Actual volume, cash and other wins can change the result.</small>
 ${last?kv('Collected last month',cash(last.paid)):''}
 ${g.opts.divisions?'<div>'+btn('brand46:'+c.id,'Card partnership','flat')+'</div>':''}
 </section></div>`;
}
function partnership(g,b,p,c,market,locked){
 const controls=A.offer(b,p),s=Products.options(b,p),row=market.entries.find(e=>e.company===c?.id);
 const report=b.private.brandReport,prior=b.products.statement?.affiliate;
 const live=A.live(g,b),r=Products.effects(g,b,p).cardStatement;
 const tiers=Object.entries(A.tiers),own=p.brandBids?.find(x=>x.company===c?.id);
 const expected=market.entries.filter(x=>x.auto),open=s.cards!=='off';
 const select=(key,label,choices)=>`<div role="group" class="pick46" aria-label="${label}"><span>${label}</span><div>${Object.entries(choices).map(([id,text])=>
   `<button data-div46="affiliates.${key}" data-value="${id}" aria-pressed="${controls[key]===id}">${text}</button>`).join('')}</div></div>`;
 const num=(key,label,max)=>`<label>${label}<input type="number" inputmode="numeric" min="0" max="${max}" value="${controls[key]}" data-num46="affiliates.${key}"></label>`;
 // A manual offer has first call on the traffic cap. Also show how the
 // manager valued this opportunity after earlier bids in their queue.
 const earlier=row?.auto?expected.slice(0,expected.indexOf(row)).map(x=>x.bid):[];
 const booked=[...(p.brandBids||[]).filter(x=>!x.pass),...earlier];
 const decision=(product,tier)=>`<button data-div46="partner.${product}" data-value="${tier}" aria-pressed="${own?.product===product&&own?.tier===tier}"
   aria-label="Offer ${Products.cardOffers[product].name} ${A.tiers[tier].name} to ${esc(c.name)}" ${!row?.local||locked?'disabled':''}>
   <span>${A.tiers[tier].name}</span><b>${cash(A.tiers[tier].guarantee)}</b>
   ${((v)=>`<small class="${tone(v)}">${signed(v)} est.</small>`)(A.quote(g,b,c,product,tier,r,booked).effect)}</button>`;
 let terms='';
 if(c&&row&&open){
   const product=row.bid?.product||(s.cardOffers.includes('cashback')?'cashback':s.cardOffers[0]);
   const tier=row.bid?.tier||controls.tier,d=A.tiers[tier],q=A.quote(g,b,c,product,tier,r,booked);
   const title=row.auto?'Manager offer':own?.pass?'Passed · example':own?'In Review':'Example';
   terms=`<div id="brandQuote46">
    <div class="between"><h3>${row.major?'Major brand':'Local brand'}</h3><b class="flag46">${row.reason==='Major brand'?'Your decision':esc(row.reason)}</b></div>
    <p>Choose a monthly guarantee to bid for six months from M${g.month+1}. Each offer shows its estimated monthly effect.</p>
    ${row.auto?alert('Manager’s bid · '+Products.cardOffers[product].name+' / '+d.name+' · '+signed(row.effect)+' per month after earlier bids. Choose a price to override.'):
       row.reason==='No expected gain'?alert('The manager passed at '+d.name+' after allowing for other bids. Your own offer takes priority over routine deals.'):
       row.reason==='Six deals booked'?alert('No places left. A direct bid can replace a manager bid.'):''}
    ${s.cardOffers.map(key=>`${g.opts.scale?'':`<h4>${Products.cardOffers[key].name}</h4>`}<div class="priceButtons46">${tiers.map(([t])=>decision(key,t)).join('')}</div>`).join('')}
   </div>
   <div class="chiprow"><button data-div46="partner.pass" ${own?.pass?'disabled':''}>Pass this month</button>
    ${own?'<button data-div46="partner.undo">Undo decision</button>':''}</div>
   <h4>${title} · ${Products.cardOffers[product].name} / ${d.name}</h4>
   <small>Up to ${d.traffic}% more spending · ${(d.bonus/100).toFixed(2)}% extra reward on matched sales. The brand covers up to ${d.sponsor}% of that reward.</small>
   ${kv('Extra cleared purchases',cash(q.extra))+kv('Extra '+(s.cards==='partner'?'referral fees':'interchange'),signed(q.fees))+
      kv('Standard rewards on extra spend',cash(-q.rewards))+kv('Brand funding',signed(q.sponsor))+kv('Extra rewards',cash(-q.bonus))+
      kv('Monthly guarantee',cash(-q.guarantee))+kv('Estimated change',signed(q.effect),tone(q.effect))}
   <small>At current accounts and funding. Local households and a 25% spending cap per product limit the lift. Other direct bids count first. A guarantee is due even with no matched sales.</small>`;
 }
 const rights=c?.brand;
 const next=rights?`<div>${kv('Exclusive issuer',name(g,rights.bank))}${kv(Products.cardOffers[rights.product].name+' · '+A.tiers[rights.tier].name,'M'+rights.start+'–'+rights.end)}</div>`:'';
 const review=report?.rows?.map(v=>kv(esc(v.name),v.won?'Won · '+A.tiers[v.tier].name:'Lost')).join('');
 const programs=live.map(x=>`<div class="brandRow46"><div>${btn('brand46:'+x.id,esc(x.name),'inlinelink')}<small>${Products.cardOffers[x.brand.product].name} · ${A.tiers[x.brand.tier].name} · through M${x.brand.end}</small></div><b>${cash(A.tiers[x.brand.tier].guarantee)} / mo</b></div>`).join('');
 return `<div class="quoteBody46">
  <section class="panel dData46">
  ${next}
  ${!c?alert('No brands match this list this month. You can still set manager limits.')+btn('filter46:all','Show open brands'):''}
  ${!open?alert('Choose an issuing or partner program to bid. Existing guarantees run through expiry.',true):''}
  ${row&&!row.local?alert('Win household customers in this city to bid.',true):''}
  ${terms}
  <div class="chiprow">${btn('jump45:cards',g.opts.scale?'Credit cards':'Card lineup')+(c?btn('merchant46:'+c.id,'Merchant quote'):'')}</div>
  ${programs?'<h3>Your live agreements</h3>'+programs:''}
  </section>
  <section class="panel dData46" id="affiliateManager46">
   <div class="between"><h3>Affiliate manager</h3><b class="flag46">${p.affiliates?'In Review':'Standing policy'}</b></div>
   ${select('mode','New deals',A.modes)}
   ${select('tier','Manager’s offer',Object.fromEntries(tiers.map(([k,v])=>[k,v.name+' '+cash(v.guarantee)])))}
   <div class="dFields46">${num('limit','Signing limit ($)',1000)}${num('budget','Monthly budget ($)',20000)}</div>
   ${kv('Signed for next month + your bids',cash(market.reserved))+kv('Manager bids · '+expected.length,cash(market.planned-market.reserved))+kv('Budget left',cash(market.free),tone(market.free))}
   <small>At most six agreements. A bid above the signing limit or a brand with 60+ jobs or $500,000+ revenue needs your decision. The budget covers all guarantees.</small>
   <small>Managers compare active cards and skip routine bids without an expected gain. Direct offers take priority.</small>
   ${p.hold?alert('Managers are paused for this month.'):''}
   ${expected.length?alert('Manager will bid on '+expected.map(x=>esc(g.companies.find(c=>c.id===x.company).name)).join(', ')+'.'):''}
   ${review?'<h4>Decisions · M'+report.month+'</h4>'+review:''}
   ${prior?.rows.length?'<h4>Last close · all partners</h4>'+kv('Matched spending',cash(prior.spend))+kv('Sponsor contributions',cash(prior.sponsor))+
     kv('Rewards and guarantees',cash(-prior.bonus-prior.guarantee))+kv('Estimated total lift',signed(prior.effect),tone(prior.effect))+
     '<small>Includes estimated purchase fees less rewards on extra spending. Already part of card results.</small>':''}
  </section></div>`;
}
function render(g,b,p,pane,company,filter,locked){
 const brand=pane==='affiliates',items=list(g,b,p,pane,filter),c=items.find(x=>x.id===company)||items[0];
 const index=items.indexOf(c);
 const label=brand?'brand':'merchant';
 const market=brand?A.proposals(g,b,p):null;
 const byId=new Map(market?.entries.map(x=>[x.company,x]));
 const filters=Object.entries(sets[pane]).map(([key,name])=>
   `<button data-act="filter46:${key}" aria-pressed="${filter===key}">${name}</button>`).join('');
 const row=x=>{
   const v=brand?p.brandBids?.find(q=>q.company===x.id):merchantBid(p,x);
   const status=v?(v.pass?'Pass':v.leave?'Leaving':'In plan'):brand?byId.get(x.id)?.reason||name(g,x.brand?.bank):
     x.merchant===b.id?'Ours':x.due<=g.month?'Due':'M'+x.due;
   return `<button data-act="select46:${x.id}" aria-pressed="${x===c}" class="listbtn"><span>${esc(x.name)}<small>${where(g,x)}</small></span><span class="${v?'flag46':''}">${status}</span></button>`;
 };
 const directory=`<aside class="panel marketIndex46" tabindex="-1"><div class="between"><h3>${g.opts.scale?'Companies near you':brand?'Card partners':'Merchants'}</h3><small>${items.length} shown</small></div>
 <div class="marketFilter46" role="group" aria-label="Filter ${label}s">${filters}</div>
 <div class="orderList46">${items.map(row).join('')||'<p>No matching '+label+'s this month.</p>'}</div></aside>`;
 const top=c?`<header class="quoteHead46">
 <div><h2 tabindex="-1">${esc(c.name)}</h2><small>${where(g,c)} · <span class="count46">${index+1} of ${items.length}</span></small></div>
 <div class="chiprow">${btn('choose46','Choose '+label,'choose46')+btn('select46:prev','Previous','',!index)+btn('select46:next','Next '+label,'',index+1>=items.length)}</div>
 </header>`:'';
 const wide=g.opts.scale?'<div class="scale48">'+UI.National.brands(g,b,p,brand?'card':'merchant')+'</div>':'';
 return wide+`<div class="quoteDesk46">
 <div class="quote46">${top}${brand?partnership(g,b,p,c,market,locked):c?merchant(g,b,p,c,locked):btn('filter46:all','Show all merchants')}</div>
 ${directory}</div>`;
}
root.ContractsUI={list,render,quote};
})(globalThis);
