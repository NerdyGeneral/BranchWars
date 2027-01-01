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
function route(id,g,b){
 const f=features[id];if(f)seat(g,b)[f.page]=f.key;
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
 const update=patch=>change({world:{...p.world,[id]:patch}});
 buttons[id]({g,b,p,s,path,value,change,update,render,draft:p.world?.[id]});
}
function outlook(g,b,p){
 const w=g.world,next=World49.cycle(g,g.month+1);
 const notes={jobs:'Wages and repayments',housing:'Home demand and collateral',stocks:'Client wealth and shares',confidence:'Spending and borrowing',trust:'Withdrawals and funding',credit:'Company refinancing',prices:'Fed decisions and costs',trade:'Exports and payments'};
 const rows=Object.entries(World49.labels).map(([k,title])=>{
   const v=w[k],v0=World49.normal[k],length=min(48,Math.abs(v-v0)*(k==='prices'?6:1.5)),neg=v<v0;
   return ['<strong>'+title+'</strong>',v+(k==='prices'?'%':''),'<div class="bar49"><i style="left:'+(neg?50-length:50)+'%;width:'+length+'%"></i></div>',notes[k]];
 });
 const leads=Links49.leads(g,b,Scale48.book(b)),r=Econ.forecast(g,b,p).national.connected.book.links;
 const local=Nation.regions.map((a,i)=>{const z=w.regions[i];return [esc(a.name),z.jobs,z.housing,z.demand]});
 const news=(w.headlines||[]).map(t=>'<p class="bullet49">'+esc(t)+'</p>').join('');
 return '<section class="headline49"><div><div class="upper">Economic report &nbsp; / &nbsp; Month '+g.month+'</div><h2>'+esc(g.phase)+'</h2><p>Fed rate '+w.rate.toFixed(2)+'% · Savings benchmark '+Links49.market(g).toFixed(2)+'% · Next rate estimate '+next.rate.toFixed(2)+'%</p></div>'+jump('pane:pricing','Review rates')+'</section>'+news+
 grid(panel('National conditions',table(['Indicator','Now','vs normal','Affects'],rows),'Normal is 100 for each index and 2% for inflation.'),
 panel('Regional conditions',table(['Region','Jobs','Homes','Demand'],local),'Local needs shape applications, payments and deposit growth.'))+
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
 const rows=Links49.fixes(g,b,p,12).map(r=>['<strong>'+esc(Scale48.sectionNames[r.s])+'</strong><small>'+esc(r.limit)+'</small>',esc(Scale48.teamNames[r.k]),cash(r.cost),r.change===null?'Unavailable':signed(r.change),btn('hire.'+r.s,'Raise target to '+r.n,false,!!r.error)]);
 return panel('Where another hire pays',table(['Business and limit','Add one','Monthly pay','Profit change','Draft order'],rows),'Estimated change over the next 12 months or to the campaign end, including hiring costs. The estimate holds public trends and leaves future events unknown.')+
 '<p class="hint">A negative result means the extra salary and hiring cost exceed expected new income over the forecast period. Check demand, capital and lending limits before expanding.</p>';
}
add('world','conditions','Conditions',outlook);
add('world','links','Company services',companies);
add('world','limits','Growth limits',limits);
buttons.hire=({b,p,path,change})=>{
 const [k]=path,f=Scale48.teamOf[k];
 change({scale:{...p.scale,[k]:{...p.scale?.[k],[f]:Scale48.config(b,p,k)[f]+1}}});
};
feature('links','Company services','world','links',({b,p,path,update,draft})=>{
 const [id,k]=path,list=Links49.settings(b,p)[id]||[];
 update({...draft,[id]:list.includes(k)?list.filter(t=>t!==k):[...list,k]});
},'Use World to follow jobs, lending, rates and trade. A savings rate below the benchmark drives away customers. Offer several services to each deposit client and compare the cost of hiring under Growth limits.');
function guide(){
 return Object.values(features).filter(f=>f.guide).map(f=>'<p><b>'+esc(f.title)+'</b> '+esc(f.guide)+'</p>').join('');
}
function summary(g,b,p){
 const totals=Econ.forecast(g,b,p).national.connected.totals;
 return '<div class="hint small"><b>Connected businesses</b> · '+signed(totals.fees+totals.interest-totals.losses-totals.overhead)+' net before funding · '+signed(totals.deposits)+' deposits · '+signed(totals.loans)+' loans</div>';
}
root.WorldUI={seat,features,frame,add,feature,act,guide,summary,route,esc,cash,num,signed,btn,jump,panel,table,metrics,grid,field,pick};
})(globalThis);
