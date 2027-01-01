// Matched stress tests. An opening, fully reconciled balance sheet is exposed to
// one of the eight Normal shocks. The no-event control keeps the same funding.
// We inject a public initial condition, never an order or a future random draw.
const {make,audit,assert}=require('./world.cjs');
const {round,max,min}=Math;
const kinds=Object.keys(Events49.deck).slice(0,8);
function setup(seed,stretched,event){
 const g=make({seed,established:false,events:'normal',banks:3,maxBanks:3,contest:'custom',goals:[],duration:0});
 const b=g.banks[0],w=g.world,loans=b.loans;
 if(stretched){
   // 6.5% capital, debt of 1.8x equity, 10% liquid reserve, the rest
   // in two-year fixed income. Each ratio begins above the resolution floor.
   const cash=round(b.deposits*.10);
   const eq=round(.065*(loans+.2*(b.deposits-loans-cash))/(1-.065*.2*2.8));
   b.cash=cash;b.equity=eq;b.debt=round(1.8*eq);
   b.securities=b.deposits+b.debt+eq-loans-cash;
   b.private.ladder=[{face:b.securities,coupon:Treasury.coupon(g,24),due:g.month+24}];
   assert.ok(Econ.capital(b)>6.49&&Econ.capital(b)<6.51&&b.debt<2*eq);
 }
 audit(g);
 if(event){
   const shock=Events49.deck[event][1];
   for(const [k,n] of Object.entries(shock))w[k]+=n;
   w.change=(shock.stocks||0)/100+.004;
   w.event={id:event,national:true,region:seed%8,phase:'impact',left:3,start:g.month};
   if(event==='disaster'){w.storm={region:seed%8,size:2.8};w.regions[seed%8].hit=-14}
 }
 w.cooldown=22;
 Strategy.setClimate(g);
 return g;
}
function trial(seed,stretched,event){
 let g=setup(seed,stretched,event),low=Econ.capital(g.banks[0]),trust=100;
 for(let n=0;n<10&&!g.over;n++){
   g=BW.settle(g,BW.players(g).includes('p0')?{p0:{}}:{});
   audit(g);
   const b=g.banks[0];
   if(!b.active||b.receivership)return {ok:0,month:n+1};
   low=min(low,Econ.capital(b));trust=min(trust,b.trust);
 }
 return {ok:1,capital:round(low*100)/100,trust};
}
async function main(){
 const [n='32',worker]=process.argv.slice(2);
 if(worker){
   for(const seed of worker.split(',').map(Number)){
     const event=kinds[(seed-1)%8],a=trial(seed,false,event),b=trial(seed,true,event),c=trial(seed,true,null);
     console.log(JSON.stringify({seed,event,careful:a.ok,stretched:b.ok,control:c.ok,low:b.capital,trust:b.trust}));
   }
   return;
 }
 const seeds=Array.from({length:+n},(_,i)=>i+1),data=[],exec=require('node:util').promisify(require('node:child_process').execFile);
 async function next(){
   while(seeds.length){
    const {stdout}=await exec(process.execPath,[__filename,n,seeds.splice(0,2).join(',')],{windowsHide:true});
    for(const row of stdout.trim().split(/\r?\n/)){data.push(JSON.parse(row));console.log(row)}
   }
 }
 await Promise.all(Array.from({length:+process.env.BW_WORKERS||5},next));
 const totals=rows=>Object.fromEntries(['careful','stretched','control'].map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]));
 console.table([...kinds,'all'].map(event=>{const rows=data.filter(r=>event==='all'||r.event===event);return {event,n:rows.length,...totals(rows)}}));
}
if(require.main===module)main();
module.exports={trial,setup};
