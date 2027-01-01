/* A home city shares its six districts with the existing map. Other cities
   use a compact civic ledger while there are branches or contracts there. */
(function(root){
'use strict';
const {min,max,round,floor}=Math,{sum,bound,money,plain,within}=World49;
const home=g=>Nation.local(g.opts).map(t=>t.id);
const access=(g,b)=>[...new Set([...home(g),...b.footprint.map(id=>Nation.cityFor(id).id)])];
const scale=(g,town)=>{const t=g.world?.towns?.[town];return t?bound(t.people/t.base,.7,1.6):1};
function upgrade(g,w){
 const towns=w.towns??={},ids=home(g);
 w.proposals??=[];
 for(const b of g.banks)if(b.active)for(const id of b.footprint||[])ids.push(Nation.cityFor(id).id);
 for(const id of new Set(ids)){
   if(towns[id])continue;
   const info=Nation.cities[id],index=home(g).indexOf(id),districts=g.districts.filter(d=>d.city===index);
   const people=index>=0?sum(districts,d=>d.population):info.small?4200:10000+id%8*700;
   towns[id]={id,people,base:people,homes:round(people*.94),jobs:round(people*.49),budget:round(people*39),
     farms:info.small,work:0,construction:0,shortage:'Housing',class:info.small?'Town':'City',late:0};
 }
}
function validate(g,b,z){
 if(!plain(z,['town','district'])||!home(g).includes(z.town)||!within(z.district,0,5))return 'Choose a home city and project district.';
 if(g.world.proposals.some(q=>q.sponsor===b.id))return 'Wait for your previous project to come to a vote.';
 return b.cash<3000?'A proposal costs $3,000.':'';
}
function publicLots(g,b){
 const a=[],ids=access(g,b),m=g.month;
 const entries=[...ids.map(id=>({id,name:Nation.cities[id].name,scope:'city'})),...[...new Set(ids.map(id=>Nation.cities[id].state))].map(id=>({id,name:Nation.states[id].name,scope:'state'}))];
 for(const {id,name,scope} of entries){
   const factor=scope==='city'?1:3;
   const type=['deposit','payroll','bond','loan'][(id+floor((m-1)/2)+(factor===3?1:0))%4];
   const amount=(type==='payroll'?120:120000+id%6*18000)*factor;
   const term=type==='deposit'?2:type==='payroll'?0:6;
   const title={deposit:'Treasury deposits',payroll:'Public payroll',bond:'Municipal bond',loan:'Public loan'}[type];
   const cost=['loan','bond'].includes(type)?amount:0;
   const town=scope==='city'?id:ids.find(i=>Nation.cities[i].state===id);
   const key='civic-'+scope+'-'+id+'-'+type;
   if(b.private.world.civic.some(c=>c.id===key&&c.until>m))continue;
   a.push({id:key,name:name+' · '+title,town,scope,type,amount,cost,price:0,value:type==='payroll'?amount*4:round(amount*(type==='deposit'?.002:.005)),
    detail:(type==='payroll'?amount+' workers':money(amount))+' · 12 months',terms:{rate:term},label:'Bid fee $',
    fields:[['rate',type==='payroll'?'Fee discount %':'Annual rate %',0,12,.25]],rank:t=>type==='deposit'?t.rate*3:-t.rate*2});
 }
 return a;
}
function checkRate(g,b,o,v){
 return !Number.isFinite(v.rate)||v.rate<0||v.rate>12||!Number.isInteger(v.rate*4)?'Set a rate in quarter points up to 12%.':'';
}
function civic(g,b,o,v){
 return {town:o.town,scope:o.scope,type:o.type,amount:o.amount,rate:v.rate,until:g.month+12};
}
function projectLots(g,b){
 const a=[],ids=home(g);
 for(const id of access(g,b)){
   const t=g.world.towns[id];if(!t)continue;
   const city=ids.indexOf(id),name=Nation.cities[id].name,roundNo=floor((g.month-1)/3);
   const choices=city<0?[0]:[(id+roundNo)%6,(id+roundNo+3)%6];
   for(const q of g.world.proposals.filter(q=>q.town===id))if(!choices.includes(q.district))choices.push(q.district);
   for(const i of choices){
     const item=city>=0?Development.offer(g,city,i,roundNo):{name:t.shortage==='Housing'?'Apartments':'Workshop',amount:150000,months:3,jobs:12};
     const key='build-'+id+'-'+i;
     if(city>=0&&(!item.company||g.development.projects.some(z=>z.district===item.district&&(z.status==='building'||z.completion>g.month-4))))continue;
     if(t.next?.[key]>g.month)continue;
     const own=g.world.proposals.find(q=>q.town===id&&q.district===i);
     a.push({id:key,name:name+' · '+item.name,town:id,city,item,cost:item.amount,value:round(item.amount*.006),price:0,
       detail:money(item.amount)+' · '+item.jobs+' jobs · '+item.months+' months'+(own?' · proposed by '+g.banks.find(b=>b.id===own.sponsor)?.name:''),
       label:'Community gift $',terms:{rate:7.5,share:b.private.world.partner?.until>=g.month?50:100},fields:[['rate','Loan %',0,12,.25],['share','Share %',10,100,10]],
       rank:t=>12-t.rate*3+min(25,t.price/1000)});
   }
 }
 return a;
}
function project(g,b,o,v,share,ctx){
 const t=g.world.towns[o.town],part=round(o.cost*share/100),x=b.private.world;
 t.budget+=v.price;
 (t.next??={})[o.id]=g.month+6;
 x.impact[t.id]??={jobs:0,homes:0,loans:0,gifts:0};
 const report=x.impact[t.id];report.loans+=part;report.gifts+=v.price;
 if(o.city<0){
   t.work+=round(o.item.jobs*share/100);report.jobs+=round(o.item.jobs*share/100);t.construction+=part;
   return {town:t.id,amount:part,rate:v.rate,type:'loan',until:g.month+36};
 }
 const offer=o.item,c=g.companies.find(z=>z.id===offer.company);
 const loan=Econ.createLoan(g,b,c,part,v.rate,36);loan.projectCity=o.city;
 const projects=g.development.projects;
 let q=projects.find(a=>a.key===o.id&&a.opened===g.month);
 if(!q){
   q={...offer,key:o.id,id:'project-'+loan.id,loan:loan.id,syndicate:[],financier:b.id,opened:g.month,
     completion:null,status:'building',left:offer.months,escrow:0,financed:0,funders:[]};
   projects.push(q);
 }
 q.syndicate.push(loan.id);q.funders.push({bank:b.id,share});q.financed+=share;
 q.jobs=max(1,round(offer.jobs*q.financed/100));
 q.escrow=offer.launch?min(q.jobs*9000,round(offer.amount*q.financed/100)):0;
 const supplier=g.companies.find(z=>z.id===c.supplier);
 if(supplier&&supplier.status!=='Closed')supplier.bonus+=round(part*.75);
 if(share<100)ctx.log('Shared project · '+b.name+' funded '+share+'% of '+o.name+'. Unfunded work is scaled back.',null,'development');
 return {town:t.id,amount:part,type:'project'};
}
function opened(g,q){
 const id=home(g)[q.city],t=g.world.towns[id];
 const homes=q.kind==='residential'&&!q.renew?q.jobs*12:0;
 t.homes+=homes;t.work+=q.jobs;
 for(const r of q.funders||[]){
   const impact=g.banks.find(z=>z.id===r.bank)?.private?.world?.impact?.[id];
   if(impact){impact.jobs+=round(q.jobs*r.share/q.financed);impact.homes+=round(homes*r.share/q.financed)}
 }
}
function beforeMove(g,banks,ctx,push){
 const w=g.world,ids=home(g);
 w.proposals=w.proposals.filter(q=>q.due>g.month);
 for(const b of banks){
   const q=b.private.world.proposal;
   if(q){w.proposals.push({...q,due:g.month+3,sponsor:b.id});delete b.private.world.proposal}
 }
 for(const t of Object.values(w.towns)){
   const c=Nation.cities[t.id],r=w.regions[Nation.states[c.state].region],ds=g.districts.filter(d=>d.city===ids.indexOf(t.id));
   const prior=t.class;
   const base=ds.length?sum(ds,d=>d.population):round(t.people+bound((r.jobs-99)*.0007*t.people+t.work*.09,-50,65));
   t.people=bound(base,round(.6*t.base),round(1.75*t.base));
   t.jobs=round(t.people*.43*r.jobs/100+(ds.length?sum(ds,d=>d.jobs):t.work));
   t.homes+=round(max(0,t.people-t.homes)*.012);
   t.budget=round(bound(t.budget+t.jobs*12-t.people*5.7-t.homes*.6,-1e6,1e7));
   t.shortage=t.homes<t.people*.97?'Housing':t.jobs<t.people*.48?'Jobs':'Shops';
   t.late=t.budget<0||r.jobs<88?min(6,t.late+1):max(0,t.late-1);
   t.class=t.people>=14000?'Metro':t.people>=6500?'City':'Town';
   if(prior!==t.class)ctx.log(c.name+' is now a '+t.class.toLowerCase()+' with '+t.people+' households.',null,'development');
 }
 push.jobs+=min(.25,sum(Object.values(w.towns),t=>t.work)/5000);
}
// Loss of a contract moves customer cash and product referrals in this close.
function expand(g,banks,ctx){
 for(const c of g.companies.filter(z=>z.growth&&z.status!=='Closed')){
   const states=c.growth.states;
   if(!c.age||c.age%12||c.risk>45||c.cash<70000||states.length>=8)continue;
   let state=(states.at(-1)+1+Number(c.id.slice(1)))%50;
   while(states.includes(state))state=(state+1)%50;
   states.push(state);c.baseJobs+=4;c.growth.stage=states.length>=5?'National':'Multi-state';
   const provider=banks.find(b=>b.id===c.deposit);
   if(provider&&!Nation.local(g.opts).some(t=>t.state===state)&&!provider.footprint.some(id=>Nation.stateFor(id).id===state)&&provider.digital<68){
     for(const k of ['deposit','merchant','payroll','treasury'])if(c[k]===provider.id)c[k]=null;
     ctx.log(c.name+' outgrew your branch footprint in '+Nation.states[state].name+' and left your bank.',provider.id,'deal');
   }else ctx.log(c.name+' expanded to '+Nation.states[state].name+' · '+c.growth.stage+'.',null,'jobs');
 }
}
function family(g,b){
 const n=Scale48.customers(g,b),prev=b.private.world.family;
 const a=prev||{young:round(n*.23),owners:round(n*.56),retired:round(n*.21)};
 const graduate=round(a.young*.012),retire=round(a.owners*.005),out=round(a.retired*.009);
 const retired=min(n,max(0,a.retired+retire-out)),owners=min(n-retired,max(0,a.owners+graduate-retire));
 return {young:max(0,n-retired-owners),owners,retired,graduate,retire};
}
function quote(g,b,v,r,room,actual,p,prior){
 const x=b.private.world,contracts=x.civic.filter(a=>a.until>g.month).concat((x.awards||[]).filter(a=>a.kind==='civic'||a.kind==='project'&&a.type==='loan'));
 const families=family(g,b);
 let loans=0,deposits=0,fees=0,interest=0,losses=0,overhead=v?3000:0;
 for(const a of contracts){
   const t=g.world.towns[a.town],late=t.late>=2;
   if(a.type==='payroll'){fees+=late?0:round(a.amount*4*(1-a.rate/100));deposits+=a.amount*650}
   else if(a.type==='deposit'){deposits+=a.amount;overhead+=round(a.amount*(a.rate-b.policy.depositRate)/1200)}
   else{loans+=a.amount;interest+=late?0:round(a.amount*a.rate/1200);if(late)losses+=round(a.amount*.003)}
 }
 const season=(g.month-1)%12,farm=access(g,b).filter(id=>g.world.towns[id]?.farms).length;
 const harvest=bound(g.world.trade/100*(g.world.storm?.region!==undefined?.72:1),.45,1.6);
 const planting=season>=2&&season<=7?min((x.farmLoans||0)+room,farm*80000):0;
 const farmCash=season>=8?round(farm*130000*harvest):0;
 loans+=planting;deposits+=farmCash;interest+=round((x.farmLoans||0)*b.policy.loanRate/1200);
 return {contracts,families,loans,deposits,fees,interest,overhead,losses,planting,farmCash,harvest};
}
function commit(g,b,r,ctx){
 const x=b.private.world;x.civic=r.contracts;x.family=r.families;x.farmLoans=r.planting;
 if(r.farmCash&&g.month%12===9)ctx.log('Harvest receipts brought '+money(r.farmCash)+' back to your farm branches.',b.id,'deal');
}
Bids49.register('project','City projects',projectLots,(g,b,o,v)=>checkRate(g,b,o,v)||(!within(v.share,10,100)||v.share%10?'Choose a project share in steps of 10%.':!b.policy.lending?'Assign a lending banker.':''),project);
Bids49.register('civic','City & state',publicLots,checkRate,civic);
World49.register({id:'towns',upgrade,init(g,b,x){x.civic??=[];x.impact??={}},validate,
 prepare(g,b,x,v){if(v)x.proposal=v},quote,commit,beforeMove,
 transfer(g,a,b){const x=a.private.world,y=b.private.world;y.civic.push(...x.civic);y.farmLoans=(y.farmLoans||0)+(x.farmLoans||0);
 for(const [id,row] of Object.entries(x.impact)){if(!y.impact[id])y.impact[id]=row;else for(const k of Object.keys(row))y.impact[id][k]+=row[k]}}});
root.Towns49={home,expand,access,scale,opened,projectLots,publicLots,family};
})(globalThis);
