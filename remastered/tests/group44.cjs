'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
for(const k of ['economy','industry','core','board','divisions-ui'])require('../src/'+k+'.js');
const {BW,Board,Industry,Groups44}=globalThis;
const fresh=(opts={})=>BW.create({groups:true,boomtowns:true,mode:'pass',banks:2,humans:2,maxBanks:2,contest:'sandbox',...opts});
const advance=(g,a=[],b=[])=>BW.settle(g,{p0:{industry:a},p1:{industry:b}});
const valid=(g,x)=>BW.validate(g,'p0',{industry:[x]});
const book=(g,i=0)=>g.banks[i].private.group;
const clients=(g,i=0)=>Industry.groupStats(g,g.banks[i]).client;
const launch=[{type:'agency'},{type:'brokerage'}];
const risk={type:'outreach',mode:'underwrite',kind:'Property'};
const invest={type:'rebalance',kind:'Growth',fee:'Value',retirement:true,buffer:15,custody:'independent'};
const ctx={rng:()=>.99,log(){}};
const sum=(list,f)=>list.reduce((n,x)=>n+f(x),0);
function reconcile(g){
 let escrow=0;
 const banks=g.banks.filter(b=>b.active);
 for(const b of banks){
   const {agency:a,brokerage:m}=b.private.group;
   assert.equal(b.cash+b.loans+b.securities-b.deposits-b.debt,b.equity);
   assert.equal(b.deposits,sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0))+sum(g.companies,c=>c.deposit===b.id?c.cash:0));
   if(a){
     const policies=g.companies.flatMap(c=>Object.values(c.register.cover)).filter(q=>q.bank===b.id);
     assert.equal(a.count,policies.length);
     assert.equal(a.reserve,sum(policies,q=>q.own?q.remaining:0));
     assert(a.reserve>=0&&a.cash>=a.reserve);
     assert.equal(a.earned,a.premiums+a.commission-a.claims);
   }
   if(m){
     const value=Industry.groupStats(g,b).client;
     assert.equal(value,m.cashHeld+m.fund+sum(m.notes,x=>x.amount)+Groups44.clientShares(g,m));
     assert.equal(value,m.opening+m.net+m.returns);
     assert(value>=m.pensions&&m.pensions>=0&&m.cashHeld>=0&&m.cash>=0&&m.fund>=0);
     escrow+=sum(m.notes,n=>n.project?n.amount:0);
   }
 }
 assert.equal(escrow,g.groupMarket.escrow||0);
 for(const c of g.companies){
   const r=c.register;
   assert.equal(r.managed||0,sum(banks,b=>b.private.group.brokerage?.shares[c.id]||0));
   assert((r.managed||0)+sum(Object.values(r.holders),x=>x)<=1000);
   if(r.retirement)assert(banks.some(b=>b.id===r.retirement.bank&&b.private.group.brokerage));
 }
}
test('new settings require the expansion and a valid business, strategy and fee tier',()=>{
 const old=advance(fresh({boomtowns:false}),launch);
 assert(valid(old,risk));assert(valid(old,invest));
 assert(valid(fresh({groups:false}),{type:'agency'}));
 const g=advance(fresh(),launch);
 assert.equal(valid(g,risk),'');assert.equal(valid(g,{...risk,kind:'Construction'}),'');
 assert.equal(valid(g,invest),'');
 assert(valid(g,{...invest,retirement:'yes'}));assert(valid(g,{...invest,fee:'other'}));
 assert(valid(g,{...risk,mode:'no risk'}));assert(valid(g,{...risk,kind:'Cars'}));
 assert.equal(book(g).agency.mode,'agency');
 assert.equal(book(g).agency.reserve,0);
 assert(book(g).agency.commission>0);
 reconcile(g);
});
test('underwriting preserves old contracts and ring-fences full claims through changes of strategy',()=>{
 let g=advance(fresh(),launch);
 g=advance(g,[risk]);
 assert.equal(book(g).agency.reserve,0);
 while(g.month<8){g=advance(g);reconcile(g)}
 const a=book(g).agency;
 assert(a.reserve>0&&a.premiums>0&&a.blocked>0);
 assert.match(valid(g,{type:'withdrawAgency'}),/reserve/i);
 const owner=g.companies.find(c=>c.register.cover.Property?.own);
 const q=owner.register.cover.Property;
 const other=BW.view(g,'p1').companies.find(c=>c.id===owner.id);
 assert.deepEqual(Object.keys(other.register.cover.Property).sort(),['bank','due']);
 owner.shock=2;
 const end=advance(g,[{...risk,mode:'agency'}]);
 assert.equal(book(end).agency.mode,'agency');
 assert(book(end).agency.claims>=Math.round(.6*q.limit));
 assert.equal(end.companies.find(c=>c.id===owner.id).register.cover.Property.own,true);
 reconcile(end);g=end;
 for(let i=0;i<6;i++){g=advance(g);reconcile(g)}
 assert.equal(book(g).agency.reserve,0);
 assert.equal(valid(g,{type:'withdrawAgency'}),'');
});
test('construction delays and project failures pay only the contracted limit',()=>{
 const g=advance(fresh(),launch);
 const a=book(g).agency;
 const c=g.companies[0],id='p-test';
 const q={bank:'b0',own:true,project:id,limit:10000,remaining:10000,fee:300,price:900,due:g.month+6};
 c.register.cover.Construction=q;
 const project={id,company:c.id,status:'building',delayed:g.month};
 g.development={projects:[project]};
 Industry.step(g,{},{...ctx});assert.equal(a.claims,5500);assert.equal(a.reserve,4500);reconcile(g);
 g.month++;
 project.status='failed';project.failed=g.month;
 Industry.step(g,{},{...ctx});assert.equal(a.claims,4500);assert.equal(a.reserve,0);reconcile(g);
 assert(!c.register.cover.Construction);
});
test('employer plans are contested and card, voting and custody ledgers stay independent',()=>{
 let g=advance(fresh(),launch,launch);
 const m=book(g).brokerage;
 assert(m.plans>0&&book(g,1).brokerage.plans>0);
 assert(m.pensions>0&&m.net>m.pensions);
 assert(Groups44.clientShares(g,m)>0);
 assert(g.companies.every(c=>!Object.keys(c.register.holders).length));
 const baseline=BW.clone(g);
 g=advance(g,[invest],[{...invest,fee:'Premium',retirement:false}]);
 assert.deepEqual(g,advance(baseline,[invest],[{...invest,fee:'Premium',retirement:false}]));
 assert.equal(book(g).brokerage.fee,'Value');
 for(let i=0;i<6;i++){g=advance(g);reconcile(g)}
 assert.equal(book(g,1).brokerage.plans,0);
 assert(book(g,1).brokerage.pensions>0);
 const before=clients(g);
 g=advance(g,[{type:'withdrawBroker'}]);
 assert.equal(g.groupMarket.redeemed,before);assert.equal(clients(g),0);
 reconcile(g);
});
test('project bonds have limited issuance and escrow principal matures after six months',()=>{
 const g=fresh(),p={id:'p1',name:'Test Market',amount:40000,completion:g.month,status:'open',company:'c0'};
 g.development={projects:[p]};
 Industry.step(g,{b0:{industry:launch},b1:{industry:launch}},ctx);
 assert.equal(g.groupMarket.escrow,10000);assert.equal(p.bondsIssued,10000);
 reconcile(g);
 for(let i=0;i<6;i++){g.month++;Industry.step(g,{},ctx);reconcile(g)}
 assert.equal(g.groupMarket.escrow,0);
 assert.equal(p.bondsIssued,10000);
});
test('assumption of a failed bank carries client assets, policies and reserves into the buyer',()=>{
 let g=advance(fresh({contest:'classic'}),launch,launch);
 g=advance(g,[risk],[risk]);
 while(g.month<9){g=advance(g);reconcile(g)}
 assert(book(g).agency.reserve>0);
 g.banks[0].distress=3;
 Industry.step(g,{},ctx);
 assert(!g.banks[0].active);assert(book(g,1).agency.reserve>0);
 reconcile(g);
 g.banks[1].distress=3;
 Industry.step(g,{},ctx);
 assert(g.groupMarket.redeemed>0);
 assert(!g.banks.some(b=>b.active));
 reconcile(g);
});
test('financial group controls render from a private seat and AI automatically manages investments',()=>{
 let g=advance(fresh({mode:'solo',humans:1,banks:3,maxBanks:3}),launch);
 for(let i=0;i<9;i++){g=BW.settle(g,{p0:{}});reconcile(g)}
 assert(g.banks.slice(1).some(b=>b.private.group.brokerage?.managed));
 const v=BW.view(g,'p0');
 globalThis.UI={esc:String,money:n=>'$'+n,pct:n=>n+'%'};
 Board.openGroup(v,'p0');
 const html=Board.render(v,'p0');
 assert(html.includes('pane:insurance')&&html.includes('pane:investment'));
 const desk=DivisionsUI.insurance(v,v.banks[0],{})+DivisionsUI.investment(v,v.banks[0],{});
 for(const id of ['firm.fee','firm.retirement','agency.mode','agency.kind','firm.kind'])assert(desk.includes(id));
 assert(!desk.includes('NaN'));
 assert(!html.includes('NaN'));
});
test('private plans reject injected ledger fields and an interim AI preserves existing risk settings',()=>{
 const g=advance(fresh({absence:'ai'}),launch,launch);
 for(const order of [{...risk,remaining:50},{...risk,reserve:0},{...invest,shares:{c0:600}},{...invest,fee:['Standard']}]){
   assert(valid(g,order));
   assert(valid(BW.view(g,'p0'),order));
 }
 const next=BW.settle(g,{p0:{}});
 assert.equal(book(next,1).agency.mode,'agency');
 assert.equal(book(next,1).brokerage.fee,'Standard');
 reconcile(next);
});
test('a delayed project cannot reset a paid-out limit by immediately buying a fresh policy',()=>{
 const g=advance(fresh(),launch),a=book(g).agency,c=g.companies[0];
 a.focus='Construction';a.mode='underwrite';
 const p={id:'delayed',company:c.id,status:'building',delayed:g.month};
 c.register.cover.Construction={bank:'b0',own:true,project:p.id,limit:5000,remaining:1000,price:600,fee:200,due:g.month+5};
 g.development={projects:[p]};
 Industry.step(g,{},ctx);
 assert.equal(a.claims,1000);assert(!c.register.cover.Construction);reconcile(g);
 g.month++;p.delayed=g.month;
 Industry.step(g,{},ctx);
 assert.equal(a.claims,0);assert(!c.register.cover.Construction);reconcile(g);
 assert(!BW.view(g,'p1').groupMarket);
});
test('custody shares stay outside parent bids and return to the independent float when clients leave',()=>{
 const g=advance(fresh(),launch);
 const c=g.companies.find(c=>c.register.managed>0),r=c.register;
 r.holders.b1=1000-r.managed;
 const bid={type:'buyStake',target:c.id,units:1,rate:r.rate};
 assert.equal(valid(g,bid),'');
 Industry.step(g,{b0:{industry:[bid]}},ctx);
 assert(!r.holders.b0);
 reconcile(g);
 const before=clients(g),parent=r.holders.b1;
 g.month++;
 Industry.step(g,{b0:{industry:[{type:'withdrawBroker'}]}},ctx);
 assert.equal(g.groupMarket.redeemed,before);
 assert.equal(r.holders.b1,parent);assert.equal(r.managed,0);
 reconcile(g);
});
test('graduate carries all its savings until its first independent month',()=>{
 const g=advance(fresh({mainStreet:true})),d=g.districts[0],s=d.small;
 const owner=g.banks.find(b=>b.id===s.lead),delta=85000-s.reserve;
 s.reserve+=delta;s.balances[s.lead]+=delta;owner.deposits+=delta;owner.cash+=delta;
 s.funded=0;
 const expected=s.reserve+Math.round(Street.market(g,d).sales*.36);
 const opened=advance(g,launch),firm=opened.companies.find(c=>c.localOrigin===g.month);
 assert(firm);
 assert.equal(firm.cash,expected);
 assert.equal(firm.register.fund,expected);
 assert.deepEqual(firm.register.cover,{});
 assert(!firm.register.retirement&&!firm.register.managed);
 reconcile(opened);
 const next=advance(JSON.parse(JSON.stringify(opened)));
 const r=next.companies.find(c=>c.id===firm.id).register;
 assert(r.retirement&&r.managed>0);
 reconcile(next);
});
test('district deposits and contracts include the Main Street pool before and after a portfolio transfer',()=>{
 const g=advance(fresh({mainStreet:true}),launch),d=g.districts[0];
 function check(){
   reconcile(g);
   const view=BW.view(g,'p0'),bank=view.banks[0],district=view.districts[0];
   const ledger=Strategy.districtData(view,district,bank),s=district.small;
   for(const row of ledger.cells){
     const cash=Econ.quote(g,row.id,{type:'deposits',district:d.id})?.value||0;
     assert.equal(row.deposits,cash);
     const named=sum(ledger.firms,c=>['deposit','merchant','payroll'].filter(k=>c[k]===row.id).length);
     assert.equal(row.contracts,named+(s.accounts[row.id]||0)+(s.merchants[row.id]||0));
   }
   assert.equal(ledger.openContracts+sum(ledger.cells,row=>row.contracts),ledger.firms.length*3+s.count+Math.round(.82*s.count));
 }
 assert(d.small.balances.b0>0);
 check();
 assert(Econ.transfer(g,'b0','b1',{type:'deposits',district:d.id}));
 check();
});
