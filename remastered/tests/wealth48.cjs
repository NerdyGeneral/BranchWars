/* One wealth business in 4.8. The parent's investment firm and the bank's advice program join it. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/economy.js');require('../src/industry.js');require('../src/core.js');
const rules={boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true};
const make=(o={})=>BW.create({...rules,seed:11,...o}),me=g=>g.banks[0];
const play=(g,n,first={})=>{for(let i=0;i<n;i++)g=BW.settle(g,{p0:i?{}:first});return g};
const sum=a=>a.reduce((x,y)=>x+y,0),total=x=>sum(Object.values(x.wealth.mix));
const month=(g,b,wealth)=>Scale48.month(g,b,{scale:{wealth}},{cash:1e7,capital:1e7}).wealth;

test('The firm, bank advice and national clients join with no money lost',()=>{
 // The firm opens under the older rules, then the campaign becomes an early 4.8 save.
 let g=make({scale:false});
 g=play(g,6,{industry:[{type:'brokerage'}]});
 const own=me(g).private.group.brokerage;assert.ok(own,'The firm opened');
 g.opts.scale=true;Econ.upgrade(g);
 const b=me(g),h=b.private.group,x=b.private.scale;
 // Undo the merge to rebuild the three separate books.
 delete x.advice;delete x.book.wealth.mix;delete x.book.plans;
 x.book.wealth.assets=10000001;
 h.brokerage={...structuredClone(own),cash:33333,cashHeld:500000,fund:700000,notes:[],shares:{},pensions:300000,trusts:200000,privateAssets:100000};
 b.products.assets=777777;b.products.wealth='advice';b.private.advisory={team:2,focus:'private',price:'Standard'};
 const c=g.companies.find(c=>c.status!=='Closed');c.register.retirement={bank:b.id,due:g.month+3,workers:c.employees,rate:5};
 const client=Industry.groupStats(g,b).client,was={parent:h.cash,cash:b.cash,loans:b.loans,equity:b.equity,deposits:b.deposits};
 Econ.upgrade(g);
 assert.equal(h.brokerage,null);assert.equal(h.cash,was.parent+33333);
 for(const k of ['cash','loans','equity','deposits'])assert.equal(b[k],was[k],k);
 assert.equal(x.book.wealth.assets,10000001+777777+client);assert.equal(total(x.book),x.book.wealth.assets);
 assert.equal(x.book.wealth.mix.workplace,300000);assert.ok(x.book.wealth.mix.private>=777777+100000);
 assert.equal(b.products.assets,0);assert.equal(b.products.wealth,'off');
 assert.ok(Scale48.plansOf(g,b).includes(c));assert.equal(c.register.retirement.due,g.month+3);
 const once=JSON.stringify(g);Econ.upgrade(g);assert.equal(JSON.stringify(g),once);
 assert.equal(BW.validate(g,'p0',{}),'');
});

test('Orders for the old wealth businesses are refused, and an old plan drops them',()=>{
 const g=make(),b=me(g);
 for(const o of [{type:'brokerage'},{type:'rebalance'},{type:'withdrawBroker'},{type:'cashout'},{type:'fundFirm',amount:10}])
   assert.match(BW.validate(g,'p0',{industry:[o]}),/Wealth belongs to the bank/,o.type);
 assert.match(BW.validate(g,'p0',{products:{wealth:'advice'}}),/set in Wealth/);
 assert.match(BW.validate(g,'p0',{advisory:{team:1}}),/set in Wealth/);
 const old={industry:[{type:'brokerage'}],products:{wealth:'advice'},advisory:{team:1}};
 const plan=Scale48.tidy(g,b,structuredClone(old));
 assert.equal(plan.industry,undefined);assert.equal(plan.advisory,undefined);assert.equal(plan.products?.wealth,undefined);
 assert.equal(BW.validate(g,'p0',plan),'');
});

test('No 4.8 bank opens a second wealth business, and a Premium rival still builds one',()=>{
 let g=make({seed:31,difficulty:'standard'});g.banks[1].style='Premium';
 g=play(g,24);
 for(const b of g.banks){
   if(b.private.group)assert.equal(b.private.group.brokerage,null,b.name);
   assert.equal(b.products.wealth,'off',b.name);assert.equal(b.products.assets,0,b.name);
 }
 const b=g.banks[1],x=Scale48.book(b);
 assert.ok(x.wealth.assets>0&&x.last.wealth.net>0,'Branches serve clients at a profit');
 // With profit to spend, it hires. Rivals review teams every other month.
 b.profit=400000;
 assert.ok([g,{...g,month:g.month+1}].some(z=>Scale48.ai(z,b,{}).scale?.wealth?.advisers>x.staff.advisers));
});

test('Client groups always add up, and a group you turn off stops growing',()=>{
 let g=play(make(),6,{scale:{wealth:{advisers:2}}});
 assert.equal(total(Scale48.book(me(g))),Scale48.book(me(g)).wealth.assets);
 const on=month(g,me(g),{}),off=month(g,me(g),{trusts:false});
 assert.ok(on.rows.trusts.added>0);assert.equal(off.rows.trusts.added,0);
 assert.ok(off.rows.trusts.assets>0,'Current clients stay');
 assert.ok(on.rows.trusts.fee>on.rows.households.fee);
 assert.ok(month(g,me(g),{households:false,owners:false,private:false,trusts:false,plans:false}).limit.includes('no clients sought'));
});

test('Branches win the first clients without advisers, and a wealth center adds more',()=>{
 const plain=play(make(),16),b=me(plain),base=Scale48.desk(b);
 assert.equal(Scale48.book(b).staff.advisers,0);assert.ok(Scale48.book(b).wealth.assets>0);
 assert.equal(base.centers,0);assert.equal(base.finds,0);
 // Build one and staff it through normal orders.
 let g=play(make(),1,{works:[{type:'private',district:Works.sites(me(make()),{})[0].district}]});
 for(let i=0;i<15;i++){
  const b=me(g),site=Works.sites(b,{}).find(s=>s.type==='private'),p={};
  if(b.staff<12)Object.assign(p,{hire:3,policy:{retail:b.policy.retail+3}});
  else if(site)p.people={posts:People.project(b,{}).roster.filter(x=>x.team==='retail'&&x.site!==site.id).slice(0,Math.max(0,3-People.coverage(b,{}).find(s=>s.id===site.id).staff.length)).map(x=>({id:x.id,site:site.id}))};
  assert.equal(BW.validate(g,'p0',p),'');g=BW.settle(g,{p0:p});
 }
 const d=Scale48.desk(me(g));
 assert.equal(d.centers,1);assert.equal(d.manned,1);assert.ok(d.finds>=Scale48.centerFinds);
 assert.ok(d.capacity>=base.capacity+Scale48.centerServes);
 assert.ok(Scale48.book(me(g)).wealth.assets>2*Scale48.book(b).wealth.assets);
 assert.equal(Scale48.planRoom(me(g)).places,Scale48.planRoom(b).places+3);
});

test('Company plans stay within their limits and reach the bank at the next close',()=>{
 let g=play(make(),1,{scale:{wealth:{advisers:2}}}),seen=0;
 for(let i=0;i<9;i++){
  const before=structuredClone(Scale48.book(me(g)).plans),room=Scale48.planRoom(me(g));
  g=BW.settle(g,{p0:{}});
  const x=Scale48.book(me(g)),m=x.plans;seen+=m.won;
  assert.equal(Scale48.plansOf(g,me(g)).length,m.count);
  assert.ok(m.count<=Math.max(room.places,Scale48.planRoom(me(g)).places));assert.ok(m.won<=Scale48.planRoom(me(g)).pace);
  assert.equal(x.last.wealth.plans.admin,before.admin);assert.equal(x.last.wealth.rows.workplace.added,before.money+before.joined);
 }
 assert.ok(seen>0);
 g=play(g,8,{scale:{wealth:{plans:false}}});
 assert.equal(Scale48.plansOf(g,me(g)).length,0,'Plans end at renewal when they are off');
});

test('Client money never enters bank cash, deposits or equity',()=>{
 const g=play(make(),4,{scale:{wealth:{advisers:1}}}),rich=structuredClone(g);
 const w=Scale48.book(me(rich)).wealth;w.assets+=5e6;w.mix.households+=5e6;
 const a=me(BW.settle(g,{p0:{}})),b=me(BW.settle(rich,{p0:{}})),gap=b.equity-a.equity;
 assert.ok(gap>0&&gap<5000,'Only a month of fees arrives: '+gap);
});

test('Wealth works without a parent company, and old links still open it',()=>{
 const g=play(make({groups:false}),5),x=Scale48.book(me(g));
 assert.ok(x.wealth.assets>0);assert.equal(x.plans.count,0);
 require('../src/layout.js');
 assert.equal(BWLayout.allowed('pane:investment',g,me(g)),true);
 // Shortcuts saved in an older campaign keep their own tab there.
 const old={...g,opts:{...g.opts,scale:false,groups:true}};
 for(const id of ['pane:investment#Investment firm','pane:investment#Wealth management']){
  assert.equal(BWLayout.allowed(id,g,me(g)),false);assert.equal(BWLayout.allowed(id,old,me(g)),true);
  assert.ok(!BWLayout.choices.includes(id),'The editor offers only current screens');
  const saved=BWLayout.defaults();saved.sidebar[0].links.push({id,label:''});
  assert.ok(BWLayout.validate(saved).sidebar[0].links.some(x=>x.id===id),id);
 }
});

test('Winning a wealth referral adds client money to the one book',()=>{
 const g=make(),b=me(g),O=Opportunities;let o;
 Street.prepare(g,b,{});
 while(!(o=O.offers(g).find(o=>o.kind==='wealth')))g.month++;
 const w=Scale48.book(b).wealth,was=w.assets;
 O.settle(g,g.banks,{[b.id]:{opportunity:o.d.id}},{rng:()=>.01,log(){}});
 assert.ok(w.assets>was);assert.equal(w.mix.private,w.assets-was);
 assert.equal(total(Scale48.book(b)),w.assets);assert.equal(b.products.assets,0);
});

test('A bank that buys another takes its clients and company plans',()=>{
 let g=make({mode:'pass',humans:4,banks:4,maxBanks:4,governance:'passive'});
 const all=(p0,p1={})=>({p0,p1,p2:{},p3:{}});
 for(let i=0;i<5;i++)g=BW.settle(g,all(i?{}:{scale:{wealth:{advisers:1}}}));
 g=BW.settle(g,all({industry:[{type:'list',lot:{type:'bank'}}]}));
 const l=g.listings.find(x=>x.lot.type==='bank');assert.ok(l,'The bank is for sale');
 // Give the buyer enough to pay.
 const rich=g.banks[1];rich.cash+=2e7;rich.equity+=2e7;
 const mine=Scale48.plansOf(g,g.banks[0]).length;assert.ok(mine>0);
 const pool=[0,1].map(i=>Scale48.book(g.banks[i]).wealth.assets);
 g=BW.settle(g,all({},{industry:[{type:'bid',id:l.id,price:Math.ceil(l.value*1.1)}]}));
 const [seller,buyer]=g.banks,x=Scale48.book(buyer);
 assert.equal(seller.active,false);
 assert.equal(Scale48.plansOf(g,seller).length,0);
 assert.ok(x.wealth.assets>=.9*(pool[0]+pool[1]),'Client money moved');
 assert.equal(total(x),x.wealth.assets);
 // The next close services every plan the buyer now holds, and no money is stranded.
 g=BW.settle(g,all({}));const y=Scale48.book(g.banks[1]);
 assert.equal(y.plans.count,Scale48.plansOf(g,g.banks[1]).length);assert.ok(y.plans.count>0);
 assert.equal(total(y),y.wealth.assets);
 assert.equal(g.companies.filter(c=>c.register?.retirement?.bank===seller.id).length,0);
});
