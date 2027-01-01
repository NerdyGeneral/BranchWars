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
   ['pane:services49','Partners & services','globe','world'],
   ['pane:accounts','Statements','book'],
   ['page:compare','Compare plan','trend']
 ]],
 ['Markets','city',[
   ['page:city','Branch map','city'],
   ['page:country','U.S. map','globe','nation'],
   ['page:government','Government','capitol','nation'],
   ['pane:rules48','Exams & community','shield','scale'],
   ['page:districts','Districts','grid'],
   ['page:branches','Branch performance','chart'],
   ['page:opportunities','Opportunities','flag'],
   ['pane:development','City development','project','boomtowns']
 ]],
 ['Lending & risk','shield',[
   ['pane:loans','Loan mix','book'],
   ['pane:processing','Processing & underwriting','desk'],
   ['pane:portfolio','Portfolio & collections','folder'],
   ['page:compliance','Capital & risk','shield']
 ]],
 ['Customers','companies',[
   ['page:firms','Companies','companies'],
   ['pane:firms48','Small businesses','globe','scale'],
   ['pane:street','Main Street','city','mainStreet'],
   ['pane:merchantBids','Merchant deals','terminal','boomtowns'],
   ['pane:affiliates','Card deals','card','divisions'],
   ['pane:bidding','Auto-bidding','desk','mainStreet']
 ]],
 ['Operations','people',[
   ['pane:team','Bankers','people'],
   ['pane:people49','Leadership','person','world'],
   ['pane:careers','Careers & training','person'],
   ['pane:projects','Projects','project'],
   ['page:cashops','Cash & checks','van','nation'],
   ['pane:delegation','Limits & budgets','book'],
   ['pane:managers','Managers','desk']
 ]],
 ['Strategy','path',[
   ['pane:identity','Bank identity','bank'],
   ['pane:research','Research','path'],
   ['pane:labs48','National research','globe','scale'],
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
    section('Markets','page:city','page:country','page:government','pane:outlook'),
    section('Business','page:firms','pane:street','pane:bidding','pane:development','pane:services49'),
    section('Bank','pane:pricing','pane:treasury','pane:loans','pane:cards','pane:payments','pane:insurance','pane:investment'),
    section('Operations','pane:team','pane:people49','pane:projects','page:cashops','pane:research','pane:managers'),
    section('Results','page:report','page:rank','page:rivals')
   ],
   tabs:{},positions:{sidebar:'left',bank:'right',figures:'top'},orders:{},comments:[]};
}
const views={
 'pane:pricing':['Rates & comparison','Accounts & services','Deposit products','Local offers','Balances & applications','Pricing & fit','Pricing presets'],
 'pane:treasury':['Cash & lending room','Maturities & stress tests','Funding & recovery'],
 'pane:payments':['Pricing & staff','Processing statement','Merchant coverage'],
 'page:compliance':['Risk & corrective actions','Board assistance & exams'],
 'page:firms':['Company & credit','Service contracts'],
 'pane:team':['Assignments & time','Hiring & morale','Workload & coverage'],
 'pane:projects':['Technology & training','Construction','Existing offices'],
 'pane:research':['Research funding','Research tree','Combinations','Advanced research','Manager queue'],
 'page:report':['Profit & cash','Original forecast','Income & balances','News & orders'],
 'page:rank':['Victory progress','Competitive actions','Rival intelligence','Regional influence']
};
// Related tasks share one row of tabs. Each keeps its own address, so a saved
// layout, a search result or an undo link can still open it directly.
const hubs={
 'page:firms':['pane:firms48','pane:street','pane:bidding','pane:delegation','pane:development'],
 'pane:cards':['pane:affiliates'],
 'pane:payments':['pane:merchantBids'],
 'pane:loans':['pane:processing','pane:portfolio'],
 'page:government':['pane:rules48'],
 'pane:research':['pane:labs48']
};
// Tabs that only campaigns before 4.8 show. Their screens build the row themselves.
const olderViews={'pane:investment':['Investment firm','Wealth management']};
const native=task=>views[task]?.map(v=>item(task+'#'+v))||[item(task)];
const standard=task=>[...native(task),...(hubs[task]||[]).map(id=>item(id))];
const tabs=(layout,task)=>layout.tabs[task]||standard(task);
const parent=(layout,task)=>Object.keys(hubs).find(owner=>hubs[owner].includes(task)&&tabs(layout,owner).some(x=>x.id===task))||'';
// Names a tab uses beside its neighbours, where the full task name would repeat.
const short={'pane:affiliates':'Deals','pane:merchantBids':'Deals','pane:loans':'Loan mix','page:government':'Laws & lobbying'};
const choices=tasks.flatMap(t=>[t.id,...(views[t.id]||[]).map(v=>t.id+'#'+v)]);
// Saved shortcuts to these still open in an older campaign. The editor does not offer them.
const olderLinks=Object.entries(olderViews).flatMap(([id,names])=>names.map(v=>id+'#'+v));
const screens=['setup','page:manage','review',...choices,'pane:projects#Digital projects'];
// Whether this campaign has what a screen needs. A 4.8 bank sells insurance with
// or without a parent company.
const meets=(rule,key,g)=>!rule||!!g.opts[rule]||!!g.opts.scale&&['pane:insurance','jump45:claims'].includes(key);
function allowed(id,g,b){
 const key=route(id),def=destinations.get(key);
 if(!def)return false;
 if(def.rule==='scale'&&!g.opts.scale)return false;
 if(!b&&!['page:report','page:rank','page:board'].includes(key))return false;
 if(!meets(def.rule,key,g)||def.rule==='mainStreet'&&!g.opts.boomtowns)return false;
 if(g.opts.scale&&olderViews[key]?.includes(view(id)))return false;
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
// Screens of campaigns before 4.8. The editor shows the
// joined screens, and a saved order for these still applies where they appear.
const earlier={
 firm:['Investment firm','pane:investment#Investment firm','[data-topic45="Investment firm"] .division46 > .dGrid46',['Firm strategy','Funding & earnings']],
 advice:['Wealth management','pane:investment#Wealth management','[data-topic45="Wealth management"]',['Advisory program','Advice by district']],
 wealth:['Advisory program','pane:investment#Wealth management','[data-topic45="Wealth management"] .division46 > .dGrid46',['Advisory services','Fees & investment firm']],
 insurance:['Insurance','pane:insurance','.division46 > .dGrid46',['Agency strategy','Funding & credentials']],
 cards:['Card program','pane:cards','[data-topic45="Credit cards"]',['Issuer statement','National distribution','Card lineup','Interchange & partners','Monthly results'],['#issuer46','#nationalCards47','.card-plan','.dGrid46','.g2:not(.card-plan)']],
 cardTerms:['Card terms','pane:cards','.card-plan',['Credit cards','Card balance limit']],
 cardFees:['Purchase fees','pane:cards','[data-topic45="Credit cards"] .dGrid46',['Where the fee comes from','Affiliate cards']],
 merchant:['Merchant operations','pane:payments#Pricing & staff','.merchantDesk45',['Payments Center & shops','Pricing & equipment']],
 processing:['Processing statement','pane:payments#Processing statement','#pay44-fees',['Processing statement','Settlement & pricing']]
};
const panels={
 cardDesk:['Credit cards','pane:cards','[data-topic45="Credit cards"]',['Figures','Growth limit','Win cardholders','Your card','Funding & results'],['.tiles48','.limits48','#win48','#lineup46','#fund48']],
 cardFund:['Card funding & results','pane:cards','#fund48',['Decide and fund','Results']],
 shopDesk:['Merchant services','pane:payments#Pricing & staff','[data-topic45="Pricing & staff"]',['Growth limit','Win merchants','Price and service','Payments Centers','By industry'],['.limits48','#win48','#shops46','#centers48','#trades48']],
 coverDesk:['Insurance','pane:insurance','[data-topic45="Insurance"]',['Figures','Growth limit','Win customers','Price and risk','Policies','Results & companies'],['.tiles48','.limits48','#win48','#insurance46','#lines48','#book48']],
 wealthDesk:['Wealth','pane:investment','[data-topic45="Wealth"]',['Figures','Growth limit','Win clients','Price and portfolio','Clients','Results & company plans'],['.tiles48','.limits48','#win48','#advice48','#clients48','#book48']],
 figures:['Financial strip','*','.live45',['Profit','Above reserve','Capital','Risk','Retail capacity']],
 summary:['Bank snapshot','page:city','.bankrow45',['Capital','Risk','Deposits']],
 overview:['Map overview','page:city','.home45',['Bank snapshot','Profit & divisions','Briefing']],
 briefing:['Briefing','page:city','.brief45',['Monthly recap','Active alerts','Opening guide','Market news','Victory progress'],['.recap45','.alerts48','.guide43','.intel45','.race48']],
 rates:['Rates & comparison','pane:pricing#Rates & comparison','.pricegrid',['Rates & growth','Plan comparison']],
 services:['Account services','pane:pricing#Accounts & services','[data-topic45="Accounts & services"]',['Household banking','Business banking']],
 offers:['Deposit products','pane:pricing#Deposit products','[data-topic45="Deposit products"]',['Deposit offer','Product catalog']],
 flows:['Deposit activity','pane:pricing#Balances & applications','[data-topic45="Balances & applications"] > .g2',['Applications & upgrades','Household results']],
 adjustments:['Pricing & fit','pane:pricing#Pricing & fit','[data-topic45="Pricing & fit"] > .g2',['Account rate adjustments','Six-month interest bill']],
 presets:['Pricing presets','pane:pricing#Pricing presets','[data-topic45="Pricing presets"] .g3',['Deposit pricing','Lending standards','Capital strategy']],
 treasury:['Cash & lending room','pane:treasury#Cash & lending room','.cash48',['Cash management','Lending room']],
 recovery:['Funding & recovery','pane:treasury#Funding & recovery','[data-topic45="Funding & recovery"] > .g2',['Clearing bank','Recovery options']],
 loanMix:['Loan mix','pane:loans','.work45 > .g2',['New loan mix','Balances & collections']],
 balances:['Loan balances','pane:loans','.work45 > .g2 > .stack:not(.panel)',['Current balances','Collections']],
 portfolio:['Portfolio','pane:portfolio','.work45 > .g2',['Loans by type','Portfolio health']],
 merchantBid:['Merchant deals','pane:merchantBids','.quoteBody46',['Merchant quote','Expected earnings']],
 affiliates:['Card deals','pane:affiliates','.quoteBody46',['Brand offer','Affiliate manager']],
 authority:['Limits & budgets','pane:delegation','.work45 > .g2',['Department authority','Monthly budgets']],
 marketing:['Marketing','pane:marketing','#m43 > .g2',['Advertising & sponsorship','Campaign measures']],
 development:['City development','pane:development','.growth44',['City strategy','Next proposals','City projects'],['section:nth-of-type(1)','section:nth-of-type(2)','section:nth-of-type(3)']],
 ledger:['Statements','pane:accounts','.planning45',['Statements','Outlook']],
 compare:['Plan comparison','page:compare','.planning45',['Compare plan','Forecast & assumptions']],
 government:['Legislation','page:government','.laws47',['Federal','State']],
 cash:['Cash & checks','page:cashops','.ops47',['Cash processing','Check imaging','Cash logistics']],
 plans:['Lending desk','pane:processing','.loan-desk',['Loan processing','Processing center']],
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
const every={...earlier,...panels};
const order=(layout,key)=>layout.orders[key]||every[key][3].map((_,i)=>i);
const anchor=(task,topic)=>(views[task]||olderViews[task])?.includes(topic)?task+'#'+topic:task;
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
   const [,target,selector,labels,match]=every[key];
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
const limits={sections:12,shortcuts:64,tabs:12,comments:100,message:1600,label:32,bytes:1500000};
const kinds=['Suggestion','Problem','Question'];
// Screens and panels that 4.8 folded into another one.
const moved={'pane:underwriting':'pane:processing','pane:cards48':'pane:cards','pane:shops48':'pane:payments','pane:insure48':'pane:insurance','pane:wealth48':'pane:investment'},retired=new Set(['training']);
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
function links(a,n,min=0){
 const items=list(a,n,min).map(x=>{
   const id=moved[record(x).id]||x.id;
   check(choices.includes(id)||olderLinks.includes(id),'A shortcut points to an unknown screen.');
   const value=string(x.label,limits.label,true).trim();
   return {...item(id,value),joined:!!moved[x.id]};
 }).filter((x,i,all)=>!x.joined||!all.some((y,j)=>j!==i&&route(y.id)===x.id&&(!y.joined||j<i))).map(x=>item(x.id,x.label));
 unique(items,x=>x.id);
 return items;
}
function comment(x){
 x={...record(x),screen:moved[x.screen]||(olderLinks.includes(x.screen)?route(x.screen):x.screen)};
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
 // Files from 4.7 may hold phone shortcuts. They are read and dropped.
 for(const [id,rows] of Object.entries(record(data.tabs))){
   if(Object.hasOwn(moved,id)||Object.hasOwn(olderViews,id))continue;
   check(destinations.has(id),'This file contains an unknown workspace.');
   const items=links(rows,limits.tabs,1),own=native(id);
   check(own.every(x=>items.some(y=>y.id===x.id))&&items.every(x=>route(x.id)!==id||own.some(y=>y.id===x.id)),
     'Each original view must stay accessible.');
   if(!equal(items,standard(id)))layout.tabs[id]=items;
 }
 for(const [id,options] of Object.entries(positions)){
   const v=record(data.positions)[id];
   check(options.includes(v));
   layout.positions[id]=v;
 }
 for(const [key,a] of Object.entries(record(data.orders))){
   if(retired.has(key))continue;
   check(Object.hasOwn(every,key),'This layout has a panel the game cannot move.');
   const slots=order(defaults(),key);
   // A panel added after the file was saved goes last.
   const old=list(a,slots.length);
   check(new Set(old).size===old.length&&old.every(i=>slots.includes(i))&&(old.length===slots.length||key==='briefing'&&old.length===4&&!old.includes(4)),'A panel is missing or duplicated.');
   const full=[...old,...slots.filter(i=>!old.includes(i))];
   if(!equal(full,slots))layout.orders[key]=full;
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
 for(const [task,rows] of Object.entries(layout.tabs))summary.push(name(task)+' tabs — '+labels(rows));
 for(const [key,slots] of Object.entries(layout.orders))summary.push(every[key][0]+' order — '+slots.map(i=>every[key][3][i]).join(' → '));
 return summary;
}
function file(value){
 const {comments,...layout}=validate(value);
 return {type,version,game:'Branch Wars · Core IIII 4.9',changes:changes(layout),layout,
   comments:comments.map((c,i)=>({...c,number:i+1,location:path(c.screen),...(c.host?{linkedFrom:name(c.host)}:{})}))};
}
// A layout saved before 4.8 cannot name the newer shortcuts and tabs. Place each
// beside a task the player kept, so an old layout never hides a new screen.
const arrivals=[['pane:street','page:firms'],['pane:bidding','page:firms'],['pane:development','page:firms'],['page:rank','page:report']];
const connected=[['pane:outlook','page:city'],['pane:services49','page:firms'],['pane:people49','pane:team']];
function freshen(layout,old=true){
 for(const [id,near] of old?[...arrivals,...connected]:connected){
   const all=layout.sidebar.flatMap(s=>s.links);
   if(all.length>=limits.shortcuts||all.some(x=>x.id===id))continue;
   const home=layout.sidebar.find(s=>s.links.some(x=>x.id===near))||layout.sidebar.at(-1);
   home.links.push(item(id));
 }
 if(!old)return layout;
 for(const [owner,children] of Object.entries(hubs)){
   const rows=layout.tabs[owner];if(!rows)continue;
   for(const id of children)if(rows.length<limits.tabs&&!rows.some(x=>x.id===id))rows.push(item(id));
   if(equal(rows,standard(owner)))delete layout.tabs[owner];
 }
 return layout;
}
function decode(text){
 check(typeof text==='string'&&text.length<=limits.bytes,'Choose a UI export under 1.5 MB.');
 let data;
 try{data=JSON.parse(text)}catch{throw Error('This is not readable JSON. Choose an exported UI file.')}
 check(data?.type===type,'Choose a Branch Wars UI export. Use Open save for a campaign.');
 check(data.version===version,'This UI file needs a different version of the customizer.');
 const layout=validate({...record(data.layout),comments:data.comments});
 const from=String(data.game);
 if(/Core IIII 4\.[0-7]\b/.test(from))return freshen(layout);
 return /Core IIII 4\.8\b/.test(from)?freshen(layout,false):layout;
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
root.BWLayout={slot,type,departments,tasks,destinations,views,choices,olderLinks,screens,native,standard,parent,hubs,short,route,view,anchor,name,label,path,item,defaults,tabs,allowed,
   meets,panels,order,positions,modes,arrange,kinds,limits,clone,equal,validate,changes,brief,file,decode,load,save};
})(globalThis);
