/* Core IIII. Product policy is applied to new business. Existing loan coupons,
   delinquencies and fixed CD rates stay with the underlying account. */
(function(root) {
  'use strict';
  const {min,max,round}=Math;
  const sum=(a,f=x=>x)=>a.reduce((s,x,i)=>s+f(x,i),0);
  const money=n=>'$'+n.toLocaleString('en-US');
  const segments=['Everyday','Connected','Affluent','Small firms'];
  const markets=[[43,19,25,13],[15,25,23,37],[19,63,6,12],[23,16,9,52],[47,22,23,8],[29,17,32,22]];
  const profile=d=>markets[Number(d.id.slice(1))%6];
  const offers={
    everyday:['Everyday checking',0,1.12,.98,0,0],
    mobile:['Mobile rewards',1,1.22,1.04,15,2400],
    private:['Private checking',2,.97,1.28,8,3200],
    student:['Student accounts',1,1.36,.86,5,1800],
    money:['Money market',2,.95,1.42,40,2300],
    cd:['Six-month CD',0,.94,1.37,50,1400],
    merchant:['Merchant package',3,1,1.25,12,2900]
  };
  const programs={
    retail:{essential:'Essential banking',rewards:'Rewards checking',highYield:'High-yield savings'},
    business:{relationship:'Relationship banking',treasury:'Treasury management',entrepreneur:'Entrepreneur platform'},
    cards:{off:'Stop issuing',partner:'Partner cards',issued:'Bank-issued cards'},
    wealth:{off:'No new clients',advice:'Advice',managed:'Managed funds'}
  };
  const plans={
    deposit:['Deposits',.25,0,'Keep the operating account. The normal deposit fee still applies.'],
    payroll:['Payroll',1,.002,'Help employees open personal accounts. Referrals improve household demand.'],
    treasury:['Treasury',1.5,.003,'Reconcile payments and collect higher fees for cash management.'],
    equipment:['Equipment finance',1.25,.0005,'Bring in equipment borrowers. Requires a lending banker.'],
    line:['Credit line',1,.001,'Arrange revolving credit referrals. Requires a lending banker.']
  };
  const requirements={
    rewards:['network'], highYield:['digital'], treasury:['commercial'], entrepreneur:['commercial','digital'],
    middle:['commercial'],consumer:['risk'],business:['commercial'],property:['commercial','risk']
  };
  const classic=g=>g.opts?.productRules==='classic';
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  function gate(g,b,key,p={}){
    if(!classic(g))return '';
    const needed=(requirements[key]||[]).filter(k=>tier(b,k,p)<1);
    return needed.length?'Requires '+needed.map(k=>root.Strategy.paths[k].name+' tier 1').join(' and ')+'.':'';
  }
  function sites(b,p={}){
    if(root.Works?.sites)return root.Works.sites(b,p);
    const projected=!p.branch?b.branches:b.branches.includes(p.branch)?b.branches.filter(d=>d!==p.branch):[...b.branches,p.branch];
    return projected.map(d=>({id:d,district:d,type:b.facilities?.[d]||p.office||'retail'}));
  }
  function centers(b,p={}){return sites(b,p).filter(x=>x.type==='private')}
  function supported(g,b,p={}){
    return classic(g)?centers(b,p).length>0:sites(b,p).some(x=>root.Works.customerFacing(x))&&(b.branches.length>0||!!p.branch);
  }
  function scheduled(b,c,p={}){
    const plan=p.products?.services?.[c.id]||b.products?.clients?.[c.id]?.plan||'deposit';
    return c.treasury&&plan==='treasury'?'deposit':plan;
  }
  function clients(g,b){
    return g.companies.filter(c=>c.status!=='Closed'&&c.deposit===b.id);
  }
  function nonBasic(key){return plans[key][1]-.25}
  function treasuryLoad(b,p={}){
    return options(b,p).business==='treasury'&&!root.Strategy?.effects(b,p).treasury?1:0;
  }
  function serviceCost(g,b,p={}){
    // Four Core III service units are equivalent to six contract slots.
    return treasuryLoad(b,p)+Math.ceil(sum(clients(g,b),c=>g.world?Links49.work(b,c,p,scheduled(b,c,p)):nonBasic(scheduled(b,c,p)))*1.5);
  }
  function serviceReport(g,b,p={},settling=false){
    if(g.world)return Links49.serve(g,b,p,settling);
    const current=clients(g,b),info={},staff=people(b,p);
    const slots=root.Econ.serviceSlots(b,p);
    const reserved=serviceCost(g,b,p);
    const held=sum(g.companies,c=>c.status==='Closed'?0:
      Number(c.deposit===b.id)+Number(c.payroll===b.id)+Number(c.merchant===b.id)+Number(c.treasury===b.id));
    let available=max(0,min(reserved,slots)-treasuryLoad(b,p))/1.5,employerFees=0,creditBoost=0;
    for(const c of current){
      const prior=b.products?.clients?.[c.id]||{};
      const plan=scheduled(b,c,p),work=nonBasic(plan);
      const requiresCredit=plan==='equipment'||plan==='line';
      const eligible=staff.service>0&&(!requiresCredit||staff.lending>0)&&(!settling||!c.misses.deposit);
      const coverage=eligible?(work?min(1,available/work):1):0;
      available=max(0,available-work*coverage);
      const d=g.districts.find(d=>d.id===c.district);
      const shock=min(0,root.Strategy?.localShock?.(g,d,b,p)||0);
      const loyalty=b.strategy?.loyalty?.[d.id]??60;
      const score=round(clamp((prior.score??75)+8*coverage-5+shock*8+(loyalty-60)*.08,0,100));
      const penetration=round(clamp((prior.penetration||0)+(plan==='payroll'?5*coverage:-2),0,80)*10)/10;
      const revenue=min(c.cash,round(min(c.cash,c.baseJobs*27500)*plans[plan][2]*coverage*(1+.3*shock)));
      const misses=plan!=='deposit'&&(coverage<.75||score<40||loyalty<45)?(prior.misses||0)+1:0;
      if(requiresCredit)creditBoost+=coverage*(plan==='equipment'?.15:.08);
      employerFees+=revenue;
      info[c.id]={plan,score,penetration,revenue,misses,coverage};
    }
    return {info,held,slots,reserved,employerFees,creditBoost:min(.8,creditBoost)};
  }
  function serve(g,banks,ctx){
    // Extra advisory work earns its own fee. Independent deposit, payroll and
    // merchant contracts have already paid their base fees in firms().
    for(const b of banks){
      const s=b.products, report=serviceReport(g,b,{},true);
      s.clients=report.info;s.employerFees=report.employerFees;s.creditBoost=report.creditBoost;
      for(const c of clients(g,b)){
        const entry=s.clients[c.id];
        c.cash-=entry.revenue;
        if(entry.misses>=2){
          ctx?.log?.(c.name+' ended its '+plans[entry.plan][0].toLowerCase()+' service plan. Its separate contracts remain in place.',b.id,'risk');
          entry.plan='deposit';entry.misses=0;
          if(g.world)delete b.private.world.settings.links[c.id];
        }else if(entry.misses){
          ctx?.log?.(c.name+' may cancel its service plan next month. Review staff coverage, district loyalty and satisfaction.',b.id,'risk');
        }
      }
      b.income.fees+=report.employerFees;
    }
  }
  function sensitivity(d,b){
    const liquidCash=liquid(d,b);
    return liquidCash?min(1,(b.products?.sensitive?.[d.id]||0)/liquidCash)*.10:0;
  }
  function track(b,outCash,cycle,d){
    const s=b.products;
    s.principal=(s.principal||0)+(cycle.principal||0);
    if(!d)return;
    for(const [k,n] of Object.entries(cycle.card||{}))s.cardMonth[k]+=n;
    for(const [k,n] of Object.entries(cycle.arrears||{}))s.arrears[k]+=n;
    settleReview(b,d);
    s.runoff=(s.runoff||0)+outCash;
    const held=s.opening?.[d.id]||0,now=d.deposits[b.id]||0,added=max(0,now-held+outCash);
    s.organic=(s.organic||0)+now-held;
    const exposed=s.sensitive?.[d.id]||0;
    const offer=market(s,d);
    const rate=covers(d,offer)?quoteRate(b,offer):b.policy.depositRate;
    const incoming=clamp(.02+.15*max(0,rate-1.5)+(s.retail==='highYield'?.16:0),.02,.8);
    s.sensitive??={};
    s.sensitive[d.id]=clamp(round(exposed*(1-min(1,2*outCash/max(1,held)))+added*incoming),0,liquid(d,b));
  }
  // Each application keeps its customer count and promised balance off the bank's
  // books until approval. A district has only one shared pool of unbanked residents.
  function reviewCapacity(b,p={}){
    const s=options(b,p);
    if(s.onboarding==='hold')return 0;
    const capacity=(root.People?.effects(b,p)?.reviewFiles??(people(b,p).retail*45))+
      (b.staff+(p.hire||0)>0?(root.Strategy?.effects(b,p).review||0):0)+(root.NetworkOffice?.files(b,p)||0);
    return max(0,Math.floor(capacity*(s.onboarding==='priority'?1.5:1)));
  }
  // An exception only changes local household products. Budgets for advertising
  // and sponsorships remain independent instructions.
  function market(s,d){
    const district=d.id||d,local=s.localOffers?.[district];
    return local?{...s,...local,scope:district}:s;
  }
  const offerKey=(s,d)=>covers(d,s)&&s.offer!=='cd'?s.offer:'everyday';
  const audience=(s,d)=>covers(d,s)&&s.audience!=='auto'?segments.indexOf(s.audience):offers[offerKey(s,d)][1];
  function startReview(g,b,s){
    // Opening loans and deposits remain unchanged during an estimate.
    s.applications=(s.applications||[]).map(x=>({...x}));
    s.balances=Object.fromEntries(g.districts.map(d=>[d.id,{...s.balances?.[d.id]}]));
    for(const d of g.districts)syncBalances(d,b);
    const capacity=reviewCapacity(b),campaign=s.transfers?Math.floor(capacity*.25):0;
    s.adReport={applied:0,opened:0,funded:0};
    s.review={capacity,applied:0,immediate:0,approved:0,expired:0,funded:0,converted:0,shifted:0,released:0};
    const limit=capacity-campaign;
    let slots=limit;
    for(const q of s.applications.sort((a,z)=>a.month-z.month||a.district.localeCompare(z.district))){
      q.reserved=Object.hasOwn(s.owned,q.offer)?min(q.count,slots):0;
      slots-=q.reserved;
    }
    const candidates=g.districts.map(d=>covers(d,market(s,d))&&market(s,d).offer!=='cd'?d.households[b.id]||0:0);
    s.upgrades=apportion(campaign,candidates);
  }
  function onboard(g,d,banks,intake,balances,ctx,exits=[]){
    const open=sum(Object.values(d.households));
    const space=max(0,d.population-open+sum(exits)-sum(intake));
    // Reserve vacancies for waiting customers before accepting another wave.
    const waiting=banks.map(b=>sum(b.products.applications,x=>x.district===d.id?x.count:0));
    const allowed=apportion(min(space,sum(waiting)),waiting);
    for(const [i,b] of banks.entries()){
      const s=b.products,r=s.review;
      const files=s.applications.filter(x=>x.district===d.id);
      const held=s.onboarding==='hold';
      const assisted=b.controls?.ads?.district===d.id||b.controls?.campaign?.district===d.id||root.Markets43?.bonus?.(g,d,b)>0;
      const newCount=held?0:intake[i],cash=held?0:balances[i];
      const review=Math.floor(newCount*(s.onboarding==='priority'?.20:.33));
      const deferred=newCount?round(cash*review/newCount):0;
      r.applied+=newCount;r.immediate+=newCount-review;
      intake[i]=newCount-review;balances[i]=cash-deferred;
      if(assisted){s.adReport.applied+=newCount;s.adReport.opened+=intake[i];s.adReport.funded+=balances[i]}
      const offer=market(s,d),key=offerKey(offer,d),segment=audience(offer,d),deposits={};
      const record=(offer,profile,n)=>{
        const id=offer+'/'+profile;deposits[id]=(deposits[id]||0)+n;
      };
      record(key,segment,balances[i]);
      for(const q of files){
        // A rapidly filling market can exhaust eligible applicants. Never create
        // extra households to meet an outstanding offer.
        const viable=min(q.count,allowed[i]);
        allowed[i]-=viable;
        const n=min(viable,q.reserved),funded=round(q.amount*n/q.count);
        if(n){intake[i]+=n;balances[i]+=funded;r.approved+=n;record(q.offer,q.segment,funded)}
        if(q.assisted){s.adReport.opened+=n;s.adReport.funded+=funded}
        const left=g.month-q.month>=3||!Object.hasOwn(s.owned,q.offer)?0:viable-n;
        r.expired+=q.count-n-left;
        q.amount=min(q.amount-funded,round(q.amount*left/q.count));q.count=left;
        delete q.reserved;
      }
      s.applications=s.applications.filter(q=>q.count>0);
      if(review)s.applications.push({month:g.month,district:d.id,count:review,amount:deferred,offer:key,segment,assisted});
      r.funded+=balances[i];
      s.arrivals={deposits,total:balances[i],index:g.districts.indexOf(d)};
    }
  }
  // Flexible funds are apportioned by product and segment. The CD register is
  // separate. Migration, exits, acquired books and investment sweeps all use
  // the same exact-dollar reconciliation.
  function syncBalances(d,b,desired=liquid(d,b)){
    const s=b.products;
    if(!s)return;
    s.balances??={};
    const entries=Object.entries(s.balances[d.id]||{}).filter(([,n])=>n>0);
    const total=sum(entries,([,n])=>n);
    const row=s.balances[d.id]={};
    if(total){
      const dollars=apportion(min(total,desired),entries.map(([,n])=>n));
      entries.forEach(([id],i)=>{if(dollars[i])row[id]=dollars[i]});
    }
    if(desired>total){
      const parts=apportion(desired-total,profile(d));
      parts.forEach((n,i)=>{if(n)row['everyday/'+i]=(row['everyday/'+i]||0)+n});
    }
    return row;
  }
  function settleReview(b,d){
    const s=b.products,a=s.arrivals;
    if(!a)return;
    const r=s.review,row=syncBalances(d,b,max(0,liquid(d,b)-a.total));
    const offer=market(s,d),k=offerKey(offer,d),target=audience(offer,d),districtCount=d.households[b.id]||0;
    const eligible=Object.entries(row).filter(([id])=>!id.startsWith(k+'/'));
    const selected=sum(eligible,([,n])=>n);
    if(s.upgrades[a.index]&&offer.offer!=='cd'&&selected&&districtCount){
      const potential=round(Math.min(districtCount,districtCount*selected/max(1,liquid(d,b))));
      const n=round(Math.min(potential,s.upgrades[a.index])*reach(d,offer));
      if(n&&potential){
        const move=round(selected*n/potential);
        const amounts=apportion(move,eligible.map(([,n])=>n));
        eligible.forEach(([id],i)=>{row[id]-=amounts[i]});
        row[k+'/'+target]=(row[k+'/'+target]||0)+move;
        r.converted+=n;r.shifted+=move;
        if(b.strategy?.loyalty)b.strategy.loyalty[d.id]=min(100,(b.strategy.loyalty[d.id]??60)+min(1.5,n*.2));
      }
    }
    for(const [id,n] of Object.entries(a.deposits))if(n)row[id]=(row[id]||0)+n;
    syncBalances(d,b);
    delete s.arrivals;
  }
  function finalizeReview(g,b,ctx){
    const s=b.products,r=s.review;
    for(const d of g.districts){
      const row=syncBalances(d,b);
      if(s.retiring)for(const id of Object.keys(row))if(s.retiring[id.split('/')[0]]){
        row['everyday/0']=(row['everyday/0']||0)+row[id];delete row[id];
      }
    }
    delete s.upgrades;delete s.retiring;
    r.waiting=sum(s.applications,q=>q.count);
    if(r.expired)ctx?.log?.(r.expired+' application(s) expired. Check the Retail team and product availability.',b.id,'risk');
    if(r.converted)ctx?.log?.(r.converted+' existing savers switched products. '+money(r.shifted)+' moved within the bank.',b.id);
  }
  function newRate(b,k,rate,p={},markup=loans[k][1]){
    const style=p.strategy?.style||b?.style;
    const fit=style==='Commercial'&&k==='middle'||style==='Community'&&k==='mortgage'||
      style==='Premium'&&(k==='property'||k==='mortgage');
    const yieldBoost=b?root.Strategy?.effects(b,p).loanYield||1:1;
    return max(.1,round((rate+markup)*(fit?1.13:1)*yieldBoost*10000)/10000);
  }
  const launches={
    method:{license:65000,build:145000,retire:25000},
    cards:{off:0,partner:18000,issued:95000},
    wealth:{off:0,advice:22000,managed:65000}
  };
  // Markup in percentage points, monthly amortization, monthly loss, relative demand.
  const loans={
    mortgage:['Mortgages',-1.15,.008,.00019,.95],
    middle:['Middle-market',.55,.019,.00048,1.04],
    consumer:['Consumer',1.35,.031,.00066,1.20],
    business:['Small business',1,.025,.00062,.92],
    property:['Commercial property',.65,.012,.00052,.85],
    cards:['Credit cards',6,.057,.00175,1]
  };
  // The markup only applies to newly financed purchases. One account chooses one offer.
  const cardOffers={
    cashback:{name:'Cashback',spend:710,revolve:.32,markup:6,fee:.015,reward:.0075,support:1.5},
    lowRate:{name:'Low Rate',spend:580,revolve:.49,markup:2.5,fee:.015,reward:0,support:1.5},
    premium:{name:'Premium',spend:940,revolve:.21,markup:7,fee:.018,reward:0,support:4.5,annualFee:48}
  };
  const maxCardCap=50000000;
  const types=Object.keys(loans);
  const standard=[74,0,26,0,0];
  const defaults=()=>({
    retail:'essential',business:'relationship',cards:'issued',wealth:'off',
    mix:standard.slice(),collections:false,offer:'everyday',scope:'all',audience:'auto',premium:0,renew:true,
    clients:{},sensitive:{},byDistrict:{},byOffice:{},principal:0,runoff:0,organic:0,
    owned:{everyday:'included'},project:null,cds:[],accounts:0,assets:0,
    cardIntake:'steady',collectionShare:0,recovery:'balanced',onboarding:'normal',transfers:false,
    prices:{},localOffers:{},balances:{},applications:[]
  });
  const households=(g,b)=>sum(g.districts,d=>d.households[b.id]||0);
  function init(g,b,inherited=1){
    if(!b.products){
      b.products=defaults();
      if(classic(g)){
        b.products.mix=[100,0,0,0,0];
        b.products.cardReserve=reserveShare(g,b);
      }
      b.products.accounts=round(households(g,b)*.27*inherited);
    }
    if(g.opts?.boomtowns===true){
      const s=b.products;
      s.cardOffers??=['cashback'];
      s.cardCap??=clamp(Math.ceil(s.accounts*2500/250000)*250000,500000,maxCardCap);
      s.cardReserve=0;
    }
    return b.products;
  }
  const tier=(b,key,p={})=>root.Strategy?.tier(b,key,p)||0;
  const policy=(b,p={})=>({...b.policy,...p.policy});
  const capital=b=>100*b.equity/max(1,b.loans+b.securities*.2);
  const options=(b,p={})=>({cardIntake:'steady',recovery:'balanced',collectionShare:0,onboarding:'normal',transfers:false,prices:{},localOffers:{},...b.products,...p.products});
  const settings={
    cardIntake:{pause:'Pause applications',steady:'Steady intake',grow:'Promote cards'},
    recovery:{workout:'Payment plans',balanced:'Balanced recovery',fast:'Collect sooner'},
    onboarding:{normal:'Normal review',priority:'Prioritize applications',hold:'Pause new accounts'}
  };
  function collectionSlots(b,p={}){
    const s=options(b,p);
    return s.collections?Math.ceil((policy(b,p).lending||0)*2*s.collectionShare/100):0;
  }
  function validate(g,b,p={}) {
    const v=p.products;
    if(v===undefined)return '';
    const s=b.products||defaults();
    if(!v||typeof v!=='object'||Array.isArray(v))return 'Choose a valid product plan.';
    for(const [key,value] of Object.entries(v)){
      if(Object.hasOwn(programs,key)){
        if(typeof value!=='string'||!Object.hasOwn(programs[key],value))return 'Choose a listed banking program.';
        const blocked=gate(g,b,value,p);if(blocked&&value!==s[key])return blocked;
      }else if(Object.hasOwn(settings,key)){
        if(typeof value!=='string'||!Object.hasOwn(settings[key],value))return 'Choose a listed servicing policy.';
      }else if(key==='cardOffers'&&g.opts?.boomtowns===true){
        if(!Array.isArray(value)||!value.length||value.length>3||new Set(value).size!==value.length||
          ![...value].every(k=>typeof k==='string'&&Object.hasOwn(cardOffers,k)))return 'Choose one or more different cards.';
      }else if(key==='cardCap'&&g.opts?.boomtowns===true){
        if(!Number.isInteger(value)||value<0||value>maxCardCap)return 'Set a card balance limit from $0 to $50 million in whole dollars.';
      }else if(key==='collectionShare'){
        if(![0,25,50,75,100].includes(value))return 'Choose the share of lending time in steps of 25%.';
      }else if(key==='transfers'){
        if(typeof value!=='boolean')return 'Check the upgrade campaign setting.';
      }else if(key==='localOffers'){
        if(!value||typeof value!=='object'||Array.isArray(value))return 'Check district offers.';
        for(const [id,x] of Object.entries(value)){
          if(!g.districts.some(d=>d.id===id)||!x||typeof x!=='object'||Array.isArray(x)||
            Object.keys(x).length!==3||typeof x.offer!=='string'||!Object.hasOwn(s.owned,x.offer)||
            (x.audience!=='auto'&&!segments.includes(x.audience))||![0,25,50,75].includes(x.premium))
            return 'Choose an existing district, an available account, audience and rate bonus.';
        }
      }else if(key==='prices'){
        if(!value||typeof value!=='object'||Array.isArray(value))return 'Check account rates.';
        for(const [key,n] of Object.entries(value))if(!Object.hasOwn(s.owned,key)||!Number.isInteger(n)||n%5||n< -50||n>50)return 'Set price adjustments in steps of 0.05%, up to 0.50% each way.';
      }else if(key==='services'){
        if(!value||typeof value!=='object'||Array.isArray(value))return 'Choose a valid service plan.';
        for(const [id,code] of Object.entries(value)){
          if(typeof code!=='string'||!Object.hasOwn(plans,code))return 'Choose a listed company service.';
          if(code==='treasury'&&clients(g,b).find(c=>c.id===id)?.treasury)return 'Treasury is already covered under an independent agreement.';
          if(!clients(g,b).some(c=>c.id===id))return 'Win the operating deposit before selecting a service plan.';
        }
      }else if(key==='mix'){
        if(!Array.isArray(value)||value.length!==5||!value.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||sum(value)!==100)
          return 'Loan shares must add up to 100%.';
        for(const [i,n] of value.entries())if(n&&gate(g,b,types[i],p))return loans[types[i]][0]+' · '+gate(g,b,types[i],p);
      }else if(key==='collections'||key==='renew'){
        if(typeof value!=='boolean')return 'Check collections and CD renewal settings.';
      }else if(key==='offer'){
        if(typeof value!=='string'||!Object.hasOwn(s.owned,value))return 'Choose a deposit offer you already have.';
      }else if(key==='scope'){
        if(value!=='all'&&!g.districts.some(d=>d.id===value))return 'Choose an existing deposit market.';
      }else if(key==='audience'){
        if(value!=='auto'&&!segments.includes(value))return 'Choose a listed customer audience.';
      }else if(key==='premium'){
        if(![0,25,50,75].includes(value))return 'Choose a valid deposit premium.';
      }else if(key==='order'){
        if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
           typeof value.offer!=='string'||!Object.hasOwn(offers,value.offer)||
           typeof value.method!=='string'||!Object.hasOwn(launches.method,value.method))return 'Choose a valid deposit project.';
        const {offer,method}=value;
        if(method==='retire'){
          if(Object.values(v.localOffers??s.localOffers??{}).some(x=>x?.offer===offer))return 'Clear the local offer before retiring this account.';
          if(s.project?.offer===offer||offer==='everyday'||!s.owned[offer]||offer===(v.offer||s.offer))return 'Only inactive add-on products can be retired.';
        }else{
          if(s.project||(s.owned[offer]&&!(s.owned[offer]==='license'&&method==='build')))return 'Finish the current project or choose a new deposit product.';
          if(method==='build'&&!tier(b,'digital',p))return 'Research Digital level 1 to build products in-house or choose a license.';
        }
      }else return 'Unknown product instruction.';
    }
    if(v.cards==='issued'&&s.cards!=='issued'&&capital(b)<10)return 'Restore a 10% capital ratio to issue cards directly.';
    if(v.wealth==='managed'&&s.wealth!=='managed'&&!supported(g,b,p))
      return classic(g)?'Open a wealth center before launching managed funds.':'Open a branch before launching managed funds.';
    return '';
  }
  function cost(b,p={}){
    const v=p.products||{},s=b.products||defaults();
    return (launches.method[v.order?.method]||0)+sum(['cards','wealth'],k=>v[k]&&v[k]!==s[k]?launches[k][v[k]]||0:0);
  }
  function promotion(b,p={}){
    const s=options(b,p);
    if(people(b,p).operations>0){
      if(s.order?.method==='license')s.offer=s.order.offer;
      else if(s.project?.left===1)s.offer=s.project.offer;
    }
    return s;
  }
  function summary(g,b,p={}){
    const s=b.products||defaults(),v=p.products||{},out=[];
    for(const k of Object.keys(programs))if(v[k]&&v[k]!==s[k])out.push(programs[k][v[k]]);
    for(const [id,key] of Object.entries(v.services||{})){
      const c=g.companies.find(c=>c.id===id);
      if(c)out.push(c.name+' · '+plans[key][0]+' service plan');
    }
    for(const [k,labels] of Object.entries(settings))if(v[k]&&v[k]!==s[k])out.push(labels[v[k]]);
    if(v.cardOffers&&String(v.cardOffers)!==String(s.cardOffers))out.push('Card lineup · '+v.cardOffers.map(k=>cardOffers[k].name).join(', '));
    if(v.cardCap!==undefined&&v.cardCap!==s.cardCap)out.push('Card balance limit · '+money(v.cardCap));
    if(v.collectionShare!==undefined)out.push(v.collectionShare+'% lending time for collections');
    if(v.transfers!==undefined)out.push(v.transfers?'Offer existing savers an upgrade':'Stop account upgrades');
    if(v.localOffers){
      const rows=Object.entries(v.localOffers);
      out.push(rows.length?'Local deposit offers · '+rows.length+' districts':'Use the main offer in every eligible district');
      for(const [id,local] of rows)if(JSON.stringify(local)!==JSON.stringify(s.localOffers?.[id])){
        const d=g.districts.find(d=>d.id===id);
        out.push((g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name+' · '+offers[local.offer][0]+' · '+(local.audience==='auto'?'Best fit':local.audience)+' · +'+(local.premium/100).toFixed(2)+'%');
      }
    }
    if(v.prices)out.push('Adjust account rates · '+Object.entries(v.prices).map(([k,n])=>offers[k][0]+' '+(n>0?'+':'')+(n/100).toFixed(2)+'%').join(', '));
    if(v.mix&&String(v.mix)!==String(s.mix))out.push('New lending · '+v.mix.map((n,i)=>n?n+'% '+loans[types[i]][0]:'').filter(Boolean).join(', '));
    if(v.collections!==undefined&&v.collections!==s.collections)out.push(v.collections?'Start collections':'Stop collections');
    if(v.renew!==undefined&&v.renew!==s.renew)out.push(v.renew?'Renew maturing CDs':'Release maturing CDs');
    if(v.order)out.push(v.order.method[0].toUpperCase()+v.order.method.slice(1)+' '+offers[v.order.offer][0]);
    const proposed=promotion(b,p);
    if(['offer','scope','audience','premium'].some(k=>v[k]!==undefined&&s[k]!==v[k]))
      out.push(offers[proposed.offer][0]+' · '+(g.districts.find(d=>d.id===proposed.scope)?.name||'All districts')+' · '+(proposed.audience==='auto'?'Best fit':proposed.audience)+' · +'+(proposed.premium/100).toFixed(2)+'% bonus');
    return out;
  }

  const reserveShare=(g,b)=>g.opts?.boomtowns===true?0:classic(g)?min(8,households(g,b)/600):8;
  function shares(s) {
    const cards=s.cards==='issued'?(s.cardReserve??8):0;
    if(cards===8&&String(s.mix)===String(standard))return [68,0,24,0,0,8];
    return [...s.mix.map(n=>n*(100-cards)/100),cards];
  }
  function split(total,rate,b) {
    const weights=shares(b?.products||defaults());
    let cumulative=0,last=0;
    const entries=types.map((key,i)=>{
      cumulative+=weights[i];
      const end=round(total*cumulative/100),principal=end-last;
      last=end;
      return [key,{principal,rate:newRate(b,key,rate),late:0}];
    });
    return Object.fromEntries(entries);
  }
  // Lending budget is shared. Only approved, financed purchases enter the
  // card ledger. Unused room returns to the ordinary product allocation.
  const terms={mortgage:120,middle:54,consumer:36,business:42,property:84};
  function originate(g,d,b,total,cardAmount=0){
    const s=b.products,amounts=split(total,b.policy.loanRate,b);
    const r=s.cardMonth;
    const available=max(0,r.eligible-r.financed);
    const financed=g.opts?.boomtowns===true?min(total,cardAmount,available):min(available,amounts.cards.principal);
    r.financed+=financed;
    if(g.opts?.boomtowns===true&&financed)amounts.cards.rate=r.apr;
    if(financed!==amounts.cards.principal){
      amounts.cards.principal=financed;
      const portions=apportion(total-financed,s.mix);
      portions.forEach((d,i)=>amounts[types[i]].principal=d);
    }
    for(const k of Object.keys(terms)){
      const v=amounts[k];
      if(v.principal)v.cohorts=[[v.principal,v.rate,terms[k],b.policy.growth]];
    }
    return amounts;
  }
  function cohorts(entry,k){
    if(!entry.principal||k==='cards')return [];
    return entry.cohorts||[[entry.principal,entry.rate,terms[k],50]];
  }
  function add(group,other){
    for(const k of types){
      const v=other[k];
      if(!v?.principal)continue;
      const u=group[k]??={principal:0,rate:v.rate,late:0};
      const balance=u.principal+v.principal;
      if(k!=='cards')u.cohorts=[...cohorts(u,k),...cohorts(v,k)];
      if(balance)u.rate=round(1e4*(u.rate*u.principal+v.rate*v.principal)/balance)/1e4;
      u.principal=balance;u.late+=v.late;
      for(const key of ['past60','past90'])if(v[key])u[key]=(u[key]||0)+v[key];
    }
    return group;
  }
  function totals(g,b) {
    const out=b.household=Object.fromEntries(types.map(k=>[k,0]));
    for(const d of g.districts){
      const group=b.private.book[d.id]??=split(d.loans[b.id]||0,b.policy.loanRate);
      for(const key of types)out[key]+=group[key]?.principal||0;
    }
    if(g.opts?.nation)out.cards+=Nation.remoteDebt(b);
    if(g.opts?.scale){
      const x=Scale48.book(b);
      out.cards+=x?.cards.held||0;out.business+=(x?.firms.loans||0)+(x?.advances||0)+(b.private.world?.loans||0);
      if(g.world){
        const s=b.private.world.services.loans;
        for(const key of ['equity','boats','aircraft']){const n=s[key]||0;out.business-=n;out[key==='equity'?'mortgage':'consumer']+=n}
      }
      if(g.world)for(const o of Object.values(b.private.nation.offices))for(const k of ['mortgage','consumer']){const n=o.loans?.[k]?.principal||0;out.business-=n;out[k]+=n}
    }
    return out;
  }
  const arrearsEmpty=()=>({early:0,late:0,nonperforming:0,cured:0,losses:0,missed:0});
  // Applied to exposure, before past-due charges and card disputes.
  const trainingFactor=level=>max(.68,1-.035*level);
  function run(d,b,slump,lossMultiplier=1,stress=1) {
    const source=b.private.book[d.id]||split(d.loans[b.id]||0,b.policy.loanRate);
    const next={},x={next,interest:0,loss:0,principal:0,remaining:0,late:0,arrears:arrearsEmpty()};
    const s=b.products||{},active=s.collections&&b.policy.lending>0,share=active?(s.collectionShare||0)/100:0;
    const studyCure=b.strategy?.studies?.creditMonitoring?(root.Strategy?.effects(b).cure||0):0;
    const workout=active&&s.recovery==='workout',fast=active&&s.recovery==='fast';
    const collections=active?.83-.2*share-(fast?.04:0):1;
    const property=(b.household?.property||0)/max(1,b.loans||0);
    const concentration=1+max(0,property-.2)*(typeof slump==='number'?.4+1.2*slump:slump?1.6:.4);
    const risk=(1+(typeof slump==='number'?1.8*slump:slump?1.8:0)+d.stress*.065)*trainingFactor(b.training)*lossMultiplier*concentration;
    for(const k of types){
      const entry=source[k]||{principal:0,rate:0,late:0};
      const {principal,rate,late,past60=0,past90=0}=entry;
      const [,,amort,lossRate]=loans[k],card=k==='cards';
      const parts=cohorts(entry,k);
      const performing=max(0,principal-late);
      const exposure=card?principal:sum(parts,([balance,,months,pace])=>balance*(1+(pace-50)/500)*(months>=terms[k]-2?1.08:1));
      const factor=b.private?.world&&k==='mortgage'?Services49.protection(b,{},'home'):1;
      const baseLoss=round((exposure*lossRate*risk*factor+past90*.22)*collections);
      let loss=min(principal,round(baseLoss*stress));
      const interest=round(performing*rate/1200);
      let payment=0;
      if(card){
        const minimum=min(principal,Math.ceil(principal*.05));
        const disputed=round(principal*(.0005+(typeof slump==='number'?.0003*slump:slump?.0003:0)));
        const refund=min(principal-loss,round(disputed*.75));
        const denied=min(principal-loss-refund,disputed-refund);
        loss=min(principal-refund,round((baseLoss+denied)*stress));
        // Full payers, revolvers and minimum payers all service the opening statement.
        const paid=min(principal-loss-refund,round(performing*(typeof slump==='number'?.09-.03*slump:slump?.06:.09)+minimum*.18));
        payment=paid+refund;
        x.card={opening:principal,minimum,paid,interest,disputed:denied+refund,refund,denied,loss};
      }else{
        // Keep each month's coupon and maturity through price changes and sales.
        const due=parts.map(([balance,,months])=>max(1,round(balance/max(1,months))));
        payment=min(principal-loss,round(sum(due)*performing/max(1,principal)));
      }
      const early=max(0,late-past60-past90);
      const cure=clamp(.29+studyCure+(active?.08:0)+share*.15+(workout?.12:0)-(typeof slump==='number'?.08*slump:slump?.08:0),.1,.8);
      const cured=min(max(0,late-loss),round((early+.65*past60+.28*past90)*cure));
      const recovery=fast?min(max(0,late-loss-cured),round(late*.12)):0;
      payment=min(principal-loss,payment+recovery);
      if(card)x.card.paid+=recovery;
      const remaining=principal-loss-payment;
      const delinquent=min(remaining,max(0,late-min(late,round(past90*.22*collections))-cured-recovery));
      const over90=min(delinquent,round((past90+past60)*(1-cure*.4)));
      const missed=min(remaining-delinquent,round(performing*lossRate*2*risk));
      const item=next[k]={principal:remaining,rate,late:delinquent+missed,past60:delinquent-over90,past90:over90};
      if(parts.length&&remaining){
        const scheduled=parts.map(([amount,,months])=>max(0,amount-max(1,round(amount/max(1,months)))));
        const amounts=apportion(remaining,sum(scheduled)?scheduled:parts.map(c=>c[0]));
        item.cohorts=parts.map(([,coupon,months,pace],i)=>[amounts[i],coupon,max(1,months-1),pace]).filter(c=>c[0]>0);
        item.rate=round(1e4*sum(item.cohorts,c=>c[0]*c[1])/remaining)/1e4;
      }
      x.arrears.early+=missed;x.arrears.missed+=missed;x.arrears.cured+=cured;
      x.arrears.late+=item.past60;x.arrears.nonperforming+=over90;x.arrears.losses+=loss;
      x.interest+=interest;
      x.loss+=loss;x.principal+=payment;x.remaining+=remaining;x.late+=item.late;
    }
    return x;
  }
  function cardTerms(g,b,s,p={}){
    const keys=Object.keys(cardOffers).filter(k=>s.cardOffers.includes(k));
    const local=max(0,Math.floor(b.private.localRewards||0));
    const affluent=sum(g.districts,d=>(d.households[b.id]||0)*profile(d)[2])/max(1,households(g,b));
    const fit={cashback:1+.05*min(6,local),lowRate:1.08,premium:.30+.028*affluent};
    const lift=keys.map(k=>g.opts?.divisions?Affiliates46.lift(g,b,k)*(g.opts.nation?Nation.localShare(b,s):1):0);
    const weights=keys.map((k,i)=>fit[k]*(1+lift[i]));
    const appeal=sum(weights)/keys.length*(1+.08*(keys.length-1));
    const accounts=apportion(s.cards==='off'?0:s.accounts,weights);
    const rate=policy(b,p).loanRate,partner=s.cards==='partner';
    const lineup={};
    keys.forEach((k,i)=>{
      const offer=cardOffers[k];
      const purchases=round(accounts[i]*offer.spend*(s.retail==='rewards'?1.08:1)*(1+lift[i]));
      const reversed=round(purchases*.008),credit=round((purchases-reversed)*offer.revolve);
      lineup[k]={accounts:accounts[i],purchases,reversed,credit,
        apr:newRate(b,'cards',rate,p,offer.markup),
        fee:partner?(k==='premium'?.007:.006):g.opts?.nation&&g.national?.government?min(offer.fee,Government47.ceiling(g)):offer.fee,
        accountFees:round(accounts[i]*(offer.annualFee||0)/12),
        reward:partner?(k==='cashback'?.0025:0):offer.reward,
        support:round(accounts[i]*(partner?(k==='premium'?1:0):offer.support))};
    });
    const rows=Object.values(lineup),credit=sum(rows,x=>x.credit);
    const apr=credit?round(1e4*sum(rows,x=>x.credit*x.apr)/credit)/1e4:0;
    return {lineup,apr,local,appeal,...(g.opts?.nation?{awayShare:1-Nation.localShare(b,s)}:{}),eligible:s.cards==='issued'?credit:0};
  }
  function openingCards(g,b,inherited){
    // Seed an established bank with six months of revolving purchases. Carve
    // them out of inherited assets once. Never rebuild a saved loan book.
    const s=init(g,b,inherited),terms=cardTerms(g,b,s);
    const amounts=apportion(min(s.cardCap,6*terms.eligible),g.districts.map(d=>d.households[b.id]||0));
    g.districts.forEach((d,i)=>{
      const total=d.loans[b.id]||0,principal=min(total,amounts[i]);
      const book=split(total-principal,b.policy.loanRate,b);
      book.cards={principal,rate:terms.apr,late:0};
      b.private.book[d.id]??=book;
    });
  }
  function loanDemand(g,d,b,balance){
    const pol=b.policy;
    if(!pol.autoRetail||!pol.lending||b.compliance>=80)return 0;
    // In 4.8 borrowers look elsewhere once the rate passes the market by 5 points.
    const dear=root.Scale48?.on(g)?max(0,pol.loanRate-g.baseRate-5):0;
    const appetite=clamp((12-pol.loanRate)/4,.06,1.6)*max(.04,1-dear*.24);
    const target=g.world?Links49.demand(g,d,b):round(d.deposits[b.id]*(.48+pol.growth*.006));
    // Card debt owed by local customers still counts toward what they borrow.
    const cards=united(b)?Scale48.homeDebt(g,b,d):0;
    return round(max(0,target-balance-cards)*.25*appetite*demand(b)*root.Strategy.loanDemand(g,d,b)*(1+(b.response?.demand||0)/100));
  }
  const united=b=>!!b.private?.scale?.one;
  function cardDemand(b){
    if(united(b))return 0;
    const s=b.products,r=s.cardMonth,pol=b.policy;
    if(!pol.autoRetail||!pol.lending||b.compliance>=80)return 0;
    const outstanding=r.opening-r.paid-r.refund-r.loss;
    return min(r.eligible,max(0,s.cardCap-outstanding));
  }
  function settleLineup(s,r){
    const rows=Object.values(r.lineup);
    const credit=apportion(r.financed,rows.map(x=>x.credit));
    r.cap=s.cardCap;
    r.support=s.cards==='off'?0:(s.cards==='partner'?1300:3700)+
      (s.cardIntake==='grow'?1800:0)+(rows.length-1)*900;
    r.rewards=r.fees=r.accountFees=r.cleared=r.reversed=r.purchases=r.declined=r.partnerFunded=0;
    rows.forEach((x,i)=>{
      // Unfunded requests never clear and generate neither fees nor rewards.
      x.financed=credit[i];
      x.declined=s.cards==='issued'?x.credit-x.financed:0;
      x.purchases-=x.declined;
      x.cleared=x.purchases-x.reversed;
      x.fees=round(x.cleared*x.fee)+x.accountFees;
      x.rewards=round(x.cleared*x.reward);
      if(s.cards==='partner')r.partnerFunded+=x.credit;
      for(const k of ['purchases','reversed','declined','cleared','fees','accountFees','rewards','support'])r[k]+=x[k];
    });
    r.costs=r.support+r.rewards;
    r.paidInFull=r.cleared-r.financed-r.partnerFunded;
    delete r.weights;
  }
  function cardUse(accounts,s){
    const purchases=s.cards==='off'?0:round(accounts*580*(s.retail==='rewards'?1.08:1));
    const reversed=round(purchases*.008);
    const cleared=purchases-reversed;
    return {purchases,reversed,cleared,eligible:s.cards==='issued'?round(cleared*.34):0,
      fees:round(cleared*({off:0,partner:.006,issued:.015})[s.cards]),
      costs:(s.cards==='off'?0:s.cards==='partner'?1300:3700+round(accounts*1.5))+
        (s.cards!=='off'&&s.cardIntake==='grow'?1800:0)};
  }
  function closeCards(g,b,s,ctx,flow){
    const r=s.cardMonth;
    if(!r)return;
    if(united(b)){
      s.statement=Scale48.cardStatement(g,b);delete s.cardMonth;
      if(g.opts.divisions)Affiliates46.estimate(g,b,s.statement);
      return;
    }
    // Only accounts open at the start of settlement may carry new credit.
    if(g.opts?.boomtowns===true)settleLineup(s,r);
    else{
      const use=cardUse(s.accounts,s);
      Object.assign(r,use);
      r.cleared=max(r.cleared,r.financed);
      r.purchases=r.cleared+r.reversed;
      r.fees=round(r.cleared*({off:0,partner:.006,issued:.015})[s.cards]);
      r.paidInFull=s.cards==='issued'?r.cleared-r.financed:0;
    }
    r.closing=r.opening+r.financed-r.paid-r.refund-r.loss;
    if(g.opts?.nation)Nation.cardReport(g,b,s,r,flow);
    r.net=r.fees+r.interest-r.loss-r.costs;
    r.month=g.month;r.program=s.cards;
    if(g.opts?.divisions)Affiliates46.estimate(g,b,r);
    s.cardLifetime=(s.cardLifetime||0)+r.net;
    s.statement=r;delete s.cardMonth;
    if(r.opening&&r.paid<r.minimum)ctx?.log?.('Card payments fell below minimums. Review overdue accounts in Loan mix.',b.id,'risk');
  }
  const covers=(d,s)=>s.scope==='all'||s.scope===d.id;
  const locked=(s,d)=>sum(s.cds,t=>t.district===d.id?t.amount:0);
  function liquid(d,b) {
    return max(0,(d.deposits[b.id]||0)-(b.products?locked(b.products,d):0));
  }
  const extraRate=s=>(s.retail==='highYield'?.35:0)+(offers[s.offer][4]+s.premium+(s.prices?.[s.offer]||0))/100;
  const quoteRate=(b,s)=>max(0,b.policy.depositRate+extraRate(s));
  function reach(d,s){
    const ideal=offers[s.offer][1],custom=segments.indexOf(s.audience);
    const target=custom<0?ideal:custom;
    return min(1,(.38+profile(d)[target]/100)*(ideal===target?1:.8));
  }
  function affinity(d,b) {
    if(!b.products)return 0;
    const s=market(b.products,d);
    const [,connected,affluent]=profile(d);
    const retail=s.retail==='rewards'?connected*.003+b.digital*.0006:
      s.retail==='highYield'?.03+affluent*.0015:.03;
    const referrals=min(.15,sum(Object.values(s.clients||{}),x=>(x.penetration||0)/2000));
    if(!covers(d,s))return retail+referrals;
    const [,,appeal]=offers[s.offer];
    const focus=s.scope==='all'||s.localOffers?.[d.id]?1:1.6;
    return retail+referrals+focus*(((appeal-1)*.5+.10)*reach(d,s)+(s.premium+(s.prices?.[s.offer]||0))*.0015);
  }
  function weight(d,b) {
    if(!b.products)return 1;
    const s=market(b.products,d);
    return (root.Strategy?.effects(b).deposit||1)*(s.retail==='highYield'?1.28:s.retail==='rewards'?1.03:1)*
      (covers(d,s)?1+(offers[s.offer][3]-1)*reach(d,s)+(s.premium+(s.prices?.[s.offer]||0))*.001:1);
  }
  function contract(c,b,k,retain) {
    if(!b.products)return 0;
    const s=market(b.products,c.district);
    const merchant=k==='merchant'&&s.offer==='merchant'&&(s.scope==='all'||s.scope===c.district);
    const trust=retain&&k==='deposit'?((s.clients?.[c.id]?.score??75)-75)*.08:0;
    return trust+(merchant?7:0)+(s.business==='treasury'?(k==='merchant'?9:k==='payroll'?6:0):
      s.business==='entrepreneur'?(retain?-3:c.employees<35?11:6):retain?3:0);
  }

  function people(b,p={}) {
    const counted=root.People?.counts(b,p);
    if(counted)return {...counted,advisers:counted.retail};
    const pol=policy(b,p);
    return {operations:b.staff+(p.hire||0)-pol.service-pol.lending,advisers:pol.service};
  }
  function prepare(g,b,p={},ctx){
    const s=init(g,b);
    for(const msg of summary(g,b,p))ctx?.log?.(msg+'.',b.id);
    const {order,services,...changes}=p.products||{};
    s.cardReserve=reserveShare(g,b);
    s.principal=0;s.runoff=0;s.organic=0;s.employerFees=0;s.creditBoost=0;
    s.opening=Object.fromEntries(g.districts.map(d=>[d.id,d.deposits[b.id]||0]));
    s.clients={...s.clients};
    for(const [id,plan] of Object.entries(services||{}))s.clients[id]={...s.clients[id],plan};
    s.sensitive={...s.sensitive};
    Object.assign(s,changes);
    if(changes.cardOffers)s.cardOffers=Object.keys(cardOffers).filter(k=>changes.cardOffers.includes(k));
    if(s.wealth==='managed'&&!supported(g,b)){
      s.wealth='advice';ctx?.log?.('Managed funds switched to advice after the last qualifying office closed.',b.id);
    }
    if(order){
      if(order.method==='retire'){
        if(order.offer==='cd'&&s.owned.cd==='license'){
          s.cds=s.cds.map(t=>({...t,royalty:true}));
        }
        delete s.owned[order.offer];
        s.prices={...s.prices};delete s.prices[order.offer];
        s.retiring={...s.retiring,[order.offer]:true};
      }
      else s.project={...order,left:order.method==='license'?1:3};
    }
    if(s.project&&people(b).operations>0){
      if(--s.project.left===0){
        const {offer,method}=s.project;
        s.owned[offer]=method;s.offer=offer;s.project=null;
        ctx?.log?.(offers[offer][0]+' is now available and promoted.',b.id);
      }
    }else if(s.project)ctx?.log?.('Deposit project paused. Assign an operations banker to continue.',b.id,'risk');
    const matured=s.cds.filter(t=>t.due<=g.month);
    let released=0;
    if(matured.length){
      s.cds=s.cds.filter(t=>t.due>g.month);
      let renewed=0;
      for(const t of matured){
        const offer=market(s,t.district);
        if(!s.renew||offer.offer!=='cd'||!covers({id:t.district},offer))continue;
        s.cds.push({district:t.district,amount:t.amount,due:g.month+6,rate:quoteRate(b,offer)});
        renewed+=t.amount;
      }
      released=sum(matured,t=>t.amount)-renewed;
      ctx?.log?.('Six-month CDs matured. '+money(renewed)+' renewed and '+money(released)+' returned to liquid deposits.',b.id);
    }
    startReview(g,b,s);
    s.arrears=arrearsEmpty();
    // 4.8 banks keep every card in one book, outside the district loans.
    s.cardMonth={opening:0,financed:0,minimum:0,paid:0,interest:0,disputed:0,refund:0,denied:0,loss:0,
      ...(united(b)?{eligible:0,appeal:1,weights:[]}:g.opts?.boomtowns===true?{...cardTerms(g,b,s),weights:g.districts.map(d=>d.households[b.id]||0)}:
        {eligible:cardUse(s.accounts,s).eligible})};
    s.review.released=released;
  }
  function wealthCapacity(b,p={}){
    const extra=root.People?.effects(b,p)?.advice||0;
    const advisers=people(b,p).advisers;
    const centersBonus=advisers?centers(b,p).length*900000:0;
    const effects=root.Strategy?.effects(b,p);
    const team=b.private?.advisory?Specialists46.advice(b,p).extra:0;
    return round((team+advisers*1650000+extra+centersBonus+(advisers?effects?.advisers||0:0))*(effects?.wealth||1));
  }
  // Round at cumulative boundaries so sharing one district's income among
  // several centers can never create another dollar of fees.
  function apportion(total,weights){
    const denom=sum(weights);let previous=0,acc=0;
    return weights.map(weight=>{
      const next=denom?round(total*(acc+=weight)/denom):0;
      const value=next-previous;previous=next;return value;
    });
  }
  function clientFlow(g,b,s,p={}){
    const n=households(g,b),style=p.strategy?.style||b.style;
    const intake=s.cardIntake==='pause'||people(b,p).retail<1?0:s.cardIntake==='grow'?1.5:1;
    const appeal=united(b)?1:g.opts?.boomtowns===true?s.cardMonth?.appeal??cardTerms(g,b,s,p).appeal:1;
    const flow=g.opts?.nation?Nation.cardFlow(g,b,s,p,intake,appeal):null;
    const localCount=s.accounts-(flow?.opening||0);
    const accounts=united(b)?0:(flow?.total||0)+(s.cards==='off'?Math.floor(localCount*.92):
      round(min(max(n*.55,localCount*.97),localCount*.97+n*(s.retail==='rewards'?.094:.052)*(style==='Digital'?1.4:1)*intake*appeal)));
    const capacity=wealthCapacity(b,p);
    const advisory=g.opts?.divisions?Specialists46.advice(b,p,s.wealth):null;
    const projected=sites(b,p).filter(x=>root.Works.customerFacing(x)),local=g.districts.map(d=>projected.filter(o=>o.district===d.id));
    const potential=g.districts.map((d,i)=>(d.households[b.id]||0)*profile(d)[2]*480*
      (local[i].some(o=>o.type==='private')?1:local[i].length&&!classic(g) ? .60 : .33)*(style==='Premium'?1.18:1)*(advisory?Specialists46.potential(g,b,d,advisory):1));
    const addressable=sum(potential),target=s.wealth==='off'?0:min(capacity,round(addressable));
    const assets=Math.floor(s.assets*.83+target*.17);
    const opening=g.districts.map(d=>s.byDistrict?.[d.id]?.assets||0);
    const weights=potential.map((n,i)=>opening[i]*.83+(addressable?n/addressable*target*.17:0));
    const shares=apportion(assets,sum(weights)>0?weights:g.districts.map(()=>1));
    const wealthFees=round(min(assets,capacity)*(advisory?.rate??({off:0,advice:.00068,managed:.0012})[s.wealth]));
    const fees=apportion(wealthFees,shares),byDistrict={},byOffice={};
    g.districts.forEach((d,i)=>{
      const privateSites=local[i].filter(site=>site.type==='private');
      const parts=apportion(fees[i],privateSites.map(()=>1));
      privateSites.forEach((site,j)=>{byOffice[site.id]=parts[j]});
      byDistrict[d.id]={assets:shares[i],fee:fees[i],centers:privateSites.length};
    });
    return {accounts,assets,capacity,wealthFees,byDistrict,byOffice,...(flow?{flow}:{}),...(advisory?{target}:{})};
  }
  function marketFit(g,b,s,p={}){
    const style=p.strategy?.style||b.style,digital=style==='Digital';
    const connected=sum(g.districts,d=>(d.households[b.id]||0)*profile(d)[1]/100);
    const affluent=sum(g.districts,d=>(d.households[b.id]||0)*profile(d)[2]/100);
    const merchants=g.companies.filter(c=>c.status!=='Closed'&&c.merchant===b.id&&!c.misses.merchant).length;
    const businesses=clients(g,b).filter(c=>!c.misses.deposit).length;
    const retailFees=round(s.retail==='rewards'?connected*(digital?13:3):s.retail==='highYield'&&style==='Premium'?affluent*23:0);
    const platformFees=s.business==='entrepreneur'&&digital?merchants*85:
      s.business==='relationship'&&style==='Community'?businesses*35:0;
    return {retailFees,platformFees,merchants,businesses};
  }
  function finish(g,b,ctx,projection) {
    const s=b.products;
    const {accounts,assets,byDistrict,byOffice,wealthFees,flow}=projection||clientFlow(g,b,s);
    if(flow)s.away=flow.next;
    Object.assign(s,{accounts,assets,byOffice,byDistrict,wealthFees});
    if(s.offer==='cd'||Object.values(s.localOffers||{}).some(x=>x.offer==='cd')){
      for(const d of g.districts){
        const offer=market(s,d);
        if(offer.offer!=='cd'||!covers(d,offer))continue;
        const deposits=d.deposits[b.id]||0;
        const amount=min(round(deposits*(offer.scope==='all'?.055:.085)),round(.55*deposits)-locked(s,d));
        if(amount>0){
          const rate=quoteRate(b,offer);
          const renewal=s.cds.find(t=>t.district===d.id&&t.due===g.month+6&&t.rate===rate&&!t.royalty);
          if(renewal)renewal.amount+=amount;
          else s.cds.push({district:d.id,amount,due:g.month+6,rate});
        }
      }
    }
    if(s.sensitive)for(const d of g.districts){
      if(s.sensitive[d.id])s.sensitive[d.id]=min(liquid(d,b),s.sensitive[d.id]);
    }
    finalizeReview(g,b,ctx);
    closeCards(g,b,s,ctx,flow);
    delete s.opening;s.updated=g.month;
  }
  function demand(b) {
    return (1+(b.products?.creditBoost||0))*sum(b.products?.mix||standard,(n,i)=>n*loans[types[i]][4])/100;
  }
  // Estimate the split on current deposits. Auctions and customer moves will
  // change both the room left for retail and the mix of loan applications.
  function projectCards(g,b,p,next,retail){
    const s=next.products,r=s.cardMonth,pol=next.policy;
    let other=0;
    for(const [i,d] of g.districts.entries()){
      const cycle=retail?.[i]||run(d,next,g.world?World49.slump(g.world):g.phase==='Downturn');
      for(const [k,n] of Object.entries(cycle.card))r[k]+=n;
      other+=loanDemand(g,d,next,cycle.remaining);
    }
    if(g.opts?.nation&&Nation.remoteDebt(b)){
      const cycle=retail?.[g.districts.length]||Nation.cardCycle(g,next,1);
      for(const [k,n] of Object.entries(cycle.card))r[k]+=n;
    }
    const cards=cardDemand(next);
    if(!cards)return;
    const bids=(p.bids||[]).filter(o=>o.service==='loan'&&o.amount>0);
    const cost=root.Econ.moneyCost(b,p),held=sum(bids,o=>o.amount);
    const cushion=Street.enabled(g)?Street.config(b,p).cushion:0;
    const cash=b.cash-Math.ceil(b.deposits*pol.reserve/100)-cost-held-cushion;
    const capital=Math.floor((b.equity-cost)/.08-b.loans-.2*b.securities)-held;
    const space=(root.Econ.loanSlots(b,p)-bids.length)*210000;
    const amount=max(0,min(cards+other,cash,capital,space,pol.retailBudget??5000000));
    r.financed=apportion(amount,[cards,other])[0];
  }
  function effects(g,b,p={},retail){
    const pol=policy(b,p);
    let s=b.products||defaults();
    if(s.updated!==g.month){
      // Project the same launches, staffing, renewals and client flows against
      // today's balances. No live contracts are changed by a forecast.
      const portfolio=sites(b,p),branches=[...new Set(portfolio.map(x=>x.district))];
      const next={...b,branches,staff:b.staff+(p.hire||0),policy:pol,
        sites:Object.fromEntries(portfolio.map(x=>[x.id,x])),
        facilities:Object.fromEntries(portfolio.map(x=>[x.id,x.type])),
        products:{...s,owned:{...s.owned},cds:s.cds.map(t=>({...t})),project:s.project&&{...s.project}}};
      prepare(g,next,p);
      s=next.products;
      if(g.opts?.boomtowns===true)projectCards(g,b,p,next,retail);
      finish(g,next,null,clientFlow(g,b,s,p));
      s.employerFees=serviceReport(g,b,p).employerFees;
    }
    const {accounts,employerFees=0}=s;
    // The card business posts its own income in 4.8, including brand deals.
    const {fees:cardFees,costs:cardCost}=united(b)?{fees:0,costs:0}:s.statement?.month===g.month?s.statement:cardUse(accounts,s);
    const wealthFees=s.wealthFees||0;
    const wealthCost=g.opts?.divisions?Specialists46.advice(b,p,s.wealth).support:({off:0,advice:900,managed:2300})[s.wealth];
    const {retailFees,platformFees}=marketFit(g,b,s,p);
    const brand=!united(b)&&s.statement?.month===g.month?s.statement.affiliate:null;
    const fees=cardFees+wealthFees+retailFees+platformFees+(brand?.sponsor||0);
    const royalty=round(sum(s.cds,t=>t.royalty?t.amount:0)*.001/12);
    let platform=royalty;
    for(const [offer,method] of Object.entries(s.owned))
      platform+=method==='license'?6000:offers[offer][5];
    const overhead=platform+cardCost+wealthCost+(brand?.bonus||0)+(brand?.guarantee||0)+(s.retail==='rewards'?1200:0)+
      (s.onboarding==='priority'?1800:0)+
      (s.business==='treasury'?3600:0)+(s.collections?3800:0);
    // The base deposit rate is already charged by the bank. Reprice only
    // accessible balances. Fixed-rate CDs replace the base until maturity.
    let spread=sum(s.cds,t=>t.amount*(t.rate-pol.depositRate));
    for(const d of g.districts){
      // The paid campaign premium remains district-wide as in 4.2. The optional
      // product adjustment follows only money actually held in that product.
      const offer=market(s,d);
      const extra=(s.retail==='highYield'?.35:0)+(covers(d,offer)&&offer.offer!=='cd'?(offers[offer.offer][4]+offer.premium)/100:0);
      spread+=max(0,(d.deposits[b.id]||0)-locked(s,d))*extra;
      for(const [id,n] of Object.entries(s.balances?.[d.id]||{})){
        spread+=n*max(-pol.depositRate-extra,(s.prices?.[id.split('/')[0]]||0)/100);
      }
    }
    const floating=max(0,b.deposits-sum(s.cds,t=>t.amount));
    const floatingExtra=spread-sum(s.cds,t=>t.amount*(t.rate-pol.depositRate));
    const discount=(root.Strategy?.effects(b,p).funding||1)-1;
    spread+=discount*(floating*pol.depositRate+floatingExtra);
    return {royalty,fees,overhead,funding:round(spread/1200),demand:demand({products:s}),cardFees,wealthFees,cardCost,wealthCost,platform,retailFees,platformFees,employerFees,
      ...(g.opts?.boomtowns===true?{cardStatement:united(b)?Scale48.issuer(g,b,p):s.statement}:{})};
  }
  function reprice(g,b,p={}){
    // Compare the same deposits at both sets of terms. Roll maturities and
    // scheduled launches forward, without inventing any new household money.
    function path(plan){
      const state={...b,staff:b.staff+(plan.hire||0),policy:policy(b,plan),products:JSON.parse(JSON.stringify(b.products))};
      const months=[];
      for(let i=0;i<6;i++){
        const sim={...g,month:g.month+i},order=i?{}:plan;
        const maturing=sum(state.products.cds,t=>t.due<=sim.month?t.amount:0);
        prepare(sim,state,order);
        finish(sim,state,null);
        const base=round(state.policy.depositRate*b.deposits/1200);
        months.push({cost:base+effects(sim,state).funding,maturing});
      }
      return months;
    }
    const steady=path({}),change=path(p);
    return {base:sum(steady,x=>x.cost),draft:sum(change,x=>x.cost),
      rows:steady.map((row,i)=>({month:g.month+i,base:row.cost,draft:change[i].cost,due:change[i].maturing}))};
  }
  function transfer(g,a,b,lot){
    const src=init(g,a),dst=init(g,b),all=lot.type==='bank';
    if(all||lot.type==='deposits'){
      src.balances??={};dst.balances??={};
      const move=t=>all||t.district===lot.district;
      dst.sensitive??={};dst.clients??={};src.clients??={};src.sensitive??={};
      for(const d of g.districts)if(move({district:d.id})){
        if(src.sensitive[d.id])dst.sensitive[d.id]=(dst.sensitive[d.id]||0)+src.sensitive[d.id];
        delete src.sensitive[d.id];
        const row=dst.balances[d.id]??={};
        for(const [id,n] of Object.entries(src.balances[d.id]||{}))row[id]=(row[id]||0)+n;
        delete src.balances[d.id];
      }
      for(const c of g.companies)if(c.deposit===b.id&&src.clients[c.id]&&move(c)){
        dst.clients[c.id]=src.clients[c.id];delete src.clients[c.id];
      }
      dst.cds.push(...src.cds.filter(move));src.cds=src.cds.filter(t=>!move(t));
      for(const d of g.districts)if(move({district:d.id}))syncBalances(d,b);
      if(all){
        dst.applications=[...(dst.applications||[]),...(src.applications||[])];
        src.applications=[];
      }
    }
    if(all){
      dst.accounts+=src.accounts;src.accounts=0;
      dst.assets+=src.assets;src.assets=0;
      dst.byDistrict??={};
      for(const [id,row] of Object.entries(src.byDistrict||{})){
        const prior=dst.byDistrict[id]||{};
        dst.byDistrict[id]={assets:row.assets+(prior.assets||0),fee:row.fee+(prior.fee||0),centers:row.centers+(prior.centers||0)};
      }
      src.byDistrict={};src.byOffice={};
    }
  }
  root.Products={loanDemand,cardOffers,maxCardCap,openingCards,cardDemand,cardTerms,trainingFactor,market,reprice,originate,onboard,reviewCapacity,syncBalances,collectionSlots,settings,reserveShare,treasuryLoad,marketFit,plans,gate,serviceReport,serviceCost,serve,sensitivity,track,newRate,classic,centers,supported,offers,programs,segments,launches,loans,types,standard,profile,people,capital,clientFlow,wealthCapacity,
    options,promotion,reach,shares,tier,extraRate,init,validate,cost,summary,split,add,totals,run,
    liquid,weight,contract,affinity,demand,prepare,effects,finish,transfer};
})(globalThis);
