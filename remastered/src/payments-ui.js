/* Payments desk. Sales and costs are projections of the same book that
   settles on the host. Earnings never include merchant operating deposits. */
(function(root){
'use strict';
const {max,min,ceil,round}=Math;
const C=Commerce46,P=Payments44;
const {channels,prices,policies,packSize,packPrice,terminalUpkeep}=P;
const money=x=>UI.money(x),esc=x=>UI.esc(x),signed=x=>(x>0?'+':'')+money(x);
const line=(k,v,cls='')=>`<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
const note=(v,w=false)=>`<p class="dNote46${w?' caution46':''}">${v}</p>`;
const tone=v=>v<0?'neg45':v>0?'pos45':'';
const choices=(label,field,values,key)=>`<div class="pick46" role="group" aria-label="${label}"><span>${label}</span><div>${Object.entries(values).map(([id,v])=>
  `<button type="button" data-div46="commerce.${field}" data-value="${id}" aria-pressed="${id===key}">${v}</button>`).join('')}</div></div>`;
const allocation=(g,b,p)=>choices('Allocate upgrade slots','priority',C.allocations(g),C.config(b,p));
// A site being priced is local view state until the player orders a build.
let siteChoice;
const deskKey=(g,b)=>[g.id,g.month,b.id].join('|');
function preview(q){
 if(!q)return '';
 const months=q.months?q.months+' mo after opening':'No payback at this volume';
 const hardware=q.cost-q.upfront;
 return `<div id="return46" class="dStack46">
 <div class="between"><h4>${q.first?'First':'Additional'} center · current sales</h4><small>${q.staff} new assignment${q.staff===1?'':'s'}</small></div>
 ${line((q.paid?'Funded construction':'Construction')+(hardware?' + '+money(hardware)+' equipment':''),money(q.cost))}
 ${line('Extra merchant receipts / mo',signed(q.extra))}
 ${line('Device, hosting and loss changes',money(-q.expense))}
 ${line('Center rent / mo',money(-q.rent))}
 ${line('Gain before assigned salaries',signed(q.direct),tone(q.direct))}
 ${line('After allocating staff time',signed(q.net),tone(q.net))}
 ${line('Cash payback',months)}
 ${q.breakEven!=null?line('Upgrade sales / mo · break-even',money(q.breakEven))+
   '<small>Compared with '+money(q.volume)+' added sales. Assumes the same mix of customers, devices and subscriptions. Excludes assigned salaries.</small>':''}
 ${!q.staff?note('No additional bankers available to assign. Review Business and Operations before you build.',true):''}
 <small>${q.existing?'Fills '+q.existing+' existing places first. ':''}Assumes ${q.t.terminals} terminals${q.pack?' including one extra pack for this estimate':''}. Reassigned staff are already paid. New hires would extend payback. You still need to assign bankers when the center opens.</small>
 </div>`;
}
function blocker(s,sites,jobs,x){
 const n=s.contracts-s.missed,q=s.shops,needed=C.workload(s)-s.missed;
 if(s.missed)return [s.missed+' companies lack ordinary service coverage. Check Business staffing to collect fees.',true];
 if(s.national?.rows.length>s.national?.used)
   return ['An idle brand still costs its monthly guarantee. Check the online channel, available Business slots and Secure screening.',true];
 if(!n&&!q?.customers&&!s.national?.used)return ['Win merchant contracts first. Basic processing works without a center.'];
 if(x.channel==='basic')return ['Basic processing only. Turn on terminals or checkout to use a center.'];
 if(!sites.length)return [jobs.length?'Basic service continues during construction. Assign Business and Operations after opening.':'Basic service is active. A staffed center can upgrade merchants across all cities.'];
 if(!s.capacity)return ['Assign Business here to start upgrades. Each Business banker adds four slots.',true];
 if(x.fraud==='secure'&&s.screening<min(s.capacity,needed))return ['Secure leaves unchecked merchants on basic service. Assign Operations to screen eight more slots.',true];
 if(s.screened<s.enhanced||(q&&q.screened<q.active)||s.national?.screened<s.national?.used)return ['Some upgrades are unscreened. Add Operations to reduce chargebacks.',true];
 if(needed>s.capacity)return [(needed-s.capacity)+' more upgrade slots needed for all eligible clients. Fill free places before expanding.'];
 const waiting=(q?.eligible||0)-(q?.active||0);
 if(x.channel==='store'&&(s.enhanced<n||waiting)||waiting&&x.channel==='both'&&s.used+q.leased>=s.terminals)
   return ['Terminals are limiting upgrades. Compare the next pack with a checkout-only offer. Each store needs its own terminal.',true];
 if(waiting)return [waiting+' eligible shops remain on basic service. Check the margin floor, devices and fraud coverage.',true];
 return ['Upgrade capacity covers current demand. Devices move to active merchants automatically.'];
}
function sitesUI(g,b,p,book,jobs,places,placeName,closed){
 const location=!jobs.length&&siteChoice?.key===deskKey(g,b)?places.find(d=>d.id===siteChoice.value)?.id:null;
 const {statement:s,sites}=book,x=P.policy(b,p),q=C.investment(g,b,p,book,location);
 const [why,warn]=blocker(s,sites,jobs,x);
 const siteRows=sites.map(site=>{
   const c=C.expansion(b,p,site);
   const result=c&&!c.conflict?C.expansionReturn(g,b,p,site.id):null;
   const gain=result?`<small>${result.added?'With '+result.added+' extra assignment'+(result.added===1?'':'s'):'No extra staff available or needed'} · ${signed(result.direct)}/mo after rent${result.months?' · '+result.months+' mo payback':' · no payback yet'}. ${result.existing?'Assumes existing space is staffed first. ':''}${result.added?'After allocating staff time '+signed(result.net)+'/mo.':''}</small>`:'';
   const more=c?`<div class="expand46"><button data-act="refit45:expand" data-site="${esc(site.id)}" aria-pressed="${c.on}" ${c.conflict||closed?'disabled':''}>
    ${c.on?'Undo expansion':'Expand to '+c.capacity+' bankers'} · ${money(c.upfront)}</button>
    <small>+${money(c.monthly)}/mo${c.conflict?' · Change your existing office order first.':c.available?' · '+c.available+' places free before expansion.':' · Two additional places.'}</small>${gain}</div>`:'';
   return `<div class="pay44-site">
    <div><b>${placeName(site.district)}</b><small>${site.staff.length} / ${site.capacity} bankers · ${site.merchants} upgrade slots · ${site.screening} checks</small></div>
    <div class="chiprow"><button class="primary" data-act="autostaff" data-site="${esc(site.id)}">Auto-assign here</button>
    <button data-act="staff" data-site="${esc(site.id)}">Assign bankers</button></div>${more}</div>`;
 }).join('');
 const build=places.length?`<div class="pay44-build">
    <label>New site · ${b.instantBuild?1:2} mo<select data-pay44-location>${places.map(d=>`<option value="${esc(d.id)}" ${location===d.id?'selected':''}>${placeName(d.id)} · ${money(d.build)} + ${money(d.rent)}/mo</option>`).join('')}</select></label>
    <button class="${!sites.length?'primary':''}" data-pay44-build>${sites.length?'Build another center':'Build Payments Center'}</button></div>`:
    '<small>No available sites. Open Projects to convert an existing office.</small>';
 return `<section class="panel dData46 paymentCenters45">
   <div class="between"><h3>Payments Center</h3><button data-act="queue45" class="flat">Construction</button></div>
   ${note(why,warn)}${siteRows}
   ${jobs.map(j=>`<div class="hint">${placeName(j.district)} · ${j.wait||'Opening in '+(b.instantBuild?1:2-j.progress)+' mo'} · ${j.id?'Funded':money(j.paid)+' planned'}</div>`).join('')}
   ${!jobs.length?build:'<small>To queue more centers while building, use Construction.</small>'}
   ${q?preview(q):''}
   <small>3 banker places, 5 after expansion. One Business banker upgrades four slots. One Operations banker screens eight. ${s.shops?'One slot serves a company or up to 12 shops. ':''}All cities share capacity.</small>
 </section>`;
}
function packageUI(g,b,p,q,x,city){
 const t=q.cities[city],v=C.config(b,p,city);
 const disabled=x.channel==='basic'||v.mode==='basic'||(x.channel==='store'&&v.mode==='online')||(x.channel==='online'&&v.mode==='store');
 const usage=t.active?round(t.net/t.active):0,rules=C.terms;
 const issue=!t.customers?'Win small merchants through Auto-bidding.':disabled?'Basic service only. Enable the matching bank channel.':
    !t.eligible?'No shops qualify. Check the minimum margin or adjust your package.':
    t.active<t.eligible?(t.eligible-t.active)+' eligible shops still on basic. Check upgrade capacity and terminals.':
    'All eligible shops have upgraded.';
 return `<section id="shops46" class="panel dData46">
   <div class="between"><h3>Shop packages · ${esc(Nation.towns(g)[city])}</h3><button data-act="streetcity:${city}" class="flat">Main Street</button></div>
   ${g.opts.cities>1?'<div class="chiprow">'+g.development.rounds.map(r=>`<button data-act="shopcity:${r.city}" class="${city===r.city?'primary':''}" aria-pressed="${city===r.city}">${esc(Nation.towns(g)[r.city])}</button>`).join('')+'</div>':''}
   ${choices('Offer in this city','mode.'+city,C.setups,v.mode)}
   <label class="minFee46">Minimum monthly gain per shop ($)<input type="number" data-num46="commerce.margin.${city}" min="0" max="250" step="1" inputmode="numeric" value="${v.margin}"></label>
   <small>Checkout ${money(rules.gateway)}/mo with ${money(rules.hosting)} hosting. Terminal lease ${money(rules.lease)}/mo with ${money(rules.upkeep)} upkeep. Only active services are billed.</small>
   ${line('Customers · eligible · upgraded',t.customers+' · '+t.eligible+' · '+t.active)}
   ${line('Online checkouts · leased terminals',t.web+' · '+t.leased)}
   ${line('Added margin after direct costs',signed(t.net),tone(t.net))}
   ${line('Per active shop',t.active?money(usage):'—')}
   ${note(issue)}<small>Eligible shops meet your margin floor and want the package. With Both, shops can take checkout alone if terminals run out.</small>
 </section>`;
}
function statement(g,b,s,last,shops,p){
 const actual=b.private.bidReport||{volume:0,fees:0,chargebacks:0};
 const small=t=>t===s?shops:actual;
 const shopFees=t=>t===s?shops.merchantFees:actual.fees;
 const shopCost=t=>t===s?shops.overhead:actual.chargebacks;
 const columns=[['In-store sales',t=>t.store],['Online sales',t=>t.web],['Basic fees',t=>t.base],['Upgrade fees',t=>t.fees-t.base],
   ['Chargebacks',t=>-t.chargebacks],['Terminal upkeep',t=>-t.equipment],['Center overhead',t=>-t.centerCost],
   ['Assigned staff time',t=>-t.payroll],['Equipment bought',t=>-t.purchases],['Net contribution',t=>t.net]];
 if(s.shops){
   columns.length=0;
   columns.push(['Sales processed',t=>C.combine(t).volume],['Collected from merchants',t=>C.combine(t).gross],
    ['Network cost',t=>-C.combine(t).network],['Bank receipts',t=>C.combine(t).fees],
    ['Companies',t=>t.fees],['Basic shop fees',t=>t.shops.baseFees],['Shop upgrade fees',t=>t.shops.extra],
    ['Checkout subscriptions',t=>t.shops.gateway],['Terminal leases',t=>t.shops.rent],['Chargebacks',t=>-C.combine(t).chargebacks],
    ['Devices and hosting',t=>-C.combine(t).equipment],['Center overhead',t=>-t.centerCost],['Assigned staff time',t=>-t.payroll],
    ['Equipment bought',t=>-t.purchases],['Combined net',t=>C.combine(t).net]);
   if(s.national){
     columns.splice(9,0,['National checkout',t=>t.national?.fees||0]);
     columns.splice(11,0,['Brand guarantees',t=>-(t.national?.rent||0)]);
   }
 }else if(shops){
   columns.splice(2,0,['Named card sales',t=>t.volume],['Merchant payments',t=>t.gross],['Network cost',t=>-t.network]);
   columns.pop();
   columns.push(['Named net',t=>t.net],['Small firm sales',t=>small(t).volume],['Small firm fees',shopFees],
     ['Small chargebacks',t=>-shopCost(t)],['Combined net',t=>t.net+shopFees(t)-shopCost(t)]);
 }
 const report=`<div class="pay44-report"><div><small>Processing</small><small>${last?'M'+last.month+' actual':'Last close'}</small><small>M${g.month} estimate</small></div>
    ${columns.map(([label,value],i)=>`<div class="${s.shops&&i>=4&&i<=(s.national?9:8)?'breakdown46':''}"><span>${label}</span><span>${last?money(value(last)):'—'}</span><span>${money(value(s))}</span></div>`).join('')}</div>`;
 const clearing=last?.shops?`<section class="panel dData46"><h3>Last close · M${last.month}</h3>
   ${line('Processed with our cards',money(last.ownVolume))}
   ${line('Other local banks’ cards',money(last.matched-last.ownVolume))}
   ${line('Other cards',money(last.outsideVolume))}
   ${line('Local issuer interchange',money(last.issuerPaid))}
   ${line('Network and outside issuers',money(last.otherNetwork))}
   <small>Local interchange is part of the network bill. The issuing bank receives it once through its card statement.</small>
   <div><button data-act="jump45:interchange">Card income</button></div></section>`:'';
 return `<div data-topic45="Processing statement" class="dGrid46" id="pay44-fees">
  <section class="panel dData46"><h3>Processing statement</h3>${report}
    <small>Current sales and your quoted terms. Assigned salaries (25%) and rent already appear in bank expenses. Construction is separate.</small>
    ${s.shops?'<small>Indented lines break down bank receipts. Subscription and lease charges apply only to active shops.</small>':''}
  </section>
  <div class="dStack46">${g.opts.nation?UI.National.merchant(g,b,s.national):""}${clearing}
  <section class="panel dData46"><h3>How pricing works</h3><p>${shops?'The standard bank share is 0.45% + 5¢ per payment. Upgraded sales earn 0.90% + 5¢.':'Standard fees are 0.22% of revenue plus 1.3% of enhanced sales before bonuses.'} Competitive cuts your share 20% to attract clients. Premium raises it 25%.</p></section></div>
 </div>`;
}
function render(g,b,p={},city=0,closed=false){
 if(!g.opts.boomtowns)return '';
 const book=P.book(g,b,p),{rows,statement:s,ending}=book,x=P.policy(b,p),last=b.private.payments?.last;
 const street=Street.enabled(g),shops=street?Street.portfolio(g,b,p):null,q=s.shops;
 const totals=q?C.combine(s):null;
 const sales=totals?totals.volume:shops?s.volume+shops.volume:s.store+s.web;
 const net=totals?totals.net:shops?s.net+shops.merchantFees-shops.overhead:s.net;
 const counts=shops?(s.contracts-s.missed)+' companies · '+shops.merchants+' shops':s.contracts+' contracts · All cities';
 const placeName=id=>{const d=g.districts.find(x=>x.id===id);return esc((g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name)};
 const firms=new Map(g.companies.map(c=>[c.id,c]));
 const jobs=Works.schedule(b,p).list.filter(j=>j.type==='payments'),places=P.locations(g,b,p);
 const options=(values,value)=>Object.entries(values).map(([k,v])=>
   `<option value="${k}"${k===String(value)?' selected':''}>${v}</option>`).join('');
 const select=(k,label,values)=>`<label>${label}<select data-pay44="${k}">${options(values,x[k])}</select></label>`;
 const packs=p.payments?.packs||0;
 const devices=book.sites.length?C.packReturn(g,b,p,book):null;
 const buildTime=b.instantBuild?1:Works.projects.payments.time;
 const starts=jobs.filter(j=>!j.wait).map(j=>g.month+(b.instantBuild?1:buildTime-j.progress));
 const when=starts.length?'Earliest use M'+min(...starts)+' if work stays on schedule.':
   jobs.length?'Construction is on hold.':places.length?'Order a center this month for use from M'+(g.month+buildTime)+' at the earliest.':'No available site. Check conversions in Projects.';
 const idle=!book.sites.length?'Terminals need a staffed Payments Center. '+when:
   !['store','both'].includes(x.channel)?'Enable in-store processing to use devices.':
   !s.capacity?'Assign a Business banker to the center before using terminals.':
   x.fraud==='secure'&&!s.screening?'Secure needs an Operations banker at the center.':'';
 const metric=(label,value,sub)=>`<div><small>${label}</small><b>${value}</b><small>${sub}</small></div>`;
 const used=s.used+(q?.leased||0);
 const billing=`<section class="panel dData46">
   <div class="between"><h3>Pricing and equipment</h3><button data-act="jump45:fees" class="flat">Statement</button></div>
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
   ${idle?'<p class="dNote46'+(packs?' caution46':'')+'" id="terminalTiming46">'+(packs?'Idle purchase · '+money(P.cost(b,p))+' due this month. ':'')+idle+'</p>':''}
   ${devices?line((packs?'Planned terminals':'One more pack')+' · gain / mo',signed(devices.direct)+(devices.months?' · '+devices.months+' mo payback':' · no payback yet'),tone(devices.direct)):''}
   <small>Secure screens every upgrade. Growth allows unscreened sales with higher chargebacks. Checkout needs no terminal. Active devices cost ${money(terminalUpkeep)}/mo each.</small>
   ${q?'<div id="priority46">'+allocation(g,b,p)+'</div>':''}
   ${q?'<small>Share capacity reserves up to half for shops first. '+(g.opts.nation?'Brands first reserves one slot per active national checkout contract, then shares the rest locally.':'Unused slots go to the other group.')+'</small>':''}
   ${ending?note(ending+' contracts ending this month. Estimates exclude them.',true):''}
 </section>`;
 const guide=`<section class="panel dData46"><h3>Local Cashback and card activity</h3>
   ${line('Cashback partners',b.private.localRewards||0)}
   ${line('Your cardholders spent locally',money(last?.localSpend||0))}
   ${line('Local cards at your merchants',money(last?.matched||0))}
   <small>Last close. ${q?'Basic and upgraded merchants trade with customers of any bank.':'Cashback cards and enhanced merchants match in cities you serve.'}</small>
   <div class="chiprow"><button data-act="jump45:interchange">Card income</button>${q?'<button data-act="pane:affiliates">Affiliate cards</button>':''}</div>
 </section>`;
 return `<section id="pay44" class="division46">
   <div class="dHead46"><div><h2>Merchant services</h2><small>${counts} · ${prices[x.tier]} pricing</small></div>
    <div class="chiprow"><button class="primary" data-act="pane:merchantBids">Find merchants</button>${g.opts.nation?'<button data-act="atlas:deals">National brands</button>':''}${q?'<button data-act="jump45:shops">Shop packages</button>':''}</div></div>
   <div class="pay44-metrics">
     ${metric('Upgrade slots',s.enhanced+(q?.slots||0)+(s.national?.used||0)+' / '+s.capacity,q?s.enhanced+' firms · '+q.active+' shops'+(s.national?.rows.length?' · '+s.national.used+' brands':''):'Business capacity')}
     ${metric('Screened slots',s.screened+(q?.checks||0)+(s.national?.screened||0)+' / '+s.screening,'Operations')}
     ${metric('Terminals in use',used+' / '+s.terminals,(s.terminals-used)+' idle'+(q?' · '+q.leased+' leased':''))}
     ${metric(shops?'Est. combined net':'Est. net',money(net),money(sales)+' processed')}
   </div>
   <div data-topic45="Pricing & staff" class="merchantDesk45">
    <div class="dStack46">${sitesUI(g,b,p,book,jobs,places,placeName,closed)}${q?packageUI(g,b,p,q,x,city):''}</div>
    <div class="dStack46">${billing}${guide}${street?StreetUI.processor(b,p):''}</div>
   </div>
   ${statement(g,b,s,last,shops,p)}
   <section class="panel dData46" data-topic45="Merchant coverage" id="pay44-list">
    <h3>Companies · ${s.contracts-s.enhanced-s.missed} basic · ${s.enhanced} upgraded</h3>
    ${q?'<small>'+q.eligible+' eligible shops · '+q.active+' upgraded · '+money(q.net)+' incremental margin. Adjust shop offers in Pricing &amp; staff.</small>':''}
    <div class="pay44-list">${rows.map(r=>{
      const c=firms.get(r.id),channel=r.suspended?'Missed service':r.terminal?(r.checkout?'Both':'Terminal'):r.checkout?'Online':'Basic';
      return `<div class="pay44-site"><div><button class="inlinelink" data-act="merchant46:${esc(r.id)}">${esc(c.name)}</button>
       <small>${placeName(c.district)} · ${prices[r.price]} · review M${c.due}</small></div>
       <div><b>${channel}${r.volume?(r.screened?' · Screened':' · Unscreened'):''}</b>
       <small>${shops?money(r.processed)+' processed':money(r.volume)+' enhanced'} · ${money(r.paid)} fees</small></div>
       <button data-act="merchant46:${esc(r.id)}">Quote</button></div>`;
    }).join('')||'<small>Choose Find merchants to win your first contract.</small>'}</div>
   </section>
  </section>`;
}
function bind(g,b,p,change,readonly){
 if(!g.opts.boomtowns)return;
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
   if(value===(key==='packs'?0:P.policy(b)[key]))delete settings[key];
   else settings[key]=value;
   commit({payments:Object.keys(settings).length?settings:undefined});
 };
 const location=panel.querySelector('[data-pay44-location]');
 if(location)location.onchange=()=>{
   siteChoice={key:deskKey(g,b),value:location.value};
   const target=panel.querySelector('#return46');
   if(target)target.outerHTML=preview(C.investment(g,b,p,null,location.value));
 };
 const add=panel.querySelector('[data-pay44-build]');
 if(add)add.onclick=()=>commit(P.build(b,p,panel.querySelector('[data-pay44-location]').value));
}
// 4.8: centers, named companies and the joined statement for one merchant screen.
function parts(g,b,p,closed){
 const placeName=id=>{const d=g.districts.find(x=>x.id===id);return esc((g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name)};
 const book=P.book(g,b,p),s=book.statement,cap=Scale48.room48(g,b,p),firms=new Map(g.companies.map(c=>[c.id,c]));
 const jobs=Works.schedule(b,p).list.filter(j=>j.type==='payments'),places=P.locations(g,b,p);
 const sites=book.sites.map(site=>{
   const c=C.expansion(b,p,site),room=cap.sites.find(x=>x.id===site.id);
   const more=c?`<button data-act="refit45:expand" data-site="${esc(site.id)}" aria-pressed="${c.on}" ${c.conflict||closed?'disabled':''}>${c.on?'Undo expansion':'Expand'} · ${money(c.upfront)}</button>`:'';
   return `<div class="pay44-site"><div><b>${placeName(site.district)}</b><small>${site.staff.length} of ${site.capacity} bankers · runs ${room.runs.toLocaleString('en-US')} merchants</small></div>
    <div class="chiprow"><button class="primary" data-act="autostaff" data-site="${esc(site.id)}">Auto-assign</button><button data-act="staff" data-site="${esc(site.id)}">Assign bankers</button>${more}</div></div>`;
 }).join('');
 const waiting=jobs.map(j=>`<div class="hint">${placeName(j.district)} · ${j.wait||'Opening in '+(b.instantBuild?1:2-j.progress)+' months'} · ${j.id?'Funded':money(j.paid)+' planned'}</div>`).join('');
 const build=jobs.length?'':places.length?`<div class="pay44-build"><label>New center · ${b.instantBuild?1:2} months<select data-pay44-location>${places.map(d=>`<option value="${esc(d.id)}">${placeName(d.id)} · ${money(d.build)} + ${money(d.rent)}/mo</option>`).join('')}</select></label>
   <button class="${book.sites.length?'':'primary'}" data-pay44-build>${book.sites.length?'Build another center':'Build Payments Center'}</button></div>`:'<small>No free sites. Convert an existing office in Projects.</small>';
 const companies=book.rows.map(r=>{
   const c=firms.get(r.id);
   return `<div class="pay44-site"><div><button class="inlinelink" data-act="merchant46:${esc(r.id)}">${esc(c.name)}</button><small>${placeName(c.district)} · ${prices[r.price]} price · review M${c.due}</small></div>
    <div><b>${r.suspended?'Missed service':money(r.processed)+' processed'}</b><small>${money(r.paid)} fees</small></div><button data-act="merchant46:${esc(r.id)}">Quote</button></div>`;
 }).join('');
 return {book,s,total:C.combine(s),cap,sites,waiting,build,companies};
}
root.PaymentsUI={render,bind,allocation,parts};
})(globalThis);
