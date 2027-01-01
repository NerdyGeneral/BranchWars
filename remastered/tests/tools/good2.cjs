// An attentive player: opening teams, then part of profit goes to divisions that pay. Uses only player orders.
const {run}=require('./lib2.cjs');const d=process.argv[2],frac=require.main===module?(+process.argv[3]||.45):.45;
const keys={acquiring:'sellers',business:'bankers',wealth:'advisers',insurance:'producers'};
function play(g,b,m){if(m===1)return {nation:{reach:'nation'},bidding:{},policy:{loanRate:9.5},scale:{business:{bankers:2},acquiring:{sellers:2},cards:{marketing:8000},treasury:{target:20,auto:true}}};
 const x=b.private.scale.book,l=x.last,all=[...Object.keys(keys),'cards'],losing=-all.reduce((s,k)=>s+Math.min(0,l[k].net),0),base=Math.max(0,b.profit+losing),scale={};
 if(Econ.capital(b)<9.3)return {};
 let spend=Math.max(base*frac,Math.min(40000,b.cash*.008))-losing;if(spend<=0)return {};
 for(const [s,k] of Object.entries(keys)){const now=Scale48.config(b,{},s)[k],add=Math.floor(spend*(s==='business'||s==='acquiring'?.35:.15)/Scale48.pay[k]);if(add)scale[s]={[k]:now+Math.min(add,Math.ceil(now*.3)+1)}}
 const need=Policy48.coverage(b).need;scale.community={compliance:need,lending:15};
 if(x.one&&l.acquiring.limit.includes('market share')&&Scale48.config(b,{},'acquiring').reach!=='nation')scale.acquiring={...scale.acquiring,reach:'nation'};
 return {scale};}
module.exports=play;
if(require.main===module)console.log(process.argv[4].split(',').map(Number).map(seed=>{const r=run({seed,scale:true,world:process.env.BW_48!=='1',difficulty:d},play,90);return 'M'+(r.g.over?.month||'-')+' '+(r.g.over?.title||'open')+' you '+(r.b.earnings/1e6).toFixed(1)+' cap '+Econ.capital(r.b).toFixed(0)+' best '+Math.max(...r.g.banks.slice(1).map(b=>b.earnings/1e6)).toFixed(1)+(r.errs[0]||'')}).join('\n'));
