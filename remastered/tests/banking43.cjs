'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const f of ['economy','industry','core','products-ui'])require('../src/'+f+'.js');
const {Products:P,ProductsUI:U,BW,Econ}=globalThis;
const fresh=()=>BW.create({mode:'pass',humans:3,banks:3,maxBanks:3,goals:[],duration:0});
const advance=(g,p={})=>BW.settle(g,{p0:p,p1:{},p2:{}});
const sum=ns=>ns.reduce((n,v)=>n+v,0);
const total=(d,b)=>sum(Object.values(b.products.balances[d.id]||{}));
function reconcile(g){
 for(const b of g.banks.filter(b=>b.active)){
   const s=b.products,r=s.statement;
   assert.equal(b.cash+b.loans+b.securities,b.equity+b.debt+b.deposits);
   for(const d of g.districts){
     assert.equal(total(d,b),P.liquid(d,b));
     for(const x of Object.values(b.private.book[d.id])){
       if(x.cohorts)assert.equal(sum(x.cohorts.map(c=>c[0])),x.principal);
       assert.ok(x.principal>=x.late&&x.late>=(x.past60||0)+(x.past90||0));
     }
   }
   assert.equal(r.opening+r.financed-r.paid-r.refund-r.loss,r.closing);
   assert.equal(r.closing,b.household.cards);
   assert.equal(r.purchases-r.reversed,r.cleared);
   assert.equal(r.net,r.fees+r.interest-r.loss-r.costs);
   assert.equal(s.review.waiting,sum(s.applications.map(q=>q.count)));
 }
}
test('New application, credit and pricing policies reject malformed orders and private records',()=>{
 const g=fresh();
 for(const v of [{prices:{everyday:-55}},{prices:{everyday:'25'}},{prices:{mobile:25}},{prices:null},{prices:[]},
   {transfers:1},{onboarding:'all'},{cardIntake:'steady '},{recovery:'now'},{collectionShare:24},
   {balances:{}},{arrears:{}},{statement:{}},{applications:[]}])assert.ok(BW.validate(g,'p0',{products:v}),JSON.stringify(v));
 const prior=structuredClone(g),b=g.banks[0];
 const r=P.reprice(g,b,{products:{prices:{everyday:25}}});
 assert.equal(r.rows.length,6);assert.ok(r.draft>r.base);
 assert.deepEqual(g,prior);
 assert.equal(BW.view(advance(g),'p1').banks[0].products,undefined);
});
test('Bank cards revolve and reconcile through a switch to partner and wind-down',()=>{
 let g=advance(fresh(),{policy:{growth:100},products:{cardIntake:'grow'}});
 let r=g.banks[0].products.statement;
 assert.ok(r.financed>0&&r.minimum>0&&r.paid>0&&r.interest>0);
 assert.ok(r.disputed>0&&r.disputed===r.refund+r.denied);
 assert.equal(r.cleared,r.paidInFull+r.financed);reconcile(g);
 const growth=g.banks[0].products.accounts;
 g=advance(g,{products:{cards:'partner',cardIntake:'pause'}});reconcile(g);
 assert.ok(g.banks[0].products.accounts<growth);
 r=g.banks[0].products.statement;
 assert.equal(r.financed,0);assert.ok(r.fees>0&&r.paid>0&&r.closing<r.opening);
 g=advance(g,{products:{cards:'off'}});reconcile(g);
 r=g.banks[0].products.statement;assert.equal(r.purchases,0);assert.ok(r.paid>0);
});
test('Pending balances post once, upgrades do not raise deposits, and held files expire',()=>{
 const p={products:{order:{method:'license',offer:'mobile'}}};
 const g=advance(fresh(),p),h=advance(fresh(),{products:{...p.products,transfers:true}});
 const b=g.banks[0],s=b.products;
 assert.ok(s.review.waiting>0&&s.review.immediate>0);
 assert.equal(s.review.approved,0);
 assert.ok(h.banks[0].products.review.shifted>0);
 assert.equal(b.deposits,h.banks[0].deposits);
 assert.equal(s.review.funded,h.banks[0].products.review.funded);
 reconcile(g);reconcile(h);
 const f=advance(g,{products:{onboarding:'priority'}});reconcile(f);
 assert.ok(f.banks[0].products.review.approved>0);
 let held=advance(g,{products:{onboarding:'hold'}});
 const x=held.banks[0].products.review;
 assert.equal(x.applied+x.approved+x.funded,0);
 held=advance(advance(held));reconcile(held);
 assert.ok(!held.banks[0].products.applications.length&&held.banks[0].products.review.expired>0);
});
test('Quarter intervals displace actual lending capacity, with recoveries and arrears aged',()=>{
 let g=advance(advance(advance(fresh()))),b=g.banks[0];
 const r=b.products.arrears;
 assert.ok(r.early&&r.late&&r.nonperforming&&r.cured);
 const v={products:{collections:true,collectionShare:50,recovery:'workout'}};
 assert.equal(Econ.loanSlots(b)-Econ.loanSlots(b,v),2);
 const normal=advance(g),c=advance(g,v);
 assert.ok(c.banks[0].products.arrears.cured>normal.banks[0].products.arrears.cured);
 assert.ok(c.banks[0].products.arrears.losses<normal.banks[0].products.arrears.losses);
 reconcile(c);
});
test('Maturing CDs keep their original terms. Replacing a license preserves customers.',()=>{
 let g=fresh();g.banks[0].strategy.research.digital={paid:65000,model:0,route:0};
 g=advance(g,{products:{order:{method:'license',offer:'cd'}}});
 const b=g.banks[0],rate=b.products.cds[0].rate;
 const p={products:{prices:{cd:35},order:{method:'build',offer:'cd'}}};
 assert.equal(BW.validate(g,'p0',p),'');
 const before=structuredClone(g),quote=P.reprice(g,b,p);
 assert.equal(quote.rows[5].due,sum(b.products.cds.map(x=>x.amount)));
 assert.deepEqual(g,before);
 g=advance(advance(advance(g,p)));
 assert.equal(g.banks[0].products.owned.cd,'build');
 assert.equal(g.banks[0].products.cds[0].rate,rate);
 assert.ok(g.banks[0].products.cds.some(x=>x.rate>rate));
 reconcile(g);
});
test('Account sweeps, portfolio transfers and a long saved campaign retain private balances',()=>{
 let g=fresh();
 for(let i=0;i<24;i++){
    g=advance(g,{products:{cards:i%5===2?'partner':'issued',collections:i%2===0,collectionShare:25},policy:{growth:65}});
    reconcile(g);
    if(i===6)assert.deepEqual(advance(g),advance(JSON.parse(JSON.stringify(g))));
 }
 const d=g.districts[0],a=g.banks[0];
 const moved=Math.min(13000,P.liquid(d,a));
 a.cash-=moved;a.deposits-=moved;d.deposits[a.id]-=moved;P.syncBalances(d,a);
 assert.equal(total(d,a),P.liquid(d,a));
 assert.ok(Econ.transfer(g,'b0','b1',{type:'bank'}));
 reconcile(advance(g));
});
test('A separate Treasury contract supersedes an enhanced operating account without a second fee',()=>{
 const g=fresh(),c=g.companies[3],b=g.banks[0];c.treasury='b1';
 b.products.clients[c.id]={plan:'treasury'};
 const row=P.serviceReport(g,b).info[c.id];
 assert.equal(row.plan,'deposit');assert.equal(row.revenue,0);
 assert.ok(P.validate(g,b,{products:{services:{c3:'treasury'}}}));
});
test('All new bank reports render in a private save without mutating it',()=>{
 const g=BW.view(advance(fresh(),{products:{collections:true}}),'p0'),b=g.banks[0];
 const prior=structuredClone(g);globalThis.UI={esc:String,money:String};
 const pages=['products','loans','cards'].map(k=>U.render(g,b,{},k)).join('');
 assert.doesNotMatch(pages,/undefined|NaN/);
 for(const label of ['Applications & upgrades','Six-month interest bill','Remaining principal by maturity','Card results','Dispute loss','Recovery approach'])assert.ok(pages.includes(label));
 assert.deepEqual(g,prior);
});

