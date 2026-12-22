function tierClass(key){return key==='strong'?'good':key==='watch'?'warn':'bad'}
function ownerLabel(share){return share>=55?['YOU CONTROL','me']:share<=45?['RIVAL CONTROLS','rival']:['CONTESTED','contested']}
// City districts sit on a four-column grid (x 14/38/62/86) with rows 25 points
// apart (cards are drawn 7 points lower), so neighbouring cards stay apart
// wherever the map is drawn (761px and wider) and the bottom-left corner stays
// free for the map caption.
const MAP_POSITIONS={downtown:[14,30],northside:[38,5],industrial:[14,55],suburbs:[38,42],county_seat:[62,30],university:[62,5],metro_core:[62,55],state_capital:[86,30],agricultural:[38,80],innovation:[86,55],logistics:[62,80],resort:[86,80]};
function mapPosition(key,t){const regional={downtown:[22,25],northside:[43,17],industrial:[25,64],suburbs:[55,52],county_seat:[77,68],university:[77,28]};return(t&&t.region?regional[key]:null)||MAP_POSITIONS[key]||[50,50]}
const MAP_LINKS=[['downtown','northside'],['downtown','industrial'],['downtown','suburbs'],['northside','university'],['suburbs','county_seat'],['industrial','agricultural'],['county_seat','state_capital'],['county_seat','metro_core'],['university','innovation'],['metro_core','innovation'],['metro_core','logistics'],['agricultural','logistics'],['logistics','resort'],['innovation','resort'],['state_capital','innovation']];
function unassigned(v){return v.me.stats.staff-Object.values(draft.allocation).reduce((a,b)=>a+b,0)}
function planReady(v){return !!draft.focus&&!!draft.decision&&unassigned(v)===0}
function renderCompetitiveActions(v){
 const quote=E.planBudget(v.me,draft,v),call=executiveCallPayment(v),rival=v.competitiveActions[v.rival.lastCompetitiveAction]||v.competitiveActions.none;
 // Replacing a competitive action frees the cost of the current one.
 const room=(quote.discretionaryRemaining??quote.remaining)+quote.action;
 const coreLimit=v.me.researchProgramVersion&&!v.me.financialGroup?planSpendingLimit(v,draft,quote):null;
 $('#competitiveBrief').innerHTML=`<div><span>FOCUS MARKET</span><b>${esc(v.territories[draft.focus].name)}</b></div><div><span>PLANNED SPEND · FROM SPENDING ROOM</span><b>${money(quote.total)}${coreLimit?' of $'+coreLimit.available.toLocaleString('en-US')+' '+coreLimit.name:''}</b><div class="micro muted">Action ${money(quote.action)} · Initiatives ${money(quote.projects)} · Research ${money(quote.research)} · Recruiting ${money(quote.recruiting)}${call?` · Executive call ${money(call)} paid on resolution, outside spending room`:''}</div></div><div><span>LAST RIVAL ACTION</span>${v.cycle>1?`<b>${esc(rival.name)}</b><div class="micro muted">Revealed when last month resolved; this month’s stays hidden until both lock</div>`:`<b>None revealed yet</b><div class="micro muted">Revealed after each month resolves</div>`}</div>`;
 $('#competitiveActions').innerHTML=Object.entries(v.competitiveActions).map(([key,a])=>{
  const selected=draft.competitiveAction===key,poor=key!=='none'&&a.cost>room;
  const influence=a.minInfluence&&v.me.stats.influence<a.minInfluence,disabled=v.me.submitted||!!v.gameOver||(!selected&&(poor||influence));
  const why=poor?(coreLimit?'Over the '+coreLimit.name+' by $'+(a.cost-room).toLocaleString('en-US')+'. Reduce another commitment first.':quote.discretionaryRemaining!==undefined?'Not enough optional spending room after existing obligations. Reduce another optional commitment first.':'Not enough uncommitted cash. Reduce another commitment first.'):influence?`Requires ${a.minInfluence} influence.`:a.desc;
  return`<button type="button" class="competitive-action ${selected?'selected':''}" data-competitive-action="${key}" ${disabled?'disabled':''}><span class="action-head"><span>${esc(a.name)}</span><span>${money(a.cost)}</span></span><span class="action-meta">${esc(a.kind.toUpperCase())} · COUNTER: ${esc(a.counter)}</span><span class="action-meta">${esc(why)}</span></button>`}).join('');
 const guarded=v.me.departmentOffice||coreLimit,campaign=guarded?(game||view):null,signature=guarded?JSON.stringify(draft):null;
 $$('[data-competitive-action]').forEach(b=>b.addEventListener('click',()=>{
  const key=b.dataset.competitiveAction;
  if(guarded){
   const now=currentView();
   if(!now||now.me.id!==v.me.id||now.cycle!==v.cycle||(game||view)!==campaign||JSON.stringify(draft)!==signature||now.me.submitted||now.gameOver)return;
   const action=now.competitiveActions[key];if(!action)return;
   const current=E.planBudget(now.me,draft,now),selected=key===draft.competitiveAction;
   if(!selected&&key!=='none'&&((current.discretionaryRemaining??current.remaining)+current.action-action.cost<0||(action.minInfluence&&now.me.stats.influence<action.minInfluence)))return;
  }
  draft.competitiveAction=key;renderProjects(v);renderReady(v)
 }))
}

