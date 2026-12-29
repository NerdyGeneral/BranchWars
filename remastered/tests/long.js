const assert=require('node:assert/strict');
for(const module of ['economy','industry','core'])require('../src/'+module+'.js');
const sum=values=>values.reduce((s,x)=>s+x,0);
const expanded=process.argv.includes('--expanded');
const rules=expanded?{boomtowns:true,mainStreet:true,groups:true}:{};
for(const [cities,banks,length] of expanded?[[1,3,120],[2,8,60],[4,16,60]]:[[1,3,120],[2,8,120],[4,16,240]]){
 let g=BW.create({...rules,goals:[],duration:0,cities,banks,maxBanks:Math.min(banks+2,16),governance:'full',hostile:true}),ms=[];
 for(let n=0;n<length&&!g.over;n++){
   const player=g.players[0],plan=player.bank?{}:{industry:[]};
   const start=performance.now();g=BW.settle(g,{p0:plan});ms.push(performance.now()-start);
   if(player.bank&&g.banks.find(b=>b.id===player.bank)?.active){
     const saved=g.banks.find(b=>b.id===player.bank).private.outlooks.at(-1);
     assert.equal(saved.month,g.month-1);
     assert.ok(Number.isFinite(saved.expected[0].cash)&&Number.isFinite(saved.downside[0].capital));
   }
   for(const b of g.banks.filter(b=>b.active)){
     assert.equal(b.cash+b.securities+b.loans,b.equity+b.deposits+b.debt);
     assert.equal(b.deposits,sum(g.companies.filter(c=>c.deposit===b.id).map(c=>c.cash))+sum(g.districts.map(d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0))));
     assert.equal(b.loans,sum(g.loans.filter(l=>l.bank===b.id).map(l=>l.principal))+sum(g.districts.map(d=>d.loans[b.id]||0)));
   }
 }
 ms.sort((a,b)=>a-b);
 console.log(cities*6+' districts',banks+' banks',g.month-1+' months',Math.round(ms[Math.floor(.95*ms.length)])+'ms p95',Math.round(JSON.stringify(g).length/1024)+'KiB save',Math.round(JSON.stringify(BW.view(g,'p0')).length/1024)+'KiB per-seat view',g.players[0].bank);
}
