/* 4.7 · National markets. A campaign stores only real managed offices,
   external card cohorts and awarded contracts. Geography, opportunities and
   economic cycles are derived from the public seed, independent of seat order.
   National deposits, fees, loan principal and losses use the bank ledger. */
(function(root){
'use strict';
const {states,cities}=Atlas47;
const {round,min,max,floor,ceil}=Math;
const sum=(xs,f=x=>x)=>xs.reduce((n,x)=>n+f(x),0);
const bound=(x,a,b)=>max(a,min(b,x));
const amount=(x,top)=>Number.isSafeInteger(x)&&x>=0&&x<=top;
const valid=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const only=(x,keys)=>record(x)&&Object.keys(x).every(k=>keys.includes(k));
const cash=x=>'$'+round(x).toLocaleString('en-US');
const enabled=g=>g?.opts?.nation===true&&Commerce46.enabled(g);
const parts=['Northside','Downtown','University District','Industrial Corridor','Suburban Growth Belt','County Seat'];
const townParts=['Old Town','Main Street','School Hill','Mill Road','Farm Belt','Town Square'];
const districtNames=city=>city.small?townParts:parts;
const regions=[
 ['Pacific','Technology','Cloudline Systems',108,101],
 ['Mountain West','Energy','Summit Fuel',94,111],
 ['Great Lakes','Manufacturing','Foundry Supply',99,115],
 ['Northeast','Finance','Crown Hotels',111,120],
 ['Heartland','Agriculture','Harvest Foods',92,97],
 ['Southwest','Trade','Trailway Freight',100,114],
 ['Southeast','Universities','Scholars Union',104,98],
 ['Lower South','Tourism','Pelican Air',115,102]
].map(([name,sector,brand,card,commerce],id)=>({id,name,sector,brand,card,commerce,states:states.filter(s=>s.region===id)}));
const defaultTown=35;
const hometown=o=>cities[o?.hometown]||cities[defaultTown];
function local(o){
 const town=hometown(o),list=states[town.state].cities;
 return [town,...list.filter(x=>x!==town)].slice(0,o.cities||1);
}
function towns(g){
 const o=g?.opts||g;
 return o?.nation?local(o).map(t=>t.name):BW.cities;
}
const home=(g,city)=>local(g.opts).findIndex(t=>t.id===city);
const stateFor=site=>states[floor(site/30)];
const cityFor=site=>cities[floor(site/6)];
const loc=site=>cityFor(site).name+' · '+districtNames(cityFor(site))[site%6];
const siteId=(city,i)=>city*6+i;
const officeNames={open:'Open branch',acquire:'Acquire branch',expand:'Expand branch',exit:'Close branch',hq:'Open management HQ',retire:'Close HQ'};
const reach={home:'Home markets',region:'One region',nation:'Nationwide'};
const ads={off:'Off',region:'Regional',nation:'National'};
const policies={manual:'I decide',open:'Open branches',acquire:'Buy branches',either:'Best return'};
const defaults={reach:'home',advert:'off',region:0};
const manager={mode:'manual',budget:125000,minimum:1500};
const opening={open:62000,acquire:148000,expand:39000,exit:8500,hq:105000,retire:10000};
const charges={open:3900,expand:6400,hq:3400,region:3200,nation:9600,distribution:2600,regional:700};
function seed(g,id,k=0){
 let a=(g.seed??g.opts.seed)^Math.imul(id+3421,0x9e3779b9)^Math.imul(k+811,0x85ebca6b);
 a=Math.imul(a^(a>>>16),0x7feb352d);
 a=Math.imul(a^(a>>>15),0x846ca68b);
 return ((a^(a>>>16))>>>0)/4294967296;
}
// Keep the default four home markets at the original game scale. Other
// markets vary in size and neighborhood mix without changing the RNG stream.
function cityScale(g,city){
 if(cities[city]?.small)return 70;
 return city>=defaultTown&&city<defaultTown+4?100:round(86+seed(g,city,620)*28);
}
function population(g,town,j,base){
 const size=cityScale(g,town);
 const mix=town>=defaultTown&&town<defaultTown+4?0:seed(g,town,621+j)*12-6;
 return round(base*(size+mix)/100);
}
function economy(g,state){
 const s=states[state],region=regions[s.region],offset=floor(seed(g,s.region,1)*24);
 const cycle=(g.month+offset)%24;
 const trend=g.world?round(g.world.regions[s.region].demand-100):(cycle<5?-8:cycle<11?0:cycle<20?9:3)+(g.phase==='Downturn'?-6:0);
 const demand=round(94+seed(g,state,2)*13)+trend;
 return {region,trend,demand,climate:trend<=-4?'Cooling':trend>=5?'Growing':'Steady'};
}
function market(g,site){
 const s=stateFor(site),e=economy(g,s.id);
 const base=[990,1520,1250,830,1470,1090][site%6];
 const size=.82+.43*seed(g,site,3);
 const rent=.83+.32*seed(g,site,4)+(site%6===1?.12:0);
 const rural=cityFor(site).small;
 const population=round((g.world?Towns49.scale(g,cityFor(site).id):1)*base*size*2.2*(rural?.62:1));
 const value=round((2200+seed(g,site,7)*1300)*e.region.commerce/100);
 const available=seed(g,site,5+floor((g.month-1)/6)*100)<.27;
 return {state:s,region:e.region,city:cityFor(site),id:site,part:districtNames(cityFor(site))[site%6],population,value,rent:rent*(rural?.60:1),available,rural,
    capacity:round(population*.42),demand:e.demand,climate:e.climate};
}
function init(g,b){
 if(!enabled(g)||!b.private)return;
 g.national??={rights:[],sales:{}};
 b.private.nation??={...defaults,region:states[hometown(g.opts).state].region,offices:{},hq:{},managers:{}};
 b.products.away??={};
 b.footprint??=[];
 Government47.init(g,b);CashOps47.init(b);
}
function start(g){
 if(!enabled(g))return;
 const origin=hometown(g.opts).state;
 for(const [i,b] of g.banks.entries()){
   init(g,b);
   const x=b.private.nation,person=i<g.opts.humans;
   const established=person&&g.opts.established;
   if(!established&&person)continue;
   const ready=established?3:1;
   // Inherited branches bring equal customer cash and deposit liabilities.
   // Opening position is separate from current-month expansion expenses.
   for(let j=0;j<ready;j++){
     const state=(origin+(person?[1,9,10][j]:i*13))%50;
     const id=siteId(state*5+(j+i)%5,(i+j+1)%6);
     const m=market(g,id),accounts=round(m.capacity*(established?.80:.52));
     const deposits=accounts*m.value;
     x.offices[id]={level:1,accounts,deposits,opened:0};
     b.deposits+=deposits;b.cash+=deposits;b.footprint.push(id);
   }
   if(!person)x.region=stateFor(b.footprint[0]).region;
 }
}
const config=(b,p={})=>{
 const x=b.private?.nation;
 return {...defaults,reach:x?.reach??defaults.reach,advert:x?.advert??defaults.advert,region:x?.region??0,...p.nation};
};
function instructions(b,p,i){
 return {...manager,...b.private?.nation?.managers?.[i],...p.regions?.[i]};
}
const headquarters=(b,p={},i)=>p.network?.find(o=>o.site===i&&['hq','retire'].includes(o.type))?.type==='hq'||
  (!!b.private?.nation?.hq?.[i]&&!p.network?.some(o=>o.type==='retire'&&o.site===i));
const isHQ=o=>o.type==='hq'||o.type==='retire';
const price=o=>isHQ(o)||o.type==='exit'?opening[o.type]:round(opening[o.type]*(.85+.03*((o.site+2)%9)+(o.site%6===1?.12:0))*(cityFor(o.site)?.small?.65:1)/500)*500;
const cost=(b,p={})=>b.private?.nation?(Array.isArray(p.network)?sum(p.network,price):0)+CashOps47.setup(b,p)+Government47.cost(p):0;
const balance=b=>sum(Object.values(b.private?.nation?.offices||{}),o=>o.deposits);
const away=s=>sum(Object.values(s?.away||{}));
const count=b=>sum(Object.values(b.private?.nation?.offices||{}),o=>o.accounts);
const label=o=>officeNames[o.type]+' · '+(isHQ(o)?regions[o.site].name:loc(o.site));
function costs(q,s){
 const distribution=s.cards==='off'||q.reach==='home'?0:q.reach==='nation'?charges.distribution:charges.regional;
 const marketing=q.advert==='off'?0:charges[q.advert];
 return {marketing,distribution,total:marketing+distribution};
}
function siteQuote(g,b,p,site,type='open',rivals=null){
 const m=market(g,site),x=b.private.nation,q=config(b,p),old=x.offices[site];
 const hq=headquarters(b,p,m.region.id),rate=p.policy?.depositRate??b.policy.depositRate;
 const expanded=type==='expand'||old?.level===2;
 const peers=rivals??g.banks.filter(z=>z.active&&z.id!==b.id&&z.footprint?.includes(site)).length;
 const promotion=q.advert==='nation'?9:q.advert==='region'&&q.region===m.region.id?15:0;
 const potential=bound((m.demand+Government47.serviceBoost(g,m.state.id)+(b.rep-68)*.45+(b.digital-50)*.12+(rate-2)*9+(hq?10:0)+promotion)/100,.46,1.45);
 const target=round(min(m.population/(1.8+peers),m.capacity*(g.world?Regions49.service(g,b,p,site):1)*(expanded?1.65:1)*potential/(1+peers*.27)));
 const supervision=type==='exit'?0:Government47.oversight(g,m.state.id);
 const base=round((expanded?charges.expand:charges.open)*m.rent*(hq?.87:1))+supervision;
 // Service receipts per active account. Business-heavy districts collect
 // more, but rent and the cost of deposits can erase the margin.
 const per=[9,10,10,13,9,10][m.id%6];
 const held=old?.accounts||0;
 const opening=type==='acquire'?round(m.capacity*.62):held;
 const safety=g.world?1-Events49.pressure(b,'away')+(b.private.world.flight||0)/100:1;
 const next=type==='exit'?0:max(0,round(safety*(opening+(target-opening)*(opening>target?.21:hq?.33:.23))));
 const monthly=type==='exit'?0:base;
 // Quote each mature branch at vendor prices so two managers cannot
 // both assume the same spare crew. Actual charges are posted centrally.
 const processing=type==='exit'?0:CashOps47.outsource(CashOps47.units(m.rural,target,0,1));
 const assessment=type==='exit'?0:round(target*m.value*Government47.rule(g,'US').assessment/120000);
 const stable=type==='exit'?0:target*per-base-round(target*m.value*rate/1200)-processing-assessment;
 const sales=next*per;
 const deposits=next*m.value;
 // Like the bank ledger, charge the opening balance for this month.
 // Newly collected deposits begin accruing interest at the next close.
 const funding=round((old?.deposits||0)*rate/1200);
 const net=sales-monthly-funding;
 const upfront=price({type,site});
 const incremental=type==='expand'&&old?.level===1?stable-siteQuote(g,b,p,site,'open',peers).stable:stable;
 return {...m,next,held,target,stable,processing,assessment,supervision,net,incremental,sales,monthly,deposits,funding,upfront,peers,hq,
   months:incremental>0?ceil(upfront/incremental):0};
}
function blocked(g,b,p,o){
 const x=b.private.nation,{site,type}=o;
 if(isHQ(o)){
   if(type==='hq'&&x.hq[site])return 'This region already has a headquarters.';
   if(type==='retire'&&!x.hq[site])return 'Choose an existing regional headquarters.';
 }else{
   if(type!=='exit'){
     const reason=Government47.blocked(g,b,stateFor(site).code);
     if(reason)return reason;
   }
   const old=x.offices[site];
   if(home(g,floor(site/6))>=0)return 'Use the branch map for your home markets.';
   if(type==='expand'||type==='exit'){
     if(!old)return 'This district has no managed branch.';
     if(type==='expand'&&old.level>=2)return 'This branch is already expanded.';
   }else if(old)return 'You already operate a branch in this district.';
   if(type==='acquire'&&(!market(g,site).available||g.national.sales[site]))return 'This independent branch is no longer for sale.';
 }
 if(!['exit','retire'].includes(type)&&(b.controls.restrictions||p.aid||Econ.capital(b)<8||b.compliance>=85||b.distress))return 'Restore capital and compliance before expanding.';
 return '';
}
// Each national brand awards issuing and checkout separately. Rights run six
// full statements, starting the month after a bid. A losing bid costs nothing.
const sides={card:'Card partner',merchant:'Online checkout'};
const offers={standard:{name:'Standard',card:700,merchant:650,score:0},priority:{name:'Priority',card:1300,merchant:1200,score:10}};
// The monthly payment a won contract costs. A 4.8 checkout brand asks three times as much.
const offerCost=(g,tier,side)=>offers[tier][side]*(side==='merchant'&&g.opts.scale?3:1);
function contracts(g,b,side){
 return (g.national?.rights||[]).filter(v=>v.bank===b.id&&(!side||side===v.side)&&v.start<=g.month&&v.end>=g.month);
}
function available(g,brand,side){
 return !(g.national?.rights||[]).some(v=>v.brand===brand&&v.side===side&&v.end>g.month);
}
function contractBlock(g,b,p,v){
 if(!available(g,v.brand,v.side))return 'This partnership is still under contract.';
 if(v.side==='card'){
   if(Products.options(b,p).cards==='off')return 'Turn on a card program first.';
   if(config(b,p).reach!=='nation')return 'Choose nationwide card distribution first.';
 }else{
   if(g.opts.scale){
     const cap=Payments44.capacity(b,p,g),others=(p.rights||[]).filter(o=>o.side==='merchant'&&o.brand!==v.brand).length;
     // Each Business banker at a center looks after four brands.
     return !cap.sites.length?'Open a Payments Center first.':!cap.brands?'Assign a Business banker to a Payments Center first.':
       contracts(g,b,'merchant').filter(o=>o.end>g.month).length+others>=cap.brands?'Your center bankers look after '+cap.brands+' brands at most. Assign another Business banker to a center.':'';
   }
   if(!['online','both'].includes(Payments44.policy(b,p).channel))return 'Enable online checkout in Merchant services first.';
   if(!Payments44.capacity(b,p).merchants)return 'Staff a Payments Center with a Business banker first.';
 }
 return '';
}
function validate(g,b,p){
 const problem=Government47.validate(g,b,p)||CashOps47.validate(g,b,p);
 if(problem)return problem;
 if([p.nation,p.network,p.regions,p.rights].every(v=>v===undefined))return '';
 if(!enabled(g)||!b.private?.nation)return 'Start a national campaign to expand across states.';
 if(p.nation!==undefined){
   const q=config(b,p);
   if(!only(p.nation,Object.keys(defaults))||!valid(reach,q.reach)||!valid(ads,q.advert)||!amount(q.region,regions.length-1))
     return 'Choose card distribution, an advertising level and a valid region.';
 }
 if(p.regions!==undefined){
   if(!record(p.regions))return 'Choose a regional manager.';
   for(const [k,v] of Object.entries(p.regions)){
     const q=instructions(b,p,k);
     if(!/^[0-7]$/.test(k)||!only(v,Object.keys(manager))||!valid(policies,q.mode)||!amount(q.budget,500000)||!amount(q.minimum,50000))
       return 'Choose an expansion policy, a budget up to $500,000 and monthly net up to $50,000.';
   }
 }
 if(p.network!==undefined){
   if(!Array.isArray(p.network)||p.network.length>32)return 'Choose up to 32 regional actions per close.';
   const seen=new Set();
   for(const o of p.network){
     if(!only(o,['type','site'])||!valid(officeNames,o.type)||!amount(o.site,isHQ(o)?regions.length-1:1499))return 'Check the national branch or headquarters.';
     const key=(isHQ(o)?'hq':'site')+o.site;
     if(seen.has(key))return 'Choose one action at each location.';
     seen.add(key);
     const reason=blocked(g,b,p,o);if(reason)return reason;
   }
 }
 if(p.rights!==undefined){
   if(!Array.isArray(p.rights)||p.rights.length>regions.length*2)return 'Check national bids.';
   const seen=new Set();
   for(const v of p.rights){
     if(!only(v,['brand','side','tier'])||!amount(v.brand,regions.length-1)||!valid(sides,v.side)||!valid(offers,v.tier))return 'Check the national brand and bid terms.';
     const key=v.brand+v.side;
     if(seen.has(key))return 'Only one bid per brand and service.';
     seen.add(key);
     const reason=contractBlock(g,b,p,v);
     if(reason)return reason+' Or undo the '+regions[v.brand].brand+' bid in Review.';
   }
 }
 return '';
}
function regionList(g,b,p,i){
 const result=[],already=new Set((p.network||[]).filter(o=>!isHQ(o)).map(o=>o.site));
 const q=instructions(b,p,i);
 for(const s of regions[i].states)for(const c of s.cities){
   if(home(g,c.id)>=0||Government47.blocked(g,b,s.code))continue;
   for(let k=0;k<6;k++){
     const site=siteId(c.id,k);
     if(already.has(site)||b.private.nation.offices[site])continue;
     const sale=market(g,site).available&&!g.national.sales[site];
     const types=q.mode==='acquire'?['acquire']:q.mode==='either'?['open','acquire']:['open'];
     for(const type of types){
       if(type==='acquire'&&!sale||price({type,site})>q.budget)continue;
       const quote=siteQuote(g,b,p,site,type);
       if(quote.stable<q.minimum)continue;
       // Compare both options at the same address, including their different
       // ramp-up periods. An unaffordable acquisition never blocks a build.
       const firstYear=quote.stable*9+quote.net*3-quote.upfront;
       result.push({site,type,score:firstYear});
     }
   }
 }
 return result.sort((a,b)=>b.score-a.score||a.site-b.site);
}
function delegate(g,b,plan,results,floorCash){
 if(!enabled(g)||plan.hold||!b.private?.nation||validate(g,b,plan))return plan;
 for(const r of regions){
   const rule=instructions(b,plan,r.id);
   if(rule.mode==='manual'||!rule.budget||!headquarters(b,plan,r.id)||(plan.network||[]).length>=32)continue;
   const next=regionList(g,b,plan,r.id)[0];if(!next)continue;
   const {site,type}=next,o={site,type};
   const trial={...plan,network:[...(plan.network||[]),o]};
   const charge=price(o);
   let blocked=Econ.validate(g,b,trial);
   if(!blocked){
     const f=Econ.forecast(g,b,trial);
     if(f.margin<floorCash||b.cash-f.cost-f.netLoans-f.reserve<floorCash)blocked='Protected cash cushion';
     else if(f.capital<9)blocked='Capital below 9%';
   }
   if(!blocked)plan=trial;
   results.push({key:'region'+r.id,text:r.name+' manager · '+label(o),cost:charge,blocked,applied:!blocked,patch:{}});
 }
 const filing=Government47.suggestion(g,b,plan);
 if(filing){
   const trial={...plan,lobbying:[...(plan.lobbying||[]),filing]};
   let blocked=Econ.validate(g,b,trial);
   if(!blocked){
     const f=Econ.forecast(g,b,trial);
     if(f.margin<floorCash||b.cash-f.cost-f.netLoans-f.reserve<floorCash)blocked='Protected cash cushion';
     else if(f.capital<9)blocked='Capital below 9%';
   }
   if(!blocked)plan=trial;
   results.push({key:'affairs',text:Government47.name(filing.area)+' · '+filing.stance+' ballot M'+filing.vote,
     cost:filing.spend,blocked,applied:!blocked,patch:{}});
 }
 return plan;
}
function ai(g,b,base){
 if(!enabled(g)||!b.private?.nation||g.players.some(p=>p.active&&p.bank===b.id))return base;
 const trial={...base},index=Number(b.id.slice(1)),x=b.private.nation;
 const headroom=b.cash-Econ.ratioReserve(b,b.policy);
 if(headroom<180000||b.distress||b.profit<0){
   if(x.advert!=='off')trial.nation={advert:'off'};
 }else{
   if(g.month>=6&&(g.month+index)%3===0&&headroom>400000&&b.profit>15000&&Econ.capital(b)>=10&&b.compliance<80&&!b.controls.restrictions){
     const add=CashOps47.best(g,b,trial);
     if(add&&(!g.opts.duration||add.months<=g.opts.duration-g.month+1))trial.cashOps={[add.id]:{[add.key]:add.number}};
   }
   const filing=Government47.suggestion(g,b,trial,b.style==='Premium'?3000:1000);
   if(filing)trial.lobbying=[filing];
   if(b.style==='Digital'||g.month>4+index%3)trial.nation={reach:'nation',advert:b.profit>38000&&headroom>400000?'region':'off'};
   if((g.month+index)%6===2&&headroom>550000&&b.profit>14000){
     const r=(x.region+floor(g.month/6))%regions.length;
     const selection=b.style==='Premium'?{mode:'acquire',budget:180000}:{mode:'either'};
     const next=regionList(g,b,{...trial,regions:{[r]:selection}},r)[0];
     if(next)trial.network=[{type:next.type,site:next.site}];
   }
   if((g.month+index)%2===0&&b.profit>3000){
     const brand=(index+floor(g.month/2))%regions.length,side=b.style==='Commercial'?'merchant':'card';
     const v={brand,side,tier:b.style==='Premium'?'priority':'standard'};
     if(!contractBlock(g,b,trial,v)){
       if(side==='card'||checkoutQuote(g,b,trial,brand,v.tier).change>0)trial.rights=[v];
       else if(!g.opts.scale){
         const commerce={...trial.commerce,priority:'brands'};
         if(checkoutQuote(g,b,{...trial,commerce},brand,v.tier).change>0){
           trial.commerce=commerce;trial.rights=[v];
         }
       }
     }
   }
 }
 return Econ.validate(g,b,trial)?base:trial;
}
function prepare(g,b,p){
 if(!enabled(g))return;
 const x=b.private.nation;
 Government47.prepare(g,b,p);CashOps47.prepare(g,b,p);
 Object.assign(x,config(b,p));
 for(const key of Object.keys(p.regions||{}))x.managers[key]=instructions(b,p,key);
 x.pending=(p.network||[]).map(o=>({...o}));
 for(const o of x.pending)if(isHQ(o)){
   if(o.type==='hq')x.hq[o.site]=g.month;
   else delete x.hq[o.site];
 }
}
// Distant cards share the lineup and the bank's credit ceiling. Their revolving
// debt stays out of the home loan markets and can never be sold with one city.
const remoteDebt=b=>b.private?.book?.national?.cards?.principal||0;
function cardCycle(g,b,loss,stress=1){
 return Products.run({id:'national',stress:1,loans:{}},b,g.world?World49.slump(g.world):g.phase==='Downturn',loss,stress);
}
function collect(g,b,loss,stress=1){
 if(!enabled(g)||!remoteDebt(b))return 0;
 const cycle=cardCycle(g,b,loss,stress),s=b.products,r=s.cardMonth;
 for(const [key,v] of Object.entries(cycle.card))r[key]+=v;
 for(const [k,v] of Object.entries(cycle.arrears))s.arrears[k]+=v;
 s.principal+=cycle.principal;
 b.income.interest+=cycle.interest;b.income.losses+=cycle.loss;
 b.private.book.national={cards:cycle.next.cards};
 return cycle.principal;
}
function fund(g,b,financed){
 const s=b.products,r=s.cardMonth;
 if(!enabled(g)||!r.awayShare||!financed)return 0;
 const credit=round(financed*r.awayShare);
 if(credit){
   const next=Products.originate(g,null,b,credit,credit);
   Products.add(b.private.book.national??={},{cards:next.cards});
 }
 return credit;
}
function localShare(b,s=b.products){
 return s.accounts?1-min(1,away(s)/s.accounts):1;
}
function cardFlow(g,b,s,p,intake,appeal){
 // 4.8 runs every card outside the home markets in its own division.
 if(g.opts.scale)return {next:{},opening:away(s),total:0,marketing:{marketing:0,distribution:0,total:0}};
 const q=config(b,p),next={},ai=s.cards==='off'?0:intake;
 const footprint=b.footprint||[],partners=contracts(g,b,'card');
 const marketing=costs(q,s);
 const rights=partners.map(v=>v.brand);
 const homeStates=new Set(local(g.opts).map(c=>c.state));
 for(const state of states){
   const i=state.id,region=state.region,e=economy(g,i);
   const current=s.away?.[i]||0;
   // The home state still has cities outside the detailed market.
   const outside=homeStates.has(i)?(5-g.opts.cities)/5:1;
   const active=ai&&(q.reach==='nation'||q.reach==='region'&&region===q.region);
   const attrition=s.cards==='off'?.12:active?.035:.075;
   let added=0;
   if(active){
     const competitors=sum(g.banks,z=>z.active&&z.id!==b.id&&z.footprint?.some(d=>floor(d/30)===i)?1:0);
     const staffed=footprint.filter(d=>floor(d/30)===i).length;
     const boost=1+.42*min(3,staffed)+(headquarters(b,p,region)?.24:0)+
       (q.advert==='nation'?.85:q.advert==='region'&&q.region===region?1.75:0)+
       .09*partners.length+(rights.includes(region)?1.35:0);
     const demand=outside*(1+Government47.signupBoost(g,i))*(e.demand/100)*(e.region.card/100)*(3.5+seed(g,i,92)*4);
     const quality=bound(.45+b.digital/140+(b.rep-60)/100,.24,1.7);
     const potential=round(outside*(540+seed(g,i,93)*410)*(1+.3*staffed));
     added=max(0,min(potential-current,round(demand*quality*ai*appeal*boost/(1+.12*competitors))));
   }
   const n=max(0,current-ceil(current*attrition))+added;
   if(n)next[i]=n;
 }
 return {next,opening:away(s),total:sum(Object.values(next)),marketing};
}
function partnerCost(g,b){
 return sum(contracts(g,b,'card'),v=>offers[v.tier].card);
}
function cardReport(g,b,s,r,flow){
 const deals=partnerCost(g,b);
 const share=r.awayShare||0;
 const own=s.cards==='issued';
 const cleared=round(r.cleared*share);
 const localFees=r.fees-r.accountFees;
 const distribution=flow.marketing.distribution;
 const outlay=distribution+deals;
 r.national={opening:flow.opening,accounts:flow.total,cleared,distribution,deals,
   interchange:own?round(localFees*share):0,referrals:own?0:round(localFees*share),
   financed:round(r.financed*share),debt:remoteDebt(b)};
 r.costs+=outlay;
}
// National checkout uses remaining or reserved capacity after local
// commitments. These merchants own their hardware. Only net processor fees
// enter earnings; the network portion never becomes a second issuer credit.
function checkout(g,b,p={},s){
 const x=Payments44.policy(b,p);
 const room=g.opts.scale?Payments44.capacity(b,p,g).brands:max(0,s.capacity-s.enhanced-(s.shops?.slots||0));
 let left=['both','online'].includes(x.channel)?room:0;
 let checks=max(0,s.screening-s.screened-(s.shops?.checks||0));
 const rows=[];
 for(const v of contracts(g,b,'merchant')){
   const brand=regions[v.brand];
   const covered=left>0&&(checks>0||x.fraud!=='secure'),screened=covered&&checks>0;
   if(covered)left--;
   if(screened)checks--;
   const demand=sum(brand.states,s=>economy(g,s.id).demand)/brand.states.length;
   // A 4.8 national brand sells about $30 million a month online and pays a thin
   // wholesale margin. Earlier rulesets keep their small volumes and wide margins.
   const wide=g.opts.scale===true;
   const volume=covered?round((wide?30000000:510000)*brand.commerce*demand/10000):0;
   const gross=round(volume*(wide?.0182:.024)),network=round(volume*(wide?.0179:.0165)),fees=gross-network;
   const losses=round(volume*(screened?.0009:x.fraud==='secure'?.0024:.0038)*(wide?.06:1));
   const rent=offerCost(g,v.tier,'merchant');
   rows.push({brand:v.brand,covered,screened,volume,transactions:round(volume/85),gross,network,fees,losses,rent,net:fees-losses-rent});
 }
 const totals={rows,room,used:sum(rows,r=>+r.covered),screened:sum(rows,r=>+r.screened)};
 for(const k of ['volume','transactions','gross','network','fees','losses','rent','net'])totals[k]=sum(rows,r=>r[k]);
 return totals;
}
// Hold local clients and staff fixed, expire completed rights and apply all
// pending bids in the same order as award(). Reprice both books so displacing
// a local client is visible before the player promises a six-month guarantee.
function checkoutQuote(g,b,p,brand,tier='standard'){
 const held=contracts(g,b,'merchant').filter(o=>o.end>g.month);
 const bids=(p.rights||[]).filter(o=>o.side==='merchant'&&o.brand!==brand);
 const price=offers=>{
   const rights=held.concat(offers.slice().sort((x,y)=>x.brand-y.brand).map(o=>({...o,bank:b.id,start:g.month+1,end:g.month+6})));
   const next={...g,month:g.month+1,national:{...g.national,rights}};
   const book=Payments44.book(next,b,p).statement;
   return {book,net:Commerce46.combine(book).net};
 };
 const without=price(bids),withBrand=price([...bids,{side:'merchant',brand,tier}]);
 const deal=withBrand.book.national.rows.find(o=>o.brand===brand);
 const change=withBrand.net-without.net;
 return {...deal,change,other:change-deal.net};
}
function schedule(g,b,p={},rivals=null){
 const x=b.private.nation,moves=p.network||x.pending||[],sites={...x.offices};
 const up={},hq=new Set(Object.keys(x.hq).map(Number));
 let exitFunding=0;
 for(const o of moves){
   if(isHQ(o)){if(o.type==='hq')hq.add(o.site);else hq.delete(o.site);continue}
   if(o.type==='exit'){
     exitFunding+=round((sites[o.site]?.deposits||0)*(p.policy?.depositRate??b.policy.depositRate)/1200);
     delete sites[o.site];continue;
   }
   sites[o.site]??={};up[o.site]=o.type;
 }
 const summary={month:g.month,offices:{},hq:hq.size*charges.hq,ads:costs(config(b,p),Products.options(b,p)).marketing,
   setup:sum(moves,price),balances:0,accounts:0,operations:0,supervision:0,sales:0,funding:exitFunding};
 for(const key of Object.keys(sites)){
   const id=+key,old=sites[key];
   const q=siteQuote(g,b,p,id,up[key]||'open',rivals?.[key]??null);
   const row={level:up[key]==='expand'?2:old.level||1,accounts:q.next,deposits:q.deposits,opened:old.opened??g.month,
     sales:q.sales,net:q.net,monthly:q.monthly,funding:q.funding};
   if(g.world&&old.loans)row.loans=old.loans;
   summary.offices[key]=row;
   summary.balances+=row.deposits;summary.accounts+=row.accounts;
   summary.operations+=row.monthly;summary.supervision+=q.supervision;summary.sales+=row.sales;summary.funding+=row.funding;
 }
 const net=summary.sales-summary.funding-summary.operations-summary.ads-summary.hq;
 return {...summary,net,change:summary.balances-balance(b)};
}
function estimate(g,b,p={}){
 if(!enabled(g))return {fees:0,overhead:0,change:0};
 const z=schedule(g,b,p);
 const v=contracts(g,b,'merchant').length?Payments44.book(g,b,p).statement.national:null;
 const other=Government47.tally(g,b,p).total+CashOps47.estimate(g,b,p).cost;
 return {fees:z.sales+(v?.fees||0),overhead:other+z.hq+z.ads+z.operations+(v?v.losses+v.rent:0),change:z.change};
}
function post(g,b,summary,merchants,ctx){
 const x=b.private.nation,{offices,...last}=summary;
 x.offices=offices;
 b.footprint=Object.keys(offices).map(Number);
 // Unit oversight at managed branches is already in the branch's monthly
 // cost. Post only home fees, insurance, disclosures and shared services here.
 const government=x.levies||Government47.tally(g,b);
 const processing=x.opsMonth||CashOps47.estimate(g,b);
 x.last={...last,merchants,government,processing,advocacy:x.advocacy||0};
 b.income.overhead+=government.total+processing.cost;
 delete x.levies;delete x.opsMonth;delete x.advocacy;
 if(processing.setup)ctx.log('Cash operations · '+cash(processing.setup)+' setup. Monthly service cost '+cash(processing.cost)+
    ' vs '+cash(processing.baseline)+' fully outsourced.',b.id,'receipt');
 b.income.fees+=summary.sales+merchants.fees;
 b.income.overhead+=summary.hq+summary.ads+summary.operations+merchants.losses+merchants.rent;
 const moves=x.pending||[];
 if(moves.length)ctx.log('National network · '+moves.length+' action'+(moves.length===1?'':'s')+' · '+cash(summary.setup)+' upfront · '+cash(summary.change)+' net deposit flow.',b.id,'deal');
 if(merchants.used<merchants.rows.length)ctx.log('National checkout · '+(merchants.rows.length-merchants.used)+' inactive brand contracts. Check online checkout, Business staff and fraud screening. Guarantees still apply.',b.id,'risk');
 delete x.pending;
}
function project(g,b,ctx){
 if(!enabled(g))return;
 const summary=schedule(g,b),v=Payments44.book(g,b).statement.national;
 post(g,b,summary,v,ctx);
}
function award(g,banks,orders,ctx){
 const current=g.national.rights.filter(v=>v.end>g.month&&banks.some(b=>b.id===v.bank));
 for(const r of regions)for(const side of Object.keys(sides)){
   if(!available(g,r.id,side))continue;
   const bids=[];
   for(const b of banks){
     const v=orders[b.id].rights?.find(v=>v.brand===r.id&&v.side===side);
     if(!v)continue;
     const local=b.footprint.filter(d=>stateFor(d).region===r.id).length;
     const quality=side==='merchant'?min(10,(b.private.nation.last.merchants.room||0)*3):min(10,floor((g.opts.scale?root.Scale48.book(b).cards.accounts:b.products.accounts)/350));
     const score=b.rep*.4+b.digital*.2+offers[v.tier].score+min(10,local*4)+quality;
     bids.push({b,score,v});
   }
   if(!bids.length)continue;
   bids.sort((a,b)=>b.score-a.score||a.b.id.localeCompare(b.b.id));
   const top=bids[0],won=top.score>=34+floor(seed(g,r.id,800+g.month)*8);
   if(won){
     current.push({...top.v,bank:top.b.id,start:g.month+1,end:g.month+6});
     ctx.log(r.brand+' chose '+top.b.name+' for '+sides[side].toLowerCase()+' · M'+(g.month+1)+'–'+(g.month+6)+'.',null,'deal');
   }
   for(const bid of bids)if(!won||bid!==top)ctx.log(r.brand+' · '+sides[side]+' went to '+(won?top.b.name:'an outside provider')+'. No fee due.',bid.b.id,'deal');
 }
 g.national.rights=current;
}
function settle(g,banks,orders,ctx){
 if(!enabled(g))return;
 const auctions=new Map(),presence={};
 for(const b of banks){
   for(const site of b.footprint)presence[site]=(presence[site]||0)+1;
   for(const o of b.private.nation.pending)if(o.type==='acquire'){
     if(!auctions.has(o.site))auctions.set(o.site,[]);
     auctions.get(o.site).push(b);
   }
 }
 // Every applicant reserved the full purchase price. Release failed
 // commitments once, before profit posts. No losing bid creates an office.
 for(const [site,buyers] of auctions){
   const score=b=>b.rep+Number(headquarters(b,{},stateFor(site).region))*7;
   buyers.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
   const winner=buyers.shift();
   g.national.sales[site]=g.month;
   ctx.log(winner.name+' acquired the independent branch at '+loc(site)+'.',null,'deal');
   for(const b of buyers){
     const x=b.private.nation;
     x.pending=x.pending.filter(v=>v.type!=='acquire'||v.site!==site);
     b.income.projects-=price({site,type:'acquire'});
     ctx.log(loc(site)+' · a competing bank won the sale. Purchase funds released.',b.id,'deal');
   }
 }
 const results=banks.map(b=>{
   const peers={...presence};
   for(const id of b.footprint)peers[id]--;
   for(const v of b.private.nation.pending)if(!isHQ(v))peers[v.site]??=0;
   return [b,schedule(g,b,{},peers),b.private.payments.last.national];
 });
 for(const [b,q,v] of results)post(g,b,q,v,ctx);
 award(g,banks,orders,ctx);
 Government47.resolve(g,banks,orders,ctx);
}
// Preserve just the cost detail for historical statements. The public
// leaderboard never receives the underlying operating plan.
function expenses(b,month){
 const q=b.private?.nation?.last;
 if(!q?.government||!q.processing||q.month!==month)return {};
 const r=q.processing;
 return {usCosts:{assessment:q.government.deposit,branches:q.government.branchFee+q.supervision,
   cards:q.government.disclosures,vendor:r.vendor,internal:r.cost-r.vendor,
   setup:r.setup,advocacy:q.advocacy,network:q.setup}};
}
function transfer(g,a,b){
 if(!enabled(g))return;
 init(g,b);
 CashOps47.transfer(a,b);
 const from=a.private.nation,to=b.private.nation;
 for(const [site,v] of Object.entries(from.offices)){
   const existing=to.offices[site];
   if(existing){
     if(g.world)Regions49.merge(existing,v);
     existing.accounts+=v.accounts;existing.deposits+=v.deposits;
     existing.level=2;existing.opened=min(existing.opened,v.opened);
   }else to.offices[site]=v;
 }
 to.hq={...from.hq,...to.hq};from.offices={};from.hq={};
 b.footprint=Object.keys(to.offices).map(Number);a.footprint=[];
 for(const [id,n] of Object.entries(a.products.away))b.products.away[id]=(b.products.away[id]||0)+n;
 a.products.away={};
 if(a.private.book.national){
   Products.add(b.private.book.national??={},a.private.book.national);
   delete a.private.book.national;
 }
 for(const v of g.national.rights)if(v.bank===a.id)v.bank=b.id;
}
root.Nation={expenses,states,cities,regions,towns,hometown,local,home,defaultTown,parts,districtNames,loc,enabled,siteId,stateFor,cityFor,
 seed,market,economy,cityScale,population,init,start,config,officeNames,reach,ads,policies,instructions,headquarters,price,cost,balance,away,count,
 label,costs,siteQuote,blocked,sides,offers,contracts,available,contractBlock,validate,delegate,ai,prepare,remoteDebt,cardCycle,
 offerCost,partnerCost,collect,fund,localShare,cardFlow,cardReport,checkout,checkoutQuote,schedule,estimate,project,settle,transfer};
})(globalThis);
