/* Task routes, keyboard position and controls for the game shell. */
globalThis.createWorkspace=function(UI){
'use strict';

const {btn,icon,esc}=UI;
const page=k=>'page:'+k,part=k=>'pane:'+k;
function navigation(g,b,tab,pane,{active,watching,closed}){
 const books=!!g.opts.boomtowns,street=Street.enabled(g);
 const groups=[
  ['Map','city',[[page('city'),'Branch map'],[page('districts'),'Districts'],[page('opportunities'),'Opportunities'],books&&[part('development'),'City development'],books&&[part('overview'),'Divisions']]],
  ['Finance','bank',[[part('pricing'),'Rates & growth'],[part('treasury'),'Treasury'],[part('loans'),'Loan mix'],[part('processing'),'Loan processing'],[part('underwriting'),'Underwriting'],[part('portfolio'),'Portfolio & collections'],[page('compliance'),'Capital & risk'],[part('accounts'),'Statements'],[page('compare'),'Compare plan']]],
  ['Customers','companies',[[page('firms'),'Companies'],[part('products'),'Deposit products'],street&&[part('street'),'Main Street'],[part('cards'),'Cards & wealth'],books&&[part('payments'),'Merchant services']]],
  ['Operations','people',[[part('team'),'Bankers'],[part('careers'),'Careers & training'],[part('projects'),'Projects'],[page('branches'),'Branch performance'],[part('delegation'),'Limits & budgets'],[part('managers'),'Managers'],street&&[part('bidding'),'Auto-bidding']]],
  ['Strategy','path',[[part('identity'),'Bank identity'],[part('research'),'Research'],[part('studies'),'Advanced research'],[part('marketing'),'Marketing'],[part('outlook'),'Economy'],[page('board'),'Ownership & career']]],
  ['Results','chart',[[page('report'),'Monthly report'],b&&[page('past'),'Forecast history'],b&&[page('history'),'Trends'],b&&[page('rivals'),'Compare banks'],[page('rank'),'Standings']]]
 ].map(([label,glyph,list])=>({label,glyph,list:list.filter(Boolean)}));
 const route=['finance','desk','growth','strategy'].includes(tab)?part(pane):page(tab);
 const blocked=a=>!b&&!['page:report','page:rank','page:board'].includes(a);
 // Shortcuts always lead to a task. Departments are headings in the index,
 // never buttons that open an unrelated first item on the player's behalf.
 const names=new Map(groups.flatMap(q=>q.list));
 const title=names.get(route)||'All tasks';
 const pinned=[
   ['Bank',[[page('city'),'city'],[part('pricing'),'trend'],[part('treasury'),'bank'],[part('loans'),'book']]],
   ['Customers',[[page('firms'),'companies'],books&&[part('payments'),'terminal'],[part('cards'),'card']]],
   ['Operations',[[part('team'),'people'],[part('projects'),'project'],[part('research'),'path'],[part('managers'),'desk']]],
   ['Results',[[page('report'),'chart'],[page('rivals'),'compare'],!b&&[page('board'),'person'],!b&&[page('rank'),'award']]]
 ];
 const shortcuts=pinned.map(([name,items])=>{
   const links=items.filter(item=>item&&!blocked(item[0])).map(([key,glyph,label])=>{
     const act=key===part('pricing')?page('finance'):key;
     return `<button data-act="${act}" ${route===key?'aria-current="page"':''}>${icon(glyph)}<span>${esc(label||names.get(key))}</span></button>`;
   }).join('');
   return links?'<div class="pinset45"><h3>'+name+'</h3>'+links+'</div>':'';
 }).join('');
 const nav=`<nav class="shortcuts45" aria-label="Bank tasks">${shortcuts}</nav>
 <button data-act="page:manage" class="allTasks45" aria-keyshortcuts="/" ${tab==='manage'?'aria-current="page"':''}>${icon('grid')}All tasks <kbd>/</kbd></button>`;
 const directory=`<div class="taskSearch45"><h2>All tasks</h2><input type="search" placeholder="Search tasks or features" aria-label="Search tasks or features" id="taskSearch" value="${esc(query)}" autocomplete="off"></div>
  <div class="directory45">${groups.map(({label,glyph,list})=>`<section><h3>${icon(glyph)} ${label}</h3>${list.map(([a,k])=>btn(a,esc(k),'',blocked(a))).join('')}</section>`).join('')}</div>
  <div class="taskMatches45" aria-live="polite" hidden></div>`;
 const finish=g.over?['page:rank','award','Final']:watching?['observe','clock','Advance']:!active?['page:board','desk','Spectate']:['review','clock',closed?'Locked':'Review'];
 const mobile=[['page:city','city','Map'],['page:finance','bank','Rates'],['page:manage','grid','All tasks'],['page:report','chart','Results'],finish];
 const dock=mobile.map(([a,k,t],i)=>btn(a,icon(k)+t,(i===0&&tab==='city'||i===1&&pane==='pricing'||i===3&&tab==='report'||i===2&&tab==='manage')?'on':'',(!b&&i<2)||(a==='review'&&closed))).join('');
 const last=trail.at(-1);
 const back=last?`<button class="return45" data-act="back45" aria-label="Back to ${esc(last.label)}" title="Back to ${esc(last.label)} (Esc)">${icon('chev')}<span><span>Back to </span>${esc(last.label)}</span></button>`:'';
 return {nav,directory,dock,route,title,back};
}
function searchTasks(host,entries,projects){
 const search=host.querySelector('#taskSearch');
 if(!search)return;
 const results=host.querySelector('.taskMatches45'),all=host.querySelector('.directory45');
 const names=new Map([...all.querySelectorAll('button:enabled')].map(el=>[el.dataset.act,el.textContent]));
 const index=new Map(names);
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
   results.innerHTML=q?hits.map(([key,label])=>btn(key,esc(label)+icon('chev'),'listbtn')).join('')||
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
 trail.push({route,view,label,context,query,review});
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
const panes='.scroll,.numbers45,.brief45,.pair45>*,.staff-list,.detail,.districtGrid45 aside,.st-paths';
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
   // A desktop pane can be an ordinary block on phones. Anchor to the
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
 // Pin a short inspector at the top. For taller ones let the entire panel
 // pass through the viewport before pinning its last controls at the bottom.
 for(const panel of root.querySelectorAll(inspectors)){
   panel.style.setProperty('--inspector-top',Math.min(0,root.clientHeight-panel.offsetHeight-5)+'px');
 }
}):null;
function restorePosition(host,route,switching=false,returning=false){
 const root=host.querySelector('.work45');
 if(!root)return;
 compareSize?.disconnect();
 const heading=root.querySelector('.snapshot45>.between');
 if(heading)compareSize?.observe(heading);
 const panels=root.querySelectorAll(inspectors);
 if(panels.length)compareSize?.observe(root);
 for(const panel of panels)compareSize?.observe(panel);
 const rail=host.querySelector('.shortcuts45');
 if(rail)rail.scrollTop=railOffset;
 const pos=positions.get(positionKey(root));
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
const narrow={
 'Technology & training':'Upgrades','Construction':'Build','Existing offices':'Offices',
 'Assignments & time':'Assignments','Hiring & morale':'Hiring','Workload & coverage':'Coverage',
 'Pricing & staff':'Pricing & staff','Processing statement':'Statement','Merchant coverage':'Coverage',
 'Accounts & services':'Plans','Offers & catalog':'Offers','Local offers':'Local','Balances & applications':'Activity','Pricing & fit':'Pricing',
 'Research funding':'Funding','Research tree':'Tree','Combinations':'Combos','Manager queue':'Queue',
 'Rates & comparison':'Rates','Pricing presets':'Presets','Wealth management':'Wealth','Credit cards':'Cards',
 'Funding & recovery':'Funding','Maturities & stress tests':'Stress tests','Cash & lending room':'Cash',
 'Risk & corrective actions':'Risk','Board assistance & exams':'Board & exams',
 'Profit & cash':'Profit','Original forecast':'Forecast','Income & balances':'Balances','News & orders':'News',
 'Regional influence':'Region','Rival intelligence':'Rivals','Competitive actions':'Actions','Victory progress':'Goals'
};
function topics(host,view,fallback){
 const root=host.querySelector('.work45'),route=root.dataset.route;
 const groups=[...root.querySelectorAll('[data-topic45]')];
 if(groups.length<2){
   if(groups.length)root.dataset.view=groups[0].dataset.topic45;
   return;
 }
 const bar=document.createElement('nav');
 bar.className='topics45';bar.setAttribute('aria-label','Task views');
 root.before(bar);
 const choose=(idx,initial=false)=>{
   const view=groups[idx].dataset.topic45;
   if(!initial){
     if(root.dataset.view===view)return;
     capture(host,scope);
   }
   selected.set(route,view);root.dataset.view=view;
   for(const [i,node] of groups.entries()){
     node.hidden=i!==idx;
     bar.children[i].setAttribute('aria-pressed',String(i===idx));
   }
   if(!initial){
     root.scrollTop=0;
     restorePosition(host,route,true);
   }
 };
 for(const [i,node] of groups.entries()){
   const button=document.createElement('button'),name=node.dataset.topic45;
   button.type='button';
   button.setAttribute('aria-label',name);
   if(narrow[name])button.innerHTML=`<span>${esc(name)}</span><span>${esc(narrow[name])}</span>`;
   else button.textContent=name;
   button.dataset.view45=String(i);
   button.onclick=()=>choose(i);
   bar.append(button);
 }
 choose(Math.max(0,groups.findIndex(n=>n.dataset.topic45===(view||selected.get(route)||fallback))),true);
}
// A link can point to a specific field, including an enhanced select. Give
// keyboard focus to that field without opening its picker or spending money.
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
 const editor=node.closest('.study-plan,.researchEditor45');
 if(editor&&matchMedia('(max-width:900px)').matches)editor.scrollIntoView({block:'start'});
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
   const compact=options.length>8&&select.dataset.key!=='chart'||options.length>4&&options.some(o=>o.text.length>50)||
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
return {navigation,searchTasks,capture,restore:restorePosition,choices,topics,reveal,visit,back,reset,locate,previous:()=>trail.at(-1)};
};
