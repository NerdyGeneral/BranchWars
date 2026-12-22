// Self-contained vector portraits also work in the downloaded file offline.
function executivePortrait(i){
 const skin=['#bf774e','#834a35','#e7a67a','#f2bd96','#bd8056','#cf9166','#754435'][i%7],
 hair=['#292132','#241f25','#863e2d','#27222a','#5a4032','#643a27','#313442','#d39b4b'][i%8],
 suit=['#193d48','#273657','#70354c','#304451','#344e46'][i%5],
 paper=['#edd5a9','#b4dbd2','#efbca7','#c6d1eb','#f1d29a'][i%5],
 style=[0,1,2,3,4,5,6,0,1,5,4,3,6,2,1,0,4,6,2,1,3][i]??i%7;
 const hairdo=[
 'M25 50Q9 21 37 16Q51 5 69 21Q83 31 74 52L66 40 63 28Q52 42 31 39Z',
 'M26 46Q16 17 39 16Q44 8 55 14Q74 10 77 33L72 48 68 32Q49 27 32 32Z',
 'M23 52Q13 13 48 12Q78 9 77 52L68 40Q63 29 46 25Q46 33 30 40Z',
 'M26 49Q15 13 50 14Q86 14 73 49L68 34Q55 33 48 24Q42 34 31 36Z',
 'M25 50Q19 38 24 24L19 17Q35 20 52 12Q79 8 75 49L69 32Q62 24 56 29Q35 35 29 32Z',
 'M22 52Q10 45 18 34Q12 21 29 18Q29 6 44 10Q56 1 65 13Q82 10 80 27Q92 35 78 50L69 42Q64 24 49 29Q33 25 29 45Z',
 'M25 53Q21 20 38 18Q68 7 76 35L73 48 68 35Q50 21 30 35Z'
 ][style];
 return `<svg class="ex-face" aria-hidden="true" viewBox="0 0 100 104">
 <rect width="100" height="104" fill="${paper}"/><circle cx="42" cy="69" r="45" fill="#fff" opacity=".28"/>
 ${[0,2,5].includes(style)?`<path d="M24 32Q21 49 14 77Q40 87 85 76L75 32Z" fill="${hair}"/>`:style===3?`<circle cx="51" cy="16" r="14" fill="${hair}"/>`:''}
 <path fill="${suit}" d="M4 106Q6 85 25 82L50 74 79 83Q94 87 98 106Z"/>
 <path fill="#faf9f0" d="M33 79L50 104 68 79 50 70Z"/>
 <path fill="${skin}" d="M40 59H60V79L50 88 40 79Z"/><path fill="#542029" opacity=".32" d="M40 62H60V72L40 79Z"/>
 <g fill="${skin}"><ellipse cx="27" cy="50" rx="5" ry="8"/><ellipse cx="73" cy="50" rx="5" ry="8"/>
 <path d="M27 40Q27 17 50 18Q73 18 73 40L70 58Q64 72 50 74Q36 72 30 58Z"/></g>
 <path fill="#622833" opacity=".15" d="M55 20Q72 25 73 41L70 58Q65 71 50 74Q63 64 64 50L63 28Z"/>
 <path fill="${hair}" d="${hairdo}"/>
 <g fill="none" stroke-linecap="round"><path stroke="${hair}" stroke-width="2.4" d="M34 42q5 -3 10 -1M56 41q5 -2 10 1"/>
 <path stroke="#482227" opacity=".45" d="M50 48l-2 7 4 1"/><path stroke="#6c2d31" stroke-width="1.8" d="M43 61q7 ${i%3+3} 14 0"/></g>
 <g fill="#291e22"><circle cx="40" cy="48" r="2"/><circle cx="60" cy="48" r="2"/></g>
 ${i%3===0||i%7===1?'<g fill="none" stroke="#26323b" stroke-width="1.8"><rect x="31" y="43" width="16" height="11" rx="5"/><rect x="53" y="43" width="16" height="11" rx="5"/><path d="M47 47h6"/></g>':''}
 ${style===4||style===6?`<path d="M28 49Q39 70 50 65Q64 66 72 49Q70 73 50 75Q31 72 28 49" fill="${hair}"/>`:''}
 <path fill="#fff" opacity=".18" d="M32 78L20 88 30 90 25 94 40 104H49ZM68 78L80 88 70 90 75 94 60 104H51Z"/>
 ${[1,4,6].includes(style)?'<path fill="#a85638" d="M44 86H56L52 92 55 104H45L48 92Z"/>':'<circle cx="71" cy="91" r="3" fill="#edc073"/>'}</svg>`;
}
const EX_INTERNAL=['Alex Green','Ida Moore','Luca Hart','Vic Tan','Alicia Watts','Miles Cruz','June Liu','Adam Sato','Nia Porter','Louis Gray','Zara Wells','Lou West'];
function executiveInternal(role,key){
 const n=Object.keys(E.SPECIALIST_ROLES).indexOf(role)*3+Object.keys(E.DEPARTMENT_LEADERS).indexOf(key);
 return {name:EX_INTERNAL[n],portrait:n+21};
}

