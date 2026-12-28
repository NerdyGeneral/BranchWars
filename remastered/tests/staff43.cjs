'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/economy.js');
require('../src/industry.js');
require('../src/core.js');
require('../src/people-ui.js');
const {BW,Econ,People:P,Works,PeopleUI}=globalThis;
const game=(extra={})=>BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',boardCalls:'off',...extra});
const advance=(g,p={})=>{assert.equal(BW.validate(g,'p0',p),'');return BW.settle(g,{p0:p,p1:{}})};
function leaderFixture(){
 const g=game(),b=g.banks[0],employees=b.people.roster.filter(x=>x.team==='service');
 const [first,second,third]=employees;
 Object.assign(first,{rank:4,skill:'service',age:12});
 return {g,b,first,second,third};
}
test('Posts, classes and work shifts share available time and temporary help expires',()=>{
 const g=game(),b=g.banks[0],retail=b.people.roster.find(x=>x.team==='retail');
 const posts=[{id:retail.id,site:b.branches[0]}],train={id:retail.id,role:'retail'};
 assert.equal(P.effects(b).reviewFiles,45);
 assert.equal(P.effects(b,{people:{posts}}).reviewFiles,33);
 const p={people:{posts,train,shift:{task:'sales',from:'retail',units:1},cover:{task:'service',units:2}}};
 assert.equal(BW.validate(g,'p0',p),'');
 assert.equal(P.effects(b,p).reviewFiles,24);
 assert.equal(P.cost(b,p),48000);
 assert.equal(Econ.serviceSlots(b,p),Econ.serviceSlots(b)+4);
 const n=advance(g,p).banks[0];
 assert.equal(n.income.projects,48000);
 assert.equal(n.people.inUse,undefined);
 assert.equal(P.effects(n).reviewFiles,11);
 for(const shift of [{task:'sales',from:'retail',units:2},{task:'risk',from:'retail',units:1},{task:'sales',from:'retail',units:-1}]){
   assert.ok(BW.validate(g,'p0',{people:{posts,train,shift}}));
 }
 for(const cover of [{task:'sales',units:5},{task:'sales',units:1,cost:0},{task:'constructor',units:1},null]){
   assert.ok(BW.validate(g,'p0',{people:{cover}}));
 }
});
test('Staff proposals reserve manual posts, obey spend limits and preserve original state',()=>{
 const g=game(),b=g.banks[0];b.compliance=78;
 const p={hire:1,policy:{service:4},people:{posts:[{id:b.people.roster[0].id,site:''}],care:'day'}};
 const old=structuredClone({g,p});
 const free=P.recommend(g,b,p,{sites:true,reallocations:true,vendor:5999});
 assert.equal(free.cover,undefined);assert.ok(free.posts.length>1);
 assert.deepEqual(free.posts[0],p.people.posts[0]);assert.equal(free.care,'day');
 const paid=P.recommend(g,b,p,{sites:true,vendor:6000});
 assert.deepEqual(paid.cover,{task:'risk',units:1});
 assert.equal(P.cost(b,{...p,people:paid})-P.cost(b,p),6000);
 assert.deepEqual({g,p},old);
 assert.equal(BW.validate(g,'p0',{people:paid}),'');
});
test('Leadership contracts charge salary, accelerate a course and provide a successor reminder',()=>{
 let {g,b,first,second}=leaderFixture();
 const lead={type:'appoint',role:'service',id:first.id,style:'mentor'};
 const plan={people:{lead,train:{id:second.id,role:'service'}}};
 assert.equal(P.recommend(g,b,{},{leadership:21999}).lead,undefined);
 assert.equal(P.recommend(g,b,{},{leadership:22000}).lead.id,first.id);
 assert.equal(P.cost(b,plan),58000);
 const expected=Econ.forecast(g,b,plan).income.payroll;
 g=advance(g,plan);b=g.banks[0];
 assert.equal(b.income.payroll,expected);
 assert.equal(b.income.projects,58000);
 assert.equal(b.people.roster.find(x=>x.id===second.id).skill,'service');
 assert.ok(b.people.heads.service.loyalty>72);
 b.people.heads.service.loyalty=41;
 g=advance(g,{people:{lead:{type:'deputy',role:'service',id:second.id}}});
 b=g.banks[0];assert.ok(b.people.heads.service.offer);
 assert.equal(BW.view(g,'p1').banks[0].people,undefined);
 const match=P.recommend(g,b,{},{leadership:8000});
 assert.equal(match.lead.type,'match');
 const retained=advance(JSON.parse(JSON.stringify(g)),{people:match}).banks[0];
 assert.equal(retained.people.heads.service.raises,1);
 assert.ok(retained.people.heads.service.loyalty>40);
 assert.equal(retained.income.projects,8000);
 assert.equal(retained.income.payroll,P.payroll(b)+750);
 const lost=advance(g);
 assert.equal(lost.banks[0].staff,b.staff-1);
 assert.equal(lost.banks[0].people.heads.service,undefined);
 assert.equal(lost.banks[0].people.deputies.service,second.id);
 assert.ok(lost.events.some(x=>x.text.includes('nominated successor')));
});
test('Low morale warns before departure and bonuses avert resignation',()=>{
 let g=game(),b=g.banks[0];b.people.morale=13;b.people.strain=2;
 assert.equal(advance(g,{people:{care:'bonus'}}).banks[0].staff,7);
 b=advance(g).banks[0];assert.equal(b.staff,6);
 assert.equal(b.people.roster.length,b.staff);
 for(const k of P.roles)assert.equal(P.counts(b)[k],b.people.roster.filter(x=>x.team===k).length);
});
test('Maintenance and office improvements consume real time and affect the selected office only',()=>{
 let g=game(),b=g.banks[0],site=b.branches[0];b.sites[site].condition=86;b.sites[site].age=2;
 const service=b.people.roster.find(x=>x.team==='service');
 const plan={people:{posts:[{id:service.id,site}],office:{site,maintenance:'full',upgrade:'suite'}}};
 assert.equal(P.cost(b,plan),60000);
 assert.equal(Works.capacity(b,plan),Works.capacity(b)-.5);
 assert.equal(Works.monthly(Works.site(b,site,plan)),Works.monthly(Works.site(b,site))+2200);
 const bare={people:{posts:plan.people.posts}};
 assert.equal(Econ.forecast(g,b,plan).income.overhead-Econ.forecast(g,b,bare).income.overhead,2200);
 const expected=advance(g,bare).banks[0].income.overhead+2200;
 const next=advance(g,plan),n=next.banks[0];
 assert.equal(n.income.projects,60000);
 assert.equal(n.income.overhead,expected);
 assert.equal(n.sites[site].condition,87);
 assert.equal(n.sites[site].fit,'suite');
 assert.equal(Econ.serviceSlots(n),Econ.serviceSlots(b)+3);
 assert.ok(BW.validate(next,'p0',plan));
 assert.ok(BW.validate(g,'p0',{...plan,refit:{site,district:site,action:'close'}}));
 assert.ok(BW.validate(g,'p0',{people:{office:{site,upgrade:'bad'}}}));
 assert.ok(BW.validate(g,'p0',{people:{office:{site,maintenance:'bad'}}}));
});
test('Leader and office tools render for a private seat without requiring external code',()=>{
 const {g}=leaderFixture(),v=BW.view(g,'p0'),b=v.banks[0];
 globalThis.UI={esc:String,money:n=>'$'+n};
 const first=b.people.roster.find(x=>x.rank===4);
 const screens=['team','careers'].map(k=>PeopleUI.render(v,b,{},k)).join('');
 for(const section of ['Staffing plan','Office coverage','Department heads','Move time','Add help','Application'])assert.ok(screens.includes(section));
 assert.ok(BW.validate(g,'p0',{people:{lead:{type:'appoint',role:'service',id:first.id,style:'invalid'}}}));
});

