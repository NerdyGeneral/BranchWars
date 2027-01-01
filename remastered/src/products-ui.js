/* Banking workbench. All edits go into the executive's unsubmitted plan. */
(function(root){
  'use strict';
  if(typeof module==='object'&&module.exports&&!root.DivisionsUI)require('./divisions-ui.js');
  const entries=Object.entries;
  const text={
    retail:{
      essential:'Low cost. A good starting point for everyday households.',
      rewards:'Sign up more cardholders and attract connected households. $1,200 monthly.',
      highYield:'Attract larger balances. Pay an extra 0.35% on all household deposits.'
    },
    business:{
      relationship:'Keep existing contracts when rivals bid for them.',
      treasury:'Compete harder for merchant and payroll contracts. $3,600 monthly and one service slot unless Digital Treasury is active.',
      entrepreneur:'Win new business, especially smaller firms. Renewals are harder.'
    },
    cards:{
      off:'No new cards or purchase fees. Customers keep repaying their balances.',
      partner:'Earn 0.6% per purchase. Your partner funds new balances and takes the credit risk.',
      issued:'Earn 1.5% per purchase plus interest. You fund new balances and absorb defaults.'
    },
    wealth:{
      off:'Stop accepting investments. Clients withdraw over time and fee income ends.',
      advice:'Help clients plan investments. Earn $680 per $1 million advised each month.',
      managed:'Manage investments directly. Earn $1,200 per $1 million each month.'
    }
  };
  const presets={
    home:['Home & property',[70,0,0,0,30]],small:['Small business',[0,0,0,100,0]],
    balanced:['Balanced',[74,0,26,0,0]],
    mortgage:['Mortgage franchise',[100,0,0,0,0]],
    middle:['Middle-market lending',[0,100,0,0,0]],
    consumer:['Consumer finance',[0,0,100,0,0]],
    local:['Local businesses',[0,0,0,65,35]]
  };
  const money=n=>root.UI.money(n),esc=s=>root.UI.esc(s);
  const pct=n=>n.toFixed(2)+'%';
  const panel=(title,content)=>`<section class="panel stack"><h3>${title}</h3>${content}</section>`;
  const kv=(key,value)=>`<div class="kv"><span>${key}</span><b>${value}</b></div>`;
  const hint=(content,warn=false)=>`<div class="hint small${warn?' alert':''}">${content}</div>`;
  const button=(action,label,on=false,disabled=false)=>`<button type="button" data-product-action="${action}" class="choice${on?' on':''}" ${disabled?'disabled':''}>${label}</button>`;
  const check=(field,value,label)=>`<label><input type="checkbox" data-product-field="${field}" ${value?'checked':''}>${label}</label>`;
  const option=(id,label,value)=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`;
  const district=(g,d)=>esc(d.name)+(g.districts.length>6?' · City '+(d.city+1):'');
  function policyOptions(g) {
    const base=n=>Math.round(Math.max(.25,g.baseRate+n)*20)/20;
    return {
      deposit:['Deposit pricing',[
        ['Protect margin',{depositRate:base(-3)},'Pay less to savers. Expect slower acquisition.'],
        ['Balanced',{depositRate:base(-2.25)},'Keep funding costs and demand in balance.'],
        ['Win deposits',{depositRate:base(-.8)},'Compete for balances that may leave if rates fall.']
      ]],
      lending:['Lending standards',[
        ['Conservative',{loanRate:base(4.35),growth:20},'Limit loan demand and credit losses.'],
        ['Balanced',{loanRate:base(3.75),growth:50},'Aim for moderate growth and losses.'],
        ['Growth',{loanRate:base(3.15),growth:90},'Draw more borrowers. Expect losses and higher risk.']
      ]],
      capital:['Capital strategy',[
        ['Build liquidity',{reserve:18},'Keep more cash for unexpected withdrawals.'],
        ['Balanced',{reserve:10},'Hold a normal cash buffer.'],
        ['Reinvest',{reserve:6},'Free cash for lending. Less protection against outflows.']
      ]]
    };
  }
  function policies(g,b,p={}){
    const policy={...b.policy,...p.policy};
    return `<section class="panel stack"><h3>Policy presets</h3>
      <p class="small">Choose an approach for each decision. The current match is marked below. Set exact rates and growth under Rates &amp; comparison.</p>
      <div class="g3">${entries(policyOptions(g)).map(([key,[label,choices]])=>`<div class="stack">
      <h4>${label}</h4>${choices.map(([title,numbers,detail],i)=>{
        const values=entries(numbers).map(([k,v])=>k==='growth'?v+'% growth':k==='reserve'?v+'% reserve':pct(v)).join(' · ');
        const active=entries(numbers).every(([k,v])=>policy[k]===v);
        return `<button class="choice product-preset" aria-pressed="${active}" data-product-preset="${key}:${i}"><b>${title}</b>
        <span class="good">${values}</span><small>${detail}</small></button>`;
      }).join('')}</div>`).join('')}</div></section>`;
  }
  function service(g,b,p,c) {
    const P=root.Products;
    if(c.status==='Closed')return '';
    if(c.deposit!==b.id)return hint('Win this employer’s operating deposits to choose a service plan next month. Bids for separate contracts remain available.');
    const report=P.serviceReport(g,b,p),entry=report.info[c.id],key=entry.plan;
    const held=b.products.clients?.[c.id],warning=entry.misses>=1||(report.reserved+report.held>report.slots);
    const extra=P.plans[key][1];
    return `<section class="stack employerplan"><div class="between"><h3>Employer service plan</h3><span class="pill">${extra} units</span></div>
      <label>Primary service<select data-product-company="${esc(c.id)}">${entries(P.plans).filter(([id])=>!c.treasury||id!=='treasury').map(([id,[name,units]])=>option(id,name+' · '+units+' units',key)).join('')}</select></label>
      <p class="small">${P.plans[key][3]} ${c.treasury?'A separate treasury contract already covers cash management.':''} A plan adds work for your team. The employer keeps its independent payroll, processing and loan contracts.</p>
      <div class="small">${kv('Extra monthly fees',money(entry.revenue))+kv('Projected coverage',pct(100*entry.coverage))+kv('Satisfaction',String(held?.score??75)+' → '+entry.score+' / 100')+kv('Employees banking here',pct(entry.penetration))+kv('Bankwide service slots',(report.held+report.reserved)+' used / '+report.slots)}</div>
      ${hint(entry.misses?'This plan is at risk. Two months of poor coverage, low satisfaction or loyalty below 45 end the extra service. Check Business and Lending staff.':
        report.reserved+report.held>report.slots?'Extra services leave too few staff to cover all contracts. Add Business bankers or simplify plans.':
        'Each business banker can handle four service units or six contracts. The basic deposit is included. Other plans use spare contract slots.',warning)}
      <button type="button" data-act="pane:team">Assign bankers</button></section>`;
  }
  function health(g,b,p={}){
    const P=root.Products,s=b.products,h=g.companies.filter(c=>c.status!=='Closed'),report=P.serviceReport(g,b,p);
    const households=g.districts.reduce((n,d)=>n+(d.households[b.id]||0),0);
    const sensitive=Object.values(s.sensitive||{}).reduce((n,x)=>n+x,0);
    const income=g.loans.filter(l=>l.bank===b.id).reduce((n,l)=>n+l.principal*l.rate,0)
      +Object.values(b.private.book).reduce((v,m)=>v+Object.values(m).reduce((n,x)=>n+x.principal*x.rate,0),0);
    const clientRows=Object.values(report.info);
    const delivery=clientRows.length?clientRows.reduce((n,c)=>n+c.coverage,0)/clientRows.length:0;
    const month=rate=>(rate/12).toFixed(3)+'%';
    const funding=(b.deposits*b.policy.depositRate+P.effects(g,b).funding*1200)/Math.max(1,b.deposits);
    return `<div class="g2">
      ${panel('Book composition',`<div>${kv('Loans / deposits',b.deposits?pct(b.loans/b.deposits*100):'—')+kv('Rate-sensitive deposits',money(sensitive))+kv('Last household runoff',money(s.runoff||0))+kv('Loan yield per month',month(income/Math.max(1,b.loans)))+kv('Deposit cost per month',month(funding))+kv('Securities yield per month',month(g.baseRate))+kv('Principal received last month',money(s.principal||0))+kv('Credit losses last month',money(b.income.losses))}</div>
      <small>Yields reflect the current book. Rate-sensitive deposits can leave faster. The bank tracks them from your first month with this edition.</small>`)}
      ${panel('Customer relationships',`<div>${kv('Households',households.toLocaleString('en-US'))+kv('Businesses with deposits',clientRows.length)+kv('Merchant accounts',h.filter(c=>c.merchant===b.id).length)+kv('Assets under advice',money(s.assets))+kv('Projected plan coverage',clientRows.length?pct(delivery*100):'—')+kv('Last service plan fees',money(s.employerFees||0))+kv('Projected service plan fees',money(report.employerFees))}</div>
      <small>Employer plans are available on a company’s page after you win its operating deposits.</small>
      <div class="chiprow"><button data-act="page:firms">Open companies</button><button data-act="pane:team">Assign bankers</button></div>`)}
      </div>`;
  }
  function adviceChoice(b,p,id){
    if(id==='off')return 'Stop intake. Existing balances run off.';
    const q=Specialists46.advice(b,p,id);
    const fees=Math.round(root.Products.wealthCapacity(b,p)*q.rate),net=fees-q.support;
    return `${money(Math.round(q.rate*1000000))} per $1m monthly.
      <span class="return46"><b class="${net<0?'neg45':net>0?'pos45':''}">At capacity ${net>0?'+':''}${money(net)}/mo</b>
      <span>${money(fees)} fees less ${money(q.support)} support</span></span>`;
  }
  function choices(key,g,b,p){
    const P=root.Products,s=P.options(b,p);
    return entries(P.programs[key]).map(([id,label])=>{
      const selected=s[key]===id;
      const cost=b.products[key]===id?0:P.launches[key]?.[id]||0;
      const reason=P.validate(g,b,{...p,products:{[key]:id}});
      const status=cost?money(cost)+' setup':b.products[key]===id?'Current':'';
      const note=key==='cards'&&g.opts?.boomtowns===true?
        {partner:'Earn referral fees while a partner funds new balances and takes the credit risk.',
         issued:'Earn fees and interest. Your bank funds new balances and absorbs defaults.',off:text.cards.off}[id]:key==='wealth'&&g.opts.divisions?
         adviceChoice(b,p,id):text[key][id];
      return `<button type="button" style="display:block;text-align:left;padding:12px" class="choice ${selected?'on':''}"
        data-product-action="${key}:${id}" aria-pressed="${selected}" ${reason?'disabled':''}>
        <span class="between">${label}${status?'<small>'+status+'</small>':''}</span>
        <span class="small" style="display:block;margin-top:4px;font-weight:400">${note}</span>
        ${reason?'<span class="small bad">'+esc(reason)+'</span>':''}</button>`;
    }).join('');
  }
  function fit(g,b,p,live,x){
    const P=root.Products,s={...P.options(b,p),cardReserve:P.reserveShare(g,b)},style=p.strategy?.style||b.style;
    const forecast=root.Outlook.estimate(g,b,p),base=root.Outlook.estimate(g,b);
    const details={
      Community:'Relationship banking earns extra business service fees. Mortgage expertise improves new yields.',
      Commercial:'Company bids are stronger. Middle-market expertise improves new yields.',
      Premium:'High-yield savings adds affluent client fees. Mortgage and property expertise improves new yields.',
      Digital:'Rewards earn more from connected households. Entrepreneur earns extra merchant fees.'
    };
    const rate=p.policy?.loanRate??b.policy.loanRate;
    const yieldRate=P.shares(s).reduce((n,w,i)=>n+w*P.newRate(b,P.types[i],rate,p)/100,0);
    const reach=g.districts.reduce((n,d)=>n+(live.scope==='all'||live.scope===d.id?P.reach(d,live):0),0)/(live.scope==='all'?g.districts.length:1);
    return `<div class="g2">
      ${panel('Product fit · '+esc(style),`<p class="small">${details[style]||''}</p>
        <div>${kv('Segment fees',money(x.retailFees+x.platformFees))+kv('All program support',money(x.overhead))+kv('New loan yield',pct(yieldRate))+kv('Forecast profit',money(forecast.profit))+kv('Change from standing policies',money(forecast.profit-base.profit))}</div>
        <small>The comparison includes all draft decisions. New yields affect future loans.</small>
        <div class="chiprow"><button data-act="pane:loans">Loan mix</button><button data-act="pane:cards">Credit cards</button><button data-act="pane:investment">Wealth</button><button data-act="pane:research">Research</button></div>`)}
      ${panel('Deposit outlook',`<div>${kv('Offer reach in selected markets',pct(reach*100))+kv('Forecast funding cost',money(forecast.income.funding))+kv('Last household deposit change',money(s.organic||0))+kv('Maturing now',money(s.cds.reduce((n,t)=>n+(t.due<=g.month?t.amount:0),0)))+kv('Repricing adjustment this month',money(x.funding))}</div>
        <small>Funding depends on balances and the rate you offer. The adjustment includes savings premiums and fixed-rate CDs. New deposits depend on how customers compare your offer with other banks.</small>
        <div class="chiprow"><button data-act="pane:pricing">Set rates</button><button data-act="page:city">Explore districts</button></div>`)}</div>`
  }
  function maturity(g,s){
    const due=Array.from({length:6},(_,i)=>s.cds.reduce((v,t)=>v+(t.due===g.month+i?t.amount:0),0));
    const highest=Math.max(...due);
    if(!highest)return '<small>No CDs mature in the next six months.</small>';
    return `<div class="product-due">${due.map((n,i)=>`<div><small>${money(n)}</small><span style="height:${Math.max(2,54*n/highest)}px"></span>M${g.month+i}</div>`).join('')}</div>`;
  }
  function selector(key,caption,s){
    const values=root.Products.settings[key];
    return '<label>'+caption+'<select data-product-field="'+key+'">'+entries(values).map(([k,n])=>option(k,n,s[key])).join('')+'</select></label>';
  }
  function range(key,title,value,unit,max=100,step=25,min=0,field='field'){
    const id='account-'+key;
    return '<div class="service-range"><div class="between"><label for="'+id+'">'+title+'</label><b id="'+id+'-value">'+unit(value)+'</b></div>'+
      '<input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-product-'+field+'="'+key+'"></div>';
  }
  const signed=n=>(n>0?'+':'')+pct(n/100);
  function bookAccounts(g,b,p,s){
    const P=root.Products,r=s.review||{},queue=s.applications||[];
    const cap=P.reviewCapacity(b,p),space=cap-(s.transfers?Math.floor(cap*.25):0);
    const pending=queue.reduce((n,a)=>n+a.count,0);
    const result=selector('onboarding','Account opening policy',s)+
      hint(s.onboarding==='hold'?'No new accounts will open. Old files may expire.':s.onboarding==='priority'?'Pay $1,800 monthly for 50% more review capacity. One in five new files waits for review.':'Routine accounts open immediately. About one in three applicants needs review next month.')+
      '<div>'+kv('Files awaiting review',pending)+kv('Review capacity this month',space)+kv('Applications at expiry',queue.reduce((n,a)=>n+(a.month+3<=g.month?a.count:0),0))+'</div>'+
      (pending>space?hint('Add retail bankers or prioritize applications. Files expire after three months or if the product closes.',true):'')+
      check('transfers',s.transfers,'Offer existing savers an upgrade')+
      '<small>Reserve a quarter of file capacity to offer the promoted account. Transfers increase loyalty and never count as new money. CDs stay locked.</small>'+
      (pending?'<section class="art45"><h4>Waiting by district</h4>'+g.districts.map(d=>{
        const q=queue.filter(x=>x.district===d.id);
        return q.length?kv(district(g,d),q.reduce((n,x)=>n+x.count,0)+' files · '+money(q.reduce((n,x)=>n+x.amount,0))):'';
      }).join('')+'</section>':'');
    const sums=[0,0,0,0],offers={};
    for(const row of Object.values(s.balances||{}))for(const [id,n] of entries(row)){
      const [product,segment]=id.split('/');
      sums[segment]+=n;offers[product]=(offers[product]||0)+n;
    }
    const report=s.review?'<div>'+kv('Applications received',r.applied)+kv('Opened on arrival',r.immediate)+kv('Approved from queue',r.approved)+
      kv('Expired or no longer eligible',r.expired)+kv('New accounts funded',money(r.funded))+kv('Internal switches',r.converted+' · '+money(r.shifted))+
      kv('Household withdrawals',money(s.runoff))+kv('Other changes',money(s.organic-r.funded+s.runoff))+kv('Net change',money(s.organic))+
      kv('CDs released to available funds',money(r.released))+'</div>'+
      '<section class="art45"><h4>Flexible balances by product and audience</h4>'+entries(offers).map(([k,n])=>kv(P.offers[k][0],money(n))).join('')+
      '<hr>'+sums.map((v,i)=>kv(P.segments[i],money(v))).join('')+'<small>Two views of the same funds. Existing unclassified deposits use the district audience mix.</small></section>':
      '<p class="small">After the first month, compare applications, openings, account transfers, withdrawals and deposits by audience.</p>';
    return '<div class="g2">'+panel('Applications & upgrades',result)+panel('Last month · households',report)+'</div>';
  }
  function prices(g,b,p,s){
    const P=root.Products,r=P.reprice(g,b,p);
    const adjustment=Object.keys(s.owned).map(k=>range(k,P.offers[k][0],s.prices?.[k]||0,signed,50,5,-50,'price')).join('');
    return '<div class="g2">'+panel('Account rate adjustments',
      '<p class="small">Optional changes to the main deposit rate. Each slider affects only balances in that product. The district bonus still applies across eligible funds. A CD keeps its rate until maturity.</p>'+adjustment+
      '<button type="button" data-act="pane:pricing">Set base rates</button>')+
      panel('Six-month interest bill','<div>'+kv('Keep current prices',money(r.base))+kv('With this plan',money(r.draft))+kv('Cost change',money(r.draft-r.base))+'</div>'+
      '<div class="pricing-grid"><b>Month</b><b>Current</b><b>Plan</b><b>CDs due</b>'+r.rows.map(x=>'<span>M'+x.month+'</span><span>'+money(x.base)+'</span><span>'+money(x.draft)+'</span><span>'+money(x.due)+'</span>').join('')+'</div>'+
      '<small>Uses today’s balances and rolls scheduled launches, maturing CDs and renewals forward. Excludes debt interest and changes in deposits.</small>')+'</div>';
  }
  function cardPlan(g,b,p,s,stats,flow,setup){
    const P=root.Products,issued=s.cards==='issued',off=s.cards==='off',r=stats.cardStatement;
    const pol={...b.policy,...p.policy},used=b.household.cards||0,free=Math.max(0,s.cardCap-used);
    const notes={
      cashback:'Local merchant partners attract more applicants.',
      lowRate:'More customers carry a balance at a lower rate.',
      premium:'Higher spending and support costs. Strongest in affluent districts. Customers pay $48 a year in $4 monthly installments.'
    };
    const offers=entries(P.cardOffers).map(([k,offer])=>{
      const selected=s.cardOffers.includes(k);
      const x=P.cardTerms(g,b,{...s,cardOffers:[k]},p).lineup[k];
      const fee=pct(100*x.fee)+' fees'+(x.reward?' · '+pct(x.reward*100)+' rewards':'');
      const rate=issued?' · '+pct(x.apr)+' APR':'';
      return `<label class="card-offer ${selected?'active':''}">
        <input type="checkbox" data-card-offer="${k}" ${selected?'checked':''} ${selected&&s.cardOffers.length===1?'disabled':''}>
        <span><b>${offer.name}${rate}</b><small>${notes[k]}</small>
        <small>${money(offer.spend)} typical spend · ${fee}</small></span></label>`;
    }).join('');
    const local=s.cardOffers.includes('cashback')?
      `<small>${r.local} local merchant partner${r.local===1?'':'s'} · +${Math.min(6,r.local)*5}% Cashback application interest this month.</small>`:'';
    const select=off?hint('Customers continue paying their existing balances. Switch on an issuer to sign up new cardholders.'):
      `<div class="stack" id="lineup46"><b>Card lineup</b>
      <small>Offer one or more cards. Each customer uses one card. Each extra offer costs $900 a month.</small>
      ${offers}${local}</div>
      ${selector('cardIntake','New cardholders',s)}
      <small>A retail banker signs up new cardholders. Promotion costs $1,800 monthly. Pausing keeps current accounts active.</small>`;
    const bank=`<div class="stack">${choices('cards',g,b,p)}${select}</div>`;
    const cap=`<label>Bank-wide limit on outstanding card debt ($)
      <input id="card-cap" type="number" inputmode="numeric" min="0" max="${P.maxCardCap}" step="1" value="${s.cardCap}" data-product-field="cardCap"></label>
      <div class="chiprow">${[0,1000000,5000000,10000000].map(n=>`<button type="button" data-card-cap="${n}">${n?'$'+n/1e6+'m':'Pause new credit'}</button>`).join('')}</div>
      <div><div class="bar"><i style="width:${Math.min(100,100*used/Math.max(1,s.cardCap))}%"></i></div>
        ${kv('Used today',money(used))}${kv('Free today',money(free))}</div>`;
    const blocked=!pol.autoRetail?'Enable automatic retail lending.':!pol.lending?'Assign a lending banker.':
      !pol.retailBudget?'Raise the retail lending budget.':b.compliance>=80?'Resolve compliance concerns.':'';
    const policy=issued?hint(blocked||'Repayments free up room before new purchases. New credit shares the retail budget, loan processing, cash and capital with other loans.',!!blocked):
      hint('The limit applies only to debt held by your bank. Existing balances stay on your books and keep their rates.');
    const forecast=`<h4>Estimated this month</h4><div>
      ${kv('Accounts now → next month',s.accounts.toLocaleString('en-US')+' → '+flow.accounts.toLocaleString('en-US'))}
      ${kv('Cleared purchases',money(r.cleared))}
      ${issued?kv('New credit requested',money(r.eligible))+kv('New credit funded',money(r.financed)):
        !off?kv('Credit funded by partner',money(r.partnerFunded)):''}
      ${kv('Closing card debt',money(r.closing))}
      ${kv(issued?'Issuer interchange':'Partner referrals',money(r.fees-r.accountFees))}
      ${kv('Interest collected',money(r.interest))}${DivisionsUI.brandLines(r)}
      ${r.lineup.premium?kv('Premium account fees',money(r.accountFees)):''}
      ${kv('Rewards',money(-r.rewards))}${kv('Support',money(-r.support))}${r.national?UI.National.nationalFees(g,b,r):''}
      ${kv('Credit losses',money(-r.loss))}${kv('Monthly contribution',money(r.net))}
      ${setup?kv('One-time setup',money(-setup)):''}</div>
      ${r.declined?hint(money(r.declined)+' in purchases may be declined. '+(r.closing>=s.cardCap?'Check your limit before raising lending capacity.':'Check retail funding and processing capacity.'),true):''}
      <small>Estimates use today’s balances and available staff. Other loan approvals can reduce funding. Contribution excludes setup, funding and shared overhead.</small>
      <div class="chiprow"><button data-act="pane:loans">Loan mix</button><button data-act="pane:processing">Processing capacity</button></div>`;
    return `<div class="g2 card-plan">${panel('Credit cards',bank)}${panel('Card balance limit',cap+policy+forecast)}</div>`;
  }
  function cardResults(s){
    const r=s.statement;
    if(!r)return panel('Card statement','<p class="small">Your first statement will show purchases, payments, disputes and the amount your bank earned.</p>');
    const movement='<div>'+kv('Opening bank credit',money(r.opening))+kv('Minimum principal due',money(r.minimum))+
      kv('Principal received',money(r.paid))+kv('Merchant refunds',money(r.refund))+kv('Losses written off',money(r.loss))+
      kv('New revolving credit',money(r.financed))+kv('Closing bank credit',money(r.closing))+'</div>';
    const profit='<div>'+kv('Purchases',money(r.purchases))+kv('Reversals',money(r.reversed))+kv('Cleared purchases',money(r.cleared))+
      (r.lineup?kv('Paid in full',money(r.paidInFull))+(r.program==='issued'?kv('Declined purchases',money(r.declined)):
        r.program==='partner'?kv('Funded by partner',money(r.partnerFunded)):''):'')+
      kv('Disputes on bank balances',money(r.disputed))+kv('Dispute loss included in write-offs',money(r.denied))+
      kv('Interest collected',money(r.interest))+kv(r.program==='issued'?'Issuer interchange':'Partner referrals',money(r.fees-(r.accountFees||0)))+
      DivisionsUI.brandLines(r)+
      (r.lineup?.premium?kv('Premium account fees',money(r.accountFees)):'')+(r.lineup?kv('Rewards',money(-r.rewards))+kv('Card support',money(-r.support))+(r.national?kv('Distribution and national brands',money(-r.national.distribution-r.national.deals)):'')+kv('Credit losses',money(-r.loss)):kv('Card support',money(r.costs)))+
      kv('Contribution',money(r.net))+kv('Cumulative contribution',money(s.cardLifetime))+'</div>';
    const breakdown=r.lineup&&r.program!=='off'?'<section class="art45"><h4>Results by card</h4>'+entries(r.lineup).map(([k,x])=>
      '<h4>'+root.Products.cardOffers[k].name+' · '+x.accounts.toLocaleString('en-US')+' accounts</h4>'+
      kv('Cleared purchases',money(x.cleared))+kv(r.program==='issued'?'Interchange':'Referrals',money(x.fees-x.accountFees))+
      (x.accountFees?kv('Premium account fees',money(x.accountFees)):'')+kv('Rewards',money(-x.rewards))+
      kv('Account support',money(-x.support))+kv('New credit',money(x.credit-x.declined))).join('')+'</section>':'';
    return '<div class="g2">'+panel('Statement · month '+r.month,movement+
      hint('Principal payments return cash. Only interest and fees count as income. Borrowers keep paying balances already held by your bank after an issuer switch.'))+
      panel('Card results · '+root.Products.programs.cards[r.program],profit+breakdown+
      '<small>Contribution deducts bank credit losses and direct card expenses. Funding and shared overhead are separate.</small>')+'</div>';
  }
  function collections(g,b,p,s){
    const P=root.Products,r=s.arrears;
    const amount=range('collectionShare','Extra Lending time',s.collectionShare,n=>n+'%');
    const role=selector('recovery','Recovery approach',s);
    const slots=P.collectionSlots(b,p);
    const explain=s.recovery==='fast'?'Pursue payment sooner and recover more overdue principal now.':s.recovery==='workout'?'Give borrowers time to catch up. More accounts return to good standing.':'Balance immediate payments with longer-term cures.';
    const loans=Object.values(b.private.book).flatMap(row=>Object.values(row).flatMap(x=>x.cohorts||[]));
    const due=m=>loans.reduce((v,x)=>v+(x[2]<=m?x[0]:0),0);
    return (s.collections?role+'<small>'+explain+'</small>'+amount+hint(slots+' base lending slots reserved. '+root.Econ.loanSlots(b,p)+' still available for new lending.'):'')+
      (r?'<div><h4>Last month · household arrears</h4>'+kv('Under 60 days',money(r.early))+kv('60–89 days',money(r.late))+kv('90+ days',money(r.nonperforming))+kv('Returned to good standing',money(r.cured))+kv('Losses',money(r.losses))+'</div>':'')+
      (loans.length?'<section class="art45"><h4>Remaining principal by maturity</h4>'+kv('Next 12 months',money(due(12)))+kv('13–36 months',money(due(36)-due(12)))+kv('More than 36 months',money(due(Infinity)-due(36)))+'<small>Grouped by final maturity. Each monthly batch keeps its rate and underwriting settings. Cards and individual company loans are separate.</small></section>':'');
  }
  function marketOffers(g,b,p,s){
    const P=root.Products,live=P.promotion(b,p);
    return '<section class="art45 panel" id="deposit-exceptions"><h4>Local deposit offers · '+Object.keys(s.localOffers).length+' exceptions</h4>'+
      '<p class="small">Leave a district on the main offer, or pick one account, audience and bonus just for that district. This replaces the main promotion there. Advertising and sponsorships are separate.</p>'+
      g.districts.map(d=>{
        const local=s.localOffers[d.id],name=district(g,d),target=local?.offer||'';
        const eligible=Object.keys(s.owned).filter(k=>!(s.order?.offer===k&&s.order?.method==='retire'));
        const label=live.scope==='all'||live.scope===d.id?P.offers[live.offer][0]:'Basic rate';
        const select=(key,label,items)=>'<label>'+label+'<select data-local-field="'+key+'" data-local-district="'+d.id+'">'+items+'</select></label>';
        return '<div class="local-deposit">'+select('offer',name,option('','Default · '+label,target)+eligible.map(k=>option(k,P.offers[k][0],target)).join(''))+
          (local?select('audience','Audience',option('auto','Best fit',local.audience)+P.segments.map(k=>option(k,k,local.audience)).join(''))+
            select('premium','Annual bonus',[0,25,50,75].map(n=>option(n,signed(n),local.premium)).join('')):
            '<small>Follows main settings</small>')+'</div>';
      }).join('')+'</section>';
  }
  function deposits(g,b,p) {
    const P=root.Products,s=P.options(b,p),x=P.effects(g,b,p);
    const rate=p.policy?.depositRate??b.policy.depositRate,live=P.promotion(b,p);
    const d=g.districts.find(d=>d.id===s.scope);
    const next=s.project?.offer||s.order?.offer;
    const launches=live.offer!==s.offer;
    const supportsBuild=P.tier(b,'digital',p)>0;
    const ops=P.people(b,p).operations;
    const locked=s.cds.reduce((v,t)=>v+t.amount,0);
    const firstDue=Math.min(...s.cds.map(t=>t.due));
    const audience=d?`<div class="chiprow">${P.profile(d).map((n,i)=>`<span class="pill">${n}% ${P.segments[i]}</span>`).join('')}</div>`:
      '<p class="small muted">Pick one district for stronger local appeal. Other districts keep the basic rate and any high-yield bonus.</p>';
    const market=`<div class="g2">
      <label>Promote this account<select data-product-field="offer" ${launches?'disabled':''}>${(launches?[live.offer]:Object.keys(s.owned)).map(k=>option(k,P.offers[k][0],live.offer)).join('')}</select></label>
      <label>Where to promote it<select data-product-field="scope">${option('all','All districts',s.scope)}${g.districts.map(d=>option(d.id,d.name+(g.districts.length>6?' · City '+(d.city+1):''),s.scope)).join('')}</select></label>
      </div>
      <label>Customer audience<select data-product-field="audience">${option('auto','Best fit · '+P.segments[P.offers[live.offer][1]],s.audience)}${P.segments.map(segment=>option(segment,segment,s.audience)).join('')}</select></label>
      ${audience}
      <div><div class="between"><label for="product-premium">Extra annual interest</label><b data-premium-label>+${pct(s.premium/100)}</b></div>
      <input id="product-premium" type="range" style="width:100%" min="0" max="75" step="25" value="${s.premium}" data-product-field="premium">
      <div class="between small muted"><span>No extra interest</span><span>+0.75%</span></div></div>
      ${hint(`<b>${P.offers[live.offer][0]} · <span data-product-rate>${pct(Math.max(0,rate+P.extraRate(live)))}</span> annual rate</b><br>
        Base ${pct(rate)} + account ${pct(P.offers[live.offer][4]/100)}${s.retail==='highYield'?' + savings 0.35%':''} + your bonus. ${live.prices?.[live.offer]?'Product adjustment '+signed(live.prices[live.offer])+'. Minimum rate 0%.':''}
        ${live.offer==='cd'?'New CDs lock this rate for six months.':'Your rate applies to available household balances in the selected market.'}`)}
      <div>${kv('Committed to CDs',money(locked))}${locked?kv('Next maturity','Month '+firstDue+' · '+money(s.cds.filter(t=>t.due===firstDue).reduce((n,t)=>n+t.amount,0))):''}</div>
      ${maturity(g,s)}
      ${check('renew',s.renew,'Renew maturing CDs where promoted')}
      <p class="small muted">Until maturity, CDs keep their original rate and cannot leave in a bank run. Other maturing balances return to regular deposits.</p>
      ${locked?`<section class="art45"><h4>CD maturity schedule</h4>${s.cds.slice().sort((a,b)=>a.due-b.due).map(t=>kv('Month '+t.due+' · '+district(g,g.districts.find(d=>d.id===t.district)),money(t.amount)+' · '+pct(t.rate))).join('')}</section>`:''}`;
    const rows=entries(P.offers).map(([key,[name,segment,intake,balance,base,monthly]])=>{
      const owned=s.owned[key],selected=key===s.offer;
      const queued=s.order?.offer===key;
      const description=key==='cd'?'Steady funding':key==='merchant'?'Stronger merchant bids':
        intake>1?'More customers':balance>1?'Larger balances':'';
      const replace=owned==='license'&&!s.project&&!s.order?button('build:'+key,'Build in-house',false,!supportsBuild):'';
      const controls=queued?button('undo','Undo '+s.order.method,true):owned&&launches?'<span class="pill">Available</span>':owned?
        (selected?'<span class="pill">Promoted</span>':button('offer:'+key,'Promote')+
          (key!=='everyday'&&!s.order?button('retire:'+key,'Retire · $25,000'):'')):
        key===next?`<span class="pill">${s.project.left} mo. left</span>`:
        !s.project&&!s.order?button('license:'+key,'License')+button('build:'+key,'Build',false,!supportsBuild):'';
      return `<div class="kv" style="flex-wrap:wrap">
        <div><b>${name}</b> · +${pct(base/100)}
        <div class="small muted">${P.segments[segment]} · ${description} · ${money(owned==='license'?6000:monthly)}/mo.</div><small>${intake}× household intake · ${balance}× balance demand</small>
        </div><div class="chiprow">${controls}${replace}</div></div>`;
    }).join('');
    const catalog=`<div>
      <p class="small"><b>License</b> for $65,000 in one month. Pay $6,000 monthly instead of the listed support fee.</p>
      <p class="small"><b>Build</b> for $145,000 over three months. Pay the listed monthly support fee. ${supportsBuild?'':'Requires Digital software tier 1.'}</p>
      </div>
      ${s.order&&s.order.method!=='retire'||s.project?hint(ops?'Operations will launch and promote '+P.offers[next][0]+' when ready. Your selected market and bonus carry over.':'Project paused until you assign an operations banker.',ops<1):''}
      <div>${rows}</div>
      ${kv('Monthly deposit product costs',money(x.platform))}
      ${x.royalty?kv('Included CD license runoff',money(x.royalty)):''}
      <p class="small muted">Each project needs an operations banker. You pay support on every product you keep, even when another is promoted. Building over a license keeps accounts active and ends the license fee when complete. Retiring a licensed CD leaves a 0.10% annual fee on protected balances until maturity.</p>`;
    return `<div class="stack"><div class="g2" data-topic45="Accounts & services">${panel('Household banking',choices('retail',g,b,p))}${panel('Business banking',choices('business',g,b,p))}</div>
      <div class="g2" data-topic45="Deposit products">${panel('Deposit offer',market)}${panel('Product catalog',catalog)}</div>
      <div data-topic45="Local offers">${marketOffers(g,b,p,s)}</div>
      <div class="stack" data-topic45="Balances & applications">${bookAccounts(g,b,p,s)}</div>
      <div class="stack" data-topic45="Pricing & fit">${prices(g,b,p,s)}${fit(g,b,p,live,x)}</div></div>`;
  }

  // Distribute the remainder proportionally and assign rounding cents by
  // cumulative share. The drag always represents a valid 100% allocation.
  function rebalance(mix,key,value) {
    const rest=100-mix[key],remaining=100-value;
    let cumulative=0,previous=0;
    return mix.map((v,i)=>{
      if(i===key)return value;
      if(!rest)return i===(key===0?2:0)?remaining:0;
      cumulative+=v;
      const end=Math.round(remaining*cumulative/rest);
      const amount=end-previous;
      previous=end;
      return amount;
    });
  }
  function adjust(mix,index,direction,gates){
    const other=mix.map((share,i)=>({i,share})).filter(x=>x.i!==index&&!gates[x.i]).sort((a,b)=>b.share-a.share)[0];
    if(!other||gates[index])return mix;
    const step=direction>0?Math.min(10,other.share):-Math.min(10,mix[index]);
    const next=mix.slice();next[index]+=step;next[other.i]-=step;
    return next;
  }
  function lending(g,b,p) {
    const P=root.Products,s={...P.options(b,p),cardReserve:P.reserveShare(g,b)},rate=p.policy?.loanRate??b.policy.loanRate;
    const gates=P.types.slice(0,5).map(k=>P.gate(g,b,k,p)),one=gates.filter(x=>!x).length===1;
    const chips=entries(presets).map(([key,[label,mix]])=>button('preset:'+key,label,String(mix)===String(s.mix),mix.some((n,i)=>n&&gates[i]))).join('');
    const controls=s.mix.map((share,i)=>{
      const key=P.types[i],[name,,,loss]=P.loans[key];
      return `<div><div class="between"><label for="loan-mix-${i}">${name}</label><b data-loan-share="${i}">${share}%</b></div>
      <div class="product-step">
        <button data-product-step="${i}:-1" aria-label="Reduce ${name} by up to 10 points" ${one||gates[i]||!share?'disabled':''}>−10</button>
        <input type="range" style="width:100%" id="loan-mix-${i}" min="0" max="100" step="1" value="${share}" data-product-mix="${i}" ${gates[i]||one?'disabled':''}>
        <button data-product-step="${i}:1" aria-label="Increase ${name} by up to 10 points" ${one||gates[i]||share===100?'disabled':''}>+10</button>
      </div>
      ${gates[i]?'<small class="bad">'+esc(gates[i])+'</small>':''}
      <div class="between small muted"><span>${pct(P.newRate(b,key,rate,p))} rate</span><span>${pct(loss*1200)} annual loss risk</span></div></div>`;
    }).join('');
    const pol={...b.policy,...p.policy};
    const warning=!pol.autoRetail?'Turn on automatic retail lending for this mix to take effect.':!pol.lending?'Assign a lending banker to make new loans.':
      !pol.retailBudget?'Raise the retail lending budget to make new loans.':b.compliance>=80?'Resolve compliance concerns to resume automatic lending.':'';
    const edit=`<div class="chiprow">${chips}${button('default','Use product default')}</div>
      ${gates.some(Boolean)?'<div class="hint small">Research unlocks more lending choices. Existing loans keep their terms. <button data-act="pane:research" class="flat">Research options</button></div>':''}
      ${hint(g.opts?.boomtowns===true?'Set the mix for new term loans. Card purchases compete separately for retail funding and processing.':s.cards==='issued'?'Cards may use up to '+pct(s.cardReserve)+' of new lending. Divide the remaining '+pct(100-s.cardReserve)+' below.':'Use the sliders to divide new lending. Each change keeps the total at 100%.')}
      ${controls}
      <p class="small muted">The ±10 buttons trade up to ten points with the largest other unlocked group. Sliders redistribute proportionally. The displayed annual loss rates assume ordinary conditions. Company agreements are separate.</p>`;
    const portfolio=P.types.map((k,i)=>kv(P.loans[k][0],money(b.household[k]||0)+' · '+(g.opts?.boomtowns===true&&k==='cards'?'By demand':(Math.round(P.shares(s)[i]*100)/100)+'%'))).join('');
    const active=pol.lending&&s.collections;
    const expected=root.Outlook.estimate(g,b,{...p,products:{...p.products,collections:false}}).income.losses;
    const collected=root.Outlook.estimate(g,b,{...p,products:{...p.products,collections:true}}).income.losses;
    const interest=P.shares(s).reduce((n,w,i)=>n+w*P.newRate(b,P.types[i],rate,p)/100,0);
    const info=`<div class="stack">
      ${panel('Current balances · new shares',`<div class="between"><b>${root.Econ.loanSlots(b,p)} loan slots</b><button data-act="pane:processing">Loan processing</button></div><div>${portfolio}${kv('Average rate on new loans',pct(interest))}</div>
        ${s.mix[2]>=40?hint('Consumer lending at 40% or above adds corporate attention.',true):''}
        ${(b.household.property||0)>b.loans*.20?hint('Commercial property exceeds 20% of all loans, increasing concentration losses in a downturn.',true):''}
        ${warning?hint(warning,true):hint('Existing loans keep their original rates and pay down over time. Changing these shares only affects new loans.')}`)}
      ${panel('Collections',`${check('collections',s.collections,'Run collections · $3,800 per month')}
        <p class="small muted">A lending banker follows up on missed payments, reducing baseline loss estimates by 17%. Extra time can improve recoveries. Includes card balances.</p>
        <div>${kv('Estimated loss before collections',money(expected))}${kv('Potential monthly savings',money(expected-collected))}</div>
        ${collections(g,b,p,s)}
        ${s.collections&&!active?hint('Assign a lending banker to receive the benefit. Monthly costs still apply.',true):''}`)}
      </div>`;
    return `<div class="g2">${panel('New loan mix',edit)}${info}</div>`;
  }
  function cards(g,b,p,onlyWealth){
    const P=root.Products,s=P.options(b,p),stats=P.effects(g,b,p);
    const fallback=s.wealth==='managed'&&!P.supported(g,b,p);
    const f=P.clientFlow(g,b,fallback?{...s,wealth:'advice'}:s,p);
    const setup=k=>s[k]!==b.products[k]?P.launches[k][s[k]]:0;
    const price=k=>`<div>${kv('One-time setup',money(setup(k)))}
      ${kv('Estimated fees',money(k==='cards'?stats.cardFees:stats.wealthFees))}
      ${kv('Monthly support',money(k==='cards'?stats.cardCost:stats.wealthCost))}</div>`;
    const count=n=>n.toLocaleString('en-US');
    const card=g.opts?.boomtowns===true?cardPlan(g,b,p,s,stats,f,setup('cards')):`${choices('cards',g,b,p)}
      <div>${kv('Card accounts today',count(s.accounts))}${kv('Projected next month',count(f.accounts))}${kv('Outstanding credit',money(b.household.cards||0))}</div>
      ${s.cards!=='off'?selector('cardIntake','New cardholders',s)+'<small>Promotion costs $1,800 a month. Pausing keeps current accounts active. New approvals need a retail banker.</small>':''}
      ${price('cards')}
      ${hint(`${s.cards==='issued'?'Up to '+pct(P.reserveShare(g,b))+' of new district lending can finance cards at '+pct(P.newRate(b,'cards',p.policy?.loanRate??b.policy.loanRate,p))+'. Support costs $3,700 plus $1.50 per card. ':''}Active customers average $580 in monthly purchases before rewards and reversals. Existing card loans stay on your books when you change programs.`)}`;
    const settings=`${choices('wealth',g,b,p)}
      ${fallback?hint('The last qualifying office will close or convert this month. Existing managed accounts will switch to advice.',true):''}`;
    const wealth=`${choices('wealth',g,b,p)}
      ${fallback?hint('The last qualifying office will close or convert this month. Existing managed accounts will switch to advice.',true):''}
      <div>${kv('Client assets today',money(s.assets))}${kv('Projected next month',money(f.assets))}${kv('Retail team capacity',money(f.capacity))}</div>
      ${price('wealth')}
      ${hint(f.capacity?'A retail banker advises $1.65 million. Staffed wealth centers add $900,000 each. Specialists and Premium banks can serve more. Client assets stay separate from deposits.':'Assign retail bankers to attract investors.',!f.capacity&&s.wealth!=='off')}`;
    const advisory=panel('Advice by district',`<p class="small">Each district has a single pool of clients. Local wealth centers split the same fee. Remote clients can also receive advice.</p>
      <div>${g.districts.map(d=>{const row=f.byDistrict[d.id];return kv(district(g,d)+' · '+row.centers+' centers',money(row.assets)+' advised · '+money(row.fee)+' fees')}).join('')}</div>
      <small>${P.classic(g)?'Managed funds need a wealth center.':'Managed funds need an open office. A wealth center attracts more clients.'} Losing the last qualifying office switches the bank to advice.</small>`);
    if(onlyWealth)return '<div class="stack" data-topic45="Wealth management">'+
      (g.opts?.boomtowns?DivisionsUI.advice(g,b,p,settings,f,stats,fallback?'advice':s.wealth,setup('wealth')):panel('Wealth management',wealth))+advisory+'</div>';
    if(g.opts?.boomtowns===true)return '<div class="stack" data-topic45="Credit cards">'+
      DivisionsUI.issuer(g,b,p,stats.cardStatement)+(g.opts.nation?UI.National.cards(g,b,p,s,f):"")+card+DivisionsUI.cardClearing(g,b,p,stats.cardStatement)+cardResults(s)+'</div>';
    return panel('Credit cards',card)+cardResults(s);
  }
  function render(g,b,p={},pane) {
    const P=root.Products;
    if(!b.products)P.init(g,b);
    return pane==='loans'?lending(g,b,p):['cards','wealth'].includes(pane)?cards(g,b,p,pane==='wealth'):deposits(g,b,p);
  }
  function bind(g,b,p,pane,change) {
    const P=root.Products,s=P.options(b,p);
    function patch(delta) {
      const products={...p.products,...delta};
      for(const key of Object.keys(products)){
        if(products[key]===undefined||JSON.stringify(products[key])===JSON.stringify(b.products[key]))delete products[key];
      }
      if(products.order?.method==='retire'&&products.order.offer===(products.offer||b.products.offer))delete products.order;
      const reason=P.validate(g,b,{...p,products})||
        (p.brandBids&&Affiliates46.validate(g,b,{...p,products}));
      if(reason){
        for(const el of document.querySelectorAll('[data-card-offer]'))el.checked=s.cardOffers.includes(el.dataset.cardOffer);
        root.UI.toast(reason);return;
      }
      change({products});
    }
    const all=(query,fn)=>document.querySelectorAll(query).forEach(fn);
    all('[data-product-step]',el=>el.onclick=()=>{
      const [i,dir]=el.dataset.productStep.split(':').map(Number);
      patch({mix:adjust(s.mix,i,dir,P.types.slice(0,5).map(k=>P.gate(g,b,k,p)))});
    });
    all('[data-product-preset]',el=>el.onclick=()=>{
      const [category,index]=el.dataset.productPreset.split(':');
      const numbers=policyOptions(g)[category][1][index][1];
      const policy={...p.policy,...numbers};
      for(const k of Object.keys(policy))if(policy[k]===b.policy[k])delete policy[k];
      change({policy:Object.keys(policy).length?policy:undefined});
    });
    all('[data-product-company]',el=>el.onchange=()=>{
      const id=el.dataset.productCompany,services={...p.products?.services,[id]:el.value};
      if((b.products.clients?.[id]?.plan||'deposit')===el.value)delete services[id];
      patch({services:Object.keys(services).length?services:undefined});
    });
    all('[data-product-action]',el=>el.onclick=()=>{
      const [key,id]=el.dataset.productAction.split(':');
      if(key==='undo')patch({order:undefined});
      else if(key==='default')patch({mix:P.classic(g)?presets.mortgage[1].slice():P.standard.slice()});
      else if(key==='preset')patch({mix:presets[id][1].slice()});
      else if(Object.hasOwn(P.launches.method,key))patch({order:{method:key,offer:id}});
      else patch({[key]:id});
    });
    const commit=(el,delta)=>{
      const focused=document.activeElement===el;
      patch(delta);
      if(focused&&el.id)document.getElementById(el.id)?.focus({preventScroll:true});
    };
    all('[data-card-offer]',el=>el.onchange=()=>{
      const keys=Object.keys(P.cardOffers).filter(k=>k===el.dataset.cardOffer?el.checked:s.cardOffers.includes(k));
      patch({cardOffers:keys});
    });
    all('[data-card-cap]',el=>el.onclick=()=>patch({cardCap:Number(el.dataset.cardCap)}));
    all('[data-product-field]',el=>{
      const key=el.dataset.productField;
      el.onchange=()=>commit(el,{[key]:el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value});
      if(key==='cardCap')el.onchange=()=>{
        if(!Number.isInteger(el.valueAsNumber)||el.valueAsNumber<0||el.valueAsNumber>P.maxCardCap){
          el.value=s.cardCap;
          root.UI.toast('Enter a whole dollar amount from $0 to $50 million.');
          return;
        }
        commit(el,{cardCap:el.valueAsNumber});
      };
      if(key==='premium')el.oninput=()=>{
        const bonus=Number(el.value);
        document.querySelector('[data-premium-label]').textContent='+'+pct(bonus/100);
        document.querySelector('[data-product-rate]').textContent=pct(Math.max(0,(p.policy?.depositRate??b.policy.depositRate)+P.extraRate({...P.promotion(b,p),premium:bonus})));
      };
    });
    all('[data-local-field]',el=>el.onchange=()=>{
      const id=el.dataset.localDistrict,key=el.dataset.localField;
      const localOffers={...s.localOffers};
      if(!el.value)delete localOffers[id];
      else localOffers[id]={audience:'auto',premium:0,...localOffers[id],[key]:key==='premium'?Number(el.value):el.value};
      patch({localOffers});
      document.querySelector('[data-local-field="'+key+'"][data-local-district="'+id+'"]')?.focus({preventScroll:true});
    });
    all('[data-product-price]',el=>{
      const key=el.dataset.productPrice;
      el.oninput=()=>document.getElementById(el.id+'-value').textContent=signed(Number(el.value));
      el.onchange=()=>commit(el,{prices:{...s.prices,[key]:Number(el.value)}});
    });
    all('[data-product-field="collectionShare"]',el=>{
      el.oninput=()=>document.getElementById(el.id+'-value').textContent=el.value+'%';
    });
    all('[data-product-mix]',el=>{
      const index=Number(el.dataset.productMix);
      const result=()=>{
        const mix=rebalance(s.mix,index,Number(el.value));
        for(let i=0;i<mix.length;i++)if(mix[i]&&P.gate(g,b,P.types[i],p)){
          const target=mix.findIndex((_,q)=>q!==index&&!P.gate(g,b,P.types[q],p));
          if(target<0)return s.mix;
          mix[target]+=mix[i];mix[i]=0;
        }
        return mix;
      };
      el.oninput=()=>{
        const mix=result();
        all('[data-product-mix]',input=>input.value=mix[input.dataset.productMix]);
        all('[data-loan-share]',output=>output.textContent=mix[output.dataset.loanShare]+'%');
      };
      el.onchange=()=>commit(el,{mix:result()});
    });
  }
  root.ProductsUI={programs:choices,adjust,render,bind,rebalance,policies,service,health,policyOptions};
})(globalThis);
