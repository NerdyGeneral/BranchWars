'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const module of ['economy','industry','core'])require('../src/'+module+'.js');
const fresh=()=>BW.create({goals:[],duration:0,banks:3});
const play=(g,p={})=>BW.settle(g,{p0:p});
test('Controls forecast matches exam, including staffing, growth, remedies and assessments',()=>{
 const g=fresh(), b=g.banks[0];g.month=6;b.compliance=60;
 const next=play(g).banks[0],review={remedy:'review'},r=Econ.riskReport(g,b,review);
 assert.equal(next.controls.fines,12000);
 assert.equal(next.controls.exams,1);
 assert.equal(next.controls.history[0].risk,next.compliance);
 const fixed=play(g,review).banks[0];
 assert.equal(fixed.compliance,r.next);
 assert.equal(fixed.controls.fines,0);
 assert.ok(fixed.rep>next.rep);
 assert.equal(fixed.income.projects,12000);
 assert.equal(fixed.controls.losses,fixed.income.losses);
 assert.equal(play(g,{invest:'audit'}).banks[0].compliance,next.compliance-32);
 assert.match(BW.validate(g,'p0',{remedy:'monitor'}),/operations/);
 const p={remedy:'monitor',policy:{service:2,growth:90}};
 assert.equal(Econ.riskReport(g,b,p).next,r.next-8);
 assert.equal(play(g,p).banks[0].compliance,r.next-8);
 assert.match(BW.validate(g,'p0',{remedy:'monitor',invest:'audit'}),/compliance/);
 const short={policy:{service:4,retail:1,lending:2}};
 assert.equal(Econ.riskReport(g,b,short).ops,0);
 assert.equal(play(g,short).banks[0].compliance,next.compliance+7);
});
test('A high risk score freezes manual and automatic loans until corrected',()=>{
 const g=fresh(),b=g.banks[0];b.compliance=86;
 const offer={bids:[{company:'c3',service:'loan',amount:400000,rate:6}]};
 assert.match(BW.validate(g,'p0',offer),/frozen/);
 assert.match(BW.validate(g,'p0',{branch:'d2'}),/suspended/);
 const closed=play(g);
 assert.equal(closed.loans.some(l=>l.bank==='b0'&&l.opened===1),false);
 assert.ok(closed.banks[0].loans<b.loans);
 const healed=play(g,{...offer,invest:'audit'});
 assert.ok(healed.loans.some(l=>l.bank==='b0'&&l.opened===1));
});
test('Board capital enters cash and equity once and pauses expansion for six months',()=>{
 const g=fresh(),b=g.banks[0];
 assert.match(BW.validate(g,'p0',{aid:true}),/distress/);
 b.distress=1;
 const no=play(g),saved=play(g,{aid:true});
 const a=saved.banks[0];
 assert.equal(a.controls.assistance,1);
 assert.equal(a.controls.restrictions,5);
 assert.equal(a.equity-no.banks[0].equity,242000);
 assert.equal(a.profit-no.banks[0].profit,-8000);
 assert.equal(a.cash+a.securities+a.loans,a.debt+a.deposits+a.equity);
 assert.match(BW.validate(saved,'p0',{branch:'d1'}),/paused/);
 assert.match(BW.validate(saved,'p0',{aid:true}),/already/);
 let current=saved;for(let i=0;i<5;i++)current=play(current);
 assert.equal(current.banks[0].controls.restrictions,0);
});
test('Office selection changes opening cost, running cost and local appeal and transfers with an office sale',()=>{
 const g=BW.create({goals:[],duration:0,banks:3,construction:'rapid'}),b=g.banks[0],out={};
 for(const [office,item] of Object.entries(Econ.offices)){
   const p={branch:'d3',office},f=Econ.forecast(g,b,p);
   const state=out[office]=play(g,p),next=state.banks[0];
   assert.equal(next.income.projects,item.build);
   assert.equal(f.income.overhead-Econ.forecast(g,b).income.overhead,item.monthly);
   // New customers affect actual card servicing costs, unlike a static forecast.
   assert.equal(next.income.overhead-Products.effects({...state,month:g.month},next).overhead,
     Econ.forecast(g,b).income.overhead-Products.effects(g,b).overhead+item.monthly);
   assert.equal(Econ.office(next,'d3').name,item.name);
   assert.equal(Econ.quote(state,'b0',{type:'branch',district:'d3'}).value,item.build);
   const closed=play(state,{branch:'d3'});
   assert.equal(closed.banks[0].facilities.d3,undefined);
 }
 assert.ok(out.retail.districts[3].households.b0>out.commercial.districts[3].households.b0);
 const m=out.digital;
 assert.ok(Econ.transfer(m,'b0','b2',{type:'branch',district:'d3'}));
 assert.equal(m.banks[2].facilities.d3,'digital');
 assert.equal(m.banks[0].facilities.d3,undefined);
 assert.ok(BW.validate(g,'p0',{branch:'d3',office:'bad'}));
});
test('A three-month advertising campaign stays in its original district',()=>{
 const g=fresh(),p={invest:'marketing',policy:{focus:'d4'}};
 let next=play(g,p);
 assert.ok(next.districts[4].households.b0>play(g,{policy:p.policy}).districts[4].households.b0);
 assert.match(BW.validate(next,'p0',p),/running/);
 next=play(next,{policy:{focus:'d2'}});
 assert.deepEqual(next.banks[0].controls.ads,{district:'d4',left:1});
 assert.equal(play(next).banks[0].controls.ads,undefined);
});
test('Old local and hosted saves gain controls without changing their balances or disclosing rival plans',()=>{
 const g=play(fresh());
 for(const b of g.banks){
   for(const k of ['controls','people','products','strategy','facilities'])delete b[k];
   delete b.policy.retail;
 }
 const old=structuredClone(g),v=BW.view(g,'p0');
 assert.deepEqual(g,old);
 assert.equal(v.banks[0].people.roster.length,g.banks[0].staff);
 for(const k of ['controls','people','products','strategy'])assert.equal(v.banks[1][k],undefined);
 for(const k of ['loans','deposits','cash','equity'])assert.equal(g.banks[0][k],v.banks[0][k]);
 assert.equal(BW.validate(g,'p0',{branch:'d1',office:'digital'}),'');
 assert.equal(play(g).month,3);
});
test('Renovation, expansion, conversion and closing preserve office limits and cash costs',()=>{
 let g=fresh(),b=g.banks[0];
 const plan=action=>({refit:{district:'d0',action}});
 assert.ok(BW.validate(g,'p0',plan('repair')));
 assert.ok(BW.validate(g,'p0',{branch:'d4',...plan('expand')}));
 const slots=Econ.serviceSlots(b);
 assert.equal(Econ.serviceSlots(b,plan('expand')),slots+2);
 const f=Econ.forecast(g,b,plan('expand'));
 g=play(g,plan('expand'));b=g.banks[0];
 assert.equal(b.income.projects,f.cost);
 assert.equal(Econ.impact(b,'d0'),1.35);
 assert.equal(Econ.siteMonthly(b,'d0'),7750);
 assert.equal(Econ.serviceSlots(b),slots+2);
 assert.ok(BW.validate(g,'p0',plan('expand')));
 g=play(play(g));assert.ok(g.banks[0].sites.d0.condition<100);
 g=play(g,plan('repair'));assert.equal(g.banks[0].sites.d0.condition,100);
 g=play(g,plan('digital'));b=g.banks[0];
 assert.equal(b.facilities.d0,'digital');
 assert.equal(b.sites.d0.level,1);
 assert.ok(Econ.impact(b,'d0')<1);
 assert.equal(play(g,{branch:'d0'}).banks[0].sites.d0,undefined);
});
