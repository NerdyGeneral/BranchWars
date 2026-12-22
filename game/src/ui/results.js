// UI-2: the header used to print a fixed "REGIONAL RIVALRY PILOT" label whenever
// campaignRulesVersion===1, but campaignAct only returns the pilot act when
// financialGroupVersion is outside [8,9,10]. Expanded runs version 10, so the
// label claimed one rule set while v.act (and its tooltip) described another.
// Read the live act instead, keep the geography, and state the persistent-rivalry
// rule when bankRivalryVersion is on. No economic value changes here.
function scopeHeadline(v){
 const geography=v.campaignRulesVersion===1?'2 REGIONS · 6 MARKETS':E.SCOPES[v.scope].name;
 return `${v.act.roman} // ${v.act.name} // ${geography}`+(v.bankRivalryVersion===1?' // PERSISTENT RIVALRY':'');
}
function scopeHeadlineTitle(v){
 return v.act.text+(v.bankRivalryVersion===1
  ? ' Market dominance and score advantages do not end this campaign; only institutional failure or funding resolution does.'
  : '');
}
function renderDetails(v){$('#myName').textContent=v.me.name;$('#rivalName').textContent=v.rival.name;const rows=[['Enterprise Value','score'],['Capital Ratio','capitalRatio'],['Regulatory Standing','capitalTier'],['Markets Controlled','controlled'],['Regulatory Capital','capital'],['Deposits','deposits'],['Loans','loans'],['Customers','customers'],['Business Relationships','business'],['Merchant Clients','merchant'],['Wealth Relationships','wealth'],['Digital Adoption','digital'],['Reputation','reputation'],['Staff','staff'],['Cumulative Earnings','earnings'],['Credit Losses','chargeoffs']];$('#scoreRows').innerHTML=rows.map(([label,k])=>{const pick=(side)=>k==='score'?side.score:k==='controlled'?side.controlled:k==='capitalRatio'?side.capitalRatio:k==='capitalTier'?side.capitalTier.short:side.stats[k],a=pick(v.me),b=pick(v.rival),fmt=['deposits','loans','earnings','chargeoffs','capital'].includes(k)?money:k==='score'?x=>Number(x).toFixed(1):k==='capitalRatio'?x=>`${Number(x).toFixed(1)}%`:k==='capitalTier'?x=>String(x):integer;return`<tr><td>${esc(label)}</td><td><b>${esc(fmt(a))}</b></td><td><b>${esc(fmt(b))}</b></td></tr>`}).join('');const s=v.me.stats,u=v.me.upgrades,primary=v.me.primaryStrategy?v.strategyBranches[v.me.primaryStrategy].name:'UNCOMMITTED';$('#internalStats').innerHTML=`Reads as <b>${esc(v.me.doctrine.name)}</b> // Primary Strategy <b>${esc(primary)}</b> // Morale <b>${s.morale}</b> // Risk <b>${s.compliance}</b> // Attention <b>${s.attention}</b> // Influence <b>${s.influence}</b> // Momentum <b>${s.momentum}</b>${[['Legacy Tech',u.technology],['Legacy Training',u.training],['Legacy Analytics',u.analytics],['Legacy Wealth',u.wealth],['Legacy Ops',u.operations],['Board Concessions',v.me.boardConcessions]].filter(([,n])=>Number(n)).map(([label,n])=>` // ${label} <b>${esc(n)}</b>`).join('')} // <span title="Head office's view of your bank; it escalates as Attention rises">Head office</span> <b>${esc(v.me.corporateStatus)}</b>`;const m=v.me.mandate;$('#mandateName').textContent=`${m.name} // +${m.bonus} POINTS`;$('#mandateDesc').textContent=m.desc;$('#mandateProgress').textContent=(m.achieved?'ACHIEVED // ':'PROGRESS // ')+m.progress;$('#mandateProgress').className='small '+(m.achieved?'good':'');$('#milestones').innerHTML=Object.entries(v.milestoneDefinitions).map(([k,d])=>`<div class="milestone ${v.me.milestones[k]?'done':''}"><b>${v.me.milestones[k]?'✓':'○'} ${esc(d.name)}</b><div class="micro">${esc(d.desc)}</div></div>`).join('');$('#log').innerHTML=v.log.map(x=>`<div class="history-item"><span class="history-kind">CYCLE ${x.cycle} / ${esc(x.kind)}</span>${esc(campaignLogText(x))}</div>`).join('')}
const renderDetailsCore=renderDetails;renderDetails=function(v){renderDetailsCore(v);const productNames=Object.entries(v.me.products).map(([line,key])=>v.productPortfolios[line].options[key].name),specialties=Object.entries(v.me.specializations).map(([branch,key])=>v.strategySpecializations[branch][key].name);$('#internalStats').insertAdjacentHTML('beforeend',`<br>Products <b>${productNames.map(esc).join(' · ')}</b> // Facilities <b>${v.me.facilities.retail} full-service · ${v.me.facilities.commercial} commercial · ${v.me.facilities.digital} digital advisory</b>${specialties.length?` // Specializations <b>${specialties.map(esc).join(' · ')}</b>`:''}`)};
function initiativeFeedback(v){
 const owner=v?.me?.id,plan=owner&&v.lastPlans?.[owner];
 if(!plan)return [];
 const keys=E.planInitiatives(plan).filter(key=>Object.prototype.hasOwnProperty.call(E.PROJECTS,key));
 const events=Array.isArray(v.causalEvents)?v.causalEvents.filter(e=>e?.target===owner&&e.visibility==='owner'):[];
 const cycle=v.gameOver?v.cycle:v.cycle-1;
 const starts=events.filter(e=>e.category==='resolution.start'&&e.source==='resolveCycle'&&e.resolutionId===v.resolutionId&&e.cycle===cycle);
 const start=starts.length===1?starts[0]:null;
 let complete=!!start&&Number.isSafeInteger(start.id)&&start.id>(v.ledgerPrunedThrough||0);
 const stages=start?events.filter(e=>e.parentCause===start.id&&e.cycle===cycle):[];
 // Public causal histories retain a suffix only. A retained matching parent
 // and later operations stage establish coverage of the earlier start phase.
 complete=complete&&stages.some(e=>e.category==='operations'&&e.source==='operate'&&e.id>start.id);
 const began=new Set();
 for(const entry of stages.filter(e=>e.category==='project.start')){
  const change=entry.changes?.projects,before=change?.before,after=change?.after;
  if(entry.source!=='startProject'||!Array.isArray(before)||!Array.isArray(after)||after.length!==before.length+1||JSON.stringify(after.slice(0,-1))!==JSON.stringify(before)||typeof after.at(-1)?.key!=='string'){
   complete=false;continue;
  }
  began.add(after.at(-1).key);
 }
 return keys.map(key=>({key,name:E.PROJECTS[key].name,status:began.has(key)?'started':complete?'not-started':'unknown'}));
}
function initiativeFeedbackLines(v){
 // Service-expansion campaigns already emit cancellation explanations. Keep
 // those existing strings and all saved resolution data unchanged.
 if(v?.me?.serviceDesk)return [];
 return initiativeFeedback(v).flatMap(row=>row.status==='not-started'?
  [`Your submitted ${row.name} did not start. No project cost was charged. Check your next plan and select it again if still wanted.`]:
  row.status==='unknown'?[`Your submitted ${row.name}: the start outcome cannot be confirmed from available history. Check your bank before selecting it again; no cost conclusion is available.`]:[]);
}
function resolutionDisplayLines(v){return [...(v.resolution||[]),...initiativeFeedbackLines(v)]}
// Display wording for saved result lines; the recorded log is unchanged. Money
// signs follow the game format, months replace cycles and turns, and the
// production figure is not called operating profit (that is recorded later,
// after head-office costs, and is the figure This month shows).
// A retained log entry joins a whole month, so each bank's figure before a note
// is relabelled.
function resolutionReadable(text){
 const note=' Production profit excludes separately reported head-office department costs.';
 const line=String(text).replace(/\$-(?=\d)/g,'−$').split(note).map((part,i,parts)=>i<parts.length-1?part.replace(/operating profit (?![\s\S]*operating profit )/,'production profit (before head-office costs) '):part).join('');
 return line.replace(/\/turn\b/g,'/month').replace(/\bnext cycle\b/g,'next month').replace(/\b(?:cycle|turn|round) (\d+)/gi,'month $1').replace(/\bnext (?:turn|round)\b/gi,'next month');
}
// A retained campaign log entry without a 'CYCLE N //' or repeated kind prefix
// (the month and kind are shown beside it), in the same wording as the results.
function campaignLogText(entry){const text=String(entry.text),kind=String(entry.kind||'')+' // ';return resolutionReadable((kind!==' // '&&text.startsWith(kind)?text.slice(kind.length):text).replace(/^CYCLE \d+ \/\/ /,''))}
function resolutionLineMarkup(v,text,index){
 const markup=announcementResolutionMarkup(v,text,index);
 return markup===esc(text)?esc(resolutionReadable(text)):markup;
}
// Display-only memory of each bank's planning-month figures, so the results
// dialog can say what changed. It never touches game state or saves.
const resolutionBefore={};
// Own-bank headline figures for the month just resolved, from the same records
// as This month and the scoreboard: values with this month's change, the tier's
// restriction when below Well capitalized, and the executive decision's outcome.
function resolutionSummaryMarkup(v){
 const me=v?.me;if(!me?.id)return '';
 const cycle=v.gameOver?v.cycle:v.cycle-1,before=typeof executiveMonth==='function'&&expandedInterfaceEnabled(v)?executiveMonth(v).previous:
  resolutionBefore[me.id]?.cycle===cycle?resolutionBefore[me.id]:null;
 // One money format: the game's minus sign, exact dollars for cash and profit, compact for balances.
 const signedWith=format=>n=>(n>0?'+':'')+format(n),signedDollars=signedWith(overviewDollars),signedMoney=signedWith(money),signed=n=>(n>0?'+':n<0?'−':'±')+Math.abs(n).toFixed(1);
 const title=s=>String(s||'').charAt(0)+String(s||'').slice(1).toLowerCase();
 // Value change: the header values before and after, else the last two completed trend closes.
 const points=Array.isArray(v.trend)?v.trend:[],last=points.at(-1),prior=points.at(-2),close=points.find(t=>t.cycle===cycle-1);
 const trendDelta=key=>last?.cycle===cycle&&prior?.cycle===cycle-1&&cycle>1?last[key]-prior[key]:null;
 const balanceChange=(now,key,trendKey)=>{const old=before&&Number.isFinite(before[key])?before[key]:close?.[trendKey];return Number.isFinite(now)&&Number.isFinite(old)?signedMoney(now-old)+' this month':''};
 const meChange=before&&Number.isFinite(before.score)?me.score-before.score:trendDelta('meScore'),rivalChange=before&&Number.isFinite(before.rivalScore)?v.rival?.score-before.rivalScore:trendDelta('rivalScore');
 const figure=(label,value,change,note='')=>`<div><dt>${label}</dt><dd>${value}${change?` <small>${change}</small>`:''}${note?` <small class="muted">${note}</small>`:''}</dd></div>`;
 const rows=[];
 if(Number.isFinite(me.score))rows.push(figure('Your enterprise value',me.score.toFixed(1),Number.isFinite(meChange)?signed(meChange):''));
 if(Number.isFinite(v.rival?.score))rows.push(figure('Rival enterprise value',v.rival.score.toFixed(1),Number.isFinite(rivalChange)?signed(rivalChange):''));
 const report=me.operatingReport;
 if(me.stats)rows.push(figure('Operating profit',report?.cycle===cycle&&Number.isFinite(report.profit)?overviewDollars(report.profit):'Unavailable','','after all monthly costs, before executive decisions'));
 if(Number.isFinite(me.stats?.cash))rows.push(figure('Cash',overviewDollars(me.stats.cash),before&&Number.isFinite(before.cash)?signedDollars(me.stats.cash-before.cash):''));
 if(Number.isFinite(me.stats?.deposits))rows.push(figure('Deposits',money(me.stats.deposits),balanceChange(me.stats.deposits,'deposits','meDeposits')));
 if(Number.isFinite(me.stats?.loans))rows.push(figure('Loans',money(me.stats.loans),balanceChange(me.stats.loans,'loans','meLoans')));
 const tier=me.capitalTier,changedTier=before?.tier&&tier?.key&&before.tier.key!==tier.key;
 if(Number.isFinite(me.capitalRatio))rows.push(figure('Capital ratio',me.capitalRatio.toFixed(1)+'%'+(tier?.name?' · '+esc(title(tier.name)):''),before&&Number.isFinite(before.ratio)?signed(me.capitalRatio-before.ratio)+' pts':'',changedTier?'was '+esc(title(before.tier.name)):''));
 const lines=[];
 if(tier&&tier.key!=='strong'&&tier.text)lines.push(`<p class="resolution-alert"><b>${esc(title(tier.name))}:</b> ${esc(tier.text)}</p>`);
 const call=(Array.isArray(v.causalEvents)?v.causalEvents:[]).find(e=>e?.category==='decision'&&e.target===me.id&&e.cycle===cycle);
 const choice=v.lastPlans?.[me.id]?.decision,event=before?.event;
 if(call||event&&choice){
  const d=call?.deltas||{},names={staff:'Bankers',reputation:'Reputation',morale:'Morale',compliance:'Compliance risk',attention:'Corporate attention',influence:'Influence',momentum:'Momentum'};
  const effects=[d.cash<0?'paid '+overviewDollars(-d.cash)+' from cash':d.cash>0?'received '+overviewDollars(d.cash)+' in cash':'no cash cost',
   d.earnings&&d.earnings!==d.cash?'retained earnings '+signedDollars(d.earnings):'',
   ...Object.entries(names).filter(([key])=>d[key]).map(([key,label])=>label+' '+(d[key]>0?'+':'−')+Math.abs(d[key]))].filter(Boolean);
  const label=event&&choice&&event[choice]?`${esc(title(event.name))}: <b>${esc(event[choice])}</b>`:'Your response';
  lines.push(`<p class="resolution-call">Executive decision · ${label}${call?' · '+esc(effects.join(' · ')):''}${d.cash?'. This cash adjustment goes directly to retained earnings.':''}</p>`);
 }
 if(!rows.length&&!lines.length)return '';
 return `<span class="kicker">YOUR MONTH</span>${typeof deskResults==="function"?deskResults(v,cycle):""}<dl class="resolution-figures">${rows.join('')}</dl>${lines.join('')}${typeof executiveOutcomes==='function'?executiveOutcomes(v,cycle):''}`;
}
// Lines grouped by who they concern: the bank a line starts with, else the bank
// it names (outside competitors winning back your deposits). Announcements and
// your bank stay open; one group needs no headings.
function resolutionListMarkup(v,lines){
 const mine=test=>!!v.me&&(test(v.me.name)||test('Your ')),theirs=test=>!!v.rival&&test(v.rival.name);
 const groups=[['Announcements',true,[]],['Your bank',true,[]],[v.rival?.name||'Rival bank',false,[]],['Market & economy',false,[]],['Deposit transfers by market',false,[]]];
 lines.forEach((text,index)=>{
  const markup=resolutionLineMarkup(v,text,index),announcement=markup!==esc(resolutionReadable(text));
  const group=announcement?0:/ won \$[\d,]+ of existing deposits from /.test(text)?4:mine(text.startsWith.bind(text))?1:theirs(text.startsWith.bind(text))?2:mine(text.includes.bind(text))?1:theirs(text.includes.bind(text))?2:3;
  groups[group][2].push(`<li>${markup}</li>`);
 });
 const used=groups.filter(g=>g[2].length);
 if(used.length<2)return used.map(g=>g[2].join('')).join('');
 return used.map(([title,open,items])=>`<li class="resolution-group"><details${open?' open':''}><summary>${esc(title)} · ${items.length}</summary><ul class="resolution-list">${items.join('')}</ul></details></li>`).join('');
}
function renderHistory(v){const lines=resolutionDisplayLines(v);$('#lastResolution').innerHTML=lines.length?lines.map((x,i)=>`<div class="history-item">${resolutionLineMarkup(v,x,i)}</div>`).join(''):'<span class="small muted">The opening market is paused. Configure your institution and mark Ready.</span>'}
let gameOverlayReturnFocus = null;
function openGameOverlay(id,buttonId) {
 if(typeof closeGameHelp==='function')closeGameHelp(false);
 const overlay=$(id);
 gameOverlayReturnFocus=typeof document==='undefined'?null:document.activeElement;
 overlay.classList.remove('hidden');
 const background=$('.shell');if(background)background.inert=true;
 // Long results must open at their heading, not scroll to the bottom action.
 // Keep the dialog's reading position separate from keyboard focus.
 $(buttonId)?.focus({preventScroll:true});
 const card=overlay.querySelector?.('.resolution-card');if(card)card.scrollTop=0;
}
function closeGameOverlay(id) {
 $(id).classList.add('hidden');
 const background=$('.shell');if(background)background.inert=false;
 // The control that opened the overlay (usually Mark ready) is often disabled
 // or rebuilt by the new month; land on the current location instead of <body>.
 const usable=el=>el?.isConnected&&el!==document.body&&!el.disabled&&!el.hidden&&(typeof el.getClientRects!=='function'||el.getClientRects().length>0);
 const target=[gameOverlayReturnFocus,$('#interfaceLocation'),$('#workspaceTabs .workspace-tab.active')].find(usable);
 if(target)target.focus();
 gameOverlayReturnFocus=null;
}
function gameOverlayKey(event) {
 const privacy=!$('#privacyScreen').classList.contains('hidden'),button=privacy?$('#privacyContinue'):!$('#resolutionScreen').classList.contains('hidden')?$('#resolutionContinue'):null;
 if(button&&event.key==='Tab'){
  event.preventDefault();
  const controls=privacy?[button]:Array.from($('#resolutionScreen').querySelectorAll?.('button')||[]).filter(el=>!el.hidden&&!el.disabled);
  const index=controls.indexOf(document.activeElement);
  const next=index<0?(event.shiftKey?controls.length-1:0):(index+(event.shiftKey?-1:1)+controls.length)%controls.length;
  (controls[next]||button).focus();
 }
 // Escape dismisses month results like Continue. The privacy screen hands the
 // seat to the next player, so it still needs its explicit button.
 if(button&&!privacy&&event.key==='Escape'){event.preventDefault();button.click()}
}
function maybeResolution(v){
 if(typeof executiveTrack==='function')executiveTrack(v);
 if(v.resolutionId>lastResolutionId&&v.resolution.length){lastResolutionId=v.resolutionId;showResolution(v)}
 if(v.me?.id&&!v.gameOver)resolutionBefore[v.me.id]={cycle:v.cycle,score:v.me.score,rivalScore:v.rival?.score,cash:v.me.stats?.cash,deposits:v.me.stats?.deposits,loans:v.me.stats?.loans,ratio:v.me.capitalRatio,tier:v.me.capitalTier,event:v.event};
}
// Opens the latest month's results; also used to review the final month from the ending screen.
function showResolution(v){
 $('#resolutionTitle').textContent=`MONTH ${v.gameOver?v.cycle:v.cycle-1} RESULTS`;
 const summary=$('#resolutionSummary');if(summary)summary.innerHTML=resolutionSummaryMarkup(v);
 $('#resolutionList').innerHTML=resolutionListMarkup(v,resolutionDisplayLines(v));
 $('#resolutionContinue').textContent=v.gameOver?'See final standings':`Continue to month ${v.cycle}`;
 const deposits=summary?.querySelector?.('[data-review-deposits]');
 if(deposits&&!v.gameOver)deposits.onclick=()=>{
  $('#resolutionContinue').click();
  if(expandedInterfaceEnabled(v))openInterfaceWorkspace('banking','deposits',{objectId:'base'});
  else navigateBankOverview({tab:'operations',desk:'funding',target:'#depositPricingTitle'});
 };
 if(typeof executiveInspect==='function')executiveInspect(v);
 openGameOverlay('#resolutionScreen','#resolutionTitle');
}
function showPrivacy(nextSeat,title,text){privacyNext=()=>{seat=nextSeat;draft=null;draftOwner='';lastCycle=0;closeGameOverlay('#privacyScreen');render()};$('#privacyTitle').textContent=title;$('#privacyText').textContent=text;openGameOverlay('#privacyScreen','#privacyContinue')}
function validateFacilitySubmission(v,plan){
 // A disabled button is not a submission boundary. Reuse the same pure engine
 // reviews before sealing a guest plan; the host still validates authoritatively.
 // Older campaigns retain their established submission behavior.
 if(![5,6,7,8,9,10].includes(v?.financialGroupVersion))return;
 if(v.gameOver)throw Error('This campaign has ended. Facility orders are locked.');
 if(v.me.submitted)throw Error('This plan is already submitted. Recall it before making changes.');
 const projects=E.projectPlanStatus(v.me,plan,v);
 if(!projects.eligible)throw Error(projects.reason);
 if((projects.quote.discretionaryRemaining??projects.quote.remaining)<0)
  throw Error('Optional commitments exceed available cash or capital room. Existing obligations remain owed; reduce optional spending.');
 const lifecycle=E.lifecycleInstructionQuote(v,v.me,plan);
 if(!lifecycle.status.eligible)throw Error(lifecycle.status.reason);
}
async function submitPlan(){try{let preparedSave;const v=currentView();requireDepartmentPeer(v);validateFacilitySubmission(v,draft);if(!planReady(v))throw Error('Complete the focus, decision, and staff allocation first.');const plan=JSON.parse(JSON.stringify(draft)),oldCycle=v.cycle;if(typeof executiveRecord==='function')executiveRecord(v);if(p2pRole==='guest'){if(gh.active){const session=gh,sourceView=view;if(await ghCommitPlan(plan)===false||gh!==session||!session.active||view!==sourceView||view.cycle!==oldCycle)return}else send(turnMessage('plan',{plan}));view.me.submitted=true;render();$('#submitMsg').textContent=gh.active?'SEALED COMMITMENT SENT // PLAN REVEALS AFTER RIVAL LOCKS':'PLAN SENT // WAITING FOR HOST CONFIRMATION';clearTimeout(planAckTimer);const ackMs=gh.active||online.active?30000:lan.active?18000:10000;planAckTimer=setTimeout(()=>{planAckTimer=null;if(view&&view.me&&view.me.submitted){if(lan.active){
 const pending=lan.outbox.some(item=>item.msg.type==='plan'&&item.msg.cycle===oldCycle);
 $('#submitMsg').textContent=pending?'Plan queued. Keep this tab open while delivery retries.':'Waiting for the host to confirm your plan. Keep this tab open.';
 setConnection('LAN · Awaiting confirmation','warn');
 if(!pending)send({type:'refresh'});
 return;
}if(gh.active){ghCheckpoint();$('#submitMsg').textContent='DELIVERY DELAYED // Your sealed plan is retained and queued. Keep this tab open; use Retry repository link. Do not submit a different plan.';setConnection('REPOSITORY DELAYED // SEALED PLAN RETAINED','warn');return}view.me.submitted=false;ghPendingPlan=null;render();$('#submitMsg').textContent='THE HOST NEVER CONFIRMED THIS PLAN. Check the connection status and mark Ready again.';const label=gh.active?'REPOSITORY LINK':lan.active?'LAN LINK':online.active?'ONLINE GAME':'DIRECT LINK';setConnection(`${label} UNCONFIRMED // The host did not acknowledge the plan.`,'bad')}},ackMs);return}if(game.mode==='ai'&&!game.players[1-seat].submitted){if(rivalIsPlanning())return;const session=game,stale=()=>game!==session||game.cycle!==oldCycle||game.players[seat].submitted;await showRivalPlanning();if(stale()){endRivalPlanning();return}const resolved=await submitInPlanningWorker(seat,plan);if(stale()){endRivalPlanning();return}if(resolved){for(const key of Object.keys(game))delete game[key];Object.assign(game,resolved.game);preparedSave=resolved.save}else E.submit(game,seat,plan)}else E.submit(game,seat,plan);rivalPlanning=null;if(['p2p','lan'].includes(game.mode)){syncPeers();return}saveLocal(preparedSave);if(game.mode==='hotseat'){if(game.cycle===oldCycle&&!game.gameOver)showPrivacy(1-seat,`PASS COMPUTER TO ${game.players[1-seat].name}`,`${game.players[seat].name}'s operating plan is sealed.`);else showPrivacy(0,game.gameOver?'FINAL RESULTS READY':`MONTH ${oldCycle} RESOLVED`,game.gameOver?'Pass the computer back to Institution One.':'Pass the computer back to Institution One to review the simulation.')}else render()}catch(e){endRivalPlanning();$('#submitMsg').textContent=e.message}}
// Solo vs AI: the rival's plan takes seconds to choose in Expanded campaigns.
// Say so, and let it paint, before handing the month to the planning worker.
function rivalIsPlanning(){return !!game&&rivalPlanning===game}
function rivalPlanningText(){return `Your plan is sealed. ${game.players[1-seat].name} is planning its month; this can take a few seconds.`}
function showRivalPlanning(){
 rivalPlanning=game;$('#readyBtn').disabled=true;
 $('#submitMsg').textContent=rivalPlanningText();
 return new Promise(resolve=>{let done=false;const go=()=>{if(!done){done=true;setTimeout(resolve,0)}};requestAnimationFrame(go);setTimeout(go,100)});
}
function endRivalPlanning(){const active=rivalIsPlanning();rivalPlanning=null;if(active)$('#readyBtn').disabled=false}
// The rival's plan and the month's resolution run in a background worker built
// from this page's own engine script, so the page stays usable while the rival
// plans. The worker runs the same E.submit on an exact structured copy of the
// campaign, so the outcome is identical; the copy is adopted only if the same
// campaign is still waiting on the same month. Engine errors are reported as
// usual. Without a worker (or if it cannot start) this resolves to null and the
// page submits the month itself.
function planningWorker(){
 if(planningWorkerState!==null)return planningWorkerState;
 planningWorkerState=false;
 try{
  const engine=document.getElementById('engine');
  if(typeof Worker!=='function'||typeof Blob!=='function'||!engine||!URL.createObjectURL)return false;
  // Compress the exact resolved snapshot while it is still off the UI thread.
  // Only the main thread can commit it, after checking for a stale response.
  const codec=`;const STORAGE_TEXT_LIMIT=${STORAGE_TEXT_LIMIT},STORAGE_CODE_LIMIT=${STORAGE_CODE_LIMIT};
   ${storageChecksum} ${storageCompress} ${storageDeduplicate} ${packStorageValue}`;
  const relay=';self.onmessage=e=>{const {game,seat,plan}=e.data;try{self.BWEngine.submit(game,seat,plan)}catch(error){self.postMessage({error:String(error&&error.message||error)});return}let save;try{save=JSON.stringify(packStorageValue(game))}catch{}try{self.postMessage({game,save})}catch(error){self.postMessage({unavailable:true})}};';
  const worker=new Worker(URL.createObjectURL(new Blob([engine.textContent,codec,relay],{type:'text/javascript'})));
  // A worker that cannot load, run or answer is retired and the page submits the month itself.
  const retire=()=>{worker.terminate();planningWorkerState=false;const pending=planningRequest;planningRequest=null;if(pending)pending.resolve(null)};
  worker.onmessage=e=>{const pending=planningRequest,data=e.data||{};planningRequest=null;if(!pending)return;if(data.unavailable){retire();pending.resolve(null)}else if(data.error!==undefined)pending.reject(Error(data.error));else pending.resolve(data)};
  worker.onerror=e=>{if(e&&e.preventDefault)e.preventDefault();retire()};
  worker.onmessageerror=retire;
  planningWorkerState=worker;
 }catch(error){planningWorkerState=false}
 return planningWorkerState;
}
function submitInPlanningWorker(index,plan){
 const worker=planningWorker();if(!worker)return Promise.resolve(null);
 return new Promise((resolve,reject)=>{
  planningRequest={resolve,reject};
  try{worker.postMessage({game,seat:index,plan})}catch(error){planningRequest=null;worker.terminate();planningWorkerState=false;resolve(null)}
 });
}
function repositoryPlanLocked(){
 return !!(gh.active&&(p2pRole==='host'?ghIncomingCommit&&game?.players[0].submitted:ghPendingPlan?.revealed));
}
function recallPlan(){try{if(repositoryPlanLocked())throw Error('Both plans are locked. Wait for the month to finish.');requireDepartmentPeer(currentView());if(p2pRole==='guest'){send(turnMessage('recall'));if(gh.active&&ghPendingPlan){ghPendingPlan.recallRequested=true;ghCheckpoint()}clearTimeout(planAckTimer);planAckTimer=null;$('#submitMsg').textContent='RECALL REQUESTED // WAITING FOR HOST CONFIRMATION';return}const other=game.players[1-seat];if(game.players[seat].submitted&&!other.submitted)game.players[seat].submitted=null;if(['p2p','lan'].includes(game.mode))syncPeers();else{saveLocal();render()}}catch(e){toast(e.message)}}
function renderFinal(v){show('#gameOver');const winner=v.winnerId;const failedName=v.failedId?(v.failedId===v.me.id?v.me.name:v.rival.name):'';$('#winnerText').textContent=v.endReason==='receivership'?(!winner?'BOTH INSTITUTIONS FAILED. THE REGULATOR CLOSED THE MARKET.':`${failedName?failedName+' WAS PLACED INTO RECEIVERSHIP. ':''}${winner===v.me.id?v.me.name:v.rival.name} ASSUMED THE FRANCHISE.`):(!winner?'THE CAMPAIGN ENDS IN A DEAD HEAT.':`${winner===v.me.id?v.me.name:v.rival.name} WINS THE MARKET WAR.`);$('#winnerText').className=v.endReason==='receivership'?'bad':'';$('#endingNote').textContent=v.endReason==='receivership'?`Receivership ends a campaign immediately: ${v.receivershipCycles} consecutive cycles below a 2% capital ratio.`:'The campaign ends only through receivership, total market domination, or a hostile buyout.';
  // Accounting pilots resolve failed institutions without awarding a free
  // franchise. Explain the actual terminal rule, including funding covenants.
  if(v.campaignRulesVersion===1&&(v.endReason==='receivership'||v.endReason==='funding_resolution')){
    const funding=v.endReason==='funding_resolution',winnerName=winner===v.me.id?v.me.name:v.rival.name;
    $('#winnerText').textContent=!winner?'BOTH INSTITUTIONS FAILED. THE REGULATOR CLOSED THE MARKET.':
      `${failedName?failedName+' WAS PLACED INTO '+(funding?'FUNDING RESOLUTION':'RECEIVERSHIP')+'. ':''}${winnerName} WINS THE BANKING RIVALRY.`;
    $('#winnerText').className='bad';
    $('#endingNote').textContent=(funding?'Funding resolution ends the campaign after 3 consecutive months above the emergency funding limit.':
      `Receivership ends a campaign immediately: ${v.receivershipCycles} consecutive cycles below a 2% capital ratio.`)+
      ' No free assets or franchise are transferred; final values are descriptive, not the victory condition.';
  }
  const card=(p,id)=>{const f=v.final[id],m=f.mandate;return`<div class="final-card"><h3>${bankIdentityMarkup(p,{seat:p.id===v.me.id?0:1,size:'large',showName:true})}</h3><div>MARKETS CONTROLLED: <b>${f.markets}</b></div><div>CAPITAL RATIO: <b class="${tierClass(p.capitalTier.key)}">${p.capitalRatio.toFixed(1)}% // ${esc(p.capitalTier.short)}</b></div><div>CUMULATIVE EARNINGS: <b>${money(f.earnings)}</b></div><div>CAREER MILESTONES: <b>${f.achievements}</b></div><div>BASE VALUE: <b>${f.base}</b></div><div>MANDATE: <b>${esc(m.name)}</b></div><div class="small">${esc(m.desc)}</div><div class="${m.achieved?'good':'bad'}">${m.achieved?`ACHIEVED +${m.bonus}`:'NOT ACHIEVED'}</div><div style="margin-top:8px">FINAL VALUE: <b>${f.total}</b></div></div>`};$('#finalCards').innerHTML=card(v.me,v.me.id)+card(v.rival,v.rival.id);const solo=typeof game!=='undefined'&&game?.mode==='ai';$('#rematchBtn').disabled=v.rematchReady;$('#rematchBtn').textContent=v.rematchReady?'Rematch request filed':solo?'Rematch':'Request rematch';$('#finalReviewBtn').hidden=!v.resolution?.length;renderFinalReports(v);$('#rematchStatus').textContent=v.rematchReady&&!v.rivalRematchReady?'Waiting for rival authorization.':v.rivalRematchReady&&!v.rematchReady?'Rival requested a rematch.':''}
// Expanded already rendered its selected inspector; legacy navigation would reset it on peer updates.
const renderBase=render;render=function(){renderBase();const v=currentView();if(!v||v.gameOver||v.coreMultiplayerVersion===1||expandedInterfaceEnabled(v))return;setWorkspaceTab(workspaceTab);renderCompetitiveActions(v);renderThreatBoard(v);$('#maxCycles').textContent='∞';$('#scopeName').textContent=scopeHeadline(v);$('#scopeName').title=scopeHeadlineTitle(v);const pressure=v.buyoutPressure||[0,0];if(v.act.key==='consolidation'&&(pressure[0]||pressure[1]))$('#unlockText').textContent+=` // TAKEOVER POSITION: ${pressure[0]?`YOU ${pressure[0]}/2`:`RIVAL ${pressure[1]}/2`}`;if(v.consolidationStalemate)$('#unlockText').textContent+=` // FRANCHISE AUCTION ${Math.min(8,v.consolidationStalemate)}/8`}
const renderFinalBase=renderFinal;renderFinal=function(v){
 renderFinalBase(v);const winner=v.winnerId?(v.winnerId===v.me.id?v.me.name:v.rival.name):'';
 if(v.endReason==='buyout'){$('#winnerText').textContent=`${winner} ${v.regionalEconomyVersion===1?'WON THE BANK CONTROL CONTEST.':'COMPLETED A HOSTILE BUYOUT AND ABSORBED THE RIVAL FRANCHISE.'}`;$('#endingNote').textContent='A sustained takeover position ended the contest under this campaign’s control rules.'}
 else if(v.endReason==='domination'){$('#winnerText').textContent=`${winner} DROVE THE RIVAL OUT OF EVERY OPERATING MARKET.`;$('#endingNote').textContent='The campaign ended through total market domination—not an arbitrary month limit.'}
 if(v.regionalEconomyVersion===1&&['buyout','domination'].includes(v.endReason))$('#endingNote').textContent+=' Both institutions retain separate final books. No unpriced assets, deposits or customers were awarded; this result is not a completed financial merger.';
}
$$('[id$="Scope"] option').forEach(option=>{option.textContent=option.textContent.replace(/,\s*\d+\s*cycles?/i,'').replace(/\s*\/\/\s*\d+\s*cycles?/i,'')})
// Local rematches replace the finished campaign saved in this browser, so the
// button asks first; requestRematch itself stays a direct action.
function confirmRematch(){
 if(!game||!['ai','hotseat'].includes(game.mode)){requestRematch();return}
 $('#rematchConfirmText').textContent='Start a new campaign? '+(game.mode==='hotseat'?'Once both institutions approve, it':'It')+' replaces the finished campaign saved in this browser. Export the final save first to keep a copy.';
 $('#rematchConfirm').classList.remove('hidden');$('#rematchConfirmNo').focus();
}
// Read-only reports of the finished campaign, opened from the final standings.
// Forecasts, hiring impact, spending commitments and proposed-plan capacity
// describe a month that will not be played, so they are left out; controls
// inside reports are disabled.
const FINAL_REPORT_SKIP=['forecasts','hiring','commitments','operations'];
let finalReportView='statements',finalReportsOpen=false;
function renderFinalReports(v){
 const mount=$('#finalReports');if(!mount||!finalReportsOpen||!v)return;
 if(!expandedInterfaceEnabled(v)){mount.innerHTML='<h3>Campaign log</h3>'+((v.log||[]).length?'<ol class="ips-events">'+v.log.map(x=>`<li><b>Month ${x.cycle} · ${esc(x.kind)}</b> ${esc(campaignLogText(x))}</li>`).join('')+'</ol>':'<p>No retained log entries.</p>');return}
 const keys=Object.keys(IPS_REPORT_VIEWS).filter(key=>!FINAL_REPORT_SKIP.includes(key));if(!keys.includes(finalReportView))finalReportView=keys[0];
 let body;try{body=ipsReportBody(v,finalReportView)}catch(error){body='<p>This report is unavailable for the finished campaign.</p>'}
 mount.innerHTML='<nav class="final-report-tabs" aria-label="Final reports">'+keys.map(key=>`<button type="button" class="btn" data-final-report="${key}" aria-pressed="${key===finalReportView}">${esc(IPS_REPORT_VIEWS[key])}</button>`).join('')+'</nav><section class="final-report-body"><h3>'+esc(IPS_REPORT_VIEWS[finalReportView])+'</h3>'+body+'</section>';
 for(const control of mount.querySelectorAll?.('.final-report-body button,.final-report-body input,.final-report-body select,.final-report-body textarea')||[])control.disabled=true;
 for(const button of mount.querySelectorAll?.('[data-final-report]')||[])button.addEventListener('click',()=>{finalReportView=button.dataset.finalReport;renderFinalReports(currentView());mount.querySelector(`[data-final-report="${finalReportView}"]`)?.focus()});
}
function toggleFinalReports(){finalReportsOpen=!finalReportsOpen;$('#finalReports').classList.toggle('hidden',!finalReportsOpen);$('#finalReportsBtn').setAttribute('aria-expanded',String(finalReportsOpen));if(finalReportsOpen){renderFinalReports(currentView());$('#finalReports').scrollIntoView?.({block:'start'})}}
function closeRematchConfirm(){$('#rematchConfirm').classList.add('hidden');$('#rematchBtn').focus()}
function requestRematch(){try{requireDepartmentPeer(currentView());if(p2pRole==='guest'){send(turnMessage('rematch'));return}const reset=E.rematch(game,seat,{startingWorkforce:'covered'});if(reset){lastResolutionId=0;draft=null;draftOwner='';lastCycle=0}if(['p2p','lan'].includes(game.mode)){syncPeers();return}saveLocal();if(reset&&game.mode==='hotseat'){showPrivacy(0,`PASS COMPUTER TO ${game.players[0].name}`,'Both institutions approved the rematch.');return}if(reset){seat=0;render()}else if(game.mode==='hotseat')showPrivacy(1-seat,`PASS COMPUTER TO ${game.players[1-seat].name}`,'The other institution must authorize the rematch.');else render()}catch(e){$('#rematchStatus').textContent=e.message}}
