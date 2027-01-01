/* Shared public conditions. Only advance() draws from the campaign RNG.
   Subsystems quote changes without touching opening books. They settle together
   before Econ reconciles principal, cash, interest, income and equity. */
(function(root){
'use strict';
const {min,max,round,abs}=Math, bound=(n,l,h)=>max(l,min(h,n)),sum=(a,f=x=>x)=>a.reduce((s,x)=>s+f(x),0);
const normal={jobs:100,housing:100,stocks:100,confidence:100,trust:100,credit:100,prices:2,trade:100};
const labels={jobs:'Jobs',housing:'House prices',stocks:'Stock market',confidence:'Confidence',trust:'Trust in banks',credit:'Ease of credit',prices:'Inflation',trade:'Trade'};
const fields=Object.keys(normal),money=v=>'$'+round(v).toLocaleString('en-US');
const tenths=n=>round(n*10)/10;
const modules=[],register=mod=>modules.push(mod);
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const plain=(v,keys)=>record(v)&&Object.keys(v).every(k=>keys.includes(k));
const within=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h;
const local=()=>({jobs:100,housing:100,demand:100});
function upgrade(g){
 if(!g.opts.world)return;
 const w=g.world??={...normal,rate:4.25,month:g.month,history:[],push:{},change:.005,
   regions:Nation.regions.map(local),districts:{},headlines:[],failures:0};
 for(const d of g.districts)w.districts[d.id]??={...local(),baseJobs:max(1,sum(g.companies.filter(c=>c.district===d.id),c=>c.baseJobs)),basePop:d.population};
 for(const m of modules)m.upgrade?.(g,w);
 for(const b of g.banks)if(b.private&&b.policy){
   const x=b.private.world??={loans:0,deposits:0,balances:{},last:{},settings:{}};
   b.trust??=75;
   for(const m of modules)m.init?.(g,b,x);
 }
}
const slump=w=>bound((98-w.confidence)*.032+(98-w.jobs)*.045+(98-w.credit)*.012,0,1);
function describe(w){
 const s=slump(w),phase=s>.35?'Downturn':w.prices>3.2?'Tightening':w.jobs<99?'Recovery':w.confidence>101?'Expansion':'Steady';
 return {month:w.month,phase,rate:w.rate,slump:s,i:['Expansion','Tightening','Downturn','Recovery','Steady'].indexOf(phase),
 demand:bound((w.jobs*.44+w.confidence*.31+w.credit*.25)/100-(w.rate-4.25)*.04,.36,1.52),
 deposits:bound(.01*(w.jobs*.55+w.trust*.25+w.confidence*.2),.52,1.35),loss:bound(1+1.8*s+(100-w.housing)*.01,.68,3.3),
 text:'Jobs '+w.jobs+' · confidence '+w.confidence+' · annual inflation '+w.prices+'%.'};
}
function move(w,push,shock={}){
 const n={month:w.month+1,push};
 for(const k of fields){
   const x=w[k]+(normal[k]-w[k])*(k==='stocks'||k==='housing'?.052:.14)+(push[k]||0)+(shock[k]||0);
   n[k]=tenths(k==='prices'?bound(x,-2,13):bound(x,55,158));
 }
 const target=bound(4.25+.82*(n.prices-2)+.17*(n.jobs-100),.5,12);
 n.rate=round((w.rate+bound((target-w.rate)*.48,-.75,.75))*4)/4;
 n.change=bound(n.stocks/w.stocks-1+.004,-.4,.26);
 return n;
}
function cycle(g,month=g.month){
 const w=g.world;
 if(month<w.month)return w.history.find(c=>c.month===month)||describe(w);
 let f=w;
 while(f.month<month)f=move(f,w.push);
 return describe(f);
}
function drift(g,stress=false){
 const w=g.world;
 const warning=stress&&!w.event&&g.opts.events!=='off'?root.Events49?.risks(g)[0].id:null;
 const shock=stress?root.Events49?.downside(g):undefined;
 Object.assign(w,move(w,w.push,shock));
 for(const r of [...w.regions,...Object.values(w.districts)])for(const k of ['jobs','housing','demand'])r[k]=tenths(r[k]*.88+.12*w[k==='demand'?'confidence':k]);
 for(const m of modules)m.drift?.(g,w,stress,warning);
}
const district=(g,d)=>g.world?.districts[d?.id||d]||local();
function advance(g,banks,ctx){
 const w=g.world;
 if(!w||w.month!==g.month)throw Error('World and settlement months disagree.');
 const loans=sum(banks,b=>b.loans),deposits=sum(banks,b=>b.deposits),loss=sum(banks,b=>b.income.losses),profits=sum(banks,b=>b.profit);
 const utilization=loans/max(1,deposits),stress=bound(loss/max(1,loans)*500,0,5);
 const ratio=bound(loans/5e8,.12,1),lending=bound((utilization-.68)*6,-2,2)*ratio;
 const credit=(w.credit-100),jobs=w.jobs-100,confidence=w.confidence-100,wealth=w.stocks-100;
 const construction=sum(banks,b=>b.income.projects)/max(1,deposits);
 const firms=sum(banks,b=>b.publicScale?.firms||0);
 const newJobs=bound((firms-(w.firms??firms))/1000,-2,2);
 const push={
  jobs:bound(.035*credit+.025*confidence+.28*lending+min(.35,construction*28)+.3*newJobs,-1,1),
  housing:bound(.36*lending+.038*jobs-.28*(w.rate-4.25)+.015*confidence,-1.4,1.4),
  stocks:bound(.04*confidence+.025*jobs-.28*(w.rate-4.25)+ratio*bound(profits/max(loans,1)*140,-1,1),-1.8,1.8),
  confidence:bound(.05*jobs+.025*wealth+.02*(w.trust-100)-w.failures*2,-4,1.3),
  trust:bound(.27-.26*stress-3*w.failures,-5,.45),
  credit:bound(.08*(w.trust-100)+lending-.15*stress-w.failures*3,-5,1.7),
  prices:bound(.015*jobs+.008*confidence-.15*(w.rate-4.25)+.003*(100-w.trade),-.5,.5),
  trade:bound(.015*jobs-.03*(w.prices-2),-.6,.6)
 };
 w.failures=0;w.firms=firms;w.headlines=[];
 const shocks={};
 for(const m of modules)m.beforeMove?.(g,banks,ctx,push,shocks);
 if(g.opts.events!=='off'){
   for(const [k,a] of Object.entries({stocks:2.5,jobs:.55,confidence:1.1,trade:1.1,prices:.16}))
     shocks[k]=(shocks[k]||0)+(ctx.rng()+ctx.rng()-1)*a;
 }
 const n=move(w,push,shocks);
 const home=Nation.local(g.opts);
 for(const [i,r] of w.regions.entries()){
   const market=home.flatMap((c,j)=>Nation.states[c.state].region===i?[j]:[]);
   const offices=banks.flatMap(b=>Object.entries(b.private.nation.offices).filter(([id])=>Nation.stateFor(+id).region===i).map(([,o])=>o));
   const growth=bound(sum(offices,o=>o.accounts)/32000+sum(offices,o=>Regions49.bookTotal(o.loans))/5e7+market.length*.2,0,2);
   const wind=g.opts.events==='off'?0:ctx.rng()-.5;
   for(const k of ['jobs','housing','demand'])r[k]=tenths(bound(r[k]*.78+.22*n[k==='demand'?'confidence':k]+growth*.2+wind+(r.hit||0),54,156));
   delete r.hit;
 }
 for(const d of g.districts){
   const q=district(g,d),reg=w.regions[Nation.states[home[d.city].state].region];
   const activity=bound(d.jobs/q.baseJobs,.25,1.75),loans=sum(Object.values(d.loans));
   const loanLift=bound((loans/max(1,d.population*3600)-1)*2,-1.8,1.8);
   const lost=(q.workers??d.jobs)-d.jobs;
   q.workers=d.jobs;
   q.jobs=tenths(bound(q.jobs*.75+reg.jobs*.25+(activity-1)*5+loanLift*.28,52,160));
   q.housing=tenths(bound(q.housing*.83+reg.housing*.17+loanLift*.35+bound(d.population/q.basePop-1,-.4,.4),52,165));
   q.demand=tenths(bound((q.jobs*.52+reg.demand*.33+q.housing*.15)-d.stress*.18,50,158));
   if(lost>=6)ctx.log(d.name+' lost '+lost+' jobs. Local demand is now '+q.demand+' and missed payments become more likely.',null,'jobs');
 }
 if(n.rate!==w.rate)ctx.log('The Fed '+(n.rate>w.rate?'raised':'cut')+' rates to '+n.rate.toFixed(2)+'% with inflation at '+n.prices+'% and jobs at '+n.jobs+'.',null,'market');
 w.history.push({...describe(w),values:Object.fromEntries(fields.map(k=>[k,w[k]]))});Object.assign(w,n);
 for(const m of modules)m.afterMove?.(g,banks,ctx);
}
function validate(g,b,p){
 const order=p.world;
 if(order===undefined)return '';
 if(!g.opts.world||!plain(order,modules.map(m=>m.id)))return 'Choose a valid 4.9 order.';
 for(const m of modules)if(Object.hasOwn(order,m.id)){
   if(!record(order[m.id]))return 'Check this 4.9 order.';
   const e=m.validate?.(g,b,order[m.id],p);
   if(!m.validate||e)return e||'Unknown world order.';
 }
 return '';
}
function prepare(g,b,p,ctx){
 const x=b.private.world;
 x.pending=p.world||{};
 for(const m of modules)m.prepare?.(g,b,x,x.pending[m.id],p,ctx);
}
function quote(g,b,p,rows,room,actual){
 const x=b.private.world,book={},totals={fees:0,interest:0,overhead:0,losses:0,loans:0,deposits:0};
 const available=max(0,Math.floor(room)),draft=p.world||x.pending||{};
 let left=available;
 for(const m of modules)if(m.quote){
   const prior=x.balances[m.id]||{loans:0,deposits:0};
   const result=m.quote(g,b,draft[m.id],rows,left,actual,p,prior);
   if(!result)continue;
   book[m.id]=result;
   for(const k of Object.keys(totals)){
     const balance=k==='loans'||k==='deposits',v=result[k]??(balance?prior[k]:0);
     if(!Number.isSafeInteger(v)||balance&&v<0)throw Error(m.id+' invalid '+k+' '+v);
     totals[k]+=v-(balance?prior[k]:0);
     if(k==='loans')left=max(0,left-max(0,v-prior.loans));
   }
 }
 return {book,totals};
}
// The main statement was totaled before extensions. Attribute each extra
// flow to the serving team for its own report without counting it twice.
function attribute(row,{fees=0,interest=0,losses=0,overhead=0},source){
 const net=fees+interest-losses-overhead;
 row.fees+=fees;row.interest+=interest;row.losses+=losses;row.overhead+=overhead;
 row.net+=net;(row.sources??={})[source]=(row.sources[source]||0)+net;
}
function commit(g,b,r,ctx){
 const x=b.private.world,{book,totals}=r.connected;
 x.loans+=totals.loans;x.deposits+=totals.deposits;x.last=book;
 for(const m of modules){
   const z=book[m.id];
   if(z){
     const a=x.balances[m.id]??={loans:0,deposits:0};
     a.loans=z.loans??a.loans;a.deposits=z.deposits??a.deposits;
   }
   m.commit?.(g,b,z,ctx,r);
 }
 delete x.pending;
}
function transfer(g,a,b){
 const src=a.private.world,dst=b.private.world;
 for(const [k,v] of Object.entries(src.balances)){
   const line=dst.balances[k]??={loans:0,deposits:0};
   line.loans+=v.loans;line.deposits+=v.deposits;
 }
 dst.loans+=src.loans;dst.deposits+=src.deposits;
 for(const m of modules)m.transfer?.(g,a,b);
 src.loans=src.deposits=0;src.balances={};
}
function ai(g,b,base){
 let plan=base;
 const focus=Rivals49.agenda(g,b);
 for(const m of modules)if(m.ai){
   if(!focus&&['desk','advice','channels'].includes(m.id)&&!(m.id==='advice'&&b.private.world.advisory.leaving)&&!(m.id==='desk'&&g.banks.some(z=>z.receivership)))continue;
   const next=m.ai(g,b,plan);
   if(next)plan=next;
 }
 return plan;
}
root.World49={attribute,register,modules,upgrade,advance,drift,cycle,slump,district,labels,normal,validate,prepare,quote,commit,transfer,ai,bound,sum,plain,within,money};
})(globalThis);
