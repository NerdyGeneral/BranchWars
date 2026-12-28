// Same scenarios and starting positions as the 4.2 audit. The human submits an empty plan.
'use strict';
const path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
for(const f of ['economy','industry','core'])require(path.join(root,'src',f+'.js'));
for(const productRules of ['open','classic']){
 const totals={completed:0,bothResearched:0,bothTrained:0,bothSwitched:0,surviving:0,positiveEarnings:0,bankMonths:0,withResearch:0,withSpecialist:0};
 for(let seed=4167;seed<=4172;seed++){
   let g=BW.create({seed,banks:3,maxBanks:3,productRules,contest:'classic',duration:60});
   const rivals=g.banks.slice(1).map(b=>({id:b.id,retail:b.products.retail,business:b.products.business}));
   let months=0;
   for(;months<36&&!g.over;months++){
     g=BW.settle(g,{p0:{}});
     for(const r of rivals){
       const b=g.banks.find(b=>b.id===r.id);
       if(!b?.active)continue;
       totals.bankMonths++;
       if(Object.values(b.strategy.research).some(q=>q.paid>0)){r.research=true;totals.withResearch++}
       if(b.people.roster.some(x=>x.skill)){r.training=true;totals.withSpecialist++}
       if(b.products.retail!==r.retail||b.products.business!==r.business)r.switched=true;
     }
   }
   if(months===36)totals.completed++;
   if(rivals.every(r=>r.research))totals.bothResearched++;
   if(rivals.every(r=>r.training))totals.bothTrained++;
   if(rivals.every(r=>r.switched))totals.bothSwitched++;
   for(const r of rivals){
     const b=g.banks.find(b=>b.id===r.id);
     if(b?.active){totals.surviving++;if(b.earnings>0)totals.positiveEarnings++}
   }
 }
 console.log(productRules,totals);
}
