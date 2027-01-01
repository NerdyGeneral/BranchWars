/* Merchant distribution and sponsor banking. Public tenders have one winner.
   Contract volumes, customer churn and deposit balances belong to its bank. */
(function(root){
'use strict';
const {min,max,round,floor,ceil}=Math,{plain,within,sum,money,bound}=World49;
const channels={
 reps:['Independent sales reps',1600,3,'all'],
 dining:['Restaurant software',4200,6,'food'],
 retail:['Shop software',3900,6,'retail'],
 checkout:['Online checkout',4600,6,'online'],
 franchise:['Franchise agreements',6200,9,'all']
};
const apps=[['SwiftPay',680,1350,8,4,34000],['PocketRoute',1100,740,6,3,41000],['Plum Ledger',280,3900,14,6,27000],['OneFare',1650,520,5,3,49000],['Cartwheel',720,1120,9,5,36000]];
const names=['Boundary','Juniper','Orchid','Stone Pier','Crescent','Wing'];
const settings=(b,p={})=>({...b.private.world.settings.channels,...p.world?.channels});
const defaults={reps:0,dining:false,retail:false,checkout:false,franchise:false};
function upgrade(g,w){
 w.sponsors??={};w.sold??={};w.processing??=[];
}
function init(g,b,x){
 x.settings.channels??={...defaults};x.sponsored??=[];
 x.stateMerchants??=Nation.states.map(()=>0);
}
function validate(g,b,v){
 if(!plain(v,Object.keys(channels)))return 'Unknown sales channel.';
 for(const [k,z] of Object.entries(v))if(k==='reps'?!within(z,0,2000):typeof z!=='boolean')return 'Choose enabled services and a whole number of sales reps.';
 return '';
}
function distribution(g,b,p,sector){
 const cfg=settings(b,p),extra=Object.keys(Scale48.industries).map(()=>0);
 let cost=0,leads=0;
 for(const [k,[,monthly,n,focus]] of Object.entries(channels)){
   const count=Number(cfg[k]);if(!count)continue;
   cost+=monthly*count;
   if(focus==='all')leads+=n*count;
   else extra[sector.indexOf(focus)]+=n*count;
 }
 const purchased=sector.map(k=>sum(b.private.world.awards||[],a=>a.kind==='portfolio'&&a.sector===k?a.count:0));
 return {leads,extra,purchased,cost};
}
function portfolios(g){
 const wave=floor((g.month-1)/4),id='portfolio-'+wave;
 if(g.world.sold[id])return [];
 const sector=Object.keys(Scale48.industries)[wave%5],count=48+wave%8*11,price=count*780;
 return [{id,sector,count,price,name:names[wave%6]+' Payments',detail:count+' '+Scale48.industries[sector].name.toLowerCase()+' · purchase the processing book',
   value:round(count*(Scale48.industries[sector].volume*(Scale48.industries[sector].spread-Scale48.industries[sector].loss)-56))}];
}
function applications(g,b){
 const i=floor((g.month-1)/4)%apps.length,[name,users,avg,fee,cost,price]=apps[i];
 if(g.world.sponsors[i])return [];
 const id='app-'+i;
 return [{id,i,name,users,avg,fee,cost,price,value:users*(fee-cost),detail:users.toLocaleString('en-US')+' users · '+money(users*avg)+' deposits · '+money(users*fee)+' fees · '+money(users*cost)+' costs · '+money(price)+' setup'}];
}
function processing(g,b){
 return g.banks.filter(t=>t.active&&t.id!==b.id&&t.publicScale?.sellers>=15&&!g.players.some(z=>z.active&&z.bank===t.id)&&!g.world.processing.some(r=>r.client===t.id&&r.until>g.month)).map(t=>{
   const count=min(3200,max(6,round(t.publicScale.sellers*.14)));
   return {id:'processing-'+t.id,client:t.id,count,name:t.name+' · outsourced processing',detail:count+' merchant accounts · 12 months · '+money(18*count)+' monthly',value:count*11,price:count*10};
 });
}
Bids49.register('portfolio','Merchant portfolios',portfolios,null,(g,b,o)=>{
 g.world.sold[o.id]=true;return {count:o.count,sector:o.sector};
});
Bids49.register('app','Banking for apps',applications,null,(g,b,o,t,share,ctx)=>{
 const users=round(o.users*(.65+.7*ctx.rng())),avg=round(o.avg*(.82+ctx.rng()*.36));
 g.world.sponsors[o.i]={bank:b.id,until:g.month+30,incident:0};
 ctx.log(o.name+' launched with '+users+' customers and '+money(users*avg)+' in deposits, against '+o.users+' expected customers.',b.id,'deal');
 return {contract:{i:o.i,users,avg,age:0,until:g.month+30}};
});
Bids49.register('processing','Rival processing',processing,null,(g,b,o)=>{
 g.world.processing.push({bank:b.id,client:o.client,count:o.count,until:g.month+12});return {client:o.client};
});
const clients=b=>[...b.private.world.sponsored,...(b.private.world.awards||[]).filter(a=>a.kind==='app').map(a=>a.contract)];
const customers=b=>sum(b.private?.world?.sponsored||[],s=>s.users);
function requests(g,b){
 return sum(clients(b),s=>s.until>g.month&&!g.world.sponsors[s.i]?.incident?round(s.users*(s.age?.024:.19)):0);
}
function quote(g,b,v,rows,room,actual,p,prior){
 let deposits=0,users=0,fees=0,overhead=0,fled=0,incident=0,income=0,cost=0;
 const sponsors=[];
 for(const a of clients(b)){
   if(a.until<=g.month)continue;
   const meta=g.world.sponsors[a.i],hit=meta?.incident>0;
   const rate=bound(Events49.pressure(b,'firm')+(hit?.44:0),0,1);
   const lost=round(a.users*rate),next=max(0,round((a.users-lost)*(hit?1:(a.age?1.007:1)+(b.private.world.flight||0)/200)));
   fled+=lost;incident+=+hit;users+=next;deposits+=next*a.avg;
   fees+=next*apps[a.i][3];overhead+=next*apps[a.i][4]+(hit?12000:0);
   sponsors.push({...a,users:next,age:a.age+1});
 }
 for(const c of g.world.processing)if(c.until>g.month){
   if(c.bank===b.id){income+=18*c.count;cost+=7*c.count}
   if(c.client===b.id)cost+=18*c.count;
 }
 World49.attribute(rows.cards,{fees,overhead},'sponsor');
 World49.attribute(rows.acquiring,{fees:income,overhead:cost},'rivalProcessing');
 return {sponsors,users,deposits,fees:fees+income,overhead:overhead+cost,incident,fled,income,cost,change:deposits-prior.deposits};
}
// Keep locations as customers are added and lost. Changing sales reach affects
// only new accounts. Round once per total, including negative profits.
function locations(g,b,p,r){
 const x=b.private.world,q=Scale48.config(b,p,'acquiring'),home=new Set(Nation.local(g.opts).map(t=>t.state));
 const offices=new Set((b.footprint||[]).map(n=>Nation.stateFor(n).id));
 const out=r.channelCost||r.bought,wide=q.reach==='nation';
 const weights=Nation.states.map(s=>{
   const near=home.has(s.id)||offices.has(s.id),available=wide||near||q.reach==='region'&&q.region===s.region;
   return Scale48.people[s.id]*(available?(near?1.55:1):out?.34:0);
 });
 const existing=sum(x.stateMerchants),keep=min(existing,max(0,r.count-r.signed)),old=Econ.divide(keep,x.stateMerchants),added=Econ.divide(r.count-keep,weights);
 return old.map((n,i)=>n+added[i]);
}
function states(g,b,p,r){
 const counts=locations(g,b,p,r),weights=sum(counts)?counts:Scale48.people;
 const split=n=>Econ.divide(n,weights),sales=split(r.volume),kept=split(r.revenue),profit=split(r.net);
 const cap=sum(Object.values(Scale48.industries),o=>o.firms);
 return Nation.states.map((s,i)=>({name:s.name,code:s.code,count:counts[i],volume:sales[i],kept:kept[i],profit:profit[i],share:min(100,counts[i]*100/max(1,cap*Scale48.people[i]/Scale48.residents))}));
}
function commit(g,b,r,ctx,scale){
 const x=b.private.world;x.sponsored=r.sponsors;x.stateMerchants=locations(g,b,{},scale.acquiring);
 if(r.incident){
   b.compliance=min(100,b.compliance+8);x.reputationHit=(x.reputationHit||0)+7;
   ctx.log('Your app partner lost customer confidence. '+r.fled+' people left. Examiners raised your risk by 8.',b.id,'risk');
 }
 if(scale.acquiring.bought)ctx.log(scale.acquiring.bought+' merchants came with your processor purchase. They now use your payments capacity.',b.id,'deal');
}
function beforeMove(g,banks,ctx){
 const w=g.world;
 for(const [i,v] of Object.entries(w.sponsors)){
   if(v.until<=g.month+1||!banks.some(b=>b.id===v.bank)){delete w.sponsors[i];continue}
   if(v.incident)v.incident--;
   else if(g.opts.events!=='off'&&(Events49.active(g,'outage')||ctx.rng()<.009+.03*World49.slump(w))){
     v.incident=2;ctx.log(apps[i][0]+' disclosed a payments problem. Customers may withdraw from its sponsor.',null,'risk');
   }
 }
 for(const key in w.sold)if(key!=='portfolio-'+floor(g.month/4))delete w.sold[key];
 w.processing=w.processing.filter(c=>c.until>g.month+1&&[c.bank,c.client].every(id=>banks.some(b=>b.id===id)));
}
function ai(g,b,p){
 if((g.month+Number(b.id.slice(1)))%6||b.profit<30000||b.distress)return;
 const k=b.style==='Digital'?'checkout':b.style==='Commercial'?'retail':b.style==='Premium'?'dining':'reps';
 return {...p,world:{...p.world,channels:{[k]:k==='reps'?min(20,ceil(b.profit/90000)):true}}};
}
function transfer(g,a,b){
 const x=a.private.world,y=b.private.world;
 y.sponsored.push(...x.sponsored);y.stateMerchants=x.stateMerchants.map((n,i)=>n+y.stateMerchants[i]);
 for(const v of Object.values(g.world.sponsors))if(v.bank===a.id)v.bank=b.id;
 for(const v of g.world.processing){if(v.client===a.id)v.client=b.id;if(v.bank===a.id)v.bank=b.id}
 g.world.processing=g.world.processing.filter(v=>v.client!==v.bank);
}
root.Partners49={channels,apps,settings,distribution,requests,customers,states,locations};
World49.register({id:'channels',upgrade,init,validate,prepare(g,b,x,v){if(v)Object.assign(x.settings.channels,v)},quote,commit,beforeMove,ai,transfer});
})(globalThis);
