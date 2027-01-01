/* A bank has one district presence per market, any number of distinct site
   records, and an ordered list of funded projects. A draft never supplies
   completion, project prices or work already done. */
(function(root){
'use strict';
if(typeof module==='object'&&module.exports&&!root.NetworkOffice)require('./network-office.js');
const {min,max,round}=Math;
const offices={
 satellite:{bankers:2,name:'Satellite',build:65000,monthly:2300,retail:.17,commercial:3,time:1,load:.5,slots:0,desc:'A small foothold. Cheapest to open and run.'},
 retail:{bankers:4,name:'Full-service branch',build:180000,monthly:6200,retail:.53,commercial:12,time:2,load:1,slots:0,desc:'Strong household traffic and everyday service.'},
 commercial:{bankers:4,name:'Commercial hub',build:235000,monthly:8200,retail:.26,commercial:19,time:3,load:1.5,slots:4,desc:'Strongest company bids. Four extra service slots.'},
 digital:{bankers:3,name:'Digital studio',build:95000,monthly:3400,retail:.32,commercial:5,time:2,load:1.25,slots:1,desc:'Local reach only. Digital capability increases this studio’s household appeal. One extra business service slot.'},
 private:{bankers:3,name:'Wealth center',build:215000,monthly:7600,retail:.39,commercial:11,time:3,load:1.5,slots:1,desc:'Focus on advisory clients. Required for managed funds under classic research rules.'},
 flagship:{bankers:5,name:'Flagship',build:280000,monthly:9900,retail:.72,commercial:15,time:3,load:1.75,slots:3,desc:'Strong local reach. Three extra service slots and better retention.'},
 processing:{backOffice:true,bankers:3,name:'Loan processing center',build:90000,monthly:3000,retail:0,commercial:0,time:2,load:1,slots:0,desc:'Back office for the whole bank. Each Lending banker here adds one monthly loan slot. Operations adds one more with Lending present. No local sales.'},
 hq:{bankers:6,name:'Regional HQ',build:355000,monthly:13500,retail:.78,commercial:18,time:4,load:2,slots:5,desc:'Five service slots and 0.75 extra project capacity across the bank.'}
};
// Keep the original catalog enumerable for legacy menus and save viewers.
// Direct lookups also work for a center in an expansion save.
// A 4.8 center runs merchants by the thousand. Earlier campaigns count upgrades.
const about=(type,b)=>type==='payments'&&b?.private?.scale?'Runs 3,500 merchants anywhere, and 1,000 more for each banker. Each Business banker looks after four national brands. No local sales.':type==='private'&&b?.private?.scale?'With three bankers, finds clients worth $12 million and serves $27 million more. Also makes room for three company retirement plans.':(projects[type]||root.Econ.offices[type]).desc;
const payments={backOffice:true,bankers:3,name:'Payments Center',build:60000,monthly:1800,retail:0,commercial:0,time:2,load:1,slots:0,desc:'Serves all cities. Each Business banker supports four enhanced merchants. Each Operations banker screens eight for fraud. No local sales.'};
const classic={...offices},expanded={...offices,payments};
const catalog=g=>g?.opts?.boomtowns===true?expanded:classic;
Object.defineProperty(offices,'payments',{value:payments});
// Banker places are independent of company service slots and construction capacity.
const bankerCapacity=s=>(offices[s.type]?.bankers??3)+(s.level===2?2:0);
const projects={...expanded,
 advertising:{name:'Advertising campaign',build:85000,time:2,load:1,desc:'Add 50 household appeal points here for four months after completion and gain 2 reputation. A short ad here gives the same bonus and cannot stack.'},
 remediation:{name:'Compliance remediation',build:70000,time:2,load:1,desc:'Cut risk by 30 and attention by 20 at completion, after any exam that month.'}};
const valid=(set,k)=>typeof k==='string'&&Object.hasOwn(set,k);
const isOffice=k=>valid(offices,k);
const siteId=w=>w?.site||w?.district;
function init(b,g){
 if(g?.opts?.boomtowns===true&&b.private)root.Payments44?.init(b);
 if(g?.opts?.nation)b.townMarket=Nation.local(g.opts).findIndex(t=>t.small);
 if(g?.opts?.regionalCosts)b.regionalCosts=true;
 else if(g)delete b.regionalCosts;
 b.queue??=[];b.workSerial??=0;b.siteSerial??=0;
 b.sites??={};b.facilities??={};
 for(const [id,s] of Object.entries(b.sites)){s.district??=id;b.facilities[id]??='retail'}
 for(const d of b.branches)if(!Object.values(b.sites).some(s=>s.district===d)){
   b.sites[d]={district:d,age:3,level:1,condition:100};b.facilities[d]??='retail';
 }
}
const town=(b,d)=>b.townMarket>=0&&d&&Math.floor(Number(d.slice(1))/6)===b.townMarket;
const rentIndex=(b,d)=>round((b.regionalCosts?NetworkOffice.factors(d).rent:100)*(town(b,d)?.72:1));
const pricing=(b,d)=>b.regionalCosts||town(b,d)?{rentIndex:rentIndex(b,d)}:{};
function raw(b){
 return Object.entries(b.sites||{}).map(([id,s])=>({...s,...pricing(b,s.district||id),district:s.district||id,id,type:b.facilities[id]||'retail'}));
}
function projection(s,action){
 if(action==='expand')return {...s,level:2};
 if(action==='repair')return {...s,condition:100};
 return isOffice(action)?{...s,type:action,condition:100,age:0,level:1,fit:'',installing:false}:s;
}
function sites(b,p={}){
 let list=raw(b);
 if(p.branch){
   const target=list.find(x=>x.district===p.branch);
   if(target)list=list.filter(x=>x!==target);
   else if(b.instantBuild)list.push({...pricing(b,p.branch),id:p.branch,district:p.branch,type:p.office||'retail',age:0,level:1,condition:100});
 }
 if(p.refit){
   const id=siteId(p.refit);
   list=list.flatMap(s=>s.id!==id?[s]:p.refit.action==='close'?[]:[projection(s,p.refit.action)]);
 }
 const job=p.people?.office;
 if(job)for(const s of list)if(s.id===job.site){
   if(job.maintenance)s.maintenance=job.maintenance;
   if(job.upgrade){s.fit=job.upgrade;s.installing=true}
 }
 return list;
}
const customerFacing=s=>!offices[s.type]?.backOffice;
const hasFrontOffice=(b,d)=>Object.entries(b.sites).some(([id,s])=>s.district===d&&customerFacing({type:b.facilities[id]}));
const coverage=(b,p={})=>[...new Set(sites(b,p).map(x=>x.district))];
const site=(b,id,p={})=>sites(b,p).find(s=>s.id===id);
const resolve=(b,d,id)=>raw(b).find(s=>s.district===d&&(!id||s.id===id));
// At full condition, level 1 and maturity, before another local office
// discounts the weaker offer. Quotes and settlement use the same base.
const baseAppeal=(type,key,digital)=>offices[type][key]+(key==='retail'&&type==='digital'?digital*.0018:0);
const score=s=>(s.installing?.5:1)*(s.level===2?1.35:1)*(.5+.005*s.condition)*(.7+.1*min(3,s.age));
function appeal(b,d,key){
 let values=[];
 for(const [id,s] of Object.entries(b.sites)){
   if(s.district!==d)continue;
   const t=b.facilities[id];
   if(offices[t].backOffice)continue;
   values.push(baseAppeal(t,key,b.digital)*score(s));
 }
 const remote=!values.length&&key==='retail'?NetworkOffice.remoteAppeal(NetworkOffice.files(b)):0;
 return values.sort((x,y)=>y-x).reduce((a,n,i)=>a+n/(1+i),remote);
}
function branchPrice(b,p={},type='retail',district=p.branch){
 const def=projects[type],factor=b.regionalCosts?NetworkOffice.factors(district||'').build/100:1;
 return isOffice(type)?round(def.build*Strategy.effects(b,p).branchCost*factor*(town(b,district)?.70:1)):def.build;
}
function refitCost(b,id,action,p={}){
 if(action==='close')return 0;
 if(action==='expand')return round(branchPrice(b,p,b.facilities[id],b.sites[id].district)*.55);
 if(action==='repair')return round(7500+(100-b.sites[id].condition)*650);
 return round(branchPrice(b,p,action,b.sites[id].district)*.6*(Strategy.effects(b,p).conversion??1));
}
const newRent=(b,type,d)=>round(offices[type].monthly*rentIndex(b,d)/100);
const monthly=s=>round(offices[s.type].monthly*(s.level===2?1.25:1)*(s.rentIndex||100)/100)
 +(s.maintenance==='full'?750:s.maintenance==='defer'?-450:0)
 +(s.fit==='suite'?1450:s.fit==='automation'&&!s.installing?-1200:0);
const sync=b=>{b.branches=coverage(b)};
function install(b,d,type,record,suggested){
 let id=suggested||d;
 while(b.sites[id])id=d+'-'+b.id+'-'+(++b.siteSerial);
 b.sites[id]=record?{...record,district:d}:{district:d,age:0,level:1,condition:100};b.facilities[id]=type;
 return id;
}
function erase(b,id){delete b.sites[id];delete b.facilities[id]}
function change(b,p){
 if(!p.branch&&!p.refit&&!p.people?.office)return;
 const list=sites(b,p);
 b.sites={};b.facilities={};
 for(const {id,type,rentIndex,...s} of list){b.sites[id]=s;b.facilities[id]=type}
 sync(b);
}
function age(b){
 for(const s of Object.values(b.sites)){
   s.age++;
   if(s.installing)delete s.installing;
   if(s.age%3===0)s.condition=max(30,min(100,s.condition+(s.maintenance==='full'?1:s.maintenance==='defer'?-5:-2)));
 }
}
const limit=3;
function count(b,d){return raw(b).filter(s=>s.district===d).length+(b.queue||[]).filter(j=>j.district===d&&isOffice(j.type)).length}
function draft(b,p={}){
 const items=p.works??(b.queue||[]).map(j=>({id:j.id,paused:j.paused}));
 // Legacy queued plans with a district order use the new scheduler as well.
 if(p.branch&&!b.branches.includes(p.branch)&&!b.instantBuild)
   return [...items,{type:p.office||'retail',district:p.branch}];
 return items;
}
function cost(b,p={}){
 let total=p.refit?refitCost(b,siteId(p.refit),p.refit.action,p):0;
 if(b.instantBuild&&p.branch&&!b.branches.includes(p.branch))total+=branchPrice(b,p,p.office);
 for(const j of draft(b,p))if(!j.id)total+=branchPrice(b,p,j.type,j.district);
 return total+NetworkOffice.cost(b,p);
}
function validate(g,b,p){
 if(g.opts.boomtowns!==true&&(p.office==='payments'||p.refit?.action==='payments'||
    Array.isArray(p.works)&&p.works.some(j=>j?.type==='payments')))return 'Payments Centers require Boomtowns.';
 const platformIssue=NetworkOffice.validate(g,b,p);
 if(platformIssue)return platformIssue;
 const restriction=d=>{
   const q=NetworkOffice.market(g,d);
   return q.available?'':'New offices in this district open for construction in month '+q.opens+'. Remote business stays available.';
 };
 if(g.opts.staged&&p.branch&&!b.branches.includes(p.branch)&&restriction(p.branch))return restriction(p.branch);
 const w=p.refit;
 if(w!==undefined){
   const s=w&&site(b,siteId(w));
   if(!s||w.district!==s.district||(!['expand','repair','close'].includes(w.action)&&!isOffice(w.action)))return 'Choose work at an existing office.';
   if(p.branch)return 'Choose one office change per month.';
   if(w.action===s.type||w.action==='expand'&&s.level>=2||w.action==='repair'&&s.condition===100)return 'This office does not need that work.';
 }
 if(p.branch&&typeof p.branch!=='string'||p.works!==undefined&&(!Array.isArray(p.works)||p.works.length>512))return 'Choose a valid construction queue.';
 const orders=draft(b,p),seen=new Set(),used={};
 for(const s of sites(b,p))used[s.district]=(used[s.district]||0)+1;
 let newBuild=false;
 for(const j of orders){
   if(!j||typeof j!=='object'||Array.isArray(j)||j.paused!==undefined&&typeof j.paused!=='boolean')return 'Check your project orders.';
   const existing=j.id!==undefined;
   if(Object.keys(j).some(k=>!(existing?['id','paused']:['type','district','paused']).includes(k)))return 'Unsupported project setting.';
   const old=existing?b.queue.find(t=>t.id===j.id):null;
   if(existing&&(!old||seen.has(j.id)))return 'This project is missing or repeated.';
   if(old)seen.add(j.id);
   const item=old||j;
   if(!valid(projects,item.type)||!g.districts.some(d=>d.id===item.district))return 'Choose a valid project and district.';
   if(isOffice(item.type)){
     used[item.district]=(used[item.district]||0)+1;
     if(!old&&g.opts.staged&&restriction(item.district))return restriction(item.district);
     if(!old)newBuild=true;
   }
 }
 if(b.instantBuild&&p.branch&&!b.branches.includes(p.branch)&&used[p.branch]>limit)return 'Up to three offices per district, including construction.';
 for(const j of orders)if(!j.id&&isOffice(j.type)&&used[j.district]>limit)return 'Up to three offices per district, including construction.';
 if(orders.filter(i=>!i.id).length>3*g.districts.length+2)return 'Choose fewer new projects.';
 for(const type of ['advertising','remediation'])if(orders.filter(i=>!i.id&&i.type===type).length&&orders.filter(i=>(i.type||b.queue.find(t=>t.id===i.id)?.type)===type).length>1)return 'That initiative is already scheduled.';
 if(newBuild||w&&!['close','repair'].includes(w.action)){
   if(b.controls.restrictions||p.aid)return 'Expansion is paused during board supervision.';
   if(g.opts.nation){
     const reason=Government47.blocked(g,b);
     if(reason)return reason;
   }
   if(Econ.capital(b)<8||Econ.riskReport(g,b,p).base>=85)return 'New offices suspended until capital and compliance recover.';
 }
 return '';
}
function capacity(b,p={}){
 const team=People.effects(b,p),ops=People.counts(b,p).operations;
 const hq=sites(b,p).filter(s=>s.type==='hq').length;
 const base=max(1.5,round(100*(1.5+ops*2*(team.productivity??1)+(team.capacity||0)+hq*.75+(Strategy.effects(b,p).execution||0)-(p.people?.office?.upgrade ? .5 : 0)))/100);
 return max(0,base-NetworkOffice.load(b,p));
}
function schedule(b,p={}){
 const list=draft(b,p).map(x=>{
   const old=x.id&&b.queue.find(j=>j.id===x.id);
   return old?{...old,paused:!!x.paused}:{type:x.type,district:x.district,progress:0,paid:branchPrice(b,p,x.type,x.district),paused:!!x.paused};
 });
 const cap=capacity(b,p),frozen=!!(p.aid||b.controls.restrictions||Econ.capital(b)<8||min(100,b.compliance+(Council.answer(b,p).risk||0))-(Econ.remedies[p.invest==='audit'?'audit':p.remedy]?.points||0)>=85);
 let room=cap;
 for(const j of list){
   const def=projects[j.type];
   j.wait=j.paused?'Paused':isOffice(j.type)&&frozen?'Restricted':room+1e-8<def.load?'Waiting for capacity':'';
   if(!j.wait)room-=def.load;
 }
 return {cap,used:round((cap-room)*100)/100,list};
}
function stage(b,p,ctx){
 const {list,cap,used}=schedule(b,p),removed=b.queue.filter(j=>!list.some(t=>t.id===j.id));
 NetworkOffice.stage(b,p,ctx);
 if(b.private?.group)b.private.group.spare=max(0,cap-used);
 for(const j of removed)ctx?.log('Cancelled '+projects[j.type].name+'. Construction costs were already committed.',b.id,'project');
 b.queue=list.map(j=>({...j,id:j.id||b.id+'q'+(++b.workSerial)}));
}
function finish(g,b,ctx){
 NetworkOffice.finish(b,ctx);
 const kept=[],name=d=>g.districts.find(r=>r.id===d)?.name;
 for(const j of b.queue){
   const def=projects[j.type];
   if(j.wait){kept.push(j);continue}
   j.progress=b.instantBuild&&isOffice(j.type)?def.time:j.progress+1;
   if(j.progress<def.time){kept.push(j);ctx?.log(def.name+' · '+name(j.district)+' reached '+j.progress+' / '+def.time+' months.',b.id,'project');continue}
   if(isOffice(j.type)){
     install(b,j.district,j.type,null,j.district+'-'+b.id+'-'+(++b.siteSerial));
     ctx?.log(b.name+' opened a '+def.name.toLowerCase()+' in '+name(j.district)+'.');
   }else if(j.type==='advertising'){
     b.controls.campaign={district:j.district,left:4};b.rep=min(100,b.rep+2);
     ctx?.log('Advertising launched in '+name(j.district)+' for four months.',b.id,'project');
   }else{
     b.compliance=max(0,b.compliance-30);b.controls.attention=max(0,b.controls.attention-20);
     ctx?.log('Remediation completed. Compliance risk fell by up to 30 and attention by up to 20.',b.id,'risk');
   }
 }
 b.queue=kept;sync(b);
}
function transfer(a,b,lot,q){
 const whole=lot.type==='bank',single=resolve(a,lot.district,lot.site);
 q.siteMap={};
 for(const s of raw(a))if(whole||s.id===single?.id){
   const target=install(b,s.district,s.type,a.sites[s.id],s.id);
   q.siteMap[s.id]=target;
   if(!whole)q.newSite=target;
   erase(a,s.id);
 }
 if(whole){NetworkOffice.transfer(a,b);root.Payments44?.transfer(a,b);b.queue.push(...a.queue);a.queue=[]}
 sync(a);sync(b);
}
root.Works={about,baseAppeal,init,offices,catalog,customerFacing,hasFrontOffice,projects,bankerCapacity,branchPrice,newRent,refitCost,siteId,sites,site,resolve,monthly,coverage,appeal,score,age,change,transfer,isOffice,limit,count,draft,cost,validate,capacity,schedule,stage,finish};
})(globalThis);
