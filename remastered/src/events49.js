/* Risks are public. An event is sampled once, at close. Effects then belong
   to the next reported month, shared by every bank and every quote. */
(function(root){
'use strict';
const {min,max,round,abs,floor}=Math,{sum,bound,money,plain}=World49;
const deck={
 housing:['Housing crash',{housing:-24,confidence:-10,jobs:-4,credit:-6},'Housing is expensive and credit is easy.','Lower prices draw buyers back.',{housing:1.2,jobs:.45}],
 offices:['Commercial property slump',{housing:-9,credit:-10,jobs:-6,confidence:-8},'Layoffs leave offices empty.','Investors buy empty buildings.',{credit:1,jobs:.5}],
 stocks:['Stock market crash',{stocks:-28,confidence:-13,credit:-6},'Share prices are outpacing profits.','Cash moves back into cheaper stocks.',{stocks:1.1,confidence:.7}],
 freeze:['Credit freeze',{trust:-11,credit:-28,jobs:-7,confidence:-13},'Banks are tightening terms.','Public lending restarts credit.',{credit:2,trust:1}],
 prices:['Inflation surge',{prices:4.3,confidence:-6,trade:-5,stocks:-7},'Costs are rising faster than demand.','Higher savings rates attract cash.',{prices:-.27,confidence:.45}],
 war:['Conflict overseas',{trade:-28,prices:3,stocks:-14,confidence:-8},'Tensions threaten shipping lanes.','Reconstruction and public borrowing lift orders.',{trade:1.7,jobs:.65}],
 pandemic:['Pandemic',{trade:-15,jobs:-13,confidence:-15,stocks:-12},'Illness is disrupting travel.','Customers catch up on purchases.',{jobs:1,confidence:1.2}],
 disaster:['Natural disaster',{housing:-4,jobs:-3,confidence:-5},'Severe weather threatens local homes.','Rebuilding lifts loan demand.',{jobs:.8,housing:.9}],
 relocation:['Employer relocation',{jobs:-1},'An employer is reviewing its sites.','New hiring begins.',{jobs:.2}],
 technology:['Technology boom',{jobs:3,stocks:8,confidence:4},'Technology orders are growing.','Investments expand capacity.',{credit:.25}],
 oil:['Oil price swing',{prices:1.1,trade:-4},'Energy markets are volatile.','Shipping costs stabilize.',{prices:-.12}],
 outage:['Payment network breach',{trust:-5,credit:-2},'Payment delays are rising.','Service resumes.',{trust:.7}],
 shutdown:['Government shutdown',{jobs:-2,confidence:-4},'Public budgets are overdue.','Delayed wages are paid.',{jobs:.75}],
 works:['Public works program',{jobs:4,credit:2},'Cities need infrastructure.','Contractors hire locally.',{housing:.5}]
};
const major=Object.keys(deck).slice(0,8),minor=Object.keys(deck).slice(8);
const frequency={off:0,calm:.4,normal:1,severe:2.15};
function risks(g){
 const w=g.world,heat=x=>bound(x,0,1.5);
 const heatmap=[heat((w.housing+w.credit-200)/24),heat((100-w.jobs)/10),heat((w.stocks-100-(w.jobs-100))/19),heat((200-w.credit-w.trust)/20),
 heat((w.prices-2)/2),heat(w.tension/85),.18,.15+abs((g.month%12)-6)*.055];
 const pressure=heatmap.reduce((a,v)=>a+v,0)/8;
 const chance=w.event||w.cooldown?0:bound((.015+.009*pressure)*frequency[g.opts.events],0,.12);
 const weights=heatmap.map(v=>.18+v),total=sum(weights);
 return major.map((k,i)=>({id:k,name:deck[k][0],cause:deck[k][2],chance:chance*weights[i]/total,level:heatmap[i]})).sort((a,b)=>b.level-a.level);
}
function downside(g){
 if(g.opts.events==='off')return {confidence:-4,credit:-3};
 if(g.world.event)return {confidence:-3,credit:-2};
 const id=risks(g)[0].id,size=g.opts.events==='severe'?1.22:g.opts.events==='calm'?.76:1;
 return Object.fromEntries(Object.entries(deck[id][1]).map(([k,v])=>[k,v*size]));
}
function upgrade(g,w){
 w.cooldown??=0;w.tension??=25;w.crises??=0;w.event??=null;
}
function headline(g,ctx,t,kind='risk'){g.world.headlines.push(t);ctx.log(t,null,kind)}
function beforeMove(g,banks,ctx,push,shocks){
 const w=g.world;
 w.storm=null;
 if(g.opts.events==='off'){w.event=null;return}
 const rng=ctx.rng;
 w.tension=round(bound(w.tension*.94+2+(rng()-.5)*18,0,100));
 if(w.cooldown)w.cooldown--;
 let e=w.event;
 if(e){
   if(--e.left<=0){
     if(e.phase==='impact'){
       e.phase='recovery';e.left=e.national?4:2;
       headline(g,ctx,deck[e.id][0]+' · '+deck[e.id][3],'news');
     }else w.event=e=null;
   }
   if(e?.phase==='recovery')Object.assign(shocks,deck[e.id][4]);
   return;
 }
 let draw=rng(),id;
 for(const v of risks(g)){draw-=v.chance;if(draw<0){id=v.id;break}}
 if(!id&&rng()<.071*frequency[g.opts.events])id=minor[floor(rng()*minor.length)];
 if(!id)return;
 const national=major.includes(id),region=floor(rng()*w.regions.length),size=g.opts.events==='severe'?1.22:g.opts.events==='calm'?.76:1;
 if(national){w.crises++;w.cooldown=22}
 w.event={id,national,region,phase:'impact',left:national?3:2,start:g.month+1};
 const def=deck[id];
 for(const [k,v] of Object.entries(def[1]))shocks[k]=v*size;
 if(id==='oil'&&rng()<.45){shocks.prices=-1;shocks.trade=4}
 if(id==='disaster'){w.storm={region,size:2.8*size};w.regions[region].hit=-14}
 if(id==='relocation'){
   const firms=g.companies.filter(c=>c.status!=='Closed'),c=firms[floor(rng()*firms.length)];
   if(c){
     const dest=g.districts[(+c.district.slice(1)+6+(g.opts.cities===1?1:0))%g.districts.length];
     const state=Nation.regions[region].states[0].id;
     c.relocating={district:dest.id,state};
     headline(g,ctx,c.name+' will move '+c.employees+' jobs to '+Nation.states[state].name+' next month. Providers without local coverage risk losing their contracts.');
   }
 }
 if(id==='war')w.tension=8;
 headline(g,ctx,def[0]+(id==='disaster'?' in '+Nation.regions[region].name:'')+' · '+def[2]+' '+Object.entries(shocks).map(([k,v])=>World49.labels[k]+' '+(v>0?'+':'')+v.toFixed(1)).join(', ')+'.',national?'risk':'news');
}
// The destination becomes public at the end of a month. Apply the move in
// the next settlement, while deposits and company contracts can still clear.
function relocate(g,banks,ctx){
 for(const c of g.companies)if(c.relocating){
   const {district,state}=c.relocating;delete c.relocating;
   if(c.status==='Closed')continue;
   c.district=district;c.awayState=state;
   const home=Nation.local(g.opts).some(site=>site.state===state);
   for(const key of ['deposit','payroll','merchant','treasury']){
     const b=banks.find(b=>b.id===c[key]);
     if(b&&!home&&!b.footprint.some(site=>Nation.stateFor(site).id===state)){
       c[key]=null;
       ctx.log(c.name+' moved to '+Nation.states[state].name+'. You lost its '+key+' contract without a local office.',b.id,'deal');
     }
   }
 }
}
function drift(g,w,stress,warning){
 w.storm=null;
 if(warning){
   // Use public risk weights and the bank's home region, without sampling.
   const id=warning,region=Nation.states[Nation.local(g.opts)[0].state].region;
   w.event={id,national:true,region,phase:'impact',left:3,start:w.month};
   if(id==='disaster')w.storm={region,size:2.8};
 }else if(w.event&&--w.event.left<=0){
   if(w.event.phase==='impact'){w.event.phase='recovery';w.event.left=w.event.national?4:2}
   else w.event=null;
 }
}
const active=(g,k)=>g.world?.event?.id===k&&g.world.event.phase==='impact';
function pressure(b,pool='home'){
 const threshold={company:67,firm:58,away:51,home:42,wealth:61,merchant:58}[pool];
 return bound((threshold-(b.trust??75))*.009,0,.38);
}
function afterMove(g,banks,ctx){
 const w=g.world;
 for(const b of banks){
   const capital=Econ.capital(b),liquid=(b.cash+.85*b.securities)/max(1,b.deposits);
   const loss=b.income.losses/max(1,b.loans);
   const refinancing=bound(b.debt/max(1,b.equity)-.45,0,2)*(w.event?.national?10:3);
   const score=bound(75+(b.rep-70)*.42+bound((capital-10)*2.3,-45,8)+bound((liquid-.1)*115,-35,8)-min(25,loss*1400)-refinancing
      -b.distress*14-max(0,b.compliance-50)*.43+(w.trust-100)*.8-(b.private.world.reputationHit||0),2,99);
   b.private.world.reputationHit=0;
   const prior=b.trust;b.trust=round(.3*prior+.7*score);
   if(b.trust<60&&prior>=60)ctx.log(b.name+' fell to '+b.trust+' trust after losses or funding pressure. Large balances are leaving first.',null,'risk');
   b.private.world.flight=round((b.private.world.flight||0)*.42);
 }
}
function flight(g,banks,ctx){
 const safest=banks.filter(z=>!z.receivership).sort((a,b)=>b.trust-a.trust)[0];
 if(!safest)return;
 // An uninsured treasurer can move a whole account, never a duplicate balance.
 const runs=new Set();
 if(g.world.failures&&safest.trust>=70)for(const owner of banks){
   if(owner===safest||(!owner.receivership&&owner.trust>=50))continue;
   const c=g.companies.filter(c=>c.status!=='Closed'&&c.deposit===owner.id&&c.cash>250000).sort((a,b)=>b.cash-a.cash)[0];
   if(c)runs.add(c);
 }
 for(const c of g.companies){
   const owner=banks.find(b=>b.id===c.deposit);
   if(!owner||owner===safest||safest.trust<owner.trust+6||c.cash<250000)continue;
   if(runs.has(c)||ctx.rng()<pressure(owner,'company')){
     c.deposit=safest.id;c.misses.deposit=0;
     ctx.log(c.name+' moved '+money(c.cash)+' in uninsured deposits from '+owner.name+' to '+safest.name+' after a loss of trust.',null,'risk');
   }
 }
}
function failure(g,b,ctx){
 Services49.failure(g,b);
 const w=g.world;
 w.failures++;w.trust=max(55,w.trust-4);w.credit=max(55,w.credit-5);w.confidence=max(55,w.confidence-3);
 for(const k of b.branches)if(w.districts[k])w.districts[k].demand=max(50,w.districts[k].demand-9);
 for(const other of g.banks.filter(z=>z.active&&z!==b)){
   if(other.style===b.style)other.trust=max(1,other.trust-9);
   const f=bound((other.trust-63)/150,-.18,.12);
   other.private.world.flight=round(f*100);
   ctx.log(b.name+' failed. Your trust is '+other.trust+'. '+(f>0?'Savers are moving to you.':f<0?'Savers are moving to stronger banks.':'Your deposit outlook is steady.'),other.id,'risk');
   other.rep=bound(other.rep+round(f*18),0,100);
 }
 headline(g,ctx,b.name+' entered resolution. Credit tightened, and customers are comparing the safety of similar banks.');
}
const support=b=>max(500000,round(.105*b.loans-b.equity),round(.12*b.deposits-b.cash));
const injection=(b,p)=>p.world?.safety?.action==='rescue'?support(b):p.world?.safety?.action==='repay'?-(b.private.world.rescue||0):0;
function validate(g,b,v,p){
 if(!plain(v,['action','relief'])||v.relief!==undefined&&typeof v.relief!=='boolean'||v.action&&!['rescue','repay','none'].includes(v.action))return 'Choose a recovery instruction.';
 const rescue=b.private.world.rescue;
 if(v.action==='rescue'&&(rescue||b.trust>=60&&Econ.capital(b)>=9&&!b.distress))return 'Public capital is available to a distressed bank only.';
 if(v.action==='repay'&&(!rescue||b.cash-rescue<Econ.ratioReserve(b,b.policy)||b.equity-rescue<b.loans*.09))return 'Keep reserves and 9% loan capital after repayment.';
 if(v.action==='rescue'&&p.industry?.some(o=>o.type==='dividend'))return 'Cancel the dividend before accepting public capital.';
 return '';
}
function prepare(g,b,x,v,p,ctx){
 const capital=injection(b,p);
 if(capital){
   b.cash+=capital;b.equity+=capital;x.rescue=max(0,(x.rescue||0)+capital);
   ctx.log((capital>0?'Government rescue · ':'Public capital repaid · ')+money(abs(capital))+'.',b.id,'funding');
   if(capital>0){b.trust=min(100,b.trust+15);if(ctx.rng)g.world.trust=min(150,g.world.trust+2)}
 }
 if(v?.relief!==undefined)x.settings.relief=v.relief;
 if(x.rescue)b.private.scale.settings.community.lending=max(20,b.private.scale.settings.community.lending);
}
function quote(g,b,v,r,room,actual,p,prior){
 const e=g.world.event,eligible=e?.national&&(v?.relief??b.private.world.settings.relief);
 const x=b.private.world;
 const relief=eligible?min(30,floor(room/2000),1+round(r.business.count/35)):0;
 const retained=round(prior.loans*.9),loans=retained+relief*2000;
 const publicCost=round((x.rescue||0)*.006);
 const inflation=round(max(0,g.world.prices-2)*.01*(Econ.payroll(b,p)+r.hiring||Econ.payroll(b,p)));
 // During the impact period pay for impaired credit and credit protection
 // only on exposed balances, separately from normal arrears write-offs.
 const home=b.household.mortgage||0,property=b.household.property||0;
 const trade=max(0,b.loans-home-property),volume=min(b.loans,home+property+trade);
 const impact=e?.phase==='impact'&&e.national?e.id:'';
 const charge=({housing:home*.0145+property*.005,offices:property*.027+trade*.009,
   freeze:volume*.008,stocks:trade*.0012,prices:trade*.0025,war:trade*.007,
   pandemic:trade*.019+home*.0055,disaster:(home+property)*.0015})[impact]||0;
 const intensity=g.opts.events==='severe'?1.22:g.opts.events==='calm'?.76:1;
 const protection=1-min(.25,(b.training||0)*.015+(relief?.07:0));
 const credit=round(charge*intensity*protection);
 const funding=impact?round(max(0,b.debt-.7*b.equity)*(impact==='freeze'?.026:.009)):0;
 const losses=credit+funding;
 return {loans,credit,funding,relief,fees:relief*380,interest:round(prior.loans*.003),losses,overhead:publicCost+inflation+(active(g,'outage')?min(60000,r.acquiring.count*18):0)};
}
function commit(g,b,r,ctx){
 if(r.credit||r.funding)ctx.log(deck[g.world.event.id][0]+' · '+money(r.credit)+' in extraordinary credit costs and '+money(r.funding)+' in stressed refinancing costs.',b.id,'risk');
 if(r.relief){
   for(const c of g.companies.filter(c=>c.deposit===b.id&&c.shortage>0).slice(0,r.relief))c.shortage--;
   ctx.log('Emergency program · '+r.relief+' borrowers received support, earning '+money(r.fees)+' in fees.',b.id,'deal');
 }
}
function ai(g,b,p){
 const v={relief:!!g.world.event?.national};
 if(b.distress&&!b.private.world.rescue&&b.trust<45)v.action='rescue';
 if(b.private.world.rescue&&!validate(g,b,{action:'repay'},p))v.action='repay';
 return {...p,world:{...p.world,safety:v}};
}
function sales(g,c){
 if(active(g,'war')&&c.sector==='Industrial')return 1.23;
 if(active(g,'pandemic')&&['Hospitality','Transport','Catering'].includes(c.sector))return .64;
 if(active(g,'shutdown')&&['Education','Transport'].includes(c.sector))return .85;
 if(active(g,'housing')&&['Housing','Lumber'].includes(c.sector))return .65;
 return ['Industrial','Transport','Logistics','Fuel'].includes(c.sector)?.5+.005*g.world.trade:1;
}
function attention(g,pid){
 const b=g.banks.find(z=>z.id===g.players.find(p=>p.id===pid)?.bank);
 if(!b?.active)return 'Your seat changed.';
 if(g.opts.boardCalls==='required')return 'The board needs a response.';
 if(g.world.event?.phase==='impact'||b.distress||b.trust<55||b.compliance>=65||Econ.capital(b)<9)return 'Review the current risk warning.';
 if(g.banks.some(z=>z.active&&z.receivership))return 'A bank is in resolution.';
 if(g.motions?.some(m=>m.bank===b.id))return 'The board is voting.';
 const x=b.private.world,h=x.leadership;
 if(Object.keys(h.offers).length)return 'A rival offered a job to one of your division heads.';
 if(x.advisory.leaving&&!x.settings.advice.retain)return 'An adviser may leave with clients.';
 if(h.investigation||h.fine)return 'Review the investigation in Leadership.';
 if(g.month>1&&People49.divisions.some((k,i)=>h.heads[k].request&&(g.month-1+i)%6===0))return 'A division head has a pay request.';
 if(Object.keys(Bids49.propose(g,b,{},'suggest')).length)return 'Review suggested bids.';
 return '';
}
root.Events49={attention,relocate,sales,deck,risks,active,pressure,flight,failure,support,injection,downside};
World49.register({id:'safety',upgrade,beforeMove,afterMove,drift,prepare,validate,quote,commit,ai,
 transfer(g,a,b){b.private.world.rescue=(b.private.world.rescue||0)+(a.private.world.rescue||0)}});
})(globalThis);
