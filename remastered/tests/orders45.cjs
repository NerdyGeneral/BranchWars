'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core','strategy-ui','project-ui','orders-ui'])require('../src/'+file+'.js');
const {BW,createOrderUI,createProjectUI}=globalThis;
const make=()=>BW.create({mode:'pass',humans:2,banks:2,maxBanks:2,contest:'sandbox',boardCalls:'off',
 boomtowns:true,mainStreet:true,groups:true,seed:4121});
const ui={money:n=>'$'+n.toLocaleString('en-US'),where:d=>d.name,services:{loan:'Equipment loan',deposit:'Deposit'},
 servicePrices:{standard:'Standard'},officeName:s=>s.district,officeWork:x=>x,rateText:(_,n)=>n+'%'};
const orders=createOrderUI({...ui,Projects:createProjectUI(ui)});
const rows=(g,p)=>{
 const items=orders.rows(g,g.banks[0],p);
 assert.equal(new Set(items.map(x=>x.id)).size,items.length);
 for(const item of items){
   assert.ok(item.title&&item.detail&&item.dest&&(item.dest.route||item.dest.target),item.id);
   assert.doesNotMatch(item.title+' '+item.detail,/undefined|NaN|\[object Object\]/,item.id);
 }
 return Object.fromEntries(items.map(x=>[x.id,x]));
};
const undo=(g,p,key)=>{
 const item=rows(g,p)[key];
 assert.ok(item,'Missing '+key);
 const updated={...p,...item.undo()};
 for(const name in updated)if(updated[name]===undefined)delete updated[name];
 return updated;
};

test('Review keeps the immediate project, core paths, advanced funding and long-term goal independent',()=>{
 const g=make(),digital={fund:65000,model:1,route:0},network={fund:12000,model:0,route:0};
 const p={invest:'digital',strategy:{research:{digital,network},study:{id:'digitalArchitecture',fund:100000},studyGoal:'integratedNetwork'}};
 const before=structuredClone({g,p}),r=rows(g,p);
 assert.equal(Object.keys(r).length,5);
 assert.equal(r.invest.title,'Digital capability');
 assert.match(r.invest.detail,/48 → 58/);
 assert.match(r['research~digital'].detail,/\$65,000/);
 assert.equal(r['strategy~study'].title,'Digital Architecture');
 assert.match(r['strategy~study'].detail,/\$100,000/);
 assert.equal(r['strategy~study'].dest.research.selected,'digitalArchitecture');
 assert.equal(r['strategy~studyGoal'].dest.research.selected,'integratedNetwork');
 let q=undo(g,p,'research~digital');
 assert.deepEqual(q.strategy.research,{network});
 assert.deepEqual(q.strategy.study,p.strategy.study);
 q=undo(g,q,'strategy~study');
 assert.deepEqual(q.strategy,{research:{network},studyGoal:'integratedNetwork'});
 q=undo(g,q,'research~network');
 assert.deepEqual(q.strategy,{studyGoal:'integratedNetwork'});
 assert.deepEqual(undo(g,q,'strategy~studyGoal'),{invest:'digital'});
 assert.deepEqual({g,p},before);
});

test('Merchant controls, product changes, bids and policies edit distinct orders',()=>{
 const g=make(),p={payments:{fraud:'growth',tier:'premium',packs:2,channel:'online'},policy:{growth:40,loanRate:9},
  products:{cards:'partner',premium:50,scope:'d2',audience:'auto',cardCap:1000000},
  bids:[{company:'c0',service:'deposit',price:'standard'},{company:'c3',service:'loan',amount:150000,rate:8,term:36}]};
 const before=structuredClone(p),r=rows(g,p);
 assert.equal(r['payments~tier'].detail,'Premium');
 assert.equal(r['payments~fraud'].detail,'Growth');
 assert.equal(r['payments~packs'].dest.view,'Pricing & staff');
 assert.equal(r['products~premium'].detail,'+0.50% bonus');
 assert.equal(r['products~scope'].detail,g.districts[2].name);
 assert.equal(r['bids~1'].dest.company,'c3');
 let q=undo(g,p,'payments~fraud');
 assert.deepEqual(q.payments,{tier:'premium',packs:2,channel:'online'});
 q=undo(g,q,'policy~loanRate');
 assert.deepEqual(q.policy,{growth:40});
 q=undo(g,q,'bids~0');
 assert.deepEqual(q.bids,[p.bids[1]]);
 q=undo(g,q,'products~cards');
 assert.equal(q.products.cardCap,1000000);
 assert.deepEqual(p,before);
});