function renderMarketOwnership(v){
 if(!v.marketOwnership)return '';
 const report=v.me.marketReport;
 const exact=n=>(n<0?'−':'')+'$'+Math.abs(Math.round(n)).toLocaleString();
 const ownership='<details class="regional-economics"><summary>LOCAL CUSTOMER FRANCHISES · FOUR-WAY DEPOSIT OWNERSHIP</summary><p class="micro">These are actual deposit balances, not map influence. Organic recruitment draws from finite community-bank and credit-union books; withdrawals return balances. Relationship categories may overlap and are not unique population counts.</p><div class="table-scroll"><table class="regional-table"><thead><tr><th>Market</th><th>You</th><th>Rival</th><th>Community bank</th><th>Credit union</th><th>Your households / businesses</th></tr></thead><tbody>'+Object.entries(v.marketOwnership).map(([key,m])=>'<tr><td>'+esc(v.territories[key].name)+'</td><td>'+money(m.me)+' ('+(100*m.me/m.total).toFixed(1)+'%)</td><td>'+money(m.rival)+'</td><td>'+money(m.community)+'</td><td>'+money(m.union)+'</td><td>'+integer(v.me.marketBook.markets[key].customers)+' / '+integer(v.me.marketBook.markets[key].business)+'</td></tr>').join('')+'</tbody></table></div></details>';
 if(!report)return ownership+'<p class="micro">Regional operating contribution appears after the first month.</p>';
 const regions=Object.values(v.regions).map(region=>{const rows=region.markets.map(k=>report.rows[k]),sum=field=>rows.reduce((n,r)=>n+r[field],0);return '<tr><td>'+esc(region.name)+'</td><td>'+exact(sum('income'))+'</td><td>'+exact(sum('funding'))+'</td><td>'+exact(sum('credit'))+'</td><td>'+exact(sum('facility'))+'</td><td>'+exact(sum('contribution'))+'</td></tr>'}).join('');
 return ownership+'<details class="regional-economics"><summary>REGIONAL OPERATING CONTRIBUTION · CYCLE '+report.cycle+'</summary><p class="micro">Management allocation: deposit income/funding cost follow post-operation deposit balances; loan income/losses follow loan balances; commercial income follows relationship mix. Local facility expense includes efficiency. Central includes shared payroll, retail advertising, treasury/other income, event effects and rounding. This is allocated operating contribution, not audited standalone branch profit; project spend and funding-sale losses are outside operating profit.</p><div class="table-scroll"><table class="regional-table"><thead><tr><th>Region</th><th>Allocated income</th><th>Funding</th><th>Credit losses</th><th>Facilities</th><th>Contribution</th></tr></thead><tbody>'+regions+'</tbody></table></div><p class="micro">Central / shared: '+exact(report.central)+' · Regional + central = reported operating profit '+exact(report.profit)+'.</p></details>';
}
function renderBranchEconomics(v){
 if(!v.me.regionalOperations)return '';
 const metrics=E.regionalBranchMetrics(v.me);
 return '<details class="regional-economics"><summary><b>BRANCH OPERATING NETWORK</b></summary><p class="micro">Monthly onboarding capacity is a throughput limit, not a finite customer pool or a forecast of actual demand. Facility cost excludes shared staff, funding and credit losses. Market influence is not deposit ownership.</p><div class="table-scroll"><table class="regional-table"><thead><tr><th>Market / sector</th><th>Offices</th><th>Monthly facility cost</th><th>Deposit / loan capacity</th><th>Service / automation</th><th>Entry cost</th></tr></thead><tbody>'+metrics.rows.map(r=>'<tr><td>'+esc(r.name)+'<br><span class="micro">'+esc(r.sector)+'</span></td><td>'+r.offices+'</td><td>'+money(r.expense)+'</td><td>'+money(r.depositCapacity)+' / '+money(r.loanCapacity)+'</td><td>'+r.service+'/2 · '+r.automation+'/2</td><td>'+money(E.projectCost({...v.me,focus:r.key},E.PROJECTS.branch))+'</td></tr>').join('')+'</tbody></table></div><p class="micro">Network facility cost: '+money(metrics.expense)+' before efficiency modifiers. Central online servicing adds $100K monthly capacity for each balance type. Upgrades and office consolidation are in Operations → Operating Initiatives; select the target market first.</p></details>';
}
function renderRegionSummary(v){
 if(v.campaignRulesVersion!==1)return '';
 return renderMarketOwnership(v)+renderBranchEconomics(v)+`<div class="region-summary">${Object.entries(v.regions).map(([id,r])=>{const markets=r.markets.map(k=>v.territories[k]),mine=markets.reduce((n,t)=>n+t.branches[0],0),rival=markets.reduce((n,t)=>n+t.branches[1],0),share=markets.reduce((n,t)=>n+t.shares[0],0)/markets.length;return `<div><b>${esc(r.name)}</b><div class="micro">${markets.map(t=>esc(t.name)).join(' · ')}</div><div class="micro">Offices YOU ${mine} / RIVAL ${rival} · Average ${v.marketEconomyVersion===1?'influence':'market share'} ${share.toFixed(1)}%</div></div>`}).join('')}</div>`;
}
function renderBalanceSheet(v){
 if(!v.me.accounting)return '';
 const book=v.me.accounting,a=book.accounts,position=E.AccountingPrototype.check(book);
 const rows=[['Cash',a.cash],['Loans',a.loans],['Securities',a.securities]];
 if(book.version>=2)rows.push(['Corporate receivables',a.receivables]);
 rows.push(['Total assets',position.assets],['Customer deposits',a.deposits],['Emergency debt',a.emergencyDebt]);
 if(book.version>=3)rows.push(['Unpaid operating obligations',a.payables]);
 rows.push(['Equity',position.equity],['Liabilities + equity',position.liabilities+position.equity]);
 const journal=book.journal.slice(-8).reverse().map(e=>`${esc(e.source)} · cash ${money(e.changes.cash||0)} · equity ${money(e.changes.equity||0)}${book.version>=2?' · receivables '+money(e.changes.receivables||0):''}${book.version>=3?' · payables '+money(e.changes.payables||0):''}`).join('<br>');
 return `<h3>RECONCILED BANK ACCOUNTS</h3><div class="report-grid">${rows.map(([label,n])=>`<div><span>${label}</span><b>${money(n)}</b></div>`).join('')}</div><p class="micro">Assets − liabilities − equity: ${money(position.residual)}. Retained earnings: ${money(book.retainedEarnings)}. Spending and credit losses are included in equity.</p>${book.version>=2?'<p class="micro">Receivables are amounts owed by corporate clients, not spendable cash. Collecting them replaces receivables with cash; it does not earn the same income again.</p>':''}${book.version>=3?'<p class="micro">Unpaid operating obligations are already expensed liabilities. Paying them reduces cash and payables without charging profit again.</p>':''}<details><summary>Latest accounting entries</summary><div class="micro">${journal}</div></details>`;
}
function renderDepositProducts(v){
 const d=E.depositSummary(v.me,v.economy?{economy:v.economy}:null);if(!d)return '';if(v.me.retailLifecycle)return renderRetailBook(v,d);
 return '<details class="regional-economics" id="depositProducts"><summary>DEPOSIT PRODUCTS · Funding cost '+money(d.interest)+' / month</summary><p class="micro">High-yield savings guarantees its quoted rate for six monthly turns. Customers can still leave; this is not a locked CD. At expiry, balances renew into your selected retail product. Other accounts reprice monthly. Switching products does not cancel outstanding guarantees. Locked six-month deposits are separate contracts governed by the term-funding controls; they cannot leave before maturity.</p><div class="table-scroll"><table class="regional-table"><thead><tr><th>Existing product</th><th>Balances</th><th>Interest / annualized rate</th><th>Fees</th><th>Servicing</th><th>Guarantees / expiring next month</th></tr></thead><tbody>'+Object.entries(d.rows).map(([k,r])=>'<tr><td>'+esc(k==='term'?'Locked six-month deposits':E.PRODUCT_PORTFOLIOS.retail.options[k].name)+'</td><td>'+money(r.principal)+'</td><td>'+money(r.interest)+' / '+(r.principal?(r.interest/r.principal*1200).toFixed(2)+'%':'—')+'</td><td>'+money(r.fees)+'</td><td>'+money(r.service)+'</td><td>'+money(r.guaranteed)+' / '+money(r.renewing)+'</td></tr>').join('')+'</tbody></table></div><p class="micro">Current-book monthly estimate, before new customers and funding changes. Fees and servicing use customers allocated proportionally to product balances; these are not measured account segments. Deposits no longer generate automatic balance-based income. Lending and securities must earn the funding spread.</p></details>';
}
function renderFundingCovenant(v){
 const f=E.fundingPosition(v.me);if(!f)return '';
 return '<details class="regional-economics" id="fundingCovenant"><summary>EMERGENCY FUNDING · Debt '+money(f.debt)+' · Limit '+money(f.limit)+' · Excess '+money(f.excess)+' · Breach months '+f.streak+'/3</summary><p class="micro">Limit = 5% of deposits + 50% of positive equity, minimum $250K. Required payments may use bridge debt above the limit; three consecutive month-end breaches trigger resolution. Excess debt blocks new discretionary spending and weakens deposit retention.</p><p class="micro">Recovery: Build Liquidity repays debt from cash above 2% of deposits; Balanced keeps 5%, Reinvest keeps 8%. Principal repayments and retained profits help recovery. Existing obligations still execute. This is a game covenant, not a regulatory formula.</p></details>';
}
function renderCreditBook(v){
 if(!v.me.creditBook)return '';
 const c=E.creditSummary(v.me),fmt=n=>(Math.round(n)<0?'−':'')+'$'+Math.abs(Math.round(n)).toLocaleString(),bands=[[1,12],[13,36],[37,120]];
 return '<details class="regional-economics" id="creditLifecycle" open><summary>CREDIT BOOK · CASH RETURNS OVER TIME</summary><p class="micro">New mortgages amortize over 120 monthly turns, middle-market loans over 48, and consumer loans over 24. Product and underwriting choices apply to new loans; existing loans keep their fixed yield and origination risk. Current economic conditions and servicing controls still affect losses.</p><div class="table-scroll"><table class="regional-table"><thead><tr><th>Existing product</th><th>Principal outstanding</th><th>New-loan term</th></tr></thead><tbody>'+Object.entries(c.products).map(([k,n])=>'<tr><td>'+esc(E.creditProductOptions(v.me)[k].name)+'</td><td>'+fmt(n)+'</td><td>'+(E.CREDIT_TERMS[k]||E.creditProductOptions(v.me)[k].months)+' months</td></tr>').join('')+'</tbody></table></div><p class="micro"><b>Next scheduled principal: '+fmt(c.nextPrincipal)+'</b> · Weighted remaining term: '+c.weightedMonths.toFixed(1)+' months. Principal returns to cash, not profit; replacing maturing loans requires lending capacity and funding.</p><p class="micro">'+bands.map(([lo,hi])=>lo+'–'+hi+' months remaining: '+fmt(v.me.creditBook.cohorts.filter(x=>x.remaining>=lo&&x.remaining<=hi).reduce((n,x)=>n+x.principal,0))).join(' · ')+'</p><p class="micro muted">'+(v.me.creditPerformance?'Performing principal amortizes; delinquent balances stop paying and remain until cure or resolution. Use the Credit workspace to manage collections.':'Straight-line principal with simplified monthly losses;')+' not a contractual mortgage calculator. Opening loans have staggered 12–48 month remaining terms. New credit mixes take time to replace that book.</p></details>';
}

