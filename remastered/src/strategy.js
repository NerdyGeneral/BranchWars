/* Bank direction and investment. All quoted changes live in one catalogue
   so the forecasts, the controls and the posted month use the same choices. */
(function(root){
  'use strict';
  // The schedule is a function of the public campaign seed and calendar.
  // Examining ten months ahead never consumes the auction RNG.
  const climates={repeat:'Repeating 18-month cycle',classic:'Classic 16-month cycle',variable:'Variable cycle',stress:'Long downturns'};
  const phases=[
    ['Expansion',4.25,1.22,.92,.72,'Hiring and investment are strong. Review whether there is room to lend.'],
    ['Tightening',6.25,.88,1.28,1.08,'Higher funding costs increase pressure to compete for savers.'],
    ['Downturn',3,.72,.90,1.65,'Borrowers are cautious. Watch late payments and cash reserves.'],
    ['Recovery',3.5,1.10,.96,1.18,'Demand is returning, but weak borrowers still need attention.'],
    ['Steady',3.75,1,1,1,'Conditions are balanced. Compare your funding costs and loan mix.']
  ];
  const climateKey=g=>Object.hasOwn(climates,g.opts?.climate)?g.opts.climate:'repeat';
  function sample(g,n){
    let x=((g.seed??4167)+Math.imul(n,2654435761))>>>0;
    x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  function cycle(g,month=g.month){
    if(g.world)return World49.cycle(g,month);
    const j=Math.max(0,month-1),mode=climateKey(g),fixed=mode==='repeat'||mode==='classic';
    const t=j%(fixed?(mode==='repeat'?18:16):24),block=Math.floor(j/24);
    const peak=fixed?3:3+Math.floor(5*sample(g,block*3+1));
    const turn=fixed?6:peak+2+Math.floor(4*sample(g,block*3+2));
    const low=fixed?9:turn+(mode==='stress'?6:2)+Math.floor(3*sample(g,block*3+3));
    const i=t<peak?0:t<turn?1:t<low?2:t<low+3?3:4;
    const [phase,rate,demand,deposits,loss,text]=phases[i];
    const out=mode==='repeat'?{i,month,phase,rate:[4.25,5.25,4.75,3.5,4][i],demand:i===2?.55:1,deposits:1,loss:i===2?2.8:1,text}:{i,month,phase,rate,demand,deposits,loss,text};
    if(g.opts?.policyRates){
      const review=Math.floor(j/2);
      out.rate=4.25;
      for(let m=1;m<=review;m++)out.rate=Math.max(1.5,Math.min(8,out.rate+[-.5,-.25,0,.25,.5][Math.floor(sample(g,6000+m)*5)]));
    }
    return out;
  }
  const goodEvents=['Hospital expansion','Tourism surge','Enrollment boost','Factory expansion','New homes','Transit opening'];
  const badEvents=['Clinic layoffs','Hotel closures','Campus cuts','Factory slowdown','Housing slump','Transit strike'];
  function shock(g,month=g.month){
    if(g.world)return {i:0,district:null,good:true,name:'Local conditions',left:0};
    const t=Math.max(0,month-1),n=Math.floor(t/2),mode=climateKey(g);
    const fixed=n===0||mode==='classic'||mode==='repeat',size=g.districts?.length||6;
    const city=Math.floor(n/6)%(size/6);
    const i=fixed?6*city+(3+n*5+Math.floor(n/6))%6:Math.floor(sample(g,n+101)*size);
    // Evaluate on the first month so direction stays fixed if rates turn halfway through.
    const good=fixed?n%4===0||n%4===3:sample(g,n+501)>(cycle(g,2*n+1).phase==='Downturn'?.78:.45);
    return {i,district:g.districts?.[i]?.id||'d'+i,good,name:(good?goodEvents:badEvents)[i%6],left:2-t%2};
  }
  function setClimate(g,ctx){
    const c=cycle(g);
    g.phase=c.phase;g.baseRate=c.rate;
    if(!ctx||g.world)return;
    if(g.opts?.policyRates&&g.month>1&&g.month%2===1)ctx.log('Policy review · base rate '+c.rate.toFixed(2)+'% after '+cycle(g,g.month-1).rate.toFixed(2)+'%.');
    if(g.month>1&&c.phase!==cycle(g,g.month-1).phase)
      ctx.log('Economic cycle entered '+c.phase.toLowerCase()+'. Base rate '+c.rate.toFixed(2)+'%.');
    const event=shock(g),d=g.districts[event.i];
    if(event.left===2&&d)ctx.log(event.name+' in '+(g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name+
      '. Local demand '+(event.good?'rises':'falls')+' 42% for two months.','',event.good?'news':'risk');
  }
  function localShock(g,d,b,p={}){
    const e=shock(g);
    if(e.district!==(d?.id||d))return 0;
    if(e.good)return 1;
    const q=b&&progress(b,'risk',p);
    return q?.next>=3&&q.route===1?-.5:-1;
  }
  function cityDemand(g,d){
    if(g.world)return cycle(g).deposits*World49.district(g,d).demand/100;
    return cycle(g).deposits*(1+.42*localShock(g,d));
  }
  function loanDemand(g,d,b){
    if(g.world)return cycle(g).demand*World49.district(g,d).demand/100;
    return cycle(g).demand*(1+.42*localShock(g,d,b));
  }
  function localAppeal(g,d,b){
    // Normal conditions have the same weight for all banks. Resilient
    // institutions lose less share in affected districts.
    const effect=localShock(g,d,b);
    return effect===-.5 ? .79/.58 : 1;
  }
  function credit(g){
    const c=cycle(g);
    // Products.run already multiplies risk by 2.8 in a downturn.
    if(g.world)return c.loss/(1+1.8*c.slump);
    return c.loss/(c.phase==='Downturn'?2.8:1);
  }
  function districtData(g,d,b,p={}){
    const total=(values,fn=x=>x)=>values.reduce((n,x)=>n+fn(x),0);
    const firms=g.companies.filter(c=>c.district===d.id&&c.status!=='Closed');
    const providers=['deposit','payroll','merchant'];
    const pool=d.small;
    const contracts=bank=>total(firms,c=>providers.filter(k=>c[k]===bank).length)+
      (pool?.accounts[bank]||0)+(pool?.merchants[bank]||0);
    const deposit=bank=>(d.deposits[bank]||0)+(pool?.balances[bank]||0)+total(firms,c=>c.deposit===bank?c.cash:0);
    const cells=g.banks.filter(t=>t.active).map(t=>({id:t.id,households:d.households[t.id]||0,
      name:t.name,contracts:contracts(t.id),deposits:deposit(t.id)}));
    const openHouseholds=Math.max(0,d.population-total(cells,c=>c.households));
    const pooledContracts=pool?root.Street.serviceTarget(pool,'accounts')+root.Street.serviceTarget(pool,'merchants'):0;
    const openContracts=firms.length*3+pooledContracts-total(cells,c=>c.contracts);
    const openCompanyCash=total(firms,c=>!c.deposit?c.cash:0);
    const offices=localSites(b,p).filter(x=>x.district===d.id).length;
    return {cells,firms,offices,openHouseholds,openContracts,openCompanyCash,
      balances:total(cells,c=>c.deposits),income:total(firms,c=>c.revenue||0)};
  }
  function localSites(b,p={}){
    if(root.Works?.sites)return root.Works.sites(b,p).filter(root.Works.customerFacing);
    return root.People.offices(b,p).map(d=>({district:d,type:b.facilities?.[d]||'retail'}));
  }

  const switchFee=85000;
  const identities={
    Community:['Win local families', {retail:.09,loyalty:.9,fees:.88}],
    Commercial:['Compete for employers', {commercial:1,serviceBid:5,fees:1.10,retail:-.11}],
    Digital:['Grow beyond your offices', {retail:.20,overhead:.84,loyalty:-.7}],
    Premium:['Focus on wealth advice', {wealth:1.45,retail:-.16,payroll:1.08}]
  };
  // Tier costs are cumulative. The smaller Core IIII economy funds research
  // in smaller instalments than Core III did. A path advances once a month.
  const paths={
    network:{
      name:'Branch network',goal:'Open offices for less and keep local customers.',
      costs:[55000,150000,300000,535000],
      tiers:[
        ['Local Market Playbook',{branchCost:.92}],
        ['Hub-and-Spoke Network',{service:2}],
        ['Deposit Franchise',{retail:.08,churn:.95}],
        ['National Charter',{branchCost:.82,retail:.10}]
      ],
      models:[
        ['Retail density',{retail:.06,overhead:1.04}],
        ['Regional hubs',{service:2,retail:-.03}],
        ['Franchise partners',{branchCost:.85,churn:1.05}]
      ],
      routes:[
        ['Neighborhoods',{loyalty:1},{deposit:1.10}],
        ['Lean offices',{overhead:.88},{execution:.5,service:3}]
      ]
    },
    digital:{
      name:'Digital software',goal:'Add application reviews, mobile onboarding and automation.',
      costs:[65000,175000,340000,590000],
      tiers:[
        ['Mobile Onboarding',{retail:.06}],
        ['Automation Engine',{overhead:.93,service:2}],
        ['Data-Led Growth',{commercial:2,retail:.04}],
        ['Digital Challenger',{retail:.12,churn:.90}]
      ],
      models:[
        ['Customer experience',{churn:.90,overhead:1.04}],
        ['Back-office automation',{overhead:.91,retail:-.03}],
        ['Data-led credit',{loss:.86,risk:-1}]
      ],
      routes:[
        ['Mobile first',{retail:.15},{deposit:1.12}],
        ['Automation',{payroll:.94},{execution:.5,service:3}]
      ]
    },
    commercial:{
      name:'Commercial banking',goal:'Win company bids and increase fee income.',
      costs:[70000,195000,395000,705000],
      tiers:[
        ['Relationship Teams',{commercial:2}],
        ['Treasury Platform',{fees:1.12}],
        ['Specialized Credit',{lending:1,loss:.96}],
        ['Corporate Bank',{commercial:3,fees:1.18}]
      ],
      models:[
        ['Treasury & payments',{fees:1.12,overhead:1.03}],
        ['Specialist lending',{lending:1,loss:1.06}],
        ['Relationship banking',{commercial:3,retail:-.05}]
      ],
      routes:[
        ['Treasury',{fees:1.14},{commercial:2}],
        ['Underwriting',{loss:.85},{deposit:1.08}]
      ]
    },
    operations:{
      name:'Operations',goal:'Serve more clients with the same team.',
      costs:[60000,170000,340000,595000],
      tiers:[
        ['Process Redesign',{service:2}],
        ['Dual Delivery',{service:2,lending:1}],
        ['Lean Operations',{overhead:.88}],
        ['Resilient Enterprise',{risk:1,churn:.90}]
      ],
      models:[
        ['Lean delivery',{payroll:.96,loyalty:-.4}],
        ['Risk & resilience',{risk:1,overhead:1.05}],
        ['Workflow redesign',{service:3,payroll:1.02}]
      ],
      routes:[
        ['Throughput',{execution:.5,service:3},{payroll:.92}],
        ['Service quality',{loyalty:1},{churn:.85}]
      ]
    },
    acquisition:{
      name:'Acquisitions',goal:'Keep customers when you buy a rival or portfolio.',
      costs:[50000,130000,255000,445000],
      tiers:[
        ['Integration Office',{integration:4}],
        ['Deal Pipeline',{commercial:2}],
        ['Consolidation Playbook',{integration:5,service:2}],
        ['Serial Acquirer',{integration:8,churn:.91}]
      ],
      models:[
        ['Dealmaker',{commercial:3,fees:.95}],
        ['Integration discipline',{integration:6,overhead:1.02}],
        ['Consolidator',{churn:.92,retail:-.04}]
      ],
      routes:[
        ['Local growth',{retail:.15},{commercial:2}],
        ['Integration',{overhead:.90},{integration:5,conversion:.8}]
      ]
    },
    risk:{
      name:'Risk & capital',goal:'Reduce loan losses and pressure on compliance.',
      costs:[55000,155000,315000,555000],
      tiers:[
        ['Credit Policy Desk',{loss:.92}],
        ['Provisioning Model',{loss:.90}],
        ['Capital Planning',{lending:1}],
        ['Supervisory Standing',{risk:1,loss:.86}]
      ],
      models:[
        ['Conservative provisioning',{loss:.87,commercial:-2}],
        ['Capital efficiency',{lending:1,loss:1.05}],
        ['Regulatory standing',{risk:1,overhead:1.06}]
      ],
      routes:[
        ['Credit quality',{loss:.82},{loss:.88}],
        ['Resilience',{churn:.80},{risk:1,shock:.5}]
      ]
    }
  };
  const combinations=[
    ['Digital Treasury',{digital:2,commercial:2},{fees:1.08,service:3,treasury:1}],
    ['Branch Integration',{network:2,acquisition:2},{branchCost:.90,integration:4,conversion:.90}],
    ['Straight-Through Processing',{operations:3,digital:2},{service:4,lending:1}],
    ['Structured Credit',{risk:2,commercial:2},{loss:.91,commercial:2,loanYield:1.03}],
    ['Stable Funding Base',{network:3,risk:2},{churn:.86,funding:.95}]
  ];
  const keys=Object.keys(paths);
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const money=n=>'$'+n.toLocaleString('en-US');
  const fields=(o,allowed)=>obj(o)&&Object.keys(o).every(k=>allowed.includes(k));
  function level(key,paid){
    let n=0;for(const cost of paths[key].costs)if(paid>=cost)n++;
    return n;
  }
  const saved=(b,key)=>b.strategy?.research?.[key];
  function progress(b,key,p={}){
    const project=saved(b,key), order=p.strategy?.research?.[key];
    const paid=project?.paid||0, fund=order?.fund||0;
    const at=level(key,paid), next=level(key,paid+fund);
    return {paid,fund,at,next,limit:(paths[key].costs[at]??paid)-paid,
      model:(at<1?order?.model:undefined)??project?.model??0,
      route:(at<2?order?.route:undefined)??project?.route??0};
  }
  function init(g,b){
    // Import older campaigns at a neutral retention policy. Keep existing
    // identities, balances, reputation and all previously earned research.
    if(!Object.hasOwn(identities,b.style))b.style='Community';
    const s=b.strategy??={};
    s.chosen=s.chosen===true;s.wins??=0;
    if(!valid(s.lock,Number.MAX_SAFE_INTEGER))s.lock=0;
    if(!valid(s.mix,100))s.mix=50;
    s.loyalty??={};s.research??={};
    for(const d of g.districts)if(!Number.isFinite(s.loyalty[d.id]))s.loyalty[d.id]=60;
    for(const key of keys){
      const old=s.research[key];
      if(!old)continue;
      if(!valid(old.paid,paths[key].costs[3]))old.paid=0;
      if(!valid(old.model,2))old.model=0;
      if(!valid(old.route,1))old.route=0;
    }
    return s;
  }
  function validate(g,b,p={}){
    const s=p.strategy;
    if(s===undefined)return '';
    if(!fields(s,['style','mix','research','study','studyGoal']))return 'Check the strategy instructions.';
    if(s.study!==undefined||s.studyGoal!==undefined){
      const issue=root.Studies?.validate(b,s)??'Advanced research is unavailable.';
      if(issue)return issue;
    }
    if(s.style!==undefined){
      if(typeof s.style!=='string'||!Object.hasOwn(identities,s.style))return 'Choose one of the four bank identities.';
      if(s.style!==b.style&&b.strategy?.lock>g.month)return 'You can change identity again in month '+b.strategy.lock+'.';
    }
    if(s.mix!==undefined&&!valid(s.mix,100))return 'Set retention between 0 and 100%.';
    if(s.research===undefined)return '';
    if(!fields(s.research,keys))return 'Choose an available research path.';
    for(const [k,o] of Object.entries(s.research)){
      const path=paths[k],q=progress(b,k);
      if(!fields(o,['fund','model','route'])||!valid(o.fund,q.limit)||o.fund>0&&o.fund<Math.min(1000,q.limit))
        return 'Fund '+path.name+' up to the next tier. The minimum is $1,000 or the amount left.';
      if(o.model!==undefined&&(!valid(o.model,2)||q.at>=1&&o.model!==q.model))
        return 'Check the operating model for '+path.name+'. It locks at tier 1.';
      if(o.route!==undefined&&(!valid(o.route,1)||q.at>=2&&o.route!==q.route))
        return 'Check the specialization for '+path.name+'. It locks at tier 2.';
    }
    return '';
  }
  const tier=(b,key,p={})=>progress(b,key,p).next;
  const unlocked=(b,needs,p={})=>Object.entries(needs).every(([k,v])=>tier(b,k,p)>=v);
  const changeFee=(b,p)=>b.strategy?.chosen&&p.strategy?.style&&p.strategy.style!==b.style?switchFee:0;
  const cost=(b,p={})=>keys.reduce((n,k)=>n+(p.strategy?.research?.[k]?.fund||0),changeFee(b,p)+(p.strategy?.study?.fund||0));
  const loyalty=(b,id)=>b.strategy?.loyalty?.[id]??60;
  const localChurn=(b,id)=>1+(60-loyalty(b,id))*.006;
  const mixOf=(b,p={})=>p.strategy?.mix??b.strategy?.mix??50;
  // A higher retention priority lowers switching immediately, then builds
  // local loyalty over time. Churn and affordability factors compound.
  function effort(mix){
    const n=(mix-50)/50;
    return {retail:-.16*n,loyalty:1.5*n,churn:1-.24*n};
  }
  const multipliers=['loanYield','funding','deposit','conversion','shock','loss','fees','churn','overhead','branchCost','payroll','wealth'];
  function effects(b,p={}){
    const e={review:0,cure:0,advisers:0,retail:0,commercial:0,serviceBid:0,service:0,lending:0,risk:0,loyalty:0,integration:0,execution:0,deposit:1,conversion:1,shock:1,loanYield:1,funding:1,treasury:0,
      loss:1,fees:1,churn:1,overhead:1,branchCost:1,payroll:1,wealth:1};
    function add(changes){
      for(const k in changes){
        const n=changes[k];
        if(multipliers.includes(k))e[k]*=n;
        else e[k]+=n;
      }
    }
    const identity=identities[p.strategy?.style??b.style];
    if(identity?.[1])add(identity[1]);
    add(effort(mixOf(b,p)));
    if(b.strategy?.studies||p.strategy?.study)root.Studies?.apply(b,p,add);
    if(!Object.keys(b.strategy?.research||{}).length&&!p.strategy?.research)return e;
    const levels={};
    for(const k of keys){
      const {next,model,route}=progress(b,k,p),path=paths[k];
      levels[k]=next;
      if(!next)continue;
      for(let i=0;i<next;i++)add(path.tiers[i][1]);
      add(path.models[model][1]);
      if(next>=2)add(path.routes[route][1]);
      if(next>=3)add(path.routes[route][2]);
    }
    combo: for(const [,needs,bonus] of combinations){
      for(const k in needs)if(!(levels[k]>=needs[k]))continue combo;
      add(bonus);
    }
    return e;
  }
  function departures(g,d,b,p={},pressure=g.world?Events49.pressure(b):0){
    const accounts=d.households[b.id]||0;
    if(!accounts)return 0;
    const rate=p.policy?.depositRate??b.policy.depositRate,sites=localSites(b,p);
    const local=sites.some(s=>s.district===d.id);
    const flagship=sites.some(s=>s.district===d.id&&s.type==='flagship');
    const sensitive=root.Products.sensitivity?.(d,b)||0;
    // 4.8 savers leave much faster once the rate falls far below the market.
    const short=g.world?Math.max(0,Links49.market(g)-.27-rate)*(1.5+g.baseRate*.13):g.opts.scale?Math.max(0,g.baseRate-2.75-rate):0;
    const churn=.029+(g.baseRate-2.25-rate)*.004+short*short*.0115*(Scale48.level(b,'treasury')>=2?.7:1)+(75-b.rep)*.0002-
      (local?.006:0)-(flagship?.002:0)+pressure+sensitive-(g.world?(b.private.world.flight||0)/500:0);
    return Math.round(accounts*clamp(churn*effects(b,p).churn*localChurn(b,d.id),.005,.4));
  }
  function customerForecast(g,b,p={},capture){
    const e=effects(b,p),rows=loyaltyOutlook(g,b,p);
    const canServe=b.staff+(p.hire||0)>0;
    const rate=p.policy?.depositRate??b.policy.depositRate;
    const flows=[];
    let total=0,left=0,lost=0,weighted=0,intake=0;
    for(const {d,after} of rows){
      const n=d.households[b.id]||0,exits=departures(g,d,b,p);
      left+=exits;total+=n;weighted+=after*n;
      const out=n?Math.round(root.Products.liquid(d,b)*exits/n):0;
      lost+=out;
      // Assume other banks sustain ordinary 2.9% turnover. Estimate the
      // addressable pool without accessing private competitor orders.
      const active=Object.values(d.households).reduce((a,v)=>a+v,0);
      const entrants=Math.round(Math.max(0,d.population-active)*.021*cityDemand(g,d));
      const available=entrants+exits+Math.max(0,active-n)*.029;
      const share=n/Math.max(active,1);
      const appeal=Math.max(.15,1+e.retail+(rate-2)*.13)**2*localAppeal(g,d,b);
      const captured=share*appeal/(1-share+share*appeal);
      const fraction=capture?capture(d):captured;
      const arrivals=canServe?Math.round(available*fraction):0;
      const incoming=arrivals?Math.round(arrivals*6800*(capture?root.Products.weight(d,b):e.deposit)):0;
      flows.push({exits,out,arrivals,incoming});
      intake+=incoming;
    }
    return {flows,total,left,lost,intake,net:intake-lost,churn:total?100*left/total:0,loyalty:total?weighted/total:0};
  }
  function loyaltyOutlook(g,b,p={}){
    const missed=new Set();
    for(const c of g.companies)if(c.status!=='Closed'&&
      ['deposit','payroll','merchant'].some(k=>c[k]===b.id&&c.misses[k]>0))missed.add(c.district);
    const e=effects(b,p),focus=p.policy?.focus??b.policy.focus,sites=localSites(b,p);
    const people=root.People.project(b,p).roster;
    const skill=people.filter(x=>x.team==='retail'&&x.skill==='retail').length;
    const coverage=people.reduce((n,x)=>n+(x.team==='retail'?(x.training?.5:1):0),0)+.45*skill;
    const households=g.districts.reduce((sum,d)=>sum+(d.households[b.id]||0),0);
    const care=clamp(((1+coverage)*665)/Math.max(households,1)-1,-1,.45)*2.4;
    const price=clamp(((p.policy?.depositRate??b.policy.depositRate)-(g.baseRate-2.25))*.25,-.65,.55);
    return g.districts.map(d=>{
      const before=loyalty(b,d.id),count=sites.filter(s=>s.district===d.id).length,local=count>0;
      const shock=localShock(g,d,b,p);
      const serving=(b.staff+(p.hire||0))>0;
      const delta=(serving?e.loyalty+.22*skill+Math.min(1,.55*count)+(focus===d.id?.65:0)+care+price:-1)+shock*1.5
        +(60-before)*.04-(missed.has(d.id)?2:0)-Math.min(1.5,d.stress*.05);
      return {d,before,after:Math.round(clamp(before+delta,0,100)*10)/10,local,count,shock,missed:missed.has(d.id)};
    });
  }
  function transfer(g,b,lot){
    const bonus=effects(b).integration;
    if(!bonus)return;
    const district=lot.type==='contract'?g.companies.find(c=>c.id===lot.company)?.district:lot.district;
    for(const d of g.districts)if(lot.type==='bank'||d.id===district)
      b.strategy.loyalty[d.id]=Math.min(100,loyalty(b,d.id)+bonus);
  }
  function summary(g,b,p={}){
    const s=p.strategy,result=[];
    if(!s)return result;
    if(s.style&&s.style!==b.style)result.push('Adopt '+s.style+' banking · '+(changeFee(b,p)?money(switchFee):'free')+' · 6 months');
    if(s.studyGoal!==undefined)result.push(s.studyGoal?'Advanced goal · '+root.Studies.nodes[s.studyGoal].name:'Clear advanced research goal');
    if(s.study)result.push('Research · '+root.Studies.nodes[s.study.id].name+' · '+money(s.study.fund)+(root.Studies.complete(b,s.study.id,p)?' · complete':' · partial'));
    if(mixOf(b,p)!==mixOf(b))result.push('Customer retention effort · '+s.mix+'%');
    for(const k of keys){
      const q=progress(b,k,p),path=paths[k];
      if(!q.fund)continue;
      let text='Research · '+path.name+' · '+money(q.fund);
      if(q.at<q.next){
        text+=' · tier '+q.next;
        if(q.next===1)text+=' · '+path.models[q.model][0];
        if(q.next===2)text+=' · '+path.routes[q.route][0];
      }
      result.push(text);
    }
    for(const [name,needs] of combinations)if(!unlocked(b,needs)&&unlocked(b,needs,p))result.push('Unlock '+name);
    return result;
  }
  function prepare(g,b,p,ctx){
    const s=init(g,b),order=p.strategy;
    if(!order)return;
    // The economy posts the project expense once, alongside other purchases.
    for(const line of summary(g,b,p))ctx.log(line,b.id,'strategy');
    if(order.style&&order.style!==b.style){
      b.style=order.style;s.chosen=true;s.lock=g.month+6;
    }
    s.mix=mixOf(b,p);
    if(order.study||order.studyGoal!==undefined)root.Studies.prepare(b,order);
    for(const k of keys)if(order.research?.[k]?.fund){
      const {paid,fund,model,route}=progress(b,k,p);
      s.research[k]={paid:paid+fund,model,route};
    }
  }
  function finish(g,b){
    for(const q of loyaltyOutlook(g,b))b.strategy.loyalty[q.d.id]=q.after;
  }
  const projects=p=>Object.values(p.strategy?.research||{}).reduce((n,x)=>n+(x?.fund||0),0)+(p.strategy?.study?.fund||0);
  root.Strategy={projects,customerForecast,departures,climates,climateKey,cycle,shock,setClimate,cityDemand,localShock,loanDemand,localAppeal,credit,districtData,init,validate,cost,prepare,finish,transfer,effects,tier,summary,loyaltyOutlook,localChurn,
    effort,mixOf,paths,identities,combinations,unlocked,progress,switchFee,multipliers};
})(globalThis);
