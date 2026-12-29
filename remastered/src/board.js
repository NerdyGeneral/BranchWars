/* Executive desk • sale room, investor ledger, votes and appointments */
(function(root){
'use strict';
const cursor=new Map();
const whole=x=>Math.round(x).toLocaleString('en-US');
const cash=x=>(x<0?'−':'')+'$'+whole(Math.abs(x));
const pct=x=>x.toFixed(1)+'%';
const kv=(a,b)=>'<div class="kv"><span>'+a+'</span><b>'+b+'</b></div>';
const banner=(text,alert=false)=>'<div class="hint small'+(alert?' alert':'')+'">'+text+'</div>';
const live=g=>g.banks.filter(b=>b.active);
const whom=(g,id)=>g.players.find(p=>p.active&&p.bank===id);
const bank=(g,id)=>g.banks.find(b=>b.id===id);
const pageKey=(g,pid)=>g.id+':'+pid;
const tabsFor=(g,p)=>!p.active?['Career']:['Market',...(g.opts.ownership?['Investments','Governance']:[]),...(g.opts.groups&&p.bank?['Financial group','Employers']:[]),'Career'];
function selected(g,p){
 const key=pageKey(g,p.id),tabs=tabsFor(g,p);
 let tab=cursor.get(key);
 if(!tabs.includes(tab)||(!p.bank&&tab==='Market'))tab=p.bank?'Market':'Career';
 return tab;
}
function render(g,pid,plan={}){
 const p=g.players.find(x=>x.id===pid),b=bank(g,p.bank),o=g.opts,
       I=root.Industry,esc=root.UI.esc,orders=plan.industry||[],tab=selected(g,p);
 const name=id=>esc(bank(g,id)?.name||'Former institution');
 const loc=id=>{const d=g.districts.find(x=>x.id===id);return d?esc(d.name)+(o.cities>1?' · '+esc(root.BW.cities[d.city]):''):''};
 function lotName(l){
   if(l.type!=='branch')return l.district?loc(l.district)+' · '+esc(l.type):esc(I.desc(g,l));
   const seller=bank(g,g.listings.find(x=>x.lot===l)?.seller)||b;
   const sites=seller?Works.sites(seller).filter(s=>s.district===l.district):[];
   const index=sites.findIndex(s=>!l.site||s.id===l.site);
   return loc(l.district)+' · '+(index<0?'Office unavailable':esc(Works.offices[sites[index].type].name)+' #'+(index+1));
 }
 const chosen=k=>orders.find(x=>I.orderKey(x)===k);
 const btn=(op,label,style='',disabled=false)=>'<button type="button" data-ib="'+esc(op)+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const firstChoice=chosen('offer');
 function instructions(x){
   if(I.isGroup(x))return esc(I.title(g,x));
   switch(x.type){
    case 'list':return 'Offer '+lotName(x.lot);
    case 'takeover':return 'Bid '+cash(x.price)+' for '+name(x.target);
    case 'bid':return 'Bid '+cash(x.price)+' on '+lotName(g.listings.find(l=>l.id===x.id)?.lot||{type:'portfolio'});
    case 'issue':return 'Propose a 20% share issue';
    case 'dividend':return 'Propose dividend';
    case 'director':return 'Nominate '+esc(x.candidate)+' directors';
    case 'vote':return (x.yes?'Support':'Oppose')+' · '+esc(I.title(g,g.motions.find(m=>m.id===x.id)||{}));
    case 'buy':case 'sell':return (x.type==='buy'?'Buy ':'Sell ')+whole(x.units)+' '+name(x.target)+' shares';
    case 'apply':return 'Accept appointment at '+name(x.target);
    case 'recall':return 'Request executive recall at '+name(x.target);
    case 'found':return 'Join the founding group';
   }
   return '';
 }
 function summary(){
   return !orders.length?'':'<div class="panel"><div class="between"><h3>Staged instructions</h3><span class="pill">Month '+g.month+'</span></div>'+
    orders.map((x,j)=>'<div class="kv"><span>'+instructions(x)+'</span>'+btn('undo:'+j,'Remove','flat')+'</div>').join('')+'<small>Submitting your turn locks these instructions. Replacement orders supersede earlier ones of the same kind.</small></div>';
 }
 function opportunity(){
   const e=g.entry;
   const total=live(g).length;
   return '<section class="panel"><div class="between"><h3>Market entry</h3><span class="pill">'+total+' / '+o.maxBanks+' banks</span></div>'+
   (e?'<p><b>'+esc(e.name)+'</b> plans to enter '+loc(e.district)+' this month. It projects '+cash(e.margin)+' monthly income after costs.</p>'+banner('Incumbents can still close the gap by serving unmet demand.'):
    total>=o.maxBanks?'<p>The campaign limit is full. A merger can make room for an entrant.</p>':
    '<p>New banks look for at least three months of profitable unmet demand. A six-month interval separates new openings.</p>'+
    g.districts.slice().sort((a,b)=>g.gaps[b.id]-g.gaps[a.id]).slice(0,3).map(d=>kv(loc(d.id),whole(g.gaps[d.id]||0)+' mo')).join(''))+'</section>';
 }
 function market(){
   if(!b)return '';
   const owned=I.inventory(g,b);
   const rivals=live(g).filter(a=>a.id!==b.id);
   const bidCards=g.listings.map(l=>{
     const lot=l.lot,ours=l.seller===b.id,isLoan=lot.type==='loans',wholeBank=lot.type==='bank',seller=bank(g,l.seller),
       current=firstChoice?.id===l.id?firstChoice.price:l.min;
     const notice=wholeBank?'Includes all branches, deposits, staff and outstanding loans. Owners receive the price.':
       isLoan?'Pay remaining principal plus the premium. The final principal can change this month.':
       lot.type==='deposits'?'Take the deposit liabilities and matching cash. The seller must have sufficient cash.':
       lot.type==='branch'?'Acquire this office and '+l.staff+' staff. Customer accounts stay with their banks.':
       'Take over the service and its staffing obligation. Other contracts stay in place.';
     return '<article class="panel"><div class="between"><span class="upper">'+name(l.seller)+'</span><span class="pill '+(ours?'blue':'warn')+'">'+(ours?'Your listing':'Closes this month')+'</span></div>'+
       '<h2 class="top">'+lotName(lot)+'</h2><p>'+notice+'</p>'+
       (o.groups&&!ours?banner('Integration needs up to '+(wholeBank?6:2)+' spare project months at $600 each.'+(wholeBank?' Includes the parent, subsidiary obligations and employer stakes.':'')):'')+
       kv(wholeBank?'Book equity':lot.type==='contract'?'Annual fee estimate':'Reference value',cash(l.value))+
       kv((wholeBank?'Offer':isLoan||lot.type==='deposits'?'Premium':'Price')+' floor',cash(l.min))+
       (wholeBank?kv('Loans · deposits',cash(seller.loans)+' · '+cash(seller.deposits))+kv('Offices · staff',Works.sites(seller).length+' · '+seller.staff)+kv('Offices overlapping',seller.branches.filter(d=>b.branches.includes(d)).length):'')+
       (l.staff?kv('Extra monthly payroll',cash(l.staff*3700)):'')+
       (l.pastDue!==undefined?kv('Overdue business balances',cash(l.pastDue)):'')+
       (ours?'<p>Offers remain private until settlement.</p>':
        '<div class="row top"><label class="grow">'+(isLoan||lot.type==='deposits'?'Premium':'Bid amount')+' ($)<input type="number" data-ibcost="'+esc(l.id)+'" value="'+current+'" min="'+l.min+'" step="1"></label>'+
        btn('bid:'+l.id,firstChoice?.id===l.id?'Update bid':'Stage bid','primary top')+'</div><p class="small" data-ibnet="'+esc(l.id)+'">'+cash(b.cash-current-(isLoan?l.value:0))+' cash remaining before monthly activity</p>')+
       '</article>';
   });
   return '<div class="split"><div class="stack"><section class="panel"><div class="between"><h2>Acquisition desk</h2><span class="pill">'+g.listings.length+' open</span></div><p>One private bid and one listing per month. The best eligible bid wins each lot. A whole-bank bid must cover book equity plus the accepted portfolio premiums.</p>'+
     (bidCards.length?'':banner('No auctions close this month. Offer a portfolio or review the entry outlook.'))+
     (o.ownership&&o.governance!=='passive'?'<small>Whole-bank sales require a shareholder vote next month.</small>':'')+'</section>'+
     '<div class="grid">'+bidCards.join('')+'</div></div><aside class="stack">'+
     '<section class="panel"><h3>Offer assets</h3><p>Invite offers for next month. Winning bids are binding if the sale still qualifies.</p>'+
     '<label>Asset or institution<select id="iblot">'+owned.map((l,i)=>'<option value="'+i+'" '+(i===Math.min(1,owned.length-1)?'selected':'')+'>'+lotName(l)+'</option>').join('')+'</select></label>'+
     '<div id="iblotpreview" class="top"></div>'+btn('list','Schedule auction','secondary full top')+
     '</section>'+
     (o.hostile&&rivals.length?'<section class="panel"><h3>Unsolicited offer</h3><p>Seek a takeover. '+(o.ownership&&o.governance!=='passive'?'Shareholders vote on the leading offer.':'An unsolicited takeover must pay at least 115% of settled equity.')+'</p><label>Target<select id="ibtarget">'+
       rivals.map(x=>'<option value="'+esc(x.id)+'">'+name(x.id)+'</option>').join('')+'</select></label><label class="top">Bid ($)<input id="ibhostile" type="number" min="1"></label><p id="ibterms"></p>'+
       btn('takeover','Stage offer','secondary full')+'</section>':'' )+opportunity()+'</aside></div>';
 }
 function groupDesk(){
   const h=b.private.group,s=I.groupStats(g,b),a=h.agency,m=h.brokerage,issuer=g.issuers[b.id];
   const staged=orders.filter(I.isGroup).reduce((n,o)=>n+I.groupCost(g,b,o),0);
   const budget=plan.policy?.groupBudget??b.policy.groupBudget??0;
   const label=(text,value)=>'<div><small>'+text+'</small><h2>'+value+'</h2></div>';
   const options=(list,value)=>list.map(x=>'<option '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('');
   const policies=g.companies.flatMap(c=>Object.entries(c.register.cover).filter(([,p])=>p.bank===b.id).map(([k,x])=>kv(esc(c.name)+' · '+k,'M'+x.due+' · '+cash(I.commission(c,k)))));
   const summary='<section class="panel"><div class="between">'+label('Parent cash',cash(h.cash))+label('After staged spending',cash(h.cash-staged))+label('Group equity',cash(s.equity))+label('Last nonbank result',cash(h.income))+'</div>'+
     '<p>Each bank starts with '+cash(h.initial)+' of separate investor capital in its parent company. The bank, its parent and your own portfolio each have their own funds.</p>'+
     banner(budget?'Managers may spend up to '+cash(budget)+' per month from parent cash to launch firms or renew licenses. Your own orders come first.':'Manual control. Set the financial group budget in Managers to let a manager launch firms and renew credentials.')+'</section>';
   function coverage(){
     const choice=orders.find(x=>x.type==='outreach')||{};
     const own=(choice.mode||a.mode)==='underwrite';
     const contracts=g.companies.flatMap(c=>Object.entries(c.register.cover).filter(([,q])=>q.bank===b.id)
       .map(([k,q])=>kv(esc(c.name)+' · '+k+' · M'+q.due,q.own?cash(q.remaining)+' left of '+cash(q.limit):cash(q.fee)+' commission')));
     return '<section class="panel"><div class="between"><h3>Insurance</h3><span class="pill">'+(a.mode==='agency'?'Agency':'Underwriter')+'</span></div>'+
       kv('Operating profit',cash(a.earned-a.expense))+kv('Policies · renewals due',a.count+' / 9 · '+a.next)+
       kv('Cash reserved for claims',cash(a.reserve))+kv('Free operating cash',cash(a.cash-a.reserve))+
       kv('Premiums · commissions',cash(a.premiums)+' · '+cash(a.commission))+
       kv('Claims paid · lifetime loss ratio',cash(a.claims)+' · '+(a.written?pct(100*a.paid/a.written):'—'))+
       kv('Credentials expire','M'+a.until)+
       (a.until<=g.month?banner('Renew credentials to resume sales. Current policies stay covered until expiry.',true):'')+
       (a.blocked?banner('Reserve limits prevented new underwriting. Switch to commissions to keep competing.',true):'')+
       '<div class="g2 top"><label>New business<select id="ibmode"><option value="agency" '+(!own?'selected':'')+'>Agency · commissions</option><option value="underwrite" '+(own?'selected':'')+'>Underwrite · keep risk</option></select></label>'+
       '<label>Prioritize<select id="ibline">'+options(root.Groups44.lines,choice.kind||a.focus)+'</select></label></div>'+
       '<p class="small">An agency earns commissions while a carrier pays claims. Underwriting earns the premium and reserves the full payout limit. A change applies to new and renewing policies. A construction focus holds space for the next project.</p>'+
       '<div class="row">'+btn('outreach','Apply strategy','primary')+btn('renew','Renew 12 months · $4,000')+'</div>'+
       '<section class="art45 top"><h4>Policy limits and renewals</h4>'+contracts.join('')+
       '<p class="small">Coverage lasts up to six months. Business disruptions, layoffs in a downturn and construction delays can trigger claims. Switch to commissions and let existing risks expire before closing.</p>'+
       btn('withdrawAgency','Close agency','',a.reserve>0)+'</section></section>';
   }
   function portfolio(){
     const choice=orders.find(x=>x.type==='rebalance')||{};
     const custody=choice.custody||m.custody,buffer=choice.buffer??m.buffer,fees=root.Groups44.fees;
     const securities=root.Groups44.clientShares(g,m),bonds=m.notes.filter(x=>x.project).reduce((n,x)=>n+x.amount,0);
     const schedules=m.notes.map(x=>kv((x.project?esc(x.name):'Note')+' · M'+x.due,cash(x.amount))).join('');
     const plans=g.companies.filter(c=>c.register.retirement?.bank===b.id)
        .map(c=>kv(esc(c.name),'Renew M'+c.register.retirement.due)).join('');
     const equity=g.companies.filter(c=>m.shares[c.id]).map(c=>kv(esc(c.name),m.shares[c.id]+' · '+cash(m.shares[c.id]*c.register.rate))).join('');
     return '<section class="panel"><div class="between"><h3>Investment company</h3><span class="pill">'+esc(m.kind)+'</span></div>'+
       kv('Operating profit',cash(m.earned-m.expense))+kv('Management fees · custody cost',cash(m.earned)+' · '+cash(m.expense))+
       kv('Operating cash',cash(m.cash))+kv('Assets under management',cash(s.client))+
       kv('Net inflows · client return',cash(m.net)+' · '+cash(m.returns))+
       kv('From bank deposits',cash(m.net-m.contributions))+
       kv('Employer plans · contributions',m.plans+' · '+cash(m.contributions))+
       kv('Cash · funds',cash(m.cashHeld)+' · '+cash(m.fund))+
       kv('Employer shares · city bonds',cash(securities)+' · '+cash(bonds))+
       kv('Six-month notes',cash(s.client-m.cashHeld-m.fund-securities-bonds))+
       '<p class="small">Your manager trades for clients. Income favors notes, Growth favors local shares and Balanced blends both. Lower fees and in-house custody help win retirement plans.</p>'+
       '<div class="g2"><label>Portfolio<select id="ibmandate">'+options(I.mandateNames,choice.kind||m.kind)+'</select></label>'+
       '<label>Annual fee<select id="ibfee">'+Object.entries(fees).map(([k,v])=>'<option value="'+k+'" '+((choice.fee||m.fee)===k?'selected':'')+'>'+k+' · '+(v/100).toFixed(2)+'%</option>').join('')+'</select></label></div>'+
       '<label class="top">Custody<select id="ibcustody"><option value="independent">Independent · $900/mo</option><option value="internal" '+(custody==='internal'?'selected':'')+'>In-house · $1,300/mo</option></select></label>'+
       '<label class="top">Cash reserve · <output id="ibbufferValue">'+buffer+'%</output><input id="ibbuffer" type="range" step="5" min="10" max="80" value="'+buffer+'"></label>'+
       '<small>Minimum cash targets are 40% for Income, 25% for Balanced and 10% for Growth. Securities can take time to mature.</small>'+
       '<label class="top"><input id="ibretirement" type="checkbox" '+((choice.retirement??m.retirement)?'checked':'')+'> Compete for employer retirement plans</label>'+
       '<div class="row top">'+btn('rebalance','Apply strategy','primary')+btn('cashout','Return free cash to deposits')+'</div>'+
       '<section class="art45 top"><h4>Holdings, maturities and employer plans</h4>'+
       '<p class="small">Client shares carry no takeover votes. Six-month city bonds repay principal with a coupon tied to project performance. Retirement savings stay in custody when an employer switches providers.</p>'+
       schedules+equity+plans+
       '<p>Closing transfers client assets to an independent custodian and returns operating cash to the parent.</p>'+btn('withdrawBroker','Close investment firm')+'</section></section>';
   }
   const agency=o.boomtowns&&a?coverage():'<section class="panel"><div class="between"><h3>Insurance agency</h3><span class="pill">'+(a?a.until<=g.month?'Renew now':'Open':'Available')+'</span></div>'+
     (a?kv('Operating cash',cash(a.cash))+kv('Active policies',policies.length+' / 9')+kv('Last commission less payroll',cash(a.earned-(a.expense||0)))+
     kv('Credentials due','M'+a.until)+kv('Policies renewing this month',a.next||0)+
     '<p>Property, liability and benefits policies compete for nine slots. Each policy lasts six months. An expired license releases all clients.</p>'+
     '<label>Prioritize this line<select id="ibline">'+options(I.insuranceKinds,a.focus)+'</select></label><div class="row top">'+btn('outreach','Set focus')+btn('renew','Renew 12 months · $4,000',a.until<=g.month+1?'primary':'')+'</div>'+
     '<section class="art45 top"><h4>Renewals and monthly commissions</h4>'+policies.join('')+'<p>Closing sends agency cash to the parent and releases clients for fresh bids.</p>'+btn('withdrawAgency','Close agency')+'</section>':
     (o.boomtowns?'<p>Start with commissions from up to nine policies, then choose whether to underwrite claims. Payroll costs $1,800 a month.</p>':'<p>Compete to insure employers. A producer can service nine policies. Earn more than $1,800 a month in commissions to cover payroll.</p>')+kv('Setup and first credentials','$12,000')+kv('Operating cash','$30,000')+btn('agency','Launch agency · $42,000','primary full',h.cash<42000))+'</section>';
   const broker=o.boomtowns&&m?portfolio():'<section class="panel"><div class="between"><h3>Investment firm</h3><span class="pill">'+(m?'Open':'Available')+'</span></div>'+
     (m?kv('Operating cash',cash(m.cash))+kv('Fees less custody costs',cash(m.earned-(m.expense||0)))+kv('Client assets · held separately',cash(s.client))+
     kv('Client cash · investment fund',cash(m.cashHeld)+' · '+cash(m.fund))+kv('Six-month notes',cash(s.client-m.cashHeld-m.fund))+
     kv('Last client distributions',cash(m.distributions))+kv('Transferred from deposits',cash(m.net||0))+
     '<p>Each month clients move some unlocked savings from your focus market. Growth uses a fund. Income and Balanced also buy six-month notes. Coupon payments depend on the issuer’s available cash.</p>'+
     '<label>Client mandate<select id="ibmandate">'+options(I.mandateNames,m.kind)+'</select></label>'+
     '<label class="top">Cash reserve · <output id="ibbufferValue">'+m.buffer+'%</output><input id="ibbuffer" type="range" step="5" min="10" max="80" value="'+m.buffer+'"></label>'+
     '<small>Income keeps at least 40% liquid, Balanced 25% and Growth 10%. Notes remain invested until maturity.</small>'+
     '<label class="top">Custody<select id="ibcustody"><option value="independent">Independent · 0.95% annual fee · $900/mo</option><option value="internal" '+(m.custody==='internal'?'selected':'')+'>In-house · 1.25% annual fee · $1,300/mo</option></select></label>'+
     '<div class="row top">'+btn('rebalance','Apply mandate','primary')+btn('cashout','Return free cash to deposits')+'</div>'+
     '<section class="art45 top"><h4>Upcoming maturities and closure</h4>'+m.notes.map(x=>kv('M'+x.due,cash(x.amount))).join('')+
     '<p>Closing transfers client property to an independent custodian. Operating cash returns to the parent.</p>'+btn('withdrawBroker','Close investment firm')+'</section>':
     (o.boomtowns?'<p>Manage household savings and employer retirement plans. Transfers from customer savings reduce bank deposits and cash. Your starting fee covers custody at about $1.14m in client assets.</p>':
     '<p>A separate investment firm earns fees on money clients move out of savings. At the starting fee it needs about $1.14m under management to cover custody costs.</p>')+
     kv('Launch fee','$12,000')+kv('Operating cash','$50,000')+btn('brokerage','Launch firm · $62,000','primary full',h.cash<62000))+'</section>';
   const finance='<section class="panel"><h3>Move capital</h3>'+kv('Available bank earnings',cash(s.limit))+
     '<p>The bank can send retained profits up to 3% of equity while protecting reserves and capital. Incoming funds are available next month.</p>'+
     '<label>Amount ($)<input id="ibmove" type="number" min="1" value="'+Math.min(25000,s.limit||h.cash)+'"></label>'+
     '<div class="row top">'+btn('remit','Send to parent','',!s.limit)+btn('support','Send to bank','',!h.cash)+'</div>'+
     (o.ownership?'<section class="art45 top"><h4>Retire outside shares</h4><p>Buy back up to 5% each month from the public using parent funds. A share issue or dividend uses the same capital decision.</p>'+
     kv('Opening price',cash(issuer.lastPrice))+'<label>Shares<input id="ibretire" type="number" min="1" value="10"></label>'+btn('repurchase','Stage buyback','full top')+'</section>':'')+'</section>';
   const report='<section class="panel"><h3>Group statement</h3>'+kv('Bank equity',cash(b.equity))+kv('Parent cash',cash(h.cash))+kv('Operating companies',cash(s.subs))+kv('Employer shares',cash(s.companies))+kv('Acquisition debt',cash(-s.borrowed))+kv('Combined equity',cash(s.equity))+
     '<p class="small">Transfers inside the group cancel out. Client assets stay outside equity. Employer holdings use the latest quote.</p>'+
     (h.history.length?'<section class="art45"><h4>Nonbank returns and closing cash</h4>'+h.history.map(v=>kv('M'+v.month,cash(v.profit)+' · '+cash(v.closing))).join('')+'</section>':'')+'</section>';
   const jobs='<section class="panel"><h3>Integration</h3><p>One spare construction slot and $600 of parent cash advance one project each month. Debt continues during a pause.</p>'+
     h.jobs.map(x=>kv(esc(x.name),x.left+' mo left')).join('')+(h.jobs.length?btn('pauseDeal',h.pause?'Resume integration':'Pause integration','full top'):'<small>No pending integration work.</small>')+
     h.debts.map(x=>kv(esc(x.name)+' · 8% loan',cash(x.balance)+' left')).join('')+'</section>';
   return summary+'<div class="split"><div class="stack">'+agency+broker+'</div><aside class="stack">'+finance+report+jobs+'</aside></div>';
 }
 function employers(){
   const h=b.private.group,companies=g.companies.filter(c=>c.status!=='Closed');
   if(!companies.length)return banner('No local employers are operating.');
   const active=companies.find(c=>c.id===cursor.get(pageKey(g,p.id)+':firm'))||companies[0],r=active.register;
   const n=r.holders[b.id]||0,ask=Math.ceil(r.rate*1.10),t=r.offer,review=h.reviews[active.id]>=g.month;
   const value=Math.max(0,510-n)*ask;
   const selector='<label>Employer<select id="ibfirm">'+companies.map(c=>'<option value="'+esc(c.id)+'" '+(active===c?'selected':'')+'>'+esc(c.name)+(c.register.offer?' · Tender open':'')+'</option>').join('')+'</select></label>';
   const trade='<section class="panel"><h3>Employer exchange</h3><p>Use parent cash to bid for a minority holding. A separate tender can win 51% control. Banking contracts remain competitive.</p>'+
     selector+kv('Parent cash',cash(h.cash))+kv('Last quote',cash(r.rate))+kv('Outside shares',whole(1000-(r.managed||0)-Object.values(r.holders).reduce((n,x)=>n+x,0)))+
     kv('Your holding',n+' / 1,000 · '+pct(n/10))+kv('Cost · market value',cash(h.basis[active.id]||0)+' · '+cash(n*r.rate))+
     (t?banner('Trading pauses for a control offer.'):('<div class="g2 top"><label>Shares<input id="ibquantity" min="1" type="number" value="'+(n||50)+'"></label>'+
     '<label>Limit per share ($)<input id="iblimit" type="number" min="1" value="'+r.rate+'"></label></div><p id="ibstakeCost"></p>'+
     '<div class="row">'+btn('buyStake','Buy shares','primary',n>=490)+btn('sellStake','Sell shares','',!n)+'</div><small>Highest bids receive available outside shares at the opening quote. Orders can fill partly. Purchases stop at 49%.</small>'))+'</section>';
   const tender='<section class="panel"><h3>Company control</h3>'+
     (t?kv('Buyer',name(t.buyer))+kv('Offer per share',cash(t.rate))+kv('Closes','M'+t.due)+(t.buyer===b.id?banner('Keep the bid funded until closing. Financing is checked again at settlement.'):
       n?'<label>Shares to tender<input id="ibtender" type="number" value="'+n+'" min="0" max="'+n+'"></label><div class="row top">'+btn('respond','Tender shares')+
       (n>500&&!t.delayed?btn('delay','Delay one month · $5,000'):'')+'</div><small>If delayed, confirm again next month.</small>':'<p>You hold no shares in this employer.</p>'):
       n>500?'<p>Once integration finishes, set how this company uses surplus funds each month.</p>'+
         kv('Current policy',r.reinvest===b.id?'Reinvest':'Distribute')+btn('payout',r.reinvest===b.id?'Resume owner distributions':'Reinvest in expansion','full top',h.jobs.some(j=>j.name===active.name)):
       review?kv('Review valid through','M'+h.reviews[active.id])+kv('Shares needed for 51%',510-n)+
         kv('Minimum total cost',cash(value))+kv('Recent payroll cushion',pct(100*active.cash/Math.max(1,active.employees*4300)))+
         '<label>Offer per share ($)<input id="ibcontrol" type="number" min="'+ask+'" value="'+ask+'"></label>'+
         '<label><input type="checkbox" id="ibborrow">Finance half at 8% over 24 months</label><p id="ibtenderCost"></p>'+
         btn('control','Start tender','primary full')+'<small>Commit at least 10% above the quote. Owners may tender next month. Financing and available shares determine whether the offer closes.</small>':
       '<p>Pay for a six-month review to unlock a controlling bid. Closing starts up to six months of integration work.</p>'+btn('review','Review employer · $3,000','full'))+'</section>';
   const details='<section class="panel"><h3>'+esc(active.name)+'</h3><p>'+esc(active.sector)+' · '+loc(active.district)+'</p>'+
     kv('Revenue',cash(active.revenue))+kv('Operating cash',cash(active.cash))+kv('Monthly wages',cash(active.employees*4300))+
     kv('Risk',active.risk+' / 100')+kv('Last payout per share',cash(r.dividend))+
     (r.managed?kv('Client shares · nonvoting',whole(r.managed)):'')+
     (r.retirement?kv('Retirement plan',name(r.retirement.bank)+' · M'+r.retirement.due):'')+
     Object.entries(r.holders).map(([id,n])=>kv(name(id),pct(n/10))).join('')+
     Object.entries(r.cover).map(([k,q])=>kv(k,name(q.bank)+' · M'+q.due)).join('')+'</section>';
   const book='<section class="panel"><h3>Holdings and public tenders</h3>'+companies.filter(c=>c.register.holders[b.id]||c.register.offer).map(c=>
     '<div class="kv">'+btn('firm:'+c.id,esc(c.name),'flat')+'<b>'+pct((c.register.holders[b.id]||0)/10)+(c.register.offer?' · tender':'')+'</b></div>').join('')+
     '<small>Holdings do not include your personal investments.</small></section>';
   return '<div class="split"><div class="stack">'+trade+tender+'</div><aside class="stack">'+details+book+'</aside></div>';
 }
 function shares(){
   return '<div class="split"><section class="panel"><div class="between"><h2>Share register</h2><span class="pill">Personal account</span></div>'+
     '<p>Trade with outside investors at the opening quote. Competing buyers share the available stock. Your bank’s deposits cannot pay for a trade.</p>'+
     '<div class="scroll"><table><thead><tr><th>Bank</th><th>Quote</th><th>Holding</th><th>Stake</th><th>Value</th></tr></thead><tbody>'+live(g).map(x=>{
       const i=g.issuers[x.id],n=i.holdings[p.id]||0;
       return '<tr><td><b>'+name(x.id)+'</b></td><td>'+cash(i.lastPrice)+'</td><td>'+whole(n)+'</td><td>'+pct(100*n/i.units)+'</td><td>'+cash(n*i.lastPrice)+'</td></tr>';
     }).join('')+'</tbody></table></div><div class="line"></div><h3>Investment activity</h3>'+receipts()+'</section>'+
     '<aside class="stack"><section class="panel"><p class="upper">Personal wealth</p><h2>'+cash(p.wealth)+'</h2>'+kv('Available cash',cash(p.cash))+kv('Listed holdings',cash(p.portfolioValue))+kv('Gain since setup',cash(p.wealth-p.initialWealth))+'</section>'+
     '<section class="panel"><h3>Trade shares</h3><label>Issuer<select id="ibissuer">'+live(g).map(x=>'<option value="'+esc(x.id)+'">'+name(x.id)+'</option>').join('')+
     '</select></label><label class="top">Shares<input type="number" value="10" id="ibunits" step="1" min="1"></label><div id="iborder"></div>'+
     '<div class="row top">'+btn('buy','Buy shares','primary grow')+btn('sell','Sell shares','grow')+'</div></section></aside></div>';
 }
 function governance(){
   const i=b&&g.issuers[b.id],full=o.governance==='full',passive=o.governance==='passive';
   const recalls=full?live(g).filter(x=>g.issuers[x.id].holdings[p.id]>g.issuers[x.id].units/2&&whom(g,x.id)):[];
   return '<div class="split"><div class="stack"><section class="panel"><div class="between"><h2>Shareholder ballots</h2><span class="pill">'+esc(o.governance.toUpperCase())+'</span></div><p>'+
     (passive?'Investors receive dividends and sale proceeds. Management decides transactions.':'Approval requires more than half of all eligible shares. The voting roll is fixed when a motion opens. Missing votes count as abstentions.')+'</p>'+
     (!g.motions.length?banner('No motions are awaiting a vote.'):'')+'</section>'+
     g.motions.map(m=>{
       const n=m.roll[p.id]||0,yes=m.outsideYes,threshold=Math.floor(m.units/2)+1;
       return '<section class="panel"><div class="between"><b>'+name(m.bank)+'</b><span class="pill warn">Closes this month</span></div><h3 class="top">'+esc(I.title(g,m))+'</h3>'+
          kv('Approval threshold',whole(threshold)+' / '+whole(m.units))+kv('Outside votes in favor',whole(yes))+kv('Your eligible shares',whole(n))+
          '<div class="bar"><i style="width:'+100*yes/m.units+'%"></i></div>'+
          (n?'<div class="row top">'+btn('yes:'+m.id,'Support','primary')+btn('no:'+m.id,'Oppose')+'</div>':'<p>You hold no shares on the voting roll.</p>')+'</section>';
     }).join('')+
     (recalls.length?'<section class="panel"><h3>Controlling stakes</h3><p>Request a shareholder vote to remove an executive.</p>'+recalls.map(x=>btn('recall:'+x.id,'Call recall at '+name(x.id))).join('')+'</section>':'')+
     '</div><aside class="stack">'+(b?'<section class="panel"><h3>Capital decisions</h3>'+kv('Issued shares',whole(i.units))+kv('Your stake',pct(100*(i.holdings[p.id]||0)/i.units))+
      '<p>Issue 20% more shares to outside investors. Your stake would fall to '+pct(100*(i.holdings[p.id]||0)/(i.units+Math.floor(i.units*.2)))+'. The price is set at settlement.</p>'+btn('issue','Propose share issue','full')+
      '<div class="line"></div><p>Distribute up to 1% of equity, subject to the bank’s cash and capital limits.</p>'+btn('dividend','Propose dividend','full')+'</section>'+
      (full?'<section class="panel"><h3>Board elections</h3>'+kv('Directors',esc(i.director))+kv('Confidence',i.confidence+'%')+
      '<p>Growth directors expect monthly profit over 0.5% of equity. Stewardship directors favor healthy reserves and a reputation of 55 or higher. A dismissal vote opens below 25% confidence.</p>'+
      '<div class="row">'+btn('growth','Growth')+btn('steward','Stewardship')+'</div></section>':''):'')+
     '<section class="panel"><h3>Control rules</h3>'+kv('Unsolicited offers',o.hostile?'Allowed':'Disabled')+kv('After a sale',o.career?'Continue career':'Elimination')+'</section></aside></div>';
 }
 function receipts(){
   return (p.receipts||[]).map(x=>'<div class="note"><span class="pill">M'+x.month+'</span><span class="grow">'+esc(x.text)+'</span></div>').join('')||'<p>Trades and personal proceeds will appear here.</p>';
 }
 function career(){
   const jobs=live(g).filter(x=>!whom(g,x.id)),e=g.entry;
   return '<div class="split"><div class="stack"><section class="panel"><h2>'+esc(p.name)+'</h2><p>'+(!p.active?'Your active role has ended.':b?'Managing '+name(b.id)+' since month '+p.started+'.':'Choose an available appointment. The bank keeps its existing staff, accounts and financial record.')+'</p>'+
   (p.career||[]).map(x=>kv(name(x.bank)+' · M'+x.from+'–'+x.to,esc(x.reason))).join('')+
   (p.active&&b?kv('Months in office',whole(p.tenure))+kv('Earnings during tenure',cash(b.earnings-(p.startEarnings||0))):'')+'</section>'+
   (!b&&p.active?'<section class="panel"><h3>Executive openings</h3>'+(jobs.length?jobs.map(x=>'<div class="note"><div class="grow"><b>'+name(x.id)+'</b><p>'+cash(x.equity)+' equity · '+x.staff+' staff · '+Works.sites(x).length+' offices</p></div>'+btn('apply:'+x.id,'Accept role','primary')+'</div>').join(''):'<p>No openings. Advance a month to watch for new banks.</p>')+
     (e&&o.ownership?'<div class="line"></div><p>Invest '+cash(e.buyIn)+' of your own capital to lead '+esc(e.name)+' if its entry goes ahead.</p>'+btn('found','Found bank','primary',p.cash<e.buyIn):'')+'</section>':'')+
   '<section class="panel"><h3>Recent activity</h3>'+receipts()+'</section></div><aside class="stack"><section class="panel"><h3>Campaign rules</h3>'+kv('After leaving office',o.career?'Career continues':'Elimination')+kv('Personal ownership',o.ownership?'Enabled':'Disabled')+(o.ownership?p.active?kv('Personal cash',cash(p.cash))+kv('Holdings',cash(p.portfolioValue)):kv('Wealth at exit',cash(p.exitWealth))+kv('Personal gain at exit',cash(p.exitWealth-p.initialWealth)):'')+'</section>'+opportunity()+'</aside></div>';
 }
 const tabs=tabsFor(g,p).filter(t=>b||t!=='Market');
 const short={Investments:'Invest',Governance:'Votes','Financial group':'Group',Employers:'Firms'};
 const views=tabs.length<2?'':`<nav class="topics45 ownershipViews45" aria-label="Ownership and career">
  ${tabs.map(t=>{
    const count=t==='Governance'&&g.motions.length?' · '+g.motions.length:'';
    return `<button data-ib="tab:${t}" aria-label="${t}${count}" aria-pressed="${t===tab}">${short[t]?'<span>'+t+count+'</span><span>'+short[t]+count+'</span>':t}</button>`;
  }).join('')}</nav>`;
 return '<div id="ib-panel" class="stack">'+views+summary()+
   (tab==='Market'?market():tab==='Investments'?shares():tab==='Governance'?governance():tab==='Financial group'?groupDesk():tab==='Employers'?employers():career())+'</div>';
}

function bind(g,pid,plan,update,edit){
 const area=document.querySelector('#ib-panel');if(!area)return;
 const p=g.players.find(x=>x.id===pid),b=bank(g,p.bank),
       $=id=>area.querySelector('#ib'+id),I=root.Industry,esc=root.UI.esc,
       market=b&&selected(g,p)==='Market',owned=market?I.inventory(g,b):[];
 const orders=plan.industry||[];
 area.closest('.work45').dataset.view=selected(g,p);
 // Restore the staged quote before calculating previews or enhancing
 // selects. Selecting an order must never submit a replacement.
 if(edit){
   const set=(id,value)=>{
     const input=$(id);
     if(!input||value===undefined)return;
     if(input.type==='checkbox')input.checked=value;else input.value=value;
   };
   switch(edit.type){
     case 'buy':case 'sell':set('issuer',edit.target);set('units',edit.units);break;
     case 'buyStake':case 'sellStake':set('quantity',edit.units);set('limit',edit.rate);break;
     case 'control':set('control',edit.rate);set('borrow',edit.borrow);break;
     case 'respond':set('tender',edit.units);break;
     case 'support':case 'remit':set('move',edit.amount);break;
     case 'outreach':set('line',edit.kind);set('mode',edit.mode);break;
     case 'rebalance':
       set('mandate',edit.kind);set('custody',edit.custody);set('buffer',edit.buffer);
       set('fee',edit.fee);set('retirement',edit.retirement);break;
     case 'repurchase':set('retire',edit.units);break;
     case 'takeover':set('target',edit.target);break;
     case 'list':{
       const i=owned.findIndex(l=>Object.entries(edit.lot).every(([k,v])=>l[k]===v));
       if(i>=0)set('lot',i);break;
     }
   }
 }
 function send(next){
   const problem=I.validate(g,p,{industry:next});
   if(problem){root.UI.toast(problem);return}
   update({industry:next});
 }
 function lotPreview(){
   const l=owned[+$('lot').value],value=root.Econ.quote(g,b.id,l)?.value||0;
   $('lotpreview').innerHTML=kv(l.type==='bank'?'Book equity':'Reference value',cash(value))+kv('Minimum bid',cash(I.floorBid(l.type,value)))+
    (l.type==='bank'?banner('A whole-bank sale ends this appointment. Buyers can also bid on individual lots. '+(g.opts.career?'You can seek another role.':'Your active participation ends after a sale.'),true):'');
 }
 function targetPreview(){
   const target=bank(g,$('target').value);
   $('hostile').value=edit?.type==='takeover'&&edit.target===target.id?edit.price:Math.ceil(Math.max(1,target.equity*1.18));
   const notice=()=>{
    const margin=b.cash-Number($('hostile').value)-I.reserve(b);
    $('terms').textContent='Book equity '+cash(target.equity)+' · minimum '+cash(I.floorBid('bank',target.equity))+' · '+cash(margin)+' above your cash floor before operations.'+(margin<0?' Secure funding before bidding.':'');
    $('terms').classList.toggle('bad',margin<0);
   };
   $('hostile').oninput=notice;notice();
 }
 function orderPreview(){
   const id=$('issuer').value,i=g.issuers[id],n=+$('units').value,qty=i.holdings[p.id]||0,available=i.units-Object.values(i.holdings).reduce((s,v)=>s+v,0);
   $('order').innerHTML=kv('Cash required',cash(n*i.lastPrice))+kv('Available shares',whole(available))+kv('Held shares',whole(qty))+
    (qty?kv('Outside demand',whole(Math.floor(i.outsideCash/i.lastPrice))+' shares'):'');
 }
 function switchFirm(id){
   cursor.set(pageKey(g,p.id)+':firm',id);
   update({});
 }
 if($('firm')){
   $('firm').onchange=()=>switchFirm($('firm').value);
   if($('limit')){
     const preview=()=>$('stakeCost').textContent='Maximum order value '+cash((+$('quantity').value)*(+$('limit').value))+' at your limit.';
     $('limit').oninput=$('quantity').oninput=preview;preview();
   }
   if($('control')){
     const r=g.companies.find(c=>c.id===$('firm').value).register;
     const preview=()=>{
       const amount=(510-(r.holders[b.id]||0))*(+$('control').value),debt=$('borrow').checked?Math.floor(amount/2):0;
       $('tenderCost').textContent=cash(amount-debt)+' parent cash at closing'+(debt?' and '+cash(debt)+' debt. First payment '+cash(Math.ceil(debt/24)+Math.ceil(debt*.08/12)):'')+'.';
     };
     $('control').oninput=$('borrow').onchange=preview;preview();
   }
 }
 if($('buffer')){
   $('buffer').oninput=()=>$('bufferValue').value=$('buffer').value+'%';
   $('buffer').oninput();
 }
 if($('issuer')){$('issuer').onchange=orderPreview;$('units').oninput=orderPreview;orderPreview()}
 if($('lot')){$('lot').onchange=lotPreview;lotPreview()}
 if($('target')){$('target').onchange=targetPreview;targetPreview()}
 for(const input of area.querySelectorAll('[data-ibcost]')){input.oninput=()=>{
    const l=g.listings.find(x=>x.id===input.dataset.ibcost);
    const output=input.closest('article').querySelector('[data-ibnet]'),net=b.cash-Number(input.value)-(l.lot.type==='loans'?l.value:0);
    const margin=net-I.reserve(b);
    const seller=bank(g,l.seller),base=b.loans+.2*b.securities;
    const capacity=b.equity+((l.lot.type==='bank')?seller.equity:0)-Number(input.value)-.08*(base+(l.lot.type==='loans'?l.value:l.lot.type==='bank'?seller.loans:0));
    const overlap=l.lot.type==='branch'&&Works.count(b,l.lot.district)>=Works.limit;
    output.textContent=cash(net)+' cash remaining before operations. '+
      (overlap?'All three office slots are taken here.':margin<0?'This bid leaves a '+cash(-margin)+' reserve gap. Arrange funding.':capacity<0?'Capital is tight. Consider issuing shares.':'The bank will recheck cash and capital at closing.');
    output.classList.toggle('bad',margin<0||overlap||capacity<0);
   };
   if(edit?.type==='bid'&&edit.id===input.dataset.ibcost)input.value=edit.price;
   input.oninput()
 }
 for(const button of area.querySelectorAll('[data-ib]'))button.onclick=()=>{
   const [op,id]=button.dataset.ib.split(':');
   if(op==='tab'){
     cursor.set(pageKey(g,pid),id);
     update({});
     document.querySelector('.ownershipViews45 [aria-pressed=true]')?.focus({preventScroll:true});
     return
   }
   if(op==='undo'){send(orders.filter((x,i)=>i!==+id));return}
   let x={type:op};
   if(op==='firm'){switchFirm(id);return}
   if(I.isGroup(x)){
     if(op==='remit'||op==='support')x.amount=+$('move').value;
     if(op==='repurchase')x.units=+$('retire').value;
     if(op==='outreach')x.kind=$('line').value;
     if(op==='outreach'&&$('mode'))x.mode=$('mode').value;
     if(op==='rebalance'&&$('fee'))Object.assign(x,{fee:$('fee').value,retirement:$('retirement').checked});
     if(op==='rebalance')Object.assign(x,{kind:$('mandate').value,buffer:+$('buffer').value,custody:$('custody').value});
     if(op==='pauseDeal')x.pause=!b.private.group.pause;
     if($('firm')){
       x.target=$('firm').value;
       if(op==='buyStake'||op==='sellStake')Object.assign(x,{units:+$('quantity').value,rate:+$('limit').value});
       if(op==='control')Object.assign(x,{rate:+$('control').value,borrow:$('borrow').checked});
       if(op==='respond')x.units=+$('tender').value;
       if(op==='payout')x.reinvest=g.companies.find(c=>c.id===x.target).register.reinvest!==b.id;
     }
   }
   if(op==='list')x.lot=owned[+$('lot').value];
   if(op==='takeover'){x.target=$('target').value;x.price=+$('hostile').value}
   if(op==='bid'){x.id=id;x.price=+button.closest('article').querySelector('[data-ibcost]').value}
   if(op==='buy'||op==='sell'){x.target=$('issuer').value;x.units=+$('units').value}
   if(op==='apply'||op==='recall')x.target=id;
   if(op==='growth'||op==='steward')x={type:'director',candidate:op==='growth'?'Growth':'Stewardship'};
   if(op==='yes'||op==='no')x={type:'vote',id,yes:op==='yes'};
   send([...orders.filter(y=>I.orderKey(y)!==I.orderKey(x)),x]);
 };
}
function openGroup(g,pid){
 cursor.set(pageKey(g,pid),'Financial group');
}
function selection(g,p){
 return {name:selected(g,p),firm:cursor.get(pageKey(g,p.id)+':firm')};
}
function select(g,pid,{name,firm}){
 const key=pageKey(g,pid);
 cursor.set(key,name);
 if(name==='Employers')cursor.set(key+':firm',firm);
}
root.Board={render,bind,openGroup,selection,select};
})(globalThis);

