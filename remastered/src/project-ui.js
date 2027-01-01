/* Read-only comparisons. These use the same plan, prices and limits as the
   month close. Picking an option goes through the normal, undoable order. */
globalThis.createProjectUI=function(ui){
'use strict';
const {btn,esc,money,kv,where,outlook}=ui;
const {immediate}=Econ;
const pts=n=>String(Math.round(100*n)/100);
const plus=n=>(n>0?'+':'')+pts(n);
const place=(g,id)=>esc(where(g.districts.find(d=>d.id===id)));
function options(key,name,items,value,closed,layout){
 return `<select data-key="o.${key}" aria-label="${name}" data-layout="${layout}" ${closed?'disabled':''}>
 ${items.map(([id,title,note,blocked])=>`<option value="${id}" data-note="${esc(note)}" ${id===(value||'')?'selected':''} ${blocked?'disabled':''}>${esc(title)}</option>`).join('')}
 </select>`;
}
function training(g,b,p,t=Econ.trainingPreview(g,b,p)){
 const chosen=p.invest==='training',max=t.level===10;
 return `<div class="loan-training">
  <div class="between"><b>Underwriting training</b><strong>${max?'Level 10 · Max':(chosen?'Planned · ':'')+'Level '+t.level+' → '+t.next}</strong></div>
  <div>${kv('Base household loss reduction',t.cut+'%'+(max?'':' → '+t.nextCut+'%'))}
  ${max?'':kv('Estimated losses avoided this month',money(t.saved))+kv('One-time cost',money(immediate.cost))+kv('Simple payback from loss savings',t.saved>0?Math.ceil(immediate.cost/t.saved)+' months':'No savings yet')}</div>
  <small>${max?'Training is complete.':`Bank-wide, starting this month. Adds ${immediate.training*100} household appeal points and 1 point to company bids. Payback assumes unchanged monthly losses. `}
  ${t.extraService?'This level adds '+t.extraService+' business service '+(t.extraService===1?'slot.':'slots.'):'Levels 3, 6 and 9 add one service slot per Business banker.'}
  For extra loan slots, staff a processing center.</small>
 </div>`;
}
function summary(g,b,p){
 let title;
 switch(p.invest){
   case 'digital':{
     const d=Econ.digitalPreview(b,p);
     title='App quality '+d.level+' → '+d.next+' · '+plus(d.household)+' household appeal points · '+plus(d.bid)+' to company bids · '+(d.monthly>0?'+':'')+money(d.monthly)+'/mo';
     break;
   }
   case 'training':{
     const t=Econ.trainingPreview(g,b,p);
     title='Underwriting training '+t.level+' → '+t.next+' · base household loss reduction '+t.cut+'% → '+t.nextCut+'%';
     break;
   }
   case 'marketing':
     title='Short ad in '+where(g.districts.find(d=>d.id===Econ.control(b,p).focus))+' · '+plus(immediate.ad*100)+' household appeal points for '+immediate.duration+' months';
     break;
   case 'audit':{
     const before=Econ.riskReport(g,b,{...p,remedy:undefined,invest:undefined}),after=Econ.riskReport(g,b,p);
     title='Compliance audit · risk before monthly checks '+before.base+' → '+after.base;
     break;
   }
   default:return '';
 }
 return 'Project · '+money(immediate.cost)+' once · '+title;
}
function immediateProject(g,b,p,closed){
 const prior=outlook(p.invest?{...p,invest:undefined}:p),current=outlook(p);
 const beforeProfit=prior.expected?.[0].profit,currentProfit=current.expected?.[0].profit;
 const d=Econ.digitalPreview(b,p),t=Econ.trainingPreview(g,b,p),focus=Econ.control(b,p).focus;
 const ad=b.controls.ads,long=b.controls.campaign;
 const base=Econ.riskReport(g,b,{...p,remedy:undefined,invest:undefined});
 const audit=Econ.riskReport(g,b,{...p,remedy:undefined,invest:'audit'});
 const items=[
   ['','No project','$0'],
   ['digital','App quality',d.delta?d.level+' → '+d.next+' / 100':'100 / 100 · Max',!d.delta],
   ['training','Underwriting training',t.level===10?'Level 10 · Max':'Level '+t.level+' → '+t.next,t.level===10],
   ['marketing','Short ad',ad?ad.left+' mo left':'Focus district · '+immediate.duration+' mo',!!ad?.left],
   ['audit','Compliance audit','Risk '+base.base+' → '+audit.base]
 ];
 const scope=place(g,ad?.district||focus);
 const remaining=long?.district===focus?Math.min(immediate.duration,long.left):0;
 let detail='';
 switch(p.invest){
   case 'digital':{
     const before=Works.baseAppeal('digital','retail',d.level)*100,after=Works.baseAppeal('digital','retail',d.next)*100;
     const products=Products.options(b,p),market=g.districts.find(area=>Products.market(products,area).retail==='rewards');
     const bonus=market?(Products.affinity(market,{...b,products,digital:d.next})-Products.affinity(market,{...b,products}))*100:0;
     detail=`<h3>App quality · bank-wide</h3>
       <div>${kv('App quality',d.level+' → '+d.next+' / 100')+
       kv('Monthly operating cost',(d.monthly>0?'+':'')+money(d.monthly))+
       kv('Base household appeal',plus(d.household)+' points')+kv('Company bid score',plus(d.bid))+
       kv('Local appeal per mature studio',pts(before)+' → '+pts(after))}</div>
       <small>${d.delta?'Permanent from this month.':'Already at the cap. Choose No project to avoid spending.'}
       ${d.delta&&(g.opts.advanced||g.opts.boomtowns)?(g.opts.advanced?'Service':'Merchant')+' bids gain another '+pts(d.priority)+' points when digital is the priority.':''}
       ${d.delta&&bonus?'Rewards checking adds '+pts(bonus)+' more appeal points where offered.':''}
       ${d.delta&&Street.enabled(g)?'Also helps win small business.':''}
       Application reviews stay the same.</small>`;
     break;
   }
   case 'training':detail=training(g,b,p,t);break;
   case 'marketing':
     detail=`<h3>Short ad · one district</h3><div>${kv('Focus district',scope)+
       kv('Household appeal','+'+immediate.ad*100+' points')+
       kv('Runs in','M'+g.month+' – M'+(g.month+immediate.duration-1))+
       kv('Recurring cost',money(0))}</div>
       <small>Starts this month. Set the focus on the map. An advertising campaign in the same district gives the same bonus.
       ${remaining?'The first '+remaining+' month(s) overlap with an active campaign.':'The two boosts never stack.'}</small>
       ${btn('page:city','Choose focus on map','flat')}`;
     break;
   case 'audit':
     detail=`<h3>Compliance audit · bank-wide</h3>
      <div>${kv('Risk before monthly checks',base.base+' → '+audit.base+' / 100')+
       kv('Risk removed this month',(base.base-audit.base)+' of '+Econ.remedies.audit.points+' possible')+
       kv('Estimated closing risk',base.next+' → '+audit.next+' / 100')+
       kv('Next exam','M'+audit.exam)}</div>
      <small>A one-time cut before this month’s review. Risk stops at zero. Staffing, concentration and loan growth can change it again. Replaces another compliance action.</small>
      ${btn('page:compliance','Check risk drivers','flat')}`;
     break;
   default:
     detail=`<h3>Compare improvements</h3><div class="compareProjects45">
       ${kv('App quality',d.delta?plus(d.household)+' appeal points · '+plus(d.bid)+' to bids':'App quality at maximum')}
       ${kv('Training',t.level===10?'Training complete':t.nextCut+'% loss reduction · '+money(t.saved)+' saved this month')}
       ${kv('Short ad',ad?'Active · '+scope:'+'+immediate.ad*100+' appeal points in '+scope)}
       ${kv('Audit',base.base-audit.base+' risk removed before review')}</div>
       <small>App quality and training last. The short ad runs for three months. An audit cuts risk once. Select a project to see its effect on your plan.</small>`;
 }
 return `<div class="projectLine45">
   <section class="instant45">
    <h2>Immediate project</h2>
    <p>One ${money(immediate.cost)} project this month. Construction runs separately.</p>
    ${options('invest','Immediate project',items,p.invest,closed,'projectChoices45')}
    <div class="projectProfit45">
     <b>M${g.month} profit</b>
     <span>Without project<strong>${prior.error?'Check plan':money(beforeProfit)}</strong></span>
     <span>With project<strong class="${currentProfit<0?'neg45':'pos45'}">${!p.invest?'—':current.error?'Check plan':money(currentProfit)}</strong></span>
    </div>
   </section>
   <section class="projectPreview45" aria-live="polite" aria-atomic="true">${detail}</section>
 </div>`;
}
function digitalLine(g,b,p){
 const d=Econ.digitalPreview(b,p),q=Strategy.progress(b,'digital',p),now=NetworkOffice.current(b);
 return 'App '+b.digital+(p.invest==='digital'?' → '+d.next:'')+' / 100 · Software '+q.at+' of 4 · Online opening '+(now?now.left?'starts soon':'live':'off');
}
function software(b,p){
 const q=Strategy.progress(b,'digital',p),path=Strategy.paths.digital;
 const research=path.tiers.map(([name,effect],i)=>{
   const due=path.costs[i]-(i===q.at?q.paid+q.fund:path.costs[i-1]||0);
   const status=i<q.at?'Active':i<q.next?'Planned':money(due)+(i===q.at&&q.fund?' left':'');
   return `<div class="softwareRow45${i===q.at?' next45':''}"><span><b>${name}</b><small>${StrategyUI.describe(effect)}</small></span><strong>${status}</strong></div>`;
 }).join('');
 const advanced=StrategyUI.nextDigitalStudy(b,p);
 const left=Studies.nodes[advanced].price-Studies.paid(b,advanced)-(p.strategy?.study?.id===advanced?p.strategy.study.fund:0);
 return `<section class="software45">
  <div class="between"><h3>Software</h3>${btn('software:research',q.at===4?'View research':'Choose & fund','flat')}</div>
  <p>Each tier adds 10 base application reviews per month. Research has its own budget.</p>
  <div>${research}</div>
  <button class="studyLink45" data-act="software:studies"><span>${Studies.nodes[advanced].name}
   <small>Advanced systems · ${StrategyUI.studyEffect(Studies.nodes[advanced])}</small></span>
   <strong>${left>0?money(left)+' left':Studies.complete(b,advanced)?'All six complete':'Planned'} →</strong>
  </button>
 </section>`;
}
function platform(g,b,p,closed){
 const N=NetworkOffice,current=N.current(b),next=N.pending(b,p);
 const ops=People.counts(b,p).operations,files=N.potential(b,p);
 const fronts=new Set(Works.sites(b,p).filter(Works.customerFacing).map(s=>s.district));
 const remote=g.districts.filter(d=>!fronts.has(d.id)).length;
 const issue=current?'':N.validate(g,b,{...p,platform:'license'});
 const choices=[['',current?'Keep platform':'None',current?'Continue':'$0']];
 if(current)choices.push(['cancel','Stop now','No refund']);
 else for(const [key,o] of Object.entries(N.programs))choices.push([key,key==='license'?'License':'Build in-house',money(o.cost),!!issue]);
 const headline=next?(next.kind==='license'?'Licensed':'In-house')+' · '+(next.left?'starts M'+(g.month+next.left):'Live'):p.platform==='cancel'?'Stopping this month':'Optional';
 const fees=Object.entries(N.programs).filter(([k])=>!current||k===current.kind).map(([k,o])=>
   kv(k==='license'?'License':'In-house',o.time+' mo · '+o.load+' capacity · '+money(o.monthly)+'/mo')).join('');
 const stopping=p.platform==='cancel',base=stopping?0:files;
 const extra=pts(N.remoteAppeal(base)*100);
 const onboarding=Products.options(b,p).onboarding;
 const scope=stopping?'After stop':next?.left===0?'Live':next?'When live':'If live';
 const policy=onboarding==='hold'?'Application reviews are paused.':onboarding==='priority'?'Priority adds 50% to total reviews.':'';
 return `<section class="platform45">
   <div class="between"><h3>Online account opening</h3><strong>${headline}</strong></div>
   <p>20 base reviews per Operations banker, up to 40. Only districts without your customer-facing offices gain appeal.</p>
   ${options('platform','Remote service platform',choices,p.platform,closed,'platformChoices45')}
   <div>${fees}
   ${kv('Operations staff · '+ops,scope+' · +'+base+' reviews/mo')}
   ${kv(scope+' · '+remote+' of '+g.districts.length+' districts',remote?'+'+extra+' appeal points':'No remote markets')}</div>
   <small>${stopping?'':issue?esc(issue):!ops?'Fees continue with no Operations staff.':next?.left===0?'Fees shown before discounts.':'Fees start after setup. At base prices, building costs less from month 17.'}
   ${stopping?'Service and fees stop immediately.':policy}
   ${btn('pane:team','Staffing','flat')}</small>
 </section>`;
}
// Values for a new, fully mature office at full condition. Existing offices
// also take their current level, condition and age into account.
function office(type,b,p,site){
 const def=Works.projects[type];
 if(!Works.isOffice(type)||def.backOffice)return Works.isOffice(type)?Works.about(type,b):def.desc;
 const digital=p.invest==='digital'?Econ.digitalPreview(b,p).next:b.digital;
 const score=site?Works.score(site):1;
 const retail=Works.baseAppeal(type,'retail',digital)*score;
 const business=Works.baseAppeal(type,'commercial',digital)*score;
 const slots=def.slots+(site?.level===2?2:0);
 const extra={
   digital:'Studio reach stays local and scales with app quality.',
   private:b.private?.scale?Works.about('private',b):'Supports wealth advice and managed funds.',
   flagship:'Also improves local retention.',
   hq:'Adds 0.75 project capacity across the bank.'
 }[type];
 const scope=site?'Local':'At maturity';
 return scope+' · '+plus(retail*100)+' household appeal points · '+plus(business)+' company bid score.'+
   (slots?' +'+slots+' business service '+(slots===1?'slot.':'slots.'):'')+(extra?' '+extra:'');
}
function refit(s,k,b,p){
 if(k==='close')return 'Free the site and end its upkeep. Customer accounts stay with the bank.';
 if(k==='repair')return 'Restore condition from '+s.condition+'% to 100%. Keeps the current level and staff capacity.';
 const next=Works.site(b,s.id,{...p,branch:undefined,refit:{site:s.id,district:s.district,action:k}});
 const monthly=Math.round(Works.monthly(next)*Strategy.effects(b,p).overhead*People.effects(b,p).overhead);
 const effect=k==='expand'?'Two more banker places.'+(Works.customerFacing(s)?' Local appeal rises 35% and the bank gains two service slots.':' Assign staff to use the extra places.'):'Starts at level 1. '+office(k,b,p);
 return effect+' '+money(monthly)+'/mo after changes.';
}
function render(g,b,p,closed){
 return `<div class="panel projects45" data-topic45="Technology & training">
  ${immediateProject(g,b,p,closed)}
  <section class="digital48" id="digital48"><div class="between"><h2>Digital banking</h2><small>${digitalLine(g,b,p)}</small></div><p>One service in three parts. <b>App quality</b> (the project above) wins households and companies everywhere. <b>Software</b> lets your team review more applications. <b>Online account opening</b> wins households in districts where you have no branch.</p>
  <div class="projectLine45">${software(b,p)}${platform(g,b,p,closed)}</div></section>
 </div>`;
}
return {render,training,office,refit,summary};
};
