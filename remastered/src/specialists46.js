/* 4.6 specialist teams. Household advice is a bank product. Carrier cash,
   brokerage operating cash and assets in client custody stay separate. */
(function(root){
'use strict';
const {min,max,ceil,floor,round}=Math;
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const enabled=g=>Commerce46.enabled(g);
const amount=(x,top)=>Number.isInteger(x)&&x>=0&&x<=top;
const valid=(x,obj)=>typeof x==='string'&&Object.hasOwn(obj,x);
const fields=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>Object.hasOwn(keys,k));
const advisory={team:0,focus:'households',price:'standard'};
const specialties={households:'Households',owners:'Business owners',private:'Private banking'};
const pricing={value:'Value',standard:'Standard',premium:'Premium'};
const focuses={balanced:'Balanced',workplace:'Workplace',private:'Private clients',trusts:'Trusts'};
const treaties={
  full:{label:'Keep all',cede:0,cost:0},
  half:{label:'Share 50%',cede:50,cost:55},
  shield:{label:'Share 75%',cede:75,cost:80}
};
const lines=['Property','Liability','Benefits','Construction'];
// Personal insurance is sold in small district groups. One group consumes a
// servicing slot and (if retained) an adjuster slot. Debits and payouts flow
// through actual demand deposits, never through the parent's checking account.
const salesLines=[...lines,'Personal'];
const markets={personal:'Personal',workplace:'Workplace',private:'Private clients',trusts:'Trusts'};
const allMarkets=Object.keys(markets);
const launch=(h,k)=>{
 if(k==='agency'){
   const a=h.agency;
   a.policy={...a.policy,lines:[...salesLines],sell:[...salesLines]};
   a.personal=[];a.serial=0;a.focus='All';
 }else if(k==='brokerage'){
   h.brokerage.strategy={...h.brokerage.strategy,markets:[...allMarkets]};
 }
};
const selected=(values,options)=>Array.isArray(values)&&new Set(values).size===values.length&&values.every(k=>options.includes(k));
function householdCover(g,b,ctx,phase){
 const a=b.private?.group?.agency;
 if(!a||!g.opts.nation)return;
 const cfg=insurance(a),sell=cfg.policy.sell||salesLines;
 const rows=a.personal??=[];
 const move=(d,value)=>{
   d.deposits[b.id]+=value;
   b.deposits+=value;b.cash+=value;Products.syncBalances(d,b);
 };
 function collect(q,d){
   if(!d||q.size> (d.households[b.id]||0)||Products.liquid(d,b)<q.price||b.cash<q.price)return false;
   move(d,-q.price);
   if(q.own){
     a.cash+=q.price;a.reserve+=retained(q);a.premiums+=q.price;a.written+=q.price;
   }else{
     a.cash+=q.fee;a.commission+=q.fee;
     g.groupMarket.paid+=q.price-q.fee;
   }
   premium(g,a,'Personal',q);a.count++;
   a.breakdown.Personal.households+=q.size;
   if(q.due===g.month+1)a.next++;
   return true;
 }
 if(phase==='existing'){
   a.breakdown.Personal={policies:0,households:0,own:0,reserve:0,commission:0,premiums:0,ceded:0,claims:0};
   a.personal=rows.filter(q=>{
     if(q.due<=g.month)return false;
     const d=g.districts.find(d=>d.id===q.district);
     if(!d)return false;
     const risk=(g.phase==='Downturn'?.18:.10)+min(.12,d.stress*.008);
     if(Nation.seed(g,q.key,44000+g.month)<risk){
       const gross=min(q.remaining,round(q.limit*.55),q.own?q.remaining:g.groupMarket.paid);
       if(q.own){
         const payment=claim(g,a,'Personal',q,gross);
         a.cash-=payment;a.claims+=payment;a.paid+=payment;
       }else g.groupMarket.paid-=gross;
       if(gross){
         q.remaining-=gross;move(d,gross);
         ctx.log(d.name+' · '+q.product+' group received $'+gross.toLocaleString('en-US')+' from '+(q.own?'your insurance division.':'the outside carrier.'),b.id,'board');
       }
     }
     return q.remaining>0&&collect(q,d);
   });
   return;
 }
 if(!sell.includes('Personal')||a.until<=g.month||a.cash-a.reserve<cfg.payroll)return;
 const target=sell.length===1||phase==='fill'?cfg.capacity:ceil(cfg.capacity*(a.focus==='Personal'?.55:1/sell.length));
 const taken={};
 for(const row of rows)taken[row.district]=(taken[row.district]||0)+row.size;
 let attempt=0;
 while(a.count<cfg.capacity&&rows.length<target&&attempt<g.districts.length){
   const d=g.districts[((a.serial||0)+attempt)%g.districts.length];
   const base=d.households[b.id]||0;
   const size=min(24,floor(base*.25)-(taken[d.id]||0));
   if(size<8||Products.liquid(d,b)<size*33){attempt++;continue}
   const index=(a.serial||0)%3,product=['Home','Auto','Life'][index];
   const fee=size*[9,8,6][index],limit=fee*23;
   const decision=assess(a,'Personal',limit);
   noteBlock(a,decision);
   if(decision.skip)break;
   const q={district:d.id,key:Number(b.id.slice(1))*1000000+(a.serial||0),product,size,due:g.month+6,own:decision.own,
     price:3*fee,fee,limit,remaining:limit,cede:decision.cede,cessionCost:decision.cost};
   if(!collect(q,d)){attempt++;continue}
   if(decision.reason)a.fallbacks++;
   rows.push(q);a.serial=(a.serial||0)+1;taken[d.id]=(taken[d.id]||0)+size;
 }
}
function distribute(m,flow){
 const x=invest(m);
 if(!x.markets)return;
 const weights=[x.markets.includes('personal')?6:0,x.markets.includes('private')?3:0,x.markets.includes('trusts')?2:0];
 const [personal,priv,trusts]=Econ.divide(flow,weights);
 m.privateAssets+=priv;m.trusts+=trusts;
 m.allocations={personal,private:priv,trusts};
}

const underwriting={lines,floor:0,limit:50000,overflow:true,treaty:'full',producers:0,adjusters:0};
const mandate={focus:'balanced',team:0,rollover:true};
function init(g,b){if(enabled(g))b.private.advisory??={...advisory}}
const desk=(b,p={})=>({...advisory,...b.private?.advisory,...p.advisory});
function protect(a,v){
 const x={...underwriting,...a?.policy,...v};
 if(Array.isArray(x.lines))x.lines=[...x.lines];
 if(Array.isArray(x.sell))x.sell=[...x.sell];
 return x;
}
function invest(m,v){
 const x={...mandate,...m?.strategy,...v};
 if(Array.isArray(x.markets))x.markets=[...x.markets];
 return x;
}
function prepare(g,b,p){if(enabled(g))b.private.advisory=desk(b,p)}
function validate(g,b,p){
 if(p.advisory===undefined)return '';
 const o=p.advisory,x=desk(b,p);
 return enabled(g)&&fields(o,advisory)&&amount(x.team,5)&&(valid(x.focus,specialties)||g.opts.nation&&x.focus==='all')&&valid(x.price,pricing)?'':
    'Choose a bank advice market, fee tier and up to five additional advisers in a 4.6 or later campaign.';
}
function validateOrder(g,o){
 if(o.type==='outreach'&&o.policy!==undefined){
   const v=protect(null,o.policy);
   if(!enabled(g)||!fields(o.policy,g.opts.nation?{...underwriting,sell:null}:underwriting)||
      !selected(v.lines,g.opts.nation?salesLines:lines)||
      (v.sell!==undefined&&!selected(v.sell,salesLines))||
      new Set(v.lines).size!==v.lines.length||typeof v.overflow!=='boolean'||!amount(v.floor,1000000)||!amount(v.limit,100000)||
      !valid(v.treaty,treaties)||!amount(v.producers,5)||!amount(v.adjusters,5))
     return 'Choose policy lines, reserve and retention limits, a treaty and up to five of each specialist.';
 }
 if(o.type==='rebalance'&&o.strategy!==undefined){
   const v=invest(null,o.strategy);
   if(!enabled(g)||!fields(o.strategy,g.opts.nation?{...mandate,markets:null}:mandate)||
      (v.markets!==undefined&&(!selected(v.markets,allMarkets)||o.retirement!==undefined&&o.retirement!==v.markets.includes('workplace')))||
      !amount(v.team,5)||!valid(v.focus,focuses)||typeof v.rollover!=='boolean')
     return 'Choose the client market, rollover policy and up to five investment advisers.';
 }
 return '';
}
function setup(h,o,g){
 if(o.type==='agency')Object.assign(h.agency,{capital:30000,policy:protect(),ownCount:0});
 if(o.type==='brokerage')Object.assign(h.brokerage,{capital:50000,strategy:invest(),employers:{},rollovers:0,departing:0,trusts:0,privateAssets:0});
 if(o.type==='outreach'&&o.policy)h.agency.policy=protect(h.agency,o.policy);
 if(o.type==='rebalance'&&o.strategy)h.brokerage.strategy=invest(h.brokerage,o.strategy);
 if(g?.opts.nation){
   launch(h,o.type);
   if(o.type==='rebalance'){
     const m=h.brokerage,v=m.strategy;
     if(o.strategy?.markets)m.retirement=v.markets.includes('workplace');
     else if(o.retirement!==undefined)v.markets=allMarkets.filter(k=>k==='workplace'?o.retirement:v.markets.includes(k));
   }
 }
}
function merge(dest,src,k){
 // Base 4.4 balances move in Groups44.merge. A receivership can happen
 // after the statements have closed, so combine their detail as well.
 function add(to,from,keys){
   for(const key of keys)to[key]=(to[key]||0)+(from[key]||0);
 }
 add(dest,src,['capital','dividend','unfunded']);
 if(k==='agency'){
   if(src.personal){
     dest.personal=[...(dest.personal||[]),...src.personal];
     dest.serial=max(dest.serial||0,src.serial||0);
   }
   add(dest,src,['ownCount','ceded','recovered','grossClaims','fallbacks']);
   dest.reasons??={};
   add(dest.reasons,src.reasons||{},Object.keys(src.reasons||{}));
   for(const [line,v] of Object.entries(src.breakdown||{})){
     const rows=dest.breakdown??={};
     add(rows[line]??={},v,Object.keys(v));
   }
 }else{
   add(dest,src,['trusts','privateAssets','rollovers','departing','retainedFlow','exits',
      'transferred','depositFlow','admin','workers','assetFee','planWait']);
   dest.employers={...src.employers,...dest.employers};
 }
}
// Advice is a fee on externally held portfolios. No advisory balance is
// available to the bank or the investment company's custodian.
function advice(b,p={},program=Products.options(b,p).wealth){
 const q=desk(b,p),open=program!=='off';
 const base=program==='managed'?.0012:program==='advice'?.00068:0;
 const rate=base*({value:.80,standard:1,premium:1.20})[q.price]*(q.focus==='private'?1.22:q.focus==='owners'?1.1:1);
 const support=open?({advice:900,managed:2300})[program]+1250*q.team+({private:500,owners:250,households:0,all:550})[q.focus]:0;
 const needed=rate?ceil(support/rate):0;
 return {...q,rate,support,needed,extra:q.team*2250000,reach:(1+.14*q.team)*({value:1.17,standard:1,premium:.80})[q.price]};
}
// A sensitivity check, isolated from general bank forecasts. Compare
// one change at a time on the current customer base and opening balances.
function compareAdvice(g,b,p={},program=Products.options(b,p).wealth){
 if(!enabled(g)||program==='off')return [];
 const s={...Products.options(b,p),wealth:program};
 const q=desk(b,p);
 const path=edit=>{
   const plan={...p,advisory:{...q,...edit}},x=advice(b,plan,program);
   const f=Products.clientFlow(g,b,s,plan);
   let assets=f.assets,now=f.wealthFees-x.support,total=now;
   for(let month=2;month<=3;month++){
     assets=floor(assets*.83+f.target*.17);
     total+=round(min(assets,f.capacity)*x.rate)-x.support;
   }
   return {now,total};
 };
 const current=path({}),rows=[];
 function delta(edit){
   const result=path(edit);
   rows.push({...edit,now:result.now-current.now,total:result.total-current.total});
 }
 if(q.team<5)delta({team:q.team+1});
 delta({price:q.price==='standard'?'premium':'standard'});
 return rows;
}
function potential(g,b,d,x){
 if(x.focus==='all'){
   const owners=potential(g,b,d,{...x,focus:'owners'}),wealthy=potential(g,b,d,{...x,focus:'private'});
   return .50*x.reach+.38*owners+.37*wealthy;
 }
 if(x.focus==='owners'){
   const businesses=g.companies.filter(c=>c.district===d.id&&c.status!=='Closed'&&(c.payroll===b.id||c.deposit===b.id)).length;
   return x.reach*(.72+min(.80,businesses*.17+(d.small?.accounts?.[b.id]||0)*.02));
 }
 if(x.focus==='private')return x.reach*min(1.5,.55+Products.profile(d)[2]/32);
 return x.reach;
}
function insurance(a,v){
 const x=protect(a,v);
 return {capacity:9+6*x.producers,retained:5+5*x.adjusters,
   payroll:1800+1400*x.producers+850*x.adjusters,policy:x,treaty:treaties[x.treaty]};
}
const retained=(q,amount=q.remaining)=>q.own?ceil(amount*(100-(q.cede||0))/100):0;
function reset(a){
 Object.assign(a,{ownCount:0,ceded:0,recovered:0,grossClaims:0,fallbacks:0,reasons:{},breakdown:{}});
 for(const k of lines)a.breakdown[k]={policies:0,own:0,reserve:0,commission:0,premiums:0,ceded:0,claims:0};
}
// Offered limits are gross. Net exposure on a new policy must fit the
// configured line, adjuster count, cash cushion and single-risk ceiling.
// In-force policies always keep their original reinsurance.
function assess(a,k,limit,constructionHold=false){
 const {retained:places,payroll,policy:x,treaty}=insurance(a);
 const own=a.mode==='underwrite'&&x.lines.includes(k);
 const required=ceil(limit*(100-treaty.cede)/100);
 const free=a.cash-a.reserve;
 const reason=!own?'':a.ownCount>=places?'Adjuster capacity':required>x.limit?'Per-policy limit':
   free<required+payroll+x.floor+(constructionHold?14000:0)?'Reserve floor':'';
 return {own:own&&!reason,skip:!!reason&&!x.overflow,reason,required,cede:treaty.cede,cost:treaty.cost};
}
function noteBlock(a,decision){
 if(!decision.reason)return;
 a.blocked++;a.reasons[decision.reason]=(a.reasons[decision.reason]||0)+1;
}
function premium(g,a,k,q){
 const row=a.breakdown[k];row.policies++;
 if(!q.own){row.commission+=q.fee;return}
 const premium=round(q.price*(q.cessionCost||0)/100);
 row.own++;row.reserve+=retained(q);row.premiums+=q.price;row.ceded+=premium;
 a.ownCount++;a.ceded+=premium;a.cash-=premium;
 const re=g.groupMarket.reinsurance??={premiums:0,claims:0};
 re.premiums+=premium;
}
// Gross benefit is paid exactly once to the employer. External reinsurance
// supplies its portion directly. Only the net loss consumes our reserve.
function claim(g,a,k,q,paid){
 const net=retained(q)-retained(q,q.remaining-paid),recovered=paid-net;
 a.grossClaims+=paid;a.recovered+=recovered;a.breakdown[k].claims+=net;
 const re=g.groupMarket.reinsurance??={premiums:0,claims:0};
 re.claims+=recovered;
 return net;
}
function capacity(m,v){
 const x=invest(m,v),teams=x.team;
 return {assets:2400000+2250000*teams,plans:3+teams*3+(x.focus==='workplace'?2:0),cost:1150*teams+({balanced:0,workplace:150,private:250,trusts:450})[x.focus]};
}
function expense(unit,k){
 return k==='agency'?insurance(unit).payroll:(unit.custody==='internal'?1300:900)+capacity(unit).cost;
}
function begin(m){
 m.employers??={};
 m.retainedFlow=m.exits=m.transferred=m.depositFlow=m.admin=m.workers=m.assetFee=0;
 m.planWait=0;
 if(m.strategy?.markets)m.allocations={personal:0,private:0,trusts:0};
}
// Employers pay for recordkeeping separately from worker contributions.
// The quoted rate stays fixed through the six-month mandate.
const adminRate={Value:2,Standard:3,Premium:4};
function adminFee(c,rate){return 60+rate*c.employees}
function plan(g,b,c,value,admin){
 const m=b.private.group.brokerage;
 const q=m.employers[c.id]??={balance:0,workers:c.employees,name:c.name};
 q.current=value;q.admin=admin;
 m.workers+=c.employees;m.admin+=admin;m.cash+=admin;
}
// Individual balances in these records are slices of client custody. On a
// job change the receiving client can stay or redeem to an outside custodian.
// Redemptions wait for liquid cash. They are never paid out of bank capital.
function rollover(g,b,m){
 const x=invest(m);
 for(const [id,row] of Object.entries(m.employers)){
   const c=g.companies.find(c=>c.id===id);
   const stayed=c?.status!=='Closed'&&c?.register?.retirement?.bank===b.id;
   const workers=stayed?c.employees:0;
   const change=!stayed?row.balance:round(row.balance*max(0,row.workers-workers)/max(1,row.workers));
   const keep=x.rollover?round(change*({Value:.90,Standard:.75,Premium:.55})[m.fee]):0;
   row.balance+= (row.current||0)-change;delete row.current;row.workers=workers;
   m.rollovers+=keep;m.retainedFlow+=keep;m.departing+=change-keep;m.exits+=change-keep;
   if(!stayed)delete m.employers[id];
 }
 m.pensions=sum(Object.values(m.employers),row=>row.balance);
 const release=min(m.cashHeld+m.fund,m.departing);
 const redeem=max(0,release-m.cashHeld);
 m.fund-=redeem;m.cashHeld+=redeem-release;
 m.departing-=release;m.transferred=release;g.groupMarket.redeemed+=release;
}
function quoteFirm(m,assets,v={}){
 const next={...m,...v,strategy:invest(m,v.strategy)},x=next.strategy;
 const cap=capacity(next),cost=expense(next,'brokerage');
 const working=max(0,assets-(m.departing||0));
 const bps=Groups44.fees[next.fee];
 const trusts=min(working,m.trusts||0),premium=min(working-trusts,m.privateAssets||0);
 // Every serviced dollar has one fee owner. Segment rates replace the
 // standard rate on their share, including the common portfolio mandate.
 const feeBase=bps*working+trusts*55+premium*25;
 const fee=round(feeBase*min(1,cap.assets/max(1,working))/120000);
 const needed=ceil(max(0,cost-(m.admin||0))*120000/(working?feeBase/working:bps));
 return {working,fee,admin:m.admin||0,cost,cap,needed,bps,focus:x.focus};
}
function inflow(g,b,m,d,assets){
 const x=invest(m),cap=capacity(m);
 if(m.sweep){
   const flexible=assets-m.pensions-m.trusts-m.rollovers-m.departing;
   const value=min(m.cashHeld,max(0,flexible));
   m.privateAssets=max(0,m.privateAssets-max(0,value-max(0,flexible-m.privateAssets)));
   return -value;
 }
 if(m.cash<expense(m,'brokerage')||b.distress||m.departing)return 0;
 const appetite={Value:1.3,Standard:1,Premium:.76}[m.fee];
 const marketRate=x.markets?sum(x.markets,k=>({personal:1,private:.82,trusts:.60,workplace:0})[k]):
    ({balanced:1,workplace:.65,private:1.95,trusts:1.55})[x.focus];
 const rate=marketRate*appetite*(1+x.team*.55);
 const sales=floor(min(Products.liquid(d,b)*.025,b.digital*850)*rate);
 const flow=max(0,min(sales,Products.liquid(d,b),floor(b.cash-Industry.reserve(b)),cap.assets-assets));
 if(x.markets)distribute(m,flow);
 else if(x.focus==='trusts')m.trusts+=flow;
 else if(x.focus==='private')m.privateAssets+=flow;
 return flow;
}
function cashFloor(m,assets){
 const base=({Income:40,Balanced:25,Growth:10})[m.kind];
 return max(m.buffer,base,m.trusts>0?35:0,m.departing>0?100:0);
}
function finish(m,assets){
 // Allocate net portfolio performance once, without rounding a monetary
 // balance up for each employer. Protect the queue for pending redemptions.
 const accounts=Object.values(m.employers).map(row=>[row,'balance']);
 accounts.push([m,'rollovers'],[m,'trusts'],[m,'privateAssets']);
 const before=max(1,assets-m.returns-m.departing),after=max(0,assets-m.departing);
 let total=0,allocated=0;
 for(const [obj,key] of accounts){
   total+=obj[key];
   const next=min(after,round(total*after/before));
   obj[key]=next-allocated;allocated=next;
 }
 m.pensions=sum(Object.values(m.employers),row=>row.balance);
}
root.Specialists46={salesLines,markets,allMarkets,householdCover,init,prepare,validate,validateOrder,setup,merge,advisory,desk,pricing,specialties,focuses,lines,treaties,
 underwriting,mandate,protect,invest,advice,compareAdvice,potential,insurance,retained,reset,assess,noteBlock,premium,claim,capacity,
 expense,begin,adminRate,adminFee,plan,rollover,quoteFirm,inflow,cashFloor,finish};
})(globalThis);
