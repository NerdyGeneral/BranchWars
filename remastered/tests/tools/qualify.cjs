// node tests/tools/qualify.cjs long 200 240 | idle 24 60 | forecast 12 12 | rates 8 24
'use strict';
const {make,play,audit,assert}=require('./world.cjs');
const [mode,n,months,worker]=process.argv.slice(2);
const run=+n||4,M=+months||12;
function one(seed){
 const start=performance.now();
 const market={seed,banks:5,maxBanks:7,events:'normal'};
 let g=make({...market,...(mode==='idle'?{established:false,contest:'financial',duration:M,banks:3,maxBanks:5}:mode==='long'?{contest:'sandbox'}:{})});
 let failures=0,crises=0,early=0,late=0,lateProfits=0,longest=0,slump=0,slow=0;
 const f=mode==='forecast'?Outlook.project(BW.view(g,'p0'),g.banks[0],{},12).expected.at(-1):null;
 if(mode==='rates'){
   const rate=[];
   for(const d of [-1.5,-1,-.5,0,.5,1,1.5]){
     const h=play(BW.clone(g),M,j=>({policy:{depositRate:Math.max(0,Links49.market(j)+d)}}));
     rate.push([d,h.banks[0].earnings,h.banks[0].deposits,Scale48.book(h.banks[0]).wealth.assets]);
   }
   return {seed,rate};
 }
 for(let i=0;i<M&&!g.over;i++){
   const t=performance.now();
   g=BW.settle(g,BW.players(g).includes('p0')?{p0:{}}:{});
   slow=Math.max(slow,performance.now()-t);
   audit(g);
   if(g.world.event?.national&&g.world.event.start===g.month)crises++;
   if(World49.slump(g.world)>.35)slump++;else slump=0;
   longest=Math.max(longest,slump);
   for(const k of Object.keys(World49.normal))assert.ok(Number.isFinite(g.world[k])&&Math.abs(g.world[k])<=160);
   for(const b of g.banks)if(b.active){
     for(const k of ['cash','equity','loans','deposits','debt','profit','securities'])assert.ok(Number.isSafeInteger(b[k]),[seed,g.month,b.id,k,b[k]].join('/'));
     if(g.records[b.id]?.start>1&&g.month-g.records[b.id].start===24){late++;if(b.profit>0)lateProfits++}
   }
 }
 const b=g.banks[0],ms=performance.now()-start;
 return {seed,m:g.month-1,winner:g.over?.winner||g.ranks[0]?.id,alive:b.active,profit:b.earnings,
  forecast:f?.cumulative,error:f?Math.abs(f.cumulative-b.earnings)/Math.max(1,Math.abs(b.earnings)):undefined,
  late,lateProfits,crises,longest,ms:Math.round(ms),slow:Math.round(slow)};
}
if(worker){
 for(const seed of worker.split(',').map(Number))console.log(JSON.stringify(one(seed)));
}else{
 const {execFile}=require('node:child_process'),exec=require('node:util').promisify(execFile);
 const seeds=Array.from({length:run},(_,i)=>i+1),out=[];
 async function next(){
   while(seeds.length){
     const batch=seeds.splice(0,mode==='long'?2:4);
     const {stdout}=await exec(process.execPath,[__filename,mode,run,M,batch.join(',')],{windowsHide:true});
     for(const line of stdout.trim().split(/\r?\n/)){const row=JSON.parse(line);out.push(row);console.log(line)}
   }
 }
 Promise.all(Array.from({length:+process.env.BW_WORKERS||6},next)).then(()=>{
   const total=k=>out.reduce((s,x)=>s+x[k],0);
   if(mode==='rates')return console.table(out[0].rate.map(([gap],i)=>({gap,profit:Math.round(out.reduce((s,x)=>s+x.rate[i][1],0)/out.length)})));
   console.log({n:out.length,months:total('m'),winners:out.reduce((r,v)=>(r[v.winner]=(r[v.winner]||0)+1,r),{}),late:total('late'),lateProfits:total('lateProfits'),
     crises:total('crises'),longest:Math.max(...out.map(x=>x.longest)),msPerMonth:total('ms')/total('m'),...(mode==='forecast'?{error:total('error')/out.length}:{})});
 });
}
