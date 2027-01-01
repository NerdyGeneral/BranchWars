(function(root){
  'use strict';
  const S=root.Strategy;
  let pathKey='network',milestone=null;
  const keys=Object.keys(S.paths);
  const labels={
    review:'extra applications reviewed',cure:'cure rate',advisers:'capacity',loanYield:'new district loan yield',funding:'flexible deposit costs',treasury:'treasury service slot saved',
    retail:'household appeal',loyalty:'loyalty per month',commercial:'business bid score',serviceBid:'extra for payroll and merchant bids',
    deposit:'deposit appeal',conversion:'office conversion cost',shock:'adverse local shock',execution:'project capacity',
    fees:'business fees',wealth:'wealth advice demand',payroll:'payroll',overhead:'overhead',
    loss:'loan losses',churn:'households leaving',branchCost:'new branch cost',
    risk:'compliance risk per month',lending:'loan slots',service:'service slots',integration:'local loyalty per acquisition'
  };
  const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(Math.round(n*100)/100);
  function describe(set){
    return Object.entries(set).map(([k,v])=>{
      const value=S.multipliers.includes(k)?signed((v-1)*100)+'%':k==='retail'?signed(v*100)+' points':signed(k==='risk'?-v:v);
      return labels[k]+' '+value;
    }).join(' · ');
  }
  const meter=(v,total,extra=0)=>`<div class="bar"><i style="width:${v/total*100}%"></i><i class="st-add" style="width:${extra/total*100}%"></i></div>`;
  const choice=(type,key,on,locked,name,body)=>`<button type="button" class="st-choice" data-st-${type}="${key}"
      aria-pressed="${on}" ${locked?'disabled':''}><span class="between"><strong>${name}</strong><i aria-hidden="true"></i></span>${body}</button>`;
  const pill=text=>`<span class="pill">${text}</span>`;
  const row=(term,n)=>`<div class="kv"><span>${term}</span><b>${n}</b></div>`;
  const control=(action,title)=>`<button data-act="${action}">${title}</button>`;
  const place=(g,d)=>root.UI.esc((g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name);
  const percent=n=>n.toFixed(1)+'%';
  function plot(g){
    const rows=Array.from({length:10},(_,j)=>S.cycle(g,g.month+j));
    const names=['Expansion','Tightening','Downturn','Recovery','Steady'];
    return `<div class="st-rates" aria-label="Ten months of base rates">${rows.map(c=>
      `<div class="st-phase st-phase-${c.i}" title="${c.phase} · Month ${c.month} · ${c.rate}%">
        <b>${c.rate}%</b><span><i style="height:${Math.min(c.rate*14,100)}%"></i></span>
        <small>M${c.month}</small><span class="st-shorthand">${['Growth','Tight','Slump','Rebound','Steady'][c.i]}</span>
      </div>`).join('')}</div>
      <div class="st-key">${names.map((name,i)=>`<small class="st-phase-${i}"><i></i>${name}</small>`).join('')}</div>`;
  }
  function climate(s){
    const mode=S.climateKey({opts:s}),fixed=['repeat','classic'].includes(mode);
    return `<section class="st-setup"><h3>Preview base rates</h3>
      ${plot({opts:s,month:1,seed:s.seed})}
      <small>${fixed?'The calendar repeats on a fixed schedule. Change the economic cycle to vary its timing.':'The world seed sets the rate cycle and district events. Shuffling also changes the starting market.'}</small>
      ${fixed?'':control('shuffleclimate','Shuffle world seed')}</section>`;
  }
  function news(g,b,p){
    const o=S.shock(g),d=g.districts[o.i],impact=S.localShock(g,d,b,p);
    const loyal=signed(1.5*impact);
    return `<section class="panel stack">
      <div class="between"><span class="upper">District news · M${g.month}</span>
        ${pill(o.left===1?'Final month':'Two months left')}</div>
      <h2>${o.name}</h2><p><b>${place(g,d)}</b></p>
      <div class="hint ${o.good?'':'alert'}">
        <strong>${o.good?'+42%':'−42%'} local demand</strong>
        <p class="small">Your loan demand changes by ${signed(impact*42)}% and loyalty by ${loyal} points this month.${impact===-.5?' Resilience halves the impact on your bank.':''}</p>
      </div><div class="chiprow">${control('district:'+d.id,'Inspect district')}${(p.policy?.focus??b.policy.focus)===d.id?pill('Current focus'):control('pitchfocus:'+d.id,'Focus here')}</div>
    </section>`;
  }
  function economy(g,b,p){
    const c=S.cycle(g);
    return `<div class="stack">
    <section class="panel stack"><div class="between"><h2>Regional outlook</h2>${pill(S.climates[S.climateKey(g)])}</div>
      ${plot(g)}
      <p class="small">These are the scheduled base rates for all banks. Changes affect borrowing costs, securities income and the rates rivals offer.</p></section>
    <div class="g2">
      <section class="panel stack"><div class="between"><h2>${c.phase}</h2>${pill(c.rate.toFixed(2)+'% base rate')}</div>
      <p>${c.text}</p>
      <div>${row('New loan demand',c.demand.toFixed(2)+'×')+row('Households entering',c.deposits.toFixed(2)+'×')+row('Credit loss pressure',c.loss.toFixed(2)+'×')}</div>
      <small>Multipliers compare the current climate with steady conditions before local events, job losses and policy adjustments.</small>
      <div class="chiprow">${control('pane:pricing','Set rates')+control('pane:accounts','Capital outlook')}</div></section>
      ${news(g,b,p)}
    </div></div>`;
  }
  function market(g,b,p,d){
    if(!d)return '';
    const {money,esc}=root.UI,x=S.districtData(g,d,b,p),local=S.shock(g).district===d.id;
    const fmt=n=>Number(n).toLocaleString('en-US');
    const loyalty=b.strategy.loyalty[d.id];
    const treasury=x.firms.filter(c=>!!c.treasury).length;
    const mix=root.Products.profile(d),names=root.Products.segments;
    return `<div class="st-market">
      <section class="panel stack">
        <div class="between"><div><div class="upper">District economy</div><h2>${place(g,d)}</h2></div>
        ${local?pill('In the news'):pill('Loyalty '+percent(loyalty))}</div>
        <p class="small">${fmt(x.openHouseholds)} unbanked households · ${x.openContracts} open business contracts · ${x.offices} local office${x.offices===1?'':'s'}</p>
        <div class="scroll st-ledger"><table><thead><tr><th>Bank</th><th>Households</th><th>Services</th><th>Deposits</th></tr></thead>
        <tbody>${x.cells.sort((c,f)=>Number(f.id===b.id)-Number(c.id===b.id)||f.households-c.households).map(c=>
          `<tr class="${c.id===b.id?'focus':''}"><td>${esc(c.name)}</td><td>${fmt(c.households)}</td><td>${c.contracts}</td><td>${money(c.deposits)}</td></tr>`).join('')}
          <tr><td>Available</td><td>${fmt(x.openHouseholds)}</td><td>${x.openContracts}</td><td>${money(x.openCompanyCash)}</td></tr>
        </tbody></table></div>
        <small>Services count payroll, merchant processing and operating accounts. ${treasury} of ${x.firms.length} treasury contracts are placed separately. Available deposits include unplaced company cash. Household balances are known only after a customer opens an account.</small>
        <div><div class="between"><b>Local demand</b><small>${money(x.balances)} on deposit</small></div>
        <div class="st-demand">${mix.map((n,i)=>`<i class="st-phase-${i}" style="width:${n}%"></i>`).join('')}</div>
        <div class="st-key">${mix.map((n,i)=>`<small class="st-phase-${i}"><i></i>${esc(names[i])} ${n}%</small>`).join('')}</div></div>
        <div class="chiprow">${control('pane:products','Match products')+control('pane:identity','Loyalty '+percent(loyalty))+control('pane:outlook','Rate outlook')}</div>
      </section>
      ${news(g,b,p)}
    </div>`;
  }
  const gates={
    network:'Rewards checking',
    digital:'High-yield savings and in-house product development',
    commercial:'Treasury management, middle-market and small business lending',
    risk:'Consumer lending'
  };
  function pathButtons(g,b,p){
    const {money}=root.UI;
    const invested=keys.reduce((sum,k)=>sum+S.progress(b,k).paid,0);
    return `<section class="panel stack">
      <div class="between"><h2>Research tree</h2>${pill(money(invested)+' invested')}</div>
      <div class="st-tree">${keys.map(k=>{
        const path=S.paths[k],q=S.progress(b,k,p);
        return `<div class="st-family">
          <button class="flat" data-st-path="${k}">${path.name}</button>
          ${path.tiers.map(([name],i)=>{
            const state=i<q.at?'active':i<q.next?'planned':'available';
            const title=name+' · '+money(path.costs[i])+' total';
            return `<button class="st-node ${state}" data-st-tier="${k}:${i}" title="${title}" aria-label="${title}">
              <b>${i<q.at?'✓':i+1}</b><span>${name}</span></button>`;
          }).join('')}
        </div>`;
      }).join('')}</div>
      <small>Green milestones are funded. Gold milestones are in this plan. Choose any milestone to inspect its cost and benefits.</small>
      <section class="art45"><h4>Active benefits across all paths</h4>
        ${keys.map(k=>{
          const path=S.paths[k],q=S.progress(b,k);
          if(!q.at)return '';
          return `<div class="top"><h3>${path.name} · tier ${q.at}</h3>
          ${path.tiers.slice(0,q.at).map(([name,bonus])=>row(name,describe(bonus))).join('')}
          ${row(path.models[q.model][0],describe(path.models[q.model][1]))}
          ${q.at>=2?row(path.routes[q.route][0],path.routes[q.route].slice(1,q.at>=3?3:2).map(describe).join(' · ')):''}</div>`;
        }).join('')||'<p>Fund tier 1 of a path to activate its first benefits.</p>'}
        ${S.combinations.filter(([,needs])=>S.unlocked(b,needs)).map(([n,,bonus])=>row(n,describe(bonus))).join('')}
      </section>
    </section>`;
  }
  function tierDetails(g,b,p,q){
    const {money}=root.UI,path=S.paths[pathKey],i=milestone??Math.min(3,q.at);
    const cost=path.costs[i],due=Math.max(0,cost-q.paid-q.fund);
    const links=S.combinations.filter(([,needs])=>needs[pathKey]===i+1);
    const gate=i===0?(g.opts.productRules==='classic'?gates[pathKey]:pathKey==='digital'?'In-house product development':''):'';
    return `<section class="hint stack">
      <div class="between"><b>Tier ${i+1} · ${path.tiers[i][0]}</b>${pill(i<q.at?'Active':i<q.next?'Planned':money(due)+' left')}</div>
      <span>${describe(path.tiers[i][1])}</span>
      ${pathKey==='digital'?'<small>Each tier adds 10 base application reviews per month.</small>':''}
      ${meter(Math.min(q.paid,cost),cost,Math.max(0,Math.min(cost-q.paid,q.fund)))}
      <small>${money(q.paid)} invested · ${money(q.fund)} planned · ${money(cost)} cumulative cost</small>
      ${gate?`<small>Enables ${gate}.</small>`:''}
      ${g.opts.productRules==='classic'&&i===0&&['commercial','digital','risk'].includes(pathKey)?
        `<small>${pathKey!=='risk'?'Entrepreneur banking requires Digital and Commercial tier 1. ':''}${pathKey!=='digital'?'Commercial property requires Commercial and Risk tier 1.':''}</small>`:''}
      <div class="chiprow">${gate?control('pane:products','View products'):''}${links.map(([name])=>`<button data-st-combo="${name}">${name}</button>`).join('')}</div>
    </section>`;
  }
  function loyaltyStats(g,b,p){
    const {money}=root.UI;
    const f=S.customerForecast(g,b,p),expected=root.Outlook.estimate(g,b,p);
    return `<div>${row('Projected loyalty',f.total?percent(f.loyalty):'No households')+
      row('Estimated departures',f.left+' of '+f.total)+row('Monthly turnover',f.churn.toFixed(2)+'%')+
      row('Deposits leaving',money(expected.leaving??f.lost))+row('Expected net household inflow',money(expected.households??f.net))}</div>
      <small>Estimates use your pricing and available staff, rival presence, 2.9% turnover at rivals and a $6,800 starting balance adjusted for your products. Events, competing rates and confidence can change actual results.</small>`;
  }
  function outlook(g,b,p){
    const {esc}=root.UI;
    return S.loyaltyOutlook(g,b,p).map(({d,before,after,local,missed,count,shock})=>{
      const city=g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'';
      return `<div class="st-district"><div class="between"><button class="inlinelink" data-act="district:${d.id}">${esc(city+d.name)}</button>
        <small>${before.toFixed(1)} → <b class="${after<before?'bad':'good'}">${after.toFixed(1)}</b></small></div>
        ${meter(after,100)}<small>${local?count+' office'+(count===1?'':'s'):'Remote'}${after<45?' · Employer risk':''}${shock?' · Local event '+signed(shock*1.5):''}${missed?' · Missed service':''}${d.stress>=10?' · Job losses':''}</small></div>`;
    }).join('');
  }
  function identity(g,b,p){
    const {money}=root.UI,style=p.strategy?.style??b.style, mix=S.mixOf(b,p);
    const locked=g.month<b.strategy.lock;
    const hint=locked?'Committed through month '+(b.strategy.lock-1)+'. You can still adjust customer retention.':
      (b.strategy.chosen?'A change costs '+money(S.switchFee)+'.':'Your first change is free.')+' A new identity lasts at least six months.';
    return `<div class="stack">
      <section class="panel stack">
        <div class="between"><h2>Who do you serve?</h2>${pill(style===b.style?style+' today':b.style+' → '+style)}</div>
        <div class="g4">${Object.entries(S.identities).map(([key,[title,bonus]])=>choice('style',key,key===style,locked,key,
          `<span>${title}</span><small>${describe(bonus)}</small>`)).join('')}</div>
        <small>${hint} Higher appeal helps you win a larger share of new accounts.</small>
        ${style==='Premium'&&b.private?.scale?'<div class="hint small">Premium banks serve 45% more wealth clients through branches and wealth centers.</div>':style==='Premium'&&(p.products?.wealth??b.products?.wealth)==='off'?'<div class="hint small">To benefit from Premium, open Wealth → Wealth management and offer advice or managed funds.</div>':''}
      </section>
      <div class="g2"><section class="panel">
        <h2>Customer loyalty</h2>
        <p>Divide your team’s time between opening accounts and keeping existing customers.</p>
        <div class="between top"><label for="st-mix">Retention effort</label><output class="money" id="st-mix-out" for="st-mix">${mix}%</output></div>
        <input id="st-mix" class="st-range" type="range" min="0" max="100" step="1" value="${mix}">
        <div class="between chiprow">${['Acquire','Grow','Balance','Retain','Protect'].map((title,i)=>`<button data-st-mix="${i*25}" aria-pressed="${mix===i*25}">${title}</button>`).join('')}</div>
        <div class="hint top"><b>Effect of this split</b><p class="small" id="st-preview">${describe(S.effort(mix))}</p></div>
        <div class="top" id="st-statistics">${loyaltyStats(g,b,p)}</div>
        <p class="small">Local branches, retail staffing and reliable business service help protect relationships. Loyalty below 45 puts employer service plans at risk.</p>
        <div class="chiprow top">${control('pane:team','Assign bankers')+control('page:firms','Inspect employers')}</div>
      </section>
      <section class="panel"><h2>District loyalty</h2>
        <p class="small">Today → next month, out of 100. Local events and service gaps can change this estimate.</p>
        <div id="st-outlook">${outlook(g,b,p)}</div>
      </section></div>
    </div>`;
  }
  function funding(q){
    const {money}=root.UI;
    if(q.at===4)return '<div class="hint">All four tiers are active.</div>';
    const due=q.limit-q.fund;
    return `<div class="hint">
      <div class="between"><label for="st-fund">One-time research budget</label>
        <output for="st-fund" class="money" id="st-amount">${money(q.fund)}</output></div>
      <input type="range" class="st-range" id="st-fund" min="0" max="${q.limit}" step="${q.limit%1000===0&&q.fund%1000===0?1000:1}" value="${q.fund}">
      <div class="between"><small id="st-left">${due?money(due)+' to tier '+(q.at+1):'Tier '+q.next+' planned'}</small>
      <div class="chiprow"><button data-st-budget="0" ${!q.fund?'disabled':''}>Clear</button>
      <button data-st-budget="${Math.max(0,q.fund-50000)<1000?0:q.fund-50000}" ${q.fund?'':'disabled'}>− $50k</button>
      <button data-st-budget="${Math.min(q.limit,q.fund+50000)}" ${!due?'disabled':''}>+ ${money(Math.min(50000,due||50000))}</button>
      <button class="primary" data-st-budget="${q.limit}" ${!due?'disabled':''}>Fund tier ${q.at+1} · ${money(q.limit)}</button></div></div>
      <form class="st-dollars"><label>Exact budget ($)<input type="number" min="0" max="${q.limit}" step="1" aria-label="Custom research dollars" required value="${q.fund}"></label><button type="submit">Set amount</button></form>
      <small>Partial funding carries over. Finish up to one tier per path each month.</small>
    </div>`;
  }
  function choices(path,q){
    const title=(name,n)=>`<div class="between"><h3>${name}</h3>${pill(q.at>=n?'Permanent':q.next>=n?'Locks this month':'Locks at tier '+n)}</div>`;
    const btn=(type,n,values,index)=>choice(type,index,q[type]===index,false,values[0],
      n===1?`<small>${describe(values[1])}</small>`:
      `<small>Tier 2 · ${describe(values[1])}<br>Tier 3 · ${describe(values[2])}</small>`);
    return `${title('Operating model',1)}
      ${q.at===0?'<small>Pick one trade-off. Your choice becomes permanent when you finish tier 1.</small>':''}
      ${q.at>=1?`<div><b>${path.models[q.model][0]}</b> · <small>${describe(path.models[q.model][1])}</small></div>`:
      `<div class="g3">${path.models.map((values,i)=>btn('model',1,values,i)).join('')}</div>`}
      ${q.at>=1?`${title('Specialization',2)}
      <div class="g2">${path.routes.map((values,i)=>q.at<2?btn('route',2,values,i):i===q.route?
        `<div><b>${values[0]}</b><br><small>Tier 2 · ${describe(values[1])}<br>Tier 3 · ${describe(values[2])}</small></div>`:'').join('')}</div>`:
       `<section class="art45"><h4>Preview tier 2 specializations</h4>${path.routes.map(([name,first,second])=>
         `<p><b>${name}</b><br><small>Tier 2 · ${describe(first)}<br>Tier 3 · ${describe(second)}</small></p>`).join('')}</section>`}`;
  }
  function research(g,b,p,editorOnly=false){
    const {money}=root.UI,path=S.paths[pathKey],q=S.progress(b,pathKey,p);
    const budget=keys.reduce((n,k)=>n+S.progress(b,k,p).fund,0);
    const editor=`<section class="panel stack researchEditor45">
          <div class="between"><h2>${path.name}</h2>${editorOnly?'<button class="flat studyJump45" data-act="digitalList">Projects</button>':pill(money(q.paid)+' invested')}</div>
          ${tierDetails(g,b,p,q)}
          ${q.at<2?`<div class="researchLock45"><b>Tier ${q.at+1} locks ${q.at?path.routes[q.route][0]:path.models[q.model][0]}</b>
            <small>${q.at?describe(path.routes[q.route][1]):describe(path.models[q.model][1])}</small></div>`:''}
          ${funding(q)}
          ${pathKey==='digital'?'<div class="softwareBack45">'+control('upgrades','Back to projects')+'<small>Software is one part of Digital banking. App quality and online account opening are under Projects.</small></div>':''}
          ${choices(path,q)}
          <div><h3>Milestones</h3>
          ${path.tiers.map(([name,bonus],i)=>`<div class="kv">
            <span><b>${i+1} · ${name}</b><br><small>${describe(bonus)}${pathKey==='digital'?' · +10 reviews/mo'+(!i?' · Develop products in-house':''):''}</small></span>
            <b class="${i<q.next?'good':''}">${i<q.at?'Active':i<q.next?'Planned':money(path.costs[i]-(path.costs[i-1]||0))}</b>
          </div>`).join('')}</div>
        </section>`;
    if(editorOnly)return editor;
    const advanced=p.strategy?.study;
    return `<div class="st-research pair45" data-topic45="Research funding">
        <section class="panel stack">
          <div class="between"><h2>Research</h2>${pill(money(budget+(advanced?.fund||0))+' planned')}</div>
          <div class="researchBooks45">
            ${row('Core funding',money(budget))}
            <button data-act="pane:studies"><span>Advanced research</span><b>${money(advanced?.fund||0)} →</b></button>
            ${advanced?'<small>'+root.Studies.nodes[advanced.id].name+'</small>':''}
          </div>
          <div class="st-paths">${keys.map(k=>{
            const prog=S.progress(b,k,p);
            return `<button class="st-choice" data-st-path="${k}" aria-pressed="${k===pathKey}">
              <span class="between"><b>${S.paths[k].name}</b><small>${prog.next}/4</small></span>
              ${meter(prog.paid,S.paths[k].costs[3],prog.fund)}
              <small>${prog.fund?money(prog.fund)+' planned':S.paths[k].goal}</small></button>`;
          }).join('')}</div>
        </section>
        ${editor}
      </div>
      <div data-topic45="Research tree">${pathButtons(g,b,p)}</div>
      <section class="panel" data-topic45="Combinations"><h2>Research combinations</h2><p>Complete both requirements to earn an extra benefit automatically.</p>
        <div class="grid top">${S.combinations.map(([name,needs,bonus])=>
          `<div class="hint" data-st-combination="${name}" tabindex="-1"><div class="between"><h3>${name}</h3>${S.unlocked(b,needs)?pill('Active'):S.unlocked(b,needs,p)?pill('Planned'):''}</div>
          <p class="small">${describe(bonus)}</p><div class="chiprow">
          ${Object.entries(needs).map(([k,n])=>`<button data-st-path="${k}">${S.tier(b,k,p)>=n?'✓ ':''}${S.paths[k].name} · ${n}</button>`).join('')}</div></div>`).join('')}
        </div>
      </section>`;
  }
  let selected=null,owner=null;
  const searches=new WeakMap();
  function nextDigitalStudy(b,p){
    const a=root.Studies,ids=a.trees.digital;
    const targets=[p.strategy?.study?.id,a.target(b,p)];
    return targets.find(id=>ids.includes(id)&&!a.complete(b,id))||
      ids.find(id=>a.available(b,id)&&a.paid(b,id))||ids.find(id=>a.available(b,id))||ids.at(-1);
  }
  function selection(){return {pathKey,milestone,selected}}
  function select(g,b,state){
    if(!b)return;
    const seat=[g.id,g.privateSeat,b.id].join('/');
    if(owner!==seat){owner=seat;selected=null;pathKey='network';milestone=null}
    if(keys.includes(state.pathKey)){
      pathKey=state.pathKey;
      milestone=state.milestone??null;
    }
    if(state.selected===null||Object.hasOwn(root.Studies.nodes,state.selected))selected=state.selected;
  }
  function openDigital(g,b,p,view){
    select(g,b,view==='research'?{pathKey:'digital'}:{selected:nextDigitalStudy(b,p)});
  }
  function advanced(g,b,p,editorOnly=false){
    const A=root.Studies,{money}=root.UI;
    if(!A)return '<section class="panel">Advanced research is unavailable.</section>';
    select(g,b,{});
    const order=p.strategy?.study,goal=A.target(b,p);
    const ids=Object.keys(A.nodes),done=ids.filter(id=>A.complete(b,id)).length;
    const total=ids.reduce((v,id)=>v+A.paid(b,id),0);
    const manager=root.Managers?.settings(b,p)?.research;
    const authority=manager?.mode||'manual';
    const pace=authority==='manual'?A.monthly:Math.min(A.monthly,manager.budget);
    const id=selected||order?.id||goal||'marketPlanning',node=A.nodes[id];
    const family=node.key;
    const budget=pace||A.monthly,route=A.route(b,id,budget),next=route.ids[0],cap=next?A.limit(b,next):0;
    const plan=order&&order.id===next?order.fund:0;
    const replacing=order&&next&&order.id!==next;
    const current=replacing?`<div class="hint alert">${money(order.fund)} planned for
        <button class="flat" data-st-project="${order.id}">${A.nodes[order.id].name}</button>.
        Funding here replaces that order.</div>`:'';
    const job=goal?`<div class="between"><small>Goal · ${A.nodes[goal].name}</small><button class="flat" data-st-clear="goal">Clear goal</button></div>`:'';
    const managerText=authority==='manual'?'You decide each month. A goal alone spends nothing.':
      !pace?'The research budget is zero. Raise it in Managers to allow proposals.':
      'Managers may '+(authority==='auto'?'spend':'suggest')+' up to '+money(pace)+' per month on this goal, subject to the bank’s limits.';
    const steps=route.ids.map(k=>`<li><button class="flat" data-st-project="${k}">${A.nodes[k].name}</button> · ${money(A.nodes[k].price-A.paid(b,k))}</li>`).join('');
    const first=A.nodes[next],locked=next&&next!==id;
    const editor=next?`
      <div class="studyMetrics45">
        ${row(locked?'Cost including prerequisites':'Remaining before this month',money(route.cost))}
        ${row('Fastest at '+money(budget)+'/mo',route.months+(route.months===1?' month':' months'))}
      </div>
      ${locked?`<div class="nextStudy45"><b>Fund ${first.name} first</b><small>${studyEffect(first,b)}</small>
        <ol class="study-route">${steps}</ol></div>`:''}
      ${current}
      <div class="hint stack fund45">
        <div class="between"><label for="study-fund">This month${locked?' · '+first.name:''}</label>
          <output id="study-amount" for="study-fund">${money(plan)}</output></div>
        <input id="study-fund" data-next="${next}" type="range" min="0" max="${cap}" step="${cap%1000||plan%1000?1:1000}" value="${plan}" class="st-range">
        <div class="chiprow">
          <button data-st-clear="study" ${plan?'':'disabled'}>Clear</button>
          ${cap>25000?`<button data-st-part="${next}" aria-pressed="${plan===25000}">${replacing?'Replace':'Set'} ${money(25000)}</button>`:''}
          <button class="primary" data-st-max="${next}" ${plan===cap?'disabled':''}>${plan===cap?'Planned':replacing?'Replace':'Fund'} · ${money(cap)}</button>
        </div>
        <small>One advanced project per month. Partial funding carries forward. Core software has a separate budget.</small>
      </div>
      ${goal!==id?`<button data-st-goal="${id}">Set as research goal</button>`:''}`:
      '<div class="hint">Complete. The benefits are active every month.</div>';
    const detail=`<section class="panel stack study-plan" tabindex="-1">
      <div class="between"><span class="upper">${A.families[family][0]} · ${branchLabel(node)}</span>
        <button class="flat studyJump45" data-st-jump="tree">${editorOnly?'Digital projects':'Project list'}</button></div>
      <h2>${node.name}</h2><p>${studyEffect(node,b)}</p>
      ${editor}${job}<small>${managerText} Advanced goals take priority over the core queue.</small>
      <div class="chiprow">${control('pane:managers','Managers')}${control('pane:research','Core research')}
        ${family==='digital'?control('upgrades','Back to projects'):''}</div>
    </section>`;
    if(editorOnly)return detail;
    const query=searches.get(p)||'';
    return `<div class="study-grid studyIndex45">
      <section class="panel stack studyTree45">
        <div class="studyFind45">
          <div class="between"><h2>Advanced research</h2>${pill(done+' of '+ids.length+' · '+money(total)+' invested')}</div>
          <input type="search" aria-label="Find advanced projects" id="study-search" autocomplete="off"
            placeholder="Search projects, benefits or cost" value="${root.UI.esc(query)}">
          <small>Finish a foundation, then either route to unlock the final project.</small>
        </div>
        <div class="studyList45">${Object.keys(A.families).map(key=>studyGroup(b,p,key,id)).join('')}
          <p class="emptyStudy45" hidden>No matching projects. Try a benefit like “overhead”.</p>
        </div>
      </section>${detail}
    </div>${signals(g,b,p)}`;
  }
  function branchLabel(node){
    return !node.index?'Foundation':node.index===5?'Final project':root.Studies.families[node.key][node.index<3?1:2];
  }
  function studyEffect(node,b){
    // A 4.8 branch serves three times as much client money for each banker.
    if(b?.private?.scale&&node.effect.advisers)return 'Serve '+root.UI.money(node.effect.advisers*3)+' more client money once you have a retail banker.';
    const noteOnly=Object.keys(node.effect).some(k=>['review','cure','advisers'].includes(k));
    return [node.note,noteOnly?'':describe(node.effect)].filter(Boolean).join(' ');
  }
  function studyGroup(b,p,key,active,digital=false){
    const A=root.Studies,{money}=root.UI,order=p.strategy?.study;
    const projects=A.trees[key].map(id=>{
      const node=A.nodes[id],paid=A.paid(b,id),fund=order?.id===id?order.fund:0;
      const status=A.complete(b,id)?'Active':fund?money(fund)+' planned':
        !A.available(b,id)?'Locked · '+money(node.price):money(node.price-paid)+(paid?' left':'');
      const attrs=digital?'data-act="software:'+id+'"':'data-st-project="'+id+'"';
      return `<button class="st-choice studyItem45" ${attrs} aria-pressed="${id===active}">
        <span class="between"><strong>${node.name}</strong><b>${status}</b></span>
        <small>${studyEffect(node,b)}</small>
        ${paid||fund?meter(paid,node.price,fund):''}</button>`;
    }).join('');
    return `<section data-study-group="${key}"><h3>${A.families[key][0]}</h3>${projects}</section>`;
  }
  // Digital projects use the same editors as Research. Switching the
  // highlighted item leaves both independent funding orders untouched.
  function digitalDesk(g,b,p,view){
    const A=root.Studies,{money}=root.UI,core=view==='research',q=S.progress(b,'digital',p);
    const order=p.strategy?.study,amount=order&&A.nodes[order.id].key==='digital'?order.fund:0;
    const next=nextDigitalStudy(b,p),total=q.fund+amount;
    return `<div class="digitalDesk45 study-grid st-research" data-topic45="Digital projects">
      <section class="panel stack studyTree45">
        <div class="between"><h2>Digital projects</h2>${pill(money(total)+' planned')}</div>
        <div class="st-paths">
          <button data-act="software:research" data-st-path="digital" class="st-choice studyItem45" aria-pressed="${core}">
            <span class="between"><strong>Digital software</strong><b>${q.fund?money(q.fund)+' planned':q.at===4?'Active':money(q.limit)+' left'}</b></span>
            <small>${q.at===4?'All four tiers complete':S.paths.digital.tiers[q.at][0]+' · +10 reviews/mo'}</small>
          </button>
        </div>
        <div class="studyList45">${studyGroup(b,p,'digital',core?null:selected,true)}</div>
        <div class="chiprow"><button data-act="software:studies" data-st-family="digital" aria-pressed="${!core}">${p.strategy?.study?.id===next?'Planned project':A.complete(b,next)?'Final project':'Next available'}</button>
        ${control('pane:studies','All advanced projects')}</div>
      </section>
      ${core?research(g,b,p,true):advanced(g,b,p,true)}
    </div>`;
  }
  function signals(g,b,p){
    const A=root.Studies,ads=b.products.adReport||{};
    if(!A)return '';
    const report=[];
    if(A.complete(b,'attribution')){
      report.push('<section class="panel stack"><h3>Campaign attribution</h3>'+
        row('Applications in advertised markets',ads.applied||0)+row('Accounts opened from campaigns',ads.opened||0)+
        row('Deposits funded',root.UI.money(ads.funded||0))+'<small>Last month’s results include approvals from previously advertised markets. These accounts may also have opened without the campaign.</small></section>');
    }
    if(A.complete(b,'exitSignals')){
      const worst=g.districts.map(d=>({d,n:S.departures(g,d,b,p)})).sort((a,z)=>z.n-a.n)[0];
      report.push('<section class="panel stack"><h3>Exit signals</h3><p>'+place(g,worst.d)+' has the highest projected departures. About '+worst.n+' households could leave this month.</p><div class="chiprow">'+control('district:'+worst.d.id,'Inspect district')+control('pane:identity','Retention policy')+'</div></section>');
    }
    return report.length?'<div class="g2">'+report.join('')+'</div>':'';
  }
  function bindStudies(g,b,p,update,change,on,el){
    const A=root.Studies;
    if(!A)return;
    const show=id=>{
      if(el('.digitalDesk45')&&A.nodes[id].key!=='digital')return root.UI.openStudy(id);
      selected=id;
      change({});
    };
    const search=el('#study-search');
    if(search){
      const filter=()=>{
        const words=search.value.toLowerCase().trim().split(/\s+/);
        let found=0;
        for(const group of document.querySelectorAll('[data-study-group]')){
          const label=group.querySelector('h3').textContent.toLowerCase();
          let n=0;
          for(const item of group.querySelectorAll('.studyItem45')){
            const node=A.nodes[item.dataset.stProject];
            const name=label+' '+item.textContent.toLowerCase()+' '+node.price+' '+branchLabel(node).toLowerCase();
            item.hidden=!words.every(term=>name.includes(term));
            if(!item.hidden)n++;
          }
          group.hidden=!n;found+=n;
        }
        el('.emptyStudy45').hidden=!!found;
      };
      search.oninput=()=>{searches.set(p,search.value);filter();el('.work45').scrollTop=0};
      search.onkeydown=event=>{
        if(event.key==='Enter'&&!event.isComposing){
          event.preventDefault();
          el('.studyItem45:not([hidden])')?.click();
        }
      };
      filter();
    }
    on('jump',key=>{
      const target=el(key==='plan'?'.study-plan':'.studyTree45');
      const active=target.querySelector('.studyItem45:not([hidden])[aria-pressed=true]');
      const focus=active||target.querySelector('input[type=search],button:not([hidden])');
      focus?.focus({preventScroll:true});
      (active||target).scrollIntoView({block:active?'center':'start'});
    });
    on('project',id=>{
      show(id);
    });
    on('goal',id=>update({studyGoal:id}));
    on('clear',key=>update(key==='study'?{study:undefined}:{studyGoal:b.strategy.studyGoal?'':undefined}));
    const set=(id,fund)=>update({study:fund?{id,fund}:undefined},'#study-fund');
    on('part',id=>set(id,Math.min(25000,A.limit(b,id))));
    on('max',id=>set(id,A.limit(b,id)));
    const slider=el('#study-fund');
    if(!slider)return;
    const read=()=>+slider.value?Math.min(+slider.max,Math.max(+slider.value,1000)):0;
    slider.oninput=()=>{el('#study-amount').textContent=root.UI.money(read())};
    slider.onchange=()=>set(slider.dataset.next,read());
  }
  function bind(g,b,p,pane,change){
    if(pane==='outlook')return;
    const el=q=>document.querySelector(q);
    const on=(key,f)=>document.querySelectorAll('[data-st-'+key+']').forEach(btn=>{
      if(!btn.dataset.act)btn.onclick=()=>f(btn.getAttribute('data-st-'+key),btn);
    });
    const update=(patch,focus)=>{
      const strategy={...p.strategy,...patch};
      for(const key of Object.keys(strategy))if(strategy[key]===undefined)delete strategy[key];
      change({strategy:Object.keys(strategy).length?strategy:undefined});
      if(focus)el(focus)?.focus({preventScroll:true});
    };
    if(pane==='studies')return bindStudies(g,b,p,update,change,on,el);
    if(pane==='research'&&el('.work45 [data-topic45="Advanced research"]'))bindStudies(g,b,p,update,change,on,el);
    if(pane==='identity'){
      on('style',style=>update({style:style===b.style?undefined:style}));
      const mix=el('#st-mix');
      const setMix=v=>update({mix:v===S.mixOf(b)?undefined:v},'#st-mix');
      on('mix',v=>setMix(+v));
      mix.oninput=()=>{
        el('#st-mix-out').textContent=mix.value+'%';
        el('#st-preview').textContent=describe(S.effort(+mix.value));
        const preview={...p,strategy:{...p.strategy,mix:+mix.value}};
        el('#st-outlook').innerHTML=outlook(g,b,preview);
        el('#st-statistics').innerHTML=loyaltyStats(g,b,preview);
      };
      mix.onchange=()=>setMix(+mix.value);
      return;
    }
    on('tier',key=>{
      const [k,i]=key.split(':');pathKey=k;milestone=+i;
      change({});
      root.UI.reveal?.(el('.st-research'));
      el('.researchEditor45').scrollTop=0;
      el('.researchEditor45').scrollIntoView({block:'nearest'});
    });
    on('combo',name=>{
      const node=el('[data-st-combination="'+name+'"]');
      if(!node&&el('.digitalDesk45'))return root.UI.combination(name);
      root.UI.reveal?.(node);node?.focus();node?.scrollIntoView({block:'center'});
    });
    on('path',(k,btn)=>{
      const viaCombo=!btn.closest('.st-paths');
      pathKey=k;milestone=null;change({});
      root.UI.reveal?.(el('.st-research'));
      el('.researchEditor45').scrollTop=0;
      if(viaCombo)el('.researchEditor45').scrollIntoView({block:'nearest'});
    });
    const q=S.progress(b,pathKey,p);
    if(q.at===4)return;
    function planProject(patch,clear=false,focus){
      const research={...p.strategy?.research};
      if(clear)delete research[pathKey];
      else research[pathKey]={fund:q.fund,model:q.model,route:q.route,...patch};
      update({research:Object.keys(research).length?research:undefined},focus);
    }
    on('model',v=>planProject({model:+v}));
    on('route',v=>planProject({route:+v}));
    on('budget',v=>planProject({fund:+v},+v===0));
    const form=el('.st-dollars');
    form.onsubmit=event=>{
      event.preventDefault();
      const value=form.querySelector('input').valueAsNumber;
      if(!Number.isSafeInteger(value)||value<0||value>q.limit||value>0&&value<Math.min(1000,q.limit))
        return root.UI.toast(q.limit<1000?'Enter zero or the remaining '+root.UI.money(q.limit)+'.':'Enter $1,000 to '+root.UI.money(q.limit)+' or zero.');
      planProject({fund:value},value===0);
    };
    const fund=el('#st-fund');
    const amount=()=>+fund.value===0?0:Math.min(q.limit,Math.max(1000,+fund.value));
    fund.oninput=()=>{
      el('#st-amount').textContent=root.UI.money(amount());
      el('#st-left').textContent=q.limit===amount()?'Tier '+(q.at+1)+' planned':root.UI.money(q.limit-amount())+' to tier '+(q.at+1);
    };
    fund.onchange=()=>planProject({fund:amount()},!amount(),'#st-fund');
  }
  root.StrategyUI={studyEffect,digitalDesk,selection,select,describe,openDigital,nextDigitalStudy,market,climate,render:(g,b,p,pane)=>pane==='studies'?advanced(g,b,p):pane==='identity'?identity(g,b,p)+signals(g,b,p):pane==='outlook'?economy(g,b,p):research(g,b,p),bind};
})(globalThis);
