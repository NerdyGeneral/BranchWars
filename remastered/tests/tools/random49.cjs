// Seeded play for 4.9. Include valid new instructions alongside deliberately
// over-budget legacy drafts. Verify the round trip through the real save codec.
'use strict';
const {assert}=require('./world.cjs'),{inspect}=require('./audit49.cjs');
require('../../src/storage.js');
const exercised={};
function draft(g,b,p,R,P){
 const yes=()=>R()<.5,int=n=>Math.floor(R()*n)%n;
 const add=(id,order)=>{
   const q={...p,world:{...p.world,[id]:order}};
   if(!BW.validate(g,'p0',q)){p=q;exercised[id]=(exercised[id]||0)+1}
 };
 const tag=P(People49.divisions);
 if(yes())add('leaders',R()<.3&&g.opts.scandals?P([{action:'insider'},{action:'hide'},{audit:true}]):{rules:{[tag]:{mode:P(Object.keys(People49.modes)),budget:int(30)*1000}}});
 if(R()<.24)add('advice',{junior:int(3),senior:int(2),robo:yes(),family:yes(),estates:yes(),etf:yes(),fund:yes()});
 if(R()<.25)add('channels',{reps:int(5),dining:yes(),retail:yes(),checkout:yes(),franchise:yes()});
 if(R()<.22)add('international',{[int(5)]:P(['partner','off','office'])});
 if(R()<.22)add('regional',{[int(8)]:{team:int(4),auto:yes(),staffLimit:int(4),budget:int(40)*10000,lend:yes(),train:yes()}});
 if(R()<.34)add('services',{teams:{[P(Object.keys(Services49.specialists))]:{auto:yes(),count:int(3)}},lines:{[P(Object.keys(Services49.catalog))]:yes()},sell:R()<.12?Math.min(50000,Services49.available(g,b)):0});
 const owned=g.companies.filter(c=>c.status!=='Closed'&&c.deposit===b.id);
 if(owned.length&&yes())add('links',{[P(owned).id]:P([['payroll','equipment'],['line'],[]])});
 if(R()<.16)add('safety',{relief:yes(),action:b.private.world.rescue?'repay':b.distress?'rescue':'none'});
 if(R()<.15)add('towns',{town:P(Towns49.home(g)),district:int(6)});
 const rivals=g.banks.filter(z=>z.active&&z!==b);
 if(rivals.length&&R()<.14)add('diplomacy',{target:P(rivals).id,kind:P(['truce','joint'])});
 if(R()<.38){
   const v=BW.view(g,'p0'),self=v.banks.find(z=>z.id===b.id);
   const q=Bids49.propose(v,self,p,'fill');
   if(!BW.validate(g,'p0',q)&&q.world?.desk){p=q;exercised.desk=(exercised.desk||0)+1}
 }
 return p;
}
function restore(raw){
 const saved=BWStorage.pack(raw),loaded=BWStorage.unpack(saved);
 assert.equal(loaded===raw,true,'Compressed save changed.');
 const h=JSON.parse(loaded);Econ.upgrade(h);
 return h;
}
function check(g){
 inspect(g);
 const view=BW.view(g,'p0'),own=view.players[0].bank;
 assert.equal(view.random,undefined);
 for(const b of view.banks)if(b.id!==own)for(const k of ['private','cash','policy','income','people','orders','strategy','controls'])assert.equal(b[k],undefined,b.id+' leaked '+k);
}
module.exports={draft,check,restore,exercised};
