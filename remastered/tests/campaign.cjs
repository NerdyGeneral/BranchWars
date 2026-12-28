'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const module of ['economy','industry','core','net'])require('../src/'+module+'.js');
const fresh=(changes={})=>BW.create({mode:'pass',banks:4,humans:4,goals:['territory'],duration:60,...changes});
const bid={bids:[{company:'c3',service:'loan',amount:400000,rate:7}]};
test('all territorial rules score active relationships and allow an office-free recovery',()=>{
 for(const rule of ['leader','majority','lead','proportional']){
   let g=fresh({rule,months:2,districtTarget:4});g.companies=[];g.loans=[];
   for(const d of g.districts)d.households={b0:30,b1:29,b2:21,b3:20};
   BW.score(g,false); const n=g.ranks.find(r=>r.id==='b0').vals.territory;
   assert.ok(Math.abs(n-({leader:6,lead:0,majority:0,proportional:1.8})[rule])<1e-6);
   for(const d of g.districts)d.households={b0:30,b1:30,b2:20,b3:20};
   BW.shares(g);assert.equal(g.districts[0].control,null);
   for(const b of g.banks)b.branches=[];
   for(const d of g.districts)d.households={b0:85,b1:5,b2:5,b3:5};
   BW.score(g,true);assert.equal(g.records.b0.streak,1);assert.equal(g.over,null);
   g.month++;BW.score(g,true);assert.equal(g.over.winner,'b0');
 }
});
test('earnings standings and winner ignore unrelated enterprise scores',()=>{
 let g=fresh({goals:['earnings'],targets:{earnings:100000}});
 Object.assign(g.banks[0],{earnings:120000,rep:0,staff:0,digital:0});
 Object.assign(g.banks[1],{earnings:95000,rep:100,staff:15,digital:100});
 BW.score(g,true);assert.equal(g.ranks[0].id,'b0');assert.equal(g.over.winner,'b0');
 assert.ok(g.ranks[0].vals.score<g.ranks[1].vals.score);
});
test('all targets, board mandate, ties and expiry',()=>{
 let g=fresh({goals:['earnings','territory'],requireAll:true,duration:2,months:2,districtTarget:6});
 g.banks[1].earnings=4000000;BW.score(g,true);assert(!g.over);g.month=2;BW.score(g,true);assert.equal(g.over.winner,null);
 g=fresh({goals:['score'],targets:{score:100}});BW.score(g,true);assert(g.over);
 g=fresh({goals:['mandate'],targets:{mandate:20}});BW.score(g,true);assert(g.over);
 g=fresh({goals:['return'],targets:{return:10}});
 g.issuers.b0.lastPrice=g.issuers.b0.initialPrice*1.05;g.issuers.b0.perSharePaid=g.issuers.b0.initialPrice*.07;BW.score(g,true);
 assert.equal(g.over.winner,'b0');
 g=fresh({goals:['survival']});g.banks.slice(1).forEach(b=>b.active=false);BW.score(g,true);assert.equal(g.over.winner,'b0');
});
test('pass and room results agree for an Atlas offer even after interrupted submission',()=>{
 const g=fresh({banks:3,humans:2}),orders={p0:bid,p1:{policy:{focus:'d2'}}};
 const local=BW.settle(g,orders);
 const r={g:BW.clone(g),orders:{},receipts:{},due:0};
 for(const [pid,plan] of Object.entries(orders).reverse()){
  const req={id:'sample-order-'+pid,month:1,plan};
  assert(Net.Room.lock(r,pid,req));assert.equal(Net.Room.lock(r,pid,req),false)
 }
 const resumed=BW.clone(r);assert(Net.Room.advance(resumed));assert.deepEqual(resumed.g,local);
 assert.equal(local.loans.filter(l=>l.company==='c3').length,1);
 assert.equal(Net.Room.advance(resumed),false);
 const v=BW.view(local,'p1');assert(!v.banks[0].policy&&!v.banks[0].private&&v.players[0].cash===undefined);
 assert.throws(()=>BW.settle(v,{}));assert.equal(g.month,1);
});
test('absence policy uses precommitted choices and prevents a stalled turn',()=>{
 const g=fresh({absence:'choice',humans:2}),g2=BW.settle(g,{p0:{fallback:'ai'},p1:{fallback:'delegate'}}),g3=BW.settle(g2,{});
 assert(g3.events.some(e=>e.bank==='b0'&&e.text.includes('Interim')));
 assert(g3.events.some(e=>e.bank==='b1'&&e.text.includes('delegation')));
 const h=fresh({absence:'wait'});assert.throws(()=>BW.settle(h,{}));
});
test('closing and reopening a working office does not remove digital presence',()=>{
 const g=fresh(),id=g.banks[0].branches[0],h=BW.settle(g,{p0:{branch:id}});
 assert(!h.banks[0].branches.includes(id));assert(h.districts.find(d=>d.id===id).share.b0>0);
 const j=BW.settle(h,{p0:{branch:id}});assert.equal(j.banks[0].queue[0].progress,1);
 assert(!j.banks[0].branches.includes(id));assert(BW.settle(j,{p0:{}}).banks[0].branches.includes(id));
});
test('forecast and balances remain stable after a checkpoint with a different inspected district',()=>{
 let g=fresh(),plan={policy:{focus:'d3'},...bid},save={game:g,plan,district:'d2'};
 const f=Econ.forecast(g,g.banks[0],plan),re=BW.clone(save);
 assert.equal(re.game.banks[0].policy.focus,'d0');assert.equal(re.plan.policy.focus,'d3');
 assert.deepEqual(Econ.forecast(re.game,re.game.banks[0],re.plan),f);
 assert.deepEqual(BW.settle(g,{p0:plan}),BW.settle(re.game,{p0:re.plan}));
});
test('seeded campaign stays reproducible after six months on large and small maps',()=>{
 for(const cities of [1,2,4]){
  let g=BW.create({cities,banks:4*cities,maxBanks:4*cities,goals:[],duration:0}),copy=BW.clone(g);
  for(let m=0;m<6;m++){
    g=BW.settle(g,{p0:m?{}:bid});copy=BW.settle(copy,{p0:m?{}:bid});
    assert.deepEqual(g,copy);assert.equal(g.districts.length,cities*6)
  }
 }
});

test('capital runway rolls scheduled payments once and carries new loans into later periods',()=>{
 const g=fresh(),b=g.banks[0],p={...bid,hire:1,invest:'training',funding:'sell'};
 const snapshot=JSON.stringify(g),f=Econ.forecast(g,b,p),rows=Econ.runway(g,b,p);
 assert.equal(rows.length,3);
 assert.equal(rows[0].loans,b.loans+400000-f.principal-f.income.losses);
 assert.equal(rows[0].capital,f.capital);
 assert(rows[1].loans<rows[0].loans&&rows[2].loans<rows[1].loans);
 assert(rows.every(r=>r.stress<=r.capital));assert.equal(JSON.stringify(g),snapshot);
});
test('a larger bank assigns a merged workforce and charges severance once',()=>{
 let g=fresh({humans:2});let ai=g.banks[2];ai.staff=28;ai.profit=-100000;
 const h=BW.settle(g,{p0:{hire:-1},p1:{}});
 assert.equal(h.banks[0].staff,6);assert.equal(h.banks[0].income.projects,6000);
 assert(h.banks[2].staff<28);assert(h.banks[2].policy.lending>0);
 assert(BW.validate(g,'p0',{hire:-5}));
});
