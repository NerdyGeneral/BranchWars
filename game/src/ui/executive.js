// Desktop decision summaries use the current owner's plan and the same quotes as settlement.
function executiveBaseline(v){
 const state=monthlyChangesState;
 return state.owner===v.me.id&&state.cycle===v.cycle&&state.baseline||draft;
}
function executiveRate(n){return (n*12/10000).toFixed(3)+'%';}
function executiveDifference(n){return (n>0?'+':'')+overviewDollars(n);}
function executivePrice(v,plan,id){
 const opening=executiveBaseline(v);
 const before=E.productPricingQuote(v.me,v,opening).rows[id],after=E.productPricingQuote(v.me,v,plan).rows[id];
 const delta=after.directCost-before.directCost,points=plan.productProgramPolicy.pricingBp[id]-opening.productProgramPolicy.pricingBp[id];
 return {before,after,delta,points,summary:(points>0?'+':'')+(points/100).toFixed(2)+' percentage points · '+executiveRate(before.rate)+' → '+executiveRate(after.rate)+' · '+executiveDifference(delta)+'/month in direct funding costs at current balances'};
}
function executiveOrder(v,row){
 const [key,id,field]=row.path;
 if(key==='productProgramPolicy'&&id==='pricingBp'){
  try{return executivePrice(v,draft,field).summary;}catch{return 'Pricing adjustment · quote unavailable';}
 }
 if(key==='nodeFunding')return overviewDollars(draft.nodeFunding[id]||0)+' this month';
 if(key==='leaderOrders'&&draft.leaderOrders[id]&&E.DEPARTMENT_LEADERS[draft.leaderOrders[id]]){
  const k=draft.leaderOrders[id];return executiveInternal(id,k).name+' · '+overviewDollars(executiveSalary(v,id,k,true))+'/month';
 }
 return row.description||(row.initiative?(row.after?'Start project':'Remove start instruction'):monthlyChangeValue(v,row.after,row.path));
}
function executiveCoverage(v,plan=draft){
 if(!v.me.departmentFunctions)return null;
 try{
  const quote=E.departmentFunctionsQuote(v,v.me,plan),rows=departmentCoverageRows(quote);
  const gaps=rows.filter(r=>r.gap>.000001).sort((a,b)=>b.gap-a.gap);
  return {quote,rows,gaps,summary:gaps.length?gaps.length+' gap'+(gaps.length===1?'':'s')+' · '+employeeMonthsShort(gaps.reduce((n,r)=>n+r.gap,0))+' staff-months short':'All work covered'};
 }catch{return null;}
}
function executiveWarning(item){
 if(!/Allocated staff does not mean all work is covered/i.test(item.title))return null;
 const c=executiveCoverage(currentView());
 if(!c?.gaps.length)return null;
 return '<b>'+esc(c.summary)+'</b><details><summary>Review gaps</summary>'+c.gaps.map(r=>deskCommand(r.name+' · '+employeeMonthsShort(r.gap)+' short','people','coverage',{functionId:r.id})).join('')+'</details>';
}
function executiveTeam(v,preview={}){
 const c=executiveCoverage(v);if(!c)return '';
 const p=v.me;
 const action=(label,view,role)=>ipsRouteButton(label,'people',view,{role}).replace('<button ','<button aria-label="'+esc(label+' · '+v.roles[role].name)+'" ');
 return executiveStaffPanel(v,c,preview)+'<section class="ex-team"><div class="ex-line"><h2>Departments</h2>'+ipsRouteButton('Review all work','people','coverage',{functionId:'overview'})+'</div>'+
 '<table><thead><tr><th>Department</th><th>Assigned</th><th>Pool (staff-months)</th><th>Leader</th><th>Manage</th></tr></thead><tbody>'+
 Object.entries(v.roles).map(([role,d])=>{
  const head=p.departmentOffice?.leaders[role];
  const who=head?executiveInternal(role,head.profile):null;
  return '<tr><th>'+esc(d.name)+'</th><td>'+draft.allocation[role]+(draft.allocation[role]===1?' person':' people')+'</td><td>'+employeeMonths(c.quote.remainingPools[role]||0)+'</td><td>'+
  (who?executivePortrait(who.portrait):'')+action(who?.name||'Vacant','leadership',role)+'</td><td>'+
  action('Assign','staff',role)+action('Hire','recruitment',role)+action('Train','training',role)+'</td></tr>';
 }).join('')+'</tbody></table><p>Pool includes time shared with local offices and sales. Review all work for the full breakdown.</p></section>';
}
function executiveBrief(v,review,urgent,attention){
 const c=executiveCoverage(v);
 const pending=interfaceDecisionForm(v).dirty;
 const decision=!draft.decision||pending?interfaceDecisionMarkup(v):
 '<section class="interface-card ex-resolved"><span class="desk-label">In plan · executive decision</span><h2>'+esc(v.event.name)+'</h2><p>'+esc(v.event[draft.decision])+'</p>'+deskCommand('Edit response','month','decision')+' <button class="btn primary" data-month-review>Review plan</button></section>';
 const issue=urgent[0]||attention[0],watch=issue?'<button class="btn" data-interface-issue="'+(urgent.length?'urgent':'attention')+':0">'+esc(issue.title)+'</button>':'';
 const gap=c?.gaps.length?deskCommand(c.summary,'people','departments'):'';
 const pendingIssues=review.blockers.map((x,i)=>x.id==='decision'?'':'<button class="btn" data-interface-issue="blockers:'+i+'">'+esc(deskIssueTitle(x))+'</button>').join('');
 const next=executiveMonth(v).shifts?.find(row=>row.value<0);
 return '<div class="ex-brief">'+decision+'<aside class="interface-card">'+
  (pendingIssues?'<div class="bw-required">Required before Ready</div>'+pendingIssues:'')+
  '<div class="bw-recommend">Recommended · optional</div>'+
  urgent.map((x,i)=>'<button class="btn" data-interface-issue="urgent:'+i+'">'+esc(x.title)+'</button>').join('')+executiveAlerts(v)+gap+(gap?'<small>Uncovered work can slow service. Review available staff first.</small>':!urgent.length?watch:'')+
  (!gap&&!issue?'<small>No urgent staffing or risk warnings.</small>':'')+
  '<div class="bw-opportunity">Opportunities</div>'+executiveReminder(v)+
  deskCommand(next?'Investigate '+next.name+' · '+next.value+' pp':'Explore '+(v.territories[draft.focus]?.name||'markets'),'markets','overview',{market:next?.k||draft.focus})+
  '<button type="button" class="interface-text-button" data-month-review>All warnings & commitments →</button></aside></div>';
}
function executiveHighlights(v){
 const r=v.me.operatingReport,done=r?.cycle===v.cycle-1,trend=k=>done&&Number.isFinite(r[k])?executiveDifference(r[k])+' last month':'Opening balance';
 return '<div class="interface-result-strip ex-trends">'+[
 ['Operating profit',done?overviewDollars(r.profit):'—',done?'Month '+r.cycle:'First month in progress'],
 ['Deposits',money(v.me.stats.deposits),trend('depositGrowth')],['Loans',money(v.me.stats.loans),trend('loanGrowth')],
 ['Enterprise value',v.me.score.toFixed(1),deskLead(v)]
 ].map(([name,amount,note],i)=>'<article><span>'+name+'</span><strong>'+esc(amount)+'</strong><small>'+esc(note)+'</small>'+executiveTrend((v.trend||[]).map(t=>({cycle:t.cycle,value:t[['meProfit','meDeposits','meLoans','meScore'][i]]})),i===3?'Enterprise value':name,i===3?x=>x.toFixed(1):overviewDollars)+'</article>').join('')+'</div>';
}

