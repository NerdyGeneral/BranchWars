/* Shared comparison, risk and reporting views. No simulation or orders live here. */
globalThis.createPlanningUI=function(UI){
'use strict';

const {min,max,ceil}=Math;
const {esc,money,pct,short,btn,kv,nfmt,icon,sel}=UI;
const signed=(n,fmt=money)=>n>0?'+'+fmt(n):fmt(n);
const pp=n=>(n>0?'+':'')+n.toFixed(2)+' pp';
const mood=(n,flip=false)=>!n?'':(n>0)!==flip?'pos45':'neg45';
const difference=(v,format=money,flip=false)=>`<b class="${mood(v,flip)}">${signed(v,format)}</b>`;
let book=null;
function read(g,b,plan={},months=1){
 if(!book||book.g!==g||book.b!==b)book={g,b};
 const key=JSON.stringify(plan),base=key==='{}',label=base?'standing':'live';
 const cached=book[label];
 if(cached?.key===key&&cached.months>=months)return cached.report;
 const report=Outlook.project(g,b,plan,months);
 book[label]={key,months,report};
 return report;
}
function row(report){return report.expected?.[0]||report.committed}
function controls(span,scenario){
 const option=(type,key,text,active)=>`<button data-act="${type}:${key}" aria-pressed="${active}">${text}</button>`;
 return `<div class="selectors45">
 <div class="choices45" role="group" aria-label="Forecast period">${option('horizon',1,'This month',span===1)+option('horizon',3,'3 months',span===3)}</div>
 <div class="choices45" role="group" aria-label="Scenario">${option('scenario','expected','Expected',scenario==='expected')+option('scenario','downside','Downside',scenario==='downside')}</div></div>`;
}
function assumption(report,scenario){
 const {count,share,active,withdrawal}=report.assumptions;
 return `<div class="assumptions45"><strong>${scenario==='downside'?'Downside':'Expected'} assumptions</strong>
 ${scenario==='downside'?`1.5× credit losses and ${withdrawal?money(withdrawal)+' withdrawn once by your largest company depositor':'no company balance to withdraw'}. `:''}
 ${pct(100*share)} of eligible bids by value using ${count?'your last '+count+' decided bids over up to three months':'an equal split across '+active+' active banks until bids settle'}.
 Scheduled repayments and automatic orders follow your current plan. Customer estimates use your offer, public rival strength, 2.9% turnover at rivals and $6,800 per new household before product adjustments. Future company requests, ownership deals and personal funds are excluded.${report.expected?.[0]?.businesses?.network!=null?' Managed branches use current competition. Purchases assume a win. Brand bids earn nothing until awarded. New cards start spending next month.':''}</div>`;
}
function lossMessage(q){
 const before=q.profit+q.cost;
 if(before>=0)return `Projects cost ${money(q.cost)} against ${money(before)} of profit before projects.`;
 const costs=[['Payroll',q.income.payroll],['Funding',q.income.funding],['Operations',q.income.overhead],['Loan losses',q.income.losses]];
 const [label,largest]=costs.sort((a,z)=>z[1]-a[1])[0];
 return `${q.cost?'Before projects, costs':'Costs'} exceed income by ${money(-before)}. ${label} is the largest expense at ${money(largest)}.`;
}
function income(g,b,report){
 const expected=report.expected?.[0],down=report.downside?.[0];
 const columns=[{label:g.month===1?'Opening':'M'+(g.month-1)+' actual',row:{income:b.income,profit:b.profit}}];
 if(expected&&!g.over)columns.push({label:'Expected',row:expected},{label:'Downside',row:down});
 const lines=[['Interest','interest'],['Fees','fees'],['Funding','funding'],['Payroll','payroll'],['Operations','overhead'],
   ['Credit losses','losses'],['Before projects','before'],['Projects','projects'],['Net profit','profit']];
 const figure=(row,k)=>k==='profit'?row.profit:k==='before'?row.profit+row.income.projects:
   k==='fees'||k==='interest'?row.income[k]:-row.income[k];
 return `<div class="stack"><h3>Income statement</h3>
 <div class="numbers45"><table class="table45 income45">
 <thead><tr><th>Bank</th>${columns.map(x=>`<th>${x.label}</th>`).join('')}</tr></thead>
 <tbody>${lines.map(([name,k])=>`<tr><th>${name}</th>${columns.map(({row})=>{
   const n=figure(row,k);
   return `<td class="${k==='profit'||k==='before'?mood(n):''}">${money(n)}</td>`;
 }).join('')}</tr>`).join('')}</tbody></table></div>
 ${expected?.profit<0&&!g.over?`<div class="hint alert">${lossMessage(expected)}</div>`:''}
 <small>Borrowing and loan principal move cash. Only interest, fees and expenses affect profit.</small></div>`;
}
function risk(g,b,report,compact=false){
 if(report.error)return `<div class="danger45">${esc(report.error)}</div>`;
 const e=row(report),down=report.downside?.[0],issues=[],sandbox=g.opts.contest==='sandbox';
 const add=(label,to,text)=>issues.push(`<div><span>${esc(label)}</span>${btn(to,text,'flat')}</div>`);
 if(e.distress||b.distress){
   const reasons=e.warnings;
   const count=sandbox?'Sandbox · no receivership':`Distress ${b.distress}/3 → ${e.distress}/3`;
   add(count+' · '+(reasons.join(', ')||'a clear close resets the count')+(e.distress>=3&&!sandbox?' · Receivership likely':''),'page:compliance','Recovery');
 }else if(e.compliance>=80)add('Risk '+e.compliance+'/100 · new lending freezes at 80','page:compliance','Risk');
 else if(e.capital<8)add('Capital '+pct(e.capital)+' · below the 8% lending buffer','pane:loans','Loan mix');
 if(e.margin<0||e.emergency||e.sold)add(e.emergency?'Emergency funds '+money(e.emergency):e.sold?'Automatic securities sale '+money(e.sold):money(-e.margin)+' below reserve','pane:treasury','Funding');
 if(e.profit<0&&!compact)add(lossMessage(e),'pane:accounts','Statements');
 if(down?.distress>e.distress||(!e.emergency&&down?.emergency))add('Downside · '+(down.distress>e.distress?down.warnings.join(', '):money(down.emergency)+' emergency funds'),'page:compare','Compare');
 if(!issues.length)return '';
 return `<div class="danger45">${issues.slice(0,compact?1:undefined).join('')}</div>`;
}
// Keep the most important exception on a fixed surface, including while
// returning from Review or scrolling the map on a small screen.
function urgent(g,b,plan,includePurchases=true){
 if(!b||g.over)return '';
 const r=read(g,b,plan),v=row(r),d=r.downside?.[0];
 const line=(msg,to,label,when='forecast')=>`<div class="urgent46"><span><b>M${g.month} ${when}</b> · ${esc(msg)}</span>${btn(to,label)}</div>`;
 if(r.error)return line(r.error,'review','Review','plan');
 if(v.distress>=3&&g.opts.contest!=='sandbox')return line('Receivership likely','page:compliance','Recovery');
 if(v.emergency)return line('Emergency funds '+money(v.emergency),'jump45:reserve','Funding');
 if(v.margin<0)return line(money(-v.margin)+' below reserve','jump45:reserve','Funding');
 if(v.distress)return line((g.opts.contest==='sandbox'?'Sandbox distress':'Distress '+v.distress+'/3')+' · '+(v.warnings[0]||'check controls'),'page:compliance','Recovery');
 if(v.sold)return line('Automatic sale '+money(v.sold),'jump45:reserve','Funding');
 if(v.compliance>=80)return line('Risk '+v.compliance+'/100 freezes lending','page:compliance','Risk');
 if(v.capital<8)return line('Capital '+pct(v.capital)+' limits lending','pane:loans','Loan mix');
 if(d?.emergency||d?.distress>v.distress)return line(d.emergency?'Emergency funds '+money(d.emergency):d.warnings[0]||'Distress warning','page:compare','Compare','downside');
 if(v.profit<0){
   const loss='Loss '+money(-v.profit);
   if(v.cost&&v.profit+v.cost>=0){
     // The fixed profit control already displays this one-off loss while
     // editing. Keep the cost explanation on Map and Review, without
     // resizing the workspace for every technology or project selection.
     if(!includePurchases)return '';
     const works=Works.schedule(b,plan).list;
     if(works.some(q=>q.type==='payments'&&!q.paused))return line(loss+' after projects','pane:payments','Payments');
     if(plan.products?.wealth)return line(loss+' after projects','jump45:wealth','Wealth');
     if(plan.invest||plan.platform)return line(loss+' after projects','upgrades','Projects');
     if(works.some(q=>!q.paused))return line(loss+' after projects','queue45','Projects');
   }
   return line(loss,'pane:accounts','Statements');
 }
 return '';
}
function quick(g,b,plan){
 const r=read(g,b,plan),v=row(r);
 if(r.error)return '<small>Check your draft before comparing.</small>';
 const m=(a,k,n,loss=false)=>`<button data-act="${a}" class="${loss?'loss45':''}"><span>${k}</span><b>${n}</b></button>`;
 const period='M'+g.month+' est. <br class="phoneBreak46">';
 return `<div class="live45" aria-label="Expected at month ${g.month} close">${m('page:compare',period+'profit',money(v.profit),v.profit<0)}${m('pane:treasury',period+'above reserve',short(v.margin))}${m('page:compliance',period+'capital',pct(v.capital))}${m('page:compliance',period+'risk',v.compliance+'/100')}${m('pane:processing','Retail capacity · now',short(r.limits.room))}</div>`;
}
function priceImpact(g,b,plan){
 const prior=read(g,b).expected?.[0],live=read(g,b,plan).expected?.[0];
 return prior&&live?`<span>M${g.month} expected profit vs. standing</span>${difference(live.profit-prior.profit)}`:'Check plan before comparing.';
}
function compareTable(g,b,plan,span=1,scenario='expected',compact=false){
 const base=read(g,b,{},span),live=read(g,b,plan,span);
 if(live.error||base.error)return risk(g,b,live.error?live:base);
 const prior=base[scenario].slice(0,span),next=live[scenario].slice(0,span);
 const n=min(prior.length,next.length),p=prior[n-1],v=next[n-1];
 const total=(arr,key)=>arr.slice(0,n).reduce((s,q)=>s+key(q),0);
 const t=(name,a,c,fmt=money,flip=false)=>{
   const x=c-a;
   return `<tr><th scope="row">${name}</th><td>${fmt(a)}</td><td><b>${fmt(c)}</b></td><td class="${flip===null?'':mood(x,flip)}">${fmt===pct?pp(x):signed(x,fmt)}</td></tr>`;
 };
 const flow=(label,fn,flip=false)=>t(label,total(prior,fn),total(next,fn),money,flip);
 const rows=[
   t(n===1?'Net profit':n+'-month profit total',p.cumulative,v.cumulative),
   t('Above reserve',p.margin,v.margin),
   t('Capital ratio',p.capital,v.capital,pct),
   flow('Funding cost',q=>q.income.funding,true),
   flow('Household deposits, net',q=>q.households),
   t('Loan growth',p.loans-b.loans,v.loans-b.loans,money,null)];
 if(!compact)rows.push(t('Closing cash',p.cash,v.cash),t('Lowest surplus',p.lowest,v.lowest),
   t('Deposits',p.deposits,v.deposits),t('Loans',p.loans,v.loans,money,null),t('Borrowing',p.debt,v.debt,money,true),
   flow('Interest earned',q=>q.income.interest),flow('Fees',q=>q.income.fees),flow('Staff costs',q=>q.income.payroll,true),
   flow('Operations',q=>q.income.overhead,true),flow('Credit losses',q=>q.income.losses,true),flow('Projects',q=>q.cost,true),
   flow('Of which automatic',q=>q.managers,true),flow('Principal returned',q=>q.principal,null),
   flow('Household loans & cards',q=>q.routine,null),flow('Business & other awards',q=>q.bids,null),
   flow('Emergency borrowing',q=>q.emergency,true),t('Compliance risk',p.compliance,v.compliance,nfmt,true));
 return `<div class="numbers45"><table class="table45 compare45">
 <thead><tr><th>${n===1?'M'+v.month:'Through M'+v.month}</th><th>Standing</th><th>Live plan</th><th>Change</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
 ${n<span?`<p class="hint">Comparison ends in month ${v.month} at the campaign deadline or a projected receivership.</p>`:''}`;
}
function capacity(g,b,report){
 const l=report.limits;
 return `<section class="panel stack"><div class="between"><h3>What can I lend?</h3>${btn('pane:delegation','Budgets','flat')}</div>
 <div>${kv('Cash now',money(b.cash))+kv('Required reserve',money(l.reserve))+kv('Above reserve',money(l.above))+
 kv('Automatic bid cushion',money(l.cushion))+kv('Manager spending cushion',money(l.managerFloor))}</div>
 <small>These cushions protect separate decisions. A direct bid can use the bidding cushion. The reserve still applies.</small>
 <div class="accent45"><small>Household capacity · ${l.reason}</small><strong>${money(l.room)}</strong></div>
 <div>${l.limits.map(([k,v])=>kv(k+(k==='Processing slots'?' · '+l.slots+' free':''),money(v))).join('')}</div>
 <small>Opening limits after planned costs and bids. Business awards and card debt share this capacity.</small></section>`;
}
function businessTable(g,base,next,joined=false){
 if(!base||!next)return '';
 const labels=[['payments','Processing','jump45:fees'],['cards','Cards','jump45:interchange'],['advice','Bank advice','jump45:wealth']];
 if(g.opts.nation&&Number.isFinite(next.network))labels.push(['network','Branches & ads','atlas:ledger']);
 if(joined){
   if(Number.isFinite(next.insurance))labels.push(['insurance','Insurance','pane:insurance']);
   if(Number.isFinite(next.firm))labels.push(['firm','Investment firm','pane:investment']);
 }
 return `<section class="panel stack divisionStatement46">
 <div class="between"><h3>${joined?'Division results':'Bank divisions'}</h3>${btn('pane:overview','Divisions','flat')}</div>
 <div class="numbers45"><table class="table45"><thead><tr><th>Contribution</th><th>${joined?'Expected':'Standing'}</th><th>${joined?'Actual':'Live plan'}</th><th>Change</th></tr></thead>
 <tbody>${labels.map(([k,title,to])=>{
   const got=Number.isFinite(base[k]);
   return `<tr><th>${btn(to,title,'flat')}</th><td>${got?money(base[k]):'—'}</td><td>${money(next[k])}</td>
   <td>${got?difference(next[k]-base[k]):'—'}</td></tr>`;
 }).join('')}</tbody></table></div>
 ${joined?`<small>Card fees include ${money(next.interchange)} interchange and ${money(next.referrals)} referrals.${next.brands?' New brand wins · '+next.brands+'.':''}${Number.isFinite(next.parent)?' Parent closing cash '+money(next.parent)+'.':''}</small>`:''}
 <small>${joined?'Choose a business to open its latest statement. Insurance and investment results belong to the parent.':
   'Period totals on current merchants and signed brands. Future deals and parent operations are excluded.'} Processing includes allocated salaries and equipment. Setup and construction are separate. These amounts are already included in their respective accounts.</small></section>`;
}
function compare(g,b,plan,span,scenario){
 const r=read(g,b,plan,span),base=read(g,b,{},span);
 if(r.error||base.error)return risk(g,b,r.error?r:base);
 const track=r[scenario].slice(0,span),last=track.at(-1);
 const sum=k=>track.reduce((n,q)=>n+q[k],0);
 const count=min(base[scenario].length,track.length);
 const businesses=path=>path[0]?.businesses&&Object.fromEntries(Object.keys(path[0].businesses).map(k=>
   [k,path.slice(0,count).reduce((s,q)=>s+q.businesses[k],0)]));
 const {share,withdrawal}=r.assumptions;
 const headline=scenario==='downside'?`1.5× losses · ${withdrawal?short(withdrawal)+' withdrawn once':'No company withdrawal'}`:
   `New customers · ${pct(100*share)} of eligible bids`;
 const duration=track.length===1?'Month '+last.month:'Months '+g.month+'–'+last.month;
 const low=track.reduce((a,q)=>q.margin<a.margin?q:a);
 const interventions=track.flatMap(q=>[
   q.sold>0&&'M'+q.month+' · securities sold automatically '+money(q.sold),
   q.emergency>0&&'M'+q.month+' · emergency borrowing '+money(q.emergency),
   q.warnings.length&&'M'+q.month+' · '+q.warnings.join(', ')+' ('+q.distress+' consecutive)'
 ].filter(Boolean));
 return `<div class="planning45 pair45">
 <section class="panel stack snapshot45"><div class="between"><h2>Compare plan</h2>${controls(span,scenario)}</div>
 <small class="caseBrief45">${headline}</small>
 <small>Standing keeps your existing policies. Live includes your draft. Both include automatic orders. Profit and costs are totals. Balances and ratios are closing values.</small>
 ${compareTable(g,b,plan,span,scenario)}${assumption(r,scenario)}</section>
 <div class="stack">
 ${risk(g,b,r)}
 <section class="panel stack path45"><div class="between"><h3>${scenario==='expected'?'Expected':'Downside'} path</h3>${btn('page:rivals','Other banks','flat')}</div>
 <div class="numbers45"><table class="table45"><thead><tr><th>Month</th><th>Profit</th><th>vs. standing</th><th>Above reserve</th><th>Capital</th></tr></thead>
 <tbody>${track.map((q,i)=>{
   const old=base[scenario][i];
   return `<tr><th>M${q.month}</th><td>${money(q.profit)}</td><td>${old?difference(q.profit-old.profit):'—'}</td>
     <td>${short(q.margin)}</td><td>${pct(q.capital)}</td></tr>`;
 }).join('')}</tbody></table></div>
 <small>Lowest cash above reserve ${money(low.margin)} in month ${low.month}.</small>
 ${interventions.length?'<div class="danger45">'+interventions.map(txt=>'<p>'+esc(txt)+'</p>').join('')+'</div>':''}</section>
 <section class="panel stack">
 <div class="between"><h3>What moves cash?</h3><small>${duration}</small></div>
 <div class="flow45">${kv('Opening cash',money(b.cash))+kv('Profit',signed(sum('profit')))+kv('Deposit change',signed(sum('depositChange')))+
 kv('Loan balance released or funded',signed(-sum('netLoans')))+kv('Securities sold less purchases',signed(sum('treasury')))+
 kv('New debt less repayments',signed(sum('borrowing')))+(sum('capitalFlow')?kv('Capital received',signed(sum('capitalFlow'))):'')+
 kv('Closing cash',money(last.cash))}</div>
 <small>New loans use cash. Principal repayments return it. Paying depositors and buying securities also use cash.</small></section>
 ${businessTable(g,businesses(base[scenario]),businesses(track))}
 ${capacity(g,b,r)}</div></div>`;
}
function reviewSummary(g,b,plan){
 const report=read(g,b,plan),e=row(report),d=report.downside?.[0];
 if(!d)return '';
 const rowFor=(name,k,fmt=money)=>`<tr><th scope="row">${name}</th><td>${fmt(e[k])}</td><td>${fmt(d[k])}</td></tr>`;
 return `<section class="panel stack"><div class="between"><h3>Month ${g.month} outlook</h3>${btn('page:compare','Compare plan '+icon('chev'),'flat')}</div>
 <div class="numbers45"><table class="table45 close45"><thead><tr><th>At close</th><th>Expected</th><th>Downside</th></tr></thead><tbody>
 ${rowFor('Net profit','profit')+rowFor('Cash change','cashChange',signed)+rowFor('Above reserve','margin')+rowFor('Capital','capital',pct)+rowFor('Risk','compliance',n=>n+'/100')}
 </tbody></table></div>
 <div class="orderTotals45">${kv('Bank projects and purchases',money(e.cost))+kv('Of which automatic',money(e.managers))+kv('Direct loan offers',money(report.committed.netLoans))+kv('Expected bids funded',money(e.bids))+kv('Expected household loans & cards',money(e.routine))}</div>
 ${assumption(report,'downside')}</section>`;
}
function bridge(g,b,h=g.history.at(-1)){
 const stat=h?.stats[b.id],last=g.history.find(x=>x.month===h?.month-1)?.stats[b.id];
 if(!stat||!Number.isFinite(stat.cash)||!Number.isFinite(last?.cash))return;
 const forecast=b.private.outlooks?.find(x=>x.month===h.month),estimate=forecast?.expected?.[0];
 const deposits=stat.deposits-last.deposits,loans=last.loans-stat.loans,cash=stat.cash-last.cash;
 const other=cash-deposits-loans-stat.profit,gap=estimate?stat.profit-estimate.profit:null;
 const changes=Outlook.variances(stat.income,forecast?.income);
 return {stat,forecast,estimate,cash,deposits,loans,other,changes,gap};
}
function reason(q){
 const [{label,change}={}]=q.changes;
 const major=[['Loan growth used','Loan repayments released',q.loans],['Withdrawals used','Deposits added',q.deposits],
    ['Other changes used','Other changes added',q.other],['Losses used','Profit added',q.stat.profit]].filter(x=>Math.sign(x[2])===Math.sign(q.cash)).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))[0]||['','',0];
 const cause=major[2]?(major[major[2]>0?1:0]+' '+money(Math.abs(major[2]))+'.'):'No cash movement.';
 return cause+(label?' '+label+' '+signed(change)+' vs. plan.':'');
}
function recap(g,b){
 const h=g.history.at(-1),q=bridge(g,b,h);
 if(!q)return '';
 return `<div class="recap45"><div class="between"><b>Month ${h.month} results</b>${btn('page:report','Full report '+icon('chev'),'flat')}</div>
 <div class="recapNums45"><div><small>Profit</small><strong>${signed(q.stat.profit)}</strong></div><div><small>Cash change</small><strong>${signed(q.cash)}</strong></div></div>
 ${q.gap!==null?`<div>Profit vs. plan ${difference(q.gap)}</div>`:''}<small>${reason(q)}</small>
 ${q.forecast?.closed?.brands?btn('pane:affiliates',q.forecast.closed.brands+' new card partnership'+(q.forecast.closed.brands===1?'':'s')+' '+icon('chev'),'flat'):''}</div>`;
}
function receipt(g,b,h){
 const q=bridge(g,b,h);
 if(!q)return '';
 const {stat,estimate,forecast}=q;
 if(!estimate)return '<section class="panel"><h3>Forecast history</h3><p>No plan estimate was saved for this month. Actual results are shown below.</p></section>';
 const rows=[['Net profit',estimate.profit,stat.profit],['Closing cash',estimate.cash,stat.cash],['Loans',estimate.loans,stat.loans],['Deposits',estimate.deposits,stat.deposits]];
 return `<section class="panel stack"><div class="between"><h3>Month ${h.month} · plan vs. actual</h3>${btn('page:past','Forecast history','flat')}</div>
 <div class="planning45"><div class="numbers45"><table class="table45"><thead><tr><th>Bank</th><th>Expected</th><th>Actual</th><th>Change</th></tr></thead>
 <tbody>${rows.map(([k,a,c])=>`<tr><th>${k}</th><td>${money(a)}</td><td>${money(c)}</td><td>${signed(c-a)}</td></tr>`).join('')}</tbody></table></div>
 <div><h4>Profit difference ${difference(q.gap)}</h4>${q.changes.map(x=>kv(x.label,difference(x.change))).join('')||'<small>Matched the submitted estimate.</small>'}
 <small>Automatic spending was forecast at ${money(forecast.managers)}. “Original forecast” shows the path saved at submission.</small></div></div></section>
 ${businessTable(g,forecast.businesses,forecast.closed,true)}`;
}
function recorded(g,b,h){
 const record=b.private.outlooks?.find(x=>x.month===h.month);
 if(!record)return '';
 const path=record.expected.map((v,i)=>{
   const d=record.downside[i],stat=g.history.find(f=>f.month===v.month)?.stats[b.id];
   const known=Number.isFinite(stat?.profit);
   return `<tr><th>M${v.month}</th><td>${money(v.profit)}</td><td>${d?money(d.profit):'—'}</td><td>${known?money(stat.profit):'Pending'}</td>
     <td>${known?difference(stat.profit-v.profit):'—'}</td><td>${money(v.cash)}</td><td>${known?money(stat.cash):'—'}</td></tr>`;
 });
 const e=record.expected[0],count=record.count||0;
 return `<div class="stack" data-topic45="Original forecast">
   <section class="panel stack">
   <div class="between"><h3>Submitted in month ${record.month}</h3>${btn('page:past','Forecast history','flat')}</div>
   <small>These were the estimates when you ended month ${record.month}. Later changes to your plan affect actual results. This forecast stays fixed.</small>
   <div class="numbers45"><table class="table45"><thead><tr><th>Month</th><th>Expected profit</th><th>Downside</th><th>Actual profit</th><th>vs. plan</th><th>Expected cash</th><th>Actual cash</th></tr></thead><tbody>${path.join('')}</tbody></table></div>
   </section><div class="g2"><section class="panel stack"><h3>Opening assumptions</h3>
   <div>${kv('Estimated share of bids',pct(100*record.share))+kv('Based on',count?record.won+' of '+count+' decided bids':'Equal split across '+record.active+' banks')+kv('Automatic spending',money(record.managers))+kv('Downside withdrawal',money(record.withdrawal))}</div>
   <small>The downside applied 1.5× credit losses and a single withdrawal of the largest company balance.</small></section>
   <section class="panel stack"><h3>Expected lending in month ${record.month}</h3>
   <div>${kv('New household loans & cards',money(e.routine))+kv('Business & other awards',money(e.bids))+kv('Principal returned',money(e.principal))+kv('Net household deposits',money(e.households))}</div>
   <small>Principal repayments free up cash. Only the interest counts as income.</small>
   </section></div></div>`;
}
function past(g,b){
 const rows=g.history.filter(h=>h.month&&h.stats[b.id]?.income).slice().reverse();
 return `<section class="panel stack"><h2>Forecast history</h2>
 <small>Bank profit at each close compared with estimates saved when you submitted. Select a month for the full breakdown. A dash means no saved estimate.</small>
 ${!rows.length?'<p>Your first results will appear here after you end the month.</p>':`<div class="numbers45"><table class="table45"><thead><tr><th>Report</th><th>Expected</th><th>Downside</th><th>Actual</th><th>vs. plan</th><th>Cash change</th><th>Capital</th></tr></thead>
 <tbody>${rows.map(h=>{
   const q=bridge(g,b,h),e=q?.estimate;
   return `<tr><th>${btn('month45:'+h.month,'Month '+h.month,'flat')}</th><td>${e?money(e.profit):'—'}</td><td>${e?money(q.forecast.downside[0].profit):'—'}</td>
   <td>${money(h.stats[b.id].profit)}</td><td>${e?difference(q.gap):'—'}</td><td>${q?signed(q.cash):'—'}</td><td>${pct(h.stats[b.id].capital)}</td></tr>`;
 }).join('')}</tbody></table></div>`}</section>`;
}
function attention(g,b,d){
 const rivals=g.banks.filter(x=>x.active&&x.id!==b.id);
 const latest=g.history.at(-1);
 const events=latest?.events||[];
 const note=events.find(x=>!x.bank&&['development','market'].includes(x.kind)&&x.text.includes(d.name))||
    events.find(x=>!x.bank&&rivals.some(z=>x.text.includes(z.name))&&/open|won|took|funded|expand/i.test(x.text));
 return note?`<button class="intel45" data-act="page:rivals">${icon('trend')}<span>${esc(note.text)}</span>${icon('chev')}</button>`:'';
}
function phone(g,b,plan){
 const q=bridge(g,b),r=read(g,b,plan),v=row(r);
 const item=(a,k,value)=>`<button data-act="${a}"><span>${k}</span><b>${value}</b></button>`;
 const biggest=q?.changes?.[0];
 return `<div class="summary45"><div class="phoneBank45">
 ${item('pane:treasury','Now · surplus',short(b.cash-Econ.ratioReserve(b,b.policy)))}
 ${item('page:compliance','Now · capital',pct(Econ.capital(b)))}
 ${item('page:compare','M'+g.month+' est. profit',r.error?'Check plan':short(v.profit))}
 ${g.opts.boomtowns?btn('pane:overview',icon('grid')+'Divisions','maplink46'):''}</div>
 ${q?`<button class="phoneClose45" data-act="page:report"><b>M${g.history.at(-1).month} results</b><span>Profit ${signed(q.stat.profit,short)}</span><span>Cash ${signed(q.cash,short)}</span>${icon('chev')}
 ${q.gap!==null?`<small>${signed(q.gap)} vs. plan${biggest?' · '+esc(biggest.label)+' '+signed(biggest.change):''}</small>`:''}</button>`:''}</div>`;
}
function home(g,b,plan,d,alert,tip){
 const reserve=Econ.ratioReserve(b,b.policy),margin=b.cash-reserve,cap=Econ.capital(b);
 const r=read(g,b,plan),v=row(r);
 const [title,text,action,label]=alert;
 return `<aside class="home45">
 <div class="bank45">
 <div class="between"><div class="bankname45">${icon('bank')} <b>${esc(b.name)}</b></div>${btn('pane:accounts','Statements','flat')}</div>
 <div class="cash45"><span>Cash above reserve · now</span><strong>${money(margin)}</strong></div>
 <div class="cashbar45"><i style="width:${min(100,max(0,100*reserve/max(b.cash,1)))}%"></i></div>
 <div class="between"><span>Cash ${short(b.cash)}</span><span>Reserve ${short(reserve)}</span></div>
 <div class="bankrow45"><button data-act="page:compliance"><small>Capital</small><b>${pct(cap)}</b></button><button data-act="page:compliance"><small>Risk</small><b>${b.compliance}/100</b></button>
 <button data-act="pane:products"><small>Deposits</small><b>${short(b.deposits)}</b></button></div>
 </div>
 <div class="mapActions46">
 ${!g.over&&!r.error?`<button class="predict45${v.profit<0?' loss45':''}" data-act="page:compare"><span>M${g.month} expected profit</span><b>${signed(v.profit)}</b></button>`:''}
 ${g.opts.boomtowns?btn('pane:overview',icon('grid')+'Divisions','maplink46'):''}</div>
 <div class="brief45">
 ${recap(g,b)}
 ${!g.over&&title!=='Your desk is clear'?`<div class="action45"><div class="between"><b>${esc(title)}</b></div><small>${esc(text)}</small>${btn(action,esc(label)+' '+icon('chev'),'flat')}</div>`:''}
 ${tip}${attention(g,b,d)}</div></aside>`;
}

