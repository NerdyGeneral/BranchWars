'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core','board'])require('../src/'+name+'.js');
const {BW,Industry}=globalThis;
const fresh=(o={})=>BW.create({groups:true,mode:'pass',banks:2,humans:2,maxBanks:2,contest:'sandbox',...o});
const book=(g,id=0)=>g.banks[id].private.group;
const submit=(g,a=[],z=[],policy={})=>BW.settle(g,{p0:{industry:a,policy},p1:{industry:z}});
const valid=(g,...industry)=>BW.validate(g,'p0',{industry});
const label=(g,id)=>Industry.groupStats(g,g.banks[id]);
function accounts(g){
  for(const b of g.banks.filter(b=>b.active)){
    const h=b.private.group,s=Industry.groupStats(g,b);
    assert.equal(b.cash+b.securities+b.loans-b.deposits-b.debt,b.equity,b.id+' balance');
    const deposits=g.companies.reduce((n,c)=>n+(c.deposit===b.id?c.cash:0),0)+g.districts.reduce((n,d)=>n+(d.deposits[b.id]||0),0);
    assert.equal(b.deposits,deposits,b.id+' accounts');
    assert(h.cash>=0&&Number.isSafeInteger(h.cash));
    assert.equal(s.equity,b.equity+h.cash+s.subs+s.companies-s.borrowed);
    if(h.brokerage){
      const m=h.brokerage;
      assert(m.cashHeld>=0&&m.fund>=0&&m.cash>=0);
      assert.equal(s.client,m.cashHeld+m.fund+m.notes.reduce((v,x)=>v+x.amount,0));
    }
  }
  for(const c of g.companies){
    const entries=Object.entries(c.register.holders);
    assert(entries.every(([id,n])=>n>0&&g.banks.find(b=>b.id===id).active));
    assert(entries.reduce((n,[,x])=>n+x,0)<=1000);
    assert(c.register.fund>=0);
  }
}
test('optional groups leave ordinary campaigns alone and separate personal, bank and operating funds',()=>{
 const off=fresh({groups:false});
 assert.equal(book(off),undefined);
 assert.match(valid(off,{type:'agency'}),/financial groups/);
 const g=fresh();
 assert.equal(g.players[0].cash,100000);
 assert.equal(book(g).cash,120000);
 assert(valid(g,{type:'support',amount:120001}));
 assert(valid(g,{type:'agency'},{type:'brokerage'},{type:'support',amount:20000}));
 assert(valid(g,{type:'repurchase',units:-1}));
 assert(valid(g,{type:'outreach',kind:'Property'}));
 assert(valid(g,{type:'buyStake',target:'c0',units:500,rate:1}));
 const other=BW.view(g,'p1');assert.equal(other.banks[0].private,undefined);
 const base=submit(g),after=submit(g,[{type:'support',amount:20000}]);
 assert.equal(after.banks[0].cash,base.banks[0].cash+20000);
 assert.equal(book(after).cash,100000);
 assert.equal(after.players[0].cash,100000);
 assert.equal(label(after,0).equity,label(base,0).equity);
 accounts(after);
});
test('agency licenses lapse, capped group managers respect manual choices and closure',()=>{
 let g=submit(fresh(),[],[],{groupBudget:41000});
 assert.equal(book(g).agency,null);
 g=submit(g,[],[],{groupBudget:42000});
 assert(book(g).agency);assert(!book(g).brokerage);
 assert(book(g).agency.count>0&&book(g).agency.count<=9);
 for(let i=0;i<12;i++){g=submit(g,[],[],{groupBudget:0});accounts(g)}
 assert.equal(book(g).agency.count,0);
 g=submit(g,[{type:'renew'}]);
 assert(book(g).agency.count>0);
 g=submit(g,[{type:'withdrawAgency'}],[],{groupBudget:42000});
 assert(!book(g).agency);
 assert(g.companies.every(c=>Object.values(c.register.cover).every(q=>q.bank!=='b0')));
 accounts(g);
});
test('brokerage custody is funded from liquid balances and pays separately backed client income',()=>{
 const start=fresh(),base=submit(start);
 let g=submit(start,[{type:'brokerage'}]);
 let m=book(g).brokerage;
 assert(m.net>0&&m.notes.length);
 assert.equal(base.banks[0].deposits-g.banks[0].deposits,m.net);
 assert.equal(label(g,0).client,m.net-m.earned);
 assert.equal(base.banks[0].equity,g.banks[0].equity);
 assert(valid(g,{type:'rebalance',kind:'Income',buffer:101,custody:'internal'}));
 g=submit(g,[{type:'rebalance',kind:'Income',buffer:10,custody:'internal'}]);
 const first=m.notes[0].due;
 for(let i=0;i<6;i++){accounts(g);g=submit(g)}
 m=book(g).brokerage;
 assert(m.distributions>0&&m.notes.every(x=>x.due>first));
 g=submit(g,[{type:'cashout'}]);
 assert(book(g).brokerage.net<0);
 const before=label(g,0).client;
 g=submit(g,[{type:'withdrawBroker'}]);
 assert.equal(g.groupMarket.redeemed,before);
 assert.equal(label(g,0).client,0);accounts(g);
});
test('reviews gate financed tenders, proceeds require capital and integration pauses leave debt payable',()=>{
 let g=fresh();
 const target='c9',grab={type:'control',target,rate:200,borrow:true};
 assert(valid(g,grab));
 g=submit(g,[{type:'review',target}]);
 const c=g.companies[9];
 grab.rate=Math.ceil(c.register.rate*1.1);
 assert.equal(valid(g,grab),'');
 g=submit(g,[grab]);assert(g.companies[9].register.offer);
 assert.equal(BW.view(g,'p1').companies[9].register.offer.borrow,undefined);
 assert.equal(BW.view(g,'p0').companies[9].register.offer.borrow,true);
 assert.equal(BW.view(g,'p1').groupMarket,undefined);
 const before=g;
 g=submit(g);
 assert.deepEqual(g,submit(BW.clone(before)));
 assert.equal(g.companies[9].register.holders.b0,510);
 assert(valid(g,{type:'payout',target,reinvest:true}));
 const debt=book(g).debts[0].balance;
 assert.equal(book(g).jobs[0].left,6);
 g=submit(g,[{type:'pauseDeal',pause:true}]);
 assert.equal(book(g).jobs[0].left,6);
 assert(book(g).debts[0].balance<debt);
 g=submit(g,[{type:'pauseDeal',pause:false}]);
 for(let i=0;i<5;i++)g=submit(g);
 assert.equal(book(g).jobs.length,0);
 g=submit(g,[{type:'payout',target,reinvest:true}]);
 assert.equal(g.companies[9].register.reinvest,'b0');accounts(g);
});
test('outside float, limit orders, cost basis and private views survive sale and replay',()=>{
 let g=fresh();
 const c=g.companies[9],rate=c.register.rate;
 const buy={type:'buyStake',target:c.id,rate,units:50};
 assert.equal(valid(BW.view(g,'p0'),buy),'');
 g=submit(g,[buy],[{...buy,rate:rate-1}]);
 assert.equal(book(g).basis[c.id],rate*50);
 assert.equal(book(g,1).basis[c.id],undefined);
 assert(valid(g,{...buy,type:'sellStake',units:51}));
 g=submit(g,[{...buy,type:'sellStake',units:25,rate:1}]);
 assert.equal(g.companies[9].register.holders.b0,25);
 assert.equal(book(g).basis[c.id],rate*25);
 accounts(g);
});
test('AI groups build both businesses and pursue external control using the public register',()=>{
 let g=fresh({mode:'solo',humans:1,banks:3,maxBanks:3});
 for(let i=0;i<24;i++){g=BW.settle(g,{p0:{}});accounts(g)}
 const firms=g.companies.map(c=>c.register);
 assert(firms.some(r=>Object.values(r.holders).some(n=>n>500)));
 assert(g.banks.some(b=>b.active&&b.id!=='b0'&&b.private.group.agency&&b.private.group.brokerage));
});
test('acquiring a bank preserves client assets, shares, income firms and funded work',()=>{
 const start=fresh({contest:'classic'});
 let g=submit(start,[{type:'agency'},{type:'brokerage'},{type:'buyStake',target:'c9',units:12,rate:start.companies[9].register.rate}],[{type:'brokerage'}]);
 const clients=label(g,0).client+label(g,1).client;
 g.banks[0].distress=3;
 Industry.step(g,{},{rng:()=>.99,log:()=>{}},{});
 assert(!g.banks[0].active);
 assert.equal(book(g),undefined);
 assert(book(g,1).agency&&book(g,1).brokerage);
 assert(book(g,1).jobs.length);
 assert(label(g,1).client>=clients);
 assert.equal(g.companies[9].register.holders.b1,12);
 accounts(g);
});
test('manager pause prevents new group commitments for one month, then resumes within the limit',()=>{
 let g=BW.settle(fresh(),{p0:{policy:{groupBudget:42000},hold:true},p1:{}});
 assert(!book(g).agency);
 g=submit(g);
 assert(book(g).agency);assert(!book(g).brokerage);
});
test('when no bank survives, independent custody receives client property and the empty register has no failed owner',()=>{
 const g=submit(fresh({contest:'classic'}),[{type:'brokerage'},{type:'buyStake',target:'c9',units:10,rate:300}],[{type:'agency'}]);
 const client=label(g,0).client;
 for(const b of g.banks)b.distress=3;
 Industry.step(g,{},{rng:()=>.99,log:()=>{}},{});
 assert(g.groupMarket.redeemed>=client);
 assert(g.banks.every(b=>!b.active&&!b.private.group));
 assert(g.companies.every(c=>!Object.keys(c.register.holders).length&&!Object.keys(c.register.cover).length));
});
test('funded voluntary purchase preserves group holdings and starts integration at the buyer',()=>{
 let g=BW.settle(fresh({banks:4,humans:4,maxBanks:4,governance:'passive'}),{
   p0:{industry:[{type:'agency'},{type:'brokerage'},{type:'list',lot:{type:'bank'}}]},p1:{policy:{reserve:4}},p2:{},p3:{}
 });
 const l=g.listings.find(x=>x.lot.type==='bank');
 const old=label(g,0).client;
 g=BW.settle(g,{p0:{},p1:{policy:{reserve:4},industry:[{type:'bid',id:l.id,price:Math.ceil(l.value*1.10)}]},p2:{},p3:{}});
 assert(!g.banks[0].active);
 assert(book(g,1).agency&&book(g,1).brokerage);
 assert(label(g,1).client>=old);
 assert.equal(book(g,1).jobs.length,1);
 assert.equal(book(g,1).jobs[0].left,6);
 accounts(g);
});

