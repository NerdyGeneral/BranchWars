'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,People:P,Works,Econ}=globalThis;
function setup(extra={}){
  const g=BW.create({cities:4,banks:2,maxBanks:2,mode:'pass',humans:2,contest:'sandbox',boardCalls:'off',...extra});
  const b=g.banks[0],site=b.branches[0];
  return {g,b,site,staff:b.people.roster};
}
const plan=posts=>({people:{posts}});
const put=(staff,site,n)=>staff.slice(0,n).map(x=>({id:x.id,site}));
const refit=(b,site,action)=>({district:b.sites[site].district,site,action});
function roles(b,list){
  const state=b.people;
  while(state.roster.length<list.length){
    const serial=state.serial++,id=b.id+'-'+serial;
    state.roster.push({...state.roster[0],id,name:'Banker '+serial});
  }
  state.roster.length=b.staff=list.length;
  list.forEach((k,i)=>{state.roster[i].team=k});
  for(const k of P.roles.slice(0,3))b.policy[k]=list.filter(t=>t===k).length;
}

test('Each office has its own limit, and expansion adds two places in both preview and settlement',()=>{
  const limits={satellite:2,digital:3,private:3,retail:4,commercial:4,flagship:5,hq:6,processing:3};
  assert.deepEqual(Object.keys(Works.offices).sort(),Object.keys(limits).sort());
  for(const [type,max] of Object.entries(limits)){
    const {g,b,site,staff}=setup({scenario:'regional'});
    b.facilities[site]=type;
    assert.equal(Works.bankerCapacity(Works.site(b,site)),max);
    assert.equal(BW.validate(g,'p0',plan(put(staff,site,max))),'');
    const crowded=plan(put(staff,site,max+1));
    assert.match(BW.validate(g,'p0',crowded),/room for/);
    const expand=refit(b,site,'expand');
    const order={...plan(put(staff,site,max+2)),refit:expand};
    assert.equal(BW.validate(g,'p0',order),'');
    const here=P.coverage(b,order).find(s=>s.id===site);
    assert.equal(here.capacity,max+2);
    assert.equal(here.room,0);
    assert.match(BW.validate(g,'p0',{...plan(put(staff,site,max+3)),refit:expand}),/room for/);
    const next=BW.settle(g,{p0:order,p1:{}}).banks[0];
    assert.equal(Works.bankerCapacity(Works.site(next,site)),max+2);
    assert.equal(next.people.roster.filter(x=>x.site===site).length,max+2);
  }
});

test('Limits use final staffing, count adjacent offices separately and block a smaller refit without moves',()=>{
  const {g,b,site,staff}=setup();
  b.sites.neighbor={...b.sites[site]};b.facilities.neighbor='satellite';
  for(const x of staff.slice(0,4))x.site=site;
  const smaller=refit(b,site,'satellite');
  assert.match(BW.validate(g,'p0',{refit:smaller}),/Move 2/);
  const order={...plan(put(staff,'neighbor',2)),refit:smaller};
  assert.equal(BW.validate(g,'p0',order),'');
  assert.deepEqual(P.coverage(b,order).map(s=>s.room),[0,0]);
  assert.match(BW.validate(g,'p0',{...plan(put(staff,'neighbor',3)),refit:smaller}),/room for 2/);
  assert.equal(BW.validate(g,'p0',plan([{id:staff[5].id,site},{id:staff[1].id,site:''}])),'');
  const closed={refit:refit(b,site,'close')};
  assert.ok(P.autoPosts(b,closed).every(x=>x.site==='neighbor'));
});

test('Auto-assign fills only missing roles, preserves instructions and repeats without duplicates',()=>{
  const {g,b,site,staff}=setup({scenario:'network'});
  const other=b.branches[1];
  const [a,z]=staff.filter(x=>x.team==='lending');
  const p=plan([{id:a.id,site:other}]);
  const original=structuredClone({g,p});
  const posts=P.autoPosts(b,p);
  assert.equal(posts.length,2);
  assert.deepEqual({g,p},original);
  assert.deepEqual(posts,P.autoPosts(b,p));
  assert.ok(posts.some(x=>x.site===other&&x.id===staff[0].id));
  const proposed=plan([...p.people.posts,...posts]);
  assert.equal(BW.validate(g,'p0',proposed),'');
  assert.deepEqual(P.autoPosts(b,proposed),[]);
  assert.equal(P.cost(b,p),P.cost(b,proposed));
  assert.ok(P.autoPosts(b,p,{site}).every(x=>x.site===site));
  assert.deepEqual(P.autoPosts(b,p,{site:'not-built'}),[]);
  assert.deepEqual(P.autoPosts(b,plan([{id:staff[0].id,site:''},{id:a.id,site:other},{id:z.id,site:''}])),[]);
  const next=BW.settle(g,{p0:proposed,p1:{}});
  const applied=next.banks[0].people.roster;
  for(const move of proposed.people.posts)assert.equal(applied.find(x=>x.id===move.id).site,move.site);
  assert.equal(BW.view(next,'p1').banks[0].people,undefined);
});

test('Busy people, training and leadership are protected, including shared department time',()=>{
  const {b,g,site,staff}=setup();
  const [a,z]=staff.filter(x=>x.team==='lending');
  Object.assign(a,{rank:4,skill:'lending',age:12});
  b.people.heads.lending={id:a.id,style:'mentor',raises:0,loyalty:80};
  const train={id:z.id,role:'lending'};
  const shift={id:staff[0].id,from:'retail',task:'service',units:1};
  const order={people:{train,shift}};
  assert.equal(BW.validate(g,'p0',order),'');
  assert.deepEqual(P.autoPosts(b,order),[]);
  delete shift.id;shift.units=4;
  assert.equal(BW.validate(g,'p0',order),'');
  assert.deepEqual(P.autoPosts(b,order),[]);
  shift.units=3;
  assert.deepEqual(P.autoPosts(b,order),[{id:staff[0].id,site}]);
  const next={people:{...order.people,posts:P.autoPosts(b,order)}};
  assert.equal(BW.validate(g,'p0',next),'');
});

