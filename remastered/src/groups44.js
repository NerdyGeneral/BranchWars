/* Boomtowns • employer contracts, carrier reserves and client custody.
   Industry runs these phases after the bank books have settled. A payment
   from an employer must therefore move both sides of its bank account. */
(function(root){
'use strict';
const {min,max,round,floor}=Math;
const sum=(list,f)=>list.reduce((n,v)=>n+f(v),0);
const group=b=>b?.private?.group;
const agency=b=>group(b)?.agency;
const broker=b=>group(b)?.brokerage;
const projects=g=>g.development?.projects||[];
// A graduate already traded inside its district pool this month. Its first
// insurance, retirement contributions and trading session start next month.
const openForBusiness=(g,c)=>c.status!=='Closed'&&c.localOrigin!==g.month;
const lines=['Property','Liability','Benefits','Construction'];
const fees={Value:65,Standard:95,Premium:125}; // annual basis points
const mix={Income:{cash:40,shares:.10,notes:.60},Balanced:{cash:25,shares:.25,notes:.35},Growth:{cash:10,shares:.50,notes:.10}};
const amount=v=>'$'+v.toLocaleString('en-US');
// Accept only instructions from a seat. Ledgers, premiums, votes and
// reserve decisions are derived after all submissions have been validated.
const fields={
  agency:[],brokerage:[],renew:[],cashout:[],withdrawAgency:[],withdrawBroker:[],
  outreach:['kind','mode'],rebalance:['kind','buffer','custody','fee','retirement']
};
function validFields(order){
 return !Object.hasOwn(fields,order.type)||Object.keys(order).every(k=>k==='type'||fields[order.type].includes(k));
}
function register(c){
 c.register??={holders:{},rate:root.Industry.companyPrice(c),fund:c.cash,cover:{},dividend:0};
 return c.register;
}
function setup(h,order){
 if(order.type==='agency')Object.assign(h.agency,{mode:'agency',reserve:0,premiums:0,claims:0,commission:0,written:0,paid:0});
 if(order.type==='brokerage')Object.assign(h.brokerage,{fee:'Standard',retirement:true,plans:0,shares:{},pensions:0,returns:0});
 if(order.type==='outreach'&&order.mode)h.agency.mode=order.mode;
 if(order.type==='rebalance'){
   if(order.fee)h.brokerage.fee=order.fee;
   if(order.retirement!==undefined)h.brokerage.retirement=order.retirement;
 }
}
function advise(b,orders){
 const a=agency(b),m=broker(b);
 const mandates={Digital:'Growth',Commercial:'Balanced',Community:'Income',Premium:'Growth'};
 if(m&&!m.managed){
   orders.push({type:'rebalance',kind:mandates[b.style]||'Balanced',buffer:20,custody:'independent',
     fee:b.style==='Premium'?'Premium':b.style==='Digital'?'Value':'Standard',retirement:true});
   m.managed=true;
 }
 if(a&&!a.managed){
   if(b.style==='Commercial'||b.style==='Premium')orders.push({type:'outreach',mode:'underwrite',kind:b.style==='Commercial'?'Construction':'Benefits'});
   a.managed=true;
 }
}
function clientShares(g,m){
 return sum(g.companies,c=>(m.shares[c.id]||0)*c.register.rate);
}
function mask(c,own){
 for(const q of Object.values(c.register.cover)){
   if(q.bank===own)continue;
   for(const k of Object.keys(q))if(!['bank','due'].includes(k))delete q[k];
 }
}
function payClaim(g,c,value){
 // Closed companies have already relinquished their operating accounts.
 if(c.status==='Closed'){g.groupMarket.estate=(g.groupMarket.estate||0)+value;return}
 const owner=g.banks.find(b=>b.id===c.deposit);
 c.cash+=value;
 if(owner){owner.cash+=value;owner.deposits+=value}
}
function loss(g,c,k,q,p){
 if(c.status==='Closed'||p?.failed===g.month)return q.remaining;
 if(k==='Construction')return p?.delayed===g.month?min(q.remaining,round(q.limit*.55)):0;
 if(k==='Property'&&c.shock)return min(q.remaining,round(q.limit*.60));
 if(k==='Liability'&&c.risk>=56)return min(q.remaining,round(q.limit*.45));
 if(k==='Benefits'&&g.phase==='Downturn'&&c.employees<q.jobs)return min(q.remaining,round(q.limit*.35));
 return 0;
}
function insure(g,banks,ctx,debit){
 const carriers=new Map(banks.map(b=>[b.id,agency(b)]));
 for(const a of carriers.values())if(a)Object.assign(a,{count:0,reserve:0,next:0,premiums:0,claims:0,commission:0,earned:0,blocked:0});
 const work=projects(g),builders=new Set();
 // An exhausted construction limit cannot be reset by rebidding for the
 // same delayed project. Retain only IDs of building sites still at risk.
 const exhausted=new Set((g.groupMarket.exhausted||[]).filter(id=>work.some(p=>p.id===id&&p.status==='building')));
 function premium(c,q,a){
   if(c.cash-c.employees*4300<q.price||!debit(g,c,q.price))return false;
   if(q.own){
     a.premiums+=q.price;a.written+=q.price;a.reserve+=q.remaining;
     a.cash+=q.price;
   }else{
     a.commission+=q.fee;a.cash+=q.fee;g.groupMarket.paid+=q.price-q.fee;
   }
   if(q.project)builders.add(a);
   a.count++;
   if(q.due===g.month+1)a.next++;
   return true;
 }
 // Service and pay existing contracts before quoting any new business. A
 // changed sales strategy or an expired licence cannot release claim reserves.
 for(const c of g.companies){
   const cover=c.register.cover;
   for(const [k,q] of Object.entries(cover)){
     const a=carriers.get(q.bank),p=q.project&&work.find(x=>x.id===q.project);
     if(!a||q.due<=g.month){delete cover[k];continue}
     const claim=loss(g,c,k,q,p);
     if(claim){
       const paid=q.own?claim:min(claim,g.groupMarket.paid);
       if(q.own){a.cash-=paid;a.claims+=paid;a.paid+=paid}
       else g.groupMarket.paid-=paid;
       payClaim(g,c,paid);q.remaining-=paid;
       if(!q.remaining&&p?.status==='building')exhausted.add(p.id);
       if(paid)ctx.log(c.name+' · '+k+' claim of '+amount(paid)+(q.own?' paid from your reserves.':' paid by the carrier.'),q.bank,'board');
     }
     if(c.status==='Closed'||!q.remaining||(k==='Construction'&&p?.status!=='building')||!premium(c,q,a))delete cover[k];
   }
 }
 g.groupMarket.exhausted=[...exhausted];
 const quotes=[];
 for(const c of g.companies)if(openForBusiness(g,c)){
   for(const k of lines){
     if(c.register.cover[k])continue;
     const p=k==='Construction'?work.find(x=>x.company===c.id&&x.status==='building'):null;
     if(k==='Construction'&&(!p||exhausted.has(p.id)))continue;
     const fee=root.Industry.commission(c,k),price=3*fee,limit=20*fee;
     if(!fee||c.cash-c.employees*4300<price)continue;
     for(const b of banks){
       const a=agency(b);
       if(!a||a.until<=g.month||a.count>=9||a.cash-a.reserve<1800)continue;
       const score=(a.focus===k?24:0)+(root.Works.hasFrontOffice(b,c.district)?8:0)+
         Number(c.deposit===b.id)*5+Number(k==='Benefits'&&c.payroll===b.id)*5+b.rep/6-a.count;
       quotes.push({b,a,c,k,p,fee,price,limit,score});
     }
   }
 }
 quotes.sort((x,y)=>y.score-x.score||x.b.id.localeCompare(y.b.id));
 for(const {b,a,c,k,p,fee,price,limit} of quotes){
   if(a.count>=9||c.register.cover[k])continue;
   const own=a.mode==='underwrite';
   // Construction opens between the usual six-month renewal waves. Leave
   // space for a building contract when it is the selected line.
   const hold=a.focus==='Construction'&&!p&&!builders.has(a);
   if(hold&&(a.count>=8||own&&a.cash-a.reserve<limit+15800))continue;
   if(own&&a.cash-a.reserve<limit+1800){a.blocked++;continue}
   const q={bank:b.id,due:g.month+6,own,price,fee,limit,remaining:limit,jobs:c.employees};
   if(p)q.project=p.id;
   if(premium(c,q,a))c.register.cover[k]=q;
 }
 for(const a of carriers.values())if(a)a.earned=a.premiums+a.commission-a.claims;
}
function begin(g,banks){
 // Mark existing holdings before this month's employer dividends and repricing.
 for(const b of banks){
   const m=broker(b);
   if(!m)continue;
   m.opening=root.Industry.groupStats(g,b).client;
   m.plans=m.contributions=m.dividends=m.plansWon=0;
 }
}
function retirement(g,banks,ctx,debit){
 for(const c of g.companies){
   const r=c.register,old=r.retirement;
   if(!openForBusiness(g,c)){delete r.retirement;continue}
   const value=c.employees*24;
   if(!value||c.cash-c.employees*4300<value)continue;
   let b=old&&banks.find(b=>b.id===old.bank&&broker(b));
   if(!b||old.due<=g.month){
     const score=b=>b.rep/5+(b.id===c.payroll?10:0)+(root.Works.hasFrontOffice(b,c.district)?6:0)
       +(b.id===old?.bank?4:0)+(broker(b).custody==='internal'?4:0)-(fees[broker(b).fee]-95)/5-broker(b).plans;
     b=banks.filter(x=>{
       const m=broker(x);
       return m&&m.retirement&&m.cash>=900&&!x.distress;
     }).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id))[0];
     if(!b){delete r.retirement;continue}
     r.retirement={bank:b.id,due:g.month+6};
     if(old?.bank!==b.id)broker(b).plansWon++;
   }
   const m=broker(b);
   m.plans++;
   if(debit(g,c,value)){m.cashHeld+=value;m.contributions+=value}
 }
 for(const b of banks){
   const m=broker(b);
   if(m?.plansWon)ctx.log('Investment firm won '+m.plansWon+' new employer retirement plan'+(m.plansWon===1?'.':'s.'),b.id,'board');
 }
}
// The custodian trades nonvoting units from the outside float at the settled
// quote. These units never join the parent's stake or sign a tender.
function trade(g,m,target){
 const eligible=g.companies.filter(c=>openForBusiness(g,c)&&c.register.rate>0&&!c.register.offer&&c.risk<60);
 const wanted=new Set(eligible.map(c=>c.id));
 const slice=floor(target/max(1,eligible.length));
 for(const c of g.companies){
   const r=c.register,held=m.shares[c.id]||0;
   if(!held||r.offer)continue;
   const sell=r.rate?min(floor(r.fund/r.rate),max(0,held-(wanted.has(c.id)?floor(slice/r.rate):0))):held;
   if(sell){
     r.managed-=sell;m.shares[c.id]-=sell;
     const value=sell*r.rate;r.fund-=value;m.cashHeld+=value;
     if(!m.shares[c.id])delete m.shares[c.id];
   }
 }
 for(const c of eligible){
   const r=c.register,held=m.shares[c.id]||0;
   const free=1000-sum(Object.values(r.holders),x=>x)-(r.managed||0);
   const buy=min(free,200-(r.managed||0),floor(slice/r.rate)-held,floor(m.cashHeld/r.rate));
   if(buy>0){
     m.shares[c.id]=held+buy;r.managed=(r.managed||0)+buy;
     const value=buy*r.rate;m.cashHeld-=value;r.fund+=value;
   }
 }
}
function invest(g,b,m){
 const market=g.groupMarket;
 const d=g.districts.find(d=>d.id===b.policy.focus)||g.districts[0];
 let income=round(m.fund*({Income:3,Balanced:4,Growth:6}[m.kind])/1200);
 for(const n of m.notes)if(n.due<=g.month){
   m.cashHeld+=n.amount;
   if(!n.project){income+=round(n.amount*.025);continue}
   const p=projects(g).find(p=>p.id===n.project),sponsor=g.companies.find(c=>c.id===(p?.operator||p?.company));
   // The city trustee repays principal. Only the performance coupon is at risk.
   market.escrow-=n.amount;
   if(p?.status==='open'&&sponsor&&sponsor.status!=='Closed')
     income+=round(n.amount*(sponsor.risk>=50||g.phase==='Downturn'?.01:.035));
 }
 m.notes=m.notes.filter(n=>n.due>g.month);
 const coupon=min(market.interest,income);
 market.interest-=coupon;m.cashHeld+=coupon;m.distributions=coupon+m.dividends;
 const assets=()=>root.Industry.groupStats(g,b).client;
 const individual=max(0,assets()-m.contributions-m.pensions);
 const flow=m.sweep?-min(m.cashHeld,individual):m.cash>=900&&!b.distress?
   max(0,min(floor(root.Products.liquid(d,b)*.025),floor(b.cash-root.Industry.reserve(b)),b.digital*850,2400000-individual)):0;
 if(flow){
   d.deposits[b.id]=(d.deposits[b.id]||0)-flow;b.deposits-=flow;b.cash-=flow;m.cashHeld+=flow;
   root.Products.syncBalances?.(d,b);
 }
 m.net=flow+m.contributions;
 m.earned=min(m.cashHeld,round(assets()*fees[m.fee]/120000));
 m.cash+=m.earned;m.cashHeld-=m.earned;
 const strategy=mix[m.kind],value=assets();
 const investable=value-round(value*max(m.buffer,strategy.cash)/100);
 if(!m.sweep){
   // Liquidate the open fund at par, then rebuild after securities have cleared.
   m.cashHeld+=m.fund;m.fund=0;
   const locked=sum(m.notes,n=>n.amount);
   const stockTarget=min(round(investable*strategy.shares),max(0,investable-locked));
   trade(g,m,stockTarget);
   const room=max(0,investable-locked-clientShares(g,m));
   let notes=min(m.cashHeld,room,max(0,round(investable*strategy.notes)-locked));
   // Each opening has one limited issue. A six-month escrow backs principal,
   // with no effect on project loan exposure or on the sponsor's working cash.
   for(const p of projects(g)){
     if(!notes||p.status!=='open'||g.month-p.completion>=6)continue;
     const take=min(notes,max(0,floor(p.amount/4)-(p.bondsIssued||0)));
     if(!take)continue;
     p.bondsIssued=(p.bondsIssued||0)+take;
     market.escrow=(market.escrow||0)+take;
     m.notes.push({project:p.id,name:p.name,due:g.month+6,amount:take});
     m.cashHeld-=take;notes-=take;
   }
   if(notes){m.notes.push({due:g.month+6,amount:notes});m.cashHeld-=notes}
   m.fund=min(m.cashHeld,max(0,investable-sum(m.notes,n=>n.amount)-clientShares(g,m)));
   m.cashHeld-=m.fund;
 }
 m.returns=assets()-m.opening-m.net;
 m.pensions=min(assets(),max(0,m.pensions+m.contributions+round(m.returns*m.pensions/max(1,m.opening))));
 delete m.sweep;
}
function release(g,b){
 const m=broker(b);
 if(!m)return;
 for(const c of g.companies){
   const r=c.register,n=m.shares[c.id]||0;
   if(n)r.managed-=n;
   if(r.retirement?.bank===b.id)delete r.retirement;
 }
 // Securities and matching principal reserves move to independent custody.
 for(const n of m.notes)if(n.project)g.groupMarket.escrow-=n.amount;
}
function merge(dest,src,k){
 if(k==='agency'){
   for(const key of ['reserve','premiums','claims','commission','earned','count','next','written','paid','blocked'])dest[key]+=src[key];
   dest.until=max(dest.until,src.until);
 }else{
   for(const [id,n] of Object.entries(src.shares))dest.shares[id]=(dest.shares[id]||0)+n;
   for(const key of ['pensions','plans','plansWon','contributions','returns','net','distributions','earned','opening','dividends'])dest[key]+=src[key];
 }
 dest.expense+=src.expense;
}
root.Groups44={validFields,register,lines,fees,setup,advise,clientShares,mask,insure,begin,retirement,invest,release,merge};
})(globalThis);
