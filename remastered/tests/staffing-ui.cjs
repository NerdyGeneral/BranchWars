'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
require('../src/people-ui.js');
const {BW,People:P,Works,PeopleUI}=globalThis;

function setup(){
  const g=BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',boardCalls:'off'});
  const b=g.banks[0],site=Works.sites(b)[0].id;
  const [a,z]=b.people.roster.filter(x=>x.team==='service');
  const shift={id:a.id,from:'service',task:'treasury',units:1};
  return {g,b,site,a,z,shift};
}

test('A named move cannot borrow another banker’s time, even in the same department',()=>{
  const {g,b,site,a,z,shift}=setup();
  const people={posts:[{id:a.id,site}],train:{id:a.id,role:'service'},shift};
  const state=P.project(b,{people});
  const budget=x=>P.timeBudget(state,state.roster.find(y=>y.id===x.id),shift);
  assert.deepEqual(budget(a),{branch:1,training:2,teaching:0,task:1,team:0});
  assert.equal(budget(z).team,4);
  assert.equal(BW.validate(g,'p0',{people}),'');
  assert.ok(P.availability(state).service>4);
  const check=patch=>BW.validate(g,'p0',{people:{...people,shift:{...shift,...patch}}});
  assert.match(check({units:2}),/25%/);
  assert.equal(check({id:z.id,units:4}),'');
  for(const id of ['',null,{},'unknown',g.banks[1].people.roster[0].id,b.people.roster.find(x=>x.team==='retail').id]){
    assert.ok(check({id}));
  }
  assert.ok(check({task:'credit'}));
  assert.ok(check({units:1.5}));
  assert.ok(check({other:'extra'}));
  assert.ok(BW.validate(g,'p0',{people:{cover:{task:'service',units:1,id:a.id}}}));
});

test('Mentoring reserves a further 25% and people recommendations respect a named move',()=>{
  const {g,b,a,z,site,shift}=setup();
  Object.assign(a,{rank:4,age:18,skill:'service'});
  b.people.heads.service={id:a.id,style:'mentor',loyalty:72,raises:0};
  const people={posts:[{id:a.id,site}],train:{id:z.id,role:'service'},shift:{...shift,units:2}};
  const state=P.project(b,{people}),mentor=state.roster.find(x=>x.id===a.id);
  assert.deepEqual(P.timeBudget(state,mentor,people.shift),{branch:1,training:0,teaching:1,task:2,team:0});
  assert.equal(BW.validate(g,'p0',{people}),'');
  assert.match(BW.validate(g,'p0',{people:{...people,shift:{...shift,units:3}}}),/50%/);
  const plan={people:{shift:{...shift,id:z.id,units:4}}};
  const suggested=P.recommend(g,b,plan,{sites:true,reallocations:true});
  assert.deepEqual(suggested.shift,plan.people.shift);
  assert.ok(!(suggested.posts||[]).some(x=>x.id===z.id));
  assert.equal(BW.validate(g,'p0',{people:suggested}),'');
});

test('Branch duty persists while temporary work expires after one month and stays private',()=>{
  const {g,b,site,a,shift}=setup();
  const p={people:{posts:[{id:a.id,site}],shift:{...shift,units:3}}};
  assert.equal(BW.validate(g,'p0',p),'');
  const summary=P.summary(g,b,p).join('\n');
  assert.ok(summary.includes(a.name));
  assert.match(summary,/75% of one month · this month only/);
  assert.match(summary,/25% each month/);
  const pooled=structuredClone(p);
  delete pooled.people.shift.id;
  assert.equal(BW.validate(g,'p0',pooled),'');
  assert.deepEqual(P.effects(b,p),P.effects(b,pooled));
  const after=BW.settle(g,{p0:p,p1:{}}),next=after.banks[0];
  assert.equal(next.people.inUse,undefined);
  const state=P.project(next),x=state.roster.find(y=>y.id===a.id);
  assert.equal(x.site,site);
  assert.equal(P.timeBudget(state,x).team,3);
  assert.equal(BW.view(after,'p1').banks[0].people,undefined);
  assert.equal(a.site,'');
});

test('The planner is a preview until applied and can reopen older pooled moves',()=>{
  const {g,b,a,site,shift}=setup();
  globalThis.UI={esc:String,money:n=>'$'+n};
  for(const move of [undefined,shift,{from:'service',task:'sales',units:4}]){
    const p={people:{posts:[{id:a.id,site}],...(move?{shift:move}:{})}};
    const old=structuredClone({g,p});
    const html=PeopleUI.render(g,b,p,'team');
    assert.ok(html.indexOf('Bankers &amp; branches')<html.indexOf('Regular bankers'));
    assert.ok(html.indexOf('Move time')<html.indexOf('Regular bankers'));
    assert.match(html,/data-act="staff"/);
    assert.match(html,/data-banker="post" data-person=/);
    assert.match(html,/This month only/);
    assert.match(html,/Without move → With move/);
    assert.doesNotMatch(html,/Move from → to|¼ month|NaN/);
    if(move)assert.match(html,/Undo move/);
    assert.deepEqual({g,p},old);
  }
});

test('Sites keep their own number, staff and branch label during a planned closure',()=>{
  const {b,g,a,site}=setup();
  const district=b.sites[site].district;
  b.sites.second={...b.sites[site]};
  b.facilities.second='satellite';
  const p={refit:{action:'close',site,district},people:{posts:[{id:a.id,site:'second'}]}};
  const labels=P.postNames(g,b,p,true);
  assert.equal(labels[site],undefined);
  assert.equal(labels.second,P.postNames(g,b,{},true).second);
  assert.match(labels.second,/#2/);
  assert.ok(P.coverage(b,p).find(x=>x.id==='second').staff.some(y=>y.id===a.id));
  assert.ok(P.validate(g,b,{...p,people:{posts:[{id:a.id,site}]}}));
});

test('Active shifts can coexist with a new hire or an unrelated job change',()=>{
  const {g,b,a,z,site,shift}=setup();
  const hire=P.project(b,{hire:1}).roster.at(-1);
  const p={hire:1,policy:{retail:b.policy.retail+1,service:b.policy.service-1},
    people:{shift,posts:[{id:hire.id,site}],assign:[{id:z.id,team:'retail'},{id:hire.id,team:'operations'}]}};
  assert.equal(BW.validate(g,'p0',p),'');
  const state=P.project(b,p);
  assert.equal(state.roster.find(x=>x.id===a.id).team,'service');
  assert.equal(state.roster.find(x=>x.id===hire.id).site,site);
  const next=BW.settle(g,{p0:p,p1:{}}).banks[0];
  assert.equal(next.people.roster.find(x=>x.id===hire.id).site,site);
  assert.equal(next.people.roster.find(x=>x.id===z.id).team,'retail');
});
