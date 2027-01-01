/* Task routes, keyboard position and controls for the game shell. */
globalThis.createWorkspace=function(UI){
'use strict';

const {btn,icon,esc}=UI,L=BWLayout;
const page=k=>'page:'+k,part=k=>'pane:'+k;
function navigation(g,b,tab,pane,{active,watching,closed,owner}){
 const route=['finance','desk','growth','strategy','scale'].includes(tab)?part(pane):page(tab);
 const layout=UI.layout();
 const blocked=a=>!b&&!['page:report','page:rank','page:board'].includes(a);
 const visible=id=>L.allowed(id,g,b);
 const groups=L.departments.map(([label,glyph,items])=>({label,glyph,list:items.filter(([key])=>
   (b||!['page:past','page:history','page:rivals'].includes(key))&&visibleForRules(key))}));
 function visibleForRules(key){if(g.world&&key==='pane:bidding')return false;return L.allowed(key,g,true)}
 const label=(k,t)=>g.world&&({'pane:outlook':'World','pane:bidding':'Bid desk','page:opportunities':'Bid desk','pane:development':'Cities'})[k]||t;
 const title=label(route,L.name(route));
 const pinned=b?layout.sidebar:[{name:'Results',links:['page:report','page:board','page:rank'].map(k=>L.item(k))}];
 const current=g.world&&pinned.some(group=>group.links.some(link=>link.id===route))?route:
   g.world&&route==='page:opportunities'&&pinned.some(group=>group.links.some(link=>link.id==='pane:bidding'))?'pane:bidding':owner||route;
 let shortcutCount=0;
 function shortcut(link,group,index){
   shortcutCount++;
   const key=link.id,glyph=L.destinations.get(L.route(key)).icon;
   const act=L.view(key)?'layoutView':key===part('pricing')?page('finance'):key;
   return `<button data-act="${act}" data-place="${esc(key)}" data-pin="${group}:${index}" ${current===key?'aria-current="page"':''}>${icon(glyph)}<span>${esc(link.label||label(key,L.label(link)))}</span></button>`;
 }
 const shortcuts=pinned.map(({name,links},i)=>{
   const buttons=links.map((link,j)=>visible(link.id)?shortcut(link,i,j):'').join('');
   return buttons?`<div class="pinset45" data-pin-group="${i}"><h3>${esc(name)}</h3>${buttons}</div>`:'';
 }).join('');
 const nav=`<nav class="shortcuts45" aria-label="Bank tasks" style="--shortcut-count:${Math.max(22,shortcutCount)}">${shortcuts}</nav>
 <button data-act="page:manage" class="allTasks45" aria-keyshortcuts="/" ${tab==='manage'?'aria-current="page"':''}>${icon('grid')}All tasks <kbd>/</kbd></button>`;
 const directory=`<div class="taskSearch45"><h2>All tasks</h2><input type="search" placeholder="Search tasks or features" aria-label="Search tasks or features" id="taskSearch" value="${esc(query)}" autocomplete="off">
   ${btn('customize',icon('gear')+'<span>Customize UI</span>','editLayout47')}</div>
  <div class="directory45">${groups.map(({label,glyph,list})=>`<section><h3>${icon(glyph)} ${label}</h3>${list.map(([a,k])=>btn(a,esc(g.world&&a==='pane:outlook'?'World':g.world&&a==='page:opportunities'?'Bid desk':g.world&&a==='pane:development'?'Cities':k),'',blocked(a))).join('')}</section>`).join('')}</div>
  <div class="taskMatches45" aria-live="polite" hidden></div>`;
 const last=trail.at(-1);
 const back=last?`<button class="return45" data-act="back45" aria-label="Back to ${esc(last.label)}" title="Back to ${esc(last.label)} (Esc)">${icon('chev')}<span><span>Back to </span>${esc(last.label)}</span></button>`:'';
 return {nav,directory,route,title,back};
}
function highlight(host,owner,active){
 for(const el of host.querySelectorAll('[data-place][data-pin]')){
   const group=el.closest('nav');
   const exact=[...group.querySelectorAll('[data-place]')].some(node=>node.dataset.place===active);
   const selected=el.dataset.place===(exact?active:owner);
   if(selected)el.setAttribute('aria-current','page');
   else el.removeAttribute('aria-current');
 }
}
// Terms refer to the task and, when useful, the exact editor. Alias matches
// beat incidental mentions in other departments.
const intents=[
 ['customize','Customize UI',null,'customize|customise|customizer|layout|edit layout|sidebar|organize tabs|customize ui|ui customizer|feedback|comments|custom tabs'],
 ['page:government','Government & lobbying','nation','government|legislation|law|laws|federal|federal law|state law|federal regulations|state regulations|compliance costs|lobby|lobbying|vote|votes|state rules|federal rules|regulation|regulations|interchange cap|deposit insurance|branch oversight|proposals|bills'],
 ['pane:cards','Credit cards','scale','national cards|nationwide cards|nationwide credit cards|credit card debt|card debt|card portfolio|credit tiers|business cards|secured cards|balance transfers|underwriters|card limit|card marketing'],
 ['pane:payments','Merchant services','scale','national merchants|nationwide merchants|merchant services nationwide|disputes|cash advances|point of sale|pos|store software|industry pricing|merchant sellers'],
 ['pane:firms48','Small businesses','scale','small businesses|small business|small firms|small business lending|nationwide small business'],
 ['pane:investment','Wealth','scale','wealth|wealth clients|client assets|wealth advisers|wealth advisors|advisers|advisors|assets under management|aum|portfolio|client goals|wealth advice|wealth management|managed funds|bank wealth|financial advice|investment firm|investment company|investments|investing|trusts|custody|private clients'],
 ['pane:rules48','Exams & community','scale','exam|exams|fine|fines|compliance staff|community|community lending|relationships|relations|regulators'],
 ['pane:labs48','National research','scale','national research|card research|treasury research|lab|labs'],
 ['pane:processing','Processing & underwriting',null,'underwriting|loan processing|processing|credit training|training|processing center'],
 ['page:cashops','Cash & checks','nation','cash processing|cash processing center|cash processing centers|cash logistics|cash transport|cash delivery|vault|armored|armored vans|checks|check processing|check imaging|check imaging center|check imaging centers|cash and checks|cash services|cash operations|cash center|cash centres|logistics|outsourcing'],
 ['page:country','U.S. map','nation','usa|us|us map|u.s. map|united states|united states map|country|map of country|nation|national map|states|state map|country map|acquisitions|state|nationwide|national expansion'],
 ['atlas:manager','Regional managers','nation','management hq|regional management|regional manager|regional managers|regional hq|regional headquarters|region manager|automatic expansion|auto expand'],
 ['atlas:ledger','Managed branch network','nation','network|branch network|managed branches|national branches|country branches|national network|national deposits|branch network profits'],
 ['jump45:national','Nationwide credit cards','nation','nationwide credit cards|nationwide cards|national cards|card reach|issuing nationwide|issue nationwide|national credit cards'],
 ['atlas:deals','National partnerships','nation','national brands|national contracts|national partnerships|national affiliates|national merchants|chains'],
 ['atlas:ads','National advertising','nation','national advertising|regional advertising|national marketing'],
 ['pane:people49','Leadership','world','executives|recruit|pay|scandals|insider|misconduct|leadership'],
 ['pane:services49','Partners & services','world','international|currency|foreign|exports|partners|trade|services'],
 ['pane:development','Cities','world','cities|families|growth|towns|projects|construction loans'],
 ['page:opportunities','Bid desk','world','bid desk|bid|bids|invitations|auctions|failed banks'],
 ['pane:outlook','World','world','world|economy|conditions|growth limits|company services|forecast rates'],
 ['pane:studies','Advanced research · Research',null,'advanced research|studies|advanced studies|advanced projects'],
 ['pane:research','Research',null,'research|research funding|research projects'],
 ['pane:investment','Wealth',null,'wealth|wealth firm|personal wealth|wealth department'],
 ['pane:insurance','Insurance','groups','personal insurance|personal policies|insurance lines|all lines|insure|national insurance|auto insurance|home insurance|life insurance|cyber|workers comp|storms|disasters|insurance agents'],

 ['jump45:reserve','Cash reserve and funding',null,'reserve|reserves|cash reserve|cash reserves|funding|emergency funding|cash minimum|reserve target|cash cushion'],
 ['jump45:wealth','Bank wealth advice',null,'wealth advice|wealth management|managed funds|bank wealth|advisors|advisers|financial advice'],
 ['pane:insurance','Insurance','groups','insurance|insurance agency|insurance company|insurance policies|insurance department|insurer|premiums'],
 ['jump45:claims','Insurance claims and reserves','groups','claim|claims|claims paid|reinsurance|policy reserves|retained risk|insurance claims'],
 ['pane:investment','Investment firm','groups','investment firm|investment company|investments|wealth department|investment management|trusts|custody|investing'],
 ['jump45:retirement','Employer retirement plans','boomtowns','retirement|retirements|pension|pensions|retirement plan|retirement plans|rollover|rollovers|workplace|401k'],
 ['jump45:interchange','Card income · interchange and referral fees','boomtowns','issuer|interchange|innerchange|interchange fees|interchange revenue|innerchange revenue|card income|credit card income|referrals|issuer income|card fees'],
 ['jump45:cashback','Card lineup · Cashback, Low Rate and Premium','boomtowns','cash back|cashback|rewards|premium|premium card|low rate|card lineup|credit card rewards'],
 ['pane:affiliates','Card deals','divisions','card deals|deals|affiliate|affiliates|brand|brands|partnership|co branded|co brand|cobranded|affiliate cards|brand cards|partner deals'],
 ['jump45:cards','Credit cards',null,'card|cards|credit cards|credit card|card limit|debt cap|partner cards'],
 ['pane:merchantBids','Merchant deals','boomtowns','merchant deals|merchant bid|merchant bids|merchant contracts|find merchants|card processing bid|processing quote|merchant quote|bid for merchants'],
 ['pane:payments','Merchant services','boomtowns','merchant|merchants|merchant services|payments|payment|payment center|payments center|processing fees|payment centre|payments centre'],
 ['jump45:fraud','Fraud controls','boomtowns','fraud|fraud controls|fraud checks|fraud policy'],
 ['jump45:terminals','Card terminals','boomtowns','terminals|terminal|terminal packs|leases'],
 ['jump45:fees','Processing statement','boomtowns','chargebacks|processor income|processing statement|network fees'],
 ['jump45:shops','Small merchant upgrades','divisions','shop|shops|online checkout|gateway|shop packages|shop upgrades|small merchants|merchant packages'],
 ['league46','Division rankings','divisions','rank divisions|division ranking|division rankings|department rankings|merchant rankings'],
 ['pane:overview','Divisions','boomtowns','division|divisions|departments|financial services'],
 ['pane:products','Deposit products',null,'deposits|deposit|accounts|cd|cds|savings|deposit offers|deposit products|products|deposit accounts'],
 ['pane:pricing','Rates & growth',null,'deposit rates|rates|interest rates|rate|loan rates|deposit rate|loan rate'],
 ['page:branches','Branch performance',null,'branch|branches|branch performance|branch results'],
 ['jump45:offices','Existing offices and branch expansion',null,'expand|expand branch|expand branches|offices|branch expansion'],
 ['pane:team','Bankers',null,'banker|bankers|employees|staff|staffing'],
 ['pane:underwriting','Underwriting training',null,'underwriting|training|underwriting guide|underwriting training'],
 ['pane:accounts','Income statement',null,'profit|profits|profit and loss|income|income statement|profitability|losses|expenses|costs|statements'],
 ['page:firms','Companies',null,'firms|businesses|companies|clients|contracts'],
 ['financialgroup','Parent cash and transfers','groups','financial group|parent|parent cash|parent company|transfer capital|send to parent']
].map(([key,label,rule,aliases])=>({key,label,rule,aliases:aliases.split('|')}));
const normalize=text=>text.toLowerCase().replace(/[-_]/g,' ').trim().replace(/\s+/g,' ');
function intentFor(q,g){
 const text=normalize(q);
 // Prefer a feature this campaign has. Name a missing one only when nothing else fits.
 const available=g.world?intents:intents.filter(x=>x.rule!=='world');
 const ready=x=>L.meets(x.rule,x.key,g),pick=test=>available.find(x=>test(x)&&ready(x))||available.find(test);
 const exact=pick(x=>x.aliases.includes(text));
 const match=exact||(text.length>=4&&pick(x=>x.aliases.some(a=>a.startsWith(text))));
 if(!match)return;
 const {key,label,rule}=match;
 let reason='';
 if(rule&&!ready(match))reason=rule==='scale'?'Start a campaign with the 4.8 rules to use this feature.':rule==='nation'?'Start a national campaign to use this feature.':rule==='groups'?'Enable Financial groups when starting a campaign.':
   rule==='divisions'?'Choose 4.6 or later with Main Street when starting a campaign.':'Choose campaign rules 4.4 or later.';
 if(key==='jump45:retirement'&&!g.opts.groups)reason='Enable Financial groups in a 4.4 or later campaign.';
 return {key,label,reason};
}
function searchTasks(host,entries,projects,g){
 const search=host.querySelector('#taskSearch');
 if(!search)return;
 const results=host.querySelector('.taskMatches45'),all=host.querySelector('.directory45');
 const names=new Map([...all.querySelectorAll('button:enabled')].map(el=>[el.dataset.act,el.textContent]));
 const index=new Map(names);
 const layout=UI.layout(),aliases=[...layout.sidebar.flatMap(s=>s.links),...Object.values(layout.tabs).flat()]
   .filter(x=>x.label&&L.allowed(x.id,g,entries.length>0));
 for(const [name,key,,keywords=''] of entries){
   index.set(key,(index.get(key)||'')+' '+name+' '+keywords);
   if(!names.has(key))names.set(key,name);
 }
 search.oninput=()=>{
   query=search.value;
   const q=query.trim().toLowerCase();
   const words=q.split(/\s+/);
   all.hidden=!!q;results.hidden=!q;
   const matches=phrase=>words.every(w=>phrase.toLowerCase().includes(w));
   const hits=[...index].filter(([,entry])=>matches(entry)).map(([key])=>[key,names.get(key)]);
   // If a player types a project name, skip both the research family
   // and the task index. Keep broad searches like "digital" short.
   if(q.length>=3&&(!hits.length||words.length>1)){
     for(const [id,node] of Object.entries(projects||{}))if(matches(node.name)){
       hits.push([node.key==='digital'?'software:'+id:'study45:'+id,node.name+' · Advanced research']);
     }
   }
   for(const x of aliases)if(matches(x.label)&&!hits.some(([key])=>key===x.id))
     hits.push([x.id,x.label+' · '+L.path(x.id)]);
   const pick=q&&entries.length&&intentFor(q,g);
   if(pick&&!pick.reason){
     const dupe=hits.findIndex(([a])=>a===pick.key);
     if(dupe!==-1)hits.splice(dupe,1);
     hits.unshift([pick.key,pick.label]);
   }
   results.innerHTML=q?pick?.reason?'<p><b>'+esc(pick.label)+'</b><br>'+esc(pick.reason)+'</p>':
     hits.map(([key,label])=>key.includes('#')?`<button class="listbtn" data-act="layoutView" data-place="${esc(key)}">${esc(label)}${icon('chev')}</button>`:btn(key,esc(label)+icon('chev'),'listbtn')).join('')||
     '<p>No matches. Try a shorter search.</p>':'';
   host.querySelector('.work45').scrollTop=0;
 };
 if(query)search.oninput();
 search.onkeydown=e=>{
   if(e.key==='Enter'&&search.value.trim()&&!e.isComposing){
     e.preventDefault();
     const first=results.querySelector('button');
     first?.focus({preventScroll:true});first?.click();
   }
 };
}
// A redraw can replace every element after one edit. Save only visible panes
// within the current view. Match them by landmark, independent of hidden views.
const positions=new Map(),selected=new Map();
let scope='',lastRoute='',query='',railOffset=0;
const trail=[];
function reset(key=''){
 scope=key;lastRoute='';query='';railOffset=0;
 trail.length=0;positions.clear();selected.clear();
}
function visit(host,context,review){
 const root=host.querySelector('.work45');
 if(!root||!context)return;
 const {route,view,title}=root.dataset;
 const label=review?'Review':route==='page:manage'&&query?'Search results':
   route==='pane:projects'?(view==='Digital projects'?'Digital projects':'Projects'):title;
 // Review can open another merchant or brand in this very same view.
 // A per-route entry would be overwritten by the editor's own position.
 capture(host,scope);
 const position=positions.get(positionKey(root));
 trail.push({route,view,label,context,query,review,position});
 if(trail.length>30)trail.shift();
}
function back(){
 const prev=trail.pop();
 if(prev){
   query=prev.query;
   if(prev.view)selected.set(prev.route,prev.view);
 }
 return prev;
}
const panes='.atlasInfo47,.orderList46,.scroll,.numbers45,.brief45,.pair45>*,.staff-list,.detail,.districtGrid45 aside,.st-paths';
function mark(el){
 if(!el)return '';
 if(el.id)return '#'+CSS.escape(el.id);
 const attrs=Array.from(el.attributes).filter(a=>a.name.startsWith('data-')&&a.name!=='data-title');
 return attrs.length?el.tagName+attrs.map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join(''):'';
}
function paneMap(root){
 const seen=new Map(),nodes=new Map([['work',root]]);
 for(const node of root.querySelectorAll(panes)){
   if(!node.getClientRects().length)continue;
   const id=node.id||node.className||node.tagName;
   const n=seen.get(id)||0;
   seen.set(id,n+1);nodes.set(id+'#'+n,node);
 }
 return nodes;
}
function positionKey(root){
 return root.dataset.route+'~'+(root.dataset.view||'');
}
function capture(host,key){
 if(scope!==key){reset(key);return}
 const root=host.querySelector('.work45');
 if(!root)return;
 lastRoute=root.dataset.route;
 const rail=host.querySelector('.shortcuts45');
 if(rail)railOffset=rail.scrollTop;
 const el=document.activeElement,selector=host.contains(el)?mark(el):'';
 const offsets=new Map();
 let anchor=null;
 for(const [id,node] of paneMap(root)){
   if(node.scrollLeft||node.scrollTop)offsets.set(id,[node.scrollLeft,node.scrollTop]);
   // Anchor to the
   // innermost pane that was actually scrolled when this edit was made.
   if(selector&&node.scrollTop>0&&node.contains(el))anchor={id,top:el.getBoundingClientRect().top};
 }
 positions.set(positionKey(root),{offsets,selector,anchor,idx:selector?[...host.querySelectorAll(selector)].indexOf(el):-1});
}
// The forecast heading wraps differently with large fonts and narrow
// screens. Place the table headers directly below it in the same scroller.
const inspectors='.studyIndex45>.study-plan,.digitalDesk45>.studyTree45,.st-research:not(.digitalDesk45)>.panel:first-child,.clients45 .client45,.companyList45';
const compareSize=typeof ResizeObserver==='function'?new ResizeObserver(rows=>{
 const root=rows[0]?.target.closest('.work45');
 if(!root?.isConnected)return;
 const heading=root.querySelector('.snapshot45>.between');
 if(heading)root.style.setProperty('--compare-top',heading.offsetHeight+'px');
 if(root.querySelector('.quoteDesk46'))root.style.setProperty('--quote-viewport',root.clientHeight+'px');
 // Pin a short inspector at the top. For taller ones let the entire panel
 // pass through the viewport before pinning its last controls at the bottom.
 for(const panel of root.querySelectorAll(inspectors)){
   panel.style.setProperty('--inspector-top',Math.min(0,root.clientHeight-panel.offsetHeight-5)+'px');
 }
}):null;
function restorePosition(host,route,switching=false,returning=false,previous){
 const root=host.querySelector('.work45');
 if(!root)return;
 compareSize?.disconnect();
 const heading=root.querySelector('.snapshot45>.between');
 if(heading)compareSize?.observe(heading);
 const panels=root.querySelectorAll(inspectors);
 if(root.querySelector('.quoteDesk46')){
   root.style.setProperty('--quote-viewport',root.clientHeight+'px');
   compareSize?.observe(root);
 }else if(panels.length)compareSize?.observe(root);
 for(const panel of panels)compareSize?.observe(panel);
 const rail=host.querySelector('.shortcuts45');
 if(rail)rail.scrollTop=railOffset;
 const pos=previous||positions.get(positionKey(root));
 if(!pos)return;
 const targets=paneMap(root);
 for(const [id,node] of targets){
   const offset=pos.offsets.get(id);
   if(offset){node.scrollLeft=offset[0];node.scrollTop=offset[1]}
 }
 if(switching||(!returning&&route!==lastRoute)||!pos.selector||document.querySelector('dialog[open]'))return;
 const focus=host.querySelectorAll(pos.selector)[pos.idx];
 if(!focus?.getClientRects().length)return;
 const pane=targets.get(pos.anchor?.id);
 if(pane?.contains(focus))pane.scrollTop+=focus.getBoundingClientRect().top-pos.anchor.top;
 focus.focus({preventScroll:true});
}
// Keep the full label for assistive technology. Small screens have room for
// one row of views. The department and task index lives in All tasks.
function topics(host,view,fallback,g,b,context){
 const root=host.querySelector('.work45'),route=root.dataset.route;
 const groups=[...root.querySelectorAll('[data-topic45]')],layout=UI.layout();
 const owner=context?.owner||route,guest=owner!==route;
 const custom=layout.tabs[owner]||(L.hubs[owner]?L.tabs(layout,owner):null);
 const indexOf=id=>groups.findIndex(node=>node.dataset.topic45===L.view(id));
 const current=groups.map(node=>L.item(L.anchor(route,node.dataset.topic45)));
 const available=custom?.filter(x=>L.route(x.id)!==route?L.allowed(x.id,g,b):
   (!L.view(x.id)||indexOf(x.id)!==-1));
 const useLayout=available?.length&&!(groups.length===1&&groups[0].dataset.topic45==='Digital projects');
 const rows=useLayout?available:current;
 // A report may have only its opening balance, with no monthly tabs yet.
 if(useLayout&&!guest&&!rows.some(x=>L.route(x.id)===owner))rows.unshift(L.item(owner));
 const first=rows.find(x=>L.route(x.id)===route);
 const active=guest?context.target:L.anchor(route,view||selected.get(route)||fallback||'');
 let idx=indexOf(active);
 if(idx===-1)idx=Math.max(0,indexOf(first?.id||''));
 const bar=document.createElement('nav');
 bar.className='topics45';bar.dataset.size=String(rows.length);bar.dataset.for=owner;bar.setAttribute('aria-label','Task views');
 if(useLayout)bar.classList.add('personal47');
 if(rows.length>=2)root.before(bar);
 const choose=(i,initial=false)=>{
   const topic=groups[i]?.dataset.topic45;
   if(!initial){
     if(root.dataset.view===topic)return;
     capture(host,scope);
   }
   if(topic){
     selected.set(route,topic);root.dataset.view=topic;
     for(const [j,node] of groups.entries())node.hidden=i!==j;
   }
   const key=guest?context.target:L.anchor(route,topic);
   for(const el of bar.querySelectorAll('[data-place]'))el.setAttribute('aria-pressed',String(el.dataset.place===key));
   highlight(host,owner,guest?(g.world&&L.hubs[owner]?.includes(route)?route:owner):key);
   if(!initial){
     root.scrollTop=0;
     restorePosition(host,route,true);
   }
 };
 for(const row of rows){
   const button=document.createElement('button'),id=row.id,name=row.label||(g.world&&({'pane:bidding':'Bid desk','pane:development':'Cities'})[id])||L.short[id]||L.label(row);
   button.type='button';
   button.dataset.place=id;
   button.setAttribute('aria-label',name);
   button.textContent=(!row.label&&({'Balances & applications':'Balances','Pricing & fit':'Pricing & fit','Accounts & services':'Services','Rates & comparison':'Rates & growth','Pricing presets':'Presets'})[name])||name;
   if(guest||L.route(id)!==route){
     button.dataset.act='layoutTab';button.dataset.owner=owner;
     button.title=L.path(id);
   }else{
     const i=indexOf(id);
     button.dataset.view45=String(i);
     if(i!==-1)button.onclick=()=>choose(i);
   }
   bar.append(button);
 }
 choose(idx,true);
 // Screens that share a menu entry are already at home in this tab row.
 if(guest&&!L.hubs[owner]?.includes(route)){
   const original=document.createElement('button');
   original.title='Open '+L.name(route)+' on its own';
   original.setAttribute('aria-label',original.title);
   original.dataset.act='layoutView';original.dataset.place=context.target;
   original.className='openOriginal47';original.innerHTML=icon('expand');bar.append(original);
 }
}
function locate(host,selector){
 const root=host.querySelector('.work45,.dialogbody');
 let node=root?.querySelector(selector);
 if(!node)return;
 reveal(node);
 if(node.closest('.staff-row[hidden]')){
   const search=root.querySelector('.staff-planner .staff-filter input');
   if(search){search.value='';search.dispatchEvent(new Event('input'))}
 }
 if(node.hidden&&node.dataset.enhanced){
   const control=node.nextElementSibling;
   node=control?.querySelector('button[aria-pressed=true]:enabled')||control?.querySelector('button:enabled')||control;
 }
 if(!node?.getClientRects().length)return;
 if(node.disabled)node=node.closest('section,.panel')||node;
 if(!node.matches('button,input,textarea,a,[tabindex]'))node.tabIndex=-1;
 node.scrollIntoView({block:'nearest',inline:'nearest'});
 if(node.getBoundingClientRect().height>root.clientHeight)node.scrollIntoView({block:'start'});
 node.focus({preventScroll:true});
}
function reveal(node){
 const panel=node?.closest('[data-topic45]');
 if(!panel?.hidden)return;
 const root=panel.closest('.work45');
 const i=[...root.querySelectorAll('[data-topic45]')].indexOf(panel);
 root.previousElementSibling?.querySelector(`[data-view45="${i}"]`)?.click();
}
// Present short policy sets side by side. Long directories get a searchable,
// bounded picker. Neither control inserts additional rows when it opens.
function picker(select,name,options,set,opener){
 const dialog=document.createElement('dialog');
 dialog.className='picker45';dialog.setAttribute('aria-label',name);
 dialog.innerHTML=`<div class="between dialoghead"><h3>${esc(name)}</h3><button type="button" aria-label="Close choices" class="square">${icon('close')}</button></div>
 ${options.length>7?'<input type="search" placeholder="Filter choices" aria-label="Filter choices" autofocus>':''}
 <div class="pickerOptions45"></div><small hidden>No matches. Try a shorter search.</small>`;
 const rows=dialog.querySelector('.pickerOptions45'),search=dialog.querySelector('input');
 dialog.querySelector('button').onclick=()=>dialog.close();
 for(const o of options){
   const el=document.createElement('button');
   el.textContent=o.text;
   if(o.dataset.note){
     el.className='choiceNote45';
     el.innerHTML=`<b>${esc(o.text)}</b><small>${esc(o.dataset.note)}</small>`;
   }
   el.disabled=o.disabled;el.setAttribute('aria-pressed',String(o.selected));
   el.onclick=()=>{dialog.close();if(select.isConnected)set(o)};
   rows.append(el);
 }
 if(search)search.oninput=()=>{
   const words=search.value.toLowerCase().trim().split(/\s+/);
   for(const row of rows.children)row.hidden=!words.every(w=>row.textContent.toLowerCase().includes(w));
   rows.scrollTop=0;
   dialog.querySelector(':scope > small').hidden=!!rows.querySelector('button:not([hidden])');
 };
 dialog.onclose=()=>{dialog.remove();if(opener.isConnected)opener.focus({preventScroll:true})};
 document.body.appendChild(dialog);dialog.showModal();
 // Keep the filter and the close control fixed as results appear or clear.
 if(search)dialog.style.height=dialog.getBoundingClientRect().height+'px';
 const active=rows.querySelector('[aria-pressed="true"]');
 if(active)rows.scrollTop=Math.max(0,active.offsetTop-rows.offsetTop-(rows.clientHeight-active.offsetHeight)/2);
 if(!search)active?.focus({preventScroll:true});
}
function choices(host){
 for(const select of host.querySelectorAll('select:not([multiple])')){
   if(select.dataset.enhanced||!select.options.length||select.hidden)continue;
   const options=[...select.options];
   const name=select.getAttribute('aria-label')||select.closest('label')?.firstChild?.textContent?.trim()||select.name||'Choose an option';
   const id=select.id||Object.entries(select.dataset).map(pair=>pair.join('-')).join('-')||name;
   const compact=select.hasAttribute('data-region47')||select.hasAttribute('data-pay44-location')||options.length>8&&select.dataset.key!=='chart'||options.length>4&&options.some(o=>o.text.length>50)||
     select.closest('td,.staff-row,.maptools,.officecard')||select.dataset.st==='source'||select.dataset.banker==='site';
   let sync;
   const set=option=>{
     if(select.disabled||option.disabled||option.selected)return;
     select.selectedIndex=option.index;
     select.dispatchEvent(new Event('input',{bubbles:true}));
     if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
     if(select.isConnected)sync();
   };
   if(options.length===1){
     const value=document.createElement('span');
     value.className='onlyChoice45';
     sync=()=>{value.textContent=options[0].text};
     select.after(value);
   }else if(compact){
     const el=document.createElement('button');
     el.type='button';el.className='lookup45';el.dataset.choice45=id;
     el.setAttribute('aria-haspopup','dialog');
     el.onclick=event=>{event.preventDefault();picker(select,name,options,set,el)};
     sync=()=>{
       const text=select.dataset.lookupLabel||select.selectedOptions[0]?.text||'Choose';
       el.disabled=select.disabled;
       el.setAttribute('aria-label',name+' · '+text);
       el.title=text;
       el.innerHTML=`<span>${esc(text)}</span>${el.disabled?'':icon('chev')}`;
     };
     select.after(el);
   }else{
     const group=document.createElement('span');
     group.setAttribute('role','group');group.setAttribute('aria-label',name);
     group.className='choices45 wrap45';
     if(select.dataset.layout)group.classList.add(select.dataset.layout);
     if(options.some(o=>o.text.length>45))group.classList.add('longChoices45');
     sync=()=>[...group.children].forEach((el,i)=>{
       el.setAttribute('aria-pressed',String(options[i].selected));
       el.disabled=select.disabled||options[i].disabled;
     });
     for(const option of options){
       const el=document.createElement('button');
       el.type='button';el.textContent=option.text;el.dataset.choice45=id+'-'+option.index;
       if(option.dataset.note)el.innerHTML=`<b>${esc(option.text)}</b><small>${esc(option.dataset.note)}</small>`;
       el.onclick=event=>{event.preventDefault();set(option)};
       group.append(el);
     }
     select.after(group);
   }
   select.dataset.enhanced='true';select.hidden=true;sync();
   select.addEventListener('change',sync);
 }
}
return {navigation,clearSearch:()=>{query=''},searchTasks,intentFor,capture,restore:restorePosition,choices,topics,reveal,visit,back,reset,locate,previous:()=>trail.at(-1)};
};
