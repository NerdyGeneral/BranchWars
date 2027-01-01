// Trace how a planning style pays for expansion on the fixed-strategy benchmark.
const {base}=require('./lib2.cjs'),play=require('./good2.cjs');
const [difficulty='standard',seed='2',months='42']=process.argv.slice(2);
let g=BW.create({...base,scale:true,world:true,difficulty,seed:+seed});
const k=n=>Math.round(n/1000),sum=x=>World49.sum(Object.values(x));
console.log('Month bank style earnings profit cap loans cash cards merchant firms wealth insurance staff fees costs losses');
for(let i=0;!g.over&&i<+months;i++){
 const b=g.banks[0],p=play(g,b,i+1)||{};g=BW.settle(g,{p0:p});
 if(i%6!==5&&!g.over)continue;
 for(const t of g.banks.slice(0,3)){
   const x=Scale48.book(t),r=x.last;if(!r)continue;
   console.log(i+1,t.id,t.style,k(t.earnings),k(t.profit),Econ.capital(t).toFixed(1),k(t.loans),k(t.cash),...[r.cards,r.acquiring,r.business,r.wealth,r.insurance].map(j=>k(j.net)),
    Object.values(r.staff).join('/'),k(t.income.fees),k(t.income.overhead),k(t.income.losses));
   if(i===29||g.over)console.log('portfolio',r.acquiring.count,'loans',k(r.business.loans),'wealth',k(r.wealth.assets),'assets from institutions',k(t.private.world.last.advice.institutional),'core deposits',k(t.deposits),'settings',t.policy.depositRate,t.policy.loanRate);
 }
}
