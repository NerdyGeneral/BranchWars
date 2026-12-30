/* The designer owns a draft and a private, read-only sample bank. Neither
   the preview nor the editor receives a live game, seat, plan or save. */
globalThis.openLayoutEditor=function(options){
'use strict';
const {layout,origin,group,icon,esc,apply}=options;
const L=BWLayout;
if(document.getElementById('layout47'))return;
const opener=document.activeElement;
const glyphs={
 menu:'M3 4h18v16H3zM9 4v16M5.8 8h.4m-.4 4h.4',
 tabs:'M3 8h18v12H3zM3 8V4h7v4m3-3h3m3 0h2',
 panels:'M3 4h18v16H3zM3 9h18M15 9v11',
 comments:'M4 4h16v12H9l-5 4zM8 8h8m-8 4h5',
 desktop:'M2 4h20v13H2zM8 21h8m-4-4v4',
 phone:'M6 2h12v20H6zM10 18h4',
 edit:'M4 15 16 3l5 5L9 20 3 21zm10-10 5 5',
 grip:'M8 5h.2M15 5h.2M8 12h.2M15 12h.2M8 19h.2M15 19h.2',
 left:'M20 12H4m7-7-7 7 7 7',down:'M12 4v16m-6-6 6 6 6-6',
 up:'M12 20V4m-6 6 6-6 6 6',import:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
 redo:'M14 5l5 5-5 5M19 10H8a6 6 0 0 0-6 6v2',
 fit:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
 remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 5v5m4-5v5',
 copy:'M8 8h12v13H8zM16 8V3H3v13h5',check:'m4 13 5 5L20 6',
 find:'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0zm-2 4 7 7',
 reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',swap:'M3 7h17l-4-4m5 14H4l4 4'
};
const art=k=>glyphs[k]?`<svg class="i lc-symbol-${k}" aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[k]}"/></svg>`:icon(k);
const button=(a,k,label,cls='',attrs='')=>`<button type="button" data-ed="${esc(a)}" class="${cls}" ${attrs}>${k?art(k):''}${label?'<span>'+esc(label)+'</span>':''}</button>`;
const symbol=(a,k,title,attrs='')=>button(a,k,'','lc-icon',`title="${esc(title)}" aria-label="${esc(title)}" ${attrs}`);
const pressed=test=>'aria-pressed="'+!!test+'"',disabled=test=>test?'disabled':'';
const title=(name,more='')=>`<div class="lc-title"><h2>${esc(name)}</h2>${more}</div>`;
const grip=`<span class="lc-handle" aria-hidden="true">${art('grip')}</span>`;
const modes={menu:'Menu',tabs:'Tabs',panels:'Panels',comments:'Comments'};
let draft=L.clone(layout),device=matchMedia('(max-width:700px)').matches?'phone':'desktop';
let screen=L.screens.includes(origin)?origin:'page:city',context=group,mode='menu',detail=null;
let expanded=false,ready=false,lastStatus,offset=0,drag=null,renderId=0,hover=null,activeNote=-1;
const past=[],future=[];
const dlg=document.createElement('dialog');
dlg.id='layout47';dlg.setAttribute('aria-labelledby','layoutTitle47');
dlg.innerHTML=`<header class="lc-head">
 <h1 id="layoutTitle47">${icon('bank')}Customize UI</h1>
 <div class="lc-history">${symbol('undo','undo','Undo layout edit (Ctrl+Z)')+symbol('redo','redo','Redo layout edit (Ctrl+Y)')+symbol('reset','reset','Reset layout')}</div>
 <div class="lc-files">${button('import','import','Import','','title="Import layout" aria-label="Import layout"')}
 ${button('export','save','Export JSON','','title="Download layout and comments" aria-label="Export JSON"')}</div>
 <div class="lc-finish">${button('cancel',null,'Cancel')+button('apply','check','Apply layout','lc-apply')}</div>
 </header>
 <div class="lc-body">
 <aside class="lc-side">
  <nav class="lc-modes" aria-label="Layout tools">${Object.entries(modes).map(([key,label])=>button('mode:'+key,key,label)).join('')}</nav>
  <div class="lc-edit"></div>
  <button type="button" class="lc-summary" data-ed="summary"></button>
 </aside>
 <main class="lc-stage">
  <div class="lc-previewbar">
   ${button('screens','find','','lc-switch','title="Choose a preview screen"')}
   <div class="lc-devices">${button('device:desktop','desktop','Desktop','','aria-label="Desktop preview"')+button('device:phone','phone','Phone','','aria-label="Phone preview"')}</div>
   ${symbol('expand','expand','Enlarge preview')}
  </div>
  <div class="lc-canvas">
   <div class="lc-frame"><iframe title="Sample bank layout preview" tabindex="-1"></iframe></div>
   <p class="lc-loading" role="status">Opening sample bank…</p>
  </div>
  <footer class="lc-caption"><span></span>${button('comment','comments','Comment here')}</footer>
 </main>
 </div>
 <div class="lc-message" role="status" aria-live="polite"></div>
 <input type="file" accept=".json,application/json" hidden id="layoutImport47">`;
document.body.append(dlg);dlg.showModal();
const $=s=>dlg.querySelector(s),all=s=>[...dlg.querySelectorAll(s)];
const side=$('.lc-edit'),frame=$('iframe'),canvas=$('.lc-canvas'),summary=$('.lc-summary');
const doc=frame.contentDocument,win=frame.contentWindow;
const actionEl=a=>all('[data-ed]').find(n=>n.dataset.ed===a);
const task=()=>context?.owner||L.route(screen);
const keyOf=()=>context?.target||screen;
function clearMessage(){
 clearTimeout(lastStatus);
 $('.lc-message').textContent='';
}
function tell(text){
 const status=$('.lc-message');status.textContent=text;
 clearTimeout(lastStatus);lastStatus=setTimeout(()=>{status.textContent=''},5200);
}
function summaryText(){
 const n=L.changes(draft).length,c=draft.comments.length;
 return n+' layout change'+(n===1?'':'s')+' · '+c+' comment'+(c===1?'':'s');
}
function refresh(){
 for(const id of Object.keys(modes))actionEl('mode:'+id).setAttribute('aria-pressed',String(id===mode));
 for(const id of ['desktop','phone'])actionEl('device:'+id).setAttribute('aria-pressed',String(device===id));
 actionEl('undo').disabled=!past.length;
 actionEl('redo').disabled=!future.length;
 summary.innerHTML=`<span>Review changes<small>${summaryText()}</small></span>${icon('chev')}`;
 const current=$('.lc-switch');
 current.innerHTML=art('find')+'<span>'+esc(L.name(L.route(screen)))+'</span>'+icon('chev');
 current.setAttribute('aria-label','Choose screen · '+L.path(screen));
 const guide={menu:'Select a task to preview it. Drag shortcuts to move them.',tabs:'Select a screen, then add a tab or change its position.',panels:'Drag matching panels to swap their positions.',comments:'Select any control in the preview to pin a comment.'};
 $('.lc-caption span').textContent='Sample bank  ·  '+guide[mode];
 actionEl('comment').hidden=mode==='comments';
 dlg.dataset.device=device;dlg.dataset.mode=mode;
 if(ready)doc.documentElement.dataset.editmode=mode;
 if(detail)side.dataset.form=detail.type;
 else delete side.dataset.form;
}
function close(){
 cancelDrag();resize.disconnect();clearTimeout(lastStatus);
 dlg.close();dlg.remove();
 if(opener?.isConnected)opener.focus({preventScroll:true});
}
function exit(){
 if(detail?.type==='leave'){back();return}
 if(hasInput()||!L.equal(layout,draft))return show({type:'leave',previous:detail});
 close();
}
function queueValue(next,redo=false){
 if(L.equal(next,draft))return;
 past.push(draft);
 if(past.length>80)past.shift();
 if(!redo)future.length=0;
 draft=next;
}
function update(fn,message='',focus=''){
 const next=L.clone(draft);
 fn(next);queueValue(L.validate(next));
 detail=null;
 draw(focus);preview();
 if(message)tell(message);
}
function history(undo){
 if(hasInput())return tell('Save or cancel the edit first.');
 if(undo&&past.length){future.push(draft);draft=past.pop()}
 else if(!undo&&future.length)queueValue(future.pop(),true);
 else return;
 detail=null;activeNote=-1;
 if(context&&!draft.tabs[context.owner]?.some(x=>x.id===context.target))context=null;
 draw();preview();
}
function hasInput(){
 if(!detail||detail.initial===undefined)return false;
 if($('#layoutText47')?.value!==detail.initial)return true;
 if(detail.type==='edit')return detail.selected!==undefined&&detail.selected!==+detail.key.split(':')[1];
 if(detail.type==='note'){
   const saved=draft.comments[detail.index];
   return !!saved&&(saved.kind!==detail.kind||!L.equal(saved.pin,detail.pin));
 }
 return false;
}
function show(next){
 if(expanded&&next)expand();
 if(!detail)offset=$('.lc-scroll')?.scrollTop||0;
 detail=next;draw();
}
function back(){
 if(detail?.type==='leave'||detail?.type==='discard')return show(detail.previous);
 if(hasInput())return show({type:'discard',previous:detail});
 detail=null;activeNote=-1;draw();markers();
}
function switchMode(next){
 mode=next;detail=null;activeNote=-1;offset=0;
 if(!L.destinations.has(task())&&mode==='tabs'){screen='page:city';context=null;preview()}
 draw('',false);markers();
}
function navigate(id,owner=''){
 if(!L.screens.includes(id))return;
 context=owner&&owner!==L.route(id)?{owner,target:id}:null;
 screen=id;activeNote=-1;detail=null;offset=0;
 if(!L.destinations.has(task())&&mode==='tabs')mode='comments';
 if(expanded&&mode==='comments')expand();
 draw('',false);preview();
}
// Rows share a move model with the preview. Move buttons, touch and
// pointer drag all edit the same arrays of stable destination IDs.
const help=text=>'<p class="lc-hint">'+esc(text)+'</p>';
const scroll=html=>'<div class="lc-scroll">'+html+'</div>';
const pair=html=>'<div class="lc-actions">'+html+'</div>';
const rowButton=(a,k,label,attrs='')=>button(a,k,label,'lc-main',attrs);
function moves(key,i,n,label){
 return symbol('up:'+key,'up','Move '+label+' up',disabled(i===0))+
   symbol('down:'+key,'down','Move '+label+' down',disabled(i===n-1));
}
function taskRow(it,key,enabled=true){
 const current=keyOf(),active=current===it.id||L.route(current)===it.id;
 const glyph=L.destinations.get(L.route(it.id)).icon;
 return `<div class="lc-row" data-move="${key}" ${active?'data-current':''}>
   ${grip}${button('see:'+key,glyph,L.label(it),'lc-rowtitle',`title="Preview ${esc(L.path(it.id))}"`)}
   ${symbol('edit:'+key,'edit','Edit '+L.label(it))}${enabled?symbol('unpin:'+key,'close','Unpin '+L.label(it)):''}</div>`;
}
function menuView(){
 const n=draft.sidebar.reduce((v,s)=>v+s.links.length,0);
 if(device==='phone'){
   return title('Phone shortcuts')+help('Choose three tasks for the bottom bar. All tasks and Review stay in reach.')+
    scroll(`<div class="lc-dock">${draft.dock.map((it,i)=>
      `${i===2?'<div class="lc-locked">'+icon('grid')+'All tasks <small>Fixed</small></div>':''}
       ${taskRow(it,'dock:'+i,false)}`).join('')}
     <div class="lc-locked">${icon('clock')}Review <small>Fixed</small></div></div>`+
     help('Use the pencil to choose another task or edit its short name. For the sidebar, switch to Desktop.'));
 }
 const actions=rowButton('add','plus','Add shortcut',disabled(n>=L.limits.shortcuts))+
   button('newGroup','folder','New group','',disabled(draft.sidebar.length>=L.limits.sections));
 return title('Sidebar')+help('Drag between groups, or drop a shortcut onto the previewed task to add a tab. All tasks keeps every screen.')+pair(actions)+
   scroll(draft.sidebar.map((section,i)=>`<section class="lc-group">
   <div class="lc-row lc-groupname" data-move="group:${i}">${grip}
    ${button('edit:group:'+i,null,section.name,'lc-rowtitle')}
    ${symbol('edit:group:'+i,'edit','Edit group '+section.name)}
    ${symbol('add:'+i,'plus','Add to '+section.name,disabled(n>=L.limits.shortcuts))}
   </div>
   ${section.links.map((link,j)=>taskRow(link,'link:'+i+':'+j)).join('')||
    `<button data-move="empty:${i}" class="lc-empty" data-ed="add:${i}">Drop or add a shortcut</button>`}
   </section>`).join(''));
}
function tabView(){
 const owner=task(),rows=L.tabs(draft,owner);
 const busy=rows.length>=L.limits.tabs;
 return title(L.name(owner),symbol('screens','swap','Change workspace'))+
  help('Drag tabs to reorder or drop one on the sidebar to pin it. Add tab links another task or view here.')+
  pair(rowButton('addTab','plus','Add tab',disabled(busy))+button('screens','find','Switch screen'))+
  scroll(rows.map((it,i)=>{
    const linked=L.route(it.id)!==owner;
    const key='tab:'+i;
    return `<div class="lc-row lc-tabrow" data-move="${key}" ${it.id===keyOf()?'data-current':''}>
     ${grip}<button class="lc-rowtitle" data-ed="see:${key}"><span>${esc(L.label(it))}
       <small>${esc(linked?L.path(it.id):it.label?L.name(it.id):'Original view')}</small></span></button>
     ${symbol('edit:'+key,'edit','Edit tab '+L.label(it))}${linked?symbol('unpin:'+key,'close','Remove tab '+L.label(it)):''}</div>`;
   }).join('')+help(busy?'This screen has the maximum of 12 tabs. Remove a linked tab to add another.':
    'The first original view opens from the sidebar. Original views stay available even after you link them elsewhere.'));
}
function position(key){
 const choices=L.positions[key].map(k=>button('position:'+key+':'+k,null,k[0].toUpperCase()+k.slice(1),'',pressed(draft.positions[key]===k))).join('');
 return `<div class="lc-place"><b>${esc(L.modes[key])}</b><div class="lc-options" role="group" aria-label="${esc(L.modes[key])}">${choices}</div></div>`;
}
function panelSection(key){
 const [label,,,names]=L.panels[key],ids=L.order(draft,key);
 return `<section class="lc-block"><h3>${esc(label)}</h3>
  ${ids.map((id,i)=>{
   const name=names[id],ref='block:'+key+':'+i;
   return `<div class="lc-row" data-move="${ref}">${grip}${button('find:'+ref,null,name,'lc-rowtitle')}
     ${moves(ref,i,ids.length,name)}</div>`;
  }).join('')}</section>`;
}
function panelView(){
 const keys=Object.keys(L.panels).filter(key=>L.panels[key][1]===screen);
 const here=screen==='page:city',workspace=!['setup','review'].includes(screen);
 if(workspace&&!here)keys.push('figures');
 const text=keys.length?'Drag a panel or use the arrows. Changes follow this screen across campaigns.':'Choose a game screen to rearrange panels.';
 const controls=(device==='desktop'?position('sidebar')+(here?position('bank'): ''):'')+
   (workspace&&!here?position('figures'):'');
 return title('Panels',symbol('screens','find','Choose another screen'))+help(text)+
  scroll(controls+keys.map(panelSection).join('')+
  (here?'':button('showMap','city','Map panels','lc-wide'))+
  button('panelScreens','grid','Browse panel layouts','lc-wide')+
  help('Some panels only appear after a close or a change in your bank. Use Comments to request other moves.'));
}
function notesView(){
 const notes=draft.comments;
 return title('Comments',`<small>${notes.length} / ${L.limits.comments}</small>`)+
  help(device==='phone'?'Enlarge the preview, then tap a spot to pin a comment. Or write about the whole screen.':'Click a spot in the preview to pin a comment, or write about the whole screen.')+
  pair(rowButton('newNote','plus','Screen note',disabled(notes.length>=L.limits.comments))+
    button('screens','find','Switch screen'))+
  scroll(!notes.length?`<div class="lc-placeholder">${art('comments')}<h3>No comments yet</h3><p>For example, select Expected profit and ask to see the change from last month.</p></div>`:
   notes.map((note,i)=>`<div class="lc-note" ${activeNote===i?'data-current':''}>
     <button data-ed="note:${i}"><b>${i+1}</b>
     <span><strong>${esc(note.pin?.label||L.name(note.screen))}</strong>
      <small>${esc(L.path(note.screen))} · ${note.device}</small><span>${esc(note.text)}</span></span></button>
     <div><small>${esc(note.kind)}</small>${button('note:'+i,'edit','Edit')+symbol('delete:'+i,'remove','Delete comment '+(i+1))}</div>
    </div>`).join(''));
}
function entry(ref,value=draft){
 const [kind,a,b]=ref.split(':');
 if(kind==='link')return value.sidebar[a].links[b];
 if(kind==='group')return value.sidebar[a];
 if(kind==='tab')return L.tabs(value,task())[a];
 if(kind==='dock')return value.dock[a];
}
function refs(ref,value=draft){
 const [kind,a,b]=ref.split(':');
 if(kind==='link')return [value.sidebar[a].links,+b];
 if(kind==='group')return [value.sidebar,+a];
 if(kind==='tab')return [L.tabs(value,task()),+a];
 if(kind==='dock')return [value.dock,+a];
 if(kind==='block')return [L.order(value,a),+b];
}
function keepList(next,ref,list){
 if(ref.startsWith('tab:'))next.tabs[task()]=list;
 if(ref.startsWith('block:'))next.orders[ref.split(':')[1]]=list;
}
function accepts(from,to){
 if(!to||from===to)return false;
 const [a,x]=from.split(':'),[b,y]=to.split(':');
 return a==='link'&&['group','empty'].includes(b)||a===b&&(a!=='block'||x===y);
}
function move(from,to,after=null){
 if(!accepts(from,to))return;
 const [type,a]=to.split(':'),transfer=from.startsWith('link:')&&['group','empty'].includes(type);
 const [,i]=refs(from);
 const same=!from.startsWith('link:')||from.split(':')[1]===a;
 let [,j]=transfer?[draft.sidebar[a].links,0]:refs(to);
 if(after!==null&&!transfer){
   if(after)j++;
   if(same&&i<j)j--;
 }
 const prefix=transfer?'link:'+a:to.slice(0,to.lastIndexOf(':'));
 if(same&&j===i)return;
 update(next=>{
   const [rows]=refs(from,next);
   const [object]=rows.splice(i,1);
   const list=same?rows:next.sidebar[a].links;
   list.splice(j,0,object);
   keepList(next,from,rows);
 },'','edit:'+prefix+':'+j);
 const moved=side.querySelector(`[data-move="${prefix}:${j}"]`);
 moved?.scrollIntoView({block:'nearest'});
 moved?.classList.add('lc-moved');
}
function heading(text){
 return `<div class="lc-title lc-back">${symbol('back','left','Back to '+modes[mode])}<h2>${esc(text)}</h2></div>`;
}
function chooseGroup(chosen){
 return `<fieldset><legend>Sidebar group</legend>${draft.sidebar.map((s,i)=>`<label><input name="group47" type="radio" value="${i}" ${i===chosen?'checked':''}>${esc(s.name)}</label>`).join('')}</fieldset>`;
}
function editForm(){
 const ref=detail.key,it=ref&&entry(ref),[kind,a]=ref?.split(':')||['group'];
 const isGroup=kind==='group',newGroup=!it;
 const value=detail.value??(isGroup?it?.name||'':L.label(it)),len=kind==='dock'?L.limits.dock:L.limits.label;
 const headingText=newGroup?'New group':({group:'Edit group',link:'Edit shortcut',dock:'Phone shortcut',tab:'Edit tab'})[kind];
 detail.initial??=value;
 const [rows,index]=newGroup?[[],0]:refs(ref);
 const start=pair(rowButton('saveEdit','check',newGroup?'Create group':'Save')+button('back',null,'Cancel'));
 return heading(headingText)+scroll(
  (isGroup?'':`<p class="lc-path">${esc(L.path(it.id))}</p>`)+
  `<label class="lc-field">${isGroup?'Group name':'Display name'}<input id="layoutText47" maxlength="${len}" value="${esc(value)}" autocomplete="off"></label>`+
  (kind==='link'?chooseGroup(detail.selected??+a):'')+
  (kind==='dock'?button('replace:'+a,'swap','Choose another task','lc-wide'):'')+
  (newGroup?'':`<div class="lc-reorder">Position ${index+1} of ${rows.length}
     ${button('up:'+ref,'up','Up','',disabled(index===0))}
     ${button('down:'+ref,'down','Down','',disabled(index===rows.length-1))}
   </div>`)+
  (isGroup?newGroup?'':draft.sidebar.length===1?help('At least one group stays available.'):
    button('removeGroup:'+a,'remove','Remove group','lc-remove')+help('Shortcuts in this group will be unpinned. The tasks stay in All tasks.'):
    (kind==='link'||kind==='tab'&&L.route(it.id)!==task())?button('unpin:'+ref,'remove',kind==='link'?'Unpin shortcut':'Remove tab','lc-remove'):'')
 )+start;
}
function saveEdit(){
 const ref=detail.key,value=$('#layoutText47').value.trim();
 if(!value){$('#layoutText47').focus();return tell('Enter a name first.')}
 const selected=$('input[name="group47"]:checked')?.value;
 const [kind,a,b]=ref?.split(':')||['new'];
 update(next=>{
   if(!ref)return next.sidebar.push({name:value,links:[]});
   const [rows,i]=refs(ref,next);
   if(kind==='group')rows[i].name=value;
   else rows[i].label=value===L.name(rows[i].id)?'':value;
   keepList(next,ref,rows);
   if(kind==='link'&&a!==selected)next.sidebar[selected].links.push(...rows.splice(+b,1));
 },ref?'Saved to draft.':'Group created. Use + to add shortcuts.');
 if(!ref)$('.lc-scroll').scrollTop=$('.lc-scroll').scrollHeight;
}
function picker(){
 const {type,index}=detail;
 const headingText={screens:'Choose a screen',add:'Add shortcut',replace:'Choose phone shortcut',addTab:'Add tab',panelScreens:'Panel layouts'}[type];
 const blocked=new Set((type==='add'?draft.sidebar.flatMap(s=>s.links):type==='addTab'?L.tabs(draft,task()):type==='replace'?draft.dock:[]).map(x=>x.id));
 const buttons=[];
 const offer=(id,index,group)=>{
   const def=L.destinations.get(L.route(id));
   const pinned=blocked.has(id);
   const title=L.name(id),subtitle=L.view(id)?L.name(L.route(id)):group;
   if(type==='addTab'&&L.route(id)===task()&&!pinned)return;
   const k=def?.icon||'grid';
   buttons.push(`<button type="button" data-ed="pick:${index}" data-search="${esc([title,subtitle,group].join(' ').toLowerCase())}" ${disabled(pinned)}>
    ${art(k)}<span>${esc(title)}<small>${esc(subtitle)}</small></span>${art(pinned?'check':type==='screens'||type==='panelScreens'?'chev':'plus')}</button>`);
 };
 L.screens.forEach((id,i)=>{
   const def=L.destinations.get(L.route(id));
   if(type==='panelScreens'){
     if(!Object.values(L.panels).some(x=>x[1]===id))return;
   }else if(type!=='screens'&&!L.choices.includes(id))return;
   offer(id,i,def?.group||'Game');
 });
 const place=type==='add'?draft.sidebar[index].name:type==='addTab'?L.name(task()):null;
 return heading(headingText)+(place?help('Adding to '+place+'. Choose a task or a specific view.'):'')+
   '<input type="search" id="layoutFind47" aria-label="Find a screen" autocomplete="off" placeholder="Find a task or view">'+
   scroll('<div class="lc-picker">'+buttons.join('')+'<p hidden>No matches. Try another name.</p></div>');
}
function pick(id){
 const {type,index}=detail;
 if(type==='screens'||type==='panelScreens')return navigate(id);
 const owner=task(),entry=L.item(id);
 if(type==='replace'){
   const full=L.name(id);
   const short={'page:city':'Map','pane:pricing':'Rates','page:report':'Results','pane:payments':'Merchants','pane:cards':'Cards',
    'page:government':'Government','page:cashops':'Cash','pane:pricing#Deposit products':'Deposits','pane:research#Advanced research':'Advanced'}[id];
   if(short||full.length>L.limits.dock)entry.label=short||full.slice(0,L.limits.dock-1).trimEnd()+'…';
 }
 const next=L.clone(draft);
 let ref;
 if(type==='addTab'){
   const list=next.tabs[owner]=L.tabs(next,owner);
   list.push(entry);ref='tab:'+(list.length-1);
 }else if(type==='add'){
   const list=next.sidebar[index].links;
   list.push(entry);ref='link:'+index+':'+(list.length-1);
 }else{
   next.dock[index]=entry;ref='dock:'+index;
 }
 queueValue(L.validate(next));
 navigate(id,type==='addTab'?owner:'');
 side.querySelector(`[data-move="${ref}"]`)?.scrollIntoView({block:'nearest'});
 if(type==='replace')show({type:'edit',key:ref});
 else tell('Added '+L.name(id)+'. Use the pencil to rename or move it.');
}
function unpin(ref){
 const row=entry(ref);
 if(ref.startsWith('tab:')&&L.route(row.id)===task())return;
 const owner=task(),reset=ref.startsWith('tab:')&&context?.target===row.id;
 if(reset){screen=owner;context=null}
 update(next=>{
   const [rows,i]=refs(ref,next);
   rows.splice(i,1);
   keepList(next,ref,rows);
 },L.label(row)+' removed. Undo to restore.');
}
// A pin names a control in the generated sample, plus a fractional offset
// within it. No screenshots, field values or HTML are copied into the file.
const targets='[data-place],button,label,input,select,h1,h2,h3,h4,h5,.kv,th,td,[data-move-block],.panel,.topbar,.rail45,.work45,.pulse45,nav,.home,.mapframe,.mapcard,.mapfoot,.dialogbody,.atlasBoard47,.lc-pinTarget';
const targetKey=el=>{
 for(const key of ['data-place','data-move-block','data-key','data-act','data-slider','id','aria-label']){
   const s=el.getAttribute(key);
   if(s)return (key+'='+s).slice(0,180);
 }
 const block=el.closest('[data-move-block]');
 const base=block?.dataset.moveBlock||el.closest('[data-topic45]')?.dataset.topic45||'';
 return (base+'/'+el.tagName+'.'+(el.classList[0]||'')+'/'+(el.textContent||'').trim().slice(0,60)).replace(/\s+/g,' ').slice(0,180);
};
let targetIndex;
function targetList(key){
 // The sample has static controls until the next preview render. Build
 // their lookup once, even when many comments move during one scroll.
 if(!targetIndex){
   targetIndex=new Map();
   for(const node of doc.querySelectorAll(targets)){
     const id=targetKey(node);
     if(!targetIndex.has(id))targetIndex.set(id,[]);
     targetIndex.get(id).push(node);
   }
 }
 return targetIndex.get(key)||[];
}
function pinAt(node,e){
 const el=node.closest(targets)||doc.querySelector('.work45,.home');
 if(!el)return;
 const r=el.getBoundingClientRect(),key=targetKey(el);
 const raw=el.getAttribute('aria-label')||el.title||el.labels?.[0]?.innerText||el.querySelector('h2,h3,h4')?.textContent||
  el.innerText||el.getAttribute('placeholder')||key;
 const fraction=n=>Math.round(Math.min(1,Math.max(0,n))*1000)/1000;
 return {key,index:Math.max(0,targetList(key).indexOf(el)),label:raw.trim().replace(/\s+/g,' ').slice(0,96)||L.name(screen),
   x:fraction((e.clientX-r.x)/Math.max(1,r.width)),y:fraction((e.clientY-r.y)/Math.max(1,r.height))};
}
function noteOwner(c){
 return c.host&&draft.tabs[c.host]?.some(x=>x.id===c.screen)?c.host:'';
}
function matchesNote(c){
 return c.screen===screen&&c.device===device&&noteOwner(c)===(context?.owner||'');
}
function markers(){
 if(!ready)return;
 doc.querySelectorAll('.lc-marker').forEach(el=>el.remove());
 if(mode!=='comments')return;
 const parent=doc.querySelector('dialog[open]')||doc.body;
 function drawPin(pin,index){
   const el=targetList(pin.key)[pin.index];
   if(!el||!el.getClientRects().length)return;
   const r=el.getBoundingClientRect(),x=r.left+r.width*pin.x,y=r.top+r.height*pin.y;
   if(x<0||y<0||x>=win.innerWidth||y>=win.innerHeight)return;
   const under=doc.elementFromPoint(x,y);
   if(under&&!el.contains(under)&&!under.contains(el))return;
   const marker=doc.createElement('span');marker.className='lc-marker';
   marker.dataset.note=String(index);
   marker.style.left=Math.max(15,Math.min(win.innerWidth-15,x))+'px';
   marker.style.top=Math.max(15,Math.min(win.innerHeight-15,y))+'px';
   marker.textContent=index<0?'+':String(index+1);
   if(index===activeNote||index===-1)marker.dataset.active='';
   parent.append(marker);
 }
 draft.comments.forEach((c,i)=>{if(c.pin&&matchesNote(c)&&!(detail?.type==='note'&&i===detail.index))drawPin(c.pin,i)});
 if(detail?.type==='note'&&detail.pin)drawPin(detail.pin,detail.index);
}
function noteForm(){
 const current=detail.index>=0,txt=detail.value??'';
 detail.initial??=txt;
 return heading(current?'Edit comment':'New comment')+scroll(
  `<div class="lc-anchor">${art(detail.pin?'flag':'comments')}<div><strong>${esc(detail.pin?.label||L.name(screen))}</strong>
   <small>${esc(L.path(screen))} · ${device}</small></div>
   ${symbol('unpinNote','close','Remove pin, keep the comment',detail.pin?'':'hidden')}</div>`+
   help('Select a different spot in the preview to move the pin.')+
   `<div class="lc-options lc-kinds">${L.kinds.map((k,i)=>button('kind:'+i,null,k,'',pressed(k===detail.kind))).join('')}</div>
    <label class="lc-field">What would you like changed?
     <textarea id="layoutText47" rows="5" maxlength="${L.limits.message}" placeholder="Describe the change you want here…">${esc(txt)}</textarea></label>`+
   (current?button('delete:'+detail.index,'remove','Delete comment','lc-remove'):'')
 )+pair(rowButton('saveNote','check','Save comment')+button('back',null,'Cancel'));
}
function editNote(i=-1,pin){
 const c=draft.comments[i];
 if(!c&&draft.comments.length>=L.limits.comments)return tell('This layout already has 100 notes. Remove one before adding another.');
 mode='comments';activeNote=i;
 if(c){
   screen=c.screen;device=c.device;
   context=noteOwner(c)?{owner:c.host,target:c.screen}:null;
 }
 if(expanded)expand();
 show({type:'note',index:i,kind:c?.kind||L.kinds[0],value:c?.text||'',pin:pin||c?.pin});
 if(c)preview(true);
 else markers();
}
function saveNote(){
 const text=$('#layoutText47').value.trim();
 if(!text){$('#layoutText47').focus();tell('Write your comment before saving.');return}
 const {kind,index,pin}=detail;
 activeNote=index<0?draft.comments.length:index;
 const note={kind,screen,device,text,pin,host:context?.owner};
 update(next=>{next.comments[activeNote]=note},'Comment saved to the draft.','note:'+activeNote);
 actionEl('note:'+activeNote)?.scrollIntoView({block:'nearest'});
}
function exportFile(){
 const a=document.createElement('a');
 const json=JSON.stringify(L.file(draft),null,2);
 const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
 a.download='Branch-Wars-UI-4.7.json';a.href=url;
 dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 tell('Attach Branch-Wars-UI-4.7.json to this chat. It contains your layout and saved comments.');
}
async function importFile(file){
 if(!file)return;
 try{
   if(file.size>L.limits.bytes)throw Error('Choose a UI export under 1.5 MB.');
   const next=L.decode(await file.text());
   if(!dlg.open)return;
   queueValue(next);detail=null;context=null;activeNote=-1;
   show({type:'summary'});preview();
   tell('Layout loaded as a draft. Apply to keep it or Undo to return.');
 }catch(err){tell(err.message)}
}
async function copyBrief(){
 const text=L.brief(draft);
 try{await navigator.clipboard.writeText(text);tell('Summary copied. Paste it into chat or attach the JSON for exact positions.')}
 catch{
   if(!dlg.open)return;
   show({type:'copy'});
   const field=$('.lc-copyarea');field.focus();field.select();
 }
}
function reviewView(){
 const lines=L.changes(draft);
 return heading('Review changes')+help('Export the JSON and attach it to your chat. It includes this layout and your saved comments. Your bank and orders stay private.')+
   scroll(`<h3>Layout · ${lines.length}</h3>${lines.length?'<ul>'+lines.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':help('Default layout')}
    <h3>Comments · ${draft.comments.length}</h3>${draft.comments.map((c,i)=>`<button class="lc-reviewnote" data-ed="note:${i}"><b>${i+1}. ${esc(L.path(c.screen))} · ${c.device}</b>${esc(c.text)}</button>`).join('')}
    ${button('reset','reset','Restore default layout','lc-wide')}`)+
   pair(rowButton('export','save','Export JSON')+button('copy','copy','Copy brief'));
}
function panel(){
 switch(detail?.type){
   case 'screens':case 'panelScreens':case 'add':case 'addTab':case 'replace':return picker();
   case 'edit':return editForm();
   case 'note':return noteForm();
   case 'summary':return reviewView();
   case 'copy':return heading('Copy brief')+help('Select and copy this text, then paste it into chat.')+
     `<textarea aria-label="Layout brief" class="lc-copyarea" readonly>${esc(L.brief(draft))}</textarea>`;
   case 'leave':case 'discard':{
     const leave=detail.type==='leave';
     return title(leave?'Leave the editor?':'Discard this edit?')+help(leave?'Your draft has not been applied. A JSON download you already made will stay available.':'The rest of your layout will stay in the editor.')+
      pair(rowButton('back',null,'Keep editing')+button(leave?'discardAll':'discard',null,leave?'Discard draft':'Discard edit'));
   }
 }
 return {menu:menuView,tabs:tabView,panels:panelView,comments:notesView}[mode]();
}
function draw(focus='',preserve=true){
 if(!preserve)offset=0;
 else if(!detail&&$('.lc-scroll')&&!side.hasAttribute('data-detail'))offset=$('.lc-scroll').scrollTop;
 side.toggleAttribute('data-detail',!!detail);
 side.innerHTML=panel();
 if(!detail&&$('.lc-scroll'))$('.lc-scroll').scrollTop=offset;
 summary.hidden=!!detail;
 refresh();
 const field=$('#layoutFind47,#layoutText47');
 const dest=focus?actionEl(focus):field;
 if(dest&&(!field||device==='desktop'||focus)){
   dest.focus({preventScroll:true});
   if(field?.tagName==='INPUT'&&field.value)field.select();
 }
}
// The embedded build can run offline. Use the exact bundled stylesheet and
// trusted game script, with a separate document/renderer and no live inputs.
// User-defined JSON only reaches the typed renderer, never the script or style.
function boot(){
 doc.open();
 doc.write('<!doctype html><html lang="en"><head></head><body><div id="app"></div><div id="connections" hidden></div><dialog id="box"></dialog><div id="toast"></div><input id="load" type="file" hidden></body></html>');
 doc.close();
 doc.head.append(doc.importNode(document.querySelector('style'),true));
 const runtime=doc.createElement('script');
 runtime.setAttribute('data-layout-preview','');
 runtime.textContent=document.getElementById('bw-runtime').textContent;
 doc.body.append(runtime);
 if(!win.renderLayoutSample)throw Error('Cannot open the sample.');
 for(const k of ['input','change','submit','beforeinput','contextmenu','keydown','mousedown','dragstart']){
   doc.addEventListener(k,e=>{
     if(e.key==='Escape'){if(drag)cancelDrag();else if(expanded)expand();else if(detail)back();else exit()}
     if(k==='keydown'&&(e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase()))
       history(e.key.toLowerCase()==='z'&&!e.shiftKey);
     e.stopImmediatePropagation();
     if(k!=='mousedown'&&e.key!=='Tab')e.preventDefault();
   },true);
 }
 doc.addEventListener('wheel',e=>e.stopImmediatePropagation(),{capture:true,passive:true});
 doc.addEventListener('pointerdown',e=>{
   e.stopImmediatePropagation();
   const node=e.target.closest('[data-move]');
   if(node&&mode!=='comments'&&!detail&&e.pointerType!=='touch')startDrag(e,node);
 },true);
 doc.addEventListener('pointerup',e=>{if(drag)endDrag(e);e.stopImmediatePropagation()},true);
 doc.addEventListener('pointermove',e=>{
   e.stopImmediatePropagation();
   if(drag){dragMove(e);return}
   const node=e.target.closest(mode==='comments'?targets:'[data-move],[data-place],[data-open]');
   outline(node);
 },true);
 doc.addEventListener('pointercancel',cancelDrag,true);
 doc.addEventListener('pointerleave',()=>outline(),true);
 doc.addEventListener('click',sampleClick,true);
 let tick=0;
 doc.addEventListener('scroll',()=>{
   if(tick||mode!=='comments')return;
   tick=requestAnimationFrame(()=>{tick=0;markers()});
 },{capture:true,passive:true});
 ready=true;
 fit();preview();$('.lc-loading').hidden=true;
}
function fit(){
 const phone=device==='phone',w=phone?390:1366,h=phone?844:768;
 const dx=Math.max(0,canvas.clientWidth-(expanded?8:24)),dy=Math.max(0,canvas.clientHeight-(expanded?8:24));
 const scale=Math.min(dx/w,dy/h,phone?1:1.45);
 const holder=$('.lc-frame');
 holder.style.width=(w*scale)+'px';holder.style.height=(h*scale)+'px';
 frame.width=w;frame.height=h;frame.style.transform='scale('+scale+')';
 if(ready)markers();
}
function expand(){
 expanded=!expanded;
 dlg.classList.toggle('lc-expanded',expanded);
 const el=actionEl('expand');
 el.innerHTML=art(expanded?'fit':'expand')+(expanded?'<span>Done</span>':'');
 el.title=expanded?'Return to editor':'Enlarge preview';el.setAttribute('aria-label',el.title);
 fit();
}
function outline(node){
 if(hover===node)return;
 hover?.removeAttribute('data-lc-hover');
 hover=node;
 hover?.setAttribute('data-lc-hover','');
}
function markRows(){
 targetIndex=null;
 for(const el of doc.querySelectorAll('[data-pin]')){
   const ref=el.dataset.pin;
   el.dataset.move=ref.startsWith('dock:')?ref:'link:'+ref;
 }
 for(const el of doc.querySelectorAll('[data-pin-group] h3'))el.dataset.move='group:'+el.parentElement.dataset.pinGroup;
 for(const el of doc.querySelectorAll('.topics45 [data-place]:not(.openOriginal47)')){
   const i=L.tabs(draft,task()).findIndex(x=>x.id===el.dataset.place);
   if(i!==-1)el.dataset.move='tab:'+i;
 }
 for(const el of doc.querySelectorAll('[data-move-block]')){
   const [k,n]=el.dataset.moveBlock.split(':');
   el.dataset.move='block:'+k+':'+L.order(draft,k).indexOf(+n);
 }
 for(const el of doc.querySelectorAll('button[data-act]')){
   if(L.screens.includes(el.dataset.act))el.dataset.open=el.dataset.act;
 }
 for(const node of doc.querySelectorAll('button,input,textarea,select,[tabindex]')){
   node.tabIndex=-1;
   if(node.disabled){node.setAttribute('aria-disabled','true');node.disabled=false}
 }
}
function preview(jump=false){
 if(!ready)return;
 const ticket=++renderId,requested=screen;
 const work=doc.querySelector('.work45'),rail=doc.querySelector('.shortcuts45');
 const y=work?.dataset.route===L.route(screen)&&(!L.view(screen)||work.dataset.view===L.view(screen))?work.scrollTop:0,sideY=rail?.scrollTop||0;
 outline();fit();
 win.renderLayoutSample(L.clone(draft),screen,context?L.clone(context):null);
 const place=doc.querySelector('.work45');
 if(place&&L.destinations.has(L.route(screen))&&!context&&place.dataset.view!=='Digital projects')
   screen=L.anchor(place.dataset.route,place.dataset.view);
 markRows();
 if(!detail&&screen!==requested)draw();else refresh();
 if(place)place.scrollTop=y;
 const nav=doc.querySelector('.shortcuts45');
 if(nav)nav.scrollTop=sideY;
 if(!y&&!jump)nav?.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
 requestAnimationFrame(()=>{
   if(ticket!==renderId||!dlg.open)return;
   if(jump&&detail?.pin)targetList(detail.pin.key)[detail.pin.index]?.scrollIntoView({block:'center',inline:'nearest'});
   markers();
 });
}
function sampleClick(e){
 clearMessage();
 e.stopImmediatePropagation();e.preventDefault();
 if(cancelClick(e))return;
 const node=e.target;
 if(detail&&['leave','discard'].includes(detail.type))return;
 if(mode==='comments'){
   if(node.dataset.note!==undefined){
     if(hasInput())return tell('Save or cancel your comment first.');
     if(+node.dataset.note>=0)editNote(+node.dataset.note);
     return;
   }
   const pin=pinAt(node,e);
   if(!pin)return;
   if(detail?.type==='note'){
     detail.pin=pin;$('.lc-anchor strong').textContent=pin.label;
     actionEl('unpinNote').hidden=false;markers();
     if(expanded)expand();
     return;
   }
   if(!detail||detail.type==='summary')editNote(-1,pin);
   return;
 }
 if(hasInput())return tell('Save or cancel the edit first.');
 const navigation=node.closest('[data-place],[data-open]');
 if(navigation){
   const id=navigation.dataset.place||navigation.dataset.open;
   const owner=navigation.classList.contains('openOriginal47')?'':navigation.closest('.topics45')?.dataset.for;
   return navigate(id,owner);
 }
 const ref=node.closest('[data-move]')?.dataset.move;
 if(ref){
   if(ref.startsWith('group:')){switchMode('menu');return show({type:'edit',key:ref})}
   if(ref.startsWith('block:')){
     switchMode('panels');const block=side.querySelector(`[data-move="${ref}"]`);
     block?.scrollIntoView({block:'center'});block?.classList.add('lc-moved');return;
   }
 }
 tell('The preview cannot place orders. Choose Comments to mark this control.');
}
let suppress=null;
function cancelClick(e){
 const skip=suppress&&suppress.doc===e.target.ownerDocument&&performance.now()-suppress.at<420&&e.detail!==0;
 suppress=null;
 return skip;
}
function startDrag(e,node){
 clearMessage();
 if(e.button!==0||drag||detail||node.dataset.move.startsWith('empty:'))return;
 if(e.pointerType==='touch'&&!e.target.closest('.lc-handle'))return;
 const source=node.dataset.move;
 const inside=node.ownerDocument===doc;
 drag={source,node,inside,x:e.clientX,y:e.clientY,pointer:e.pointerId};
 if(!inside&&e.target.closest('.lc-handle'))e.preventDefault();
}
// Moving between tools copies the destination. The shortcut or original
// view stays put. A drop on the canvas never fires the game's own controls.
function crossDrop(ref,under){
 if(!under)return;
 if(ref.startsWith('link:')||ref.startsWith('dock:')){
   const surface=under.closest('.workbody45');
   if(!surface||!L.destinations.has(task()))return;
   const item=entry(ref),tabs=L.tabs(draft,task());
   const reason=L.route(item.id)===task()||tabs.some(x=>x.id===item.id)?'Already in this task':
     tabs.length>=L.limits.tabs?'This task already has 12 tabs':'';
   return {target:surface,item,reason,label:'Add tab in '+L.name(task())};
 }
 if(ref.startsWith('tab:')){
   const target=under.closest('.pinset45,.lc-group');
   if(!target)return;
   const index=Number(target.dataset.pinGroup??target.querySelector('.lc-groupname').dataset.move.split(':')[1]);
   const item=entry(ref),list=draft.sidebar.flatMap(s=>s.links);
   const reason=list.some(x=>x.id===item.id)?'Already on the sidebar':
     list.length>=L.limits.shortcuts?'The sidebar is full':'';
   return {target,item,index,reason,label:'Pin in '+draft.sidebar[index].name};
 }
}
function linkDrop({item,index,reason}){
 if(reason)return tell(reason);
 const next=L.clone(draft),owner=task(),pin=index!==undefined;
 const rows=pin?next.sidebar[index].links:L.tabs(next,owner);
 rows.push(L.clone(item));
 if(!pin)next.tabs[owner]=rows;
 queueValue(L.validate(next));
 mode=pin?'menu':'tabs';
 navigate(item.id,pin?'':owner);
 const key=(pin?'link:'+index:'tab')+':'+(rows.length-1);
 side.querySelector(`[data-move="${key}"]`)?.scrollIntoView({block:'nearest'});
 tell(L.label(item)+(pin?' pinned in '+draft.sidebar[index].name:' added to '+L.name(owner))+'. Undo to restore.');
}
function scrollAtEdge(d,under,localY,event){
 if(d.scrollTick)cancelAnimationFrame(d.scrollTick);
 const scroller=under?.closest(d.source.startsWith('block:')?'.lc-scroll,.work45':'.lc-scroll,.shortcuts45');
 if(!scroller||scroller.scrollHeight<=scroller.clientHeight)return;
 const area=scroller.getBoundingClientRect(),distance=Math.min(28,area.height*.15);
 const step=localY<area.top+distance?-9:localY>area.bottom-distance?9:0;
 if(!step)return;
 d.scrollTick=requestAnimationFrame(()=>{
   if(drag!==d)return;
   const old=scroller.scrollTop;
   scroller.scrollTop+=step;
   // Recheck the element now underneath a stationary pointer.
   if(old!==scroller.scrollTop)dragMove(event);
 });
}
function dragMove(e){
 if(!drag||e.pointerId!==drag.pointer)return;
 const d=drag,{source,node,inside}=d;
 const x=e.clientX,y=e.clientY;
 if(!d.moving&&Math.hypot(x-d.x,y-d.y)<6)return;
 if(!d.moving){
   outline();d.moving=true;node.setPointerCapture(e.pointerId);
   d.node.dataset.dragging='';
   d.badge=document.createElement('div');d.badge.className='lc-ghost';
   const [type,k,i]=source.split(':');
   d.badge.textContent=type==='block'?L.panels[k][3][L.order(draft,k)[i]]:type==='group'?entry(source).name:L.label(entry(source));
   d.label=d.badge.textContent;
   dlg.append(d.badge);
 }
 const r=frame.getBoundingClientRect(),ratio=r.width/win.innerWidth;
 d.badge.style.left=(inside?r.left+x*ratio:x)+'px';
 d.badge.style.top=(inside?r.top+y*ratio:y)+'px';
 if(d.over)delete d.over.dataset.drop;
 d.over=null;
 const px=inside?r.left+x*ratio:x,py=inside?r.top+y*ratio:y;
 const onFrame=px>=r.left&&px<r.right&&py>=r.top&&py<r.bottom;
 const localX=onFrame?(px-r.left)/ratio:px,localY=onFrame?(py-r.top)/ratio:py;
 const under=(onFrame?doc:document).elementFromPoint(localX,localY);
 scrollAtEdge(d,under,localY,e);
 d.copy=crossDrop(source,under);
 d.badge.textContent=d.copy?d.copy.reason||d.copy.label:d.label;
 if(d.copy){
   d.over=d.copy.target;
   if(!d.copy.reason)d.over.dataset.drop='copy';
   return;
 }
 let target=under?.closest('[data-move]');
 if(source.startsWith('group:'))target=under?.closest('.lc-group,.pinset45')?.querySelector('[data-move^="group:"]');
 if(source.startsWith('block:'))target=under?.closest('[data-move^="block:'+source.split(':')[1]+':"]');
 if(target&&accepts(source,target.dataset.move)){
   const [type]=target.dataset.move.split(':');
   const horizontal=onFrame&&['block','tab','dock'].includes(type)&&
     Math.abs(target.getBoundingClientRect().x-node.getBoundingClientRect().x)>10;
   const box=target.getBoundingClientRect();
   d.after=horizontal?localX>box.left+box.width/2:localY>box.top+box.height/2;
   d.over=target;
   target.dataset.drop=horizontal?(d.after?'right':'left'):(d.after?'bottom':'top');
 }
}
function cancelDrag(){
 const d=drag;if(!d)return;
 if(d.scrollTick)cancelAnimationFrame(d.scrollTick);
 if(d.over)delete d.over.dataset.drop;
 if(d.node.hasPointerCapture(d.pointer))d.node.releasePointerCapture(d.pointer);
 delete d.node.dataset.dragging;
 d.badge?.remove();drag=null;
}
function endDrag(e){
 if(!drag||e.pointerId!==drag.pointer)return;
 const {source,over,after,moving,node,copy}=drag;
 cancelDrag();
 if(!moving)return;
 e.preventDefault();suppress={doc:node.ownerDocument,at:performance.now()};
 if(copy)linkDrop(copy);
 else if(over)move(source,over.dataset.move,after);
}
function goButton(ref){
 const t=entry(ref);
 if(!t)return;
 navigate(t.id,ref.startsWith('tab:')?task():'');
}
function handle(action){
 const [op,a]=action.split(':'),key=action.slice(op.length+1);
 clearMessage();
 if(['discard','leave'].includes(detail?.type)&&!['back','cancel','discard','discardAll'].includes(op))return back();
 // Explicit sharing and applying include a filled-in form, even if the
 // player goes straight to the header instead of pressing Save first.
 if(hasInput()&&['export','apply','summary'].includes(op)){
   if(detail.type==='note')saveNote();else saveEdit();
   if(detail)return;
 }
 if(hasInput()&&!['saveEdit','saveNote','kind','back','cancel','delete','expand','unpinNote'].includes(op))
   return tell('Save or cancel this edit first.');
 switch(op){
 case 'back':return back();
 case 'discard':detail=null;return back();
 case 'discardAll':return close();
 case 'cancel':return exit();
 case 'apply':{
   const checked=L.validate(draft);close();apply(checked);return;
 }
 case 'reset':{
   const original=L.defaults();original.comments=draft.comments;
   queueValue(original);context=null;detail=null;
   draw();preview();return tell('Default layout restored. Comments kept. Undo to return.');
 }
 case 'mode':return switchMode(a);
 case 'device':
   device=a;detail=null;activeNote=-1;
   draw('',false);preview();return;
 case 'expand':return expand();
 case 'showMap':return navigate('page:city');
 case 'screens':case 'panelScreens':case 'summary':case 'addTab':return show({type:op});
 case 'comment':return switchMode('comments');
 case 'import':return $('#layoutImport47').click();
 case 'export':return exportFile();
 case 'copy':return copyBrief();
 case 'undo':case 'redo':return history(op==='undo');
 case 'add':case 'replace':return show({type:op,index:Number(a??0)});
 case 'pick':return pick(L.screens[a]);
 case 'newGroup':return show({type:'edit'});
 case 'edit':return show({type:'edit',key});
 case 'see':return goButton(key);
 case 'unpin':return unpin(key);
 case 'removeGroup':return update(next=>{if(next.sidebar.length>1)next.sidebar.splice(+a,1)},'Group unpinned. Undo to restore.');
 case 'saveEdit':return saveEdit();
 case 'up':case 'down':{
   const [rows,i]=refs(key),j=i+(op==='up'?-1:1);
   if(j<0||j>=rows.length)return;
   return move(key,key.slice(0,key.lastIndexOf(':')+1)+j);
 }
 case 'find':{
   const target=doc.querySelector(`[data-move="${key}"]`);
   if(!target||!target.getClientRects().length)return tell('This panel is hidden at this size or point in the sample.');
   target.scrollIntoView({block:'center'});outline(target);return;
 }
 case 'position':{
   const [field,to]=key.split(':');
   return update(next=>{next.positions[field]=to},'',action);
 }
 case 'unpinNote':
   detail.pin=undefined;
   $('.lc-anchor strong').textContent=L.name(screen);
   actionEl('unpinNote').hidden=true;
   markers();return;
 case 'newNote':return editNote();
 case 'note':return editNote(+a);
 case 'kind':detail.kind=L.kinds[a];all('.lc-kinds button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===+a)));return;
 case 'delete':return update(next=>{next.comments.splice(+a,1)},'Comment deleted. Undo to restore.');
 case 'saveNote':return saveNote();
 }
}
function safely(fn){
 try{fn()}catch(error){console.error(error);tell(error.message)}
}
dlg.addEventListener('click',e=>{
 e.stopPropagation();
 const el=e.target.closest('[data-ed]');
 if(!el||el.disabled||cancelClick(e))return;
 safely(()=>handle(el.dataset.ed));
});
dlg.addEventListener('input',e=>{
 e.stopPropagation();
 const field=e.target;
 clearMessage();
 if(field.id==='layoutText47')detail.value=field.value;
 if(field.name==='group47')detail.selected=+field.value;
 if(field.id!=='layoutFind47')return;
 const words=field.value.trim().toLowerCase().split(/\s+/);
 for(const el of all('[data-search]'))el.hidden=!words.every(w=>el.dataset.search.includes(w));
 $('.lc-picker p').hidden=!!$('.lc-picker button:not([hidden])');
 $('.lc-scroll').scrollTop=0;
});
dlg.addEventListener('change',e=>{
 e.stopPropagation();
 if(e.target.id==='layoutImport47'){
   const file=e.target.files[0];e.target.value='';importFile(file);
 }
});
dlg.addEventListener('keydown',e=>{
 e.stopPropagation();
 if(e.isComposing||e.repeat)return;
 if(e.key==='Escape'){
   e.preventDefault();
   if(drag)cancelDrag();else if(expanded)expand();else if(detail)back();else exit();
   return;
 }
 const ctrl=e.ctrlKey||e.metaKey;
 if(e.key==='Enter'){
   if(e.target.id==='layoutFind47'){e.preventDefault();$('.lc-picker button:enabled:not([hidden])')?.click()}
   if(e.target.id==='layoutText47'&&(ctrl||e.target.tagName==='INPUT')){
     e.preventDefault();safely(()=>handle(detail.type==='edit'?'saveEdit':'saveNote'));
   }
 }
 if(!ctrl||e.target.matches('input,textarea'))return;
 const key=e.key.toLowerCase();
 if(key==='y'||key==='z'){e.preventDefault();history(key==='z'&&!e.shiftKey)}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();if(detail)back();else exit()});
side.addEventListener('pointerdown',e=>{
 const node=e.target.closest('[data-move]');
 if(!node||e.target.closest('.lc-icon'))return;
 startDrag(e,node);
});
side.addEventListener('pointermove',e=>{
 if(drag)return dragMove(e);
 if(!ready||detail)return;
 const ref=e.target.closest('[data-move]')?.dataset.move;
 outline(ref?doc.querySelector(`[data-move="${ref}"]`):null);
});
side.addEventListener('pointerleave',()=>outline());
side.addEventListener('pointerup',endDrag);
side.addEventListener('pointercancel',cancelDrag);
const resize=new ResizeObserver(fit);
resize.observe(canvas);
draw();
requestAnimationFrame(()=>{
 if(!dlg.open)return;
 try{boot()}catch(err){console.error(err);$('.lc-loading').textContent='The sample could not load. You can still edit the menu and export your changes.'}
});
};
