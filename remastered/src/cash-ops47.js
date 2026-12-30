/* Regional cash and check operations for U.S. campaigns.
   Customers are counted once at the start of the month. A vendor handles
   every unit left over. Imaging can share capacity across state lines.
   All volume comes from the actual branch network and its customers. */
(function(root){
'use strict';
const {min,max,round,ceil}=Math;
const kinds={
 cash:{label:'Cash processing',unit:'$1,000 lots',capacity:2400,open:46000,expand:18000,fixed:380,pay:950,variable:.19,vendor:1.32,crew:'vault crew'},
 checks:{label:'Check imaging',unit:'checks',capacity:6500,open:34000,expand:14500,fixed:290,pay:775,variable:.035,vendor:.39,crew:'imaging crew'},
 vans:{label:'Cash logistics',unit:'stops',capacity:42,open:36000,expand:21000,fixed:260,pay:1280,variable:11,vendor:89,crew:'armored van'}
};
const keys=Object.keys(kinds);
const empty=()=>({cash:0,checks:0,vans:0});
const record=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const sum=(a,f)=>a.reduce((x,y)=>x+f(y),0);
const mix=(b,p,id)=>({...empty(),...b.private?.nation?.centers?.[id],...p?.cashOps?.[id]});
function price(key,owned,number){
 if(number<=owned)return 0;
 const k=kinds[key];
 return (owned?0:k.open-k.expand)+(number-owned)*k.expand;
}
// Monthly volume that covers the new payroll and first-site rent at
// vendor prices. Use before rounding the monthly bill, excluding setup.
function breakEven(key,owned,number){
 const k=kinds[key];
 if(number<=owned)return 0;
 const fixed=(owned?0:k.fixed)+(number-owned)*k.pay;
 return ceil(fixed/(k.vendor-k.variable));
}
function setup(b,p={},id=null){
 if(!b.private?.nation||!p.cashOps)return 0;
 return sum(id===null?Object.keys(p.cashOps):[id],i=>{
   const a=mix(b,{},i),q=mix(b,p,i);
   return sum(keys,k=>price(k,a[k],q[k]));
 });
}
function validate(g,b,p){
 if(p.cashOps===undefined)return '';
 if(!g.opts.nation||!b.private?.nation)return 'Cash operations require a U.S. campaign.';
 if(!record(p.cashOps)||!Object.keys(p.cashOps).length)return 'Choose a region for cash operations.';
 for(const [region,settings] of Object.entries(p.cashOps)){
   if(!/^[0-7]$/.test(region)||!record(settings)||!Object.keys(settings).length||
      Object.entries(settings).some(([k,n])=>!Object.hasOwn(kinds,k)||!Number.isInteger(n)||n<0||n>6))
     return 'Select zero to six crews per service in a valid region.';
 }
 if(setup(b,p)&&(b.controls.restrictions||b.distress||b.compliance>=85||p.aid||Econ.capital(b)<8))
   return 'Restore capital and compliance before buying processing equipment or vehicles.';
 return '';
}
function units(rural,accounts,stores,branches){
 const cash=round(accounts*(rural?.35:.21)+stores*(rural?7:5));
 const checks=round(accounts*(rural?1.26:.72)+stores*(rural?24:15));
 return {cash,checks,vans:branches*(rural?5:4)+ceil(cash/220)};
}
const outsource=volume=>sum(keys,key=>round(volume[key]*kinds[key].vendor));
function workload(g,b,p={}){
 const rows=Nation.regions.map(()=>({...empty(),branches:0,small:0,customers:0}));
 // Units are thousands of dollars counted, check images and equivalent
 // armored pickup stops. Longer routes require an extra stop in small towns.
 function add(city,accounts,stores,branches){
   const row=rows[Nation.states[city.state].region],rural=city.small;
   const volume=units(rural,accounts,stores,branches);
   for(const k of keys)row[k]+=volume[k];
   row.customers+=accounts;row.branches+=branches;row.small+=rural?branches:0;
 }
 const local=Nation.local(g.opts),offices=Works.sites(b,p).filter(Works.customerFacing);
 for(const [index,t] of local.entries()){
   const ds=g.districts.slice(index*6,index*6+6);
   const accounts=sum(ds,d=>d.households[b.id]||0);
   const merchants=sum(ds,d=>d.small?.accounts?.[b.id]||0)+
     g.companies.filter(c=>c.deposit===b.id&&Math.floor(+c.district.slice(1)/6)===index).length;
   add(t,accounts,merchants,offices.filter(s=>Math.floor(+s.district.slice(1)/6)===index).length);
 }
 for(const [site,v] of Object.entries(b.private.nation.offices))add(Nation.cityFor(+site),v.accounts,0,1);
 return rows;
}
function run(demand,b,p={}){
 const rows=demand.map((d,i)=>{
   const teams=mix(b,p,i);
   const row={region:i,customers:d.customers,branches:d.branches,small:d.small};
   for(const key of keys){
     const spec=kinds[key],capacity=teams[key]*spec.capacity;
     row[key]={teams:teams[key],volume:d[key],capacity,used:min(d[key],capacity),outsourced:max(0,d[key]-capacity),routed:0,received:0};
   }
   return row;
 });
 // Digital images cross regions. Record the sender and receiver separately.
 // Only the processing center pays the per-image handling cost.
 for(const row of rows){
   const a=row.checks;
   if(!a.outsourced)continue;
   for(const other of rows){
     const z=other.checks,q=min(z.capacity-z.used,a.outsourced);
     if(q){z.received+=q;z.used+=q;a.outsourced-=q;a.routed+=q}
     if(!a.outsourced)break;
   }
 }
 const result={rows,cost:0,baseline:0,payroll:0,vendor:0,handling:0,fixed:0};
 for(const row of rows){
   row.cost=0;row.baseline=0;
   for(const key of keys){
     const s=kinds[key],z=row[key];
     z.fixed=z.teams?s.fixed:0;z.payroll=z.teams*s.pay;
     z.handling=round(z.used*s.variable);z.vendor=round(z.outsourced*s.vendor);
     z.baseline=round(z.volume*s.vendor);
     z.cost=z.fixed+z.payroll+z.handling+z.vendor;
     row.cost+=z.cost;row.baseline+=z.baseline;
     for(const fld of ['cost','baseline','payroll','vendor','handling','fixed'])result[fld]+=z[fld];
   }
 }
 result.saving=result.baseline-result.cost;
 return result;
}
function estimate(g,b,p={},demand=workload(g,b,p)){
 const r=run(demand,b,p);
 r.setup=setup(b,p);
 return r;
}
function quote(g,b,p,region,key,number,demand=workload(g,b,p),now=estimate(g,b,p,demand)){
 const owned=mix(b,{},region)[key],selected=mix(b,p,region)[key];
 const trial={...p,cashOps:{...p.cashOps,[region]:{...p.cashOps?.[region],[key]:number}}};
 const next=estimate(g,b,trial,demand);
 const upfront=price(key,owned,number),extra=next.setup-now.setup;
 const saving=now.cost-next.cost;
 return {next:next.rows[region][key],number,selected,owned,upfront,extra,saving,
   months:extra>0&&saving>0?ceil(extra/saving):null,net:saving-extra};
}
// A one-unit comparison at today's volume, across all regions. Prefer
// local imaging when the same saving is available in several regions.
function best(g,b,p={},demand=workload(g,b,p),now=estimate(g,b,p,demand)){
 let best=null;
 for(const row of now.rows)for(const key of keys){
   const z=row[key],id=row.region;
   if(z.teams>=6||(!z.outsourced&&key!=='checks')||!z.volume||p.cashOps?.[id]?.[key]!==undefined)continue;
   const q=quote(g,b,p,id,key,z.teams+1,demand,now);
   const worth=q.saving*36-q.extra;
   if(worth>0&&(!best||worth>best.worth||worth===best.worth&&z.volume>best.volume))
     best={id,key,worth,volume:z.volume,months:q.months,saving:q.saving,price:q.extra,number:q.number};
 }
 return best;
}
function init(b){b.private.nation.centers??={}}
function prepare(g,b,p){
 const x=b.private.nation;
 const summary=estimate(g,b,{cashOps:p.cashOps});
 for(const id of Object.keys(p.cashOps||{})){
   const q=mix(b,p,id);
   if(keys.some(k=>q[k]))x.centers[id]=q;
   else delete x.centers[id];
 }
 // Detailed rows are reproducible on demand. Save a compact close statement.
 const {rows,...statement}=summary;
 x.opsMonth=statement;
}
function transfer(a,b){
 for(const [id,teams] of Object.entries(a.private.nation.centers||{})){
   const own=mix(b,{},id);
   for(const k of keys)own[k]=min(6,own[k]+teams[k]);
   b.private.nation.centers[id]=own;
 }
 a.private.nation.centers={};
}
root.CashOps47={kinds,keys,price,breakEven,mix,setup,units,outsource,best,workload,run,estimate,quote,validate,init,prepare,transfer};
})(globalThis);