// Standard rooms and Core servers use different protocols. Only the host edits a roster.
function executiveSetup(panel){
 const count=$('#exCount'),banks=$('#cmBankCount'),name=$('#cmBankName0'),map=$('#exMap');
 const tabs=panel.querySelectorAll('[data-ex-room]');
 const choose=id=>{
  panel.dataset.room=id;
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.exRoom===id));
  $('#cmJoinRoom').textContent='Join as '+(name.value.trim()||'your bank');
 };
 for(const tab of tabs)tab.onclick=()=>choose(tab.dataset.exRoom);
 name.addEventListener('input',()=>choose(panel.dataset.room));
 choose(coreMultiSavedPending()?'recover':coreMultiInitialRoom()?'join':coreMultiSavedSeat()?'recover':'local');
 $('#exHelp').onclick=()=>$('#exGuide').showModal();
 function sync(){
  count.value=panel.open?banks.value:'2';
  $('#exRules').textContent=panel.open?'Core · 12 or 24 markets. Expanded supports two banks in standard setup.':'Core · 4–12 markets here, 24 in advanced setup. Expanded · 6 markets, two banks.';
  map.hidden=panel.open;
 }
 panel.addEventListener('toggle',sync);
 banks.addEventListener('change',sync);
 count.onmode=next=>{
  const standard=['ai','hotseat','online'].includes(next);
  $('#exSetup').hidden=!standard;
  if(panel.open){panel.open=false;sync();}
 };
 function open(){
  const first=!panel.open;
  panel.open=true;
  if(first){
   for(let i=1;i<4;i++)$('#cmBankType'+i).value=mode==='ai'?'ai':'human';
   choose(mode==='online'?'create':'local');
  }
  banks.dispatchEvent(new Event('change'));
  sync();
 }
 count.onchange=()=>{banks.value=count.value;open();};
 map.onclick=()=>{banks.value=count.value;open();};
 sync();
}

