'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Industry,Specialists46:S}=globalThis;
const game=(o={})=>BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,
 banks:2,maxBanks:2,humans:2,mode:'pass',boardCalls:'off',contest:'sandbox',...o});
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const start={industry:[{type:'agency'},{type:'brokerage'}]};
const launch=opts=>turn(game(opts),start);
const group=g=>g.banks[0].private.group;
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const outreach=(sell=S.salesLines,lines=sell)=>({type:'outreach',kind:'All',mode:'underwrite',
 policy:{lines,sell,limit:25000,producers:2,adjusters:2,treaty:'half',floor:500,overflow:true}});
const mandate=(markets=S.allMarkets)=>({type:'rebalance',kind:'Balanced',buffer:30,custody:'independent',
 fee:'Standard',retirement:markets.includes('workplace'),strategy:{team:1,rollover:true,markets}});
function book(g){
 const b=g.banks[0],{agency:a,brokerage:m}=group(g);
 const cover=g.companies.flatMap(c=>Object.values(c.register.cover)).filter(q=>q.bank===b.id);
 const policies=cover.concat(a.personal);
 const holdings=Industry.groupStats(g,b);
 assert.equal(b.deposits,sum(g.companies,c=>c.deposit===b.id?c.cash:0)+Nation.balance(b)+
   sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0)));
 assert.equal(b.cash+b.loans+b.securities-b.debt-b.deposits,b.equity);
 assert.equal(a.count,policies.length);
 assert.equal(a.ownCount,policies.filter(q=>q.own).length);
 assert.equal(a.reserve,sum(policies,q=>S.retained(q)));
 assert(a.cash>=a.reserve);assert(a.reserve>=0);
 assert.equal(a.reserve,sum(Object.values(a.breakdown),x=>x.reserve));
 assert.equal(a.earned,a.commission+a.premiums-a.ceded-a.claims);
 assert.equal(a.grossClaims,a.claims+a.recovered);
 assert.equal(a.breakdown.Personal.policies,a.personal.length);
 assert.equal(a.breakdown.Personal.households,sum(a.personal,q=>q.size));
 assert.equal(a.breakdown.Personal.reserve,sum(a.personal,q=>S.retained(q)));
 assert(a.personal.every(q=>q.size>=8&&q.size<=24&&q.remaining>0&&q.due>=g.month));
 assert.equal(m.net,m.contributions+m.depositFlow-m.transferred);
 assert.equal(m.pensions,sum(Object.values(m.employers),v=>v.balance));
 assert(m.pensions+m.trusts+m.privateAssets+m.departing+m.rollovers<=holdings.client);
 assert.equal(holdings.client,m.opening+m.net+m.returns);
 assert.equal(holdings.net,group(g).cash+holdings.subs+holdings.companies-holdings.borrowed);
 assert.equal(m.earned,m.assetFee+m.admin);
 assert.equal(sum(Object.values(m.allocations)),Math.max(0,m.depositFlow));
}
test('New insurance and wealth firms open across all lines, including personal customers, from separate parent cash',()=>{
 const g=launch(),{agency:a,brokerage:m}=group(g);
 assert.deepEqual(a.policy.sell,S.salesLines);assert.deepEqual(a.policy.lines,S.salesLines);
 assert.equal(a.mode,'agency');assert.equal(a.focus,'All');
 assert(a.personal.length>0);assert(a.breakdown.Personal.commission>0);
 assert(a.personal.every(q=>!q.own));assert.equal(a.reserve,0);
 assert.equal(m.retirement,true);assert.deepEqual(m.strategy.markets,S.allMarkets);
 assert(m.trusts>0&&m.privateAssets>0&&m.pensions>0);
 const flow=m.allocations;
 assert(flow.personal>0&&flow.private>0&&flow.trusts>0);
 assert(Math.abs(flow.personal-flow.private*2)<=2);
 assert(Math.abs(flow.personal-flow.trusts*3)<=3);
 assert(!BW.view(g,'p1').banks[0].private);
 book(g);
});
test('Personal policies collect premiums, reserve actual exposure and pay reinsured claims. Stopping quotes preserves existing policies',()=>{
 let g=launch(),a=group(g).agency;
 const old=structuredClone(a.personal);
 const action=outreach(['Personal']);
 action.kind='Personal';
 g=turn(g,{industry:[action]});a=group(g).agency;
 assert(a.personal.length>old.length);
 assert(a.personal.filter(x=>x.own).every(q=>q.cede===50));
 assert(a.reserve>0&&a.ceded>0&&a.premiums>0);
 assert.deepEqual(a.personal.filter(x=>old.some(q=>q.key===x.key)).map(x=>x.own),old.map(()=>false));
 assert.deepEqual(new Set(a.personal.map(q=>q.product)),new Set(['Auto','Life','Home']));
 assert(BW.validate(g,'p0',{industry:[{type:'withdrawAgency'}]}));
 const reserve=a.reserve,stop={...outreach([],[]),mode:'agency'};
 let claims=0,recovered=0;
 for(let i=0;i<8;i++){
   g=turn(g,i?{}:{industry:[stop]});
   a=group(g).agency;
   claims+=a.breakdown.Personal.claims;recovered+=a.recovered;
   assert(a.reserve<=reserve);assert.deepEqual(a.policy.sell,[]);
   book(g);
 }
 assert(claims>0&&recovered>0);
 assert.equal(a.reserve,0);assert.equal(a.personal.length,0);assert.equal(a.count,0);
});
test('Insurance sales and retained risks can differ, limits apply separately, selection survives draft validation',()=>{
 const g=launch(),p={industry:[outreach(['Property','Personal'],['Personal'])]};
 assert.equal(BW.validate(BW.view(g,'p0'),'p0',p),'');
 const next=turn(g,p),a=group(next).agency;
 assert.deepEqual(a.policy.sell,['Property','Personal']);
 assert.deepEqual(a.policy.lines,['Personal']);
 assert.equal(a.ownCount,a.breakdown.Personal.own);assert(a.ownCount>0);
 assert.equal(a.breakdown.Property.own,0);
 assert(a.count<=S.insurance(a).capacity);assert(a.ownCount<=S.insurance(a).retained);
 book(next);
});
test('The wealth manager allocates only to enabled lines and leaves existing savings and workplace obligations in place',()=>{
 let g=launch();
 for(const keys of [['personal'],['private'],['trusts'],['personal','trusts'],['workplace'],[],S.allMarkets]){
   const p={industry:[mandate(keys)]};
   assert.equal(BW.validate(g,'p0',p),'');
   g=turn(g,p);
   const m=group(g).brokerage;
   assert.equal(m.retirement,keys.includes('workplace'));assert.deepEqual(m.strategy.markets,keys);
   for(const [key,flow] of Object.entries(m.allocations))assert.equal(flow>0,keys.includes(key));
   assert(m.trusts>0&&m.privateAssets>0);
   book(g);
 }
 const b=g.banks[0],p={advisory:{focus:'all'},products:{wealth:'advice'}};
 assert.equal(BW.validate(g,'p0',p),'');
 assert(Specialists46.advice(b,p).support>Specialists46.advice(b,{},'advice').support);
 const next=turn(g,p);
 assert.equal(next.banks[0].private.advisory.focus,'all');
 book(next);
});
test('Malformed and duplicate line selections fail. A 4.6 campaign retains separate single-market rules',()=>{
 const g=launch(),older=launch({nation:false});
 for(const bad of [outreach(['Personal','Personal']),outreach(['Unknown']),outreach(['Personal'],['Fraud']),
  mandate(['personal','personal']),mandate(['auto']),{...mandate([]),retirement:true}]){
   assert(BW.validate(g,'p0',{industry:[bad]}),JSON.stringify(bad));
 }
 for(const p of [{industry:[mandate()]},{industry:[outreach()]},{advisory:{focus:'all'}}]){
   assert(BW.validate(older,'p0',p));
 }
 assert(!group(older).agency.personal&&!group(older).brokerage.strategy.markets);
 const disabled=game({groups:false});
 assert(BW.validate(disabled,'p0',start));
 const next=turn(disabled,{nation:{reach:'nation'},advisory:{focus:'all'}});
 assert(Nation.away(next.banks[0].products)>0);
});
