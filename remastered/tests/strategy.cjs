'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
require('../src/strategy.js');
require('../src/strategy-ui.js');
const {BW,Econ,Strategy:S}=globalThis;
const game=()=>BW.create({goals:[],duration:0,seed:15550});
const fund=(key,amount,extras={})=>({strategy:{research:{[key]:{fund:amount,...extras}}}});
const ctx={log(){}};
test('saves without strategy preserve bank identity and receive neutral local loyalty',()=>{
  const g=game(),b=g.banks[0];
  b.style='Commercial';delete b.strategy;
  const v=BW.view(g,'p0');
  assert.equal(v.banks[0].style,'Commercial');
  assert.equal(v.banks[0].strategy.mix,50);
  assert.equal(S.localChurn(v.banks[0],'d1'),1);
  assert.equal(v.banks[1].strategy,undefined);
  const next=BW.settle(g,{p0:{}});
  assert.equal(next.banks[0].strategy.chosen,false);
  assert.equal(next.banks[0].style,'Commercial');
  assert.equal(b.strategy,undefined);
});
test('preview is pure, posted identities are locked six months and cost money only on later changes',()=>{
  const g=game(),b=g.banks[0],before=structuredClone(b);
  const p={strategy:{style:'Premium',mix:80}};
  assert.equal(BW.validate(g,'p0',p),'');
  assert.equal(S.effects(b,p).wealth,1.45);
  assert.equal(S.effects(b,p).payroll,1.08);
  assert.equal(S.cost(b,p),0);
  const preview=Econ.forecast(g,b,p);
  assert.deepEqual(b,before);
  const next=BW.settle(g,{p0:p}),merged=next.banks[0];
  assert.equal(merged.income.payroll,preview.income.payroll);
  assert.equal(merged.strategy.mix,80);
  assert.equal(merged.style,'Premium');
  assert.equal(merged.strategy.lock,g.month+6);
  const switchPlan={strategy:{style:'Digital'}};
  assert.match(BW.validate(next,'p0',switchPlan),/month 7/);
  next.month=7;
  assert.equal(BW.validate(next,'p0',switchPlan),'');
  assert.equal(S.cost(merged,switchPlan),85000);
  assert.equal(BW.settle(next,{p0:switchPlan}).banks[0].income.projects,85000);
});
test('retention helps loyalty and offsets withdrawals at the cost of acquisition',()=>{
  const g=game(),b=g.banks[0],retain={strategy:{mix:100}},acquire={strategy:{mix:0}};
  const slow=S.effects(b,retain),fast=S.effects(b,acquire);
  assert.ok(slow.retail<fast.retail&&slow.churn<fast.churn);
  const protect=BW.settle(g,{p0:retain}),grow=BW.settle(g,{p0:acquire});
  for(const d of g.districts){
    assert.ok(S.localChurn(protect.banks[0],d.id)<S.localChurn(grow.banks[0],d.id));
  }
});
test('partial investment carries, models lock at tier one and routes at tier two',()=>{
  const g=game(),initial=g.banks[0];
  const first=BW.settle(g,{p0:fund('network',20000)}),b=first.banks[0];
  assert.equal(b.income.projects,20000);
  assert.equal(S.tier(b,'network'),0);
  assert.equal(S.effects(b).branchCost,1);
  const p=fund('network',35000,{model:2});
  assert.equal(S.tier(b,'network',p),1);
  assert.equal(S.tier(initial,'network'),0);
  assert.equal(S.effects(b,p).branchCost,.92*.85);
  const second=BW.settle(first,{p0:p});
  assert.match(BW.validate(second,'p0',fund('network',95000,{model:1})),/locks/);
  const third=BW.settle(second,{p0:fund('network',95000,{route:1})});
  assert.equal(S.tier(third.banks[0],'network'),2);
  assert.equal(S.effects(third.banks[0]).overhead,.88);
  assert.match(BW.validate(third,'p0',fund('network',1000,{route:0})),/locks/);
  assert.equal(BW.settle(third,{p0:{}}).banks[0].income.projects,0);
});
test('all 24 milestones and five combination bonuses apply exactly once',()=>{
  const g=game(),b=g.banks[0];
  for(let i=1;i<=4;i++){
    const research={};
    for(const k of Object.keys(S.paths))research[k]={fund:S.progress(b,k).limit,model:0,route:0};
    const p={strategy:{research}};
    assert.equal(S.validate(g,b,p),'');
    const before=S.effects(b,p);
    if(i===2)assert.equal(S.summary(g,b,p).filter(x=>x.startsWith('Unlock')).length,3);
    if(i===3)assert.equal(S.summary(g,b,p).filter(x=>x.startsWith('Unlock')).length,2);
    S.prepare(g,b,p,ctx);
    assert.deepEqual(S.effects(b),before);
    for(const k of Object.keys(S.paths))assert.equal(S.tier(b,k),i);
  }
  assert.ok(S.combinations.every(([,needs])=>S.unlocked(b,needs)));
  assert.ok(S.effects(b).loss<.7);
  assert.equal(S.summary(g,b,{}).length,0);
  assert.ok(S.validate(g,b,fund('digital',1)));
});
test('integration bonuses apply to acquired districts',()=>{
  const g=game(),b=g.banks[0];
  S.prepare(g,b,fund('acquisition',50000,{model:1}),ctx);
  S.transfer(g,b,{type:'branch',district:'d2'});
  assert.equal(b.strategy.loyalty.d2,70);
  assert.equal(b.strategy.loyalty.d1,60);
  S.transfer(g,b,{type:'bank'});
  assert.equal(b.strategy.loyalty.d1,70);
  assert.equal(b.strategy.loyalty.d2,80);
});
test('reject malformed and excessive orders before posting',()=>{
  const g=game();
  for(const strategy of [null,false,[],{mix:-1},{mix:101},{mix:5.5},{style:'unknown'},{research:null},
    {loyalty:{d2:100}},{research:{network:[]}},...[
      fund('risk',0,{model:3}),fund('risk',1000,{route:2}),fund('digital',-1),fund('digital',1),
      fund('network',55001),fund('network',1.5),fund('unknown',1000)
    ].map(p=>p.strategy)]){
    assert.ok(BW.validate(g,'p0',{strategy}),JSON.stringify(strategy));
  }
});
test('strategy screens render all paths and preview plans without modifying campaign data',()=>{
  globalThis.UI={money:n=>'$'+n,esc:v=>String(v)};
  const g=BW.view(game(),'p0'),b=g.banks[0],snapshot=structuredClone(b);
  const p=fund('network',55000,{model:2});
  const identity=globalThis.StrategyUI.render(g,b,p,'identity');
  const research=globalThis.StrategyUI.render(g,b,p,'research');
  assert.equal((identity.match(/data-st-style=/g)||[]).length,4);
  assert.match(identity,/type="range"/);
  assert.match(research,/Locks this month/);
  for(const k of Object.keys(S.paths))assert.ok(research.includes('data-st-path="'+k+'"'));
  assert.doesNotMatch(identity+research,/undefined|NaN/);
  assert.deepEqual(b,snapshot);
});

