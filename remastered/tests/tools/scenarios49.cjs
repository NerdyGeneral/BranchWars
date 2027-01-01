// Exercise setup extremes separate from the standardized five-bank measurement.
'use strict';
const {make,assert}=require('./world.cjs');
const {inspect}=require('./audit49.cjs');
require('../../src/storage.js');
const scenarios=[
 {seed:11,scenario:'founder',established:false,groups:false,events:'off',banks:2,maxBanks:2},
 {seed:28,scenario:'turnaround',events:'severe',covenants:true,boardCalls:'required',scandals:true},
 {seed:32,scenario:'community',cities:2,groups:false,difficulty:'expert',events:'calm',productRules:'classic'},
 {seed:57,scenario:'sandbox',contest:'sandbox',cities:4,regionalCosts:true,capital:250000,events:'severe'},
 {seed:70,scenario:'network',banks:16,maxBanks:16,cities:4,difficulty:'expert',events:'severe',scandals:true,advanced:true}
];
for(const opts of scenarios){
 let g=make(opts);
 assert.equal(g.opts.world,true);
 assert.equal(g.world.month,g.month);
 const peak=g.banks.length;
 for(let i=0;i<12&&!g.over;i++){
   const id='p0',b=g.banks.find(z=>z.id===g.players[0].bank),orders={};
   if(BW.players(g).includes(id)){
     const plan=b&&opts.boardCalls==='required'?{response:'defer'}:{};
     if(b&&b.active&&!i&&opts.scenario==='turnaround'){
       const v={world:{safety:{action:'rescue',relief:true}}};
       if(!BW.validate(g,id,{...plan,...v}))Object.assign(plan,v);
     }
     assert.equal(BW.validate(g,id,plan),'');
     orders[id]=plan;
   }
   g=BW.settle(g,orders);
   inspect(g);
   if(!i||i===11){
     const raw=JSON.stringify(g);
     assert.ok(BWStorage.unpack(BWStorage.pack(raw))===raw);
     const view=BW.view(g,id);
     assert.ok(!('random' in view));
     const bank=view.players.find(p=>p.id===id).bank;
     for(const b of view.banks)if(b.id!==bank)assert.ok(!('private' in b));
   }
 }
 assert.ok(g.over||g.month===13);
 console.log(JSON.stringify({scenario:opts.scenario,startBanks:peak,months:g.month-1,active:g.banks.filter(b=>b.active).length,close:g.over?.title||'open'}));
}
