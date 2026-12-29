'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const k of ['economy','industry','core'])require('../src/'+k+'.js');
const {BW,Econ,Works:W,Industry}=globalThis;
const fresh=(extra={})=>BW.create({mode:'pass',humans:3,banks:3,maxBanks:3,goals:[],duration:0,boardCalls:'off',...extra});
const turn=(g,a={},b={},c={})=>BW.settle(g,{p0:a,p1:b,p2:c});
const job=(type,district,paused=false)=>({type,district,paused});
const keep=(j,paused=false)=>({id:j.id,paused});
const reload=g=>JSON.parse(JSON.stringify(g));
function reconcile(g){
  for(const b of g.banks.filter(b=>b.active)){
    const sites=W.sites(b);
    assert.deepEqual(b.branches,W.coverage(b));
    assert.equal(new Set(sites.map(s=>s.id)).size,sites.length);
    assert.equal(new Set(b.queue.map(j=>j.id)).size,b.queue.length);
    assert.equal(b.cash+b.loans+b.securities,b.deposits+b.debt+b.equity);
    for(const person of b.people.roster)if(person.site)assert.ok(W.site(b,person.site));
    for(const d of g.districts)assert.equal(W.count(b,d.id),sites.filter(s=>s.district===d.id).length+
      b.queue.filter(j=>j.district===d.id&&W.isOffice(j.type)).length);
  }
}
test('4.1 migration keeps existing sites, pending orders, assigned bankers and balances',()=>{
  const g=fresh(),b=g.banks[0];
  for(const k of ['construction','boardCalls','climate','productRules','contest','raids','buyouts'])delete g.opts[k];
  for(const bank of g.banks){
    for(const k of ['queue','workSerial','siteSerial','instantBuild'])delete bank[k];
    for(const s of Object.values(bank.sites))delete s.district;
    delete bank.people.morale;
  }
  b.people.roster[1].site='d0';
  b.sites.d0={age:14,condition:82,level:2};b.facilities.d0='digital';
  const before=structuredClone(g),v=BW.view(g,'p0').banks[0];
  assert.equal(v.people.roster[1].site,'d0');
  assert.deepEqual(W.site(v,'d0'),{age:14,condition:82,level:2,district:'d0',id:'d0',type:'digital'});
  for(const k of ['cash','loans','deposits','equity','staff'])assert.equal(v[k],b[k]);
  const p={branch:'d2',office:'digital'};
  assert.equal(BW.validate(g,'p0',p),'');
  assert.deepEqual(g,before);
  const after=turn(g,p);
  assert.equal(after.banks[0].income.projects,95000);
  assert.equal(after.banks[0].queue[0].progress,1);
  const done=turn(reload(after));
  assert.equal(W.resolve(done.banks[0],'d2').type,'digital');
  assert.equal(done.banks[0].income.projects,0);
  assert.equal(done.banks[0].people.roster[1].site,'d0');
  reconcile(done);
});
test('A 4.1 branch listing resolves its only site and rejects ambiguity after a second site opens',()=>{
  const g=fresh(),b=g.banks[0],order={industry:[{type:'list',lot:{type:'branch',district:'d0'}}]};
  delete b.queue;delete b.sites.d0.district;delete g.opts.construction;
  const snapshot=structuredClone(order);
  assert.equal(BW.validate(g,'p0',order),'');
  const listed=turn(g,order);
  const listing=listed.listings.find(x=>x.lot.type==='branch'&&x.lot.district==='d0');
  assert.equal(listing.lot.site,'d0');
  assert.deepEqual(order,snapshot);
  const second=turn(g,{works:[job('satellite','d0')]});
  assert.ok(BW.validate(second,'p0',order));
  assert.ok(BW.validate(g,'p0',{industry:[{type:'list',lot:{type:'branch',district:'d0',unused:true}}]}));
  assert.equal(BW.validate(second,'p0',{industry:[{type:'list',lot:{type:'branch',district:'d0',site:'d0'}}]}),'');
});
test('The queue charges once, respects capacity, skips blocked jobs and survives private views and reloads',()=>{
  const g=fresh(),b=g.banks[0],snapshot=structuredClone(g);
  const p={works:[job('hq','d1'),job('hq','d2'),job('digital','d3')]};
  const report=W.schedule(b,p);
  assert.equal(report.cap,3.5);assert.equal(report.used,3.25);
  assert.equal(report.list[1].wait,'Waiting for capacity');
  assert.equal(Econ.forecast(g,b,p).cost,805000);
  assert.equal(W.cost(b,p),805000);assert.deepEqual(g,snapshot);
  const opened=turn(g,p),ob=opened.banks[0];
  assert.deepEqual(ob.queue.map(j=>j.progress),[1,0,1]);
  assert.equal(ob.income.projects,805000);
  assert.equal(W.resolve(ob,'d3'),undefined);
  const privateBank=BW.view(opened,'p0').banks[0],rival=BW.view(opened,'p1').banks[0];
  assert.deepEqual(privateBank.queue,ob.queue);
  for(const key of ['queue','workSerial','siteSerial'])assert.equal(rival[key],undefined);
  assert.deepEqual(W.coverage(rival),ob.branches);
  const second=turn(reload(opened));assert.deepEqual(second,turn(opened));
  assert.equal(second.banks[0].income.projects,0);
  assert.equal(W.resolve(second.banks[0],'d3').type,'digital');
  assert.equal(W.resolve(second.banks[0],'d3').age,0);
  assert.equal(W.cost(second.banks[0]),0);
  reconcile(second);
});
test('Pausing, resuming, prioritizing and cancelling preserve earned progress and never refund spent cash',()=>{
  const a=turn(fresh(),{works:[job('hq','d1'),job('hq','d2')]}),[first,second]=a.banks[0].queue;
  assert.deepEqual([first.progress,second.progress],[1,0]);
  const b=turn(a,{works:[keep(second),keep(first)]});
  assert.deepEqual(b.banks[0].queue.map(j=>[j.id,j.progress]),[[second.id,1],[first.id,1]]);
  const c=turn(b,{works:[keep(second,true),keep(first)]});
  assert.deepEqual(c.banks[0].queue.map(j=>j.progress),[1,2]);
  const d=turn(reload(c));assert.deepEqual(d.banks[0].queue.map(j=>j.progress),[1,3]);
  assert.equal(d.banks[0].queue[0].wait,'Paused');
  const e=turn(d,{works:[keep(second)]});
  assert.deepEqual(e.banks[0].queue.map(j=>[j.id,j.progress]),[[second.id,2]]);
  assert.ok(!W.resolve(e.banks[0],first.district));
  assert.ok(e.events.some(x=>x.bank==='b0'&&/cancelled/i.test(x.text)));
  for(const state of [b,c,d,e]){assert.equal(state.banks[0].income.projects,0);reconcile(state);}
  const f=turn(e,{works:[]});assert.deepEqual(f.banks[0].queue,[]);
  assert.equal(f.banks[0].income.projects,0);
});
test('Completed HQ adds capacity and service slots, while loss of controls pauses existing office construction',()=>{
  const a=turn(fresh(),{works:[job('hq','d4')]}),b=a.banks[0];
  assert.equal(b.queue[0].progress,1);
  b.compliance=86;
  const frozen=turn(a),fb=frozen.banks[0];
  assert.equal(fb.queue[0].wait,'Restricted');assert.equal(fb.queue[0].progress,1);
  assert.ok(BW.validate(frozen,'p0',{works:[job('satellite','d2')]}));
  const repaired=turn(frozen,{invest:'audit'});
  assert.equal(repaired.banks[0].queue[0].progress,2);
  const done=turn(turn(repaired)),db=done.banks[0],site=W.resolve(db,'d4');
  assert.equal(site.type,'hq');assert.equal(db.queue.length,0);
  const close={refit:{district:'d4',site:site.id,action:'close'}};
  assert.equal(W.capacity(db)-W.capacity(db,close),.75);
  assert.equal(Econ.serviceSlots(db)-Econ.serviceSlots(db,close),5);
  reconcile(done);
});
test('Three sites count once for coverage and separately for local reach, costs, service and control workload',()=>{
  const g=fresh({construction:'rapid'}),p={works:[job('commercial','d0'),job('digital','d0'),job('satellite','d1')]};
  const next=turn(g,p),b=next.banks[0];
  assert.equal(W.count(b,'d0'),3);
  assert.equal(W.sites(b).length,4);assert.equal(new Set(b.branches).size,2);
  assert.equal(Econ.riskReport(next,b).need,2);
  assert.equal(Econ.serviceSlots(b),Econ.serviceSlots(g.banks[0])+5);
  assert.equal(W.sites(b).reduce((s,x)=>s+W.monthly(x),0),6200+8200+3400+2300);
  assert.ok(W.appeal(b,'d0','commercial')>W.appeal(g.banks[0],'d0','commercial'));
  assert.ok(BW.validate(next,'p0',{works:[job('satellite','d0')]}));
  const branch=W.sites(b).find(s=>s.type==='commercial');
  const close={refit:{site:branch.id,district:'d0',action:'close'}};
  const revised=turn(next,close),remaining=revised.banks[0];
  assert.ok(remaining.branches.includes('d0'));
  assert.equal(W.count(remaining,'d0'),2);
  assert.equal(Econ.riskReport(revised,remaining).need,1);
  assert.equal(W.site(remaining,branch.id),undefined);
  reconcile(revised);
});
test('An invalid, altered or repeated job cannot reserve capacity or change the original queue',()=>{
  const g=turn(fresh(),{works:[job('retail','d2',true)]});
  const original=structuredClone(g),[entry]=g.banks[0].queue;
  for(const works of [null,{},[{}],[{id:'missing'}],[keep(entry),keep(entry)],[{...keep(entry),progress:2}],
    [{...keep(entry),paid:1}],[{...keep(entry),type:'hq'}],[job('satellite','d200')],[job('bad','d0')],
    [job('hq','d2','yes')],[job('advertising','d1'),job('advertising','d2')],[job('remediation','d1'),job('remediation','d2')]]){
    assert.ok(BW.validate(g,'p0',{works}),JSON.stringify(works));
  }
  assert.deepEqual(g,original);
});
test('All three paused locations are reserved even for a rapid legacy district order',()=>{
  const g=turn(fresh({construction:'rapid'}),{works:Array.from({length:3},()=>job('satellite','d4',true))});
  assert.equal(W.count(g.banks[0],'d4'),3);
  assert.ok(BW.validate(g,'p0',{branch:'d4'}));
  assert.equal(BW.validate(g,'p0',{branch:'d4',works:[]}),"");
});
test('A single office sale moves exactly the listed site and employee and leaves unfinished projects with the seller',()=>{
  let g=turn(fresh({ownership:false}),{works:[job('satellite','d0'),job('hq','d4',true)]},
    {policy:{reserve:4},works:[job('satellite','d0')]});
  const lot=Industry.inventory(g,g.banks[0]).find(x=>x.type==='branch'&&x.site!=='d0');
  const id=g.banks[0].people.roster[2].id;
  const post={id,site:lot.site};
  g=turn(g,{industry:[{type:'list',lot}],people:{posts:[post]}});
  const listing=g.listings.find(x=>x.lot.site===lot.site);
  assert.equal(listing.value,65000);
  const result=turn(g,{},{industry:[{type:'bid',id:listing.id,price:160000}]});
  const [seller,buyer]=result.banks;
  assert.equal(W.site(seller,lot.site),undefined);
  assert.equal(W.site(buyer,lot.site).type,'satellite');
  assert.equal(seller.branches.includes('d0'),true);
  assert.equal(seller.queue.length,1);
  assert.equal(buyer.queue.length,0);
  assert.equal(buyer.people.roster.find(x=>x.id===id).site,lot.site);
  assert.equal(W.count(buyer,'d0'),2);
  reconcile(result);
});
test('A whole-bank acquisition preserves both paid queues and resumes inherited projects at no additional cost',()=>{
  const g=turn(fresh({ownership:false,scenario:'sandbox',capital:3800000}),
    {works:[job('satellite','d0'),job('retail','d4',true)],industry:[{type:'list',lot:{type:'bank'}}]},
    {policy:{reserve:1},works:[job('satellite','d0'),job('retail','d5',true)]});
  const listing=g.listings.find(x=>x.lot.type==='bank');
  const ids=g.banks.slice(0,2).map(b=>b.queue[0].id);
  const result=turn(g,{},{industry:[{type:'bid',id:listing.id,price:Math.round(listing.value*1.12)}]});
  const [seller,buyer]=result.banks;
  assert.equal(seller.active,false);assert.equal(seller.queue.length,0);
  assert.equal(W.count(buyer,'d0'),3);
  assert.deepEqual(new Set(buyer.queue.map(j=>j.id)),new Set(ids));
  const next=turn(reload(result),{},{works:buyer.queue.map(j=>keep(j))});
  assert.equal(next.banks[1].income.projects,0);
  assert.deepEqual(next.banks[1].queue.map(j=>j.progress),[1,1]);
  reconcile(next);
});
test('Overlapping districts survive acquisitions and colliding IDs are remapped without counting a market twice',()=>{
  const g=turn(fresh({construction:'rapid'}),
    {works:Array.from({length:3},()=>job('satellite','d3'))},
    {works:Array.from({length:2},()=>job('satellite','d3'))});
  const [buyer,seller]=g.banks;
  const id=W.sites(buyer).find(s=>s.district==='d3').id;
  seller.sites[id]=seller.sites.d3;delete seller.sites.d3;
  seller.facilities[id]=seller.facilities.d3;delete seller.facilities.d3;
  seller.people.roster[0].site=id;
  const incoming=seller.people.roster[0].id;
  assert.ok(!Econ.transfer(g,'b1','b0',{type:'branch',district:'d3',site:id}));
  assert.ok(Econ.transfer(g,'b1','b0',{type:'bank'}));
  assert.equal(W.count(buyer,'d3'),6);
  assert.equal(buyer.branches.filter(d=>d==='d3').length,1);
  const remapped=buyer.people.roster.find(x=>x.id===incoming).site;
  assert.notEqual(remapped,id);assert.equal(W.site(buyer,remapped).district,'d3');
  assert.ok(W.validate(g,buyer,{works:[job('satellite','d3')]}));
  reconcile(g);
});