const seriesLabels={profit:'Profit',deposits:'Deposits',loans:'Loans',equity:'Equity',customers:'Customers',share:'Local share',rep:'Reputation',staff:'Staff',score:'Score',earnings:'Net earnings'};
const fmt=(k,v)=>!Number.isFinite(v)?'—':k==='share'?pct(v):['customers','staff','rep','score'].includes(k)?nfmt(v):short(v);
function trends(g,b,selected,district,publicOnly,metric,range,style){
 const privateNames={cash:'Cash',capital:'Capital ratio',morale:'Morale',compliance:'Compliance risk'};
 const options={...seriesLabels,...(publicOnly?{}:privateNames)};
 const chart=Object.hasOwn(options,metric)?metric:'profit',privateMetric=Object.hasOwn(privateNames,chart);
 const other=!privateMetric&&selected?.active&&selected!==b?selected:null;
 const values=g.history.slice(-range),index=g.districts.findIndex(x=>x.id===district);
 const list=id=>values.map(h=>({m:h.month,v:chart==='share'?h.stats[id]?.share?.[index]:h.stats[id]?.[chart]})).filter(t=>Number.isFinite(t.v));
 const series=[{bank:b,data:list(b.id),color:'#006955'}];
 if(other)series.push({bank:other,data:list(other.id),color:'#b64716'});
 const amount=['cash','equity','loans','deposits','profit','earnings'].includes(chart);
 const ratio=['share','capital'].includes(chart);
 const format=amount?money:ratio?pct:nfmt;
 const axis=amount?short:ratio?pct:nfmt;
 const change=(a,z)=>ratio?pp(z-a):signed(z-a,format);
 const bars=style==='bars',length=values.length,start=values[0]?.month;
 function plot(){
   const all=series.flatMap(s=>s.data.map(t=>t.v));
   if(series[0].data.length<2)return '<small>Close one more month to see a trend.</small>';
   // Bars retain a zero baseline. Lines fit the visible range so small changes
   // in a large balance remain legible. Label the scale in both cases.
   let lo=min(...all),hi=max(...all);
   if(bars){lo=min(lo,0);hi=max(hi,0)}
   if(hi===lo){const step=max(1,Math.abs(hi)*.05);lo-=step;hi+=step}
   const x=m=>112+(m-start)*440/(length-1),y=v=>155-132*(v-lo)/(hi-lo);
   const width=min(15,145/length);
   const ticks=[hi,(hi+lo)/2,lo];
   const precise=axis(hi)===axis((hi+lo)/2)||axis(lo)===axis((hi+lo)/2);
   const scale=n=>precise?(ratio?n.toFixed(2)+'%':format(Math.round(n))):axis(n);
   const grid=ticks.map((n,i)=>`<path d="M98 ${y(n)}H570" stroke="#dce7e4"/>
     <text x="89" y="${y(n)+5}" text-anchor="end">${ i===1&&(scale(n)===scale(hi)||scale(n)===scale(lo))?'':scale(n)}</text>`).join('');
   const labels=values.filter((v,i)=>i===length-1||i===0||i%ceil((length-1)/4)===0&&length-i>1)
     .map(v=>`<text x="${x(v.month)}" y="181" text-anchor="middle">M${v.month}</text>`).join('');
   function path({data,bank,color},i){
     const points=data.map(t=>x(t.m)+','+y(t.v)).join(' ');
     const trace=bars?'':`<polyline fill="none" stroke="${color}" stroke-width="3" stroke-dasharray="${i?'7 5':'none'}" points="${points}"/>`;
     return trace+data.map(t=>{
       const tip=`<title>${esc(bank.name)} · M${t.m} · ${format(t.v)}</title>`;
       const size=Math.abs(y(t.v)-y(0)),offset=series.length===1?-.5:i-1;
       if(bars)return `<rect x="${x(t.m)+offset*width}" y="${min(y(0),y(t.v))}" fill="${color}" height="${max(1,size)}" width="${width}">${tip}</rect>`;
       return `<circle cx="${x(t.m)}" cy="${y(t.v)}" r="${i?3.5:4.5}" stroke="${color}" stroke-width="2" fill="${i?'white':color}">${tip}</circle>`;
     }).join('');
   }
   return `<svg viewBox="0 0 586 194" class="historychart" role="img" aria-label="${options[chart]}, months ${start} to ${values.at(-1).month}">
     ${grid}${lo<=0&&hi>=0?`<path stroke="#96b4ae" d="M98 ${y(0)}H570"/>`:''}${labels}${series.map(path).join('')}</svg>`;
 }
 const legend=series.map(({bank,data,color},i)=>{
   const a=data[0]?.v,z=data.at(-1)?.v;
   return `<div><span><i class="trendKey45${i?' other45':''}" style="color:${color}"></i>${esc(bank.name)}</span>
     <span>${data.length>1?format(a)+' → ':''}<b>${data.length?format(z):'Unavailable'}</b></span>
     <b>${data.length>1?change(a,z):'—'}</b></div>`;
 }).join('');
 const rivals=Object.fromEntries(g.banks.filter(x=>x!==b&&x.active).map(x=>[x.id,x.name]));
 const menu=!Object.keys(rivals).length||privateMetric?'':sel('rivalchart','Show alongside',{...(!publicOnly?{'':'My bank only'}:{}),...rivals},other?.id||'');
 return `<section class="panel stack trend45">
 <div class="between"><h3>${options[chart]} · ${length>1?'M'+start+'–'+values.at(-1).month:'Opening'}</h3>
 ${sel('display','Display',{line:'Lines',bars:'Bars'},style)}</div>
 ${plot()}<div class="trendLegend45">${legend}</div>
 ${privateMetric?'<small>Only your bank reports this figure.</small>':''}
 <div class="trendOptions45">
 ${sel('chart','Metric',options,chart)}
 ${sel('span','History',{3:'3 months',6:'6 months',9:'9 months',12:'12 months',24:'24 months'},range)}
 ${menu}${chart==='share'?sel('trenddistrict','District',Object.fromEntries(g.districts.map(d=>[d.id,Nation.towns(g)[d.city]+' · '+d.name])),district):''}
 </div></section>`;
}
function rivals(g,b,settings,district,opponent,trend){
 const {sort,descending}=settings;
 const last=g.history.at(-1),id=b.id,idx=g.districts.findIndex(d=>d.id===district);
 const amount=(x,k)=>k==='share'?last.stats[x]?.share?.[idx]:last.stats[x]?.[k];
 const rows=g.banks.filter(x=>x.active).sort((a,z)=>{
   const x=amount(a.id,sort),y=amount(z.id,sort);
   if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(x)?-1:Number.isFinite(y)?1:0;
   return (descending?y-x:x-y)||a.name.localeCompare(z.name);
 });
 const cols=['profit','deposits','loans','equity','customers','share','score'];
 const select=x=>`<button data-act="bank45:${x.id}" class="pickBank45" aria-pressed="${x===opponent}" ${x===b?'disabled':''}><i style="background:${x.color}"></i>${esc(x.name)}${x===b?' · You':''}</button>`;
 const recent=last.events.filter(e=>!e.bank&&opponent&&e.text.includes(opponent.name)).slice(0,3);
 return `<section class="panel stack"><div class="between"><div><h2>Compare banks</h2><small>Public results through ${last.month?'month '+last.month:'opening'}. Select a bank for its trend. Local share uses ${esc(g.districts[idx]?.name)}.</small></div>${btn('page:rank','Victory progress','flat')}</div>
 <div class="numbers45"><table class="table45 banks45"><thead><tr><th>Bank</th>${cols.map(k=>`<th aria-sort="${sort!==k?'none':descending?'descending':'ascending'}">${btn('sort45:'+k,seriesLabels[k]+(sort===k?descending?' ↓':' ↑':''),'flat')}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(z=>`<tr class="${z.id===id?'mine45':z===opponent?'them45':''}"><td>${select(z)}</td>${cols.map(k=>`<td>${fmt(k,amount(z.id,k))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
 <div class="planning45 rivalGrid45">${trend}
 <section class="panel stack"><h3>${opponent?esc(opponent.name):'No active rivals'}</h3>
 ${opponent?kv('Strategy',esc(opponent.style))+kv('Offices',Works.sites(opponent).length)+kv('Reputation',opponent.rep)+
   '<h4>Market news</h4>'+(recent.map(e=>`<p>${esc(e.text)}</p>`).join('')||'<small>No public announcements this month.</small>'):''}
 ${btn('page:districts','Compare districts')}${g.opts.divisions?btn('league46','Division rankings'):''}</section></div>
 ${DivisionsUI.rankings(g,b,settings.division)}`;
}
return {read,row,controls,assumption,risk,urgent,quick,income,lossMessage,capacity,priceImpact,compareTable,compare,home,phone,reviewSummary,bridge,recap,receipt,recorded,past,trends,rivals};
};
