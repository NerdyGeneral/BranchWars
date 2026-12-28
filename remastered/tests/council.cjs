const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ['economy','industry','core'])require('../src/'+m);
const make=(o={})=>BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,goals:[],duration:0,...o});
function reconcile(g){
 for(const b of g.banks.filter(b=>b.active)){
  assert.equal(b.cash+b.loans+b.securities,b.deposits+b.debt+b.equity);
  assert.equal(b.staff,b.people.roster.length);
  assert.equal(b.staff,Object.values(People.counts(b)).reduce((a,v)=>a+v,0));
  assert.ok(Number.isFinite(b.people.morale)&&b.people.morale<=100);
 }
}
test('All 26 original monthly questions offer two posted alternatives with stable replay',()=>{
 const seen=new Set();
 for(let seed=1;seed<=26;seed++){
   const g=make({seed,boardCalls:'required'}),b=g.banks[0];
   const [k]=Council.event(b);seen.add(k);
   assert.match(BW.validate(g,'p0',{}),/board response/i);
   const p0={response:'a'},p1={response:'b'};
   assert.equal(BW.validate(g,'p0',p0),'');
   const next=BW.settle(g,{p0,p1});reconcile(next);
   assert.deepEqual(next,BW.settle(g,{p1,p0}));
   for(let i=0;i<2;i++){
     const x=Council.answer(b,i?p1:p0);
     const after=next.banks[i];
     assert.equal(after.income.projects,x.cost||0);
     const projection=People.outlook(g,g.banks[i],i?p1:p0);
     assert.equal(after.people.lastMorale.after,projection.after);
     assert.equal(after.people.morale,projection.after);
     assert.equal(projection.factors['Board decision'],x.morale||0);
     assert.equal(after.equity,g.banks[i].equity+after.profit+(x.capital||0));
   }
   assert.notEqual(Council.event(next.banks[0])[0],k);
 }
 assert.equal(seen.size,26);
 const g=make({boardCalls:'required',absence:'delegate'});
 assert.equal(BW.settle(g,{p0:{response:'a'}}).month,2);
 assert.ok(BW.validate(make({boardCalls:'off'}),'p0',{response:'a'}));
});
test('Special actions require permission and a defense prevents transfers without erasing the cost',()=>{
 const p0={contest:{type:'depositRaid',target:'b1'}};
 assert.ok(BW.validate(make(),'p0',p0));
 const g=make({raids:true});
 assert.ok(BW.validate(g,'p0',{contest:{type:'depositRaid',target:'b0'}}));
 const blocked=BW.settle(g,{p0,p1:{contest:{type:'liquidityDefense'}}});
 const open=BW.settle(g,{p0,p1:{}});
 reconcile(blocked);reconcile(open);
 assert.ok(open.districts[0].deposits.b0>blocked.districts[0].deposits.b0);
 assert.equal(blocked.banks[0].income.projects,48000);
 assert.ok(blocked.events.some(e=>e.text.includes('defense held')));
 for(const type of ['commercialRaid','talentRaid']){
   const plan={contest:{type,target:'b1'}};
   const covered=BW.settle(g,{p0:plan,p1:{contest:{type:Council.actions[type][3]}}});reconcile(covered);
   assert.equal(covered.banks[1].staff,g.banks[1].staff);
   const h=BW.settle(g,{p0:plan,p1:{}});reconcile(h);reconcile(BW.settle(h,{p0:{},p1:{}}));
 }
});
test('Classic and financial compare at expiry, domination needs 55% in every market',()=>{
 for(const contest of ['classic','financial']){
   let g=make({contest,duration:2});
   g=BW.settle(g,{p0:{},p1:{}});assert.equal(g.over,null);
   g=BW.settle(g,{p0:{},p1:{}});assert.ok(g.over);
   const key=contest==='classic'?'score':'earnings';
   const t=g.ranks.map(x=>x.vals[key]);assert.ok(t[0]>=t[1]);
   if(t[0]!==t[1])assert.equal(g.over.winner,g.ranks[0].id);
   for(const row of g.ranks){
     assert.equal(row.breakdown.length,7);
     assert.ok(row.vals.score<=1000);
     assert.equal(row.breakdown[6],People.workforce(g.banks.find(b=>b.id===row.id)));
   }
 }
 const g=make({contest:'dominance'});g.companies=[];g.loans=[];
 for(const d of g.districts)d.households={b0:54,b1:46};
 BW.score(g,true);assert.equal(g.over,null);
 for(const d of g.districts)d.households={b0:55,b1:45};
 BW.score(g,true);assert.equal(g.over.winner,'b0');
 assert.equal(g.banks[0].badges[0],1);
});
test('Buyout pressure takes two consecutive qualifying months after M23, shareholder defense breaks the sequence',()=>{
 const g=make({buyouts:true});
 const [lead,weak]=g.ranks;
 g.banks.find(x=>x.id===weak.id).equity=500;
 lead.vals.score=960;weak.vals.score=300;
 g.month=23;Council.buyout(g,{});assert.equal(g.over,null);
 g.month=24;Council.buyout(g,{});assert.equal(g.over,null);
 g.month=25;Council.buyout(g,{[weak.id]:{contest:{type:'takeoverDefense'}}});assert.equal(g.over,null);
 g.month=26;Council.buyout(g,{});assert.equal(g.over,null);
 g.month=27;Council.buyout(g,{});assert.equal(g.over.winner,lead.id);
});
test('Private statements, cumulative milestones and sandbox rules survive reopening',()=>{
 let g=make({contest:'sandbox',duration:2,buyouts:true});
 assert.equal(g.opts.duration,0);assert.equal(g.opts.buyouts,false);
 g.banks[0].strategy.wins=8;g.banks[0].distress=3;g.banks[0].compliance=100;
 for(let i=0;i<3;i++){g=BW.settle(g,{p0:{},p1:{}});reconcile(g)}
 assert.equal(g.over,null);assert.equal(g.banks[0].badges[2],1);
 const v=BW.view(g,'p0'),row=v.history.at(-1).stats;
 assert.ok(row.b0.income);assert.ok(!row.b1.income);
 assert.equal(row.b1.morale,undefined);assert.equal(v.banks[1].queue,undefined);
 assert.equal(v.banks[1].people,undefined);
});

