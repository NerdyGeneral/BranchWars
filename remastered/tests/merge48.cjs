'use strict';
// 4.8 runs one credit card business and one merchant business.
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
require('../src/outlook.js');
const base={boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true};
const make=(opts={})=>BW.create({...base,seed:31,...opts});
const clone=x=>JSON.parse(JSON.stringify(x));
const play=(g,months,plan=()=>({}))=>{
 for(let i=0;i<months&&!g.over;i++){
   const p=plan(g,i),issue=BW.validate(g,'p0',p);
   assert.equal(issue,'');g=BW.settle(g,{p0:p});
 }
 return g;
};
const me=g=>g.banks[0],book=g=>me(g).private.scale.book;
const total=o=>Object.values(o).reduce((n,v)=>n+v,0);
// Take the joined book apart, the way a campaign saved before the merge held it.
function split(g){
 const b=me(g),s=b.products,x=b.private.scale,c=x.book.cards,local=Math.round(c.held*c.home/c.accounts);
 delete x.one;s.accounts=c.home;s.cardOffers=['lowRate','premium'];s.cardCap=3000000;s.cardIntake='promote';
 c.accounts-=c.home;c.held-=local;delete c.home;
 const ids=g.districts.map(d=>d.id),each=Math.floor(local/ids.length);
 ids.forEach((id,i)=>{
   const n=i?each:local-each*(ids.length-1),d=g.districts.find(v=>v.id===id),row=b.private.book[id]??={};
   row.cards={principal:n,rate:14};d.loans[b.id]=(d.loans[b.id]||0)+n;
 });
 for(const k of ['reach','region','price'])delete x.settings.acquiring[k];
 for(const k of ['open','fee'])delete x.settings.cards[k];
 b.private.payments.terminals=12;b.private.payments.tier='premium';
 return g;
}

test('Every card sits in one book, and no branch district keeps card debt',()=>{
 const g=play(make(),4,(g,i)=>i?{}:{nation:{reach:'nation'},scale:{cards:{marketing:40000}}}),b=me(g),c=book(g).cards;
 assert.equal(b.products.accounts,0);
 for(const row of Object.values(b.private.book))assert.equal(row.cards?.principal||0,0);
 assert.equal(b.household.cards,c.held);
 assert.ok(c.home>0&&c.home<c.accounts,'Branch customers and everyone else share the book');
 assert.equal(total(Scale48.cardholders(g,b)),c.accounts);
});

test('Joining the two books moves no money, happens once and keeps a campaign’s reach and price',()=>{
 const old=split(play(make(),3,(g,i)=>i?{}:{nation:{reach:'nation'},scale:{cards:{marketing:40000},acquiring:{sellers:2}}}));
 const was=clone(me(old)),cards=was.products.accounts+was.private.scale.book.cards.accounts;
 const debt=was.private.scale.book.cards.held+Object.values(was.private.book).reduce((n,r)=>n+(r.cards?.principal||0),0);
 Econ.upgrade(old);
 const b=me(old),c=book(old).cards;
 for(const k of ['cash','loans','deposits','equity','debt','securities'])assert.equal(b[k],was[k],k);
 assert.equal(c.accounts,cards);assert.equal(c.held,debt);
 assert.equal(Scale48.config(b,{},'acquiring').reach,'nation');
 assert.equal(Scale48.config(b,{},'acquiring').price,'premium');
 const once=JSON.stringify(old);Econ.upgrade(old);assert.equal(JSON.stringify(old),once);
 play(old,6);
});

test('Card fees and costs reach the bank statement once, and the forecast matches the month end',()=>{
 let g=play(make(),2,(g,i)=>i?{}:{nation:{reach:'nation'},affiliates:{mode:'auto'},scale:{cards:{marketing:20000,fee:25}}});
 for(let i=0;i<4;i++){
   const view=BW.view(g,'p0'),f=Econ.forecast(view,view.banks[0],{}).national.cards;
   g=BW.settle(g,{p0:{}});
   const r=book(g).last.cards;
   for(const k of ['purchases','interchange','rewards','cardFees','distribution'])assert.equal(r[k],f[k],k);
   assert.ok(Math.abs(r.net-f.net)<=Math.max(900,Math.abs(f.net)*.08),'Forecast '+f.net+', settled '+r.net);
   const s=me(g).products.statement;
   assert.equal(s.fees,r.interchange);assert.equal(s.rewards,r.rewards);
   const posted=Products.effects(g,me(g),{});
   assert.equal(posted.cardFees,0);assert.equal(posted.cardCost,0);
 }
});

test('Pausing, partner cards and stopping each change the one card business',()=>{
 const start=play(make(),2),run=p=>play(clone(start),3,(g,i)=>i?{}:p);
 const on=book(run({})).last.cards,paused=book(run({scale:{cards:{open:false}}})).last.cards;
 assert.ok(on.opened>0);assert.equal(paused.opened,0);assert.ok(paused.accounts<on.accounts);
 const partner=book(run({products:{cards:'partner'}})).last.cards;
 assert.ok(partner.opened>0&&partner.managed<on.managed);
 const off=book(run({products:{cards:'off'}})).last.cards;
 assert.equal(off.opened,0);assert.equal(off.interchange,0);assert.ok(off.accounts<paused.accounts);
 const dear=Scale48.month(start,me(start),{scale:{cards:{fee:95}}}).cards,free=Scale48.month(start,me(start),{}).cards;
 assert.ok(dear.cardFees>0&&dear.applied<free.applied);
});

