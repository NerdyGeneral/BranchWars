/* Fixed overnight-style advances have a separate maturity register.
   Their face amount is already in debt. Only quoted interest enters profit. */
(function(root){
'use strict';
const {min,max,round,floor}=Math;
const lender='Port Sterling Clearing Bank';
const money=n=>'$'+n.toLocaleString('en-US');
const rows=b=>b.private?.advances||[];
const sum=(xs,f)=>xs.reduce((n,v)=>n+f(v),0);
const face=b=>sum(rows(b),x=>x.amount);
const ordinary=b=>max(0,b.debt-face(b));
const due=(g,b)=>rows(b).filter(x=>x.due<=g.month);
const flow=(g,b,p={})=>(p.advance||0)-sum(due(g,b),x=>x.amount);
const price=(g,b)=>round((g.baseRate+1.5+(b.distress?1:0)+(g.world?max(0,70-b.trust)*.06:0))*100)/100;
const limit=b=>max(250000,floor(.05*b.deposits+.35*max(0,b.equity)));
function status(g,b){
 const enabled=g.opts.covenants===true,line=limit(b),over=enabled?max(0,b.debt-line):0;
 const months=over?b.private?.breachMonths||0:0;
 return {enabled,line,over,months,penalty:months>=3?2:0};
}
function quote(g,b,amount=0){
 const fixed=price(g,b),s=status(g,b);
 const cap=g.world?max(0,min(floor(.85*b.securities+.45*b.loans)-b.debt,s.enabled?s.line-b.debt:Infinity)):min(250000,max(0,round(b.equity*1.5)-b.debt),s.enabled?max(0,s.line-b.debt):250000);
 const available=face(b)?0:floor(cap/10000)*10000;
 const interest=round(amount*fixed/1200);
 return {available,rate:fixed,interest,amount,due:g.month+1,total:amount+interest};
}
function validate(g,b,p={}){
 const state=status(g,b);
 if(state.over&&['borrow','invest','six','long'].includes(p.funding))return 'Funding limit exceeded. Repay debt or wait for recovery before borrowing or investing.';
 if(p.advance===undefined)return '';
 if(!Number.isSafeInteger(p.advance)||p.advance<10000||p.advance%10000)return 'Choose the amount in $10,000 increments.';
 if(face(b))return 'The existing clearing bank advance must settle before another draw.';
 if(p.funding==='borrow')return 'Choose a regular loan or a clearing bank advance for this month.';
 if(p.advance>quote(g,b).available)return 'Reduce the advance to fit the clearing bank limit.';
 return '';
}
// Economy combines these annual-dollar terms with the deposit cost, then
// divides once by 1,200. The fixed quote is rounded per contract at signing.
function interest(g,b){
 return ordinary(b)*(g.baseRate+3+(g.world?max(0,70-b.trust)*.08:0)-(root.Scale48?.level(b,'treasury')>=4?.5:0)+status(g,b).penalty)+1200*sum(due(g,b),x=>x.interest);
}
function close(g,b,p={},ctx){
 const signed=quote(g,b,p.advance||0);
 const maturing=due(g,b);
 if(!signed.amount&&!maturing.length)return;
 const remaining=rows(b).filter(x=>x.due>g.month);
 for(const x of maturing){
   b.debt-=x.amount;b.cash-=x.amount;
   ctx?.log?.(lender+' received '+money(x.amount)+' principal. '+money(x.interest)+' of interest is included in funding costs.',b.id,'funding');
 }
 if(signed.amount){
   const {amount,due,rate,interest}=signed;
   remaining.push({amount,due,rate,interest});
   b.cash+=amount;b.debt+=amount;
   ctx?.log?.(lender+' advanced '+money(amount)+' at month-end. '+money(amount+interest)+' is due in month '+due+'.',b.id,'funding');
 }
 b.private.advances=remaining;
}
function transfer(a,b){
 if(face(a)){
   b.private.advances=[...rows(b),...rows(a)].sort((x,y)=>x.due-y.due);
   delete a.private.advances;
 }
 if(a.private.breachMonths){
   b.private.breachMonths=max(a.private.breachMonths,b.private.breachMonths||0);
   delete a.private.breachMonths;
 }
}
function check(g,b,ctx){
 if(!g.opts.covenants)return;
 const s=status(g,b);
 if(!s.over){
   if(b.private.breachMonths)ctx.log('Debt is within the funding limit. The restrictions have ended.',b.id,'funding');
   delete b.private.breachMonths;return;
 }
 const n=b.private.breachMonths=s.months+1;
 ctx.log('Funding agreement · '+money(s.over)+' above the current limit. '+
   (n>=3?'Ordinary borrowing costs two extra annual points next month.':
    'Month '+n+' of 3 before the interest surcharge.')+' Repay debt before adding investments.',b.id,'risk');
}
function plans(g,b,p){
 const candidates=[
  ['protect','Protect liquidity','Pause automatic household and company lending, and allow Treasury sales within your budget.',
   {policy:{...p.policy,autoRetail:false,commercialBudget:0,autoTreasury:true}}],
  ['retain','Keep depositors','Set growth to 20%, retain 80% of service effort and raise the deposit rate by 0.25 points.',
   {policy:{...p.policy,growth:20,depositRate:min(12,round(((p.policy?.depositRate??b.policy.depositRate)+.25)*100)/100)},strategy:{...p.strategy,mix:80}}]
 ];
 if(ordinary(b))candidates.push(['repay','Pay down debt','Replace the Treasury order with a payment of up to $250,000.',{funding:'repay',advance:undefined}]);
 if(b.securities)candidates.push(['sell','Free up cash','Replace the Treasury order with a sale of up to $250,000. Fixed holdings can realize losses.',{funding:'sell'}]);
 const baseline=root.Outlook.estimate(g,b,p);
 return candidates.map(([id,name,info,patch])=>{
   const trial={...p,...patch},reason=root.Econ.validate(g,b,trial);
   const f=reason?baseline:root.Outlook.estimate(g,b,trial);
   return {id,name,info,patch,reason,margin:f.margin,profit:f.profit,change:f.margin-baseline.margin};
 });
}
// Keep undo entirely in this browser. A new month, player or conflicting edit
// invalidates the snapshot. Unrelated instructions remain untouched.
let undo=null;
const ticket=(g,b)=>[g.id,g.month,g.privateSeat,b.id].join('/');
const subset=(p,keys)=>Object.fromEntries(keys.map(k=>[k,p[k]]));
function stage(g,b,p,row){
 if(!row||row.reason)return;
 const keys=Object.keys(row.patch);
 undo={seat:ticket(g,b),keys,before:subset(p,keys),after:JSON.stringify(row.patch)};
 return row.patch;
}
function revert(g,b,p){
 if(!undo||undo.seat!==ticket(g,b))return;
 if(undo.after===JSON.stringify(subset(p,undo.keys)))return undo.before;
}
function render(g,b,p){
 const s=status(g,b),o=quote(g,b,p.advance),a=face(b),dueNow=sum(due(g,b),x=>x.amount+x.interest);
 const esc=root.UI.esc,amount=p.advance||0;
 const line=s.enabled?'<div class="hint '+(s.over?'alert':'')+'"><b>Funding limit · '+money(s.line)+'</b><p class="small">'+
   (s.over?'Pay down '+money(s.over)+' to get back within the limit. '+s.months+' consecutive months over. New voluntary borrowing and securities purchases are paused.':
    money(max(0,s.line-b.debt))+' remains before a breach.')+'</p>'+
   '<small>5% of deposits plus 35% of equity, with a $250,000 minimum. After three consecutive months over the limit, ordinary debt costs two extra annual percentage points until recovery.</small></div>':
   '<small>Funding limits are off for this campaign. Existing cash and capital rules still apply.</small>';
 const advance=a?'<div class="hint"><b>Outstanding advance · '+money(a)+'</b><p>Due this month including interest · '+money(dueNow)+'. Repayment is automatic. There is no renewal.</p></div>':
   '<div><div class="between"><label for="outsideAdvance">One-month advance</label><output id="advanceAmount" for="outsideAdvance">'+money(amount)+'</output></div>'+
   '<input type="range" style="width:100%" id="outsideAdvance" min="0" max="'+max(amount,o.available)+'" step="10000" value="'+amount+'" '+(o.available||amount?'':'disabled')+'>'+
   '<div class="between small"><span>Off</span><span>'+money(o.available)+' available</span></div></div>'+
   '<div class="hint"><b>'+o.rate.toFixed(2)+'% fixed annual rate</b><p class="small" id="advanceQuote">'+paymentText(o)+'</p></div>';
 const cards=plans(g,b,p).map(q=>'<div class="stack"><b>'+q.name+'</b><small>'+q.info+'</small>'+
   (q.reason?'<small class="bad">'+esc(q.reason)+'</small>':'<small>Projected cash above minimum · '+money(q.margin)+' ('+(q.change>0?'+':'')+money(q.change)+'). Profit · '+money(q.profit)+'.</small>'+
   '<button type="button" data-rescue="'+q.id+'">Stage '+q.name.toLowerCase()+'</button>')+'</div>').join('');
 return '<div class="g2 top"><section class="panel stack"><h3>'+lender+'</h3><p class="small">Get cash at month-end. It cannot fund today’s bids or purchases. A shortfall at repayment may trigger emergency borrowing.</p>'+advance+line+
   '</section><section class="panel stack"><div class="between"><h3>Recovery options</h3>'+
   (revert(g,b,p)?'<button type="button" data-rescue="undo">Undo recovery plan</button>':'')+'</div>'+
   '<small>Preview a change before staging it. Estimates include this month’s customer movement and automatic loans. You can undo the change until you edit the same settings or leave this session.</small>'+
   '<section class="art45" id="recoveryChoices"><h4>Compare plans</h4><div class="stack top">'+cards+'</div></section></section></div>';
}
function paymentText(o){
 return 'Month '+o.due+' repayment · '+money(o.total)+' including '+money(o.interest)+' interest.';
}
function bind(g,b,p,change){
 const slider=document.getElementById('outsideAdvance');
 if(slider){
   slider.oninput=()=>{
      document.getElementById('advanceAmount').textContent=money(+slider.value);
      document.getElementById('advanceQuote').textContent=paymentText(quote(g,b,+slider.value));
   };
   slider.onchange=()=>{
      const advance=+slider.value||undefined;
      const issue=advance&&validate(g,b,{...p,advance});
      if(issue){root.UI.toast(issue);slider.value=p.advance||0;slider.oninput();return}
      change({advance});
      document.getElementById('outsideAdvance')?.focus({preventScroll:true});
   };
 }
 for(const btn of document.querySelectorAll('[data-rescue]'))btn.onclick=()=>{
   const id=btn.dataset.rescue;
   const patch=id==='undo'?revert(g,b,p):stage(g,b,p,plans(g,b,p).find(x=>x.id===id));
   if(!patch)return;
   if(id==='undo')undo=null;
   change(patch);
 };
}
root.Recovery={ordinary,face,flow,quote,interest,validate,close,check,transfer,status,plans,stage,revert,render,bind};
})(globalThis);
