const S=process.env.BW_SRC||__dirname+'/../../src/';
for(const n of ['economy','industry','core'])require(S+n+'.js');
const base={boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true};
function run(opts,strat,months){let g=BW.create({...base,...opts});const errs=[];const rows=[];
 for(let m=1;m<=months&&!g.over;m++){let b=g.banks.find(x=>x.id===g.players[0].bank);let p={};
  if(b&&g.players[0].active){try{p=strat(g,b,m)||{}}catch(e){errs.push(m+':'+e.message);p={}}
   const v=BW.validate(g,'p0',p);if(v){errs.push(m+': '+v);p={}}}
  g=BW.settle(g,g.players[0].active?{p0:p}:{});b=g.banks[0];
  rows.push({m,profit:b.profit,equity:b.equity,earn:b.earnings,inc:{...b.income},cap:Econ.capital(b),risk:b.compliance,cash:b.cash,g:b});}
 return {g,rows,errs,b:g.banks[0]};}
module.exports={run,base,S};
