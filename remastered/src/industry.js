/* Core IIII • industry, changes of control and investor book.
   Orders are settled in fixed phases. The published offers and voting rolls
   survive a save. No outstanding bid is kept in public campaign state. */
(function(root){
'use strict';
if(typeof module==='object'&&module.exports&&!root.Groups44)require('./groups44.js');
const expanded=g=>g.opts.boomtowns===true&&g.opts.groups===true;
const {max,min,round,floor}=Math, clamp=(v,l,h)=>max(l,min(v,h));
const bank=(g,id)=>g.banks.find(b=>b.id===id);
const live=g=>g.banks.filter(b=>b.active);
const ceo=(g,id)=>g.players.find(p=>p.bank===id&&p.active);
const dollars=v=>(v<0?'-':'')+'$'+Math.abs(round(v)).toLocaleString('en-US');
const total=o=>Object.values(o).reduce((s,v)=>s+v,0);
const quote=(g,id,lot)=>root.Econ.quote(g,id,lot);
const voting=g=>g.opts.ownership&&g.opts.governance!=='passive';
const full=g=>g.opts.ownership&&g.opts.governance==='full';
const recipe=(b)=>max(10000,b.equity+max(0,b.profit||0)*3);
function price(g,id){
 const b=bank(g,id),i=g.issuers[id];
 if(g.opts.groups&&!group(b))return i.lastPrice||max(1,round(recipe(b)/i.units));
 const net=g.opts.groups?groupStats(g,b).net:0;
 return max(1,round((recipe(b)+net)/i.units*(g.world?g.world.stocks/100*(.8+(b.trust??75)/375)*(.45+.0055*g.world.trust):1)));
}
const floorBid=(type,value)=>max(1,round(max(0,value)*({bank:1.03,branch:.65,deposits:.008,loans:.012,contract:.65})[type]));
const orderKey=(o,g)=>g?.opts?.divisions&&['renew','cashout'].includes(o.type)?o.type:isGroup(o)?groupKeys[o.type]:({list:'list',bid:'offer',takeover:'offer',issue:'capital',dividend:'capital',director:'director',recall:'recall:'+o.target,vote:'vote:'+o.id,buy:'trade:'+o.target,sell:'trade:'+o.target,apply:'job',found:'job'})[o.type];
const action=(plans,p,t)=>plans[p.id]?.industry?.find(o=>o.type===t);
const reserve=b=>Math.ceil(b.deposits*max(.04,(b.policy?.reserve||0)/100));
const legroom=b=>max(0,min(b.cash-reserve(b),b.equity-Math.ceil((b.loans+.2*b.securities)*.08)));
const LOTS=['bank','deposits','loans','branch','contract'];
function desc(g,l){
 if(l.type==='bank') return 'Entire bank';
 if(l.type==='contract') return (g.companies.find(c=>c.id===l.company)?.name||'Company')+' · '+l.service;
 const d=g.districts.find(d=>d.id===l.district);
 return (d?.name||'Local')+(g.opts.cities>1?' (city '+(1+d.city)+')':'')+' · '+l.type+(l.site?' '+l.site:'');
}
function inventory(g,b){
 const lots=[{type:'bank'}];
 for(const d of g.districts)for(const type of ['branch','deposits','loans']){
   if(type==='branch'){
     for(const s of Works.sites(b))if(s.district===d.id)lots.push({type,district:d.id,site:s.id});
     continue;
   }
   const l={type,district:d.id};
   if(quote(g,b.id,l)?.value>0)lots.push(l);
 }
 for(const c of g.companies) for(const service of ['payroll','merchant',...(g.opts.advanced?['treasury']:[])])if(c[service]===b.id){
    const l={type:'contract',company:c.id,service};
    if(quote(g,b.id,l))lots.push(l);
 }
 return lots;
}
function register(g,b,founder){
 const holdings={};if(founder&&g.opts.ownership)holdings[founder.id]=g.opts.scenario==='founder'?6000:2000;
 g.issuers[b.id]={units:10000,holdings,director:'Independent',confidence:70,perSharePaid:0};
 const i=g.issuers[b.id];i.outsideCash=round(recipe(b)*1.5);newParent(g,b,i);
 i.lastPrice=i.initialPrice=price(g,b.id);
}
function mark(g){
 for(const b of live(g))g.issuers[b.id].lastPrice=price(g,b.id);
 for(const p of g.players){
   p.portfolioValue=live(g).reduce((s,b)=>s+(g.issuers[b.id].holdings[p.id]||0)*price(g,b.id),0);
   p.wealth=p.cash+p.portfolioValue;
   if(!p.active&&p.exitWealth===undefined)p.exitWealth=p.wealth;
 }
}
function init(g){
 g.issuers={};g.motions=[];g.listings=[];g.entry=null;g.gaps={};g.industrySerial=1;g.resolutionFund=0;
 for(const b of live(g))register(g,b,ceo(g,b.id));
 for(const p of g.players){p.tenure=0;p.started=g.month;p.career=[];p.receipts=[]}
 mark(g);
 for(const p of g.players)p.initialWealth=p.wealth;
 // Open one opportunity so there is a real sale to inspect on day one.
 const first=live(g).find(b=>!ceo(g,b.id));
 if(first){
   const lots=inventory(g,first);
   const l=lots.find(x=>x.type==='contract')||lots.find(x=>x.type==='loans');
   if(l)list(g,first,l,g.month);
 }
}
function mask(g,pid){
 if(g.opts.groups){
   const own=g.players.find(p=>p.id===pid)?.bank;
   delete g.groupMarket;
   for(const c of g.companies){
     if(expanded(g))root.Groups44.mask(c,own);
     const offer=c.register?.offer;
     if(offer&&offer.buyer!==own)delete offer.borrow;
   }
 }
 for(const p of g.players)if(p.id!==pid){
   for(const k of ['cash','wealth','initialWealth','exitWealth','portfolioValue','receipts','career'])delete p[k];
 }
}
function list(g,b,lot,due){
 const q=quote(g,b.id,lot); if(!q)return;
 if(lot.type==='branch')lot={...lot,site:q.site};
 const id='l'+g.industrySerial++;
 const row={id,seller:b.id,lot,value:q.value,due,min:floorBid(lot.type,q.value),staff:q.staff||0};
 if(lot.type==='bank'||lot.type==='loans'){
   const local=new Set(g.companies.filter(c=>lot.type==='bank'||c.district===lot.district).map(c=>c.id));
   row.pastDue=g.loans.filter(l=>l.bank===b.id&&local.has(l.company)&&l.arrears>0).reduce((sum,l)=>sum+l.principal,0);
 }
 g.listings.push(row);
 return row;
}
function validate(g,p,plan){
 const orders=plan.industry;
 if(g.world&&Array.isArray(orders)&&orders.some(o=>o?.type==='dividend')&&bank(g,p.bank)?.private?.world?.rescue)return 'Repay public capital before declaring dividends.';
 if(orders===undefined)return '';
 if(!Array.isArray(orders)||orders.length>64||!p.active)return 'Invalid industry orders.';
 const b=bank(g,p.bank),seen=new Set();
 let cash=p.cash,groupCash=b&&group(b)?.cash||0;
 for(const o of orders){
   if(!o||typeof o!=='object'||typeof o.type!=='string'||!isGroup(o)&&!['buy','sell','list','bid','takeover','vote','director','recall','issue','dividend','apply','found'].includes(o.type))return 'Unknown board action.';
   const k=orderKey(o,g);
   if(seen.has(k))return 'Conflicting orders for one board decision.';
   seen.add(k);
   if(isGroup(o)){
     if(expanded(g)&&!root.Groups44.validFields(o,g.opts.divisions))return 'Unexpected financial group setting.';
     if(!g.opts.divisions&&(o.policy!==undefined||o.strategy!==undefined))return 'Specialist settings require a 4.6 or later campaign.';
     if(g.opts.divisions){
       const error=Specialists46.validateOrder(g,o);
       if(error)return error;
       const has=k=>orders.some(x=>x?.type===k);
       if(has('withdrawAgency')&&(has('renew')||has('fundAgency'))||has('withdrawBroker')&&(has('cashout')||has('fundFirm')))
         return 'Remove the funding, sweep or renewal before closing this division.';
     }
     const issue=groupCheck(g,b,o);if(issue)return issue;
     groupCash-=groupCost(g,b,o);
     if(groupCash<0)return 'These orders exceed available parent cash by '+dollars(-groupCash)+'. Transfers arrive at settlement.';
     continue;
   }
   const t=bank(g,o.target),i=g.issuers[t?.id];
   switch(o.type){
    case 'buy':case 'sell':
     if(!g.opts.ownership||!t?.active||!Number.isSafeInteger(o.units)||o.units<1||o.units>i.units)return 'Invalid share order.';
     if(o.type==='buy'){
       if(o.units>i.units-total(i.holdings))return 'Insufficient shares on offer.';
       cash-=price(g,t.id)*o.units;
     }else if(o.units>(i.holdings[p.id]||0))return 'You do not hold that many shares.';
     break;
    case 'vote': {
     const m=g.motions.find(a=>a.id===o.id);
     if(!m?.roll[p.id]||m.due!==g.month||typeof o.yes!=='boolean')return 'This ballot is unavailable.';
     break;
    }
    case 'recall':
     if(!full(g)||!t?.active||!(i.holdings[p.id]>i.units/2)||!ceo(g,t.id)||g.motions.some(m=>m.bank===t.id&&m.type==='dismissal'))return 'A recall needs a controlling stake and a seated executive.';
     break;
    case 'apply':
     if(!g.opts.career||p.bank||!t?.active||ceo(g,t.id))return 'This job is unavailable.';
     break;
    case 'found':
     if(!g.opts.career||!g.opts.ownership||p.bank||!g.entry||g.entry.due!==g.month)return 'A new bank needs an eligible market opening.';
     cash-=g.entry.buyIn;
     break;
    default:
     if(!b?.active)return 'This decision requires an executive appointment.';
     if(o.type==='issue'||o.type==='dividend'||o.type==='director'){
       if(!g.opts.ownership)return 'Investments are disabled.';
       if(o.type==='director'&&(!full(g)||!['Growth','Stewardship'].includes(o.candidate)))return 'Director ballot unavailable.';
     }else if(o.type==='list'){
       let l=o.lot;
       if(l?.type==='branch'&&!Object.hasOwn(l,'site')&&Object.keys(l).length===2){
         const candidates=Works.sites(b).filter(s=>s.district===l.district);
         if(candidates.length===1)l={...l,site:candidates[0].id};
       }
       if(!l||!LOTS.includes(l.type)||!inventory(g,b).some(x=>Object.keys(x).every(k=>x[k]===l[k])&&Object.keys(x).length===Object.keys(l).length))return 'That portfolio is no longer available.';
     }else{
       if(!Number.isSafeInteger(o.price)||o.price<1||o.price>1e12)return 'Enter a positive whole-dollar bid.';
       if(o.type==='bid'){
         const lot=g.listings.find(a=>a.id===o.id&&a.due===g.month);
         if(!lot||lot.seller===b.id||o.price<lot.min)return 'Bid below the reserve or lot unavailable.';
       }else if(!g.opts.hostile||!t?.active||t.id===b.id||o.price<floorBid('bank',t.equity))return 'Control offer unavailable or below the minimum.';
     }
   }
 }
 if(g.opts.divisions&&b&&orders.some(isGroup)){
   const q=commitments(g,b,plan);
   if(q.remaining<0)return 'These orders exceed available parent cash by '+dollars(-q.remaining)+' after debt and integration.';
 }
 return cash<0?'These orders exceed your personal cash.':'';
}
// A personal trade moves shares between a participant and the outside float.
// The recorded opening quote is used even when the bank earned money this turn.
function trade(g,plans,ctx){
 if(!g.opts.ownership)return;
 const traders=g.players.filter(p=>p.active);
 for(const b of live(g)){
   const i=g.issuers[b.id],rate=i.lastPrice||price(g,b.id);
   const orders=traders.map(p=>({p,o:plans[p.id]?.industry?.find(o=>o.target===b.id&&['buy','sell'].includes(o.type))})).filter(x=>x.o);
   for(const {p,o} of orders.filter(x=>x.o.type==='sell')){
     const n=min(o.units,i.holdings[p.id]||0,floor(i.outsideCash/rate));i.holdings[p.id]-=n;p.cash+=n*rate;i.outsideCash-=n*rate;
     receipt(g,p,'Sold '+n+' '+b.name+' shares for '+dollars(n*rate)+'.',ctx)
   }
   const buyers=orders.filter(x=>x.o.type==='buy'),demand=buyers.reduce((s,x)=>s+x.o.units,0);
   const supply=i.units-total(i.holdings);
   for(const {p,o} of buyers){
     const n=min(o.units,floor(o.units*supply/demand),floor(p.cash/rate));
     i.holdings[p.id]=(i.holdings[p.id]||0)+n;p.cash-=n*rate;i.outsideCash+=n*rate;
     receipt(g,p,'Bought '+n+' of '+o.units+' requested '+b.name+' shares for '+dollars(n*rate)+'.',ctx)
   }
 }
}
function receipt(g,p,text,ctx){
 p.receipts=[{month:g.month,text},...p.receipts].slice(0,8);
 if(p.bank)ctx.log(text,p.bank,'board');
}
function endJob(g,b,reason,ctx){
 const p=ceo(g,b.id);if(!p)return;
 p.career.push({bank:b.id,from:p.started,to:g.month,reason,earnings:b.earnings-(p.startEarnings||0)});
 receipt(g,p,reason+'. '+(g.opts.career?'Explore open appointments.':'Your campaign is complete.'),ctx);
 p.bank=null;p.active=!!g.opts.career;p.tenure=0;
}
function accept(g,p,b,ctx){
 p.bank=b.id;p.tenure=0;p.started=g.month+1;p.startEarnings=b.earnings;
 g.issuers[b.id].confidence=70;
 ctx.log(p.name+' will take charge of '+b.name+' next month.');
}
function payOwners(g,b,amount,ctx,label){
 const i=g.issuers[b.id];
 let allocated=0;
 if(g.opts.ownership)for(const p of g.players){
   const portion=floor(amount*(i.holdings[p.id]||0)/i.units);
   if(portion){
      p.cash+=portion;allocated+=portion;
      receipt(g,p,b.name+' '+label+' paid '+dollars(portion)+'.',ctx)
   }
 }
 i.outsideCash+=amount-allocated;
}
function transfer(g,s,b,l,premium,ctx,failed=false){
 const q=quote(g,s.id,l);
 if(!q||!s.active||!b.active||s===b)return false;
 if(g.world&&s.receivership&&!failed&&l.type==='bank')return false;
 const whole=l.type==='bank',principal=l.type==='loans'?q.value:0;
 if(!failed&&!canBuy(g,b,s,l,premium))return false;
 // Deposit books bring matching assets. Loan books cost unpaid principal plus a premium.
 if(!root.Econ.transfer(g,s.id,b.id,l))return false;
 b.cash-=premium;b.equity-=premium;
 if(g.opts.groups){
   if(whole)mergeGroups(g,s,b);
   integrate(b,s.name+' · '+desc(g,l),whole?6:2);
 }
 if(whole){
   if(!failed)payOwners(g,s,premium,ctx,'sale');
   for(const p of g.players){
      if(failed&&g.issuers[s.id].holdings[p.id])receipt(g,p,'Loss of '+s.name+' stake in receivership.',ctx);
   }
   g.issuers[s.id].holdings={};s.active=false;
   endJob(g,s,failed?'Receivership':'Acquired by '+b.name,ctx);
   ctx.log(s.name+(failed?' entered receivership. ': ' sold for '+dollars(premium)+'. ')+b.name+' took over its accounts and obligations.');
 }else{
   s.cash+=premium;s.equity+=premium;s.profit+=premium;s.earnings+=premium;
   b.profit-=premium;b.earnings-=premium;
   s.income.fees+=premium;b.income.projects+=premium;
   ctx.log(b.name+' bought '+desc(g,l)+' from '+s.name+' for '+dollars(premium+principal)+'.');
 }
 return true;
}

function holdVote(g,b,m,ctx){
 const i=g.issuers[b.id], outsiders=i.units-total(i.holdings);
 const expected={
   issue:b.distress?0.95:b.profit<=0?.74:.58,
   dividend:b.profit>0?.84:.35,
   director:m.candidate==='Growth'?(b.profit>0?.68:.38):(b.distress?.95:.64),
   dismissal:clamp(1-i.confidence/100,.45,.96),
   sale:clamp(.48+((m.price||0)/max(1,b.equity)-1)*1.9+(b.distress?.18:0),.1,.98)
 };
 const outsideYes=round(outsiders*expected[m.type]);
 const item={...m,id:'v'+g.industrySerial++,bank:b.id,due:g.month+1,roll:{...i.holdings},units:i.units,outsideYes};
 g.motions.push(item);
 ctx.log(b.name+' · '+title(g,item)+' goes to a vote next month.');
}
function title(g,m){
 if(isGroup(m))return groupTitle(g,m);
 switch(m.type){
   case 'buy':case 'sell':return (m.type==='buy'?'Buy ':'Sell ')+m.units+' '+(bank(g,m.target)?.name||'bank')+' shares';
   case 'list':return 'Offer '+desc(g,m.lot)+' at auction';
   case 'bid':{
     const lot=g.listings.find(l=>l.id===m.id)?.lot;
     return 'Bid '+dollars(m.price)+' on '+(lot?desc(g,lot):'portfolio');
   }
   case 'takeover':return 'Offer '+dollars(m.price)+' to acquire '+(bank(g,m.target)?.name||'a bank');
   case 'vote':{
     const motion=g.motions.find(v=>v.id===m.id);
     return (m.yes?'Support':'Oppose')+' · '+(motion?title(g,motion):'Ballot');
   }
   case 'recall':return 'Call a recall vote at '+bank(g,m.target)?.name;
   case 'apply':return 'Accept an appointment at '+bank(g,m.target)?.name;
   case 'found':return 'Invest '+dollars(g.entry?.buyIn||0)+' to establish '+(g.entry?.name||'a bank');
   case 'issue':if(!m.count)return 'Propose a 20% share issue';break;
   case 'dividend':if(m.amount===undefined)return 'Propose a dividend of up to 1% of equity';break;
   case 'director':case 'dismissal':case 'sale':break;
   default:return 'Board instruction';
 }
 return m.type==='sale'?(m.hostile?'Unsolicited offer':'Sale')+' to '+(bank(g,m.bidder)?.name||'buyer')+' for '+dollars(m.price):
 m.type==='director'?'Elect the '+m.candidate+' slate':
 m.type==='dismissal'?'Remove the executive':
 m.type==='issue'?'Issue '+m.count+' shares at '+dollars(m.rate):
 'Distribute '+dollars(m.amount);
}
function enact(g,b,m,ctx){
 const i=g.issuers[b.id];
 if(m.type==='sale'){
    const buyer=bank(g,m.bidder);
    if(!buyer?.active||!transfer(g,b,buyer,{type:'bank'},m.price,ctx))ctx.log(b.name+' sale lapsed. The bidder no longer qualifies.');
 }else if(m.type==='dividend'){
    if(m.amount>legroom(b)||m.amount<1||b.distress||b.private?.world?.rescue){ctx.log(b.name+' deferred its dividend to protect cash and capital.');return}
    b.cash-=m.amount;b.equity-=m.amount;i.perSharePaid+=m.amount/i.units;
    payOwners(g,b,m.amount,ctx,'dividend');ctx.log(b.name+' distributed '+dollars(m.amount)+' to investors.');
 }else if(m.type==='issue'){
    if(i.units+m.count>1000000){ctx.log(b.name+' has reached its share authorization.');return}
    const paid=m.rate*m.count;
    if(i.outsideCash<paid){ctx.log(b.name+' issue lapsed due to insufficient investor funds.');return}
    i.outsideCash-=paid;b.cash+=paid;b.equity+=paid;i.units+=m.count;
    ctx.log(b.name+' raised '+dollars(paid)+' from outside investors. Owners now divide '+i.units.toLocaleString('en-US')+' shares.');
 }else if(m.type==='director'){
    i.director=m.candidate;
    ctx.log(b.name+' investors elected the '+m.candidate+' directors. Their performance test applies next month.');
 }else if(m.type==='dismissal'){
    endJob(g,b,'Board dismissal',ctx);i.confidence=65;
    ctx.log(b.name+' appointed an interim executive. Its loans and accounts continue.');
 }
}
function ballots(g,plans,ctx){
 const due=g.motions.filter(m=>m.due===g.month);
 g.motions=g.motions.filter(m=>m.due>g.month);
 for(const m of due){
   const b=bank(g,m.bank);
   if(!b?.active)continue;
   let yes=m.outsideYes,abstained=0;
   for(const p of g.players){
      const v=plans[p.id]?.industry?.find(o=>o.type==='vote'&&o.id===m.id);
      if(v?.yes)yes+=m.roll[p.id]||0;
      if(!v)abstained+=m.roll[p.id]||0;
   }
   const pass=yes>m.units/2;
   ctx.log(b.name+' · '+title(g,m)+' '+(pass?'passed':'failed')+' with '+yes.toLocaleString('en-US')+' of '+m.units.toLocaleString('en-US')+' shares. '+abstained+' abstained.');
   if(pass)enact(g,b,m,ctx);
 }
}
function runBoards(g,byBank,ctx){
 if(!g.opts.ownership)return;
 for(const b of live(g)){
   const i=g.issuers[b.id],actions=byBank[b.id]?.industry||[];
   let request=actions.find(x=>['issue','dividend'].includes(x.type));
   if(!request&&!ceo(g,b.id)){
     if(b.distress===1)request={type:'issue'};
     else if(b.profit>0&&g.month%6===0)request={type:'dividend'};
   }
   if(request){
     const m=request.type==='issue'?{type:'issue',count:floor(i.units*.2),rate:price(g,b.id)}:
       {type:'dividend',amount:max(0,min(legroom(b),round(max(0,b.equity)*.01)))};
     if(m.type==='dividend'&&(!m.amount||b.distress||b.private?.world?.rescue))ctx.log('Dividend request blocked by reserve requirements.',b.id);
     else if(voting(g))holdVote(g,b,m,ctx);
     else enact(g,b,m,ctx);
   }
   if(!full(g))continue;
   const director=actions.find(x=>x.type==='director');
   if(director)holdVote(g,b,{type:'director',candidate:director.candidate},ctx);
   const expected=i.director==='Growth'?b.profit>b.equity*.005:i.director==='Stewardship'?legroom(b)>0&&b.rep>=55:b.profit>=0;
   i.confidence=clamp(i.confidence+(b.distress?-20:expected?3:-8),0,100);
   if(i.confidence<40&&ceo(g,b.id)){
     ctx.log('Board confidence fell to '+i.confidence+'%. At 24% a dismissal vote opens.',b.id,'board');
     if(i.confidence<25)holdVote(g,b,{type:'dismissal'},ctx);
   }
 }
}
function post(g,b,lot,ctx){
 // Whole-bank listing also makes a small selection of disjoint portfolios available.
 const offers=[lot];
 if(lot.type==='bank'){
   const all=inventory(g,b);
   for(const kind of ['branch','loans','deposits','contract']){
     const first=all.find(l=>l.type===kind);
     if(first)offers.push(first)
   }
 }
 for(const l of offers)list(g,b,l,g.month+1);
 ctx.log(b.name+' invited bids on '+(offers.length>1?'the bank and individual portfolios':desc(g,lot))+' for month '+(g.month+1)+'.');
}
function canBuy(g,b,s,lot,cost){
 const q=quote(g,s.id,lot);
 if(!q||!b?.active||!s?.active||b.id===s.id||b.receivership||b.distress||root.Econ.capital(b)<8)return false;
 if(lot.type==='branch'&&Works.count(b,lot.district)>=Works.limit)return false;
 if(lot.type==='deposits'&&s.cash<q.value)return false;
 const whole=lot.type==='bank',face=lot.type==='loans'?q.value:0;
 // The buyer must fund the bid before any acquired cash becomes available.
 // Use the same risk weights as the banking desk and respect the cash policy.
 const assets=b.loans+.2*b.securities+(whole?s.loans+.2*s.securities:face);
 if(lot.type==='deposits'&&s.cash-q.value+cost<(s.deposits-q.value)*.04)return false;
 return b.cash-cost-face>=reserve(b)&&b.equity-cost+(whole?s.equity:0)>=.08*assets;
}
function auction(g,byBank,ctx){
 const due=g.listings.filter(l=>l.due===g.month);g.listings=[];
 const bids=[];
 for(const b of live(g)){
   const plan=byBank[b.id]||{},orders=plan.industry||[];
   const bid=orders.find(o=>o.type==='bid'),take=orders.find(o=>o.type==='takeover');
   const l=bid&&due.find(x=>x.id===bid.id);
   if(l)bids.push({from:b.id,to:l.seller,price:bid.price,lot:l.lot,id:l.id});
   if(take)bids.push({from:b.id,to:take.target,price:take.price,lot:{type:'bank'},hostile:true});
   if(!ceo(g,b.id)&&!b.distress){
     const willing=due.filter(l=>l.seller!==b.id&&canBuy(g,b,bank(g,l.seller),l.lot,l.min));
     if(willing.length&&ctx.rng()<.58){
       const x=willing[floor(ctx.rng()*willing.length)];
       bids.push({from:b.id,to:x.seller,price:round(x.min*(1.03+ctx.rng()*.31)),lot:x.lot,id:x.id});
     }else if(g.opts.hostile&&g.month%12===0&&ctx.rng()<.24){
       const target=live(g).filter(s=>s!==b&&(s.distress||s.rep<45)&&s.equity>0).sort((a,c)=>a.equity-c.equity)[0];
       if(target)bids.push({from:b.id,to:target.id,price:round(target.equity*1.17),lot:{type:'bank'},hostile:true});
     }
   }
 }
 const sellers=live(g).filter(b=>bids.some(x=>x.to===b.id));
 // Submission order cannot break a tie. Select one offer per lot, and compare
 // the whole-bank premium with compatible smaller offers against the same books.
 for(const s of sellers){
   if(!s.active)continue;
   const protectedBank=byBank[s.id]?.contest?.type==='takeoverDefense';
   if(protectedBank&&bids.some(x=>x.to===s.id&&x.hostile))ctx.log(s.name+' blocked a hostile offer with shareholder defense.');
   const compatible=bids.filter(x=>x.to===s.id&&!(x.hostile&&protectedBank)&&canBuy(g,bank(g,x.from),s,x.lot,x.price));
   compatible.sort((x,y)=>y.price-x.price||(x.from<y.from?-1:1));
   const buy=compatible.find(x=>x.lot.type==='bank');
   const parts=compatible.filter((x,i,a)=>x.lot.type!=='bank'&&i===a.findIndex(y=>x.id===y.id));
   const premiums=parts.reduce((n,x)=>n+x.price,0);
   if(buy&&buy.price>=s.equity+premiums&&!(buy.hostile&&!voting(g)&&buy.price<s.equity*1.15)){
     const motion={type:'sale',price:buy.price,bidder:buy.from,hostile:!!buy.hostile};
     if(voting(g))holdVote(g,s,motion,ctx);
     else enact(g,s,motion,ctx);
     buy.won=true;
   }else for(const x of parts){
     x.won=transfer(g,s,bank(g,x.from),x.lot,x.price,ctx);
   }
 }
 for(const x of bids.filter(x=>!x.won)){
   if(ceo(g,x.from))ctx.log(desc(g,x.lot)+' bid did not close. Check competing offers, available funding, current ownership and reserve limits.',x.from,'board')
 }
 for(const b of live(g)){
   if(g.motions.some(m=>m.type==='sale'&&m.bank===b.id))continue;
   const order=byBank[b.id]?.industry?.find(o=>o.type==='list');
   if(order){
     if(quote(g,b.id,order.lot))post(g,b,order.lot,ctx);
     else ctx.log('The asset changed hands before its listing could open.',b.id);
   }else if(!ceo(g,b.id)){
     if(b.distress===2||g.world&&b.trust<45&&b.equity>0&&b.leader?.temperament==='Cautious')post(g,b,{type:'bank'},ctx);
     else if((g.month+Number(b.id.slice(1))*3)%9===0&&ctx.rng()<.67){
       const lots=inventory(g,b).slice(1);
       if(lots.length)post(g,b,lots[floor(ctx.rng()*lots.length)],ctx);
     }
   }
 }
}

function failures(g,ctx){
 const failed=live(g).filter(b=>b.distress>=3||g.world&&b.receivership);
 for(const b of failed){
   if(g.world&&!b.receivership){Bids49.receive(g,b,ctx);continue}
   const win=g.world?Bids49.resolve(g,b,ctx,transfer,canBuy):null;
   // The external fund covers the transfer shortfall. It is recorded separately
   // from bank earnings. No customer is assigned to a failed institution.
   const buyer=win?.b||live(g).filter(x=>x.distress<3&&!x.receivership)
      .sort((x,y)=>(y.equity-.08*y.loans)-(x.equity-.08*x.loans))[0];
   if(buyer){
      const support=max(0,Math.ceil((b.loans+.2*b.securities)*.10-b.equity),round(b.deposits*.08-b.cash));
      b.cash+=support;b.equity+=support;g.resolutionFund+=support;
      transfer(g,b,buyer,{type:'bank'},win?.price||0,ctx,true);
      if(support)ctx.log('The resolution fund contributed '+dollars(support)+' to secure customer obligations.');
   }else{
     if(g.opts.groups)resolveGroup(g,b);
     b.active=false;endJob(g,b,'Receivership',ctx);g.issuers[b.id].holdings={};
     ctx.log(b.name+' entered receivership. No surviving bank can assume its obligations.');
   }
 }
}
function market(g,d){
 const here=live(g).filter(b=>b.branches.includes(d.id)).length;
 const firms=g.companies.filter(c=>c.district===d.id&&c.status!=='Closed');
 const vacant=max(0,d.population-total(d.households));
 const services=firms.reduce((n,c)=>n+['deposit','payroll','merchant',...(g.opts.advanced&&c.treasury!==undefined?['treasury']:[])].filter(k=>!c[k]).length,0);
 const apps=firms.filter(c=>c.request&&c.risk<60).reduce((n,c)=>n+c.request,0);
 // Existing digital customers already count in served households. Additional
 // incumbents suppress the realistic share of local demand a startup can win.
 const clients=floor(vacant*.72/(1+.42*here+.09*live(g).length));
 const income=clients*31+services*600+round(apps*.0035);
 const costs=12500+round(3200*(d.stress||0)/100);
 return {id:d.id,clients,vacant,services,apps,margin:income-costs};
}
function updateMarket(g,plans,ctx){
 const maxBanks=g.opts.maxBanks;
 const open=g.entry;
 g.entry=null;
 if(open&&open.due===g.month&&live(g).length<maxBanks){
   const d=g.districts.find(x=>x.id===open.district),still=market(g,d);
   if(still.margin>0){
     const p=g.players.find(p=>p.active&&!p.bank&&p.cash>=open.buyIn&&action(plans,p,'found'));
     const id='b'+g.banks.length;
     const b=root.Econ.makeBank(g,id,open.name,'founder',ctx);
     // New 4.8 banks arrive with investors and time to build a national business.
     if(g.opts.scale){b.cash=b.equity=6000000}
     b.policy.focus=d.id;
     b.style=open.style;
     // A founding subscription replaces the same amount of outside capital.
     g.banks.push(b); register(g,b,null);g.lastOpening=g.month;
     ctx.log(b.name+' opened with '+dollars(b.equity)+' in capital. Its '+b.style.toLowerCase()+' team targets '+d.name+'.');
     if(p){
       p.cash-=open.buyIn;g.issuers[id].holdings[p.id]=round(10000*open.buyIn/b.equity);
       receipt(g,p,'Subscribed '+dollars(open.buyIn)+' to the new bank.',ctx);accept(g,p,b,ctx);
     }
   }else ctx.log(open.name+' withdrew its application after local service improved.');
 }
 const gaps=g.districts.map(d=>{
   const offer=market(g,d);
   g.gaps[d.id]=offer.margin>0?(g.gaps[d.id]||0)+1:0;
   return offer;
 });
 const offer=gaps.filter(o=>g.gaps[o.id]>=3).sort((x,y)=>y.margin-x.margin)[0];
 if(offer&&live(g).length>0&&live(g).length<maxBanks&&g.month-(g.lastOpening||-5)>=6){
    const names=['Crown','Evergreen','Cobalt','Ironwood','Clearwater','Northstar','Hearth','Redwood'];
    const n=g.banks.length-g.opts.banks;
    const d=g.districts.find(x=>x.id===offer.id);
    const name=names[n%names.length]+' Bank'+(n>=names.length?' '+(1+floor(n/names.length)):'');
    const style=offer.apps>300000?'Commercial':offer.vacant>630?'Digital':'Community';
    g.entry={name,district:d.id,style,due:g.month+1,buyIn:180000,margin:offer.margin};
    ctx.log(name+' plans a '+style.toLowerCase()+' opening in '+d.name+' next month after sustained unmet demand.');
 }
}

// The optional parent owns the bank and separate operating companies. This
// ledger remains private. Only settled share registers and tenders are public.
const group=b=>b.private?.group;
const insuranceKinds=['Property','Liability','Benefits'];
const mandateNames=['Income','Balanced','Growth'];
const groupKeys={
  remit:'flow',support:'flow',fundAgency:'agencyCash',fundFirm:'firmCash',agency:'agency',renew:'agency',withdrawAgency:'agency',outreach:'agency',
  brokerage:'broker',rebalance:'broker',withdrawBroker:'broker',cashout:'broker',
  review:'research',buyStake:'stake',sellStake:'stake',control:'stake',respond:'tender',delay:'tender',
  payout:'payout',pauseDeal:'work',repurchase:'capital'
};
const isGroup=o=>!!o&&Object.hasOwn(groupKeys,o.type);
const institution=(g,id)=>g.companies.find(c=>c.id===id);
const companyPrice=c=>c.status==='Closed'?0:max(10,round((c.cash*.4+c.revenue*.45+c.employees*1000)*(1-c.risk/150)/1000));
const commission=(c,k)=>round((k==='Benefits'?c.employees*18:350+c.employees*6)*(k==='Liability'?.8:1));
const firmValue=(g,b)=>g.companies.reduce((n,c)=>n+(c.register?.holders[b.id]||0)*(c.register?.rate||0),0);
function newParent(g,b,i){
 if(!g.opts.groups)return;
 // Founding capital comes out of the available outside investor pool once.
 const cash=min(120000,i.outsideCash);i.outsideCash-=cash;
 b.private.group={cash,initial:cash,distributed:0,debts:[],jobs:[],pause:false,basis:{},reviews:{},
    agency:null,brokerage:null,history:[],income:0};
 g.groupMarket??={interest:5000000,loans:5000000,paid:0,redeemed:0};
 for(const c of g.companies)c.register??={holders:{},rate:companyPrice(c),fund:c.cash,cover:{},dividend:0};
}
function groupStats(g,b){
 const h=group(b),a=h.agency,m=h.brokerage,borrowed=h.debts.reduce((n,d)=>n+d.balance,0);
 const companies=firmValue(g,b),subs=(a?.cash||0)+(m?.cash||0);
 const client=m?m.cashHeld+m.fund+m.notes.reduce((n,v)=>n+v.amount,0)+(expanded(g)?root.Groups44.clientShares(g,m):0):0;
 const net=h.cash+subs+companies-borrowed;
 const limit=b.distress?0:floor(max(0,min(b.earnings-h.distributed,b.equity*.03,legroom(b))));
 return {net,companies,subs,borrowed,client,equity:b.equity+net,limit};
}
function groupTitle(g,o){
 const c=institution(g,o.target)?.name||'employer',d=dollars(o.amount||0);
 return ({remit:'Move '+d+' of bank earnings to the parent',support:'Add '+d+' to bank capital from the parent',
    fundAgency:'Add '+d+' of parent cash to insurance',fundFirm:'Add '+d+' of parent cash to the investment firm',
    agency:'Launch insurance agency · $42,000',renew:'Renew agency credentials · $4,000',
    brokerage:'Launch investment firm · $62,000',outreach:(o.policy?.sell?'Insurance · '+(o.policy.sell.length===5?'all lines':o.policy.sell.join(', ')||'pause new sales'):'Agency focus · '+o.kind)+(o.mode==='underwrite'?' · retain claims risk':o.mode==='agency'?' · commissions only':''),
    withdrawAgency:'Close agency and release policies',withdrawBroker:'Close brokerage and return client assets',
    rebalance:(o.strategy?.markets?'Wealth · '+(o.strategy.markets.length===4?'all lines':o.strategy.markets.map(k=>Specialists46.markets[k]).join(', ')||'pause new sales')+' · '+o.kind:'Invest for '+o.kind+' clients')+' · retain '+o.buffer+'% cash'+(o.fee?' · '+o.fee+' fees':'')+(o.retirement===false?' · pause new plans':''),cashout:'Sweep free client cash to bank deposits',
    review:'Review '+c+' · $3,000',buyStake:'Buy up to '+o.units+' shares of '+c+' at '+dollars(o.rate||0),
    sellStake:'Sell up to '+o.units+' shares of '+c+' at '+dollars(o.rate||0),
    control:'Offer for control of '+c+' at '+dollars(o.rate||0)+' per share'+(o.borrow?' · finance half':' · pay cash'),
    respond:'Tender '+o.units+' shares of '+c,delay:'Commission independent review of '+c+' · $5,000',
    payout:c+' · '+(o.reinvest?'Reinvest surplus in expansion':'Resume owner distributions'),
    pauseDeal:o.pause?'Pause integration':'Resume integration',repurchase:'Retire up to '+o.units+' outside shares'})[o.type];
}
function groupCost(g,b,o){
 const c=institution(g,o.target);
 return ({agency:42000,renew:4000,brokerage:62000,review:3000,delay:5000,
   support:o.amount,fundAgency:o.amount,fundFirm:o.amount,repurchase:o.units*g.issuers[b.id].lastPrice,buyStake:o.rate*o.units,
   control:Math.ceil(max(0,510-(c?.register?.holders[b.id]||0))*o.rate*(o.borrow?.5:1))})[o.type]||0;
}
function groupCheck(g,b,o){
 if(!g.opts.groups||!b?.active||!group(b))return 'Enable financial groups and lead an active bank first.';
 const h=group(b),a=h.agency,m=h.brokerage,c=institution(g,o.target),i=g.issuers[b.id];
 if(g.opts.scale&&root.Scale48.agencyOrders.includes(o.type))return 'Insurance belongs to the bank. Set it in Insurance.';
 if(g.opts.scale&&root.Scale48.firmOrders.includes(o.type))return 'Wealth belongs to the bank. Set it in Wealth.';
 const ok=(v,l,r)=>Number.isSafeInteger(v)&&v>=l&&v<=r;
 if(['review','buyStake','sellStake','control','respond','delay','payout'].includes(o.type)){
    if(!c?.register||c.status==='Closed')return 'Select an operating employer.';
    const r=c.register,n=r.holders[b.id]||0;
    if(o.type==='payout'){
      if(n<=500||typeof o.reinvest!=='boolean'||h.jobs.some(j=>j.name===c.name))return 'Complete integration and keep majority ownership to set distribution policy.';
    }else if(o.type==='control'){
      if(n>=510||r.offer||h.reviews[c.id]<g.month||!h.reviews[c.id])return 'Review this employer first. Offers require an open market and less than 51% ownership.';
      if(!ok(o.rate,Math.ceil(r.rate*1.1),1000000)||typeof o.borrow!=='boolean')return 'Offer at least 10% above the employer quote and choose financing.';
    }else if(o.type==='respond'||o.type==='delay'){
      if(!n||!r.offer||r.offer.buyer===b.id)return 'There is no incoming offer for your shares.';
      if(o.type==='delay'&&(n<=500||r.offer.delayed))return 'Only a majority holder may delay a tender, once.';
      if(o.type==='respond'&&!ok(o.units,0,n))return 'Choose how many of your shares to tender.';
    }else if(o.type!=='review'){
      if(r.offer)return 'A tender is open. Regular trading resumes after it closes.';
      if(!ok(o.units,1,o.type==='buyStake'?max(0,490-n):n)||!ok(o.rate,1,1000000))return 'Check shares and price. Ordinary purchases stop at 49%.';
    }
 }else if(o.type==='fundAgency'||o.type==='fundFirm'){
    if(!g.opts.divisions||!(o.type==='fundAgency'?a:m))return 'Open this division in a 4.6 or later campaign first.';
    if(!ok(o.amount,1,h.cash))return 'Choose a transfer within available parent cash.';
 }else if(o.type==='remit'||o.type==='support'){
    if(!ok(o.amount,1,o.type==='remit'?groupStats(g,b).limit:h.cash))return 'Check the available funds and distribution ceiling.';
 }else if(o.type==='repurchase'){
    if(!g.opts.ownership||!ok(o.units,1,min(i.units-total(i.holdings),floor(i.units*.05))))return 'Only outside shares can be retired, up to 5% per month.';
 }else if(o.type==='pauseDeal'){
    if(typeof o.pause!=='boolean'||!h.jobs.length)return 'Choose an active integration to pause or resume.';
 }else if(o.type==='agency'||o.type==='brokerage'){
    if(h[o.type])return 'That subsidiary has already launched.';
 }else if(['renew','outreach','withdrawAgency'].includes(o.type)){
    if(!a)return 'Launch an agency first.';
    if(o.type==='outreach'){
      if(!(g.opts.nation?['All',...Specialists46.salesLines]:expanded(g)?root.Groups44.lines:insuranceKinds).includes(o.kind))return 'Choose an insurance line.';
      if(o.mode!==undefined&&(!expanded(g)||!['agency','underwrite'].includes(o.mode)))return 'Choose agency or underwriting.';
    }
    if(expanded(g)&&o.type==='withdrawAgency'&&a.reserve>0)return 'Keep claim reserves until your last underwritten policy expires. Switch to commissions to stop writing new risks.';
 }else{
    if(!m)return 'Launch an investment firm first.';
    if(o.type==='rebalance'&&(!mandateNames.includes(o.kind)||!ok(o.buffer,10,80)||!['internal','independent'].includes(o.custody)))return 'Choose a mandate and retain 10–80% in cash.';
    if(o.type==='rebalance'&&o.fee!==undefined&&(!expanded(g)||typeof o.fee!=='string'||!Object.hasOwn(root.Groups44.fees,o.fee)))return 'Choose a valid management fee.';
    if(o.type==='rebalance'&&o.retirement!==undefined&&(!expanded(g)||typeof o.retirement!=='boolean'))return 'Choose whether to compete for retirement plans.';
 }
 return '';
}
function groupAI(g,b){
 const h=group(b),out=[],index=Number(b.id.slice(1));
 // A substitute for a missed human turn must preserve standing risk choices.
 if(expanded(g)&&!ceo(g,b.id))root.Groups44.advise(b,out,g.opts.divisions);
 const cap=groupStats(g,b).limit;
 if(h.cash<60000&&cap>5000)out.push({type:'remit',amount:min(cap,40000)});
 const candidates=g.companies.filter(c=>c.status!=='Closed'&&c.risk<52&&!c.register.offer&&(c.register.holders[b.id]||0)<510);
 const c=candidates.sort((x,y)=>(y.register.holders[b.id]||0)-(x.register.holders[b.id]||0)||x.register.rate-y.register.rate||x.risk-y.risk)[0];
 if(c&&g.month%3===index%3&&!h.debts.length&&h.cash>18000){
   const n=c.register.holders[b.id]||0,rate=Math.ceil(c.register.rate*1.12);
   if(n<25)out.push({type:'buyStake',target:c.id,units:min(100,floor(h.cash*.33/c.register.rate)),rate:c.register.rate});
   else if(!(h.reviews[c.id]>=g.month))out.push({type:'review',target:c.id});
   else if(h.cash>(510-n)*rate*.56)out.push({type:'control',target:c.id,rate,borrow:true});
 }
 for(const f of g.companies){
   const q=f.register,units=q.holders[b.id]||0;
   if(q.offer&&units&&q.offer.buyer!==b.id&&q.offer.rate>=q.rate*1.13){out.push({type:'respond',target:f.id,units});break}
 }
 return out;
}
// The preview and the host use the same manager priorities. Reserve the
// maximum cost of manual orders first. Incoming money is not spendable yet.
function groupOrders(g,b,orders,cash,budget,bot=false){
 const h=group(b),manual=orders.filter(isGroup);
 let reserved=manual.reduce((n,o)=>n+groupCost(g,b,o),0);
 const auto=bot&&b.style==='Digital'?['brokerage','agency']:['agency','brokerage'];
 if(h.agency&&h.agency.until<=g.month+1&&!manual.some(o=>o.type==='withdrawAgency'))auto.unshift('renew');
 for(const type of auto){
   if(manual.some(o=>orderKey(o,g)===orderKey({type},g))||groupCheck(g,b,{type}))continue;
   const cost=groupCost(g,b,{type});
   if(cost<=budget&&cost<=cash-reserved){
     manual.push({type,manager:true});reserved+=cost;budget-=cost;
   }
 }
 return manual;
}
function commitments(g,b,p={}){
 const h=group(b);
 if(!g.opts.groups||!h)return null;
 const debt=h.debts.reduce((sum,d)=>sum+Math.ceil(d.balance*.08/12)+min(d.balance,d.installment),0);
 const orders=p.industry||[];
 const paused=orders.find(o=>o.type==='pauseDeal')?.pause??h.pause;
 let integration=0;
 if(!paused&&h.jobs.length&&h.cash-debt>=600){
   const {cap,used}=Works.schedule(b,p);
   if(cap-used>=1)integration=600;
 }
 const available=max(0,h.cash-debt-integration);
 const budget=p.hold?0:p.policy?.groupBudget??b.policy.groupBudget??0;
 const list=groupOrders(g,b,orders,available,budget);
 const rows=list.map(o=>({o,cost:groupCost(g,b,o),label:groupTitle(g,o)}));
 const total=rows.reduce((n,v)=>n+v.cost,0),remaining=available-total;
 const automatic=rows.filter(v=>v.o.manager).reduce((n,v)=>n+v.cost,0);
 const setup=12000*rows.filter(v=>['agency','brokerage'].includes(v.o.type)).length;
 const transfers=rows.reduce((n,v)=>n+(['agency','brokerage'].includes(v.o.type)?v.cost-12000:
    ['fundAgency','fundFirm'].includes(v.o.type)?v.cost:0),0);
 const incoming=orders.find(o=>o.type==='remit')?.amount||0;
 return {opening:h.cash,available,rows,budget,debt,integration,automatic,setup,transfers,total,remaining,incoming};
}
function startGroupMonth(g,b,orders,bot,ctx,hold=false){
 const h=group(b);
 h.report={opening:h.cash};
 h.income=0;
 function note(msg){ctx.log(msg,b.id,'board')}
 // Debt service and existing integration costs take priority over new orders.
 for(const d of h.debts){
   const interest=Math.ceil(d.balance*.08/12),due=min(d.balance,d.installment),payment=min(h.cash,interest+due);
   d.balance+=interest-payment;h.cash-=payment;h.income-=interest;g.groupMarket.loans+=payment;
   if(payment<interest+due)note('Acquisition debt is overdue. Unpaid interest carries forward.');
 }
 h.debts=h.debts.filter(d=>d.balance);
 const paused=orders.find(o=>o.type==='pauseDeal');
 if(paused)h.pause=paused.pause;
 if(h.jobs.length&&!h.pause){
    const job=h.jobs[0];
    if((h.spare??0)>=1&&h.cash>=600){
       h.cash-=600;h.income-=600;job.left--;
       if(!job.left){h.jobs.shift();note('Integration complete for '+job.name+'.')}
    }else note('Integration waiting for $600 and one free project slot.');
 }
 const results=[];
 const manual=groupOrders(g,b,orders,h.cash,hold?0:bot?65000:b.policy.groupBudget||0,bot);
 for(const o of manual){
   const invalid=groupCheck(g,b,o),cost=groupCost(g,b,o);
   if(invalid||cost>h.cash){note(invalid||'Parent cash was insufficient for '+groupTitle(g,o)+'.');continue}
   if(['buyStake','sellStake','control','respond','delay'].includes(o.type)){results.push({...o,bank:b.id});continue}
   h.cash-=cost;
   if(o.type==='payout'){const r=institution(g,o.target).register;r.reinvest=o.reinvest?b.id:null}
   if(o.type==='support'){b.cash+=cost;b.equity+=cost}
   if(o.type==='remit'){b.cash-=o.amount;b.equity-=o.amount;h.cash+=o.amount;h.distributed+=o.amount}
   if(o.type==='review'){h.reviews[o.target]=g.month+6;h.income-=cost}
   if(o.type==='repurchase'){
      const i=g.issuers[b.id];i.units-=o.units;i.outsideCash+=cost;
   }
   if(o.type==='agency'){h.agency={cash:30000,focus:'Property',until:g.month+12,earned:0,count:0};h.income-=12000}
   if(o.type==='brokerage'){h.brokerage={cash:50000,cashHeld:0,fund:0,notes:[],buffer:30,kind:'Balanced',custody:'independent',earned:0,distributions:0};h.income-=12000}
   if(expanded(g))root.Groups44.setup(h,o);
   if(g.opts.divisions){
     Specialists46.setup(h,o,g);
     if(o.type==='fundAgency'||o.type==='fundFirm'){
       const unit=o.type==='fundAgency'?h.agency:h.brokerage;
       unit.cash+=cost;unit.capital+=cost;
     }
   }
   if(o.type==='renew'){h.agency.until=max(g.month,h.agency.until)+12;h.income-=cost}
   if(o.type==='outreach')h.agency.focus=o.kind;
   if(o.type==='rebalance')Object.assign(h.brokerage,{kind:o.kind,buffer:o.buffer,custody:o.custody});
   if(o.type==='cashout')h.brokerage.sweep=true;
   if(o.type==='withdrawAgency'){h.cash+=h.agency.cash;h.agency=null}
   if(o.type==='withdrawBroker'){
     const v=groupStats(g,b).client;
     if(expanded(g))root.Groups44.release(g,b);
     g.groupMarket.redeemed+=v;h.cash+=h.brokerage.cash;h.brokerage=null;
     note(dollars(v)+' in client property transferred intact to an independent custodian.');
   }
   note((o.manager?'Manager · ':'')+groupTitle(g,o)+'.');
 }
 return results;
}

function moveCompanyCash(g,c,value){
 const provider=bank(g,c.deposit);
 // Insurance premiums and shareholder distributions are cash payments.
 // When an operating account backs them, reduce both sides of that bank.
 if(c.cash<value||provider&&provider.cash<value)return false;
 c.cash-=value;if(provider){provider.deposits-=value;provider.cash-=value}
 return true;
}
function insure(g,banks){
 for(const b of banks){
   const a=group(b).agency;
   if(a){a.count=0;a.earned=0;a.next=0}
 }
 const active=b=>b&&group(b)?.agency&&group(b).agency.until>g.month&&group(b).agency.cash>=1800;
 // Service signed policies before offering renewal quotes or new coverage.
 for(const c of g.companies){
   const r=c.register;
   for(const k of Object.keys(r.cover)){
     const q=r.cover[k],b=bank(g,q.bank);
     if(c.status==='Closed'||!active(b)||q.due<=g.month)delete r.cover[k];
     else group(b).agency.count++;
   }
 }
 for(const c of g.companies)if(c.status!=='Closed'){
   const r=c.register;
   for(const k of insuranceKinds){
     const fee=commission(c,k),premium=fee*6;
     const fit=b=>(group(b).agency.focus===k?16:0)+(Works.hasFrontOffice(b,c.district)?8:0)
       +Number(c.deposit===b.id)*5+b.rep/6-group(b).agency.count;
     const provider=r.cover[k]?bank(g,r.cover[k].bank):banks.filter(b=>active(b)&&group(b).agency.count<9).sort((x,y)=>fit(y)-fit(x))[0];
     if(!provider)continue;
     const a=group(provider).agency;
     if(c.cash-c.employees*4300<premium||!moveCompanyCash(g,c,premium)){
       if(r.cover[k]){a.count--;delete r.cover[k]}
       continue;
     }
     if(!r.cover[k]){r.cover[k]={bank:provider.id,due:g.month+6};a.count++}
     if(r.cover[k].due===g.month+1)a.next++;
     a.earned+=fee;a.cash+=fee;g.groupMarket.paid+=premium-fee;
   }
 }
}
function runBrokerage(g,b,h,m){
 // Client cash is off the group balance sheet. Fund purchases and redemptions
 // change only the custody mix. Coupons draw on a finite outside reserve.
 const d=g.districts.find(d=>d.id===b.policy.focus)||g.districts[0];
 let due=round(m.fund*(m.kind==='Growth'?6:m.kind==='Income'?3:4)/1200);
 for(const n of m.notes)if(n.due<=g.month){m.cashHeld+=n.amount;due+=round(n.amount*.025)}
 m.notes=m.notes.filter(n=>n.due>g.month);
 m.distributions=min(g.groupMarket.interest,due);m.cashHeld+=m.distributions;g.groupMarket.interest-=m.distributions;
 const flow=m.sweep?-m.cashHeld:m.cash>=900&&!b.distress?
   max(0,min(floor(Products.liquid(d,b)*.025),floor(b.cash-reserve(b)),b.digital*850,
      2400000-groupStats(g,b).client)):0;
 if(flow){
   d.deposits[b.id]=(d.deposits[b.id]||0)-flow;b.deposits-=flow;b.cash-=flow;m.cashHeld+=flow;
   Products.syncBalances?.(d,b);
 }
 m.net=flow;
 const assets=groupStats(g,b).client;
 m.earned=min(m.cashHeld,round(assets*(m.custody==='internal'?1.25:.95)/1200));
 m.cash+=m.earned;m.cashHeld-=m.earned;
 const buffer=max(m.buffer,{Income:40,Balanced:25,Growth:10}[m.kind]);
 const target=round((assets-m.earned)*buffer/100);
 if(!m.sweep){
   const sale=min(m.fund,max(0,target-m.cashHeld));m.cashHeld+=sale;m.fund-=sale;
   const buy=max(0,m.cashHeld-target),notes=m.kind==='Growth'?0:floor(buy*(m.kind==='Income'?.65:.25));
   if(notes)m.notes.push({amount:notes,due:g.month+6});
   m.cashHeld-=buy;m.fund+=buy-notes;
 }
 delete m.sweep;
}
function changeHolding(g,c,b,n,rate){
 const r=c.register,h=group(b),owned=r.holders[b.id]||0;
 const cost=n*rate;
 h.cash-=cost;
 if(n<0){
   const released=round((h.basis[c.id]||0)*(-n)/owned);
   h.income+=-cost-released;h.basis[c.id]=(h.basis[c.id]||0)-released;
 }else h.basis[c.id]=(h.basis[c.id]||0)+cost;
 r.holders[b.id]=owned+n;
 if(!r.holders[b.id])delete r.holders[b.id];
}
function integrate(b,name,units){
 const h=group(b);
 if(!h)return;
 const cut=floor((Strategy.effects(b).integration||0)/5);
 h.jobs.push({name,left:max(1,units-cut)});
}
function tender(g,c,orders,ctx){
 const r=c.register,t=r.offer,b=bank(g,t.buyer);
 if(!b?.active||c.status==='Closed'){delete r.offer;return}
 const delay=orders.find(x=>x.type==='delay');
 if(delay&&!t.delayed&&(r.holders[delay.bank]||0)>500){
   const h=group(bank(g,delay.bank));
   if(h.cash>=5000){
     h.cash-=5000;h.income-=5000;t.delayed=true;t.due++;ctx.log(c.name+' control vote delayed one month for review.');return;
   }
 }
 if(t.due>g.month)return;
 const h=group(b),need=510-(r.holders[b.id]||0),outside=1000-total(r.holders)-(r.managed||0);
 const available=orders.filter(x=>x.type==='respond'&&x.bank!==b.id)
   .map(x=>({bank:bank(g,x.bank),units:min(r.holders[x.bank]||0,x.units)}));
 const amount=need*t.rate,debt=t.borrow?floor(amount/2):0;
 if(need>0&&available.reduce((n,x)=>n+x.units,outside)>=need&&amount<=h.cash+debt&&g.groupMarket.loans>=debt){
   if(debt){g.groupMarket.loans-=debt;h.cash+=debt;h.debts.push({name:c.name,balance:debt,installment:Math.ceil(debt/24)})}
   let left=need;
   for(const x of available){
     const n=min(left,x.units);
     if(n)changeHolding(g,c,x.bank,-n,t.rate);
     left-=n;
   }
   r.fund+=left*t.rate;changeHolding(g,c,b,need,t.rate);
   integrate(b,c.name,6);
   ctx.log(b.name+' acquired 51% of '+c.name+'. Existing bank contracts remain independent.');
 }else ctx.log(c.name+' control offer lapsed. Insufficient shares or financing.');
 delete r.offer;
}
function tradeCompanies(g,orders,ctx){
 for(const c of g.companies){
   const r=c.register,book=orders.filter(o=>o.target===c.id);
   if(c.status==='Closed'){r.rate=0;delete r.offer;continue}
   if(r.offer)tender(g,c,book,ctx);
   else{
     for(const o of book.filter(a=>a.type==='sellStake')){
       const b=bank(g,o.bank),n=o.rate<=r.rate?min(o.units,r.holders[b.id]||0,floor(r.fund/r.rate)):0;
       if(n){changeHolding(g,c,b,-n,r.rate);r.fund-=n*r.rate}
       ctx.log(c.name+' · sold '+n+' of '+o.units+' shares at the opening quote.',b.id,'board');
     }
     for(const o of book.filter(a=>a.type==='buyStake').sort((x,y)=>y.rate-x.rate||x.bank.localeCompare(y.bank))){
       const b=bank(g,o.bank),n=o.rate>=r.rate?min(o.units,1000-total(r.holders)-(r.managed||0),floor(group(b).cash/r.rate)):0;
       if(n){changeHolding(g,c,b,n,r.rate);r.fund+=n*r.rate}
       ctx.log(c.name+' · bought '+n+' of '+o.units+' shares at the opening quote.',b.id,'board');
     }
     const top=book.filter(a=>a.type==='control').sort((x,y)=>y.rate-x.rate||x.bank.localeCompare(y.bank))[0];
     if(top){
       r.offer={buyer:top.bank,rate:top.rate,borrow:top.borrow,due:g.month+1,delayed:false};
       ctx.log(bank(g,top.bank).name+' offered '+dollars(top.rate)+' per share for control of '+c.name+'. Holders may tender next month.');
     }
   }
   r.rate=companyPrice(c);
 }
}
function distribute(g){
 for(const c of g.companies){
    const r=c.register;r.dividend=0;
    if(c.status==='Closed')continue;
    const units=Object.entries(r.holders);
    const amount=floor(max(0,c.cash-c.employees*9500)/200000);
    if((units.length||r.managed)&&amount&&moveCompanyCash(g,c,amount*1000)){
       if(r.reinvest&&r.holders[r.reinvest]>500){c.project+=amount*1000;continue}
       r.dividend=amount;r.fund+=amount*(1000-total(r.holders)-(r.managed||0));
       if(r.managed)for(const b of live(g)){
         const m=group(b).brokerage,n=m?.shares[c.id];
         if(n){m.cashHeld+=n*amount;m.dividends+=n*amount}
       }
       for(const [id,n] of units){
         const h=group(bank(g,id));h.cash+=n*amount;h.income+=n*amount;
       }
    }
 }
}
function groups(g,byBank,ctx){
 if(!g.opts.groups)return;
 const banks=live(g),all=[];
 for(const b of banks){
   const bot=!ceo(g,b.id)||byBank[b.id]?.ai===true;
   const orders=bot?groupAI(g,b):byBank[b.id]?.industry||[];
   all.push(...startGroupMonth(g,b,orders,bot,ctx,byBank[b.id]?.hold));
 }
 if(expanded(g))root.Groups44.begin(g,banks);
 distribute(g);
 if(expanded(g)){
   if(g.opts.scale)root.Scale48.companyCover(g,banks,ctx,moveCompanyCash);
   else root.Groups44.insure(g,banks,ctx,moveCompanyCash);
   if(g.opts.scale)root.Scale48.companyPlans(g,banks,ctx,moveCompanyCash);
   else root.Groups44.retirement(g,banks,ctx,moveCompanyCash);
 }else insure(g,banks);
 tradeCompanies(g,all,ctx);
 if(expanded(g)){
   // Rotate the first allocation of limited city bonds and employer shares.
   const firms=banks.filter(b=>group(b).brokerage).sort((a,b)=>a.id.localeCompare(b.id));
   for(let i=0;i<firms.length;i++){
     const b=firms[(g.month-1+i)%firms.length];
     root.Groups44.invest(g,b,group(b).brokerage);
   }
 }
 for(const b of banks){
   const h=group(b);
   if(h.brokerage&&!expanded(g))runBrokerage(g,b,h,h.brokerage);
   for(const [k,base] of [['agency',1800],['brokerage',h.brokerage?.custody==='internal'?1300:900]]){
     const unit=h[k];if(!unit)continue;
     const locked=expanded(g)&&k==='agency'?unit.reserve:0;
     const expense=g.opts.divisions?Specialists46.expense(unit,k):base;
     const buffer=g.opts.divisions?max(unit.capital,k==='agency'?locked+expense+unit.policy.floor:0):
       k==='agency'?max(30000,locked+1800):50000;
     const paid=min(expense,max(0,unit.cash-locked)),dividend=max(0,unit.cash-paid-buffer);
     if(g.opts.divisions){unit.dividend=dividend;unit.unfunded=expense-paid}
     unit.cash-=paid+dividend;unit.expense=paid;h.cash+=dividend;h.income+=unit.earned-paid;
     if(paid<expense)ctx.log(g.opts.divisions?
       (k==='agency'?'Insurance':'Investment firm')+' is '+dollars(expense-paid)+' short on operating cash. Add funding from the parent or reduce staffing.':
       'Operating cash exhausted. Close and relaunch the '+k+' to resume growth.',b.id,'board');
   }
   h.history.unshift({month:g.month,opening:h.report.opening,closing:h.cash,profit:h.income,net:groupStats(g,b).net});
   h.history=h.history.slice(0,12);delete h.report;
 }
}
function resolveGroup(g,b){
 // No surviving bank can assume these activities. Client property leaves
 // intact via independent custody. The failed parent's estate is separate.
 const h=group(b),s=groupStats(g,b),market=g.groupMarket;
 if(expanded(g)){
   root.Groups44.release(g,b);
   // Transfer the remaining underwriting reserve to the outside carrier.
   if(h.agency){market.paid+=h.agency.reserve;h.agency.cash-=h.agency.reserve;s.subs-=h.agency.reserve}
 }
 market.redeemed+=s.client;
 market.estate=(market.estate||0)+h.cash+s.subs+s.companies-s.borrowed;
 for(const c of g.companies){
   const r=c.register;
   delete r.holders[b.id];
   if(r.reinvest===b.id)delete r.reinvest;
   if(r.offer?.buyer===b.id)delete r.offer;
   for(const [k,q] of Object.entries(r.cover))if(q.bank===b.id)delete r.cover[k];
 }
 delete b.private.group;
}
function mergeGroups(g,a,b){
 if(!g.opts.groups)return;
 const s=group(a),h=group(b);
 h.cash+=s.cash;h.debts.push(...s.debts);h.jobs.push(...s.jobs);
 for(const k of ['agency','brokerage'])if(s[k]){
    if(!h[k])h[k]=s[k];
    else{
      if(expanded(g)){
        h[k].cash+=s[k].cash;
        root.Groups44.merge(h[k],s[k],k);
        if(g.opts.divisions)Specialists46.merge(h[k],s[k],k);
      }else h.cash+=s[k].cash;
      if(k==='brokerage'){
        h[k].cashHeld+=s[k].cashHeld;h[k].fund+=s[k].fund;h[k].notes.push(...s[k].notes);
      }
    }
 }
 for(const c of g.companies){
   const r=c.register;
   if(r.holders[a.id]){
     r.holders[b.id]=(r.holders[b.id]||0)+r.holders[a.id];delete r.holders[a.id];
     h.basis[c.id]=(h.basis[c.id]||0)+(s.basis[c.id]||0);
   }
   if(r.reinvest===a.id)r.reinvest=b.id;
   if(r.offer?.buyer===a.id||r.offer?.buyer===b.id&&r.holders[b.id]>=510)delete r.offer;
   for(const q of Object.values(r.cover))if(q.bank===a.id)q.bank=b.id;
   if(r.retirement?.bank===a.id)r.retirement.bank=b.id;
 }
 delete a.private.group;
}
function step(g,byBank,ctx,plans={}){
 for(const p of g.players)if(p.bank&&p.active)p.tenure++;
 trade(g,plans,ctx);
 groups(g,byBank,ctx);
 if(g.opts.contest!=='sandbox')failures(g,ctx);
 if(g.opts.divisions)for(const c of g.companies)if(c.brand&&!bank(g,c.brand.bank)?.active)delete c.brand;
 ballots(g,plans,ctx);
 runBoards(g,byBank,ctx);
 for(const p of g.players)for(const order of plans[p.id]?.industry||[]){
   if(order.type!=='recall')continue;
   const target=bank(g,order.target);
   if(target?.active&&ceo(g,target.id)&&!g.motions.some(m=>m.bank===target.id&&m.type==='dismissal')){
      holdVote(g,target,{type:'dismissal'},ctx);
   }
 }
 auction(g,byBank,ctx);
 g.listings=g.listings.filter(l=>bank(g,l.seller)?.active&&quote(g,l.seller,l.lot));
 g.motions=g.motions.filter(m=>bank(g,m.bank)?.active&&(!m.bidder||bank(g,m.bidder)?.active));
 for(const p of g.players.filter(p=>p.active&&!p.bank)){
    const job=action(plans,p,'apply');
    if(job){
      const b=bank(g,job.target);
      if(b?.active&&!ceo(g,b.id))accept(g,p,b,ctx);
      else receipt(g,p,'The appointment closed. Choose another bank.',ctx);
    }
 }
 updateMarket(g,plans,ctx);
 mark(g);
}
root.Industry={init,step,companyPrice,mask,validate,inventory,desc,title,price,orderKey,legroom,reserve,floorBid,market,groupStats,groupCost,commitments,insuranceKinds,mandateNames,commission,isGroup};
})(globalThis);

