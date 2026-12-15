'use strict';
if(!process.argv.includes('--source'))process.argv.push('--source');
const assert=require('node:assert/strict'),{harness}=require('./github_resilience.test.js');
let checks=0;
function test(name,fn){try{fn();checks++;}catch(error){throw Error(name+': '+error.stack);}}
function fresh(version=7){const h=harness();h.run(`const opts=${version?`E.previewFeatureSelection({}, {field:'financialGroupVersion',value:${version}}).options`:'{}'};
 game=E.createGame({...opts,mode:'hotseat',seed:'bank-overview',created:1});seat=0;gh.active=false;p2pRole='';newDraft(currentView());
 function overviewFixture(){const v=currentView(),r=monthlyPlanReview(v);return {v,r,f:bankFinancialOverview(v,r)};}
 function overviewItems(){const {v,r,f}=overviewFixture();return bankAttentionItems(v,r,f);}
 `);return h;}
const bytes=h=>h.run('JSON.stringify({game,draft})'),render=h=>h.run('renderBankOverview(currentView(),monthlyPlanReview(currentView()));');
test('supported versions render actual money without writing books or constructing missing systems',()=>{
 for(const version of [0,1,2,3,4,5,6,7]){
  const h=fresh(version),before=bytes(h);render(h);assert.equal(bytes(h),before);
  assert.match(h.elements.get('#bankFinancialOverview').innerHTML,/WHAT THE NUMBERS MEAN/);
  assert.match(h.elements.get('#bankFinancialOverview').innerHTML,/Unavailable/,'opening operating result is not a fictitious zero');
  assert.equal(h.run('overviewFixture().f.cash'),h.run('currentView().me.stats.cash'));
  // Required decisions belong to Review this month, beside the button they
  // gate. Rendering them here too gave one decision two homes and two
  // disagreeing counts.
  assert(!h.run('overviewItems().some(x=>x.id===\'decision\')'));
  assert(h.run('overviewItems().every(x=>x.kind!==\'required\')'));
  if(!version)assert(!h.run('overviewItems().some(x=>/applications|condition-|task-coverage/.test(x.id))'));
 }
});
test('spendable funds use the existing protected quote, never cash or future income',()=>{
 const h=fresh();h.run('draft.workforcePolicy.reserve=1000000;');
 const before=bytes(h);assert.equal(h.run('overviewFixture().f.room'),h.run('E.facilityLifecycleProtectedBudget(currentView().me,draft,E.planBudget(currentView().me,draft)).remaining'));
 assert.notEqual(h.run('overviewFixture().f.cash'),h.run('overviewFixture().f.room'));render(h);assert.equal(bytes(h),before);
 assert.match(h.elements.get('#bankFinancialOverview').innerHTML,/higher Workforce or department reserve/);
});
test('task alerts use individual dispatch shortfalls rather than allocation totals',()=>{
 const h=fresh(),expected=h.run('monthlyPlanReview(currentView()).functions.delivery.rows.filter(x=>x.planned.shortfall>0).length');
 assert(expected>0);assert.equal(h.run('monthlyPlanReview(currentView()).unallocated'),0);
 assert(h.run('overviewItems().some(x=>x.id===\'coverage\')'));assert(!h.run('overviewItems().some(x=>x.id===\'task-coverage\')'),'shared coverage warning is not duplicated');render(h);assert.doesNotMatch(h.elements.get('#attentionInbox').innerHTML,/quarter-work units uncovered/,'This month already owns the coverage warning');
});
test('renewals are owner-only and application requests are not counted as owned deposits',()=>{
 const h=fresh();h.run(`const {v:alertView,r:alertReview,f:alertFinance}=overviewFixture();
 alertView.serviceAgreements=[{id:'own',owner:alertView.me.id,kind:'payroll',market:'downtown',due:alertView.cycle,misses:1},{id:'rival-secret',owner:'not-me',kind:'payroll',market:'downtown',due:alertView.cycle,misses:1},{id:'closed',owner:alertView.me.id,kind:'payroll',market:'downtown',due:alertView.cycle,misses:1,companyClosed:true}];
 alertView.me.onboarding={pending:[{count:3,expiresCycle:alertView.cycle+1},{count:99,expiresCycle:alertView.cycle+4}]};
 `);
 const rows=h.run('bankAttentionItems(alertView,alertReview,alertFinance)');
 assert(rows.some(x=>x.id==='renewal-own'));assert(rows.some(x=>x.id==='service-missed-own'));
 assert(!rows.some(x=>x.id.includes('rival-secret')||x.id.includes('closed')));
 assert.match(rows.find(x=>x.id==='applications').title,/^3 pending/);assert.match(rows.find(x=>x.id==='applications').text,/not owned deposits/);
});
test('financial losses are labeled by actual stage and missing deposit history is never fabricated',()=>{
 const h=fresh();h.run(`const {v:lossView,r:lossReview,f:lossFinance}=overviewFixture();
 lossFinance.operating={cycle:7,profit:25};lossFinance.bridge={available:true,cycle:7,change:-80,operatingProfit:25};
 lossView.cycle=8;lossView.trend=[{cycle:5,meDeposits:900},{cycle:7,meDeposits:800}];
 `);
 let rows=h.run('bankAttentionItems(lossView,lossReview,lossFinance)');assert(rows.some(x=>x.id==='earnings-loss'));assert(!rows.some(x=>x.id==='operating-loss'||x.id==='deposits-fell'));
 h.run('lossView.trend[0].cycle=6;');rows=h.run('bankAttentionItems(lossView,lossReview,lossFinance)');assert.match(rows.find(x=>x.id==='deposits-fell').text,/\$100 lower/);
});
test('physical critical condition uses the authored threshold and ignores closed sites',()=>{
 const h=fresh();h.run(`const {v:officeView,r:officeReview,f:officeFinance}=overviewFixture();const office=officeView.me.facilityNetwork.offices.find(x=>x.closedCycle===null);officeView.me.facilityLifecycle.records[office.id].conditionBp=E.FacilityLifecycle.RULES.criticalCondition;`);
 assert(h.run('bankAttentionItems(officeView,officeReview,officeFinance).some(x=>x.id===\'condition-\'+office.id)'));
 h.run('office.closedCycle=officeView.cycle;');assert(!h.run('bankAttentionItems(officeView,officeReview,officeFinance).some(x=>x.id===\'condition-\'+office.id)'));
});
test('filters and pagination retain every alert without rebuilding a business form',()=>{
 const h=fresh();h.run(`const {v:manyView,r:manyReview,f:manyFinance}=overviewFixture();manyView.serviceAgreements=Array.from({length:26},(_,i)=>({id:'need-'+i,owner:manyView.me.id,kind:'payroll',market:'downtown',due:manyView.cycle+5,misses:1}));
 bankOverviewState={owner:manyView.me.id,campaign:game,filter:'watch',page:0};renderBankOverview(manyView,manyReview);`);
 // The inbox carries real watch items besides the 26 injected here, so the
 // totals are derived rather than hardcoded; the subject is paging, not the count.
 const watchTotal=h.run("bankAttentionItems(manyView,manyReview,manyFinance).filter(x=>x.kind==='watch'&&!manyReview.warnings.some(w=>w.id===x.id)).length");
 assert(watchTotal>=26,'fixture should dominate the watch list');
 assert.equal((h.elements.get('#attentionInbox').innerHTML.match(/data-attention-open=/g)||[]).length,10);
 assert.match(h.elements.get('#attentionInbox').innerHTML,new RegExp('of '+watchTotal));
 h.run('bankOverviewState.page=2;renderBankOverview(manyView,manyReview);');
 assert.equal((h.elements.get('#attentionInbox').innerHTML.match(/data-attention-open=/g)||[]).length,Math.min(10,watchTotal-20));
 h.run('manyView.me.id=\'different-owner\';renderBankOverview(manyView,manyReview);');assert.equal(h.run('bankOverviewState.filter'),'all');assert.equal(h.run('bankOverviewState.page'),0);
});
test('completed actuals and bank/group positions reconcile after real resolution',()=>{
 const h=fresh();h.run('const plans=game.players.map((p,i)=>E.chooseBot(game,i));E.submit(game,0,plans[0]);E.submit(game,1,plans[1]);newDraft(currentView());');
 const before=bytes(h);render(h);assert.equal(bytes(h),before);
 assert.equal(h.run('overviewFixture().f.operating.profit'),h.run('currentView().me.operatingReport.profit'));
 assert.equal(h.run('overviewFixture().f.equity'),h.run('E.AccountingPrototype.check(currentView().me.accounting).equity'));
 assert.equal(h.run('overviewFixture().f.group.equity'),h.run('currentView().me.groupSummary.equity'));
 assert.match(h.elements.get('#bankFinancialOverview').innerHTML,/not this month’s group profit/);
});
test('rendered text is escaped, and overview models cannot inspect the rival',()=>{
 const h=fresh();h.run(`const {v:privateView,r:privateReview,f:privateFinance}=overviewFixture();
 const ownerPresentation=presentationCampaignIdentity(privateView);
 Object.defineProperty(privateView,'rival',{get(){throw Error('Rival access forbidden here');}});
 privateView.me.capitalTier={key:'watch',name:'<img src=x onerror=bad>',text:'<private>'};
 bankAttentionItems(privateView,privateReview,privateFinance);renderBankOverview(privateView,privateReview);`);
 assert(h.run('presentationCampaignIdentity(privateView)===ownerPresentation'),'Overview announcements preserve owner presentation identity without reading rival data');
 const html=h.elements.get('#attentionInbox').innerHTML;assert(!html.includes('<img'));assert.match(html,/&lt;img/);
});
test('real filter/review callbacks navigate without staging and reject stale owners',()=>{
 const h=fresh(),sets=new Map();h.run('Object.values(game.players[0].facilityLifecycle.records)[0].conditionBp=1000;');
 // This fixture owns the retained attention component's DOM. Exercise the real
 // typed Expanded router; the complete shell is covered by interface_shell and
 // browser acceptance, rather than fabricated nodes in this component fixture.
 h.run('renderExpandedInterface=()=>{};');
 h.c.document.querySelectorAll=selector=>{
  const attr={'[data-attention-filter]':['data-attention-filter','attentionFilter'],'[data-attention-open]':['data-attention-open','attentionOpen'],'[data-attention-page]':['data-attention-page','attentionPage']}[selector];
  if(!attr)return [];
  const html=h.elements.get('#attentionInbox')?.innerHTML||'';
  const buttons=[...html.matchAll(new RegExp(attr[0]+'="([^"]+)"','g'))].map(match=>({dataset:{[attr[1]]:match[1]},listeners:{},addEventListener(event,fn){this.listeners[event]=fn}}));
  sets.set(selector,buttons);return buttons;
 };
 const before=bytes(h);render(h);
 sets.get('[data-attention-filter]').find(x=>x.dataset.attentionFilter==='watch').listeners.click();assert.equal(h.run('bankOverviewState.filter'),'watch');assert.equal(bytes(h),before);
 sets.get('[data-attention-filter]').find(x=>x.dataset.attentionFilter==='all').listeners.click();
 // The destination depends on which item happens to lead the list, which is not
 // the subject here: the callback must navigate somewhere real and stage nothing.
 const stale=sets.get('[data-attention-open]')[0];
 h.run("workspaceTab='overview';");stale.listeners.click();
 const landed=h.run('workspaceTab');
 assert.notEqual(landed,'overview','a reminder navigates to its own desk');
 assert(typeof landed==='string'&&landed.length>0);
 assert.equal(bytes(h),before,'reviewing a reminder stages no orders');
 h.run('workspaceTab=\'overview\';seat=1;newDraft(currentView());');const other=bytes(h);stale.listeners.click();assert.equal(h.run('workspaceTab'),'overview');assert.equal(bytes(h),other);
});
test('a supervised bank keeps its capital status in the inbox as well as the plan warnings',()=>{
 const h=fresh(0),before=bytes(h);
 h.run(`const {v:capView}=overviewFixture();capView.me.capitalRatio=7.2;capView.me.capitalTier=capView.capitalTiers[1];const capReview=monthlyPlanReview(capView);
 bankOverviewState={owner:capView.me.id,campaign:game,filter:'all',page:0};renderBankOverview(capView,capReview);`);
 assert(h.run("capReview.warnings.some(w=>w.id==='capital')"),'the plan review lists the capital warning');
 assert.match(h.elements.get('#attentionInbox').innerHTML,/Capital: Enhanced supervision/);
 assert.equal(bytes(h),before);
});
test('the combined capital warning keeps recovery controls and a single receivership count',()=>{
 const h=fresh(0);
 const rows=JSON.parse(h.run(`(()=>{
  const {v}=overviewFixture();v.me.capitalRatio=1.5;v.me.distress=1;
  v.me.capitalTier=v.capitalTiers.find(t=>t.key==='failing');
  const review=monthlyPlanReview(v);
  return JSON.stringify(bankAttentionItems(v,review,bankFinancialOverview(v,review)).filter(x=>['capital','distress'].includes(x.id)));
 })()`));
 assert.equal(rows.length,1);assert.equal(rows[0].id,'capital');assert(rows[0].urgent);
 assert.equal(rows[0].context.objectId,'recovery');assert.match(rows[0].text,/Receivership count: 1 of/);
});
test('rival signals keep the engine titles; only the empty-forecast line is renamed',()=>{
 const h=fresh(0);
 const titles=h.run(`JSON.stringify(competitiveSignals({...currentView(),competitiveForecast:[{title:'PERSISTENT RIVALRY',severity:'stable',text:'Rules reminder.'},{title:'POSITION STABLE',severity:'stable',text:'No immediate franchise-level threat is visible.'}]}).map(x=>x.title))`);
 assert.deepEqual(JSON.parse(titles).slice(-2),['PERSISTENT RIVALRY','NO RIVAL THREAT VISIBLE']);
});
console.log(JSON.stringify({suite:'usability-bank-overview',checks,scope:'Production owner-only attention and financial models; version omissions, quote/accounting purity, finite money, stage labels, recorded history, dispatch, renewals, applications, facility thresholds, pagination and escaping. Final browser/release acceptance remains separate.'}));
