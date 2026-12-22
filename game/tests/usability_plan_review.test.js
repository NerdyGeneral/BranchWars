'use strict';
if(!process.argv.includes('--portable')&&!process.argv.includes('--source'))process.argv.push('--source');
const assert=require('node:assert/strict'),{harness}=require('./github_resilience.test.js');
let checks=0;
function test(name,fn){try{fn();checks++;}catch(error){throw Error(name+': '+error.stack.slice(0,1600));}}
// Existing markup assertions target the retained legacy review component.
// The engine quotes are real; a separate case restores the Expanded dispatcher.
function fresh(version=7){const h=harness();h.run(`const canonicalReviewEnabled=expandedInterfaceEnabled;expandedInterfaceEnabled=()=>false;const query=document.querySelector;document.querySelector=selector=>{const element=query(selector);element.insertAdjacentHTML=(position,html)=>element.innerHTML+=html;element.remove=()=>{element.innerHTML='';};return element;};
 const settings=${version?`E.previewFeatureSelection({}, {field:'financialGroupVersion',value:${version}}).options`:'{}'};
 game=E.createGame({...settings,mode:'hotseat',seed:'plan-review',created:1});seat=0;p2pRole='';gh.active=false;newDraft(currentView());`);return h;}
const bytes=h=>h.run('JSON.stringify({game,draft})');
test('all independent required decisions appear together without rewriting the plan',()=>{
 const h=fresh();h.run('draft.focus=null;draft.allocation.service--;');const before=bytes(h);
 const ids=h.run('monthlyPlanReview(currentView()).blockers.map(x=>x.id)');for(const id of ['focus','decision','allocation'])assert(ids.includes(id),id);
 assert.equal(bytes(h),before);h.run('renderReady(currentView());');assert.equal(bytes(h),before);
 assert.equal(h.elements.get('#readyBtn').disabled,true);assert.match(h.elements.get('#operatingPreview').innerHTML,/Choose a valid focus market/);
 const html=h.elements.get('#monthlyPlanReview').innerHTML;
 assert.match(html,/Choose a focus market/);assert.match(html,/Answer the executive call/);assert.match(html,/Allocate your employees/);
 // Optional sections are suppressed while required work is outstanding: none of
 // them can be acted on until the blockers clear, and they cost roughly 105px of
 // the open review, which is space the workspace needs. They must come back as
 // soon as the plan is submittable, so both directions are pinned here.
 assert.doesNotMatch(html,/Optional opportunities · no action required/);
 assert.doesNotMatch(html,/planning warning/);
 const quiet=fresh();quiet.run("draft.decision='b';renderReady(currentView());");
 const cleared=quiet.elements.get('#monthlyPlanReview').innerHTML;
 assert.equal(quiet.elements.get('#readyBtn').disabled,false);
 assert.match(cleared,/Optional opportunities · no action required/);
});
test('Core campaign choices and Ready use the same capital limit, including replacement costs',()=>{
 const h=fresh(0);
 h.run("const opts=E.previewCampaignEdition({},'core',{currentReporting:true,currentEconomics:true,currentRivalry:true,currentResearch:true}).options;game=E.createGame({...opts,mode:'ai',seed:0,created:1});newDraft(currentView());draft.decision='b';Object.assign(draft.investments,{network:250000,digital:250000,commercial:250000});renderReady(currentView());");
 const actions=()=>h.elements.get('#competitiveActions').innerHTML,ready=()=>h.elements.get('#readyBtn'),message=()=>h.elements.get('#submitMsg').textContent;
 assert.match(actions(),/data-competitive-action="depositRaid" disabled[^]*?capital spending limit by \$112,400/);
 assert.match(h.elements.get('#planBudget').innerHTML,/Available within cash . capital limits/);
 assert.equal(ready().disabled,false);
 // The same order could have been selected before raising other commitments.
 h.run("draft.competitiveAction='depositRaid';renderReady(currentView())");
 assert.equal(ready().disabled,true);assert.match(message(),/capital spending limit by \$112,400.*\$817,600/);
 assert.ok(h.run("monthlyPlanReview(currentView()).blockers.find(x=>x.id==='budget').text").startsWith(message()));
 assert.doesNotMatch(actions(),/data-competitive-action="none" disabled/);
 h.run("draft.investments.commercial-=112400;renderReady(currentView())");
 assert.equal(ready().disabled,false);assert.doesNotMatch(message(),/over the capital/);
 h.run("draft.competitiveAction='none';renderReady(currentView())");
 assert.doesNotMatch(actions(),/data-competitive-action="depositRaid" disabled/);
});
test('physical function conflict, spending and unanswered call are all reported',()=>{
 const h=fresh();h.run('draft.departmentFunctionsPolicy.quotas.people.operations=400;draft.hires=6;draft.investments.operations=250000;draft.workforcePolicy.reserve=10000000;');
 const before=bytes(h),ids=h.run('monthlyPlanReview(currentView()).blockers.map(x=>x.id)');
 assert(ids.includes('decision'));assert(ids.includes('functions'));assert(ids.includes('facilities'));assert.equal(bytes(h),before);
});
test('rendering never silently deletes a service bid when staff are reassigned',()=>{
 const h=fresh();h.run("draft.contractBid='explicit-choice';draft.allocation.service+=draft.allocation.business;draft.allocation.business=0;");const before=bytes(h);
 h.run('renderReady(currentView());');assert.equal(bytes(h),before);assert.equal(h.run('draft.contractBid'),'explicit-choice');
 assert.match(h.elements.get('#monthlyPlanReview').innerHTML,/Your bid has been retained/);assert.equal(h.elements.get('#readyBtn').disabled,true);
});
test('quiet plans remain submit-ready for original and supported group versions',()=>{
 for(const version of [0,4,5,6,7]){const h=fresh(version);h.run("draft.decision='b';renderReady(currentView());");
  assert.equal(h.elements.get('#readyBtn').disabled,false,'rules '+version);assert.match(h.elements.get('#monthlyPlanReview').innerHTML,/quiet month is a valid choice/);
  assert.equal(h.run('JSON.stringify(currentView().rival)').includes('departmentFunctionsPolicy'),false);
 }
});
test('sealed and terminal campaigns do not offer submission',()=>{
 for(const alter of ['game.players[0].submitted=JSON.parse(JSON.stringify(draft));','game.gameOver={reason:"test terminal"};']){
  const h=fresh();h.run("draft.decision='b';"+alter+'renderReady(currentView());');assert.equal(h.elements.get('#readyBtn').disabled,true);
 }
});

