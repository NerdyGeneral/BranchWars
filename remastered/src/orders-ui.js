/* Review is an index of individual draft orders, not a second copy of the
   budget. An order owns its label, its exact editor and its reversible change.
   These descriptors live in the UI only and are never saved or sent. */
globalThis.createOrderUI=function(ui){
'use strict';
const {money,where,services,officeName,officeWork,servicePrices,Projects,rateText}=ui;
const pane=name=>'pane:'+name, page=name=>'page:'+name;
// Values are put inside double-quoted selectors. IDs in the simulation
// are short strings, including colons on generated office keys.
const attr=value=>String(value).replace(/["\\]/g,'\\$&');
const field=k=>'[data-key="'+attr(k)+'"]';
const empty=o=>Object.keys(o).length?o:undefined;
const without=(obj,key)=>{
 const next={...obj};delete next[key];return empty(next);
};
const omit=(items,i)=>{
 const next=items.filter((_,j)=>j!==i);return next.length?next:undefined;
};
const named=k=>k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
const policies={
 depositRate:'Deposit rate',loanRate:'Loan rate',growth:'Household appetite',reserve:'Cash minimum',
 limit:'Commercial approval limit',autoTreasury:'Treasury sales',autoService:'Service bidding',
 autoRetail:'Household lending',serviceReserve:'Service slots protected',focus:'Market focus',
 commercialBudget:'Commercial budget',retailBudget:'Household budget',groupBudget:'Financial group budget',
 treasuryBudget:'Treasury budget',retail:'Retail bankers',service:'Service bankers',lending:'Credit analysts'
};
const treasury={borrow:'Borrow',repay:'Repay debt',sell:'Sell securities',invest:'Invest at floating rate',six:'Invest for 6 months',long:'Invest for 24 months'};
const staffKeys=['retail','service','lending'];
const productNames={cards:'Card issuing',cardIntake:'Card applications',wealth:'Wealth management',retail:'Household banking',business:'Business banking',offer:'Deposit offer',scope:'Deposit market',audience:'Deposit audience',premium:'Promotional rate',mix:'Loan mix',onboarding:'Application review',renew:'CD renewals',order:'Product development',transfers:'Upgrade campaign',recovery:'Recovery policy',collectionShare:'Collections time',collections:'Collections',prices:'Account rates',localOffers:'Local offers',cardOffers:'Card lineup',cardCap:'Card balance limit'};
function rows(g,b,p){
 const list=[],area=id=>where(g.districts.find(d=>d.id===id)),firm=id=>g.companies.find(c=>c.id===id);
 const add=(id,title,detail,dest,undo)=>{
   const [key,i]=id.split('~');
   list.push({id,title,detail,dest,undo:undo||(()=>({[key]:i===undefined?undefined:
     Array.isArray(p[key])?omit(p[key],+i):without(p[key],i)}))});
 };
 const go=(route,view,target,extra)=>({route,view,target,...extra});
 const here=target=>({target});
 const project=target=>go(pane('projects'),'Technology & training',target);
 const queue=target=>go(pane('projects'),'Construction',target);
 const cash=target=>go(pane('treasury'),'Cash & lending room',target);
 const company=(id,credit,target)=>go(page('firms'),credit?'Company & credit':'Service contracts',target,{company:id});
 const note=(module,patch)=>module.summary(g,b,patch).join(' · ');
 if(p.response)add('response','Board response',p.response==='defer'?'Defer decision':Council.event(b)[p.response==='a'?3:4],here('.boardcall'));
 if(p.invest){
   const titles={digital:'Digital capability',training:'Underwriting training',marketing:'Short ad',audit:'Compliance audit'};
   add('invest',titles[p.invest],Projects.summary(g,b,p).replace(/^Project · /,''),project('.projectChoices45 [aria-pressed=true]'));
 }
 if(p.platform)add('platform','Remote account service',note(NetworkOffice,p),project('.platformChoices45 [aria-pressed=true]'));
 const strategy=p.strategy||{};
 for(const [key,order] of Object.entries(strategy.research||{})){
   const path=Strategy.paths[key],q=Strategy.progress(b,key,p);
   const detail=note(Strategy,{strategy:{research:{[key]:order}}}).replace('Research · '+path.name+' · ','')||
     'Model · '+path.models[q.model][0]+' · '+money(q.fund)+' planned';
   add('research~'+key,path.name,detail,go(pane('research'),'Research funding','#st-fund',{research:{pathKey:key}}),()=>{
     const research=without(strategy.research,key);
     return {strategy:research?{...strategy,research}:without(strategy,'research')};
   });
 }
 if(strategy.study){
   const {id,fund}=strategy.study,node=Studies.nodes[id];
   const effect=node.note||StrategyUI.describe(node.effect);
   add('strategy~study',node.name,money(fund)+' once · '+(Studies.complete(b,id,p)?'Completes this month':'Partial funding')+' · '+effect,
     go(pane('studies'),null,'#study-fund',{research:{selected:id}}));
 }
 if(strategy.studyGoal!==undefined){
   const id=strategy.studyGoal||b.strategy.studyGoal;
   add('strategy~studyGoal','Advanced research goal',(strategy.studyGoal?Studies.nodes[id].name:'Clear goal')+' · No direct funding',
     go(pane('studies'),null,'.study-plan',{research:{selected:id}}));
 }
 for(const key of ['mix','style'])if(strategy[key]!==undefined)
   add('strategy~'+key,key==='style'?'Bank identity':'Customer retention',note(Strategy,{strategy:{[key]:strategy[key]}})||String(strategy[key]),
     go(pane('identity'),null,key==='style'?'[data-st-style][aria-pressed=true]':'#st-mix'));
 if(p.branch)add('branch',b.branches.includes(p.branch)?'Close office':'Open '+Econ.offices[p.office||'retail'].name,area(p.branch),queue(field('build.district')),()=>({branch:undefined,office:undefined}));
 if(p.refit){
   const id=Works.siteId(p.refit);
   add('refit',officeName(Works.site(b,id)),officeWork(p.refit.action),go(pane('projects'),'Existing offices',field('site.'+id)));
 }
 if(p.works){
   // Funded jobs are standing work. Only new jobs and changes to the
   // standing queue belong in the draft, even when the queue is empty.
   const baseline=Works.draft(b,{}),jobs=Works.schedule(b,p).list;
   const same=(l,r)=>l.length===r.length&&l.every((v,i)=>v.id===r[i].id&&!!v.paused===!!r[i].paused);
   const update=items=>({works:same(items,baseline)?undefined:items});
   const funded=p.works.filter(j=>j.id);
   for(const [i,j] of p.works.entries()){
     if(j.id)continue;
     const item=jobs[i];
     add('works~'+i,Works.projects[item.type].name,area(item.district)+' · '+money(item.paid)+' once · '+(item.wait||'Working'),
       queue('[data-act="pausejob:'+i+'"]'),()=>update(p.works.filter((_,n)=>n!==i)));
   }
   if(!same(baseline,funded)){
     const removed=b.queue.filter(j=>!funded.some(x=>x.id===j.id)).map(j=>'Cancel '+Works.projects[j.type].name+' in '+area(j.district));
     const changes=funded.filter(j=>!!j.paused!==!!baseline.find(o=>o.id===j.id)?.paused).map(j=>{
       const old=b.queue.find(o=>o.id===j.id);return (j.paused?'Pause ':'Resume ')+Works.projects[old.type].name+' in '+area(old.district);
     });
     add('works','Construction schedule',[...removed,...changes].join(' · ')||'Change priority of funded projects',queue('.workitem'),()=>{
       const next=baseline.slice(),restored=[];
       for(const j of p.works)restored.push(j.id?next.shift():j);
       return update(restored.concat(next));
     });
   }
 }
 for(const [key,v] of Object.entries(p.policy||{})){
   if(staffKeys.includes(key)&&(p.people?.assign?.length||p.hire))continue;
   const detail=key==='focus'?area(v):typeof v==='boolean'?v?'Enabled':'Disabled':key==='limit'||key.endsWith('Budget')?money(v):
     ['loanRate','depositRate','growth','reserve'].includes(key)?v+'%':String(v);
   const dest=key==='focus'?go(page('city'),null,'.mapfocus',{district:v}):
     ['loanRate','depositRate','growth'].includes(key)?go(pane('pricing'),'Rates & comparison','#rate-'+key):
     key==='reserve'?cash('#rate-reserve'):staffKeys.includes(key)?go(pane('team'),'Assignments & time'):
     go(pane(key==='groupBudget'?'managers':'delegation'),null,field('p.'+key));
   add('policy~'+key,policies[key]||named(key),detail,dest);
 }
 for(const [k,v] of Object.entries(p.mandates||{})){
   const label=k==='queue'?'Research queue':k==='floor'?'Extra cash protection':Managers.departments[k][0];
   const detail=k==='queue'?v.length+' goals':k==='floor'?money(v):Managers.modes[v.mode]+(v.budget!==undefined?' · '+money(v.budget):'');
   add('mandates~'+k,label,detail,k==='queue'?go(pane('research'),'Manager queue','#researchgoals'):
      go(pane('managers'),null,field(k==='floor'?'mandate.floor':'authority.'+k)));
 }
 if(p.hold)add('hold','Pause managers','This month only',here('.managerReview45'));
 if(p.fallback)add('fallback','If you miss the deadline',p.fallback==='ai'?'Interim AI executive':'Department managers',go(pane('delegation'),null,field('o.fallback')));
 if(p.statement)add('statement','Public announcement',p.statement,here(field('o.statement')));
 if(p.hire||p.people){
   const o=p.people||{},roster=People.project(b,p).roster;
   const original=new Map(b.people.roster.map(x=>[x.id,x])),byId=new Map(roster.map(x=>[x.id,x]));
   const team=(target,view='Assignments & time')=>go(pane('team'),view,target);
   const sites=People.postNames(g,b,p);
   // Department totals are the simulation's representation of the roster,
   // not extra orders. Keep other departments and unrelated edits intact.
   function staffing(people,staff){
     const policy={...p.policy};
     for(const k of staffKeys){
       const n=staff.filter(x=>x.team===k).length;
       if(n===b.policy[k])delete policy[k];else policy[k]=n;
     }
     return {people:empty(people),policy:empty(policy)};
   }
   if(p.hire){
     const hiring=p.hire>0,hires=roster.filter(x=>!original.has(x.id));
     const people=hiring?hires:b.people.roster.filter(x=>!byId.has(x.id));
     const names=people.map(x=>x.name+' · '+People.teams[x.team]).join(', ');
     const related=hires.some(x=>o.posts?.some(t=>x.id===t.id)||o.shift?.id===x.id);
     add('hire',(hiring?'Hire ':'Release ')+Math.abs(p.hire)+' staff',names+(hiring?'':' · −1 reputation')+(related?' · Undo also removes new hires’ assignments.':''),
       team('#hiring','Hiring & morale'),()=>{
         const next={...o};
         delete next.recruit;delete next.recruitId;
         for(const k of ['assign','posts'])if(next[k]){
           next[k]=next[k].filter(t=>original.has(t.id));if(!next[k].length)delete next[k];
         }
         if(next.shift?.id&&!original.has(next.shift.id))delete next.shift;
         if(!original.size)delete next.care;
         return {...staffing(next,b.people.roster.map(x=>byId.get(x.id)||x)),hire:undefined};
       });
   }
   for(const key of ['posts','assign']){
     for(const [i,x] of (o[key]||[]).entries()){
       const person=byId.get(x.id),post=key==='posts',old=original.get(x.id);
       // Training moves the banker as part of the course. It cannot
       // independently be undone as a change of department.
       if(!post&&(!old&&p.hire||o.train?.id===x.id))continue;
       const next=post?sites[x.site]||'Regional team':People.teams[x.team];
       const target='[data-banker="'+(post?'post':'department')+'"][data-person="'+attr(x.id)+'"]';
       add('people~'+key+'-'+i,person?.name||'Banker',(post?'Branch · ':'Department · ')+next,team(target),()=>{
         const people={...o,[key]:omit(o[key],i)};
         if(!people[key])delete people[key];
         if(post||!old)return {people:empty(people)};
         return staffing(people,roster.map(y=>y.id===x.id?{...y,team:old.team}:y));
       });
     }
   }
   const staff={
     train:['Training','careers','.bw-careers>section:last-child'],promote:['Promotion','careers','.bw-careers>section:last-child'],
     recruit:['Specialist','careers','section:has([data-banker="cancelRecruit"])'],lead:['Leadership','careers','.bw-heads'],
     shift:['Banker time','team','#workTransfers'],cover:['Temporary help','team','#paidHelp','Workload & coverage'],
     care:['Team morale','team','#hiring','Hiring & morale'],office:['Office coverage','team','#officePlans','Workload & coverage']
   };
   for(const [k,[title,route,target,view]] of Object.entries(staff))if(o[k]){
     const person=k==='promote'?o[k]:o[k].id;
     const info={...p,hire:Math.max(0,p.hire||0),people:{[k]:o[k],recruitId:o.recruitId}};
     const detail=People.summary(g,b,info).join(' · ');
     add('people~'+k,title,detail,go(pane(route),view||(route==='team'?'Assignments & time':null),target,{person}),()=>{
       const people={...o};delete people[k];if(k==='recruit')delete people.recruitId;
       if(k==='train'&&original.has(person)){
         const rest=people.assign?.filter(x=>x.id!==person);
         if(rest?.length)people.assign=rest;else delete people.assign;
         return staffing(people,roster.map(x=>x.id===person?original.get(person):x));
       }
       return {people:empty(people)};
     });
   }
 }
 for(const [i,q] of (p.bids||[]).entries()){
   const credit=q.service==='loan';
   const details=credit?q.amount?money(q.amount)+' at '+rateText('quote',q.rate??Econ.control(b,p).loanRate)+' for '+(q.term||36)+' months':'Decline':
      q.leave?'End at renewal':servicePrices[q.price||'standard'];
   add('bids~'+i,firm(q.company).name,services[q.service]+' · '+details,
     company(q.company,credit,credit?'#amount':g.opts.advanced?field('price.'+q.service):'[data-act="service:'+q.service+'"]'));
 }
 for(const [key,value] of Object.entries(p.products||{})){
   if(key==='services'){
     for(const [id,service] of Object.entries(value))
       add('service~'+id,firm(id).name,Products.plans[service][0]+' service plan',company(id,false,'[data-product-company="'+id+'"]'),()=>{
         const services=without(value,id);
         return {products:services?{...p.products,services}:without(p.products,'services')};
       });
     continue;
   }
   if(key==='localOffers'||key==='prices'){
     // The products engine submits all district exceptions and account
     // spreads together. Review only the ones changed this month.
     const prior=b.products[key]||{},local=key==='localOffers';
     const pct=n=>(n>0?'+':'')+(n/100).toFixed(2)+'%';
     const changed=(id,next)=>local?next?.offer!==prior[id]?.offer||next?.audience!==prior[id]?.audience||
       next?.premium!==prior[id]?.premium:(next||0)!==(prior[id]||0);
     const ids=new Set([...Object.keys(prior),...Object.keys(value)]);
     for(const id of ids){
       const next=value[id];
       if(!changed(id,next))continue;
       const title=local?area(id)+' · Deposit offer':Products.offers[id][0]+' rate';
       const detail=local?(next?Products.offers[next.offer][0]+' · '+(next.audience==='auto'?'Best fit':next.audience)+' · '+pct(next.premium):'Use the main offer'):
         'Rate adjustment · '+pct(prior[id]||0)+' → '+pct(next||0);
       const target=local?'[data-local-field="offer"][data-local-district="'+attr(id)+'"]':'[data-product-price="'+attr(id)+'"]';
       add(key+'~'+id,title,detail,go(pane('products'),local?'Local offers':'Pricing & fit',target),()=>{
         const restored={...value};
         if(Object.hasOwn(prior,id))restored[id]=prior[id];else delete restored[id];
         const other=[...ids].some(k=>changed(k,restored[k]));
         return {products:other?{...p.products,[key]:restored}:without(p.products,key)};
       });
     }
     continue;
   }
   const cards=['cards','cardOffers','cardCap','cardIntake','wealth'].includes(key);
   const route=cards?'cards':key==='mix'?'loans':['collections','recovery','collectionShare'].includes(key)?'portfolio':'products';
   const view=cards?(key==='wealth'?'Wealth management':'Credit cards'):
     ['onboarding','transfers'].includes(key)?'Balances & applications':
     ['order','offer','scope','audience','premium','renew'].includes(key)?'Offers & catalog':'Accounts & services';
   const target=Object.hasOwn(Products.programs,key)?'[data-product-action="'+key+':'+value+'"]':({
     mix:'#loan-mix-0',cardOffers:'[data-card-offer]',order:'.kv:has([data-product-action="undo"])'
   })[key]||'[data-product-field="'+key+'"]';
   const item={products:{[key]:value}};
   const detail=key==='offer'?Products.offers[value][0]:key==='scope'?(value==='all'?'All districts':area(value)):
     key==='audience'?(value==='auto'?'Best fit':value):key==='premium'?'+'+(value/100).toFixed(2)+'% bonus':
     note(Products,item)||'Keep current choice';
   add('products~'+key,productNames[key]||named(key),detail,go(pane(route),view,target));
 }
 if(p.bidding){
   const x=Street.config(b,p);
   add('bidding','Automatic bidding',Street.modes[x.mode]+' · '+Street.goals[x.priority]+' · max risk '+x.risk+' · '+x.spread+' point spread · '+money(x.cushion)+' cushion',go(pane('bidding')));
 }
 if(p.pitch){
   const d=g.districts.find(d=>d.id===p.pitch);
   add('pitch','Priority small business pitch',area(p.pitch),go(pane('street'),null,'#street-'+p.pitch,{city:d.city}));
 }
 for(const [city,v] of Object.entries(p.development||{}))
   add('development~'+city,BW.cities[city]+' development',note(Development,{development:{[city]:v}}),go(pane('development'),null,'[data-development="role"]',{city:+city}));
 for(const [key,value] of Object.entries(p.payments||{})){
   const title={channel:'Processing channel',tier:'Merchant pricing',fraud:'Fraud policy',packs:'Card terminals'}[key];
   const names={channel:Payments44.channels,tier:Payments44.prices,fraud:Payments44.policies};
   const detail=names[key]?.[value]||note(Payments44,{payments:{[key]:value}})||'No new terminals';
   add('payments~'+key,title,detail,go(pane('payments'),'Pricing & staff','[data-pay44="'+key+'"]'));
 }
 if(p.opportunity)add('opportunity','Customer pitch',note(Opportunities,p),go(page('opportunities'),null,'[data-act="pursue:'+p.opportunity+'"]'));
 if(p.marketing)add('marketing','Marketing',note(Markets43,p),go(pane('marketing')));
 if(p.remedy)add('remedy','Compliance',Econ.remedies[p.remedy].name,go(page('compliance'),'Risk & corrective actions','[data-act="remedy:'+p.remedy+'"]'));
 if(p.aid)add('aid','Rescue capital','$250,000 with six months of supervision',go(page('compliance'),'Board assistance & exams','[data-act="aid"]'));
 if(p.contest){
   const action=Council.actions[p.contest.type],rival=g.banks.find(q=>q.id===p.contest.target);
   add('contest',action[0],money(action[1])+(action[3]&&rival?' · '+rival.name:''),go(page('rank'),'Competitive actions','[data-act="action:'+p.contest.type+'"]'));
 }
 if(p.advance)add('advance','One-month advance',money(p.advance),go(pane('treasury'),'Funding & recovery','#outsideAdvance'));
 if(p.funding)add('funding','Treasury',treasury[p.funding]||p.funding,cash(field('o.funding')));
 if(p.workout)add('workout','Loan '+p.workout.loan,named(p.workout.action),go(pane('portfolio'),null,field('work.'+p.workout.loan)));
 for(const [i,o] of (p.industry||[]).entries()){
   const employer=['review','buyStake','sellStake','control','respond','delay','payout'].includes(o.type);
   const name=employer?'Employers':Industry.isGroup(o)?'Financial group':
     ['buy','sell'].includes(o.type)?'Investments':['list','takeover','bid'].includes(o.type)?'Market':
     ['apply','found'].includes(o.type)?'Career':'Governance';
   const control=({remit:'move',support:'move',repurchase:'retire',outreach:'line',rebalance:'mandate',buyStake:'quantity',
     sellStake:'quantity',control:'control',respond:'tender',list:'lot',takeover:'hostile',buy:'units',sell:'units'})[o.type];
   const op=o.type==='vote'?(o.yes?'yes:':'no:')+o.id:o.type==='director'?(o.candidate==='Growth'?'growth':'steward'):
     ['recall','apply'].includes(o.type)?o.type+':'+o.target:o.type;
   // A yes/no decision has no number to edit. Focus its container, so
   // keyboard navigation cannot accidentally issue or remove an order.
   const target=control?'#ib'+control:o.type==='bid'?'[data-ibcost="'+attr(o.id)+'"]':
     'section:has([data-ib="'+attr(op)+'"])';
   const board={name,firm:employer?o.target:undefined};
   add('industry~'+i,name,Industry.title(g,o),go(page('board'),name,target,{board,boardOrder:o}));
 }
 return list;
}
return {rows};
};
