const assert=require('node:assert/strict');
for(const module of ['economy','industry','core'])require('../src/'+module+'.js');
const sum=values=>values.reduce((s,x)=>s+x,0);
const nation=process.argv.includes('--nation');
if(nation)require('../src/storage.js');
const divisions=nation||process.argv.includes('--divisions'),expanded=divisions||process.argv.includes('--expanded');
const rules=expanded?{boomtowns:true,mainStreet:true,groups:true,divisions,nation}:{};
for(const [cities,banks,length] of nation?[[1,3,240],[2,8,120],[4,16,120]]:expanded?[[1,3,120],[2,8,60],[4,16,60]]:[[1,3,120],[2,8,120],[4,16,240]]){
 let g=BW.create({...rules,goals:[],duration:0,cities,banks,maxBanks:Math.min(banks+2,16),governance:'full',hostile:true}),ms=[];
 for(let n=0;n<length&&!g.over;n++){
   const player=g.players[0],plan=player.bank?{}:{industry:[]};
   if(divisions&&player.bank){
     const h=g.banks.find(b=>b.id===player.bank).private.group;
     if(n===0)Object.assign(plan,{industry:[{type:'agency'},{type:'brokerage'}],affiliates:{mode:'auto'},commerce:{priority:'shops'}});
     else if(n===1)plan.industry=[
       {type:'outreach',kind:'Property',mode:'underwrite',policy:{producers:1,treaty:'half',adjusters:1}},
       {type:'rebalance',kind:'Growth',buffer:25,custody:'independent',fee:'Standard',retirement:true,strategy:{team:1,focus:'workplace'}}
     ];
     else if(h.agency&&h.brokerage&&n%12===11&&!BW.validate(g,player.id,{industry:[{type:'renew'}]}))plan.industry=[{type:'renew'}];
   }
   if(nation&&player.bank&&n===0)Object.assign(plan,{
     cashOps:{0:{checks:1}},lobbyLimit:3000,lobbying:[{area:'US',stance:'oppose',spend:1000,vote:3}],
     nation:{reach:'nation',advert:'region'},network:[{type:'hq',site:0}],
     regions:{0:{mode:'either',minimum:5000,budget:90000}},
     rights:[{brand:0,side:'card',tier:'priority'}]
   });
   const start=performance.now();g=BW.settle(g,{p0:plan});ms.push(performance.now()-start);
   if(player.bank&&g.banks.find(b=>b.id===player.bank)?.active){
     const saved=g.banks.find(b=>b.id===player.bank).private.outlooks.at(-1);
     assert.equal(saved.month,g.month-1);
     if(divisions){
       for(const field of ['payments','cards','advice',...(nation?['network']:[])]){
         assert(Number.isSafeInteger(saved.businesses[field]));
         assert(Number.isSafeInteger(saved.closed[field]));
       }
     }
     assert.ok(Number.isFinite(saved.expected[0].cash)&&Number.isFinite(saved.downside[0].capital));
   }
   for(const b of g.banks.filter(b=>b.active)){
     assert.equal(b.cash+b.securities+b.loans,b.equity+b.deposits+b.debt);
     if(divisions){
       const h=b.private.group,s=b.private.payments.last,r=b.products.statement;
       if(s?.month===g.month-1){
         const v=Commerce46.combine(s);
         assert.equal(v.network,s.issuerPaid+s.otherNetwork);
         assert.equal(v.net,v.gross-v.network-v.equipment-v.chargebacks-(v.guarantees||0)-s.centerCost-s.purchases-s.payroll);
         assert.equal(v.volume,s.matched+s.outsideVolume);
       }
       if(r?.affiliate)assert.equal(r.interchange,r.localInterchange+r.outsideInterchange);
       if(nation){
         // A charter or transfer can change the book after the statement closes.
         if(r)assert.equal(r.closing,r.opening+r.financed-r.paid-r.refund-r.loss);
         const x=b.private.nation,q=x.last;
         assert.equal(Object.keys(g.national.government.rules).length,51);
         if(q?.processing){
           const {cost,handling,fixed,payroll,vendor,saving,baseline}=q.processing;
           assert.equal(cost,handling+fixed+payroll+vendor);assert.equal(saving,baseline-cost);
           assert.equal(q.government.total,q.government.branchFee+q.government.deposit+q.government.disclosures);
           assert(q.supervision<=q.operations);
         }
         for(const v of Object.values(x.centers))for(const key of CashOps47.keys)assert(Number.isInteger(v[key])&&v[key]>=0&&v[key]<=6);
         const domestic=sum(g.districts.map(d=>b.private.book[d.id]?.cards?.principal||0));
         assert.equal(b.household.cards||0,Nation.remoteDebt(b)+domestic);
         assert(Nation.away(b.products)<=b.products.accounts);
         assert.deepEqual(b.footprint,Object.keys(b.private.nation.offices).map(Number));
         if(s?.national){
           assert(s.enhanced+s.shops.slots+s.national.used<=s.capacity);
           assert(s.screened+s.shops.checks+s.national.screened<=s.screening);
         }
       }
       if(h.agency)assert(h.agency.cash>=h.agency.reserve&&h.agency.reserve>=0);
       if(h.brokerage){
         const m=h.brokerage,client=Industry.groupStats(g,b).client;
         assert(m.pensions+m.trusts+m.privateAssets+m.rollovers+m.departing<=client);
       }
     }
     assert.equal(b.deposits,(nation?Nation.balance(b):0)+sum(g.companies.filter(c=>c.deposit===b.id).map(c=>c.cash))+sum(g.districts.map(d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0))));
     assert.equal(b.loans,(nation?Nation.remoteDebt(b):0)+sum(g.loans.filter(l=>l.bank===b.id).map(l=>l.principal))+sum(g.districts.map(d=>d.loans[b.id]||0)));
   }
 }
 if(nation){
   const json=JSON.stringify({type:'BW4',game:g,pid:'p0',plan:{},locks:{}});
   const packed=BWStorage.pack(json);
   assert.equal(BWStorage.unpack(packed),json);
   assert.equal(g.month-1,length);
   console.log('Autosave round trip',Math.round(packed.length*2/1024)+' KiB UTF-16',
     g.players[0].career.map(v=>v.reason+' M'+v.to).join(', ')||'original seat');
 }
 ms.sort((a,b)=>a-b);
 console.log(cities*6+' districts',banks+' banks',g.month-1+' months',Math.round(ms[Math.floor(.95*ms.length)])+'ms p95',Math.round(JSON.stringify(g).length/1024)+'KiB save',Math.round(JSON.stringify(BW.view(g,'p0')).length/1024)+'KiB per-seat view',g.players[0].bank);
}
