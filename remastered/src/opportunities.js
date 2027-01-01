/* Three invitations a month, rotated across six district profiles.
   Menus use the public seed. Only submitted bids use settlement draws. */
(function(root){
  'use strict';
  const types={
    deposit:['retail','Retail','A higher deposit rate helps.',75000,7500,
      ['Household savings transfer','Downtown savings transfer','Alumni savings transfer','Retiring machinist’s savings','Home sale proceeds','Family inheritance']],
    fee:['service','Business','Business banking expertise helps.',4200,420,
      ['Clinic fundraiser collections','Downtown festival payments','Alumni gift processing','Trade show payments','Homeowners’ association dues','County fair ticketing']],
    loyalty:['operations','Operations','Low compliance risk helps.',8,.4,
      ['Senior fraud prevention','Small business safety clinic','Student budgeting workshop','Worker savings workshop','First home buyer clinic','Online safety workshop']],
    loan:['lending','Lending','Lower loan rates improve your bid.',105000,9500,
      ['Medical practice expansion','Restaurant renovation','Campus printing equipment','Machine shop upgrade','Builder’s equipment loan','Freight depot renovation']],
    wealth:['retail','Retail','Advisory services strengthen your pitch.',190000,12500,
      ['Physician’s private account','Hotel owner’s trust','Endowed chair savings','Factory founder’s estate','Family investment account','County judge’s trust']],
    payroll:['service','Business','A treasury program improves your bid.',125000,7500,
      ['Clinic payroll conversion','Resort staff accounts','Faculty payroll','Factory payroll','Contractor payroll','Transit worker accounts']],
    business:['service','Business','Commercial expertise helps you win.',90000,6000,
      ['Pharmacy operating account','Convention center deposits','Bookstore cooperative','Local supplier account','Builders’ association funds','Freight broker account']],
    public:['operations','Operations','Good controls make public bids stronger.',175000,15000,
      ['Public health reserves','Visitor bureau funds','Library reserve account','Industrial district reserves','Parks reserve account','Municipal banking bid']]
  };
  const rotations=[['deposit','fee','loyalty'],['wealth','payroll','loan'],['business','public','deposit'],['loan','loyalty','fee'],['wealth','business','public'],['payroll','loan','deposit']];
  const money=n=>'$'+n.toLocaleString('en-US');
  // Client money behind each account dollar when a 4.8 bank wins an estate.
  const estate=8;
  const loyaltyGain=(b,o)=>Math.round(Math.min(o.value,100-b.strategy.loyalty[o.d.id])*10)/10;
  function offers(g){
    const {seed,month,districts}=g;
    // Five is coprime with every map size, cycling through each district.
    const turn=month-1,season=Math.floor(3*turn/districts.length);
    return rotations[turn%rotations.length].map((kind,i)=>{
      const [role,team,driver,base,step,names]=types[kind];
      const slot=(i+season+seed)%3;
      const index=(seed+5*(3*turn+slot))%districts.length;
      const d=districts[index],variation=(seed+index*7+month*13)%11;
      const value=kind==='loyalty'?8+variation%5:Math.round(base+variation*step);
      const fee=kind==='fee'?value:Math.round(value*(kind==='business'?.025:kind==='loan'?.018:0));
      return {kind,role,team,driver,d,value,fee,name:names[index%6]};
    });
  }
  const location=(g,d)=>(g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name;
  function reward(o,b,fmt=money){
    if(o.kind==='fee')return fmt(o.fee)+' one-time fee';
    if(o.kind==='loyalty')return '+'+loyaltyGain(b,o)+' local loyalty';
    if(o.kind==='loan')return fmt(o.value)+' loan + '+fmt(o.fee)+' fee';
    return fmt(o.value)+' in deposits'+(o.fee?' + '+fmt(o.fee)+' fee':'');
  }
  const capacity=d=>Math.max(0,d.population-Object.values(d.households).reduce((t,n)=>t+n,0));
  function shortage(g,b,o,p={},room){
    if(!root.People.counts(b,p)[o.role])return 'Assign a banker to '+o.team+' in Bankers.';
    if(o.kind==='loyalty'&&loyaltyGain(b,o)<=0)return 'Local loyalty is already at 100.';
    if(['deposit','wealth','payroll'].includes(o.kind)&&capacity(o.d)<=0&&!o.d.households[b.id])return 'This district has no unbanked households.';
    if(o.kind==='loan'){
      const gate=root.Products.gate?.(g,b,'business',p);
      if(gate)return gate;
      const risk=room?b.compliance:root.Econ.riskReport(g,b,p).base;
      if(risk>=80)return 'Lower compliance risk below 80 to bid.';
      const committed=room?g.loans.filter(l=>l.bank===b.id&&l.opened===g.month).length:0;
      if(root.Econ.loanSlots(b,p)<=committed)return 'The lending team has no open slots.';
      if(room&&!(room[b.id]>=o.value))return 'Cash or capital is insufficient after company lending.';
    }
    return '';
  }
  function validate(g,b,p={}){
    const id=p.opportunity;
    if(id===undefined||id===null||id==='')return '';
    const o=offers(g).find(x=>x.d.id===id);
    return o?shortage(g,b,o,p):'Choose one of this month’s customer opportunities.';
  }
  function score(b,o,p={}){
    const pol={...b.policy,...p.policy},d=o.d.id;
    const sites=(root.Works?.sites(b,p)||root.People.sites(b,p)).filter(s=>s.district===d&&!root.Works?.offices[s.type]?.backOffice).length;
    const focused=pol.focus===d,team=root.People.counts(b,p)[o.role],e=root.Strategy.effects(b,p);
    const staff=root.People.effects(b,p);
    const services={...b.products,...p.products};
    const advantage=o.kind==='deposit'?Math.min(6,pol.depositRate)+e.retail*6:
      o.kind==='loan'?Math.max(-4,10-pol.loanRate)+e.lending:
      o.kind==='wealth'?(services.wealth!=='off'||b.private?.scale?3*e.wealth:0)+e.retail*6:
      o.role==='service'?e.commercial*.45+staff.service*.25+Number(o.kind==='payroll'&&services.business==='treasury')*3:
      Math.max(0,3-b.compliance/20)+e.risk*.5;
    const power=b.rep/18+Math.min(3,team)*1.6+(sites?Math.min(6,2+sites):0)+(focused?4:0)+
      (staff.offices[d]||0)*10+(staff.bid||0)+b.training*.4+advantage;
    return {power,sites,focused,team,morale:staff.morale??b.people?.morale??68};
  }
  function summary(g,b,p={}){
    if(!p.opportunity)return [];
    const o=offers(g).find(x=>x.d.id===p.opportunity);
    return o?['Pursue '+o.name+' · '+location(g,o.d)+' · '+reward(o,b)+' if won'+
      (o.kind==='loan'?' · funded only from remaining lending capacity, +4 risk':'')]:[];
  }
  function note(o,b,p){
    if(o.kind==='loan'){
      const rate=root.Products.newRate(b,'business',p.policy?.loanRate??b.policy.loanRate,p);
      return 'If won, lend at '+rate.toFixed(2)+'% and take +4 compliance risk. Company loans have first priority for cash and staff.';
    }
    if(o.kind==='wealth'&&b.private?.scale)return 'A win brings '+money(o.value*estate)+' of client money to Wealth.';
    if(o.kind==='wealth')return 'An active advisory program can win a referral worth '+money(Math.round(o.value*.25))+' under advice.';
    if(o.kind==='payroll')return 'Enroll up to 12 households in this district.';
    if(o.kind==='public')return 'A win adds two points of corporate attention.';
    if(o.kind==='business')return 'Receive operating deposits and a 2.5% onboarding fee.';
    if(o.kind==='loyalty')return 'A public workshop can reduce future withdrawals.';
    return o.kind==='fee'?'Earn a service fee without a new deposit.':'Add local savings customers and their balances.';
  }
  function render(g,b,p={}){
    const {esc,money:fmt}=root.UI;
    return `<section class="panel"><div class="between"><h2>Customer opportunities</h2><span class="pill">Month ${g.month} · ${b.strategy.wins||0} wins</span></div>
      <p class="small">Pursue one customer this month. Wins improve reputation by 3. Company contracts are separate bids.</p>
      <div class="g3 top">${offers(g).map(o=>{
        const id=o.d.id,on=p.opportunity===id,problem=shortage(g,b,o,p);
        const {power,sites,focused,team,morale}=score(b,o,p);
        return `<div class="hint stack" style="gap:8px">
          <div class="between"><button class="inlinelink" data-act="district:${esc(id)}">${esc(location(g,o.d))}</button>
          ${focused?'<small>Focused</small>':`<button class="flat" data-act="pitchfocus:${esc(id)}">Focus here</button>`}</div>
          <h3>${esc(o.name)}</h3><b class="good">${reward(o,b,fmt)}</b>
          <small>${note(o,b,p)}</small>
          ${root.Street?.enabled(g)?StreetUI.preview(g,b,p,o):''}
          ${problem?`<small class="warn">${esc(problem)}</small>`:
            `<small>${team} in ${o.team} · ${sites} office${sites===1?'':'s'} · ${morale} morale<br>Bid strength ${power.toFixed(1)} · ${o.driver}</small>`}
          <button data-act="pursue:${esc(id)}" class="${on?'secondary':''}" aria-pressed="${on}"
            style="margin-top:auto" ${!on&&(problem||g.over)?'disabled':''}>${on?'Withdraw bid':p.opportunity?'Switch bid':'Pursue customer'}</button>
        </div>`;
      }).join('')}</div>
      <section class="art45 top"><h4>How does bidding work?</h4>
        <small>Focusing adds 4 points. A local office adds 3 and each additional office adds 1, up to 6. Competing bids gain up to 5 points from customer preferences. Highest score wins. A lone bid can be declined. Deposits bring matching cash and an obligation to the customer. Only fees add immediate income. Local opportunity loans use remaining capacity before routine lending.</small>
      </section></section>`;
  }
  function award(b,o,room,slots){
    const s=b.strategy;
    s.wins=(s.wins||0)+1;
    b.rep=Math.min(100,b.rep+3);
    if(o.kind==='loan'){
      // Reserve against the same cash and capital limit as company loans.
      // Principal posts after repayments so it starts accruing next month.
      room[b.id]-=o.value;slots[b.id]=1;
      b.compliance=Math.min(100,b.compliance+4);
    }else if(o.kind==='loyalty')s.loyalty[o.d.id]=Math.min(100,s.loyalty[o.d.id]+o.value);
    else if(o.kind!=='fee'){
      o.d.deposits[b.id]=(o.d.deposits[b.id]||0)+o.value;
      const count=Math.min(capacity(o.d),o.kind==='payroll'?12:o.kind==='deposit'?3:1);
      o.d.households[b.id]=(o.d.households[b.id]||0)+count;
      if(o.kind==='wealth'&&b.private?.scale){
        const w=b.private.scale.book.wealth;
        w.assets+=o.value*estate;w.mix.private+=o.value*estate;
      }else if(o.kind==='wealth'&&b.products.wealth!=='off'){
        const referral=Math.round(o.value*.25);
        b.products.assets+=referral;
        const row=(b.products.byDistrict??={})[o.d.id]??={assets:0,fee:0,centers:0};
        row.assets+=referral;
      }
      if(o.kind==='public')b.controls.attention=Math.min(100,b.controls.attention+2);
    }
    b.income.fees+=o.fee;
  }
  function settle(g,banks,orders,ctx,room={}){
    const slots={};
    if(!banks.some(b=>orders[b.id]?.opportunity))return slots;
    const seats=new Set(g.players.filter(p=>p.active).map(p=>p.bank));
    const contests=offers(g).map(o=>({o,bidders:banks.filter(b=>{
      if(orders[b.id]?.opportunity!==o.d.id)return false;
      const blocked=shortage(g,b,o,{},room);
      if(blocked&&root.Street?.enabled(g))Street.report(b,'skipped',o.name,blocked);
      if(blocked)ctx.log(o.name+' bid lapsed. '+blocked,b.id,'deal');
      return !blocked;
    })})).filter(x=>x.bidders.length);
    if(!contests.length)return slots;
    for(const b of banks)if(!root.Street?.enabled(g)&&!seats.has(b.id)&&!orders[b.id]?.opportunity){
      const best=contests.filter(x=>!shortage(g,b,x.o,{},room))
        .sort((x,y)=>score(b,y.o).power-score(b,x.o).power)[0];
      if(best)best.bidders.push(b);
    }
    for(const {o,bidders} of contests){
      const ranks=bidders.map(b=>({b,power:score(b,o).power,draw:ctx.rng()}));
      ranks.sort((x,y)=>y.power+5*y.draw-(x.power+5*x.draw));
      const lead=ranks[0];
      const won=ranks.length>1||lead.draw<Math.min(.9,Math.max(.42,.32+lead.power/38));
      const prize=reward(o,lead.b);
      if(won)award(lead.b,o,room,slots);
      const label=o.name+' · '+location(g,o.d);
      for(const {b} of ranks){
        const result=!won?'The customer declined your offer.':lead.b===b?
          'You won '+prize+(ranks.length>1?' against '+(ranks.length-1)+' rival bid'+(ranks.length>2?'s':''):'')+'. Reputation +3.':
          lead.b.name+' won the customer. Your bank received no award.';
        if(root.Street?.enabled(g))Street.report(b,won&&lead.b===b?'won':'lost',o.name,result);
        ctx.log(label+'. '+result,b.id,'deal');
      }
    }
    return slots;
  }
  function fund(g,banks,orders,ctx,slots){
    if(!Object.keys(slots).length)return;
    // Each month's three offers contain at most one credit opportunity.
    const loan=offers(g).find(o=>o.kind==='loan');
    if(!loan)throw Error('No local loan matches reserved lending capacity.');
    const {d,value}=loan;
    for(const b of banks)if(slots[b.id]){
      const rate=root.Products.newRate(b,'business',b.policy.loanRate);
      root.Products.add(b.private.book[d.id]??={},{business:{principal:value,rate,late:0}});
      d.loans[b.id]=(d.loans[b.id]||0)+value;
      ctx.log('Funded '+money(value)+' in '+d.name+' at '+rate.toFixed(2)+'%. Compliance risk +4.',b.id,'deal');
    }
  }
  root.Opportunities={shortage,validate,summary,render,settle,fund,offers,score};
})(globalThis);
