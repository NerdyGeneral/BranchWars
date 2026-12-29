'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['economy','industry','core','products-ui'])require('../src/'+file+'.js');
const {BW,Products:P,ProductsUI,Econ}=globalThis;
const game=opts=>BW.create({mode:'pass',humans:3,contest:'sandbox',boardCalls:'off',boomtowns:true,...opts});
const turn=(g,products={},policy={})=>BW.settle(g,{p0:{products,policy},p1:{},p2:{}});
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
const lineup=['cashback','lowRate','premium'];

function checkStatement(before,after){
  const b=after.banks[0],r=b.products.statement,rows=Object.values(r.lineup);
  assert.equal(r.opening,before.banks[0].household.cards);
  assert.equal(r.closing,r.opening+r.financed-r.paid-r.refund-r.loss);
  assert.equal(b.household.cards,r.closing);
  assert.equal(r.cleared,r.purchases-r.reversed);
  assert.equal(r.cleared,r.paidInFull+r.financed+r.partnerFunded);
  assert.equal(r.financed+r.declined,r.eligible);
  assert.equal(r.costs,r.support+r.rewards);
  assert.equal(r.net,r.fees+r.interest-r.rewards-r.loss-r.support);
  for(const k of ['fees','rewards','purchases','cleared','financed','declined'])assert.equal(r[k],sum(rows,x=>x[k]));
  assert.equal(b.cash+b.securities+b.loans,b.equity+b.debt+b.deposits);
  for(const d of after.districts)assert.equal(d.loans[b.id],sum(Object.values(b.private.book[d.id]),x=>x.principal));
  return r;
}

test('Opening credit comes from active accounts and stays within inherited assets',()=>{
  for(const opts of [{},{scenario:'founder'},{scenario:'sandbox',capital:250000,cities:4},{productRules:'classic'}]){
    const g=game(opts),b=g.banks[0],s=b.products;
    assert.equal(P.reserveShare(g,b),0);
    assert.equal(P.shares(s).at(-1),0);
    const principal=Math.min(s.cardCap,6*P.cardTerms(g,b,s).eligible);
    assert.equal(b.household.cards,principal);
    assert.equal(sum(Object.values(b.household),n=>n),sum(g.districts,d=>d.loans[b.id]));
    assert.equal(b.cash+b.securities+b.loans,b.equity+b.debt+b.deposits);
    const copy=structuredClone(b.private.book);
    Econ.upgrade(g);
    assert.deepEqual(b.private.book,copy);
  }
  const old=game({boomtowns:false}),b=old.banks[0];
  delete old.opts.boomtowns;
  assert.equal(P.reserveShare(old,b),8);
  assert.equal(P.shares(b.products).at(-1),8);
  assert.ok(P.validate(old,b,{products:{cardOffers:['premium']}}));
  assert.ok(P.validate(old,b,{products:{cardCap:5000}}));
  assert.equal(turn(old).banks[0].products.statement.lineup,undefined);
});

test('Any nonempty lineup is valid, splits a single customer pool and preserves forecasts',()=>{
  const g=game(),b=g.banks[0],before=structuredClone(g);
  for(const cardOffers of [null,[],[false],['cashback','cashback'],['student'],['constructor'],'lowRate']){
    assert.ok(BW.validate(g,'p0',{products:{cardOffers}}));
  }
  for(const cardCap of [-1,1.1,50000001,'1000',true,null])assert.ok(BW.validate(g,'p0',{products:{cardCap}}));
  const cases=[];
  for(let mask=1;mask<=7;mask++){
    const cardOffers=lineup.filter((_,i)=>mask&(1<<i)),products={cardOffers:[...cardOffers].reverse()};
    assert.equal(BW.validate(g,'p0',{products}),'');
    const preview=P.effects(g,b,{products}).cardStatement;
    assert.equal(sum(Object.values(preview.lineup),x=>x.accounts),b.products.accounts);
    const h=turn(g,products),r=checkStatement(g,h);
    assert.deepEqual(Object.keys(r.lineup),cardOffers);
    assert.equal(r.cleared,preview.cleared);
    assert.equal(r.rewards>0,cardOffers.includes('cashback'));
    assert.equal(r.opening,b.household.cards);
    cases[mask]=r;
  }
  assert.ok(cases[2].apr<cases[1].apr);
  assert.ok(cases[2].eligible>cases[1].eligible);
  assert.ok(cases[4].fees>cases[1].fees);
  assert.ok(cases[4].support>cases[1].support);
  assert.deepEqual(g,before);
});