// Preferences are local presentation only. Never persist a campaign, role or plan here.
const deskPreferences={advice:true,static:false,dense:false,sound:false};
function deskApplyPreferences(){
 document.body?.classList?.toggle('desk-compact',deskPreferences.dense);
 document.body?.classList?.toggle('desk-static',deskPreferences.static);
}
function deskSetMode(mode){
 if($('#exCount')?.onmode)$('#exCount').onmode(mode);
 const extra=$('#extraModes'),more=$('#moreLinks'),advanced=['lan','gh','p2p'].includes(mode);
 if(!extra||!more)return;
 extra.hidden=!advanced;
 more.setAttribute?.('aria-expanded',String(advanced));
 $('#startScreen')?.classList.toggle('desk-online',mode==='online');
}
function initializeDesktop(){
 const settings=$('#deskSettings'),open=$('#deskPreferences'),more=$('#moreLinks');
 if(!settings||!open||!more)return;
 document.addEventListener?.('click',executiveEnableSound);
 const toggle=on=>{
  settings.hidden=!on;open.setAttribute('aria-expanded',String(on));
  (on?$('#deskAdvice'):open)?.focus?.();
 };
 open.onclick=()=>toggle(settings.hidden);
 $('#deskClose').onclick=()=>toggle(false);
 settings.onkeydown=e=>{if(e.key==='Escape')toggle(false);};
 for(const key of Object.keys(deskPreferences)){
  const field=$('#desk'+key[0].toUpperCase()+key.slice(1));
  try{const value=localStorage.getItem('branchWars.display.'+key);if(value==='true'||value==='false')deskPreferences[key]=value==='true';}catch{}
  if(!field)continue;
  field.checked=deskPreferences[key];
  field.onchange=()=>{
   deskPreferences[key]=field.checked;deskApplyPreferences();
   try{localStorage.setItem('branchWars.display.'+key,String(field.checked));}catch{}
  };
 }
 deskApplyPreferences();
 more.onclick=()=>{
  const extra=$('#extraModes');extra.hidden=!extra.hidden;
  more.setAttribute('aria-expanded',String(!extra.hidden));
  if(!extra.hidden)extra.querySelector?.('button')?.focus?.();
 };
}
// The start page shows the scale of the whole saved district, never a player's orders.
function deskSkyline(saved){
 const box=$('#districtSky');if(!box)return;
 const count=Array.isArray(saved?.players)?saved.players.reduce((sum,p)=>sum+(Array.isArray(p?.facilityNetwork?.offices)?p.facilityNetwork.offices.filter(x=>x&&x.closedCycle===null).length:0),0):0;
 const blocks=[34,48,29,73,45,58,35,83,42,60,36,52,77,46,55,35,71,49,30,45,28];
 const towers=blocks.map((h,i)=>{
  const x=26*i,y=112-h-(i<Math.min(21,count)?16:0);
  return '<g transform="translate('+x+' '+y+')"><path fill="'+(i%2?'#23606e':'#326d78')+'" d="M0 0l15 -6 10 6v108H0Z"/><path fill="#193b4b" d="M15 -6l10 6v110H15Z"/><rect x="2" y="4" width="12" height="104" fill="url(#deskLights)"/></g>';
 }).join('');
 box.innerHTML='<svg viewBox="0 0 548 112" preserveAspectRatio="xMidYMax meet"><defs><pattern id="deskLights" width="6" height="9" patternUnits="userSpaceOnUse"><rect width="3" height="4" fill="#ffdc91"/></pattern></defs><circle cx="365" cy="73" r="60" fill="#ffce86"/>'+towers+'<path fill="#0e2937" d="M0 97h70v-10h41v16h84v-9h60v8h126v-9h46v-8h24v14h97v15H0Z"/></svg>';
}
function deskDecision(v,key,labels){
 try{
  const q=E.decisionQuote(v.me,v.event,key);
  return '<b class="desk-cost">'+(q.cashChange===0?'No cash change':executiveDifference(q.cashChange)+' cash')+'</b><span>'+esc(Object.entries(labels).filter(([k])=>q.changes[k]).map(([k,l])=>l+' '+(q.changes[k]>0?'+':'')+q.changes[k]).join(' · ')||'No immediate staff or reputation effects')+'</span>';
 }catch{return '<span>Choose to inspect funding requirements</span>';}
}
function deskLead(v){
 const gap=Number((v.me.score-v.rival.score).toFixed(1));
 return !Number.isFinite(gap)?'Standings pending':!gap?'Banks tied':(gap>0?'You lead':'Rival leads')+' by '+Math.abs(gap)+' points';
}
function deskMilestones(v){
 const earned=Array.isArray(v.me.achievements)?v.me.achievements:[];
 return earned.map(id=>id==='firstMarket'?'Market Leader · First market secured':E.MILESTONES?.[id]?.name).filter(Boolean).map(name=>'<span class="desk-medal">'+esc(name)+'</span>').join('');
}
// Restrict comparisons to adjacent, settled reports owned by this player.
function deskProfitChange(v,report){
 const history=v.me.incomeHistory?.records;
 if(!report||!Array.isArray(history))return '';
 const previous=history.find(x=>x.cycle===report.cycle-1);
 if(!previous||!Number.isFinite(previous.profit))return '';
 const delta=Math.round(report.profit-previous.profit);
 const changes=[['loanIncome','Loan income'],['commercialIncome','Commercial income'],['depositIncome','Deposit income'],['otherIncome','Other income'],['fundingCost','Funding cost',-1],['expense','Operating expenses',-1],['chargeoff','Credit losses',-1],['eventAdjustment','Event adjustments'],['corporateInvoiceLoss','Invoice losses',-1]]
  .map(([key,label,sign=1])=>[label,Math.round((report[key]-previous[key])*sign)])
  .filter(([,n])=>Number.isFinite(n)&&n).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 const main=changes.slice(0,2).map(([label,n])=>label+' '+(n>0?'added ':'reduced profit by ')+overviewDollars(Math.abs(n)));
 return 'Operating profit '+(delta?(delta>0?'rose ':'fell ')+overviewDollars(Math.abs(delta)):'was unchanged')+' from month '+previous.cycle+'.'+(main.length?' '+main.join('. ')+'.':'');
}
function deskResults(v,cycle){
 const r=v.me.operatingReport;
 if(r?.cycle!==cycle||!Number.isFinite(r.profit))return '';
 const upkeep=r.facilityMaintenance||0,change=deskProfitChange(v,r);
 const expanded=typeof expandedInterfaceEnabled==='function'&&expandedInterfaceEnabled(v);
 const awards=expanded?executiveNewAwards(v):[];
 const headline=deskLead(v)+' · '+(r.profit<0?'Operating loss ':'Operating profit ')+overviewDollars(Math.abs(r.profit));
 const medals=awards.length?awards.map(k=>'<span class="desk-medal bw-award">Newly earned · '+esc(E.MILESTONES[k].name)+(k==='firstMarket'?' · First market secured':'')+'</span>').join(''):deskMilestones(v);
 const actions=expanded&&!v.gameOver?'<div class="bw-report-actions"><button type="button" class="btn" data-bw-report="statements">Review income &amp; costs</button><button type="button" class="btn" data-bw-report="position">Check cash &amp; capital</button></div>':'';
 const depositDesk=expanded?'Banking → Deposits':v.me.productPrograms?'Products → Policies':'Operations → Monthly plan';
 const reviewDeposits=v.gameOver?'':' <button type="button" class="btn" data-review-deposits>Review deposit pricing in '+depositDesk+'</button>';
 return '<div class="desk-results"><b class="bw-headline">'+(expanded?headline:deskLead(v))+'</b> '+medals+(expanded?executiveStory(v,r):'')+actions+(change?'<p><strong>'+esc(change)+'</strong></p>':'')+
  '<p>'+(upkeep?'Operations before office maintenance '+overviewDollars(r.profit+upkeep)+' · maintenance '+overviewDollars(-upkeep)+' · ':'')+'Operating '+(r.profit<0?'loss ':'profit ')+overviewDollars(Math.abs(r.profit))+'.</p>'+
  (r.principalRepaid>0?'<p>Borrowers returned '+overviewDollars(r.principalRepaid)+' of principal to cash. This repays loans without increasing profit.</p>':'')+
  (r.depositRunoff>0?'<p>Deposit runoff was '+overviewDollars(r.depositRunoff)+'.'+reviewDeposits+'</p>':'')+'</div>';
}
function deskCommand(label,workspace,view,context={}){
 return '<button class="btn" type="button" data-desk-go="'+esc(JSON.stringify({workspace,view,context}))+'">'+esc(label)+'</button>';
}
function deskIssueTitle(item){return item.id==='decision'?'Executive decision required':item.title;}
function deskBrief(v,review){
 const r=v.rival,profile=r.doctrineProfile||{},strategy=r.doctrine?.key||Object.keys(profile).sort((a,b)=>profile[b]-profile[a])[0];
 const styles={community:'Community banking',commercial:'Commercial growth',digital:'Digital banking',efficiency:'Operating efficiency',people:'Staff development'};
 const diff=r.stats?.deposits-v.me.stats.deposits;
 const director=['Mae Park','Eli Ross','Tara Cole','Marc Chen','Jo Lewis'][Object.keys(styles).indexOf(strategy)];
 const rivalLabel=v.mode==='ai'&&director?director+' · '+r.name:r.name;
 const rival=Number.isFinite(diff)&&diff!==0?(diff>0?'Rival ahead by ':'You lead by ')+money(Math.abs(diff))+' in deposits.':'Deposits are level.';
 const regular=v.me.operatingReport;
 const report=regular?.cycle===v.cycle-1?regular:null;
 const focus=v.territories[draft.focus];
 const mission=report?.profit<0?['Inspect operating costs','reports','statements']:report?.depositRunoff>0?['Review deposit pricing','banking','deposits']:['Compare office sites','markets','overview'];
 const intro=v.cycle===1?'Choose a response, explore a market and review your plan. Only required choices block Ready.':report?.profit<0?'Inspect your operating loss before expanding.':report?.depositRunoff>0?'Review why deposits left before changing your rates.':'Check the network for markets where your rival has an advantage.';
 return '<div class="desk-brief"><div><span class="desk-label">Market focus</span><h2>'+esc(focus?.name||'Select a market')+'</h2><p>Compare local influence, customer demand and the cost of an office.</p>'+deskCommand('Explore markets','markets','overview',{market:draft.focus})+'</div>'+
 '<div class="desk-rival">'+executivePortrait(14+Math.max(0,Object.keys(styles).indexOf(strategy)))+'<span class="desk-label">'+esc(rivalLabel)+' · '+esc(styles[strategy]||'Banking strategy')+'</span><h2>'+deskLead(v)+'</h2><p>'+esc(rival)+' '+esc(r.doctrine?.desc||'')+'</p>'+executiveTrend(interfaceScoreHistory(v).map(t=>({cycle:t.cycle,value:t.rivalScore})),'Rival enterprise value',n=>n.toFixed(1))+deskCommand('Rival intelligence','reports','intelligence')+'</div>'+
 (deskPreferences.advice?'<div><span class="desk-label">Executive advisor</span><p>'+esc(deskProfitChange(v,report)||intro)+'</p>'+deskCommand(...mission)+'</div>':'')+'</div>'+
 deskMilestones(v);
}
function deskBindNavigation(root,token){
 for(const button of root.querySelectorAll?.('[data-desk-go]')||[])button.onclick=()=>{
  if(interfaceCurrent(token,false))interfaceNavigate(JSON.parse(button.dataset.deskGo));
 };
}


