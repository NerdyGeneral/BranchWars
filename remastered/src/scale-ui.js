/* Screens for the 4.8 national divisions, Treasury and the rate guide.
   Every figure comes from the live plan, so a change shows its effect at once. */
'use strict';
globalThis.createScaleUI=function({btn,esc,money,pct,short,kv,tag,icon,nfmt,slider}){
const S=Scale48,P48=Policy48,{min,max,round}=Math;
const names={cards:'Credit cards',payments:'Merchant services',firms48:'Small businesses',investment:'Wealth',insurance:'Insurance',rules48:'Exams & community',labs48:'National research'};
const keyOf={cards:'cards',payments:'acquiring',firms48:'business',investment:'wealth',insurance:'insurance',rules48:'community',labs48:'research'};
const signed=n=>(n>0?'+':n<0?'−':'')+money(Math.abs(n));
const tone=(n,text=signed(n))=>`<span class="${n<0?'neg45':'pos45'}">${text}</span>`;
const tile=(label,value,note='')=>`<div class="tile48"><small>${label}</small><b>${value}</b>${note?`<small>${note}</small>`:''}</div>`;
const tiles=(...rows)=>`<div class="tiles48">${rows.join('')}</div>`;
const panel=(title,body,side='',id='')=>`<section class="panel stack"${id?` id="${id}"`:''}><div class="between"><h3>${title}</h3>${side}</div>${body}</section>`;
const table=(head,rows)=>`<div class="numbers45"><table class="table45"><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>i?`<td>${v}</td>`:`<th>${v}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const meter=(part,whole)=>`<div class="bar"><i style="width:${min(100,max(0,100*part/max(1,whole)))}%"></i></div>`;
let memo={};
function forecast(g,b,p){
 const key=JSON.stringify(p)+g.month+b.id+b.cash;
 if(memo.key===key&&memo.g===g)return memo.value;
 let value;try{value=Econ.forecast(g,b,p)}catch{value=Econ.forecast(g,b,{})}
 memo={g,key,value};return value;
}
const people=n=>n.toLocaleString('en-US')+(n===1?' person':' people');

// ---- controls -----------------------------------------------------------
function control(b,p,s,k,note=''){
 const f=S.schema[s][k],now=S.config(b,{},s)[k],x=S.config(b,p,s)[k],id=s+'.'+k,changed=x!==now;
 const hint=note||f.type==='pick'&&f.list[x].note||'';
 const foot=`<small>${changed?`<b class="changed48">Was ${f.type==='flag'?(now?'on':'off'):f.type==='pick'?esc(f.list[now].name):f.fmt(now)}</b>${hint?' · ':''}`:''}${f.step===1&&Math.abs(x)>=1e6?short(x)+(hint?' · ':''):''}${hint}</small>`;
 if(f.type==='flag')return `<div class="control48"><label class="flag48"><input type="checkbox" data-scale="${id}" ${x?'checked':''}> ${esc(f.name)}</label>${foot}</div>`;
 if(f.type==='pick')return `<div class="control48"><label>${esc(f.name)}<select data-scale="${id}">${Object.entries(f.list).map(([v,o])=>`<option value="${v}" ${v===x?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>${foot}</div>`;
 const big=f.step===1,jump=big?max(1,round(x*.1)):f.step;
 return `<div class="control48" data-value="${esc(f.fmt(x))}"><label>${esc(f.name)}${big?'':` <output>${f.fmt(x)}</output>`}</label><div class="step48"><button type="button" data-scale-step="${id}:${-jump}" aria-label="Lower ${esc(f.name)}" ${x<=f.lo?'disabled':''}>−</button>
 ${big?`<input type="number" data-scale="${id}" aria-label="${esc(f.name)}" min="${f.lo}" max="${f.hi}" step="1" value="${x}">`:`<input type="range" data-scale="${id}" aria-label="${esc(f.name)}" min="${f.lo}" max="${f.hi}" step="${f.step}" value="${x}">`}
 <button type="button" data-scale-step="${id}:${jump}" aria-label="Raise ${esc(f.name)}" ${x>=f.hi?'disabled':''}>+</button></div>${foot}</div>`;
}
const controls=(b,p,s,rows)=>`<div class="controls48">${rows.map(r=>Array.isArray(r)?control(b,p,s,r[0],r[1]):control(b,p,s,r)).join('')}</div>`;
function team(b,p,s){
 const k=S.teamOf[s],have=S.book(b).staff[k],want=S.config(b,p,s)[k],next=S.grow(have,want);
 return [k,`${people(have)} now · ${money(S.pay[k])} each a month${want>have?` · ${next} next month, hiring grows by a quarter a month`:''}`];
}
// One plain sentence on what holds growth back, with the button that fixes it.
const limits={
 'applications':['More applications would grow this.','Raise marketing, widen your reach, or sign a brand.','pane:affiliates','Card deals'],
 'marketing budget':['No marketing yet.','Set a monthly marketing budget. Each new account costs about $25 to $110.','',''],
 'underwriting':['Applications are waiting for a decision.','Add underwriters, or build a Processing Center. A Payments Center also helps.','pane:projects','Build a center'],
 'card limit':['Your own balance limit is full.','Raise the card balance limit below.','',''],
 'cash or capital':['Cash or capital is used up.','Keep fewer balances on your books, add deposits, or slow other lending.','pane:treasury','Treasury'],
 'market share':['You already hold most of this market.','Widen where you sell, or choose another customer group.','',''],
 'applications paused':['New applications are off.','Turn them on below to grow.','',''],
 'no sellers':['No sellers yet.','Branch bankers still sign local shops. Hire sellers below to reach more.','',''],'no bankers':['No bankers yet.','Hire small-business bankers below.','',''],
 'no advisers':['No advisers yet.','Branch bankers bring the first clients. Hire an adviser below to serve many more.','',''],'no clients sought':['Every client group is off.','Turn on at least one group below.','',''],'no agents':['No agents yet.','Hire insurance agents below.','',''],'no policies on sale':['Nothing is on sale.','Turn on at least one policy type.','',''],
 'hiring':['Hiring is under way.','A team can grow by a quarter each month.','',''],
 'team size':['Team size sets the pace.','Each new hire adds customers every month.','',''],
 'bankers are overloaded':['Each banker serves more than 420 firms.','Firms leave faster. Hire more bankers.','',''],
 'adviser capacity':['Your team is full.','Hire advisers, or build a wealth center. Clients leave faster until there is room.','pane:projects','Build a center'],
 'idle advisers':['Your team could manage more than twice as much money.','Most of your customers are already clients. Grow deposits to bring in more, or cut advisers to save wages.','pane:pricing','Grow deposits'],
 'client pool':['Most of your bank customers are already clients.','Grow deposits, or hire advisers to find clients elsewhere.','pane:pricing','Grow deposits']
};
// Lending needs both cash and capital. Name the one that runs out first.
const tighter=room=>room.capital<=room.cash?'Capital':'Cash';
const scarce={
 Capital:['Capital is used up.','Keep fewer balances on your books, keep more profit, or slow other lending.','page:compliance','Capital & risk'],
 Cash:['Cash is used up.','Add deposits, sell securities, or slow other lending.','pane:treasury','Treasury']
};
function limit(r,room){
 return r.limit.map(k=>{const [a,t,to,label]=(k==='cash or capital'&&room?scarce[tighter(room)]:limits[k])||[k,'','',''];return `<div class="limit48"><span><b>What limits growth:</b> ${a} ${t}</span>${to?btn(to,label):''}</div>`}).join('');
}
function result(last,next,rows){
 // A month settled before the two books joined has no figure for some rows.
 const v=(r,f)=>r&&f(r)||0;
 return table(['Monthly result','Last month','Next month'],[...rows.map(([n,f])=>[n,last?signed(v(last,f)):'—',signed(v(next,f))]),
   ['<b>Profit</b>',last?`<b>${tone(last.net)}</b>`:'—',`<b>${tone(next.net)}</b>`]]);
}

// ---- divisions ----------------------------------------------------------
const opts=pairs=>pairs.filter(Boolean);
function cards(g,b,p,x,last){
 const q=S.config(b,p,'cards'),d=x.capacity,reach=Nation.config(b,p).reach,c=S.book(b).cards,all=x.managed;
 const cap=Government47.rule(g,'US').cardrate,program=Products.options(b,p).cards,near=Affiliates46.live(g,b).length,brands=g.national.rights.filter(v=>v.bank===b.id&&v.side==='card'&&v.end>=g.month).length,mine=S.customers(g,b);
 const way=(name,n,text,act='')=>`<tr><th>${name}</th><td>${nfmt(n)}</td><td class="text48">${text}</td><td>${act}</td></tr>`;
 return `<div class="stack" data-topic45="Credit cards">`+tiles(tile('Card balances',short(all),`${short(x.held)} on your books · ${short(x.trust)} sold`),
   tile('Cardholders',nfmt(x.accounts),`+${nfmt(x.opened)} new · −${nfmt(x.left)} closed`),tile('Your branch customers',nfmt(x.home),'Of your cardholders'),tile('Share of U.S. card debt',(100*all/S.US.cardDebt).toFixed(all>1e9?2:5)+'%','U.S. total $1.25 trillion'),
   tile('Interest rate',pct(x.apr),x.apr<x.fullApr?'Held down by the federal ceiling':'Federal ceiling '+cap+'%'),tile('Yearly losses',x.lossRate.toFixed(1)+'%',g.phase==='Downturn'?'Raised by the downturn':'Of balances'))+
  '<div class="limits48">'+limit(x,forecast(g,b,p).national.room)+'</div>'+
  panel('Win cardholders',`<div class="numbers45"><table class="table45"><thead><tr><th>Where they come from</th><th>Applications</th><th class="text48">How to get more</th><th></th></tr></thead><tbody>
   ${way('Your branch customers',x.fromOwn,q.open&&!x.fromOwn&&c.home?'Most of your '+nfmt(mine)+' customers who want a card have one.':'Free. '+nfmt(c.home)+' of your '+nfmt(mine)+' customers hold your card.',btn('pane:pricing','Grow deposits'))}
   ${way('Marketing',x.fromAds,'Each account costs about '+money(q.marketing&&x.acquire||S.tiers[q.tier].cpa)+' to win.')}
   ${way('Brands',x.fromPartners,(brands?brands+' national brand'+(brands===1?'':'s')+' signed.':'National brands offer your card to their customers.')+(near?' '+near+' local brand'+(near===1?'':'s')+' raise'+(near===1?'s':'')+' spending on your card.':''),btn('pane:affiliates','Card deals'))}
   <tr><th><b>All applications</b></th><td><b>${nfmt(x.applied)}</b></td><td class="text48">${nfmt(x.decided)} decided · ${nfmt(x.declined)} declined · ${nfmt(x.opened)} opened</td><td></td></tr></tbody></table></div>
   <div class="g2"><div class="stack">${UI.National.reachPick(g,b,p)}<small>${reach==='home'?'You take applications near your branches.':reach==='region'?'You take applications across one region.':'You take applications in every state.'} ${x.distribution?'Costs '+money(x.distribution)+' a month.':'No monthly cost.'} A wider reach makes marketing go further.</small></div>${controls(b,p,'cards',['marketing',['open','Turn off to stop new accounts. Current cards keep working.']])}</div>`,'','win48')+
  panel('Your card',`<div class="g3 program48">${ProductsUI.programs('cards',g,b,p)}</div>`+controls(b,p,'cards',['tier','line','rewards',['fee','Earns income from every card. Fewer people apply and more leave.'],'apr',['transfer','New balances at 0%. Customers pay a 3% fee.'],['business','Higher spending, slightly larger balances.']]),'','lineup46')+
  `<div class="g2" id="fund48">${panel('Decide and fund',controls(b,p,'cards',[team(b,p,'cards'),['hold','You sell the rest to investors. The first $1.5 million stays with you.'],['cap','Counts balances on your books and sold.']])+
   `<div class="between"><span>Applications your staff can decide</span><b>${nfmt(d.total)}</b></div>${meter(x.applied,d.total)}`+
   table(['Who decides','Each month'],d.rows.map(([n,v])=>[esc(n),nfmt(v)])),btn('pane:processing','Processing Centers'))}
  ${panel('Results',result(last,x,[['Interest you keep',r=>r.interest],['Purchase fees',r=>r.interchange],['Yearly card fees',r=>r.cardFees],['Transfer fees',r=>r.transferFees],['Investor income',r=>r.trustIncome],['Rewards',r=>-r.rewards],['Marketing and new accounts',r=>-r.marketing-(r.bounty||0)-(r.setup||0)],['Brand deals',r=>-r.deals],['Reach',r=>-r.distribution],['Account service',r=>-r.service],['Losses',r=>-r.losses],['Underwriters',r=>-r.wages]])+
   `<small>${program==='partner'?'Your partner funds new balances and takes the losses. You earn a referral fee on purchases.':'Investors take the losses on balances they buy, and a fixed return. You keep the rest.'}</small>`,'','issuer46')}</div></div>`;
}
// Local merchants and the sellers' merchants, in one set of figures.
function merchants(g,b,p,x){
 const v=PaymentsUI.parts(g,b,p),n=S.homeMerchants(g,b),t=v.total,brands=v.s.national?.used||0;
 return {...v,local:n,brands,count:x.count+n+brands,volume:x.volume+t.volume,income:x.revenue+x.interest+t.fees,losses:x.merchantLosses+x.losses+t.chargebacks,net:x.net+t.net};
}
function shops(g,b,p,x,last){
 const price=k=>control(b,p,'acquiring',k),q=S.config(b,p,'acquiring'),m=merchants(g,b,p,x),v=m.s,t=m.total;
 const named=v.contracts-v.missed,small=m.local-g.companies.filter(c=>c.merchant===b.id&&c.status!=='Closed').length,old=b.private.payments.last,oldLocal=old?.shops?Commerce46.combine(old):null;
 const signers=(name,n,change,act)=>`<tr><th>${name}</th><td>${nfmt(n)}</td><td class="text48">${change}</td><td>${act}</td></tr>`;
 const rows=[['Merchants',x.count,m.local+m.brands,nfmt],['Card sales',x.volume,t.volume,short],['Income',x.revenue+x.interest,t.fees],['Processing',-x.processing,-v.centerCost],['Equipment and disputes desk',-x.equipment,-t.equipment],
   ['Fraud, disputes and advances lost',-x.merchantLosses-x.losses,-t.chargebacks],['Reach',-x.distribution,0],['Brand payments',0,-(v.national?.rent||0)],['Staff',-x.wages,-v.payroll]];
 const cell=(n,f=signed)=>f(n);
 const settled=last&&oldLocal?`<small>Last month: ${signed(last.net)} from your sellers and ${signed(oldLocal.net)} in your cities. Total ${signed(last.net+oldLocal.net)}.</small>`:'';
 return `<section id="pay44" class="stack">`+tiles(tile('Merchants',nfmt(m.count),`+${nfmt(x.signed)} by sellers · −${nfmt(x.left)} left`),tile('Monthly card sales',short(m.volume),(100*m.volume/S.US.cardVolume).toFixed(4)+'% of U.S. card sales'),
   tile('Income',short(m.income),m.volume?(100*m.income/m.volume).toFixed(2)+'% of sales':'—'),tile('Fraud and disputes',short(m.losses),'You cover these'),tile('Profit next month',tone(m.net),'All merchants'))+
  `<div class="stack" data-topic45="Pricing & staff"><div class="limits48">`+limit(x)+'</div>'+
  panel('Win merchants',`<div class="numbers45"><table class="table45"><thead><tr><th>Who signs them</th><th>Merchants</th><th class="text48">How to get more</th><th></th></tr></thead><tbody>
   ${signers('Sales team',x.count,x.team?people(x.team)+' signed '+nfmt(x.signed)+' this month.':'Hire sellers to sign merchants anywhere you sell.','')}
   ${signers('Branch bankers · shops',small,'Business bankers sign shops in your districts.',btn('pane:street','Main Street'))}
   ${signers('Branch bankers · companies',named,'Bid for each company near you.',btn('pane:merchantBids','Merchant deals'))}
   ${signers('National brands',m.brands,'Bid for store chains. Needs a Payments Center with a Business banker.',btn('pane:merchantBids','Merchant deals'))}</tbody></table></div>`+
   controls(b,p,'acquiring',opts([team(b,p,'acquiring'),['reach',S.reaches[q.reach].cost?'Costs '+money(S.reaches[q.reach].cost)+' a month with a sales team. Branches help most at home.':'No monthly cost. Branches help your sellers most here.'],q.reach==='region'&&'region','focus'])),'','win48')+
  panel('Price and service',controls(b,p,'acquiring',[['price','Applies to every merchant. Companies change at renewal.'],['pos','Better equipment costs more and keeps merchants longer.'],['disputes','More work lowers fraud losses.'],['advances','Lends about $2,600 per merchant. Repaid from daily sales.']]),'','shops46')+
  panel('Payments Centers',`<div class="between"><span>Merchants you can run yourself</span><b>${nfmt(m.cap.total)}</b></div>${meter(m.count,m.cap.total)}
   <small>${x.outside?nfmt(x.outside)+' merchants use an outside processor at $29 each a month. Yours costs $11.':'All merchants run on your own equipment at $11 each a month. An outside processor costs $29.'} A center runs 3,500 merchants and 1,000 more for each banker there. It also adds 20% more sign-ups and 10% fewer departures.</small>${m.sites}${m.waiting}${m.build}`,btn('queue45','Construction'),'centers48')+
  panel('By industry',`<div class="numbers45"><table class="table45"><thead><tr><th>Industry</th><th>Sales team’s merchants</th><th>New</th><th>Left</th><th>Sales</th><th>Fraud</th><th>Profit before sellers</th><th>Price change</th></tr></thead><tbody>${Object.entries(S.industries).map(([k,v])=>{const r=x.rows[k];
   return `<tr><th>${v.name}</th><td>${nfmt(r.count)}</td><td>${nfmt(r.added)}</td><td>${nfmt(r.left)}</td><td>${short(r.volume)}</td><td>${short(r.losses)}</td><td>${tone(r.net,short(r.net))}</td><td class="price48">${price(k)}</td></tr>`}).join('')}</tbody></table></div><small>Added to your base price, for shops in your cities too. 10 bp is $1 on each $1,000 of sales. Higher prices sign fewer merchants and lose more.</small>`,'','trades48')+`</div>
  <div class="stack" data-topic45="Processing statement" id="pay44-fees">${panel('Merchant statement · next month',table(['Line','Sales team','Your cities and brands','Total'],[...rows.map(([n,a,c,f])=>[n,cell(a,f),cell(c,f),cell(a+c,f)]),['<b>Profit</b>',tone(x.net),tone(t.net),'<b>'+tone(m.net)+'</b>']])+settled+
   '<small>Income is what you keep after the card networks take their share. Staff in your cities counts a quarter of each Payments Center banker’s salary.</small>')}</div>
  <div class="stack" data-topic45="Merchant coverage" id="pay44-list">${panel('Companies',`<div class="pay44-list">${m.companies||'<small>No companies yet. Open Merchant deals to bid for one.</small>'}</div>`,btn('pane:merchantBids','Merchant deals'))}</div></section>`;
}
function firms(g,b,p,x,last){
 return tiles(tile('Small firms',nfmt(x.count),`+${nfmt(x.added)} new · −${nfmt(x.left)} left`),tile('Their deposits',short(x.deposits),'Cost '+money(x.funding)+' a month'),tile('Loans to them',short(x.loans),`+${short(x.fresh)} new · ${pct(x.coupon)}`),
   tile('Yearly losses',x.lossRate.toFixed(1)+'%','Of loans'),tile('Share of U.S. small firms',(100*x.share).toFixed(4)+'%','33 million firms'))+limit(x,forecast(g,b,p).national.room)+
  panel('Offer and credit',controls(b,p,'business',[team(b,p,'business'),['offer','Decides the mix of deposits and loans.'],['standards','Open standards win more firms and lose more loans.'],['rate','Added to your loan rate.'],['guarantee','Covers over half of losses. Lowers the rate by 0.9 points.']]))+
  `<div class="g2">${panel('Results',result(last,x,[['Loan interest',r=>r.interest],['Account fees',r=>r.fees],['Service and programs',r=>-r.overhead],['Loan losses',r=>-r.losses],['Bankers',r=>-r.wages]])+'<small>Deposit interest is part of the bank’s funding cost and is not counted here.</small>')}
  ${panel('How this works',`<p>These firms are one large group. You set the offer and the standards. Your bankers sign and serve them.</p><p>Large companies stay separate. Bid for each one under Companies.</p>${kv('Firms per banker',S.book(b).staff.bankers?nfmt(x.count/S.book(b).staff.bankers):'—')}${kv('Comfortable load','420')}<div class="chiprow">${btn('page:firms','Companies')+btn('pane:street','Main Street')}</div>`)}</div>`;
}
function wealth(g,b,p,x,last){
 const q=S.config(b,p,'wealth'),companies=!!g.opts.groups,signed48=companies?S.plansOf(g,b):[],room=S.planRoom(b,p),places=room.places+6*max(0,x.team-S.book(b).staff.advisers),desk=x.branch,plans=x.plans;
 const source=(name,worth,text,act='')=>`<tr><th>${name}</th><td>${worth}</td><td class="text48">${text}</td><td>${act}</td></tr>`;
 const kind=(name,v,note,serve)=>`<tr><th>${name}</th><td>${short(v.assets)}</td><td>${short(v.added)}</td><td>${short(v.left)}</td><td>${(v.fee/100).toFixed(2)}%</td><td class="text48">${note}</td><td class="price48">${serve}</td></tr>`;
 const notes={households:'The largest group. They pay a little less.',owners:'More of them come with every small business you bank.',private:'Pay a little more.',trusts:'Few clients, but they pay the most and rarely leave.'};
 return `<div class="stack" data-topic45="Wealth">`+tiles(tile('Client assets',short(x.assets),'Belongs to clients, not your bank'),tile('New money',short(x.gathered),'−'+short(x.out)+' leaving'),tile('Your team can serve',short(x.capacity),nfmt(x.team)+(x.team===1?' adviser':' advisers')+' and your branches'),
   tile('Market change',signed(x.returns),'Expected next month'),tile('Your income',short(x.fees),'Fees a month'),tile('Profit next month',tone(x.net),'All clients'))+
  '<div class="limits48">'+limit(x)+'</div>'+
  panel('Win clients',`<div class="numbers45"><table class="table45"><thead><tr><th>Who brings clients</th><th>Worth up to</th><th class="text48">How to get more</th><th></th></tr></thead><tbody>
   ${source('Your bank customers',short(x.owned),g.world?'Depositors, payroll clients, firms and insurance customers refer business. Advice does not spend the deposits.':'About 85% of deposits can become client assets. Deposits stay where they are.',btn('pane:pricing','Grow deposits'))}
   ${source('Wealth centers',short(desk.finds),(desk.centers?nfmt(desk.centers)+(desk.centers===1?' center. ':' centers. '):'None yet. ')+'With three bankers, each finds '+short(S.centerFinds*desk.lift)+' and serves '+short(S.centerServes*desk.lift)+' more.',btn('pane:projects','Build a center'))}
   ${source('Advisers',short(x.found),'Each finds clients worth up to $9 million, and serves far more.')}
   ${companies?source('Company plans',short(x.mix.workplace),nfmt(signed48.length)+' of '+nfmt(places)+' plans. Workers bring about '+money(S.workerBrings)+' each.',btn('page:firms','Companies')):''}</tbody></table></div>`+
   controls(b,p,'wealth',[team(b,p,'wealth')])+`<div class="between"><small>Client assets compared with everyone you could reach</small><b>${pct(min(100,100*(x.assets-x.mix.workplace)/max(1,x.potential)))}</b></div>${meter(x.assets-x.mix.workplace,x.potential)}`,'','win48')+
  panel('Price and portfolio',controls(b,p,'wealth',['goal',['portfolio',S.portfolios[q.portfolio].note],['fee','Higher fees slow new money and raise departures.']])+(x.fit?'':'<p class="warn">This portfolio does not suit the chosen goal. Clients join slower and leave faster.</p>'),'','advice48')+
  panel('Clients',`<div class="numbers45"><table class="table45"><thead><tr><th>Group</th><th>Assets</th><th>New</th><th>Left</th><th>Yearly fee</th><th class="text48">What to know</th><th>Serve</th></tr></thead><tbody>${Object.entries(S.clients).map(([k,c])=>kind(c.name,x.rows[k],notes[k],control(b,p,'wealth',k))).join('')}
   ${companies?kind('Company plans',x.rows.workplace,'Lower fee, plus $60 a month and $3 a worker.',control(b,p,'wealth','plans')):''}</tbody></table></div><small>Turning a group off stops new clients. The ones you have stay.${companies?' Plan fees and savings reach your bank one month after companies pay them.':''}</small>`,'','clients48')+
  `<div class="g2" id="book48">${panel('Results',result(last,x,[['Client fees',r=>r.clientFees??r.fees],...(companies?[['Plan fees',r=>r.plans?.admin]]:[]),['Service',r=>-r.overhead],['Advisers',r=>-r.wages]]))}
  ${companies?panel('Company retirement plans',signed48.length?`<div class="scroll48">${signed48.map(c=>kv(btn('service46:'+c.id,esc(c.name),'inlinelink')+' · renews M'+c.register.retirement.due,nfmt(c.employees)+' workers')).join('')}</div><small>Companies that run payroll with you choose you more often. Plans last six months.</small>`:q.plans?'<small>None yet. Companies that can afford a plan choose a bank each month. Plans last six months.</small>':'<small>Off. Turn on Company plans above.</small>',`<b>${nfmt(signed48.length)} / ${nfmt(places)}</b>`,'plans48'):''}</div></div>`;
}
function insure(g,b,p,x,last){
 const q=S.config(b,p,'insurance'),companies=!!g.opts.groups,big=x.major,places=x.team*S.perAgent,signed48=companies?S.companyPolicies(g,b):[],n=k=>x.rows[k].count;
 const homes=n('auto')+n('home')+n('life'),small=n('business')+n('workers')+n('cyber'),mine=S.customers(g,b);
 const buyer=(name,count,text,act='')=>`<tr><th>${name}</th><td>${nfmt(count)}</td><td class="text48">${text}</td><td>${act}</td></tr>`;
 const line=(name,v,price,storm,sale)=>`<tr><th>${name}</th><td>${nfmt(v.count)}</td><td>${nfmt(v.added)}</td><td>${v.left===null?'—':nfmt(v.left)}</td><td>${short(v.premium)}</td><td>${price}</td><td>${storm}</td><td class="price48">${sale}</td></tr>`;
 return `<div class="stack" data-topic45="Insurance">`+tiles(tile('Policies',nfmt(x.count),`+${nfmt(x.added+big.signed)} sold · −${nfmt(x.left)} ended`),tile('Premiums',short(x.premium),'What customers pay a month'),tile('Your income',short(x.commission+x.kept),'Commission and premiums you keep'),
   tile('Risk you keep',pct(100*x.keep),x.keep*100+.5<q.keep?'Limited by your equity':x.keep?'You pay this share of claims':'Other insurers pay all claims'),tile('Claims',short(x.claims+x.stormLoss),last?.stormLoss?'Storm losses '+short(last.stormLoss)+' last month':'On risk you keep'),tile('Profit next month',tone(x.net),'All policies'))+
  '<div class="limits48">'+limit(x)+'</div>'+
  panel('Win customers',`<div class="numbers45"><table class="table45"><thead><tr><th>Who buys</th><th>Policies</th><th class="text48">How to get more</th><th></th></tr></thead><tbody>
   ${buyer('Households',homes,'Agents sell to your '+nfmt(mine)+' bank customers first. More customers make each agent sell more.',btn('pane:pricing','Grow deposits'))}
   ${buyer('Small businesses',small,'The firms your bankers sign need more business cover.',btn('pane:firms48','Small businesses'))}
   ${companies?buyer('Major companies',signed48.length,q.major?(places?'Your agents can look after '+nfmt(places)+', and each can sign '+S.signPace+' a month. Companies that bank with you choose you more often.':'Hire an agent to insure companies. Each looks after '+S.perAgent+' policies.'):'Off. Turn on Major companies below.',btn('page:firms','Companies')):''}</tbody></table></div>`+
   controls(b,p,'insurance',opts([team(b,p,'insurance'),['reach',(S.reaches[q.reach].cost?'Costs '+money(S.reaches[q.reach].cost)+' a month with agents.':'No monthly cost. Branches help your agents most here.')+(q.reach==='nation'?' Spreads storm risk across the country.':' A local storm hits a local book harder.')],q.reach==='region'&&'region'])),'','win48')+
  panel('Price and risk',controls(b,p,'insurance',[['price','Applies to every policy. Companies change at renewal. Higher prices sell fewer.'],['keep','At 0% you only earn commission. At 100% you earn all premiums and pay all claims.'],['reinsure','Pays 75% of storm losses on risk you keep.']]),'','insurance46')+
  panel('Policies',`<div class="numbers45"><table class="table45"><thead><tr><th>Policy</th><th>In force</th><th>Sold</th><th>Ended</th><th>Premiums</th><th>Average price</th><th>Storm risk</th><th>On sale</th></tr></thead><tbody>${Object.entries(S.cover).map(([k,c])=>line(c.name,x.rows[k],money(round(c.premium*(1+q.price/100))),c.storm>=.5?'High':c.storm?'Some':'None',control(b,p,'insurance',k))).join('')}
   ${companies?line('Major companies',{count:signed48.length,added:big.signed,left:null,premium:big.premium},big.count?money(round(big.premium/big.count)):'—','None',control(b,p,'insurance','major')):''}</tbody></table></div>${companies?'<small>Company premiums and claims reach your bank one month after your agents collect them.</small>':''}`,'','lines48')+
  `<div class="g2" id="book48">${panel('Results',result(last,x,[['Commission',r=>r.commission],['Premiums you keep',r=>r.kept],['Claims',r=>-r.claims],['Storm losses',r=>-r.stormLoss],['Storm reinsurance',r=>-r.reinsurance],['Reach',r=>-(r.distribution||0)],['Service',r=>-r.admin],['Agents',r=>-r.wages]]),'','claims48')}
  ${companies?panel('Companies you insure',signed48.length?`<div class="scroll48">${signed48.map(({c,k,q})=>kv(btn('service46:'+c.id,esc(c.name),'inlinelink')+' · '+k+' · renews M'+q.due,money(q.price)+' a month')).join('')}</div><small>Riskier companies claim more often. A shutdown, a building delay or layoffs in a downturn can bring a large claim.</small>`:'<small>None yet. Agents sign companies that can afford cover. Contracts last six months.</small>',`<b>${nfmt(signed48.length)} / ${nfmt(places)}</b>`,'majors48'):''}</div></div>`;
}
const scoreRows=rows=>rows.map(([n,v,m,note])=>`<div class="score48"><div class="between"><span>${esc(n)}</span><b>${v} / ${m}</b></div>${meter(v,m)}<small>${esc(note)}</small></div>`).join('');
function rules(g,b,p){
 const e=P48.exam(g,b,p),c=P48.community(g,b,p),t=P48.coverage(b,p),m=P48.month(g,b,p),x=P48.peek(b),home=Government47.home(g),law=Government47.rule(g,'US');
 return tiles(tile('Next exam','M'+e.due,'Once a year'),tile('Grade today',e.grade.name,e.score+' of 100'),tile('Fine at this grade',e.fine?money(e.fine):'None',e.fine&&e.discount?'Relationships cut it by '+pct(100*e.discount):e.grade.text),tile('Community grade',c.grade,c.score+' of 100'),tile('Federal relationship',P48.tie(g,b,'US').toFixed(0)+' / 100',Government47.name(home)+' '+P48.tie(g,b,home).toFixed(0)))+
  `<div class="g2">${panel('Exam grade',scoreRows(e.rows)+`<small>${P48.grades.map(v=>`<b>${v.name}</b> ${v.at<0?'below 45':v.at+' or more'}: ${v.text}`).join(' ')}</small>`,btn('page:compliance','Lower risk'))}
  ${panel('Community grade',scoreRows(c.rows)+`<small>The federal rule asks for ${law.community}% community lending. ${m.short?'You are '+m.short+' points short. This costs '+money(m.levy)+' a month.':'You meet it.'}</small>`)}</div>`+
  panel('Staff and relationships',controls(b,p,'community',[['compliance',`${t.need} needed for your national accounts · ${money(S.pay.compliance)} each a month`],['lending','More community loans raise your grade. Losses rise slightly.'],['relations','Builds lasting federal and '+Government47.name(home)+' relationships. They fade 3% a month.']])+
   '<small>Strong relationships make lobbying more effective and lower fines by up to 25%.</small>',btn('page:government','Laws and lobbying'))+
  (x.history.length?panel('Past exams',table(['Month','Score','Grade','Fine'],x.history.slice().reverse().map(([mo,s,k,f])=>['M'+mo,s,P48.grades.find(v=>v.key===k).name,f?money(f):'None']))):'');
}
function labs(g,b,p){
 const x=S.book(b),want=S.config(b,p,'research').line,active=x.lab;
 return panel('National research',`<p>Run one project at a time. Each finished level is permanent. Costs are spread over the months of work.</p>${active?`<div class="hint"><b>Working on ${esc(S.labs[active.line].levels[active.level-1][0])}</b> · ${active.left} month${active.left===1?'':'s'} left. Your next choice starts after this.</div>`:''}`,tag(want==='none'?'No line chosen':S.labs[want].name))+
 `<div class="labs48">${Object.entries(S.labs).map(([k,v])=>{const n=S.level(b,k);
  return panel(v.name,v.levels.map(([name,text],i)=>`<div class="lab48 ${i<n?'done48':i===n?'next48':''}"><b>${i<n?'✓ ':''}${esc(name)}</b><span>${esc(text)}</span>${i>=n?`<small>${money(S.labCost[i])} over ${S.labMonths[i]} months</small>`:''}</div>`).join('')+
   (n>=4?'<small>Complete</small>':`<button type="button" data-lab="${want===k?'none':k}" class="${want===k?'':'primary'}">${want===k?'Stop after this level':'Fund this line'}</button>`),`<small>Level ${n} of 4</small>`)}).join('')}</div>`;
}
function render(g,b,p,pane){
 if(pane==='rules48')return `<div class="scale48">${rules(g,b,p)}</div>`;
 if(pane==='labs48')return `<div class="scale48">${labs(g,b,p)}</div>`;
 const f=forecast(g,b,p),s=keyOf[pane],last=S.book(b).last?.[s];
 const plus=g.world?WorldUI.more(g,b,p,s,f.national[s]):'';
 return `<div class="scale48">${plus}${({cards,acquiring:shops,business:firms,wealth,insurance:insure})[s](g,b,p,f.national[s],last)}</div>`;
}
function overview(g,b,p){
 const f=forecast(g,b,p).national,x=S.book(b).last,m=merchants(g,b,p,f.acquiring),old=b.private.payments.last,was=old?.shops?Commerce46.combine(old).net:0;
 f.acquiring.all=m;
 // Merchant figures cover the sales team and the cities together.
 const now=s=>s==='acquiring'?m.net:f[s].net,before=s=>x[s].net+(s==='acquiring'?was:0);
 const size={cards:r=>short(r.managed)+' balances',acquiring:r=>nfmt(r.all.count)+' merchants',business:r=>nfmt(r.count)+' firms',wealth:r=>short(r.assets)+' assets',insurance:r=>nfmt(r.count)+' policies'};
 return panel('Divisions',`<div class="numbers45"><table class="table45"><thead><tr><th>Division</th><th>Size next month</th><th>Team</th><th>Profit last month</th><th>Next month</th><th>What limits growth</th></tr></thead><tbody>${Object.entries(keyOf).filter(([,s])=>f[s]).map(([pane,s])=>`<tr><th>${btn('pane:'+pane,names[pane],'inlinelink')}</th><td>${size[s](f[s])}</td><td>${nfmt(f[s].team)}</td><td>${x?tone(before(s)):'—'}</td><td>${tone(now(s))}</td><td>${esc(f[s].limit.map(k=>limits[k]?.[0]||k).join(' '))}</td></tr>`).join('')}
 <tr><th>Exams, rules and research</th><td></td><td>${nfmt(f.staff.compliance)}</td><td></td><td>${tone(-(f.policy.overhead+f.lab.cost+f.hiring+f.wages.compliance))}</td><td>${btn('pane:rules48','Exams')} ${btn('pane:labs48','Research')}</td></tr></tbody></table></div>`,`<b>${tone(f.net+m.total.net)} a month</b>`);
}

// ---- treasury -----------------------------------------------------------
const tradeNames={invest:'Buy floating bills',six:'Buy 6-month notes',long:'Buy 24-month notes',sell:'Sell securities',borrow:'Borrow',repay:'Repay borrowing'};
let draft={kind:'invest',amount:0};
function money48(g,b,p){
 const f=forecast(g,b,p),pol=Econ.control(b,p),need=Econ.ratioReserve(b,pol),spare=b.cash-need,notes=Treasury.balances(b),bills=b.securities-notes;
 const own=S.book(b)?S.loans(b):0,firms=g.loans.filter(l=>l.bank===b.id).reduce((n,l)=>n+l.principal,0),homes=b.loans-own-firms;
 const uses=[['Required cash',min(b.cash,need),'#c9963a'],['Spare cash',max(0,spare),'#f0cf86'],['Treasury bills',bills,'#3d7ea6'],['Treasury notes',notes,'#1f5575'],['Household loans',homes,'#14856c'],['Company loans',firms,'#5aa98f'],['National loans',own,'#8a6bb0']].filter(r=>r[1]>0);
 const total=uses.reduce((n,r)=>n+r[1],0);
 const sources=[['Deposits',b.deposits,'#4b7d8f'],['Borrowing',b.debt,'#b65040'],['Your equity',max(0,b.equity),'#20463f']].filter(r=>r[1]>0),base=sources.reduce((n,r)=>n+r[1],0);
 const strip=(rows,sum)=>`<div class="strip48">${rows.map(([n,v,c])=>`<i style="width:${100*v/max(1,sum)}%;background:${c}" title="${n} ${money(v)}"></i>`).join('')}</div><div class="keys48">${rows.map(([n,v,c])=>`<span><i style="background:${c}"></i>${n} <b>${short(v)}</b> ${pct(100*v/max(1,sum))}</span>`).join('')}</div>`;
 const yearly=b.securities*g.baseRate/100+Treasury.delta(b,g.baseRate)*12,cashYield=g.opts.scale?Econ.cashRate(g):0;
 return {f,pol,need,spare,notes,bills,strip,uses,total,sources,base,yearly,cashYield};
}
function treasury(g,b,p){
 const v=money48(g,b,p),wide=g.opts.scale,cushion=Street.enabled(g)?Street.config(b,p).cushion:0;
 const trade=p.trade,free=max(0,Math.floor(v.spare-cushion)),k=trade?.kind||draft.kind,amount=trade?.amount||draft.amount;
 const most=k==='sell'?b.securities:k==='borrow'?Econ.debtLimit(b):k==='repay'?min(b.debt,free):free;
 const rate=k==='six'?Treasury.coupon(g,6):k==='long'?Treasury.coupon(g,24):g.baseRate;
 return `${panel('Where your money is',`<h4>How it is used</h4>${v.strip(v.uses,v.total)}<h4>Where it comes from</h4>${v.strip(v.sources,v.base)}`,btn('pane:accounts','Statements'))}
 <div class="g2">${panel('Invested in Treasury',tiles(tile('Invested now',money(b.securities),pct(100*b.securities/max(1,b.deposits))+' of deposits'),tile('Earns a year',money(round(v.yearly)),b.securities?pct(100*v.yearly/b.securities)+' average':'—'),tile('After this month',money(v.f.securities??b.securities),v.f.move?signed(v.f.move)+' from your target':'With your orders'))+
   table(['Holding','Amount','Yield','Ends'],[['Floating bills',money(v.bills),pct(g.baseRate),'Any time'],...Treasury.tranches(b).map(z=>['Fixed notes',money(z.face),pct(z.coupon),'M'+z.due])])+
   `<small>Cash earns ${pct(v.cashYield)}. Bills earn ${pct(g.baseRate)}. Loans earn more and can lose money. Notes lock a rate, and selling early can gain or lose.</small>`)}
  ${wide?panel('Buy or sell this month',`<div class="g2"><label>Order<select id="tradeKind48">${Object.entries(tradeNames).map(([id,n])=>`<option value="${id}" ${id===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <label>Amount<input type="number" id="tradeAmount48" min="0" step="1000" max="${most}" value="${amount||''}" placeholder="$0"></label></div>
   <div class="chiprow">${[['25%',.25],['50%',.5],['All',1]].map(([n,s])=>`<button type="button" data-trade-part="${Math.floor(most*s)}" ${most<1000?'disabled':''}>${n} · ${short(Math.floor(most*s))}</button>`).join('')}</div>
   <div>${kv('Spare cash above reserve and cushion',money(free))}${kv(k==='sell'?'You can sell':k==='borrow'?'You can borrow':k==='repay'?'You can repay':'You can invest',money(most))}${['invest','six','long'].includes(k)&&amount?kv('Adds to yearly income',signed(round(amount*(rate-v.cashYield)/100))):''}${kv('Above reserve at month end',tone(v.f.margin))}</div>
   <div class="chiprow"><button type="button" class="primary" id="tradeSet48">${trade?'Update order':'Place order'}</button>${trade?'<button type="button" id="tradeClear48">Cancel order</button>':''}</div>`,trade?tag(tradeNames[trade.kind]+' · '+short(trade.amount)):''):''}</div>
 ${wide?panel('Keep a standing target',`<p>Treasury can do this for you. It invests only spare cash, and sells only floating bills.</p>${controls(b,p,'treasury',[['auto','Runs at every month end.'],['target','Of deposits. You hold '+pct(100*b.securities/max(1,b.deposits))+' now.'],['term','What it buys.']])}`):''}`;
}
function reserve(g,b,p){
 const v=money48(g,b,p),pol=v.pol;
 return `<div class="hint explain48"><b>What the reserve does</b><p>You keep ${pol.reserve}% of deposits in cash, which is ${money(v.need)}. You have ${money(b.cash)}. ${v.spare>=0?money(v.spare)+' is spare and can be lent or invested.':'You are '+money(-v.spare)+' short.'}</p><p>If withdrawals push cash below this line, Treasury sells securities. If that is not enough, the bank borrows at ${pct(g.baseRate+3)}. A lower reserve frees cash for loans and adds that risk.</p></div>`;
}

// ---- rates --------------------------------------------------------------
function rates(g,b,p){
 const pol=Econ.control(b,p),f=forecast(g,b,p),held=g.districts.reduce((n,d)=>n+(d.deposits[b.id]||0),0),loans=g.districts.reduce((n,d)=>n+(d.loans[b.id]||0),0);
 const goal=round(held*(.48+pol.growth*.006)),wide=g.opts.scale,usual=g.baseRate-2.25,ceiling=g.baseRate+5;
 const room=f.lending,slots=Econ.loanSlots(b,p)*210000,binds=[['Your growth setting',max(0,goal-loans)],['Spare cash',room.cash],['Capital',room.capital],['Lending staff',slots]].sort((x,y)=>x[1]-y[1]);
 const card=(title,now,lines)=>`<section class="explain48"><div class="between"><h4>${title}</h4><b>${now}</b></div>${lines.map(t=>`<p>${t}</p>`).join('')}</section>`;
 const state=pol.depositRate<usual-.01?`Yours is ${(usual-pol.depositRate).toFixed(2)} points below normal, so more customers leave.`:pol.depositRate>usual+.01?`Yours is ${(pol.depositRate-usual).toFixed(2)} points above normal, so customers stay and join faster.`:'Yours is normal for the market.';
 return panel('How rates and growth work',`<div class="explains48">
 ${card('Deposit rate',pct(pol.depositRate),[`What you pay savers. It costs ${money(round(b.deposits*pol.depositRate/1200))} a month. Each 0.25 points adds ${money(round(b.deposits*.25/1200))}.`,`A normal rate today is about ${pct(max(0,usual))}. ${state}`,wide?`Below ${pct(max(0,g.baseRate-3))} customers leave much faster and reputation falls each month.`:'A low rate saves money now and shrinks deposits later.'])}
 ${card('Loan rate',pct(pol.loanRate),[`What new household borrowers pay. Loans you already made keep their rate.`,`You earn the gap: ${pct(pol.loanRate)} less ${pct(pol.depositRate)} leaves ${(pol.loanRate-pol.depositRate).toFixed(2)} points, before losses.`,pol.loanRate>ceiling?`You are above ${pct(ceiling)}. Most borrowers go elsewhere.`:`Demand falls as the rate rises. ${wide?'Above '+pct(ceiling)+' it drops sharply.':'Near 12% it almost stops.'}`])}
 ${card('Loan growth',pol.growth+'%',[`Sets how much of household deposits you want to lend: ${pct(48+pol.growth*.6)}, or ${money(goal)}. You have lent ${money(loans)}.`,`New lending closes up to a quarter of that gap each month.`,`<b>Limit now: ${binds[0][0].toLowerCase()} (${short(binds[0][1])}).</b> Next: ${binds.slice(1).map(([n,v])=>n.toLowerCase()+' '+short(v)).join(', ')}.`])}
 ${card('Cash reserve',pol.reserve+'%',[`Cash you must keep: ${money(f.reserve)}. You have ${money(b.cash)}.`,`A higher reserve is safer and leaves less to lend.`,`Each 1 point changes cash for lending by ${money(round(b.deposits*.01))}.`])}</div>`,btn('pane:treasury','Treasury'));
}

// ---- events -------------------------------------------------------------
function bind(app,g,b,p,change){
 if(!g.opts.scale||!b)return;
 const set=(id,value)=>{
   const [s,k]=id.split('.'),f=S.schema[s][k];
   if(f.type==='num'){if(!Number.isFinite(value))return change({});value=min(f.hi,max(f.lo,round(value/f.step)*f.step))}
   const scale=JSON.parse(JSON.stringify(p.scale||{}));(scale[s]??={})[k]=value;
   if(S.config(b,{},s)[k]===value)delete scale[s][k];
   if(!Object.keys(scale[s]).length)delete scale[s];
   change({scale:Object.keys(scale).length?scale:undefined});
 };
 for(const el of app.querySelectorAll('[data-scale]'))el.onchange=()=>set(el.dataset.scale,el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:Number(el.value));
 for(const el of app.querySelectorAll('[data-scale-step]'))el.onclick=()=>{const [id,n]=el.dataset.scaleStep.split(':'),[s,k]=id.split('.');set(id,S.config(b,p,s)[k]+Number(n))};
 for(const el of app.querySelectorAll('[data-lab]'))el.onclick=()=>set('research.line',el.dataset.lab);
 const kind=app.querySelector('#tradeKind48'),amount=app.querySelector('#tradeAmount48');
 if(!kind)return;
 const place=n=>{
   draft={kind:kind.value,amount:max(0,round(n))};
   if(!draft.amount)return change({trade:undefined});
   change({trade:{...draft},funding:undefined});
 };
 kind.onchange=()=>{draft={kind:kind.value,amount:0};p.trade?change({trade:undefined}):change({})};
 app.querySelector('#tradeSet48').onclick=()=>place(Number(amount.value));
 const clear=app.querySelector('#tradeClear48');if(clear)clear.onclick=()=>{draft.amount=0;change({trade:undefined})};
 for(const el of app.querySelectorAll('[data-trade-part]'))el.onclick=()=>place(Number(el.dataset.tradePart));
}
// Each alert names a limit that is full, set to zero, or about to cost money.
function alerts(g,b,p){
 if(!g.opts.scale)return [];
 const out=[],f=forecast(g,b,p).national,add=(...x)=>out.push(x);
 const c=S.config(b,p,'cards'),x=f.cards,tight=tighter(f.room).toLowerCase();
 if(c.cap===0)add('Card limit is $0','No card balances can be opened.','pane:cards','Set a limit');
 else if(x.limit.includes('card limit'))add('Card limit is full','Balances are at your '+short(c.cap)+' limit.','pane:cards','Raise the limit');
 if(x.limit.includes('underwriting'))add(nfmt(x.applied-x.decided)+' card applications are waiting','Your team can decide '+nfmt(x.decided)+' of '+nfmt(x.applied)+'.','pane:cards','Add underwriters');
 if(x.limit.includes('cash or capital')&&(c.marketing||x.fromPartners))add('Card growth is short of '+tight,'Small-business loans are funded first. Sell more card balances, or slow other lending.','pane:cards','Review cards');
 if(f.business.limit.includes('bankers are overloaded'))add('Small-business bankers are overloaded','Each serves more than 420 firms. Firms are leaving faster.','pane:firms48','Hire bankers');
 if(f.business.limit.includes('cash or capital'))add('Small-business lending is short of '+tight,'Firms want more credit than you can fund.','pane:firms48','Review lending');
 if(f.wealth.limit.includes('adviser capacity')&&f.wealth.team)add('Wealth advisers are full','Your team serves '+short(f.wealth.assets)+' of '+short(f.wealth.capacity)+'.','pane:investment','Hire advisers');
 if(!f.wealth.team&&f.wealth.owned>20e6)add('No wealth advisers','Your customers could bring '+short(f.wealth.owned)+' in assets.','pane:investment','Hire advisers');
 const t=P48.coverage(b,p),e=P48.exam(g,b,p);
 if(t.need>t.have&&t.share<.9)add('Compliance staff are short','You have '+t.have+' of '+t.need+' needed.'+(t.share<.5?' Risk rises 2 points a month.':''),'pane:rules48','Hire staff');
 if(e.due-g.month<=2&&e.fine)add('Exam in '+(e.due===g.month?'this month':'M'+e.due),'You would be graded '+e.grade.name.toLowerCase()+' and fined '+money(e.fine)+'.','pane:rules48','Raise your grade');
 if(f.policy.short)add('Below the community lending rule','This costs '+money(f.policy.levy)+' a month.','pane:rules48','Raise lending');
 if(S.book(b).cards.closed)add('Card investors stopped buying','New balances stay on your books for '+S.book(b).cards.closed+' more months.','pane:cards','Review credit');
 return out;
}
return {names,keyOf,render,overview,treasury,reserve,rates,bind,alerts,tradeNames};
};
