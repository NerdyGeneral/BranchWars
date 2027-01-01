/* Securities are carried at par. Only realized differences enter profit. */
(function(root){
'use strict';
const {round,min,max}=Math;
const tranches=b=>b.private?.ladder||[];
const balances=b=>tranches(b).reduce((s,x)=>s+x.face,0);
const coupon=(g,months)=>round((g.baseRate+(months===6?.15:.55))*100)/100;
const price=(x,rate,m)=>round(x.face*(1+(x.coupon-rate)*max(0,x.due-m)/1200));
function delta(b,rates){
 return (root.Scale48?.level(b,'treasury')>=1?b.securities*.1/1200:0)+tranches(b).reduce((s,x)=>s+x.face*(x.coupon-rates),0)/1200;
}
const hedged=b=>root.Scale48?.level(b,'treasury')>=3;
function shock(g,b,p={},change=0){
 const rate=g.baseRate+change;
 const variable=b.securities-balances(b);
 const value=tranches(b).reduce((s,x)=>s+price(x,rate,g.month),variable);
 return {value,effect:round((variable-Recovery.ordinary(b))*change/1200),gain:value-b.securities};
}
function sale(g,b,face,commit=false){
 const variable=max(0,b.securities-balances(b));
 let left=max(0,face-variable),diff=0;
 for(const x of tranches(b)){
   if(!left)break;
   const take=min(left,x.face);
   diff+=price({...x,face:take},g.baseRate,g.month)-take;
   left-=take;
   if(commit)x.face-=take;
 }
 if(commit&&b.private.ladder)b.private.ladder=tranches(b).filter(x=>x.face>0);
 return diff<0&&hedged(b)?round(diff*.6):diff;
}
function init(g,b,p,ctx){
 const kind=Econ.funding(p),amount=p.trade?.amount??250000,term=kind==='six'?6:kind==='long'?24:0;
 if(kind==='sell'){
   const diff=sale(g,b,min(amount,b.securities),true);
   // Realized value reaches cash through profit once.
   b.income.interest+=diff;
   if(diff)ctx.log('Early sale realized '+(diff>0?'a gain of ':'a loss of ')+'$'+Math.abs(diff).toLocaleString('en-US')+'.',b.id,'funding');
 }
 if(term){
   const ledger=b.private.ladder??=[];
   ledger.push({face:amount,coupon:coupon(g,term),due:g.month+term});
   ledger.sort((a,z)=>a.due-z.due);
 }
}
function mature(g,b,ctx){
 const due=tranches(b).filter(x=>x.due<=g.month).reduce((n,x)=>n+x.face,0);
 if(due){
   b.private.ladder=tranches(b).filter(x=>x.due>g.month);
   b.securities-=due;b.cash+=due;
   ctx.log('Treasury received $'+due.toLocaleString('en-US')+' at maturity. Principal has returned to cash.',b.id,'funding');
 }
}
// A stress scenario on the opening book, before other monthly instructions.
function withdrawal(g,b,p={},share=10,change=0){
 const policy=Econ.control(b,p);
 const out=round(b.deposits*share/100);
 const floor=Math.ceil((b.deposits-out)*policy.reserve/100);
 const gap=max(0,floor-b.cash+out);
 const face=policy.autoTreasury?min(gap,b.securities,policy.treasuryBudget??5000000):0;
 const diff=sale({...g,baseRate:g.baseRate+change},b,face);
 return {out,floor,face,diff,headroom:b.cash-out+face+diff-floor};
}
function transfer(a,b){
 if(!tranches(a).length)return;
 b.private.ladder=[...tranches(b),...tranches(a)].sort((x,y)=>x.due-y.due);
 a.private.ladder=[];
}
function forecast(g,b,p){
 const temp={...b,private:{...b.private,ladder:tranches(b).map(x=>({...x}))},income:{interest:0}};
 init(g,temp,p,{log(){}});
 const kind=Econ.funding(p),amount=p.trade?.amount??250000;
 const next=b.securities+(['invest','long','six'].includes(kind)?amount:kind==='sell'?-min(b.securities,amount):0);
 const face=tranches(temp).filter(x=>x.due<=g.month).reduce((n,x)=>n+x.face,0);
 mature(g,temp,{log(){}});
 return {income:temp.income.interest+(next-face)*g.baseRate/1200+delta(temp,g.baseRate),face,closing:next-face};
}
// A standing target, in share of deposits. Purchases only use cash above the
// reserve plus a 2% cushion, so the order cannot cause a shortfall.
function steer(g,b,state,reserve,p={},ctx=null){
 const q=Scale48.config(b,p,'treasury');
 if(!q.auto)return 0;
 const want=round(state.deposits*q.target/100),gap=want-state.securities,spare=max(0,round(state.cash-reserve-state.deposits*.02));
 if(gap>0){
   const buy=min(gap,spare);
   if(buy<1000)return 0;
   const months=Scale48.terms[q.term].months;
   if(ctx){
     if(months)(b.private.ladder??=[]).push({face:buy,coupon:coupon(g,months),due:g.month+months}),b.private.ladder.sort((a,z)=>a.due-z.due);
     ctx.log('Treasury invested '+Scale48.cash(buy)+' toward your '+q.target+'% target.',b.id,'funding');
   }
   return buy;
 }
 // Only floating bills are sold, at face value. Fixed notes run to maturity.
 const bills=max(0,b.securities-balances(b)),over=-gap;
 const cut=min(over,bills);
 if(cut<max(1000,want*.02))return 0;
 if(ctx)ctx.log('Treasury sold '+Scale48.cash(cut)+' of bills to return to your '+q.target+'% target.',b.id,'funding');
 return -cut;
}
root.Treasury={steer,init,delta,mature,sale,forecast,transfer,coupon,shock,withdrawal,tranches,balances};
})(globalThis);