test('All eight franchise mandates track their own progress without changing the campaign win rule',()=>{
 for(const key of Object.keys(Council.mandates)){
   const g=make({personal:key}),b=g.banks[0];
   const o=Council.personal(g,b);
   assert.equal(o.name,Council.mandates[key]);assert.ok(o.rows.length>0);
   assert.equal(o.met,o.rows.every(x=>x.met));
   assert.equal(g.over,null);
 }
 const g=make({personal:'people'}),b=g.banks[0];
 assert.equal(Council.personal(g,b).met,false);
 b.staff=10;b.people.morale=82;
 b.strategy.research.operations={paid:Strategy.paths.operations.costs[1]};
 assert.equal(Council.personal(g,b).met,true);
 assert.equal(g.over,null);
});
test('Retention and board answers appear together in morale forecast, posted history and Journal',()=>{
 const g=make({raids:true,seed:1}),b=g.banks[0];
 const p={response:'a',contest:{type:'retentionDefense'},people:{care:'bonus'}};
 const preview=People.outlook(g,b,p),h=BW.settle(g,{p0:p,p1:{}});
 assert.equal(preview.factors['Retention package'],3);
 assert.equal(h.banks[0].people.morale,preview.after);
 assert.equal(h.history.at(-1).stats.b0.morale,preview.after);
 assert.ok(h.events.some(x=>x.bank==='b0'&&x.text.includes('Morale '+preview.before+' → '+preview.after)&&x.text.includes('Retention package +3')));
});
