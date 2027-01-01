// Random 4.8/4.9 plans. Checks ledgers, integer money, save/load identity, private data and forecast drift.
const {run}=require('./lib2.cjs');const [a,n,M]=process.argv.slice(2).map(Number);
const random=process.env.BW_48==='1'?null:require('./random49.cjs');
let bad=0,drift=[],rejected=0,plans=0,dead=0;
for(let s=a;s<a+n;s++){let q=s*7919;const R=()=>{q=(q*1103515245+12345)&0x7fffffff;return q/0x7fffffff},P=a=>a[Math.floor(R()*a.length)];
 let g=BW.create({boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true,world:process.env.BW_48!=='1',seed:s,scandals:s%2===1,events:['normal','severe','calm','off'][s%4],goals:[],duration:0,banks:3+s%3,cities:P([1,1,2]),scenario:P(['community','regional','network','founder']),established:R()<.4,covenants:R()<.5,difficulty:P(['standard','expert','relaxed']),career:false});
 for(let m=0;m<M&&!g.over;m++){const b=g.banks[0];let p={},f=null;
  if(b.active){const sc={};for(const k of Scale48.sections)if(R()<.25){const f=Object.entries(Scale48.schema[k]);const o=sc[k]={};for(const [key,v] of f)if(R()<.35)o[key]=v.type==='flag'?R()<.5:v.type==='pick'?P(Object.keys(v.list)):v.step===1?(k==='cards'&&key==='marketing'?Math.floor(R()*Math.max(5000,b.cash*.05)):key==='cap'?Math.floor(R()*3e8):Math.floor(R()*R()*(8+b.equity/4e5))):v.lo+v.step*Math.floor(R()*((v.hi-v.lo)/v.step+1))}
   if(Object.keys(sc).length)p.scale=sc;if(R()<.3)p.trade={kind:P(['borrow','repay','sell','invest','six','long']),amount:1000+Math.floor(R()*R()*3e6)};if(R()<.3)p.nation={reach:P(['home','region','nation'])};if(R()<.2)p.policy={depositRate:P([0,1,2,3]),loanRate:P([6,8,10])};
   plans++;let e=BW.validate(g,'p0',p);if(e){rejected++;if(/check|unknown/i.test(e))console.log('odd:',e);delete p.trade;e=BW.validate(g,'p0',p);if(e){p={}}}
   if(random)p=random.draft(g,b,p,R,P);
   const v=BW.view(g,'p0'),self=v.banks[0],raw=JSON.stringify(v);
   f=Econ.forecast(v,self,p);
   if(R()<.1){const o=Outlook.project(v,self,p);if(o.error)throw Error(o.error);if(random)Econ.runway(v,self,p)}
   if(JSON.stringify(v)!==raw)throw Error('A forecast mutated the seat in seed '+s+' month '+m);
  }
  const before=JSON.stringify(g),twin=m%5===0?(random?random.restore(before):JSON.parse(before)):null;let h;
  try{h=BW.settle(g,b.active?{p0:p}:{})}catch(e){console.log(s,m,e.message,JSON.stringify(p));bad++;break}
  if(JSON.stringify(g)!==before){console.log('mutated');bad++}
  if(m%5===0&&JSON.stringify(BW.settle(twin,b.active?{p0:p}:{}))!==JSON.stringify(h)){console.log('replay differs',s,m);bad++}
  for(const z of h.banks)if(z.active){const t=JSON.stringify(z);if(/null,"equity|NaN/.test(t)||!Number.isInteger(z.cash)||!Number.isInteger(z.loans)||!Number.isInteger(z.deposits)||!Number.isInteger(z.securities)){console.log('non integer',s,m,z.cash,z.loans,z.deposits,z.securities);bad++}
   {const k=z.private.scale.book,m=Object.values(k.wealth.mix);if(m.some(v=>!Number.isInteger(v)||v<0)||m.reduce((a,c)=>a+c,0)!==k.wealth.assets||Scale48.plansOf(h,z).length!==k.plans.count||z.private.group?.brokerage||z.products.assets){console.log('wealth book',s,m,JSON.stringify(k.wealth),k.plans.count,Scale48.plansOf(h,z).length);bad++}}
   const x=z.private.scale.book;for(const v of [x.cards.held,x.cards.trust,x.cards.promo,x.cards.accounts,x.advances,x.firms.loans,x.firms.deposits,x.wealth.assets,...Object.values(x.merchants),...Object.values(x.policies)])if(!(v>=0)||!Number.isInteger(v)){console.log('bad book',s,m,v,JSON.stringify(x.cards));bad++;break}}
  if(random)random.check(h);
  const view=BW.view(h,'p0');if(view.banks.slice(1).some(z=>z.private?.scale)){console.log('leak');bad++}
  const c=h.banks[0];var iA=f?.national?.wealth.net||0,iB=c.private?.scale?.book.last?.wealth.net||0;if(b.active&&c.active)drift.push([(f.profit-c.profit)/Math.max(20000,c.equity*.01),(f.cash-c.cash)/Math.max(1e5,c.deposits),(iA-iB)/Math.max(20000,c.equity*.01),(f.profit-iA-c.profit+iB)/Math.max(20000,c.equity*.01)]);
  if(!c.active&&b.active)dead++;g=h;if(bad>4)process.exit(1)}}
const abs=i=>drift.map(x=>Math.abs(x[i])).sort((x,y)=>x-y),q=(v,t)=>v[Math.floor(v.length*t)]?.toFixed(3);
console.log('seeds',a,'plans',plans,'rejected',rejected,'faults',bad,'failed banks',dead,'forecast gap profit p50/p90',q(abs(0),.5),q(abs(0),.9),'cash p50/p90',q(abs(1),.5),q(abs(1),.9),'wealth',q(abs(2),.5),q(abs(2),.9),'rest',q(abs(3),.5),q(abs(3),.9));
if(random)console.log('4.9 groups',JSON.stringify(random.exercised));
if(bad)process.exitCode=1;