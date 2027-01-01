/* Local navigation belongs to the seat. All orders use the normal draft,
   review, undo and save paths, including orders entered from a linked screen. */
(function(root){
'use strict';
const {min,max,round}=Math,esc=s=>UI.esc(String(s)),cash=n=>Scale48.cash(n),num=n=>round(n).toLocaleString('en-US');
const signed=n=>(n>0?'+':'')+cash(n);
const state=new Map(),pages={},features={},buttons={};
function seat(g,b){
 const id=g.id+'/'+(g.privateSeat||'')+'/'+b.id;
 if(!state.has(id))state.set(id,{});
 return state.get(id);
}
const btn=(key,label,active=false,disabled=false)=>'<button type="button" data-act="w49:'+esc(key)+'" class="'+(active?'on':'')+'" aria-pressed="'+!!active+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const jump=(route,label)=>'<button type="button" data-act="'+esc(route)+'">'+esc(label)+'</button>';
const panel=(title,html,subtitle='')=>'<section class="panel stack"><h3>'+esc(title)+'</h3>'+(subtitle?'<p class="sub49">'+esc(subtitle)+'</p>':'')+html+'</section>';
const table=(heading,body)=>'<div class="ledger49"><table><thead><tr>'+heading.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const metrics=rows=>'<div class="meters49">'+rows.map(([k,v,desc])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b>'+(desc?'<small>'+esc(desc)+'</small>':'')+'</div>').join('')+'</div>';
const grid=(...sections)=>'<div class="split49">'+sections.join('')+'</div>';
const field=(key,title,value,lo,hi,step=1)=>'<label>'+esc(title)+'<input type="number" data-w49="'+esc(key)+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+esc(value)+'"></label>';
const pick=(key,title,value,options)=>'<label>'+esc(title)+'<select data-w49="'+esc(key)+'">'+Object.entries(options).map(([k,t])=>'<option value="'+esc(k)+'" '+(String(value)===k?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
function add(page,key,label,fn){
 const group=pages[page]??={};
 group[key]={label,fn};
}
function feature(id,title,page,key,handler,guide){
 features[id]={title,page,key,guide};buttons[id]=handler;
}
function frame(page,g,b,p){
 const s=seat(g,b),items=pages[page],active=Object.hasOwn(items,s[page])?s[page]:Object.keys(items)[0];
 const tabs=Object.entries(items).map(([k,v])=>btn('tab.'+page+'.'+k,v.label,active===k)).join('');
 return '<div class="world49 stack" data-world-page="'+page+'"><nav class="switch49" aria-label="'+esc(page)+' sections">'+tabs+'</nav>'+items[active].fn(g,b,p,s)+'</div>';
}
// Review text is escaped by the same order renderer as every other decision.
function describe(g,b,p,id){
 const v=p.world[id],lines=[],bank=k=>g.banks.find(z=>z.id===k)?.name||'Bank';
 const group=(what,text)=>lines.push(what+' · '+text);
 const yn=x=>x?'on':'off',money=World49.money;
 const title=k=>Scale48.sectionNames[k]||k;
 const setting=(names,values)=>{
   for(const [k,n] of Object.entries(values))group(names[k]?.[0]||k,typeof n==='boolean'?yn(n):num(n));
 };
 switch(id){
   case 'desk':{
     if(v.total!==undefined)group('Total bid limit',money(v.total));
     for(const k of Object.keys(v.rules||{})){
       const r=Bids49.rule(b,p,k);
       group(Bids49.kinds[k],Bids49.choices(k)[r.mode]+', '+money(r.budget)+' limit, '+r.odds+'% minimum odds, '+money(r.minimum)+' minimum return');
     }
     break;
   }
   case 'links':
     for(const [company,list] of Object.entries(v))group(g.companies.find(c=>c.id===company)?.name||'Company',list.map(k=>Products.plans[k]?.[0]).join(', ')||'Remove add-ons');
     break;
   case 'safety':
     if(v.action==='rescue')group('Request public capital',money(Events49.support(b))+' with pay, dividend and lending conditions');
     if(v.action==='repay')group('Repay public capital',money(b.private.world.rescue));
     if(v.relief!==undefined)group('Emergency lending',yn(v.relief));
     break;
   case 'regional':
     for(const [i,row] of Object.entries(v)){
       const z=Regions49.plan(b,p,+i);
       group(Nation.regions[i].name,[z.next+' bankers this month',row.move?'transfer '+row.move+' from home for '+money(row.move*6000):'',z.auto?'automatic, up to '+z.staffLimit:'target '+z.team,z.lend?money(z.budget)+' loan limit':'no new loans','training '+yn(z.train)].filter(Boolean).join(', '));
     }
     break;
   case 'towns':
     group(Nation.cities[v.town]?.name||'City','Propose a project in '+(g.districts[Towns49.home(g).indexOf(v.town)*6+v.district]?.name||'the district')+' for $3,000');
     break;
   case 'diplomacy':group(bank(v.target),v.kind==='truce'?'Offer a six-month truce':'Propose joint financing');break;
   case 'international':
     for(const [i,k] of Object.entries(v)){
       const fee=Global49.fee(b.private.world.routes[i].mode,k);
       group(Global49.routes[i][0],Global49.terms[k]+(fee?', '+money(fee)+' setup':''));
     }
     break;
   case 'channels':setting(Partners49.channels,v);break;
   case 'advice':setting(Wealth49.options,v);break;
   case 'services':
     setting(Services49.catalog,v.lines||{});
     for(const [k,z] of Object.entries(v.teams||{}))group(Services49.specialists[k][0],z.auto?'Automatic, up to '+z.count:num(z.count));
     if(v.sell)group('Sell performing mortgages',money(v.sell)+' principal');
     break;
   case 'leaders':
     for(const [k,z] of Object.entries(v.rules||{}))group(title(k),People49.modes[z.mode]+', '+money(z.budget)+' budget');
     for(const [k,z] of Object.entries(v.raise||{}))group(title(k),money(z)+' monthly raise');
     if(v.recruit)group('Recruit from '+bank(v.recruit.bank),title(v.recruit.line)+' · '+money(v.recruit.raise)+' monthly raise');
     if(v.action)lines.push(People49.conduct[v.action]);
     if(v.audit)lines.push('Disclose open cases and recognize deferred losses');
     break;
 }
 return lines.join(' / ')||'Return to existing instructions';
}
function clean(patch){
 if(!patch||typeof patch!=='object'||Array.isArray(patch))return patch;
 const v={};
 for(const [k,z] of Object.entries(patch)){
   const a=clean(z);
   if(a!==undefined)v[k]=a;
 }
 return Object.keys(v).length?v:undefined;
}
function prepareDraft(patch){
 if(patch.bids&&!patch.bids.length)patch.bids=undefined;
 if(!patch.world)return patch;
 const world=clean(patch.world);
 if(world?.leaders?.audit===false)delete world.leaders.audit;
 if(!world?.services?.sell&&world?.services)delete world.services.sell;
 if(world?.safety?.action==='none')delete world.safety.action;
 patch.world=clean(world);
 return patch;
}
function tenders(g,b,p){
 const v=p.world?.desk?.offers;if(!v)return [];
 const list=new Map(Bids49.offers(g,b,p,'contracts').map(o=>[o.id,o]));
 return Object.entries(v).map(([id,t])=>{
   const o=list.get(id),gift=o?.kind==='project',cost=o?Bids49.cost(o,t):0;
   const parts=[t.share!=null?t.share+'% share':'',t.rate!=null?t.rate+'% rate':'',
     t.price?World49.money(t.price)+(gift?' community gift':' offer'):'',
     cost>t.price?World49.money(cost)+' committed':'',!o?'No longer available':''];
   const offers={...v};delete offers[id];
   const world={...p.world,desk:{...p.world.desk,offers}};
   if(gift&&world.leaders?.action==='bribe'&&!Object.keys(offers).some(key=>key.startsWith('build-'))){
     parts.push('Undo also cancels the bribe');
     world.leaders={...world.leaders};delete world.leaders.action;
   }
   return {id,kind:o?.kind,title:o?.name||id,detail:parts.filter(Boolean).join(' · ')||'Bid at no upfront cost',
     undo:()=>prepareDraft({world})};
 });
}
function undo(p,id){
 if(id==='desk')return prepareDraft({world:{...p.world,desk:{offers:p.world.desk.offers}}});
 const world={...p.world};
 delete world[id];
 const paired=id==='regional'&&Object.values(p.world.regional).some(r=>r.move);
 return prepareDraft({world,...(paired?{hire:undefined}:{})});
}
function route(id,g,b,p={},kind=''){
 const f=features[id],s=seat(g,b),v=p.world?.[id]||{};
 if(f)s[f.page]=f.key;
 if(id==='services'){
   if(v.sell)s.services='mortgages';
   else if(v.teams)s.services='underwriting';
   else if(v.lines){
     const key=Object.keys(v.lines).at(-1);
     s.serviceGroup=Object.keys(Services49.groups).find(k=>Services49.groups[k][1].includes(key));
   }
 }else if(id==='leaders'){
   if(v.audit||v.action)s.people='conduct';
   else if(v.recruit)s.people='recruit';
 }else if(id==='desk'){
   s.category=kind||Object.keys(v.rules||{}).at(-1)||s.category;
 }else if(id==='regional'&&Object.keys(v).length)s.region=Number(Object.keys(v).at(-1));
 else if(id==='towns')s.town=v.town;
 else if(id==='diplomacy')s.rival=v.target;
 return ({world:'pane:outlook',bids:'page:opportunities',cities:'pane:development',people:'pane:people49',services:'pane:services49'})[f?.page]||'pane:outlook';
}
function act(g,b,p,change,key,value,render,navigate){
 const [id,...path]=key.split('.'),s=seat(g,b);
 if(id==='tender'&&Object.hasOwn(Bids49.kinds,path[0])){s.category=path[0];s.bids='book';return navigate('bidding')}
 if(id==='goto'&&pages[path[0]]?.[path[1]]){
   s[path[0]]=path[1];return navigate(({world:'outlook',cities:'development',services:'services49',people:'people49',bids:'bidding'})[path[0]]);
 }
 if(id==='tab'){s[path[0]]=path[1];return render()}
 if(!buttons[id])return;
 const submit=patch=>change(prepareDraft(patch));
 const update=patch=>submit({world:{...p.world,[id]:patch}});
 buttons[id]({g,b,p,s,path,value,change:submit,update,render,draft:p.world?.[id]});
}
function trend(w,k){
 const data=[...w.history.slice(-11).map(c=>c.values?.[k]).filter(Number.isFinite),w[k]];
 const baseline=World49.normal[k],length=min(48,Math.abs(w[k]-baseline)*(k==='prices'?6:1.5)),neg=w[k]<baseline;
 if(data.length<2)return '<div class="bar49"><i style="left:'+(neg?50-length:50)+'%;width:'+length+'%"></i></div>';
 const high=max(baseline+(k==='prices'?.5:1),...data),low=min(baseline-(k==='prices'?.5:1),...data);
 const y=v=>(2+21*(high-v)/(high-low)).toFixed(1);
 const path=data.map((v,i)=>(i?'L':'M')+(i*77/(data.length-1)+2).toFixed(1)+' '+y(v)).join(' ');
 const delta=round((data.at(-1)-data.at(-2))*10)/10;
 const label=World49.labels[k]+' from '+data[0]+' to '+data.at(-1)+' over '+(data.length-1)+' months';
 return '<div class="trend49"><svg viewBox="0 0 82 25" role="img" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title><path d="M1 '+y(baseline)+' H81" stroke="#afbfbe" stroke-dasharray="3 2"/><path d="'+path+'" fill="none" stroke="'+(neg&&k!=='prices'||!neg&&k==='prices'?'#ac5b2c':'#177965')+'" stroke-width="1.8"/><circle fill="#123b47" r="2.2" cx="79" cy="'+y(w[k])+'"/></svg><span>'+(delta>0?'+':'')+delta.toFixed(1)+'</span></div>';
}
function report(g,b,f){
 const old=g.world.history.find(a=>a.month===f.month)?.values;
 const now=g.world.history.find(a=>a.month===f.month+1)?.values||(g.month===f.month+1?g.world:null);
 const shifts=old&&now?Object.keys(World49.normal).map(k=>[k,round((now[k]-old[k])*10)/10])
   .filter(([,v])=>v).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3):[];
 const lines=f.events.filter(e=>e.bank===b.id&&e.kind==='receipt'&&/^(Payroll for |Regional lending|Divisions · |International|Partner|Business|Wealth|Mortgage|Specialist)/.test(e.text));
 const news=f.events.filter(e=>!e.bank&&['market','risk','jobs'].includes(e.kind)).slice(-3);
 if(!lines.length&&!news.length&&!shifts.length)return '';
 const effects=shifts.map(([k,n])=>World49.labels[k]+' '+(n>0?'+':'')+n.toFixed(1)+(k==='prices'?' pp':'')).join(' · ');
 return '<section class="panel stack"><h3>Customers and markets</h3>'+(effects?'<div class="hint">'+esc(effects)+' since the opening of month '+f.month+'</div>':'')+
   [...lines.slice(0,4),...news].map(e=>'<div>'+esc(e.text)+'</div>').join('')+jump('pane:outlook','Open World')+'</section>';
}
buttons.market=({path,s,render})=>{s.region=+path[0];s.world='regional';render()};
function outlook(g,b,p){
 const w=g.world,next=World49.cycle(g,g.month+1);
 const notes={jobs:'Wages and repayments',housing:'Home demand and collateral',stocks:'Client wealth and shares',confidence:'Spending and borrowing',trust:'Withdrawals and funding',credit:'Company refinancing',prices:'Fed decisions and costs',trade:'Exports and payments'};
 const rows=Object.entries(World49.labels).map(([k,title])=>{
   const v=w[k];
   return ['<strong>'+title+'</strong>',v+(k==='prices'?'%':''),trend(w,k),notes[k]];
 });
 const leads=Links49.leads(g,b,Scale48.book(b)),r=Econ.forecast(g,b,p).national.connected.book.links;
 const local=Nation.regions.map((a,i)=>{const z=w.regions[i];return ['<button type="button" class="region49" data-act="w49:market.'+i+'">'+esc(a.name)+'</button>',z.jobs,z.housing,z.demand]});
 const news=(w.headlines||[]).map(t=>'<p class="bullet49">'+esc(t)+'</p>').join('');
 return '<section class="headline49"><div><div class="upper">Economic report &nbsp; / &nbsp; Month '+g.month+'</div><h2>'+esc(g.phase)+'</h2><p>Fed rate '+w.rate.toFixed(2)+'% · Savings benchmark '+Links49.market(g).toFixed(2)+'% · Next rate estimate '+next.rate.toFixed(2)+'%</p></div>'+jump('pane:pricing','Review rates')+'</section>'+news+
 grid(panel('National conditions',table(['Indicator','Now',w.history.at(-1)?.values?'Trend · Δ month':'vs normal','Affects'],rows),w.history.at(-1)?.values?'Up to 12 months. Dashes mark 100, or 2% for inflation.':'Normal is 100 for each index and 2% for inflation.'),
 panel('Regional conditions',table(['Region','Jobs','Homes','Demand'],local),'Select a region to review its staffing, deposits and loans.'))+
 panel('Your customer relationships',metrics([['Linked deposits',cash(r.deposits),signed(r.change)+' expected'],['Payroll',num(r.payroll)+' firms',num(leads.workers)+' company employees'],['Merchant leads',num(r.shops),'From existing clients'],['Insurance leads',num(r.cover),'Before pricing and demand']])+
 '<div class="chiprow">'+btn('tab.world.links','Offer company services')+btn('tab.world.limits','Compare capacity')+jump('page:compare','Forecast cash flow')+'</div>');
}
function companies(g,b,p){
 const clients=g.companies.filter(c=>c.deposit===b.id&&c.status!=='Closed'),report=Products.serviceReport(g,b,p);
 const selected=Links49.settings(b,p);
 const rows=clients.map(c=>{
   const a=report.info[c.id];
   const buttons=Links49.extras.map(k=>btn('links.'+c.id+'.'+k,Products.plans[k][0],a.list.includes(k),!!(k==='treasury'&&c.treasury)||a.plan===k)).join('');
   return [esc(c.name),'<div class="chiprow">'+buttons+'</div>',round(a.coverage*100)+'%',cash(a.revenue)];
 });
 return panel('Services for deposit clients',metrics([['Company contracts',report.held],['Add-on capacity used',report.reserved+' slots'],['Total service capacity',report.slots+' slots'],['Estimated fees',cash(report.employerFees)]])+
 (rows.length?table(['Client','Add services','Coverage','Fees'],rows):'<p>Win a company deposit contract to offer additional services.</p>')+
 '<p>Payroll brings workers to your branch. Credit lines and equipment finance earn a referral fee only when the right loan opens. Existing primary plans are set in Companies. Independent treasury contracts already include treasury service.</p><div class="chiprow">'+jump('page:firms','Companies')+jump('pane:team','Assign service staff')+'</div>');
}
function limits(g,b,p){
 const options=Links49.fixes(g,b,p,12);
 if(!options.length)return panel('Growth limits','<p>Resolve the current draft warning to compare alternatives.</p>'+jump('review','Review this month'));
 const months=options[0].months,quarter=months>3;
 const gain=v=>v===null?'Unavailable':'<strong class="'+(v<0?'loss49':'gain49')+'">'+signed(v)+'</strong>';
 const rows=options.map(r=>['<strong>'+esc(Scale48.sectionNames[r.s])+'</strong><small>'+esc(r.limit)+'</small>',esc(r.name),cash(r.cost)+(r.setup?'<small>'+cash(r.setup)+' to hire</small>':''),...(quarter?[gain(r.quarter)]:[]),gain(r.change),btn('hire.'+r.s,'Draft',false,!!r.error)]);
 return panel('Growth limits',table(['Business and limit','One change','Added cost / mo.',...(quarter?['Profit · 3 mo.']:[]),'Profit · '+months+' mo.','Action'],rows),'Each profit figure shows the cumulative change from your draft, including payroll and hiring costs.')+
 '<p class="hint">The cost column shows fixed spending. Profit includes customer referrals, funding costs, expected company commissions and credit losses. Rivals can win the same customers. New events can change these estimates.</p>';
}
add('world','conditions','Conditions',outlook);
add('world','links','Company services',companies);
add('world','limits','Growth limits',limits);
buttons.hire=({g,b,p,path,change})=>{
 const [k]=path,limit=Outlook.commitment(g,b,p).national[k].limit.join(', ');
 const fix=Links49.fix(g,b,p,k)(limit);
 change({scale:{...p.scale,[k]:{...p.scale?.[k],...fix.fields}}});
};
feature('links','Company services','world','links',({b,p,path,update,draft})=>{
 const [id,k]=path,list=Links49.settings(b,p)[id]||[];
 update({...draft,[id]:list.includes(k)?list.filter(t=>t!==k):[...list,k]});
},'Use World to follow jobs, lending, rates and trade. A savings rate below the benchmark drives away customers. Offer several services to each deposit client and compare the cost of hiring under Growth limits.');
function alerts(g,b,p){
 const x=b.private.world,h=x.leadership,d=p.world?.leaders,r=[],event=g.world.event;
 if(b.trust<67)r.push(['Bank trust · '+b.trust+'/100','Large depositors are moving money. Check reserves and compare other banks.','w49:goto.world.safety','Review funding']);
 if(event?.phase==='impact')r.push([Events49.deck[event.id][0],Events49.deck[event.id][2]+' Check the recovery outlook before you lend.','w49:goto.world.risks','See the impact']);
 const failed=g.banks.find(z=>z.active&&z.id!==b.id&&z.receivership);
 if(failed)r.push([failed.name+' is in resolution','The bank and its portfolios are up for sale until this month closes.','w49:tender.failure','Compare bids']);
 const offers=Object.entries(h.offers).filter(([k])=>!d?.raise?.[k]);
 if(offers.length)r.push(['Rival job offer',offers[0][1].name+' may leave at the next close. Review pay and loyalty.','w49:goto.people.heads','Review offer']);
 if(x.advisory.leaving&&!(p.world?.advice?.retain??x.settings.advice.retain))r.push(['Adviser departure','A '+x.advisory.leaving+' adviser plans to leave with clients at the next close.','w49:goto.services.advice','Review retention']);
 if((h.investigation||h.fine)&&!d?.audit)r.push([h.fine?'Penalty due':'Investigation open',h.fine?cash(h.fine)+' in fines are due.':'An investigation could cost you staff, trust and cash.','w49:goto.people.conduct','Inspect case']);
 const request=Object.entries(h.heads).find(([k,a])=>a.request&&!(d?.raise?.[k]>=a.request));
 if(request)r.push(['Executive pay request',request[1].name+' requested another '+cash(request[1].request)+' per month. Delays reduce loyalty.','w49:goto.people.heads','Review pay']);
 const proposed=Bids49.propose(g,b,p,'suggest');
 if(proposed!==p){
   const match=Bids49.offers(g,b,p).find(o=>Bids49.current(proposed,o)&&!Bids49.current(p,o));
   if(match)r.push(['Suggested bids available','Check terms and costs before adding these offers to your draft.','w49:tender.'+match.kind,'Review suggestions']);
 }
 return r;
}
function guide(){
 return '<p><b>Your first month</b> Check the savings benchmark in World. Compare a staffing change in Growth limits, then open the Bid desk and choose your terms. Review cash and expected profit before you close. Next month, open the report to see what changed.</p>'+Object.values(features).filter(f=>f.guide).map(f=>'<p><b>'+esc(f.title)+'</b> '+esc(f.guide)+'</p>').join('');
}
function summary(g,b,p){
 const {totals,book}=Econ.forecast(g,b,p).national.connected;
 const offers=Bids49.offers(g,b,p).filter(o=>Bids49.current(p,o));
 const committed=World49.sum(offers,o=>Bids49.cost(o,Bids49.current(p,o)));
 const setup=World49.sum(offers,o=>o.bid?0:Bids49.current(p,o)?.price||0);
 const rows=Object.entries(book).map(([id,r])=>[features[id]?.title||id,(r.fees||0)+(r.interest||0)-(r.losses||0)-(r.overhead||0)])
   .filter(([,v])=>v).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 return '<div class="hint small"><b>Connected businesses</b> · '+signed(totals.fees+totals.interest-totals.losses-totals.overhead)+' net before funding · '+signed(totals.deposits)+' deposits · '+signed(totals.loans-(book.services?.sold||0))+' loans'+
   (rows.length?'<details><summary>Monthly income by activity</summary>'+rows.map(([t,v])=>'<div>'+esc(t)+' · '+signed(v)+'</div>').join('')+'</details>':'')+
   (offers.length?'<p><b>'+offers.length+' open bid'+(offers.length===1?'':'s')+'</b> · '+cash(committed)+' if all win, including '+cash(setup)+' in offers and gifts. The forecast cannot guarantee awards.</p>':'')+'</div>';
}
root.WorldUI={alerts,tenders,report,describe,prepareDraft,undo,seat,features,frame,add,feature,act,guide,summary,route,esc,cash,num,signed,btn,jump,panel,table,metrics,grid,field,pick};
})(globalThis);
