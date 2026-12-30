'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Econ,People,Works,Nation:N,Commerce46:C,Managers,Products,Payments44:P,Outlook}=globalThis;
const game=(o={})=>BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,
  banks:2,maxBanks:2,humans:2,mode:'pass',boardCalls:'off',contest:'sandbox',...o});
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const sum=(list,f)=>list.reduce((n,x)=>n+f(x),0);
const national={nation:{reach:'nation'}};
const order=(type,site=0)=>({network:[{type,site}]});
const card={side:'card',brand:0,tier:'priority'};
const merchant={side:'merchant',brand:0,tier:'priority'};
const sale=g=>N.cities.filter(c=>N.home(g,c.id)<0).flatMap(c=>N.parts.map((_,i)=>N.siteId(c.id,i)))
 .find(k=>N.market(g,k).available);
function balance(g){
 for(const b of g.banks.filter(x=>x.active)){
   assert.equal(b.cash+b.securities+b.loans,b.deposits+b.debt+b.equity);
   assert.equal(b.deposits,N.balance(b)+sum(g.companies,c=>c.deposit===b.id?c.cash:0)+
     sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0)));
   assert.equal(b.loans,N.remoteDebt(b)+sum(g.loans,l=>l.bank===b.id?l.principal:0)+sum(g.districts,d=>d.loans[b.id]||0));
   assert.equal(b.household.cards,N.remoteDebt(b)+sum(g.districts,d=>b.private.book[d.id]?.cards?.principal||0));
   assert.deepEqual([...b.footprint].sort((a,z)=>a-z),Object.keys(b.private.nation.offices).map(Number));
   assert(N.away(b.products)<=b.products.accounts);
   const s=b.private.payments.last,r=b.products.statement;
   if(!r)continue;
   assert.equal(r.closing,r.opening+r.financed-r.paid-r.loss-r.refund);
   assert.equal(r.fees,r.accountFees+r.interchange+r.referrals);
   assert.equal(r.interchange,r.localInterchange+r.outsideInterchange);
   assert.equal(r.net,r.fees+r.interest-r.loss-r.costs+r.affiliate.net);
   assert.equal(r.national.accounts,N.away(b.products));
   assert.equal(r.national.debt,N.remoteDebt(b));
   assert.equal(r.closing,b.household.cards);
   assert(s.enhanced+s.shops.slots+s.national.used<=s.capacity);
   assert(s.screened+s.shops.checks+s.national.screened<=s.screening);
   const v=C.combine(s);
   assert.equal(v.gross,v.network+v.fees);
   assert.equal(v.network,s.issuerPaid+s.otherNetwork);
   assert.equal(v.volume,s.matched+s.outsideVolume);
   assert.equal(v.net,v.fees-v.guarantees-v.equipment-v.chargebacks-s.payroll-s.centerCost-s.purchases);
   assert.equal(v.net,s.net+b.private.bidReport.fees-b.private.bidReport.chargebacks-b.private.bidReport.shopCosts+s.national.net);
 }
}
test('Fifty U.S. states map to 250 searchable markets, six districts each and eight economic regions',()=>{
 const g=game({cities:4,hometown:249});
 const unique=(a,k)=>new Set(a.map(x=>x[k])).size;
 assert.equal(N.states.length,50);
 assert.equal(unique(N.states,'name'),50);assert.equal(unique(N.states,'code'),50);
 assert.equal(N.cities.length,250);assert.equal(unique(N.cities,'name'),250);
 assert.equal(N.regions.length,8);assert.equal(unique(N.regions.flatMap(r=>r.states),'id'),50);
 for(const s of N.states){
   assert.equal(s.cities.length,5);assert.match(s.shape,/^M.+Z$/);
   assert(s.cities.some(c=>c.name===s.capital));
   for(const c of s.cities){
     assert.equal(c.state,s.id);
     assert.equal(N.cities[c.id],c);
     for(let j=0;j<6;j++){
       const site=N.siteId(c.id,j),q=N.market(g,site);
       assert.equal(q.city,c);assert.equal(q.state,s);assert.equal(q.part,N.districtNames(c)[j]);
       assert(q.population>0&&q.capacity<=q.population&&q.value>0);
       assert.equal(N.loc(site),c.name+' · '+N.districtNames(c)[j]);
     }
   }
 }
 assert.equal(g.districts.length,24);
 assert.equal(N.towns(g)[0],N.cities[249].name);
 assert.equal(new Set(N.towns(g)).size,4);
 assert.deepEqual(N.districtNames(N.cities[249]),g.districts.slice(0,6).map(d=>d.name));
 assert.deepEqual(N.towns(game({cities:4})),['San Francisco','Los Angeles','San Diego','Sacramento']);
 assert.equal(N.states.find(s=>s.code==='HI').capital,'Honolulu');
 assert.equal(N.states.find(s=>s.code==='AK').capital,'Juneau');
 assert.equal(N.cities.filter(c=>c.small).length,50);
 assert.deepEqual(N.states.map(s=>s.code).sort(),'AK AL AR AZ CA CO CT DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(' '));
 assert.notDeepEqual(g.districts.map(q=>q.population),game({cities:4,hometown:35}).districts.map(q=>q.population));
 assert.deepEqual(N.economy(g,1),N.economy(BW.view(g,'p1'),1));
 assert.notEqual(N.economy(g,1).demand,N.economy({...g,month:g.month+12},1).demand);
 balance(g);
});
test('National starts are explicit. Established adds three funded branches without granting equity or victory points for their districts',()=>{
 const standard=game(),g=game({established:true}),b=g.banks[0],prior=standard.banks[0];
 assert.equal(b.footprint.length,3);assert.equal(prior.footprint.length,0);
 assert.equal(b.deposits-prior.deposits,N.balance(b));
 assert.equal(b.cash-prior.cash,N.balance(b));assert.equal(b.equity,prior.equity);
 assert.equal(g.ranks.find(r=>r.id===b.id).vals.territory,standard.ranks.find(r=>r.id===b.id).vals.territory);
 assert.equal(new Set(b.footprint.map(x=>N.stateFor(x))).size,3);
 assert(b.footprint.every(x=>N.home(g,N.cityFor(x).id)<0));
 balance(g);
 for(const rule of ['nation','divisions','mainStreet','boomtowns']){
   const old=game({[rule]:false,established:true,hometown:23});
   assert(!('nation' in old.opts)&&!('national' in old)&&!('nation' in old.banks[0].private));
   assert.equal(N.towns(old),BW.cities);
   for(const plan of [national,order('open'),{rights:[]},{regions:{}}])assert(BW.validate(old,'p0',plan));
 }
});
test('Only authorized sites and known order fields are accepted on host and seat',()=>{
 const g=game(),b=g.banks[0],desk=BW.view(g,'p0');
 const local=N.siteId(g.opts.hometown,0),other=0;
 for(const p of [order('open',local),order('expand'),order('exit'),order('retire'),order('open',1500),
    order('open',-1),order('hq',8),order('hq',.5),order('upgrade'),{network:[null]},{network:7},
    {network:[{site:0,type:'open',deposits:1000}]},{network:[...order('open').network,...order('open').network]},
    {nation:{reach:'planet'}},{nation:{advert:'country'}},{nation:{region:8}},{nation:{region:null}},
    {nation:{offices:{}}},{nation:{hq:{}}},{nation:{reach:['home']}},{nation:{marketing:-1}},
    {regions:{8:{}}},{regions:{0:{budget:500001}}},{regions:{1:{minimum:-1}}},{regions:{3:{mode:'win'}}},
    {rights:[card]},{rights:[merchant]},{...national,rights:[card,card]},{...national,rights:[{...card,brand:8}]},
    {...national,rights:[{...card,won:true}]},{...national,rights:[{...card,tier:'cheap'}]}]){
   for(const copy of [g,desk])assert(BW.validate(copy,'p0',p),JSON.stringify(p));
 }
 assert.equal(BW.validate(desk,'p0',order('open',other)),'');
 b.controls.restrictions=1;
 assert.match(BW.validate(g,'p0',order('open',other)),/capital/);
 assert.match(BW.validate(g,'p0',order('hq',0)),/capital/);
});
test('A remote office opens, expands and releases deposits at closure. No money or local district control is created',()=>{
 const g=game(),b=g.banks[0],d=18,plan=order('open',d),q=N.siteQuote(g,b,plan,d);
 const control=turn(g),opened=turn(g,plan),z=opened.banks[0];
 balance(opened);
 assert.deepEqual(opened.districts,control.districts);
 assert.equal(z.private.nation.last.setup,q.upfront);
 assert.equal(z.income.projects-control.banks[0].income.projects,q.upfront);
 // Opening estimates use today's reputation. New competition can change
 // it during settlement. Verify both the displayed quote and the actual.
 const projection=N.schedule(g,b,plan),actual=z.private.nation.last;
 assert.equal(projection.balances,q.deposits);assert.equal(projection.accounts,q.next);
 assert.equal(projection.net,q.net);assert.equal(q.funding,0);
 assert.equal(N.balance(z),actual.balances);assert.equal(N.count(z),actual.accounts);
 assert.equal(z.profit-control.banks[0].profit,actual.net-q.upfront);
 assert.equal(z.cash-control.banks[0].cash,actual.balances+actual.net-q.upfront);
 assert(BW.validate(opened,'p0',plan));
 const expanded=turn(opened,order('expand',d));
 assert.equal(expanded.banks[0].private.nation.offices[d].level,2);
 assert(BW.validate(expanded,'p0',order('expand',d)));
 assert.equal(expanded.banks[0].private.nation.last.funding,Math.round(actual.balances*b.policy.depositRate/1200));
 balance(expanded);
 const ended=turn(expanded,order('exit',d));
 const result=ended.banks[0];
 assert.equal(N.balance(result),0);assert.equal(result.private.nation.last.change,-N.balance(expanded.banks[0]));
 assert.equal(result.private.nation.last.operations,0);
 assert.equal(result.private.nation.last.funding,Math.round(N.balance(expanded.banks[0])*b.policy.depositRate/1200));
 balance(ended);
});
test('Contested interstate sales charge the winner once, release the losing bid and keep bids private',()=>{
 const g=game(),k=sale(g),p=order('acquire',k),control=turn(g,p);
 const close=turn(g,p,p),retry=BW.settle(g,{p1:p,p0:p});
 assert.deepEqual(close,retry);
 assert.equal(close.national.sales[k],1);
 const [a,b]=close.banks;
 assert.deepEqual(a.footprint,[k]);assert.deepEqual(b.footprint,[]);
 assert.equal(a.income.projects,N.price(p.network[0]));
 assert.equal(b.income.projects,control.banks[1].income.projects);assert.equal(b.profit,control.banks[1].profit);
 const copy=BW.view(close,'p1');
 assert(!copy.banks[0].private&&!copy.banks[0].products);
 assert.deepEqual(copy.banks[0].footprint,[k]);
 assert.match(BW.validate(close,'p1',p),/sale/);
 assert.equal(BW.validate(close,'p1',order('open',k)),'');
 const newRegion=N.stateFor(k).region;
 const rival=turn(g,p,{network:[...p.network,{site:newRegion,type:'hq'}]});
 assert.deepEqual(rival.banks[1].footprint,[k]);
 balance(close);balance(rival);
});
test('Manager authority needs a funded HQ, obeys regional limits, respects hold and protects cash',()=>{
 const g=game(),b=g.banks[0];
 const policy={mode:'either',budget:85000,minimum:2000},rules={regions:{0:policy}};
 const both={...rules,...order('hq',0)},draft=structuredClone(both);
 const pick=p=>Managers.propose(g,b,p).results.find(v=>v.key==='region0');
 assert(!pick(rules));assert(!pick({...both,hold:true}));
 assert(!pick({...both,regions:{0:{...policy,budget:500}}}));
 assert(!pick({...both,regions:{0:{...policy,minimum:50000}}}));
 const report=Managers.propose(g,b,both);
 assert(pick(both).applied);assert.equal(report.plan.network.length,2);
 assert.deepEqual(both,draft);
 const chosen=report.plan.network[1];
 assert.equal(chosen.type,'open');assert.equal(N.stateFor(chosen.site).region,0);
 assert(N.price(chosen)<=policy.budget);assert(N.siteQuote(g,b,{},chosen.site).stable>=policy.minimum);
 const decisions=[];
 assert.deepEqual(N.delegate(g,b,both,decisions,100000000),both);assert(decisions[0].blocked);
 const first=turn(g,both),a=first.banks[0];
 assert.deepEqual(a.footprint,[chosen.site]);assert.equal(a.private.nation.last.hq,3400);
 const next=turn(first,{hold:true});
 assert.deepEqual(next.banks[0].footprint,a.footprint);
 const third=turn(next);assert.equal(third.banks[0].footprint.length,2);
 const end=turn(third,order('retire',0));
 assert.equal(end.banks[0].footprint.length,2);assert.equal(end.banks[0].private.nation.last.hq,0);
 balance(first);balance(next);balance(third);balance(end);
});
test('Reach is independent of offices. Acquisitions are regional, respect applicants and start spending next month',()=>{
 const g=game(),a=g.banks[0],s=a.products;
 const outside=Products.clientFlow(g,a,s,national).flow;
 assert.equal(Object.keys(outside.next).length,50);
 const one=Products.clientFlow(g,a,s,{nation:{reach:'region',region:2}}).flow;
 assert.equal(Object.keys(one.next).length,N.regions[2].states.length);
 assert(Object.keys(one.next).every(i=>N.states[i].region===2));
 assert.equal(Products.clientFlow(g,a,s,{}).flow.total,0);
 assert.equal(Products.clientFlow(g,a,{...s,cardIntake:'pause'},national).flow.total,0);
 assert.equal(Products.clientFlow(g,a,{...s,cards:'off'},national).flow.total,0);
 assert(Products.clientFlow(g,a,s,{nation:{reach:'nation',advert:'nation'}}).flow.total>outside.total);
 const control=turn(g),first=turn(g,national),b=first.banks[0],r=b.products.statement;
 assert.equal(b.footprint.length,0);
 assert.equal(Object.keys(b.products.away).length,50);assert(N.away(b.products)>0);
 assert.equal(r.national.cleared,0);assert.equal(r.national.interchange,0);
 assert.equal(r.cleared,control.banks[0].products.statement.cleared);
 assert.equal(r.net-control.banks[0].products.statement.net,-2600);
 assert.equal(b.profit-control.banks[0].profit,-2600);
 const next=turn(first),k=next.banks[0],statement=k.products.statement;
 assert.equal(statement.national.opening,N.away(b.products));
 assert(statement.national.cleared>0&&statement.national.interchange>0&&N.remoteDebt(k)>0);
 assert.equal(statement.national.financed,N.remoteDebt(k));
 assert(statement.national.interchange<=statement.outsideInterchange+1);
 assert(statement.localPurchases<=statement.cleared-statement.national.cleared+2);
 const stop=turn(next,{nation:{reach:'home'}});
 assert(N.away(stop.banks[0].products)<N.away(k.products));
 assert.equal(stop.banks[0].products.statement.national.distribution,0);
 for(const t of [first,next,stop])balance(t);
});
test('One credit ceiling covers every state. Partner and stopped cards keep servicing outstanding principal',()=>{
 let g=turn(game(),national);
 for(let j=0;j<7;j++){
   g=turn(g);
   const b=g.banks[0],s=b.products;
   assert(s.statement.closing<=s.cardCap);
   assert.equal(s.statement.national.debt,N.remoteDebt(b));
   balance(g);
 }
 const prior=g.banks[0],capped=turn(g,{products:{cardCap:0}}),z=capped.banks[0],r=z.products.statement;
 assert.equal(r.financed,0);assert.equal(r.national.financed,0);assert(r.declined>0);
 assert(N.remoteDebt(z)>0&&N.remoteDebt(z)<N.remoteDebt(prior));
 const partner=turn(capped,{products:{cards:'partner'}}),s=partner.banks[0].products.statement;
 assert(s.national.referrals>0);assert.equal(s.national.interchange,0);
 assert.equal(s.financed,0);assert(s.partnerFunded>0);
 const off=turn(partner,{products:{cards:'off'}}),q=off.banks[0].products.statement;
 assert.equal(q.national.distribution,0);assert.equal(q.cleared,0);
 assert(q.opening>q.closing&&q.closing>0);
 for(const t of [capped,partner,off])balance(t);
});
test('National card partnership is exclusive, charges only the winner for six statements and has no fake month-one volume',()=>{
 const g=game(),plan={...national,rights:[card]};
 let first=turn(g,plan,{...national,rights:[{...card,tier:'standard'}]});
 assert.equal(first.national.rights.length,1);
 const won=first.national.rights[0];
 assert.equal(won.start,2);assert.equal(won.end,7);assert.equal(won.bank,'b0');
 assert.equal(first.banks[0].products.statement.national.deals,0);
 assert(BW.validate(first,'p1',plan));
 const normal=turn(g,national,national),counter=turn(normal);
 let next=turn(first);
 assert(N.away(next.banks[0].products)>N.away(counter.banks[0].products));
 for(let i=2;i<=7;i++){
   const b=next.banks[0],other=next.banks[1];
   assert.equal(b.products.statement.national.deals,1300);
   assert.equal(other.products.statement.national.deals,0);
   if(i===6)assert.equal(BW.validate(next,'p0',plan),'');
   balance(next);
   next=turn(next);
 }
 assert.equal(next.national.rights.length,0);assert.equal(next.banks[0].products.statement.national.deals,0);
});
test('National checkout is priced after local commitments. Each dollar clears once through bank, division and public reports',()=>{
 const open={works:[{type:'payments',district:'d0'}]};
 const g=turn(turn(game(),open)),b=g.banks[0];
 const site=Works.sites(b).find(s=>s.type==='payments');
 const posts=People.autoPosts(b,{},{site:site.id,merchants:8});
 const bid={...merchant,brand:2};
 const p={people:{posts},commerce:{cities:{0:{mode:'basic',margin:0}}},payments:{channel:'online'}};
 assert(BW.validate(g,'p0',{rights:[bid]}));
 const booked=turn(g,{...p,rights:[bid]}),k=booked.banks[0];
 assert.equal(k.private.payments.last.national.net,0);
 assert.equal(N.contracts(booked,k,'merchant').length,1);
 const quote=P.book(booked,k).statement;
 assert.equal(quote.national.used,1);assert.equal(quote.national.screened,1);
 const control=turn(turn(g,p)),next=turn(booked),a=next.banks[0];
 const s=a.private.payments.last,v=C.combine(s),n=s.national;
 assert.equal(n.net,n.gross-n.network-n.losses-n.rent);
 assert(n.net>0&&n.rent===1200);assert.equal(n.volume,quote.national.volume);
 assert.equal(a.profit-control.banks[0].profit,n.net);
 assert.equal(a.private.outlooks.at(-1).closed.payments,v.net);
 assert.equal(a.private.outlooks.at(-1).businesses.payments,C.combine(quote).net);
 assert.deepEqual(n,a.private.nation.last.merchants);
 const idle=turn(booked,{payments:{channel:'store'}}),closed=idle.banks[0].private.payments.last.national;
 assert.equal(closed.net,-1200);assert.equal(closed.volume,0);
 const empty={capacity:1,screening:0,enhanced:0,screened:0};
 assert.equal(N.checkout(booked,k,{},empty).used,0);
 const growth=N.checkout(booked,k,{payments:{fraud:'growth'}},empty);
 assert.equal(growth.used,1);assert(growth.losses>n.losses);
 assert.equal(N.checkout(booked,k,{}, {...empty,enhanced:1,screening:2}).used,0);
 for(const t of [booked,next,idle])balance(t);
});
function paymentsDesk(){
 const g=turn(turn(game(),{works:[{type:'payments',district:'d0'}]})),b=g.banks[0];
 const site=Works.sites(b).find(s=>s.type==='payments');
 const posts=People.autoPosts(b,{},{site:site.id,merchants:4});
 return {g,b,p:{people:{posts},payments:{channel:'online',fraud:'secure'},commerce:{priority:'brands'}}};
}
test('Brands first quotes lost local upgrades, never charges pending bids and accounts for each slot once',()=>{
 const {g,b,p}=paymentsDesk(),bid={...merchant,brand:2};
 const base={...p,commerce:{priority:'balanced'}};
 const before=JSON.stringify(g);
 const idle=N.checkoutQuote(g,b,base,2,'priority');
 assert(!idle.covered);assert.equal(idle.net,-1200);assert.equal(idle.other,0);
 const low=N.checkoutQuote(g,b,p,2),high=N.checkoutQuote(g,b,p,2,'priority');
 assert(low.covered&&low.screened&&low.net>0);
 assert.equal(high.net,low.net-550);
 assert.equal(high.net,high.gross-high.network-high.losses-1200);
 assert(high.other<0&&high.change>0);assert.equal(high.net+high.other,high.change);
 const draft={...p,rights:[bid]};
 assert.deepEqual(P.book(g,b,draft),P.book(g,b,base));
 assert.equal(JSON.stringify(g),before);
 const signed=turn(g,draft),k=signed.banks[0];
 const opened=P.book(signed,k).statement;
 assert.equal(opened.national.used,1);
 assert.equal(opened.national.net,high.net);
 assert.equal(k.private.payments.last.national.rent,0);
 assert.equal(k.private.commerce.priority,'brands');
 const closed=turn(signed),settled=closed.banks[0].private.payments.last;
 assert.equal(settled.national.used,1);assert.equal(settled.national.screened,1);
 assert.equal(settled.national.net,high.net);
 assert(settled.enhanced+settled.shops.slots<settled.capacity);
 for(const t of [signed,closed])balance(t);
 const offline={payments:{channel:'store',packs:1}};
 const slots=plan=>P.book(signed,k,plan).statement;
 const a=slots(offline),c=slots({...offline,commerce:{priority:'balanced'}});
 assert.deepEqual(a,c);assert.equal(a.national.net,-1200);
 const previous=game({nation:false});
 assert.match(BW.validate(previous,'p0',{commerce:{priority:'brands'}}),/priority/);
});
test('Checkout projections respect earlier contracts, pending offers, expiration and secure screening',()=>{
 const {g,b,p}=paymentsDesk(),other={...merchant,brand:0},bid={...merchant,brand:4};
 const both={...p,rights:[bid,other,...[1,2,3].map(brand=>({...merchant,brand}))]};
 const before=JSON.stringify(both);
 const empty=N.checkoutQuote(g,b,both,4,'priority');
 assert(!empty.covered);assert.equal(empty.net,-1200);
 assert(N.checkoutQuote(g,b,both,0,'priority').covered);
 assert.equal(JSON.stringify(both),before);
 const service=p.people.posts.filter(o=>b.people.roster.find(x=>x.id===o.id).team==='service');
 const limited={...p,people:{posts:service}};
 assert(!N.checkoutQuote(g,b,limited,4,'priority').covered);
 const growth=N.checkoutQuote(g,b,{...limited,payments:{channel:'online',fraud:'growth'}},4,'priority');
 assert(growth.covered&&!growth.screened);
 const existing=[0,1,2,3].map(brand=>({...other,brand,bank:b.id,start:g.month,end:g.month+2}));
 g.national.rights=existing;
 assert(!N.checkoutQuote(g,b,p,4).covered);
 existing[0].end=g.month;
 assert(N.checkoutQuote(g,b,p,4).covered);
 const privateView=BW.view(g,'p0');
 assert.deepEqual(N.checkoutQuote(g,b,p,4),N.checkoutQuote(privateView,privateView.banks[0],p,4));
});
test('Projection is private, repeatable and accounts for national fixed costs, ad reach and three months of card servicing',()=>{
 const g=turn(game(),national),p={...order('open',4),nation:{advert:'nation'}};
 const v=BW.view(g,'p0'),b=v.banks[0],before=JSON.stringify(v);
 const planned=Outlook.project(v,b,p,3);
 assert.equal(planned.expected.length,3);
 assert.deepEqual(planned,Outlook.project(v,b,p,3));
 assert.equal(JSON.stringify(v),before);
 for(const path of [planned.expected,planned.downside]){
   assert.equal(path[0].cost,N.cost(b,p));
   assert.equal(path[1].cost,0);
   for(const row of path){
     assert(Number.isInteger(row.businesses.network));
     assert.equal(row.loans+row.cash+row.securities,row.deposits+row.equity+row.debt);
   }
 }
 const h=turn(g,p),record=h.banks[0].private.outlooks.at(-1);
 assert.equal(record.businesses.network,planned.expected[0].businesses.network);
 assert.equal(record.closed.network,h.banks[0].private.nation.last.net);
 assert.equal(h.banks[0].private.nation.last.ads,9600);
 assert(!BW.view(h,'p1').banks[0].private);
 balance(h);
});
test('Only whole bank sales transfer distant cards, rights, deposits and regional offices',()=>{
 let g=turn(game(),{...national,...order('open',3),rights:[card]},{...national,...order('open',3)});
 g=turn(g,order('hq',0),order('open',4));
 const [a,b]=g.banks,total=N.balance(a)+N.balance(b),debt=N.remoteDebt(a)+N.remoteDebt(b);
 const holders=N.away(a.products)+N.away(b.products);
 assert(debt>0&&holders>0);
 const local=structuredClone(g);
 assert(Econ.transfer(local,a.id,b.id,{type:'loans',district:'d0'}));
 assert.equal(N.remoteDebt(local.banks[0]),N.remoteDebt(a));
 assert.equal(N.balance(local.banks[1]),N.balance(b));
 assert(Econ.transfer(g,a.id,b.id,{type:'bank'}));
 assert.equal(N.remoteDebt(a),0);assert.equal(N.remoteDebt(b),debt);
 assert.equal(N.balance(a),0);assert.equal(N.balance(b),total);
 assert.equal(N.away(a.products),0);assert.equal(N.away(b.products),holders);
 assert.deepEqual(a.footprint,[]);assert.deepEqual(b.footprint,[3,4]);
 assert.equal(b.private.nation.offices[3].level,2);
 assert(N.headquarters(b,{},0));
 assert.equal(N.contracts(g,b,'card').length,1);assert.equal(N.contracts(g,a,'card').length,0);
 assert.equal(b.cash+b.securities+b.loans,b.deposits+b.debt+b.equity);
});