// Keep solo planning preferences out of signed plans, network traffic and game saves.
// A restored campaign must explicitly resume automation before it can write a draft.
const exDesks=new WeakMap();
function executiveDesk(v){
 if(v.mode!=='ai'||!game||game.mode!=='ai'||!researchTreeActive(v))return null;
 if(!exDesks.has(game)){
  const key=Number.isInteger(game.rng?.seed)?'branchWars.planning.1.'+game.rng.seed+'.'+game.created+'.'+v.me.id:null;
  const desk={key,queue:[],auto:false,note:'',successors:{}};
  try{
   const data=key&&JSON.parse(localStorage.getItem(key));
   if(Array.isArray(data?.queue))desk.queue=data.queue.slice(0,5).filter(x=>x&&Object.hasOwn(v.researchTreeRules.nodes,x.goal)&&[25000,50000,100000].includes(x.pace));
   if(data?.auto)desk.note='Recurring drafts paused on load. Resume to continue.';
   for(const [r,k] of Object.entries(data?.successors||{}))if(Object.hasOwn(E.SPECIALIST_ROLES,r)&&Object.hasOwn(E.DEPARTMENT_LEADERS,k))desk.successors[r]=k;
  }catch{}
  exDesks.set(game,desk);
 }
 return exDesks.get(game);
}
function executiveStore(desk){
 const {key,queue,auto,successors}=desk;
 try{if(!key)throw Error();localStorage.setItem(key,JSON.stringify({queue,auto,successors}));}
 catch{desk.note='Preferences are available for this session only.';}
}
function executiveFunding(v,goal,pace){
 const node=deskResearchPath(v,goal,pace).keys[0];
 if(!node)return {reason:'Goal completed.'};
 const q=E.ResearchTree.quote(v,v.me,draft,node),amount=Math.min(q.maximum,pace);
 if(q.planned)return {reason:overviewDollars(q.planned)+' in plan · '+q.name,node};
 if(!amount)return {reason:q.reason||'No room in the protected budget or research limit.',node};
 return {amount,node,name:q.name};
}
function executiveFund(v,goal,pace){
 const {amount,reason,node,name}=executiveFunding(v,goal,pace);
 if(!amount)throw Error(reason);
 const next=ipsCopy(draft);next.nodeFunding[node]=amount;
 E.ResearchTree.validatePlan(v.me,next);ipsQuoteBudget(v,next);
 draft=next;
 return overviewDollars(amount)+' for '+name+' in plan';
}
function executiveNewDraft(v){
 const desk=executiveDesk(v);if(!desk||desk.last===v.cycle||v.gameOver||v.me.submitted)return;
 const first=desk.last===undefined;desk.last=v.cycle;
 if(!first)desk.note='';
 const live=desk.queue.filter(x=>!E.ResearchTree.has(v.me,x.goal));
 if(live.length!==desk.queue.length){
  desk.note='Goal completed. ';desk.queue=live;if(!live.length)desk.auto=false;executiveStore(desk);
 }
 if(desk.auto&&live.length){
  try{desk.note+=executiveFund(v,live[0].goal,live[0].pace);}
  catch(e){desk.note+='Skipped · '+e.message;}
 }
}
function executiveQueue(v){
 const desk=executiveDesk(v);if(!desk||!desk.queue.length&&!desk.note)return '';
 return '<div class="ex-queue"><b>Next month · '+(desk.auto?'automatic draft':'reminders only')+'</b>'+
 desk.queue.map(({goal,pace},i)=>'<div>'+ipsRouteButton((i+1)+' · '+v.researchTreeRules.nodes[goal].name+' · '+overviewDollars(pace),'strategy','research',{goal,pace,node:deskResearchPath(v,goal,pace).keys[0]||goal})+
 '<button type="button" class="btn" data-ex-remove="'+i+'" aria-label="Remove '+esc(v.researchTreeRules.nodes[goal].name)+' from queue">Remove</button></div>').join('')+
 (desk.queue.length?'<button class="btn" type="button" id="exAuto">'+(desk.auto?'Pause recurring drafts':'Draft up to '+overviewDollars(desk.queue[0].pace)+' next month')+'</button><small> Up to the selected pace, one order per month. Review or remove before Ready. Pausing leaves this month unchanged. Saved on this device.</small>':'')+
 '<p role="status">'+esc(desk.note)+'</p></div>';
}
function executiveGoalActions(v,goal,pace){
 const desk=executiveDesk(v);
 let action='';
 if(goal){
  const q=executiveFunding(v,goal,pace);
  action='<div class="ex-fund"><span class="desk-label">This month · Goal </span><b>'+esc(v.researchTreeRules.nodes[goal].name)+'</b> · '+esc(v.researchTreeRules.nodes[goal].text)+'<div>'+
  (q.amount?'<button type="button" class="btn primary" id="exFund">Fund '+overviewDollars(q.amount)+' toward '+esc(q.name)+' this month</button>':esc(q.reason))+
  (desk&&q.node?'<button type="button" class="btn" id="exQueue">'+(desk.queue.some(x=>x.goal===goal)?'Update pace':'Queue for next month')+'</button>':'')+'</div><span id="exFundingNotice" role="status"></span></div>';
 }
 return action+executiveQueue(v);
}
function executiveBindGoal(v,inspector,token,goal,pace){
 const desk=executiveDesk(v);
 const bind=(el,fn)=>{
  if(!el)return;
  el.disabled=!ipsCurrent(token);
  el.onclick=()=>{
   if(!ipsCurrent(token))return;
   try{
    fn();
    if(desk)executiveStore(desk);
    renderReady(currentView());
    $('#deskTarget')?.focus?.({preventScroll:true});
   }catch(e){const notice=$('#exFundingNotice')||$('#ipsNotice');if(notice)notice.textContent=e.message;}
  };
 };
 bind(inspector.querySelector?.('#exFund'),()=>{
  const now=currentView(),node=executiveFunding(now,goal,pace).node;
  if(ipsScope(now).forms['tree-'+node]?.dirty)throw Error('Finish or discard the current funding edit first.');
  executiveFund(now,goal,pace);delete ipsScope(now).forms['tree-'+node];
 });
 if(!desk)return;
 bind(inspector.querySelector?.('#exQueue'),()=>{
  const existing=desk.queue.find(x=>x.goal===goal);
  if(existing)existing.pace=pace;
  else if(desk.queue.length>=5)throw Error('Remove one of the five goals first.');
  else desk.queue.push({goal,pace});
  desk.note='Queue saved. This month’s orders are unchanged.';
 });
 bind(inspector.querySelector?.('#exAuto'),()=>{desk.auto=!desk.auto;desk.note='';});
 for(const el of inspector.querySelectorAll?.('[data-ex-remove]')||[])bind(el,()=>{desk.queue.splice(Number(el.dataset.exRemove),1);if(!desk.queue.length)desk.auto=false;desk.note='';});
}
function executiveReminder(v){
 const desk=executiveDesk(v),item=desk?.queue[0];
 if(!desk)return '';
 if(!item)return desk.note?'<p>'+esc(desk.note)+'</p>':'';
 const {goal,pace}=item,node=deskResearchPath(v,goal,pace).keys[0]||goal;
 return (desk.note.startsWith('Skipped')?'<p>'+esc(desk.note)+'</p>':'')+deskCommand((draft.nodeFunding[node]?'In plan · '+overviewDollars(draft.nodeFunding[node]):'Research reminder')+' · '+v.researchTreeRules.nodes[goal].name,'strategy','research',{node,goal,pace});
}

