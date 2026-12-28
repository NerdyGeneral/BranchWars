'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core','markets43'])require('../src/'+name+'.js');
const {BW,Markets43:M}=globalThis;
const fresh=(o={})=>BW.create({mode:'pass',banks:2,maxBanks:2,humans:2,contest:'sandbox',...o});
const order=(district='d0',extra={})=>({kind:'ad',district,offer:'brand',audience:'any',months:3,budget:12000,...extra});
const log={log(){}};
test('marketing validates authority, available products, target, geography and monthly cost',()=>{
 const g=fresh(),b=g.banks[0],problem=marketing=>M.validate(g,b,{marketing});
 assert.equal(problem(order()),'');
 for(const q of [order('missing'),order('all',{audience:'test'}),order('all',{offer:'money'}),order('d0',{months:12}),order('d0',{budget:-1}),{kind:'team'},{kind:'club',district:'all'},{kind:'stop'},[]])assert(problem(q));
 const manager=M.ai(g,b,{},5500);
 assert(manager&&manager.budget<=5500);assert.equal(problem(manager),'');
 assert.equal(M.ai(g,b,{marketing:manager}),undefined);
 assert.equal(M.ai(g,b,{},100),undefined);
});
test('targeting splits one regional payment, preserves customer funds, and records attribution separately',()=>{
 const g=fresh(),a=g.banks[0],z=g.banks[1],before=BW.clone(g.districts);
 const plan={marketing:order('all')};
 M.prepare(g,a,plan,log);M.prepare(g,z,{marketing:order()},log);
 for(const d of g.districts){
   assert(M.bonus(g,d,a)>0);
   if(d.id==='d0')assert(M.bonus(g,d,z)>M.bonus(g,d,a));
   else assert.equal(M.bonus(g,d,z),0);
   M.track(g,d,a,30,150000);
 }
 assert.deepEqual(g.districts,before);
 M.finish(g,a,log);
 const result=a.private.outreach.history[0];
 assert.equal(result.spent,12000);
 assert.equal(result.markets.length,6);
 assert(result.openings>0&&result.openings<180&&result.balances>0&&result.balances<900000);
 assert.equal(BW.view(g,'p1').banks[0].private,undefined);
});
test('sponsorship exit costs, residual awareness, and cash protection',()=>{
 const g=fresh(),b=g.banks[0],q={marketing:{kind:'club',district:'d0'}};
 M.prepare(g,b,q,log);M.finish(g,b,log);
 assert(M.validate(g,b,{marketing:order()}));
 assert.equal(M.cost(b,{}),9000);
 assert.equal(M.cost(b,{marketing:{kind:'stop'}}),9000);
 const past=M.bonus(g,g.districts[0],b);
 M.prepare(g,b,{marketing:{kind:'stop'}},log);M.finish(g,b,log);
 assert.equal(M.cost(b,{}),0);
 assert(M.bonus(g,g.districts[0],b)<past);
 const ads={marketing:order('d0',{months:0})};
 M.prepare(g,b,ads,log);M.finish(g,b,log);
 assert.equal(M.cost(b,{}),12000);
 b.cash=0;assert.equal(M.cost(b,{}),0);
 M.prepare(g,b,{},log);M.finish(g,b,log);
 assert.equal(b.private.outreach.history[0].spent,0);
 assert.equal(b.private.outreach.active.left,0);
});
test('employment drives optional growth without displacing existing household accounts',()=>{
 const g=fresh(),d=g.districts[0],initial=d.population,n=Object.values(d.households).reduce((s,v)=>s+v,0);
 d.jobs*=2;g.opts.migration=false;M.grow(g,log);assert.equal(d.population,initial);
 g.opts.migration=true;
 for(let i=0;i<5;i++)M.grow(g,log);
 assert(d.population>initial);
 d.jobs=0;
 for(let i=0;i<40;i++)M.grow(g,log);
 assert(d.population<initial&&d.population>=n);
});
test('three campaign payments settle once, even with another ad and a saved private draft',()=>{
 let g=fresh({migration:true}),quiet=BW.settle(g,{p0:{invest:'marketing'},p1:{}});
 const plan={marketing:order(),invest:'marketing'};
 assert.equal(BW.validate(BW.view(g,'p0'),'p0',plan),'');
 assert(BW.validate(g,'p0',{marketing:order('d3',{budget:-500})}));
 g=BW.settle(g,{p0:plan,p1:{}});
 assert.equal(g.banks[0].income.projects-quiet.banks[0].income.projects,12000);
 assert(g.districts.every(d=>d.migration));
 for(let i=0;i<3;i++){
    const after=BW.settle(g,{p0:{},p1:{}});
    assert.deepEqual(after,BW.settle(BW.clone(g),{p0:{},p1:{}}));
    g=after;
 }
 const s=g.banks[0].private.outreach;
 assert(!s.active);
 assert.equal(s.history.reduce((n,x)=>n+x.spent,0),36000);
 assert(!BW.view(g,'p1').banks[0].private);
 assert(g.banks[0].equity===g.banks[0].cash+g.banks[0].loans+g.banks[0].securities-g.banks[0].deposits-g.banks[0].debt);
});
test('manager authority changes between a suggestion, explicit action and a one-month pause',()=>{
 const g=fresh(),ask=mode=>({mandates:{outreach:{budget:5000,mode}}});
 const hint=Managers.propose(g,g.banks[0],ask('suggest'));
 assert(hint.results.some(r=>r.key==='outreach'&&!r.applied));
 assert(!hint.plan.marketing);
 const send=hold=>BW.settle(g,{p0:{...ask('auto'),hold},p1:{}});
 assert(!send(true).banks[0].private.outreach);
 assert.equal(send(false).banks[0].private.outreach.history[0].spent,5000);
});

