/* Regional operating teams and amortizing branch portfolios. The branch owns
   the loan cohorts. The extension balance is their reconciled control total. */
(function(root){
'use strict';
const {max,min,round,floor}=Math,{plain,within,sum,bound,money}=World49;
const base={team:0,train:false,auto:false,lend:true,budget:180000,staffLimit:4};
const region=id=>Nation.stateFor(+id).region;
const wage=5400;
const config=(b,p,i)=>({...base,...b.private.world.settings.regional[i],...p?.world?.regional?.[i]});
function plan(b,p,i){
 const q=config(b,p,i),held=b.private.world.teams[i]||0;
 const offices=b.footprint.filter(site=>region(site)===i).length;
 const target=q.auto?min(q.staffLimit,offices*2):q.team;
 const next=max(0,held+bound(target-held,-6,6));
 return {...q,held,next,offices};
}
function validate(g,b,v,p){
 if(!plain(v,Nation.regions.map(r=>String(r.id))))return 'Choose a U.S. region.';
 let transfers=0;
 for(const k of Object.keys(v)){
   const r=plan(b,p,+k);
   if(!plain(v[k],[...Object.keys(base),'move'])||!within(r.team,0,500)||!within(r.staffLimit,0,500)||!within(r.budget,0,1e9)||!within(r.move??0,0,max(0,r.next-r.held))||[r.lend,r.auto,r.train].some(x=>typeof x!=='boolean'))return 'Check regional staffing and credit limits.';
   transfers+=r.move||0;
 }
 if(transfers&&p.hire!==-transfers)return 'Each transfer must release one home position. Restore the home assignment or clear the regional move.';
 return '';
}
function service(g,b,p,site){
 const i=region(site),z=plan(b,p,i),morale=bound(b.people.morale/72,.6,1.2);
 const staff=z.next/max(1,z.offices);
 const card=Scale48.book(b).cards;
 const leads=min(.08,max(0,card.accounts-card.home)/max(1,b.footprint.length)/18000);
 return bound(.84+min(.54,staff*.17)*morale*(1+.035*b.training+(z.train?.2:0))+leads,.72,1.5);
}
function lift(g,b,p,q){
 if(!g.world)return 1;
 const sites=b.footprint.filter(id=>q.reach==='nation'||q.reach==='region'&&region(id)===q.region||q.reach==='home'&&Nation.local(g.opts).some(c=>c.state===Nation.stateFor(id).id));
 return 1+min(.45,sum(sites,id=>service(g,b,p,id)*.038));
}
function merge(to,from){
 if(!from.loans)return;
 to.loans??={};Products.add(to.loans,from.loans);
}
const products=['mortgage','consumer','business'];
function bookTotal(z){return sum(products,k=>z?.[k]?.principal||0)}
function quote(g,b,v,rows,room,actual,p,prior){
 const x=b.private.world,opened=b.private.nation.last?.month===g.month;
 const offices=opened?b.private.nation.offices:Nation.schedule(g,b,p).offices;
 const data=Nation.regions.map(({id})=>{
   const q=plan(b,p,id),move=v?.[id]?.move||0;
   const cost=q.next*(wage+(q.train?550:0))+max(0,q.next-q.held-move)*3500+max(0,q.held-q.next)*5000;
   return {team:q.next,cost,accounts:0,deposits:0,newLoans:0,interest:0,losses:0,loans:0,byType:{mortgage:0,consumer:0,business:0}};
 });
 let principal=0,fresh=0,interest=0,losses=0,opening=0;
 const details={},byType={mortgage:0,consumer:0,business:0};
 const rate=Econ.control(b,p).loanRate;
 for(const [id,o] of Object.entries(offices)){
   const i=region(id),mgr=plan(b,p,i),t=data[i],r=g.world.regions[i],source=b.private.nation.offices[id]?.loans||{};
   const stress=max(0,(100-r.jobs)*.65+(100-r.housing)*.35),income=Nation.economy(g,Nation.stateFor(+id).id).demand;
   const st={...b,private:{book:{local:source}}};
   const collected=Products.run({id:'local',stress,loans:{}},st,World49.slump(g.world),Strategy.credit(g)*(mgr.train?.84:1));
   const next=collected.next,old=bookTotal(source);
   opening+=old;
   const target=o.deposits*.65*service(g,b,p,id)*bound(income/100,.55,1.3)*bound(1-(rate-g.baseRate-4)*.1,.3,1.3);
   const draw=mgr.lend&&b.compliance<80?max(0,floor(min(room-fresh,mgr.budget-t.newLoans,(target-collected.remaining)*.11,42000+mgr.next*73000))):0;
   const split=Econ.divide(draw,[50*r.housing/100,22,28*r.jobs/100]);
   const added={};
   for(const [j,k] of products.entries()){
     const amount=split[j],coupon=max(2,rate+Products.loans[k][1]+(mgr.train?-.1:0));
     if(amount)added[k]={principal:amount,rate:coupon,late:0,cohorts:[[amount,coupon,[120,48,42][j],50]]};
   }
   Products.add(next,added);
   for(const k of products){
     t.byType[k]+=next[k].principal;byType[k]+=next[k].principal;
     // Fold nearby vintages to keep the portable save compact.
     const line=next[k],parts=line.cohorts;
     if(parts?.length>12){
       const head=parts.splice(0,4),n=sum(head,a=>a[0]);
       if(n)parts.unshift([n,sum(head,a=>a[0]*a[1])/n,max(1,round(sum(head,a=>a[0]*a[2])/n)),50]);
     }
   }
   t.accounts+=o.accounts;t.deposits+=o.deposits;
   t.newLoans+=draw;t.interest+=collected.interest;t.losses+=collected.loss;t.loans+=bookTotal(next);
   principal+=bookTotal(next);fresh+=draw;interest+=collected.interest;losses+=collected.loss;
   details[id]=Object.fromEntries(products.map(k=>[k,next[k]]));
 }
 const sold=max(0,prior.loans-opening);
 return {loans:principal,overhead:sum(data,r=>r.cost),losses:losses+round(sold*.015),sold,interest,fresh,data,details,byType};
}
function commit(g,b,r,ctx){
 const x=b.private.world;
 for(const [id,book] of Object.entries(r.details))b.private.nation.offices[id].loans=book;
 delete r.details;
 x.teams=r.data.map(t=>t.team);
 if(r.fresh||r.sold)ctx.log('Regional lending · '+money(r.fresh)+' approved, '+money(r.interest)+' interest and '+money(r.losses)+' losses.'+(r.sold?' Closing branches sold '+money(r.sold)+' of loans at 98.5% of face.':''),b.id,'receipt');
}
function ai(g,b,p){
 const regional={};
 for(const i of new Set(b.footprint.map(region))){
   const weak=b.distress||Econ.capital(b)<10;
   regional[i]={auto:true,lend:!weak,budget:weak?0:250000,staffLimit:weak?0:b.profit>65000?3:b.profit>20000?1:0,train:!weak&&b.profit>90000};
 }
 return {...p,world:{...p.world,regional}};
}
function transfer(g,a,b){
 const src=a.private.world,dst=b.private.world;
 for(const r of Nation.regions)dst.teams[r.id]+=src.teams[r.id]||0;
 src.teams.fill(0);
}
root.Regions49={region,plan,config,service,lift,merge,bookTotal,wage,products};
World49.register({id:'regional',init(g,b,x){x.settings.regional??={};x.teams??=Nation.regions.map(()=>0)},
 validate,prepare(g,b,x,v){for(const [id,row] of Object.entries(v||{})){const {move,...q}=row;x.settings.regional[id]={...x.settings.regional[id],...q}}},
 quote,commit,ai,transfer});
})(globalThis);