function executiveSalary(v,role,profile,renew=false){
 const current=v.me.departmentOffice.leaders[role],c=v.me.contracts?.[role];
 const raises=current?.profile===profile&&c?c.raises+Number(renew&&c.loyalty<=40&&c.raises<3):0;
 return Math.round(E.DEPARTMENT_LEADERS[profile].salary*(10+raises)/10);
}
function executiveLeader(v,role){
 const p=v.me,leader=p.departmentOffice.leaders[role],c=p.contracts?.[role],desk=executiveDesk(v);
 const prior=p.departmentOffice.history.filter(x=>x.role===role).at(-1);
 let html='';
 if(leader){
  const profile=E.DEPARTMENT_LEADERS[leader.profile],gain=Math.min(8,profile.gains[role]+Math.floor(leader.experience/40));
  html='<div class="ex-contract"><b>'+esc(executiveInternal(role,leader.profile).name)+' · '+overviewDollars(executiveSalary(v,role,leader.profile))+'/month</b>'+
   '<p>'+leader.classes+' classes · '+leader.experience+' teaching XP · +'+gain+' training limit'+(gain<8?' · '+(40-leader.experience%40)+' XP to next level':' · Maximum level')+'</p>'+
   (c?'<progress max="100" value="'+c.loyalty+'" aria-label="Loyalty"></progress> Loyalty '+c.loyalty+'/100 · '+c.raises+' of 3 raises'+
   (c.raises===3?'<p>Long-term contract secured.</p>':c.loyalty<=40?'<p class="warn"><b>Rival offer</b> · Match at '+overviewDollars(executiveSalary(v,role,leader.profile,true))+'/month by selecting the current leader above and adding the order. Otherwise they leave after this month. A replacement costs appointment and severance.</p>':
   '<p>At 40 or below a rival makes an offer. A paid class adds 6 loyalty, idle months cost 5 and unpaid wages cost 22.</p>'):'')+
   ipsRouteButton('Schedule training','people','training',{role})+ipsRouteButton('Delegation limits','people','leadership',{role:'limits'})+'</div>';
 }else if(prior?.event==='departed')html='<p class="notice">'+esc(executiveInternal(role,prior.profile).name)+' left for a rival after month '+prior.cycle+'.</p>';
 if(desk&&p.contracts){
  html+='<div class="ex-line ex-succession"><label>Preferred successor <select id="exSuccessor"><option value="">Choose when vacant</option>'+
   Object.keys(E.DEPARTMENT_LEADERS).map(k=>'<option value="'+k+'" '+(desk.successors[role]===k?'selected':'')+'>'+esc(executiveInternal(role,k).name)+' · '+overviewDollars(E.DEPARTMENT_LEADERS[k].appointment)+' upfront</option>').join('')+
   '</select></label><small>Preference saved on this device. Choose a portrait above to plan an appointment.</small></div>';
 }
 return html;
}
function executiveAlerts(v){
 const desk=executiveDesk(v);
 if(!desk||!v.me.contracts)return '';
 return Object.entries(v.me.contracts).map(([role,c])=>{
  const k=desk.successors[role],active=v.me.departmentOffice.leaders[role];
  if(draft.leaderOrders[role])return '';
  const label=c&&c.loyalty<=40&&c.raises<3?'Rival offer · '+executiveInternal(role,active.profile).name:
   !active&&k?'Consider '+executiveInternal(role,k).name+' for '+v.roles[role].name:'';
  return label?deskCommand(label,'people','leadership',{role}):'';
 }).join('');
}

// Isometric landmarks are drawn in the same coordinate system as the roads.
function executiveDistrict(v,key,t){
 const [x,y]=mapPosition(key,t),d=deskDistrict(v,key);
 const colors={downtown:'#25618b',northside:'#486c58',industrial:'#975336',suburbs:'#538454',county_seat:'#946625',university:'#78538c'};
 const ink=colors[key]||'#236863';
 function tower(dx,dy,h,w,color){
  const a=w/2;
  return '<g transform="translate('+dx+' '+dy+')"><path fill="#16394633" d="M-'+w+' 0l'+w+' '+a+' 36 -16 -22 -9Z"/>'+
  '<path fill="'+color+'" d="M-'+w+' 0v-'+h+'l'+w+' -'+a+' '+w+' '+a+'v'+h+'l-'+w+' '+a+'Z"/>'+
  '<path fill="#fff" opacity=".3" d="M-'+w+' 0v-'+h+'l'+w+' '+a+'v'+h+'Z"/>'+
  '<path fill="#fff0d3" d="M-'+w+' -'+h+'l'+w+' -'+a+' '+w+' '+a+' -'+w+' '+a+'Z"/>'+
  Array.from({length:Math.floor((h-5)/10)},(_,i)=>'<path d="M-'+(w-4)+' -'+(9+i*10)+'l'+(w-8)+' '+(a-4)+'m8 0l'+(w-8)+' -'+(a-4)+'" stroke="#ffe4a4" stroke-dasharray="5 3" stroke-width="4"/>').join('')+'</g>';
 }
 const landmark=key==='industrial'?'<path d="M-39 -23v-33m18 26v-40" stroke="#82452a" stroke-width="12"/>':
 key==='university'||key==='county_seat'?'<path d="M-40 -29L0 -67 40 -29Z" fill="'+ink+'"/><path d="M-26 -25v20m17 -20v20m18 -20v20m17 -20v20" stroke="#fff4d6" stroke-width="9"/>':'';
 const growth=d.floors;
 const crane=d.building||v.me.projects.some(p=>p.target===key&&v.projects[p.key]?.kind==='branch')?'<g stroke="#9a5710" stroke-width="6" fill="none"><path d="M64 0v-83m-56 17h79L64 -82 8 -66"/><path class="ex-hook" d="M21 -66v24h6"/></g>':'';
 return '<g transform="translate('+x*10+' '+(y*6.5-25)+')" opacity="'+(t.unlocked?1:.5)+'"><path d="M-92 0L0 -41 92 0 0 43Z" fill="#799c87" stroke="#fbefcf" stroke-width="5"/>'+
  tower(-41,-4,key==='downtown'?70:32,18,ink)+tower(35,-6,d.count?34+growth*9:24,22,d.count?'#b37114':ink)+tower(0,1,landmark?26:key==='downtown'?85:34,28,ink)+landmark+
  [-67,65,-45].map((dx,i)=>'<g transform="translate('+dx+' '+(i*4)+')"><path d="M0 0v-18" stroke="#654537" stroke-width="4"/><circle r="11" cy="-19" fill="#1a684f"/><circle r="7" cy="-23" cx="-3" fill="#71ad73"/></g>').join('')+crane+'</g>';
}
function executiveOfficeFinance(v,o){
 const m=interfaceMarketsMetric(v,o),d=deskDistrict(v,o.market),r=v.me.facilityLifecycle?.records[o.id];
 const upkeep=m?lifecycleMoney(m.expense)+'/month':'Unavailable';
 return {html:'<h3>Office economics</h3>'+interfaceMarketsFacts([
  ['Operating upkeep',upkeep],['Deposit capacity',m?money(m.depositCapacity):'—'],['Loan capacity',m?money(m.loanCapacity):'—'],
  ['Age',r?r.ageMonths+' months':'—'],['Condition',r?(r.conditionBp/100).toFixed(1)+'%':'—'],['Market contribution',Number.isFinite(d.contribution)?overviewDollars(d.contribution):'Awaiting results']])+
  '<p>Capacity and upkeep are for this office. Contribution covers all '+d.count+' offices in '+esc(v.territories[o.market].name)+' before shared costs. Customers and income are recorded by market.</p>'+
  interfaceMarketsLink('Compare office costs','compare',{market:o.market})+interfaceMarketsLink('Review maintenance','maintenance',{market:o.market,office:o.id}),actions:{}};
}