// Display each district using the current owner's public view and unsubmitted plan only.
function deskDistrict(v,key){
 const p=v.me,offices=(p.facilityNetwork?.offices||[]).filter(o=>o.market===key&&o.closedCycle===null);
 const maturity=E.FacilityLifecycle?.RULES?.rampMonths||4;
 let missing=0,developing=0,shortOffice=null,scale=0,building=false;
 for(const office of offices){
  const before=missing,record=p.facilityLifecycle?.records[office.id];
  if(record?.rampMonths<maturity)developing++;
  scale=Math.max(scale,({atm:1,digital:2,retail:2,commercial:3,wealth:3,financialCenter:4,regionalHub:5})[office.model]||2);
  if(record?.renovation||office.conversion)building=true;
  const required=p.facilityExtensions?E.facilityExtensionStaffReference(p,office):E.FacilityLifecycle?.CATALOG[office.model]?.staffQuarters;
  const assigned=draft.facilityLifecyclePolicy?.offices?.[office.id]?.staffQuarters||record?.staffQuarters;
  if(required&&assigned)for(const [role,n] of Object.entries(required))missing+=Math.max(0,n-(assigned[role]||0));
  if(!shortOffice&&missing>before)shortOffice=office.id;
 }
 const contribution=p.marketReport?.rows?.[key]?.contribution;
 const relation=p.customerRelationships?.markets?.[key];
 const clients=p.marketBook?.markets?.[key]?.customers;
 return {count:offices.length,developing,missing,shortOffice,relation,clients,contribution,building,floors:Math.min(5,scale+Math.max(0,offices.length-1)+Number(offices.length>developing))};
}
const deskLayers={influence:'Influence',earnings:'Contribution',staff:'Staffing gaps',customers:'Customers'};
function deskMarketMetric(v,key){
 const layer=interfaceMarketsState.layer;
 if(!layer||layer==='influence')return Number(v.territories[key].shares[0]).toFixed(0)+'% influence';
 const d=deskDistrict(v,key);
 if(layer==='earnings')return Number.isFinite(d.contribution)?money(d.contribution):'No report';
 if(layer==='customers')return Number.isFinite(d.clients)?d.clients.toLocaleString('en-US')+' clients':'No count';
 return !d.count?'No office':d.missing?employeeMonthsShort(d.missing)+' mo short':'Staffed';
}
function deskMarkets(v,state){
 const entries=Object.entries(v.territories);
 if(!state.list)return entries;
 const scored=entries.map(([key,t])=>{
  const d=deskDistrict(v,key);
  const value=state.layer==='earnings'?d.contribution:state.layer==='customers'?d.clients:state.layer==='staff'?(d.count?d.missing:null):t.shares[0];
  return {key,t,score:Number.isFinite(value)?value:-Infinity};
 });
 return scored.sort((a,b)=>b.score-a.score).map(({key,t})=>[key,t]);
}
function deskMapBar(v,state){
 const notes={influence:'Share of local influence',earnings:'Latest contribution before shared costs',staff:'Planned time below full capacity, in staff-months',customers:'Household customers on your books'};
 return '<div class="desk-map-tools"><button class="btn" type="button" data-desk-map="map" aria-pressed="'+!state.list+'">Map</button><button type="button" class="btn" data-desk-map="list" aria-pressed="'+!!state.list+'">List</button><select id="deskLayer" aria-label="Market measure">'+
 Object.entries(deskLayers).map(([k,label])=>'<option value="'+k+'" '+(k===state.layer?'selected':'')+'>'+label+'</option>').join('')+'</select></div><p class="desk-sub">'+notes[state.layer||'influence']+(state.list?' · Highest first':'')+' · Focus <b>'+esc(v.territories[draft.focus]?.name||'—')+'</b></p>';
}
function deskMapBind(mount,state,v,route,safe){
 const redraw=selector=>{
  renderInterfaceMarkets(currentView(),route,mount);
  deskBindNavigation(mount,interfaceToken(v));
  mount.querySelector?.(selector)?.focus?.({preventScroll:true});
 };
 for(const b of mount.querySelectorAll('[data-desk-map]'))b.onclick=()=>{
  if(!safe())return;
  state.list=b.dataset.deskMap==='list';redraw('[data-desk-map="'+b.dataset.deskMap+'"]');
 };
 const select=mount.querySelector?.('#deskLayer');
 if(select)select.onchange=()=>{if(safe()&&Object.hasOwn(deskLayers,select.value)){state.layer=select.value;redraw('#deskLayer');}};
}
function deskMarketPulse(v,key){
 const d=deskDistrict(v,key),segments={everyday:'Everyday',connected:'Connected',reserve:'Reserve'};
 const scores=Object.entries(d.relation||{}).filter(([id,n])=>Object.hasOwn(segments,id)&&Number.isFinite(n)).sort((a,b)=>a[1]-b[1]);
 const income=Number.isFinite(d.contribution)?'Latest contribution before shared costs <b>'+overviewDollars(d.contribution)+'</b>':'Contribution appears after settlement';
 const quality=scores.map(([id,n])=>segments[id]+' '+Math.round(n)).join(' · ');
 return executiveConstruction(v,key)+(d.shortOffice?interfaceMarketsLink('Review '+v.territories[key].name+' staffing','staff',{market:key,office:d.shortOffice},employeeMonthsShort(d.missing)+' staff-months short at local offices · separate from shared work'):'')+
 '<div class="desk-pulse">'+income+'<p>'+(!d.count?'No active offices':(d.developing?d.developing+' building their customer base':'Established network')+' · '+(d.missing?employeeMonthsShort(d.missing)+' staff-months below full staffing':'Full planned staffing'))+'</p>'+
 (scores.length?'<b>Relationship scores</b><p>'+esc(quality)+'</p>'+deskCommand('Review customer offers','banking','deposits',{objectId:'offers',mode:'relationships'}):'')+'</div>';
}
function deskBuildStrip(v,key,market,terms,rating){
 const effect=E.regionalProjectPreview(v.me,key,market);
 const quarters=Object.values(rating?.staffQuarters||{}).reduce((n,x)=>n+x,0);
 return '<div class="desk-build-summary"><b>'+overviewDollars(terms.cost)+' upfront</b>'+
 (Number.isFinite(effect?.expense)?' · '+(effect.expense>0?'+':'')+money(effect.expense)+'/month':'')+
 (quarters?' · '+employeeMonths(quarters)+' staff-months at capacity':'')+'</div>';
}
function deskBuilding(v,key){
 const d=deskDistrict(v,key);
 if(!d.count)return '';
 const floors=d.floors;
 return '<svg class="desk-building" viewBox="0 0 40 44" aria-hidden="true"><path d="M2 38l16 -8 20 8 -16 6Z" fill="#193d5055"/><g transform="translate(0 '+(5-floors)*5+')"><path d="M6 9l16 -7 12 6 -16 7Z" fill="#ffc765"/><path d="M6 9l12 6v'+(floors*5)+'l-12 -6Z" fill="#285772"/><path d="M18 15l16 -7v'+(floors*5)+'l-16 7Z" fill="#197666"/>'+Array.from({length:floors},(_,i)=>'<path d="M8 '+(13+i*5)+'l8 4m5 -1l10 -4" stroke="#ffe6a2" stroke-width="2"/>').join('')+'</g></svg>';
}