test('Compare district offers and account pricing against standing settings, restoring one exception at a time',()=>{
 const g=make(),b=g.banks[0];
 const offer=premium=>({offer:'everyday',audience:'auto',premium});
 b.products.localOffers={d0:offer(25),d1:offer(50)};
 b.products.owned.student='included';
 b.products.prices={student:-15,everyday:10};
 const p={products:{prices:{student:-10,everyday:5},localOffers:{d0:offer(25),d2:offer(75)},premium:25}};
 const before=structuredClone({p,b}),r=rows(g,p);
 assert.equal(Object.keys(r).length,5);
 assert.equal(r['localOffers~d1'].detail,'Use the main offer');
 assert.match(r['localOffers~d2'].dest.target,/d2/);
 assert.match(r['prices~student'].detail,/-0.15% → -0.10%/);
 let q=undo(g,p,'localOffers~d1');
 assert.deepEqual(q.products.localOffers,{...b.products.localOffers,d2:offer(75)});
 q=undo(g,q,'localOffers~d2');
 assert.ok(!q.products.localOffers);
 q=undo(g,q,'prices~student');
 assert.deepEqual(q.products.prices,{student:-15,everyday:5});
 assert.deepEqual(undo(g,q,'prices~everyday'),{products:{premium:25}});
 assert.deepEqual({p,b},before);
});

test('Undo a department move or a branch posting without corrupting the projected roster',()=>{
 const g=make(),b=g.banks[0],id=b.people.roster[1].id;
 const p={policy:{retail:2,service:2,growth:40},people:{assign:[{id,team:'retail'}],posts:[{id,site:'d0'}]}};
 assert.ok(!BW.validate(g,'p0',p));
 const r=rows(g,p);
 assert.equal(Object.keys(r).length,3);
 assert.match(r['people~posts-0'].dest.target,new RegExp(id));
 assert.equal(r['people~assign-0'].title,b.people.roster[1].name);
 const q=undo(g,p,'people~assign-0');
 assert.deepEqual(q,{policy:{growth:40},people:{posts:[{id,site:'d0'}]}});
 assert.ok(!BW.validate(g,'p0',q));
 assert.deepEqual(undo(g,q,'people~posts-0'),{policy:{growth:40}});
 const h={hire:1,people:{assign:[{id:'b0-7',team:'retail'}],posts:[{id:'b0-7',site:'d0'}]},policy:{retail:2,growth:25}};
 assert.deepEqual(undo(g,h,'hire'),{policy:{growth:25}});
});

test('Existing jobs stay funded and separate from a draft build or a change of priority',()=>{
 let g=make();
 g=BW.settle(g,{p0:{works:[{type:'digital',district:'d2',paused:false}]},p1:{}});
 const standing=Works.draft(g.banks[0],{});
 assert.ok(standing[0].id);
 assert.deepEqual(rows(g,{works:standing}),{});
 const add={type:'retail',district:'d1',paused:false};
 const p={works:[add,{...standing[0],paused:true}]};
 assert.deepEqual(undo(g,p,'works'),{works:[add,...standing]});
 const q=undo(g,p,'works~0');
 assert.deepEqual(q,{works:[p.works[1]]});
 assert.deepEqual(undo(g,q,'works'),{});
});

test('Board orders lead to the matching desk and quote, never the Remove button',()=>{
 const g=make(),industry=[
  {type:'outreach',mode:'agency',kind:'life'},{type:'review',target:'c2'},
  {type:'buyStake',target:'c2',units:3,rate:111},{type:'buy',target:'b1',units:10},
  {type:'recall',target:'b1'},{type:'takeover',target:'b1',price:2450000}
 ];
 const r=Object.values(rows(g,{industry}));
 assert.deepEqual(r.map(x=>x.dest.board?.name||x.dest.route),['pane:insurance','Employers','Employers','Investments','Governance','Market']);
 assert.equal(r[2].dest.board.firm,'c2');
 assert.equal(r[3].dest.target,'#ibunits');
 assert.equal(r[5].dest.boardOrder.price,2450000);
 for(const item of r)assert.doesNotMatch(item.dest.target,/undo/);
 assert.deepEqual(undo(g,{industry},'industry~2').industry,industry.filter((_,i)=>i!==2));
});

test('A training course and its required move undo as one order',()=>{
 const g=make(),id=g.banks[0].people.roster[1].id;
 const p={policy:{retail:2,service:2,growth:40},people:{assign:[{id,team:'retail'}],train:{id,role:'retail'}}};
 assert.ok(!BW.validate(g,'p0',p));
 const r=rows(g,p);
 assert.equal(Object.keys(r).length,2);
 assert.match(r['people~train'].detail,/Retail/);
 assert.equal(r['people~train'].dest.person,id);
 assert.deepEqual(undo(g,p,'people~train'),{policy:{growth:40}});
});
