'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,Products,People,Works,Payments44:P,Commerce46:C,Affiliates46:A,Outlook}=globalThis;
const game=opts=>BW.create({divisions:true,boomtowns:true,mainStreet:true,groups:true,
 banks:2,maxBanks:2,mode:'pass',humans:2,contest:'sandbox',boardCalls:'off',...opts});
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const sum=(list,read)=>list.reduce((n,x)=>n+read(x),0);
const launch={works:[{type:'payments',district:'d0'}],payments:{packs:1}};
const brand={company:'c3',product:'cashback',tier:'shared'};
const both={mode:'both',margin:0};
function staffed(){
 const g=turn(turn(game(),launch)),b=g.banks[0];
 const site=Works.sites(b).find(s=>s.type==='payments');
 const posts=People.autoPosts(b,{},{site:site.id,merchants:8});
 return [g,{people:{posts},commerce:{priority:'shops',cities:{0:both}}}];
}
function reconcile(g){
 const all=g.banks.filter(b=>b.active);
 let cleared=0,matched=0,interchange=0,network=0;
 for(const b of all){
   assert.equal(b.equity,b.cash+b.loans+b.securities-b.deposits-b.debt);
   assert.equal(b.deposits,sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small.balances[b.id]||0))+
     sum(g.companies,c=>c.deposit===b.id?c.cash:0));
   const s=b.private.payments.last,r=b.products.statement,v=C.combine(s),q=s.shops,f=b.private.bidReport;
   assert.equal(v.net,s.net+f.fees-f.chargebacks-f.shopCosts);
   assert.equal(v.net,v.fees-v.chargebacks-v.equipment-s.purchases-s.centerCost-s.payroll);
   assert.equal(v.gross,v.network+v.fees);
   assert.equal(v.direct,v.net+s.purchases+s.payroll);
   assert.equal(q.net,q.extra+q.rent+q.gateway-q.risk-q.expenses);
   assert.equal(q.active,sum(Object.values(q.cities),x=>x.active));
   assert(q.active<=q.eligible&&q.eligible<=q.customers&&q.enhanced<=q.volume);
   assert(q.leased+s.used<=s.terminals&&s.enhanced+q.slots<=s.capacity);
   assert(s.screened+q.checks<=s.screening);
   if(b.private.payments.fraud==='secure')assert.equal(q.active,q.screened);
   assert.equal(v.network,s.issuerPaid+s.otherNetwork);
   assert.equal(v.volume,s.matched+s.outsideVolume);
   assert(s.ownVolume<=s.matched&&s.ownVolume<=s.localSpend);
   assert.equal(s.localSpend,r.localPurchases);
   assert.equal(r.localInterchange+r.outsideInterchange,r.interchange);
   assert.equal(r.fees,r.interchange+r.accountFees+r.referrals);
   assert.equal(r.affiliate.net,r.affiliate.sponsor-r.affiliate.bonus-r.affiliate.guarantee);
   assert.equal(r.affiliate.effect,r.affiliate.net+r.affiliate.fees-r.affiliate.rewards);
   assert.equal(r.net,r.interest+r.fees-r.loss-r.rewards-r.support+r.affiliate.net);
   assert.equal(r.cleared,r.purchases-r.reversed);
   assert.equal(r.closing,r.opening+r.financed-r.paid-r.refund-r.loss);
   assert(r.cleared>=r.localPurchases&&r.localPurchases>=r.affiliate.spend);
   assert(r.localInterchange>=0&&r.outsideInterchange>=0&&s.otherNetwork>=0);
   cleared+=r.localPurchases;matched+=s.matched;interchange+=r.localInterchange;network+=s.issuerPaid;
 }
 assert.equal(cleared,matched);assert.equal(interchange,network);
}
test('New instructions need a new Main Street campaign. Loading an earlier game preserves its rules',()=>{
 for(const opts of [{divisions:false},{mainStreet:false},{boomtowns:false}]){
   const g=game(opts);assert(!('divisions' in g.opts));
   assert(!g.banks[0].private.commerce);
   for(const x of [{commerce:{}},{affiliates:{}},{brandBids:[]},{advisory:{}}])
     assert.match(BW.validate(g,'p0',x),/4\.6/);
   assert(!turn(g).banks[0].private.affiliate);
 }
});
test('Bad merchant controls, foreign cities, duplicate brands and forged awards fail validation',()=>{
 const g=game();
 for(const p of [{commerce:{priority:'all'}},{commerce:{cities:{1:both}}},{commerce:{cities:{0:{...both,margin:-1}}}},
   {commerce:{cities:{0:{mode:'both',free:1,margin:0}}}},{commerce:{cities:[]}},{commerce:{guarantee:0}},
   {affiliates:{budget:30000}},{affiliates:{mode:'on'}},{affiliates:{limit:21.4}},{affiliates:{tier:'free'}},
   {brandBids:[brand,brand]},{brandBids:[{...brand,major:false}]},{brandBids:[{...brand,product:'premium'}]},
   {brandBids:[{...brand,company:'c80'}]},{brandBids:[{company:'c1',pass:true,start:1}]},
   {brandBids:[brand],products:{cards:'off'}},{brandBids:[brand],affiliates:{budget:100}}])
   assert(BW.validate(g,'p0',p),JSON.stringify(p));
});
test('A price floor, package, capacity, terminals and checks constrain pooled shops independently',()=>{
 const [g,p]=staffed(),b=g.banks[0],copy=structuredClone(g);
 const s=P.book(g,b,p).statement,q=s.shops;
 assert(q.active>0&&q.web>0&&q.leased>0);assert.equal(q.leased,4);
 assert.equal(q.rent,q.leased*C.terms.lease);assert.equal(q.gateway,q.web*C.terms.gateway);
 assert.equal(q.expenses,q.leased*C.terms.upkeep+q.web*C.terms.hosting);
 for(const x of [{...both,margin:250},{mode:'basic',margin:0}]){
    const z=P.book(g,b,{...p,commerce:{cities:{0:x}}}).statement.shops;
    assert.equal(z.active,0);assert.equal(z.net,0);assert.equal(z.volume,q.volume);
 }
 const online=P.book(g,b,{...p,payments:{channel:'online'}}).statement;
 assert.equal(online.shops.leased+online.used,0);assert.equal(online.shops.rent,0);
 const store=P.book(g,b,{...p,payments:{channel:'store'}}).statement;
 assert.equal(store.shops.active,4);assert.equal(store.shops.web,0);
 assert.deepEqual(copy,g);
 const n=turn(g,p);reconcile(n);
 assert(n.banks[0].private.payments.last.shops.active>0);
 assert.deepEqual(C.config(n.banks[0],{},0),both);
});
test('City instructions survive saves. Hardware is reused, basic processing never pays a lease',()=>{
 let [g,p]=staffed();
 g=turn(g,p);
 const a=g.banks[0].private.payments.last;
 assert.equal(a.purchases,0);assert(a.shops.rent>0);
 const q={commerce:{priority:'companies',cities:{0:{mode:'basic',margin:10}}},payments:{channel:'basic'}};
 const n=turn(JSON.parse(JSON.stringify(g)),q),s=n.banks[0].private.payments.last;
 assert.equal(s.terminals,4);assert.equal(s.equipment,0);assert.equal(s.shops.expenses+s.shops.rent,0);
 assert(s.shops.customers>0);reconcile(n);
});
test('Same-book investment quotes respect staged equipment and never spend or post bankers',()=>{
 const g=game(),b=g.banks[0],copy=structuredClone(g),p=structuredClone(launch);
 const preview=C.investment(g,b,{}),staged=C.investment(g,b,p);
 assert.equal(preview.cost,64000);assert.equal(staged.cost,64000);assert.equal(staged.pack,0);
 assert.equal(preview.direct,preview.extra-preview.rent-preview.expense);
 assert.equal(preview.net,preview.direct-preview.t.payroll);
 assert(preview.volume>0);
 const variable=preview.extra-preview.t.chargebacks+preview.s.chargebacks;
 assert.equal(preview.breakEven,Math.ceil((preview.rent+preview.t.equipment)*preview.volume/variable));
 assert.equal(preview.breakEven<=preview.volume,preview.direct>=0);
 assert.equal(C.investment(g,b,{payments:{channel:'basic'}}).breakEven,null);
 assert.equal(preview.direct,staged.direct);assert(preview.staff>0);
 assert.equal(C.investment(g,b,{payments:{channel:'online'}}).cost,60000);
 assert.deepEqual(p,launch);assert.deepEqual(g,copy);
});
test('Exclusive offers are deterministic, last six closes, and competing rights cannot overlap',()=>{
 let g=game(),a={brandBids:[brand]},z={brandBids:[{...brand,tier:'flagship'}]};
 const n=turn(g,a,z);assert.deepEqual(n,BW.settle(g,{p1:z,p0:a}));
 const c=n.companies[3],winner=c.brand.bank,bank=+winner.slice(1);
 assert.equal(c.brand.start,2);assert.equal(c.brand.end,7);
 assert.equal(sum(n.banks,b=>b.private.brandReport.won),1);
 assert.equal(sum(n.banks,b=>b.private.brandReport.lost),1);
 assert.equal(n.banks[bank].products.statement.affiliate.guarantee,0);
 assert.match(BW.validate(n,'p0',a),/not taking bids/);
 g=n;
 for(let i=2;i<=7;i++){
   if(i===7)assert.equal(BW.validate(g,'p0',a),'');
   g=turn(g);reconcile(g);
   const r=g.banks[bank].products.statement;
   assert.equal(r.affiliate.guarantee,A.tiers[c.brand.tier].guarantee);
   if(i===2){assert(r.affiliate.spend>0);assert(r.affiliate.fees>0);assert(r.affiliate.sponsor>0)}
 }
 assert.equal(g.companies[3].brand,undefined);
 g=turn(g);assert.equal(g.banks[bank].products.statement.affiliate.guarantee,0);
});
test('Routine partnerships respect both limits, a passed offer and the manager pause',()=>{
 const g=game(),b=g.banks[0],p={affiliates:{mode:'auto',tier:'local',limit:80,budget:160}};
 const proposal=A.proposals(g,b,p);
 assert.equal(proposal.planned,160);assert.equal(proposal.free,0);
 assert(proposal.entries.every(v=>!v.major||!v.auto));
 const c=proposal.entries.find(v=>v.auto);
 const skip=A.proposals(g,b,{...p,brandBids:[{company:c.company,pass:true}]});
 assert(!skip.entries.find(v=>v.company===c.company).bid);
 assert(!A.proposals(g,b,{...p,hold:true}).entries.some(v=>v.auto));
 assert(!A.proposals(g,b,{affiliates:{...p.affiliates,limit:70}}).entries.some(v=>v.auto));
 const n=turn(g,p);assert.equal(n.banks[0].private.brandReport.auto,2);
 assert.match(BW.validate(n,'p0',{affiliates:{budget:1}}),/guarantees exceed/);
 assert.equal(BW.view(n,'p1').banks[0].private,undefined);
 assert.equal(BW.view(n,'p1').companies.find(x=>x.id===c.company).brand.bank,'b0');
});
test('Purchase clearing splits merchant network costs between issuers only once, including partner and declined transactions',()=>{
 let g=game({cities:2,scenario:'network'}),life=g.banks.map(b=>b.products.cardLifetime||0);
 const products={cardOffers:['cashback','lowRate','premium']};
 for(let i=1;i<=6;i++){
   g=turn(g,i===1?{products,brandBids:[brand]}:i===3?{products:{cardCap:0}}:{},
     i===1?{products:{...products,cards:'partner'}}:{});
   reconcile(g);
   const [r,t]=g.banks.map(b=>b.products.statement);
   assert(t.referrals>0&&t.interchange===0);assert(r.interchange>0&&r.referrals===0);
   if(i===3)assert(r.declined>0&&!r.financed);
   for(const [j,b] of g.banks.entries()){
     life[j]+=b.products.statement.net;assert.equal(b.products.cardLifetime,life[j]);
   }
 }
});
test('Plans, projections and a brand quote leave campaign state and the host plan untouched',()=>{
 const g=game({cities:2,scenario:'network'}),b=g.banks[0];
 const p={...launch,commerce:{cities:{1:both}},affiliates:{mode:'auto'},brandBids:[brand]};
 const before=structuredClone(g),plan=structuredClone(p);
 const r=Products.effects(g,b,p).cardStatement;
 const check=A.quote(g,b,g.companies[3],brand.product,brand.tier,r);
 assert.equal(check.effect,check.fees-check.rewards+check.sponsor-check.bonus-check.guarantee);
 assert.deepEqual(Outlook.project(g,b,p),Outlook.project(g,b,p));
 assert.deepEqual(g,before);assert.deepEqual(p,plan);
});
test('A second center, a refit and a terminal pack compare only their own incremental returns',()=>{
 const [g,p]=staffed(),b=g.banks[0],before=structuredClone(g);
 const book=P.book(g,b,p),site=book.sites[0],none=P.book(g,b,{});
 const empty=C.investment(g,b,{},none),occupied=C.investment(g,b,{people:p.people});
 assert(!empty.first&&empty.existing>0);
 assert.equal(empty.extra,occupied.extra);
 assert.equal(empty.direct,occupied.direct);
 assert.equal(empty.t.centerCost,2*empty.s.centerCost);
 const e=C.expansionReturn(g,b,p,site.id);
 assert.equal(e.cost,33000);assert.equal(e.rent,450);
 assert.equal(e.direct,e.extra-e.rent-e.expense);
 assert.equal(e.net,e.direct+e.s.payroll-e.t.payroll);
 const pack=C.packReturn(g,b,p,book);
 assert.equal(pack.cost,4000);assert.equal(pack.t.terminals,pack.s.terminals+4);
 assert.equal(pack.direct,pack.t.net+pack.t.purchases-pack.s.net-pack.s.purchases+
   pack.t.shops.net-pack.s.shops.net);
 const more={...p,payments:{packs:1}},staged=C.packReturn(g,b,more,P.book(g,b,more));
 assert.equal(staged.months,pack.months);assert.equal(staged.direct,pack.direct);
 assert.equal(staged.months,pack.direct>0?Math.ceil(pack.cost/pack.direct):null);
 assert.deepEqual(g,before);
});
test('Private outlook records one purchase per book and reports parent results separately after close',()=>{
 const g=game(),b=g.banks[0],p={...launch,industry:[{type:'agency'},{type:'brokerage'}],
    products:{wealth:'managed'},advisory:{team:1},brandBids:[brand]};
 const forecast=Outlook.project(g,b,p),base=Outlook.project(g,b,{...p,payments:{}});
 for(const path of ['expected','downside']){
   const entries=forecast[path];
   assert.equal(entries.length,3);
   for(const row of entries)for(const key of ['payments','advice','cards'])assert(Number.isInteger(row.businesses[key]));
   assert.equal(base[path][0].businesses.payments-entries[0].businesses.payments,4000);
   assert.equal(base[path][1].businesses.payments,entries[1].businesses.payments);
 }
 const n=turn(g,p),bank=n.banks[0],h=bank.private.group;
 const result=bank.private.outlooks.at(-1),r=bank.products.statement;
 assert.deepEqual(result.businesses,forecast.expected[0].businesses);
 assert.deepEqual(result.closed,{payments:C.combine(bank.private.payments.last).net,
    cards:r.net,advice:bank.private.adviceReport.net,interchange:r.interchange,referrals:0,brands:1,
    parent:h.cash,insurance:h.agency.earned-h.agency.expense,firm:h.brokerage.earned-h.brokerage.expense});
 assert.equal(BW.view(n,'p1').banks[0].private,undefined);
 assert.equal(BW.view(n,'p0').banks[1].private,undefined);
 reconcile(n);
});
test('With a tight sponsor cash balance, checkout settlement takes precedence over the affiliate subsidy',()=>{
 const g=turn(game(),{brandBids:[brand]}),c=g.companies[3],b=g.banks[0];
 const buyer=g.banks[1];c.merchant=buyer.id;c.misses.merchant=0;
 const r=b.products.statement;
 c.cash=c.employees*4300+100;
 const books=g.banks.map(bank=>({bank,...P.book(g,bank,{})}));
 const bill=books[1].rows.find(x=>x.id===c.id),original=c.cash;
 assert(bill.network+bill.paid>=100);
 A.clear(g,books);
 assert.equal(r.affiliate.sponsor,0);
 assert(r.affiliate.bonus>0);
 assert.equal(c.cash,original+r.affiliate.guarantee);
 assert(r.localInterchange<=r.interchange);
});
test('The affiliate manager seeks a positive incremental return after player offers, traffic caps and funding limits',()=>{
 const g=game(),b=g.banks[0];
 const control={affiliates:{mode:'auto',tier:'local',budget:5000,limit:700}};
 const manager=p=>A.proposals(g,b,p).entries.filter(v=>v.auto);
 const partners={...control,products:{cards:'partner'}};
 assert.equal(manager(partners).length,0);
 assert(A.proposals(g,b,partners).entries.some(x=>x.reason==='No expected gain'));
 const solo=manager(control);
 assert.equal(solo.length,5);
 assert(solo.every(v=>v.effect>0&&!v.major));
 const earlier=manager({...control,brandBids:[{...brand,tier:'flagship'}]});
 assert(earlier.length<solo.length);
 const multiple={...control,products:{cardOffers:['lowRate','cashback','premium']}};
 const visible=BW.view(g,'p0'),preview=A.proposals(visible,visible.banks[0],multiple);
 const approved=preview.entries.filter(x=>x.auto);
 assert(approved.some(v=>v.bid.product!=='cashback'));
 const n=turn(g,multiple),report=n.banks[0].private.brandReport;
 const names=xs=>xs.map(x=>x.company||x.id).sort();
 assert.deepEqual(names(report.rows),names(approved));
 assert.equal(report.auto,approved.length);
 assert.equal(report.won,approved.length);
 assert.equal(preview.planned,A.minimum(A.live(n,n.banks[0])));
});
