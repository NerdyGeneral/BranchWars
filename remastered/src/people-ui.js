(function () {
  'use strict';
  const P=People, labels=P.teams, roles=P.roles;
  let selected='', hireTeam='retail';
  function options(items,active) {
    return Object.entries(items).map(([k,v])=>`<option value="${UI.esc(k)}"${active===k?' selected':''}>${UI.esc(v)}</option>`).join('');
  }
  function button(action,label,style='',disabled=false) {
    return `<button type="button" class="${style}" data-banker="${action}"${disabled?' disabled':''}>${label}</button>`;
  }
  function location(g,id) {
    const d=g.districts.find(x=>x.id===id);
    if (!d) return 'Regional team';
    const city=globalThis.BW?.cities?.[d.city];
    return (city?city+' · ':'')+d.name;
  }
  const signs=n=>(n>0?'+':'')+n;
  function morale(g,b,p,roster) {
    const m=P.outlook(g,b,p),n=roster.length,team=P.effects(b,p);
    const copy=m.after<45?'Under strain':m.after<65?'Needs attention':m.after<82?'Steady':'Thriving';
    const hint=!n?'Hire a banker to start building a team.':
      m.short?'Staff Business to cover '+m.short+' more service slots.':
      m.factors['Retail pressure']<0?'Aim for '+m.retailNeed+' in Retail to ease customer pressure.':
      m.factors['Operations pressure']<0?'Aim for '+m.opsNeed+' in Operations to ease the workload.':
      'Staffing meets the team’s workload targets.';
    const taken=p.people?.care;
    const output=team.productivity;
    return `<section class="panel bw-morale"><div class="between"><h3>Employee morale</h3>
      <span class="pill ${m.after<65?'warn':''}">${n?copy:'No employees'}</span></div>
      <div class="bw-score"><span><small>Now</small><b>${m.before}</b></span>
      <div><div class="bar"><i style="width:${m.after}%;background:${m.after<65?'#b76a31':'var(--green)'}"></i></div>
      <small>${m.change?signs(m.change)+' projected this month':'No change expected'}</small></div>
      <span><small>Projected</small><b>${m.after}<small> / 100</small></b></span></div>
      ${m.after<=15&&n>5?'<p class="hint alert">Resignation risk · '+(b.people.strain||0)+' of 3 months at 15 morale or less. Restore morale before someone leaves.</p>':''}
      <p class="small">${hint} Higher morale improves customer bids and project capacity.</p>
      <div class="bw-terms">${Object.entries(m.factors).filter(([,v])=>v).map(([k,v])=>`<span>${k} <b class="${v>0?'good':'bad'}">${signs(v)}</b></span>`).join('')}</div>
      <label>Support your team this month<select data-banker="care" ${!n?'disabled':''}>
      ${options({'':'No extra spending',day:'Team day · +4 morale · '+UI.money(n*P.care.day.cost),bonus:'Retention bonus · +6 morale · '+UI.money(n*P.care.bonus.cost)},taken||'')}</select></label>
      <p class="small">A team day takes 10% of staff project time. A bonus keeps everyone on duty. Work effort this month is ${Math.round(output*100)}% of normal.</p>
      <details class="top"><summary>Workforce strength · ${P.workforce(b).toFixed(1)} / 50</summary>
      <p class="small">The current workforce rating gives 55% weight to morale and 45% to the share of trained specialists. Morale stays between 0 and 100. This month’s change affects customer bids and project capacity from next month.</p>
      ${b.people.lastMorale?`<p class="small">Last month · ${b.people.lastMorale.before} → ${b.people.lastMorale.after} morale</p>`:''}</details>
    </section>`;
  }
  function comparison(g,b,p) {
    const {money}=UI,hires=p.hire||0;
    if(hires<0)return '';
    const group=hires||1,ids=P.project(b,{...p,hire:group}).roster;
    const existing=ids.slice(0,b.staff),joining=ids.slice(b.staff),newIds=new Set(joining.map(x=>x.id));
    const baseline={...p,hire:0,people:{...p.people},policy:{...p.policy}};
    for(const k of ['assign','posts'])if(baseline.people[k])baseline.people[k]=baseline.people[k].filter(x=>!newIds.has(x.id));
    for(const k of ['recruit','recruitId'])delete baseline.people[k];
    for(const k of roles.slice(0,3))baseline.policy[k]=existing.filter(x=>x.team===k).length;
    const before=Econ.forecast(g,b,baseline),current=P.effects(b,baseline),work=P.counts(b,baseline);
    const service=Econ.serviceSlots(b,baseline),loans=Econ.loanSlots(b,baseline),risk=Econ.riskReport(g,b,baseline).next;
    const exposure=(v,k)=>v.reduce((a,x)=>a+(x[k][b.id]||0),0);
    const share=exposure(g.districts,'households')/Math.max(1,g.districts.reduce((a,d)=>a+d.population,0));
    const open=g.districts.reduce((a,d)=>a+Math.max(0,d.population-Object.values(d.households).reduce((n,h)=>n+h,0)),0);
    const customers=g.districts.reduce((a,d)=>a+d.population,0)-open;
    const switching=(customers*.029+open*.021)*6800;
    const budget=P.hireCost(b,group)+(p.people?.recruit?P.fees.recruit:0);
    return `<details class="bw-compare top"><summary>${hires?'Compare assignments for '+hires+' new hire'+(hires===1?'':'s'):'Compare the next hire'}</summary>
      <div class="bw-departments top">${roles.map(role=>{
        const policy={...p.policy};
        for(const k of roles.slice(0,3))policy[k]=work[k]+(k===role?group:0);
        const people={...p.people,assign:[...(baseline.people.assign||[]),...joining.map(x=>({id:x.id,team:role}))]};
        const plan={...p,hire:group,people,policy},after=Econ.forecast(g,b,plan),ef=P.effects(b,plan);
        const delta=after.profit+after.cost-before.profit-before.cost;
        // A comparison, not a peek at hidden competitors' pricing. Approximate
        // market share with today's book and apply the retail appeal formula.
        const weight=Math.pow(Math.max(.15,1+ef.retail-current.retail),2);
        const deposits=share?Math.round(switching*(weight*share/(1-share+weight*share)-share)):0;
        const projected=P.outlook(g,b,plan).after;
        const effect={
          retail:'+'+Math.round((ef.retail-current.retail)*100)+' household appeal points',
          service:signs(Econ.serviceSlots(b,plan)-service)+' contract slots',
          lending:signs(Econ.loanSlots(b,plan)-loans)+' loan slots',
          operations:signs(+(Works.capacity(b,plan)-Works.capacity(b,baseline)).toFixed(2))+' project capacity · '+signs(Econ.riskReport(g,b,plan).next-risk)+' risk'
        }[role];
        return `<article><b>${labels[role]}</b><strong class="good small">${effect}</strong>
          <p class="small">Monthly profit change <b>${money(delta)}</b><br>Deposit estimate <b>${share?money(deposits):'No history'}</b><br>
          Projected morale <b>${projected}</b><br>Payback <b>${delta>0?Math.ceil(budget/delta)+' mo':'No current surplus'}</b></p>
          <button data-banker="${hires?'moveHires':'hireInto'}" value="${role}">${hires?'Assign to':'Hire into'} ${labels[role]}</button></article>`;
      }).join('')}</div>
      <p class="small top">${hires?'Your group costs':'One more regular hire costs'} ${money(budget)}. The profit and payback estimates use existing accounts, before new deals or one-time costs. Deposits illustrate a typical month with 2.9% switching, 2.1% of unbanked customers joining and $6,800 per account. Rival offers can change the result.</p>
    </details>`;
  }

  const changeText={suite:'Business suite',automation:'Office automation'};
  let previewUndo=null,chosenSite='';
  function workloads(g,b,p){
    const {money,esc}=UI,o=p.people||{},ef=P.effects(b,p),state=P.project(b,p),free=P.availability(state);
    const spare=Object.entries(free).map(([k,v])=>`<span>${labels[k]} <b>${v-(o.shift?.from===k?o.shift.units:0)}/4</b></span>`).join('');
    const officeList=P.coverage(b,p,state),labelsBySite=P.postNames(g,b,p);
    const without={...p,people:{...o,shift:undefined,cover:undefined}};
    const changed=o.shift||o.cover;
    const before=P.effects(b,without);
    const newDraft=P.recommend(g,b,p,{sites:true,reallocations:true});
    const extraPosts=(newDraft.posts||[]).slice(o.posts?.length||0);
    const addShift=newDraft.shift&&!o.shift;
    const recommended=extraPosts.length||addShift;
    const offered={...p,people:newDraft};
    const snapshot=JSON.stringify(o);
    const undo=previewUndo?.g===g.id&&previewUndo.month===g.month&&previewUndo.bid===b.id&&previewUndo.after===snapshot;
    const intact=officeList.filter(s=>s.missing.length<=Number(!!s.help)).length;
    const choices=Object.entries(P.tasks).flatMap(([task,[name,teams]])=>teams.filter(role=>free[role]>0).map(role=>[role+'/'+task,labels[role]+' → '+name]));
    const backup=Object.fromEntries(Object.entries(P.tasks).map(([task,[name]])=>[task,name]));
    const taskLabel=a=>P.tasks[a.task][0]+' · '+a.units+' quarter'+(a.units===1?'':'s');
    const costs=Object.fromEntries([1,2,3,4].map(n=>[String(n),n+' × ¼ month · '+money(n*P.vendorRate)]));
    const benefits=Object.values(P.tasks).map(([name,_,value])=>'<div><b>'+name+'</b> · '+value+'</div>').join('');
    const compare=(a,z)=>changed&&a!==z?a+' → '+z:String(z);
    return `<section class="panel bw-staffing"><div class="between"><h3>Staffing plan</h3><small>${intact} of ${officeList.length} offices covered</small></div>
      <div class="bw-pay top"><div><small>Applications per month</small><strong>${compare(before.reviewFiles,ef.reviewFiles)}</strong></div>
        <div><small>Company service slots</small><strong>${compare(Econ.serviceSlots(b,without),Econ.serviceSlots(b,p))}</strong></div>
        <div><small>New loan slots</small><strong>${compare(Econ.loanSlots(b,without),Econ.loanSlots(b,p))}</strong></div></div>
      <h4>Manager suggestion</h4>
      ${recommended?`<p class="small">Existing posts and your instructions stay fixed. No hiring or extra spending.</p>
      <ul class="small">${extraPosts.map(m=>`<li>${esc(state.roster.find(x=>x.id===m.id).name)} → ${esc(labelsBySite[m.site])}</li>`).join('')}
        ${addShift?`<li>${labels[newDraft.shift.from]} → ${taskLabel(newDraft.shift)}</li>`:''}</ul>
      <p class="small">Applications per month ${ef.reviewFiles} → ${P.effects(b,offered).reviewFiles}. Company service slots ${Econ.serviceSlots(b,p)} → ${Econ.serviceSlots(b,offered)}.</p>
      ${button("acceptStaffing","Apply to this plan","primary")}`:'<p class="small">No unassigned time to move safely or no urgent gap. You can still move individual bankers in Careers & training.</p>'}
      ${undo?button("undoStaffing","Undo staffing suggestion"):""}
      <details class="top" id="workTransfers" ${changed?"open":""}><summary>Shift time or hire temporary help</summary>
      <p class="small">One banker supplies four quarters of time. A branch post uses one, a class uses two and teaching uses one. Moving more time leaves less for the team’s daily work. All transfers and vendor help expire this month.</p>
      <div class="bw-terms">${spare}</div>
      ${o.shift?`<div class="between hint">${labels[o.shift.from]} → ${taskLabel(o.shift)} ${button("cancelShift","Undo shift")}</div>`:
        choices.length?`<div class="bw-hiring"><label>Move from → to<select id="bw-task">${options(Object.fromEntries(choices))}</select></label>
        <label>Time<select id="bw-units">${options({"1":"¼ month","2":"½ month","3":"¾ month","4":"One month"})}</select></label>
        ${button("shift","Move time")}</div>`:''}
      ${o.cover?`<div class="between hint">Vendor · ${taskLabel(o.cover)} · ${money(o.cover.units*P.vendorRate)} ${button("cancelCover","Remove help")}</div>`:
        `<div class="bw-hiring top"><label>Outside help<select id="bw-cover">${options(backup,"service")}</select></label>
        <label>Time and fee<select id="bw-price">${options(costs)}</select></label>${button("cover","Add help")}</div>`}
      <details class="top"><summary>What a quarter of time adds</summary><div class="small top">${benefits}</div>
      <p class="small">These are gains before the effect on the original department. New loans and service contracts still need a banker in the relevant team.</p></details>
      </details>
      ${officeList.length?officePlans(g,b,p,officeList,labelsBySite):""}
      </section>`;
  }

  function officePlans(g,b,p,list,names) {
    const {esc,money}=UI,job=p.people?.office;
    const site=list.find(s=>s.id===(job?.site||chosenSite))||list[0];
    const label=names[site.id], current=Works.site(b,site.id);
    const choices=Object.fromEntries(list.map(x=>[x.id,names[x.id]]));
    const balance={defer:'Defer · save $450 a month',standard:'Standard · normal cost',full:'Full · add $750 a month'};
    const upgrades=site.fit?{}:{suite:'Business suite · $60,000',automation:'Automation · $45,000'};
    const available=current&&(!p.refit||Works.siteId(p.refit)!==site.id);
    return `<details class="top" id="officePlans" ${job?'open':''}><summary>Office coverage, maintenance & improvements</summary>
      <label class="top">Office<select data-banker="inspectSite" ${job?'disabled':''}>${options(choices,site.id)}</select></label>
      <p>${esc(site.staff.map(x=>x.name).join(', ')||'No staff posted here')}. ${site.missing.length?'Suggested roles · '+site.missing.map(k=>labels[k]).join(', '):'All suggested roles covered.'}</p>
      ${site.help?`<p class="small">${esc(names[site.help])} supplies one missing role and adds 4 local reach points.</p>`:''}
      ${site.supporting?`<p class="small">An Operations banker here supports ${esc(names[site.supporting])}.</p>`:''}
      <p class="small">Condition ${site.condition}% · Base upkeep ${money(Works.monthly(site))} per month before bank discounts. ${site.fit?changeText[site.fit]+(site.installing?' being installed.':' installed.'):''}</p>
      ${job?button('cancelOffice','Undo office plan'):!available?'<p class="small">Complete the current office work first.</p>':
      `<div class="bw-hiring top"><label>Maintenance<select id="bw-maintain">${options(balance,site.maintenance||'standard')}</select></label>
        ${site.fit?'':`<label>Improvement<select id="bw-fit">${options({'':'No improvement',...upgrades})}</select></label>`}
        ${button('applyOffice','Add office plan')}</div>`}
      <p class="small">Each quarter, standard care costs 2 condition points, deferred care costs 5 and full care restores 1. Full care stops at 100%. Set a policy for one office each month.</p>
      <p class="small">One improvement per office. Installation halves local reach and uses 0.5 project capacity this month. A suite adds 3 slots with a Business banker and costs $1,450 monthly. Automation saves $1,200 monthly and handles 8 more applications at a staffed site. Converting the office removes the improvement.</p>
      <button data-act="pane:careers">Assign a banker</button>
    </details>`;
  }
  function leaders(g,b,p,x) {
    const {money,esc}=UI,state=P.project(b,p),heads=state.heads;
    const who=id=>state.roster.find(y=>y.id===id), selectedRole=x?.team;
    const active=heads[selectedRole],o=p.people||{},qualified=x?.skill===selectedRole&&x?.age>0;
    const action=o.lead;
    const rows=roles.map(k=>{
      const h=heads[k],head=who(h?.id),next=who(state.deputies[k]);
      return `<article><b>${labels[k]}</b><p>${head?esc(head.name)+' · '+P.leadership[h.style]:'No head appointed'}</p>
        ${h?`<strong class="${h.loyalty<=50?'warn':'good'}">Loyalty ${h.loyalty}/100${h.offer?' · Offer expires this month':''}</strong>
        <small>${money(P.allowance+750*h.raises)}/month above salary</small>
        ${h.offer&&!action?`<button data-banker="match" value="${k}">Match offer · $8,000</button>`:''}`:''}
        ${next?`<small>Successor · ${esc(next.name)}${next.rank<4?' needs promotion':''}</small>`:''}
        ${head||next?`<button class="flat" data-banker="select" value="${esc(next&&!head?next.id:head.id)}">View banker</button>`:''}
      </article>`;
    }).join('');
    return `<section class="panel bw-heads">
      <h3>Department heads & succession</h3>
      <p>Choose a banker from the roster. A specialist can be named next in line. A manager or director in their specialty can lead a department.</p>
      <div class="bw-departments top">${rows}</div>
      ${action?`<div class="hint between">${esc(P.summary(g,b,{people:{lead:action}}).join(' '))} ${button('cancelLead','Undo leadership change')}</div>`:
       x?`<div class="bw-hiring top">
        ${qualified&&x.rank>=4&&active?.id!==x.id?`<label>Appoint ${esc(x.name)}<select id="bw-style">${options(P.leadership)}</select></label>${button('appoint',active?'Replace head · $22,000':'Appoint · $22,000','primary')}`:''}
        ${qualified&&active?.id!==x.id?button('deputy',state.deputies[selectedRole]===x.id?'Clear successor':'Name '+esc(x.name)+' as successor'):''}
        ${active?.id===x.id?button('stepDown','End appointment'):''}</div>`:''}
      <details class="top"><summary>Responsibilities, pay and loyalty</summary>
      <p class="small">Appointment costs $22,000 plus $1,500 per month above normal pay. A mentor shortens a new course in their team to one month. A service leader adds 2 service slots and 12 application reviews. A controls specialist reduces compliance risk by 2 and credit losses by 4%.</p>
      <p class="small">Unused skills, weak morale and bank distress erode loyalty. At 40 or less a leader gets an outside offer. A match costs $8,000 and raises monthly pay by $750. An unmatched leader leaves after the next month. Reassignment ends the appointment. A successor still needs your approval.</p></details>
    </section>`;
  }
  function team(g,b,p,roster) {
    const {money,esc}=UI, n=roster.length, hiring=p.hire||0;
    const projected=Econ.payroll(b,p), cost=P.cost(b,p)+(hiring<0?-6000*hiring:P.hireCost(b,hiring));
    const nextHire=P.hireCost(b,hiring+1)-P.hireCost(b,hiring),lead=P.supervision(roster);
    const c=P.counts(b,p);
    const contracts=P.contracts(g,b,p);
    const capacity=Econ.serviceSlots(b,p), credit=Econ.loanSlots(b,p);
    const required=Econ.riskReport(g,b,p).need,needs=P.outlook(g,b,p);
    const jobs=Works.schedule(b,p);
    const rolesInfo={
      retail:['Win household deposits and serve personal accounts.',c.retail+' of '+needs.retailNeed+' for morale',c.retail<needs.retailNeed],
      service:['Run deposits, payroll and card processing for companies.',contracts+' of '+capacity+' slots used',contracts>capacity],
      lending:['Review company loans and manage credit risk.',credit+' new loans per month',!credit],
      operations:['Monitor compliance and deliver construction projects.',required+' for controls · '+needs.opsNeed+' for morale',c.operations<needs.opsNeed]
    };
    const released=b.people.roster.filter(x=>!roster.some(y=>y.id===x.id));
    return `<div class="stack">
      <div class="g2 bw-team">
      <section class="panel">
        <div class="between"><h3>Regular bankers</h3><span class="pill">${n} on staff</span></div>
        <p>${hiring>=P.limit?'All six hiring slots are in use.':hiring<0?'Undo releases to recruit this month.':'The next hire costs '+money(nextHire)+' plus $3,700 a month before pay adjustments.'} New hires can start in any department this month.</p>
        <div class="bw-hiring top">
          <label>Hire into<select data-banker="hireTeam">${options(labels,hireTeam)}</select></label>
          ${button('hire','+ Hire regular banker','primary',hiring<0||hiring>=P.limit)}
          ${hiring>0?button('undoHire','Undo last hire'):button('release','Release a banker','',!n||hiring<=-P.limit)}
          ${hiring<0?button('undoRelease','Undo release'):''}
        </div>
        <p class="small top">Hire up to six bankers a month, with no staff ceiling. Releases start with junior staff and cost $6,000 each, plus one reputation point for the month.</p>
        ${hiring?`<p class="hint${hiring<0?' alert':''}">${hiring>0?hiring+' new hire'+(hiring>1?'s':'')+(p.people?.recruit?' including a specialist':''):'Releasing '+esc(released.map(x=>x.name).join(', '))} this month.</p>`:''}
        <div class="bw-pay top"><div><small>Monthly payroll</small><strong>${money(projected)}</strong></div>
          <div><small>Change per month</small><strong>${projected>Econ.payroll(b)?'+':''}${money(projected-Econ.payroll(b))}</strong></div>
          <div><small>One-time staff costs</small><strong>${money(cost)}</strong></div></div>
        <p class="small top">Supervision covers ${lead.covered} staff. Each manager covers 4 more and each director covers 8. ${lead.cost?money(lead.cost)+' of extra supervision is in payroll before adjustments.':'Extra staff above that limit cost $900 each per month.'}</p>
      </section>
      ${morale(g,b,p,roster)}</div>
      <section class="panel bw-compare-panel">
        <div class="between"><h3>Hiring impact</h3><b>${money(Econ.forecast(g,b,p).margin)} above minimum cash</b></div>
        ${comparison(g,b,p)||'<p>Undo releases to compare the next hire.</p>'}
      </section>
      <section class="panel">
        <div class="between"><h3>Department assignments</h3><small>Move one banker at a time, free of charge.</small></div>
        <div class="bw-departments top">${roles.map(k=>{
          const [help,status,warning]=rolesInfo[k];
          const targets=Object.fromEntries(roles.filter(y=>y!==k).map(y=>[y,labels[y]]));
          return `<article><div class="between"><b>${labels[k]}</b><span class="money">${c[k]}</span></div>
            <p class="small">${help}</p><strong class="small ${warning?'warn':'good'}">${status}</strong>
            <select aria-label="Move one banker from ${labels[k]}" data-banker="move" data-from="${k}"${!c[k]?' disabled':''}>
              <option value="">${c[k]?'Move one to…':'No staff to move'}</option>${options(targets)}</select></article>`;
        }).join('')}</div>
        ${contracts>capacity?`<p class="hint alert">Move ${Math.ceil((contracts-capacity)/(6+Math.floor(b.training/3)))} more banker(s) to Business to cover current contracts. Three missed months can lose a contract.</p>`:''}
        ${c.operations<required&&n?`<p class="hint alert">Move ${required-c.operations} more to Operations &amp; Risk to cover your offices.</p>`:''}
        <div class="between top"><small>Move a specific banker, assign a branch or develop a specialist.</small>
          <button data-act="pane:careers">View banker roster</button></div>
        <div class="between top"><span>Project capacity · ${jobs.used.toFixed(2)} of ${jobs.cap.toFixed(2)} in use</span>
          <button data-act="pane:projects">View projects</button></div>
      </section>
      ${workloads(g,b,p)}
      <section class="panel g2">
        <label>Market focus<select data-key="p.focus">${options(Object.fromEntries(g.districts.map(d=>[d.id,location(g,d.id)])),p.policy?.focus??b.policy.focus)}</select></label>
        <p>Your team concentrates on this district to attract households and improve company bids. Bankers can still serve other markets.</p>
      </section>
    </div>`;
  }
  function development(x,p,roster) {
    const o=p.people||{};
    if (o.promote===x.id) return button('cancelPromotion','Undo promotion');
    if (x.training) return `<p>Training in ${labels[x.training.role]} · ${x.training.coached?'Mentored · 1 month left':x.training.left+' months left'}</p>`+
      (o.train?.id===x.id?button('cancelTraining','Undo training'):'');
    if (!x.age) return '<p>New hire. Career development starts next month.</p>';
    if (x.skill) {
      if (x.rank===5) return '<p>Highest rank reached.</p>';
      if (!P.canPromote(x)) return `<p>Eligible for ${P.titles[x.rank+1].toLowerCase()} after ${x.rank===3?6:12} months of service.</p>`;
      if (o.promote) return '<p>One promotion per month. Cancel your pending promotion to choose another banker.</p>';
      return `<p>Higher ranks increase the specialist’s impact in their department. New salary is ${UI.money(P.salary({...x,rank:x.rank+1}))} a month.</p>
        ${button('promote','Promote to '+P.titles[x.rank+1]+' · $30,000','primary')}`;
    }
    if (roster.some(y=>y.training)) return '<p>One specialist course at a time. Wait for the current course to finish.</p>';
    return `<p>Training moves this banker to the chosen team. Output drops for two months, or one with a mentor, then pay rises to $5,900 per month.</p>
      <div class="bw-hiring"><label>Specialty<select id="bw-course">${options(labels,x.team)}</select></label>
      ${button('train','Train · $36,000','primary')}</div>`;
  }
  function careers(g,b,p,roster) {
    const {esc,money}=UI, o=p.people||{};
    const x=roster.find(y=>y.id===selected)||roster[0];
    const sites=P.postNames(g,b,p);
    const title=y=>P.titles[y.rank]+(y.skill?' · '+P.careers[y.skill]:'');
    const blocked=p.hire<0 || p.hire>=P.limit;
    const index=roster.indexOf(x),page=Math.floor(index/6),rows=roster.slice(page*6,page*6+6);
    const hireCost=P.hireCost(b,(p.hire||0)+1)-P.hireCost(b,p.hire||0)+P.fees.recruit;
    return `<div class="stack">
      ${x?`<div class="bw-careers">
        <section class="panel"><div class="between"><h3>Banker roster</h3><span class="pill">${roster.length}</span></div>
          ${roster.length>6?`<div class="between top">${button('prior','Previous','',!page)}<small>Page ${page+1} of ${Math.ceil(roster.length/6)}</small>${button('next','Next','',(page+1)*6>=roster.length)}</div>`:''}
          <div class="bw-roster top">${rows.map(y=>`<button data-banker="select" value="${esc(y.id)}" aria-pressed="${x.id===y.id}">
            <b>${esc(y.name)}</b><small>${labels[y.team]} · ${y.training?'Training':P.titles[y.rank]}</small>
            <small>${esc(sites[y.site]||'Regional team')}</small></button>`).join('')}</div>
        </section>
        <section class="panel">
          <div class="between"><h2>${esc(x.name)}</h2><span class="pill">${money(P.salary(x))} / month</span></div>
          <p>${title(x)} · ${x.age?x.age+' months of service':'New hire'} · Salary before adjustments</p>
          <div class="grid top">
            <label>Department<select data-banker="department">${options(labels,x.team)}</select></label>
            <label>Office<select data-banker="post">${options(sites,x.site)}</select></label>
          </div>
          <p class="small">The first three bankers at each office improve local reach. A post reserves one quarter of a banker’s time. Each site has its own team. New offices appear here after construction. A regional banker covers the whole market.</p>
          ${x.skill && x.skill!==x.team?`<p class="hint alert">Move this banker to ${labels[x.skill]} to use their specialty.</p>`:''}
          <h3 class="top">Career development</h3>${development(x,p,roster)}
          <p class="small top">Trainees become regular bankers after 3 months. Generalists become senior bankers at 12 months and earn $250 more per month.</p>
        </section>
      </div>`:'<section class="panel">Your roster is empty. <button class="flat" data-act="pane:team">Hire regular bankers</button> or recruit a specialist below.</section>'}
      ${leaders(g,b,p,x)}
      <section class="panel">
        <h3>Recruit a specialist</h3>
        <p>${blocked?'One specialist can join a group of up to six new hires.':'For '+money(hireCost)+' up front and $5,900 per month before pay adjustments, one experienced banker joins immediately. The fee includes hiring.'}</p>
        <p class="small">Relationship advisers attract households and grow wealth capacity. Treasury specialists cover two more contracts and earn higher fees. Credit analysts add a loan slot and reduce losses. Process engineers improve construction speed, cut overhead and reduce compliance risk.</p>
        ${o.recruit?`<div class="between hint"><b>${labels[o.recruit]} specialist included in hires</b>${button('cancelRecruit','Switch to regular hire')}</div>`:
          `<div class="bw-hiring top"><label>Specialty<select id="bw-recruit">${options(labels,hireTeam)}</select></label>
          ${button('recruit','Recruit specialist','primary',blocked)}</div>${blocked?'<p>Review your staffing changes in Team before recruiting.</p>':''}`}
      </section>
    </div>`;
  }
  function render(g,b,p,pane) {
    const {roster}=P.project(b,p);
    return pane==='careers'?careers(g,b,p,roster):team(g,b,p,roster);
  }

  function bind(g,b,p,pane,change) {
    const {roster}=P.project(b,p);
    const x=roster.find(y=>y.id===selected)||roster[0];
    const o={...p.people};
    let hire=p.hire||0;
    const record=(key,move)=>{o[key]=[...(o[key]||[]).filter(y=>y.id!==move.id),move]};
    function assign(y,k) {
      y.team=k;
      record('assign',{id:y.id,team:k});
    }
    function commit() {
      // Prune instructions referring to a cancelled hire or a departing banker.
      const ids=new Set(roster.map(y=>y.id));
      if(!roster.length)delete o.care;
      if(o.posts){
        const active=new Set(P.sites(b,p).map(s=>s.id));
        o.posts=o.posts.filter(x=>!x.site||active.has(x.site));
      }
      if (o.train && !ids.has(o.train.id)) delete o.train;
      if (!ids.has(o.promote)) delete o.promote;
      for (const k of ['posts','assign']) if (o[k]) {
        o[k]=o[k].filter(y=>ids.has(y.id));
        if (!o[k].length) delete o[k];
      }
      const policy={...p.policy};
      for (const key of ['retail','service','lending']) {
        const total=roster.filter(y=>y.team===key).length;
        if (total!==b.policy[key]) policy[key]=total;
        else delete policy[key];
      }
      const patch={people:Object.keys(o).length?o:undefined, hire:hire||undefined, policy:Object.keys(policy).length?policy:undefined};
      const error=P.validate(g,b,{...p,...patch});
      if (error) return UI.toast(error);
      change(patch);
    }
    function handle(el) {
      const k=el.value, action=el.dataset.banker;
      switch(action) {
        case 'select': selected=k; return change({});
        case 'prior':case 'next': {
          const page=Math.floor(roster.indexOf(x)/6)+(action==='prior'?-1:1);
          selected=roster[page*6]?.id||selected;
          return change({});
        }
        case 'care': if(k)o.care=k;else delete o.care;break;
        case 'acceptStaffing': {
          const people=P.recommend(g,b,p,{sites:true,reallocations:true});
          previewUndo={g:g.id,bid:b.id,month:g.month,before:p.people,after:JSON.stringify(people)};
          return change({people});
        }
        case 'undoStaffing': {
          if(!previewUndo||previewUndo.bid!==b.id||previewUndo.month!==g.month)return;
          const people=previewUndo.before;previewUndo=null;return change({people});
        }
        case 'inspectSite':
          chosenSite=k;change({});document.querySelector('#officePlans').open=true;return;
        case 'applyOffice':{
          const site=document.querySelector('[data-banker="inspectSite"]').value;
          const maintenance=document.querySelector('#bw-maintain').value;
          const upgrade=document.querySelector('#bw-fit')?.value;
          const existing=Works.site(b,site);
          if(!upgrade&&(existing.maintenance||'standard')===maintenance)return UI.toast('Choose a different maintenance level or add an improvement.');
          o.office={site,maintenance};
          if(upgrade)o.office.upgrade=upgrade;
          break;
        }
        case 'cancelOffice':delete o.office;break;
        case 'cover':o.cover={task:document.querySelector('#bw-cover').value,units:Number(document.querySelector('#bw-price').value)};break;
        case 'cancelCover':delete o.cover;break;
        case 'shift':{
          const [from,task]=document.querySelector('#bw-task').value.split('/');
          o.shift={from,task,units:Number(document.querySelector('#bw-units').value)};break;
        }
        case 'cancelShift':delete o.shift;break;
        case 'match':o.lead={type:'match',role:k,id:b.people.heads[k].id};break;
        case 'appoint':o.lead={type:'appoint',role:x.team,id:x.id,style:document.querySelector('#bw-style').value};break;
        case 'stepDown':o.lead={type:'stepDown',role:x.team,id:x.id};break;
        case 'deputy':o.lead={type:'deputy',role:x.team,id:b.people.deputies?.[x.team]===x.id?'':x.id};break;
        case 'cancelLead':delete o.lead;break;
        case 'moveHires':for(const y of roster.slice(b.staff))assign(y,k);break;
        case 'hireTeam': hireTeam=k; return;
        case 'department': assign(x,k); break;
        case 'post': record('posts',{id:x.id,site:k}); break;
        case 'move': {
          const candidates=roster.filter(y=>y.team===el.dataset.from);
          const y=candidates.find(y=>y.skill===k)||candidates.find(y=>!y.skill&&!y.training)||candidates[0];
          if (!k || !y) return;
          assign(y,k); break;
        }
        case 'hire':
        case 'hireInto':
        case 'recruit': {
          const team=action==='hire'?hireTeam:action==='hireInto'?k:document.querySelector('#bw-recruit').value;
          hire++;
          if (action==='recruit') o.recruit=team;
          const projected=P.project(b,{hire,people:o}).roster;
          const y=projected.at(-1);
          roster.push(y);
          if (action==='recruit') { o.recruitId=y.id; selected=y.id; }
          assign(y,team);
          break;
        }
        case 'undoHire':
          hire--;
          if (roster.pop().id===o.recruitId || !hire) { delete o.recruit; delete o.recruitId; }
          break;
        case 'release':
        case 'undoRelease': {
          hire+=action==='release'?-1:1;
          const next=P.project(b,{hire}).roster;
          if (action==='release') roster.splice(roster.findIndex(y=>!next.some(z=>z.id===y.id)),1);
          else roster.push(b.people.roster.find(y=>next.some(z=>z.id===y.id)&&!roster.some(z=>z.id===y.id)));
          break;
        }
        case 'train': {
          const role=document.querySelector('#bw-course').value;
          o.train={id:x.id,role}; assign(x,role); break;
        }
        case 'cancelTraining': delete o.train;assign(x,b.people.roster.find(y=>y.id===x.id).team);break;
        case 'promote': o.promote=x.id;break;
        case 'cancelPromotion': delete o.promote;break;
        case 'cancelRecruit': delete o.recruit;delete o.recruitId;break;
        default: return;
      }
      commit();
    }
    const task=document.querySelector('#bw-task'),units=document.querySelector('#bw-units');
    if(task&&units){
      const spare=P.availability(P.project(b,p));
      task.onchange=()=>{
        const from=task.value.split('/')[0];
        for(const option of units.options)option.disabled=Number(option.value)>spare[from];
        if(Number(units.value)>spare[from])units.value=String(spare[from]);
      };
      task.onchange();
    }
    const active=document.querySelector('.bw-roster button[aria-pressed=true]');
    if (active) {
      const list=active.parentElement;
      list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-(list.clientHeight-active.offsetHeight)/2);
    }
    document.querySelectorAll('[data-banker]').forEach(el=>{
      el[el.tagName==='SELECT'?'onchange':'onclick']=()=>handle(el);
    });
  }
  globalThis.PeopleUI={render,bind};
})();
