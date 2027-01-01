/* Division heads own their standing instructions. Public profiles identify a
   recruitment target without publishing its pay, loyalty or conduct file. */
(function(root){
'use strict';
const {round,floor,ceil,min,max}=Math,{plain,bound,within,money,sum}=World49;
const divisions=['business','acquiring','cards','wealth','insurance'];
const first=['Jordan','Dana','Ren','Parker','Samira','Sasha','Miguel','Taylor','Ira','Sal','June','Terry','Kelly','Rashad','Lou','Mira','Em','Nia','Reese','Lee'];
const last=['Byrd','Leung','García','Clark','Lowe','Hale','Ross','Kaur','Patel','Cho','Perez','Reed','Diaz','Hart','Jin','Santos','Ortiz','Ray','Das','Wong','Wells','Reyes','Chen'];
const conduct={bribe:'Bribe a project official',insider:'Approve an insider loan',hide:'Conceal loan losses'};
const modes={manual:'I decide',suggest:'Suggest',auto:'Approve within limit'};
function hire(g,b,k,roundNo=0){
 const i=divisions.indexOf(k),n=(Number(b.id.slice(1))*5+i+roundNo*73);
 const f=g.opts.seed*19+n*1531;
 return {name:first[f%first.length]+' '+last[(floor(f/first.length)+n)%last.length],skill:45+f%48,
   loyalty:49+(floor(f/53)%40),ambition:35+(floor(f/13)%64),honesty:29+(floor(f/31)%69),salary:0,request:0};
}
function publish(b){
 b.executives=Object.fromEntries(Object.entries(b.private.world.leadership.heads).map(([k,v])=>[k,{name:v.name,strength:v.skill>=75?'Expert':v.skill>=60?'Experienced':'Developing'}]));
}
function init(g,b,x){
 if(!x.leadership){
   x.leadership={heads:Object.fromEntries(divisions.map(k=>[k,hire(g,b,k)])),cases:[],investigation:0,fine:0,hidden:0,insider:0,offers:{}};
   publish(b);
 }
 x.settings.leaders??={};
}
const rule=(b,p,k)=>({...{mode:'manual',budget:15000},...b.private.world.settings.leaders[k],...p.world?.leaders?.rules?.[k]});
function validate(g,b,v,p){
 const x=b.private.world.leadership;
 if(!plain(v,['rules','raise','recruit','action','audit']))return 'Check leadership decisions.';
 if(v.rules!==undefined){
   if(!plain(v.rules,divisions))return 'Choose a current division.';
   for(const z of Object.values(v.rules))if(!plain(z,['mode','budget'])||typeof z.mode!=='string'||!Object.hasOwn(modes,z.mode)||!within(z.budget,0,5e7))return 'Set an executive rule and budget.';
 }
 if(v.raise!==undefined){
   if(!plain(v.raise,divisions)||Object.values(v.raise).some(n=>!within(n,0,5000)||n%100))return 'Choose a whole raise in $100 steps.';
   if((b.private.world.rescue||p.world?.safety?.action==='rescue')&&Object.values(v.raise).some(Boolean))return 'The public rescue freezes pay.';
 }
 if(v.recruit!==undefined){
   const z=v.recruit;
   if(!plain(z,['bank','line','raise'])||!divisions.includes(z.line)||!within(z.raise,500,5000)||z.raise%100||!g.banks.some(t=>t.active&&t.id===z.bank&&t.id!==b.id&&t.executives))return 'Choose an active bank, a division and a monthly offer.';
   if(b.private.world.rescue||p.world?.safety?.action==='rescue')return 'No recruitment during a public pay freeze.';
 }
 if(v.audit!==undefined&&(typeof v.audit!=='boolean'||!g.opts.scandals))return 'Enable scandals at campaign setup.';
 if(v.action!==undefined){
   if(!g.opts.scandals||typeof v.action!=='string'||!Object.hasOwn(conduct,v.action)||x.investigation||x.fine||v.audit)return 'The conduct order is unavailable.';
   if(v.action==='bribe'&&!Object.keys(p.world?.desk?.offers||{}).some(id=>id.startsWith('build-')))return 'Bid for a development project before approaching the official.';
   if(v.action==='insider'&&(x.insider||b.cash-Econ.ratioReserve(b,b.policy)<325000))return 'An insider loan needs $325,000 of free cash and no earlier insider balance.';
 }
 return '';
}
function propose(g,b,plan,results){
 if(plan.hold||!b.private.world)return plan;
 let q=plan;
 for(const k of divisions){
   const z=rule(b,plan,k),key=Scale48.teamOf[k];
   if(z.mode==='manual'||plan.scale?.[k]?.[key]!==undefined)continue;
   const now=Scale48.config(b,q,k)[key],r=Scale48.book(b).last?.[k],head=b.private.world.leadership.heads[k];
   const cost=Scale48.pay[key]+3500;
   const live=!b.distress&&b.cash-Econ.ratioReserve(b,b.policy)>cost*4&&Econ.capital(b)>9.4;
   const want=!now||r?.net>cost*(2.1-head.ambition/100)||k==='cards'&&r?.applied>r?.capacity;
   if(!want||now>=20000)continue;
   const patch={scale:{...q.scale,[k]:{...q.scale?.[k],[key]:now+1}}},trial={...q,...patch};
   const blocked=cost>z.budget?'Over the executive limit':!live?'Preserve reserves':Econ.validate(g,b,trial);
   const applied=!blocked&&z.mode==='auto';if(applied)q=trial;
   results.push({key:'head-'+k,text:head.name+' · '+Scale48.teamNames[key]+' to '+(now+1),cost,blocked,applied,patch});
 }
 return q;
}
function prepare(g,b,x,v,p,ctx){
 const h=x.leadership;
 if(v?.rules)Object.assign(x.settings.leaders,v.rules);
 if(v?.recruit&&ctx.rng)h.recruit=v.recruit;
 h.act=v?.action||'';
}
function quote(g,b,v,rows,room,actual,p){
 const h=b.private.world.leadership;
 const expenses={},gains={};let fees=0,overhead=0;
 for(const k of divisions){
   const a=h.heads[k],r=rows[k],raise=v?.raise?.[k]||0;
   const expense=a.salary+raise,productivity=bound((a.skill-60)*.00055+(a.loyalty-60)*.00021,-.025,.028);
   const gain=round(max(0,r.fees+r.interest)*productivity);
   expenses[k]=expense;gains[k]=gain;fees+=gain;overhead+=expense;
   World49.attribute(r,{fees:gain,overhead:expense},'leader');
 }
 const audit=!!v?.audit,action=v?.action||'',reveal=!!h.fine||audit;
 const cover=action==='hide'?max(0,min(130000,round((rows.cards.losses+rows.business.losses+(b.income?.losses||0))*.7))):0;
 const hidden=reveal?0:h.hidden+cover;
 const advance=action==='insider'?min(250000,room):0;
 const lost=round(h.insider*.052),insider=max(0,h.insider-lost-ceil(h.insider*.058))+advance;
 const gain=round(advance*.12),fine=h.fine+(audit&&h.cases.length?20000*h.cases.length:0);
 overhead+=fine+(v?.recruit?4000:0)+(action==='bribe'?15000:0)+(audit?8500:0);
 return {expenses,gains,fees:fees+gain,overhead,interest:round(h.insider*.008),loans:insider+hidden,losses:lost+(reveal?h.hidden:0)-cover,
   advance,gain,insider,hidden,action,cover,fine,audit};
}
function commit(g,b,r,ctx){
 const x=b.private.world,h=x.leadership;
 const v=x.pending?.leaders;
 h.hidden=r.hidden;h.insider=r.insider;
 if(r.fine||r.audit){
   h.cases=[];h.investigation=0;h.fine=0;
   ctx.log('Conduct review closed. '+money(r.fine)+' in penalties and all deferred losses have been recognized.',b.id,'risk');
 }
 if(r.action&&(r.action!=='insider'||r.advance)&&(r.action!=='hide'||r.cover)){
   h.cases.push({action:r.action,age:0,amount:r.cover||r.advance||15000});
   ctx.log(conduct[r.action]+' · this decision can trigger a leak or an investigation.',b.id,'risk');
 }
 for(const [k,a] of Object.entries(h.heads)){
   const pay=v?.raise?.[k]||0;
   if(pay){a.salary+=pay;a.loyalty=min(100,a.loyalty+ceil(pay/65));if(pay>=a.request)a.request=0}
 }
 delete h.act;
}
function investigate(g,b,ctx){
 const h=b.private.world.leadership;if(!g.opts.scandals||!h.cases.length||h.fine)return;
 for(const c of h.cases)c.age++;
 if(h.investigation){
   h.investigation--;
   if(!h.investigation){
     h.fine=110000+h.cases.length*45000+round(sum(h.cases,c=>c.amount)*.37);
     const k=h.cases.some(c=>c.action==='bribe')?'acquiring':'business';
     const departed=h.heads[k];h.heads[k]=hire(g,b,k,g.month);
     b.rep=max(0,b.rep-18);b.compliance=min(100,b.compliance+24);b.people.morale=max(0,b.people.morale-13);
     b.private.world.reputationHit=(b.private.world.reputationHit||0)+26;
     ctx.log(b.name+' faces '+money(h.fine)+' in fines after an investigation. '+departed.name+' resigned. Trust and morale fell.',null,'risk');
   }
 }else{
   const honesty=max(...Object.values(h.heads).map(v=>v.honesty));
   const leak=ctx.rng()<.025+h.cases.length*.03+honesty*.00085;
   if(leak||h.cases[0].age>=9||Policy48.due(g,b)===g.month){
     h.investigation=2;
     b.private.world.reputationHit=(b.private.world.reputationHit||0)+12;
     ctx.log((leak?'A whistleblower at ':'An examiner at ')+b.name+' reported possible misconduct. An investigation has opened.',null,'risk');
   }
 }
}
function beforeMove(g,banks,ctx){
 const byId=new Map(banks.map(b=>[b.id,b]));
 const plans=[];
 for(const b of banks){
   const x=b.private.world,h=x.leadership;
   investigate(g,b,ctx);
   for(const [k,a] of Object.entries(h.heads)){
     const offer=h.offers[k];
     if(offer){
       const bidder=byId.get(offer.from);
       if(bidder&&!bidder.private.world.rescue&&a.name===offer.name&&a.loyalty+min(20,a.salary/150)<offer.raise/55+a.ambition*.42){
         plans.push({b,bidder,k,a,offer});
       }else ctx.log(a.name+' stayed at '+b.name+'.',null,'rival');
       delete h.offers[k];
     }
     if((g.month+divisions.indexOf(k))%6===0){
       if(a.request)a.loyalty=max(5,a.loyalty-8);
       if(!a.request&&a.ambition>62&&a.salary<2600&&b.profit>40000){
         a.request=ceil((a.ambition-40)/10)*100;
         ctx.log(a.name+' requests '+money(a.request)+' more per month for leading '+Scale48.sectionNames[k]+'.',b.id,'manager');
       }
     }
   }
 }
 // Resolve simultaneous moves before assigning the new heads, so a swap
 // doesn't replace a manager who just arrived with a temporary appointment.
 for(const {b,k} of plans)b.private.world.leadership.heads[k]=hire(g,b,k,g.month);
 for(const {b,bidder,k,a,offer} of plans){
   bidder.private.world.leadership.heads[k]={...a,salary:offer.raise,loyalty:70,request:0};
   Rivals49.note(g,b,bidder.id,-22,'Recruited '+a.name);
   b.people.morale=max(0,b.people.morale-4);
   ctx.log(a.name+' left '+b.name+' to lead '+Scale48.sectionNames[k]+' at '+bidder.name+'.',null,'rival');
 }
 for(const b of banks){
   const h=b.private.world.leadership,z=h.recruit;
   if(!z)continue;
   delete h.recruit;
   const target=byId.get(z.bank);if(!target)continue;
   const t=target.private.world.leadership,a=t.heads[z.line];
   if(!t.offers[z.line]||t.offers[z.line].raise<z.raise){
     t.offers[z.line]={name:a.name,from:b.id,raise:z.raise};
     ctx.log(b.name+' offered '+a.name+' a position. You have one month to respond in Leadership.',target.id,'rival');
   }
 }
 for(const b of banks)publish(b);
}
function ai(g,b,p){
 const h=b.private.world.leadership,n=+b.id.slice(1);
 const v={};
 if(!b.private.world.rescue&&p.world?.safety?.action!=='rescue'&&b.profit>40000){
   for(const [k,a] of Object.entries(h.heads))if((h.offers[k]||a.request)&&a.skill>66&&a.salary<2500){
     v.raise={[k]:h.offers[k]?1800:a.request};break;
   }
   if((g.month+n)%17===0&&b.profit>85000){
     const k=divisions[floor(g.month/17)%5],bank=g.banks.find(t=>t.active&&t.id!==b.id&&t.executives?.[k]?.strength==='Expert'&&h.heads[k].skill<66);
     if(bank)v.recruit={bank:bank.id,line:k,raise:3200};
   }
 }
 if(g.opts.scandals&&!h.fine&&!h.investigation&&h.heads.business.honesty<53&&(g.month+n)%9===0){
   v.action=Object.keys(p.world?.desk?.offers||{}).some(k=>k.startsWith('build-'))?'bribe':b.distress||h.insider?'hide':'insider';
 }
 if(!Object.keys(v).length||validate(g,b,v,p))return;
 return {...p,world:{...p.world,leaders:v}};
}
function transfer(g,a,b){
 const x=a.private.world.leadership,y=b.private.world.leadership;
 y.cases.push(...x.cases);y.fine+=x.fine;y.insider+=x.insider;y.hidden+=x.hidden;
 y.investigation=max(y.investigation,x.investigation);
 for(const k of divisions)if(x.heads[k].skill>y.heads[k].skill)y.heads[k]=x.heads[k];
 publish(b);
}
root.People49={divisions,rule,modes,conduct,propose};
World49.register({id:'leaders',init,validate,prepare,quote,commit,beforeMove,ai,transfer});
})(globalThis);
