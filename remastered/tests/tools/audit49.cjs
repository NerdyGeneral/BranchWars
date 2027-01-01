// Independent reconstruction of both sides of every operating bank's books.
'use strict';
const {audit,assert}=require('./world.cjs');
const {sum}=World49;
function inspect(g){
 audit(g);
 const w=g.world;
 const fail=(label,n)=>{throw Error('Seed '+g.opts.seed+', M'+g.month+' · '+label+': '+n)};
 const range=(label,n,a=0,z=Number.MAX_SAFE_INTEGER)=>{if(!Number.isFinite(n)||n<a||n>z)fail(label,n)};
 const count=(label,n)=>{if(!Number.isSafeInteger(n)||n<0)fail(label,n)};
 const equal=(label,x,y)=>{if(x!==y)fail(label,x+' vs '+y)};
 for(const k in World49.normal)k==='prices'?range(k,w[k],-2,13):range(k,w[k],55,158);
 range('Fed rate',w.rate,.5,12);range('tension',w.tension,0,100);range('returns',w.change,-.4,.26);
 for(const z of [...w.regions,...Object.values(w.districts)])for(const k of ['jobs','housing','demand'])range(k,z[k],50,165);
 for(const b of g.banks.filter(b=>b.active)){
   const id=b.id,x=b.private.world,k=b.private.scale.book;
   const offices=Object.values(b.private.nation.offices);
   const district=sum(g.districts,d=>(d.deposits[id]||0)+(d.small?.balances[id]||0));
   const firms=sum(g.companies,c=>c.deposit===id?c.cash:0);
   const deposits=district+firms+sum(offices,o=>o.deposits)+k.firms.deposits+x.deposits;
   const network=sum(offices,o=>Regions49.bookTotal(o.loans));
   const retail=sum(g.districts,d=>d.loans[id]||0)+Nation.remoteDebt(b);
   const commercial=sum(g.loans,l=>l.bank===id?l.principal:0);
   const loans=retail+commercial+k.cards.held+k.advances+k.firms.loans+x.loans;
   equal(id+' regional loans',network,x.balances.regional?.loans||0);
   equal(id+' loan ledger',loans,b.loans);
   equal(id+' deposit ledger',deposits,b.deposits);
   equal(id+' investments',sum(Object.values(k.wealth.mix)),k.wealth.assets);
   equal(id+' institutional plans',Scale48.plansOf(g,b).length,k.plans.count);
   range(id+' trust',b.trust,0,100);range(id+' capital',Econ.capital(b),-1e10,1e10);
   for(const key of ['equity','profit','earnings','cash'])if(!Number.isSafeInteger(b[key]))fail(id+' '+key,b[key]);
   for(const v of [b.staff,b.debt,b.securities,k.cards.held,k.cards.trust,k.cards.promo,k.cards.accounts,k.advances,k.firms.count,k.firms.loans,k.firms.deposits,...Object.values(k.wealth.mix),
     ...Object.values(k.merchants),...Object.values(k.policies),...Object.values(k.staff),...Object.values(x.services.staff),...x.stateMerchants,...x.teams])count(id+' holdings',v);
   for(const [name,r] of Object.entries(x.balances))for(const field of ['loans','deposits'])count(id+' '+name+' '+field,r[field]);
   for(const o of offices){count(id+' customers',o.accounts);count(id+' deposits',o.deposits);for(const r of Object.values(o.loans||{}))count(id+' loan',r.principal)}
   for(const r of x.routes){count(id+' trade',r.loans);count(id+' foreign deposits',r.deposits)}
   for(const h of Object.values(x.leadership.heads))if(h)for(const f of ['skill','loyalty','ambition','honesty'])range(id+' executive '+f,h[f],0,100);
 }
 // Check every number in newly generated records, omitting immutable older history.
 function visit(o){
   for(const k in o){
     const v=o[k];
     if(typeof v==='number'&&(!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER))fail(k,v);
     else if(v&&typeof v==='object'&&k!=='history')visit(v);
   }
 }
 visit(w);visit(w.history.at(-1));for(const b of g.banks)if(b.active)visit(b.private.world);
}
module.exports={inspect};
