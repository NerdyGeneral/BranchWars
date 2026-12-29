/* Task routes, keyboard position and controls for the game shell. */
globalThis.createWorkspace=function(UI){
'use strict';

const {btn,icon,esc}=UI;
const page=k=>'page:'+k,part=k=>'pane:'+k;
function navigation(g,b,tab,pane,{active,watching,closed}){
 const books=!!g.opts.boomtowns,street=Street.enabled(g);
 const groups=[
 ['Map','city',[[page('city'),'Branch map'],[page('districts'),'Districts'],[page('opportunities'),'Opportunities'],books&&[part('development'),'City development'],books&&[part('overview'),'Divisions']]],
 ['Finance','bank',[[part('pricing'),'Rates & growth'],[part('treasury'),'Treasury'],[part('accounts'),'Statements'],[page('compliance'),'Capital & risk'],[page('compare'),'Compare plan']]],
 ['Lending','book',[[part('loans'),'Loan mix'],[part('processing'),'Loan processing'],[part('underwriting'),'Underwriting'],[part('portfolio'),'Portfolio & collections']]],
 ['Customers','companies',[[page('firms'),'Companies'],[part('products'),'Deposit products'],street&&[part('street'),'Main Street'],[part('cards'),'Cards & wealth'],books&&[part('payments'),'Merchant services']]],
 ['Network','people',[[part('team'),'Bankers'],[part('careers'),'Careers & training'],[part('projects'),'Offices & projects'],[page('branches'),'Performance']]],
 ['Management','desk',[[part('delegation'),'Limits & budgets'],[part('managers'),'Managers'],street&&[part('bidding'),'Auto-bidding']]],
 ['Strategy','path',[[part('identity'),'Bank identity'],[part('research'),'Research'],[part('studies'),'Advanced research'],[part('marketing'),'Marketing'],[part('outlook'),'Economy']]],
 ['Ownership','award',[[page('board'),'Ownership & career']]],
 ['Results','chart',[[page('report'),'Monthly report'],b&&[page('past'),'Forecast history'],b&&[page('history'),'Trends'],b&&[page('rivals'),'Compare banks'],[page('rank'),'Standings']]]
 ].map(([label,glyph,list])=>({label,glyph,list:list.filter(Boolean)}));
 const route=['finance','desk','growth','strategy'].includes(tab)?part(pane):page(tab);
 const group=groups.find(q=>q.list.some(([a])=>a===route));
 const nav=groups.map((q,i)=>{
   const to=({1:'page:finance',4:'page:desk',6:'page:strategy'})[i]||q.list[0][0];
   return `<button data-act="${to}" ${q===group?'aria-current="page"':''} ${!b&&i<7?'disabled':''}>${icon(q.glyph)}<span>${q.label}</span></button>`;
 }).join('');
 const tasks=group&&group.list.length>1?`<nav class="tasks45" aria-label="${group.label}">${group.list.map(([a,k])=>`<button ${a===route?'aria-current="page"':''} data-act="${a}">${k}</button>`).join('')}</nav>`:'';
 const directory=`<div class="directory45">${groups.map(({label,glyph,list},i)=>`<section class="panel"><h3>${icon(glyph)} ${label}</h3>${list.map(([a,k])=>btn(a,k+icon('chev'),'listbtn',!b&&i<7)).join('')}</section>`).join('')}</div>`;
 const finish=g.over?['page:rank','award','Final']:watching?['observe','clock','Advance']:!active?['page:board','desk','Spectate']:['review','clock',closed?'Locked':'Review'];
 const mobile=[['page:city','city','Map'],['page:finance','bank','Finance'],['page:manage','desk','Manage'],['page:report','chart','Results'],finish];
 const dock=mobile.map(([a,k,t],i)=>btn(a,icon(k)+t,(i===0&&group===groups[0]||i===1&&group===groups[1]||i===3&&group===groups[8]||i===2&&(!group||groups.indexOf(group)>=2&&groups.indexOf(group)<8))?'on':'',(!b&&i<2)||(a==='review'&&closed))).join('');
 return {nav,tasks,directory,dock,route};
}
// Scrolling belongs to a task, never to the whole game. Restore the active control
// on small updates without stealing focus from dialogs or a newly selected tab.
const positions=new Map();
let scope='';
function mark(el){
 if(!el)return '';
 if(el.id)return '#'+el.id;
 const attrs=Array.from(el.attributes).filter(a=>a.name.startsWith('data-')&&!['data-title'].includes(a.name));
 if(attrs.length)return el.tagName+attrs.map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('');
 return '';
}
function capture(host,key){
 if(scope!==key){scope=key;positions.clear();selected.clear();return}
 const root=host.querySelector('.work45');
 if(!root)return;
 const route=root.dataset.route,focus=document.activeElement,selector=host.contains(focus)?mark(focus):'';
 positions.set(route+'~'+(root.dataset.view||0),{y:root.scrollTop,focus:selector,idx:selector?[...host.querySelectorAll(selector)].indexOf(focus):-1,
   offsets:[...host.querySelectorAll('.scroll,.numbers45,.brief45,.tasks45,.pair45>*')].map(node=>[node.scrollLeft,node.scrollTop])});
}
function restorePosition(host,route){
 const root=host.querySelector('.work45'),pos=positions.get(route+'~'+(root?.dataset.view||0));
 if(!root)return;
 if(pos){
   root.scrollTop=pos.y;
   host.querySelectorAll('.scroll,.numbers45,.brief45,.tasks45,.pair45>*').forEach((node,i)=>{
     const offset=pos.offsets[i];
     if(offset){node.scrollLeft=offset[0];node.scrollTop=offset[1]}
   });
   if(pos.focus&&!document.querySelector('dialog[open]')){
     const focus=host.querySelectorAll(pos.focus)[pos.idx];
     if(focus?.getClientRects().length)focus.focus({preventScroll:true});
   }
 }
}
// Give dense departments a fixed row of named tasks. Switching changes only the
// active content area. Direct links can reveal an editor without moving the shell.
const selected=new Map();
function topics(host){
 const root=host.querySelector('.work45'),route=root.dataset.route;
 const groups=[...root.querySelectorAll('[data-topic45]')];
 if(!groups.length)return;
 const bar=document.createElement('nav');
 bar.className='topics45';bar.setAttribute('aria-label','Task views');
 root.before(bar);
 const choose=(idx,restore=false)=>{
   const previous=selected.get(route);
   if(!restore&&previous!==idx)capture(host,scope);
   selected.set(route,idx);
   root.dataset.view=idx;
   for(const [i,node] of groups.entries()){
     node.hidden=i!==idx;
     bar.children[i].setAttribute('aria-pressed',String(i===idx));
   }
   if(!restore){
     root.scrollTop=0;
     restorePosition(host,route);
   }
 };
 for(const [i,node] of groups.entries()){
   const button=document.createElement('button');
   button.type='button';button.textContent=node.dataset.topic45;
   button.dataset.view45=String(i);
   button.onclick=()=>choose(i);
   bar.append(button);
 }
 choose(groups[selected.get(route)]?selected.get(route):0,true);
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
   el.textContent=o.text;el.disabled=o.disabled;el.setAttribute('aria-pressed',String(o.selected));
   el.onclick=()=>{dialog.close();if(select.isConnected)set(o)};
   rows.append(el);
 }
 if(search)search.oninput=()=>{
   const words=search.value.toLowerCase().trim().split(/\s+/);
   for(const row of rows.children)row.hidden=!words.every(w=>row.textContent.toLowerCase().includes(w));
   dialog.querySelector('small').hidden=!!rows.querySelector('button:not([hidden])');
 };
 dialog.onclose=()=>{dialog.remove();if(opener.isConnected)opener.focus({preventScroll:true})};
 document.body.appendChild(dialog);dialog.showModal();
 const active=rows.querySelector('[aria-pressed="true"]');
 active?.scrollIntoView({block:'nearest'});
 if(!search)active?.focus({preventScroll:true});
}
function choices(host){
 for(const select of host.querySelectorAll('select:not([multiple])')){
   if(select.dataset.enhanced||!select.options.length||select.hidden)continue;
   const options=[...select.options];
   const name=select.getAttribute('aria-label')||select.closest('label')?.firstChild?.textContent?.trim()||select.name||'Choose an option';
   const id=select.id||Object.entries(select.dataset).map(pair=>pair.join('-')).join('-')||name;
   const compact=(select.dataset.key!=='chart'&&options.length>8)||options.length===1||options.some(o=>o.text.length>50)||
     select.closest('td,.staff-row,.maptools,.officecard')||select.dataset.st==='source'||select.dataset.banker==='site';
   let sync;
   const set=option=>{
     if(select.disabled||option.disabled||option.selected)return;
     select.selectedIndex=option.index;
     select.dispatchEvent(new Event('input',{bubbles:true}));
     if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
     if(select.isConnected)sync();
   };
   if(compact){
     const el=document.createElement('button');
     el.type='button';el.className='lookup45';el.dataset.choice45=id;
     el.setAttribute('aria-haspopup','dialog');
     el.onclick=event=>{event.preventDefault();picker(select,name,options,set,el)};
     sync=()=>{
       const text=select.selectedOptions[0]?.text||'Choose';
       el.disabled=select.disabled||options.length===1;
       el.setAttribute('aria-label',name+' · '+text);
       el.title=text;
       el.innerHTML=`<span>${esc(text)}</span>${el.disabled?'':icon('chev')}`;
     };
     select.after(el);
   }else{
     const group=document.createElement('span');
     group.setAttribute('role','group');group.setAttribute('aria-label',name);
     group.className='choices45 wrap45';
     sync=()=>[...group.children].forEach((el,i)=>{
       el.setAttribute('aria-pressed',String(options[i].selected));
       el.disabled=select.disabled||options[i].disabled;
     });
     for(const option of options){
       const el=document.createElement('button');
       el.type='button';el.textContent=option.text;el.dataset.choice45=id+'-'+option.index;
       el.onclick=event=>{event.preventDefault();set(option)};
       group.append(el);
     }
     select.after(group);
   }
   select.dataset.enhanced='true';select.hidden=true;sync();
   select.addEventListener('change',sync);
 }
}
return {navigation,capture,restore:restorePosition,choices,topics,reveal};
};
