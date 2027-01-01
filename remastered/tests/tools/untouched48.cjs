// Apply the same empty draft to the previous default through the end of the mandate.
'use strict';
const {base}=require('./lib2.cjs'),assert=require('node:assert/strict');
let late=0,profitable=0;
const winners={};
for(let seed=1;seed<=24;seed++){
 let g=BW.create({...base,seed,scale:true});
 assert.ok(g.opts.scale&&!g.opts.world);
 for(let i=0;i<60&&!g.over;i++){
  g=BW.settle(g,BW.players(g).includes('p0')?{p0:{}}:{});
  for(const b of g.banks){
   if(!b.active||g.records[b.id]?.start<=1||g.month-g.records[b.id]?.start!==24)continue;
   late++;if(b.profit>0)profitable++;
  }
 }
 const id=g.over?.winner||g.ranks[0]?.id;
 winners[id]=(winners[id]||0)+1;
 console.log(JSON.stringify({seed,id,name:g.banks.find(b=>b.id===id)?.name,month:g.month-1}));
}
console.log(JSON.stringify({winners,late,profitable}));
