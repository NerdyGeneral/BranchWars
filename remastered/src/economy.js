/* Branch Wars Remastered Core IIII. All money is integer-valued at posting.
   Markets use stable identities and seeded draws so a different order of arrival
   cannot change a credit event, the sales cycle or a tie in an auction. */
if(typeof module==='object'&&module.exports)for(const name of ['studies','strategy','people','products','opportunities','network-office','works','council','managers','treasury','recovery','markets43','development','payments44','street','commerce46','affiliates46','specialists46','atlas47','cash-ops47','government47','nation47','policy48','scale48','world49','links49','regions49','bids49','events49','people49','services49','wealth49','partners49','global49','rivals49','towns49','outlook'])require('./'+name+'.js');
(function (root) {
  'use strict';
  const min=Math.min, max=Math.max, round=Math.round, floor=Math.floor;
  const clamp=(x,lo,hi)=>min(hi,max(lo,x));
  const sum=(a,fn=x=>x)=>a.reduce((s,x,i)=>s+fn(x,i),0);
  function divide(total, weights) {
    const denom=sum(weights);
    let acc=0, last=0;
    return weights.map(w=>{
      acc+=w;
      const next=denom?round(total*acc/denom):0;
      const part=next-last;
      last=next;
      return part;
    });
  }
  const PLACES=['Northside','Downtown','University District','Industrial Corridor','Suburban Growth Belt','County Seat'];
  const SECTORS=['Healthcare','Hospitality','Education','Industrial','Housing','Transport'];
  const EMPLOYERS=[
    ['Northside Medical','Meridian Hotels','Campus Books','Atlas Manufacturing','Willow Homes','County Transit'],
    ['Pinecrest Health','Crown Plaza Inn','Beacon College','Marston Tools','Skyline Builders','Ferry Lines'],
    ['Healthline','Palace Suites','Bridge Press','Verde Plastics','Summit Realty','Keystone Freight'],
    ['Lakewood Clinic','Evergreen Lodges','Vista Institute','Canyon Steel','Kestrel Homes','Coastal Transit']
  ];
  const SECONDARY=['Diagnostics','Catering','Printing','Logistics','Lumber','Fuel'];
  const POP=[1470,1910,1790,1190,2460,1640];
  const OPENING=[680000,930000,440000,1250000,860000,745000];

  const COLORS=['#13675a','#b45b40','#526a9a','#b88a34','#634175','#317686','#84504e','#4b7150','#8e613e','#937d9f','#c94867','#839751','#306d8c','#a6658b','#645942','#3e5482'];
  const RIVALS=['Harbor Bank','Summit Financial','Pioneer Trust','Liberty Credit','Beacon National','Emerald Savings','Granite Union','Bridgewater Bank','Alder Trust','Signal Bank','Mesa Credit','Kingston Bank','Bluejay Savings','Foreland Bank','Venture Trust','Grove National'];
  const SERVICES=['deposit','payroll','merchant','treasury'];
  const bank=(g,id)=>g.banks.find(b=>b.id===id);
  const district=(g,id)=>g.districts.find(d=>d.id===id);
  const company=(g,id)=>g.companies.find(c=>c.id===id);
  const money=v=>'$'+round(v).toLocaleString('en-US');
  const metrics=()=>({interest:0,fees:0,funding:0,payroll:0,overhead:0,losses:0,projects:0});
  const profit=x=>x.interest+x.fees-x.funding-x.payroll-x.overhead-x.losses-x.projects;
  const capital=b=>b.loans+.2*b.securities>0?100*b.equity/(b.loans+.2*b.securities):b.equity>0?100:0;
  const has=(b,d)=>b.branches.includes(d);
  function control(b,p={}) {
    const pol={...b.policy,...p.policy};
    if(p.policy?.retail===undefined)pol.retail=min(pol.retail||0,max(0,b.staff+(p.hire||0)-pol.service-pol.lending));
    return pol;
  }
  const depositRate=(b)=>b.policy.depositRate;
  function incumbent(d,banks,b) {
    const seated=banks.filter(x=>x.active&&x.staff);
    if(!seated.length)return false;
    const i=Number(d.id.slice(1)), active=seated.slice().sort((x,y)=>Number(x.id.slice(1))-Number(y.id.slice(1)));
    // Historic customer bases overlap, but each neighborhood starts with
    // a local preference. It erodes through actual churn over the campaign.
    return active[(floor(i/6)*6+[0,2,5,1,3,4][i%6])%active.length]===b;
  }
  const {offices,branchPrice,refitCost:siteCost}=Works;
  const sitePlan=(b,id,p={})=>Works.site(b,id,p);
  const siteMonthly=(b,id,p={})=>Works.monthly(sitePlan(b,id,p));
  const office=(b,d)=>offices[Works.resolve(b,d)?.type];
  const impact=(b,d)=>{const s=Works.resolve(b,d);return s?Works.score(s):0};
  // Shared with the project comparison. Appeal is stored in units, where
  // .01 is one point, before product fit, competition and capacity limits.
  const immediate={cost:60000,step:10,upkeep:26,household:.004,bid:.12,priority:.07,training:.02,ad:.5,duration:3};
  const capability=(b,p)=>min(100,b.digital+(p.invest==='digital'?immediate.step:0));
  const overhead=(b,p={})=>4000+NetworkOffice.upkeep(b,p)+round(capability(b,p)*immediate.upkeep)+sum(Works.sites(b,p),Works.monthly);
  const price=(b,p)=>(p.hire<0?-6000*p.hire:People.hireCost(b,p.hire||0))+(p.invest?immediate.cost:0);
  function makeBank(g,id,name,scenario,ctx) {
    const n=Number(id.slice(1)), start=scenario==='founder', network=scenario==='network', regional=scenario==='regional'||network, weak=scenario==='turnaround';
    const focus='d'+((n*3+floor(n/2))%g.districts.length);
    const branches=start?[]:[focus];
    // The network opening has three working branches in every city, including the focus.
    if(network){
      const home=Number(focus.slice(1)),local=home%6;
      for(let city=0;city<g.opts.cities;city++)for(let j=0;j<3;j++){
        const id='d'+(city*6+(local+city+6-floor(home/6)+2*j)%6);
        if(id!==focus)branches.push(id);
      }
    }else if(regional) for(let j=1;j<=2;j++) branches.push('d'+((Number(focus.slice(1))+j)%g.districts.length));
    const cash=scenario==='sandbox' && g.opts.capital ? g.opts.capital : start?1800000:regional?3000000:weak?730000:1900000;
    return {id,name:name||RIVALS[n]||'Civic Bank '+n,style:g.opts.world&&n>=g.opts.humans?Rivals49.styles[(g.seed+n)%4]:['Community','Commercial','Digital','Premium'][n%4],
      color:COLORS[n%COLORS.length],active:true,cash,equity:cash,deposits:0,loans:0,securities:0,debt:0,
      profit:0,earnings:0,staff:start?0:regional?11:7,branches,digital:(g.opts.world&&n>=g.opts.humans?Rivals49.styles[(g.seed+n)%4]==='Digital':n%4===2)?(g.opts.scale?60:78):start?36:48,distress:0,rep:weak?48:69,
      compliance:weak?58:12,training:0,private:{book:{}},income:metrics(),household:{mortgage:0,consumer:0,cards:0},
      policy:{commercialBudget:5000000,retailBudget:5000000,treasuryBudget:5000000,limit:250000,reserve:10,depositRate:2,loanRate:8,growth:50,focus,service:start?0:3,lending:start?0:2,
        autoService:true,autoTreasury:true,autoRetail:true}};
  }
  // Group by market and product. Seasoned balances keep their weighted
  // coupon when a manager reprices future loans.
  const PRODUCTS=['mortgage','consumer','cards'];
  const MIX=[68,24,8], MARKUP=[-1.15,1.35,6];
  function splitBook(total,rate) {
    const entries=divide(total,MIX);
    return Object.fromEntries(PRODUCTS.map((key,i)=>[key,{principal:entries[i],rate:max(.1,rate+MARKUP[i]),late:0}]));
  }
  function addBook(group,other){Products.add(group,other)}
  function runBook(g,d,b,slump) {
    return Products.run(d,b,slump,People.effects(b).loss*Strategy.effects(b).loss*Strategy.credit(g)*(1+(b.response?.loss||0)/100));
  }
  function upgrade(g) {
    const returned={};
    if(g.opts.world)World49.upgrade(g);
    Strategy.setClimate(g);
    for(const b of g.banks){
      if(!b.policy)continue;
      b.policy.retail??=b.staff-b.policy.service-b.policy.lending>=2?1:0;
      Works.init(b,g);Council.init(g,b);Development.init(g,b);
      if(g.opts.divisions){Commerce46.init(g,b);Specialists46.init(g,b)}
      b.instantBuild=g.opts.construction==='rapid';
      b.controls??={exams:0,fines:0,losses:0,attention:0,restrictions:0,assistance:0,history:[],since:g.month};
      if(!b.strategy)Strategy.init(g,b);
      if(!b.people||b.people.morale===undefined)People.init(g,b);
      const moved=People.restoreCapacity(b);
      if(moved)returned[b.id]=moved;
      if(!b.products)Products.init(g,b);
      if(g.opts.nation)Nation.init(g,b);
      if(g.opts.scale)Scale48.init(g,b);
      if(b.household.middle===undefined)Products.totals(g,b);
    }
    return returned;
  }
  const remedies={
    review:{name:'Review open files',cost:12000,points:8,staff:1},
    monitor:{name:'Strengthen monitoring',cost:30000,points:18,staff:2},
    audit:{name:'Independent audit',cost:immediate.cost,points:32,staff:0}
  };
  function riskReport(g,b,p={}) {
    const pol=control(b,p),staff=b.staff+(p.hire||0),ops=staff-pol.service-pol.lending-pol.retail;
    const count=Works.sites(b,p).length;
    const need=max(1,Math.ceil(count/3));
    // During settlement the loan ledgers have advanced, but balance-sheet totals
    // still describe opening balances until cash movements are posted.
    const bySector=new Map();
    let exposure=sum(g.districts,d=>d.loans[b.id]||0);
    for(const l of g.loans)if(l.bank===b.id){
      const key=company(g,l.company).sector;
      bySector.set(key,(bySector.get(key)||0)+l.principal);
      exposure+=l.principal;
    }
    const concentration=max(0,...bySector.values())/max(1,exposure);
    const factors={
      coverage:staff?ops<need?6:-1:0,
      concentration:concentration>.38?3:0,
      pace:pol.growth>85?2:0,
      expertise:-round(People.effects(b,p).risk+Strategy.effects(b,p).risk)
    };
    const delta=sum(Object.values(factors));
    const action=remedies[p.invest==='audit'?'audit':p.remedy];
    const base=max(0,clamp(b.compliance+(Council.answer(b,p).risk||0),0,100)-(action?.points||0)),next=clamp(base+delta,0,100);
    return {need,ops,delta,factors,concentration,next,base,exam:Math.ceil(g.month/6)*6};
  }
  function assistance(g,b){
    if(b.controls.assistance)return 'Your board has already contributed once.';
    if(b.distress||capital(b)<10||b.cash<b.deposits*.08||b.debt>b.equity)return '';
    return 'Available during distress, below 10% capital or 8% liquidity, or when borrowing exceeds equity.';
  }
  const aid=p=>p.aid===true?250000:0;
  const injection=(b,p)=>aid(p)+(b.private?.world?Events49.injection(b,p):0)+(Council.answer(b,p).capital||0);
  const payroll=(b,p={})=>round(People.payroll(b,p)*Strategy.effects(b,p).payroll);
  function loanSlots(b,p={}) {
    const n=control(b,p).lending;
    if(!n)return 0;
    const team=People.effects(b,p);
    return max(0,n*2+team.lending+team.processing+Strategy.effects(b,p).lending-(Products.collectionSlots?.(b,p)||0));
  }
  function serviceSlots(b,p={}) {
    const n=control(b,p).service;
    const extra=sum(Works.sites(b,p),s=>Works.customerFacing(s)?offices[s.type].slots+(s.level===2?2:0):0);
    return n?max(0,(Council.answer(b,p).slots??b.response?.slots??0)+n*(6+floor((b.training+(p.invest==='training'?1:0))/3))+People.effects(b,p).service+Strategy.effects(b,p).service+extra):0;
  }
  function createLoan(g,b,c,principal,rate,term) {
    const l={id:'l'+(++g.loanSerial),bank:b.id,company:c.id,principal,rate,term,arrears:0,collateral:round(principal*.66),opened:g.month};
    g.loans.push(l);
    return l;
  }
  function rebalance(g,b) {
    const accounts=g.companies.filter(c=>c.deposit===b.id);
    b.deposits=(g.opts.nation?Nation.balance(b):0)+(g.opts.scale?Scale48.deposits(b):0)+sum(accounts,c=>c.cash)+sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0));
    const retail=sum(g.districts,d=>d.loans[b.id]||0)+(g.opts.nation?Nation.remoteDebt(b):0)+(g.opts.scale?Scale48.loans(b):0);
    b.loans=retail+sum(g.loans,l=>l.bank===b.id?l.principal:0);
    for(const d of g.districts)b.private.book[d.id]??=splitBook(d.loans[b.id]||0,b.policy.loanRate);
    Products.totals(g,b);
    if(sum(Object.values(b.household))!==retail)throw Error('Household loan groups do not match district totals.');
    b.equity=b.cash+b.loans+b.securities-b.deposits-b.debt;
  }
  function init(g,ctx) {
    g.phase='Expansion';g.baseRate=4.25;g.loanSerial=0;
    const {opts:o}=g, total=o.cities*6, towns=o.nation?Nation.local(o):null;
    for(let i=0;i<total;i++){
      const city=floor(i/6),j=i%6;
      g.districts.push({id:'d'+i,name:towns?Nation.districtNames(towns[city])[j]:PLACES[j],city,population:towns?Nation.population(g,towns[city].id,j,POP[j]):POP[j],jobs:0,households:{},deposits:{},loans:{},stress:0});
    }
    for(let i=0;i<o.banks;i++){
      g.banks.push(makeBank(g,'b'+i,i===0?o.name:o.roster?.[i]?.name||RIVALS[i],i<o.humans?o.scenario:'community',ctx));
    }
    const owners=g.banks.filter(b=>b.staff>0);
    for(let i=0;i<total;i++){
      const d=g.districts[i],j=i%6;
      const weights=g.banks.map(b=>!b.staff?0:(.60+ctx.rng()*.30+(incumbent(d,g.banks,b)?.64:0)+(has(b,d.id)?.38:0)+b.digital/700));
      const counts=divide(round(d.population*(.56+ctx.rng()*.12)),weights);
      g.banks.forEach((b,k)=>{
        const n=counts[k];
        d.households[b.id]=n;d.deposits[b.id]=n*round(5800+ctx.rng()*2800);
        d.loans[b.id]=round(d.deposits[b.id]*(.73+.11*ctx.rng()));
      });
    }
    for(let i=0;i<total*2;i++){
      const idx=i%total,j=idx%6,d=g.districts[idx],main=i<total;
      const name=main?EMPLOYERS[d.city][j]:['Elm','River','Prairie','Oak'][d.city]+' '+SECONDARY[j];
      const provider=offset=>owners[(i+offset)%owners.length]?.id??null;
      const home=i===3&&g.banks[0].staff?'b0':provider(0);
      const cash=main?OPENING[j]:round(140000+ctx.rng()*145000);
      const employees=round(cash/17200);
      const supplier=main?total+(idx+(i===3&&o.cities>1?6:0))%total:(idx+1)%total;
      const c={id:'c'+i,name,district:d.id,sector:main?SECTORS[j]:SECONDARY[j],cash,employees,
        supplier:'c'+supplier,deposit:home,payroll:home,merchant:provider(1),
        misses:{deposit:0,payroll:0,merchant:0},due:home?1+i%4:1,request:i===3?400000:i%5===0?120000:0,
        revenue:employees*8400,risk:round(16+ctx.rng()*24),status:'Trading',baseJobs:employees,age:0,
        askAgain:5+i%7,project:0,bonus:0,shortage:0};
      d.jobs+=employees;
      g.companies.push(c);
      if(owners.length&&i!==3&&i%2===0)createLoan(g,owners[(i+1)%owners.length],c,round(cash*.48),7.5,36).opened=0;
    }
    for(const b of g.banks) {
      const start=b.cash;
      let inherited=1;
      // A custom capital level controls the scale of the inherited loan book.
      // Use the requested capital exactly, even for a small start in a large region.
      if(o.scenario==='sandbox'&&g.banks.indexOf(b)<o.humans){
        const loans=g.loans.filter(l=>l.bank===b.id);
        const exposure=sum(g.districts,d=>d.loans[b.id])+sum(loans,l=>l.principal);
        inherited=min(1,start/.145/max(1,exposure));
        for(const d of g.districts)d.loans[b.id]=floor(d.loans[b.id]*inherited);
        for(const l of loans){l.principal=floor(l.principal*inherited);l.collateral=round(l.principal*.66)}
      }
      if(o.boomtowns===true)Products.openingCards(g,b,inherited);
      rebalance(g,b);
      const initEquity=max(start,round(b.loans*(o.scenario==='turnaround'&&b.id==='b0'?.087:.138)));
      b.securities=min(round(max(0,b.deposits-b.loans)*.48),floor(max(0,initEquity/.115-b.loans)*5));
      b.cash=initEquity+b.deposits-b.loans-b.securities;
      if(b.cash<start*.25) {b.debt=round(start*.25-b.cash); b.cash+=b.debt}
      rebalance(g,b);
    }
  }
  const rates={value:.80,standard:1,premium:1.25};
  const priority=c=>['Price','Local support','Continuity','Digital service'][Number(c.id.slice(1))%4];
  function fees(c,key,tier=c.terms?.[key]||'standard') {
    if(c.localPricing){
      if(key==='merchant')return Street.companyBill(c,tier).fee;
      if(key==='deposit')return round(rates[tier]*(150+c.cash*.00035));
      if(key==='payroll')return round(rates[tier]*(180+c.employees*9));
    }
    return round(rates[tier]*(key==='treasury'?285+c.employees*6:key==='merchant'?c.revenue*.0022:key==='payroll'?120+c.employees*7:185));
  }
  const activeCompany=(g,id)=>g.companies.find(c=>c.id===id&&c.status!=='Closed');
  function quote(g,src,lot) {
    const b=bank(g,src); if(!b?.active||!lot) return null;
    const d=district(g,lot.district);
    const local=c=>c.district===d?.id;
    if(lot.type==='bank')return {value:b.equity,staff:b.staff};
    if(lot.type==='branch'&&d){
      const s=Works.resolve(b,d.id,lot.site);
      return s?{value:round(offices[s.type].build*(s.level===2?1.3:1)),staff:b.staff>1?1:0,site:s.id}:null;
    }
    if(lot.type==='contract'&&['merchant','payroll','treasury'].includes(lot.service)){
      const c=activeCompany(g,lot.company);
      return c&&c[lot.service]===src?{value:fees(c,lot.service)*12}:null;
    }
    if(!d)return null;
    let value=0;
    if(lot.type==='loans')value=(d.loans[src]||0)+sum(g.loans,l=>l.bank===src&&local(company(g,l.company))?l.principal:0);
    if(lot.type==='deposits')value=(d.deposits[src]||0)+(d.small?.balances[src]||0)+sum(g.companies,c=>c.deposit===src&&local(c)?c.cash:0);
    return value>0?{value}:null;
  }
  function staffCap(b) {
    b.policy.service=min(b.policy.service,b.staff);
    b.policy.lending=min(b.policy.lending,b.staff-b.policy.service);
    b.policy.retail=min(b.policy.retail||0,b.staff-b.policy.service-b.policy.lending);
  }
  function transfer(g,src,dst,lot) {
    const q=quote(g,src,lot),a=bank(g,src), b=bank(g,dst);
    if(!q||!b?.active||src===dst)return false;
    const all=lot.type==='bank', loans=lot.type==='loans', deposits=lot.type==='deposits';
    const local=id=>all||id===lot.district;
    if(lot.type==='contract'){
      const c=company(g,lot.company);
      c[lot.service]=dst;c.misses[lot.service]=0;Products.transfer(g,a,b,lot,q);return true;
    }
    if(lot.type==='branch'&&Works.count(b,lot.district)>=Works.limit)return false;
    if(loans&&b.cash<q.value||deposits&&a.cash<q.value)return false;
    if(loans||deposits){
      const net=loans?q.value:-q.value;
      b.cash-=net;a.cash+=net;
    }
    if(all){
      Treasury.transfer(a,b);Recovery.transfer(a,b);
      if(g.opts.nation)Nation.transfer(g,a,b);
      if(g.opts.scale)Scale48.transfer(g,a,b);
      // An exclusive agreement follows the issuing bank in a whole-bank sale.
      if(g.opts.divisions)for(const c of g.companies)if(c.brand?.bank===src)c.brand.bank=dst;
      for(const k of ['cash','securities','debt']){b[k]+=a[k];a[k]=0}
      a.active=false;
    }
    if(all||lot.type==='branch') {
      if(!all)lot={...lot,site:q.site};
      Works.transfer(a,b,lot,q);
      b.staff+=q.staff;a.staff-=q.staff;staffCap(a);
    }
    if(all||loans)for(const l of g.loans)if(l.bank===src&&local(company(g,l.company).district))l.bank=dst;
    for(const c of g.companies)if(local(c.district)){
      for(const k of SERVICES)if(c[k]===src&&(all||deposits&&k==='deposit'))c[k]=dst;
    }
    for(const d of g.districts)if(local(d.id)){
      if(all||deposits)Street.transfer(d,src,dst,all);
      if(loans||all){
        addBook(b.private.book[d.id]??=splitBook(0,b.policy.loanRate),a.private.book[d.id]||splitBook(0,a.policy.loanRate));
        a.private.book[d.id]=splitBook(0,a.policy.loanRate);
      }
      for(const k of ['households','loans','deposits']){
        if(all||(k==='loans'?loans:deposits)){
          d[k][dst]=(d[k][dst]||0)+(d[k][src]||0);d[k][src]=0;
        }
      }
    }
    People.transfer(g,a,b,lot,q);
    Products.transfer(g,a,b,lot,q);
    Strategy.transfer(g,b,lot);
    rebalance(g,a);rebalance(g,b);return true;
  }

  const RANGE={serviceReserve:[0,12],groupBudget:[0,250000],commercialBudget:[0,50000000],retailBudget:[0,50000000],treasuryBudget:[0,50000000],limit:[0,5000000],reserve:[1,50],depositRate:[0,12],loanRate:[1,22],growth:[0,100],
    retail:[0,Number.MAX_SAFE_INTEGER],service:[0,Number.MAX_SAFE_INTEGER],lending:[0,Number.MAX_SAFE_INTEGER]};
  // 4.8 lets large banks set limits that match their size.
  const WIDE={commercialBudget:[0,1e10],retailBudget:[0,1e10],treasuryBudget:[0,1e10],limit:[0,50000000],groupBudget:[0,25000000]};
  const within=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const integer=(v,lo,hi)=>Number.isInteger(v)&&within(v,lo,hi);
  // The 4.8 research credit pays half of every research project.
  const researchBill=(b,p)=>{const n=Strategy.cost(b,p),r=b.private?.scale?Strategy.projects(p):0;return n-floor(r/2)};
  const moneyCost=(b,p)=>(b.private?.nation?Nation.cost(b,p):0)+price(b,p)+Payments44.cost(b,p)+Markets43.cost(b,p)+Works.cost(b,p)+Council.cost(b,p)
    +People.cost(b,p)+Products.cost(b,p)+researchBill(b,p)+(remedies[p.remedy]?.cost||0);
  // Cash held at the central bank earns a little. Securities and loans earn more.
  const cashRate=g=>max(0,g.baseRate-1.75);
  const cashInterest=(g,cash)=>round(max(0,cash)*cashRate(g)/1200);
  const rivalCost={relaxed:1.14,standard:1,expert:.88};
  const ratioReserve=(b,policy)=>Math.ceil(b.deposits*policy.reserve/100);
  const debtLimit=b=>max(0,round(b.equity*1.5)-b.debt);
  // A 4.8 trade names its own amount. Earlier rulesets trade in $250,000 lots.
  const funding=p=>p.trade?p.trade.kind:p.funding;
  function fundFlow(b,k,amount=250000) {
    if(k==='borrow')return min(amount,debtLimit(b));
    if(k==='repay')return -min(amount,Recovery.ordinary(b));
    if(k==='sell')return min(amount,b.securities);
    return ['invest','six','long'].includes(k)?-amount:0;
  }
  const flowOf=(b,p)=>fundFlow(b,funding(p),p.trade?.amount);
  function tradeIssue(g,b,p){
    const t=p.trade;
    if(t===undefined)return '';
    if(!g.opts.scale)return 'Trades of any size require a 4.8 campaign.';
    if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['kind','amount'].includes(k))||!['borrow','repay','sell','invest','six','long'].includes(t.kind)||!integer(t.amount,1000,1e11))return 'Choose a treasury order of at least $1,000.';
    if(p.funding)return 'Choose one treasury order for this month.';
    if(t.kind==='borrow'&&t.amount>debtLimit(b))return 'You can borrow up to '+money(debtLimit(b))+' now.';
    if(t.kind==='repay'&&t.amount>Recovery.ordinary(b))return 'Repay no more than the debt you owe.';
    if(t.kind==='sell'&&t.amount>b.securities)return 'You hold '+money(b.securities)+' of securities.';
    const line=Recovery.status(g,b);
    if(t.kind==='borrow'&&line.enabled&&b.debt+t.amount>line.line)return 'This would pass your funding limit of '+money(line.line)+'.';
    return Recovery.validate(g,b,{...p,funding:t.kind});
  }
  function validate(g,b,p) {
    if(g.world&&(b.private.world.rescue||p?.world?.safety?.action==='rescue')&&(p?.people?.care==='bonus'||p?.people?.lead?.type==='match'||p?.people?.promote||p?.scale?.community?.lending<20))return 'Public capital freezes bonuses and requires 20% community lending.';
    if(p?.world!==undefined){const issue=World49.validate(g,b,p);if(issue)return issue}
    if(!p||typeof p!=='object'||Array.isArray(p))return 'Choose a valid monthly plan.';
    if(p.policy!==undefined) {
      if(!p.policy||typeof p.policy!=='object'||Array.isArray(p.policy))return 'Invalid policy settings.';
      for(const [key,v] of Object.entries(p.policy)){
        if(key==='focus'){if(!district(g,v))return 'Choose a district to prioritize.'}
        else if(['autoRetail','autoTreasury','autoService'].includes(key)){
          if(typeof v!=='boolean')return 'Check the department authority settings.';
        }else if(!Object.hasOwn(RANGE,key)||!within(v,...(g.opts.scale&&WIDE[key]||RANGE[key]))||
          (['serviceReserve','groupBudget','retail','service','lending','limit','commercialBudget','retailBudget','treasuryBudget'].includes(key)&&!Number.isInteger(v)))return 'Check the '+key+' policy limit.';
      }
    }
    const pol=control(b,p);
    if(p.hire!==undefined&&!integer(p.hire,-min(b.staff,6),6))return 'Change staffing by up to six people at a time.';
    if(pol.service+pol.lending+pol.retail>b.staff+(p.hire||0))return 'Staff are assigned twice. Reduce retail, service or credit coverage.';
    for(const mod of [Council,People,Strategy,Products,Opportunities,Managers,Markets43,Recovery,Development,Payments44,Street,Commerce46,Affiliates46,Specialists46,Nation,Scale48]){
      const issue=mod.validate(g,b,p);if(issue)return issue;
    }
    if(p.remedy!==undefined&&p.remedy!==''&&(!['review','monitor'].includes(p.remedy)||p.invest==='audit'))return 'Pick one compliance action for this month.';
    if(p.remedy&&riskReport(g,b,p).ops<remedies[p.remedy].staff)return 'Assign more operations bankers for this review.';
    if(p.aid!==undefined&&typeof p.aid!=='boolean')return 'Check your board request.';
    if(p.aid&&assistance(g,b))return assistance(g,b);
    if(p.branch&&!has(b,p.branch)&&(p.aid||b.controls.restrictions>0))return 'Your board has paused expansion during the recovery period.';
    if(p.branch&&!district(g,p.branch))return 'Choose a valid branch location.';
    const issue=Works.validate(g,b,p);if(issue)return issue;
    if(p.office!==undefined&&(!p.branch||has(b,p.branch)||typeof p.office!=='string'||!Object.hasOwn(offices,p.office)))return 'Choose an office type for an unserved district.';
    if(p.invest&&!['digital','training','audit','marketing'].includes(p.invest))return 'Unknown investment.';
    if(p.invest==='training'&&b.training>=10)return 'Underwriting training is already at level 10.';
    if(p.invest==='marketing'&&b.controls.ads?.left)return 'Your advertising campaign is still running.';
    if(p.funding&&!['borrow','repay','sell','invest','six','long'].includes(p.funding))return 'Unknown treasury instruction.';
    if(p.funding&&!fundFlow(b,p.funding))return 'No funding is available for that order.';
    const trade=tradeIssue(g,b,p);if(trade)return trade;
    if(g.opts.nation&&p.branch&&!has(b,p.branch)){
      const reason=Government47.blocked(g,b);
      if(reason)return reason;
    }
    if(p.branch&&!has(b,p.branch)&&(capital(b)<8||riskReport(g,b,p).base>=85))return 'New offices suspended until capital and compliance recover.';
    if(p.workout) {
      const w=p.workout;
      if(!g.loans.some(l=>l.bank===b.id&&l.id===w.loan)||!['extend','collateral','collect'].includes(w.action))
        return 'Select an existing commercial loan and a workout.';
    }
    let cash=b.cash+injection(b,p)+flowOf(b,p)-moneyCost(b,p);
    if(funding(p)==='sell')cash+=min(0,Treasury.sale(g,b,flowOf(b,p)));
    let credit=0;
    if(p.bids!==undefined){
      if(!Array.isArray(p.bids)||p.bids.length>g.companies.length*5)return 'Check the number of service offers.';
      const seen=new Set();
      for(const order of p.bids){
        const c=order&&activeCompany(g,order.company);
        if(!c||![...SERVICES,'loan'].includes(order.service))return 'This business or contract is unavailable.';
        const key=c.id+'.'+order.service;
        if(seen.has(key))return 'Only one bid per company and service is permitted.';
        seen.add(key);
        if(order.service==='treasury'&&!g.opts.advanced)return 'Independent treasury contracts require detailed business services.';
        if(order.price!==undefined&&(typeof order.price!=='string'||!Object.hasOwn(rates,order.price)))return 'Choose a listed service price.';
        if(order.leave!==undefined&&(order.leave!==true||c[order.service]!==b.id||order.service==='loan'))return 'Only a current provider can decline renewal.';
        if(order.term!==undefined&&![12,24,36,48].includes(order.term))return 'Check the repayment term.';
        if(order.service==='loan'){
          if(!c.request||!integer(order.amount,0,c.request))return 'Check the amount requested by '+c.name+'.';
          if(order.amount>0){
            if(order.rate!==undefined&&!within(order.rate,1,22))return 'Quote an annual rate between 1% and 22%.';
            credit++;cash-=order.amount;
          }
        }else if(!pol.service&&!order.leave)return 'Assign a service banker before bidding.';
      }
    }
    if(credit&&riskReport(g,b,p).base>=80)return 'Lending is frozen. Lower risk below 80 in Compliance.';
    if(credit>loanSlots(b,p))return 'Your credit team has '+loanSlots(b,p)+' loan slots. Add a banker or remove an offer.';
    if((credit||moneyCost(b,p)||['repay','invest','six','long'].includes(funding(p)))&&cash<ratioReserve(b,pol))
      return 'These orders would breach your cash minimum. Free up funds or reduce the commitment.';
    if(credit&&(b.equity+injection(b,p)-moneyCost(b,p))<.08*(b.loans+b.securities*.2+sum(p.bids,o=>o.service==='loan'?o.amount:0)))
      return 'Loan commitments exceed the available capital buffer.';
    return '';
  }
  function projectBook(g,b,p){
    const projected={...b,policy:control(b,p),products:Products.options(b,p),training:min(10,b.training+(p.invest==='training'?1:0))};
    const loss=People.effects(b,p).loss*Strategy.effects(b,p).loss;
    const multiplier=loss*Strategy.credit(g)*(1+(Council.answer(b,p).loss||0)/100);
    const book=g.districts.map(d=>Products.run(d,projected,g.world?World49.slump(g.world):g.phase==='Downturn',multiplier));
    if(g.opts.nation&&Nation.remoteDebt(b))book.push(Nation.cardCycle(g,projected,multiplier));
    return book;
  }
  function digitalPreview(b,p={}){
    const upgrade={...p,invest:'digital'},next=capability(b,upgrade),delta=next-b.digital;
    const expense=order=>round(overhead(b,order)*Strategy.effects(b,order).overhead*(People.effects(b,order).overhead??1));
    return {level:b.digital,next,delta,household:delta*immediate.household*100,
      bid:delta*immediate.bid,priority:delta*immediate.priority,
      monthly:expense(upgrade)-expense({...p,invest:undefined})};
  }
  function trainingPreview(g,b,p={}){
    const level=b.training,next=min(10,level+1);
    const losses=invest=>sum(projectBook(g,b,{...p,invest}),x=>x.loss);
    const cut=n=>round(1000*(1-Products.trainingFactor(n)))/10;
    return {level,next,cut:cut(level),nextCut:cut(next),
      saved:next===level?0:losses('')-losses('training'),
      extraService:control(b,p).service*(floor(next/3)-floor(level/3))};
  }
  function distressReasons({equity,debt,compliance},ratio){
    const reasons=[];
    if(equity<=0)reasons.push('equity is zero or negative');
    if(ratio<6)reasons.push('capital is below 6%');
    if(debt>max(0,equity*2))reasons.push('debt exceeds twice equity');
    if(compliance>=95)reasons.push('compliance risk is at least 95');
    return reasons;
  }
  function forecast(g,b,p={}) {
    const pol=control(b,p), cost=moneyCost(b,p),flow=flowOf(b,p);
    const netLoans=sum((p.bids||[]),o=>o.service==='loan'?o.amount:0);
    const holdings=g.loans.filter(l=>l.bank===b.id);
    const retail=projectBook(g,b,p);
    const principal=sum(holdings,l=>l.line&&l.term<=1?0:due(l))+sum(retail,x=>x.principal);
    const feeFactor=Strategy.effects(b,p).fees*(People.effects(b,p).fees??1);
    const processing=g.opts.boomtowns?Payments44.forecast(g,b,p):{fees:0,overhead:0};
    if(Street.enabled(g)){const pool=Street.portfolio(g,b,p);processing.fees+=pool.fees;processing.overhead+=pool.overhead}
    const feesDue=sum(g.companies,c=>sum(SERVICES,k=>c[k]===b.id?round(fees(c,k)*feeFactor):0));
    const st=Strategy.effects(b,p),prod=Products.effects(g,b,p,retail),risk=riskReport(g,b,p);
    const treasury=Treasury.forecast(g,b,p);
    const network=g.opts.nation?Nation.estimate(g,b,p):{fees:0,overhead:0,change:0};
    const income={
      fees:feesDue+network.fees+processing.fees+(Council.answer(b,p).savings||0)+(prod.employerFees||0)+sum(g.districts,d=>d.households[b.id]||0)*5+prod.fees,
      interest:round(sum(holdings,l=>l.principal*l.rate/1200)+sum(retail,x=>x.interest)+treasury.income),
      funding:round((b.deposits*pol.depositRate+Recovery.interest(g,b))/1200)+prod.funding,
      payroll:payroll(b,p),overhead:network.overhead+processing.overhead+round(overhead(b,p)*st.overhead*(People.effects(b,p).overhead??1))+prod.overhead+
        (b.controls.restrictions||p.aid?8000:0)+(risk.exam===g.month&&risk.next>=55?12000:0),projects:cost,
      losses:sum(retail,x=>x.loss)
    };
    if(g.opts.scale)income.interest+=cashInterest(g,b.cash+injection(b,p)+flow+treasury.face);
    let growth=netLoans-principal-income.losses,change=network.change,national=null;
    if(g.opts.scale){
      const base=profit(income),cushion=Street.config(b,p).cushion;
      national=Scale48.month(g,b,p,{
        cash:b.cash+injection(b,p)+flow+base-growth+treasury.face+change-ratioReserve({deposits:b.deposits+change},pol)-cushion,
        capital:(b.equity+injection(b,p)+base)/.085-b.loans-growth-.2*treasury.closing});
      for(const k of ['interest','fees','overhead','losses'])income[k]+=national.total[k];
      growth+=national.loans;change+=national.deposits;
    }
    const predicted=profit(income);
    let cash=b.cash+injection(b,p)+flow+predicted-growth+treasury.face+Recovery.flow(g,b,p)+change;
    const reserve=ratioReserve({deposits:b.deposits+change},pol);
    if(g.opts.scale){
      const held={deposits:b.deposits+change,cash,securities:treasury.closing};
      const move=Treasury.steer(g,b,held,reserve,p);
      cash-=move;treasury.closing+=move;treasury.move=move;
    }
    const equity=b.equity+injection(b,p)+predicted;
    const debt=b.debt+Recovery.flow(g,b,p)+(['borrow','repay'].includes(funding(p))?flow:0);
    const ratio=capital({equity,loans:b.loans+growth,securities:treasury.closing});
    const warnings=distressReasons({equity,debt,compliance:risk.next},ratio);
    // Loan commitments use opening funds, before collections or emergency borrowing.
    const room=lendingRoom({...b,equity:b.equity+injection(b,p),
      cash:b.cash+injection(b,p)+flow+treasury.face,securities:treasury.closing},cost,pol);
    const cushion=Street.enabled(g)?Street.config(b,p).cushion:0;
    const lending={cash:max(0,room.cash-netLoans-cushion),capital:max(0,room.capital-netLoans)};
    return {...(national?{national,securities:treasury.closing,move:treasury.move}:{}),cash,reserve,margin:cash-reserve,capital:ratio,equity,debt,warnings,lending,openingRoom:room,profit:predicted,cost,income,principal,netLoans};
  }
  // This is a sensitivity analysis. Roll the same household book forward without
  // assuming future applications, customer switches or a known competitor response.
  function runway(game,bank,plan={}) { const clone=v=>JSON.parse(JSON.stringify(v));
    const g={...game,...(game.world?{world:clone(game.world),companies:clone(game.companies)}:{}),districts:clone(game.districts),loans:clone(game.loans.filter(l=>l.bank===bank.id))};
    const b=clone(bank),rows=[];
    let extraLoss=0;
    for(let t=0;t<3;t++){
      const p=t?{}:plan,f=forecast(g,b,p),pol=control(b,p),openingLoans=b.loans;
      Treasury.init(g,b,p,{log(){}});
      const flow=flowOf(b,p);
      if(['invest','sell','six','long'].includes(funding(p)))b.securities-=flow;
      Treasury.mature(g,b,{log(){}});Recovery.close(g,b,p);
      if(['borrow','repay'].includes(funding(p)))b.debt+=flow;
      const rolls=projectBook(g,b,p);
      for(const [i,d] of g.districts.entries()){
        const row=rolls[i];
        b.private.book[d.id]=row.next;d.loans[b.id]=row.remaining;
      }
      if(g.opts.nation&&rolls.length>g.districts.length)b.private.book.national={cards:rolls.at(-1).next.cards};
      for(const l of g.loans){if(l.line){l.term=l.term>1?l.term-1:12;continue}l.principal-=Math.ceil(l.principal/max(1,l.term));l.term--;}
      g.loans=g.loans.filter(l=>l.principal>0);
      for(const o of p.bids||[])if(o.service==='loan'&&o.amount>0)
        g.loans.push({bank:b.id,principal:o.amount,company:o.company,term:o.term||36,rate:o.rate??pol.loanRate});
      Works.stage(b,p);Works.change(b,p);
      b.staff+=p.hire||0;b.policy=pol;b.equity+=f.profit+injection(b,p);
      const silent={log:()=>{}};
      if(p.aid)b.controls.restrictions=6;
      if(p.invest==='training')b.training=min(10,b.training+1);
      if(p.invest==='digital')b.digital=capability(b,p);
      if(g.opts.divisions){Commerce46.prepare(g,b,p);Specialists46.prepare(g,b,p)}
      if(g.opts.nation){Nation.prepare(g,b,p);Nation.project(g,b,silent);b.deposits+=b.private.nation.last.change}
      if(g.opts.scale){
        Scale48.prepare(g,b,p);
        if(g.world)World49.prepare(g,b,p,silent);
        const r=Scale48.post(g,b,f.national.room,silent,false);
        b.deposits+=r.deposits;b.loans+=r.loans;b.securities+=f.move;
      }
      if(g.opts.boomtowns)Payments44.prepare(g,b,p,silent);
      People.prepare(g,b,p,silent);Strategy.prepare(g,b,p,silent);Products.prepare(g,b,p,silent);
      Products.finish(g,b,silent);People.finish(g,b,silent);Strategy.finish(g,b,silent);
      b.controls.restrictions=max(0,b.controls.restrictions-1);
      Works.age(b);Works.finish(g,b);if(g.world)World49.drift(g);g.month++;Strategy.setClimate(g);
      if(g.world){
        // The initial forecast includes public capital, loan sales and national
        // charge-offs. Preserve this opening quote as we roll the books forward.
        b.loans=openingLoans+f.netLoans-f.principal-sum(rolls,r=>r.loss)+f.national.loans;
        b.equity=f.equity;b.securities=f.securities;b.debt=f.debt;
      }else b.loans+=f.netLoans-f.principal-f.income.losses;
      b.cash=f.cash;
      extraLoss+=round(f.income.losses*.5);
      rows.push({month:g.month-1,loans:b.loans,capital:capital(b),profit:f.profit,
        stress:capital({...b,equity:b.equity-extraLoss,loans:max(0,b.loans-extraLoss)})});
    }
    return rows;
  }
  function ai(g,b) {
    const defensive=capital(b)<10||b.compliance>=65||b.cash<b.deposits*.08;
    const expansion=g.opts.goals?.includes('territory');
    const earnings=g.opts.goals?.includes('earnings');
    const focus=g.districts.slice().sort((d,e)=>appeal(e)-appeal(d))[0].id;
    function appeal(d){
      const lead=max(0,...Object.values(d.households));
      const stake=d.households[b.id]||0;
      const close=stake>0&&lead-stake<.12*d.population;
      return (expansion&&close?1:0)+(d.population-stake)/2500+(d.jobs||0)/500+(has(b,d.id)?-.28:0);
    }
    const p={policy:{focus,reserve:defensive?14:9,
      depositRate:clamp(round((g.baseRate-2.35+(b.style==='Digital'?.32:0)+(expansion?.25:0))*10)/10,.8,6),
      loanRate:round((g.baseRate+3.3+(earnings?.55:0)+(defensive?.8:0))*10)/10,
      limit:defensive?60000:b.style==='Commercial'?600000:300000,growth:defensive?18:expansion?76:54}};
    const liquid=b.cash-b.deposits*p.policy.reserve/100;
    if(liquid<250000&&b.securities>0)p.funding='sell';
    else if(liquid>550000&&Recovery.ordinary(b)>0)p.funding='repay';
    if(b.staff<5){p.hire=min(5,5-b.staff);p.policy.service=2;p.policy.lending=2}
    else if(b.compliance>45)p.invest='audit';
    else if(!defensive&&liquid>780000&&b.profit>14000){
      if(g.month%6===0&&b.digital<86)p.invest='digital';
      else if(g.month%8===3&&b.branches.length<g.districts.length/2&&!has(b,focus)&&NetworkOffice.market(g,focus).available)p.branch=focus;
      else if(g.month%9===6&&b.training<5)p.invest='training';
    }
    if(p.branch&&b.style==='Commercial')p.office='commercial';
    if(p.branch&&b.style==='Digital')p.office='digital';
    if(g.month>=4&&!defensive&&liquid>700000&&b.profit>5000&&g.month%6===4){
      if(b.style==='Digital'&&b.products.retail!=='rewards')p.products={retail:'rewards'};
      if(b.style==='Premium'&&!g.opts.scale&&b.products.wealth==='off')p.products={wealth:'advice'};
      if(b.style==='Commercial'&&b.products.business!=='treasury')p.products={business:'treasury',mix:[35,25,10,20,10]};
    }
    if(g.opts.difficulty!=='legacy'&&b.style==='Digital'&&p.products?.retail==='rewards'&&b.products.retail==='highYield')delete p.products;
    if(g.opts.productRules==='classic'&&p.products&&Products.validate(g,b,p))delete p.products;
    // Integrate a merged workforce by counting inherited clients and offices.
    if(b.staff>9){
      const need=sum(g.companies,c=>sum(SERVICES,k=>c[k]===b.id?1:0));
      const operations=max(2,Math.ceil(Object.keys(b.sites).length/3));
      const service=max(2,Math.ceil(need/(6+floor(b.training/3))));
      const credit=max(2,Math.ceil(b.loans/6000000));
      const surplus=b.staff-service-operations-credit;
      if(surplus>1&&b.profit<0&&liquid>120000)p.hire=-min(surplus-1,5);
      const available=max(1,b.staff+(p.hire||0)-operations);
      p.policy.service=min(available-1,service);
      p.policy.lending=min(available-p.policy.service,credit+1);
    }
    const target=g.companies.filter(c=>c.status!=='Closed'&&c.request>0&&c.risk<54).sort((x,y)=>y.request-x.request)[0];
    if(target&&!defensive&&liquid>target.request+400000&&b.policy.lending>0&&
       (b.style==='Commercial'||earnings))p.bids=[{company:target.id,service:'loan',amount:target.request,rate:p.policy.loanRate}];
    if(g.opts.raids&&g.month%4===Number(b.id.slice(1))%4&&liquid>250000){
      const target=g.banks.filter(x=>x.active&&x!==b).sort((x,y)=>y.deposits-x.deposits)[0];
      if(target)p.contest={type:defensive?'liquidityDefense':['depositRaid','commercialRaid','talentRaid'][Math.floor(g.month/4)%3],target:target.id};
    }
    if(g.opts.boardCalls==='required')p.response=defensive?'b':'a';
    if(validate(g,b,p)) delete p.bids;
    return validate(g,b,p)?{}:p;
  }
  function prepare(g,b,p,ctx) {
    b.income=metrics();
    b.income.projects=moneyCost(b,p);
    Markets43.prepare(g,b,p,ctx);
    Works.stage(b,p,ctx);
    b.policy=control(b,p);
    Treasury.init(g,b,p,ctx);
    const flow=flowOf(b,p);
    if(['borrow','repay'].includes(funding(p)))b.debt+=flow;
    else b.securities-=flow;
    b.cash+=flow;
    Treasury.mature(g,b,ctx);
    b.staff+=p.hire||0;
    if(p.hire<0&&p.world?.regional&&Object.values(p.world.regional).some(v=>v.move))ctx.log('Relocated '+(-p.hire)+' home bankers to regional teams at $6,000 per person.',b.id,'staff');
    else if(p.hire<0){b.rep=max(0,b.rep-1);ctx.log('Consolidated '+(-p.hire)+' positions. Severance cost '+money(-6000*p.hire)+'. Reputation fell one point.',b.id,'staff');}
    if(p.aid){
      b.cash+=aid(p);b.equity+=aid(p);b.controls.assistance++;b.controls.restrictions=6;
      ctx.log('Board contributed $250,000 in rescue capital. Six months of monitoring and a pause on new branches begin now.',b.id,'risk');
    }
    const closing=p.branch&&has(b,p.branch);
    Works.change(b,p);
    if(p.branch&&(closing||b.instantBuild))ctx.log(b.name+(closing?' closed an office in ':' opened a '+offices[p.office||'retail'].name.toLowerCase()+' in ')+district(g,p.branch).name+'.');
    if(p.refit){
      const {district:id,action}=p.refit;
      const desc=action==='close'?'closed':action==='expand'?'expanded to level 2':action==='repair'?'renovated':'converted to a '+offices[action].name.toLowerCase();
      ctx.log(district(g,id).name+' office '+desc+'.',b.id,'deal');
    }
    if(p.invest==='digital')b.digital=capability(b,p);
    if(p.invest==='training')b.training=min(10,b.training+1);
    if(p.invest==='marketing'){
      b.controls.ads={district:b.policy.focus,left:immediate.duration};
      ctx.log('Advertising began in '+district(g,b.policy.focus).name+'. Household appeal rises for three months.',b.id);
    }
    Council.prepare(b,p,ctx);
    const action=remedies[p.invest==='audit'?'audit':p.remedy];
    if(action){
      const cut=min(b.compliance,action.points);b.compliance-=cut;
      ctx.log(action.name+' lowered risk by '+cut+' before the monthly controls review.',b.id,'risk');
    }
    if(g.opts.divisions){Commerce46.prepare(g,b,p);Specialists46.prepare(g,b,p)}
    if(g.opts.nation)Nation.prepare(g,b,p);
    if(g.opts.scale)Scale48.prepare(g,b,p);
    if(g.opts.world)World49.prepare(g,b,p,ctx);
    People.prepare(g,b,p,ctx);Strategy.prepare(g,b,p,ctx);Products.prepare(g,b,p,ctx);
    if(g.opts.boomtowns){Development.prepare(g,b,p);Payments44.prepare(g,b,p,ctx);Street.prepare(g,b,p)}
    const w=p.workout;
    if(w){
      const l=g.loans.find(l=>l.id===w.loan),c=company(g,l.company);
      if(w.action==='extend'){l.term=min(120,l.term+12);l.arrears=max(0,l.arrears-1);l.rate=max(1,l.rate-.5)}
      if(w.action==='collateral'){l.collateral=min(l.principal,round(l.collateral+l.principal*.15));c.risk=min(100,c.risk+3)}
      if(w.action==='collect')l.collect=true;
      ctx.log(c.name+' loan review recorded. New term '+l.term+' months, collateral '+money(l.collateral)+'.',b.id);
    }
  }

  function lendingRoom(b,cost,pol=b.policy){
    return {cash:max(0,floor(b.cash-cost-ratioReserve(b,pol))),
      capital:max(0,floor((b.equity-cost)/.08-b.loans-.2*b.securities))};
  }
  function funds(b) {
    const room=lendingRoom(b,b.income.projects);
    return min(room.cash,room.capital);
  }
  function reach(b,c) {
    return b.rep*.29+b.digital*immediate.bid+Works.appeal(b,c.district,'commercial')+(People.effects(b).bid||0)+(b.policy.focus===c.district?8:0)+b.training+Strategy.effects(b).commercial+(People.effects(b).offices[c.district]||0)*10;
  }
  function bidOf(p,c,k) {return p.bids?.find(q=>q.company===c.id&&q.service===k)}
  function reserveServices(g,orders,capacity,ctx,only){
    // Give the next available slot to a client who missed service, rotating ties.
    for(const c of g.world?Links49.ordered(g):g.companies)if(c.status!=='Closed')for(const k of SERVICES){
      const bid=c[k];
      if(only&&bid!==only)continue;
      if(k==='treasury'&&bid===undefined)continue;
      if(bid&&bidOf(orders[bid]||{},c,k)?.leave){
        (c.decline??={})[k]=bid;
      }
      const covered=capacity[bid]>0;
      if(covered)capacity[bid]--;
      c.misses[k]=covered||!bid?0:c.misses[k]+1;
      if(c.misses[k]===1||c.misses[k]===2){
        ctx.log(c.name+' missed '+k+' coverage '+c.misses[k]+'/3. '+(c.misses[k]===2?'Restore service next month to keep the contract.':'Assign more service staff.'),bid,'risk');
      }else if(c.misses[k]>=3){
        ctx.log(c.name+' ended its '+k+' contract after three missed service periods.',bid,'risk');
        c[k]=null;c.misses[k]=0;
      }
    }
  }
  function auctions(g,banks,orders,room,ctx,forecasts) {
    const holds={},slots={},capacity={},delegatedCash={},reserved={};
    const street=Street.enabled(g),selection={},manualOnly={};
    // Main Street has its own bid ledger. Earlier rules need only a private
    // tally of actual bidders, never rejected applications or skipped offers.
    function recordBid(b,c,service,won,why){
      if(street)return Street.result(b,c,service,won,why);
      const report=forecasts[b.id];
      if(!report)return;
      const bids=report.bids??={won:0,lost:0};
      bids[won?'won':'lost']++;
    }
    for(const b of banks){
      const p=orders[b.id];
      delegatedCash[b.id]=b.policy.commercialBudget??5000000;
      holds[b.id]=sum(p.bids||[],o=>o.service==='loan'?o.amount:0);
      slots[b.id]=loanSlots(b)-(p.bids||[]).filter(o=>o.service==='loan'&&o.amount>0).length;
      capacity[b.id]=max(0,serviceSlots(b)-Products.serviceCost(g,b));
      reserved[b.id]=People.pitches(g,b,p);
      if(street){
        const routine=Street.protect(b,p,room[b.id]);
        // Explicit offers may use the cash cushion, subject to statutory limits.
        room[b.id]=min(room[b.id],max(routine,holds[b.id]));
        manualOnly[b.id]=room[b.id]-routine;
      }
    }
    // Reserve the executive's explicit commitments before delegated projects.
    if(g.opts.boomtowns&&!g.world)Development.award(g,banks,orders,ctx,{room,slots,holds,delegatedCash,reach,createLoan});
    reserveServices(g,orders,capacity,ctx);
    if(street)for(const b of banks){
      const k=b.id;
      selection[k]=Street.shortlist(g,b,orders[k],slots[k],delegatedCash[k],room[k]-holds[k],
        capacity[k]-max(reserved[k],b.policy.serviceReserve||0));
    }
    for(const c of g.companies)if(c.status!=='Closed'){
      const due=c.due<=g.month;
      for(const k of SERVICES){
        const old=c[k];
        const challenge=banks.some(b=>{const offer=bidOf(orders[b.id],c,k);return offer&&!offer.leave});
        if(k==='treasury'&&(!g.opts.advanced||!old&&!challenge&&(!due||g.month<2)))continue;
        if(k==='treasury'&&c.treasury===undefined){c.treasury=null;c.misses.treasury=0}
        for(const b of banks)if(bidOf(orders[b.id],c,k)&&!bidOf(orders[b.id],c,k).leave&&c.decline?.[k]===b.id)delete c.decline[k];
        if(!due&&old&&!challenge)continue;
        const choices=[];
        for(const b of banks){
          const retain=b.id===old, offer=bidOf(orders[b.id],c,k),manual=!!offer&&!offer.leave;
          if(due&&retain&&c.decline?.[k]===b.id)continue;
          if(street&&!manual&&!retain&&!selection[b.id].has(c.id+k))continue;
          if(street&&retain&&due&&!manual&&!orders[b.id].hold&&!Street.config(b).renew){
            (c.decline??={})[k]=b.id;
            Street.report(b,'skipped',c.name+' · '+k,'Automatic renewals off');continue;
          }
          // Routine wins must leave room for the executive's pending pitches.
          if(manual&&!retain)reserved[b.id]=max(0,reserved[b.id]-1);
          if(g.opts.boomtowns&&!retain&&!manual&&!Development.wantsService(g,b,c))continue;
          if(!retain&&!manual&&capacity[b.id]<=max(reserved[b.id],b.policy.serviceReserve||0))continue;
          if(k==='treasury'&&!retain&&!manual&&b.products.business!=='treasury')continue;
          if(!retain&&(!capacity[b.id]||!manual&&(!b.policy.autoService||old&&!due)))continue;
          const tier=offer?.price||(!retain&&selection[b.id]?.tiers?.[c.id+k])||(g.opts.boomtowns&&k==='merchant'&&(!retain||due)?Payments44.tier(b,orders[b.id]):null)||(retain?c.terms?.[k]:null)||'standard';
          const extra=(g.opts.advanced||g.opts.boomtowns&&k==='merchant')?(priority(c)==='Local support'&&Works.hasFrontOffice(b,c.district)?5:priority(c)==='Continuity'&&retain?4:priority(c)==='Digital service'?b.digital*immediate.priority:0)-(rates[tier]-1)*(priority(c)==='Price'?48:21):0;
          const priorityBonus=g.opts.boomtowns?Development.serviceBonus(b,c,k):0;
          const defense=street&&retain&&!manual&&!Street.paused(b,orders[b.id])&&Street.config(b).renew&&
             Street.serviceValue(b,c,k,tier).net>0?4:0;
          const score=extra+priorityBonus+defense+reach(b,c)+(retain?12:0)+(manual?19:0)-Number(retain)*c.misses[k]*9+
            (k==='deposit'?depositRate(b)*4:(Strategy.effects(b).serviceBid||0))+Products.contract(c,b,k,retain)+ctx.rng()*4;
          choices.push({b,score,manual,tier,retain,local:Works.hasFrontOffice(b,c.district)});
        }
        const winner=choices.sort((x,y)=>y.score-x.score)[0],best=winner?.b;
        for(const q of choices)recordBid(q.b,c,k,q.b===best,q.b===best?'':lostService(g,q,winner));
        if(best){
          (c.terms??={})[k]=winner.tier;
          if(best.id!==old||due){if(c.decline)delete c.decline[k]}
          if(g.opts.advanced){
            const journal=(best.private.clients??={})[c.id]??=[];
            journal.push({month:g.month,service:k,price:winner.tier,retained:best.id===old});
            if(journal.length>24)journal.shift();
          }
        }else if(due&&old&&c.decline?.[k]===old){
          if(!c.misses[k])capacity[old]++;
          c[k]=null;c.misses[k]=0;delete c.decline[k];
          ctx.log(c.name+' · '+k+' ended at your request.',old,'deal');
        }
        if(best&&old!==best.id){
          if(g.world&&old&&bank(g,old)?.active)Rivals49.note(g,bank(g,old),best.id,-4,'Lost '+c.name+' · '+k);
          if(old&&!c.misses[k])capacity[old]++;
          capacity[best.id]--;c[k]=best.id;c.misses[k]=0;
          ctx.log(c.name+' selected '+best.name+' for '+k+(old?' over '+bank(g,old)?.name:'')+'.',best.id,'deal');
          if(old)ctx.log(c.name+' switched '+k+' to '+best.name+'. Other contracts stand.',old,'deal');
        }
        for(const b of banks)if(b.id!==c[k]&&bidOf(orders[b.id],c,k)&&!bidOf(orders[b.id],c,k).leave)
          ctx.log(c.name+' '+k+' bid declined. '+(capacity[b.id]?'A competing relationship was stronger.':'No service capacity left.'),b.id,'deal');
      }
      if(due)c.due=g.month+5+floor(ctx.rng()*4);
      if(!c.request)continue;
      const bidders=[];let waits=false;
      for(const b of banks){
        const q=bidOf(orders[b.id],c,'loan');
        if(q)holds[b.id]-=q.amount;
        else if(street?!selection[b.id].has(c.id+'loan'):
              !slots[b.id]||c.request>delegatedCash[b.id]||c.request>b.policy.limit||c.risk>58||b.compliance>=80||capital(b)<9)continue;
        const amount=q?q.amount:c.request;
        if(!amount||amount>room[b.id]-holds[b.id])continue;
        const rate=q?.rate??(g.opts.scale?selection[b.id]?.rates?.[c.id]:null)??b.policy.loanRate;
        // A 4.8 company names its highest rate when it turns an offer down.
        if(g.opts.scale){
          const most=Street.ceilingFor(g,c);
          if(rate>most){
            if(q){
              // The company waits a month for a player's answer, once per request.
              if(!(b.private.counters?.[c.id]?.until>=g.month)&&g.players.some(z=>z.bank===b.id&&z.active))waits=true;
              (b.private.counters??={})[c.id]={rate:most,until:g.month+2};ctx.log(c.name+' will not pay '+rate+'%. Offer '+most+'% or less next month and it will favor you.',b.id,'deal')}
            Street.report(b,'lost',c.name+' · loan','Your '+rate+'% is above the '+most+'% it will pay');continue;
          }
        }
        const agreed=g.opts.scale&&b.private.counters?.[c.id]?.until>=g.month?30:0;
        const score=agreed+reach(b,c)+(c.deposit===b.id?8:0)+(q?7:0)+20*amount/c.request-5*rate+ctx.rng()*5;
        if(rate<=g.baseRate+9)bidders.push({b,amount,rate,score:score+(q?.term?(q.term-36)/12:0),term:q?.term||36,delegated:!q});
      }
      if(waits)continue;
      const won=bidders.sort((a,b)=>b.score-a.score)[0];
      for(const q of bidders)recordBid(q.b,c,'loan',q===won,q===won?'':lostLoan(g,q,won));
      for(const b of banks)if(bidOf(orders[b.id],c,'loan')?.amount>0&&b!==won?.b)
        ctx.log(c.name+' passed on your loan. '+(won?'It chose '+won.b.name+'.':'Pricing exceeded its budget.'),b.id,'deal');
      if(!won)continue;
      const {b,amount,rate,delegated}=won;
      if(delegated){slots[b.id]--;delegatedCash[b.id]-=amount}
      room[b.id]-=amount;
      if(g.opts.scale){
        if(b.private.counters)delete b.private.counters[c.id];
        if(c.need==='refinance'&&refinance(g,banks,b,c,amount,rate,won.term,ctx))continue;
      }
      const made=createLoan(g,b,c,amount,rate,won.term);
      if(g.opts.scale&&c.need==='line'){made.line=true;made.term=12;const fee=round(amount*.0075);c.cash+=amount-fee;b.income.fees+=fee;c.request=0;ctx.log(c.name+' opened a '+money(amount)+' credit line at '+rate+'%.',b.id,'deal');continue}
      c.request-=amount;
      c.project+=amount;c.status='Expanding';
      const supplier=company(g,c.supplier);
      if(supplier&&supplier.status!=='Closed'){
        // The supplier fills an order and pays outside producers for its inputs.
        supplier.bonus+=amount;
        supplier.cash+=amount-round(amount*.84);
      }
      ctx.log(b.name+' funded '+money(amount)+' for '+c.name+(c.request?' in stages':'')+'. '+(supplier?.status!=='Closed'?supplier.name+' gained an order.':'External supplier selected.'),null,'deal');
      ctx.log((delegated?'Within manager authority. ':'Executive offer. ')+c.name+' will repay at '+rate+'% over '+won.term+' months.',b.id,'deal');
    }
    // Restore the cushion even when a company rejected a direct offer.
    if(street)for(const b of banks)room[b.id]=max(0,room[b.id]-manualOnly[b.id]);
    return delegatedCash;
  }
  // Plain reasons for a lost bid. They use only what the client would tell you.
  function lostService(g,q,won){
    if(!g.opts.scale||!won)return '';
    if(won.retain)return won.b.name+' already serves it. Loyalty is worth 12 points';
    if(rates[won.tier]<rates[q.tier])return won.b.name+' charged less';
    if(won.manual&&!q.manual)return won.b.name+' made a personal offer';
    if(won.local&&!q.local)return won.b.name+' has an office nearby';
    return won.b.name+' is better known here. Your bid was '+max(1,round(won.score-q.score))+' points short';
  }
  function lostLoan(g,q,won){
    if(!g.opts.scale||!won)return '';
    if(won.rate<q.rate)return won.b.name+' offered '+won.rate+'%. You offered '+q.rate+'%';
    return won.b.name+' has a stronger relationship. Your bid was '+max(1,round(won.score-q.score))+' points short';
  }
  // The new lender pays off the old loan. The company's own cash does not move.
  function refinance(g,banks,b,c,amount,rate,term,ctx){
    const old=g.loans.find(l=>l.id===c.refinance&&l.company===c.id);
    c.request=0;delete c.need;delete c.refinance;
    if(!old||amount<old.principal)return true;
    if(old.bank===b.id){old.rate=rate;old.term=term;ctx.log(c.name+' kept its loan with you at a new rate of '+rate+'%.',b.id,'deal');return true}
    const last=bank(g,old.bank),paid=old.principal;
    createLoan(g,b,c,paid,rate,term);
    Products.track(last,0,{principal:paid});
    g.loans=g.loans.filter(l=>l!==old);
    ctx.log(c.name+' moved its '+money(paid)+' loan from '+last.name+' at '+rate+'%.',b.id,'deal');
    ctx.log(c.name+' refinanced with '+b.name+' and repaid your '+money(paid)+' loan early.',last.id,'deal');
    return true;
  }
  // Credit lines pay interest only. They renew each year while the firm is healthy.
  const due=l=>l.line?l.term>1?0:l.principal:Math.ceil(l.principal/max(l.term,1));
  const needs={term:'Term loan',line:'Credit line',refinance:'Refinancing'};
  function firms(g,ctx) {
    const slump=g.world?World49.slump(g.world):g.phase==='Downturn', impact={},receipts={};
    // Adjacent cities share demand. A stronger project can divert sales
    // from a competitor while increasing the size of the whole market.
    const competition={};
    for(const sector of [...SECTORS,...SECONDARY]){
      const firms=g.companies.filter(c=>c.sector===sector&&c.status!=='Closed');
      const bids=firms.map(c=>clamp(1+c.project/max(1,c.baseJobs*50000)-c.risk*.003,.55,1.6));
      const pool=sum(bids);
      for(const [i,c] of firms.entries())competition[c.id]=bids[i]*firms.length/pool;
    }
    if(!g.world&&g.month%18===4) {
      const pool=g.companies.filter(c=>c.status!=='Closed');
      g.shockTarget=g.month===4?'c3':pool[floor(ctx.rng()*pool.length)]?.id||null;
    }
    for(const d of g.districts){impact[d.id]=0;d.jobs=0}
    for(const c of g.companies)if(c.status!=='Closed'){
      const incoming=c.bonus;
      if(!g.world&&g.month%18===4&&c.id===g.shockTarget){
        c.shock=2;
        ctx.log(c.name+' lost a key order. Fewer shifts put nearby suppliers and households at risk.',null,'risk');
      }
      const shock=c.shock>0;
      if(shock)c.shock--;
      const before=c.employees;
      c.age++;
      c.status=c.project>10000||incoming?'Expanding':c.risk>60?'Watch':'Trading';
      const normal=max(4,c.baseJobs+floor(c.project/70000));
      const actual=max(1,round(normal*(shock?.57:g.world?1-.11*slump:slump?.89:1)+incoming/62000));
      c.employees+=clamp(actual-c.employees,-max(1,round(before*.25)),5);
      if(c.employees<before)impact[c.district]+=before-c.employees;
      if((incoming||shock||c.project>20000)&&absChange(before,c.employees)>=2)
        ctx.log(c.name+' '+(before<c.employees?'added ':'cut ')+absChange(before,c.employees)+' jobs following '+(shock?'an order loss.':incoming?'a supplier order.':before<c.employees?'expansion.':'a demand slowdown.'),null,'jobs');
      const wageCost=c.employees*4300;
      const sales=round(c.employees*8400*(.93+ctx.rng()*.14)*(shock?.62:g.world?clamp(.48+.52*World49.district(g,c.district).demand/100-.09*slump,.76,1.12):slump?.90:g.phase==='Expansion'?1.04:1)
        *(g.world?Events49.sales(g,c):1)*(.75+.25*competition[c.id]));
      const purchase=round(sales*.08),supplier=company(g,c.supplier);
      if(supplier&&supplier.status!=='Closed')receipts[supplier.id]=(receipts[supplier.id]||0)+purchase;
      c.revenue=sales+incoming;c.bonus=0;
      c.project=round(c.project*.97);
      const operating=sales-wageCost-purchase-round(c.employees*2460+c.baseJobs*550);
      c.cash=max(0,c.cash+operating);
      for(const k of SERVICES){
        // Merchant fees clear across banks once every issuer has closed.
        if(g.opts.boomtowns&&k==='merchant')continue;
        const provider=bank(g,c[k]);
        if(!provider?.active||c.misses[k])continue;
        const billed=round(fees(c,k)*Strategy.effects(provider).fees*(People.effects(provider).fees??1));
        const fee=min(c.cash,billed);
        if(g.opts.advanced&&fee<billed){
          const inv=provider.private.invoices??=[];
          inv.push({id:c.id,k,month:g.month,amount:billed-fee});
          ctx.log(c.name+' owes '+money(billed-fee)+' for '+k+'.',provider.id,'deal');
        }
        c.cash-=fee;provider.income.fees+=fee;
      }
      if(g.opts.scale){
        const owed=g.loans.filter(l=>l.company===c.id),n=Number(c.id.slice(1));
        if(c.need==='refinance'&&c.request&&!owed.some(l=>l.id===c.refinance)){c.request=0;delete c.need;delete c.refinance}
        if(g.month>=c.askAgain&&!c.request&&c.risk<62){
          const dear=owed.filter(l=>!l.line&&l.term>8&&!l.arrears&&l.principal>=40000&&l.rate>=g.baseRate+4.5).sort((a,z)=>z.rate-a.rate)[0];
          if(dear&&(g.month+n)%3===0){c.need='refinance';c.refinance=dear.id;c.request=dear.principal}
          else if(owed.length<3){
            c.need=!owed.some(l=>l.line)&&(c.cash<wageCost*1.6||(g.month+n)%4===1)?'line':'term';
            const size=c.need==='line'?c.employees*3600:c.employees*8200;
            c.request=round(clamp(size,60000,1500000)/10000)*10000;
          }
          c.askAgain=g.month+5+(n+g.month)%3;
        }
      }else if(g.month>=c.askAgain&&!c.request&&c.risk<60&&g.loans.filter(l=>l.company===c.id).length<2) {
        c.request=round(clamp(c.employees*4600,60000,550000)/10000)*10000;
        c.askAgain=g.month+15;
      }
      c.cash=min(c.cash,max(120000,c.baseJobs*27500)); // excess distributed to outside owners
      c.shortage=c.cash<wageCost*.17?c.shortage+1:max(0,c.shortage-1);
      c.risk=clamp(round(.75*c.risk+.25*(21+(g.world?21*slump:slump?21:0)+(shock?55:0)+max(0,(wageCost-c.cash)/max(1,wageCost))*63)),4,100);
      if(c.shortage>=3){
        c.status='Closed';impact[c.district]+=c.employees;c.employees=0;c.request=0;
        c.cash=0;c.deposit=c.payroll=c.merchant=c.treasury=null;
        ctx.log(c.name+' closed after three payroll shortfalls. Nearby workers and creditors face losses.',null,'risk');
      }
      district(g,c.district).jobs+=c.employees;
    }
    for(const c of g.companies)if(c.status!=='Closed'){
      const order=receipts[c.id]||0;
      c.revenue+=order;c.cash+=round(order*.16);
    }
    for(const d of g.districts)d.stress=clamp(round(d.stress*.62+impact[d.id]*1.4),0,100);
  }
  const absChange=(a,b)=>Math.abs(a-b);

  function payments(g,ctx) {
    for(const b of g.banks)if(b.active&&b.private.invoices){
      b.private.invoices=b.private.invoices.filter(i=>{
        if(i.month===g.month)return true;
        const c=company(g,i.id),paid=min(c.cash,i.amount);
        c.cash-=paid;b.income.fees+=paid;i.amount-=paid;
        if(paid)ctx.log(c.name+' paid '+money(paid)+' in overdue service fees.',b.id,'deal');
        if(i.amount&&(g.month-i.month>=3||c.status==='Closed')){ctx.log('Closed unpaid invoice for '+money(i.amount)+' from '+c.name+'. No revenue was booked.',b.id,'risk');return false}
        return i.amount>0;
      });
    }
    for(const l of g.loans) {
      const b=bank(g,l.bank),c=company(g,l.company);
      if(!b?.active||l.opened===g.month)continue;
      // A healthy line renews for another year. A weak one turns into a three-year loan.
      if(l.line&&l.term<=1&&!l.arrears){
        if(c.status!=='Closed'&&c.risk<62&&!b.distress){l.term=13;ctx.log(c.name+' renewed its '+money(l.principal)+' credit line.',b.id,'deal')}
        else{delete l.line;l.term=36;ctx.log(c.name+' could not renew its credit line. It now repays over 36 months.',b.id,'risk')}
      }
      const interest=(l.unpaid||0)+(l.arrears>=2?0:round(l.principal*l.rate/1200));
      const principal=min(l.principal,(l.pastDue||0)+(l.line?0:Math.ceil(max(0,l.principal-(l.pastDue||0))/max(1,l.term)))*(l.collect?2:1));
      const cannotPay=c.cash<interest+principal||c.status==='Closed';
      if(cannotPay){
        l.arrears++;
        if(g.opts.advanced&&c.status!=='Closed'){
          const fee=min(c.cash,interest),draw=min(c.cash-fee,principal);
          c.cash-=fee+draw;b.income.interest+=fee;l.principal-=draw;
          l.unpaid=interest-fee;l.pastDue=principal-draw;l.term=max(1,l.term-1);
          l.collateral=min(l.collateral,l.principal);Products.track(b,0,{principal:draw});
          if(fee+draw)ctx.log(c.name+' paid '+money(fee+draw)+' in part. '+money(l.unpaid+l.pastDue)+' overdue.',b.id,'risk');
        }
        ctx.log(c.name+' missed loan payment '+l.arrears+'/3. Review repayment terms or collateral.',b.id,'risk');
        if(l.arrears>=3||c.status==='Closed'){
          const recovery=round(min(l.principal,l.collateral)*(g.world?.housing?clamp(.8*g.world.housing/100-.22*World49.slump(g.world),.24,.95):g.phase==='Downturn'?.58:.8));
          b.income.losses+=l.principal-recovery;
          ctx.log(c.name+' defaulted. Recovered '+money(recovery)+' on '+money(l.principal)+' outstanding.',b.id,'risk');
          l.principal=0;
        }
      }else{
        l.arrears=0;l.unpaid=l.pastDue=0;l.term--;l.collect=false;
        c.cash-=interest+principal;l.principal-=principal;Products.track(b,0,{principal});b.income.interest+=interest;
        l.collateral=min(l.collateral,l.principal);
        if(!l.principal)ctx.log(c.name+' has repaid the loan in full.',b.id,'deal');
      }
    }
    g.loans=g.loans.filter(l=>l.principal>0);
  }

  // Settlement and the planner use the same response to a change in our offer.
  function intakeWeight(g,d,b,pressure=0){
    const pol=b.policy,st=Strategy.effects(b),team=People.effects(b);
    const served=b.staff>0;
    const localBonus=Works.appeal(b,d.id,'retail');
    const ad=b.controls.ads?.district===d.id||b.controls.campaign?.district===d.id ? immediate.ad : 0;
    const specialty=st.retail+team.retail+(team.offices[d.id]||0)+Products.affinity(d,b);
    const affinity=max(.15,1+(b.digital-48)*immediate.household+(b.rep-65)*.007 +localBonus+ad+Markets43.bonus(g,d,b)+specialty+
      (pol.focus===d.id?.46:0)+(pol.depositRate-2)*.13+b.training*immediate.training);
    const cap=capital(b),reachLimit=cap<2?.15:cap<4?.35:cap<6?.6:1;
    const appeal=(g.world?Links49.savings(g,b)**3*(1+(b.trust-70)*.01+(b.private.world.flight||0)/50):1)*reachLimit*100*affinity*affinity*Strategy.localAppeal(g,d,b)*(1+(b.response?.appeal||0)/100);
    return served?max(1,appeal*(1-pressure*4)):0;
  }

  function retail(g,banks,room,ctx,used={},pooled={}) {
    const slump=g.world?World49.slump(g.world):g.phase==='Downturn';
    const pressure={};
    for(const b of banks){
      const run=g.world?Events49.pressure(b)>0:(b.rep<43||b.distress||b.compliance>77)&&ctx.rng()<(b.distress?.44:.20);
      pressure[b.id]=g.world?Events49.pressure(b):run?.19:0;
      if(run)ctx.log('Withdrawals accelerated at '+b.name+' as confidence fell.',null,'risk');
    }
    for(const d of g.districts){
      const opening=sum(Object.values(d.households));
      const exits=[],moneyOut=[],weights=[];
      for(const b of banks) {
        const id=b.id;
        const accounts=d.households[id]||0;
        const out=Strategy.departures(g,d,b,{},pressure[id]);
        const outCash=accounts?round(Products.liquid(d,b)*out/accounts):0;
        exits.push(out);moneyOut.push(outCash);
        weights.push(intakeWeight(g,d,b,pressure[id]));
      }
      const entrants=sum(weights)>0?min(max(0,d.population-opening),round(max(0,d.population-opening)*.021*Strategy.cityDemand(g,d))):0;
      const intake=divide(sum(exits)+entrants,weights);
      const balances=divide(sum(moneyOut)+entrants*6800,intake.map((n,i)=>n*Products.weight(d,banks[i])));
      Products.onboard?.(g,d,banks,intake,balances,ctx,exits);
      const requests=[];
      for(const [i,b] of banks.entries()) {
        const id=b.id;
        Markets43.track(g,d,b,intake[i],balances[i]);
        const old=d.deposits[id]||0;
        const accounts=d.households[id]=(d.households[id]||0)+intake[i]-exits[i];
        d.deposits[id]=max(0,old+balances[i]-moneyOut[i]+(g.world?round(old*clamp((b.policy.depositRate-Links49.market(g))*.006,-.022,.005)):0));
        const cycle=runBook(g,d,b,slump);Products.track(b,moneyOut[i],cycle,d);
        b.income.fees+=round(accounts*5);b.income.interest+=cycle.interest;b.income.losses+=cycle.loss;
        d.loans[id]=cycle.remaining;
        b.private.book[d.id]=cycle.next;
        requests.push(Products.loanDemand(g,d,b,d.loans[id]));
      }
      d.demand=requests;
    }
    for(const [i,b] of banks.entries()) {
      const asks=g.districts.map(d=>d.demand[i]);
      const activeOriginations=g.loans.filter(l=>l.opened===g.month&&l.bank===b.id).length;
      fundRetail(g,b,asks,room[b.id],activeOriginations+(used?.[b.id]||0),pooled[b.id]||0);
    }
    for(const d of g.districts)delete d.demand;
  }


  function fundRetail(g,b,asks,room,committed,small,stress=1) {
      if(g.opts.nation&&Nation.remoteDebt(b))Nation.collect(g,b,People.effects(b).loss*Strategy.effects(b).loss*Strategy.credit(g)*(1+(b.response?.loss||0)/100),stress);
      const slots=loanSlots(b);
      const remainingSlots=max(0,slots-committed);
      // Cards compete with ordinary applications for the same underwriting,
      // liquidity and capital. A full card limit leaves room for term loans.
      const cards=g.opts.boomtowns===true?Products.cardDemand(b):0;
      const loans=sum(asks),requested=loans+cards;
      const fundable=min(requested,room,b.policy.retailBudget??5000000);
      const amount=min(fundable,max(0,round(remainingSlots*210000)-small));
      // Only count demand that extra processing capacity could actually have served.
      b.private.processing={month:g.month,slots,committed,requested:requested+small,amount:amount+small,unprocessed:fundable-amount};
      const financed=cards?divide(amount,[cards,loans])[0]:0;
      const allowed=divide(amount-financed,asks);
      const weights=b.products.cardMonth.weights;
      const remote=g.opts.nation?Nation.fund(g,b,financed):0;
      const credit=financed?divide(financed-remote,sum(weights)?weights:g.districts.map(()=>1)):[];
      for(const [j,d] of g.districts.entries()){
        const advance=allowed[j]+(credit[j]||0);
        d.loans[b.id]+=advance;
        if(advance)addBook(b.private.book[d.id],Products.originate(g,d,b,advance,credit[j]||0));
      }
      return amount;
  }

  // Cash and capital left for the national divisions once home lending,
  // customer withdrawals and this month's known bills are counted.
  function nationalRoom(g,b){
    const deposits=Nation.balance(b)+Scale48.deposits(b)+sum(g.companies,c=>c.deposit===b.id?c.cash:0)+sum(g.districts,d=>(d.deposits[b.id]||0)+(d.small?.balances[b.id]||0));
    const loans=Nation.remoteDebt(b)+Scale48.loans(b)+sum(g.districts,d=>d.loans[b.id]||0)+sum(g.loans,l=>l.bank===b.id?l.principal:0);
    const st=Strategy.effects(b),prod=Products.effects(g,b),x=b.income;
    const pending=cashInterest(g,b.cash)+prod.fees+b.securities*g.baseRate/1200-payroll(b)-overhead(b)*st.overhead*(People.effects(b).overhead??1)-prod.overhead-b.deposits*b.policy.depositRate/1200-Recovery.interest(g,b)/1200-prod.funding;
    const gain=profit(x)+pending;
    return {cash:b.cash+deposits-b.deposits-(loans-b.loans)+gain-ratioReserve({deposits},b.policy)-Street.config(b,{}).cushion,
      capital:(b.equity+gain)/.085-loans-.2*b.securities};
  }
  function settleBank(g,b,ctx,p) {
    const opening={deposits:b.deposits,loans:b.loans,equity:b.equity};
    const pol=b.policy,x=b.income;
    const r=riskReport(g,b),{delta}=r,record=b.controls;
    b.compliance=r.next;
    if(record.campaign&&--record.campaign.left<=0)delete record.campaign;
    if(record.ads&&--record.ads.left<=0)delete record.ads;
    record.losses+=x.losses;
    record.attention=clamp(record.attention+((b.products?.mix?.[2]||0)>=40?1:0)+(r.next>=55?5:r.next>=40?2:-2),0,100);
    if(record.restrictions>0){x.overhead+=8000;record.restrictions--}
    if(g.month%6===0){
      record.exams++;
      const fine=b.compliance>=55?12000:0;
      record.fines+=fine;record.history.push({month:g.month,risk:b.compliance,fine});
      record.history=record.history.slice(-6);
      if(fine){
        x.overhead+=12000;
        ctx.log('Examination found control gaps. A $12,000 assessment applies. Add operating staff or commission an audit.',b.id,'risk');
        b.rep=max(0,b.rep-6);
      }else ctx.log('Examination complete. Your operations team passed its review.',b.id);
    }else if(delta>0&&b.compliance>=45)
      ctx.log('Risk is rising. Reserve staff for controls, reduce industry concentration or order an audit.',b.id,'risk');
    const misses=sum(g.companies,c=>sum(SERVICES,k=>c[k]===b.id&&c.misses[k]>0?1:0));
    b.rep=clamp(b.rep+(misses?-min(7,misses):b.compliance<45&&b.rep<87&&b.staff?1:0),0,100);
    // Customers talk about a rate far below the market. This stops at 40 points.
    if(g.opts.scale&&g.baseRate-3-pol.depositRate>0&&b.rep>40)b.rep=max(40,b.rep-min(3,Math.ceil(g.baseRate-3-pol.depositRate)));
    const st=Strategy.effects(b),prod=Products.effects(g,b);
    if(g.opts.divisions)b.private.adviceReport={month:g.month,fees:prod.wealthFees,cost:prod.wealthCost,net:prod.wealthFees-prod.wealthCost};
    x.fees+=prod.fees+(b.response?.savings||0);
    x.payroll=payroll(b);
    x.overhead+=round(overhead(b)*st.overhead*(People.effects(b).overhead??1))+prod.overhead;
    // Difficulty changes rival costs openly. It never changes a rule or a dice roll.
    if(g.opts.scale&&!g.world&&!g.players.some(z=>z.active&&z.bank===b.id)){
      // Rivals no longer pay for an investment firm out of their own deposits. Standard offsets that gain.
      const lean=(rivalCost[g.opts.difficulty]??1)*(g.opts.scale&&g.opts.difficulty==='standard'?1.03:1);
      x.payroll=round(x.payroll*lean);x.overhead=round(x.overhead*lean);
    }
    x.interest+=round(b.securities*g.baseRate/1200+Treasury.delta(b,g.baseRate));
    if(g.opts.scale)x.interest+=cashInterest(g,b.cash);
    x.funding=round((b.deposits*pol.depositRate+Recovery.interest(g,b))/1200)+prod.funding;
    b.profit=profit(x);b.earnings+=b.profit;
    // A loan draw consumes cash, payment restores principal, and a write-off
    // lowers the asset and equity together. Unrelated principal never earns fees.
    rebalance(g,b);
    b.cash+=(b.deposits-opening.deposits)+b.profit-(b.loans-opening.loans);
    b.equity=opening.equity+b.profit;
    Recovery.close(g,b,p,ctx);
    const minimum=ratioReserve(b,pol);
    if(b.cash<minimum&&pol.autoTreasury&&b.securities&&pol.treasuryBudget!==0){
      const sold=min(minimum-b.cash,b.securities,pol.treasuryBudget??5000000);
      const realized=Treasury.sale(g,b,sold,true);
      x.interest+=realized;b.profit+=realized;b.earnings+=realized;b.equity+=realized;
      b.securities-=sold;b.cash+=sold+realized;
      if(realized)ctx.log('Selling fixed holdings changed profit by '+money(realized)+'.',b.id,'funding');
      ctx.log('Treasury sold '+money(sold)+' of securities to restore cash reserves.',b.id);
    }
    if(b.cash<0||(b.cash<minimum&&pol.autoTreasury)){
      const emergency=max(-b.cash,min(debtLimit(b),minimum-b.cash));
      if(emergency>0){
        b.cash+=emergency;b.debt+=emergency;
        ctx.log('Emergency funding of '+money(emergency)+' covered the shortfall. Funding costs rise next month.',b.id,'risk');
      }
    }
    if(g.opts.scale){
      const move=Treasury.steer(g,b,b,minimum,{},ctx);
      b.cash-=move;b.securities+=move;
    }
    Recovery.check(g,b,ctx);
    const ratio=capital(b);
    if(b.cash<minimum||ratio<10)ctx.log('Capital or liquidity is tight. Review growth, branches and borrowing before adding exposure.',b.id,'risk');
    const reasons=distressReasons(b,ratio);
    if(reasons.length){
      b.distress++;
      ctx.log('Distress warning · '+reasons.join(', ')+'.',b.id,'risk');
      ctx.log(b.name+' has a distress warning ('+b.distress+'/3). Restore capital, funding or controls before receivership.',null,'risk');
    }else b.distress=0;
    if(b.equity!==b.cash+b.securities+b.loans-b.deposits-b.debt)throw Error('Balance sheet mismatch for '+b.id);
  }
  function aiPlan(g,b){
    return g.world?Rivals49.plan(g,b,automaticPlan):automaticPlan(g,b);
  }
  function automaticPlan(g,b){
    const proposal=Managers.ai(g,b,ai(g,b));
    const plan=g.opts.boomtowns?Payments44.ai(g,b,proposal):proposal;
    const wide=g.opts.nation?Nation.ai(g,b,plan):plan;
    const base=g.opts.scale?Scale48.ai(g,b,wide):wide;
    return g.world?World49.ai(g,b,base):base;
  }
  function step(g,plans,ctx,forecasts={}) {
    const banks=g.banks.filter(b=>b.active);
    const orders={},room={},brands={};
    Strategy.setClimate(g,ctx);
    const managed={};
    const opening=Street.enabled(g)?Object.fromEntries(g.districts.map(d=>[d.id,Street.market(g,d)])):null;
    for(const b of banks){
      const input=plans[b.id]||{};
      managed[b.id]=input.ai?{plan:aiPlan(g,b),results:[]}:Managers.propose(g,b,input);
      orders[b.id]=managed[b.id].plan;
    }
    // Affiliate bids use opening information, before the first bank
    // applies its draft or companies receive this month's payments.
    if(g.opts.divisions)for(const b of banks)brands[b.id]=Affiliates46.proposals(g,b,orders[b.id]);
    for(const b of banks) {
      const p=orders[b.id],err=validate(g,b,p);
      if(err)throw Error(b.name+' · '+err);
      if(g.players.some(x=>x.active&&x.bank===b.id))managed[b.id].receipt=Managers.receipt(g,b,p,ctx,forecasts[b.id]);
      Managers.record(g,b,p,managed[b.id].results,ctx);
      prepare(g,b,p,ctx);room[b.id]=funds(b);
    }
    if(g.world)Events49.relocate(g,banks,ctx);
    if(g.opts.boomtowns)Development.progress(g,ctx);
    if(Street.enabled(g))for(const c of g.companies)c.localPricing=true;
    const budget=auctions(g,banks,orders,room,ctx,forecasts),street=Street.enabled(g);
    Council.competition(g,banks,orders,ctx);
    if(g.world)Events49.flight(g,banks,ctx);
    firms(g,ctx);
    if(street)Street.tradeMonth(g,banks,orders,ctx,opening);
    Markets43.grow(g,ctx);
    Products.serve(g,banks,ctx);
    payments(g,ctx);
    if(g.world)Towns49.expand(g,banks,ctx);
    const localCredit={};
    if(street)for(const b of banks)localCredit[b.id]=Street.local(g,b,orders[b.id],room,budget[b.id]);
    const slots=Opportunities.settle(g,banks,orders,ctx,room)||{};
    if(street)for(const b of banks)if(slots[b.id])budget[b.id]-=localCredit[b.id];
    const allocation=street?Street.allocate(g,banks,orders,room,slots,budget,opening):null;
    retail(g,banks,room,ctx,slots,allocation?.work);
    if(street)Street.post(g,banks,allocation);
    Opportunities.fund?.(g,banks,orders,ctx,slots);
    function closeProducts(b){Markets43.finish(g,b,ctx);Products.finish(g,b,ctx)}
    if(g.opts.boomtowns){
      banks.forEach(closeProducts);
      Payments44.settle(g,banks,ctx);
      if(g.opts.divisions)Affiliates46.award(g,banks,brands,ctx);
      if(street)Street.finish(g,banks,ctx);
      if(g.opts.nation)Nation.settle(g,banks,orders,ctx);
      if(g.world)Bids49.settle(g,banks,ctx);
      if(g.opts.scale)Scale48.settle(g,banks,b=>nationalRoom(g,b),ctx);
    }
    for(const b of banks){
      if(!g.opts.boomtowns)closeProducts(b);
      settleBank(g,b,ctx,orders[b.id]);People.finish(g,b,ctx);Council.finish(g,b,orders[b.id]);Strategy.finish(g,b,ctx);Works.age(b);Works.finish(g,b,ctx);managed[b.id].receipt?.();
    }
    if(g.world)World49.advance(g,banks,ctx);
  }
  root.Econ={needs,dueOn:due,cashRate,priority,cashInterest,rivalCost,nationalRoom,funding,flowOf,debtLimit,WIDE,immediate,digitalPreview,reserveServices,intakeWeight,prepare,settleBank,fundRetail,createLoan,lendingRoom,ratioReserve,divide,names:RIVALS,fees,priority,rates,moneyCost,aiPlan,sitePlan,siteCost,siteMonthly,impact,office,offices,branchPrice,upgrade,control,loanSlots,serviceSlots,payroll,assistance,riskReport,remedies,init,step,makeBank,quote,transfer,validate,forecast,trainingPreview,distressReasons,capital,runway};
})(globalThis);