test('Premium earns a $48 annual fee in $4 monthly installments on opening accounts only',()=>{
  const g=game();
  for(const cards of ['issued','partner','off']){
    const h=turn(g,{cards,cardOffers:lineup}),r=checkStatement(g,h);
    const premium=r.lineup.premium;
    assert.equal(r.accountFees,premium.accounts*4);
    assert.equal(r.accountFees>0,cards!=='off');
    assert.equal(r.fees,r.accountFees+sum(Object.values(r.lineup),x=>Math.round(x.cleared*x.fee)));
    assert.equal(premium.fees,premium.accountFees+Math.round(premium.cleared*premium.fee));
  }
  const h=turn(g,{cardOffers:['premium']});
  assert.equal(h.banks[0].products.statement.accountFees,g.banks[0].products.accounts*4);
});

test('Repayments reopen the cap. Lowering the cap never erases existing loans',()=>{
  const g=game(),b=g.banks[0],cap=b.household.cards;
  const closed=checkStatement(g,turn(g,{cardCap:0}));
  assert.equal(closed.financed,0);
  assert.ok(closed.closing>0&&closed.declined>0);
  const refilled=checkStatement(g,turn(g,{cardCap:cap}));
  assert.equal(refilled.closing,cap);
  assert.equal(refilled.financed,refilled.paid+refilled.refund+refilled.loss);
  assert.equal(refilled.cleared-closed.cleared,refilled.financed);
  assert.ok(refilled.fees>closed.fees);
  assert.ok(refilled.rewards>closed.rewards);
  assert.equal(refilled.interest,closed.interest);
});

test('Only funded card draws use processing capacity and cash, independently of term loan demand',()=>{
  const g=game(),policy={growth:0,retailBudget:1234};
  const h=turn(g,{},policy),no=turn(g,{cardCap:0},policy);
  const r=checkStatement(g,h),blocked=checkStatement(g,no),b=h.banks[0],other=no.banks[0];
  assert.equal(b.private.processing.requested,r.eligible);
  assert.equal(b.private.processing.amount,1234);
  assert.equal(r.financed,1234);
  assert.equal(other.private.processing.amount,0);
  assert.equal(b.loans-other.loans,r.financed);
  assert.equal(b.profit-other.profit,r.net-blocked.net);
  assert.equal(b.cash-other.cash,r.net-blocked.net-r.financed);
  for(const block of [{autoRetail:false},{lending:0},{retailBudget:0}]){
    assert.equal(checkStatement(g,turn(g,{},block)).financed,0);
  }
  const shared=turn(g,{},{growth:100,retailBudget:10000}),mix=checkStatement(g,shared);
  assert.ok(mix.financed>0&&mix.financed<10000);
  assert.equal(shared.banks[0].private.processing.amount,10000);
});

test('Partner and off programs continue servicing old principal without funding new debt',()=>{
  const g=game(),h=turn(g,{cards:'partner',cardOffers:lineup});
  const partner=checkStatement(g,h);
  assert.ok(partner.partnerFunded>0&&partner.fees>0&&partner.interest>0);
  assert.equal(partner.financed,0);
  assert.ok(partner.closing<partner.opening);
  const off=checkStatement(h,turn(h,{cards:'off'}));
  assert.ok(off.interest>0&&off.paid>0);
  for(const k of ['fees','costs','purchases','cleared','financed','rewards','partnerFunded'])assert.equal(off[k],0);
});

test('Local partnerships boost only Cashback intake. Paused intake leaves existing spending active',()=>{
  const g=game(),b=g.banks[0],s=b.products;
  const flow=(cardOffers,cardIntake='steady')=>P.clientFlow(g,b,{...s,cardOffers,cardIntake}).accounts;
  const base=flow(['cashback']),other=flow(['lowRate']),paused=flow(lineup,'pause');
  b.private.localRewards=4;
  assert.ok(flow(['cashback'])>base);
  assert.equal(flow(['lowRate']),other);
  assert.equal(flow(lineup,'pause'),paused);
  const r=checkStatement(g,turn(g,{cardIntake:'pause'}));
  assert.equal(r.local,4);
  assert.ok(r.cleared>0);
});

test('Cards page shows limit, costs and selected offers. Loan mix omits the old reserved share',()=>{
  globalThis.UI={money:String,esc:String};
  const g=turn(game(),{cardOffers:lineup}),b=g.banks[0];
  const html=ProductsUI.render(g,b,{},'cards');
  for(const k of lineup)assert.ok(html.includes('data-card-offer="'+k+'"'));
  for(const label of ['Used today','Free today','Monthly contribution','Rewards','Results by card','Credit losses','Cleared purchases','Premium account fees','$48 a year'])assert.ok(html.includes(label));
  assert.doesNotMatch(ProductsUI.render(g,b,{},'loans'),/Cards may use up to/);
});