test('classic, variable, stress and 4.1 climates keep ten-month previews synchronized through settlement',()=>{
  for(const climate of Object.keys(S.climates)){
    let g=BW.create({goals:[],duration:0,seed:44557,climate});
    const before=structuredClone(g),preview=Array.from({length:10},(_,i)=>S.cycle(g,g.month+i));
    assert.deepEqual(g,before);
    for(const row of preview){
      assert.equal(g.month,row.month);
      assert.equal(g.baseRate,row.rate);
      assert.equal(g.phase,row.phase);
      const e=S.shock(g),next=BW.settle(g,{p0:{}});
      if(e.left===2){
        assert.ok(next.events.some(x=>x.text.includes(e.name)));
        assert.equal(S.shock(next).name,e.name);
        assert.equal(S.shock(next).left,1);
      }
      g=next;
    }
    const later=S.cycle(g,17).phase;
    if(climate==='classic')assert.equal(later,'Expansion');
    if(climate==='repeat')assert.equal(later,'Steady');
  }
});
test('seeded climates vary but one seed adds four downturn months to every stress block',()=>{
  const g=game(), reg=(climate,seed=g.seed)=>Array.from({length:48},(_,i)=>S.cycle({...g,seed,opts:{climate}},1+i).phase);
  const count=rows=>rows.filter(x=>x==='Downturn').length;
  assert.deepEqual(reg('variable'),reg('variable'));
  assert.notDeepEqual(reg('variable'),reg('variable',132));
  assert.equal(count(reg('variable'))+8,count(reg('stress')));
});
test('district events increase or reduce local demand and affect loyalty with resilience',()=>{
  const g=game(),b=g.banks[0],d=g.districts[S.shock(g).i];
  assert.equal(S.localShock(g,d,b),1);
  assert.equal(S.cityDemand(g,d),1.42);
  assert.equal(S.localShock(g,'d0',b),0);
  g.month=3;
  const bad=g.districts[S.shock(g).i];
  assert.equal(S.localShock(g,bad,b),-1);
  const low=S.loyaltyOutlook(g,b).find(x=>x.d===bad).after;
  b.strategy.research.risk={paid:S.paths.risk.costs[2],model:1,route:1};
  assert.equal(S.localShock(g,bad,b),-.5);
  assert.equal(S.loanDemand(g,bad,b),.79);
  assert.ok(S.loyaltyOutlook(g,b).find(x=>x.d===bad).after>low);
  assert.ok(S.localAppeal(g,bad,b)>1);
});
test('research specialization provides execution, product pricing and adverse-event protection',()=>{
  const b=game().banks[0];
  for(const [path,spec] of Object.entries(S.paths)){
    b.strategy.research[path]={paid:spec.costs[2],model:0,route:path==='operations'?0:1};
  }
  const e=S.effects(b);
  assert.equal(e.execution,1.5);
  assert.equal(e.loanYield,1.03);
  assert.equal(e.funding,.95);
  assert.equal(e.treasury,1);
  assert.equal(e.shock,.5);
  assert.equal(e.deposit,1.08);
  assert.equal(e.conversion,.8*.9);
});
test('district ledger, climate, retention forecast and all research nodes are safe on a private seat',()=>{
  globalThis.UI={money:n=>'$'+n,esc:v=>String(v)};
  const g=BW.view(BW.create({cities:4,climate:'variable',banks:8}),'p0'),b=g.banks[0],before=structuredClone(g);
  const f=S.customerForecast(g,b),x=S.districtData(g,g.districts[0],b);
  assert.equal(x.cells.reduce((n,c)=>n+c.households,x.openHouseholds),g.districts[0].population);
  assert.equal(x.cells.reduce((n,c)=>n+c.contracts,x.openContracts),x.firms.length*3);
  assert.ok(f.left>0&&f.churn>0&&Number.isFinite(f.net));
  const html=StrategyUI.market(g,b,{},g.districts[0])+StrategyUI.render(g,b,{},'outlook')+StrategyUI.render(g,b,{},'research');
  assert.equal((html.match(/data-st-tier=/g)||[]).length,24);
  assert.match(html,/District economy/);assert.match(html,/Regional outlook/);
  assert.match(StrategyUI.climate(g.opts),/Shuffle world seed/);
  assert.doesNotMatch(html,/NaN|undefined/);
  assert.deepEqual(g,before);
});
