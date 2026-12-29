'use strict';
const assert=require('node:assert/strict'), test=require('node:test');
for (const k of ['economy','industry','core'])require('../src/'+k+'.js');
const {BW,Econ,Development}=globalThis;
const fresh=(options={})=>BW.create({boomtowns:true,mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',...options});
const city=(cap=500000,focus='commercial',role='finance')=>({development:{0:{focus,role,cap}}});
const advance=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const months=(g,n)=>{while(n--)g=advance(g);return g};
const used=(g,i=0)=>Development.exposure(g,g.banks[i],0);
function check(g){
  for(const b of g.banks.filter(x=>x.active)){
    const total=(xs,fn)=>xs.reduce((s,x)=>s+fn(x),0);
    assert.equal(b.cash+b.loans+b.securities-b.debt-b.deposits,b.equity);
    assert.equal(b.deposits,total(g.districts,d=>d.deposits[b.id]||0)+total(g.companies,c=>c.deposit===b.id?c.cash:0));
    assert.equal(b.loans,total(g.districts,d=>d.loans[b.id]||0)+total(g.loans,l=>l.bank===b.id?l.principal:0));
  }
}
test('unmarked campaigns use the original rules and reject expansion orders',()=>{
  let a=fresh({boomtowns:false}),z=BW.clone(a);delete z.opts.boomtowns;
  assert.match(BW.validate(z,'p0',city()),/unavailable/);
  assert.ok(BW.validate(z,'p0',{payments:{packs:1}}));
  assert.ok(BW.validate(z,'p0',{products:{cardCap:500000}}));
  a=months(a,8);z=months(z,8);
  assert.equal(z.development,undefined);
  assert.equal(z.banks[0].private.development,undefined);
  delete a.opts.boomtowns;assert.deepEqual(z,a);
});
test('campaign validation rejects invented cities, roles, prices and balances',()=>{
  const g=fresh();
  for(const v of [city(-2),city(1.5),city(1,'x'),city(10,'balanced','all'),city(50000001),
    {development:{1:city().development[0]}},{development:{0:{...city().development[0],amount:5000}}}]){
    assert.ok(BW.validate(g,'p0',v));
  }
  assert.equal(BW.validate(g,'p0',city()),'');
  assert.equal(g.development.rounds[0].offers.length,2);
});
test('a project consumes a real loan slot and repaid principal releases the city ceiling',()=>{
  const g=advance(advance(fresh(),city(120000)));
  const q=g.development.projects[0],l=g.loans.find(l=>l.id===q.loan);
  assert.equal(q.opened,2);assert.equal(l.principal,120000);assert.equal(l.term,36);
  assert.equal(used(g),120000);assert.ok(g.banks[0].private.processing.committed>0);
  const after=advance(g,city(0));
  assert.equal(used(after),116666);
  assert.equal(after.banks[0].private.development[0].cap,0);
  assert.equal(months(after,5).development.projects.length,1);
  assert.equal(used(months(after,35)),0);
  check(g);check(after);
  assert.ok(Econ.transfer(g,'b0','b1',{type:'loans',district:q.district}));
  assert.equal(used(g),0);assert.equal(used(g,1),120000);
  check(g);
});
test('commercial limits, lending pauses and manual commitments outrank city bids',()=>{
  const g=advance(fresh(),city());
  for(const p of [{hold:true},{policy:{commercialBudget:100000}},{policy:{limit:60000}},
     {policy:{lending:0}},city(110000),city(500000,'balanced','observe')]){
    assert.equal(advance(g,p).development.projects.length,0);
  }
  const [a,z]=g.companies;a.request=z.request=60000;
  const manual=advance(g,{policy:{lending:1},bids:[a,z].map(c=>({company:c.id,service:'loan',rate:7,amount:60000}))});
  assert.equal(manual.development.projects.length,0);
  assert.equal(manual.loans.filter(l=>l.opened===2&&l.bank==='b0').length,2);
});
test('independent service bids, new employers and existing employers share one real economy',()=>{
  const opts={groups:true,scenario:'network'};
  let g=advance(fresh(opts),{...city(900000),policy:{autoService:false}},{policy:{service:7}});
  g=months(g,3);
  const q=g.development.projects[0],d=g.districts.find(x=>x.id===q.district),tenant=g.companies.find(x=>x.id===q.operator);
  assert.equal(q.completion,4);assert.equal(q.status,'open');assert.equal(q.financier,'b0');
  assert.equal(d.landmark.tier,1);assert.equal(g.companies.length,13);
  assert.ok(tenant.register);assert.ok(tenant.employees>0);
  assert.equal(tenant.merchant,'b1');
  assert.equal(d.jobs,g.companies.filter(c=>c.district===d.id).reduce((n,c)=>n+c.employees,0));
  const before=g.companies.map(c=>c.baseJobs);
  g=months(g,6);
  assert.ok(g.companies.some((c,i)=>c.baseJobs>before[i]));
  check(g);
});
test('project arrears delay construction, default cancels and a lost loan cannot open a landmark',()=>{
  let g=advance(advance(fresh(),city()));
  const q=g.development.projects[0],c=g.companies.find(x=>x.id===q.company);
  g.loans.find(l=>l.id===q.loan).arrears=1;
  g=advance(g);assert.equal(g.development.projects[0].delayed,3);
  g.companies.find(x=>x.id===c.id).status='Closed';
  g=months(g,2);
  assert.equal(used(g),0);assert.equal(g.development.projects[0].status,'failed');
  assert.equal(g.districts.find(x=>x.id===q.district).landmark,undefined);
  assert.equal(g.companies.length,12);
});
test('four city rounds are staggered, private, reproducible and resumable',()=>{
  const g=fresh({cities:4,scenario:'network',groups:true});
  assert.deepEqual(g.development.rounds.map(r=>r.due),[2,3,4,5]);
  const dev={0:city().development[0],2:city(400000,'residential').development[0]};
  const h=advance(g,{development:dev});
  const own=BW.view(h,'p0'),other=BW.view(h,'p1');
  assert.equal(own.banks[0].private.development[2].cap,400000);
  assert.equal(other.banks[0].private,undefined);
  const end=months(h,7);check(end);
  assert.deepEqual(end.development.projects.map(q=>q.city),[0,2,0]);
  assert.deepEqual(end,months(JSON.parse(JSON.stringify(h)),7));
  assert.deepEqual(end,BW.settle(months(h,6),{p1:{},p0:{}}));
});
test('long-running cities stay bounded and grow through all landmark levels',()=>{
  let g=advance(fresh(),city(3000000));
  for(let i=0;i<85;i++){g=advance(g);check(g)}
  assert.ok(g.districts.some(d=>d.landmark?.tier===3));
  assert.ok(g.districts.every(d=>!d.landmark||d.landmark.tier<=3));
  assert.ok(g.development.projects.length<=10);
  assert.ok(g.companies.length<=18);
});

test('hosted and repository rooms restore locked orders and keep private ceilings hidden',()=>{
  require('../src/net.js');
  const {Room}=Net;
  for(const mode of ['hosted','github']){
    const config={cities:1,banks:2,humans:2,mode,groups:true,boomtowns:true,contest:'sandbox'};
    const r=Room.create(config,10);
    const orders=[{...city(343333),products:{cardOffers:['premium'],cardCap:2222222},payments:{packs:1}},
      {industry:[{type:'brokerage'}]}];
    const submit=(room,i)=>Room.lock(room,'p'+i,{id:Room.rand(16),month:room.g.month,plan:orders[i]});
    submit(r,0);
    const backup=Room.backup(r);
    assert.equal(backup.roomBuild,'4.4');
    const copy=Room.restore(backup,mode,100);
    const confirm=build=>({build,month:1,game:copy.g.id});
    assert.throws(()=>Room.confirmSeat(copy,'p1',confirm('4.3')),/build/);
    for(const id of ['p0','p1'])Room.confirmSeat(copy,id,confirm('4.4'));
    submit(copy,1);assert.ok(Room.advance(copy));
    const own=Room.view(copy,'p0').game,other=Room.view(copy,'p1').game;
    assert.equal(own.banks[0].private.development[0].cap,343333);
    assert.equal(own.banks[0].private.payments.terminals,4);
    assert.equal(own.banks[0].products.cardCap,2222222);
    assert.equal(other.banks[0].products,undefined);
    assert.equal(other.banks[0].private,undefined);
    assert.ok(other.banks[1].private.group.brokerage);
    check(copy.g);
    const old=Room.backup(Room.create({...config,boomtowns:false}));
    old.roomBuild='4.3';delete old.game.opts.boomtowns;
    assert.equal(Room.restore(old,mode).g.opts.boomtowns,false);
  }
});
