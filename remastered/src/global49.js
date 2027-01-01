/* Cross-border business uses existing clients. Dollar loans stay on the books
   during a freeze, while remittances and trade finance pause. */
(function(root){
'use strict';
const {sum,bound,plain,within,money}=World49,{round,min,max,floor,abs}=Math;
const routes=[
 ['North Strait','Haven Bank',1.18],['Maple Coast','Cedar Trust',1.06],
 ['Sun Archipelago','Lagoon Clearing',.94],['Amber Plains','Steppe Union',.82],['Southern Sound','Keel Finance',.7]
];
const terms={off:'Closed',partner:'Partner',office:'Office'};
const lines={business:'Exporters · trade finance',acquiring:'Merchants · payments',cards:'Families · transfers',wealth:'Investors · exchange'};
const exporters=['Industrial','Transport','Diagnostics','Logistics','Lumber','Fuel','Printing','Manufacturing'];
function upgrade(g,w){
 w.foreign??=routes.map(()=>({index:100,move:0,freeze:0,dispute:0}));
 for(const c of g.companies)c.exporter??=exporters.includes(c.sector);
}
function init(g,b,x){
 x.routes??=routes.map(()=>({age:0,mode:'off',loans:0,deposits:0}));
}
const mode=(b,v,i)=>v?.[i]??b.private.world.routes[i].mode;
const fee=(before,after)=>before===after||after==='off'?0:after==='office'?95000:7000;
function validate(g,b,v){
 if(!plain(v,routes.map((_,i)=>String(i))))return 'Choose a foreign region.';
 let setup=0;
 for(const [i,z] of Object.entries(v)){
   const a=b.private.world.routes[i];
   if(typeof z!=='string'||!Object.hasOwn(terms,z))return 'Choose a bank or an office.';
   if(z==='office'&&a.mode!=='office'&&a.age<6)return 'Work with a partner for six months before opening an office.';
   if(g.world.foreign[i].freeze&&z!==a.mode&&z!=='off')return 'Wait for payment channels to reopen.';
   setup+=fee(a.mode,z);
 }
 return setup>max(0,b.cash-Econ.ratioReserve(b,b.policy))?'Keep enough spare cash to set up your overseas operation.':'';
}
function customerBase(g,b,rows){
 const exporters=g.companies.filter(c=>c.exporter&&c.status!=='Closed'&&(c.deposit===b.id||c.payroll===b.id||c.merchant===b.id));
 return {business:sum(exporters,c=>c.employees*490)+rows.business.count*2100,
   acquiring:rows.acquiring.volume*.056,cards:Scale48.customers(g,b)*23+rows.cards.accounts*3.5,wealth:rows.wealth.assets*.004};
}
function quote(g,b,v,rows,room){
 const base=customerBase(g,b,rows),income={business:0,acquiring:0,cards:0,wealth:0};
 let fees=0,losses=0,overhead=0,interest=0,loans=0,deposits=0,setup=0;
 const offices=routes.map(([name,partner,weight],i)=>{
   const old=b.private.world.routes[i],f=g.world.foreign[i],next=mode(b,v,i);
   const open=next!=='off',office=next==='office',hit=!!f.freeze;
   const start=fee(old.mode,next),monthly=!open?0:office?3600:560;
   const reach=!open||hit?0:weight*(office?.41:.19)*(f.dispute?.56:1)*g.world.trade/100;
   const volume={},paid={};let net=0;
   for(const [k,a] of Object.entries(base)){
     const fx=k==='business'?bound(f.index/100,.65,1.35):bound(100/f.index,.65,1.35);
     volume[k]=round(a*reach*fx);
     const n=round(volume[k]*(office?.015:.009)*(1+min(.4,abs(f.move)*.035)));
     paid[k]=n;income[k]+=n;fees+=n;net+=n;
   }
   const target=min(5000000,round(volume.business*1.55));
   const loss=min(old.loans,round(old.loans*(hit?.024:f.dispute?.006:.0018)*(1+World49.slump(g.world))));
   const kept=max(0,old.loans-loss-round(old.loans*(hit?.035:.16)));
   const fresh=min(max(0,target-kept),room);room-=fresh;
   const principal=kept+fresh,earned=round(old.loans*(g.baseRate+5.4)/1200*(hit?.35:1));
   const flight=hit||f.dispute||f.move< -4||Events49.active(g,'war');
   const incoming=open&&flight&&b.trust>=65?round((office?160000:45000)*b.trust/80):0;
   const balances=round(old.deposits*max(0,(open?.88:.55)-Events49.pressure(b,'firm')+(b.private.world.flight||0)/200))+incoming;
   loans+=principal;deposits+=balances;interest+=earned;losses+=loss;overhead+=monthly+start;setup+=start;
   return {mode:next,age:open?old.age+1:0,loans:principal,deposits:balances,incoming,paid,payments:sum(Object.values(volume)),net:net+earned-monthly-start-loss};
 });
 for(const [k,n] of Object.entries(income)){
   World49.attribute(rows[k],{fees:n,...(k==='business'?{interest,overhead,losses}:{})},'international');
 }
 return {offices,income,fees,losses,overhead,loans,deposits,interest,setup};
}
function commit(g,b,r,ctx){
 const x=b.private.world;
 for(const [i,a] of r.offices.entries()){
   if(a.mode!==x.routes[i].mode)ctx.log(routes[i][0]+' · '+terms[a.mode]+'. Client demand produced '+money(a.payments)+' in foreign payments.',b.id,'deal');
   if(a.incoming)ctx.log(routes[i][0]+' · market stress brought '+money(a.incoming)+' in new deposits to your bank.',b.id,'market');
 }
 x.routes=r.offices.map(({mode,age,loans,deposits})=>({mode,age,loans,deposits}));
}
function beforeMove(g,banks,ctx,push){
 const w=g.world;
 for(const [i,f] of w.foreign.entries()){
   const prev=f.index;
   const war=Events49.active(g,'war')&&w.event.region%5===i;
   if(f.freeze)f.freeze--;if(f.dispute)f.dispute--;
   if(war&&!f.freeze)f.freeze=4;
   else if(!f.dispute&&g.opts.events!=='off'&&ctx.rng()<.006+(100-min(100,w.trade))*.00055){
     f.dispute=5;if(ctx.rng()<.32)f.freeze=2;
     const text='Trade dispute in '+routes[i][0]+'. '+(f.freeze?'Payments have stopped.':'Export demand has fallen.');
     w.headlines.push(text);ctx.log(text,null,'market');
   }
   const shock=g.opts.events==='off'?0:(ctx.rng()+ctx.rng()-1)*5;
   f.index=round(bound(prev+.09*(100-prev)+shock+(w.trade-100)*.05-(war?5:f.dispute?1:0),55,150)*100)/100;
   f.move=round((f.index-prev)*100)/100;
   push.trade+=bound(sum(banks,b=>b.private.world.routes[i].loans)/1e8,0,.08)-(f.dispute?.26:0)-abs(f.move)*.004;
   if(war&&f.freeze===4)ctx.log('Fighting closed banks and offices in '+routes[i][0]+' for four months.',null,'risk');
 }
}
function drift(g,w){
 for(const a of w.foreign){a.move=(100-a.index)*.09;a.index+=a.move;a.freeze=max(0,a.freeze-1);a.dispute=max(0,a.dispute-1)}
}
function ai(g,b,p){
 const n=Number(b.id.slice(1));
 if(b.distress||b.profit<13000||(g.month+n)%6)return;
 const i=(n+floor(g.month/12))%5,a=b.private.world.routes[i];
 if(g.world.foreign[i].freeze)return;
 const next=a.mode==='partner'&&a.age>=6&&b.profit>110000?'office':a.mode==='off'?'partner':'';
 if(!next||b.cash-Econ.ratioReserve(b,b.policy)<fee(a.mode,next)*4)return;
 const q={...p,world:{...p.world,international:{[i]:next}}};
 if(!validate(g,b,q.world.international))return q;
}
function transfer(g,a,b){
 a.private.world.routes.forEach((f,i)=>{
   const r=b.private.world.routes[i];r.age=max(f.age,r.age);
   if(r.mode==='off'||f.mode==='office')r.mode=f.mode;
   r.loans+=f.loans;r.deposits+=f.deposits;
 });
}
root.Global49={routes,terms,lines,mode,fee,customerBase};
World49.register({id:'international',init,upgrade,validate,quote,commit,beforeMove,drift,ai,transfer});
})(globalThis);