function departmentForecastIssue(v,plan=draft){
 if(!v.me.departmentFunctions)return '';
 const quote=E.departmentFunctionsQuote(v,v.me,plan);
 return quote.status.eligible?'':quote.status.reason;
}
function departmentForecastNotice(reason){return '<p class="small bad" role="status">Forecast unavailable: '+esc(reason)+'. Review Functions & workload and your staffing allocation. No orders have been changed.</p>';}
function loanBookNotice(v){
 const r=v.me.operatingReport;if(!r||!Number.isFinite(r.loanGrowth)||r.loanGrowth>=0)return '';
 let capacity=null;try{capacity=E.regionalBranchMetrics(v.me).loanCapacity;}catch(e){capacity=null;}
 const shrink=money(Math.abs(Math.round(r.loanGrowth)));
 return '<p class="small bad" role="status"><b>Loan book shrinking.</b> Net operating principal fell by '+shrink+' last month; repayments and credit losses can both contribute'
  +(Number.isFinite(capacity)?'; local origination capacity is '+money(Math.round(capacity))+' against a book of '+money(Math.round(v.me.stats.loans)):'')
  +(v.me.balanceSheetLendingVersion===1?'. Lending bankers also deploy part of the unlent deposit base while loans stay below '+Math.round(E.BALANCE_SHEET_LENDING_RULES.targetLoanToDeposit*100)+'% of deposits, if cash above the reserve allows. Add Lending staff, keep credit administration covered, or open another office, to originate more.</p>'
   :'. Staff your offices for Lending and Operations, or open another office, to originate more.</p>');
}
// Topic panels already provide disclosure; their reports stay open and readable.
function forecastReportSections(html){return html.replace(/<details\b/g,'<section').replace(/<\/details>/g,'</section>').replace(/<summary\b/g,'<h4').replace(/<\/summary>/g,'</h4>');}
let operatingForecastView={owner:null,desk:'bank'};
function renderCoreLoanIncome(v,before,after){
 if(v.campaignRulesVersion===1)return '';
 const signed=n=>(n<0?'−':n>0?'+':'')+money(Math.abs(n));
 const rows=[['Loan interest income',before.loanIncome,after.loanIncome],['Credit losses',-before.chargeoff,-after.chargeoff],['Loan income after credit losses',before.loanIncome-before.chargeoff,after.loanIncome-after.chargeoff]];
 return '<details class="regional-economics" data-core-loan-income><summary>Loan income &amp; principal</summary>'+
  '<p class="small"><b>Existing loan principal: '+money(v.me.stats.loans)+'.</b> This is the balance customers owe, not income earned.</p>'+
  '<table class="forecast-table"><thead><tr><th>Per month</th><th>Current plan</th><th>Your draft</th><th>Change</th></tr></thead><tbody>'+rows.map(([label,current,proposed])=>'<tr><td>'+label+'</td><td>'+signed(current)+'</td><td>'+signed(proposed)+'</td><td>'+signed(proposed-current)+'</td></tr>').join('')+'</tbody></table>'+
  '<p class="micro">The remainder is before shared funding expense, payroll and other bank costs; it is not net lending profit. Interest and credit losses are already included in operating profit above, not additional earnings.</p>'+
  '<p class="micro muted">Net loan production changes principal; it is not income. Core estimates interest on the total loan book using the selected lending product and current economy. It does not track separate loan-type balances or scheduled principal repayments.</p></details>';
}
function renderOperatingPreview(v){
 if(operatingForecastView.owner!==v.me.id)operatingForecastView={owner:v.me.id,desk:'bank'};
 if([6,7,8,9,10].includes(v.financialGroupVersion))renderActualBankOperatingResult(v);
 const basePlan=standingOperatingPlan(v.me);
 const issue=departmentForecastIssue(v,draft)||departmentForecastIssue(v,basePlan);
 if(issue){$('#operatingPreview').innerHTML=renderBalanceSheet(v)+departmentForecastNotice(issue);return;}
 const before=E.operatingPreview(v.me,basePlan,v.economy,v,true);let after,creditNotice='';
 if(v.me.companyCredit&&draft.companyCreditOrders?.length){
  try{const q=E.companyCreditPlanForecast(v,v.me,draft);after=q.funded;creditNotice='<p class="notice"><b>Conditional company-loan forecast</b> · '+money(q.review.principal)+' advances exchange cash for loan assets, not expenses. '+esc(q.assumptions)+'</p>';}
  catch(error){creditNotice='<p class="notice"><b>Company offers excluded from this estimate:</b> '+esc(error.message)+' Review the customer loan queue before submitting.</p>';}
 }
 if(!after)after=E.operatingPreview(v.me,creditNotice?{...draft,companyCreditOrders:[]}:draft,v.economy,v,true);
 const rows=[['Operating profit','profit'],...(v.campaignRulesVersion!==1?[['Loan interest income','loanIncome']]:[]),['Funding expense','fundingCost'],['Credit losses','chargeoff'],['Net organic deposits','depositGrowth'],['Net loan production','loanGrowth']];if(v.me.accounting)rows.push(['Cash after operations','closingCash'],['Equity after operations','closingEquity'],['Funding-sale losses','fundingLoss']);
 const summaryCount=rows.length;
 if(v.me.depositBook)rows.push(['Deposit account fees','depositIncome'],['Deposit interest','depositInterest'],['Deposit servicing','depositServiceCost']);
 if(v.me.relationshipOffers)rows.push(['Existing-customer conversion cost','relationshipOfferCost'],['Existing balances switched (not growth)','relationshipOfferPrincipal']); if(v.me.serviceContracts)rows.push(['Service agreement fees','contractFees'],['Service agreement costs','contractServicing']); if(v.me.retailLifecycle)rows.push(['Retail offer platform costs (included in servicing)','retailPlatformCost']);if(v.me.termFunding)rows.push(['New term subscriptions','termOpened'],['Term renewals','termRenewed'],['Term releases to savings','termReleased']);if(v.me.creditBook)rows.push(['Scheduled principal returned','principalRepaid']);
 if(v.me.onboarding)rows.push(['Onboarding activation expense','onboardingCost'],['Deposits from activated applications (included above)','onboardingDeposits']);
 if(v.me.fundingCovenant)rows.push(['Debt after operations (before treasury repayment)','emergencyDebt'],['Covenant excess after operations','fundingExcess']);
 const signed=n=>(n<0?'−':n>0?'+':'')+money(Math.abs(n));
 const desks={bank:'Overview',income:'Income & loans',hiring:'Hiring impact',drivers:'Growth & limits',commercial:'Commercial banking',books:'Balances & books'},desk=operatingForecastView.desk;
 const fundingRules=(v.campaignRulesVersion===1||v.bankEconomicsVersion===2)?'Exposure = loans + 20% of securities. Funding uses cash, securities (2% haircut), loans (6% base haircut'+(v.me.creditPerformance?' plus aging-based distress discount':'')+'), then emergency debt (1% monthly). Securities earn the policy rate / 12.':v.fundingRulesVersion===2?'Capital ratio uses loan exposure; deposits are funding liabilities. Emergency debt: '+money(v.me.stats.emergencyDebt||0)+' at 1% per month, included in the forecast. Surplus cash repays debt after funding needs (reserve: 10% liquid / 5% balanced / 2% reinvest).':'This saved campaign retains its original capital and funding mechanics.';
 const comparison=list=>'<table class="forecast-table"><thead><tr><th>Per month</th><th>Current plan</th><th>Your draft</th><th>Change</th></tr></thead><tbody>'+list.map(([label,key])=>'<tr><td>'+label+'</td><td>'+money(before[key])+'</td><td>'+money(after[key])+'</td><td>'+signed(after[key]-before[key])+'</td></tr>').join('')+'</tbody></table>';
 $('#operatingPreview').innerHTML=creditNotice+'<div class="workbench-toolbar" role="group" aria-label="Forecast views">'+Object.entries(desks).map(([key,label])=>'<button class="btn" type="button" data-forecast-view="'+key+'" aria-pressed="'+(desk===key)+'">'+label+'</button>').join('')+'</div>'+
  '<div data-forecast-panel="drivers"'+(desk!=='drivers'?' hidden':'')+'>'+(desk==='drivers'?renderForecastDrivers(v):'')+'</div>'+
  '<div data-forecast-panel="hiring"'+(desk!=='hiring'?' hidden':'')+'>'+(desk==='hiring'?renderHiringImpact(v):'')+'</div>'+
  '<div data-forecast-panel="books"'+(desk!=='books'?' hidden':'')+'><h3>FUNDING RULES &amp; BOOKS</h3><p class="small">'+fundingRules+'</p>'+forecastReportSections(renderBalanceSheet(v)+loanBookNotice(v)+renderFundingCovenant(v)+renderDepositProducts(v)+renderCreditBook(v))+'</div>'+
  '<div data-forecast-panel="bank"'+(desk!=='bank'?' hidden':'')+'><h3>OPERATING PREVIEW</h3><p class="micro muted">Same economy, current facilities. Compares existing policies with your draft; excludes executive events, rival actions, opportunities, regulatory asset sales, and new project completions. Growth &amp; limits shows what each project adds once complete, which limit holds growth back, and what your research contributes. Pilot forecasts include funding sales needed for their own projected flows.</p>'+comparison(rows.slice(0,summaryCount))+renderCommercialSnapshot(v,after.commercial)+'<p class="micro muted">Research and new hires affect future months. Profit is not the same as the change in cash. Open Income &amp; loans for the detailed statements, or Hiring impact to compare assignments.</p></div>'+
  '<div data-forecast-panel="income"'+(desk!=='income'?' hidden':'')+'>'+forecastReportSections(renderBankIncomeStatement(v,before,after)+renderCoreLoanIncome(v,before,after)+renderLoanProductionBreakdown(before,after)+renderIncomeReview(v,before,after)+(rows.length>summaryCount?'<section><h4>Funding, product and servicing breakdown</h4>'+comparison(rows.slice(summaryCount))+'</section>':''))+'</div>'+
  '<div data-forecast-panel="commercial"'+(desk!=='commercial'?' hidden':'')+'>'+forecastReportSections(renderIncomeReview(v,before,after,'commercial')+renderCommercialForecast(v,before.commercial,after.commercial))+'</div>';
 renderBankRecovery(v);
 bindIncomeServicingAction(v);
 const identity=game||view,owner=v.me.id,cycle=v.cycle;
 $$('[data-forecast-view]').forEach(button=>button.addEventListener('click',()=>{
  const now=currentView(),key=button.dataset.forecastView;if(!now||(game||view)!==identity||now.me.id!==owner||now.cycle!==cycle||!Object.hasOwn(desks,key))return;
  operatingForecastView.desk=key;
  if(key==='drivers'){const panel=$('[data-forecast-panel="drivers"]');if(panel&&!panel.innerHTML)panel.innerHTML=renderForecastDrivers(now);}
  if(key==='hiring'){const panel=$('[data-forecast-panel="hiring"]');if(panel&&!panel.innerHTML)panel.innerHTML=renderHiringImpact(now);}
  $$('[data-forecast-panel]').forEach(panel=>panel.hidden=panel.dataset.forecastPanel!==key);
  $$('[data-forecast-view]').forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.forecastView===key)));
  if(button.closest?.('.commercial-snapshot'))$('#commercialForecastTitle')?.focus?.();
 }));
 renderActualBankOperatingResult(v);
}
function renderCommercialSnapshot(v,commercial){
 if(!commercial)return '';
 const change=n=>(n>0?'+':n<0?'−':'')+money(Math.abs(n));
 const depositReport=v.me.commercialAccounts?.report;
 const facts=[
  ['Business loans',commercial.businessLoans===null?'Not separately tracked':money(commercial.businessLoans),commercial.businessLoans===null?'These saved rules do not separate the loan book.':change(commercial.businessLoanGrowth)+' estimated net change this month'],
  ['Business deposits',commercial.businessDeposits===null?'Not separately tracked':money(commercial.businessDeposits),commercial.businessDeposits===null?'Total deposits are not a business-only balance.':depositReport?change(depositReport.after-depositReport.before)+' actual change in month '+integer(depositReport.cycle):'Current funded accounts · no completed month yet'],
  ['Treasury services',commercial.treasuryAvailable?money(commercial.treasuryRunRate)+'/month':'Not enabled',commercial.treasuryAvailable?integer(commercial.treasuryServed)+' existing mandates served · before payment risk':'No treasury contracts in these saved rules']
 ];
 return '<section class="commercial-snapshot" aria-label="Business banking at a glance"><h4>Business banking at a glance</h4><div class="decision-facts">'+facts.map(([label,value,note])=>'<div><small>'+label+'</small><b>'+esc(value)+'</b><span class="micro">'+esc(note)+'</span></div>').join('')+'</div><p class="micro muted">These are parts of your bank, not extra balances or income. New account and contract wins are not assumed in the forecast.</p><button type="button" class="btn" data-forecast-view="commercial">Inspect business loans, deposits &amp; treasury</button></section>';
}
function renderCommercialForecast(v,before,after){
 if(!before||!after)return '';
 const delta=(a,b,format)=>(b-a>0?'+':b-a<0?'−':'')+format(Math.abs(b-a));
 const rows=[['Business relationships added','businessGrowth',integer],['Merchant relationships added','merchantGrowth',integer],['Business & merchant fee income','fees',money]];
 if(after.businessLoans!==null)rows.push(['Business loan balance after operations','businessLoans',money],['Net business loan change','businessLoanGrowth',money]);
 if(after.businessDeposits!==null)rows.push(['Business operating deposits · current funded balance','businessDeposits',money]);
 if(after.treasuryAvailable)rows.push(['Treasury mandates served (existing contracts)','treasuryServed',integer],['Treasury service run rate, before payment risk','treasuryRunRate',money]);
 return '<section class="commercial-forecast" aria-labelledby="commercialForecastTitle"><h3 id="commercialForecastTitle" tabindex="-1">COMMERCIAL BANKING · GROWTH &amp; DELIVERY</h3>'+
  '<p class="small">Current relationships: <b>'+integer(v.me.stats.business)+' business</b> · <b>'+integer(v.me.stats.merchant)+' merchant</b>. These are relationship counts, not newly created companies.</p>'+
  '<table class="forecast-table"><thead><tr><th>Monthly estimate</th><th>Current plan</th><th>Your draft</th><th>Change</th></tr></thead><tbody>'+rows.map(([label,key,format])=>'<tr><td>'+label+'</td><td>'+format(before[key])+'</td><td>'+format(after[key])+'</td><td>'+delta(before[key],after[key],format)+'</td></tr>').join('')+'</tbody></table>'+
   (v.me.commercialAccounts?'<p class="small"><b>Business deposits · last completed month:</b> '+(v.me.commercialAccounts.report?delta(v.me.commercialAccounts.report.before,v.me.commercialAccounts.report.after,money)+' net change (month '+integer(v.me.commercialAccounts.report.cycle)+').':'No completed month yet.')+' This is an actual result, not a forecast of winning the next account.</p>':'')+
   '<p class="micro muted">Business loan balances use the actual commercial loan vintages, including production, repayments and losses. New opportunity wins and future treasury bids are not assumed. Commercial fees and treasury fees are already included in bank income; do not add them again.</p>'+
  (after.businessDeposits===null?'<p class="small"><b>Business deposits:</b> not separately tracked in this campaign. Total deposits are not a business-deposit figure. Winning a business relationship or treasury mandate does not automatically create deposits.</p>':'<p class="small"><b>Business operating accounts:</b> actual company cash, included in total bank deposits. Account wins, departures and company cash changes settle at month end and are excluded from this operating-only forecast. Inspect a named Business client to pursue an account and reserve its work; loans and treasury mandates are separate relationships.</p>')+
  (after.businessLoans===null?'<p class="small">This campaign has no product-level loan ledger, so its business loan balance cannot be separated reliably from total loans.</p>':'')+
  (!after.treasuryAvailable?'<p class="small">Treasury contracts are not enabled in these saved rules. Choose Expanded for a new campaign with the commercial service desk.</p>':'<p class="micro muted">Treasury growth comes from winning and retaining mandates with a deployed platform and staffed delivery capacity. The run rate is service revenue, not deposits or guaranteed cash collection.</p>')+'</section>';
}
function renderActualBankOperatingResult(v){
 const actual=v.me.operatingReport;
 const bridge=E.IncomeReview.reconciliation(actual);
 // When the recorded source detail reconciles, name what "other income" actually
 // is. In both current editions it is securities interest (plus billed service
 // contracts in Expanded) with no legacy bonus or unexplained residual, so a
 // single "Other modeled income" line overstated how opaque the result was.
 const statement=actual?E.IncomeReview.statement(actual):null,detail=statement&&statement.available?Object.fromEntries(statement.rows.map(([key,,value])=>[key,value])):null;
 const other=detail?[['Securities interest',detail.securitiesInterest],['Service contract revenue',detail.contractFees],['Legacy modeled bonuses',detail.abstract],['Other unclassified income',detail.unclassified]].filter(([,value],i)=>i===0||Math.abs(value)>=1)
  :actual?[['Other modeled income',actual.otherIncome]]:[];
 const items=actual?[['Loan interest',actual.loanIncome],...(v.me.researchProgramVersion===1&&!actual.depositIncome?[]:[[v.me.depositBook?'Deposit account fees':'Deposit margin (modeled)',actual.depositIncome]]),['Business & merchant fees',actual.commercialIncome],...other,['Funding expense',-actual.fundingCost],['Operating expenses (including payroll & facilities)',-actual.expense],['Credit losses',-actual.chargeoff],...(Math.abs(actual.eventAdjustment||0)>=1?[['Profit event adjustment',actual.eventAdjustment]]:[])]:[];
 if(bridge?.invoiceLoss)items.push(['Corporate invoice losses',-bridge.invoiceLoss]);
 if(bridge?.residual&&(!bridge.reconciled||Math.abs(bridge.residual)>=1))items.push([bridge.reconciled?'Report rounding':'Unreconciled report difference',bridge.residual]);
 if(actual)items.push(['Operating profit',actual.profit]);
 const note=detail?'Operating stage only. Securities interest is earned on the bank\u2019s cash and securities.'+(v.me.depositBook||!actual.depositIncome?'':' Deposit margin is the modeled return on your deposit base; it rises with interest rates and a margin-first pricing policy.')+' Deposits are liabilities, not revenue. Construction, recruitment, funding transfers, and later events are reported separately in the month results.'
  :'Operating stage only. Other modeled income can include earning-asset returns, service fees and legacy abstract bonuses; it is not necessarily all non-interest income. Deposits are liabilities, not revenue. Construction, recruitment, funding transfers, and later events are reported separately in the month results.';
 $('#operatingReport').innerHTML=actual?`<h3>MONTH ${integer(actual.cycle)} · OPERATING RESULT</h3><div class="report-grid">${items.map(([name,value])=>`<div><span>${name}</span><b class="${value<0?'bad':''}">${incomeAmount(name==='Report rounding'||name==='Unreconciled report difference'?value:Math.round(value))}</b></div>`).join('')}</div>${bridge&&!bridge.reconciled?'<p class="bad" role="status">This report does not reconcile. The difference is shown for investigation, not treated as earned income.</p>':''}<p class="micro muted">${note}</p>`:'<p class="micro muted">Complete a month to see the income, expense, and credit-loss breakdown here.</p>';
 if([6,7,8,9,10].includes(v.financialGroupVersion)&&typeof renderBankEarningsBridge==='function')$('#operatingReport').innerHTML+=renderBankEarningsBridge(v);
}