test('The retired card and merchant orders are refused, and an old draft is cleaned',()=>{
 const g=make(),b=me(g);
 for(const p of [{payments:{tier:'value'}},{payments:{packs:1}},{commerce:{priority:'shops'}},{products:{cardCap:5000000}},{products:{cardOffers:['premium']}},{products:{cardIntake:'pause'}}])
   assert.notEqual(BW.validate(g,'p0',p),'',JSON.stringify(p));
 const draft={payments:{tier:'value'},commerce:{priority:'shops'},products:{cardCap:5000000,cards:'partner'},policy:{loanRate:9}};
 Scale48.tidy(g,b,draft);
 assert.deepEqual(draft,{products:{cards:'partner'},policy:{loanRate:9}});
 assert.equal(BW.validate(g,'p0',draft),'');
 const old=BW.create({...base,scale:false,seed:31});
 assert.equal(BW.validate(old,'p0',{payments:{tier:'value'}}),'');
});

test('One price list covers shops near branches and merchants anywhere',()=>{
 const g=play(make(),8,(g,i)=>i?{}:{scale:{acquiring:{sellers:3}}}),b=me(g);
 assert.ok(Scale48.homeMerchants(g,b)>0);
 const fees=p=>{const s=Payments44.book(g,b,p).statement;return [Commerce46.combine(s).fees,Scale48.month(g,b,p).acquiring.revenue]};
 const usual=fees({}),dear=fees({scale:{acquiring:{price:'premium'}}}),industry=fees({scale:{acquiring:{retail:10,food:10,health:10,travel:10}}});
 for(const i of [0,1]){assert.ok(dear[i]>usual[i]);assert.ok(industry[i]>usual[i])}
 assert.equal(b.publicScale.merchants,Scale48.merchants(book(g))+Scale48.homeMerchants(g,b));
});

test('Reach costs money, widens the market and never blocks the home start',()=>{
 const g=play(make(),3,(g,i)=>i?{}:{scale:{acquiring:{sellers:2}}}),b=me(g);
 assert.equal(Scale48.config(b,{},'acquiring').reach,'home');
 const at=reach=>({share:Scale48.territory(g,{reach,region:0}),r:Scale48.month(g,b,{scale:{acquiring:{reach}}}).acquiring});
 const home=at('home'),region=at('region'),nation=at('nation');
 assert.ok(home.share<region.share&&region.share<nation.share&&nation.share===1);
 assert.deepEqual([home,region,nation].map(v=>v.r.distribution),[0,700,2600]);
 assert.ok(home.r.signed>0);
});

test('Payments Centers run every merchant, and bankers there add room',()=>{
 const g=make(),b=me(g),none=Scale48.room48(g,b,{}).total;
 b.sites.pay1={district:g.districts[0].id,age:9,level:1,condition:100};b.facilities.pay1='payments';
 const one=Scale48.room48(g,b,{}).total;
 assert.ok(one>=none+3500);
 assert.equal(Payments44.policy(b,{}).terminals,1e9,'Leased terminals never run out');
 const r=Scale48.month(g,b,{}).acquiring;
 assert.equal(r.inHouse,Math.max(0,r.capacity-Scale48.homeMerchants(g,b)));
});

test('A checkout brand needs a banker at a center, and pays what the offer says',()=>{
 const g=make(),b=me(g),bid={rights:[{brand:0,side:'merchant',tier:'priority'}]};
 assert.match(BW.validate(g,'p0',bid),/Open a Payments Center/);
 b.sites.pay1={district:g.districts[0].id,age:9,level:1,condition:100};b.facilities.pay1='payments';
 assert.match(BW.validate(g,'p0',bid),/Business banker/);
 const posts=People.autoPosts(b,{},{site:'pay1',merchants:8}),p={...bid,people:{posts}};
 assert.equal(BW.validate(g,'p0',p),'');
 const room=Payments44.capacity(b,p,g).brands,quote=Nation.checkoutQuote(g,b,p,0,'priority');
 assert.ok(room>=4);assert.ok(quote.covered);
 assert.equal(quote.rent,Nation.offerCost(g,'priority','merchant'));assert.equal(quote.rent,3600);
 assert.ok(quote.net>0&&quote.net<9000,'One brand helps without deciding the game: '+quote.net);
});

test('Every office has a description in new and older campaigns',()=>{
 const b=me(make());
 for(const type of Object.keys(Works.projects).filter(Works.isOffice)){
  assert.ok(Works.about(type,b),type);assert.equal(Works.about(type,{}),Works.projects[type].desc,type);
 }
 assert.match(Works.about('payments',b),/3,500 merchants/);
});

test('A center shows the same capacity everywhere, at either size',()=>{
 const g=make(),b=me(g);b.facilities.pay1='payments';
 for(const level of [1,2]){
  b.sites.pay1={district:g.districts[0].id,age:9,level,condition:100};
  const site=People.coverage(b,{}).find(s=>s.id==='pay1');
  assert.equal(Scale48.centerRuns(site),Scale48.room48(g,b,{}).sites[0].runs);
  assert.equal(Scale48.centerRuns(site),level===2?5600:3500);
 }
});
