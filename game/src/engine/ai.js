// Current Core only: permanent models follow the bank's operating context,
// never its seat or an extra random draw. These are AI preferences, not changes
// to model payoffs or claims that a one-month choice optimizes the campaign.
function planResearchModel(g,p,branch,allocation){
 const s=p.stats,deposits=Math.max(1,s.deposits),sensitive=(s.rateSensitiveDeposits||0)/deposits,
  creditStress=g.economy.credit>1.3||s.compliance>45||tierRank(p)>=1,
  fundingPressure=s.loans>=deposits*.8||sensitive>=.25||s.emergencyDebt>0,
  projects=p.projects.map(project=>project.key),
  retailLed=allocation.service>=allocation.business;
 switch(branch){
  case'network':
   if((p.doctrine==='efficiency'||allocation.operations>=allocation.service+allocation.business)&&sensitive<=.1&&!s.emergencyDebt)return'franchisePartners';
   if(p.doctrine==='people'||allocation.service<allocation.business+allocation.lending||projects.some(key=>PROJECTS[key]?.kind==='branch'))return'regionalHub';
   return'retailDensity';
  case'digital':
   if(allocation.lending>allocation.service&&s.loans>0&&s.attention<=45)return'dataLedCredit';
   return p.doctrine==='efficiency'||allocation.operations>=allocation.service?'automation':'customerExperience';
  case'commercial':
   if(fundingPressure||allocation.service>allocation.business+allocation.lending||retailLed&&['community','people'].includes(p.doctrine))return'relationshipBanking';
   return allocation.lending>allocation.business&&!creditStress?'specializedCredit':'treasury';
  case'operations':
   if(creditStress)return'resilience';
   return allocation.service+allocation.lending>allocation.operations*2?'processRedesign':'lean';
  case'acquisition':
   if(s.attention>45||s.business+s.merchant>=researchRelationshipCapacity(p))return'integrator';
   if(p.doctrine==='commercial'||allocation.business>=allocation.service+allocation.lending||projects.some(key=>PROJECTS[key]?.kind==='acquisition'))return'dealmaker';
   return allocation.business>0?'consolidator':'integrator';
  case'risk':
   if(s.compliance>45||s.attention>45||g.economy.rate>=6)return'standing';
   if(creditStress||allocation.lending===0)return'provisioning';
   return s.loans<deposits*.8&&s.cash>=deposits*.05?'capitalEfficiency':'standing';
 }
}
function planProject(g,p,focus=p.focus,allocation=p.allocation,taken=[],committed=0){
 const spare=p.stats.cash-committed,room=executionCapacity(p,allocation)-usedCapacity(p,taken.map(k=>PROJECTS[k]));
 if(spare<150000)return null;
 const lean=spare<Math.max(150000,p.stats.deposits*.012);
 const recovery=ExpandedBusiness.enabled(p)?'correctiveAction':'remediation';
 const reentry=marketReentryPremium(g,p,focus),terms=k=>[9,10].includes(g.financialGroupVersion)?projectStartTerms(g,p,k,focus):projectTerms(p,k,focus,reentry),afford=k=>spare>=terms(k).cost&&terms(k).capacity<=room+1e-9,open=k=>!terms(k).running&&!taken.includes(k)&&!terms(k).retired&&(!lean||k===recovery)&&terms(k).capacity<=room+1e-9&&!terms(k).barred&&!terms(k).atMaximum,want=[];
 if(p.stats.compliance>42&&afford(recovery))want.push(recovery);
 if(ExpandedBusiness.enabled(p)&&!ExpandedBusiness.available(p)&&spare>900000&&p.stats.lastProfit>50000&&!taken.some(key=>PROJECTS[key]?.kind==='digitalPlatform')){const key=strategyLevel(p,'digital')>=1?'buildDigitalPlatform':'licenseDigitalPlatform';if(afford(key))want.push(key);}

 if(g.territories[focus]&&unlocked(g,g.territories[focus])&&(p.branches[focus]||0)<3&&simulationRandom()<.36){const specialties=g.territories[focus].specialties||[],facilityKey=p.doctrine==='commercial'&&specialties.some(x=>['business','merchant','wealth'].includes(x))?'branchCommercial':p.doctrine==='digital'||hasSpecialization(p,'digital','customerExperience')?'branchDigital':'branch';if(afford(facilityKey))want.push(facilityKey)}if(g.cycle>6&&g.territories[focus]&&unlocked(g,g.territories[focus])&&p.stats.cash>=projectCost(p,PROJECTS.acquisition)*1.3&&g.territories[focus].shares[g.players.indexOf(p)]<52&&simulationRandom()<.28)want.push('acquisition');const ready=want.filter(open);if(ready.length)return ready[0];
 const general=coreMultiplayer(g)?CORE_MULTIPLAYER_PROJECTS.filter(key=>!PROJECTS[key].target):
  ExpandedBusiness.enabled(p)?(p.stats.compliance>24||p.stats.attention>14?[recovery]:[]):['marketing','remediation'];
 const options=general.filter(k=>afford(k)&&open(k));return options.length?pick(options):null
}
/* Fill the staffed execution capacity rather than stopping at one initiative. */
function planPortfolio(g,p,focus,allocation,reservedCash=0){const taken=[],budget=executionCapacity(p,allocation);let committed=reservedCash;for(let i=0;i<5;i++){const key=planProject(g,p,focus,allocation,taken,committed);if(!key)break;if(usedCapacity(p,[...taken,key].map(x=>PROJECTS[x]))>budget+1e-9)break;taken.push(key);committed+=[9,10].includes(g.financialGroupVersion)?projectStartTerms(g,p,key,focus).cost:projectCost(p,PROJECTS[key])}return taken}
/* Hiring is now an ordinary spending decision for the bot too. */
function capabilityRemaining(p,key){const tiers=CAPABILITY_TIERS[key];return Math.max(0,tiers[tiers.length-1]-capabilitySpend(p,key))}
function planInvestments(g,p,committed){const out={};if(tierRank(p)>=2)return out;const spare=p.stats.cash-committed;if(spare<250000)return out;const fit={network:branchLevels(p)*2+p.allocation.service,digital:p.stats.digital/12+(p.doctrine==='digital'?2:0),commercial:(p.stats.business+p.stats.merchant)/22+p.allocation.business,operations:p.allocation.operations*1.6+p.projects.length,acquisition:p.stats.influence/9,...(researchProgramRules(p)?{risk:p.stats.loans/9e6+p.stats.compliance/14+(p.stats.chargeoffs/6e6)}:{})};if(p.doctrine==='community')fit.network+=1.5;if(p.doctrine==='commercial')fit.commercial+=1.5;if(p.doctrine==='efficiency')fit.operations+=1.5;if(p.doctrine==='people')fit.network+=1;const identity=Object.keys(fit).sort((a,b)=>fit[b]-fit[a])[0];const support={network:'digital',digital:'commercial',commercial:'operations',operations:'network',acquisition:'operations',risk:'commercial'};const lead=leadCapability(p)||identity;const ranked=[lead,support[lead]||identity,identity,...researchBranches(p)].filter((k,i,a)=>researchBranchTable(p)[k]&&a.indexOf(k)===i&&capabilityRemaining(p,k)>0);const targets=ranked.slice(0,spare>1200000?2:1);let budget=Math.floor(spare*.55);for(const key of targets){if(budget<90000)break;const amount=capabilityPaymentWithin(p,key,Math.min(CAPABILITY_CAP_PER_CYCLE,budget,capabilityRemaining(p,key)));if(!amount)continue;out[key]=(out[key]||0)+amount;budget-=amount}return out}
function planHiring(g,p,committed){
 if([7,8,9,10].includes(g.financialGroupVersion)){
  // Morale is not a recruitment prohibition for human players. Do not trap a
  // profitable understaffed AI behind that historical heuristic. Recruitment
  // still pays the ordinary cost, activates next month and adds actual payroll.
  if(tierRank(p)>=2||p.stats.emergencyDebt||fundingPosition(p).excess||p.stats.lastProfit<=0)return 0;
  const target=p.stats.staff<12?Math.min(2,12-p.stats.staff):p.stats.staff<22?1:0;
  let count=0;
  while(count<target){
   const next=count+1,payroll=next*bankBasePayroll(p),cost=hireCost(p,next);
   // Six months of additional gross payroll must remain in CASH; current bank
   // earnings must cover twice that run-rate. Do not reserve future payroll a
   // second time in capital: the whole-plan AI already retains its $200K equity
   // cushion above 10% risk coverage. No subsidiary or future cash funds a hire.
   if(p.stats.lastProfit<payroll*2||
    p.stats.cash-committed-cost<600000+payroll*6||
    pilotSpendingLimit(p,.10,200000)-committed<cost)break;
   count=next;
  }
  return count;
 }
 if(tierRank(p)>=2||p.stats.morale<45||p.stats.lastProfit<=0)return 0;const spare=p.stats.cash-committed;if(spare<900000)return 0;const target=p.stats.staff<12?2:p.stats.staff<22?1:0;let count=0;while(count<target&&hireCost(p,count+1)<=spare*.22)count++;return count
}
function chooseCompetitiveAction(g,index){const rivalIndex=coreMultiplayer(g)?coreRivalIndex(g,index):1-index;const p=g.players[index],r=g.players[rivalIndex],cash=p.stats.cash,liquidity=p.stats.cash/Math.max(1,p.stats.deposits),last=r.lastCompetitiveAction||'none',pressure=(g.buyoutPressure&&g.buyoutPressure[rivalIndex])||0,candidates=[];const add=(key,weight)=>{const status=competitiveActionStatus(p,key,g);if(status.eligible&&cash-COMPETITIVE_ACTIONS[key].cost>=220000&&staffingActionAffordable(g,index,key))candidates.push([key,weight])};if(pressure||tierRank(p)>=2)add('takeoverDefense',10+pressure*5);if(liquidity<.025||last==='depositRaid')add('liquidityDefense',8);if(last==='commercialRaid'||r.stats.business>p.stats.business*1.18)add('relationshipDefense',6);if(last==='talentRaid'||p.stats.morale<48)add('retentionDefense',7);if(r.stats.cash/Math.max(1,r.stats.deposits)<.035||tierRank(r)>=1)add('depositRaid',7+strategyLevel(p,'digital'));if(r.stats.business+r.stats.merchant>p.stats.business+p.stats.merchant*.9)add('commercialRaid',5+strategyLevel(p,'commercial'));if(r.stats.staff>6&&p.stats.influence>=20&&p.stats.morale>=45)add('talentRaid',3+strategyLevel(p,'acquisition'));if(!candidates.length)return'none';candidates.sort((a,b)=>b[1]-a[1]);const chance=g.difficulty==='analyst'?.35:g.difficulty==='chairman'?.82:.62;return simulationRandom()<chance?pick(candidates.slice(0,Math.min(2,candidates.length)))[0]:'none'}
function chooseBot(g,index){const p=g.players[index];normalizeAllocation(p);const opportunities=[...g.opportunities].sort((a,b)=>marketOpportunityScore(g,p,b)-marketOpportunityScore(g,p,a)),opp=g.difficulty==='analyst'&&simulationRandom()<.3?null:opportunities[0],open=activeTerritories(g).filter(([,t])=>unlocked(g,t)),focus=opp?opp.market:[...open].sort((a,b)=>a[1].shares[index]-b[1].shares[index]+(b[1].value-a[1].value)/5)[0][0],allocation={...p.allocation};const opsTarget=Math.min(4,1+Math.floor(p.stats.staff/9));let desired=(allocation.operations<opsTarget)?'operations':(operationsLevel(p)>=2&&allocation.operations<2)?'operations':opp?opp.dept:p.stats.compliance>40?'operations':g.economy.key==='downturn'?'lending':'service';if(g.difficulty==='analyst')desired=pick(Object.keys(ROLES));const donor=Object.keys(allocation).filter(k=>k!==desired).sort((a,b)=>allocation[b]-allocation[a])[0];if(allocation[donor]>1){allocation[donor]--;allocation[desired]++}const deposit=g.event.key==='ratewar'||g.economy.key==='tight'?'aggressive':p.stats.cash<500000?'margin':g.scenario==='growth'?'aggressive':'balanced',lending=tierRank(p)>=1||g.economy.credit>1.3||p.stats.compliance>45?'conservative':g.scenario==='growth'?'growth':'balanced',liquidity=p.stats.cash/p.stats.deposits*100,capital=tierRank(p)>=1?'liquid':liquidity<2?'liquid':g.economy.key==='expansion'?'reinvest':'balanced',decision=(p.stats.cash<350000&&['ratewar','community','outage','talent','viral','manager'].includes(g.event.key))?'b':(p.stats.compliance>45&&['audit','fraud','cyber','losses'].includes(g.event.key))?'a':simulationRandom()<.62?'a':'b',capitalAction=capitalRequestStatus(p).eligible&&(tierRank(p)>=2||liquidity<1.25)&&simulationRandom()<.82,competitiveAction=chooseCompetitiveAction(g,index);const actionCost=COMPETITIVE_ACTIONS[competitiveAction].cost;const staffingHires=[7,8,9,10].includes(g.financialGroupVersion)?planHiring(g,p,actionCost):0,staffingReserve=hireCost(p,staffingHires);const investments=planInvestments(g,p,actionCost+staffingReserve);const investTotal=Object.values(investments).reduce((s,x)=>s+x,0);let newProjects=planPortfolio(g,p,focus,allocation,actionCost+investTotal+staffingReserve);if(capitalAction)newProjects=newProjects.filter(k=>!['branch','acquisition'].includes(PROJECTS[k].kind));let running=actionCost+investTotal+staffingReserve;newProjects=newProjects.filter(k=>{const c=[9,10].includes(g.financialGroupVersion)?projectStartTerms(g,p,k,focus).cost:projectCost(p,PROJECTS[k]);if(running+c>p.stats.cash)return false;running+=c;return true});const hires=[7,8,9,10].includes(g.financialGroupVersion)?staffingHires:planHiring(g,p,running);const newProject=newProjects[0]||null;const products=researchAllowedProducts(p,{retail:g.economy.key==='tight'&&liquidity<2.5?'highYield':p.doctrine==='digital'||p.doctrine==='commercial'?'rewards':'essential',business:p.doctrine==='commercial'&&desired==='business'?'treasury':p.doctrine==='digital'?'entrepreneur':'relationship',credit:tierRank(p)>=1||g.economy.credit>1.3?'mortgage':g.economy.key==='expansion'&&['commercial','efficiency'].includes(p.doctrine)?'middleMarket':g.scenario==='growth'&&p.doctrine==='digital'?'consumer':'mortgage'}),specializations={...p.specializations};if(!researchProgramRules(p))for(const branch of Object.keys(investments)){if(strategyLevel(p,branch)>=1&&!p.specializations[branch]&&!specializations[branch]){const doctrineChoice={community:{network:'retailDensity'},commercial:{commercial:'treasury',acquisition:'dealmaker'},digital:{digital:'customerExperience'},efficiency:{operations:'lean'},people:{network:'regionalHub'}}[p.doctrine]||{};specializations[branch]=doctrineChoice[branch]||Object.keys(researchModelTable(p)[branch]||{})[index%2]||Object.keys(researchModelTable(p)[branch]||{})[0]}}
 // The existing settlement can adopt an already-earned model without another
 // payment. Also include a choice when this plan's paid research earns tier one.
 // Planning itself never grants capability or changes a permanent model.
 if(researchProgramRules(p)||ResearchTree.enabled(p))for(const branch of researchBranches(p)){
  const earned=strategyLevel(p,branch)>=1,funded=investments[branch]>0&&capabilitySpend(p,branch)+investments[branch]>=CAPABILITY_TIERS[branch][0];
  if(!specializations[branch]&&(earned||funded))
   specializations[branch]=planResearchModel(g,p,branch,allocation);
 }
 return{focus,allocation,depositPolicy:deposit,lendingPolicy:lending,capitalPolicy:capital,products,specializations,opportunity:opp?opp.id:null,newProject,newProjects,investments,hires,capitalAction,competitiveAction,decision}}
function chooseBaselinePlan(g,index){const plan=chooseBot(g,index),territory=g.territories[plan.focus];if(territory&&territory.exited&&territory.exited[index]){const open=activeTerritories(g).filter(([,t])=>unlocked(g,t)&&!(t.exited&&t.exited[index])).sort((a,b)=>a[1].shares[index]-b[1].shares[index]);if(open.length)plan.focus=open[0][0]}if(plan.opportunity){const opportunity=g.opportunities.find(o=>o.id===plan.opportunity),market=opportunity&&g.territories[opportunity.market];if(market&&market.exited&&market.exited[index])plan.opportunity=null}if(Array.isArray(plan.newProjects)&&(g.players[index].branches[plan.focus]||0)>=3)plan.newProjects=plan.newProjects.filter(k=>PROJECTS[k].kind!=='branch');plan.newProject=(plan.newProjects&&plan.newProjects[0])||null;return plan}