function renderPlanBudget(v){
 const q=E.planBudget(v.me,draft,v);
 if(q.discretionaryRemaining!==undefined){
  const protection=v.me.facilityLifecycle?E.facilityLifecycleProtectedBudget(v.me,draft,q,v):null,spendingRoom=protection?protection.remaining:q.discretionaryRemaining;
  const accrued=v.me.accounting.accounts.payables||0,unfunded=Math.max(0,accrued+q.mandatoryObligations-q.cash);
  $('#planBudget').innerHTML=`<span>Committed · full plan <b>${money(q.total)}</b></span><span>${protection?'Optional spending room after protected reserves':'Optional spending room after this plan'} <b class="${spendingRoom<0?'bad':''}">${money(spendingRoom)}</b></span><span>Existing monthly obligations <b>${money(q.mandatoryObligations)}</b></span><span>Already accrued payables <b>${money(accrued)}</b></span><span>Execution <b class="${q.freeCapacity<0?'warn':''}">${q.load.toFixed(1)} / ${q.capacity.toFixed(1)}</b></span><span>New base payroll <b>${money(q.basePayrollAdded)}/month</b>${v.me.workforce?' + specialist premiums <b>'+money(q.specialistPayrollAdded)+'/month</b>':''}</span>
   ${protection?'<div class="'+(protection.remaining<0?'budget-reserve-warning':'micro muted')+'" role="status">Protected cash reserve '+money(protection.reserve)+' (the higher Workforce or department reserve). '+(protection.remaining<0?'Current optional commitments exceed that protected envelope by '+money(-protection.remaining)+'. Reduce optional commitments or explicitly review Workforce: Bank-wide cash reserve and Leadership &amp; budgets: Common discretionary cash reserve.':'This spending room includes the shared cash reserve, capital limit and existing obligations.')+' Changing a reserve does not add cash.</div>':''}
   ${accrued||unfunded?'<div class="warn" role="status">Obligations remain owed. Already accrued '+money(accrued)+'; unfunded from current cash '+money(unfunded)+'. Unpaid compensation accrues as a liability; it is not forgiven and does not create optional spending money.</div>':''}
   <details><summary>Spending & timing</summary><div>Initiatives ${money(q.projects)} · Research ${money(q.research)} · Reserved training ${money(q.training||0)} · Recruiting ${money(q.recruiting)} · Competition ${money(q.action)} · Leadership ${money(q.departmentLeadership)} · Office conversion ${money(q.facilityConversion||0)}${q.facilityLifecycle!==undefined?' · Facility maintenance + renovation '+money(q.facilityLifecycle):''}${q.departmentFunctions!==undefined?' · Department vendor work '+money(q.departmentFunctions):''} · Product retirement ${money(q.productRetirement||0)} · Advertising ${money(q.advertising||0)} · Relationship conversions ${money(q.relationshipOffers||0)} · Onboarding ${money(q.onboarding||0)}.</div><div>Optional commitments ${money(q.discretionaryCommitments)}; cash room before those commitments ${money(q.discretionaryCashAvailable)}, capital-safe room ${money(q.discretionaryCapitalAvailable)}. Both subtract existing obligations; cash room also subtracts accrued payables.</div><div>Full-plan remaining before accrual ${money(q.remaining)}. Existing compensation may remain payable when cash is insufficient, but new discretionary appointments and spending still require funding. No operating income, event effects or rival actions are assumed here.</div>${q.freeCapacity<0?'<div class="warn">Existing work may stall with this staffing allocation.</div>':''}</details>`;
  return;
 }
 const coreBudget=v.me.researchProgramVersion===1&&!v.me.financialGroup;
 const showLimit=v.campaignRulesVersion===1||coreBudget;
 $('#planBudget').innerHTML=`<span>Committed <b>${money(q.total)}</b></span><span>${showLimit?'Available within cash / capital limits':'Uncommitted cash'} <b class="${q.remaining<0?'bad':''}">${money(q.remaining)}</b></span><span>Execution <b class="${q.freeCapacity<0?'warn':''}">${q.load.toFixed(1)} / ${q.capacity.toFixed(1)}</b></span><span>New base payroll <b>${money(q.basePayrollAdded)}/month</b>${v.me.workforce?' + specialist premiums <b>'+money(q.specialistPayrollAdded)+'/month</b>':''}</span><details><summary>Spending & timing</summary><div>Initiatives ${money(q.projects)} · Research ${money(q.research)}${v.me.workforce?' · Reserved training '+money(q.training):''} · Recruiting ${money(q.recruiting)} · Competition ${money(q.action)}${v.me.productPrograms?' · Product retirement '+money(q.productRetirement):''}${v.me.advertising?' · Advertising '+money(q.advertising):''}${v.me.relationshipOffers?' · Existing-customer conversions (ceiling) '+money(q.relationshipOffers):''}${v.me.onboarding?' · Onboarding activation (ceiling) '+money(q.onboarding):''}.</div>${showLimit?`<div>Capital-safe spending limit ${money(q.capitalBudget)}: preserves an 8% current exposure reserve. Discretionary spending is expensed, not capitalized.</div>`:''}<div>${coreBudget?'Spending room':'Uncommitted cash'} excludes operating income, expenses, event effects, and rival actions. New bankers and capability benefits apply from the next month; payroll shown before efficiency adjustments.</div>${q.freeCapacity<0?'<div class="warn">Existing work may stall with this staffing allocation.</div>':''}</details>`;
}
// The public forecast covers rival threats and severe capital distress. Add the
// bank's own Enhanced supervision and a wide value deficit, and title the
// engine's empty-forecast line ("POSITION STABLE") as "no rival threat" rather
// than calling the bank safe. Other stable items (rules reminders) keep their titles.
function competitiveSignals(v){
 const items=(v.competitiveForecast||[]).map(x=>x.title==='POSITION STABLE'?{...x,title:'NO RIVAL THREAT VISIBLE',text:String(x.text).replace('No immediate franchise-level threat is visible.','No visible rival move threatens your franchise.')}:x),own=[],tier=v.me.capitalTier,gap=Number(v.rival?.score)-Number(v.me.score);
 if(tier?.key==='watch')own.push({severity:'watch',title:'YOUR POSITION · '+tier.name,text:'Capital ratio '+Number(v.me.capitalRatio).toFixed(1)+'%. '+tier.text});
 if(gap>0&&gap>=Math.abs(Number(v.rival.score))*0.1)own.push({severity:'watch',title:'YOUR POSITION · TRAILING ON VALUE',text:'The rival leads by '+gap.toFixed(1)+' enterprise value.'});
 return own.concat(items);
}
function renderThreatBoard(v){$('#threatBoard').innerHTML=competitiveSignals(v).map(x=>`<div class="threat-line ${x.severity==='stable'?'':esc(x.severity)}"><b>${esc(x.title)}</b><div>${esc(x.text)}</div></div>`).join('')}
// Core header: the Expanded header's "Available to spend" (cash left after this
// month's planned commitments and protected reserves).
function coreSpendingRoom(v){return bankFinancialOverview(v,monthlyPlanReview(v)).room;}
// The selected executive response is paid when the call resolves. It is quoted
// beside the spending room, never deducted from it.
function executiveCallPayment(v){
 if(!draft?.decision||!v.event)return 0;
 try{return Math.max(0,Number(E.decisionQuote(v.me,v.event,draft.decision).paid)||0);}catch(error){return 0;}
}
function renderCoreSpendable(v){
 const el=$('#mySpendable');if(!el)return;
 try{const room=coreSpendingRoom(v),call=executiveCallPayment(v);el.textContent=Number.isFinite(room)?money(room):'Unavailable';el.className=room<0?'bad':'';el.title='Cash left after this month’s planned commitments and protected reserves'+(call?'. The executive call’s '+money(call)+' is paid when the call resolves and is not deducted here':'');}
 catch(error){el.textContent='Unavailable';el.className='';el.title=error.message;}
}
// The capital figure turns amber before the ratio crosses its tier floor, and
// its title names the threshold and what follows it.
function renderCoreCapital(v){
 let spend=0;try{spend=monthlyPlanReview(v).quote?.total||0;}catch{}
 const c=capitalCushion(v,spend),tier=v.me.capitalTier,near=!!c?.near,cls=tier.key==='strong'&&near?'warn':tierClass(tier.key);
 const title=c?c.plain(tier.name)+(near?' · below '+c.floor.toFixed(1)+'%: '+c.plain(c.below.name)+'. '+c.below.text:''):'';
 for(const id of ['#myCapital','#myTier']){$(id).title=title;}
 $('#myCapital').className=cls;$('#myTier').textContent=tier.short+(near?' · NEAR '+c.floor.toFixed(1)+'%':'');$('#myTier').className='micro '+cls;
}
// Core panels rebuild their markup after a press (steppers, executive options,
// competitive actions, project cards). Put keyboard focus back on the same
// logical control, or its enabled partner, instead of leaving it on <body>.
// Registered in the capture phase, before the handler detaches the button.
// A selector that finds the same logical control after its markup is rebuilt:
// its id, or its tag plus every data-* attribute. Empty when it has neither.
function logicalControlSelector(el){
 const data=Object.entries(el?.dataset||{});
 return el?.id?'#'+CSS.escape(el.id):data.length?el.tagName.toLowerCase()+data.map(([k,val])=>'[data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+'="'+CSS.escape(val)+'"]').join(''):'';
}
function restoreRebuiltControlFocus(event){
 const button=event.target?.closest?.('button');if(!button||!button.closest('#gameScreen'))return;
 const key=logicalControlSelector(button);
 if(!key)return;
 let scope=button.parentElement;while(scope&&!scope.id)scope=scope.parentElement;const scopeId=scope?.id||'';
 requestAnimationFrame(()=>{
  if(button.isConnected||document.activeElement&&document.activeElement!==document.body)return;
  const root=(scopeId&&document.getElementById(scopeId))||document,match=root.querySelector(key)||document.querySelector(key);
  const partner=match?.parentElement?.querySelector('button:not(:disabled)');
  const target=match&&!match.disabled?match:partner||(root!==document?root.querySelector('button:not(:disabled)'):null);
  if(target&&target.offsetParent!==null)target.focus({preventScroll:true});
 });
}
function render(){if(typeof coreMultiplayerOnlineActive==='function'&&coreMultiplayerOnlineActive()){renderCoreMultiplayerOnline();return;}const v=currentView();if(!v)return;if(v.coreMultiplayerVersion===1){renderCoreMultiplayer(v);return;}if(expandedInterfaceEnabled(v)){renderExpandedGame(v);return;}interfaceRestoreCore();renderBankIdentity(v);renderRegionalGrowth(v);if(v.gameOver){renderFinal(v);maybeResolution(v);return}show('#gameScreen');ensureDraft(v);$('#cycleNo').textContent=v.cycle;$('#maxCycles').textContent=v.maxCycles;$('#scopeName').textContent=v.scope==='national'?'NATIONAL · 12 MARKETS':E.SCOPES[v.scope].name;$('#modeBadge').textContent=gh.active?`REPOSITORY ${p2pRole.toUpperCase()}`:online.active?`ONLINE ${p2pRole.toUpperCase()}`:v.mode==='ai'?'SOLO AI':v.mode==='hotseat'?'PASS & PLAY':v.mode==='lan'?`LAN ${p2pRole.toUpperCase()}`:p2pRole==='guest'?'DIRECT GUEST':'DIRECT HOST';$('#myScore').textContent=v.me.score.toFixed(1);$('#myMarkets').textContent=`${v.me.controlled}/${Object.keys(v.territories).length}`;$('#myDeposits').textContent=money(v.me.stats.deposits);$('#myLoans').textContent=money(v.me.stats.loans);$('#myCash').textContent=money(v.me.stats.cash);renderCoreSpendable(v);$('#myProfit').textContent=money(v.me.stats.lastProfit);$('#myRisk').textContent=`${v.me.stats.compliance}/${v.me.stats.attention}`;$('#myCapital').textContent=`${v.me.capitalRatio.toFixed(1)}%`;renderCoreCapital(v);$('#macroName').textContent=v.economy.name;$('#macroText').textContent=v.economy.text;$('#macroRate').textContent=`${v.economy.rate.toFixed(2)}%`;$('#macroDemand').textContent=`${Math.round(v.economy.demand*100)}%`;$('#macroDeposits').textContent=`${Math.round(v.economy.deposits*100)}%`;$('#macroCredit').textContent=`${Math.round(v.economy.credit*100)}%`;$('#readyState').innerHTML=`<span class="readydot ${v.me.submitted?'on':''}"></span>YOU ${v.me.submitted?'READY':'PLANNING'} &nbsp; <span class="readydot ${v.rival.submitted?'on':''}"></span>RIVAL ${v.rival.submitted?'READY':'PLANNING'}`;if(!['p2p','lan'].includes(v.mode))$('#linkState').textContent=v.mode==='ai'?'LOCAL AI // PAUSED':'LOCAL PASS & PLAY';else paintLink();paintRelink();renderDecision(v);renderMarkets(v);renderPipeline(v);renderStaff(v);renderPolicies(v);renderProducts(v);renderProjects(v);renderReady(v);renderDetails(v);renderHistory(v);$('#exportBtn').disabled=p2pRole==='guest';maybeResolution(v)}
function renderBankIdentity(v){
 const me=E.bankColor(v.me.color),rival=E.bankColor(v.rival.color,1);
 document.documentElement.style.setProperty('--bank-me',me);document.documentElement.style.setProperty('--bank-rival',rival);
 $('#bankIdentity').innerHTML=`<span class="bank-label" title="You: ${esc(v.me.name)}, solid lines on charts and maps">${bankIdentityMarkup(v.me,{size:'small'})}<b>YOU · ${esc(v.me.name)}</b><span class="bank-line-style">· solid</span></span><span class="bank-label" title="Rival: ${esc(v.rival.name)}, dashed lines on charts and maps">${bankIdentityMarkup(v.rival,{seat:1,size:'small'})}<b>RIVAL · ${esc(v.rival.name)}</b><span class="bank-line-style">· dashed</span></span>`;
}
// The stored opening point is captured before the campaign finishes setting up,
// so until month 1 resolves the chart opens at the values the header shows.
function analyticsTrend(v){
 const trend=v.trend&&v.trend.length?v.trend:[{cycle:0,meScore:v.me.score,rivalScore:v.rival.score}];
 return v.cycle===1?trend.map(row=>row.cycle===0?{...row,meScore:v.me.score,rivalScore:v.rival.score}:row):trend;
}
let trendChartObserver=null;
// Round axis steps (25, 50, 100, 200, 250, 500...) so the four grid bands read as even values.
function trendChartScale(vals){
 const min=Math.min(...vals),max=Math.max(...vals),raw=Math.max((max-min)/4,25),power=10**Math.floor(Math.log10(raw));
 for(const step of [1,2,2.5,5,10,20,25,50].map(m=>m*power)){if(step<raw)continue;const lo=Math.floor(min/step)*step;if(lo+4*step>=max)return {lo,hi:lo+4*step,step};}
 const step=100*power,lo=Math.floor(min/step)*step;return {lo,hi:lo+4*step,step};
}
// Drawn at the box's real width so one SVG unit is one CSS pixel: labels keep
// their size on phones and the plot is not letterboxed on wide screens.
function renderTrendChart(v){
 const box=$('#trendChart');if(!box)return;
 const trend=analyticsTrend(v),W=Math.max(260,Math.round(box.clientWidth||720)),H=W<520?180:210,PL=44,PR=16,PT=28,PB=24;
 const vals=trend.flatMap(x=>[x.meScore,x.rivalScore]),{lo,hi}=trendChartScale(vals),last=trend[trend.length-1];
 const x=i=>PL+(trend.length===1?(W-PL-PR):i*(W-PL-PR)/(trend.length-1)),y=n=>H-PB-(n-lo)*(H-PT-PB)/(hi-lo);
 const path=key=>trend.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
 const grid=[0,.25,.5,.75,1].map(f=>{const yy=PT+f*(H-PT-PB),val=Math.round(hi-f*(hi-lo));return`<line class="chart-grid" x1="${PL}" y1="${yy}" x2="${W-PR}" y2="${yy}"/><text class="chart-label" text-anchor="end" x="${PL-6}" y="${yy+4}">${val}</text>`}).join('');
 box.dataset.width=String(W);
 box.innerHTML=`<svg class="trend-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Enterprise value trend"><defs><linearGradient id="scoreArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--bank-me)"/><stop offset="1" stop-color="var(--bank-me)" stop-opacity="0"/></linearGradient></defs>${grid}<path class="chart-area" d="${path('meScore')} L${x(trend.length-1)},${H-PB} L${x(0)},${H-PB} Z"/><path class="chart-me" d="${path('meScore')}"/><path class="chart-rival" d="${path('rivalScore')}"/><circle class="chart-dot-me" cx="${x(trend.length-1)}" cy="${y(last.meScore)}" r="4"/><circle class="chart-dot-rival" cx="${x(trend.length-1)}" cy="${y(last.rivalScore)}" r="4"/><text class="chart-value" x="${PL}" y="16">YOU ${Number(last.meScore).toFixed(1)}</text><text class="chart-value" text-anchor="end" x="${W-PR}" y="16">RIVAL ${Number(last.rivalScore).toFixed(1)}</text><text class="chart-label" x="${PL}" y="${H-6}">OPEN</text><text class="chart-label" text-anchor="end" x="${W-PR}" y="${H-6}">${last.cycle?'MONTH '+last.cycle:'NOW'}</text></svg>`;
 // Redraw when the box changes width, including when a hidden Overview is first shown.
 if(!trendChartObserver&&typeof ResizeObserver==='function'){trendChartObserver=new ResizeObserver(()=>{const now=currentView(),width=Math.max(260,Math.round(box.clientWidth||0));if(!now||!box.clientWidth||String(width)===box.dataset.width||expandedInterfaceEnabled(now))return;renderTrendChart(now)});trendChartObserver.observe(box);}
}
function renderAnalytics(v){renderTrendChart(v);const gap=v.me.score-v.rival.score,tied=Math.abs(gap)<0.05;$('#scoreGap').textContent=tied?'TIED ON VALUE':`${gap>0?'LEADING':'TRAILING'} BY ${Math.abs(gap).toFixed(1)} VALUE`;$('#scoreGap').className=`small ${tied?'muted':gap>0?'good':'bad'}`;const maxAsset=Math.max(v.me.stats.deposits,v.rival.stats.deposits,v.me.stats.loans,v.rival.stats.loans,1),bar=(label,a,b)=>`<div class="micro">${label}</div><div class="versus-row"><span class="versus-bank">${money(a)}</span><div style="width:125px"><div class="versus-bar"><span class="me" style="width:${a/maxAsset*100}%"></span></div><div class="versus-bar" style="margin-top:3px"><span class="rival" style="width:${b/maxAsset*100}%"></span></div></div><span class="versus-bank rival">${money(b)}</span></div>`;$('#portfolioIntel').innerHTML=`<h3>BALANCE-SHEET CONTEST</h3><div class="row micro"><span>YOU // ${esc(v.me.name)}</span><span>RIVAL // ${esc(v.rival.name)}</span></div>${bar('DEPOSITS',v.me.stats.deposits,v.rival.stats.deposits)}${bar('LOANS',v.me.stats.loans,v.rival.stats.loans)}`;const liquidity=v.me.stats.cash/Math.max(1,v.me.stats.deposits)*100,risk=v.me.stats.compliance+v.me.stats.attention,initials=v.me.doctrine.name.split(' ').map(x=>x[0]).join('').slice(0,2),rivalStrategy=v.rival.primaryStrategy?v.strategyBranches[v.rival.primaryStrategy].name:'UNCOMMITTED';$('#doctrineIntel').innerHTML=`<h3>INSTITUTIONAL CHARACTER &amp; SIGNALS</h3><div class="doctrine-line"><div class="doctrine-mark">${esc(initials)}</div><div><b>${esc(v.me.doctrine.name)}</b><div class="micro muted">${esc(v.me.doctrine.desc)}</div><div class="micro">RIVAL ROADMAP // <b>${esc(rivalStrategy)}</b> · BOARD CONCESSIONS ${v.rival.boardConcessions}</div></div></div><div class="doctrine-profile">${Object.entries(v.me.doctrineProfile).sort((a,b)=>b[1]-a[1]).map(([k,share])=>`<div class="profile-row ${k===v.me.doctrine.key?'lead':''}"><span>${esc(v.doctrines[k].name)}</span><div class="profile-bar"><span style="width:${Math.round(share*100)}%"></span></div><b>${Math.round(share*100)}%</b></div>`).join('')}<div class="micro muted">Character is read from what you have built and how you staff the bank. It shifts as you do.</div></div><div class="signal-grid"><div class="signal ${liquidity>=4?'safe':liquidity>=2?'watch':'hot'}"><span>LIQUIDITY</span><b>${liquidity.toFixed(1)}%</b></div><div class="signal ${risk<65?'safe':'hot'}"><span>RISK LOAD</span><b>${risk}</b></div><div class="signal ${v.me.stats.lastProfit>=0?'safe':'hot'}"><span>PROFIT</span><b>${money(v.me.stats.lastProfit)}</b></div></div><div class="reg-standing"><div class="micro muted">REGULATORY STANDING</div><div class="reg-row"><span class="reg-who">YOU</span><span class="reg-tier ${tierClass(v.me.capitalTier.key)}">${esc(v.me.capitalTier.name)}</span><span class="reg-ratio">${v.me.capitalRatio.toFixed(1)}%</span></div><div class="reg-row"><span class="reg-who rival">RIVAL</span><span class="reg-tier ${tierClass(v.rival.capitalTier.key)}">${esc(v.rival.capitalTier.name)}</span><span class="reg-ratio">${v.rival.capitalRatio.toFixed(1)}%</span></div>${v.me.distress?`<div class="micro bad">RECEIVERSHIP WARNING // ${v.me.distress} of ${v.receivershipCycles} critical cycles used. Raise capital or shrink the balance sheet.</div>`:''}${v.rival.distress?`<div class="micro good">Your rival has burned ${v.rival.distress} of ${v.receivershipCycles} cycles before receivership.</div>`:''}<div class="micro muted">${esc(v.me.capitalTier.text)}</div></div>`}
function coreDecisionOutcome(event,choice){
 const outcomes={
  ratewar:{a:'Boosts deposit gathering this month. Staffing and funding limits still apply; it does not change your standing deposit policy.',b:'Applies a profit boost this month. The final result still depends on income, costs and credit losses.'},
  staffing:{a:'Improves service output this month; it does not add employees.'},
  audit:{b:'The examination result depends on your controls and Operations staffing. Saving the upfront cost does not guarantee a clean result.'},
  community:{a:'Improves market competition this month. It does not buy a branch or guarantee new customer balances.'},
  outage:{a:'Adds resilience for this month’s disruption. It does not permanently upgrade your technology.',b:'The disruption is resolved using your current technology and Operations resources.'},
  fraud:{a:'Reduces production this month while controls are tightened.'},
  downturn:{a:'Slows new lending this month. Existing loans remain on the books.',b:'Boosts lending production this month. Cash, staff and credit limits still apply.'},
  closure:{a:'Boosts deposit gathering and market competition this month. No rival branch or customer book is purchased.',b:'Provides a smaller market boost without opening or buying an office.'},
  cyber:{a:'Adds temporary resilience; it does not install a permanent technology upgrade.',b:'The cyber outcome depends on existing technology, staffing and preparation.'},
  manager:{b:'The leadership outcome is resolved later using the bank’s current condition; there is no guaranteed cash saving after consequences.'},
  fintech:{a:'Boosts digital progress and service this month. It does not buy research or deploy a product platform.',b:'The retention outcome depends on service and reputation; it does not guarantee new deposits.'},
  merger:{a:'Pursues a conditional staffing opportunity and stronger market competition. It does not acquire the rival or submit a normal hiring order.'},
  losses:{a:'Reduces modeled credit losses this month. It does not remove the risk from existing loans.',b:'The watchlist consequence resolves later; delaying action does not guarantee that losses stay unchanged.'},
  housing:{a:'Boosts lending production and increases credit-loss pressure this month. Growth remains subject to staff and funding.',b:'Boosts deposit gathering this month; new balances still depend on operating capacity.'},
  storm:{a:'Improves market competition this month. It does not build or repair a physical office.',b:'The storm consequence resolves later using the bank’s condition and preparation.'},
  activist:{a:'Boosts the monthly profit calculation at the stated morale and attention cost; it does not guarantee a profitable month.'},
  succession:{a:'The internal succession result is conditional. It is not a guaranteed recruit or a permanent department-leader appointment.'},
  vendor:{a:'Boosts the monthly profit calculation, with a later execution consequence. It does not change your standing vendor orders.',b:'Adds temporary resilience. It does not permanently upgrade the bank.'}
 };
 return outcomes[event.key]?.[choice]||event[choice+'d']+' The additional outcome is resolved during the month.';
}
function renderDecision(v){
 renderAnalytics(v);$('#eventName').textContent=v.event.name;$('#eventText').textContent=v.event.text;
 const cash=n=>'$'+Math.round(Math.abs(n)).toLocaleString(),signed=n=>(n<0?'−':n>0?'+':'')+cash(n),budget=E.planBudget(v.me,draft,v);
 const names={staff:'Bankers',reputation:'Reputation',morale:'Morale',compliance:'Compliance risk',attention:'Corporate attention',influence:'Influence',momentum:'Momentum'};
 $('#decisionGrid').innerHTML=['a','b'].map(k=>{
  const q=E.decisionQuote(v.me,v.event,k),resources=Object.entries(names).filter(([key])=>q.changes[key]).map(([key,label])=>label+' '+(q.changes[key]>0?'+':'')+q.changes[key]).join(' · ');
  const funding=[q.securitiesSold?'Securities sold '+cash(q.securitiesSold):'',q.loansSold?'Loans sold '+cash(q.loansSold):'',q.borrowed?'New emergency debt '+cash(q.borrowed):'',q.fundingLoss?'Funding-sale loss '+cash(q.fundingLoss):''].filter(Boolean).join(' · ');
  return '<button type="button" class="select-card decision-option '+(draft.decision===k?'selected':'')+'" data-decision="'+k+'" aria-pressed="'+(draft.decision===k)+'" '+(v.me.submitted?'disabled':'')+'><span class="eyebrow">OPTION '+k.toUpperCase()+(draft.decision===k?' · IN YOUR PLAN':'')+'</span><b>'+esc(v.event[k])+'</b><p>'+esc(v.event[k+'d'])+'</p><span class="decision-facts"><span><small>Paid when the call resolves</small><b>'+cash(q.paid)+'</b></span><span><small>Cash received</small><b>'+cash(q.received)+'</b></span><span><small>'+(q.accounting?'Equity':'Capital')+' change</small><b>'+signed(q.equityChange)+'</b></span></span><span class="decision-effect"><b>Immediate effect</b><span>Cash balance '+signed(q.cashChange)+(resources?' · '+esc(resources):'')+'.</span></span><span class="decision-effect"><b>Later this month</b><span>'+esc(q.deferred?coreDecisionOutcome(v.event,k):'No additional operating modifier or delayed consequence is attached to this response.')+'</span></span>'+(funding?'<span class="micro warn">'+esc(funding)+'</span>':'')+(budget.total>q.spendingLimitAfter?'<span class="micro warn">Existing commitments exceed spending room immediately after this call. Review your plan.</span>':'')+'<span class="micro">'+(draft.decision===k?'Selected · resolves with your monthly plan':'Select this response')+'</span></button>';

}).join('')+'<p class="micro muted" style="grid-column:1/-1">Selecting a response stages it; it does not spend cash or submit the month. The quote covers immediate effects only. Operating boosts do not guarantee new customers, profit or market wins. Separate research, building and hiring orders still use their own controls. Conditional event outcomes can differ from this immediate quote. Executive costs are outside the plan-budget total; funding can sell assets or add debt.</p>';
 const identity=game||view,owner=v.me.id,cycle=v.cycle;
 $$('[data-decision]').forEach(b=>b.addEventListener('click',()=>{const now=currentView();if((game||view)!==identity||now?.me.id!==owner||now.cycle!==cycle||now.me.submitted||now.gameOver||gh.active&&gh.paused)return;draft.decision=b.dataset.decision;renderDecision(now);renderReady(now)}));
}
function isoBuilding(x,y,h,w=14){const d=w*.55,top=y-h;return`<g><polygon class="building-left" points="${x-w},${top} ${x},${top+d} ${x},${y+d} ${x-w},${y}"/><polygon class="building-right" points="${x},${top+d} ${x+w},${top} ${x+w},${y} ${x},${y+d}"/><polygon class="building-top" points="${x-w},${top} ${x},${top-d} ${x+w},${top} ${x},${top+d}"/><path class="building-window" d="M${x-w+3},${top+8} L${x-3},${top+12} M${x+3},${top+12} L${x+w-3},${top+8}" stroke-width="2"/></g>`}
function districtArt(k,t){const p=mapPosition(k,t),x=p[0]*10,y=p[1]*6.5,[,cls]=ownerLabel(t.shares[0]),state=t.unlocked?cls:'locked',depth=10,base=`<polygon class="district-side-left" points="${x-55},${y} ${x},${y+29} ${x},${y+29+depth} ${x-55},${y+depth}"/><polygon class="district-side-right" points="${x},${y+29} ${x+55},${y} ${x+55},${y+depth} ${x},${y+29+depth}"/><polygon class="district-base district-top ${state}" points="${x},${y-29} ${x+55},${y} ${x},${y+29} ${x-55},${y}"/>`,park=['agricultural','suburbs','resort'].includes(k)?`<ellipse class="park" cx="${x-20}" cy="${y+3}" rx="19" ry="10"/><circle class="tree" cx="${x-27}" cy="${y-4}" r="5"/><circle class="tree" cx="${x-14}" cy="${y}" r="6"/>`:'',count=t.unlocked?Math.min(4,Math.max(2,Math.round(t.value/9))):2,buildings=Array.from({length:count},(_,i)=>isoBuilding(x-23+i*15,y+9-i*4,30+t.value*1.15-i*5,11+i*1.5)).join(''),pins=Array.from({length:Math.min(6,t.branches[0]+t.branches[1])},(_,i)=>`<circle class="branch-pin ${i>=t.branches[0]?'branch-rival':''}" cx="${x-29+i*12}" cy="${y-20}" r="4"/>`).join('');return`<g opacity="${t.unlocked?1:.72}">${base}${park}${buildings}${pins}</g>`}
// Cheapest branch model this seat could re-enter a market with, priced locally
// rather than at the catalogue default.
function marketReentryCost(v,market){
 const costs=Object.entries(E.projectCatalog(v.me,v)).filter(([,def])=>def.kind==='branch'&&!def.legacy).map(([key])=>key)
  .map(key=>E.projectStartTerms(v,v.me,key,market)?.cost)
  .filter(n=>Number.isFinite(n)&&n>0);
 return costs.length?Math.min(...costs):E.PROJECTS.branch.cost;
}
function renderMarkets(v){if(expandedInterfaceEnabled(v))return;const inspected=inspectedMarket(v);marketSaveOfficeForm(v);renderFacilityNetwork(v);if(v.me.facilityLifecycle)renderFacilityLifecycle(v);else{const lifecycleMount=$('#facilityLifecyclePanel');if(lifecycleMount){lifecycleMount.innerHTML='';lifecycleMount.classList.add('hidden')}}$('#marketTitle').textContent=v.campaignRulesVersion===1?'TWO-REGION MARKET NETWORK':'THE CITY';const locked=Object.values(v.territories).filter(t=>!t.unlocked),next=locked.sort((a,b)=>a.unlock-b.unlock)[0];$('#unlockText').textContent=v.campaignRulesVersion===1?'ALL SIX MARKETS OPEN · PAID RE-ENTRY AVAILABLE':next?`NEXT DISTRICTS OPEN: MONTH ${next.unlock}`:'THE ENTIRE CITY IS OPEN';const entries=Object.entries(v.territories),roads=MAP_LINKS.filter(([a,b])=>v.territories[a]&&v.territories[b]).map(([a,b])=>{const A=mapPosition(a,v.territories[a]),B=mapPosition(b,v.territories[b]),x1=A[0]*10,y1=A[1]*6.5,x2=B[0]*10,y2=B[1]*6.5,fade=v.territories[a].unlocked&&v.territories[b].unlocked?1:.45;return`<g opacity="${fade}"><line class="city-road-edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><line class="city-road" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/></g>`}).join(''),districts=entries.map(([k,t])=>districtArt(k,t)).join(''),nodes=marketEntries(v).map(([k,t])=>{const exitLimit=v.regionalEconomyVersion===1?6:3,streak=(t.exitStreak&&t.exitStreak[0])||0,withdrawn=!!(t.exited&&t.exited[0]),risk=!withdrawn&&streak>0?`<div class="market-risk ${streak>=exitLimit-1?'critical':'warning'}">AT RISK ${streak}/${exitLimit} · below 12% share</div>`:'',reentry=withdrawn?`<div class="market-risk withdrawn">${[8,9,10].includes(v.financialGroupVersion)?`WITHDRAWN · re-enter from ${money(marketReentryCost(v,k))}`:'WITHDRAWN · inspect campaign restrictions'}</div>`:'',[label,cls]=ownerLabel(t.shares[0]),p=mapPosition(k,t),models=(t.facilityModels||[]).map(type=>`<span class="facility-chip ${esc(type)}">${type==='retail'?'FULL SERVICE':esc(String(type).toUpperCase())}</span>`).join('');return`<button type="button" class="market-node ${cls} ${inspected===k?'selected':''} ${t.unlocked?'':'locked'} ${withdrawn?'withdrawn':streak>0?'at-risk':''}" style="left:${p[0]}%;top:${Math.min(91,p[1]+7)}%" data-market="${esc(k)}" aria-label="${esc(t.name)}, ${t.unlocked?label:`opens month ${t.unlock}`}, your influence ${t.shares[0].toFixed(1)} percent" aria-pressed="${inspected===k}"><div class="node-head"><span class="share-ring" style="--share:${t.shares[0]}"></span><div><div class="market-name">${esc(t.name)}</div><div class="node-share">YOU ${t.shares[0].toFixed(1)}% · RIVAL ${t.shares[1].toFixed(1)}%</div></div></div><div class="node-meta"><span><small>VALUE</small> ${t.value}</span><span><small>FACILITIES</small> ${t.branches[0]}:${t.branches[1]}</span><span class="node-status">${t.unlocked?label:`OPENS MONTH ${t.unlock}`}</span></div>${models?`<div class="facility-key">${models}</div>`:''}${risk}${reentry}</button>`}).join('');$('#marketMap').innerHTML=`<div class="map-board"><svg class="map-routes" viewBox="0 0 1000 650" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="waterFade" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#bce2f2"/><stop offset="1" stop-color="#7dbbd9"/></linearGradient></defs><path class="city-water" fill="url(#waterFade)" d="M690,0 H1000 V650 H820 C875,535 760,446 806,342 846,251 752,151 690,0Z"/><polygon class="city-ground" points="55,275 330,46 825,116 950,408 710,620 190,572"/><polygon class="city-block" points="120,286 336,86 525,113 320,305"/><polygon class="city-block" points="339,322 548,126 768,157 565,350"/><polygon class="city-block" points="594,364 786,182 900,405 715,574"/><polygon class="city-block" points="148,324 310,340 538,555 207,531"/>${roads}${districts}<ellipse cx="505" cy="362" rx="230" ry="118" fill="none" stroke="#91b7aa" stroke-width="2" stroke-dasharray="7 8" opacity=".65"/></svg>${nodes}</div><div class="legend"><span><i class="l-me"></i>YOU · ${esc(v.me.name)} · SOLID</span><span><i class="l-rival"></i>RIVAL · ${esc(v.rival.name)} · DASHED</span><span><i class="l-contested"></i>CONTESTED DISTRICT</span><span>RING = INFLUENCE${v.marketEconomyVersion===1?', NOT DEPOSITS':''}</span><span>FACILITIES = YOU:RIVAL</span></div><details class="market-region-details"><summary>Regional books, ownership &amp; network totals</summary>${renderRegionSummary(v)}</details>`;renderMarketInspector(v);const token=marketActionToken(v);$$('button[data-market]').forEach(b=>b.addEventListener('click',()=>{if(marketActionCurrent(token,false))inspectMarket(v,b.dataset.market)}))}
