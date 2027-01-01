/* A city awards one building permit per round. The loan is a regular company
   loan. Its current owner and outstanding principal are the sole credit ledger. */
(function(root){
'use strict';
const programs={
  balanced:['Balanced','Follow the strongest local opportunity.'],
  commercial:['Commercial','Build markets, hotels and new sources of card sales.'],
  residential:['Residential','Bring in households and demand for housing loans.'],
  industrial:['Industrial','Bring employers and orders to local suppliers.'],
  community:['Community','Grow hospitals, schools and steady payrolls.']
};
const roles={finance:'Finance & services',service:'Services only',observe:'Observe'};
const designs=[
  ['community','Clinic','Medical centre','Health campus','Diagnostics'],
  ['commercial','Market hall','Shopping centre','Commercial district','Catering'],
  ['community','Training college','Research institute','University campus','Printing'],
  ['industrial','Workshop','Factory','Industrial park','Logistics'],
  ['residential','Townhouses','Garden apartments','Residential quarter','Lumber'],
  ['industrial','Freight depot','Rail terminal','Transport hub','Fuel']
];
const cityName=(g,i)=>Nation.towns(g)[i];
const district=(g,id)=>g.districts.find(d=>d.id===id);
const employer=(g,id)=>g.companies.find(c=>c.id===id);
const money=n=>'$'+n.toLocaleString('en-US');
const exposure=(g,b,city)=>g.loans.reduce((a,l)=>a+(l.bank===b.id&&l.projectCity===city?l.principal:0),0);
function policy(b,p,city){
  return p?.development?.[city]||b.private.development[city];
}
function validate(g,b,p){
  if(p.development===undefined)return '';
  const map=p.development;
  if(!g.opts.boomtowns||!map||typeof map!=='object'||Array.isArray(map))return 'City development is unavailable.';
  for(const [id,v] of Object.entries(map)){
    if(!/^[0-3]$/.test(id)||+id>=g.opts.cities||!v||Array.isArray(v)||
       Object.keys(v).some(k=>!['focus','role','cap'].includes(k))||
       typeof v.focus!=='string'||!Object.hasOwn(programs,v.focus)||
       typeof v.role!=='string'||!Object.hasOwn(roles,v.role)||
       !Number.isSafeInteger(v.cap)||v.cap<0||v.cap>50000000)
       return 'Choose a city strategy and a whole-dollar loan limit up to $50m.';
  }
  return '';
}
function summary(g,b,p){
  return Object.entries(p.development||{}).map(([city,v])=>
    cityName(g,city)+' · '+roles[v.role]+' · '+programs[v.focus][0]+' · '+money(v.cap)+' maximum project loans');
}
function offer(g,city,index,round){
  const d=g.districts[city*6+index],tier=d.landmark?.tier||0;
  const [kind,...names]=designs[index],renew=tier>=3;
  const sponsors=g.companies.filter(c=>c.district===d.id&&c.status!=='Closed');
  // An adjacent company may redevelop an abandoned district.
  const local=sponsors.length?sponsors:g.companies.filter(c=>district(g,c.district).city===city&&c.status!=='Closed');
  const anchor=local.sort((a,b)=>Number(a.risk>58)-Number(b.risk>58)||b.baseJobs-a.baseJobs||a.risk-b.risk)[0];
  const launch=!renew&&!d.landmark?.tenant&&(sponsors.length===0||tier===1||round%2===0);
  return {city,district:d.id,company:anchor?.id||null,kind,tier:Math.min(3,tier+1),renew,
    name:names[Math.min(2,tier)]+(renew?' renewal':''),launch,
    jobs:renew?3:(kind==='industrial'?8:kind==='community'?6:5)+tier*2,
    amount:renew?120000:120000+tier*60000,months:tier===2?3:2};
}
function proposals(g,city,due){
  // Two distinct districts, rotating through all six before the next cycle.
  const round=Math.floor((due-2-city)/6),first=(round*2+city+1)%6;
  return {city,due,offers:[first,(first+1)%6].map(i=>offer(g,city,i,round))};
}
function init(g,b){
  if(g.opts.boomtowns!==true)return;
  if(!g.development)g.development={projects:[],rounds:Array.from({length:g.opts.cities},(_,i)=>proposals(g,i,2+i))};
  if(!b.private.development){
    const human=g.players.some(p=>p.bank===b.id);
    const focus={Commercial:'industrial',Digital:'commercial',Premium:'residential',Community:'community'};
    b.private.development=Array.from({length:g.opts.cities},()=>human?
      {focus:'balanced',role:g.opts.scale?'finance':'service',cap:g.opts.scale?500000:0}:
      {focus:focus[b.style]||'balanced',role:'finance',cap:b.style==='Commercial'?900000:500000});
    b.private.cityReport={};
  }
}
function prepare(g,b,p){
  for(const [id,v] of Object.entries(p.development||{}))b.private.development[id]={...v};
}
function reason(g,b,v,offer,room,slots,budget,p={}){
  const c=employer(g,offer.company);
  if(v.role!=='finance')return roles[v.role];
  if(!c||c.status==='Closed'||c.risk>58)return 'Sponsor unavailable or high risk';
  if(Street.enabled(g)){
    const issue=Street.credit(g,b,p,b.policy.loanRate,c.risk,offer.amount);
    if(issue)return issue;
  }
  if(v.cap-exposure(g,b,offer.city)<offer.amount)return 'City loan limit';
  if(b.distress||b.controls.restrictions||b.compliance>=80||root.Econ.capital(b)<9)return 'Bank risk controls';
  if(offer.amount>b.policy.limit)return 'Per-loan limit';
  if(offer.amount>budget)return 'Commercial lending budget';
  if(b.policy.loanRate>g.baseRate+9)return 'Rate above sponsor limit';
  if(offer.amount>room)return 'Cash or capital buffer';
  if(slots<1)return 'Loan processing capacity';
  return '';
}
function award(g,banks,orders,ctx,{room,slots,holds,delegatedCash,reach,createLoan}){
  const dev=g.development;
  for(const round of dev.rounds){
    const {city,offers}=round;
    if(round.due>g.month)continue;
    const bids=[];
    for(const b of banks){
      const key=b.id,v=policy(b,null,city),log=b.private.cityReport;
      const choices=offers.map(o=>{
        const c=employer(g,o.company);
        const issue=orders[key].hold?'Managers paused':reason(g,b,v,o,room[key]-holds[key],slots[key],delegatedCash[key],orders[key]);
        // A mature district remains viable, but new sites compete for scarce permits.
        const score=issue?0:reach(b,{district:o.district})-5*b.policy.loanRate-c.risk*.22+
          (v.focus===o.kind?16:v.focus==='balanced'?5:0)+(c.deposit===key?3:0)-(o.renew?28:0);
        return {b,o,issue,score};
      });
      const best=choices.filter(q=>!q.issue).sort((a,z)=>z.score-a.score)[0];
      log[city]={month:g.month,text:best?'Outbid on '+best.o.name:choices[0].issue};
      if(best)bids.push(best);
    }
    const winner=bids.sort((a,z)=>z.score-a.score||a.b.id.localeCompare(z.b.id))[0];
    if(winner){
      const {b,o}=winner,anchor=employer(g,o.company);
      room[b.id]-=o.amount;slots[b.id]--;delegatedCash[b.id]-=o.amount;
      const l=createLoan(g,b,anchor,o.amount,b.policy.loanRate,36);
      l.projectCity=city;
      const project={...o,id:'project-'+l.id,loan:l.id,financier:b.id,opened:g.month,
        completion:null,status:'building',left:o.months,escrow:o.launch?o.jobs*9000:0};
      dev.projects.push(project);
      // The draw buys construction, with part of the draw held for opening
      // inventory. Only the local supplier's margin stays in the economy.
      const supplier=employer(g,anchor.supplier);
      if(supplier&&supplier.status!=='Closed'){
        const order=o.amount-project.escrow;
        supplier.cash+=Math.round(order*.16);
        supplier.bonus+=order;
      }
      b.private.cityReport[city].text='Financed '+o.name+' at '+l.rate+'%';
      ctx.log(cityName(g,city)+' · '+b.name+' financed '+district(g,o.district).name+' · '+o.name+
        ' for '+money(o.amount)+'. '+anchor.name+' expects '+o.jobs+' jobs.',null,'development');
    }else ctx.log(cityName(g,city)+' postponed development. No eligible financing this round.',null,'development');
    dev.rounds[city]=proposals(g,city,g.month+6);
  }
}
function open(g,q,ctx){
  const anchor=employer(g,q.company),d=district(g,q.district);
  const mark=d.landmark??={tier:0,jobs:0};
  let c=anchor;
  if(q.launch){
    const index=Number(d.id.slice(1))%6,sector=designs[index][4];
    const brand=['Care','Market','Press','Freight','Homes','Transit'][index];
    c={id:'c'+g.companies.length,name:cityName(g,q.city)+' '+brand,district:d.id,sector,
       employees:q.jobs,baseJobs:q.jobs,cash:q.escrow,risk:anchor.risk,age:0,status:'Trading',
       supplier:anchor.id,deposit:null,payroll:null,merchant:null,treasury:null,due:g.month,
       misses:{deposit:0,merchant:0,payroll:0,treasury:0},askAgain:g.month+6,request:0,
       revenue:q.jobs*8400,bonus:0,project:0,shortage:0};
    if(g.opts.groups)root.Groups44.register(c);
    g.companies.push(c);
    mark.tenant=c.id;q.escrow=0;
  }else if(q.renew){
    // Refurbishments bring a temporary order once the skyline is complete.
    anchor.bonus+=q.jobs*62000;
  }else anchor.baseJobs+=q.jobs;
  if(q.kind==='residential'&&!q.renew){
    const homes=q.jobs*12;
    d.population+=homes;
    if(d.migration)d.migration.base+=homes;
  }
  c.due=g.month;c.developmentCity=q.city;c.developmentKind=q.kind;
  q.status='open';q.completion=g.month;q.operator=c.id;
  if(g.world)Towns49.opened(g,q);
  if(!q.renew)mark.jobs+=q.jobs;
  Object.assign(mark,{id:q.id,tier:q.tier,kind:q.kind,name:designs[Number(d.id.slice(1))%6][q.tier],
     company:c.id,financier:q.financier,month:g.month});
  ctx.log(cityName(g,q.city)+' · '+q.name+' opened in '+d.name+'. '+c.name+(q.launch?' opened':' expanded')+
    ' with '+q.jobs+(q.renew?' temporary':'')+' jobs. Service contracts reopened.',null,'development');
}
function progress(g,ctx){
  const dev=g.development;
  for(const q of dev.projects){
    if(q.status!=='building')continue;
    const loan=g.loans.find(l=>l.id===q.loan||g.world&&q.syndicate?.includes(l.id)),c=employer(g,q.company);
    if(!loan||c.status==='Closed'){
      q.status='failed';q.failed=g.month;q.escrow=0;
      ctx.log(cityName(g,q.city)+' · '+q.name+' was cancelled after sponsor failure.',null,'risk');
    }else if(loan.arrears||c.shock>0&&!q.delayed){
      q.delayed=g.month;
      ctx.log(cityName(g,q.city)+' · '+q.name+' delayed by '+(loan.arrears?'overdue payments.':'an order loss.'),null,'development');
    }else if(!--q.left)open(g,q,ctx);
  }
  dev.projects=dev.projects.filter(q=>q.status==='building'||g.month-(q.completion||q.failed)<=18||district(g,q.district).landmark?.id===q.id);
}
function serviceBonus(b,c,k){
  if(c.developmentCity===undefined)return 0;
  const v=policy(b,null,c.developmentCity);
  if(v.role==='observe')return 0;
  const match=v.focus===c.developmentKind;
  const specialty={industrial:'treasury',commercial:'merchant',community:'payroll',residential:'deposit'};
  return (v.role==='service'?4:0)+(match?5:0)+(match&&specialty[v.focus]===k?3:0);
}
function wantsService(g,b,c){
  if(c.developmentCity===undefined)return true;
  return policy(b,null,c.developmentCity).role!=='observe';
}
root.Development={offer,programs,roles,init,validate,summary,prepare,progress,award,policy,exposure,reason,wantsService,serviceBonus};
})(globalThis);
