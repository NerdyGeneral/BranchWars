// Replay a deterministic mix of legal player orders. Baseline captured from 426573b.
const S=process.env.BW_SRC||__dirname+'/../src/';const crypto=require('crypto');const out=[];
for(const n of ['economy','industry','core','storage'])require(S+n+'.js');
const RK=require('fs').readFileSync(S+'economy.js','utf8').match(/rates\s*=\s*\{([^}]*)/)[1].split(',').reduce((o,x)=>(o[x.split(':')[0].trim()]=1,o),{});const sum=a=>a.reduce((x,y)=>x+y,0);const start=0,N=12,M=12;
let seed=start*7919;const rnd=()=>{seed=(seed*1103515245+12345)>>>0;return (seed>>>8)/16777216};const pick=a=>a[Math.floor(rnd()*a.length)],ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const bad={},acc={},rej={};const note=(k,x)=>{(bad[k]??=[]).push(x)};
function frags(g,b){const open=g.companies.filter(c=>c.status!=='Closed');return {
 rate:()=>({policy:{depositRate:ri(0,16)/2,loanRate:ri(6,30)/2,growth:ri(0,100),reserve:ri(8,25)}}),
 cards:()=>({products:{cardIntake:pick(['grow','standard']),cardCap:ri(0,50)*1e6,cardOffers:pick([['cashback'],['lowRate','premium'],['cashback','lowRate','premium']])}}),
 partner:()=>({products:{cards:pick(['off','partner','issuer'])}}),
 reach:()=>({nation:{reach:pick(['nation','region','home']),advert:pick(['off','region','nation'])}}),
 hq:()=>({network:[{type:'hq',site:ri(0,6)}]}),region:()=>({regions:{[ri(0,8)]:{mode:pick(['open','buy','either']),minimum:ri(0,9)*1000,budget:ri(1,9)*50000}}}),
 cash:()=>({cashOps:{0:{checks:ri(0,6)}}}),
 lobby:()=>({lobbyLimit:pick([0,1000,3000,6000])}),
 agency:()=>({industry:[{type:'agency'}]}),firm:()=>({industry:[{type:'brokerage'}]}),both:()=>({industry:[{type:'agency'},{type:'brokerage'}]}),
 under:()=>({industry:[{type:'outreach',kind:pick(['All','Personal','Property']),mode:pick(['agency','underwrite']),policy:{producers:ri(0,4),adjusters:ri(0,3),treaty:pick(['full','half','none']),limit:pick([25000,50000,100000])}}]}),
 renew:()=>({industry:[{type:'renew'}]}),
 reb:()=>({industry:[{type:'rebalance',kind:pick(['Income','Balanced','Growth']),buffer:pick([10,25,50]),custody:pick(['independent','self']),fee:pick(['Value','Standard','Premium']),retirement:rnd()<.5,strategy:{team:ri(0,4),focus:pick(['balanced','workplace'])}}]}),
 remit:()=>({industry:[{type:'remit',amount:ri(1,20)*10000}]}),support:()=>({industry:[{type:'support',amount:ri(1,20)*5000}]}),
 hire:()=>({hire:ri(-6,6)}),branch:()=>({branch:pick(g.districts).id,office:pick(['retail','flagship','advisory','service',undefined].filter(Boolean))}),
 invest:()=>({invest:pick(['digital','training','audit','marketing'])}),fund:()=>({funding:pick(['borrow','repay','sell','invest','six','long'])}),
 bids:()=>({bids:Array.from({length:ri(1,4)},()=>{const c=pick(open),s=pick(['loan','deposit','payroll','merchant','treasury']);return s==='loan'?{company:c.id,service:s,amount:c.request||0,rate:ri(4,16)}:{company:c.id,service:s,price:pick(Object.keys(RK))}})}),
 auto:()=>({bidding:{mode:pick(['manual','careful','balanced','growth']),priority:pick(['profit','deposits','loans','share']),risk:ri(10,90),spread:ri(0,8)}}),
 city:()=>({development:{0:{focus:pick(['balanced','commercial','community']),role:pick(['finance','service','none']),cap:ri(0,20)*1e5}}}),
 man:()=>({mandates:{[pick(Object.keys(Managers.departments))]:{mode:'auto',budget:ri(0,4)*10000}}}),
 remedy:()=>({remedy:pick(['review','monitor'])}),pay:()=>({payments:{fraud:pick(['secure','growth']),tier:pick(['competitive','standard','premium'])}}),
}}
for(let run=start;run<start+N;run++){
 const cities=pick([1,1,2]);let g;
 try{g=BW.create({...[{},{boomtowns:true,groups:true},{boomtowns:true,mainStreet:true,groups:true},{boomtowns:true,mainStreet:true,groups:true,divisions:true},{boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true},{boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true}][run%6],seed:run*31+7,goals:[],duration:0,cities,banks:3,maxBanks:5,...(rnd()<.4?{governance:'full',hostile:true,ownership:true}:{}),difficulty:pick(['relaxed','standard','expert'])})}catch(e){note('create '+e.message,run);continue}
 for(let m=1;m<=M&&!g.over;m++){const pl=g.players[0],b=g.banks.find(x=>x.id===pl.bank);let p={};
  if(b&&b.active){const f=frags(g,b);for(let i=ri(0,5);i>0;i--){const k=pick(Object.keys(f));let t;try{t={...p,...f[k]()}}catch(e){continue}
    const v=BW.validate(g,'p0',t);if(!v){p=t;acc[k]=(acc[k]||0)+1}else{if(/Could not read/.test(v))note('validate crash '+k+': '+v,[run,m,JSON.stringify(t)]);(rej[k]??={})[v]=1}}
   try{const fc=Econ.forecast(g,b,p);if(fc&&!Number.isFinite(fc.profit??0))note('forecast NaN',[run,m])}catch(e){note('forecast crash '+e.message,[run,m,JSON.stringify(p)])}}
  g=BW.settle(g,pl.active?{p0:p}:{});}
 const {id,...rest}=g;const fc=(()=>{try{const b=g.banks.find(x=>x.id===g.players[0].bank);return b?Econ.forecast(g,b,{}):0}catch(e){return e.message}})();
 out.push(run+' '+crypto.createHash('sha256').update(JSON.stringify([rest,fc,BW.view({...g},'p0').ranks])).digest('hex'));
}
const baseline=__dirname+'/rulesets.json';
if(process.argv[2]==='--capture')require('fs').writeFileSync(baseline,JSON.stringify(out,null,2)+'\n');
else require('node:assert/strict').deepEqual(out,require(baseline));
require('node:assert/strict').deepEqual(bad,{});
console.log('4.3–4.8 campaign and forecast fingerprints match in',out.length,'campaigns.');
