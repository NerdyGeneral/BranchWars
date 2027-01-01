/* Direct division workspaces. Everything here reads the visible seat and its
   reversible monthly plan. Only the host can issue rights or move funds. */
(function(root){
'use strict';
const {max,min,round,ceil}=Math;
const S=Specialists46,A=Affiliates46,C=Commerce46,P=Payments44;
const esc=x=>UI.esc(x),money=x=>UI.money(x),pct=x=>UI.pct?UI.pct(x):x.toFixed(1)+'%';
const num=x=>Number(x).toLocaleString('en-US');
const signed=x=>(x>0?'+':'')+money(x);
const tone=x=>x<0?'neg45':x>0?'pos45':'';
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const button=(action,title,style='',disabled=false)=>`<button type="button" data-act="${esc(action)}" class="${style}" ${disabled?'disabled':''}>${title}</button>`;
const action=(key,name,value='',selected=null,disabled=false,style='')=>`<button type="button" data-div46="${key}" data-value="${esc(value)}" class="${style}" ${selected==null?'':'aria-pressed="'+!!selected+'"'} ${disabled?'disabled':''}>${name}</button>`;
const field=(key,name,value,cap,min=0)=>`<label>${name}<input type="number" inputmode="numeric" data-num46="${key}" min="${min}" max="${cap}" step="1" value="${value}"></label>`;
const pick=(key,title,items,value)=>`<div class="pick46" role="group" aria-label="${esc(title)}"><span>${title}</span><div>${Object.entries(items).map(([v,n])=>action(key,n,v,Array.isArray(value)?value.includes(v):String(value)===v)).join('')}</div></div>`;
const multi=(key,title,options,values)=>{
 const all=Object.keys(options).length===values.length;
 return '<div class="pick46 multi47" role="group" aria-label="'+esc(title)+'"><span>'+title+'</span><div>'+
    action(key,'All lines','all',all)+Object.entries(options).map(([id,text])=>action(key,text,id,values.includes(id))).join('')+
    '</div></div>';
};
const bool=(key,title,yes,no,x)=>pick(key,title,{true:yes,false:no},!!x);
const heading=(name,blurb,links='')=>`<div class="dHead46"><div><h2>${name}</h2><small>${blurb}</small></div><div class="chiprow">${links}</div></div>`;
const kv=(k,v,cls='')=>`<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
const profit=(k,v)=>kv(k,signed(v),tone(v));
const stat=(k,v,desc='',cls='')=>`<div><small>${k}</small><strong class="${cls}">${v}</strong>${desc?'<small>'+desc+'</small>':''}</div>`;
const stats=(...values)=>'<div class="dStats46">'+values.join('')+'</div>';
const note=(str,warn=false)=>`<p class="dNote46${warn?' caution46':''}">${str}</p>`;
const data=(title,body,id='')=>`<section class="panel dData46" ${id?'id="'+id+'"':''}><h3>${title}</h3>${body}</section>`;
const empty=x=>Object.keys(x).length?x:undefined;
const group=(p,key)=>p.industry?.find(o=>o.type===key);
const inPlan=(changed,month)=>`<span class="flag46" role="status">${changed?'In Review · M'+month:'Standing policy'}</span>`;
const allLinks=(g)=>button(g.opts.boomtowns?'pane:overview':'financialgroup',g.opts.boomtowns?'Divisions':'Financial group');
const firmLink=g=>g.opts.groups?button('pane:investment','Investment firm'):'';
const groupLinks=g=>allLinks(g)+(g.opts.boomtowns?button('financialgroup','Parent finances'):'');
// A direct index of decisions. Closing results and today's bottlenecks
// belong to different points in time, so they have separate columns.
function overview(g,b,p){
 const h=b.private.group,a=h?.agency,m=h?.brokerage,modern=g.opts.divisions,street=Street.enabled(g);
 const acct=h&&Industry.commitments(g,b,p),staged=k=>acct?.rows.find(v=>v.o.type===k);
 const short=x=>UI.short?UI.short(x):money(x),active=b.products,card=active.statement,v=Products.options(b,p);
 const now=P.book(g,b,p).statement,last=b.private.payments?.last,shops=b.private.bidReport;
 const lastNet=last?.shops?C.combine(last).net:last?last.net+(shops?shops.fees-shops.chargebacks:0):null;
 const loans=g.loans.filter(l=>l.projectCity!==undefined&&l.bank===b.id);
 const funding=min(...g.development.rounds.map(r=>r.due)),projects=g.development.projects.filter(q=>q.status==='building');
 const program=v.wealth,capacity=Products.wealthCapacity(b,p),advice=S.advice(b,p,program);
 const used=b.household.cards||0,credit=max(0,v.cardCap-used);
 const brands=modern?A.live(g,b).length:0;
 const offer=k=>staged(k)?(staged(k).o.manager?'Manager launch':'Launch in plan'):'Launch';
 const entry=(name,amount,detail,actions)=>`<div class="business46">
   <b>${name}</b><strong class="${Number.isFinite(amount)?tone(amount):''}">${Number.isFinite(amount)?signed(amount):amount||'—'}</strong>
   <span>${detail}</span><div class="chiprow">${actions}</div></div>`;
 const all=[];
 // 4.8 lists both businesses, and every other division, in the table above.
 if(!g.opts.scale)all.push(entry('Merchant services',lastNet,now.capacity?
    (now.enhanced+(now.shops?.slots||0)+(now.national?.used||0))+' / '+now.capacity+' upgrades · '+now.screening+' checks':
    (now.contracts-now.missed)+' firms'+(street?' · '+(now.shops?.customers??Street.portfolio(g,b,p).merchants)+' shops':'')+' · Basic service',
    button('pane:payments','Pricing & staff')+button('pane:merchantBids','Bids')));
 if(!g.opts.scale)all.push(entry('Credit cards',card?.net,
   (v.cards==='issued'?short(used)+' debt · '+short(credit)+' free':Products.programs.cards[v.cards])+
   (modern?' · '+brands+' brand'+(brands===1?'':'s'):''),button('jump45:cards','Card lineup')+(modern?button('pane:affiliates','Affiliates'):'')));
 if(acct){
   const launch=k=>offer(k)+' · '+money(k==='agency'?42000:62000)+' from parent';
   // A 4.8 bank sells its own cover, so the table above already lists it.
   if(!g.opts.scale)all.push(entry('Insurance',a?a.earned-a.expense:null,
     a?a.count+' / '+S.insurance(a,currentAgency(g,b,p).policy).capacity+' policies · '+money(a.cash-(a.reserve||0))+' free':launch('agency'),
     button('pane:insurance',a?'Policies & claims':staged('agency')?'Review launch':'Set up agency')));
   const assets=m?Industry.groupStats(g,b).client:0;
   if(!g.opts.scale)all.push(entry('Investment firm',m?m.earned-m.expense:null,
     m?short(assets)+(modern?' / '+short(S.capacity(m,currentFirm(g,b,p).strategy).assets):'')+' in custody · '+m.plans+' plans':launch('brokerage'),
     button('pane:investment',m?'Manage assets':staged('brokerage')?'Review launch':'Set up firm')+(m?button('jump45:retirement','Plans'):'')));
 }
 if(!g.opts.scale)all.push(entry('Wealth advice',b.private.adviceReport?.net,short(active.assets)+' / '+short(capacity)+
   (program==='off'?' · No new clients':advice.needed>capacity?' · Below break-even capacity':' · '+Products.programs.wealth[program]),
   button('jump45:wealth','Bank advice')));
 if(street)all.push(entry('Main Street',null,num(sum(g.districts,d=>d.small.count))+' small firms · '+Street.modes[Street.config(b,p).mode]+' bids',
   button('pane:street','Markets')+button('pane:bidding','Auto-bidding')));
 all.push(entry('City development',null,'Funding round M'+funding+' · '+short(sum(loans,l=>l.principal))+' lent'+(projects.length?' · '+projects.length+' building':''),
   button('pane:development','City projects')));
 return `<div class="division46 hub46">
   ${heading(g.opts.scale?'Other businesses':'Divisions',g.month>1?'M'+(g.month-1)+' results · capacity with your M'+g.month+' plan':'Opening position · results after the first close',button('pane:accounts','Bank statements','flat')+(modern?button('league46','Division rankings','flat'):button('page:rivals','Compare banks','flat')))}
   ${acct?`<div class="groupLine46"><div><b>Parent cash ${money(h.cash)}</b>${acct.total||acct.debt||acct.integration?' → '+money(acct.remaining)+' left':''}</div>${button('financialgroup','Parent finances')}</div>`:''}
   <div class="businessList46">
   <div class="business46 col46"><span>Business</span><span>${g.month>1?'M'+(g.month-1)+' net':'Last net'}</span><span>Capacity and next decision</span><span>Actions</span></div>
   ${all.join('')}</div>
   <small>Net is the contribution after direct costs. ${g.opts.scale?'Insurance and wealth are in the table above.':acct?'Insurance and the investment firm belong to the parent. Assets in custody belong to clients.':'Enable Financial groups in a new campaign for insurance and an investment firm.'} A dash means no separate result.</small>
 </div>`;
}
// Rival totals use the same published contracts every seat sees. Never
// pass a rival's statement, risk choice or holdings to the ranking table.
function contracts(g,bank){
 const id=bank.id,active=g.companies.filter(c=>c.status!=='Closed');
 const count=test=>active.filter(test).length;
 const firms=count(c=>c.merchant===id&&!c.misses?.merchant);
 const small=sum(g.districts,d=>d.small?.merchants?.[id]||0);
 return {bank,merchants:firms+small+(bank.publicScale?.sellers||0)+(g.opts.nation?Nation.contracts(g,bank,'merchant').length:0),
   brands:count(c=>c.brand?.bank===id)+(g.opts.nation?Nation.contracts(g,bank,'card').length:0),
   policies:g.opts.scale?bank.publicScale?.policies||0:sum(active,c=>Object.values(c.register?.cover||{}).filter(x=>x.bank===id).length),
   plans:count(c=>c.register?.retirement?.bank===id)};
}
function rankings(g,b,sort){
 if(!g.opts.divisions)return '';
 const cols={merchants:'Merchants',brands:'Brands',...(g.opts.groups?{policies:'Policies',plans:'Plans'}:{})};
 const brief={merchants:'Firms',brands:'Brands',policies:'Cover',plans:'Plans'};
 const keys=Object.keys(cols),field=Object.hasOwn(cols,sort)?sort:keys[0];
 const rows=g.banks.filter(z=>z.active).map(z=>contracts(g,z)).sort((x,y)=>y[field]-x[field]||x.bank.name.localeCompare(y.bank.name));
 const rank=x=>1+rows.filter(y=>y[field]>x[field]).length;
 return `<section class="panel dData46" id="ranks46"><div class="between"><h3>Division rankings</h3>${button('pane:overview','Divisions','flat')}</div>
 <small>Ranked by ${cols[field].toLowerCase()}. Choose a heading to compare public contracts. Ties share a rank. Victory rules are unchanged.</small>
 <div class="numbers45"><table class="table45"><thead><tr><th>Rank · Bank</th>${keys.map(k=>`<th aria-sort="${field===k?'descending':'none'}"><button class="flat" data-act="rank46:${k}" aria-pressed="${field===k}" aria-label="${cols[k]}"><span class="rankFull46">${cols[k]}${field===k?' ↓':''}</span><span class="rankShort46">${brief[k]}</span></button></th>`).join('')}</tr></thead>
 <tbody>${rows.map(x=>`<tr class="${x.bank===b?'mine45':''}"><th>${rank(x)} · ${esc(x.bank.name)}${x.bank===b?' · You':''}</th>
 ${keys.map(k=>`<td>${num(x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <small>Merchants include shops and companies${g.opts.nation?' plus national checkout contracts':''}${g.opts.scale?' and each sales team’s merchants':''}. Brands count signed card partners.${g.opts.groups?' Plans count employer contracts. '+(g.opts.scale?'Policies include households, firms and companies.':'Each commercial insurance line is a separate policy.'):''}</small></section>`;
}
function customer(c,b){
 return c.brand?.bank===b.id||c.register?.retirement?.bank===b.id||Object.values(c.register?.cover||{}).some(q=>q.bank===b.id);
}
function connections(g,b,c){
 if(!g.opts.divisions)return '';
 const owner=(id,due)=>id?(id===b.id?'You':esc(g.banks.find(z=>z.id===id)?.name||'Other bank'))+' · M'+due:'Open';
 const brand=c.brand,retire=c.register?.retirement,risks=Object.entries(c.register?.cover||{});
 const fields=kv(button('merchant46:'+c.id,'Processing quote','inlinelink'),owner(c.merchant,c.due))+
   kv(button('brand46:'+c.id,'Affiliate card','inlinelink'),brand?owner(brand.bank,brand.end):'Open')+
   (g.opts.groups?kv(button('jump45:retirement','Retirement plan','inlinelink'),owner(retire?.bank,retire?.due))+
    (risks.map(([k,q])=>kv(button('pane:insurance',k+' cover','inlinelink'),owner(q.bank,q.due))).join('')||
      kv(button('pane:insurance','Insurance','inlinelink'),'Open')):'');
 return `<div class="relationships46"><h3>${esc(c.name)}</h3><small>Providers and next review month</small>${fields}</div>`;
}
function brandReview(g,b,p){
 if(!g.opts.divisions)return '';
 const q=A.proposals(g,b,p),auto=q.entries.filter(v=>v.auto),manual=q.entries.filter(v=>v.bid&&!v.auto);
 if(!auto.length&&!manual.length&&!q.reserved&&!p.affiliates)return '';
 return `<section class="panel dData46"><div class="between"><h3>Card guarantees · M${g.month+1}</h3>${button('pane:affiliates','Affiliates','flat')}</div>
 ${kv('Continuing brands + '+manual.length+' direct bids',money(q.reserved))}
 ${kv('Manager bids · '+auto.length,money(q.planned-q.reserved))}
 ${kv('If all win',money(q.planned)+' / '+money(q.budget),tone(q.free))}
 <small>Six monthly payments start at the next close. Only winning bids add a guarantee. Active guarantees are included in this month’s card estimate.</small></section>`;
}
// Every exception that the player can address directly.
function signals(g,b,p){
 const out=[];
 const h=b.private.group,a=h?.agency,m=h?.brokerage;
 if(a&&!group(p,'withdrawAgency')){
   if(a.unfunded&&!group(p,'fundAgency'))out.push(['Insurance payroll short by '+money(a.unfunded),'Add parent funds or reduce staffing. Claims reserves stay protected.','pane:insurance','Review cash']);
   if(a.until<=g.month+1&&!Industry.commitments(g,b,p).rows.some(v=>v.o.type==='renew'))
     out.push(['Insurance credentials '+(a.until<=g.month?'expired':'due M'+a.until),'Renew for $4,000 of parent funds to keep writing new policies.','jump45:claims','Review renewal']);
   if(a.claims>0&&a.claims>=a.premiums)
     out.push(['Claims · '+money(a.claims),'Check free agency cash and retained exposure before the next renewal.','jump45:claims','Inspect claims']);
   if(g.opts.divisions&&a.blocked&&!group(p,'outreach')){
     const reason=Object.entries(a.reasons||{}).sort((a,b)=>b[1]-a[1])[0]?.[0];
     if(reason)out.push(['Insurance · '+reason,a.blocked+' risks exceeded your limits last month. Check commissions and reserved cash.','pane:insurance','Review policies']);
   }
 }
 if(!g.opts.divisions)return out;
 const {sites,statement:s}=P.book(g,b,p);
 const idle=g.opts.scale?(s.national?.rows||[]).filter(r=>!r.covered):[];
 if(idle.length)out.push([idle.length+(idle.length===1?' brand has':' brands have')+' no banker','You pay '+money(idle.reduce((n,r)=>n+r.rent,0))+' a month and earn nothing from '+(idle.length===1?'it':'them')+'. Assign a Business banker to a Payments Center. Each one looks after four brands.','pane:payments','Staff center']);
 if(sites.length&&!g.opts.scale&&P.policy(b,p).channel!=='basic'){
   const need=C.workload(s),waiting=s.shops.eligible-s.shops.active;
   if(need&&!s.capacity)out.push(['Payments Center needs staff','Assign Business bankers for upgrades and Operations for screening. Basic service is still active.','pane:payments','Staff center']);
   if(waiting>0&&s.screening<min(s.capacity,need)&&P.policy(b,p).fraud==='secure')
     out.push(['Screening limits checkout',waiting+' eligible shops remain on basic service. One Operations banker screens eight slots.','pane:payments','Review capacity']);
 }
 if(m?.unfunded&&!group(p,'fundFirm'))out.push(['Investment firm short by '+money(m.unfunded),'Fund operating cash or lower expenses. Client assets stay in custody.','pane:investment','Review cash']);
 if(m?.planWait&&!group(p,'rebalance'))out.push(['Employer plans at capacity','Your team passed over '+m.planWait+' retirement opportunities last month. Check adviser costs and available capacity.','jump45:retirement','Employer plans']);
 const round=g.development.rounds.find(q=>q.due===g.month&&!p.development?.[q.city]);
 if(round&&!p.hold)out.push([Nation.towns(g)[round.city]+' funding round','Set a city loan cap or compete for contracts when the project opens.','cityplan:'+round.city,'Review city plan']);
 const applicants=A.proposals(g,b,p);
 if(applicants.places>0&&applicants.free>=A.tiers.local.guarantee){
   const deal=applicants.entries.find(v=>v.reason==='Major brand'||v.reason==='Over signing limit');
   if(deal){
     const c=g.companies.find(q=>q.id===deal.company);
     out.push([deal.reason+' · '+c.name,'Compare added purchase income with a six-month reward and guarantee commitment.','brand46:'+c.id,'Review partnership']);
   }
 }
 return out;
}
function parentRecap(g,b,p,always=false){
 const q=Industry.commitments(g,b,p);
 if(!q||(!always&&!q.rows.length&&!q.debt&&!q.integration))return '';
 const admin=q.rows.filter(v=>v.o.manager);
 return `<section class="panel dData46 parent46"><div class="between"><h3>Parent cash</h3>${button('financialgroup','Finances','flat')}</div>
 ${kv('Available now',money(q.opening))}
 ${q.debt?kv('Acquisition debt due',money(-q.debt)):''}${q.integration?kv('Integration',money(-q.integration)):''}
 ${q.setup?kv('Launch fees',money(-q.setup)):''}${q.transfers?kv('Cash moved into divisions',money(-q.transfers)):''}
 ${q.total-q.transfers-q.setup?kv('Other commitments',money(q.transfers+q.setup-q.total)):''}
 ${q.total?kv('Total committed',money(q.total)):''}
 ${kv('Parent cash left',money(q.remaining),q.remaining<0?'neg45':'')}
 ${admin.length?note('Included under the manager’s budget · '+admin.map(v=>esc(v.label)).join(' · ')):''}
 ${q.incoming?note(money(q.incoming)+' from bank earnings arrives at settlement.'):''}
 <small>Before operations. Bank funds and client investments are separate.</small></section>`;
}
function parentTile(g,b,p,k){
 const h=b.private.group,unit=h[k],agency=k==='agency',name=agency?'Insurance':'Investment firm';
 const cost=agency?42000:62000,at=agency?'insurance':'investment',v=Industry.commitments(g,b,p);
 const staged=v.rows.find(x=>x.o.type===k);
 const title=agency?'agency':'firm';
 const launch=`<button data-ib="${k}" class="primary" ${v.available<cost||v.remaining+v.automatic<cost?'disabled':''}>Launch ${title} · ${money(cost)}</button>`;
 return data(name,(unit?
   profit('Last operating profit',unit.earned-unit.expense)+
   (agency?kv('Policies · held risk',unit.count+' · '+(unit.ownCount??countRisk(g,b)))+kv('Free cash',money(unit.cash-(unit.reserve||0))):
     kv('Client assets',money(Industry.groupStats(g,b).client))+kv('Operating cash',money(unit.cash))):
   kv('Setup + operating cash','$12,000 + '+money(cost-12000))+
   (staged?note((staged.o.manager?'Manager launch':'Launch in Review')+' · '+money(cost)):''))
   +'<div class="chiprow">'+(!unit&&!staged?launch:'')+button('pane:'+at,unit?'Manage '+name.toLowerCase():'Details',unit?'primary':'')+'</div>');
}
function groupLanding(g,b,p){
 if(g.opts.scale)return data('Insurance and wealth','<p>Your bank runs both. Their profit counts in bank results. The parent company holds cash, company shares and acquisition debt.</p><div class="chiprow">'+button('pane:insurance','Insurance')+button('pane:investment','Wealth')+'</div>');
 return parentTile(g,b,p,'agency')+parentTile(g,b,p,'brokerage');
}
function start(g,b,p,k){
 const agency=k==='agency',name=agency?'Insurance':'Investment firm',title=agency?'agency':'firm';
 const fee=agency?42000:62000;
 const q=Industry.commitments(g,b,p),queued=q.rows.find(v=>v.o.type===k);
 const available=q.remaining+q.automatic,need=fee-available;
 const message=queued?queued.o.manager?'Your manager will open this division at settlement.':'Launch is in Review. Your manager will begin with the settings below.':
    need>0?'Short by '+money(need)+'. Reduce other orders or send bank earnings to the parent for next month.':'Your parent can cover the launch.';
 return `<div class="division46">${heading(name,'Parent company · New division',groupLinks(g))}
 <div class="dGrid46"><section class="panel dData46" id="launch46">
 <h3>Open ${agency?'an insurance agency':'an investment firm'}</h3>
 ${kv('One-time setup','$12,000')+kv('Starting operating cash',money(fee-12000))+kv('Total from parent',money(fee))}
 ${note(message,!queued&&need>0)}
 <div class="chiprow">${queued?.o.manager?button('pane:managers','Edit manager limit'):action('order',queued?'Undo launch':'Launch '+title+' · '+money(fee),k,null,!queued&&need>0,'primary')}
 ${agency?firmLink(g):button('jump45:wealth','Bank wealth advice')}</div>
 <hr><h3>Opening strategy</h3>
 ${g.opts.nation?note(agency?'<b>All lines active</b> · Personal, property, liability, benefits and construction. Personal groups cover home, auto and life.':'<b>All lines active</b> · Personal accounts, workplace plans, private clients and trusts. Adjust each after launch.'):''}
 ${agency?'<p>Sell for commission. The outside carrier pays claims. You can change the strategy after opening.</p>'+
     kv('Sales capacity','9 policies')+kv('Payroll','$1,800 / month')+kv('Credentials','12 months · $4,000 to renew')+
     (g.opts.boomtowns?'<small>Underwriting lets you retain premiums and pay claims. Cash covers the remaining insured amount.</small>':''):
     '<p>A manager invests client savings under a Balanced mandate with 30% cash. New transfers reduce bank deposits and cash together.</p>'+
     kv('Independent custody','$900 / month')+kv('Annual asset fee','0.95%')+
     (g.opts.divisions?kv('Capacity','3 plans · $2.4m')+kv('Employer fee','$60 + $3 per worker / month'):'')+
     '<small>About $1.14m in billable assets covers custody before employer fees. Client assets stay out of bank capital.</small>'}
 </section>${parentRecap(g,b,p,true)}</div></div>`;
}
function fund(g,b,p,k){
 const agency=k==='agency',type=agency?'fundAgency':'fundFirm',value=group(p,type)?.amount;
 const q=Industry.commitments(g,b,p),free=max(0,q.remaining+q.automatic+(value||0));
 return `<div class="fund46" id="fund46"><label>Transfer from parent ($)<input type="number" id="divisionCash46" min="1" max="${free}" step="1" inputmode="numeric" value="${value??min(free,10000)}"></label>
 ${action('fund',value?'Update transfer':'Add cash',type,null,!free)}
 ${value?action('remove','Undo',type):''}</div><small>${money(q.remaining)} remains in the parent after orders. Added capital stays in this division.</small>`;
}
function currentAgency(g,b,p){
 const a=b.private.group.agency,o=group(p,'outreach');
 return {type:'outreach',kind:o?.kind??a.focus,...(g.opts.boomtowns?{mode:o?.mode??a.mode}:{}),
   ...(g.opts.divisions?{policy:S.protect(a,o?.policy)}:{})};
}
function currentFirm(g,b,p){
 const m=b.private.group.brokerage,o=group(p,'rebalance');
 return {type:'rebalance',kind:o?.kind??m.kind,buffer:o?.buffer??m.buffer,custody:o?.custody??m.custody,
    ...(g.opts.boomtowns?{fee:o?.fee??m.fee,retirement:o?.retirement??m.retirement}:{}),
    ...(g.opts.divisions?{strategy:S.invest(m,o?.strategy)}:{})};
}
const countRisk=(g,b)=>sum(g.companies,c=>Object.values(c.register.cover).filter(q=>q.bank===b.id&&q.own).length);
const names=list=>Object.fromEntries(list.map(v=>[v,v]));
function insurance(g,b,p){
 const a=b.private.group.agency;
 if(!a)return start(g,b,p,'agency');
 const modern=g.opts.divisions,advanced=g.opts.boomtowns;
 const o=currentAgency(g,b,p),w=o.policy,cap=S.insurance(a,w),own=o.mode==='underwrite',inForce=a.ownCount??countRisk(g,b);
 const contracts=g.companies.flatMap(c=>Object.entries(c.register.cover).filter(([,q])=>q.bank===b.id)
    .map(([k,q])=>({c,k,q}))).sort((x,y)=>x.q.due-y.q.due);
 const reserved=a.reserve||0,free=a.cash-reserved,renew=group(p,'renew');
 const bundles=a.personal||[],kinds=g.opts.nation?S.salesLines:S.lines;
 const due=[...contracts.map(v=>v.q.due),...bundles.map(v=>v.due)].sort((x,y)=>x-y)[0],profitNow=a.earned-a.expense;
 const committed=Industry.commitments(g,b,p),auto=committed.rows.some(v=>v.o.manager&&v.o.type==='renew');
 const block=Object.entries(a.reasons||{}).map(([name,n])=>name+' × '+n).join(' · ');
 const floor=w?.floor||0,hold=max(0,free-cap.payroll-floor+(group(p,'fundAgency')?.amount||0));
 const mode=advanced?pick('agency.mode','New & renewing policies',{agency:'Commission',underwrite:'Underwrite'},o.mode):'';
 const atCapacity=g.opts.nation&&a.count>=cap.capacity&&due>g.month&&w.sell.length;
 const access=atCapacity?note('Full until the next renewal in M'+due+'. Existing terms stay in force. '+
   (w.producers<5?'A producer adds six places for $1,400 a month.':'Your producer team is at capacity.')):'';
 const decision=modern?`<div class="dFields46">
 ${field('policy.producers','Producers · +6 policies each',w.producers,5)}
 ${field('policy.adjusters','Adjusters · +5 risks each',w.adjusters,5)}</div>
 <small>Monthly payroll ${money(cap.payroll)} · ${money(1400)} per producer and $850 per adjuster.</small>
 ${g.opts.nation?multi('policy.lines','Underwriting · retain these risks',names(kinds),w.lines):pick('policy.lines','Retain these risks',names(S.lines),w.lines)}
 ${pick('policy.treaty','Reinsurance',Object.fromEntries(Object.entries(S.treaties).map(([key,v])=>[key,v.label])),w.treaty)}
 <small>${cap.treaty.cede?'Cede '+cap.treaty.cost+'% of premiums for '+cap.treaty.cede+'% of each loss.':'You keep all premiums and pay every covered claim.'} Existing contracts keep their terms.</small>
 <div class="dFields46">${field('policy.floor','Free cash floor ($)',floor,1000000)}${field('policy.limit','Max retained per policy ($)',w.limit,100000)}</div>
 ${bool('policy.overflow','If a retained risk exceeds limits','Sell for commission','Skip quote',w.overflow)}
 ${note(own?(w.lines.length?'You have '+money(hold)+' after payroll and the floor. Up to '+money(min(hold,w.limit))+' can cover one new risk. Other lines earn commission.':'No lines selected. All new quotes earn commission.'):'Commission mode is on. Retention limits are saved for a future switch to Underwrite.',own&&(!hold||!w.limit||!w.lines.length))}`:'';
 return `<div class="division46">
 ${heading('Insurance','Parent company · Policy book and claims',groupLinks(g))}
 ${stats(stat('Last operating profit',signed(profitNow),'M'+(g.month-1),tone(profitNow)),stat('Policies',a.count+' / '+cap.capacity,due?'Next renewal M'+due:'No renewals'),
   stat('Carrying risk',modern?inForce+' / '+cap.retained:inForce,money(reserved)+' reserved'),stat('Free agency cash',money(free),money(a.cash)+' total'))}
 <div class="dGrid46">
 <section class="panel dData46" id="insurance46"><div class="between"><h3>Sales strategy</h3>${inPlan(group(p,'outreach'),g.month)}</div>
 ${g.opts.nation?multi('policy.sell','Pursue new business',names(kinds),w.sell)+
   '<small>'+(w.sell.length?'One personal group covers 8–24 households for home, auto or life. It uses one policy slot.':'No new sales. Existing policies continue to renewal.')+'</small>':''}
 ${mode}${access}${pick('agency.kind',g.opts.nation?'First choice when space is tight':'Prioritize',g.opts.nation?{All:'Balanced',...names(kinds.filter(k=>w.sell.includes(k)))}:names(advanced?S.lines:Industry.insuranceKinds),o.kind)}
 <small>Existing policies run to renewal. ${advanced?'Commissions leave claims with an outside carrier. Underwriting reserves your share of every potential payout.':'An outside carrier pays claims.'}</small>
 ${decision}
 </section>
 <div class="dStack46">
 <section class="panel dData46" id="license46"><div class="between"><h3>Credentials · ${a.until<=g.month?'expired':'until M'+a.until}</h3>
 ${auto?button('pane:managers','Manager renewing'):action('order',renew?'Undo renewal':'+12 months · $4,000','renew',null,false,a.until<=g.month+1?'primary':'')}</div>
 ${a.until<=g.month?note('Sales are paused until credentials renew. Existing cover remains in force.',true):''}
 ${modern&&(a.count>cap.capacity||inForce>cap.retained)?note('Honor existing policies through renewal. New sales or retained risks pause above the limit. Add producers for sales or adjusters for risk.',true):''}
 ${a.blocked?note(esc(block||'Insufficient reserves')+(a.fallbacks?' · '+a.fallbacks+' sold on commission.':''),true):''}
 ${a.unfunded?note(money(a.unfunded)+' of last month’s payroll went unpaid. Add operating cash or reduce staffing.',true):''}
 <h4>Last close · M${g.month-1}</h4>
 ${kv('Commissions',money(a.commission??a.earned))}${advanced?kv('Gross premiums',money(a.premiums)):''}
 ${modern?kv('Reinsurance premiums',money(-a.ceded))+kv('Gross claims',money(-a.grossClaims))+kv('Reinsurance recoveries',money(a.recovered)):advanced?kv('Claims paid',money(-a.claims)):''}
 ${kv('Payroll',money(-a.expense))+profit('Operating profit',profitNow)}
 ${advanced?kv('Lifetime net claims / gross premiums',a.written?pct(100*a.paid/a.written):'—'):''}
 ${modern?fund(g,b,p,'agency'):''}
 </section></div></div>
 ${modern?data('By line · last close',`<div class="dTable46"><b>Line</b><b>${g.opts.nation?'Slots':'Policies'}</b><b>At risk</b><b>Reserved</b><b>Net earned¹</b>${kinds.map(k=>{
    const v=a.breakdown[k];return `<span>${k}</span><span>${v.policies}</span><span>${v.own}</span><span>${money(v.reserve)}</span><span>${money(v.commission+v.premiums-v.ceded-v.claims)}</span>`;
 }).join('')}</div><small>¹ Commissions and premiums less reinsurance and net claims, before payroll.${g.opts.nation?' One personal slot serves a group of households.':''}</small>`):''}
 ${data('Contracts and renewal dates',`<p>Coverage lasts up to six months. A disruption, layoffs in a downturn or construction delays can trigger a claim.</p>
 ${bundles.length?'<h4>Personal insurance · '+sum(bundles,r=>r.size)+' household policies</h4>'+
    bundles.map(q=>kv(esc(g.districts.find(d=>d.id===q.district).name)+' · '+q.product+' × '+q.size+' · M'+q.due,
    q.own?money(S.retained(q))+' reserved':money(q.fee)+' commission')).join('')+'<h4>Employers</h4>':''}
 ${contracts.map(({c,k,q})=>kv(button((modern?'service46:':'company:')+c.id,esc(c.name),'inlinelink')+' · '+k+' · M'+q.due,q.own?money(S.retained(q))+' reserved'+(q.cede?' · '+q.cede+'% ceded':''):money(q.fee??Industry.commission(c,k))+' commission')).join('')||'<small>No employer policies yet.</small>'}
 <div class="chiprow">${action('order',group(p,'withdrawAgency')?'Undo closure':'Close agency','withdrawAgency',null,reserved>0)}
 ${reserved?'<small>Switch to Commission and wait for the last retained policy to expire before closing.</small>':''}</div>`)}
 </div>`;
}
function investment(g,b,p){
 const m=b.private.group.brokerage;
 if(!m)return start(g,b,p,'brokerage');
 const modern=g.opts.divisions,advanced=g.opts.boomtowns;
 const o=currentFirm(g,b,p),x=o.strategy,assets=Industry.groupStats(g,b).client;
 const internal=o.custody==='internal',fee=advanced?Groups44.fees[o.fee]:internal?125:95,cost=internal?1300:900;
 const q=modern?S.quoteFirm(m,assets,o):{fee:round(assets*fee/120000),cost,needed:ceil(cost*120000/fee)};
 const liquid=S.cashFloor({...m,...o}),profitNow=m.earned-m.expense;
 const d=g.districts.find(d=>d.id===(p.policy?.focus||b.policy.focus))||g.districts[0];
 const sweep=group(p,'cashout');
 const preview={...m,...o,sweep:!!sweep,allocations:null};
 const flow=modern?S.inflow(g,{...b,policy:Econ.control(b,p)},preview,d,assets):0;
 const split=g.opts.nation&&flow>0&&preview.allocations?
   '<small>'+Object.entries(preview.allocations).filter(([,cash])=>cash>0).map(([k,cash])=>S.markets[k]+' '+money(cash)).join(' · ')+'</small>':'';
 const plans=advanced?g.companies.filter(c=>c.register.retirement?.bank===b.id).sort((a,z)=>a.register.retirement.due-z.register.retirement.due):[];
 const stocks=advanced?Groups44.clientShares(g,m):0,bonds=sum(m.notes.filter(x=>x.project),t=>t.amount);
 const forecast=q.fee+(q.admin||0)-q.cost;
 const cap=q.cap?.assets,atLimit=modern&&assets>=cap;
 const possible=modern&&x.team<5?S.quoteFirm(m,assets,{...o,strategy:{...x,team:x.team+1}}):null;
 const improve=modern&&o.fee!=='Premium'?S.quoteFirm(m,assets,{...o,fee:o.fee==='Standard'?'Premium':'Standard'}):null;
 const card=`<div class="between"><h3>Manager mandate</h3>${inPlan(group(p,'rebalance'),g.month)}</div>
 ${g.opts.nation?multi('strategy.markets','Pursue new business',S.markets,x.markets)+
   '<small>Choose any combination. Personal, private and trust deposits are allocated in a 6 ∶ 3 ∶ 2 ratio across selected lines. Workplace plans compete separately. Existing assets stay invested.</small>':
     modern?pick('strategy.focus','Target clients',S.focuses,x.focus):''}
 ${pick('firm.kind','Investment strategy',names(Industry.mandateNames),o.kind)}
 <small>${({Income:'Favor notes and cash. Hold at least 40% cash.',Balanced:'Mix funds, notes and shares. Hold at least 25% cash.',Growth:'Favor local shares and funds. Hold at least 10% cash.'})[o.kind]}</small>
 ${advanced?pick('firm.fee','Annual asset fee',Object.fromEntries(Object.entries(Groups44.fees).map(([k,v])=>[k,k+' '+(v/100).toFixed(2)+'%'])),o.fee):''}
 ${pick('firm.custody','Custody',{independent:'Independent · $900',internal:'Internal · $1,300'},o.custody)}
 <div class="dFields46">${field('firm.buffer','Target cash (%)',o.buffer,80,10)}
 ${modern?field('strategy.team','Advisers · $1,150 each',x.team,5):''}</div>
 <small>Effective cash target ${liquid}%. ${modern?'Trusts require 35%. ':''}Notes and open takeovers can delay sales.</small>
 ${g.opts.nation?'<div id="retirement46">'+kv('Employer plans',o.retirement?'Compete':'Stop at renewal')+'</div>':advanced?'<div id="retirement46">'+bool('firm.retirement','Employer plans','Compete','Stop at renewal',o.retirement)+'</div>':''}
 ${modern?bool('strategy.rollover','When workers leave','Offer rollover','Transfer out',x.rollover)+
   '<small>With current fees, '+(x.rollover?({Value:90,Standard:75,Premium:55})[o.fee]:0)+'% of departing balances stay. Each new plan pays $60 + $'+S.adminRate[o.fee]+' per worker per month, separate from savings.</small>':''}`;
 const earnings=`<h3>Monthly economics</h3>
 ${kv('Asset fees at current balances',money(q.fee))}${modern?kv('Employer fees · last close',money(q.admin)):''}
 ${kv('Custody and team costs',money(-q.cost))+profit('Estimated operating profit',forecast)}
 ${kv('Assets needed to break even',money(q.needed))}
 ${modern?note((atLimit?'At capacity. ':q.needed>cap?'Break-even exceeds capacity. ':'')+
   (possible?'Another adviser adds $2.25m and 3 plan places. Monthly change at this balance '+signed(possible.fee-q.fee-1150)+'. ':'')+
   (improve?'Next fee tier '+signed(improve.fee-q.fee)+' before any client losses.':'Premium pricing slows inflows.'),atLimit||q.needed>cap):''}
 ${modern?note(flow>0?money(flow)+' could leave '+esc(d.name)+' deposits and bank cash for custody this month. Before new business.':
    flow<0?money(-flow)+' could return to deposits.':'No new transfer from deposits at today’s balances.',flow>0):
    '<p>New individual investments reduce deposits and bank cash by the same amount.</p>'}
 ${split}${kv('Operating cash',money(m.cash))}
 ${m.unfunded?note('Unpaid costs · '+money(m.unfunded)+'. Reduce staffing or add parent cash.',true):''}
 <div class="chiprow">${action('order',sweep?'Undo sweep':'Return free cash to deposits','cashout')}${button('jump45:wealth','Bank wealth advice','flat')}</div>
 ${modern?fund(g,b,p,'brokerage'):''}`;
 return `<div class="division46">
 ${heading('Investment firm','Parent company · Managed client assets',groupLinks(g))}
 ${stats(stat('Client assets',money(assets),modern?'Capacity '+money(cap):'Held in custody'),stat('Net new money',signed(m.net),'Last close · M'+(g.month-1)),
    stat(advanced?'Client return':'Distributions',signed(advanced?m.returns:m.distributions),advanced?'After fees':'Last close',tone(advanced?m.returns:m.distributions)),
    stat('Firm profit',signed(profitNow),advanced?m.plans+(modern?' / '+q.cap.plans:'')+' employer plans':'After custody',tone(profitNow)))}
 <div class="dGrid46"><section class="panel dData46" id="investment46">${card}</section><section class="panel dData46" id="firmQuote46">${earnings}</section></div>
 <div class="dGrid46"><div class="dStack46">
 ${data('Last close · M'+(g.month-1),kv('Management fees',money(m.assetFee??m.earned))+
   (modern?kv('Employer fees',money(m.admin)):'')+kv('Costs paid',money(-m.expense))+profit('Operating profit',profitNow)+
   (advanced?kv('Opening client assets',money(m.opening)):'')+kv('From bank deposits',signed(m.depositFlow??m.net-(m.contributions||0)))+
   (advanced?kv('Employee contributions',money(m.contributions)):'')+(modern?kv('Redeemed to outside firms',money(-m.transferred)):'')+
   (advanced?kv('Return after fees',signed(m.returns)):'')+kv('Closing client assets',money(assets)))}
 ${modern?data('Client mix',kv('Workplace plans',money(m.pensions))+kv('Past rollovers',money(m.rollovers))+
    kv('Private clients · +0.25% annually',money(m.privateAssets))+kv('Trusts · +0.55% annually',money(m.trusts))+
    kv('Waiting to redeem',money(m.departing))+kv(g.opts.nation?'Personal accounts':'Individual accounts',money(assets-m.pensions-m.rollovers-m.privateAssets-m.trusts-m.departing))+
    '<small>These are the same assets shown in Holdings. Each balance earns one fee.</small>'):''}
 ${advanced?data('Employer retirement plans',`<p>Payroll relationships help win six-month contracts. ${modern?(g.opts.nation?'':'Workplace focus adds two places. ')+'Each worker contributes $24 a month.':''}</p>
 ${modern?kv('Serviced workers · rollovers kept',m.workers+' · '+money(m.retainedFlow))+kv('Opportunities above capacity',m.planWait):''}
 ${plans.map(c=>kv(button((modern?'service46:':'company:')+c.id,esc(c.name),'inlinelink'),(modern?money(m.employers[c.id]?.balance||0)+' · ':'')+'M'+c.register.retirement.due)).join('')||'<small>No contracts yet.</small>'}`):''}</div>
 <div class="dStack46">
 ${data('Holdings',kv('Client cash',money(m.cashHeld))+kv('Open funds',money(m.fund))+
   (advanced?kv('Nonvoting company shares',money(stocks))+kv('City bonds',money(bonds)):'')+
   kv('Six-month notes',money(assets-m.cashHeld-m.fund-stocks-bonds))+kv('Distributions',money(m.distributions))+
   (advanced?'<p>Shares held for clients carry no votes. City bonds return principal and pay a coupon tied to the project.</p>':'')+
   (advanced?g.companies.filter(c=>m.shares[c.id]).map(c=>kv(esc(c.name),m.shares[c.id]+' · '+money(m.shares[c.id]*c.register.rate))).join(''):'')+
   m.notes.map(n=>kv((n.project?esc(n.name):'Note')+' · M'+n.due,money(n.amount))).join(''))}
 ${data('Transfer to independent custody','<p>Closing returns operating cash to the parent. Client holdings leave intact.</p>'+
   '<div>'+action('order',group(p,'withdrawBroker')?'Undo closure':'Close firm','withdrawBroker')+'</div>')}
 </div></div></div>`;
}
function issuer(g,b,p,r){
 const v=b.products.statement;
 const fee=(x,k)=>x.program===k?x.fees-(x.accountFees||0):0;
 const figure=(name,fn)=>stat(name,money(fn(r)),v?'M'+v.month+' actual · '+money(fn(v)):'First close pending',tone(fn(r)));
 const deals=g.opts.divisions?A.proposals(g,b,p):null;
 const count=deals?.entries.filter(v=>v.reason==='Major brand'||v.reason==='Over signing limit').length;
 const link=g.opts.divisions?button('pane:affiliates','Affiliate cards'+(count?' · '+count+' to review':''),'primary'):'';
 return `<section class="dStack46" id="issuer46">
 ${heading('Credit cards','M'+g.month+' estimate · Only cleared purchases earn fees',link+button('pane:payments','Merchant services'))}
 ${stats(figure('Issuer interchange',x=>fee(x,'issued')),figure('Partner referrals',x=>fee(x,'partner')),
    figure('Loan interest',x=>x.interest),figure('Card contribution',x=>x.net))}
 </section>`;
}
function brandLines(r){
 const a=r.affiliate;
 if(!a?.guarantee)return '';
 return kv('Brand funding',money(a.sponsor))+kv('Extra card rewards',money(-a.bonus))+kv('Guarantees',money(-a.guarantee));
}
function cardClearing(g,b,p,r){
 if(!g.opts.divisions)return '';
 const last=b.products.statement,a=last?.affiliate;
 const cancelled=A.live(g,b).filter(c=>r.program==='off'||!r.lineup[c.brand.product]);
 const warning=cancelled.length?note('You still owe '+money(A.minimum(cancelled))+' a month on inactive cards until their brand contracts expire.',true):'';
 const q=A.proposals(g,b,p);
 return `<div class="dGrid46">
 ${data('Where the fee comes from',`<p>As issuer you earn interchange on purchases at any merchant. A partner program pays referrals. The processor retains a separate margin after the network bill.</p>
 ${last?kv('M'+last.month+' · cleared purchases',money(last.cleared))+kv('Matched to local merchants',money(last.localPurchases))+
    kv('Interchange in local network',money(last.localInterchange))+kv('Other interchange',money(last.outsideInterchange))+
    kv('Partner referrals',money(last.referrals)):'<small>After your first close, local and outside fees will appear separately.</small>'}
 <div>${button('jump45:fees','Processing statement','flat')}</div>`)}
 ${data('Affiliate cards',`${kv('Active brands',A.live(g,b).length+' / 6')+kv('Next month · guarantees if all win',money(q.planned)+' / '+money(q.budget))}
 ${warning}${a?.rows.length?kv('M'+last.month+' · matched purchases',money(a.spend))+kv('Extra purchase fees, estimated',money(a.fees))+
     kv('Extra standard rewards, estimated',money(-a.rewards))+brandLines(last)+profit('Estimated net lift',a.effect)+
     '<small>Traffic estimates hold accounts constant. Fees and rewards are already in the card statement.</small>':
     '<p>Win a local brand for six months. The brand helps pay rewards on matched purchases. You guarantee a minimum monthly payment.</p>'}
 <div>${button('pane:affiliates','Manage partnerships')}</div>`)}
 </div>`;
}
function advice(g,b,p,settings,f,estimates,program,setup){
 const modern=g.opts.divisions,x=S.advice(b,p,program),h=b.private.group,m=h?.brokerage;
 const managed=S.advice(b,p,'managed');
 const feeCap=round(f.capacity*x.rate),net=estimates.wealthFees-estimates.wealthCost;
 const active=program!=='off',ceiling=round(f.capacity*managed.rate);
 const prev=b.private.adviceReport;
 const scenarios=S.compareAdvice(g,b,p,program);
 const sensitivity=scenarios.length?`<div class="adviceCompare46">
 <h4>Change in profit vs. this plan</h4>
 <table class="table45"><thead><tr><th>One change</th><th>M${g.month}</th><th>3 mo total</th></tr></thead>
 <tbody>${scenarios.map(z=>`<tr><th scope="row">${z.team?'One more adviser':S.pricing[z.price]+' fees'}</th>
 <td class="${tone(z.now)}">${signed(z.now)}</td><td class="${tone(z.total)}">${signed(z.total)}</td></tr>`).join('')}</tbody></table>
 <small>Same market and clients today. Signups adjust to fees and staffing. Includes monthly support.</small></div>`:'';
 const compare=modern?`${pick('advisory.focus','Target clients',g.opts.nation?{all:'All lines',...S.specialties}:S.specialties,x.focus)}${pick('advisory.price','Fee tier',S.pricing,x.price)}
 <div class="dFields46">${field('advisory.team','Extra advisers · $1,250 each',x.team,5)}
 <div><b>+${money(x.extra)}</b><small> capacity while active</small></div></div>
 <small>Each adviser adds $2.25m of base capacity. ${({all:'Reach households, business owners and private clients together for an additional $550 monthly.',owners:'Payroll and company accounts attract business owners.',private:'Affluent districts attract private clients.',households:'Reach household investors across all districts.'})[x.focus]} Higher fees slow signups.</small>`:'';
 const top=active?feeCap:ceiling,support=active?x.support:managed.support;
 const label=active?Products.programs.wealth[program]:Products.programs.wealth.managed;
 const summary=note('<b>'+label+' at capacity · '+signed(top-support)+'/mo</b><br>'+
   money(top)+' fees less '+money(support)+' support. '+(top<support?'Below break-even at full capacity.':'Actual assets build gradually.'),top<support);
 const balance=`<div class="between"><h3>Bank wealth advice</h3>${inPlan(p.advisory||p.products?.wealth,g.month)}</div>${modern?'':summary}${settings}${compare}`;
 const compareFirm=m?kv('Firm · client assets',money(Industry.groupStats(g,b).client))+
   kv('Firm · last fees',money(m.earned))+profit('Firm · last operating profit',m.earned-m.expense)+
   kv('Moved out of bank deposits',money(m.depositFlow??m.net-(m.contributions||0))):
   '<small>The parent can open a separate investment firm for $62,000.</small>';
 return `<div class="division46">${heading('Wealth management','Bank advice · Externally held assets',firmLink(g)+button('pane:team','Retail staff'))}
 ${stats(stat('Advised today',money(b.products.assets)),stat('Current capacity',money(f.capacity)),stat('M'+g.month+' projected',money(f.assets)),stat('Bank contribution',signed(net),prev?'M'+prev.month+' actual · '+signed(prev.net):'Before setup',tone(net)))}
 <div class="dGrid46"><section id="advice46" class="panel dData46">${balance}</section>
 <div class="dStack46">${data('Bank fees · M'+g.month+' estimate',kv('Monthly rate on serviced assets',(100*x.rate).toFixed(3)+'%')+
   kv('Advisory fees',money(estimates.wealthFees))+kv('Monthly support',money(-estimates.wealthCost))+
   profit('Contribution',net)+kv('Assets to break even',active?money(x.needed):'Program off')+kv('One-time setup',money(-setup))+
   sensitivity+
   '<small>Retail bankers advise $1.65m each. Staffed wealth centers add $900,000 each. Client balances stay outside deposits.</small>')}
 ${g.opts.groups?data('Parent investment firm',compareFirm+'<small>Custody can draw bank deposits. The firm earns its own fees and client assets stay separate from bank capital.</small><div>'+firmLink(g)+'</div>'):''}
 </div></div></div>`;
}
// An edit replaces just this decision. Never write working settings into
// the live bank, even when the player revisits a department from Review.
function bind(host,g,b,p,player,change,locked,company){
 if(!b||!host.querySelector('[data-div46],[data-num46]'))return;
 function stage(o,remove=false){
   const orders=[...p.industry||[]],i=orders.findIndex(v=>Industry.orderKey(v,g)===Industry.orderKey(o,g));
   if(i>=0)orders.splice(i,1,...(remove?[]:[o]));
   else if(!remove)orders.push(o);
   const error=Industry.validate(g,player,{...p,industry:orders});
   if(error){UI.toast(error);return}
   change({industry:orders.length?orders:undefined});
 }
 function handler(el,key,value){
   if(locked)return;
   const [area,k,city]=key.split('.');
   if(area==='order'||area==='remove')return stage({type:value},area==='remove'||!!group(p,value));
   if(area==='fund'){
     const input=host.querySelector('#divisionCash46');
     if(!input.reportValidity()||!Number.isSafeInteger(input.valueAsNumber))return;
     return stage({type:value,amount:input.valueAsNumber});
   }
   if(area==='policy'||area==='agency'||area==='strategy'||area==='firm'){
     const read=area==='policy'||area==='agency'?currentAgency:currentFirm;
     const o=read(g,b,p),old=read(g,b,{});
     const row=area==='policy'||area==='strategy'?o[area]:o;
     if(['lines','sell','markets'].includes(k)){
       const choices=k==='markets'?S.allMarkets:g.opts.nation?S.salesLines:S.lines;
       row[k]=choices.filter(x=>value==='all'||(x===value?!row[k].includes(x):row[k].includes(x)));
       if(k==='sell'&&!row[k].includes(o.kind))o.kind='All';
       if(k==='markets')o.retirement=row[k].includes('workplace');
     }else row[k]=typeof row[k]==='boolean'?value==='true':value;
     return stage(o,JSON.stringify(o)===JSON.stringify(old));
   }
   if(area==='partner'||area==='affiliates'){
     let patch;
     if(area==='partner'){
       const orders=[...(p.brandBids||[])],i=orders.findIndex(v=>v.company===company);
       const o=k==='pass'?{company,pass:true}:{company,product:k,tier:value};
       if(i>=0)orders.splice(i,1,...(k==='undo'?[]:[o]));
       else if(k!=='undo')orders.push(o);
       patch={brandBids:orders.length?orders:undefined};
     }else{
       const v={...p.affiliates,[k]:value};
       if(A.offer(b)[k]===value)delete v[k];
       patch={affiliates:empty(v)};
     }
     const issue=A.validate(g,b,{...p,...patch});
     if(issue&&k!=='undo'&&k!=='pass'){
       if(el.matches('input'))el.value=el.defaultValue;
       return UI.toast(issue);
     }
     return change(patch);
   }
   if(area==='advisory'){
     const v={...p.advisory,[k]:value};
     if(S.desk(b)[k]===value)delete v[k];
     return change({advisory:empty(v)});
   }
   if(area==='commerce'){
     const commerce={...p.commerce};
     if(k==='priority'){
       if(value===C.config(b))delete commerce.priority;
       else commerce.priority=value;
     }else{
       const cities={...commerce.cities},cityPlan={...C.config(b,p,city),[k]:value};
       if(JSON.stringify(cityPlan)===JSON.stringify(C.config(b,{},city)))delete cities[city];
       else cities[city]=cityPlan;
       if(empty(cities))commerce.cities=cities;else delete commerce.cities;
     }
     return change({commerce:empty(commerce)});
   }
 }
 for(const el of host.querySelectorAll('[data-div46],[data-num46]')){
   if(locked){el.disabled=true;continue}
   if(el.dataset.div46)el.onclick=()=>handler(el,el.dataset.div46,el.dataset.value);
   else{
     el.required=true;
     el.onchange=()=>{
       if(!el.reportValidity()||!Number.isSafeInteger(el.valueAsNumber)){
         el.value=el.defaultValue;return;
       }
       handler(el,el.dataset.num46,el.valueAsNumber);
     };
     el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}};
   }
 }
}
root.DivisionsUI={overview,contracts,rankings,connections,customer,signals,brandReview,parentRecap,groupLanding,insurance,investment,issuer,brandLines,cardClearing,advice,bind};
})(globalThis);