function deskRoster(v,role){
 if(!v.me.departmentFunctions)return '';
 let q;
 try{q=E.departmentFunctionsQuote(v,v.me,draft);}catch{return '<p>Coverage unavailable until the staffing plan is valid.</p>';}
 const defs=E.DepartmentFunctions.FUNCTIONS,rows=departmentCoverageRows(q).filter(row=>defs[row.id].roles.includes(role)&&row.work);
 if(!rows.length)return '';
 const cost=E.hireCost(v.me,E.planHires(draft)+1)-E.hireCost(v.me,E.planHires(draft));
 return '<div class="desk-coverage"><b>Work shared by this role · current plan</b><p>'+employeeMonths(q.remainingPools[role])+' staff-months left for new assignments.</p>'+rows.map(r=>
 '<div><span>'+esc(r.name)+' · '+employeeMonths(r.served)+' / '+employeeMonths(r.work)+' staff-months</span>'+
 (r.gap>0?ipsRouteButton(employeeMonthsShort(r.gap)+' short · fix coverage','people','coverage',{functionId:r.id}):'<b>Covered</b>')+'</div>').join('')+
 executiveResourceOptions(v,role,rows,cost)+'</div>';
}
function deskCandidates(v,role,form){
 const assigned=draft.allocation[role],staff=v.me.workforce?.departments[role]?.count||0;
 const active=v.me.departmentOffice.leaders[role],order=String(form.value.orders[role]);
 const option=(id,label,disabled=false)=>'<button type="button" class="btn" data-ips-choice="orders.'+role+'" data-ips-value="'+id+'" aria-pressed="'+(order===id)+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const steps=!staff?ipsRouteButton('Recruit a specialist','people','recruitment',{role}):!assigned?ipsRouteButton('Assign staff','people','staff',{role}):'';
 const people=Object.entries(E.DEPARTMENT_LEADERS).map(([id,d])=>{
  const candidate=executiveInternal(role,id),c=v.me.contracts?.[role];
  const renew=active?.profile===id&&c?.loyalty<=40&&c.raises<3;
  const preferred=executiveDesk(v)?.successors[role]===id;
  const advantage=id==='mentor'?'Fastest training':id==='delivery'?'Lowest salary':'Strong credit and risk training';
  const caution=id==='mentor'?'Highest salary and fee':id==='delivery'?'Slower credit and risk training':'Slower service and business training';
  return option(id,executivePortrait(candidate.portrait)+'<b>'+esc(candidate.name)+'</b><span>'+esc(d.name)+'</span><strong>'+overviewDollars(executiveSalary(v,role,id,true))+'/month</strong><small>'+(renew?'Match rival offer':active?.profile===id?'Current leader':(preferred?'Preferred · ':'')+overviewDollars(d.appointment)+' appointment')+'</small><small>Training limit +'+d.gains[role]+'</small><span class="bw-pro">+ '+advantage+'</span><span class="bw-con">− '+caution+'</span>',(!staff||!assigned)&&!renew);
 }).join('');
 return '<section class="desk-candidates" aria-label="Compare candidates">'+
 (steps?'<div class="desk-qualify">You need an existing specialist and an assigned employee in this role. '+steps+'</div>':'')+
 '<div class="desk-people" role="group" aria-label="Compare candidates">'+people+'</div>'+
 option('null',active?(v.me.contracts?.[role]?.loyalty<=40&&v.me.contracts[role].raises<3?'Decline · leave at month end':'Keep current leader'):'Leave vacant')+(active?option('none','Remove current leader'):'')+'</section>';
}
// A family is a directed tree. For the capstone, either path qualifies.
// Compare remaining investments, including any prior partial payments.
function deskResearchPath(v,goal,monthly=v.researchTreeRules.cap){
 const rules=v.researchTreeRules,book=v.me.researchTree.nodes;
 const cost=k=>Math.max(0,rules.nodes[k].cost-book[k].funded);
 const sum=keys=>keys.reduce((n,k)=>n+cost(k),0);
 function paths(k){
  if(E.ResearchTree.has(v.me,k))return [];
  const r=rules.nodes[k].requires;
  const alternatives=r.any.map(paths).sort((a,b)=>sum(a)-sum(b));
  return [...new Set([...r.all.flatMap(paths),...(alternatives[0]||[]),k])];
 }
 const keys=paths(goal);
 return {keys,total:sum(keys),months:keys.reduce((n,k)=>n+Math.ceil(cost(k)/monthly),0)};
}
function deskGoal(v,goal,path,monthly){
 const rules=v.researchTreeRules;
 return '<div class="desk-goal"><label>Research goal <select id="deskTarget"><option value="">Choose an outcome</option>'+
 Object.entries(rules.families).map(([f,d])=>'<optgroup label="'+esc(d.name)+'">'+Object.entries(rules.nodes).filter(([,n])=>n.family===f).map(([k,n])=>
 '<option value="'+esc(k)+'" '+(k===goal?'selected':'')+'>'+esc(n.name+' · '+n.text)+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+
 (path?.keys.length?'<label>Funding pace <select id="deskPace">'+[rules.cap,rules.cap/2,rules.cap/4].map(n=>'<option value="'+n+'" '+(monthly===n?'selected':'')+'>'+overviewDollars(n)+'/month</option>').join('')+'</select></label>':'')+
 (path?'<div role="status">'+(path.keys.length?'<b>'+overviewDollars(path.total)+' remaining · '+path.months+' funding months</b><p>'+path.keys.map((k,i)=>'<span class="bw-step">'+(i+1)+' · '+esc(rules.nodes[k].name)+' ('+overviewDollars(Math.max(0,rules.nodes[k].cost-v.me.researchTree.nodes[k].funded))+')</span>').join(' → ')+'</p><small>Lowest remaining cost route. This estimate assumes available cash and excludes unsubmitted orders. Benefits start in the following month.</small>':'Already learned.')+'</div>':'')+'</div>';
}
