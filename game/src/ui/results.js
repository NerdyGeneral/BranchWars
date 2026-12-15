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
function renderDetails(v){$('#myName').textContent=v.me.name;$('#rivalName').textContent=v.rival.name;const rows=[['Enterprise Value','score'],['Capital Ratio','capitalRatio'],['Regulatory Standing','capitalTier'],['Markets Controlled','controlled'],['Regulatory Capital','capital'],['Deposits','deposits'],['Loans','loans'],['Customers','customers'],['Business Relationships','business'],['Merchant Clients','merchant'],['Wealth Relationships','wealth'],['Digital Adoption','digital'],['Reputation','reputation'],['Staff','staff'],['Cumulative Earnings','earnings'],['Credit Losses','chargeoffs']];$('#scoreRows').innerHTML=rows.map(([label,k])=>{const pick=(side)=>k==='score'?side.score:k==='controlled'?side.controlled:k==='capitalRatio'?side.capitalRatio:k==='capitalTier'?side.capitalTier.short:side.stats[k],a=pick(v.me),b=pick(v.rival),fmt=['deposits','loans','earnings','chargeoffs','capital'].includes(k)?money:k==='score'?x=>Number(x).toFixed(1):k==='capitalRatio'?x=>`${Number(x).toFixed(1)}%`:k==='capitalTier'?x=>String(x):integer;return`<tr><td>${esc(label)}</td><td><b>${esc(fmt(a))}</b></td><td><b>${esc(fmt(b))}</b></td></tr>`}).join('');const s=v.me.stats,u=v.me.upgrades,primary=v.me.primaryStrategy?v.strategyBranches[v.me.primaryStrategy].name:'UNCOMMITTED';$('#internalStats').innerHTML=`Reads as <b>${esc(v.me.doctrine.name)}</b> // Primary Strategy <b>${esc(primary)}</b> // Morale <b>${s.morale}</b> // Risk <b>${s.compliance}</b> // Attention <b>${s.attention}</b> // Influence <b>${s.influence}</b> // Momentum <b>${s.momentum}</b> // Legacy Tech <b>${u.technology}</b> // Legacy Training <b>${u.training}</b> // Legacy Analytics <b>${u.analytics}</b> // Legacy Wealth <b>${u.wealth}</b> // Legacy Ops <b>${u.operations}</b> // Board Concessions <b>${v.me.boardConcessions}</b> // Status <b>${esc(v.me.corporateStatus)}</b>`;const m=v.me.mandate;$('#mandateName').textContent=`${m.name} // +${m.bonus} POINTS`;$('#mandateDesc').textContent=m.desc;$('#mandateProgress').textContent=(m.achieved?'ACHIEVED // ':'PROGRESS // ')+m.progress;$('#mandateProgress').className='small '+(m.achieved?'good':'');$('#milestones').innerHTML=Object.entries(v.milestoneDefinitions).map(([k,d])=>`<div class="milestone ${v.me.milestones[k]?'done':''}"><b>${v.me.milestones[k]?'✓':'○'} ${esc(d.name)}</b><div class="micro">${esc(d.desc)}</div></div>`).join('');$('#log').innerHTML=v.log.map(x=>`<div class="history-item"><span class="history-kind">CYCLE ${x.cycle} / ${esc(x.kind)}</span>${esc(campaignLogText(x))}</div>`).join('')}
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
 return line.replace(/\/turn\b/g,'/month').replace(/\bnext cycle\b/g,'next month').replace(/\bcycle (\d+)/g,'month $1');
}
// A retained campaign log entry without a 'CYCLE N //' or repeated kind prefix
// (the month and kind are shown beside it), in the same wording as the results.
function campaignLogText(entry){const text=String(entry.text),kind=String(entry.kind||'')+' // ';return resolutionReadable((kind!==' // '&&text.startsWith(kind)?text.slice(kind.length):text).replace(/^CYCLE \d+ \/\/ /,''))}
function resolutionLineMarkup(v,text,index){
 const markup=announcementResolutionMarkup(v,text,index);
 return markup===esc(text)?esc(resolutionReadable(text)):markup;
}
// Own-bank headline figures for the month just resolved, from the same records
// as This month and the scoreboard.
function resolutionSummaryMarkup(v){
 if(!v.me?.stats)return '';
 const cycle=v.gameOver?v.cycle:v.cycle-1,report=v.me.operatingReport,before=(v.trend||[]).find(t=>t.cycle===cycle-1);
 const change=(now,old)=>Number.isFinite(old)?(now>=old?'+':'')+money(now-old)+' this month':'';
 const items=[['Operating profit',report?.cycle===cycle?overviewDollars(report.profit):'Unavailable','After all monthly costs'],
  ['Deposits',money(v.me.stats.deposits),change(v.me.stats.deposits,before?.meDeposits)],
  ['Loans',money(v.me.stats.loans),change(v.me.stats.loans,before?.meLoans)],
  ['Capital ratio',Number(v.me.capitalRatio).toFixed(1)+'%',v.me.capitalTier?.short||''],
  ['Enterprise value',Number(v.me.score).toFixed(1),v.rival?'Rival '+Number(v.rival.score).toFixed(1):'']];
 return '<dl class="resolution-summary">'+items.map(([label,value,note])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd>${note?`<small>${esc(note)}</small>`:''}</div>`).join('')+'</dl>';
}
// Lines grouped by who they concern: the bank a line starts with, else the bank
// it names (outside competitors winning back your deposits). Announcements and
// your bank stay open; one group needs no headings.
function resolutionListMarkup(v,lines){
 const mine=test=>!!v.me&&(test(v.me.name)||test('Your ')),theirs=test=>!!v.rival&&test(v.rival.name);
 const groups=[['Announcements',true,[]],['Your bank',true,[]],[v.rival?.name||'Rival bank',false,[]],['Market & economy',false,[]]];
 lines.forEach((text,index)=>{
  const markup=resolutionLineMarkup(v,text,index),announcement=markup!==esc(resolutionReadable(text));
  const group=announcement?0:mine(text.startsWith.bind(text))?1:theirs(text.startsWith.bind(text))?2:mine(text.includes.bind(text))?1:theirs(text.includes.bind(text))?2:3;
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
 if(gameOverlayReturnFocus?.isConnected&&!gameOverlayReturnFocus.disabled)gameOverlayReturnFocus.focus();
 gameOverlayReturnFocus=null;
}
function gameOverlayKey(event) {
 const privacy=!$('#privacyScreen').classList.contains('hidden'),button=privacy?$('#privacyContinue'):!$('#resolutionScreen').classList.contains('hidden')?$('#resolutionContinue'):null;
 if(button&&event.key==='Tab'){event.preventDefault();button.focus()}
 // Escape closes results like Continue. The privacy handoff needs a deliberate click.
 if(button&&!privacy&&event.key==='Escape'){event.preventDefault();button.click()}
}
function maybeResolution(v){if(v.resolutionId>lastResolutionId&&v.resolution.length){lastResolutionId=v.resolutionId;showResolution(v)}}
// Opens the latest month's results; also used to review the final month from the ending screen.
function showResolution(v){$('#resolutionTitle').textContent=`MONTH ${v.gameOver?v.cycle:v.cycle-1} RESULTS`;$('#resolutionSummary').innerHTML=resolutionSummaryMarkup(v);$('#resolutionList').innerHTML=resolutionListMarkup(v,resolutionDisplayLines(v));$('#resolutionContinue').textContent=v.gameOver?'[ SEE FINAL STANDINGS ]':`[ CONTINUE TO MONTH ${v.cycle} ]`;openGameOverlay('#resolutionScreen','#resolutionTitle')}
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
async function submitPlan(){try{const v=currentView();requireDepartmentPeer(v);validateFacilitySubmission(v,draft);if(!planReady(v))throw Error('Complete the focus, decision, and staff allocation first.');const plan=JSON.parse(JSON.stringify(draft)),oldCycle=v.cycle;if(p2pRole==='guest'){if(gh.active){const session=gh,sourceView=view;if(await ghCommitPlan(plan)===false||gh!==session||!session.active||view!==sourceView||view.cycle!==oldCycle)return}else send(turnMessage('plan',{plan}));view.me.submitted=true;render();$('#submitMsg').textContent=gh.active?'SEALED COMMITMENT SENT // PLAN REVEALS AFTER RIVAL LOCKS':'PLAN SENT // WAITING FOR HOST CONFIRMATION';clearTimeout(planAckTimer);const ackMs=gh.active?30000:lan.active?18000:10000;planAckTimer=setTimeout(()=>{planAckTimer=null;if(view&&view.me&&view.me.submitted){if(gh.active){ghCheckpoint();$('#submitMsg').textContent='DELIVERY DELAYED // Your sealed plan is retained and queued. Keep this tab open; use RETRY REPOSITORY LINK. Do not submit a different plan.';setConnection('REPOSITORY DELAYED // SEALED PLAN RETAINED','warn');return}view.me.submitted=false;ghPendingPlan=null;render();$('#submitMsg').textContent='THE HOST NEVER CONFIRMED THIS PLAN. Check the connection status and mark Ready again.';const label=gh.active?'REPOSITORY LINK':lan.active?'LAN LINK':'DIRECT LINK';setConnection(`${label} UNCONFIRMED // The host did not acknowledge the plan.`,'bad')}},ackMs);return}E.submit(game,seat,plan);if(['p2p','lan'].includes(game.mode)){syncPeers();return}saveLocal();if(game.mode==='hotseat'){if(game.cycle===oldCycle&&!game.gameOver)showPrivacy(1-seat,`PASS COMPUTER TO ${game.players[1-seat].name}`,`${game.players[seat].name}'s operating plan is sealed.`);else showPrivacy(0,game.gameOver?'FINAL RESULTS READY':`CYCLE ${oldCycle} RESOLVED`,game.gameOver?'Pass the computer back to Institution One.':'Pass the computer back to Institution One to review the simulation.')}else render()}catch(e){$('#submitMsg').textContent=e.message}}
function recallPlan(){try{requireDepartmentPeer(currentView());if(p2pRole==='guest'){send(turnMessage('recall'));if(gh.active&&ghPendingPlan){ghPendingPlan.recallRequested=true;ghCheckpoint()}clearTimeout(planAckTimer);planAckTimer=null;$('#submitMsg').textContent='RECALL REQUESTED // WAITING FOR HOST CONFIRMATION';return}const other=game.players[1-seat];if(game.players[seat].submitted&&!other.submitted)game.players[seat].submitted=null;if(['p2p','lan'].includes(game.mode))syncPeers();else{saveLocal();render()}}catch(e){toast(e.message)}}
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
  const card=(p,id)=>{const f=v.final[id],m=f.mandate;return`<div class="final-card"><h3>${bankIdentityMarkup(p,{seat:p.id===v.me.id?0:1,size:'large',showName:true})}</h3><div>MARKETS CONTROLLED: <b>${f.markets}</b></div><div>CAPITAL RATIO: <b class="${tierClass(p.capitalTier.key)}">${p.capitalRatio.toFixed(1)}% // ${esc(p.capitalTier.short)}</b></div><div>CUMULATIVE EARNINGS: <b>${money(f.earnings)}</b></div><div>CAREER MILESTONES: <b>${f.achievements}</b></div><div>BASE VALUE: <b>${f.base}</b></div><div>MANDATE: <b>${esc(m.name)}</b></div><div class="small">${esc(m.desc)}</div><div class="${m.achieved?'good':'bad'}">${m.achieved?`ACHIEVED +${m.bonus}`:'NOT ACHIEVED'}</div><div style="margin-top:8px">FINAL VALUE: <b>${f.total}</b></div></div>`};$('#finalCards').innerHTML=card(v.me,v.me.id)+card(v.rival,v.rival.id);const solo=typeof game!=='undefined'&&game?.mode==='ai';$('#rematchBtn').disabled=v.rematchReady;$('#rematchBtn').textContent=v.rematchReady?'[ REMATCH REQUEST FILED ]':solo?'[ REMATCH ]':'[ REQUEST REMATCH ]';$('#finalReviewBtn').hidden=!v.resolution?.length;renderFinalReports(v);$('#rematchStatus').textContent=v.rematchReady&&!v.rivalRematchReady?'Waiting for rival authorization.':v.rivalRematchReady&&!v.rematchReady?'Rival requested a rematch.':''}
// Expanded already rendered its selected inspector; legacy navigation would reset it on peer updates.
const renderBase=render;render=function(){renderBase();const v=currentView();if(!v||v.gameOver||expandedInterfaceEnabled(v))return;setWorkspaceTab(workspaceTab);renderCompetitiveActions(v);renderThreatBoard(v);$('#maxCycles').textContent='∞';$('#scopeName').textContent=scopeHeadline(v);$('#scopeName').title=scopeHeadlineTitle(v);const pressure=v.buyoutPressure||[0,0];if(v.act.key==='consolidation'&&(pressure[0]||pressure[1]))$('#unlockText').textContent+=` // TAKEOVER POSITION: ${pressure[0]?`YOU ${pressure[0]}/2`:`RIVAL ${pressure[1]}/2`}`;if(v.consolidationStalemate)$('#unlockText').textContent+=` // FRANCHISE AUCTION ${Math.min(8,v.consolidationStalemate)}/8`}
const renderFinalBase=renderFinal;renderFinal=function(v){
 renderFinalBase(v);const winner=v.winnerId?(v.winnerId===v.me.id?v.me.name:v.rival.name):'';
 if(v.endReason==='buyout'){$('#winnerText').textContent=`${winner} ${v.regionalEconomyVersion===1?'WON THE BANK CONTROL CONTEST.':'COMPLETED A HOSTILE BUYOUT AND ABSORBED THE RIVAL FRANCHISE.'}`;$('#endingNote').textContent='A sustained takeover position ended the contest under this campaign’s control rules.'}
 else if(v.endReason==='domination'){$('#winnerText').textContent=`${winner} DROVE THE RIVAL OUT OF EVERY OPERATING MARKET.`;$('#endingNote').textContent='The campaign ended through total market domination—not an arbitrary cycle limit.'}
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