test('All eight offices open on schedule, reach maturity, wear and accept targeted renovation',()=>{
 const types={satellite:1,retail:2,commercial:3,digital:2,private:3,flagship:3,hq:4,processing:2};
 assert.deepEqual(Object.keys(W.offices).sort(),Object.keys(types).sort());
 for(const [type,months] of Object.entries(types)){
   let g=fresh();
   for(let step=1;step<=months;step++){
     g=turn(g,step===1?{works:[job(type,'d1')]}:{});
     assert.equal(g.banks[0].income.projects,step===1?W.offices[type].build:0);
     assert.equal(W.resolve(g.banks[0],'d1')?.type,step===months?type:undefined);
   }
   let site=W.resolve(g.banks[0],'d1');
   assert.equal(site.age,0);
   g=turn(turn(turn(g)));
   site=W.site(g.banks[0],site.id);
   assert.equal(site.age,3);assert.equal(site.condition,98);
   const repaired=turn(g,{refit:{site:site.id,district:'d1',action:'repair'}});
   assert.equal(W.site(repaired.banks[0],site.id).condition,100);
   reconcile(repaired);
 }
});
test('Advertising and remediation share the queue, with effects after the exam and one initial charge',()=>{
 let g=fresh();g.month=5;g.banks[0].compliance=65;g.banks[0].controls.attention=45;
 const started=turn(g,{works:[job('advertising','d2'),job('remediation','d2')]});
 assert.equal(started.banks[0].income.projects,155000);
 assert.equal(started.banks[0].queue.length,2);
 const completed=turn(reload(started)),b=completed.banks[0];
 assert.equal(b.income.projects,0);assert.equal(b.queue.length,0);
 assert.equal(b.controls.history.at(-1).fine,12000);
 assert.equal(b.compliance,b.controls.history.at(-1).risk-30);
 const delayed=turn(started,{works:started.banks[0].queue.map(q=>keep(q,q.type==='remediation'))});
 assert.equal(b.controls.attention,delayed.banks[0].controls.attention-20);
 assert.equal(b.controls.attention,45+2*5-20);
 assert.deepEqual(b.controls.campaign,{district:'d2',left:4});
 assert.equal(turn(completed).banks[0].controls.campaign.left,3);
 reconcile(completed);
});
