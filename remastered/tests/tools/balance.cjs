// Fixed strategies in isolated processes. Use "node tests/tools/balance.cjs 4" for a smoke run.
'use strict';
const {execFile}=require('node:child_process'), {promisify}=require('node:util');
const jobs=[];
for(const d of (process.env.BW_LEVELS||'relaxed,standard,expert').split(',')){
 const n=Number(process.argv[2])||(d==='standard'?192:96);
 for(let i=0;i<n;i+=4)jobs.push([d,Array.from({length:Math.min(n-i,4)},(_,j)=>1+i+j)]);
}
const totals={};
async function next(){
 while(jobs.length){
  const [difficulty,seeds]=jobs.shift();
  const {stdout}=await promisify(execFile)(process.execPath,[__dirname+'/good2.cjs',difficulty,'.45',seeds.join(',')],{windowsHide:true});
  const rows=stdout.trim().split(/\r?\n/);
  for(const [i,s] of rows.entries()){
    const tally=totals[difficulty]??={wins:0,games:0};
    tally.games++;if(s.includes('Harbor Bank wins'))tally.wins++;
    console.log(difficulty,seeds[i],s);
  }
 }
}
Promise.all(Array.from({length:+process.env.BW_WORKERS||6},next)).then(()=>console.log(JSON.stringify(totals)));
