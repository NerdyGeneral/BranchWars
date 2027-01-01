// Isolated 5-bank full close, including normal player outlook and all AI planning.
'use strict';
const {make,assert}=require('./world.cjs');
const {inspect}=require('./audit49.cjs');
require('../../src/storage.js');
const [n=240,seed=31]=process.argv.slice(2).map(Number);
let g=make({banks:5,maxBanks:5,events:'normal',seed,contest:'custom'}),times=[];
for(let i=0;i<n&&!g.over;i++){
 const t=performance.now();
 g=BW.settle(g,{p0:{}});
 times.push(performance.now()-t);
 inspect(g);
 if((i+1)%60===0||i+1===n){
   const a=[...times].sort((x,y)=>x-y),dec=v=>Math.round(v*10)/10;
   const raw=JSON.stringify({type:'BW4',game:g,pid:'p0',plan:{}});
   const packed=BWStorage.pack(raw);
   assert.equal(BWStorage.unpack(packed)===raw,true);
   console.log(JSON.stringify({months:a.length,banks:g.banks.filter(z=>z.active).length,mean_ms:dec(World49.sum(a)/a.length),
     first_ms:dec(times[0]),median_ms:dec(a[Math.floor(.5*a.length)]),p95_ms:dec(a[Math.floor(.95*a.length)]),max_ms:dec(a.at(-1)),
     raw_bytes:Buffer.byteLength(raw),compressed_code_units:packed.length}));
 }
}
assert.equal(times.length,n);
if(process.env.BW_SAMPLE)require('node:fs').writeFileSync(process.env.BW_SAMPLE,JSON.stringify({type:'BW4',game:g,pid:'p0',plan:{}}));
