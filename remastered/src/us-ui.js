/* U.S. regulation and regional operating decisions. Only orders enter the
   draft. The state, region and map camera travel with the navigation history. */
globalThis.createUSUI=function(tools){
'use strict';
const {btn,icon,kv,money,short,toast,National}=tools;
const G=Government47,C=CashOps47,N=Nation;
const fmt=n=>n.toLocaleString('en-US');
const signed=n=>(n>0?'+':'')+money(n);
const count=(n,label,plural=label+'s')=>fmt(n)+' '+(n===1?label:plural);
const line=(title,value,extra='')=>`<span><small>${title}</small><b>${value}</b>${extra}</span>`;
const tone=n=>n>0?'gain47':n<0?'loss47':'';
const order=(code,label,active=false,description='',disabled=false)=>
 `<button type="button" data-order47="${code}" aria-pressed="${active}" ${description?'aria-label="'+description+'" title="'+description+'"':''} ${disabled?'disabled':''}>${label}</button>`;
const jump=(id,label)=>`<button type="button" data-usjump="${id}" aria-controls="${id}">${label} ↓</button>`;
const selectState=(v,home)=>`<select id="jurisdiction47" aria-label="Choose a state">
 ${[...N.states].sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<option value="${s.id}" ${s.id===v.state?'selected':''}>${s.name} · ${s.code}${s.code===home?' · Home':''}</option>`).join('')}</select>`;
const ruleLabels={
 assessment:'Deposits / year',interchange:'Interchange cap',cardrate:'Card rate ceiling',community:'Community lending',capital:'Expansion floor',
 supervision:'Branch / mo',disclosure:'Card / mo'
};
function decision(g,b,p,area,v){
 const fed=area==='US',name=G.name(area),z=G.bill(g,area);
 const law=G.rule(g,area),last=G.laws(g).last[area],filed=G.filed(g,b,area);
 const draft=p.lobbying?.find(t=>t.area===area),own=draft||filed;
 const odds=G.chance(z,draft,g,b),delta=G.change(g,b,z,p);
 const cap=Econ.capital(b);
 const homes=fed?'All 50 states':count(G.branchCount(g,b,area,p),'branch','branches')+' · '+count(G.accountCount(g,b,area),'card');
 const change=G.short(z.k,z.now)+' → '+G.short(z.k,z.next);
 const impact=delta===null?'Your capital '+cap.toFixed(2)+'%':z.k==='interchange'&&!b.products.statement?.lineup?'No history':(delta?signed(delta):'$0')+'/mo';
 const blocked=!!(b.controls.restrictions||p.aid||b.distress);
 const price=stance=>G.budgets(g).map(spend=>{
   const active=own?.stance===stance&&own.spend===spend;
   const next=G.chance(z,{stance,spend},g,b);
   const desc=name+' · '+stance+' for '+money(spend)+' · '+(filed?'already filed':next+'% passage chance');
   return order(['file',area,stance,spend].join(':'),(g.opts.scale?'$'+(spend>=1e6?spend/1e6+'m':spend/1000+'k'):'$'+spend/1000+'k'),active,desc,!!filed||blocked);
 }).join('');
 const receipt=own?(draft?'In Review':'Filed')+' · '+own.stance+' · '+money(own.spend)+(filed?' · vote M'+z.close:''):'';
 return `<section class="law47" id="law47-${area}" aria-label="${name} regulations">
 <div class="lawHeader47"><div class="area47">${fed?'<h3>'+icon('capitol')+' Federal</h3>':selectState(v,G.home(g))}</div>
 <small>${homes}</small></div>
 <div class="lawValues47">${Object.entries(law).map(([k,n])=>line(ruleLabels[k],G.short(k,n))).join('')}</div>
 <div class="bill47">
 <div class="split47"><h4>${G.headings[z.k]}</h4><strong>${change}</strong></div>
 <p>${G.descriptions[z.k]}</p>
 <div class="split47"><span>${delta===null?'Higher federal or state floor applies':z.k==='interchange'?'If passed · last month’s purchases':'If passed · current volume'}</span><b class="${tone(delta)}">${impact}</b></div>
 </div>
 <div class="vote47"><div class="split47"><b>Chance of passing</b><b>${draft?z.chance+'% → ':''}${odds}%</b></div>
 <div class="meter47"><i style="width:${odds}%"></i>${draft?'<em style="left:'+z.chance+'%"></em>':''}</div>
 <small>Filed so far · ${money(z.support)} in support · ${money(z.oppose)} against</small></div>
 <div class="file47${g.opts.scale?' wide48':''}" role="group" aria-label="${name} lobbying">
 <b>Support</b>${price('support')}<b>Oppose</b>${price('oppose')}</div>
 <div class="status47">${blocked&&!own?'Lobbying paused under supervision or distress.':receipt||'Choose a position and amount to add one filing.'}
 ${draft?order('undo:'+area,'Undo filing'):''}</div>
 ${last?`<small class="past47">M${last.close} · ${G.headings[last.k]} ${last.passed?'passed':'failed'} at ${last.chance}% odds. ${G.short(last.k,last.passed?last.next:last.now)} in force.</small>`:''}
 </section>`;
}
function government(g,b,p){
 const v=National.current(g,b),code=N.states[v.state].code,x=b.private.nation;
 const fees=G.tally(g,b,p),supervision=fees.branchFee+N.schedule(g,b,p).supervision;
 const limit=p.lobbyLimit??x.lobbyLimit,now=G.vote(g),last=x.last;
 const floor=G.floor(g,code),capital=Econ.capital(b);
 return `<div class="us47">
 <header class="usHeading47"><div><h2>Government &amp; lobbying</h2><small>Simulated rules · Vote M${now} · Changes take effect M${now+1}</small></div>
 <div class="usLinks47">${btn('atlas:rules',icon('globe')+' Rules map')+jump('law47-'+code,code+' rules')+jump('delegate47','Manager')}</div></header>
 <div class="usSummary47">
 ${line('Deposit insurance',money(fees.deposit))+line('Branch oversight',money(supervision))+line('Card disclosures',money(fees.disclosures))}
 ${line('Fees this month',money(fees.total+supervision-fees.branchFee))}
 ${line(code+' expansion floor','<span class="'+tone(capital-floor)+'">'+floor+'%</span> · you '+capital.toFixed(1)+'%')}
 </div>
 <div class="laws47">${decision(g,b,p,'US',v)}${decision(g,b,p,code,v)}</div>
 <div class="usStrip47" id="delegate47">
 <div><h4>Lobbying manager</h4><small>One extra filing on vote day if the expected 12-month benefit covers its cost and cash is protected.</small></div>
 <div class="limits47" aria-label="Lobbying manager limit" role="group">${[0,...G.budgets(g)].map(n=>order('limit:'+n,n?'$'+(n>=1e6?n/1e6+'m':n/1000+'k'):'Off',limit===n)).join('')}</div>
 </div>
 <p class="explain47">${g.opts.scale?'A filing counts once. Its strength depends on the money spent, the size of your bank and your relationship with that government. Small filings from a large bank do little. Filings also build the relationship. ':'Each filing costs $1k, $3k or $6k once, moving the chance by 6, 12 or 18 points within 5–95%. '}Other banks can change the odds. Forecasts hold current rules fixed. ${last?.government?'M'+(g.month-1)+' paid '+money(last.government.total+last.supervision)+' in fees and '+money(last.advocacy)+' on lobbying.':''}</p>
 </div>`;
}
const volume=(key,n)=>key==='cash'?short(n*1000):fmt(n);
const terminology={
 cash:['bank','Cash processing','A cash center counts and sorts local deposits.'],
 checks:['image','Check imaging','Imaging centers share spare capacity nationwide.'],
 vans:['van','Cash logistics','Armored cash pickup and delivery.']
};
const costPer=(k,n)=>k==='checks'?(n*100).toFixed(1).replace(/\.0$/,'')+'¢/check':k==='cash'?'$'+n.toFixed(2)+' per $1k':money(n)+'/stop';
function service(g,b,p,region,key,demand,now){
 const row=now.rows[region],z=row[key],n=z.teams,k=C.kinds[key];
 const [glyph,label,note]=terminology[key],id='ops47-'+key,owned=C.mix(b,{},region)[key];
 const edited=owned!==n;
 const quote=number=>C.quote(g,b,p,region,key,number,demand,now);
 const action=n<6?quote(n+1):null,restore=edited?quote(owned):null;
 const load=z.capacity?Math.round(z.used/z.capacity*100):0;
 const diff=restore?-restore.saving:action?.saving,setup=restore?-restore.extra:action?.extra;
 const payback=setup>0&&diff>0?Math.ceil(setup/diff):null;
 const metric=edited?'Your change':n?'Add one':'Open here';
 const labelUnit=key==='checks'?'checks':key==='vans'?'stops':'cash';
 const amount=key==='cash'?short(k.capacity*1000):fmt(k.capacity)+' '+labelUnit;
 const add=action?(n<owned?'Restore':n?'Add':'Open')+(action.extra?' · '+money(action.extra):''):'At limit';
 const routing=key==='checks'?'Sent '+fmt(z.routed)+' · received '+fmt(z.received):key==='vans'?count(row.branches,'branch','branches')+(row.small===row.branches&&row.small?' in small towns':row.small?' · '+row.small+' in small towns':''):count(row.customers,'household');
 const cost=z.fixed+z.payroll+z.handling;
 const threshold=volume(key,C.breakEven(key,owned,edited?n:n+1))+(key==='cash'?'':' '+labelUnit);
 const need='No payback · Need ≈'+threshold+'/mo'+(owned?' above current capacity':'')+'.';
 return `<section class="service47" id="${id}" aria-label="${label}">
 <h3>${icon(glyph)}${label}</h3><p>${note}</p>
 <div class="facility47">
 <div class="split47"><b>${count(n,k.crew)}</b><span>${n?load+'% used':z.routed?z.outsourced?'Shared + vendor':'Shared':z.volume?'Outsourced':'No demand'}</span></div>
 <div class="meter47"><i style="width:${load}%"></i></div>
 <div class="split47"><span>Used / capacity</span><b>${volume(key,z.used)} / ${volume(key,z.capacity)}</b></div>
 <small>${routing}</small>
 </div>
 <div class="serviceCost47">
 ${kv('Local '+labelUnit,volume(key,z.volume))+kv('Vendor · '+volume(key,z.outsourced),money(z.vendor))}
 ${kv('Staff, site & handling',money(cost))+kv('Total / month',money(z.cost))}
 </div>
 <div class="usQuote47">
 <div class="split47"><b>${metric}</b><b>${edited?money(setup)+' upfront':action?amount:'Six units'}</b></div>
 ${action||edited?`<div class="split47"><span>Change in profit / mo</span><b class="${tone(diff)}">${signed(diff)}</b></div>
 <small>${payback?'Pays back in '+count(payback,'month')+' at this volume.':setup>0?need:edited&&n<owned?'No refund on closure or downsizing.':'No new equipment cost.'}</small>`:'<small>Maximum capacity in this region.</small>'}
 </div>
 <div class="opControls47">
 ${order('set:'+key+':'+(n-1),n===1?'Close':icon('minus')+' One',false,'Remove one '+k.crew,!n)}
 ${order('set:'+key+':'+(n+1),add,false,add+' · '+k.crew,!action)}
 </div>
 <div class="opFoot47"><span>${edited?owned+' → '+n+' in Review':amount+' per '+k.crew}</span>${edited?order('set:'+key+':'+owned,'Undo'):''}</div>
 <small class="tariff47">Vendor ${costPer(key,k.vendor)} · In-house ${costPer(key,k.variable)} + ${money(k.pay)} per ${k.crew} + ${money(k.fixed)} per site each month.</small>
 </section>`;
}
function cashops(g,b,p){
 const v=National.current(g,b),region=v.opsRegion??N.states[v.state].region;
 const demand=C.workload(g,b,p),now=C.estimate(g,b,p,demand),r=N.regions[region];
 const prior=b.private.nation.last?.processing;
 const tip=C.best(g,b,p,demand,now);
 const totals=now.rows.map(row=>C.keys.reduce((n,k)=>n+row[k].teams,0));
 return `<div class="us47">
 <header class="usHeading47"><div><h2>Cash &amp; checks</h2><small>Bank-wide estimate · A vendor covers any volume above capacity.</small></div>
 <div class="usLinks47">${btn('atlas:ledger',icon('globe')+' <span>Branch </span>network')+jump('ops47-checks','Imaging')+jump('ops47-vans','Logistics')}</div></header>
 <div class="usSummary47">
 ${line('All outsourced',money(now.baseline))+line('Vendor bill',money(now.vendor))+line('In-house costs',money(now.cost-now.vendor))}
 ${line('Total / month',money(now.cost))+line('Monthly savings','<span class="'+tone(now.saving)+'">'+signed(now.saving)+'</span>')}
 ${line('Setup in Review',money(now.setup))}
 </div>
 <div class="regions47" role="group" aria-label="Choose a region">
 ${N.regions.map(({id,name})=>`<button data-ops-region="${id}" aria-pressed="${id===region}">${name}
 <small>${totals[id]?count(totals[id],'unit')+' · ':''}${short(now.rows[id].cost)}/mo</small></button>`).join('')}
 </div>
 <div class="regionCaption47"><b>${r.name}</b> · ${r.states.map(s=>s.code).join(' · ')}<span>${count(now.rows[region].branches,'branch','branches')} · ${money(now.rows[region].cost)}/mo</span></div>
 <div class="ops47">${C.keys.map(key=>service(g,b,p,region,key,demand,now)).join('')}</div>
 <p class="explain47">${tip?'Best 36-month return · <button data-best47="'+tip.id+':'+tip.key+'">'+N.regions[tip.id].name+' · '+C.kinds[tip.key].label+' →</button> · '+money(tip.saving)+'/mo saved · '+tip.months+' months to pay back.':'No additional unit pays back within 36 months at this volume.'} Units include staff. Savings exclude setup. ${prior?'M'+(g.month-1)+' cost '+money(prior.cost)+' plus '+money(prior.setup)+' setup.':''}</p>
 </div>`;
}
function bind(host,g,b,p,{change,closed,render}){
 const v=National.current(g,b),law=host.querySelector('#jurisdiction47');
 const reveal=id=>{
   const target=host.querySelector('#'+id);
   target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
 };
 for(const link of host.querySelectorAll('[data-usjump]'))link.onclick=()=>reveal(link.dataset.usjump);
 const best=host.querySelector('[data-best47]');
 if(best)best.onclick=()=>{
   const [region,key]=best.dataset.best47.split(':');
   National.jump(g,b,null,{ops:+region});render();reveal('ops47-'+key);
 };
 const focus=selector=>host.querySelector(selector)?.focus({preventScroll:true});
 if(law)law.onchange=()=>{
   National.jump(g,b,null,{law:+law.value});render();focus('[data-choice45="jurisdiction47"]');
 };
 for(const el of host.querySelectorAll('[data-ops-region]'))el.onclick=()=>{
   National.jump(g,b,null,{ops:+el.dataset.opsRegion});render();focus('[data-ops-region="'+el.dataset.opsRegion+'"]');
 };
 for(const el of host.querySelectorAll('[data-order47]')){
   if(closed){el.disabled=true;continue}
   el.onclick=()=>{
     const [type,key,value,spend]=el.dataset.order47.split(':');
     let patch,removing=false;
     if(type==='limit'){
       patch={lobbyLimit:+key===b.private.nation.lobbyLimit?undefined:+key};
     }else if(type==='file'||type==='undo'){
       const orders=(p.lobbying||[]).filter(o=>o.area!==key);
       const toggle=p.lobbying?.some(o=>o.area===key&&o.stance===value&&o.spend===+spend);
       if(type==='file'&&!toggle)orders.push({area:key,vote:G.vote(g),stance:value,spend:+spend});
       else removing=true;
       patch={lobbying:orders.length?orders:undefined};
     }else if(type==='set'){
       const region=v.opsRegion??N.states[v.state].region;
       const map={...p.cashOps},edit={...map[region]},n=+value;
       if(n===C.mix(b,{},region)[key]){delete edit[key];removing=true}
       else edit[key]=n;
       if(Object.keys(edit).length)map[region]=edit;else delete map[region];
       patch={cashOps:Object.keys(map).length?map:undefined};
     }else return;
     const next={...p,...patch},error=G.validate(g,b,next)||C.validate(g,b,next);
     if(error&&!removing)return toast(error);
     const plus=el.closest('.opControls47')?.lastElementChild===el;
     const keyboard=el.matches(':focus-visible');
     change(patch);
     if(keyboard)focus(type==='set'?'#ops47-'+key+' .opControls47 button:'+(plus?'last-child':'first-child'):'[data-order47="'+el.dataset.order47+'"]');
   };
 }
}
return {government,cashops,bind};
};
