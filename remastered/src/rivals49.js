/* Rivals plan from a seat-limited snapshot. Intentions and relationship
   scores are private. Profiles contain announced goals and completed moves. */
(function(root){
'use strict';
const {max,min,round,floor}=Math,{bound,plain}=World49;
const leaders=['Marin Chen','Alex Okafor','Rosa Delgado','Harper Lane','Noah Singh','Nora Park','Ari Gómez','Sam Bell','Kai Ellis','Inez Ford','Blair Dunn','Toni Ray'];
const temp=['Patient','Competitive','Cautious','Enterprising'];
const styles=['Community','Commercial','Premium','Digital'];
const profile=(g,b)=>b.leader;
const computer=(g,b)=>!g.players.some(p=>p.active&&p.bank===b.id);
const intensity={relaxed:[2,1,1],standard:[6,2,3],expert:[8,2,6],legacy:[1,1,1]};
function init(g,b,x){
 if(!b.private.mind){
   const i=+b.id.slice(1),seed=g.opts.seed;
   const leader=leaders[(seed*5+i*7)%leaders.length],temperament=temp[(floor(seed/3)+i)%4];
   b.leader={name:leader,temperament,goal:'Build a stable customer base',moves:[],relations:{}};
   b.private.mind={history:{},tested:0,stance:'balanced',quarter:0};
 }
}
function note(g,b,id,diff,reason){
 if(id===b.id||!id||!b.private.mind)return;
 const m=b.private.mind.history[id]??={score:0,events:[],peace:0};
 m.score=bound(m.score+diff,-100,100);m.events.push({month:g.month,reason});m.events=m.events.slice(-5);
 b.leader.relations[id]=m.peace>=g.month?'Truce':m.score<=-12?'Hostile':m.score>=10?'Friendly':'Neutral';
}
function mood(b,id){return b.private.mind.history[id]||{score:0,peace:0}}
function market(g,b){
 // Reuse the actual fog-of-war boundary, including masked company registers.
 const id='planner',seat={id,active:true,bank:b.id};
 // Do not serialize hundreds of months of other banks’ private records just to discard them.
 const v=BW.view({...g,players:[...g.players,seat]},id,true);
 v.players.pop();return v;
}
function goal(g,b){
 if(b.distress||b.trust<54||Econ.capital(b)<9.6)return 'Restore capital';
 if(g.banks.some(z=>z.active&&z.receivership&&z.id!==b.id)&&b.cash>1e6)return 'Acquire a weakened bank';
 if(g.opts.goals.includes('territory')&&b.leader.temperament!=='Cautious')return 'Lead '+Nation.towns(g)[0];
 if(b.private.mind.stance==='retaliate')return 'Recover lost business';
 return b.style==='Premium'?'Win long-term savings':b.style==='Commercial'?'Grow business accounts':b.style==='Digital'?'Win cardholders':'Grow earnings';
}
function agenda(g,b){
 const level=g.opts.difficulty,index=Number(b.id.slice(1));
 const period=level==='relaxed'?12:level==='standard'?6:3;
 return (g.month+index)%period===0;
}
function core(g,b,base){
 const m=b.private.mind,cap=Econ.capital(b),age=g.month-(g.records[b.id]?.start||1);
 const style=b.style,level=g.opts.difficulty;
 const growth=style==='Commercial'?'business':style==='Digital'?'acquiring':style==='Premium'?'wealth':'insurance';
 const q={...base,policy:{...base.policy},scale:{...base.scale}};
 const weak=cap<9.5||b.distress||b.compliance>65;
 const set=(s,k,n)=>{q.scale[s]={...q.scale[s],[k]:n}};
 if(weak){
   q.policy.growth=16;
   if(b.compliance>50)q.invest='audit';
   set('cards','marketing',0);
 }else{
   const key=Scale48.teamOf[growth],last=Scale48.book(b).last;
   if(!age&&b.cash>450000){
     set(growth,key,1);
     if(g.records[b.id]?.start>1){set('business','bankers',1);set('acquiring','sellers',2)}
   }
   if(age>0&&age<12&&g.records[b.id]?.start>1&&b.cash>800000){
     q.policy.depositRate=round((Links49.market(g)+.15)*100)/100;
     delete q.rights;
     q.nation={...q.nation,reach:'region',advert:'off'};
     set('cards','marketing',0);
   }
   if(last){
     for(const [s,k] of Object.entries(Scale48.teamOf)){
       const r=last[s];if(!r||s==='community')continue;
       if(r.net< -max(9000,b.profit*.4)&&r.team>1)set(s,k,r.team-1);
     }
     if(last.cards.net< -13000)set('cards','marketing',floor(last.cards.marketing/2000)*1000);
   }
 }
 // The planning horizon also bounds how many speculative investments can
 // be reviewed. Existing contracts run to term on all difficulties.
 const index=Number(b.id.slice(1)),gentle=level==='relaxed',standard=level==='standard';
 const review=agenda(g,b);
 if(!review){
   delete q.network;delete q.cashOps;delete q.rights;
 }
 if(gentle){
   // Local lenders defend the home branch before contesting new districts.
   q.policy.focus=b.branches[0]||b.policy.focus;delete q.rights;
   if(q.invest==='digital'||q.invest==='training')delete q.invest;
   if(!review){delete q.strategy;delete q.works}
   if(q.products?.retail&&!review)delete q.products;
   q.policy.retail=min(1,b.policy.retail||0);
   // A local lender keeps more tellers on existing accounts and relies
   // on relationship pricing instead of competing in a rate war.
   q.strategy={...q.strategy,mix:82};
   if(!review&&q.people?.office){
     q.people={...q.people};delete q.people.office;
   }
   q.nation={...q.nation,reach:'region',advert:'off'};
   if(q.scale.cards)q.scale.cards={...q.scale.cards,marketing:0};
   if(q.scale.research)delete q.scale.research;
   if(!review){
     for(const [s,k] of Object.entries(Scale48.teamOf))if(s!=='community'&&q.scale[s]?.[k]>Scale48.config(b,{},s)[k])delete q.scale[s];
   }
 }
 if(standard){
   if(age<18&&age>0&&!weak){
     // Establish servicing capacity before opening new national business.
     if(q.scale.cards)q.scale.cards={...q.scale.cards,marketing:min(q.scale.cards.marketing??0,5000)};
     if(q.branch&&age<12){delete q.branch;delete q.office}
   }
   if(!review){
     for(const [s,k] of Object.entries(Scale48.teamOf))if(s!=='community'&&q.scale[s]?.[k]>Scale48.config(b,{},s)[k])delete q.scale[s];
   }
   if(age<18&&!b.distress){
     delete q.rights;q.nation={...q.nation,reach:'region',advert:'off'};
   }
 }
 if(standard&&!review&&q.scale.cards?.marketing>0){
   q.scale.cards={...q.scale.cards,marketing:min(q.scale.cards.marketing,Scale48.config(b,{},'cards').marketing)};
 }
 // A new manager grows one line at a time, reviewing commitments quarterly.
 if(gentle&&!weak){
   q.policy.growth=22;q.policy.reserve=12;
   q.policy.loanRate=round((g.baseRate+3.2)*10)/10;
   q.policy.depositRate=round((bound(Links49.market(g)-.2,0,10))*100)/100;
   if((g.month+Number(b.id.slice(1)))%3){
     delete q.branch;delete q.office;
     for(const [k,key] of Object.entries(Scale48.teamOf))if(k!=='community'&&q.scale[k]?.[key])q.scale[k]={...q.scale[k],[key]:Scale48.config(b,{},k)[key]};
     if(q.world?.desk)q.world={...q.world,desk:{}};
   }
 }
 if(b.private.world.rescue){delete q.people;delete q.industry;if(q.scale.community)q.scale.community.lending=20}
 if(gentle&&!review&&q.branch){delete q.branch;delete q.office}
 if(q.contest&&mood(b,q.contest.target).peace>=g.month)delete q.contest;
 if(!Econ.validate(g,b,q))return q;
 // An earlier draft can carry more commitments than a new liquidity policy
 // permits. Release the optional order before giving up the new policy.
 for(const key of ['rights','network','bids','invest','funding']){
   if(!q[key])continue;
   delete q[key];if(!Econ.validate(g,b,q))return q;
 }
 return base;
}
function apply(g,b,p,stance){
 const q={...p,policy:{...p.policy}},rate=Links49.market(g),sell=max(0,b.cash-Econ.ratioReserve(b,b.policy));
 const grow=(s,k,limit)=>{
   const n=Scale48.config(b,q,s)[k];
   q.scale={...q.scale,[s]:{...q.scale?.[s],[k]:min(20000,n+limit)}};
 };
 if(stance==='preserve'){
   q.policy.growth=18;q.policy.reserve=14;
   if(b.securities&&sell<300000)q.funding='sell';
 }else if(stance==='yield'){
   q.policy.loanRate=min(14,round((g.baseRate+5.1)*10)/10);
   q.policy.depositRate=max(.5,round((rate-.25)*100)/100);
 }else if(stance==='savers'){
   q.policy.depositRate=min(10,round((rate+.2)*100)/100);q.policy.growth=72;
 }else if(['commerce','cover','advice','business'].includes(stance)&&sell>300000&&Econ.capital(b)>=10){
   const section=({commerce:'acquiring',cover:'insurance',advice:'wealth',business:'business'})[stance];
   const k=Scale48.teamOf[section],n=Scale48.config(b,q,section)[k];
   if(n<max(2,b.earnings/300000)&&b.profit>-18000)grow(section,k,1);
 }else if(stance==='retaliate'){
   const target=g.banks.find(z=>z.active&&mood(b,z.id).score< -15&&mood(b,z.id).peace<g.month);
   if(target&&g.opts.raids)q.contest={target:target.id,type:'commercialRaid'};
   else q.policy.depositRate=bound(rate+.4,.5,10);
 }
 return q;
}
function value(g,b,f,goal){
 const caution=b.leader.temperament==='Cautious'?2:1,defense=goal==='Restore capital';
 const lift=goal.startsWith('Lead ')||goal.includes('savings')?(.002*(f.deposits??b.deposits)):0;
 return (f.cumulative??f.profit)+lift+min(0,f.margin)*caution-(defense?125000:24000)*max(0,(defense?12:9.6)-f.capital)*caution;
}
function plan(g,b,generate){
 const view=market(g,b),self=view.banks.find(z=>z.id===b.id);
 const first=generate(view,self),m=b.private.mind;
 const base=core(view,self,first),index=+b.id.slice(1);
 if((g.month+index)%3!==0&&!b.distress){
   const p=apply(view,self,base,m.stance);return Econ.validate(view,self,p)?base:p;
 }
 const aim=goal(view,self),[n,keep,horizon]=intensity[g.opts.difficulty]||intensity.standard;
 const list=['balanced',aim==='Restore capital'||g.opts.difficulty==='relaxed'?'preserve':'yield','savers','commerce','business','cover','advice','retaliate'];
 if(Object.values(m.history).some(v=>v.score< -15&&v.peace<g.month))list[1]='retaliate';
 const scores=[];
 for(const [i,stance] of list.slice(0,n).entries()){
   const p=i===0?base:apply(view,self,base,stance);
   if(Econ.validate(view,self,p))continue;
   const f=Econ.forecast(view,self,p);
   scores.push({p,stance,score:value(view,self,f,aim)});
 }
 const finalists=scores.sort((a,b)=>b.score-a.score).slice(0,keep);
 if(horizon>1)for(const z of finalists){
   const f=Outlook.path(view,self,{plan:z.p,results:[]},Outlook.basis(view,self),false,horizon);
   z.score=value(view,self,f.at(-1),aim)-max(0,horizon-f.length)*1e7;
 }
 const choice=finalists.sort((a,b)=>b.score-a.score)[0];
 m.quarter=g.month;m.tested=scores.length;m.horizon=horizon;m.stance=choice?.stance||'balanced';m.goal=aim;
 return choice?.p||base;
}
function beforeMove(g,banks,ctx){
 for(const b of banks){
   const m=b.private.mind;
   if(computer(g,b)&&m.quarter===g.month){
     b.leader.goal=m.goal;
     const text=({balanced:'kept its existing strategy',yield:'raised lending margins',preserve:'cut lending to protect capital',savers:'competed for deposits',commerce:'expanded merchant sales',cover:'sought policyholders',advice:'invested in advisers',business:'targeted small firms',retaliate:'responded to lost business'})[m.stance];
     b.leader.moves.unshift({month:g.month,text});b.leader.moves=b.leader.moves.slice(0,5);
     ctx.log(b.name+' · '+b.leader.name+' '+text+' to pursue this goal — '+m.goal+'.',null,'rival');
   }
   for(const r of banks.filter(z=>z!==b)){
     const hist=mood(b,r.id);
     if(hist.peace===g.month-1)b.leader.relations[r.id]=hist.score< -12?'Hostile':'Neutral';
     if(b.policy.depositRate+1.1<r.policy.depositRate&&r.deposits>b.deposits)note(g,b,r.id,-2,'Price war');
     if(r.private.world.last.safety?.relief&&g.world.event)note(g,b,r.id,3,'Emergency support');
     if(hist.score< -16&&hist.peace<g.month&&computer(g,b)&&g.month%6===0){
       if(b.leader.temperament==='Patient'||b.trust<62){
         hist.peace=g.month+6;hist.score=0;b.leader.relations[r.id]='Truce';
         ctx.log(b.name+' declared a six-month truce with '+r.name+'.',null,'rival');
       }
     }
   }
 }
}
function validate(g,b,z){
 return plain(z,['target','kind'])&&g.banks.some(r=>r.active&&r.id===z.target&&r!==b)&&['truce','joint'].includes(z.kind)?'':'Choose an active rival and an offer.';
}
function prepare(g,b,x,z,p,ctx){
 if(!z||!ctx.rng)return;
 const r=g.banks.find(t=>t.id===z.target),m=mood(r,b.id);
 if(!computer(g,r)){
   const offer=x.invitation;
   if(offer?.from!==r.id||offer.kind!==z.kind||offer.until<g.month){
     r.private.world.invitation={from:b.id,kind:z.kind,until:g.month+2};
     ctx.log(b.name+' offered '+(z.kind==='truce'?'a truce':'to share project loans')+'. Respond in World → Rival banks.',r.id,'rival');
     return;
   }
   delete x.invitation;
 }
 if(computer(g,r)&&m.score< -38){ctx.log(r.name+' declined after recent competition.',b.id,'rival');return}
 note(g,r,b.id,14,z.kind==='joint'?'Loan partnership':'Offered peace');note(g,b,r.id,12,'Agreement');
 if(z.kind==='truce'){
   for(const [a,c] of [[r,b],[b,r]]){mood(a,c.id).peace=g.month+6;a.leader.relations[c.id]='Truce'}
 }else{r.private.world.partner={bank:b.id,until:g.month+6};x.partner={bank:r.id,until:g.month+6}}
 ctx.log(b.name+' and '+r.name+' agreed to '+(z.kind==='truce'?'a six-month truce.':'share development loans for six months.'),null,'rival');
}
root.Rivals49={market,plan,agenda,note,mood,profile,intensity,styles};
World49.register({id:'diplomacy',init,validate,prepare,beforeMove});
})(globalThis);