test('canonical Expanded readiness retains simultaneous blockers and quiet-plan validity',()=>{
 for(const version of [4,5,6,7]){
  const h=fresh(version);h.run(`expandedInterfaceEnabled=canonicalReviewEnabled;renderExpandedInterface=(_v,review)=>{expandedReview=review;};draft.focus=null;draft.allocation.service--;`);
  const before=bytes(h);h.run('renderReady(currentView());');assert.equal(bytes(h),before);assert(h.elements.get('#readyBtn').disabled);
  const ids=h.run('expandedReview.blockers.map(x=>x.id)');for(const id of ['focus','decision','allocation'])assert(ids.includes(id),version+': '+id);
  h.run(`newDraft(currentView());draft.decision='b';renderReady(currentView());`);assert.equal(h.elements.get('#readyBtn').disabled,false,'Expanded quiet rules '+version);assert.equal(h.run('expandedReview.blockers.length'),0);
 }
});
test('capital warns 2.5 points before the next tier, after this month\'s staged spending',()=>{
 // A bank at 9.6% fell to 7.6% Enhanced supervision in one ordinary month with no
 // warning; monthly declines of about two points are normal.
 const h=fresh(0),before=bytes(h);
 const warn=(ratio,spend)=>h.run(`(()=>{const v=currentView(),t=v.capitalTiers;const view={...v,me:{...v.me,capitalRatio:${ratio},capitalTier:${ratio}>=8?t[0]:t[1],stats:{...v.me.stats,capital:1000000}}};const w=capitalReviewWarning(view,${spend});return w?w.title+' :: '+w.text:null;})()`);
 assert.equal(warn(11,0),null);
 assert.match(warn(10.4,0),/^Capital is close to Enhanced supervision :: Capital ratio 10\.4%\. Below 8\.0% it becomes Enhanced supervision/);
 assert.match(warn(9.6,0),/^Capital is close to Enhanced supervision/);
 // Staged spending is expensed against capital: $100,000 of $1,000,000 takes 11.0% to 9.9%.
 assert.match(warn(11,100000),/staged spending of \$100,000 comes out of capital and alone lowers it to about 9\.9%/);
 assert.match(warn(7.6,0),/^Capital: Enhanced supervision :: Capital ratio 7\.6%\./);
 assert.equal(bytes(h),before);
});
test('required decisions use contextual targets that exist in the assembled page',()=>{
 const h=fresh(),html=require('../tools/build_game.js').assemble().html;
 h.run('draft.focus=null;draft.allocation.service--;');
 for(const item of h.run('monthlyPlanReview(currentView()).blockers'))assert(html.includes('id="'+item.target.slice(1)+'"'),item.target);
});
test('fresh campaign entry opens Overview and resets scrolling without changing the draft',()=>{
 const h=fresh();h.run("workspaceTab='operations';window.scrollTo=options=>{entryScroll=options};render=()=>{};");
 // The common transport harness stubs enterGame. Load its real definition.
 const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../src/ui/local-game.js'),'utf8');
 h.run(source.slice(source.indexOf('function enterGame('),source.indexOf('function leaveGame(')));
 const before=bytes(h);h.run('enterGame(true);');assert.equal(h.run('workspaceTab'),'overview');assert.equal(h.run('entryScroll.top'),0);assert.equal(bytes(h),before);
 h.run("workspaceTab='operations';entryScroll=null;enterGame(false);");assert.equal(h.run('workspaceTab'),'operations');assert.equal(h.run('entryScroll'),null);
});
console.log(JSON.stringify({suite:'usability-plan-review',checks,scope:'Production quotes, retained legacy review markup and canonical Expanded readiness; simultaneous blockers, optional quiet plans, preserved bids, original/Group4-7, read-only world and draft. Full-shell rendering/browser acceptance remain separate.'}));
