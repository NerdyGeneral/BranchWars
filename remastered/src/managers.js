/* Monthly manager mandates. A proposed order must fit both its own envelope and
   the combined bank plan. No planning step reads another seat's pending orders. */
(function(root){
'use strict';
const {min,max,round,floor}=Math;
const styles={
 Community:['network','operations','risk','digital','commercial','acquisition'],
 Commercial:['commercial','risk','operations','digital','network','acquisition'],
 Digital:['digital','network','operations','commercial','risk','acquisition'],
 Premium:['network','commercial','risk','operations','digital','acquisition']
};
const departments={
 development:['People','Train a generalist or promote a qualified specialist.',36000,100000],
 staffing:['Staff coverage','Fill open posts and cover shortfalls with temporary staff.',12000,24000],
 leadership:['Leadership','Appoint a qualified leader (+$1,500 monthly) or match a competing offer (+$750 monthly).',22000,60000],
 care:['Morale','Pay a retention bonus when morale is below 52.',12000,100000],
 compliance:['Compliance','Review files or commission an audit before risk reaches 55.',30000,60000],
 research:['Research','Fund the first unfinished goal. With an empty queue, follow the bank identity.',40000,250000],
 premises:['Offices','Repair the most worn office below 75% condition.',50000,350000],
 outreach:['Marketing','Advertise in the focus district when the current campaign ends.',60000,60000],
 collection:['Collections','Start collections when payments fall behind. Costs $3,800 per month while active.',0,0]
};
const dollars=n=>'$'+n.toLocaleString('en-US');
const modes={manual:'I decide',suggest:'Suggest only',auto:'Act within limits'};
const valid=(n,limit)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
const settings=(b,p={})=>({...b.private?.mandates,...p.mandates});
function validate(g,b,p){
 const m=p.mandates;
 if(m!==undefined){
   if(!m||typeof m!=='object'||Array.isArray(m))return 'Check department settings.';
   for(const [key,v] of Object.entries(m)){
    if(key==='queue'){
     if(!Array.isArray(v)||v.length>5||v.some(x=>!x||!Object.hasOwn(Strategy.paths,x.path)||!valid(x.tier,4)||!x.tier||typeof x.path!=='string'||!valid(x.model,2)||!valid(x.route,1)))return 'Choose up to five research goals and their routes.';
    }else if(key==='floor'){
     if(!valid(v,50000000))return 'Choose a cash cushion between $0 and $50 million.';
    }else if(!Object.hasOwn(departments,key)||!v||!Object.hasOwn(modes,v.mode)||typeof v.mode!=='string'||!valid(v.budget,departments[key][3]))return 'Check the authority and limit for each department.';
   }
 }
 if(p.hold!==undefined&&typeof p.hold!=='boolean')return 'Check the manager pause.';
 if(p.statement!==undefined&&(typeof p.statement!=='string'||p.statement.length>160))return 'Keep your bank announcement under 161 characters.';
 return '';
}
function nextGoal(b,config,urgent){
 if(config.queue?.length)return config.queue.find(q=>Strategy.tier(b,q.path)<q.tier);
 const order=styles[b.style]||styles.Community;
 const ranked=urgent?['risk','operations',...order]:order;
 for(const tier of [1,2,3,4])for(const path of ranked){
  if(Strategy.tier(b,path)>=tier)continue;
  const model=path==='digital'&&b.style==='Digital'?0:path==='risk'?0:path==='operations'?2:b.style==='Premium'?2:0;
  return {path,tier,model,route:b.style==='Digital'||path==='operations'?1:0};
 }
}
function research(b,p,config,budget,urgent){
 if(p.strategy?.study)return;
 if(root.Studies?.target(b,p)&&!p.strategy?.research){
   const study=Studies.suggest(null,b,p,budget);
   if(study)return [{strategy:{...p.strategy,study}},Studies.nodes[study.id].name];
   return;
 }
 const q=nextGoal(b,config,urgent);
 if(!q||p.strategy?.research&&Object.keys(p.strategy.research).length)return;
 const at=Strategy.progress(b,q.path);
 const fund=min(at.limit,budget);
 if(fund<min(1000,at.limit))return;
 const order={fund,model:at.at>=1?at.model:q.model,route:at.at>=2?at.route:q.route};
 return [{strategy:{...p.strategy,research:{[q.path]:order}}},Strategy.paths[q.path].name+' · tier '+(at.at+1)];
}
function candidate(g,b,p,key,config,limit){
 const people=p.people||{},roster=People.project(b,p).roster,head=roster.length;
 const risk=Econ.riskReport(g,b,p);
 switch(key){
 case 'research':return research(b,p,config,limit,b.compliance>=45);
 case 'development':{
   if(people.train||people.promote||p.hire<0)return;
   const leader=roster.find(x=>People.canPromote(x)&&x.rank===3);
   const trained=roster.filter(x=>x.skill).length;
   if(leader&&trained>=2&&!roster.some(x=>x.rank>=4))return [{people:{...people,promote:leader.id}},'Promote '+leader.name];
   if(roster.some(x=>x.training)||trained>=Math.ceil(head*.55))return;
   const priority={Digital:'retail',Commercial:'service',Community:'retail',Premium:'lending'}[b.style];
   const load=x=>(x.team===priority?2:0)+(risk.next>40&&x.team==='operations'?4:0)-roster.filter(z=>z.skill===x.team).length*3;
   const x=roster.filter(x=>x.age>0&&!x.skill).sort((a,c)=>load(c)-load(a))[0];
   if(x)return [{people:{...people,train:{id:x.id,role:x.team}}},'Train '+x.name+' in '+People.teams[x.team]];
   return;
 }
 case 'care':if(!people.care&&head&&b.people.morale<52)return [{people:{...people,care:'bonus'}},'Retention bonus for '+head+' bankers'];return;
 case 'staffing':case 'leadership':{
   if(!People.recommend)return;
   const result=People.recommend(g,b,p,key==='staffing'?{sites:true,reallocations:true,vendor:limit}:{leadership:limit});
   if(result&&Object.keys(result).length&&JSON.stringify(result)!==JSON.stringify(people))
      return [{people:result},key==='staffing'?'Cover open posts and service gaps':'Leadership appointment'];
   return;
 }
 case 'premises':{
   if(p.refit||p.branch||p.works)return;
   const site=Works.sites(b).sort((a,c)=>a.condition-c.condition)[0];
   if(site&&site.condition<75)return [{refit:{site:site.id,district:site.district,action:'repair'}},'Repair '+g.districts.find(d=>d.id===site.district).name+' office'];
   return;
 }
 case 'outreach':{
  if(!p.marketing&&!p.invest&&!b.controls.ads&&!b.controls.campaign){
    const order=Markets43.ai(g,b,p,limit);
    if(order)return [{marketing:order},'Run targeted outreach'];
  }
  return;
 }
 case 'compliance':{
   if(p.remedy||p.invest==='audit'||risk.next<45)return;
   if((risk.next>=65||!risk.ops)&&!p.invest&&limit>=60000)return [{invest:'audit'},'Independent audit'];
   if(risk.ops>1&&limit>=30000)return [{remedy:'monitor'},'Strengthen monitoring'];
   if(risk.ops)return [{remedy:'review'},'Review open files'];
   return;
 }
 case 'collection':{
   if(p.products?.collections!==undefined||p.products?.collectionShare!==undefined||!Products.collectionSlots||b.products.collections)return;
   const late=Object.values(b.private.book).reduce((s,row)=>s+Object.values(row).reduce((n,v)=>n+(v.late||0),0),0);
   if(late>b.loans*.005)return [{products:{...p.products,collections:true,collectionShare:25,recovery:'balanced'}},'Reserve 25% of lending time for collections'];
 }
 }
}
function propose(g,b,draft={},overrides){
 const config=overrides||settings(b,draft),results=[];
 let plan=draft;
 if(!draft.hold)for(const key of ['compliance','care','staffing','development','leadership','research','premises','collection','outreach']){
   const rule=config[key];if(!rule||rule.mode==='manual')continue;
   const v=candidate(g,b,plan,key,config,rule.budget);if(!v)continue;
   const [patch,text]=v,trial={...plan,...patch},cost=Econ.moneyCost(b,trial)-Econ.moneyCost(b,plan);
   let blocked=cost>rule.budget?'Over the department limit':Econ.validate(g,b,trial);
   // 4.8 managers spread spending over time. Each item waits for its turn, so
   // the yearly bill stays near a third of profit. Urgent work never waits.
   if(!blocked&&g.opts.scale&&!overrides&&cost>0&&!['compliance','care','staffing'].includes(key)){
     const pace=Math.max(6000,Math.round(max(0,b.profit)*.1)),every=Math.ceil(cost/pace),turn=(g.month+Object.keys(departments).indexOf(key)*3)%every;
     if(['development','leadership'].includes(key)&&cost>b.profit*.5)blocked='Waiting until monthly profit reaches '+dollars(cost*2)+'. This would not pay back yet';
     else if(turn)blocked='Saving for this. Next turn in '+(every-turn)+' month'+(every-turn===1?'':'s');
   }
   if(!blocked&&overrides?.spend!==undefined&&cost>0&&Econ.moneyCost(b,trial)>overrides.spend&&!['compliance','care'].includes(key))blocked='Rebuilding earnings';
   if(!blocked&&cost>0){
    const f=Econ.forecast(g,b,trial);
    if(f.margin<(config.floor||0)||b.cash-Econ.moneyCost(b,trial)-f.reserve-f.netLoans<(config.floor||0))blocked='Protected cash cushion';
    else if(f.capital<8&&key!=='compliance')blocked='Capital below 8%';
   }
   const applied=!blocked&&rule.mode==='auto';
   if(applied)plan=trial;
   const exposed={...patch};
   if(!applied&&patch.people){
      // A suggestion must not promote a different manager's automatic order
      // to a manual one when it is approved.
      const own={...draft.people};
      for(const [k,v] of Object.entries(patch.people))if(v!==plan.people?.[k])own[k]=v;
      exposed.people=own;
   }
   results.push({key,text,cost,blocked,applied,patch:exposed});
 }
 if(g.opts.nation&&!overrides)plan=Nation.delegate(g,b,plan,results,config.floor||0);
 if(g.world&&!overrides&&!draft.hold){
   plan=People49.propose(g,b,plan,results);
   plan=Bids49.propose(g,b,plan,'auto');
 }
 return {plan,results};
}
function ai(g,b,base){
 const level=g.opts.difficulty||'standard';
 if(level==='legacy')return base;
 const hard=level==='expert',gentle=level==='relaxed',n=+b.id.slice(1);
 const stressed=b.distress||Econ.capital(b)<9.4||b.compliance>=60||b.cash<b.deposits*.085;
 let p={...base};
 // Retain earnings for future projects. The first small research grant and
 // course are financed by opening capital, later ambitions by real profits.
 const operating=max(0,b.profit+(b.income?.projects||0));
 const investable=max(0,b.earnings)+max(0,operating-12000);
 const spend=g.month<=2?100000:floor(operating*(hard?.44:.55)+investable*(hard?.08:.11));
 if(p.branch&&b.staff&&b.branches.length&&investable<Works.cost(b,p)*(hard?1.8:1.4)){delete p.branch;delete p.office}
 if(['training','digital'].includes(p.invest)&&spend<60000)delete p.invest;
 if(p.contest&&spend<45000&&!stressed)delete p.contest;
 if(!stressed&&p.policy){
   const surplus=b.cash-b.deposits*.12;
   const room=Econ.capital(b);
   const yieldBuffer=hard?.6:gentle?.15:.35;
   p.policy={...p.policy,loanRate:min(15,max(7.25,round((p.policy.loanRate+yieldBuffer)*20)/20)),
    depositRate:max(.8,round((p.policy.depositRate-(surplus>750000?(hard?.62:.35):.05))*20)/20),
    growth:room>11&&surplus>900000?(hard?79:69):room<10?26:p.policy.growth};
   if(hard&&!p.funding&&!b.debt&&surplus>1450000&&room>11)p.funding=g.baseRate>=5?'six':'invest';
   if(hard&&g.opts.boardCalls!=='off'&&!p.response){
     const good=['a','b'].map(response=>({response,...Council.answer(b,{response})})).sort((a,c)=>{
       const value=x=>(x.savings||0)-(x.cost||0)+(x.appeal||0)*220+(x.rep||0)*850-(x.risk||0)*1200+(x.morale||0)*400;
       return value(c)-value(a);
     })[0];
     if((good.cost||0)===0&&(good.risk||0)<=2&&(good.morale||0)>=0)p.response=good.response;
   }
 }
 if(Econ.validate(g,b,p))p=base;
 const accept=patch=>{
   const test={...p,...patch};
   if(Econ.validate(g,b,test))return false;
   p=test;return true;
 };
 if(stressed){
   if(!Econ.assistance(g,b)&&b.distress&&!p.branch)accept({aid:true});
   if(b.compliance>=50&&!p.invest)accept({invest:'audit'});
   if(Recovery.ordinary(b)&&b.cash>b.deposits*.15+250000)accept({funding:'repay'});
   if(g.loans.some(l=>l.bank===b.id&&l.arrears))accept({workout:{loan:g.loans.find(l=>l.bank===b.id&&l.arrears).id,action:'extend'}});
 }
 // Expansion and hiring react to underserved markets and recent losses.
 const mature=g.month>2,prior=g.history.at(-2)?.stats[b.id],state=g.history.at(-1)?.stats[b.id];
 const falling=prior&&state&&prior.deposits>state.deposits*1.015;
 if(!stressed&&hard&&mature){
   let best=-Infinity,target;
   for(const [i,d] of g.districts.entries()){
     const local=d.share[b.id]||0,loss=(prior?.share[i]??local)-local;
     const opp=Object.keys(d.share).filter(k=>k!==b.id);
     const gap=Math.max(0,...opp.map(k=>d.share[k]))-local;
     const due=g.companies.filter(c=>c.district===d.id&&c.due<=g.month).length;
     const value=loss*4+(Math.abs(gap)<8?8:0)+due*(b.style==='Commercial'?5:1)+d.population/1000;
     if(value>best){target=d;best=value}
   }
   if(target)accept({policy:{...p.policy,focus:target.id}});
   if(falling)accept({strategy:{mix:75},policy:{...p.policy,depositRate:min(9,(p.policy?.depositRate??b.policy.depositRate)+.25)}});
 }
 if(!stressed&&mature&&!p.hire&&b.staff<18&&(People.contracts(g,b)>=Econ.serviceSlots(b,p)-1||b.people.morale<53)&&b.profit>18000){
   const service=People.contracts(g,b)>=Econ.serviceSlots(b,p)-1;
   const team=service?'service':'retail';
   accept({hire:1,policy:{...p.policy,[team]:(p.policy?.[team]??b.policy[team])+1}});
 }
 const config={floor:gentle?280000:hard?100000:180000,spend};
 const permit=(key,budget)=>config[key]={mode:'auto',budget};
 permit('care',18000);permit('compliance',60000);
 const tempo=gentle?4:hard?2:3;
 if(!stressed){
   if(g.month===1||g.month%tempo===1||hard&&b.profit>75000)permit('research',min(max(0,spend-Econ.moneyCost(b,p)),gentle?25000:hard?78000:50000));
   if(g.month===2||(g.month+n)%(tempo+2)===0&&b.people.roster.filter(x=>x.skill).length<max(2,floor(b.staff/4)))permit('development',36000);
   if(!gentle&&g.month%4===0)permit('leadership',30000);
   permit('premises',110000);
   if(mature)permit('staffing',hard?12000:6000);
   if(hard)permit('collection',0);
 }
 p=propose(g,b,p,config).plan;
 if(root.Studies?.suggest&&!stressed&&!gentle&&g.month>=5&&g.month%(hard?3:5)===0&&!p.strategy?.research&&b.profit>15000){
   const study=Studies.suggest(g,b,p,min(max(0,spend-Econ.moneyCost(b,p)),hard?52000:32000));
   if(study)accept({strategy:{...p.strategy,study}});
 }
 // Only a computer-run franchise chooses its own lineup. A caretaker keeps
 // the player's offers and debt ceiling, even during a missed turn.
 if(g.opts.boomtowns&&mature&&!stressed&&b.products.cards!=='off'&&!g.players.some(x=>x.bank===b.id)){
   const lineup={Digital:['cashback','premium'],Commercial:['lowRate'],Community:['cashback'],Premium:['premium']};
   const cardOffers=lineup[b.style]||['cashback'];
   if(!g.opts.scale&&cardOffers.join()!==b.products.cardOffers.join())accept({products:{...p.products,cardOffers}});
 }
 if(!stressed&&mature){
   if(!gentle&&b.style==='Digital'&&!b.private.platform&&b.cash>b.deposits*.12+200000&&g.month>=6&&investable>240000)accept({platform:'build'});
   if(!gentle&&(falling||g.month%5===n%5)&&b.profit>15000&&spend-Econ.moneyCost(b,p)>12000){
     const marketing=Markets43.ai(g,b,p,hard?18000:10000);
     if(marketing)accept({marketing});
   }
   const want=b.style==='Digital'?['retail',Strategy.tier(b,'network')?'rewards':'highYield']:b.style==='Commercial'?['business','treasury']:b.style==='Premium'&&!g.opts.scale?['wealth','advice']:b.style==='Premium'?['retail',b.products.retail]:['retail','rewards'];
   if(b.products[want[0]]!==want[1])accept({products:{...p.products,[want[0]]:want[1]}});
   if(b.style==='Commercial'&&Strategy.tier(b,'risk')&&Strategy.tier(b,'commercial')&&b.products.mix[1]===0)
     accept({products:{...p.products,mix:[35,25,10,20,10]}});
   if(!gentle&&b.products.business==='treasury'&&Econ.serviceSlots(b,p)>People.contracts(g,b,p)&&g.opts.advanced){
     const c=g.companies.find(c=>c.status!=='Closed'&&c.treasury!==b.id&&c.due<=g.month);
     if(c)accept({bids:[...p.bids||[],{company:c.id,service:'treasury',price:Econ.priority(c)==='Price'?'value':'premium'}]});
   }
   if(hard||(g.month+n)%tempo===0){
     const target=g.companies.filter(c=>c.status!=='Closed'&&c.due<=g.month&&c.payroll!==b.id)
       .sort((a,c)=>c.employees-a.employees)[0];
     if(target&&Econ.serviceSlots(b,p)>People.contracts(g,b,p))
       accept({bids:[...p.bids||[],{company:target.id,service:'payroll',price:falling?'value':'standard'}]});
   }
   if(hard&&g.month%3===0){
     const best=Opportunities.offers(g).sort((a,c)=>Opportunities.score(b,c,p).power-Opportunities.score(b,a,p).power)[0];
     if(best)accept({opportunity:best.d.id});
   }
 }
 return p;
}
function record(g,b,p,results,ctx){
 if(p.mandates)b.private.mandates=settings(b,p);
 if(p.statement?.trim())ctx.log(b.name+' · '+p.statement.trim(),null,'announcement');
 for(const row of results)if(row.applied||row.blocked)ctx.log((row.applied?'Manager approved · ':'Manager held · ')+row.text+' · '+(row.blocked||dollars(row.cost)),b.id,'manager');
 const news=[];
 for(const [k,q] of Object.entries(p.strategy?.research||{})){
   const at=Strategy.progress(b,k,p);if(at.next>at.at)news.push(Strategy.paths[k].name+' tier '+at.next);
 }
 if(p.people?.promote)news.push('promoted a manager');
 if(p.people?.train)news.push('started specialist training');
 if(p.branch&&!b.branches.includes(p.branch))news.push('expanding in '+g.districts.find(d=>d.id===p.branch).name);
 for(const k of ['retail','business','wealth'])if(p.products?.[k]&&p.products[k]!==b.products[k])news.push(Products.programs[k][p.products[k]]);
 if(news.length)b.lastNews={month:g.month,text:news.join(' · ')};
}
root.Managers={settings,modes,departments,validate,ai,propose,record,nextGoal};
})(globalThis);