// Capture only the current bank's reviewed changes. The ledger and settled
// balances remain authoritative. Never infer an outcome from a submitted plan.
const exMonthly=new WeakMap();
function executiveMonth(v){
 const identity=game||presentationCampaignIdentity(v);
 if(!exMonthly.has(identity))exMonthly.set(identity,new Map());
 const owners=exMonthly.get(identity);
 if(!owners.has(v.me.id))owners.set(v.me.id,{});
 return owners.get(v.me.id);
}
function executiveRecord(v){
 if(!expandedInterfaceEnabled(v))return;
 const state=executiveMonth(v);
 state.orders=interfacePlanRows(v).filter(r=>r.path[0]!=='decision').map(r=>{
  const [k,id]=r.path;
  return {path:r.path,title:interfaceChangeTitle(v,r),description:executiveOrder(v,r),initiative:r.initiative,
   requested:draft[k]?.[id],funded:k==='nodeFunding'?v.me.researchTree?.nodes[id]?.funded:undefined,
   pricing:k==='productProgramPolicy'?draft.productProgramPolicy?.pricingBp?.[r.path[2]]:undefined};
 });
 state.submitted=v.cycle;
}
function executiveTrack(v){
 if(!expandedInterfaceEnabled(v))return;
 const s=executiveMonth(v),cycle=v.gameOver?v.cycle:v.cycle-1;
 if(s.opening?.cycle===cycle&&s.close!==cycle){
  s.close=cycle;s.previous=s.opening;
  s.rows=s.submitted===cycle?s.orders:[];
  s.shifts=Object.entries(v.territories).flatMap(([k,t])=>{
   const from=s.previous.market[k];return Number.isFinite(from)?[{k,name:t.name,value:Math.round((t.shares[0]-from)*10)/10}]:[];
  }).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
 }
 if(!v.gameOver&&s.opening?.cycle!==v.cycle)s.opening={cycle:v.cycle,awards:[...(v.me.achievements||[])],market:Object.fromEntries(Object.entries(v.territories).map(([k,t])=>[k,t.shares[0]])),
  score:v.me.score,rivalScore:v.rival?.score,cash:v.me.stats.cash,deposits:v.me.stats.deposits,loans:v.me.stats.loans,ratio:v.me.capitalRatio,tier:v.me.capitalTier,event:v.event};
}
function executiveShift(v,key){
 const s=executiveMonth(v),row=s.shifts?.find(r=>r.k===key);
 return row?(row.value>0?'+':'')+row.value.toFixed(1)+' pp last month':'';
}
function executiveOutcomes(v,cycle){
 if(!expandedInterfaceEnabled(v))return '';
 const s=executiveMonth(v),p=v.me;
 if(s.close!==cycle)return '';
 const projects=initiativeFeedback(v),results=[];
 for(const r of s.rows){
  const [k,id,product]=r.path;
  let label='Submitted',text=r.description;
  if(k==='nodeFunding'&&Number.isFinite(r.funded)){
   const node=p.researchTree.nodes[id],amount=node.funded-r.funded;
   label=amount?'Applied':'Cancelled';
   text=overviewDollars(amount)+' funded'+(node.completed===cycle?' · Learned, active next month':'');
  }else if(k==='productProgramPolicy'&&id==='pricingBp'){
   const actual=p.productPrograms.review?.billed?.rows?.[product]?.directCost;
   if(p.productPrograms.pricingBp[product]===r.pricing)label='Applied';
   if(Number.isFinite(actual))text+=' · Actual direct cost '+overviewDollars(actual)+' total. Deposit growth reflects all market activity.';
  }else if(r.initiative){
   const result=projects.find(x=>x.key===id);
   if(result?.status==='started'){label='Applied';text='Project started';}
   if(result?.status==='not-started'){label='Cancelled';text='Project did not start';}
  }else if(k==='leaderOrders'){
   const settled=p.departmentOffice.report?.rows.find(x=>x.role===id);
   if(settled){label=(settled.profile||'none')===r.requested?'Applied':'Deferred';text=overviewDollars(settled.expense)+' in leadership costs';}
  }else if((k==='focus'&&p.focus===v.lastPlans?.[p.id]?.focus)||(k==='allocation'&&p.allocation[id]===r.requested))label='Applied';
  results.push('<li><b>'+esc(label)+'</b><span><strong>'+esc(r.title)+'</strong> · '+esc(text)+'</span></li>');
 }
 for(const item of p.departmentOffice?.history||[])if(item.cycle===cycle&&item.event==='departed')results.push('<li><b>Departed</b>'+esc(executiveInternal(item.role,item.profile).name)+' accepted a rival offer.</li>');
 const map=s.shifts.map(({k,name,value})=>'<span class="'+(value>0?'gain':value<0?'loss':'flat')+'">'+esc(name)+'<b>'+(value>0?'+':'')+value.toFixed(1)+' pp</b></span>').join('');
 return '<section class="ex-result">'+(results.length?'<h3>Plan outcomes</h3><ul>'+results.join('')+'</ul>':'')+
 (map?'<h3>Influence change · percentage points</h3><div class="ex-shifts">'+map+'</div>':'')+'</section>';
}
function executiveInspect(v){
 const button=$('#exInspect');if(!button)return;
 button.hidden=true;
 if(v.gameOver||!expandedInterfaceEnabled(v))return;
 const s=executiveMonth(v);
 const change=s.close===v.cycle-1?s.shifts.find(x=>x.value<0)||s.shifts[0]:null;
 if(change){
  button.hidden=false;button.textContent='Inspect '+change.name;
  button.onclick=()=>{
   $('#resolutionContinue').click();
   openInterfaceWorkspace('markets','overview',{market:change.k});
  };
 }
 executiveCelebrate(v);
 for(const action of $('#resolutionSummary')?.querySelectorAll?.('[data-bw-report]')||[]){
  action.onclick=()=>{
   $('#resolutionContinue').click();
   openInterfaceWorkspace('reports',action.dataset.bwReport);
  };
 }
}

