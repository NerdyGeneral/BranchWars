/* All managed money stays in the existing wealth mix. Mandates and managed
   funds identify portions of that book and are never posted as bank cash. */
(function(root){
'use strict';
const {round,floor,min,max}=Math,{sum,plain,bound,within,money}=World49;
const options={
 junior:['Junior advisers',3800],senior:['Senior advisers',9100],robo:['Automated portfolios',2400],
 family:['Family office',6200],estates:['Trusts and estates',2600],fund:['Managed fund',3200],etf:['Index ETF',1800],retain:['Retention plan',850]
};
const defaults={junior:0,senior:0,robo:false,family:false,estates:false,fund:false,etf:false,retain:false};
const config=(b,p={})=>({...b.private.world.settings.advice,...p.world?.advice});
function init(g,b,x){
 x.settings.advice??={...defaults};
 x.advisory??={junior:0,senior:0,fund:0,etf:0,performance:0,mandates:[],leaving:''};
}
function validate(g,b,v,p){
 if(!plain(v,Object.keys(options)))return 'Choose a current wealth service.';
 for(const [key,value] of Object.entries(v)){
   if(typeof defaults[key]==='number'?!within(value,0,2000):typeof value!=='boolean')return 'Check adviser counts and service options.';
 }
 return '';
}
function practices(g){
 const wave=floor((g.month-1)/6),id='practice-'+wave,assets=(9+wave%8*2)*1e6;
 if(g.world.practice===id)return [];
 return [{id,name:['Linden','Willow','Lakeside','Orchard'][wave%4]+' Advisory',assets,detail:'One senior adviser · '+money(assets)+' managed · some clients may leave',
   price:round(assets*.006),value:round(assets*.00081-9100)}];
}
function mandates(g,b,p){
 const wave=floor((g.month-1)/5),town=Nation.local(g.opts)[wave%g.opts.cities],employers=g.companies.filter(c=>c.status!=='Closed');
 const company=employers[wave%max(1,employers.length)],place=g.world.towns[town.id];
 const options=[[town.name+' pension fund',max(7e6,(place?.jobs||9000)*1800),!!b.private.world.impact[town.id]],
   [town.name+' University endowment',14e6+wave%5*3e6,b.branches.length>0]];
 if(company)options.push([company.name+' employee pension',max(4e6,company.employees*62000),company.deposit===b.id||company.payroll===b.id]);
 return options.flatMap(([name,assets,client],i)=>{
   const id='institution-'+wave+'-'+i;
   if(g.world.institutions[id])return [];
   return [{id,name,assets,detail:money(assets)+' · 24 months'+(client?' · existing relationship':''),price:round(assets*.0015),odds:bound(round(32+b.trust*.26+(client?14:0)),10,91),
     value:round(assets*.00029),terms:{fee:44},fields:[['fee','Annual fee (bp)',10,95,1]],
     rank:v=>(44-v.fee)*.45+min(8,config(b,p).senior*3)}];
 });
}
Bids49.register('practice','Adviser practices',practices,null,(g,b,o,t,share,ctx)=>{
 g.world.practice=o.id;
 return {assets:round(o.assets*(.68+ctx.rng()*.27))};
});
Bids49.register('institution','Pensions & endowments',mandates,(g,b,o,v,p)=>{
 if(!within(v.fee,10,95))return 'Quote an annual fee from 10 to 95 basis points.';
 if(!(config(b,p).senior||Scale48.config(b,p,'wealth').advisers))return 'Hire a senior or national adviser to serve this institution.';
 return '';
},(g,b,o,v)=>{
 g.world.institutions[o.id]=g.month+24;
 return {institution:{name:o.name,until:g.month+24,assets:o.assets,fee:v.fee}};
});
function team(b,p){
 const q=config(b,p),x=b.private.world,a=x.advisory;
 const acquired=(x.awards||[]).filter(m=>m.kind==='practice');
 const left=q.retain?'':a.leaving;
 const junior=max(0,Scale48.grow(a.junior,q.junior)-Number(left==='junior'));
 const senior=max(0,Scale48.grow(a.senior,q.senior)+acquired.length-Number(left==='senior'));
 const bought=sum(acquired,o=>o.assets);
 const capacity=junior*24e6+senior*95e6+(q.robo?45e6:0);
 return {q,acquired:acquired.length,bought,left,junior,senior,capacity};
}
function quote(g,b,v,rows,room,actual,p){
 const a=b.private.world.advisory,r=rows.wealth,t=team(b,p),{q,junior,senior}=t;
 const awards=b.private.world.awards||[];
 const growth=bound((g.world.change||0)-.004,-.3,.18);
 const performance=round(bound(a.performance*.76+growth*.24+(senior?min(.001,senior*.00015):0),-.3,.22)*1e5)/1e5;
 const mandateAwards=awards.filter(w=>w.kind==='institution').map(w=>w.institution);
 const mandates=a.mandates.filter(m=>m.until>g.month).concat(mandateAwards);
 const prior=sum(a.mandates,o=>o.assets),institutional=sum(mandates,o=>o.assets);
 const incoming=sum(mandateAwards,o=>o.assets),expiring=max(0,prior+incoming-institutional);
 const deposits=sum(g.districts,d=>d.deposits[b.id]||0)+Nation.balance(b);
 const fromHouseholds=min(deposits,24e6)*.026;
 const rookies=junior*1.25e6,professionals=senior*4.6e6;
 // The legacy personal portfolio excludes principal committed to fixed mandates.
 // Service capacity is not a source of new money. Family-office bankers
 // and digital advisers still need a pool of reachable households and firms.
 const reachable=r.owned*1.35+r.found+r.branch.finds+min(48e6,senior*10e6+junior*3e6);
 const maxFlow=max(0,min(r.capacity+t.capacity,reachable)-r.assets-t.bought);
 r.mix.trusts+=prior;r.rows.trusts.assets+=prior;r.assets+=prior;
 const approach=bound((b.rep+b.trust)/150,.25,1.3);
 const flow=n=>round(max(0,min(n*approach*bound(1+performance*6,.25,1.8),space)));
 let space=maxFlow,added=0,left=0,earned=0,heirs=0;
 function change(key,inflow,outflow=0,rate){
   const row=r.rows[key],add=round(inflow),loss=round(bound(outflow,0,row.assets));
   row.assets+=add-loss;row.added+=add;row.left+=loss;
   r.assets+=add-loss;r.mix[key]=row.assets;r.gathered+=add;r.out+=loss;
   added+=add;left+=loss;space=max(0,space-add);
   earned+=round((add-loss)*(rate??row.fee)/240000);
 }
 // Workplaces have their own matching engine. Institutions sit inside trusts.
 change('trusts',incoming,expiring,0);
 const run=t.left?min(1,(t.left==='senior'?.24:.12)/max(1,a.junior+a.senior)):0;
 const flight=Events49.pressure(b,'wealth');
 change('owners',t.bought,run*r.mix.owners);
 change('households',flow(rookies+(q.robo?fromHouseholds:0)),run*r.mix.households,q.robo?32:undefined);
 const rich=senior&&q.family?min(3.4e6,r.owned*.027):0;
 change('private',flow(professionals+rich),run*r.mix.private);
 if(q.estates){
   heirs=min(r.rows.trusts.left-expiring+round(r.rows.private.left*.65),round((r.mix.private+r.mix.trusts-institutional)*.002));
   heirs=max(0,heirs);change('trusts',heirs+flow(min(780000,r.mix.private*.015)));
 }
 const publicBase=max(0,r.assets-r.mix.workplace-institutional);
 const pool=(key,share,pace)=>{
   if(!q[key])return 0;
   const changed=round(min(publicBase*share,max(0,a[key]*(1+performance*2-flight*.4)+publicBase*pace)));
   const invested=max(0,changed-a[key]);
   if(invested)change('households',flow(invested*.32),0,key==='etf'?14:49);
   else if(a[key]>changed)change('households',0,(a[key]-changed)*.18);
   return changed;
 };
 const fund=pool('fund',.34,.027),etf=pool('etf',.28,.041);
 const assetFee=round((fund*24+etf*9)/120000);
 const special=sum(mandates,m=>round(m.assets*m.fee/120000));
 const fees=earned+assetFee+special;
 const payroll=junior*options.junior[1]+senior*options.senior[1];
 const overhead=payroll+sum(['robo','family','estates','fund','etf'],k=>q[k]?options[k][1]:0)+(q.retain?850*(junior+senior):0)
   +max(0,junior+senior-a.junior-a.senior-t.acquired)*2800;
 r.capacity+=t.capacity+institutional;r.potential+=added+prior;r.clientFees+=earned+special;
 if(t.capacity&&r.limit.includes('no advisers'))r.limit=[r.assets>=r.capacity?'adviser capacity':'client pool'];
 World49.attribute(r,{fees,overhead},'advice');
 return {fees,overhead,senior,junior,bought:t.bought,acquired:t.acquired,mandates,institutional,heirs,performance,added,left,departed:t.left,fund,etf,payroll,assetFee,special};
}
function commit(g,b,r,ctx){
 const x=b.private.world,q=x.settings.advice;
 x.advisory={junior:r.junior,senior:r.senior,performance:r.performance,fund:r.fund,etf:r.etf,mandates:r.mandates,leaving:''};
 if(r.acquired){q.senior=min(2000,q.senior+r.acquired);ctx.log('Your new practice retained '+money(r.bought)+' in managed accounts and a senior adviser.',b.id,'deal')}
 if(r.departed)ctx.log('A '+r.departed+' adviser left. Wealth withdrawals totaled '+money(r.left)+'.',b.id,'risk');
 if(r.heirs>10000)ctx.log('Estate planning kept '+money(r.heirs)+' with heirs this month.',b.id,'deal');
}
function beforeMove(g,banks,ctx){
 for(const [k,d] of Object.entries(g.world.institutions))if(d<=g.month+1)delete g.world.institutions[k];
 for(const b of banks){
   const x=b.private.world,a=x.advisory;
   if(!a.senior&&!a.junior||x.settings.advice.retain)continue;
   if(ctx.rng()<bound(.012+(70-b.trust)*.001+(65-b.people.morale)*.0015,.004,.16)){
     a.leaving=a.senior&&(!a.junior||ctx.rng()>.45)?'senior':'junior';
     ctx.log('A '+a.leaving+' adviser plans to leave with clients. Fund retention before next close to keep the team.',b.id,'risk');
   }
 }
}
function ai(g,b,p){
 const a=b.private.world.advisory;
 if(b.distress||b.profit<34000||!a.leaving&&(g.month+Number(b.id.slice(1)))%6)return;
 const v=a.leaving?{retain:true}:b.style==='Premium'?{senior:min(18,1+floor(b.profit/145000)),family:true,estates:true,fund:true}:{junior:1,robo:true,etf:b.profit>110000};
 return {...p,world:{...p.world,advice:v}};
}
function transfer(g,a,b){
 const x=a.private.world.advisory,y=b.private.world.advisory;
 for(const k of ['junior','senior','fund','etf'])y[k]+=x[k];
 for(const k of ['junior','senior'])b.private.world.settings.advice[k]=min(2000,y[k]);
 y.mandates.push(...x.mandates);
}
root.Wealth49={config,options,team};
World49.register({id:'advice',init,upgrade(g,w){w.institutions??={}},validate,quote,commit,beforeMove,ai,transfer,
 prepare(g,b,x,v){if(v)Object.assign(x.settings.advice,v)}});
})(globalThis);