test('An HQ covers one local gap, a suite adds a Business role, and a full branch cannot take more',()=>{
  const {b,site,staff,g}=setup({scenario:'regional'});
  const [hq,small,hub]=b.branches;
  b.facilities[hq]='hq';b.facilities[small]='satellite';b.facilities[hub]='commercial';
  const posts=P.autoPosts(b);
  assert.ok(posts.some(o=>o.site===hq&&staff.find(x=>x.id===o.id).team==='operations'));
  const list=P.coverage(b,plan(posts));
  assert.ok(list.find(s=>s.id===small).help);
  assert.ok(!posts.some(o=>o.site===small));
  assert.equal(BW.validate(g,'p0',plan(posts)),'');
  b.sites[small].fit='suite';
  const local=P.autoPosts(b,{},{site:small});
  assert.deepEqual(local.map(o=>staff.find(x=>x.id===o.id).team).sort(),['retail','service']);
  const full=plan(staff.filter(x=>x.team==='lending').slice(0,2).map(x=>({id:x.id,site:small})));
  assert.equal(P.coverage(b,full).find(s=>s.id===small).room,0);
  assert.deepEqual(P.autoPosts(b,full,{site:small}),[]);
  assert.ok(!(P.recommend(g,b,full,{sites:true}).posts||[]).slice(2).some(o=>o.site===small));
  assert.equal(site,hq);
});

test('A large network can fill well over twelve needs with a single valid order',()=>{
  const {g,b}=setup({scenario:'network'});
  roles(b,Array.from({length:12},()=>['retail','lending']).flat());
  const posts=P.autoPosts(b);
  assert.equal(posts.length,24);
  assert.equal(new Set(posts.map(x=>x.id)).size,24);
  assert.equal(BW.validate(g,'p0',plan(posts)),'');
  assert.ok(P.coverage(b,plan(posts)).every(s=>s.missing.length===0&&s.room===2));
  assert.deepEqual(P.autoPosts(b,plan(posts)),[]);
  assert.equal(P.recommend(g,b,{},{sites:true}).posts.length,12);
});

test('An older overfilled office keeps role coverage, employment and payroll, even on a saved draft',()=>{
  const {b,site,staff,g}=setup();
  for(const x of staff)x.site=site;
  const oldPay=P.payroll(b),oldIds=staff.map(x=>x.id);
  assert.equal(Econ.upgrade(g)[b.id],3);
  assert.deepEqual(P.coverage(b)[0].missing,[]);
  assert.equal(staff.filter(x=>!x.site).length,3);
  assert.equal(P.payroll(b),oldPay);
  assert.deepEqual(staff.map(x=>x.id),oldIds);
  assert.deepEqual(Econ.upgrade(g),{});
  const p=plan(put(staff,site,staff.length));
  assert.equal(P.restoreCapacity(b,p),3);
  assert.equal(P.coverage(b,p)[0].room,0);
  assert.equal(BW.validate(g,'p0',p),'');
  assert.equal(P.restoreCapacity(b,p),0);
});

test('A branch with a choice of departments leaves the only Retail banker for the other office',()=>{
  const {b,g,staff}=setup({scenario:'regional'});
  const [a,z,c]=b.branches;
  b.facilities[z]='digital';b.facilities[c]='satellite';
  roles(b,['retail','lending',...Array(7).fill('service')]);
  staff.slice(2,5).forEach(x=>x.site=a);
  staff.slice(5,7).forEach(x=>x.site=z);
  staff.slice(7).forEach(x=>x.site=c);
  const posts=P.autoPosts(b);
  assert.deepEqual(posts,[{id:staff[1].id,site:a},{id:staff[0].id,site:z}]);
  assert.equal(BW.validate(g,'p0',plan(posts)),'');
});

test('An available HQ specialist allows shared support to follow the outstanding gap',()=>{
  const {b,g,staff}=setup({scenario:'regional'});
  const [a,z,hq]=b.branches;
  b.facilities[a]='satellite';b.facilities[z]='flagship';b.facilities[hq]='hq';
  roles(b,['retail','service','retail','lending','operations','retail']);
  staff[2].site=staff[3].site=z;
  staff[4].site=staff[5].site=hq;
  assert.equal(P.coverage(b).find(s=>s.id===a).help,hq);
  const posts=P.autoPosts(b),all=P.coverage(b,plan(posts));
  assert.equal(all.find(s=>s.id===z).help,hq);
  assert.ok(all.every(s=>s.missing.length<=Number(!!s.help)));
  assert.equal(BW.validate(g,'p0',plan(posts)),'');
});

test('A spare employee moved with a sold empty site cannot overflow a same-ID office at the buyer',()=>{
  const {b,g,staff}=setup({scenario:'regional'});
  const [earlier,empty]=b.branches;
  const buyer=g.banks[1];
  buyer.sites[earlier]={...b.sites[earlier]};buyer.facilities[earlier]='satellite';
  buyer.people.roster[0].site=buyer.people.roster[1].site=earlier;
  staff[0].site=earlier;
  assert.ok(Econ.transfer(g,b.id,buyer.id,{type:'branch',site:empty,district:empty}));
  assert.equal(P.capacityIssue(buyer),'');
  assert.equal(buyer.people.roster.find(x=>x.id===staff[0].id).site,'');
});