function executiveCompareSites(v,market,catalog){
 const options=[['branch','Open a branch'],['branchService','Improve service'],['branchAutomation','Automate']];
 const available=options.filter(([key])=>catalog[key]);
 if(available.length<2)return '';
 return '<section class="ex-options" aria-label="Expansion options">'+available.map(([key,label])=>{
  const terms=E.projectStartTerms(v,v.me,key,market),q=E.regionalProjectPreview(v.me,key,market);
  const price=overviewDollars(terms.cost)+' upfront';
  const note=price+(Number.isFinite(q?.expense)?' · '+executiveDifference(q.expense)+'/month':'')+' · '+(terms.cycles??catalog[key].cycles)+' work';
  return key==='branch'?'<div class="im-row"><b>'+esc(label)+'</b><small>'+esc(note)+'</small></div>':interfaceMarketsLink(label,'improve',{market,project:key},note);
 }).join('')+'</section>';
}
function executiveResourceOptions(v,role,rows,cost){
 const open=rows.filter(r=>r.gap>.000001);
 if(!open.length)return '';
 const short=open[0],vendor=E.DepartmentFunctions.FUNCTIONS[short.id].vendorRate;
 return '<div class="ex-options">'+
  ipsRouteButton('Use existing time · no hiring cost','people','coverage',{functionId:'suggest'})+
  ipsRouteButton('Vendor · '+overviewDollars(vendor)+' per 0.25 month','people','coverage',{functionId:short.id})+
  (E.planHires(draft)<E.hireLimit(v.me)?ipsRouteButton('Generalist · '+overviewDollars(cost)+' upfront · next month','people','recruitment',{role:'generalist'}):'<small>Hiring limit reached</small>')+
  '</div><small>Options for '+esc(short.name)+'. Vendor supply, payroll and staff availability apply.</small>';
}

