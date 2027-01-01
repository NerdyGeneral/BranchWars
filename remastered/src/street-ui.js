(function(root){
'use strict';
const {market,config,quote,loanRate,invoice,modes,goals}=Street;
const cash=n=>UI.money(n),esc=x=>UI.esc(x),count=n=>n.toLocaleString('en-US');
const sum=(xs,fn)=>xs.reduce((a,v)=>a+fn(v),0);
const line=(a,v)=>'<div class="kv"><span>'+a+'</span><b>'+v+'</b></div>';
const button=(key,label,cls='')=>'<button class="'+cls+'" data-act="'+key+'">'+label+'</button>';
const metric=(k,v)=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>';
const tile=(...items)=>'<div class="ms44-tile">'+items.join('')+'</div>';
const districtName=(g,d)=>esc((g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name);
function lending(b,p,amount,rate,risk){
 const cost=Econ.control(b,p).depositRate,q=quote(amount,rate,cost,risk);
 return '<div class="ms44-preview"><div class="between"><b>First month after funding</b><strong class="'+(q.net<0?'warn':'good')+'">'+cash(q.net)+'</strong></div>'+
   '<small>'+cash(q.interest)+' interest less '+cash(q.funding)+' funding and '+cash(q.loss)+' estimated credit cost · '+(rate-cost).toFixed(2)+' point spread. Excludes overhead.</small></div>';
}
function preview(g,b,p,o){
 if(o.kind==='loan')return lending(b,p,o.value,Products.newRate(b,'business',Econ.control(b,p).loanRate,p),market(g,o.d).risk);
 if(['loyalty','fee'].includes(o.kind))return '';
 return '<small>Approx. '+cash(o.value*Econ.control(b,p).depositRate/1200)+' monthly interest cost. Only the fee is immediate income.</small>';
}
function contract(g,b,p,c,k,tier){
 const q=Street.serviceValue(b,c,k,tier,p);
 if(k==='merchant'){
   const current=Payments44.book(g,b,p).rows.find(r=>r.id===c.id);
   const bill=Street.companyBill(c,tier,Strategy.effects(b,p).fees*(People.effects(b,p).fees??1),current?.volume||0,current?.suspended);
   return '<small class="ms44-caption">'+cash(bill.volume)+' card sales · '+cash(bill.gross)+' billed less '+cash(bill.network)+' network · '+cash(bill.fee)+' before chargebacks'+(current?.suspended?' · suspended':current?'':' at basic coverage')+'.</small>';
 }
 return '<small class="ms44-caption">'+cash(q.fee)+' fee'+(k==='deposit'?' less '+cash(q.funding)+' interest · '+cash(q.net)+' before reinvestment':' / mo before overhead')+'</small>';
}
function processor(b,p){
 const r=b.private.bidReport,x=Payments44.policy(b,p),sample=invoice(5200,x.tier),last=b.private.payments.last;
 return '<section class="ms44-processor"><div class="between"><h3>Where the money goes</h3>'+button('pane:street','Small businesses')+'</div>'+
   '<small>100 purchases at $52 each · '+esc(Payments44.prices?.[x.tier]||x.tier)+' pricing · basic processing</small>'+
   tile(metric('Merchants pay',cash(sample.gross)),metric('Network takes',cash(sample.network)),metric('Your bank keeps',cash(sample.fee)))+
   '<small>Standard pricing charges 2.25% + 10¢ per payment. The network takes 1.80% + 5¢. Your pricing tier adjusts the bank share. Chargebacks reduce it further.</small>'+
   (r?'<div class="between"><b>All merchants · Active in M'+r.month+'</b><span class="pill">'+count(r.merchants)+' small · '+((last?.contracts||0)-(last?.missed||0))+' named</span></div>'+
     line('Card sales',cash(r.volume+(last?.volume||0)))+line('Merchant payments',cash(r.gross+(last?.gross||0)))+
     line('Network cost',cash(-r.network-(last?.network||0)))+line('Chargebacks',cash(-r.chargebacks-(last?.chargebacks||0)))+
     line('Retained before overhead',cash(r.fees-r.chargebacks+(last?.fees||0)-(last?.chargebacks||0)))+
     (last?.shops?line('Shop hosting and devices',cash(-last.shops.expenses))+
       '<small>Processing statement includes center overhead and staff time. Interchange is attributed to the issuer.</small>':
       '<small>The detailed statement includes center overhead. Small shops use basic processing as a group.</small>'):'')+'</section>';
}
function district(g,d){
 const m=market(g,d),s=d.small;
 return '<div class="ms44-district"><div class="between"><b>'+s.count+' small businesses</b>'+button('streetdistrict:'+d.id,'Explore','flat')+'</div><small>'+
   count(s.jobs)+' jobs · '+cash(m.amount)+' seeking credit</small></div>';
}
function links(g,b,p){
 const x=config(b,p),r=b.private.bidReport;
 return '<div class="ms44-links"><div><b>'+count(sum(g.districts,d=>d.small.count))+' small businesses</b><small>'+
   (p.hold?'Managers paused':modes[x.mode]+' bids')+(r?' · '+r.won+' won last month':' · '+goals[x.priority])+'</small></div>'+
   '<div class="chiprow">'+button('pane:street','Main Street')+button('pane:bidding','Auto-bidding','primary')+'</div></div>';
}
function street(g,b,p,city=0){
 const r=b.private.bidReport,pol=Econ.control(b,p),x=config(b,p);
 const all=g.districts.filter(d=>d.city===city).map(d=>({d,s:d.small,m:market(g,d)}));
 const chosen=g.districts.find(d=>d.id===p.pitch);
 const cities=g.opts.cities>1?'<div class="chiprow">'+g.development.rounds.map(t=>button('streetcity:'+t.city,Nation.towns(g)[t.city],city===t.city?'primary':'')).join('')+'</div>':'';
 const pitch=chosen&&chosen.city!==city?button('streetdistrict:'+chosen.id,'Priority pitch · '+districtName(g,chosen)):'';
 return cities+'<div class="ms44-layout ms44-summary"><section class="panel stack"><div class="between"><div><div class="upper">'+Nation.towns(g)[city]+'</div><h3>Main Street</h3></div>'+
   button('pane:bidding','Auto-bidding','primary')+'</div>'+
   tile(metric('Small businesses',count(sum(all,x=>x.s.count))),metric('Seeking credit',count(sum(all,x=>x.m.applications))),metric('Credit demand',cash(sum(all,x=>x.m.amount))))+
   '<p>Local firms borrow, hold deposits and accept cards. A shop joins Companies when it reaches eight jobs and saves $85,000.</p>'+
   '<small>Pitch one district to give it priority this month. Your risk, spread, budget and processing limits still apply. Inventory and working capital loans earn higher rates.</small>'+pitch+
   '<div class="chiprow">'+button('pane:pricing','Set rates')+button('pane:payments','Merchant services')+button('page:firms','Companies')+'</div></section>'+
   '<section class="panel stack"><div class="between"><h3>'+(r?'Your small businesses · M'+r.month:'Your first month')+'</h3><span class="pill">Bank-wide</span></div>'+
   (r?line('Loans funded · '+r.borrowers+' borrowers',cash(r.smallLoans))+line(r.accounts+' accounts',cash(r.deposits))+line('Account fees',cash(r.accountFees))+
   line(r.merchants+' merchants · '+count(r.transactions)+' payments',cash(r.volume))+line('Merchant fees paid',cash(r.gross))+line('Network share',cash(-r.network))+
   line('Chargebacks',cash(-r.chargebacks))+(r.shopCosts?line('Hosting and device costs',cash(-r.shopCosts)):'')+
   line('Processing income',cash(r.fees-r.chargebacks-(r.shopCosts||0)))+
   (b.private.payments.last?.shops&&!g.opts.scale?line('Upgraded shops · monthly gain',b.private.payments.last.shops.active+' · '+cash(b.private.payments.last.shops.net))+button('jump45:shops','Shop packages'):''):
   line('Bidding strategy',p.hold?'Paused':modes[x.mode]+' · '+goals[x.priority])+
   line('Monthly commercial budget',cash(pol.commercialBudget))+
   line('Cash cushion above reserves',cash(x.cushion))+
   line('Small business capacity',count(pol.service*150)+' accounts / '+count(pol.service*150)+' merchants')+
   '<small>Each Business banker can take on 150 accounts and 150 merchants. Lending bankers fund qualified applications. Results appear here at month end.</small>')+'</section></div>'+
   '<div class="ms44-grid">'+all.map(({d,s,m})=>{
     const rate=Street.poolRate(b,m,p),on=p.pitch===d.id,why=Street.credit(g,b,p,rate,m.risk,m.ticket,false)||Products.gate(g,b,'business',p);
     const graduates=g.companies.filter(c=>c.localOrigin&&c.district===d.id&&c.status!=='Closed');
     const profit=quote(m.ticket,rate,Econ.control(b,p).depositRate,m.risk);
     return '<section id="street-'+d.id+'" tabindex="-1" class="panel stack ms44-market'+(on?' ms44-selected':'')+'"><div class="between"><button class="inlinelink" data-act="district:'+d.id+'">'+esc(d.name)+'</button><span class="pill">'+s.count+' firms</span></div>'+
      '<small>'+Street.trade(d)+' · '+s.jobs+' jobs'+(s.openings||s.closures?' · '+s.openings+' opened / '+s.closures+' closed':'')+'</small>'+
      line('Your accounts / merchants',(s.accounts[b.id]||0)+' / '+(s.merchants[b.id]||0))+
      line(m.purpose+' · '+m.months+' mo',m.applications+' × '+cash(m.ticket))+
      line('Risk · '+m.risk+'/100',rate.toFixed(2)+'% APR')+
      '<small>Per loan · '+cash(profit.interest)+' interest − '+cash(profit.funding)+' funding − '+cash(profit.loss)+' estimated loss = '+cash(profit.net)+' in the first month.</small>'+
      (why?'<small class="warn">'+esc(why)+'</small>':'')+
      '<button class="'+(on?'primary':'')+'" aria-pressed="'+on+'" data-act="pitchstreet:'+d.id+'" '+(!on&&(why||!m.applications)?'disabled':'')+'>'+(on?'Undo priority pitch':m.applications?'Pitch '+cash(m.amount):'No applications')+'</button>'+
      ('<div class="between"><small>Next growing firm</small><small>'+cash(s.reserve)+' / $85,000</small></div><progress aria-label="Expansion savings" max="85000" value="'+s.reserve+'"></progress>')+
      graduates.map(c=>button('company:'+c.id,esc(c.name)+' ↗','flat')).join('')+'</section>';
   }).join('')+'</div>';
}
function bidding(g,b,p,{inp,sel,check}){
 const x=config(b,p),pol=Econ.control(b,p),r=b.private.bidReport;
 const details=r?['won','lost','skipped'].map(status=>{
   const rows=r.rows.filter(z=>z.result===status);
   return '<section class="art45"><h4>'+r[status]+' '+status+'</h4><div class="ms44-outcomes">'+rows.map(z=>'<div><b>'+esc(z.name)+'</b><small>'+esc(z.why)+'</small></div>').join('')+'</div></section>';
 }).join(''):'';
 return '<div class="ms44-layout"><section class="panel stack"><div class="between"><h3>'+(g.world?'Company policies':'Auto-bidding')+'</h3>'+button('pane:street','Main Street')+'</div>'+
   (g.world?'<p>Your direct bids come first. These policies cover shops, renewals and any category set to Use company policies in Open bids.</p>':'<p>Set the rules once. Your direct bids come first. Changes apply when you submit this month.</p>')+
   '<div class="g2">'+sel('bid.mode','Strategy',modes,x.mode)+sel('bid.priority','Priority',goals,x.priority)+'</div>'+
   '<small>Conservative, Balanced and Aggressive allocate up to 25%, 50% and 85% of unused processing capacity to small firms. Loans priority allows 100%. Manual stops new automatic bids'+(g.world?' under these policies. City projects use their own desk rule.':', including city project loans.')+' You can still pitch a district or bid directly.</small>'+
   (g.opts.scale?'<h4>What managers bid for on their own</h4><div class="switches48">'+[['loans','Company loans','loan'],['merchant','Card processing','processing'],['payroll','Payroll','payroll'],['deposit','Operating deposits','deposits'],['treasury','Treasury services','treasury']].map(([k,name,key])=>{
     const n=(r?.rows||[]).filter(z=>[key,k].some(t=>z.name.endsWith(' · '+t))),won=n.filter(z=>z.result==='won').length,lost=n.filter(z=>z.result==='lost').length;
     return '<div>'+check('bid.'+k,name,x[k])+'<small>'+(!x[k]?'Off for new clients. Renewals follow the switch below.':r?won+' won · '+lost+' lost last month':'On')+'</small></div>';
   }).join('')+'</div>'+(pol.autoService?'':'<p class="warn">All automatic service bids are off below. Turn them on to use these.</p>')+
   '<div class="g2">'+sel('bid.pricing','How managers set prices',Street.pricings,x.pricing)+inp('bid.minimum','Skip deals worth less than ($ a month)',x.minimum,0,1000000,100)+'</div><small>'+(x.pricing==='client'?'Safer companies get a lower loan rate. Price shoppers get the value price. Riskier companies pay more.':'Every company gets your standard loan rate and service price.')+'</small>':'')+
   '<div class="g2">'+inp('bid.risk','Max borrower risk · 0–100',x.risk)+inp('bid.spread','Min spread · percentage points',x.spread,0,22,.25)+
   inp('bid.cushion','Extra cash cushion ($)',x.cushion,0,g.opts.scale?10000000000:50000000,10000)+inp('p.limit','Per loan limit ($)',pol.limit,0,g.opts.scale?50000000:5000000,5000)+'</div>'+
   inp('p.commercialBudget','Monthly commercial budget ($)',pol.commercialBudget,0,g.opts.scale?10000000000:50000000,10000)+
   check('p.autoService','Bid for services and operating deposits',pol.autoService)+
   check('bid.small','Compete for small business loans and merchants',x.small)+
   check('bid.local','Choose one local opportunity each month',x.local)+
   check('bid.renew','Renew contracts and defend profitable ones',x.renew)+
   '<small>The cushion protects cash above reserves during routine funding. Explicit company bids may use it. Turning off renewals releases contracts at the next review unless you defend them.</small>'+
   (p.hold?'<p class="warn">Managers are paused for this month.</p>':'')+
   '<div class="chiprow">'+button('pane:delegation','Department limits')+button('pane:payments','Processing fees')+'</div></section>'+
   '<section class="panel stack"><div class="between"><h3>Bid report</h3><span class="pill">'+(r?'Month '+r.month:'Awaiting settlement')+'</span></div>'+
   (r?tile(metric('Submitted',r.won+r.lost),metric('Won',r.won),metric('Lost',r.lost),metric('Skipped',r.skipped))+
    '<small>One district pitch can fund several small loans. Service renewals count as bids. Results below include the reasons.</small>'+details:
    '<p>Review won, lost and skipped bids here after the first month.</p>')+
   '<div class="ms44-preview"><b>Estimated margin</b>'+line('Base small business rate',loanRate(b,p).toFixed(2)+'%')+
   line('Deposit cost',pol.depositRate.toFixed(2)+'%')+line('Spread',(loanRate(b,p)-pol.depositRate).toFixed(2)+' points')+'</div>'+
   button('pane:pricing','Review pricing')+'</section></div>';
}
function breakEven(b,p,g){
 const policy=Econ.control(b,p);
 const spread=loanRate(b,p)-policy.depositRate;
 const staff=Math.max(0,Econ.payroll(b,p)-Econ.payroll(b));
 const queued=Works.draft(b,p).filter(j=>!j.id&&Works.isOffice(j.type));
 if(p.branch&&b.instantBuild&&!b.branches.includes(p.branch))queued.push({type:p.office||'retail',district:p.branch});
 const centers=queued.filter(j=>j.type==='payments');
 const rent=sum(queued.filter(j=>j.type!=='payments'),j=>Works.newRent(b,j.type,j.district));
 const payment=g&&centers.length?Commerce46.investment(g,b,p):null;
 const processing=centers.length?'<div class="ms44-preview"><b>Payments Center · when staffed</b>'+
   line('Monthly base rent',cash(sum(centers,j=>Works.newRent(b,'payments',j.district))))+
   (payment?line((payment.first?'First':'Additional')+' center · monthly gain before assigned salaries',cash(payment.direct))+
    line('After allocating staff time',cash(payment.net))+
    (payment.breakEven!=null?line('Monthly upgrade sales to cover operating costs',cash(payment.breakEven))+
      '<small>At this customer mix, before assigned salaries.</small>':'')+
    '<small>Current merchants with '+payment.staff+' bankers'+(g.opts.scale?'':' and '+payment.t.terminals+' terminals')+'. Payback '+(payment.months?payment.months+' months after opening':'requires more business')+'.</small>':'')+
   button('pane:payments','Review processing')+'</div>':'';
 if(!staff&&!rent)return processing;
 return processing+'<div class="ms44-preview"><b>Monthly break-even once open</b>'+
   line('Added payroll and base rent',cash(staff+rent))+
   (spread>0?line('Extra performing loans',cash(Math.ceil((staff+rent)*1200/spread)))+
     '<small>Based on a '+spread.toFixed(2)+' point spread at your base small business rate. Fees lower the amount needed. Losses and extra overhead raise it.</small>':
     '<small class="warn">Your loan yield does not cover deposit interest. Review your rates.</small>')+'</div>';
}
root.StreetUI={breakEven,lending,preview,contract,processor,district,links,street,bidding};
})(globalThis);
