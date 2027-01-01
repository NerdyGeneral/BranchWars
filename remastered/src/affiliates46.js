/* Card partnerships. An awarded brand is public. Bids and management limits
   stay on the submitting seat. Rights start after the award, never mid-bill. */
(function(root){
'use strict';
const {min,max,floor,round}=Math;
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const tiers={
 local:{name:'Local',guarantee:80,bonus:50,sponsor:60,traffic:5,share:8},
 shared:{name:'Shared',guarantee:180,bonus:100,sponsor:70,traffic:9,share:13},
 flagship:{name:'Flagship',guarantee:450,bonus:150,sponsor:80,traffic:13,share:20}
};
const modes={off:'No new deals',review:'I decide',auto:'Delegate'};
const defaults={mode:'review',limit:100,budget:700,tier:'local'};
const valid=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
const money=n=>'$'+n.toLocaleString('en-US');
const offer=(b,p={})=>({...defaults,...b.private.affiliate,...p.affiliates});
const open=(g,c)=>c.status!=='Closed'&&c.localOrigin!==g.month;
const available=(g,c)=>open(g,c)&&(!c.brand||c.brand.end<=g.month);
const major=c=>c.employees>=60||c.revenue>=500000;
const district=(g,c)=>g.districts.find(d=>d.id===c.district);
const customers=(g,b,city)=>sum(g.districts,d=>city==null||d.city===city?d.households[b.id]||0:0);
const live=(g,b)=>g.companies.filter(c=>open(g,c)&&c.brand?.bank===b.id&&c.brand.start<=g.month&&g.month<=c.brand.end);
const continuing=(g,b)=>g.companies.filter(c=>open(g,c)&&c.brand?.bank===b.id&&c.brand.end>g.month);
const minimum=list=>sum(list,c=>tiers[c.brand.tier].guarantee);
function init(b,ai){
 b.private.affiliate??={...defaults,...(ai?{mode:'auto',tier:b.style==='Premium'?'shared':'local',limit:200,budget:440}:{})};
}
function prepare(b,p){b.private.affiliate=offer(b,p)}
function validate(g,b,p={}){
 const a=p.affiliates,bids=p.brandBids;
 if(a===undefined&&bids===undefined)return '';
 if(!Commerce46.enabled(g))return 'Affiliate cards require a new 4.6 or later campaign.';
 const err='Check affiliate instructions, the monthly budget and the automatic signing limit.';
 if(a!==undefined){
   if(!dict(a))return err;
   for(const [k,v] of Object.entries(a)){
     if(k==='mode'?valid(modes,v):k==='tier'?valid(tiers,v):
         ['limit','budget'].includes(k)&&Number.isSafeInteger(v)&&v>=0&&v<=(k==='limit'?1000:20000))continue;
     return err;
   }
 }
 const policy=offer(b,p),current=continuing(g,b);
 let cost=minimum(current),count=current.length;
 if(bids!==undefined){
   if(!Array.isArray(bids)||bids.length>g.companies.length)return 'Choose a listed card partner.';
   const products=Products.options(b,p),seen=new Set();
   for(const v of bids){
     if(!dict(v)||typeof v.company!=='string'||seen.has(v.company))return 'Quote a brand only once.';
     const c=g.companies.find(q=>q.id===v.company);
     if(!c||!available(g,c))return 'This brand is not taking bids this month.';
     seen.add(c.id);
     if(v.pass===true&&Object.keys(v).length===2)continue;
     if(Object.keys(v).some(k=>!['company','product','tier'].includes(k))||!valid(tiers,v.tier)||
       !valid(Products.cardOffers,v.product)||products.cards==='off'||!products.cardOffers.includes(v.product))
       return 'Choose an active card for the affiliate offer or undo that bid.';
     if(!customers(g,b,district(g,c).city))return 'Win customers in that city before bidding for its brands.';
     cost+=tiers[v.tier].guarantee;count++;
   }
 }
 if(count>max(6,current.length))return 'At most six brand contracts can be active next month.';
 if(cost>policy.budget&&(cost>minimum(current)||a?.budget!==undefined&&a.budget<b.private.affiliate.budget))return 'Next month’s guarantees exceed the brand budget by '+money(cost-policy.budget)+'. Raise the budget or remove a bid.';
 return '';
}
// Agreements add spend to the selected card, without minting accounts or
// circumventing the card debt ceiling. A city's effect scales with its reach.
function lift(g,b,key){
 if(!Commerce46.enabled(g))return 0;
 const active=live(g,b).filter(c=>c.brand.product===key);
 if(!active.length)return 0;
 const total=max(1,customers(g,b));
 return min(.25,sum(active,c=>tiers[c.brand.tier].traffic*customers(g,b,district(g,c).city)/total)/100);
}
function proposals(g,b,p={}){
 const mandate=offer(b,p),s=Products.options(b,p),base=continuing(g,b);
 const drafts=p.brandBids||[],reserved=minimum(base)+sum(drafts,x=>x.pass?0:tiers[x.tier].guarantee);
 let free=mandate.budget-reserved,places=6-base.length-drafts.filter(x=>!x.pass).length;
 // Reserve the player's explicit offers before considering routine
 // agreements. A subsequent bid can use only the remaining traffic lift.
 const booked=drafts.filter(x=>!x.pass);
 let statement;
 const candidates=g.companies.filter(c=>available(g,c)).sort((a,z)=>
    Number(z.brand?.bank===b.id)-Number(a.brand?.bank===b.id)||z.revenue-a.revenue||a.id.localeCompare(z.id));
 const entries=[];
 for(const c of candidates){
   const city=district(g,c).city,local=customers(g,b,city);
   const own=drafts.find(x=>x.company===c.id),q=tiers[mandate.tier];
   let reason=own?own.pass?'Passed':'In plan':s.cards==='off'?'Issuance paused':!local?'No local customers':
      p.hold?'Managers paused':mandate.mode==='off'?'Paused':major(c)?'Major brand':
      mandate.mode!=='auto'?'Your decision':q.guarantee>mandate.limit?'Over signing limit':
      q.guarantee>free?'Budget full':places<=0?'Six deals booked':b.distress?'Review risk':'Manager bid';
   let product=null,effect=null;
   if(reason==='Manager bid'){
     statement??=Products.effects(g,b,p).cardStatement;
     for(const key of s.cardOffers){
       const v=quote(g,b,c,key,mandate.tier,statement,booked);
       if(effect===null||v.effect>effect){product=key;effect=v.effect}
     }
     if(!(effect>0))reason='No expected gain';
   }
   const auto=reason==='Manager bid';
   const bid=own&&!own.pass?own:auto?{company:c.id,product,tier:mandate.tier}:null;
   if(auto){places--;free-=q.guarantee;booked.push(bid)}
   entries.push({company:c.id,city,bid,major:major(c),auto,reason,local,effect});
 }
 return {entries,reserved,free,budget:mandate.budget,planned:mandate.budget-free,places};
}
function award(g,banks,decisions,ctx){
 const bids=new Map();
 for(const b of banks){
   // Honor the offers the manager showed at submission. A broken
   // business or a later award cannot retroactively change that budget.
   const report=b.private.brandReport={month:g.month,won:0,lost:0,auto:0,rows:[]};
   const offers=decisions[b.id];
   for(const v of offers.entries){
     if(!v.bid)continue;
     if(v.auto)report.auto++;
     if(!bids.has(v.company))bids.set(v.company,[]);
     const c=g.companies.find(x=>x.id===v.company),q=tiers[v.bid.tier];
     const score=b.rep/4+min(12,v.local/150)+Number(c.merchant===b.id)*6+Number(c.payroll===b.id)*3+
       Number(c.brand?.bank===b.id)*4+q.guarantee/30+q.traffic/2;
     bids.get(c.id).push({bank:b.id,score,product:v.bid.product,tier:v.bid.tier,report,auto:v.auto});
   }
 }
 for(const c of g.companies){
   if(!open(g,c)){delete c.brand;continue}
   if(!available(g,c))continue;
   delete c.brand;
   const list=bids.get(c.id);
   if(!list?.length)continue;
   list.sort((a,b)=>b.score-a.score||a.bank.localeCompare(b.bank));
   const best=list[0];
   c.brand={bank:best.bank,product:best.product,tier:best.tier,start:g.month+1,end:g.month+6};
   for(const x of list){
     x.report[x===best?'won':'lost']++;
     x.report.rows.push({id:c.id,name:c.name,tier:x.tier,product:x.product,won:x===best,auto:x.auto});
   }
   ctx.log(c.name+' chose '+g.banks.find(b=>b.id===best.bank).name+' for a six-month '+(g.opts.scale?'card':Products.cardOffers[best.product].name)+' partnership from M'+(g.month+1)+'.',null,'deal');
 }
}
// Integer allocation at cumulative boundaries. A processor and an issuer can
// be different banks. Every dollar enters at most one local clearing pair.
function split(total,items,weight,fn){
 const n=sum(items,weight);if(n<=0||total<=0)return;
 let used=0,old=0;
 for(const x of items){
   used+=weight(x);const end=floor(total*used/n);
   if(end>old)fn(x,end-old);
   old=end;
 }
}
// This comparison isolates the traffic uplift on the current card base.
// It is explanatory only. The statement already earned these purchase fees.
// A 4.8 card book reaches past the home cities, so count only home spending.
const nearby=(b,r)=>b.private?.scale?1-(r?.awayShare||0):1;
function movement(row,uplift){
 const extra=round((row?.cleared||0)*uplift);
 const fees=round(extra*(row?.fee||0)),rewards=round(extra*(row?.reward||0));
 return {extra,fees,rewards,increment:fees-rewards};
}
function quote(g,b,c,product,tier,r,booked=[]){
 const q=tiers[tier],city=district(g,c).city,share=customers(g,b,city)/max(1,customers(g,b));
 const current=lift(g,b,product);
 const next=sum(continuing(g,b).filter(x=>x.brand.product===product),
    x=>tiers[x.brand.tier].traffic*customers(g,b,district(g,x).city)/max(1,customers(g,b))/100)+
    sum(booked.filter(x=>x.product===product&&x.company!==c.id),x=>{
      const other=g.companies.find(v=>v.id===x.company);
      return tiers[x.tier].traffic*customers(g,b,district(g,other).city)/max(1,customers(g,b))/100;
    });
 const extra=max(0,min(.25-next,q.traffic*share/100));
 const row=r?.lineup?.[product],gross=round((row?.cleared||0)*(1+min(.25,next+extra))/(1+current));
 const movementEstimate=movement(row,extra/(1+current)*nearby(b,r));
 const spend=!c.merchant||c.misses.merchant?0:min(round(.62*c.revenue),floor(gross*(1-(r?.awayShare||0))*share*q.share/100));
 const bonus=round(spend*q.bonus/10000),sponsor=min(round(bonus*q.sponsor/100),max(0,c.cash-c.employees*4300));
 return {...movementEstimate,spend,bonus,sponsor,guarantee:q.guarantee,effect:movementEstimate.increment+sponsor-bonus-q.guarantee};
}
function benefit(g,b,r,sales,settle,invoices){
 const total={bonus:0,sponsor:0,guarantee:0,net:0,spend:0,rows:[],estimated:!settle,extra:0,fees:0,rewards:0,effect:0};
 const rights=live(g,b),weight=c=>tiers[c.brand.tier].traffic*customers(g,b,district(g,c).city);
 for(const c of rights){
   const d=c.brand,q=tiers[d.tier],spend=sales[c.id]||0;
   const bonus=round(spend*q.bonus/10000),guarantee=q.guarantee;
   // A sponsor may also owe its processor. That invoice was quoted before
   // clearing, so preserve those funds and the company payroll first.
   const sponsor=min(round(bonus*q.sponsor/100),max(0,c.cash-c.employees*4300-(invoices?.get(c.id)||0)));
   const net=sponsor-bonus-guarantee;
   if(settle)c.cash+=guarantee-sponsor;
   const traffic=lift(g,b,d.product),share=weight(c)/max(1,sum(rights.filter(x=>x.brand.product===d.product),weight));
   const m=movement(r.lineup[d.product],traffic/(1+traffic)*share*nearby(b,r));
   const effect=m.increment+net;
   total.extra+=m.extra;total.fees+=m.fees;total.rewards+=m.rewards;total.effect+=effect;
   total.rows.push({company:c.id,name:c.name,product:d.product,tier:d.tier,spend,bonus,guarantee,sponsor,net,...m,effect});
   total.bonus+=bonus;total.guarantee+=guarantee;total.sponsor+=sponsor;total.net+=net;total.spend+=spend;
 }
 const delta=total.net-(r.affiliate?.net||0);
 r.affiliate=total;r.net+=delta;
 if(settle)b.products.cardLifetime+=delta;
}
function estimate(g,b,r){
 const sales={};
 for(const c of live(g,b)){
   const d=c.brand,k=tiers[d.tier],city=district(g,c).city,own=customers(g,b,city);
   sales[c.id]=!c.merchant||c.misses.merchant?0:min(round(.62*c.revenue),
     floor((r.lineup[d.product]?.cleared||0)*(1-(r.awayShare||0))*own/max(1,customers(g,b))*k.share/100));
 }
 benefit(g,b,r,sales,false);
}
// On settlement, the sponsor match takes its agreed share first. The rest
// of the market is allocated across all merchants including pooled shops.
function clear(g,books){
 const map=new Map(g.districts.map(d=>[d.id,d.city]));
 const markets=Array.from({length:g.opts.cities},()=>({shops:[],cards:[]}));
 const stable=books.slice().sort((a,b)=>a.bank.id.localeCompare(b.bank.id));
 const invoices=new Map(stable.flatMap(f=>f.rows.map(row=>[row.id,row.paid+row.network])));
 for(const f of stable){
   const b=f.bank,s=f.statement,r=b.products.statement;
   f.sales={};f.partners=new Set();b.private.localRewards=0;
   s.issuerPaid=0;s.ownVolume=0;s.outsideVolume=0;
   for(const row of [...f.rows,...s.shops.sales])if(row.processed){
     markets[map.get(row.district)].shops.push({row,s,b,left:row.processed,network:row.network});
   }
   r.localPurchases=0;r.localInterchange=0;
   r.interchange=r.program==='issued'?r.fees-r.accountFees:0;
   r.referrals=r.program==='partner'?r.fees-r.accountFees:0;
   for(const [key,item] of Object.entries(r.lineup)){
     const product={key,item,room:r.program==='issued'?item.fees-item.accountFees:0,spent:0,paid:0};
     const weights=markets.map((m,i)=>({m,local:customers(g,b,i)}));
     split(g.opts.nation?round(item.cleared*(1-r.awayShare)):item.cleared,weights,x=>x.local,({m},spend)=>m.cards.push({f,b,r,product,spend,left:spend}));
   }
 }
 function pay(x,shop,amount){
   if(amount<=0)return;
   const {f,r,product:p,b}=x,{row,s}=shop;
   p.spent+=amount;
   const fee=min(shop.network,p.room-p.paid,max(0,round(p.spent*p.item.fee)-p.paid));
   p.paid+=fee;shop.network-=fee;s.issuerPaid+=fee;
   r.localInterchange+=fee;r.localPurchases+=amount;
   x.left-=amount;shop.left-=amount;row.matched+=amount;
   s.matched+=amount;f.statement.localSpend+=amount;
   if(b===shop.b)s.ownVolume+=amount;
   if(row.volume&&p.key==='cashback')f.partners.add(row.id||row.district);
 }
 for(const m of markets){
   for(const x of m.cards){
     const deals=live(g,x.b).filter(c=>c.brand.product===x.product.key);
     for(const c of deals){
       const site=m.shops.find(v=>v.row.id===c.id);if(!site)continue;
       const take=min(site.left,x.left,floor(x.spend*tiers[c.brand.tier].share/100));
       pay(x,site,take);x.f.sales[c.id]=take;
     }
   }
   const total=min(sum(m.shops,v=>v.left),sum(m.cards,v=>v.left));
   split(total,m.cards,x=>x.left,(x,n)=>split(n,m.shops,v=>v.left,(v,qty)=>pay(x,v,qty)));
 }
 for(const f of stable){
   const b=f.bank,r=b.products.statement,s=f.statement;
   b.private.localRewards=f.partners.size;
   s.otherNetwork=s.network+s.shops.network+(s.national?.network||0)-s.issuerPaid;
   s.outsideVolume=s.volume+s.shops.volume+(s.national?.volume||0)-s.matched;
   r.outsideInterchange=r.interchange-r.localInterchange;
   benefit(g,b,r,f.sales,true,invoices);
 }
}
root.Affiliates46={init,prepare,validate,modes,tiers,defaults,offer,available,major,live,minimum,continuing,lift,quote,proposals,award,estimate,clear};
})(globalThis);
