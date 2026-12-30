'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
for(const name of ['economy','industry','core'])require('../src/'+name+'.js');
const {BW,Econ,Works,Nation:N,Managers,Products,Government47:L,Outlook}=globalThis;
const game=(o={})=>BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,
 banks:2,maxBanks:2,humans:2,mode:'pass',boardCalls:'off',contest:'sandbox',...o});
const turn=(g,p0={},p1={})=>BW.settle(g,{p0,p1});
const file=(area='US',stance='oppose',spend=1000,vote=3)=>({area,stance,spend,vote});
const draft=(...lobbying)=>({lobbying});
const fees=(g,i=0)=>g.banks[i].private.nation.last;
const total=g=>g.banks[0].cash+g.banks[0].loans+g.banks[0].securities;
test('Federal and 50 state rules use the same seed and rotate three distinct subjects without drawing on settlement',()=>{
 const g=game(),before=JSON.stringify(g);
 assert.equal(L.home(g),'CA');
 assert.equal(L.areas.length,51);
 for(const area of L.areas){
   const bills=[1,4,7].map(month=>L.bill({...g,month},area));
   assert.equal(new Set(bills.map(z=>z.k)).size,3);
   for(const [i,z] of bills.entries()){
     assert.deepEqual(z,L.bill({...g,month:(i+1)*3},area));
     assert.equal(z.now,L.rule(g,area)[z.k]);assert.notEqual(z.next,z.now);
     assert.equal(z.close,(i+1)*3);assert(L.values[z.k].includes(z.next));
     assert(z.chance>=37&&z.chance<=63);
     assert.equal(L.chance(z,file(area,'support',6000)),z.chance+18);
     assert.equal(L.chance(z,file(area)),z.chance-6);
     assert.equal(L.chance({...z,pressure:200}),95);assert.equal(L.chance({...z,pressure:-200}),5);
   }
 }
 assert.equal(L.bill(g,'US').next,140);
 assert.equal(JSON.stringify(g),before);
});
test('A filing costs once, moves only the named ballot, survives reload and cannot be repeated across months',()=>{
 const g=game(),draft0=draft(file(),file('NY','support',3000)),base=turn(g),h=turn(g,draft0);
 const before=L.bill(g,'US'),after=L.bill(h,'US');
 assert.equal(after.chance,before.chance-6);
 assert.equal(L.bill(h,'NY').chance,L.bill(g,'NY').chance+12);
 assert.equal(L.bill(h,'CA').chance,L.bill(g,'CA').chance);
 assert.equal(fees(h).advocacy,4000);
 const a=h.banks[0],z=base.banks[0];
 assert.equal(z.profit-a.profit,4000);assert.equal(z.cash-a.cash,4000);
 assert.equal(a.income.projects-z.income.projects,4000);
 assert.equal(total(h),a.deposits+a.equity+a.debt);
 assert.match(BW.validate(h,'p0',draft0),/one filing/);
 assert.equal(BW.validate(h,'p1',draft0),'');
 const view=BW.view(h,'p1');
 assert.equal(view.banks[0].private,undefined);
 assert.equal(view.history.at(-1).stats.b0.usCosts,undefined);
 assert.equal(view.national.government.pressure.US.oppose,1000);
 assert(!view.events.some(ev=>ev.bank==='b0'));
 assert.equal(BW.view(h,'p0').history.at(-1).stats.b0.usCosts.advocacy,4000);
 const reload=JSON.parse(JSON.stringify(h)),m2=turn(reload,{},draft(file('US','support',1000)));
 assert.equal(fees(m2).advocacy,0);assert.equal(L.bill(m2,'US').chance,before.chance);
 const m3=turn(m2);
 assert.equal(L.laws(m3).last.US.support,1000);assert.equal(L.laws(m3).last.US.oppose,1000);
 assert.deepEqual(L.laws(m3).pressure,{});
 assert.equal(Object.keys(L.laws(m3).last).length,51);
 assert.equal(L.filed(m3,m3.banks[0],'US'),null);
 assert.match(BW.validate(m3,'p0',draft0),/no longer open/);
 assert.equal(BW.validate(m3,'p0',draft(file('US','oppose',3000,6))),'');
 assert(m3.events.some(e=>e.text.includes('Federal · Interchange ceiling')&&!e.bank));
 assert(m3.events.some(e=>e.text.includes('New York · Branch oversight')&&e.bank==='b0'));
 assert(!BW.view(m3,'p1').events.some(e=>e.text.includes('New York · Branch oversight')));
});
test('Support and opposition can tip a vote, in either seat order. The change applies to purchases only after the vote',()=>{
 const g=game();g.month=3;
 // Pick a seed with a close result so both sides of the vote are observed.
 for(g.seed=1;g.seed<=100;g.seed++){
   const z=L.bill(g,'US'),draw=N.seed(g,32,9603)*100;
   if(Math.abs(draw-z.chance)<16)break;
 }
 assert(g.seed<=100);
 const yes=draft(file('US','support',6000)),no=draft(file('US','oppose',6000));
 const pass=turn(g,yes),fail=turn(g,no),tie=turn(g,yes,no);
 assert.deepEqual(tie,BW.settle(g,{p1:no,p0:yes}));
 assert.equal(L.laws(tie).last.US.chance,L.bill(g,'US').base);
 assert.equal(L.laws(pass).last.US.passed,true);assert.equal(L.laws(fail).last.US.passed,false);
 assert.equal(L.ceiling(pass),.014);assert.equal(L.ceiling(fail),.018);
 for(const bank of [0,1]){
   const r=pass.banks[bank].products.statement,s=fail.banks[bank].products.statement;
   assert.equal(r.interchange,s.interchange);assert.equal(r.lineup.cashback.fee,.015);
 }
 const next=turn(pass),other=turn(fail);
 const a=next.banks[0].products.statement,z=other.banks[0].products.statement;
 assert.equal(a.lineup.cashback.fee,.014);assert.equal(z.lineup.cashback.fee,.015);
 assert.equal(a.cleared,z.cleared);
 assert.equal(a.interchange,Math.round(a.cleared*.014));
 assert.equal(z.interchange,Math.round(z.cleared*.015));
 assert.equal(a.interchange,a.localInterchange+a.outsideInterchange);
});
test('Interchange limits apply to every bank-issued product, leave referral terms intact and quote last cleared spend',()=>{
 const g=game(),b=g.banks[0],products={cardOffers:['premium','cashback','lowRate']};
 const h=turn(g,{products,nation:{reach:'nation'}}),v=h.banks[0],r=v.products.statement;
 const target=Object.values(r.lineup).reduce((s,x)=>s+Math.round(x.cleared*.014),0);
 assert.equal(L.change(h,v,L.bill(h,'US')),target-r.interchange);
 assert(r.accountFees>0);assert(target<r.interchange);
 const offers=cards=>Products.cardTerms(g,b,Products.options(b,{products:{...products,cards}}),{}).lineup;
 const partner=offers('partner');
 L.rule(g,'US').interchange=125;
 for(const k of products.cardOffers){
   assert.equal(offers('issued')[k].fee,.0125);
   assert.equal(offers('partner')[k].fee,partner[k].fee);
 }
 assert.equal(offers('issued').premium.accountFees,Math.round(offers('issued').premium.accounts*4));
});
test('State oversight and disclosures charge opening volume, including managed branches and distant cards, exactly once',()=>{
 const h=turn(game(),{nation:{reach:'nation'},network:[{type:'open',site:0},{type:'open',site:6}]});
 const g=BW.clone(h),b=g.banks[0],v=L.rule(g,'WA'),base=L.rule(h,'WA');
 assert.equal(b.footprint.length,2);assert.equal(L.branchCount(g,b,'WA'),2);
 assert.equal(L.branchCount(g,b,'CA'),1);
 assert.equal(L.branchCount(g,b,'WA',{network:[{type:'exit',site:0}]}),1);
 assert.equal(L.branchCount(g,b,'CA',{works:[{district:'d1',type:'processing'}]}),1);
 v.supervision=450;v.disclosure=20;
 assert.equal(L.serviceBoost(g,0),6);assert.equal(L.signupBoost(g,0),.08);
 assert.equal(L.change(g,b,L.bill(g,'WA')),300);
 const accounts=N.states.reduce((s,x)=>s+L.accountCount(g,b,x.code),0);
 assert.equal(accounts,b.products.accounts);
 const cents=N.states.reduce((s,x)=>s+L.accountCount(g,b,x.code)*L.rule(g,x.code).disclosure,0);
 const expected=L.tally(g,b);
 assert.equal(expected.disclosures,Math.round(cents/100));
 assert.equal(expected.branchFee,L.rule(g,'CA').supervision);
 assert.equal(expected.deposit,Math.round(b.deposits*.0004/12));
 const quote=N.schedule(g,b),a=turn(g),z=turn(h);
 assert.equal(quote.supervision,900);
 assert.equal(fees(a).supervision,900);
 assert.equal(quote.operations-N.schedule(h,b).operations,2*(450-base.supervision));
 assert.deepEqual(fees(a).government,expected);
 const lines=a.history.at(-1).stats.b0.usCosts;
 assert.equal(lines.branches,900+expected.branchFee);
 assert.equal(lines.cards,expected.disclosures);
 assert.equal(a.banks[0].income.overhead-z.banks[0].income.overhead,
   2*(450-base.supervision)+expected.disclosures-L.tally(h,b).disclosures);
 assert.equal(total(a),a.banks[0].deposits+a.banks[0].equity+a.banks[0].debt);
});
test('Deposit insurance is annualized and charged at opening. A proposal alone does not change the three-month outlook',()=>{
 const g=game(),b=g.banks[0],a=turn(g);
 g.month=5;
 const bill=L.bill(g,'US');
 assert.equal(bill.k,'assessment');
 const q=L.change(g,b,bill),quote=Outlook.project(g,b,{},3);
 const h=BW.clone(g);
 L.laws(h).pressure.US={support:14000,forPoints:54};
 assert.deepEqual(quote,Outlook.project(h,h.banks[0],{},3));
 assert.equal(quote.expected[0].cost,0);
 const revised=game();L.rule(revised,'US').assessment=bill.next;
 const z=turn(revised);
 assert.equal(fees(a).government.deposit-fees(z).government.deposit,q);
 assert.equal(a.banks[0].profit-z.banks[0].profit,-q);
});
test('The higher capital floor gates local builds, changes, acquisitions and managed expansions. Closures stay available',()=>{
 const g=game(),b=g.banks[0];
 b.equity=(b.loans+.2*b.securities)*.093;
 assert.match(L.blocked(g,b),/California.*10%/);
 assert.equal(L.blocked(g,b,'WA'),'');
 assert.match(Econ.validate(g,b,{works:[{type:'retail',district:'d1'}]}),/California.*10%/);
 assert.match(Econ.validate(g,b,{branch:'d1'}),/California.*10%/);
 assert.match(Econ.validate(g,b,{refit:{action:'expand',district:'d0'}}),/California.*10%/);
 assert.equal(Econ.validate(g,b,{refit:{action:'close',district:'d0'}}),'');
 L.rule(g,'US').capital=11;
 for(const type of ['open','acquire'])assert.match(N.blocked(g,b,{}, {type,site:0}),/Federal.*11%/);
 b.private.nation.offices[0]={level:1,accounts:180,deposits:500000};b.footprint=[0];
 assert.match(N.blocked(g,b,{}, {type:'expand',site:0}),/Federal.*11%/);
 assert.equal(N.blocked(g,b,{}, {type:'exit',site:0}),'');
 b.private.nation.hq[0]=1;
 const trial=Managers.propose(g,b,{regions:{0:{mode:'either',budget:180000,minimum:0}}});
 assert(!trial.plan.network);assert(!trial.results.some(v=>v.key==='region0'));
});
test('Delegated lobbying skips unprofitable positions, respects manual filings, holds and cash buffers and never votes twice',()=>{
 const g=game(),b=g.banks[0],budget={lobbyLimit:3000};
 assert.equal(L.suggestion(g,b,budget),null);
 g.month=3;
 assert.equal(L.suggestion(g,b,budget),null);
 b.products.statement={program:'issued',lineup:{cashback:{cleared:4000000}}};
 assert.deepEqual(L.suggestion(g,b,budget),file('US','oppose',3000));
 assert.equal(L.suggestion(g,b,{...budget,hold:true}),null);
 assert.equal(L.suggestion(g,b,{...budget,...draft(file())}),null);
 const normal=Managers.propose(g,b,budget);
 assert.deepEqual(normal.plan.lobbying,[file('US','oppose',3000)]);
 const veto=[];
 const guarded=N.delegate(g,b,budget,veto,50000000);
 assert(!guarded.lobbying);assert.match(veto[0].blocked,/cash/);
 const final=turn(g,budget);
 assert.equal(fees(final).advocacy,3000);
 assert.equal(final.banks[0].private.nation.lobbyLimit,3000);
 assert.equal(L.laws(final).last.US.oppose,3000);
});
test('Malformed lobbying, unsupported targets, stale dates, injected results, distress and legacy campaigns cannot file',()=>{
 const g=game(),f=file();
 for(const order of [null,'x',{},false,[],{...f,area:'DC'},{...f,stance:'pass'},{...f,spend:'1000'},
  {...f,spend:-1},{...f,vote:6},{...f,chance:100},{...f,passed:true}])
   assert(BW.validate(g,'p0',draft(order)),JSON.stringify(order));
 for(const p of [draft(f,f),{lobbying:{}},{lobbying:'US'},{lobbyLimit:7000},{lobbyLimit:null}])
   assert(BW.validate(g,'p0',p));
 const old=game({nation:false});
 assert(!old.national);assert(BW.validate(old,'p0',draft(f)));assert(BW.validate(old,'p0',{lobbyLimit:1000}));
 g.banks[0].distress=1;
 assert.match(BW.validate(g,'p0',draft(f)),/distress/);
 g.players[0].bank=null;
 assert.match(BW.validate(g,'p0',draft(f)),/Lead a bank/);
});
