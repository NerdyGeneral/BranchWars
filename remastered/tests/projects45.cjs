'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['economy','industry','core','strategy-ui','project-ui'])require('../src/'+name+'.js');
const {BW,Econ,Works,NetworkOffice,Products,StrategyUI,Strategy,Studies}=globalThis;
const make=opts=>BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',boardCalls:'off',...opts});
const close=(g,p)=>BW.settle(g,{p0:p,p1:{}});
const money=n=>'$'+n.toLocaleString('en-US');
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-8,v+' versus '+w);
const project=(g,b,p={})=>{
 const {render}=createProjectUI({money,esc:String,where:d=>d.name,kv:(k,v)=>k+' '+v,
   btn:(action,label)=>action+' '+label,outlook:order=>Outlook.project(g,b,order,1)});
 return render(g,b,p,false);
};
const software=(fund,model=0,route=0)=>({strategy:{research:{digital:{fund,model,route}}}});

test('Digital capability compares the actual cap and operating cost including discounts, without changing the draft',()=>{
 const g=make({boomtowns:true}),b=g.banks[0];
 for(const start of [48,96,100]){
   b.digital=start;
   for(const base of [{},software(65000,1)]){
     const before=structuredClone(g),order={...base,invest:'digital'};
     const q=Econ.digitalPreview(b,order);
     assert.equal(q.next,Math.min(100,start+10));
     assert.equal(q.monthly,Econ.forecast(g,b,order).income.overhead-Econ.forecast(g,b,base).income.overhead);
     near(q.household,(q.next-start)*.4);
     near(q.bid,(q.next-start)*.12);
     near(q.priority,(q.next-start)*.07);
     assert.equal(Products.reviewCapacity(b,order),Products.reviewCapacity(b,base));
     const preview=project(g,b,order);
     assert.match(preview,/Digital capability · bank-wide/);
     assert.ok(preview.includes('Digital score '+start+' → '+q.next));
     assert.ok(!preview.includes('class="loan-training"'));
     assert.equal(/value="digital"[^>]+disabled/.test(preview),start===100);
     assert.deepEqual(g,before);
     if(start!==100)assert.equal(close(g,order).banks[0].digital,q.next);
   }
 }
});
test('Digital preview includes the extra appeal only in markets offering rewards checking',()=>{
 const g=make({boomtowns:true,mainStreet:true}),b=g.banks[0];
 const draft={invest:'digital'};
 assert.doesNotMatch(project(g,b,draft),/Rewards checking adds/);
 const upgrade={...draft,products:{retail:'rewards'}};
 assert.match(project(g,b,upgrade),/Rewards checking adds 0\.6 more appeal points/);
 assert.match(project(g,b,upgrade),/helps win small business/);
 b.digital=96;
 assert.match(project(g,b,upgrade),/Rewards checking adds 0\.24 more appeal points/);
});
test('A studio only boosts its district, and a capability upgrade raises base appeal even outside that district',()=>{
 const g=make(),b=g.banks[0],d=g.districts[3];
 const base=Econ.intakeWeight(g,d,b),slots=Econ.serviceSlots(b);
 const studio={...b.sites.d0,district:'d2',condition:100,age:3,level:1};
 b.sites.d2=studio;b.facilities.d2='digital';b.branches.push('d2');
 near(Works.appeal(b,'d2','retail'),.4064);
 assert.equal(Works.appeal(b,'d3','retail'),0);
 assert.equal(Econ.intakeWeight(g,d,b),base);
 assert.equal(Econ.serviceSlots(b),slots+1);
 assert.equal(Econ.serviceSlots(b,{policy:{service:0}}),0);
 b.digital+=10;
 near(Works.appeal(b,'d2','retail'),.4244);
 assert.ok(Econ.intakeWeight(g,d,b)>base);
 assert.equal(Works.bankerCapacity(studio),3);
 assert.equal(Works.bankerCapacity({...studio,level:2}),5);
});
test('Remote coverage excludes customer offices, includes back offices and requires Operations staff',()=>{
 const g=make(),b=g.banks[0];
 const local=Works.appeal(b,'d0','retail');
 b.private.platform={kind:'license',left:0};
 b.sites.d2={...b.sites.d0,district:'d2'};b.facilities.d2='processing';b.branches.push('d2');
 assert.equal(NetworkOffice.files(b),20);
 near(Works.appeal(b,'d0','retail'),local);
 near(Works.appeal(b,'d2','retail'),.05);
 near(Works.appeal(b,'d3','retail'),.05);
 assert.equal(Works.appeal(b,'d3','commercial'),0);
 assert.equal(NetworkOffice.potential(b,{hire:3}),40);
 assert.equal(NetworkOffice.files(b,{platform:'cancel'}),0);
 assert.equal(NetworkOffice.files(b,{policy:{service:4}}),0);
 assert.equal(NetworkOffice.upkeep(b,{policy:{service:4}}),9500);
 assert.match(project(g,b),/Live · 5 of 6 districts/);
 const hold={products:{onboarding:'hold'}},priority={products:{onboarding:'priority'}};
 assert.equal(Products.reviewCapacity(b,hold),0);
 assert.match(project(g,b,hold),/reviews are paused/);
 assert.match(project(g,b,priority),/Priority adds 50%/);
 assert.equal(Products.reviewCapacity(b,priority)-Products.reviewCapacity(b,{...priority,platform:'cancel'}),30);
});
test('Core digital software is separate from capability and each tier adds ten standard reviews',()=>{
 let g=make(),b=g.banks[0],last=0;
 for(const target of Strategy.paths.digital.costs){
   const p=software(target-last),cap=Products.reviewCapacity(b);
   assert.equal(Products.reviewCapacity(b,p),cap+10);
   const view=project(g,b,p);
   assert.match(view,/base application reviews/);
   assert.match(view,/Planned/);
   assert.ok(!view.includes('undefined'));
   g=close(g,p);b=g.banks[0];last=target;
   assert.equal(b.digital,48);
   assert.equal(b.strategy.research.digital.paid,target);
 }
 assert.match(project(g,b),/View research/);
});
test('Advanced digital shortcuts honor partial studies, existing goals and separate funding',()=>{
 const g=make(),b=g.banks[0],order={strategy:{study:{id:'digitalArchitecture',fund:100000}}};
 assert.equal(StrategyUI.nextDigitalStudy(b,{}),'digitalArchitecture');
 assert.equal(Products.reviewCapacity(b,order)-Products.reviewCapacity(b),8);
 const after=close(g,order),next=after.banks[0];
 assert.ok(Studies.complete(next,'digitalArchitecture'));
 assert.equal(StrategyUI.nextDigitalStudy(next,{}),'selfServiceOnboarding');
 next.strategy.studies.workflowAutomation=20000;
 assert.equal(StrategyUI.nextDigitalStudy(next,{}),'workflowAutomation');
 const goal={strategy:{studyGoal:'creditAnalytics'}};
 assert.equal(StrategyUI.nextDigitalStudy(next,goal),'creditAnalytics');
 assert.equal(Strategy.tier(next,'digital'),0);
 assert.equal(next.digital,b.digital);
});
test('The final review shows the committed project cost and the appropriate effect',()=>{
 const g=make(),b=g.banks[0];
 const {summary}=createProjectUI({money,where:d=>d.name});
 for(const [invest,text] of [['digital','Digital capability 48 → 58'],['training','loss reduction 0% → 3.5%'],
     ['marketing','Downtown · +50 household appeal points for 3 months'],['audit','risk before monthly checks 12 → 0']]){
   const line=summary(g,b,{invest,policy:{focus:'d1'}});
   assert.ok(line.includes('$60,000 once')&&line.includes(text),line);
 }
 assert.equal(summary(g,b,{}),'');
});
test('Training, ads and audit guides explain only the selected work and respect active or maxed benefits',()=>{
 const g=make(),b=g.banks[0];
 const training=project(g,b,{invest:'training'});
 assert.match(training,/class="loan-training"/);
 assert.match(training,/3\.5%/);
 assert.match(training,/Estimated losses avoided/);
 b.training=10;
 assert.match(project(g,b),/value="training"[^>]+disabled/);
 b.compliance=9;
 const audit=project(g,b,{invest:'audit'});
 assert.match(audit,/9 of 32 possible/);
 assert.doesNotMatch(audit,/class="loan-training"/);
 const p={policy:{focus:'d1'},invest:'marketing'};
 const ad=project(g,b,p);
 assert.match(ad,/Focus district Downtown/);
 assert.match(ad,/M1 – M3/);
 assert.doesNotMatch(ad,/class="loan-training"/);
 const next=close(g,p);
 assert.equal(next.banks[0].controls.ads.left,2);
 assert.match(project(next,next.banks[0]),/value="marketing"[^>]+disabled/);
});
