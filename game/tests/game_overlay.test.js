'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const source=process.argv.includes('--source')?require('../tools/build_game').assemble().html:fs.readFileSync(path.join(root,'BRANCH_WARS.html'),'utf8');
const elements=new Map();let focused=null;
function node(id){const classes=new Set(['hidden']);return {id,classes,inert:false,disabled:false,isConnected:true,textContent:'',innerHTML:'',focus(options){focused=this;this.focusOptions=options},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)}}}
for(const id of ['.shell','#privacyScreen','#resolutionScreen','#privacyContinue','#resolutionContinue','#privacyTitle','#privacyText','#resolutionTitle','#resolutionSummary','#resolutionList'])elements.set(id,node(id));
const origin=node('origin'),c={$:s=>elements.get(s),document:{activeElement:origin},lastResolutionId:0,esc:s=>s,seat:0,draft:{},draftOwner:'owner',lastCycle:1,privacyNext:null,render(){}};
const card={scrollTop:900};elements.get('#resolutionScreen').querySelector=selector=>selector==='.resolution-card'?card:null;
// Include the real owner-only display adapter now used by maybeResolution;
// the empty opening-view fixture must preserve its original result text.
vm.createContext(c);
const announcementStart=source.indexOf('function announcementResolutionMarkup('),announcementEnd=source.indexOf('function renderBankAnnouncements(',announcementStart);
assert(announcementStart>=0&&announcementEnd>announcementStart,'Results require the actual announcement display adapter');
vm.runInContext(source.slice(announcementStart,announcementEnd),c);
vm.runInContext(source.slice(source.indexOf('function initiativeFeedback('),source.indexOf('async function submitPlan')),c);
const run=s=>vm.runInContext(s,c);
run("maybeResolution({resolutionId:1,resolution:['test result'],cycle:2,gameOver:false})");
assert.equal(elements.get('#resolutionList').innerHTML,'<li>test result</li>');
assert.equal(elements.get('#resolutionTitle').textContent,'MONTH 1 RESULTS','Results use the same month numbering as the header');
assert.equal(elements.get('#resolutionContinue').textContent,'Continue to month 2');
assert.equal(focused,elements.get('#resolutionTitle'));
assert.equal(focused.focusOptions.preventScroll,true);
assert.equal(card.scrollTop,0,'Long results begin at the heading and first announcement');
assert.equal(elements.get('.shell').inert,true);
assert.equal(elements.get('#resolutionScreen').classes.has('hidden'),false);
let prevented=0;c.key={key:'Tab',shiftKey:true,preventDefault(){prevented++}};run('gameOverlayKey(key)');assert.equal(prevented,1);
assert.equal(focused,elements.get('#resolutionContinue'));
run("closeGameOverlay('#resolutionScreen')");assert.equal(elements.get('.shell').inert,false);assert.equal(focused,origin);
card.scrollTop=900;run("maybeResolution({resolutionId:2,resolution:['next result'],cycle:3,gameOver:false})");
assert.equal(card.scrollTop,0,'A later round resets the prior reading position');assert.equal(focused,elements.get('#resolutionTitle'));
run("closeGameOverlay('#resolutionScreen')");
// Escape continues from results (same handler as the button) but never skips the privacy handoff.
let clicked=0;elements.get('#resolutionContinue').click=()=>{clicked++};elements.get('#privacyContinue').click=()=>{clicked+=10};
run("maybeResolution({resolutionId:3,resolution:['third result'],cycle:4,gameOver:false})");
c.key={key:'Escape',preventDefault(){}};run('gameOverlayKey(key)');assert.equal(clicked,1,'Escape continues from results');
run("closeGameOverlay('#resolutionScreen')");c.key={key:'Tab',shiftKey:true,preventDefault(){prevented++}};
run("showPrivacy(1,'Other bank','Plan sealed')");assert.equal(focused,elements.get('#privacyContinue'));assert.equal(elements.get('.shell').inert,true);
run('gameOverlayKey(key)');assert.equal(prevented,2);assert.equal(focused,elements.get('#privacyContinue'));
c.key={key:'Escape',preventDefault(){}};run('gameOverlayKey(key)');assert.equal(clicked,1,'Escape does not pass the privacy screen');c.key={key:'Tab',shiftKey:true,preventDefault(){prevented++}};
run('privacyNext()');assert.equal(c.seat,1);assert.equal(c.draft,null);assert.equal(c.draftOwner,'');assert.equal(elements.get('.shell').inert,false);
assert.equal(elements.get('#privacyScreen').classes.has('hidden'),true);
run('gameOverlayKey(key)');assert.equal(prevented,2,'ordinary navigation is not trapped');
assert.match(source, /id="privacyScreen"[^>]*role="dialog"[^>]*aria-modal="true"/);
assert.match(source, /id="resolutionScreen"[^>]*role="dialog"[^>]*aria-modal="true"/);
assert.match(source, /id="resolutionTitle"[^>]*tabindex="-1"/);
assert(source.includes("document.addEventListener('keydown',gameOverlayKey)"));
// A runoff result opens the deposit editor for this edition without staging anything.
vm.runInContext(source.slice(source.indexOf('function deskLead('),source.indexOf('function deskCommand(')),c);
c.money=c.overviewDollars=n=>'$'+n;c.expandedInterfaceEnabled=v=>v.expanded;
c.executiveNewAwards=()=>[];c.executiveStory=()=>'';c.executiveOutcomes=()=>'';
const summary=elements.get('#resolutionSummary'),button={};
summary.querySelector=selector=>selector==='[data-review-deposits]'&&summary.innerHTML.includes('data-review-deposits')?button:null;
let route=null;c.openInterfaceWorkspace=(workspace,view,context)=>{route={workspace,view,...context}};c.navigateBankOverview=item=>{route={...item}};
for(const expanded of [false,true]){
 c.result={expanded,me:{id:'owner',score:1,operatingReport:{cycle:4,profit:1,depositRunoff:20}},rival:{score:2},cycle:5,resolution:['results']};
 run('showResolution(result)');
 assert.match(summary.innerHTML,expanded?/Banking → Deposits/:/Operations → Monthly plan/);
 const before=clicked;button.onclick();assert.equal(clicked,before+1);
 assert.deepEqual(route,expanded?{workspace:'banking',view:'deposits',objectId:'base'}:{tab:'operations',desk:'funding',target:'#depositPricingTitle'});
 assert.doesNotMatch(run('deskResults({...result,gameOver:true},4)'),/data-review-deposits/);
 c.result.me.operatingReport.depositRunoff=0;
 assert.doesNotMatch(run('deskResults(result,4)'),/data-review-deposits/);
}
console.log('Game overlays: results start at the heading, reset scrolling, keep keyboard continuation, inert background and privacy-seat handoff.');
