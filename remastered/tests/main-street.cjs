'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core'])require('../src/'+file+'.js');
const {BW,Econ,Street,Payments44}=globalThis;
const fresh=(o={})=>BW.create({contest:'sandbox',boomtowns:true,mainStreet:true,mode:'pass',banks:2,maxBanks:2,humans:2,...o});
const quiet={bidding:{mode:'manual'},policy:{autoRetail:false}};
const step=(g,p=quiet,q=quiet)=>BW.settle(g,{p0:p,p1:q});
const sum=(xs,fn=x=>x)=>xs.reduce((t,x)=>t+fn(x),0);
const total=x=>sum(Object.values(x));
function balance(g){
 for(const b of g.banks.filter(b=>b.active)){
  const firms=g.companies.filter(c=>c.deposit===b.id);
  const deposits=sum(firms,c=>c.cash)+sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small.balances[b.id]||0));
  assert.equal(b.deposits,deposits,'savings and operating balances');
  assert.equal(b.cash+b.securities+b.loans-b.deposits-b.debt,b.equity);
  assert.equal(sum(g.districts,d=>d.loans[b.id]||0),total(b.household));
  assert.equal(b.loans,total(b.household)+sum(g.loans.filter(l=>l.bank===b.id),l=>l.principal));
 }
 for(const d of g.districts){
  const s=d.small;
  assert(total(s.accounts)<=s.count&&total(s.merchants)<=s.count);
  assert.equal(d.jobs,s.jobs+sum(g.companies.filter(c=>c.district===d.id&&c.status!=='Closed'),c=>c.employees));
  assert(Object.values(s.balances).every(v=>v>=0&&Number.isSafeInteger(v)));
 }
}
test('Legacy editions have no Main Street data and reject expansion-only orders',()=>{
 for(const opts of [{mainStreet:false},{boomtowns:false}]){
   const g=fresh(opts);
   assert(!g.districts[0].small);
   assert(BW.validate(g,'p0',{bidding:{mode:'growth'}}));
   assert(BW.validate(g,'p0',{pitch:'d1'}));
   const after=BW.settle(g,{p0:{},p1:{}});
   assert(!after.banks[0].private.bidReport);
 }
});
test('Opening businesses are a demographic. Published demand and cleared credit agree',()=>{
 const g=fresh(),b=g.banks[0],m=Street.market(g,g.districts[1]);
 assert.equal(g.companies.length,12);
 assert.equal(sum(g.districts,d=>d.small.count),339);
 const out=step(g,{...quiet,pitch:'d1'}),r=out.banks[0].private.bidReport;
 assert.equal(r.smallLoans,m.amount);
 assert.equal(r.borrowers,m.applications);
 assert.equal(out.banks[0].household.business-b.household.business,m.amount);
 assert.equal(out.banks[0].private.processing.amount,m.amount);
 assert.equal(out.districts[1].small.need,m.amount);
 assert.equal(out.districts[1].small.funded,m.applications);
 assert.equal(out.banks[1].private.bidReport.smallLoans,0);
 balance(out);
});
test('Budget, slots, risk, margin, cash and managerial pause guard delegated credit',()=>{
 for(const patch of [{policy:{commercialBudget:0}},{policy:{limit:0}},{policy:{lending:0}},{bidding:{cushion:50000000}},
    {bidding:{spread:18}},{bidding:{risk:0}},{hold:true}]){
   const g=step(fresh(),patch),r=g.banks[0].private.bidReport;
   assert.equal(r.smallLoans,0,JSON.stringify(patch));
   assert(!g.loans.some(l=>l.bank==='b0'&&l.opened===1));
   balance(g);
 }
 const g=fresh(),m=Street.market(g,g.districts[1]);
 const out=step(g,{...quiet,pitch:'d1',policy:{commercialBudget:m.ticket}});
 assert.equal(out.banks[0].private.bidReport.smallLoans,m.ticket);
 const manual=step(g,{bidding:{mode:'manual',cushion:50000000},bids:[{company:'c3',service:'loan',amount:120000,rate:9}]});
 assert(manual.loans.some(l=>l.bank==='b0'&&l.opened===1&&l.principal===120000));
});
test('Loan pools clear once and only unused capacity reaches retail lending',()=>{
 const g=fresh();
 const out=step(g,{pitch:'d1',bidding:{priority:'loans'}},{pitch:'d1',bidding:{priority:'loans'}});
 const granted=sum(out.banks,b=>b.private.bidReport.smallLoans);
 assert.equal(granted,sum(out.districts,d=>d.small.funded*Street.market(g,g.districts.find(x=>x.id===d.id)).ticket));
 for(const b of out.banks){
   const x=b.private.processing;
   assert(x.amount<=(x.slots-x.committed)*210000);
   assert(x.amount>=b.private.bidReport.smallLoans);
 }
 balance(out);
});
test('Merchant billing reconciles to network pass-through and bank fees, including short payments',()=>{
 assert.deepEqual(Street.invoice(5200),{transactions:100,volume:5200,network:99,fee:28,gross:127});
 assert(Street.invoice(5200,'premium').fee>Street.invoice(5200,'value').fee);
 const g=fresh(),b=g.banks[0],c=g.companies.find(c=>c.merchant===b.id);
 c.cash=19;
 const {rows,statement}=Payments44.book(g,b);
 const paid=sum(rows,r=>r.network+r.paid),cash=sum(g.companies,c=>c.cash);
 assert.equal(statement.gross,paid);
 assert.equal(statement.fees+statement.network,paid);
 const other=g.banks[1],unrelated=Payments44.book(g,other).statement.gross;
 Payments44.settle(g,g.banks,{log(){}});
 assert.equal(cash-sum(g.companies,c=>c.cash),paid+unrelated);
 assert.equal(b.income.fees,statement.fees);
 assert.equal(c.cash,0);
 const after=step(fresh(),{});
 const r=after.banks[0].private.bidReport;
 assert(r.merchants>0&&r.accounts>0);
 assert.equal(r.gross-r.network,r.fees);
 assert(r.chargebacks>0&&r.fees>r.chargebacks);
 balance(after);
});
test('A graduate takes its jobs, merchant and operating cash out of the pool once',()=>{
 const g=step(fresh({groups:true}),{}),d=g.districts[0],s=d.small;
 assert(s.lead&&total(s.merchants));
 const delta=85000-s.reserve;
 s.reserve=85000;s.balances[s.lead]+=delta;
 const b=g.banks.find(b=>b.id===s.lead);b.cash+=delta;b.deposits+=delta;
 d.jobs+=s.count*2+6-s.jobs;s.jobs=s.count*2+6;
 const prior=structuredClone(s);
 const cash=sum(g.companies,c=>c.cash)+total(s.balances);
 Street.finish(g,g.banks,{log(){}});
 const firm=g.companies.find(c=>c.localOrigin&&c.district===d.id);
 assert(firm&&firm.register&&firm.merchant&&firm.deposit===prior.lead);
 assert.equal(prior.count,s.count+1);
 assert.equal(prior.jobs,s.jobs+firm.employees);
 assert.equal(total(prior.merchants),total(s.merchants)+1);
 assert.equal(total(prior.accounts),total(s.accounts)+1);
 assert.equal(sum(g.companies,c=>c.cash)+total(s.balances),cash);
 balance(g);
 const next=step(g,{},{});
 assert(next.companies.find(c=>c.id===firm.id).payroll!==undefined);
 balance(next);
});
test('A district deposit sale transfers the small firms and savings with the liability',()=>{
 const g=step(fresh(),{}),d=g.districts[0],n=d.small.accounts.b0;
 assert(n>0);
 const amount=Econ.quote(g,'b0',{type:'deposits',district:d.id}).value;
 assert.equal(amount,d.deposits.b0+d.small.balances.b0+sum(g.companies.filter(c=>c.district===d.id&&c.deposit==='b0'),c=>c.cash));
 assert(Econ.transfer(g,'b0','b1',{type:'deposits',district:d.id}));
 assert.equal(d.small.lead,'b1');
 assert.equal(d.small.accounts.b1,n);
 balance(g);
});
test('Bid settings persist, manual pitches take precedence, hidden plans stay private and saves replay',()=>{
 const g=fresh(),o=Opportunities.offers(g)[0];
 for(const bad of [{risk:101},{mode:'invented'},{spread:-1},{local:'true'},{cushion:4.1},{secret:true}]){
   assert(BW.validate(g,'p0',{bidding:bad}));
 }
 const plans={p0:{bidding:{risk:41,priority:'loans'},opportunity:o.d.id},p1:{bidding:{mode:'growth'}}};
 const out=BW.settle(g,plans);
 const r=out.banks[0].private.bidReport;
 assert(r.rows.some(z=>z.name===o.name));
 assert.equal(r.won+r.lost+r.skipped,r.rows.length);
 assert.equal(out.banks[0].private.bidding.risk,41);
 assert.equal(BW.view(out,'p1').banks[0].private,undefined);
 assert.deepEqual(BW.settle(JSON.parse(JSON.stringify(out)),{}),BW.settle(out,{}));
});
test('Rolling market, entrants and district accounting across all map sizes',()=>{
 for(const cities of [1,2,4]){
   let g=fresh({cities,mode:'solo',migration:true,groups:true,banks:cities===4?16:3});
   for(let i=0;i<(cities===1?24:4);i++){
     const opening=g;
     g=BW.settle(g,{p0:{}});
     for(const [j,d] of g.districts.entries()){
       const m=Street.market(opening,opening.districts[j]);
       assert(d.small.funded<=m.applications);
       assert.equal(d.small.need,m.amount);
     }
     balance(g);
   }
   if(cities===1)assert(g.companies.some(c=>c.localOrigin));
 }
});
test('Room confirmations isolate Main Street and ordinary campaign clients',()=>{
 require('../src/net.js');
 const {Room}=globalThis.Net;
 const r=Room.create({mode:'hosted',lobby:true,boomtowns:true,mainStreet:true,banks:2,humans:2,cities:1,maxBanks:2},5);
 const req={game:r.g.id,month:r.g.month,build:'4.4'};
 assert.throws(()=>Room.confirmSeat(r,'p0',req,6),/same Core/);
 assert(Room.confirmSeat(r,'p0',{...req,build:Room.edition(r.g)},6));
 assert.equal(Room.backup(r).roomBuild,'4.4-MainStreet');
});
test('Inventory, working capital, equipment and improvement loans use their stated coupons and maturities',()=>{
 const g=fresh(),purposes=new Set();
 for(const d of g.districts){
   const m=Street.market(g,d);
   if(!m.applications)continue;
   purposes.add(m.purpose);
   const b=step(g,{...quiet,pitch:d.id}).banks[0],book=b.private.book[d.id].business;
   assert(book.cohorts.some(([amount,rate,term])=>term===m.months&&rate===Street.poolRate(b,m)&&amount===m.amount));
 }
 assert.equal(purposes.size,4);
});

test('An enhanced merchant bill rounds once and a suspended merchant has no charges',()=>{
 const c={revenue:8387};
 for(const tier of ['value','standard','premium']){
   const enhanced=Street.invoice(5200,tier,1,true);
   assert.deepEqual(Street.companyBill(c,tier,1,5200),{...enhanced,base:Street.invoice(5200,tier).fee});
   assert.deepEqual(Street.companyBill(c,tier,1,5200,true),{...Street.invoice(0),base:0});
 }
 assert.equal(Street.companyBill(c,'standard',1,5200).fee,52);
});
