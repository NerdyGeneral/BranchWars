'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
for(const f of ['economy','industry','core','strategy-ui'])require('../src/'+f+'.js');
const {Studies:A,Strategy:S,Products:P,BW,Econ,Managers}=globalThis;
const game=()=>BW.create({mode:'pass',banks:3,maxBanks:3,humans:3,duration:0,goals:[]});
const order=(id,fund)=>({strategy:{study:{id,fund}}});
const next=(g,p={})=>BW.settle(g,{p0:p,p1:{},p2:{}});
test('Eight families and 48 projects apply once through either independent route',()=>{
 assert.equal(Object.keys(A.families).length,8);
 assert.equal(Object.keys(A.nodes).length,48);
 for(const path of Object.values(A.trees))for(const choice of [[0,1,2,5,3,4],[0,3,4,5,1,2]]){
   const g=game(),b=g.banks[0];
   for(const i of choice){
     const id=path[i],before=S.effects(b);
     assert.ok(A.available(b,id));
     let total=0;
     while(!A.complete(b,id)){
       const fund=A.limit(b,id);assert.ok(fund<=100000&&fund>0);
       const p=order(id,fund);
       assert.equal(S.validate(g,b,p),'');assert.equal(S.cost(b,p),fund);
       const expected=S.effects(b,p);
       S.prepare(g,b,p,{log(){}});
       assert.deepEqual(S.effects(b),expected);
       total+=fund;
     }
     assert.equal(total,A.nodes[id].price);
     assert.notDeepEqual(S.effects(b),before,id);
     assert.ok(S.validate(g,b,order(id,1000)));
   }
   assert.deepEqual(b.strategy.research,{});
 }
});
test('Project goals choose the cheapest remaining route and validate the monthly cap',()=>{
 const g=game(),b=g.banks[0];
 assert.deepEqual(A.route(b,'wealthNetwork'),{ids:['advisoryDesk','personalPlans','estatePlanning','wealthNetwork'],cost:680000,months:8});
 for(const study of [null,[],{id:'advisoryDesk',fund:0},{id:'advisoryDesk',fund:100001},
   {id:'advisoryDesk',fund:5000,completed:true},{id:'privateBankers',fund:15000},{id:'constructor',fund:5000},{id:'advisoryDesk',fund:0.5}]){
   assert.ok(BW.validate(g,'p0',{strategy:{study}}));
 }
 for(const studyGoal of ['x','constructor',0,null,{}])assert.ok(BW.validate(g,'p0',{strategy:{studyGoal}}));
 assert.equal(A.suggest(g,b,{},500),null);
 const p=order('advisoryDesk',100000);
 const h=next(next(g,p),order('privateBankers',30000));
 assert.deepEqual(A.route(h.banks[0],'wealthNetwork'),{ids:['privateBankers','familyOffices','wealthNetwork'],cost:550000,months:7});
 assert.equal(h.banks[0].income.projects,30000);
 assert.equal(BW.view(h,'p1').banks[0].strategy,undefined);
 assert.deepEqual(next(h),next(JSON.parse(JSON.stringify(h))));
});
test('Goals honor research limits, suggestion-only, pause, direct decisions and protected cash',()=>{
 const g=game(),goal='exitSignals';
 const p={strategy:{studyGoal:goal},mandates:{research:{mode:'suggest',budget:50000}}};
 const b=g.banks[0],result=Managers.propose(g,b,p);
 assert.equal(result.plan.strategy.study,undefined);
 assert.equal(result.results[0].cost,50000);
 assert.equal(next(g,p).banks[0].strategy.studies,undefined);
 p.mandates.research.mode='auto';
 assert.equal(next(g,{...p,hold:true}).banks[0].strategy.studies,undefined);
 assert.equal(next(g,{...p,mandates:{...p.mandates,floor:50000000}}).banks[0].strategy.studies,undefined);
 const direct=next(g,{...p,strategy:{studyGoal:goal,study:{id:'marketPlanning',fund:1000}}});
 assert.deepEqual(direct.banks[0].strategy.studies,{marketPlanning:1000});
 let h=next(g,p);
 assert.equal(h.banks[0].strategy.studies.segmentation,50000);
 for(let i=0;i<4;i++)h=next(h);
 assert.equal(h.banks[0].strategy.studies.exitSignals,140000);
 assert.equal(A.target(h.banks[0]),null);
 assert.ok(h.banks[0].income.projects<=50000);
});
test('Advanced projects coexist with regular tiers and benefit the banking operations they name',()=>{
 const g=game(),b=g.banks[0],initial=P.reviewCapacity(b);
 const p={strategy:{study:{id:'marketPlanning',fund:100000},research:{risk:{fund:55000}}}};
 assert.equal(BW.validate(g,'p0',p),'');
 assert.equal(Econ.forecast(g,b,p).cost,155000);
 const h=next(g,p),x=h.banks[0];
 assert.equal(S.tier(x,'risk'),1);
 assert.equal(P.reviewCapacity(x),initial+5);
 assert.equal(x.income.projects,155000);
 const base=P.clientFlow(g,b,b.products).capacity;
 b.strategy.studies={advisoryDesk:100000,privateBankers:140000,attribution:140000,segmentation:100000};
 assert.ok(P.clientFlow(g,b,b.products).capacity>base);
 const k=next(g,{invest:'marketing'});
 assert.ok(k.banks[0].products.adReport.applied>0);
});
test('Advanced research lists every project, its goal and prerequisites without changing the seat',()=>{
 const g=BW.view(next(game(),{strategy:{studyGoal:'wealthNetwork'}}),'p0');
 const b=g.banks[0],prior=structuredClone(g);globalThis.UI={money:n=>'$'+n,esc:String};
 const html=StrategyUI.render(g,b,{},'studies');
 assert.match(html,/Advisory Desk/);assert.match(html,/Integrated Advisory Network/);
 assert.match(html,/id="study-search"/);
 assert.deepEqual([...html.matchAll(/data-study-group="([^"]+)"/g)].map(m=>m[1]),Object.keys(A.families));
 assert.deepEqual([...html.matchAll(/studyItem45" data-st-project="([^"]+)"/g)].map(m=>m[1]),Object.keys(A.nodes));
 assert.match(html,/data-st-project="wealthNetwork" aria-pressed="true"/);
 assert.match(html,/Fund Advisory Desk first/);
 assert.match(html,/data-st-max="advisoryDesk"/);
 assert.doesNotMatch(html,/data-st-family=/);
 assert.doesNotMatch(html,/NaN|undefined/);
 assert.deepEqual(g,prior);
});
