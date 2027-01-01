/* A shared service desk. Loans amortize after sales stop. Each contract uses
   a named customer pool, one team, a capacity limit and a risk allowance. */
(function(root){
'use strict';
const {min,max,ceil,floor,round}=Math,{bound,plain,within,money,sum}=World49;
const specialists={home:['Home underwriters',5100],business:['Business underwriters',5700],cards:['Card underwriters',4600],insurance:['Insurance underwriters',5200],adjusters:['Claims adjusters',4700]};
// Name, client pool, team, units per position, principal or 0 for a fee service,
// annual rate above Fed or fee per unit, monthly default or incident rate, unit cost.
const catalog={
 equity:['Home equity','owners','home',26,22500,4.8,.0018,9],
 boats:['Boat loans','affluent','home',12,38000,6.1,.0024,18],
 aircraft:['Aircraft loans','private','home',2,320000,5.6,.0028,94],
 escrow:['Home sale escrow','sales','home',54,0,210,.003,63],
 equipment:['Equipment leases','equipment','business',14,32500,6.6,.002,15],
 invoices:['Invoice purchases','invoices','business',54,8200,9.6,.004,9],
 dealer:['Dealer floor plans','dealers','business',8,76000,5.1,.0022,23],
 fleet:['Truck fleet finance','transport','business',7,83000,5.9,.0027,26],
 health:['Health care banking','care','business',64,0,280,.004,81],
 taxes:['Tax collection','public','business',6,0,1270,.003,390],
 utilities:['Utility payments','public','business',10,0,880,.004,270],
 payroll:['Public payroll','public','business',6,0,1820,.006,520],
 benefits:['Benefits distribution','public','business',8,0,1150,.005,435],
 checks:['Check clearing','peers','business',6,0,1790,.006,430],
 cash:['Cash processing','peers','business',5,0,2280,.008,1060],
 custody:['Custody','peers','business',4,0,2950,.004,860],
 settlement:['Securities settlement','peers','business',6,0,1780,.008,590],
 software:['License bank software','software','business',8,0,2650,.003,560]
};
const groups={families:['Families',['equity','boats','aircraft','escrow']],firms:['Companies and farms',['equipment','invoices','dealer','fleet','health']],towns:['Public services',['taxes','utilities','payroll','benefits']],banks:['Bank clients',['checks','cash','custody','settlement','software']]};
const init=(g,b,x)=>{
 x.settings.services??={lines:{},teams:{}};x.services??={loans:{},rights:[],staff:{},defaulted:0};
};
function config(b,p={}){
 const s=b.private.world.settings.services,z=p.world?.services;
 return {lines:{...s.lines,...z?.lines},teams:{...s.teams,...z?.teams},sell:z?.sell||0};
}
function contracts(g){
 const wave=floor((g.month-1)/3),id='rights-'+wave,amount=(10+wave%9*3)*1e6;
 if(g.world.rights===id)return [];
 return [{id,name:'Mortgage servicing pool '+(wave+1),amount,price:round(amount*.0023),value:round(amount*.00019),
   detail:money(amount)+' principal serviced · 32 bp per year · 24 months · one home underwriter'}];
}
function syndicated(g){
 const wave=floor((g.month-1)/4),id='syndicate-'+wave;
 const rows=g.companies.filter(c=>c.status!=='Closed'),c=rows[wave%max(1,rows.length)];
 if(!c||id===g.world.syndicate)return [];
 const cost=round(bound(c.employees*4250,360000,1800000));
 return [{id,name:c.name+' · expansion',company:c.id,cost,detail:money(cost)+' full loan · 36 months · shared funding',value:round(cost*.002),terms:{share:50,rate:8.5},
   fields:[['share','Share %',10,100,5],['rate','APR %',3,16,.25]],rank:v=>(8.5-v.rate)*3}];
}
Bids49.register('rights','Mortgage servicing',contracts,(g,b,o,v,p)=>!staff(b,p,'home')?'Staff the home team first.':'',(g,b,o)=>{
 g.world.rights=o.id;return {right:{amount:o.amount,until:g.month+24}};
});
Bids49.register('syndicate','Shared loans',syndicated,(g,b,o,v,p)=>{
 if(!within(v.share,10,100)||v.share%5||!within(v.rate*4,12,64))return 'Check the loan rate and funding share.';
 if(!staff(b,p,'business'))return 'Staff a business underwriter first.';
 return '';
},(g,b,o,v,share)=>{
 const c=g.companies.find(t=>t.id===o.company),amount=round(o.cost*share/100);
 const loan=Econ.createLoan(g,b,c,amount,v.rate,36);
 loan.syndicate=o.id;c.project+=amount;c.status='Expanding';g.world.syndicate=o.id;
 const supplier=g.companies.find(t=>t.id===c.supplier&&t.status!=='Closed');
 if(supplier)supplier.bonus+=round(amount*.6);
 return {loan:loan.id,amount};
});
function pools(g,b){
 const x=Scale48.book(b),a=Scale48.customers(g,b),w=b.private.world;
 const towns=Nation.local(g.opts).map(t=>g.world.towns[t.id]).filter(Boolean);
 const served=g.companies.filter(c=>c.status!=='Closed'&&(c.deposit===b.id||c.merchant===b.id||c.payroll===b.id));
 const sector=names=>served.filter(c=>names.includes(c.sector)).length;
 const active=g.banks.filter(z=>z.active&&z!==b).length;
 return {owners:floor((b.household.mortgage||0)/118000),affluent:floor(a/240+x.wealth.assets/12000000),
   private:floor(x.wealth.mix.private/6000000),sales:round((b.household.mortgage||0)/760000+a/680),
   equipment:sector(['Industrial','Lumber','Housing'])+floor(x.firms.count*.058)+towns.filter(t=>t.farms).length,
   invoices:served.length*4+floor(x.firms.count*.21+Scale48.merchants(x)*.03),
   dealers:sector(['Industrial','Transport','Fuel'])+floor(x.firms.count*.014),
   transport:sector(['Transport','Logistics','Industrial'])+floor(x.firms.count*.025),
   care:sector(['Healthcare','Diagnostics'])*4+floor(x.firms.count*.05),
   public:towns.length+w.civic.filter(z=>z.until>g.month).length+Object.values(w.impact).filter(t=>t.loans>0).length,
   peers:active,software:b.digital>=58||Object.values(x.labs).some(v=>v>0)?active:0};
}
function need(b,key,lines){
 const x=Scale48.book(b);
 if(key==='cards')return min(2000,ceil(max(0,(x.last?.cards.applied||0)-(x.last?.cards.capacity||0))/350)+(x.cards.accounts>6000?1:0));
 if(key==='insurance')return min(2000,floor(Scale48.policies(x)/1600));
 if(key==='adjusters')return min(2000,ceil((x.last?.insurance.claims||0)/125000));
 const enabled=Object.keys(catalog).filter(k=>lines[k]&&catalog[k][2]===key).length;
 return ceil(enabled/2)+(key==='home'?b.private.world.services.rights.length:0);
}
function staff(b,p,key){
 const cfg=config(b,p),t=cfg.teams[key]||{count:0,auto:false};
 return t.auto?min(t.count,need(b,key,cfg.lines)):t.count;
}
function protection(b,p,k){
 if(!b.private?.world?.settings?.services)return 1;
 return 1-min(.24,staff(b,p,k)*.045);
}
function available(g,b){
 return sum(g.districts,d=>{const a=b.private.book[d.id]?.mortgage;return a?max(0,a.principal-a.late):0});
}
function validate(g,b,v){
 if(!plain(v,['teams','sell','lines']))return 'Unknown service order.';
 if(v.sell!==undefined&&!within(v.sell,0,available(g,b)))return 'Sell only performing home mortgages on your books.';
 if(v.lines!==undefined&&(!plain(v.lines,Object.keys(catalog))||Object.values(v.lines).some(t=>typeof t!=='boolean')))return 'Select services to offer.';
 if(v.teams!==undefined&&(!plain(v.teams,Object.keys(specialists))||Object.values(v.teams).some(z=>!plain(z,['auto','count'])||typeof z.auto!=='boolean'||!within(z.count,0,2000))))return 'Choose staffing and automation limits for each team.';
 return '';
}
function sell(g,b,amount){
 let left=amount;
 for(const d of g.districts){
   const m=b.private.book[d.id]?.mortgage;if(!m||!left)continue;
   const draw=min(left,max(0,m.principal-m.late));if(!draw)continue;
   m.principal-=draw;d.loans[b.id]-=draw;left-=draw;
   if(m.cohorts){
     const keep=Econ.divide(m.principal,m.cohorts.map(c=>c[0]));
     m.cohorts=m.cohorts.map((c,i)=>[keep[i],...c.slice(1)]).filter(c=>c[0]);
     if(m.principal)m.rate=round(sum(m.cohorts,c=>c[0]*c[1])/m.principal*1e4)/1e4;
   }
 }
 if(left)throw Error('Mortgage sale exceeds performing principal.');
}
function quote(g,b,v,rows,room,actual,p){
 const x=b.private.world,old=x.services,cfg=config(b,{world:{services:v}}),base=pools(g,b);
 const teams={},lines={},books={},out=g.world.interbank.filter(c=>c.bank===b.id),clients=g.world.interbank.filter(c=>c.client===b.id);
 const rights=old.rights.filter(z=>z.until>g.month).map(z=>({...z,amount:round(z.amount*.98)})).concat((x.awards||[]).filter(a=>a.kind==='rights').map(a=>a.right));
 const balance=available(g,b);
 const coupon=sum(g.districts,d=>{const m=b.private.book[d.id]?.mortgage;return m?max(0,m.principal-m.late)*m.rate:0})/max(1,balance);
 const sold=min(balance,cfg.sell),premium=round(sold*bound(.008+(coupon-g.baseRate-2.7)*.012-.017*World49.slump(g.world),-.055,.04));
 let overhead=old.defaulted+sum(clients,c=>catalog[c.line][5]),fees=0,interest=premium,losses=0,loans=0,deposits=0,payroll=0;
 for(const [k,[,pay]] of Object.entries(specialists)){
   const count=staff(b,{world:{services:v}},k);
   teams[k]=count;payroll+=count*pay;overhead+=max(0,count-(old.staff[k]||0))*2400;
 }
 overhead+=payroll;
 const serviced=sum(rights,r=>r.amount),serviceFee=round(serviced*32/120000);
 overhead+=round(serviced*(teams.home>=rights.length?.00007:.00036));fees+=serviceFee;
 for(const [k,[name,pool,team,limit,size,yieldRate,risk,cost]] of Object.entries(catalog)){
   const prior=old.loans[k]||0,open=!!cfg.lines[k],other=groups.banks[1].includes(k);
   if(!open&&!prior&&!other)continue;
   const shared=max(1,Object.keys(cfg.lines).filter(t=>cfg.lines[t]&&catalog[t][2]===team).length);
   const allocated=max(0,teams[team]-(team==='home'?rights.length:0));
   const cap=floor(allocated*limit/shared);
   const units=other?out.filter(c=>c.line===k).length:open?min(cap,base[pool]):0;
   const hit=bound(risk*(1+World49.slump(g.world)*2.5)*(1-min(.28,allocated*.04)),0,.16);
   const loss=min(prior,round(prior*hit)),retained=max(0,prior-loss-ceil(prior*(k==='invoices'?.44:.036)));
   const target=size*units,advance=min(room,round(max(0,target-retained)*(k==='invoices'?.67:.26)));
   const balance=retained+advance,earned=round(prior*(yieldRate+g.baseRate)/1200);
   const charge=size?0:units*yieldRate;
   const bill=units*cost+round(charge*hit*4)+(balance&&!units?55:0);
   const net=charge+earned-bill-loss;
   if(balance)books[k]=balance;
   if(open||balance||units)lines[k]={units,cap,market:base[pool],net,balance,advance,loss,limit:!open?'Runoff':other&&!base[pool]?'No eligible client':other&&!units?'Awaiting a bank':!cap?'Staff':cap<base[pool]?'Capacity':advance===room&&target>retained?'Funding':'Demand'};
   if(size)room-=advance;
   loans+=balance;interest+=earned;fees+=charge;losses+=loss;overhead+=bill;
   if(['health','taxes','utilities','payroll','benefits','escrow'].includes(k))deposits+=round(units*(k==='escrow'?12500:18200)*(1-Events49.pressure(b,'firm')));
 }
 return {fees,overhead,interest,losses,loans,deposits,lines,teams,payroll,books,rights,serviced,serviceFee,sold,premium,defaulted:old.defaulted};
}
function commit(g,b,r,ctx){
 const x=b.private.world,old=x.services;
 if(r.sold){
   sell(g,b,r.sold);ctx.log('Sold '+money(r.sold)+' in performing mortgages for '+money(r.sold+r.premium)+'. Existing late balances remain.',b.id,'deal');
 }
 if(old.defaulted)ctx.log('A client bank failed. Unpaid processing obligations cost '+money(old.defaulted)+'.',b.id,'risk');
 for(const [k,v] of Object.entries(r.lines))if(v.advance&&!old.loans[k])ctx.log(catalog[k][0]+' · '+v.units+' eligible clients drew '+money(v.advance)+'.',b.id,'deal');
 x.services={rights:r.rights,staff:r.teams,loans:r.books,defaulted:0};
}
function failure(g,b){
 for(const c of g.world.interbank.filter(c=>c.client===b.id||c.bank===b.id)){
   const z=g.banks.find(t=>t.id===(c.client===b.id?c.bank:c.client));
   if(z?.active)z.private.world.services.defaulted+=catalog[c.line][5]*3;
 }
 g.world.interbank=g.world.interbank.filter(c=>c.client!==b.id&&c.bank!==b.id);
}
function beforeMove(g,banks,ctx){
 const w=g.world;
 w.interbank=w.interbank.filter(c=>c.until>g.month+1&&banks.some(b=>b.id===c.bank&&b.private.world.last.services.lines[c.line]?.cap)&&banks.some(b=>b.id===c.client));
 for(const k of groups.banks[1]){
   const suppliers=banks.filter(b=>b.private.world.last.services.lines[k]?.cap&&b.private.world.last.services.lines[k]?.market&&b.trust>55&&!b.receivership)
     .sort((a,b)=>b.digital+b.trust-a.digital-a.trust||a.id.localeCompare(b.id));
   if(!suppliers.length)continue;
   for(const client of banks){
     if(g.players.some(p=>p.bank===client.id&&p.active)||client.distress||client.profit<13000||suppliers.includes(client)||w.interbank.some(c=>c.client===client.id&&c.line===k))continue;
     const supplier=suppliers.find(b=>w.interbank.filter(c=>c.bank===b.id&&c.line===k).length<b.private.world.last.services.lines[k].cap);
     if(supplier){
       w.interbank.push({bank:supplier.id,client:client.id,line:k,until:g.month+13});
       ctx.log(client.name+' appointed '+supplier.name+' for '+catalog[k][0].toLowerCase()+' for the next year.',null,'deal');
     }
   }
 }
}
function ai(g,b,p){
 const i=+b.id.slice(1),x=b.private.world;
 if(b.distress&&available(g,b)>100000)return {...p,world:{...p.world,services:{sell:100000}}};
 if((g.month+i)%6||b.profit<52000||b.distress)return;
 const choices=['invoices','payroll','fleet','escrow','taxes','checks','custody','software','settlement','cash','equipment','equity','boats','health','dealer','utilities','benefits','aircraft'];
 const k=choices[(i+floor(g.month/6))%choices.length],team=catalog[k][2];
 const teams={[team]:{count:2,auto:true}};
 if(b.profit>110000)for(const z of ['cards','insurance','adjusters'])teams[z]={count:2,auto:true};
 return {...p,world:{...p.world,services:{teams,lines:{[k]:true}}}};
}
function transfer(g,a,b){
 const x=a.private.world.services,y=b.private.world.services;
 for(const [k,n] of Object.entries(x.loans))y.loans[k]=(y.loans[k]||0)+n;
 y.rights.push(...x.rights);y.defaulted+=x.defaulted;
 for(const c of g.world.interbank){if(c.client===a.id)c.client=b.id;if(c.bank===a.id)c.bank=b.id}
 g.world.interbank=g.world.interbank.filter(c=>c.client!==c.bank);
}
function prepare(g,b,x,v){
 if(!v)return;
 const a=x.settings.services;
 Object.assign(a.lines,v.lines);Object.assign(a.teams,v.teams);
}
root.Services49={catalog,groups,specialists,staff,protection,available,config,need,pools,failure};
World49.register({id:'services',init,upgrade(g,w){w.interbank??=[]},prepare,validate,quote,commit,beforeMove,ai,transfer});
})(globalThis);
