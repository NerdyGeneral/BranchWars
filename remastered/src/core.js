/* Branch Wars Remastered · Core IIII | deterministic campaign coordinator */
(()=>{'use strict';
const {Econ,Industry}=globalThis;
const colors=['#077865','#c64f49','#4763bb','#955ba3','#c77a0c','#267e9e','#995a3a','#717e3b','#2660a1','#b94776','#5856a7','#006d7c','#576040','#ce663a','#516975','#683c62'];
const cities=['Port Sterling','Highbridge','Westhaven','Lakeborough'];
const labels={score:'Enterprise score',earnings:'Net earnings',territory:'District control',survival:'Survival',return:'Shareholder return',mandate:'Board mandate'};
const defaults={mainStreet:false,boomtowns:false,recall:false,roster:[],regionalCosts:false,staged:false,covenants:false,economy:'balanced',migration:false,lobby:false,difficulty:'standard',groups:false,advanced:true,policyRates:false,seed:4167,personal:'map',name:'Harbor Bank',mode:'solo',climate:'repeat',construction:'standard',productRules:'open',contest:'custom',raids:false,buyouts:false,boardCalls:'optional',cities:1,banks:3,maxBanks:5,humans:1,scenario:'community',duration:60,career:true,ownership:true,governance:'strategic',hostile:false,deadline:1440,grace:120,absence:'choice',goals:['earnings','territory'],requireAll:false,rule:'lead',districtTarget:4,months:6,lead:5,targets:{earnings:2000000,score:800,return:50,mandate:100,survival:1},capital:2500000};
const clone=x=>JSON.parse(JSON.stringify(x)), cap=(n,min,max)=>Math.max(min,Math.min(max,n)),num=(x,f,min,max)=>Number.isFinite(+x)?cap(Math.round(+x),min,max):f;
function cleanOpts(o={}){
 let s={...defaults}; for(const k of Object.keys(s))if(Object.hasOwn(o,k))s[k]=o[k];
 const one=(k,options)=>{if(!options.includes(s[k]))s[k]=defaults[k]};
 one('difficulty',['relaxed','standard','expert','legacy']);
 one('economy',['balanced','rates','growth','regulation','adaptive']);
 one('personal',Object.keys(Council.mandates));
 one('construction',['standard','rapid']);one('climate',['repeat','classic','variable','stress']);one('productRules',['open','classic']);
 one('contest',['custom','classic','financial','dominance','survival','sandbox']);one('boardCalls',['off','optional','required']);
 one('mode',['solo','pass','hosted','github','peer','online']);one('scenario',['founder','community','regional','network','turnaround','sandbox']);
 one('cities',[1,2,4]);one('rule',['leader','majority','lead','proportional','classic']);one('absence',['delegate','wait','ai','choice']);one('governance',['passive','strategic','full']);
 for(const k of ['mainStreet','boomtowns','recall','staged','regionalCosts','covenants','migration','lobby','advanced','groups','policyRates','requireAll','ownership','career','hostile','raids','buyouts'])s[k]=s[k]===true;
 if(!s.boomtowns)s.mainStreet=false;
 // Preserve the exact option shape of prior rulesets. Import never opts in.
 if(s.mainStreet&&o.divisions===true)s.divisions=true;
 if(s.divisions&&o.nation===true){
   s.nation=true;s.hometown=num(o.hometown,Nation.defaultTown,0,Nation.cities.length-1);
   s.established=o.established===true;
   if(o.scale===true){s.scale=true;
     if(o.world===true){s.world=true;s.migration=true;s.events=['off','calm','normal','severe'].includes(o.events)?o.events:'normal';s.scandals=o.scandals===true}
     if(o.targets?.earnings===undefined)s.targets={...s.targets,earnings:10000000}}
 }
 if(!s.ownership)s.governance='passive';
 s.name=String(s.name||'').trim().slice(0,30)||defaults.name;s.seed=num(s.seed,4167,1,2147483646);
 s.banks=num(s.banks,3,2,16);s.maxBanks=num(s.maxBanks,s.banks,s.banks,16);
 s.humans=s.mode==='solo'?1:num(s.humans,2,2,['peer','online'].includes(s.mode)?2:s.banks);
 const roster=Array.isArray(s.roster)?s.roster:[],taken=new Set();
 s.roster=Array.from({length:s.banks},(_,i)=>{
   const r=roster[i]||{};
   const name=i===0?s.name:typeof r.name==='string'?r.name.trim().slice(0,30):'';
   let color=num(r.color,i,0,colors.length-1);
   while(taken.has(color))color=(color+1)%colors.length;
   taken.add(color);
   return {name,color,badge:typeof r.badge==='string'?r.badge.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3):''};
 });
 s.duration=num(s.duration,60,0,600);s.months=num(s.months,6,1,s.duration||600);
 s.deadline=num(s.deadline,1440,0,43200);s.grace=num(s.grace,120,0,10080);
 s.districtTarget=num(s.districtTarget,4,1,s.cities*6);s.lead=num(s.lead,5,1,100);
 s.capital=num(s.capital,2500000,250000,50000000);
 s.goals=Array.isArray(s.goals)?[...new Set(s.goals.filter(k=>typeof k==='string'&&Object.hasOwn(labels,k)))]:defaults.goals;
 if(!s.goals.length&&s.duration)s.goals=['score'];
 s.targets=Object.fromEntries(Object.entries(defaults.targets).map(([k,v])=>[k,num(s.targets?.[k],v,1,k==='score'?1000:k==='mandate'?100:s.scale?1e12:1e9)]));
 if(s.contest!=='custom'){
   if(s.contest==='dominance'){
     s.goals=['territory'];s.months=1;s.districtTarget=s.cities*6;s.rule='classic';s.duration=0;
   }else if(s.contest==='survival'){s.goals=['survival'];s.duration=0}
   else if(s.contest==='sandbox'){s.goals=[];s.duration=0;s.buyouts=false;s.career=true}
   else{s.duration=s.duration||120;s.goals=[s.contest==='classic'?'score':'earnings']}
 }
 return s;
}
function context(g){
 return {rng(){let a=(g.random+=0x6D2B79F5)>>>0;g.random=a;a=Math.imul(a^a>>>15,a|1);a^=a+Math.imul(a^a>>>7,a|61);return ((a^a>>>14)>>>0)/4294967296},
 log(text,bank=null,kind='news'){g.events.push({text:String(text),bank:bank||null,kind})}};
}
function create(opts={}){
 let o=cleanOpts(opts),g={version:1,id:'BW4-'+Date.now().toString(36)+'-'+o.seed,seed:o.seed,random:o.seed,month:1,opts:o,players:Array.from({length:o.humans},(_,i)=>({id:'p'+i,name:'Player '+(i+1),bank:'b'+i,active:true,cash:100000,absence:o.absence==='ai'?'ai':'delegate'})),banks:[],companies:[],districts:[],loans:[],events:[],history:[],over:null,records:{}};
 const ctx=context(g);Econ.init(g,ctx);Street.init(g);Econ.upgrade(g);if(o.nation)Nation.start(g);if(o.world)World49.upgrade(g);Industry.init(g,ctx);
 score(g,false);remember(g,0);return g;
}
function players(g){return g.over?[]:g.players.filter(p=>p.active).map(p=>p.id)}
function shares(g){
 const banks=g.banks.filter(b=>b.active);
 for(const d of g.districts){
  const weights=Object.fromEntries(banks.map(b=>[b.id,d.households[b.id]||0]));
  for(const c of g.companies)if(c.district===d.id&&c.status!=='Closed'){
    const list=[c.deposit,c.payroll,c.merchant,c.treasury,...g.loans.filter(l=>l.company===c.id&&l.principal>0).map(l=>l.bank)].filter(id=>Object.hasOwn(weights,id));
    // A business counts once. Its services divide that weight among current providers.
    for(const id of list)weights[id]+=1/list.length;
  }
  if(d.small)for(const b of banks)weights[b.id]+=((d.small.accounts[b.id]||0)+(d.small.merchants[b.id]||0))/2;
  const total=Object.values(weights).reduce((a,b)=>a+b,0);
  d.share=Object.fromEntries(Object.entries(weights).map(([k,v])=>[k,total?100*v/total:0]));
  let [[id,a]=[null,0],[,z]=[null,0]]=Object.entries(d.share).sort((x,y)=>y[1]-x[1]);
  d.leader=a-z>1e-8?id:null;d.margin=a-z;d.control=g.opts.rule==='classic'?(a>=55?id:null):g.opts.rule==='proportional'?null:g.opts.rule==='majority'?(a>50?id:null):g.opts.rule==='lead'?(a-z+1e-8>=g.opts.lead?id:null):d.leader;
 }
}
function score(g,done){
 const o=g.opts;shares(g);let alive=g.banks.filter(b=>b.active);
 g.ranks=alive.map((b,i)=>{
   const idx=Number(b.id.slice(1)),identity=o.roster?.[idx];
   const nextColors=colors.filter((c,k)=>!o.roster?.some(t=>t.color===k));
   b.color=identity?colors[identity.color]:nextColors[idx-(o.roster?.length||0)]||colors[idx%colors.length];
   b.badge=identity?.badge||b.name.split(/\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase();
   let r=g.records[b.id]??={streak:0,initial:Math.max(1,b.equity),start:g.month,baseDeposits:b.deposits};
   let territory=g.districts.reduce((s,d)=>s+(o.rule==='proportional'?d.share[b.id]/100:+(d.control===b.id)),0);
   let reach=g.districts.reduce((s,d)=>s+d.share[b.id],0)/g.districts.length;
   if(done)r.streak=territory+1e-8>=o.districtTarget?r.streak+1:0;
   // Earlier 4.8 campaigns earned part of their result in parent companies.
   const capital=Econ.capital(b),earnings=(b.earnings||0)+(o.scale?r.group||0:0),issuer=g.issuers[b.id],ret=issuer?.initialPrice?100*(issuer.lastPrice+issuer.perSharePaid-issuer.initialPrice)/issuer.initialPrice:100*earnings/r.initial;
   const breakdown=Council.points(g,b,done,reach,capital);
   const score=Math.round(breakdown.reduce((s,v)=>s+v,0));
   if(done)Council.awards(g,b);
   const targets=[b.profit>0,capital>=10,b.compliance<50,b.rep>=65,b.deposits>=Math.max(r.baseDeposits*1.15,1000000)];
   const vals={score,territory,earnings,return:ret,survival:alive.length===1?1:0,mandate:targets.filter(Boolean).length*20};
   const progress=o.goals.map(k=>k==='territory'?Math.min(territory/o.districtTarget,r.streak/o.months):vals[k]/o.targets[k]);
   let met=o.goals.map((k,j)=>k==='territory'?r.streak>=o.months:progress[j]>=1);
   let win=!!o.goals.length&&(o.requireAll?met.every(Boolean):met.some(Boolean));
   let fraction=progress.length?(o.requireAll?progress.reduce((s,v)=>s+cap(v,0,1),0)/progress.length:Math.max(...progress)):score/1000;
   if(o.contest==='classic'||o.contest==='financial'){
     win=g.month>=o.duration;fraction=o.contest==='classic'?score/1000:earnings/Math.max(o.targets.earnings,1);
   }
   return {id:b.id,name:b.name,color:b.color,reach,vals,breakdown,streak:r.streak,win,targets,fraction};
 }).sort((a,b)=>b.fraction-a.fraction||b.vals.territory-a.vals.territory||a.id.localeCompare(b.id));
 if(!done)return;
 const achieved=g.ranks.filter(x=>x.win),end=o.duration&&g.month>=o.duration;
 let finish=(title,reason,winner=null)=>g.over={title,reason,winner,month:g.month};
 if(o.contest==='sandbox')return;
 if(!alive.length)finish('All banks closed','No institution survived.');
 else if(achieved.length){
  const top=achieved[0].fraction,leaders=achieved.filter(x=>x.fraction===top);
  finish(leaders.map(x=>x.name).join(' & ')+(leaders.length>1?' share victory':' wins'), (o.contest==='classic'?'Highest enterprise score':o.contest==='financial'?'Most cumulative earnings':'Campaign objective reached')+' in month '+g.month+'.',leaders.length===1?leaders[0].id:null);
 }else if(end)finish('Mandate expired','No bank met the selected targets by month '+g.month+'.');
 else if(!g.players.some(p=>p.active)&&o.mode==='solo')finish('End of your tenure','Your bank left the campaign under elimination rules.');
}
function remember(g,m){
 const stats={};
 for(const b of g.banks.filter(b=>b.active))stats[b.id]={customers:(g.opts.nation?Nation.count(b):0)+g.districts.reduce((s,d)=>s+(d.households[b.id]||0)+(d.small?.accounts[b.id]||0),0)+g.companies.filter(c=>['deposit','merchant','payroll','treasury'].some(k=>c[k]===b.id)).length,profit:b.profit,earnings:b.earnings,deposits:b.deposits,loans:b.loans,equity:b.equity,cash:b.cash,capital:Econ.capital(b),score:g.ranks.find(x=>x.id===b.id)?.vals.score,staff:b.staff,rep:b.rep,morale:b.people.morale,compliance:b.compliance,securities:b.securities,debt:b.debt,income:{...b.income},...(g.opts.nation?Nation.expenses(b,m):{}),share:g.districts.map(d=>Math.round((d.share[b.id]||0)*100)/100)};
 g.history.push({month:m,stats,phase:g.phase,events:g.events.slice()});
}
function safe(x,depth=0){
 if(depth>12)return false;
 if(['boolean','number','string'].includes(typeof x))return typeof x==='number'?Number.isFinite(x):typeof x!=='string'||x.length<500;
 if(!x)return x===null;
 if(typeof x!=='object')return false;
 return Object.keys(x).every(k=>!['__proto__','prototype','constructor'].includes(k)&&safe(x[k],depth+1));
}
// Every order a plan may hold. A misspelled order is an error, never a silent skip.
const orders=new Set(('bidding policy products nation network regions rights cashOps lobbyLimit lobbying industry development mandates payments commerce affiliates advisory '+
 'brandBids bids remedy invest funding hire branch office opportunity pitch response works refit platform marketing contest aid workout hold statement people strategy advance fallback scale trade world').split(' '));
function validate(g,pid,plan){
 try{
 if(!players(g).includes(pid))return 'This seat is not active.';
 if(!plan||Array.isArray(plan)||!safe(plan)||typeof plan!=='object'||JSON.stringify(plan).length>(g.opts.world?96000:32000)||Object.hasOwn(plan,'ai'))return 'Invalid plan.';
 const odd=Object.keys(plan).find(k=>!orders.has(k));if(odd)return 'Unknown order: '+odd.slice(0,40)+'.';
 if(g.banks.some(b=>b.policy&&(!b.controls||!b.queue||b.people?.morale===undefined))){g=clone(g);Econ.upgrade(g)}
 const player=g.players.find(p=>p.id===pid),b=g.banks.find(b=>b.id===player.bank);
 if(!b&&[plan.commerce,plan.brandBids,plan.affiliates,plan.advisory,plan.nation,plan.regions,plan.rights,plan.network,plan.cashOps,plan.lobbying,plan.lobbyLimit].some(v=>v!==undefined))return 'Lead a bank to direct a division.';
 if(!b&&plan.world!==undefined)return 'Lead a bank to issue 4.9 orders.';
 if(b&&g.opts.boardCalls==='required'&&!plan.response)return 'Choose a board response in Review.';
 if(plan.fallback&&!['delegate','ai'].includes(plan.fallback))return 'Unknown absence rule.';
 return (b&&Econ.validate(g,b,plan))||Industry.validate(g,player,plan)||'';
 }catch(e){return 'Could not read orders. '+e.message}
}
// The news archive dominates long saves. Events contain only primitive fields.
// Copy each record without round-tripping years of text through JSON. Nested
// arrays and reports stay independent so a new turn cannot edit an older one.
function copyStats(value){
 if(Array.isArray(value))return value.map(copyStats);
 if(value===null||typeof value!=='object')return value;
 const result={...value};
 for(const k of Object.keys(value))if(typeof value[k]==='object')result[k]=copyStats(value[k]);
 return result;
}
function nextCampaign(state){
 if(!state.world)return clone(state);
 const g=clone({...state,history:[],events:[]});
 g.history=state.history.map(r=>({...r,stats:copyStats(r.stats),events:r.events.map(e=>({...e}))}));
 return g;
}
function settle(state,plans={}){
 if(state.over||state.privateSeat)throw Error('This copy cannot advance.');
 const g=nextCampaign(state);Econ.upgrade(g);g.events=[];const ctx=context(g),byBank={},byPlayer={},forecasts={};
 for(const b of g.banks)if(b.active)byBank[b.id]={ai:true};
 for(const id of players(g)){
   const p=g.players.find(x=>x.id===id),submitted=Object.hasOwn(plans,id);
   if(!submitted&&g.opts.absence==='wait')throw Error('Waiting for '+p.name);
   const plan=submitted?clone(plans[id]):{};
   if(!submitted&&p.bank&&g.opts.boardCalls==='required')plan.response='defer';
   const err=validate(g,id,plan);if(err)throw Error(p.name+' · '+err);
   if(g.opts.absence==='choice'&&plan.fallback)p.absence=plan.fallback;
   if(!submitted){
    if(g.opts.absence==='ai'||(g.opts.absence==='choice'&&p.absence==='ai'))plan.ai=true;
    ctx.log((plan.ai?'Interim AI executive':'Departmental delegation')+' covered a missed turn.',p.bank);
   }
   if(submitted&&p.bank){
     // Capture the same seat-limited opening used by the planning UI. Forecasts
     // are derived on the host, never read from a player's submitted orders.
     const desk=view({...g,history:[]},id,!!g.world);
     const bank=desk.banks.find(x=>x.id===p.bank);
     const report=Outlook.snapshot(Outlook.project(desk,bank,plan));
     if(report)forecasts[p.bank]={month:g.month,seat:id,...report};
   }
   byPlayer[id]=plan;if(p.bank)byBank[p.bank]=plan;
 }
 Econ.step(g,byBank,ctx,forecasts);
 for(const bank of g.banks){
   const record=forecasts[bank.id];
   if(!record)continue;
   const bids=bank.private.bidReport;
   if(Street.enabled(g)&&bids?.month===g.month)record.bids={won:bids.won,lost:bids.lost};
   if(g.opts.divisions){
     const statement=bank.private.payments.last,card=bank.products.statement,wide=g.opts.scale?Scale48.book(bank).last:null;
     record.closed={payments:Commerce46.combine(statement).net+(wide?.acquiring.net||0),cards:wide?wide.cards.net:card.net,...(wide?{insurance:wide.insurance.net,wealth:wide.wealth.net}:{}),advice:bank.private.adviceReport.net,
       interchange:card.interchange,referrals:card.referrals,brands:bank.private.brandReport?.won||0,...(g.opts.nation?{network:bank.private.nation.last?.net||0}:{})};
   }
   (bank.private.outlooks??=[]).push(record);
 }
 Industry.step(g,byBank,ctx,byPlayer);Econ.upgrade(g);
 if(g.opts.divisions&&g.opts.groups)for(const bank of g.banks){
   const report=forecasts[bank.id]?.closed,h=bank.private.group;
   if(!report||!bank.active||!h)continue;
   report.parent=h.cash;
   if(h.agency)report.insurance=h.agency.earned-h.agency.expense;
   if(h.brokerage)report.firm=h.brokerage.earned-h.brokerage.expense;
 }
 if(g.opts.scale)for(const bank of g.banks){
   const h=bank.private.group;
   if(bank.active&&h)(g.records[bank.id]??={streak:0,initial:Math.max(1,bank.equity),start:g.month,baseDeposits:bank.deposits}).group=(g.records[bank.id].group||0)+(h.agency?h.agency.earned-h.agency.expense:0)+(h.brokerage?h.brokerage.earned-h.brokerage.expense:0);
 }
 const old=g.ranks;score(g,true);Council.buyout(g,byBank);
 for(const z of g.ranks) {
   const prev=old.find(r=>r.id===z.id);
   if(!prev)continue;
   if(g.opts.goals.includes('territory')){
     if(z.streak>0||prev.streak)ctx.log(z.streak?'District mandate held for '+z.streak+' of '+g.opts.months+' months.':'District streak reset after your bank fell below the target.',z.id,'mandate');
     for(const d of g.districts){
       const prevDist=state.districts.find(q=>q.id===d.id);
       if(prevDist?.control!==d.control&&[prevDist?.control,d.control].includes(z.id))
         ctx.log(Nation.towns(g)[d.city]+' · '+d.name+(d.control===z.id?' now counts toward your target.':' no longer counts toward your target.'),z.id,'market');
     }
   }
 }
 remember(g,g.month);g.month++;Econ.upgrade(g);return g;
}
function view(g,pid,planning=false){
 const p=g.players.find(x=>x.id===pid);if(!p)throw Error('Unknown seat.');
 const bank=p.bank,started=p.started||1;
 // On a current, already upgraded host, forecasts never require rivals' private
 // records, old outlooks or the news archive. Filter those before serialization.
 if(g.world&&planning){
   const banks=g.banks.map(z=>z.id===bank?{...z,private:{...z.private,outlooks:undefined}}:
     {...z,private:undefined,people:undefined,products:undefined,policy:undefined,strategy:undefined,controls:undefined});
   g={...g,banks,history:g.history.slice(-2).map(r=>({...r,events:[]})),events:[],
     world:{...g.world,history:g.world.history.slice(-2)},groupMarket:undefined};
 }
 const v=clone(g);v.privateSeat=pid;if(!planning||!g.world)Econ.upgrade(v);
 Industry.mask?.(v,pid);
 const own=v.banks.find(z=>z.id===bank)?.private;
 if(own?.outlooks)own.outlooks=own.outlooks.filter(x=>x.seat===pid&&x.month>=started);
 // A vacancy or a new appointment must not expose the previous seat's quote.
 if(own?.bridge&&!own.outlooks?.some(x=>x.month===g.month-1))delete own.bridge.forecast;
 for(const b of v.banks)if(b.id!==bank){for(const k of ['policy','income','household','cash','debt','securities','compliance','private','orders','people','products','strategy','controls','queue','siteSerial','workSerial'])delete b[k]}
 for(const c of v.companies)if(c.decline)c.decline=Object.fromEntries(Object.entries(c.decline).filter(([,id])=>id===bank));
 for(const other of v.players)if(other.id!==pid){for(const k of ['cash','wealth','portfolioValue','absence'])delete other[k]}
 for(const f of v.history){f.events=f.events.filter(e=>!e.bank||(e.bank===bank&&f.month>=started));for(const key in f.stats)if(key!==bank||f.month<started-1){for(const prop of ['cash','capital','compliance','morale','securities','debt','income','usCosts'])delete f.stats[key][prop]}}
 v.events=v.events.filter(e=>!e.bank||(e.bank===bank&&v.month>started));
 v.loans=v.loans.filter(l=>l.bank===bank);
 delete v.random;return v;
}
globalThis.BW={create,settle,players,validate,view,labels,defaults,colors,cities,cleanOpts,score,clone,shares};
})();
