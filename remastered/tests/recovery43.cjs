'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const k of ['recovery','economy','industry','core'])require('../src/'+k+'.js');
const {BW,Econ,Recovery:R}=globalThis;
const game=(covenants=false)=>BW.create({mode:'pass',banks:3,maxBanks:3,humans:3,duration:0,goals:[],covenants});
const play=(g,p={},other={})=>BW.settle(g,{p0:p,p1:other,p2:{}});
const check=b=>assert.equal(b.cash+b.loans+b.securities,b.deposits+b.debt+b.equity);
const cash=n=>'$'+n.toLocaleString('en-US');
test('Advance pricing and debt limits reject malformed, excess and conflicting orders',()=>{
 const g=game(),b=g.banks[0];
 for(const n of [-1,0,5000,49000,260000,100000.5,{},'250000',true,null]){
   assert.ok(R.validate(g,b,{advance:n}));
 }
 assert.equal(R.validate(g,b,{advance:250000}),'');
 assert.ok(R.validate(g,b,{advance:250000,funding:'borrow'}));
 const copy={...b,equity:75000};
 assert.equal(R.quote(g,copy).available,110000);
 const q=R.quote(g,b,250000);
 assert.equal(q.interest,Math.round(q.rate*250000/1200));
 assert.equal(q.due,g.month+1);
});
test('Term debt and covenant sanctions apply only once, without disclosing another seat’s advance',()=>{
 const g=game(),b=g.banks[0],log=[];
 g.opts.covenants=true;
 const ctx={log:(...args)=>log.push(args)};
 b.cash+=R.status(g,b).line+150000;b.debt+=R.status(g,b).line+150000;
 for(let m=0;m<3;m++){
   R.check(g,b,ctx);
   assert.equal(b.private.breachMonths,m+1);g.month++;
 }
 assert.equal(R.status(g,b).penalty,2);
 assert.ok(R.validate(g,b,{funding:'invest'}));
 assert.ok(R.validate(g,b,{advance:50000}));
 assert.equal(R.validate(g,b,{funding:'repay'}),'');
 assert.equal(R.interest(g,b),b.debt*(g.baseRate+5));
 b.debt-=150000;b.cash-=150000;R.check(g,b,ctx);
 assert.equal(R.status(g,b).penalty,0);
 assert.ok(log.at(-1)[0].includes('restrictions have ended'));
 check(b);
});
test('Recovery plans restore the prior instructions and guard the next executive’s draft',()=>{
 const g=game(),b=g.banks[0],p={policy:{growth:45},funding:'sell',strategy:{mix:10}};
 const prior=structuredClone(p);
 const list=R.plans(g,b,p);
 assert.deepEqual(p,prior);
 const row=list.find(x=>x.id==='retain');
 assert.equal(row.reason,'');
 const patch=R.stage(g,b,p,row),after={...p,...patch};
 assert.equal(after.policy.growth,20);
 assert.equal(after.strategy.mix,80);
 assert.deepEqual({...after,...R.revert(g,b,after)},prior);
 assert.equal(R.revert(g,g.banks[1],after),undefined);
 assert.equal(R.revert({...g,month:g.month+1},b,after),undefined);
 assert.equal(R.revert(g,b,{...after,policy:{growth:25}}),undefined);
 globalThis.UI={money:cash,esc:String};
 assert.match(R.render(g,b,after),/Undo recovery plan/);
 assert.doesNotMatch(R.render(g,b,after),/NaN|undefined/);
});
test('One-month cash posts at close, carries its own rate and repays automatically in the next month',()=>{
 const g=game(),b=g.banks[0],p={advance:250000},quote=R.quote(g,b,p.advance);
 assert.equal(BW.validate(g,'p0',p),'');
 assert.ok(BW.validate(g,'p0',{advance:260000}));
 assert.equal(Econ.forecast(g,b,p).cash-Econ.forecast(g,b).cash,p.advance);
 const plain=play(g),loan=play(g,p),x=loan.banks[0],a=plain.banks[0];
 assert.equal(x.debt-a.debt,p.advance);assert.equal(x.cash-a.cash,p.advance);
 assert.equal(x.loans,a.loans);assert.equal(x.profit,a.profit);
 assert.equal(R.ordinary(x),a.debt);
 assert.ok(BW.validate(loan,'p0',p));
 assert.equal(BW.view(loan,'p1').banks[0].private,undefined);
 assert.equal(R.flow(loan,x,{}),-250000);
 const baseline=play(plain),mature=play(loan),z=mature.banks[0];
 assert.equal(z.debt,baseline.banks[0].debt);assert.equal(R.face(z),0);
 assert.equal(z.income.funding-baseline.banks[0].income.funding,quote.interest);
 assert.equal(z.profit,baseline.banks[0].profit-quote.interest);check(x);check(z);
 assert.deepEqual(play(loan),play(JSON.parse(JSON.stringify(loan))));
});
test('Acquiring a bank carries both signed clearing-bank advances to the buyer',()=>{
 const g=play(game(),{advance:50000},{advance:120000});
 const a=g.banks[0],b=g.banks[1],debt=a.debt+b.debt;
 assert.ok(Econ.transfer(g,a.id,b.id,{type:'bank'}));
 assert.equal(b.debt,debt);assert.equal(R.face(b),170000);assert.equal(R.face(a),0);
 check(b);assert.equal(R.flow(g,b),-170000);
});