/* Receipts use opening choices and the resulting book. Only the current seat sees them. */
(function(){
 const cash=x=>'$'+Math.round(x).toLocaleString('en-US');
 Managers.receipt=function(g,b,p,ctx,forecast){
   const items=[];
   const quote=Econ.moneyCost(b,p),income=forecast?.expected[0]||Econ.forecast(g,b,p);
   const places=Object.fromEntries(g.districts.map(d=>[d.id,d.name]));
   const add=(what,value)=>items.push(what+' · '+value);
   if(p.hire)add(p.hire>0?'Recruitment':'Severance',cash(p.hire>0?People.hireCost(b,p.hire):-6000*p.hire));
   if(p.people)add('Staff development and support',cash(People.cost(b,p)));
   if(p.invest)add(({digital:g.opts.scale?'App quality upgrade':'Digital upgrade',training:'Credit training',audit:'Independent audit',marketing:'Local advertising'})[p.invest],cash(60000));
   if(p.remedy)add(Econ.remedies[p.remedy].name,cash(Econ.remedies[p.remedy].cost));
   if(p.products)add('Product changes',cash(Products.cost(b,p)));
   if(p.marketing)add('Outreach',cash(Markets43.cost(b,p)));
   if(p.cashOps)add('Cash and check equipment',cash(CashOps47.setup(b,p)));
   if(p.lobbying?.length)add('Lobbying',cash(Government47.cost(p)));
   for(const key of Object.keys(p.strategy?.research||{}))add(Strategy.paths[key].name,cash(p.strategy.research[key].fund)+' funded');
   if(p.strategy?.study)add(Studies.nodes[p.strategy.study.id].name,cash(p.strategy.study.fund)+' funded');
   for(const j of Works.schedule(b,p).list)if(!j.id||j.wait)add(Works.projects[j.type].name+' in '+places[j.district],(j.id?'':cash(j.paid)+' committed · ')+(j.wait||'Work started'));
   if(p.refit)add('Office change',cash(Works.cost(b,{...p,works:[],branch:undefined,platform:undefined})));
   if(p.platform)add('Digital platform',p.platform==='cancel'?'Stopped':cash(NetworkOffice.cost(b,p)));
   if(p.advance)add('One-month advance',cash(p.advance)+' requested');
   if(p.policy?.depositRate!==undefined||p.policy?.loanRate!==undefined){
    const rates=Econ.control(b,p);
    add('New pricing',rates.depositRate+'% deposits / '+rates.loanRate+'% loans');
   }
   if(p.funding)add('Treasury',({borrow:'Drew funds',repay:'Repaid debt',six:'Bought 6-month securities',long:'Bought 24-month securities',sell:'Sold securities',invest:'Bought floating securities'})[p.funding]);
   if(p.aid)add('Board rescue','$250,000 in capital');
   if(p.workout)add('Workout',p.workout.action);
   if(p.response)add('Board',p.response==='defer'?'Decision deferred':'Response '+p.response.toUpperCase());
   if(p.industry?.length)add('Industry',p.industry.length+' submitted · see deal outcomes');
   const start={cash:b.cash,deposits:b.deposits,loans:b.loans,profit:b.profit};
   return ()=>{
    for(const q of p.bids||[]){
      const c=g.companies.find(x=>x.id===q.company);
      const out=q.service==='loan'?(!q.amount?'Declined':g.loans.some(x=>x.company===c.id&&x.bank===b.id&&x.opened===g.month)?cash(q.amount)+' disbursed':'No draw'):
       q.leave?(c[q.service]===b.id?'Ends at renewal':'Released'):(c[q.service]===b.id?'Won or retained':'Unsuccessful');
      add(c.name+' / '+q.service,out);
    }
    if(items.length||p.mandates||p.hold){
     ctx.log('Orders quoted '+cash(quote)+' · posted '+cash(b.income.projects)+'. Forecast profit '+cash(income.profit)+' · actual '+cash(b.profit)+'.',b.id,'receipt');
     for(const item of items)ctx.log(item,b.id,'receipt');
    }
    b.private.bridge={from:start,quoted:quote,forecast:income.profit};
   };
 };
})();
