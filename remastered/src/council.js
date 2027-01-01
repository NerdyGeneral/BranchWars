/* Board questions and franchise milestones from the supplied Core III campaign.
   Effects use Core IIII service slots, retail appeal and balance-sheet units. */
(function(root){
'use strict';
const events=[["quiet","Normal operating month","Corporate has not created an emergency. Yet.","Push production","Documentation day"],
["ratewar","Market-wide rate war","Competitors are repricing deposits aggressively.","Match the market","Protect margin"],
["staffing","Unexpected staffing shortage","Coverage is thin and lobby traffic is climbing.","Authorize overtime","Operate lean"],
["audit","Regulatory exam notice","Controls and documentation are under review.","Full remediation","Defend current practices"],
["community","Statewide community week","Every institution is expected to demonstrate local commitment.","Sponsor events","Decline politely"],
["outage","Core system outage","Service capacity depends on technology and preparation.","Emergency vendor support","Recover internally"],
["stretch","New corporate stretch goals","Leadership has discovered a larger number in Excel.","Accept the targets","Negotiate"],
["fraud","Suspicious transaction panic","A complicated relationship has triggered review.","Freeze and investigate","Keep processing"],
["downturn","Local recession warning","Credit losses may rise across the market.","Tighten credit","Keep lending"],
["closure","Competitor branch closure","Displaced customers are searching for a new institution.","Rapid acquisition campaign","Selective outreach"],
["talent","Regional talent scramble","A competitor is recruiting experienced bankers.","Retention bonuses","Hold compensation"],
["viral","Viral customer success story","The institution can amplify a positive local story.","Amplify it","Stay understated"],
["board","Board strategy session","Senior leadership wants a convincing growth narrative.","Present aggressively","Present conservatively"],
["cyber","Cybersecurity drill","Technology and controls will determine whether this becomes embarrassing.","Bring in specialists","Use internal teams"],
["coffee","The coffee machine has failed","Employee engagement has entered a critical phase.","Cater emergency coffee","Issue a resilience memo"],
["manager","Surprise regional manager visit","The branch network has one afternoon to look functional.","Polish the presentation","Show authentic operations"],
["fintech","Fintech enters the market","A well-funded app is targeting younger depositors.","Launch a digital sprint","Double down on relationships"],
["merger","Rival merger rumors","Customers and employees are anxious about a competitor combination.","Recruit aggressively","Stay disciplined"],
["losses","Credit watchlist expands","Several borrowers are showing early signs of stress.","Build reserves","Work through cases"],
["housing","Housing boom","New households and developers are racing into growth markets.","Finance the expansion","Prioritize deposits"],
["publicity","Executive interview request","A business journal wants your view of the market.","Take the interview","Nominate a banker"],
["storm","Regional weather emergency","Customers need access, flexibility, and visible leadership.","Open relief centers","Go digital-first"],
["activist","Activist investor letter","Corporate wants a sharper return on capital plan.","Promise efficiency","Defend the franchise"],
["succession","Key leader succession","A respected market president announces retirement.","Promote internally","Hire an outsider"],
["vendor","Vendor contract renewal","Core operating costs are under negotiation.","Consolidate vendors","Preserve resilience"],
["expansion","Corporate expansion window","Capital is temporarily available for a visible growth move.","Request the funds","Protect independence"]];
const {max,min,round}=Math,clamp=n=>min(100,max(0,n));
const outcomes={
 quiet:[{appeal:12,risk:2},{risk:-4}],
 ratewar:[{cost:40000,appeal:28,attention:2},{savings:8000,appeal:-8}],
 staffing:[{cost:25000,slots:4,morale:-2},{rep:-3,morale:-4}],
 audit:[{cost:50000,risk:-12,attention:-6},{risk:5,attention:3}],
 community:[{cost:35000,rep:6,appeal:18},{influence:-2}],
 outage:[{cost:48000,risk:-2},{slots:-3,appeal:-12}],
 stretch:[{influence:7,morale:-5,attention:3},{morale:3,attention:5}],
 fraud:[{risk:-7,cost:24000,demand:-10},{savings:14000,risk:9,attention:5}],
 downturn:[{demand:-30,risk:-4},{demand:15,risk:7}],
 closure:[{cost:52000,appeal:40},{appeal:12}],
 talent:[{cost:42000,morale:8},{morale:-7}],
 viral:[{cost:25000,rep:7,appeal:16},{rep:3}],
 board:[{influence:9,attention:6},{influence:4,attention:1}],
 cyber:[{cost:45000,risk:-7},{slots:-2,risk:3}],
 coffee:[{cost:4500,morale:8},{morale:-5}],
 manager:[{cost:18000,rep:4,influence:4},{attention:2,morale:2}],
 fintech:[{cost:52000,digital:6,slots:2},{rep:2,slots:1}],
 merger:[{cost:55000,appeal:18,morale:4},{morale:4}],
 losses:[{cost:42000,loss:-45,risk:-3},{loss:25,attention:4}],
 housing:[{demand:35,loss:25,attention:2},{appeal:24,cost:20000}],
 publicity:[{influence:7,attention:5},{morale:3,influence:2}],
 storm:[{cost:52000,rep:8,appeal:18},{digital:2,rep:-3}],
 activist:[{savings:21000,morale:-5,attention:2},{attention:4,morale:3}],
 succession:[{influence:3,morale:4},{cost:72000,morale:-2,slots:4}],
 vendor:[{savings:16000,risk:4},{cost:28000,risk:-6}],
 expansion:[{capital:150000,attention:5,influence:-4},{morale:4,attention:-2}]
};
const effectLabels={appeal:'household appeal',risk:'risk',attention:'attention',slots:'service slots',rep:'reputation',morale:'morale',influence:'influence',demand:'loan demand',loss:'credit losses',digital:'digital'};
function describe(x){
 return Object.entries(x).map(([k,v])=>{
   if(k==='cost')return 'Pay '+UI.money(v);
   if(k==='capital')return UI.money(v)+' capital';
   if(k==='savings')return UI.money(v)+' fee credit';
   return (v>0?'+':'')+v+(['appeal','loss','demand'].includes(k)?'%':'')+' '+effectLabels[k];
 }).join(' · ');
}
const actions={
 depositRaid:['Target deposits',48000,'Move a share of available household funds in your focus district.','liquidityDefense'],
 commercialRaid:['Win a rival contract',66000,'Compete for one local merchant or payroll client. Requires spare business capacity.','relationshipDefense'],
 talentRaid:['Recruit a rival banker',74000,'Seek one banker from a rival with more than two staff. Requires 15 influence.','retentionDefense'],
 liquidityDefense:['Liquidity defense',27000,'Block deposit campaigns.'],
 relationshipDefense:['Relationship defense',31000,'Protect business accounts from raids.'],
 retentionDefense:['Retention package',26000,'Stop poaching and raise morale by 3.'],
 takeoverDefense:['Shareholder defense',80000,'Block takeover bids and break a forced buyout streak. Requires 12 influence.']
};
const mandates={
 map:'Market Dominance',deposits:'Deposit Titan',commercial:'Commercial Powerhouse',earnings:'Earnings Machine',
 clean:'Clean Books',people:'Employer of Choice',digital:'Digital First',network:'Physical Empire'
};
function personal(g,b){
 const key=g.opts.personal||'map',districts=g.districts.length;
 const total=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0);
 const dollars=n=>'$'+n.toLocaleString('en-US');
 const rows=[];
 const goal=(text,met)=>rows.push({text,met});
 const tier=k=>Strategy.tier(b,k);
 switch(key){
 case 'map':{
  const n=total(g.districts,d=>d.control===b.id||g.opts.rule==='proportional'&&d.leader===b.id),needed=Math.floor(districts/2)+1;
  goal(n+' / '+needed+(g.opts.rule==='proportional'?' districts led':' districts controlled'),n>=needed);break}
 case 'deposits':goal(dollars(b.deposits)+' / $40M deposits',b.deposits>=40000000);break;
 case 'earnings':goal(dollars(b.earnings)+' / $2.2M net earnings',b.earnings>=2200000);break;
 case 'commercial':{
  const accounts=total(g.companies,c=>c.deposit===b.id),merchant=total(g.companies,c=>c.merchant===b.id);
  goal(accounts+' / '+districts+' operating accounts',accounts>=districts);
  goal(merchant+' / '+Math.ceil(districts*.75)+' merchant contracts',merchant>=Math.ceil(districts*.75));break}
 case 'clean':{
  const losses=b.controls.losses,limit=Math.floor(.03*b.loans);
  goal(b.compliance+' risk · 18 or less',b.compliance<=18);
  goal(b.controls.attention+' attention · below 30',b.controls.attention<30);
  goal(dollars(losses)+' lifetime losses · up to 3% of loans',losses<=limit);break}
 case 'people':
  goal(b.people.morale+' / 82 morale',b.people.morale>=82);goal(b.staff+' / 10 staff',b.staff>=10);goal(tier('operations')+' / 2 Operations tiers',tier('operations')>=2);break;
 case 'digital':
  goal(b.digital+' / 85 digital capability',b.digital>=85);goal(tier('digital')+' / 2 Digital tiers',tier('digital')>=2);goal('Straight-Through Processing',tier('digital')>=2&&tier('operations')>=3);break;
 case 'network':{
  const n=total(Works.sites(b),s=>s.level)+(g.world?total(Object.values(b.private.nation.offices),s=>s.level):0);
  goal(n+' / '+districts+' office levels',n>=districts);break}
 }
 const m=g.month-(g.over?1:0),span=g.opts.duration||72;
 const act=['I · Local rivalry','II · Regional expansion','III · Consolidation'][g.opts.economy==='adaptive'?b.stage||0:min(2,Math.floor(3*(m-1)/span))];
 return {act,name:mandates[key],rows,met:rows.length>0&&rows.every(r=>r.met)};
}
function init(g,b){
 b.influence??=25;b.badges??={};b.pressure??={};
 const base=(g.seed+7*(g.month-1))%events.length;
 if(g.world&&g.world.event?.phase==='impact'){
   b.call=({prices:1,housing:18,disaster:21,outage:13,technology:16,works:4,relocation:9})[g.world.event.id]??8;b.responsive=true;return;
 }
 const setting=g.opts.economy||'balanced';
 if(setting==='balanced'){b.call=base;return}
 if(b.agendaMonth===g.month)return;
 const prior=b.call;
 const themes={rates:[1,8,16,18],regulation:[3,7,13,24],growth:[6,9,19,25]};
 const pool=themes[setting]||(b.compliance>=45?themes.regulation:b.people?.morale<55?[2,10,14,23]:g.phase==='Downturn'?[8,18,21]:g.phase==='Tightening'?themes.rates:themes.growth);
 let call=g.month%2===1?pool[(g.seed+Math.floor(g.month/2))%pool.length]:base;
 if(call===prior)call=(base+1+(base+1===prior?1:0))%events.length;
 if(call===prior)call=(call+1)%events.length;
 b.call=call;b.agendaMonth=g.month;b.responsive=true;
}
const event=b=>events[b.call];
function answer(b,p={}){
 if(!p.response)return {};
 if(p.response==='defer')return {influence:-3,attention:4};
 const topic=event(b)[0],standard=outcomes[topic][p.response==='a'?0:1];
 if(!b.responsive||p.response!=='b')return standard;
 if(['outage','storm','cyber'].includes(topic)&&(b.digital>=75||Strategy.tier(b,'digital')>=2))return {rep:3,appeal:8};
 if(topic==='audit'&&b.compliance<25&&b.staff>=5)return {attention:-4,rep:1};
 if(topic==='staffing'&&b.people?.morale>=80)return {morale:-1};
 return standard;
}
function validate(g,b,p){
 if(p.response!==undefined&&(!['a','b','defer'].includes(p.response)||g.opts.boardCalls==='off'))return 'Choose a listed board response.';
 const r=p.contest;
 if(r!==undefined){
   if(!r||typeof r.type!=='string'||!Object.hasOwn(actions,r.type))return 'Unknown competitive action.';
   if(r.type==='takeoverDefense'?!(g.opts.buyouts||g.opts.hostile):!g.opts.raids)return 'This competitive action is disabled.';
   if(actions[r.type][3]&&!g.banks.some(x=>x.active&&x!==b&&x.id===r.target))return 'Choose an active rival.';
   if(b.influence<(r.type==='talentRaid'?15:r.type==='takeoverDefense'?12:0))return 'Build more influence before choosing this action.';
 }
 return '';
}
const cost=(b,p)=>(answer(b,p).cost||0)+(p.contest?actions[p.contest.type][1]:0);
function prepare(b,p,ctx){
 const q=answer(b,p);
 b.response=q;b.influence=clamp(b.influence+(q.influence||0));
 b.rep=clamp(b.rep+(q.rep||0));
 b.compliance=clamp(b.compliance+(q.risk||0));
 b.controls.attention=clamp(b.controls.attention+(q.attention||0));
 b.digital=clamp(b.digital+(q.digital||0));
 if(q.capital){b.equity+=q.capital;b.cash+=q.capital}
 if(p.response)ctx?.log(event(b)[1]+' · '+(p.response==='defer'?'Decision deferred':event(b)[p.response==='a'?3:4])+'.',b.id,'board');
}
function competition(g,banks,plans,ctx){
 const attacks=banks.filter(b=>actions[plans[b.id]?.contest?.type]?.[3]);
 for(const b of banks){
   const order=plans[b.id]?.contest;
   if(order&&!actions[order.type][3])ctx.log(actions[order.type][0]+' in force this month.',b.id,'board');
 }
 for(const b of attacks){
   const {type,target}=plans[b.id].contest,other=banks.find(x=>x.id===target),d=g.districts.find(x=>x.id===b.policy.focus);
   if(!other)continue;
   const fail=plans[target].contest?.type===actions[type][3];
   let result='The offer fell through.';
   if(fail)result='The defense held.';
   else if(type==='depositRaid'){
     const n=d.households[target]||0,accounts=min(max(0,n-1),round(n*(.02+.003*Strategy.tier(b,'digital'))));
     const value=n?Math.floor(Products.liquid(d,other)*accounts/n):0;
     if(value>0){
       for(const [k,v] of [['households',accounts],['deposits',value]]){
         d[k][target]-=v;d[k][b.id]=(d[k][b.id]||0)+v;
       }
       result=accounts+' accounts and $'+value.toLocaleString('en-US')+' moved to '+b.name+'.';
     }else result='No transferable balances here.';
   }else if(type==='commercialRaid'){
     const keys=['merchant','payroll'],c=g.companies.find(c=>c.district===d.id&&keys.some(k=>c[k]===target));
     const held=g.companies.reduce((s,c)=>s+['merchant','payroll','deposit'].filter(k=>c[k]===b.id).length,0);
     if(c&&Econ.serviceSlots(b)>held+Products.serviceCost(g,b)){
       const k=keys.find(k=>c[k]===target);
       if(Econ.transfer(g,target,b.id,{type:'contract',company:c.id,service:k}))result=c.name+' chose '+b.name+' for '+k+'.';
     }else result=c?'No spare service capacity.':'No eligible local contract.';
   }else if(other.staff>2&&ctx.rng()<min(.95,.55+(68-other.people.morale)/160+.05*Strategy.tier(b,'acquisition'))){
     const people=other.people.roster;
     const x=people.find(x=>!x.training&&x.team==='retail')||people.find(x=>!x.training);
     if(x){
       people.splice(people.indexOf(x),1);other.staff--;b.staff++;x.site='';
       if(x.team!=='operations'){other.policy[x.team]--;b.policy[x.team]++}
       b.people.roster.push(x);result=x.name+' joined '+b.name+'.';
     }
   }
   if(g.world)Rivals49.note(g,other,b.id,-16,type);
   for(const owner of [b,other])ctx.log(b.name+' vs '+other.name+' · '+actions[type][0]+'. '+result,owner.id,'deal');
 }
}
function finish(g,b,p){
 b.lastFocus=b.policy.focus;
 if(g.opts.economy==='adaptive'){
   const record=g.records[b.id],developed=Object.values(b.strategy?.research||{}).filter(x=>x.paid>0).length;
   const stage=b.stage||0;
   const advance=stage===0?b.branches.length>=2||developed>=2:stage===1&&(b.branches.length>=4||b.deposits>1.45*(record?.baseDeposits||1e8)||b.distress>0);
   if(advance)b.stage=stage+1;
 }
 delete b.response;
}
const factors=[['Net earnings',250],['Market influence',200],['Resilience',150],['Relationships',150],['Balance sheet',100],['Research',100],['Workforce',50]];
const milestones=[
 ['Market Leader','Control your first district.'],['Balance-Sheet Scale','Reach $50m in deposits plus loans.'],['Rainmaker','Win 8 local opportunities.'],
 ['Franchise Builder','Operate 8 office levels.'],['Trusted Institution','Reach 82 reputation with risk below 30.'],['Digital Transformation','Reach 80 digital capability and tier 2 in Digital.']
];
function points(g,b,done,reach,capital){
 const cl=n=>min(1,max(0,n));
 const profits=g.history.slice(done?-11:-12).filter(f=>f.month&&f.stats[b.id]).map(f=>f.stats[b.id].profit);
 if(done||!profits.length)profits.push(b.profit);
 const avg=profits.reduce((s,v)=>s+v,0)/profits.length;
 const strong=g.districts.filter(d=>d.share[b.id]>=55).length;
 const loyal=g.districts.reduce((n,d)=>n+(d.households[b.id]||0)*(b.strategy.loyalty[d.id]??60)/100,0);
 const clients=g.companies.reduce((n,c)=>n+Number(c.deposit===b.id)+Number(c.payroll===b.id)+.5*Number(c.merchant===b.id),0);
 const research=Object.keys(Strategy.paths).reduce((s,k)=>s+Strategy.tier(b,k),0);
 return [250*cl(.23+.77*avg/(115000+Math.abs(avg))),
   200*cl(.85*reach/100+.15*strong/g.districts.length),
   150*(.8*cl((capital-4)/10)+.2*cl(b.cash/max(1,b.deposits*.12))*(b.debt?0:1)),
   150*(.65*cl(loyal/5500)+.35*cl(clients/24)),
   100*(.45*cl(b.deposits/85000000)+.55*cl(b.loans/60000000)),
   100*cl(research/24),People.workforce(b)].map(x=>round(10*x)/10);
}
function awards(g,b){
 const rules=[g.districts.some(d=>d.control===b.id||d.share[b.id]>=55),b.loans+b.deposits>=5e7,b.strategy.wins>=8,Works.sites(b).reduce((s,x)=>s+x.level,0)>=8,b.rep>=82&&b.compliance<30,b.digital>=80&&Strategy.tier(b,'digital')>=2];
 rules.forEach((ok,i)=>{
   if(!ok||Object.hasOwn(b.badges,i))return;
   b.badges[i]=g.month;
   g.events.push({bank:b.id,kind:'mandate',text:'Milestone earned · '+milestones[i][0]+'.'});
 });
}
function buyout(g,orders){
 if(!g.opts.buyouts||g.opts.contest==='sandbox'||g.month<24||g.over)return;
 for(const lead of g.ranks){
   for(const t of g.ranks)if(t!==lead){
     const a=g.banks.find(x=>x.id===lead.id),b=g.banks.find(x=>x.id===t.id);
     const hit=lead.vals.score>=t.vals.score*1.4&&Econ.capital(a)>=10&&Econ.capital(b)<8&&orders[b.id]?.contest?.type!=='takeoverDefense';
     a.pressure[b.id]=hit?(a.pressure[b.id]||0)+1:0;
     if(hit)g.events.push({kind:'board',text:a.name+' holds buyout pressure on '+b.name+' · '+a.pressure[b.id]+' / 2. Shareholder defense can interrupt the streak.'});
     if(a.pressure[b.id]>=2){g.over={title:a.name+' wins',reason:'Two consecutive months of buyout pressure against '+b.name+'.',winner:a.id,month:g.month};return}
   }
 }
}
root.Council={mandates,personal,init,event,answer,describe,actions,cost,prepare,finish,validate,competition,factors,milestones,points,awards,buyout};
})(globalThis);