// Optional lessons follow the live draft, so reversing a choice also resets its step.
// The visit flags belong to the same owner and month as the interface forms.
function executiveLesson(v,route){
 if(v.gameOver||v.mode!=='ai'||v.cycle>3)return '';
 const visited=interfaceState.visited??=new Set();
 visited.add(route.workspace);
 if(!deskPreferences.advice||interfaceState.lessonHidden)return '';
 const decision=[!!draft.decision,'Choose a response','Compare the cash and risk on both cards. Add one response to your plan.','month','decision'];
 const review=[false,'Review month','Check the plan, then choose Ready to settle the month. You can still remove changes.','review','plan'];
 const lessons=[
  [decision,[visited.has('banking'),'Try pricing','Test a deposit rate. Read the monthly cost, then add the change or discard the edit.','banking','deposits'],review],
  [[visited.has('reports'),'Read earnings','Check last month’s income and costs. Principal repayments add cash without increasing profit.','reports','statements'],
   [visited.has('people'),'Check staffing','Compare shared shortages and available time. You can review a suggestion without hiring.','people','departments'],decision,review],
  [[visited.has('markets'),'Compare markets','Look for a contested market. Compare office costs before you commit.','markets','overview'],
   [visited.has('strategy'),'Choose a research goal','Inspect an outcome and its prerequisites. You decide whether to spend this month.','strategy','research'],decision,review]
 ];
 const steps=lessons[v.cycle-1],i=steps.findIndex(step=>!step[0]),[,label,hint,workspace,view]=steps[i];
 if(route.workspace==='review'||(route.workspace==='month'&&route.view!=='summary'))return '';
 const home=route.workspace==='month';
 return '<section class="bw-guide'+(home?'':' compact')+'" aria-label="Optional guide"><b>Guide · Month '+v.cycle+'/3</b>'+
  (home?'<span>'+esc(hint)+'</span>':'')+deskCommand((home?'':'Next · ')+label,workspace,view,workspace==='banking'?{objectId:'essential'}:{})+
  '<button type="button" class="interface-text-button" data-lesson-hide>Hide for month</button></section>';
}
function executiveTrend(rows,label,format){
 const data=rows.filter(r=>Number.isFinite(r.value)&&Number.isInteger(r.cycle)).slice(-12);
 if(data.length<2)return '';
 const low=Math.min(...data.map(r=>r.value)),high=Math.max(...data.map(r=>r.value));
 const points=data.map(({value},i)=>(4+172*i/(data.length-1))+','+(high===low?18:32-28*(value-low)/(high-low))).join(' ');
 const description=data.map(r=>'Month '+r.cycle+' · '+format(r.value)).join(', ');
 return '<svg viewBox="0 0 180 36" class="bw-trend" role="img" aria-label="'+esc(label+' · '+description)+'"><title>'+esc(description)+'</title><polyline fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" points="'+points+'"/></svg>';
}
function executivePress(v){
 const report=v.me.operatingReport,prior=report?.cycle===v.cycle-1;
 return '<section class="bw-press"><div><b>Regional Business Journal</b><span>Month '+v.cycle+' &nbsp; / &nbsp; Benchmark '+Number(v.economy.rate).toFixed(2)+'%</span></div><h2>'+esc(v.economy.name)+'</h2><p>'+esc(v.economy.text)+'</p>'+
 (prior?'<p>Deposits '+executiveDifference(report.depositGrowth||0)+' · Loans '+executiveDifference(report.loanGrowth||0)+'</p>':'')+
 '<button type="button" class="btn" data-month-treasury>Open Treasury →</button></section>';
}

// Reserve office assignments before offering any additional time. Re-quote the
// complete draft on adoption, including office and sales constraints.
function executiveStaffProposal(v,c){
 const D=E.DepartmentFunctions,q=c.quote,mandate=E.defaultDepartmentFunctionsMandate(v.me);
 if(!q.eligible)throw Error(q.reason||'Check current staffing first.');
 if(draft.facilityLifecyclePolicy?.offices){
  mandate.floorQuarters=Object.fromEntries(D.ROLES.map(k=>[k,0]));
  for(const o of Object.values(draft.facilityLifecyclePolicy.offices)){
   for(const [role,n] of Object.entries(o.staffQuarters||{})){
    const pool=E.FacilityLifecycle.staffPoolRole(v.me,role);
    if(D.ROLES.includes(pool))mandate.floorQuarters[pool]+=n;
   }
  }
 }
 mandate.maxAdditionalQuarters=D.RULES.maxQuarters;
 mandate.maxVendorExpense=q.vendorExpense;
 mandate.priorities.sort((a,b)=>D.FUNCTIONS[a].roles.length-D.FUNCTIONS[b].roles.length);
 const proposed=D.propose(v.me,q.policy,q.context,mandate);
 if(!proposed.eligible)throw Error(proposed.reasons[0]);
 if(!proposed.changes.length)return null;
 const {candidate}=departmentFunctionCandidate(v,draft,proposed.policy);
 const budget=ipsQuoteBudget(v,candidate),after=executiveCoverage(v,candidate);
 if(!after||!after.quote.eligible||after.quote.vendorExpense!==q.vendorExpense)throw Error('Check staffing and vendor limits.');
 const block=monthlyPlanReview(v,candidate).blockers.find(x=>x.id!=='decision');
 if(block)throw Error(block.title);
 return {candidate,after,changes:proposed.changes,cost:budget.after.total-budget.before.total};
}
function executiveStaffPanel(v,c,preview){
 if(!c.gaps.length)return '<p class="bw-clear" role="status">All shared work covered in the current plan.</p>';
 let offer,reason='No spare compatible time. Review allocation or consider vendors.';
 try{offer=executiveStaffProposal(v,c);}catch(error){reason=error.message;}
 if(offer)preview.stamp=JSON.stringify(offer.candidate);
 const rows=c.gaps.map(r=>{
  const def=E.DepartmentFunctions.FUNCTIONS[r.id],left=offer?.after.rows.find(x=>x.id===r.id)?.gap??r.gap;
  const assignments=offer?.changes.filter(x=>x.id===r.id).map(x=>v.roles[x.role].name+' +'+employeeMonths(x.quarters)).join(', ');
  return '<div class="bw-job"><div><b>'+esc(r.name)+'</b><small>'+esc(def.roles.map(k=>v.roles[k].name).join(' or '))+'</small></div><div>'+
    employeeMonthsShort(r.gap)+' short'+(offer?' → '+(left>.000001?employeeMonthsShort(left)+' short':'Covered'):'')+'<small>'+esc(assignments||'Vendor option · '+overviewDollars(def.vendorRate)+' per 0.25 month')+'</small></div>'+
    ipsRouteButton('Adjust','people','coverage',{functionId:r.id})+'</div>';
 }).join('');
 const dirty=ipsScope(v).forms['bank-coverage']?.dirty||ipsScope(v).forms['coverage-proposal']?.dirty;
 const note=dirty?'Finish or discard your work coverage edits first.':offer?'After · '+offer.after.summary+' · '+executiveDifference(offer.cost)+' change in commitments':reason;
 return '<section class="bw-jobs"><div class="ex-line"><h2>Shared work · '+esc(c.summary)+'</h2>'+ipsRouteButton('Advanced allocation','people','coverage',{functionId:'suggest'})+'</div>'+
 '<p>One staff-month is one person working all month. The preview uses spare time, protects office assignments and buys no new vendor work.</p>'+
 rows+'<div class="ex-line"><strong id="bwStaffNote" role="status">'+esc(note)+'</strong>'+
 (offer&&!dirty?'<button class="btn primary" type="button" id="bwStaffApply">Apply recommended staffing</button>':'')+'</div></section>';
}
function executiveBindStaff(body,token,preview){
 const apply=body.querySelector?.('#bwStaffApply');
 if(!apply)return;
 apply.disabled=!ipsCurrent(token);
 apply.onclick=()=>{
  if(!ipsCurrent(token))return;
  const now=currentView();
  try{
   const next=executiveStaffProposal(now,executiveCoverage(now));
   if(!next||JSON.stringify(next.candidate)!==preview.stamp)throw Error('Plan changed. Reopen Departments for a fresh preview.');
   draft=next.candidate;
   renderReady(now);
   const status=$('#bwStaffNote')||$('.bw-clear');
   if(status)status.textContent='Staffing added to your plan. '+status.textContent;
   if(status){status.setAttribute('tabindex','-1');status.focus();}
  }catch(error){$('#bwStaffNote').textContent=error.message;}
 };
}

