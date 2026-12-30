/* A layout is a list of destinations, never a list of game commands.
   This catalog is shared by All tasks, the game shell and the layout editor.
   View names match the data-topic45 landmarks in the existing screens. */
(function(root){
'use strict';
const type='BranchWars.UI',version=1,slot='BranchWars.Remastered.UI.1';
const departments=[
 ['Bank','bank',[
   ['pane:pricing','Rates & growth','trend'],
   ['pane:treasury','Treasury','bank'],
   ['pane:cards','Credit cards','card'],
   ['pane:payments','Merchant services','terminal','boomtowns'],
   ['pane:insurance','Insurance','shield','groups'],
   ['pane:investment','Wealth','wealth'],
   ['pane:accounts','Statements','book'],
   ['page:compare','Compare plan','trend']
 ]],
 ['Markets','city',[
   ['page:city','Branch map','city'],
   ['page:country','U.S. map','globe','nation'],
   ['page:government','Government','capitol','nation'],
   ['page:districts','Districts','grid'],
   ['page:branches','Branch performance','chart'],
   ['page:opportunities','Opportunities','flag'],
   ['pane:development','City development','project','boomtowns']
 ]],
 ['Lending & risk','shield',[
   ['pane:loans','Loan mix','book'],
   ['pane:processing','Loan processing','desk'],
   ['pane:underwriting','Underwriting','shield'],
   ['pane:portfolio','Portfolio & collections','folder'],
   ['page:compliance','Capital & risk','shield']
 ]],
 ['Customers','companies',[
   ['page:firms','Companies','companies'],
   ['pane:street','Main Street','city','mainStreet'],
   ['pane:merchantBids','Merchant bids','terminal','boomtowns'],
   ['pane:affiliates','Affiliate cards','card','divisions'],
   ['pane:bidding','Auto-bidding','desk','mainStreet']
 ]],
 ['Operations','people',[
   ['pane:team','Bankers','people'],
   ['pane:careers','Careers & training','person'],
   ['pane:projects','Projects','project'],
   ['page:cashops','Cash & checks','van','nation'],
   ['pane:delegation','Limits & budgets','book'],
   ['pane:managers','Managers','desk']
 ]],
 ['Strategy','path',[
   ['pane:identity','Bank identity','bank'],
   ['pane:research','Research','path'],
   ['pane:marketing','Marketing','flag'],
   ['pane:outlook','Economy','chart'],
   ['page:board','Ownership & career','person']
 ]],
 ['Results','chart',[
   ['page:report','Monthly report','chart'],
   ['pane:overview','Divisions','grid','boomtowns'],
   ['page:past','Forecast history','clock'],
   ['page:history','Trends','trend'],
   ['page:rivals','Compare banks','compare'],
   ['page:rank','Standings','award']
 ]]
];
const tasks=departments.flatMap(([group,,rows])=>rows.map(([id,name,icon,rule])=>({id,name,icon,rule,group})));
const destinations=new Map(tasks.map(t=>[t.id,t]));
const extra={'page:manage':'All tasks','setup':'Campaign setup','review':'Monthly review'};
const route=id=>id.split('#')[0],view=id=>id.split('#')[1]||'';
const name=id=>view(id)||destinations.get(id)?.name||extra[id]||'Whole game';
const label=item=>item.label||name(item.id);
const path=id=>view(id)?name(route(id))+' → '+view(id):name(id);
const item=(id,label='')=>({id,label});
const section=(name,...ids)=>({name,links:ids.map(id=>item(id))});
function defaults(){
 return {sidebar:[
    section('Markets','page:city','page:country','page:government','page:firms'),
    section('Bank','pane:pricing','pane:treasury','pane:loans','pane:cards','pane:payments','pane:insurance','pane:investment'),
    section('Operations','pane:team','pane:projects','page:cashops','pane:research','pane:managers'),
    section('Results','page:report','page:rivals')
   ],
   dock:[item('page:city','Map'),item('pane:pricing','Rates'),item('page:report','Results')],
   tabs:{},positions:{sidebar:'left',bank:'right',figures:'top'},orders:{},comments:[]};
}
const views={
 'pane:pricing':['Rates & comparison','Accounts & services','Deposit products','Local offers','Balances & applications','Pricing & fit','Pricing presets'],
 'pane:treasury':['Cash & lending room','Maturities & stress tests','Funding & recovery'],
 'pane:payments':['Pricing & staff','Processing statement','Merchant coverage'],
 'pane:investment':['Investment firm','Wealth management'],
 'page:compliance':['Risk & corrective actions','Board assistance & exams'],
 'page:firms':['Company & credit','Service contracts'],
 'pane:team':['Assignments & time','Hiring & morale','Workload & coverage'],
 'pane:projects':['Technology & training','Construction','Existing offices'],
 'pane:research':['Research funding','Research tree','Combinations','Advanced research','Manager queue'],
 'page:report':['Profit & cash','Original forecast','Income & balances','News & orders'],
 'page:rank':['Victory progress','Competitive actions','Rival intelligence','Regional influence']
};
const native=task=>views[task]?.map(v=>item(task+'#'+v))||[item(task)];
const tabs=(layout,task)=>layout.tabs[task]||native(task);
const choices=tasks.flatMap(t=>[t.id,...(views[t.id]||[]).map(v=>t.id+'#'+v)]);
const screens=['setup','page:manage','review',...choices,'pane:projects#Digital projects'];
function allowed(id,g,b){
 const key=route(id),def=destinations.get(key);
 if(!def)return false;
 if(!b&&!['page:report','page:rank','page:board'].includes(key))return false;
 if(def.rule&&!g.opts[def.rule]||def.rule==='mainStreet'&&!g.opts.boomtowns)return false;
 if(id==='pane:investment#Investment firm'&&!g.opts.groups)return false;
 if(key==='page:report'&&view(id)){
   const last=g.history?.at(-1);
   if(!last?.month||!last.stats?.[b?.id]?.income)return false;
   if(view(id)==='Original forecast'&&!b.private?.outlooks?.some(r=>r.month===last.month))return false;
 }
 if(key==='page:rank'&&['Competitive actions','Rival intelligence'].includes(view(id))&&(!b||g.ranks.length<2))return false;
 return true;
}
// Only disjoint sets of peer controls move. Each set follows its own
// breakpoint rules. Unknown or partial groups retain the authored order.
const panels={
 figures:['Financial strip','*','.live45',['Profit','Above reserve','Capital','Risk','Retail capacity']],
 summary:['Bank snapshot','page:city','.bankrow45',['Capital','Risk','Deposits']],
 overview:['Map overview','page:city','.home45',['Bank snapshot','Profit & divisions','Briefing']],
 briefing:['Briefing','page:city','.brief45',['Monthly recap','Next action','Opening guide','Market news'],['.recap45','.action45','.guide43','.intel45']],
 rates:['Rates & comparison','pane:pricing#Rates & comparison','.pricegrid',['Rates & growth','Plan comparison']],
 services:['Account services','pane:pricing#Accounts & services','[data-topic45="Accounts & services"]',['Household banking','Business banking']],
 offers:['Deposit products','pane:pricing#Deposit products','[data-topic45="Deposit products"]',['Deposit offer','Product catalog']],
 flows:['Deposit activity','pane:pricing#Balances & applications','[data-topic45="Balances & applications"] > .g2',['Applications & upgrades','Household results']],
 adjustments:['Pricing & fit','pane:pricing#Pricing & fit','[data-topic45="Pricing & fit"] > .g2',['Account rate adjustments','Six-month interest bill']],
 presets:['Pricing presets','pane:pricing#Pricing presets','[data-topic45="Pricing presets"] .g3',['Deposit pricing','Lending standards','Capital strategy']],
 cards:['Card program','pane:cards','[data-topic45="Credit cards"]',['Issuer statement','National distribution','Card lineup','Interchange & partners','Monthly results'],['#issuer46','#nationalCards47','.card-plan','.dGrid46','.g2:not(.card-plan)']],
 cardTerms:['Card terms','pane:cards','.card-plan',['Credit cards','Card balance limit']],
 cardFees:['Purchase fees','pane:cards','[data-topic45="Credit cards"] .dGrid46',['Where the fee comes from','Affiliate cards']],
 treasury:['Cash & lending room','pane:treasury#Cash & lending room','[data-topic45="Cash & lending room"]',['Cash management','Lending room']],
 recovery:['Funding & recovery','pane:treasury#Funding & recovery','[data-topic45="Funding & recovery"] > .g2',['Clearing bank','Recovery options']],
 loanMix:['Loan mix','pane:loans','.work45 > .g2',['New loan mix','Balances & collections']],
 balances:['Loan balances','pane:loans','.work45 > .g2 > .stack:not(.panel)',['Current balances','Collections']],
 portfolio:['Portfolio','pane:portfolio','.work45 > .g2',['Loans by type','Portfolio health']],
 merchant:['Merchant operations','pane:payments#Pricing & staff','.merchantDesk45',['Payments Center & shops','Pricing & equipment']],
 processing:['Processing statement','pane:payments#Processing statement','#pay44-fees',['Processing statement','Settlement & pricing']],
 merchantBid:['Merchant bids','pane:merchantBids','.quoteBody46',['Merchant quote','Expected earnings']],
 affiliates:['Affiliate cards','pane:affiliates','.quoteBody46',['Brand offer','Affiliate manager']],
 insurance:['Insurance','pane:insurance','.division46 > .dGrid46',['Agency strategy','Funding & credentials']],
 firm:['Investment firm','pane:investment#Investment firm','[data-topic45="Investment firm"] .division46 > .dGrid46',['Firm strategy','Funding & earnings']],
 advice:['Wealth management','pane:investment#Wealth management','[data-topic45="Wealth management"]',['Advisory program','Advice by district']],
 wealth:['Advisory program','pane:investment#Wealth management','[data-topic45="Wealth management"] .division46 > .dGrid46',['Advisory services','Fees & investment firm']],
 authority:['Limits & budgets','pane:delegation','.work45 > .g2',['Department authority','Monthly budgets']],
 marketing:['Marketing','pane:marketing','#m43 > .g2',['Advertising & sponsorship','Campaign measures']],
 development:['City development','pane:development','.growth44',['City strategy','Next proposals','City projects'],['section:nth-of-type(1)','section:nth-of-type(2)','section:nth-of-type(3)']],
 ledger:['Statements','pane:accounts','.planning45',['Statements','Outlook']],
 compare:['Plan comparison','page:compare','.planning45',['Compare plan','Forecast & assumptions']],
 government:['Legislation','page:government','.laws47',['Federal','State']],
 cash:['Cash & checks','page:cashops','.ops47',['Cash processing','Check imaging','Cash logistics']],
 plans:['Lending desk','pane:processing','.loan-desk',['Loan processing','Processing center']],
 training:['Underwriting','pane:underwriting','.planning45',['Underwriting','Lending room']],
 risk:['Risk controls','page:compliance#Risk & corrective actions','[data-topic45="Risk & corrective actions"]',['Compliance risk','Corrective action']],
 exams:['Board & exams','page:compliance#Board assistance & exams','[data-topic45="Board assistance & exams"]',['Board assistance','Examination record']],
 hiring:['Hiring','pane:team#Hiring & morale','.bw-team',['Regular bankers','Employee morale']],
 work:['Workload','pane:team#Workload & coverage','[data-topic45="Workload & coverage"]',['Department workload','Staffing plan']],
 projects:['Construction','pane:projects#Construction','[data-topic45="Construction"] .g2',['Construction queue','Plan a project']],
 forecasting:['Forecast review','page:report#Original forecast','[data-topic45="Original forecast"] .g2',['Assumptions','Expected lending']],
 income:['Monthly figures','page:report#Income & balances','[data-topic45="Income & balances"] .g2',['Income','Changes since last month']],
 report:['Report','page:report#News & orders','[data-topic45="News & orders"]',['News','Closing position']],
 managers:['Auto-bidding','pane:bidding','.ms44-layout',['Auto-bidding','Bid report']],
 street:['Main Street','pane:street','.ms44-summary',['Main Street','Small businesses']],
 rivals:['Compare banks','page:rivals','.rivalGrid45',['Chart','Competitor']]
};
const order=(layout,key)=>layout.orders[key]||panels[key][3].map((_,i)=>i);
const anchor=(task,topic)=>views[task]?.includes(topic)?task+'#'+topic:task;
const positions={sidebar:['left','right'],bank:['left','right'],figures:['top','bottom']};
const modes={sidebar:'Sidebar',bank:'Map financial panel',figures:'Financial strip'};
function arrange(host,layout,preview=false){
 const shell=host.querySelector('.shell45');
 if(shell){
   shell.dataset.sidebar=layout.positions.sidebar;
   shell.dataset.bank=layout.positions.bank;
   shell.dataset.figures=layout.positions.figures;
 }
 const screen=host.querySelector('.work45')?.dataset.route;
 for(const key of preview?Object.keys(panels):Object.keys(layout.orders)){
   const [,target,selector,labels,match]=panels[key];
   if(target!=='*'&&route(target)!==screen)continue;
   const holder=host.querySelector(selector);
   if(!holder)continue;
   // The multi-city selector stays above every development panel.
   const children=[...holder.children].filter(el=>key!=='development'||!el.classList.contains('chiprow'));
   const blocks=match?match.map(sel=>children.find(n=>n.matches(sel))):children;
   if(blocks.length!==labels.length||new Set(blocks.filter(Boolean)).size!==children.length)continue;
   if(preview)blocks.forEach((el,i)=>{if(el)el.dataset.moveBlock=key+':'+i});
   if(layout.orders[key]){
     holder.dataset.layoutOrder=key;
     for(const n of layout.orders[key])if(blocks[n])holder.append(blocks[n]);
   }
 }
}
const limits={sections:12,shortcuts:64,tabs:12,comments:100,message:1600,label:32,dock:12,bytes:1500000};
const kinds=['Suggestion','Problem','Question'];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=value=>JSON.parse(JSON.stringify(value));
const check=(ok,message='This layout is incomplete or damaged.')=>{if(!ok)throw Error(message)};
function record(a){
 check(a&&typeof a==='object'&&!Array.isArray(a));
 return a;
}
function string(a,max,empty=false){
 check(typeof a==='string'&&a.length<=max&&(empty||a.trim())&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(a),'Check the text and label lengths in this file.');
 return a;
}
function list(a,n,least=0){
 check(Array.isArray(a)&&a.length>=least&&a.length<=n);
 return a;
}
function unique(items,key){
 check(new Set(items.map(key)).size===items.length,'Each shortcut or tab can only appear once in its list.');
}
function links(a,n,min=0,dock=false){
 const items=list(a,n,min).map(x=>{
   check(choices.includes(record(x).id),'A shortcut points to an unknown screen.');
   const value=string(x.label, dock?limits.dock:limits.label,true).trim();
   if(dock)check((value||name(x.id)).length<=limits.dock,'Choose a shorter phone label.');
   return item(x.id,value);
 });
 unique(items,x=>x.id);
 return items;
}
function comment(x){
 check(screens.includes(record(x).screen)&&['desktop','phone'].includes(x.device)&&kinds.includes(x.kind));
 const result={screen:x.screen,device:x.device,kind:x.kind,text:string(x.text,limits.message).trim()};
 if(x.host){check(destinations.has(x.host)&&route(x.screen)!==x.host);result.host=x.host}
 if(x.pin){
   const p=record(x.pin);
   for(const v of [p.x,p.y])check(Number.isFinite(v)&&v>=0&&v<=1);
   check(Number.isInteger(p.index)&&p.index>=0&&p.index<50000);
   result.pin={key:string(p.key,180),index:p.index,label:string(p.label,100),x:p.x,y:p.y};
 }
 return result;
}
// Rebuild each field from an allowlist. Imported text is never used as
// HTML, a CSS selector, a command or the key of an arbitrary game object.
function validate(raw){
 const data=record(raw),layout=defaults();
 layout.sidebar=list(data.sidebar,limits.sections,1).map(g=>({
   name:string(record(g).name,limits.label).trim(),links:links(g.links,limits.shortcuts)
 }));
 const all=layout.sidebar.flatMap(s=>s.links);
 check(all.length<=limits.shortcuts,'Too many sidebar shortcuts.');
 unique(all,x=>x.id);
 layout.dock=links(data.dock,3,3,true);
 for(const [id,rows] of Object.entries(record(data.tabs))){
   check(destinations.has(id),'This file contains an unknown workspace.');
   const items=links(rows,limits.tabs,1),own=native(id);
   check(own.every(x=>items.some(y=>y.id===x.id))&&items.every(x=>route(x.id)!==id||own.some(y=>y.id===x.id)),
     'Each original view must stay accessible.');
   if(!equal(items,own))layout.tabs[id]=items;
 }
 for(const [id,options] of Object.entries(positions)){
   const v=record(data.positions)[id];
   check(options.includes(v));
   layout.positions[id]=v;
 }
 for(const [key,a] of Object.entries(record(data.orders))){
   check(Object.hasOwn(panels,key),'This layout has a panel the game cannot move.');
   const slots=order(defaults(),key);
   check(list(a,slots.length).length===slots.length&&slots.every(i=>a.includes(i)),'A panel is missing or duplicated.');
   if(!equal(a,slots))layout.orders[key]=a.slice();
 }
 layout.comments=list(data.comments,limits.comments).map(comment);
 return layout;
}
function changes(layout){
 const original=defaults(),summary=[];
 const labels=items=>items.map(x=>x.label&&x.label!==name(x.id)?x.label+' ('+path(x.id)+')':path(x.id)).join(' · ');
 for(const [key,v] of Object.entries(layout.positions))if(v!==original.positions[key])summary.push(modes[key]+' on the '+v);
 if(!equal(layout.sidebar,original.sidebar)){
   const present=new Set(layout.sidebar.flatMap(s=>s.links.map(x=>x.id)));
   const unpin=original.sidebar.flatMap(s=>s.links).filter(x=>!present.has(x.id));
   if(unpin.length)summary.push('Remove from sidebar — '+labels(unpin));
   if(!equal(layout.sidebar.map(s=>s.name),original.sidebar.map(s=>s.name)))
     summary.push('Sidebar groups — '+layout.sidebar.map(s=>s.name).join(' → '));
   layout.sidebar.forEach((s,i)=>{
     if(!original.sidebar.some(x=>equal(x,s)))summary.push('Section '+(i+1)+' · '+s.name+' — '+(labels(s.links)||'empty'));
   });
 }
 if(!equal(layout.dock,original.dock))summary.push('Phone shortcuts — '+labels(layout.dock));
 for(const [task,rows] of Object.entries(layout.tabs))summary.push(name(task)+' tabs — '+labels(rows));
 for(const [key,slots] of Object.entries(layout.orders))summary.push(panels[key][0]+' order — '+slots.map(i=>panels[key][3][i]).join(' → '));
 return summary;
}
function file(value){
 const {comments,...layout}=validate(value);
 return {type,version,game:'Branch Wars · Core IIII 4.7',changes:changes(layout),layout,
   comments:comments.map((c,i)=>({...c,number:i+1,location:path(c.screen),...(c.host?{linkedFrom:name(c.host)}:{})}))};
}
function decode(text){
 check(typeof text==='string'&&text.length<=limits.bytes,'Choose a UI export under 1.5 MB.');
 let data;
 try{data=JSON.parse(text)}catch{throw Error('This is not readable JSON. Choose an exported UI file.')}
 check(data?.type===type,'Choose a Branch Wars UI export. Use Open save for a campaign.');
 check(data.version===version,'This UI file needs a different version of the customizer.');
 return validate({...record(data.layout),comments:data.comments});
}
function brief(value){
 const {changes,comments,game}=file(value);
 return [game+' · UI feedback',...changes.map(s=>'• '+s),
   ...comments.map(c=>c.number+'. '+c.kind+' · '+c.device+' · '+c.location+(c.linkedFrom?' (tab in '+c.linkedFrom+')':'')+(c.pin?' → '+c.pin.label:'')+'\n'+c.text)].join('\n');
}
function load(){
 try{const raw=localStorage.getItem(slot);return raw?decode(raw):defaults()}catch{return defaults()}
}
function save(layout){
 try{
   if(equal(layout,defaults()))localStorage.removeItem(slot);
   else localStorage.setItem(slot,JSON.stringify(file(layout)));
   return true;
 }catch{return false}
}
root.BWLayout={slot,type,departments,tasks,destinations,views,choices,screens,native,route,view,anchor,name,label,path,item,defaults,tabs,allowed,
   panels,order,positions,modes,arrange,kinds,limits,clone,equal,validate,changes,brief,file,decode,load,save};
})(globalThis);
