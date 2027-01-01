// Replay the actual Growth limits suggestions against the same opening and seed.
// The change between two close numbers can be much noisier than total earnings.
'use strict';
const {make,play,assert}=require('./world.cjs');
const n=Number(process.argv[2]||12),worker=process.argv[3];
const horizons=[3,12];
function run(scenario,seed){
 const small=scenario==='home';
 const g=make({seed,events:'normal',banks:small?3:5,maxBanks:small?5:7,established:!small});
 const v=BW.view(g,'p0'),self=v.banks[0],out=[];
 const opening=Outlook.project(v,self,{},12).expected;
 const choices=Links49.fixes(v,self,{},12);
 assert.equal(choices.length,5);
 const base3=play(g,3),base12=play(base3,9);
 for(const c of choices){
   const draft={scale:{[c.s]:c.fields}};
   assert.equal(BW.validate(g,'p0',draft),'');
   const estimate=Outlook.project(v,self,draft,12).expected;
   const h3=play(g,3,draft),h12=play(h3,9);
   for(const m of horizons){
     const forecast=estimate[m-1].cumulative,delta=forecast-opening[m-1].cumulative;
     if(m===12)assert.equal(c.change,delta);
     const value=(m===3?h3:h12).banks[0].earnings;
     const effect=value-(m===3?base3:base12).banks[0].earnings;
     out.push({scenario,seed,m,business:c.s,fix:c.name,forecast,value,delta,effect});
   }
 }
 return out;
}
if(worker){
 const [scenario,seed]=worker.split(',');
 for(const row of run(scenario,+seed))console.log(JSON.stringify(row));
}else{
 const {execFile}=require('node:child_process'),exec=require('node:util').promisify(execFile);
 const jobs=['home','established'].flatMap(c=>Array.from({length:n},(_,i)=>c+','+(i+1))),results=[];
 async function next(){
   while(jobs.length){
     const {stdout}=await exec(process.execPath,[__filename,n,jobs.shift()],{windowsHide:true});
     for(const row of stdout.trim().split(/\r?\n/)){results.push(JSON.parse(row));console.log(row)}
   }
 }
 Promise.all(Array.from({length:Number(process.env.BW_WORKERS||4)},next)).then(()=>{
   assert.equal(results.length,n*2*horizons.length*5);
   for(const scope of ['home','established','both'])for(const m of horizons){
     const rows=results.filter(z=>z.m===m&&(scope==='both'||z.scenario===scope));
     const mean=f=>rows.reduce((s,z)=>s+f(z),0)/rows.length;
     const abs=Math.abs;
     console.log(JSON.stringify({scope,m,n:rows.length,
        profitMape:mean(z=>abs(z.forecast-z.value)/Math.max(1,abs(z.value))),
        changeMae:mean(z=>abs(z.delta-z.effect)),changeAbsoluteFraction:mean(z=>abs(z.delta-z.effect))/Math.max(1,mean(z=>abs(z.effect))),
        direction:mean(z=>Number(Math.sign(z.delta)===Math.sign(z.effect)))}));
   }
 });
}