// Compare only observations captured for this owner at the start of this month.
// Cash and earnings have different books. Do not attribute all movement to an order.
function executiveStory(v,r){
 if(!expandedInterfaceEnabled(v))return '';
 const s=executiveMonth(v),prior=s.previous;
 const costs=[['Operating expenses',r.expense],['Funding costs',r.fundingCost],['Credit losses',r.chargeoff],['Invoice losses',r.corporateInvoiceLoss]]
  .filter(([,n])=>Number.isFinite(n)&&n>0).sort((a,b)=>b[1]-a[1]);
 const largest=costs[0];
 const revenue=[r.depositIncome,r.loanIncome,r.commercialIncome,r.otherIncome];
 const income=revenue.reduce((sum,n)=>sum+n,0);
 const total=costs.reduce((sum,[,n])=>sum+n,0);
 const adjustment=r.profit-income+total;
 const breakdown=revenue.every(Number.isFinite)&&Number.isFinite(total)?'Income '+overviewDollars(income)+' · Costs and losses '+overviewDollars(total)+(adjustment?' · '+(Math.abs(adjustment)<=2?'Rounding ':'Net adjustments ')+executiveDifference(adjustment):'')+'. ':'';
 let text=largest?'<p>'+breakdown+'Largest cost category · '+largest[0]+' '+overviewDollars(largest[1])+'</p>':'';
 if(prior?.cycle!==r.cycle||s.close!==r.cycle)return text;
 const cash=v.me.stats.cash-prior.cash,deposits=v.me.stats.deposits-prior.deposits;
 if(Number.isFinite(cash))text+='<p><b>Cash '+executiveDifference(cash)+'.</b> '+(deposits?'Deposits '+executiveDifference(deposits)+'. ':'')+'Customer deposits and principal repayments move cash without generating profit.</p>';
 const moves=s.shifts.filter(x=>x.value!==0);
 const best=moves.find(x=>x.value>0),worst=moves.find(x=>x.value<0);
 const highlights=[best,worst].filter(Boolean).map(x=>esc(x.name)+' '+(x.value>0?'+':'')+x.value+' pp');
 if(highlights.length)text+='<p>Market influence · '+highlights.join(' &nbsp; / &nbsp; ')+'</p>';
 return text;
}
function executiveNewAwards(v){
 const s=executiveMonth(v);
 if(!s.previous?.awards||s.close!==(v.gameOver?v.cycle:v.cycle-1))return [];
 return (v.me.achievements||[]).filter(id=>!s.previous.awards.includes(id)&&E.MILESTONES?.[id]);
}
let executiveAudio;
function executiveEnableSound(){
 if(executiveAudio?.state==='running'||!deskPreferences.sound||typeof AudioContext==='undefined')return;
 try{executiveAudio??=new AudioContext();executiveAudio.resume().catch(()=>{});}catch{}
}
function executiveCelebrate(v){
 const state=executiveMonth(v);
 if(!executiveNewAwards(v).length||state.celebrated===state.close)return;
 state.celebrated=state.close;
 if(!deskPreferences.sound||executiveAudio?.state!=='running')return;
 try{
  const audio=executiveAudio;
  [523,659,784].forEach((frequency,i)=>{
   const t=audio.currentTime+i*.105,tone=audio.createOscillator(),gain=audio.createGain();
   tone.frequency.value=frequency;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.045,t+.025);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.38);
   tone.connect(gain);gain.connect(audio.destination);tone.start(t);tone.stop(t+.4);
  });
 }catch{}
}
function executiveConstruction(v,key){
 const jobs=(v.me.projects||[]).filter(x=>x.target===key&&x.total>0);
 for(const office of v.me.facilityNetwork?.offices||[]){
  if(office.market!==key||office.closedCycle!==null)continue;
  const renovation=v.me.facilityLifecycle?.records?.[office.id]?.renovation;
  if(renovation)jobs.push({label:'Renovation · '+facilityUiModel(office.model),progress:renovation.work,total:E.FacilityLifecycle.RULES.renovationWork});
  if(office.conversion)jobs.push({label:'Conversion to '+facilityUiModel(office.conversion.model),progress:office.conversion.work,total:E.FacilityNetwork.RULES.work});
 }
 return jobs.map(x=>'<div class="bw-build"><b>'+esc(x.label||v.projects?.[x.key]?.name||'Office project')+'</b><progress aria-label="Project progress" max="'+Number(x.total)+'" value="'+Number(x.progress)+'"></progress><span>'+Number(x.progress)+' / '+Number(x.total)+' work</span></div>').join('');
}
