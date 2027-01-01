(function(){
  'use strict';
  const centerText=(b,s)=>b.private?.scale?'Runs '+Scale48.centerRuns(s).toLocaleString('en-US')+' merchants · looks after '+s.merchants+' brands':s.merchants+' upgrade slots · '+s.screening+' fraud checks';
  const P=People, labels=P.teams;
  // UI selections stay local to this seat's draft. Only confirmed orders enter a save.
  const views=new WeakMap();
  function view(p){
    if(!views.has(p))views.set(p,{query:'',top:0});
    return views.get(p);
  }
  const pct=n=>n*25+'%';
  const disabled=flag=>flag?' disabled':'';
  const esc=v=>UI.esc(String(v));
  const option=(key,name,active,off=false)=>`<option value="${esc(key)}"${active===key?' selected':''}${disabled(off)}>${esc(name)}</option>`;
  const options=(names,active)=>Object.entries(names).map(([k,name])=>option(k,name,active)).join('');
  const sourceOf=s=>s?.id||(s?'team:'+s.from:'');
  const taskName=s=>P.tasks[s.task][0];
  const roleName=k=>k==='operations'?'Operations':labels[k];
  const groupName=(state,s)=>state.roster.find(x=>x.id===s.id)?.name||labels[s.from]+' team';
  const describe=(state,s)=>esc(groupName(state,s))+' → '+esc(taskName(s))+' · '+pct(s.units);
  const budgetLabels={team:'Department',branch:'Branch',training:'Training',teaching:'Mentoring',task:'Task'};
  function breakdown(time){
    return Object.entries(budgetLabels).filter(([k])=>time[k]).map(([k,label])=>label+' '+pct(time[k])).join(' · ');
  }
  function bar(time){
    return `<span class="staff-bar" aria-hidden="true">${Object.keys(budgetLabels).map(k=>`<i class="staff-${k}"></i>`.repeat(time[k]||0)).join('')}</span>`;
  }
  function avatar(x){
    const initials=x.name.split(' ').map(n=>n[0]).slice(0,2).join('');
    return `<span class="staff-avatar staff-${x.team}" aria-hidden="true">${esc(initials)}</span>`;
  }

  // The comparison includes the work lost by the donating team, rounding and caps.
  function impact(g,b,p,s){
    const before={...p,people:{...p.people,shift:undefined}},after={...p,people:{...p.people,shift:s}};
    const scores=plan=>{
      const t=P.effects(b,plan);
      return [Econ.serviceSlots(b,plan),t.reviewFiles,Econ.loanSlots(b,plan),t.bid,t.retail*100,
        t.loss*100,t.overhead*100,t.fees*100,Econ.riskReport(g,b,plan).next,Works.capacity(b,plan),P.outlook(g,b,plan).after];
    };
    const metrics=[
      ['Company service slots'],['Applications reviewed'],['New loan slots'],['Bid bonus'],['Household appeal','%'],
      ['Credit loss','%',true],['Overhead','%',true],['Company fees','%'],['Compliance risk','',true],['Project capacity'],['Morale']
    ];
    const fmt=n=>String(+n.toFixed(2));
    const from=scores(before),to=scores(after);
    const rows=metrics.flatMap(([name,suffix='',lower],i)=>{
      if(fmt(from[i])===fmt(to[i]))return [];
      const gain=lower?to[i]<from[i]:to[i]>from[i];
      return [{gain,html:`<div><span>${name}</span><span>${fmt(from[i])}${suffix} → <b class="${gain?'good':'warn'}">${fmt(to[i])}${suffix}</b></span></div>`}];
    });
    const note=!rows.some(r=>r.gain)?'No net gain in these measures. Try a different banker or task.':
      s.task==='service'&&!P.counts(b,p).service?'Add a Business banker to unlock company service slots.':'';
    return `<div class="staff-impact"><div class="upper">Without move → With move</div>
      ${rows.sort((a,b)=>b.gain-a.gain).map(r=>r.html).join('')}${note?`<p class="small warn">${note}</p>`:''}</div>`;
  }

  function editor(g,b,p,state,readonly){
    const ui=view(p),active=p.people?.shift;
    if(ui.base!==active){ui.base=active;ui.draft=null}
    const {roster}=state,free=P.availability(state);
    const source=ui.draft||active;
    const selected=sourceOf(source),shared=selected.startsWith('team:')&&P.roles.includes(source.from);
    const x=shared?null:roster.find(y=>y.id===selected)||roster.find(y=>P.timeBudget(state,y).team)||roster[0];
    if(!x&&!shared)return '<p>Hire a banker to start moving time.</p><button data-st-jump="hiring">Go to hiring</button>';
    const from=x?x.team:source.from,limit=x?P.timeBudget(state,x).team:Math.min(4,free[from]);
    const tasks=Object.entries(P.tasks).filter(([key,[,roles]])=>roles.includes(from)&&(key!=='credit'||P.counts(b,p).lending));
    const task=tasks.some(([k])=>k===source?.task)?source.task:tasks.some(([k])=>k==='service')?'service':tasks[0][0];
    const units=Math.min(limit,source?.units||1);
    const s={...(x?{id:x.id}:{}),from,task,units};
    ui.draft=s;
    const time=x?P.timeBudget(state,x,s):{team:limit-units,task:units};
    const same=active&&sourceOf(active)===sourceOf(s)&&active.task===task&&active.units===units;
    const legend=Object.entries(budgetLabels).filter(([k])=>time[k]).map(([k,label])=>
      `<span><i class="staff-${k}"></i>${k==='team'?esc(roleName(from)):label} <b>${pct(time[k])}</b></span>`).join('');
    return `      <div class="staff-pickers">
        <label>From<select data-st="source"${disabled(readonly)}>
        <optgroup label="Bankers">${roster.map(y=>option(y.id,y.name+' · '+roleName(y.team),s.id)).join('')}</optgroup>
        <optgroup label="Shared department time">${P.roles.filter(k=>free[k]||!x&&from===k).map(k=>option('team:'+k,labels[k]+' team',sourceOf(s))).join('')}</optgroup>
        </select></label>
        <label>Help with<select data-st="task"${disabled(readonly)}>${tasks.map(([k,[label]])=>option(k,label,task)).join('')}</select></label>
      </div>
      <div class="between staff-amount"><b>Time to move</b><small>Up to ${pct(limit)} of one month</small></div>
      <div class="staff-sizes" role="group" aria-label="Share of one banker’s month">${[1,2,3,4].map(n=>
        `<button data-st="units" value="${n}" aria-pressed="${n===units}"${disabled(readonly||n>limit)}>${pct(n)}</button>`).join('')}</div>
      <div class="staff-split" aria-live="polite"><b>${x?esc(x.name.split(' ')[0])+'’s month':'Shared time'} ${same?'in your plan':'after this move'}</b>${bar(time)}<div class="staff-key">${legend}</div></div>
      ${!x?'<p class="small">Shared time comes from the department as a whole. The limit is one banker’s month.</p>':''}
      <div aria-live="polite">${units?impact(g,b,p,s):'<p class="small warn">All time is committed. Choose another banker or free up a branch assignment.</p>'}</div>
      <div class="staff-actions45">
        ${same?'':`<button class="primary staff-apply" data-st="apply"${disabled(readonly||!units)}>${(active?'Replace move with ':'Move ')+pct(units)+(x?' of '+esc(x.name.split(' ')[0])+'’s time':' of a month')}</button>`}
        ${active?`<button data-st="clear"${disabled(readonly)}>Undo move</button>`:''}
      </div>
      ${active?`<div class="staff-active" role="status"><span><b>In this plan</b>${describe(state,active)}</span></div>`:''}
      <small class="staff-note">One move per month. The time returns automatically next month.</small>`;
  }
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  const total=(list,fn)=>list.reduce((n,s)=>n+fn(s),0);
  const gaps=s=>s.missing.slice(s.help?1:0);
  function capacityBar(site,before=site.staff.length){
    const used=site.staff.length;
    const slots=Array.from({length:site.capacity},(_,i)=>`<i class="${i<before?'filled':i<used?'added':''}"></i>`).join('');
    return `<span class="staff-seats" aria-hidden="true">${slots}</span>`;
  }
  function postOptions(names,active,list){
    return option('',names[''],active)+list.map(s=>{
      const label=names[s.id]+' · '+s.staff.length+'/'+s.capacity+(s.room?'':' full');
      return option(s.id,label,active,!s.room&&active!==s.id);
    }).join('');
  }
  // Keep the exact post records from the last batch. Any later manual change
  // replaces its record and is therefore excluded from a batch undo.
  function autoRows(p){
    const entries=view(p).batch;
    if(!entries)return [];
    const current=new Set(p.people?.posts);
    return entries.filter(o=>current.has(o));
  }
  // Store only the last batch's IDs alongside the local draft, never as game orders.
  function autoIds(p){
    const rows=autoRows(p);
    return rows.length?rows.map(x=>x.id):undefined;
  }
  function restoreAuto(p,ids){
    if(!Array.isArray(ids))return;
    const keys=new Set(ids);
    view(p).batch=(p.people?.posts||[]).filter(x=>x.site&&keys.has(x.id));
  }
  function undoAuto(g,b,p,change){
    const rows=new Set(autoRows(p));
    if(!rows.size)return;
    const people={...p.people,posts:p.people.posts.filter(o=>!rows.has(o))};
    if(!people.posts.length)delete people.posts;
    const error=P.validate(g,b,{...p,people});
    if(error)return UI.toast(error);
    view(p).batch=null;
    change({people:Object.keys(people).length?people:undefined});
    return true;
  }

  function autoAssign(g,b,p,siteId,readonly,dialog,change,back,applied=false){
    const active=P.coverage(b,p),scope=list=>siteId?list.filter(s=>s.id===siteId):list;
    const before=scope(active),names=P.postNames(g,b,p,true);
    const merchants=g.opts?.divisions?Commerce46.workload(Payments44.book(g,b,p).statement):g.opts?.boomtowns===true?g.companies.filter(c=>c.status!=='Closed'&&c.merchant===b.id).length:0;
    const batch=autoRows(p),posts=applied?batch:P.autoPosts(b,p,{site:siteId,merchants});
    const people={...p.people,posts:[...(p.people?.posts||[]),...posts]};
    const next=applied||!posts.length?p:{...p,people};
    const after=next===p?before:scope(P.coverage(b,next));
    const error=next===p?'':P.validate(g,b,next);
    const placed=new Set(posts.map(x=>x.id));
    const used=total(after,s=>s.staff.length),capacity=total(after,s=>s.capacity);
    const open=total(after,s=>gaps(s).length),missing=Object.fromEntries(P.roles.map(k=>[k,0]));
    for(const s of after)for(const k of gaps(s))missing[k]++;
    const covered=after.filter(s=>!gaps(s).length).length;
    const todo=Object.entries(missing).filter(([,n])=>n).map(([k,n])=>n+' '+esc(labels[k])).join(' · ');
    const label=siteId?names[siteId]:after.length+(after.length===1?' branch':' branches');
    const regional=P.project(b,next).roster.filter(x=>!x.site).length;
    const measure=posts.length?P.effects(b,p).reviewFiles:0;
    const reviews=next===p?measure:P.effects(b,next).reviewFiles;
    const full=open&&!after.some(s=>gaps(s).length&&s.room);
    const status=applied?plural(posts.length,'banker')+' assigned in your plan':
      posts.length?plural(posts.length,'banker')+' ready to assign':
      !after.length?'No open branches':!open?'All roles covered':full?'No free places at branches with gaps':'No matching bankers available';
    const tip=!after.length?'Finish construction first.':
      !posts.length&&full?'Move an existing banker or expand the branch to make room for a missing role.':
      !posts.length&&open?'Review the missing roles below. Hire or change departments in Bankers, or move staff between branches manually.':
      !posts.length?'Each branch has the roles it needs. Spare places can stay empty.':
      'Each assignment uses 25% of a banker’s month until you move them. No hires or department changes.';
    // Keep proposed changes first on long lists, then offices that still need attention.
    const priority=s=>s.staff.some(x=>placed.has(x.id))?0:gaps(s).length?1:2;
    const rows=[...after].sort((a,b)=>priority(a)-priority(b)).map(s=>{
      const additions=s.staff.filter(x=>placed.has(x.id)),previous=s.staff.length-additions.length;
      const needs=gaps(s),full=!s.room;
      const roleLabels=needs.map(k=>esc(labels[k])).join(', ');
      const current=s.staff.filter(x=>!placed.has(x.id)).map(x=>x.name).join(', ');
      return `<article class="auto-row${additions.length?' auto-changed':''}" data-change="${!!additions.length}" data-open="${!!needs.length}"
        data-find="${esc([names[s.id],Econ.offices[s.type].name,...s.staff.map(x=>x.name),...s.needed.map(k=>labels[k])].join(' ').toLowerCase())}">
        <div class="auto-place"><b>${esc(names[s.id])}</b><small>${esc(Econ.offices[s.type].name)} · Level ${s.level}</small></div>
        <div class="auto-count"><span>${additions.length&&!applied?`<span>${previous} → </span>`:''}<b>${s.staff.length} / ${s.capacity}</b></span>
          ${capacityBar(s,applied?s.staff.length:previous)}<small>${full?'Full':plural(s.room,'place')+' free'}</small></div>
        <div class="auto-staff">${additions.map(x=>`<div class="good"><b>${applied?'✓': '+'} ${esc(x.name)}</b> · ${esc(roleName(x.team))}</div>`).join('')}
          ${current?`<small>${esc(current)}</small>`:''}
          ${needs.length?`<span class="warn">${full?'Full · Missing ':'Needs '}${roleLabels}</span>`:'<span class="good">✓ Roles covered</span>'}
          ${s.type==='processing'?`<small>+${plural(s.loanBonus,'loan slot')}</small>`:''}
          ${s.type==='payments'?`<small>${centerText(b,s)}</small>`:''}
          ${s.help?'<small>HQ covers one role</small>':''}</div>
        <button class="auto-manage" data-act="staff" data-site="${esc(s.id)}" aria-label="Manage ${esc(names[s.id])}">Manage</button>
      </article>`;
    }).join('');
    const message=`<div class="auto-intro">
        <div class="between"><h3>${esc(status)}</h3><span class="pill">${posts.length&&!applied?'Preview · ':''}${esc(label)}</span></div>
        <p>${tip}</p>${posts.length?`<small>${regional} on the regional team${reviews!==measure?` · Applications reviewed <b>${measure} → ${reviews}</b>`:''}</small>`:''}
      </div>`;
    const overview=`<div class="auto-summary">
        <div><small>Bankers / capacity</small><b>${used} / ${capacity}</b></div>
        <div><small>Branches covered</small><b>${covered} / ${after.length}</b></div>
        <div><small>Missing roles</small><b class="${open?'warn':'good'}">${open}</b></div>
      </div>
      ${open?`<p class="auto-needs"><b>Still needed</b> ${todo}</p>`:''}
      ${after.length>1?`<div class="auto-filter">
        <input type="search" placeholder="Search branches or staff" aria-label="Find a branch, role or banker">
        <select aria-label="Filter branches"><option value="">All branches</option>${posts.length?'<option value="change">New matches</option>':''}<option value="open">Missing roles</option></select>
      </div>`:''}
      <div class="auto-list">${rows}<p hidden>No matching branches.</p></div>`;
    const undo=batch.length?'<button data-auto-undo>Undo auto-assign</button>':'';
    const action=!applied&&posts.length?`<button class="primary" data-auto-apply${disabled(readonly||error)}>Assign ${plural(posts.length,'banker')}</button>`:'';
    const scopePicker=siteId&&!applied&&!batch.length?'<button data-act="autostaff">All branches</button>':'';
    const returnButton=siteId?`<button data-act="staff" data-site="${esc(siteId)}">Back to branch</button>`:back;
    const foot=returnButton+scopePicker+(readonly?'':undo)+(action||(!readonly&&!posts.length&&open&&!full?'<button class="primary" data-act="pane:team">Bankers</button>':''));
    dialog(applied?'Bankers assigned':'Auto-assign bankers',`<div class="auto-office">
      ${message}${error?`<p class="hint alert">${esc(error)}</p>`:''}
      ${after.length?overview:''}
      <small>Auto-assign matches available regional bankers to missing roles. It skips department heads, training, named time moves and manual branch choices.</small>
    </div>`,foot);
    const box=document.querySelector('.auto-office').closest('dialog');
    const input=box.querySelector('.auto-filter input'),select=box.querySelector('.auto-filter select');
    if(input){
      const list=box.querySelector('.auto-list');
      input.oninput=select.onchange=()=>{
        const q=input.value.trim().toLowerCase();
        let count=0;
        for(const row of list.querySelectorAll('.auto-row')){
          row.hidden=!row.dataset.find.includes(q)||!!select.value&&row.dataset[select.value]!=='true';
          if(!row.hidden)count++;
        }
        list.querySelector('p').hidden=!!count;list.scrollTop=0;
      };
    }
    const submit=box.querySelector('[data-auto-apply]'),revert=box.querySelector('[data-auto-undo]');
    if(submit&&!readonly&&!error)submit.onclick=()=>{
      view(p).batch=posts;
      change({people});
      autoAssign(g,b,p,siteId,readonly,dialog,change,back,true);
    };
    if(revert&&!readonly)revert.onclick=()=>{
      if(undoAuto(g,b,p,change))autoAssign(g,b,p,siteId,readonly,dialog,change,back);
    };
  }

  function planner(g,b,p,readonly){
    const state=P.project(b,p),{roster}=state,ui=view(p),sites=P.postNames(g,b,p,true),full=P.postNames(g,b,p),shift=p.people?.shift;
    const posted=roster.filter(x=>x.site).length,coverage=P.coverage(b,p,state),hasSites=coverage.length>0;
    const batch=autoRows(p).length;
    const rows=roster.map(x=>{
      const time=P.timeBudget(state,x,shift),id=esc(x.id),name=esc(x.name),site=esc(full[x.site||'']||'Regional team');
      const pool=shift&&!shift.id&&shift.from===x.team;
      return `<div class="staff-row" data-find="${esc([x.name,labels[x.team],sites[x.site||'']].join(' ').toLowerCase())}">
        <div class="staff-who">${avatar(x)}<b>${name}</b></div>
        <label><span>Department</span><select data-banker="department" data-person="${id}" aria-label="Department for ${name}"${disabled(readonly)}>${options(labels,x.team)}</select></label>
        <label><span>Branch</span><select data-banker="post" data-person="${id}" class="${x.site?'staff-posted':''}" title="${site}" aria-label="Branch for ${name}"${disabled(readonly||!hasSites)}>${postOptions(sites,x.site,coverage)}</select></label>
        <button class="staff-time" data-st-person="${id}" title="${esc(breakdown(time))}${pool?' · Before shared move':''}" aria-label="Move time for ${name}. ${esc(breakdown(time))}${pool?' before shared move':''}">${bar(time)}${pct(time.team)}<span> team</span>${pool?'*':''}</button>
        ${x.site?`<small class="staff-address">${site}</small>`:''}
      </div>`;
    }).join('');
    const button=hasSites?'<button class="primary" data-act="autostaff">Auto-assign</button><button data-act="staff">Assign by branch</button>':'<button data-act="page:city">Open branch map</button>';
    return `<div class="staff-planner">
      <section class="panel staff-roster" id="bankerList">
        <div class="between"><h3>Bankers &amp; branches</h3><div class="staff-tools">${button}
          <button data-st-jump="workTransfers">Move time</button><button data-st-jump="hiring">Hire</button></div></div>
        <p class="staff-intro">Assignments stay in place. Each branch uses <b>25%</b> of a banker’s month.</p>
        ${batch?`<div class="staff-batch"><b>${plural(batch,'banker')} auto-assigned</b><button data-act="autoundo"${disabled(readonly)}>Undo auto-assign</button></div>`:''}
        ${roster.length?`<div class="staff-filter"><input type="search" aria-label="Find a banker, department or branch" placeholder="Find a banker, department or branch" value="${esc(ui.query)}">
          <small>${posted} of ${roster.length} at branches</small></div>
        <div class="staff-cols" aria-hidden="true"><span>Banker</span><span>Department</span><span>Branch</span><span>Team time</span></div>
        <div class="staff-list">${rows}<p class="small" hidden>No matches. Try a name, department or location.</p></div>
        <small class="staff-note">${hasSites?'Regional team means no branch duty. Select a percentage to move time.':'Open a branch to assign bankers.'}
          ${shift&&!shift.id?'* Before the shared '+esc(labels[shift.from])+' move.':''}</small>`:'<p>Hire your first banker to assign a department and branch.</p>'}
      </section>
      <section class="panel staff-editor" id="workTransfers">
        <div class="between"><h3>Move time</h3><span class="pill">This month only</span></div>
        <p class="staff-intro">Lend part of one banker’s month to a task. Their department and branch stay the same.</p>
        <div class="staff-form">${editor(g,b,p,state,readonly)}</div>
      </section>
    </div>`;
  }

  function search(input,list){
    const q=input.value.trim().toLowerCase();
    let count=0;
    for(const row of list.querySelectorAll('[data-find]')){
      row.hidden=!row.dataset.find.includes(q);
      if(!row.hidden)count++;
    }
    list.querySelector('p').hidden=!!count;
  }
  function bind(g,b,p,change,readonly){
    const ui=view(p),root=document.querySelector('.staff-planner'),state=P.project(b,p);
    const form=root.querySelector('.staff-form'),list=root.querySelector('.staff-list');
    const input=root.querySelector('input');
    if(input){
      search(input,list);list.scrollTop=ui.top;
      list.onscroll=()=>{ui.top=list.scrollTop};
      input.oninput=()=>{ui.query=input.value;search(input,list);list.scrollTop=0};
    }
    function jump(id){
      const target=document.getElementById(id);
      UI.reveal?.(target);
      target.scrollIntoView({block:'start'});
      target.querySelector('select:not([hidden]):not(:disabled),input,button:not(:disabled)')?.focus({preventScroll:true});
    }
    document.querySelectorAll('[data-st-jump]').forEach(el=>el.onclick=()=>jump(el.dataset.stJump));
    function refresh(key){
      form.innerHTML=editor(g,b,p,state,readonly);
      UI.choices?.(form);
      const el=form.querySelector('[data-st="'+key+'"]'+(key==='units'?'[aria-pressed="true"]':''));
      (el?.hidden?el.nextElementSibling.querySelector('[aria-pressed=true]')||el.nextElementSibling:el)?.focus({preventScroll:true});
    }
    root.querySelectorAll('[data-st-person]').forEach(el=>el.onclick=()=>{
      ui.draft={id:el.dataset.stPerson,units:1};
      refresh('source');
      if(root.querySelector('.staff-editor').getBoundingClientRect().bottom>innerHeight||
         root.querySelector('.staff-editor').getBoundingClientRect().top<64)jump('workTransfers');
    });
    form.onchange=event=>{
      if(readonly)return;
      const {value,dataset}=event.target;
      if(dataset.st==='source'){
        const {units,task}=ui.draft;
        ui.draft=value.startsWith('team:')?{from:value.slice(5),task,units}:{id:value,task,units};
      }else if(dataset.st==='task')ui.draft.task=value;
      else return;
      refresh(dataset.st);
    };
    form.onclick=event=>{
      const button=event.target.closest('button[data-st]');
      if(!button||button.disabled||readonly)return;
      const cmd=button.dataset.st;
      if(cmd==='units'){
        ui.draft.units=Number(button.value);
        return refresh(cmd);
      }
      const people={...p.people};
      if(cmd==='apply')people.shift={...ui.draft};
      else if(cmd==='clear')delete people.shift;
      else return;
      const error=P.validate(g,b,{...p,people});
      if(error)return UI.toast(error);
      if(cmd==='clear')ui.base=undefined;
      change({people:Object.keys(people).length?people:undefined});
      document.querySelector(cmd==='apply'?'[data-st="clear"]':'[data-st="apply"]')?.focus({preventScroll:true});
      if(cmd==='clear')UI.toast('Time returned to the department.');
    };
  }

  function postOrder(p,id,site){
    const posts=[...(p.people?.posts||[]).filter(o=>o.id!==id),{id,site}];
    return {...p.people,posts};
  }
  function office(g,b,p,siteId,readonly,dialog,change,back){
    const sites=Works.sites(b),names=P.postNames(g,b,p),current=sites.find(x=>x.id===siteId);
    if(!current)return dialog('Assign bankers','<p>Open a branch to start assigning bankers. Construction must finish first.</p>',
      '<button data-act="pane:projects">Projects &amp; offices</button>'+back);
    const existing=P.postNames(g,b,{},true),state=P.project(b,p),shift=p.people?.shift;
    const coverage=P.coverage(b,p,state),site=coverage.find(s=>s.id===siteId);
    const counts=new Map(coverage.map(s=>[s.id,s.staff.length+'/'+s.capacity]));
    const choices=Object.fromEntries(sites.map(s=>[s.id,existing[s.id]+' · '+
      (counts.has(s.id)?counts.get(s.id)+' assigned':'Closing')]));
    const number=sites.filter(x=>x.district===current.district).findIndex(x=>x.id===siteId);
    const manage=`<button data-act="mapmanage:${number}" data-site="${esc(siteId)}">Manage office</button>`;
    const branch=`<label>Branch<select id="staffSite">${options(choices,siteId)}</select></label>
      <div class="staff-meta"><b>${esc(Econ.offices[current.type].name)} #${number+1}</b> · ${esc(b.name)}<br>
      Level ${current.level} · ${current.condition}% condition · ${current.age} ${current.age===1?'month':'months'} old</div>`;
    const ui=view(p);
    const undo=ui.undo?.site===siteId&&ui.undo.after===p.people?ui.undo:null;
    function contents(){
      if(!site)return '<p class="hint alert">This branch is closing. Cancel the closure in Manage office to assign bankers here.</p>';
      const assigned=site.staff.length,free=P.availability(state);
      const help=site.help?`<small>${esc(names[site.help])} covers one gap.</small>`:
        site.supporting?`<small>Supports ${esc(names[site.supporting])}.</small>`:'';
      const match=x=>gaps(site).includes(x.team);
      const priority=x=>x.site===site.id?0:!x.site&&match(x)?1:!x.site?2:match(x)?3:4;
      const rows=[...state.roster].sort((x,y)=>priority(x)-priority(y)).map(x=>{
        const here=x.site===site.id,elsewhere=x.site&&!here;
        const t=P.timeBudget(state,x,shift),remaining=t.team+(here?1:x.site?0:-1);
        const full=!here&&!site.room;
        const blocked=full||!x.site&&(remaining<0||shift&&!shift.id&&shift.from===x.team&&free[x.team]<=shift.units);
        const verb=here?'Remove':elsewhere?'Move here':'Assign';
        const where=here?'Assigned here':elsewhere?names[x.site]:'Regional team';
        const changeTime=full?'Branch full':blocked?'Reduce the time move in Bankers first.':pct(t.team)+(remaining===t.team?'':' → '+pct(remaining))+' team time';
        return `<div class="staff-candidate${here?' staff-here':''}" data-find="${esc([x.name,labels[x.team],where].join(' ').toLowerCase())}">
          ${avatar(x)}<div><b>${esc(x.name)}</b> <span class="${match(x)?'good':''}">${esc(labels[x.team])}</span>
            <small>${esc(where)} · ${changeTime}</small></div>
          <button class="${!here&&!elsewhere&&!blocked&&match(x)?'primary':''}" data-st-post="${esc(x.id)}" aria-label="${verb} ${esc(x.name)}"${disabled(readonly||blocked)}>${verb}</button>
        </div>`;
      }).join('');
      return `${site.type!==current.type||site.level!==current.level?`<p>After orders · ${esc(Econ.offices[site.type].name)} · Level ${site.level}</p>`:''}
        <div class="staff-coverage">
          <div class="between"><div class="staff-places"><b>${assigned} / ${site.capacity} bankers</b>${capacityBar(site,assigned)}</div>
            <span class="staff-room">${site.room?plural(site.room,'place')+' free':'Branch full'}${site.level===1?' · Expands to '+Works.bankerCapacity({...site,level:2}):''}</span>
          </div>
          <div class="staff-roles">${site.needed.map(k=>gaps(site).includes(k)?`<span class="warn">${esc(labels[k])} needed</span>`:
            `<span class="good">✓ ${esc(labels[k])}${site.missing.includes(k)?' via HQ':''}</span>`).join('')}</div>
          ${site.type==='processing'?`<b>+${plural(site.loanBonus,'loan slot')} across the bank</b>`:''}
          ${site.type==='payments'?`<b>${centerText(b,site)} across all cities</b>`:''}
          ${help}${!site.room?'<small>Remove a banker'+(site.level===1?' or expand this branch':'')+' before adding someone else.</small>':''}
          <small class="staff-feedback" role="status"></small>
        </div>
        <div class="staff-local"><button class="primary" data-act="autostaff" data-site="${esc(site.id)}">Auto-assign here</button><button data-act="autostaff">All branches</button></div>
        <p class="staff-intro">Branch duty uses <b>25%</b> each month. ${!Works.customerFacing(site)?Works.about(site.type,b)+' ':site.capacity>3?'The first three bankers give the standard reach bonus. ':''}Choose Remove to return a banker to the regional team.</p>
        ${readonly?'<p class="hint">This plan is closed.</p>':''}
        ${rows?`<div class="staff-filter"><input type="search" aria-label="Find a banker by name, department or branch" placeholder="Find a banker or department">
          <button data-st-undo${disabled(!undo||readonly)}>Undo last</button></div>
          <div class="staff-candidates">${rows}<p class="small" hidden>No matches. Try a name or department.</p></div>`:'<p>Hire a banker before assigning someone here.</p>'}`;
    }
    dialog('Assign bankers',`<div class="staff-office">${branch}${contents()}</div>`, '<button data-act="pane:team">Bankers &amp; time</button>'+manage+back);
    const root=document.querySelector('.staff-office'),box=root.closest('dialog');
    root.querySelector('select').onchange=e=>{
      office(g,b,p,e.target.value,readonly,dialog,change,back);
      box.querySelector('#staffSite + button, #staffSite + .choices45 [aria-pressed=true]')?.focus({preventScroll:true});
    };
    const list=root.querySelector('.staff-candidates');
    if(!list)return;
    const input=root.querySelector('input');
    input.oninput=()=>{search(input,list);list.scrollTop=0};
    if(readonly)return;
    function apply(people,person){
      const error=P.validate(g,b,{...p,people});
      if(error)return UI.toast(error);
      const previous=box.scrollTop;
      ui.undo=person?{site:siteId,before:p.people,after:people}:null;
      change({people});
      office(g,b,p,siteId,readonly,dialog,change,back);
      const next=box.querySelector('.staff-candidates');
      if(!next)return;
      const searchBox=box.querySelector('.staff-filter input');
      searchBox.value=input.value;
      search(searchBox,next);
      box.scrollTop=previous;
      const focus=[...next.querySelectorAll('[data-st-post]')].find(el=>el.dataset.stPost===person?.id&&!el.parentNode.hidden);
      (focus||searchBox).focus({preventScroll:true});
      if(focus)next.scrollTop=Math.max(0,focus.parentNode.offsetTop-40);
      box.querySelector('.staff-feedback').textContent=person?person.name+(person.site===siteId?' returned to the regional team.':' assigned here.'):'Assignment undone.';
    }
    root.querySelector('[data-st-undo]').onclick=()=>{if(undo)apply(undo.before)};
    list.onclick=event=>{
      const btn=event.target.closest('[data-st-post]');
      if(!btn||btn.disabled)return;
      const x=state.roster.find(y=>y.id===btn.dataset.stPost);
      apply(postOrder(p,x.id,x.site===siteId?'':siteId),x);
    };
  }

  function filter(p,value){
    if(value!==undefined)view(p).query=value;
    return view(p).query;
  }
  globalThis.StaffingUI={filter,planner,bind,office,postOptions,autoAssign,undoAuto,autoIds,restoreAuto};
})();