test('District offers target one market. A licensed CD keeps its term and pays residual fees after retirement.',()=>{
 let g=advance(fresh(),{products:{order:{method:'license',offer:'cd'},scope:'d0'}});
 const localOffers={d2:{offer:'cd',audience:'Connected',premium:50}};
 for(const bad of [{d2:{...localOffers.d2,offer:'mobile'}},{d2:{...localOffers.d2,premium:200}},{d2:undefined},{d99:localOffers.d2},[]]){
   assert.ok(BW.validate(g,'p0',{products:{localOffers:bad}}));
 }
 g=advance(g,{products:{offer:'everyday',localOffers,scope:'all'}});
 const b=g.banks[0],s=b.products;
 assert.ok(s.cds.some(t=>t.district==='d2'&&t.rate===3&&t.due===8));
 assert.ok(!s.cds.some(t=>t.district!=='d2'&&t.due===8));
 const retire={method:'retire',offer:'cd'};
 assert.ok(BW.validate(g,'p0',{products:{order:retire}}));
 const p={products:{order:retire,localOffers:{}}};
 const quote=P.effects(g,b,p),previous=structuredClone(s.cds);
 assert.ok(quote.royalty>0);assert.deepEqual(s.cds,previous);
 g=advance(g,p);reconcile(g);
 assert.ok(g.banks[0].products.cds.every(t=>t.royalty));
 while(g.month<=8)g=advance(g);
 assert.equal(g.banks[0].products.cds.length,0);
 assert.equal(P.effects(g,g.banks[0]).royalty,0);
});
