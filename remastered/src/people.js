// Individual bankers share the headcount and monthly plan used by the economy.
// All previews are pure. Names, moves and promotions never consume the market RNG.
(function () {
  'use strict';
  const teams = {retail:'Retail', service:'Business', lending:'Lending', operations:'Operations & Risk'};
  const roles = Object.keys(teams);
  const titles = ['Trainee', 'Regular banker', 'Senior banker', 'Specialist', 'Manager', 'Regional director'];
  const premium = [0, 0, 250, 2200, 4000, 6100];
  const fees = {train:36000, recruit:53000, promote:30000};
  const careers = {retail:'Relationship adviser',service:'Treasury specialist',lending:'Credit analyst',operations:'Process engineer'};
  const care = {
    day:{name:'Team day',cost:300,points:4,work:.9},
    bonus:{name:'Retention bonus',cost:900,points:6,work:1}
  };
  // One unit of capacity is a quarter of a banker's month. Work and outside help
  // are monthly instructions. Named posts and leadership contracts persist.
  const tasks={
    sales:['Sales & relationships',['retail','service'],'+1 bid point'],
    service:['Onboarding & service',['retail','service'],'+12 applications and 2 contract slots'],
    credit:['Credit review',['lending','operations'],'+1 loan slot'],
    collections:['Collections',['lending','retail'],'6% less credit loss'],
    technology:['Technology',['operations'],'3% less overhead'],
    risk:['Risk & compliance',['operations','lending'],'−2 compliance risk'],
    treasury:['Treasury',['operations','service'],'+3% company fees'],
    people:['Staff support',['operations'],'+1 morale']
  };
  const leadership={mentor:'Mentor',delivery:'Service leader',controls:'Controls specialist'};
  const appointment=22000,allowance=1500,match=8000,vendorRate=6000;
  const upgrades={suite:60000,automation:45000};
  const limit=6, startMorale=68;
  const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
  function hireCost(b,count) {
    // Keep the small-bank starting price and increase the marginal cost as the bank grows.
    let total=0;
    for(let i=0;i<Math.min(limit,count);i++)total+=Math.round(9000*(1+Math.max(0,b.staff+i-7)/45));
    return total;
  }
  const first = 'Maya Leo Lena Omar Avery Nora Lucas Ana Ellis June Olivia Sofia Theo Mira Ben Nadia Alex Robin Rosa Will Jae'.split(' ');
  const last = 'Chen Davis Patel Torres Foster Park Collins Shah Nguyen Taylor James Wilson Brooks Flores Scott Ahmad Rivera Morgan Wright Li Cruz Garcia Silva'.split(' ');

  function banker(b, state, existing) {
    const n = state.serial++, key = (Number(b.id.slice(1)) || 0)*53 + n;
    return {
      id:b.id+'-'+n, name:first[key%first.length]+' '+last[(key*7+Math.floor(key/first.length))%last.length],
      age:existing ? 3+key%6 : 0, rank:existing ? 1 : 0,
      team:'', site:'', skill:'', training:null
    };
  }
  function counts(b, p={}) {
    const n = Math.max(0,b.staff+(p.hire||0));
    const policy = {...b.policy, ...p.policy};
    const service = Math.min(n, policy.service||0);
    const lending = Math.min(n-service, policy.lending||0);
    const rest = n-service-lending;
    const retail = Math.min(rest, policy.retail ?? Number(rest>=2));
    return {retail, service, lending, operations:rest-retail};
  }
  function sites(b,p={}) {
    if(globalThis.Works?.sites)return Works.sites(b,p);
    const ids=b.branches.filter(id=>id!==p.branch);
    if(p.branch&&!b.branches.includes(p.branch))ids.push(p.branch);
    return ids.map(id=>({id,district:id,type:b.facilities?.[id]||'retail'}));
  }
  // Market-level callers need district coverage. A post, by contrast, belongs
  // to exactly one site, even when there are several offices on the same street.
  const offices=(b,p)=>[...new Set(sites(b,p).map(x=>x.district))];
  function postNames(g,b,p,compact=false) {
    const list=sites(b,p), labels={'':'Regional team'},serial=new Map();
    // A pending closure must not renumber another branch while its map pin is still visible.
    const order=p?.refit?.action==='close'||p?.branch?[...sites(b),...list]:list;
    const numbers=new Map();
    for(const s of order)if(!numbers.has(s.id)){
      const n=(serial.get(s.district)||0)+1;
      serial.set(s.district,n);numbers.set(s.id,n);
    }
    for(const site of list){
      const d=g.districts.find(y=>y.id===site.district);
      if(!d)continue;
      const city=globalThis.BW?.cities?.[d.city], kind=globalThis.Econ?.offices?.[site.type]?.name||site.type||'Office';
      const number=numbers.get(site.id);
      const town=g.opts?.cities>1&&city?city:'';
      // Put the site number before the city on narrow assignment controls.
      labels[site.id]=compact?d.name+' #'+number+(town?' · '+town:''):
        (town?town+' · ':'')+d.name+' · '+kind+' #'+number;
    }
    return labels;
  }

  // Fill each job once. Respect named assignments, then expertise, then incumbency.
  function allocate(roster, need, posts, assigned=[], enrolling) {
    const remaining = new Set(roster);
    function put(x,role) {
      if (!x || !remaining.has(x) || !(need[role]>0)) return;
      x.team=role;
      need[role]--;
      remaining.delete(x);
    }
    for (const x of roster) if (!posts.includes(x.site)) x.site='';
    for (const order of assigned) put(roster.find(x=>x.id===order?.id),order?.team);
    for (const x of roster) if (x.training && (x.id===enrolling || x.team===x.training.role)) put(x,x.training.role);
    for (const x of roster) if (x.skill && (!x.team || x.team===x.skill)) put(x,x.skill);
    for (const x of roster) put(x,x.team);
    for (const x of remaining) put(x,roles.find(k=>need[k]>0));
  }
  function stateOf(b) {
    const saved=b.people;
    const heads=Object.fromEntries(roles.filter(k=>saved?.heads?.[k]).map(k=>[k,{...saved.heads[k]}]));
    const state = {heads,deputies:{...saved?.deputies},strain:saved?.strain||0,serial:saved?.serial||0, morale:saved?.morale??startMorale,lastMorale:saved?.lastMorale??null,
      roster:(saved?.roster||[]).map(x=>({...x, training:x.training && {...x.training}}))};
    while (state.roster.length < b.staff) state.roster.push(banker(b,state,true));
    if (state.roster.length > b.staff) state.roster.length=b.staff;
    return state;
  }
  function init(g,b) {
    const state=stateOf(b), c=counts(b);
    Object.assign(b.policy,{retail:c.retail,service:c.service,lending:c.lending});
    // Loading an existing roster preserves the individual department choices.
    const active=sites(b),posts=active.map(s=>s.id);
    for(const x of state.roster)if(x.site&&!posts.includes(x.site))x.site=active.find(s=>s.district===x.site)?.id||'';
    if (!roles.every(k=>state.roster.filter(x=>x.team===k).length===c[k])) allocate(state.roster,c,posts);
    cleanLeadership(state);
    b.people=state;
  }
  function cleanLeadership(state) {
    for(const role of roles){
      const eligible=id=>state.roster.some(x=>x.id===id&&x.team===role&&x.skill===role);
      if(!eligible(state.heads[role]?.id))delete state.heads[role];
      if(!eligible(state.deputies[role])||state.deputies[role]===state.heads[role]?.id)delete state.deputies[role];
    }
  }
  function releaseOrder(a,b) {
    return Number(!!a.training)-Number(!!b.training) || a.rank-b.rank ||
      Number(!!a.site)-Number(!!b.site) || a.age-b.age;
  }
  function project(b,p={}) {
    const state=stateOf(b), o=p.people||{}, n=p.hire||0;
    if (n<0) {
      const leaving=new Set([...state.roster].sort(releaseOrder).slice(0,-n));
      state.roster=state.roster.filter(x=>!leaving.has(x));
    }
    for (let i=0; i<Math.min(n,limit); i++) {
      const x=banker(b,state,false);
      if ((o.recruitId ? x.id===o.recruitId : !i) && roles.includes(o.recruit)) Object.assign(x,{skill:o.recruit, rank:3});
      state.roster.push(x);
    }
    const find=id=>state.roster.find(x=>x.id===id);
    for (const move of Array.isArray(o.posts)?o.posts:[]) {
      const x=find(move?.id);
      if (x) x.site=move.site;
    }
    const trainee=find(o.train?.id);
    if (trainee && roles.includes(o.train.role)) trainee.training={role:o.train.role,left:2};
    const promotion=find(o.promote);
    if (promotion && promotion.rank<5) promotion.rank++;
    allocate(state.roster,counts(b,p),sites(b,p).map(s=>s.id),Array.isArray(o.assign)?o.assign:[],o.train?.id);
    cleanLeadership(state);
    const action=o.lead;
    if(action&&roles.includes(action.role)){
      const role=action.role,head=state.heads[role];
      if(action.type==='appoint'){
        state.heads[role]={id:action.id,style:action.style,loyalty:72,raises:0};
        if(state.deputies[role]===action.id)delete state.deputies[role];
      }else if(action.type==='match'&&head){
        head.loyalty=85;head.raises++;delete head.offer;
      }else if(action.type==='stepDown')delete state.heads[role];
      else if(action.type==='deputy'){
        if(action.id)state.deputies[role]=action.id;
        else delete state.deputies[role];
      }
    }
    const traineeNow=state.roster.find(x=>x.training);
    if(traineeNow?.training.left===2&&state.heads[traineeNow.training.role]?.style==='mentor'&&traineeNow.team===traineeNow.training.role)
      traineeNow.training.coached=true;
    return state;
  }
  function canPromote(x) {
    return x.rank===3 && x.age>=6 || x.rank===4 && x.age>=12;
  }
  function validate(g,b,p={}) {
    const policy={...b.policy,...p.policy};
    if (p.policy?.retail!==undefined && (!Number.isInteger(policy.retail) || policy.retail<0 ||
        policy.retail+policy.service+policy.lending>b.staff+(p.hire||0))) return 'Move a banker out of another department first.';
    if (p.people===undefined) return p.refit?capacityIssue(b,p):'';
    const o=p.people;
    if (!o || typeof o!=='object' || Array.isArray(o) ||
        Object.keys(o).some(k=>!['train','promote','recruit','recruitId','posts','assign','care','cover','shift','lead','office'].includes(k))) return 'Check your banker orders.';
    if(o.care!==undefined&&(!['bonus','day'].includes(o.care)||b.staff+(p.hire||0)<1))return 'Choose a morale action for your current staff.';
    if (o.recruit!==undefined && (!(p.hire>=1) || !roles.includes(o.recruit))) return 'Include one specialist in the new hires.';
    const roster=project(b,{hire:p.hire,policy:p.policy}).roster;
    if (o.recruitId!==undefined && (!o.recruit || !roster.slice(b.staff).some(x=>x.id===o.recruitId))) return 'Choose a new hire for the specialist role.';
    const current=id=>roster.find(x=>x.id===id && x.age>0);
    if (o.train!==undefined) {
      const x=current(o.train?.id);
      if (!x || x.skill || !roles.includes(o.train?.role)) return 'Select a current generalist and a training specialty.';
      if (roster.some(y=>y.training)) return 'Wait for the current training program to finish.';
    }
    if (o.promote!==undefined) {
      const x=current(o.promote);
      if (!x || !canPromote(x)) return 'Choose an eligible specialist or manager for promotion.';
    }
    for (const key of ['posts','assign']) {
      if (o[key]===undefined) continue;
      if (!Array.isArray(o[key]) || o[key].length>roster.length) return 'Check the number of assignments.';
      const ids=new Set(), posts=sites(b,p).map(s=>s.id), slots=counts(b,p);
      for (const m of o[key]) {
        if (!roster.some(x=>x.id===m?.id) || ids.has(m.id)) return 'Check for duplicate or departing bankers.';
        ids.add(m.id);
        if (key==='posts' && m.site!=='' && !posts.includes(m.site)) return 'Choose a staffed office that will stay open, or the regional team.';
        if (key==='assign' && (!roles.includes(m.team) || --slots[m.team]<0)) return 'Check the department staffing totals.';
      }
    }
    const state=project(b,p);
    if(o.posts||p.refit){
      const issue=capacityIssue(b,p,state);
      if(issue)return issue;
    }
    if(o.shift!==undefined||o.cover!==undefined){
      const budget=availability(state);
      for(const kind of ['shift','cover'])if(o[kind]!==undefined){
        const a=o[kind];
        if(!a||Array.isArray(a)||typeof a!=='object'||Object.keys(a).some(k=>!(kind==='shift'?['task','units','from','id']:['task','units']).includes(k))||
           typeof a.task!=='string'||!Object.hasOwn(tasks,a.task)||!Number.isInteger(a.units)||a.units<1||a.units>4)
          return 'Choose a task and 25%, 50%, 75% or 100% of one month.';
        if(kind==='shift'){
          if(!tasks[a.task][1].includes(a.from))return 'Choose a task this department can handle.';
          if(Object.hasOwn(a,'id')){
            const x=state.roster.find(y=>y.id===a.id);
            if(!x||x.team!==a.from)return 'Undo the time move in Bankers before moving or releasing this banker.';
            const room=timeBudget(state,x).team;
            if(a.units>room)return x.name+' has '+room*25+'% left. Reduce the time move in Bankers first.';
          }
          if(a.units>budget[a.from])return teams[a.from]+' has only '+budget[a.from]*25+'% of a month left. Reduce the time move in Bankers first.';
        }
        if(a.task==='credit'&&!counts(b,p).lending)return 'Assign a lending banker to approve credit work.';
      }
    }
    if(o.lead!==undefined){
      const a=o.lead;
      if(!a||!roles.includes(a.role)||!['appoint','match','stepDown','deputy'].includes(a.type)||
        Object.keys(a).some(k=>!['type','role','id','style'].includes(k)))return 'Choose a department and a valid leadership action.';
      const active=b.people?.heads?.[a.role],candidate=state.roster.find(x=>x.id===a.id&&x.team===a.role&&x.skill===a.role&&x.age>0);
      if(a.type==='appoint'&&(!candidate||candidate.rank<4||active?.id===a.id||typeof a.style!=='string'||!Object.hasOwn(leadership,a.style)))
        return 'Choose a different manager or director who practices this specialty.';
      if(a.type==='deputy'&&a.id!==''&&(!candidate||active?.id===a.id))return 'Nominate another specialist in that department.';
      if(['match','stepDown'].includes(a.type)&&(!active||active.id!==a.id||!candidate))return 'Choose the current department head.';
      if(a.type==='match'&&!active?.offer)return 'This leader has no outside offer to match.';
    }
    if(o.office!==undefined){
      const j=o.office;
      if(!j||typeof j!=='object'||Array.isArray(j)||Object.keys(j).some(k=>!['site','maintenance','upgrade'].includes(k))||
        !sites(b).some(s=>s.id===j.site)||!sites(b,p).some(s=>s.id===j.site)||p.refit&&Works.siteId(p.refit)===j.site)
        return 'Choose an existing office without another renovation or closure.';
      if(j.maintenance!==undefined&&!['defer','standard','full'].includes(j.maintenance)||!j.maintenance&&!j.upgrade)
        return 'Choose a maintenance plan or an office improvement.';
      if(j.upgrade!==undefined){
        const s=sites(b).find(x=>x.id===j.site);
        if(j.upgrade==='suite'&&!Works.customerFacing(s))return 'Business suites need a customer-facing office.';
        if(!['suite','automation'].includes(j.upgrade)||s.fit)return 'This office can have one improvement. Conversion removes it.';
        if(b.controls.restrictions||p.aid||Econ.capital(b)<8||b.compliance>=85)return 'Improve capital and controls before refitting an office.';
      }
    }
    return '';
  }
  function cost(b,p={}) {
    return Object.keys(fees).reduce((n,k)=>n+(p.people?.[k]?fees[k]:0),0)
      +(care[p.people?.care]?.cost||0)*(b.staff+(p.hire||0))
      +(p.people?.cover?.units||0)*vendorRate
      +(p.people?.lead?.type==='appoint'?appointment:p.people?.lead?.type==='match'?match:0)
      +(upgrades[p.people?.office?.upgrade]||0);
  }
  function salary(x) { return 3700+premium[x.rank]; }
  function payroll(b,p) {
    const state=p || !b.people || b.people.roster.length!==b.staff ? project(b,p) : b.people;
    return state.roster.reduce((total,x)=>total+salary(x),0)+supervision(state.roster).cost+Object.values(state.heads||{}).reduce((n,h)=>n+allowance+750*h.raises,0);
  }
  function supervision(roster){
    const leaders=roster.reduce((n,x)=>n+Math.max(0,x.rank-3),0);
    const covered=14+leaders*4;
    return {leaders,covered,cost:Math.max(0,roster.length-covered)*900};
  }
  function workforce(b){
    const score=b.people?.morale??startMorale;
    const experts=b.people?.roster?.filter(x=>x.skill).length||0;
    return b.staff?Math.round(500*(.55*score/100+.45*experts/b.staff))/10:0;
  }
  function contracts(g,b,p={}){
    return g.companies.reduce((sum,x)=>sum+['deposit','payroll','merchant','treasury'].filter(k=>x[k]===b.id).length,0)
      +(globalThis.Products?.serviceCost?.(g,b,p)||0);
  }
  function pitches(g,b,p={}){
    return (p.bids||[]).filter(q=>{
      if(q.service==='loan'||q.leave)return false;
      const c=g.companies.find(c=>c.id===q.company);
      return c&&c.status!=='Closed'&&c[q.service]!==b.id;
    }).length;
  }
  // Quarters of a single banker's month. Legacy and manager moves borrow
  // from a department pool. Only a named move reserves an individual's time.
  function timeBudget(state,x,shift){
    const branch=x.site?1:0,training=x.training?2:0;
    const teaching=state.heads?.[x.team]?.id===x.id&&state.roster.some(y=>y.training?.coached&&y.training.role===x.team)?1:0;
    const task=shift?.id===x.id?shift.units:0;
    const team=Math.max(0,4-branch-training-teaching-task);
    return {branch,training,teaching,task,team};
  }
  function availability(state){
    const free={retail:0,service:0,lending:0,operations:0};
    for(const x of state.roster)free[x.team]+=timeBudget(state,x).team;
    return free;
  }
  function allocation(b,p){
    const orders=p?.people||{},prior=b.people?.inUse||{};
    const shift=orders.shift||prior.shift, cover=orders.cover||prior.cover;
    const from=k=>shift?.from===k?shift.units:0;
    const units=k=>(shift?.task===k?shift.units:0)+(cover?.task===k?cover.units:0);
    return {from,units};
  }
  const siteTeams={
    satellite:['retail'],retail:['retail','lending'],commercial:['service','lending'],
    digital:['operations','retail'],private:['retail','service'],
    flagship:['retail','service','lending'],processing:['lending','operations'],payments:['service','operations'],hq:['operations','service','retail']
  };
  function capacityIssue(b,p={},state=project(b,p)){
    const used=new Map();
    for(const x of state.roster)if(x.site)used.set(x.site,(used.get(x.site)||0)+1);
    for(const s of sites(b,p)){
      const max=Works.bankerCapacity(s),extra=(used.get(s.id)||0)-max;
      if(extra>0)return Works.offices[s.type].name+' has room for '+max+' bankers. Move '+extra+
        (extra===1?' banker':' bankers')+' elsewhere first.';
    }
    return '';
  }

  // Only used when opening a pre-limit save. Preserve coverage before duplicate roles.
  // Returning a banker to the regional team changes neither payroll nor employment.
  function restoreCapacity(b,p){
    if(!b.people?.roster?.some(x=>x.site)&&!p?.people?.posts)return 0;
    const state=p?project(b,p):b.people;
    // Fast path for ordinary months, including private views and forecasts.
    const counts=new Map();
    for(const x of state.roster)if(x.site)counts.set(x.site,(counts.get(x.site)||0)+1);
    if(!sites(b,p).some(s=>counts.get(s.id)>Works.bankerCapacity(s)))return 0;
    const overflow=[];
    for(const s of coverage(b,p||{},state)){
      if(s.staff.length<=s.capacity)continue;
      const keep=new Set(s.needed.map(k=>s.staff.find(x=>x.team===k)).filter(Boolean));
      for(const x of s.staff)if(keep.size<s.capacity)keep.add(x);
      for(const x of s.staff)if(!keep.has(x))overflow.push(x);
    }
    if(p&&overflow.length){
      const removed=new Set(overflow.map(x=>x.id));
      p.people={...p.people,posts:[...(p.people?.posts||[]).filter(y=>!removed.has(y.id)),
        ...overflow.map(x=>({id:x.id,site:''}))]};
    }else for(const x of overflow)x.site='';
    return overflow.length;
  }

  function coverage(b,p={},state=project(b,p)){
    const active=sites(b,p),posted=new Map();
    for(const x of state.roster)if(x.site){
      if(!posted.has(x.site))posted.set(x.site,[]);
      posted.get(x.site).push(x);
    }
    const mapped=active.map(s=>{
      const staff=posted.get(s.id)||[];
      const needed=[...(siteTeams[s.type]||['retail'])];
      if(s.fit==='suite'&&!needed.includes('service'))needed.push('service');
      const missing=needed.filter(k=>!staff.some(y=>y.team===k));
      const capacity=Works.bankerCapacity(s);
      // Count staff on this exact site. Shared HQ support cannot process files.
      const lenders=s.type==='processing'?staff.filter(x=>x.team==='lending').length:0;
      const loanBonus=lenders?lenders+Number(staff.some(x=>x.team==='operations')):0;
      const payments=s.type==='payments'?{merchants:4*staff.filter(x=>x.team==='service').length,
        screening:8*staff.filter(x=>x.team==='operations').length}:{};
      return {...s,...payments,staff,needed,missing,capacity,loanBonus,room:Math.max(0,capacity-staff.length)};
    });
    linkHeadquarters(mapped);
    return mapped;
  }
  const cityOf=s=>Math.floor(Number(s.district.slice(1))/6);
  // A staffed headquarters supports only one short office in the same city.
  function linkHeadquarters(mapped){
    for(const s of mapped){delete s.help;delete s.supporting}
    for(const h of mapped.filter(x=>x.type==='hq'&&x.staff.some(y=>y.team==='operations'))){
      const target=mapped.find(x=>x.type!=='hq'&&Works.customerFacing(x)&&cityOf(x)===cityOf(h)&&x.missing.length&&!x.help);
      if(target){target.help=h.id;h.supporting=target.id}
    }
  }
  // This proposes only posts. No department changes, spending or time orders.
  // A posted banker keeps their job and uses one quarter of their month.
  function autoPosts(b,p={},options={}){
    const {site,manager=false}=options,o=p.people||{},state=project(b,p);
    const fixed=new Set((o.posts||[]).map(x=>x.id));
    if(manager)for(const x of o.assign||[])fixed.add(x.id);
    const pool=Object.fromEntries(roles.map(k=>[k,[]])),free=availability(state);
    for(const x of state.roster){
      if(x.site||x.training||fixed.has(x.id)||state.heads[x.team]?.id===x.id||o.shift?.id===x.id)continue;
      pool[x.team].push(x);
    }
    for(const k of roles){
      const group=pool[k];
      // Prefer matching specialists, then seniority. Keep the manager's Retail reserve.
      group.sort((a,b)=>Number(b.skill===k)-Number(a.skill===k)||b.rank-a.rank||b.age-a.age);
      const left=free[k]-(o.shift?.from===k?o.shift.units:0);
      group.length=Math.max(0,Math.min(left,group.length-Number(manager&&k==='retail')));
    }
    const branches=coverage(b,p,state),posts=[];
    const selected=site?branches.filter(s=>s.id===site):branches;
    while(!manager||posts.length<12){
      let best=null,score=-Infinity;
      // A branch with one free seat may be able to use several departments.
      // Reserve scarce matches for sites that have fewer alternatives.
      const demand={retail:0,service:0,lending:0,operations:0};
      for(const s of selected)if(s.room)for(const k of s.missing)demand[k]++;
      const pressure=k=>demand[k]/pool[k].length;
      for(const s of selected){
        if(!s.room)continue;
        const first=s.type==='processing'?'lending':s.type==='payments'?'service':null;
        const priority=first&&s.missing.includes(first);
        const jobs=s.missing.filter(k=>pool[k].length&&(!priority||k===first));
        if(!jobs.length)continue;
        const gaps=s.missing.length-Number(!!s.help);
        // If HQ is the only reason this office is covered, free that support
        // only when another unassisted office in its city can actually use it.
        if(!gaps&&(site||!branches.some(t=>t.type!=='hq'&&Works.customerFacing(t)&&t.missing.length&&!t.help&&
            cityOf(t)===cityOf(s))))continue;
        const hq=s.type==='hq'&&jobs.includes('operations');
        const complete=gaps<=s.room&&gaps<=jobs.length;
        // Staff HQ first, finish teams within reach, then spread across empty sites.
        let rank;
        if(hq)rank=s.room>=s.missing.length?7:6;
        else if(s.supporting||priority)rank=5;
        else if(!gaps)rank=0;
        else if(complete)rank=gaps===1?4:3;
        else rank=s.staff.length?1:2;
        if(rank<=score)continue;
        const role=hq?'operations':jobs.sort((a,b)=>pressure(a)-pressure(b))[0];
        score=rank;best={s,role};
      }
      if(!best)break;
      const {s,role}=best,x=pool[role].shift();
      posts.push({id:x.id,site:s.id});
      s.staff.push(x);s.room--;s.missing.splice(s.missing.indexOf(role),1);
      if(s.type==='hq'||s.help)linkHeadquarters(branches);
    }
    // After filling essential roles, size a payments team to its actual
    // merchant book. Bankers at other centers already contribute to the pool.
    const prior=b.private?.payments?.last;
    const clients=options.merchants??(prior?.shops?Commerce46.workload(prior):prior?.contracts??0);
    if(clients>4&&b.private?.payments){
      const centers=branches.filter(s=>s.type==='payments');
      const places=selected.filter(s=>s.type==='payments');
      const count=role=>centers.reduce((n,s)=>n+s.staff.filter(x=>x.team===role).length,0);
      while(places.some(s=>s.room)&&(!manager||posts.length<12)){
        const merchants=count('service')*4,screening=count('operations')*8;
        const role=screening<Math.min(merchants,clients)&&pool.operations.length?'operations':
          merchants<clients&&pool.service.length?'service':'';
        if(!role)break;
        const s=places.find(x=>x.room),x=pool[role].shift();
        posts.push({id:x.id,site:s.id});
        s.staff.push(x);s.room--;
      }
    }
    return posts;
  }

  function recommend(g,b,p={},limits={}){
    const o={...p.people};
    const order=()=>({...p,people:o});
    const state=project(b,p);
    if(limits.sites){
      const proposed=autoPosts(b,p,{manager:true});
      if(proposed.length)o.posts=[...(o.posts||[]),...proposed];
    }
    const available=availability(project(b,order())),n=counts(b,p);
    const target=Math.max(pitches(g,b,p),Econ.control(b,p).serviceReserve||0);
    const gap=Math.max(0,contracts(g,b,order())+target-Econ.serviceSlots(b,order()));
    const compliance=b.compliance>=52;
    const falling=b.people.morale<50;
    const task=gap?'service':compliance?'risk':falling?'people':'';
    if(limits.reallocations&&!o.shift&&task){
      const from=tasks[task][1].find(k=>available[k]>=4&&n[k]>=2&&
        !(task==='service'&&k==='service')&&!(k==='lending'&&(p.bids||[]).some(x=>x.service==='loan')));
      if(from)o.shift={from,task,units:Math.min(2,gap?Math.ceil(gap/2):1)};
    }
    const gapAfter=Math.max(0,contracts(g,b,order())+target-Econ.serviceSlots(b,order()));
    if(!o.cover&&limits.vendor>=vendorRate&&(n.service&&gapAfter||b.compliance>=70)){
      o.cover={task:n.service&&gapAfter?'service':'risk',units:Math.min(Math.floor(limits.vendor/vendorRate),4,n.service&&gapAfter?Math.ceil(gapAfter/2):1)};
    }
    if(!o.lead&&limits.leadership>=match){
      const atRisk=roles.find(role=>state.heads[role]?.offer);
      if(atRisk)o.lead={type:'match',role:atRisk,id:state.heads[atRisk].id};
      else if(limits.leadership>=appointment){
        const candidate=state.roster.filter(x=>x.age&&x.rank>=4&&x.team===x.skill&&!state.heads[x.team])
          .sort((x,y)=>Number(state.deputies[y.team]===y.id)-Number(state.deputies[x.team]===x.id))[0];
        if(candidate)o.lead={type:'appoint',role:candidate.team,id:candidate.id,
          style:['lending','operations'].includes(candidate.team)?'controls':candidate.team==='service'?'delivery':'mentor'};
      }
    }
    return validate(g,b,order())?{...p.people}:o;
  }
  function outlook(g,b,p={}){
    const n=b.staff+(p.hire||0),c=counts(b,p),before=b.people?.morale??startMorale;
    // The former Service department is Retail here. Business covers employer contracts.
    const retailNeed=n?Math.min(5,Math.max(2,Math.round(n*.3))):0;
    const opsNeed=n?Math.max(2,Math.ceil(sites(b,p).length/3)):0;
    const short=Math.max(0,contracts(g,b,p)-Econ.serviceSlots(b,p));
    const focus=p.policy?.focus??b.policy.focus;
    const shock=globalThis.Strategy?.localShock?.(g,focus,b,p)||0;
    const development=!!p.people?.promote||b.people?.roster?.some(x=>x.training?.left===1);
    const factors={
      'Normal recovery':2,
      'Retail pressure':Math.min(0,c.retail-retailNeed),
      'Operations pressure':Math.min(0,c.operations-opsNeed),
      'Uncovered contracts':-Math.min(3,Math.ceil(short/6)),
      'Releases':Math.max(-6,Math.min(0,p.hire||0)*2),
      'Career progression':development?1:0,
      'Focus district conditions':Math.round(2*shock),
      'Staff support':care[p.people?.care]?.points||0,
      'Dedicated staff support':allocation(b,p).units('people'),
      'Board decision':Council.answer(b,p).morale||0,
      'Retention package':p.contest?.type==='retentionDefense'?3:0
    };
    const total=n?Object.values(factors).reduce((a,v)=>a+v,0):0;
    const after=clamp(before+total);
    return {before,after,change:after-before,factors:n?factors:{},retailNeed,opsNeed,short};
  }

  function effects(b,p) {
    const state=p || !b.people ? project(b,p) : b.people;
    const {roster}=state;
    const morale=b.people?.morale??startMorale;
    const leaders=supervision(roster).leaders;
    const careKey=p?.people?.care??b.people?.support;
    const productivity=(1+(morale-startMorale)*.003)*(care[careKey]?.work||1);
    const result={retail:0,service:0,lending:0,processing:0,risk:0,loss:1,offices:{},advice:0,
      morale,productivity,bid:(morale-startMorale)/35,overhead:1,capacity:leaders*.2,fees:1};
    const perOffice=new Map();
    const locations=p&&roster.some(x=>x.site)?new Map(sites(b,p).map(s=>[s.id,s])):null;
    let retail=0,ops=0,business=0;
    for (const x of roster) {
      const posted=x.site&&locations?.get(x.site);
      if (x.site&&Works.customerFacing({type:posted?.type||b.facilities?.[x.site]})){
        const d=posted?.district||b.sites?.[x.site]?.district||x.site;
        const count=perOffice.get(x.site)||0;
        const draw=(count<3 ? .08 : 0)+Math.max(0,x.rank-3)*.015;
        perOffice.set(x.site,count+1);
        result.offices[d]=(result.offices[d]||0)+draw;
      }
      const specialist=x.skill===x.team;
      const strength=specialist ? x.rank-2 : x.rank===2 ? .25 : 0;
      if (x.team==='retail') retail+=(x.training ? .5 : 1)+strength;
      if (x.team==='service') result.service+=2*strength-(x.training?3:0);
      if (specialist && x.team==='retail')result.advice+=2400000;
      if (specialist && x.team==='service'){business++;result.advice+=1100000;}
      if (specialist && x.team==='operations'){ops++;result.capacity+=.35;}
      if (x.training?.role==='operations')result.capacity-=.25;
      if (x.training?.role==='service')result.fees*=.86;
      if (x.training?.role==='lending')result.loss*=1.12;
      if (x.team==='lending') {
        result.lending+=strength-(x.training?1:0);
        result.loss-=strength*.05;
      }
      if (x.team==='operations') result.risk+=strength*2-(x.training?1:0);
    }
    result.retail=retail===0 && roster.length ? -.2 : Math.min(.40,.05*Math.max(0,retail-1));
    if(roster.length)result.retail+=(morale-startMorale)*.002+leaders*.015+roster.filter(x=>x.rank===2).length*.007;
    result.fees*=1+.07*Math.min(4,business);
    result.overhead=1-Math.min(.15,.04*ops);
    const {from,units}=allocation(b,p),free=availability(state);
    const execution=from('operations'),headList=Object.values(state.heads||{});
    const remote=Math.max(0,free.retail-from('retail'));
    const reviews=45*remote/4+(globalThis.Strategy?.tier(b,'digital',p)||0)*10;
    result.reviewFiles=Math.floor(reviews)+units('service')*12;
    result.collections=units('collections')*.1;
    result.loss*=Math.max(.6,1-.06*units('collections'));
    result.service+=2*units('service')-Math.ceil(from('service')*1.5);
    result.lending+=units('credit')-Math.ceil(from('lending')*.5);
    result.overhead*=1-.03*units('technology');
    result.risk+=units('risk')*2-Math.ceil(execution/2);
    result.capacity-=execution*.5;
    result.fees*=1+.03*units('treasury');
    result.bid+=units('sales');
    result.retail-=.0125*(from('retail')+roster.filter(x=>x.team==='retail'&&x.site).length);
    for(const h of headList){
      if(h.style==='delivery'){result.service+=2;result.reviewFiles+=12}
      if(h.style==='controls'){result.risk+=2;result.loss*=.96}
    }
    if(roster.some(x=>x.site)){
      for(const s of coverage(b,p||{},state)){
        result.processing+=s.loanBonus;
        if(s.help)result.offices[s.district]=(result.offices[s.district]||0)+.04;
        if(s.installing)continue;
        if(s.fit==='suite'&&s.staff.some(y=>y.team==='service'))result.service+=3;
        if(s.fit==='automation'&&s.staff.length)result.reviewFiles+=8;
      }
    }
    result.service=Math.floor(result.service);
    result.lending=Math.max(-2*roster.filter(x=>x.team==='lending').length,Math.floor(result.lending));
    result.risk=Math.min(8,Math.floor(result.risk));
    result.loss=Math.max(.7,result.loss);
    return result;
  }
  function prepare(g,b,p,ctx) {
    // Economy has already applied the branch order, headcount and policy.
    const previous={...b,staff:b.staff-(p.hire||0)};
    const applied={...p,branch:undefined,works:undefined,refit:undefined,invest:undefined};
    const pending=outlook(g,previous,applied);
    b.people=project(previous,{hire:p.hire,people:p.people});
    // Freeze opening work before customer switches, awards and monthly rank changes.
    b.people.pending=pending;
    b.people.inUse={shift:p.people?.shift,cover:p.people?.cover};
    b.people.support=p.people?.care;
    if (p.people) {
      for (const line of summary(g,previous,{hire:p.hire,people:p.people})) ctx?.log?.(line,b.id,'staff');
    }
  }
  function finish(g,b,ctx) {
    const r=b.people.pending||outlook(g,b);
    b.people.morale=clamp((b.people.morale??startMorale)+r.change);
    b.people.lastMorale={...r,after:b.people.morale,month:g.month};
    delete b.people.pending;delete b.people.support;delete b.people.inUse;
    if (r.change || (b.staff && b.people.morale<45)) {
      const line='Morale '+r.before+' → '+b.people.morale+' / 100. ';
      const why=Object.entries(r.factors).filter(([,v])=>v)
        .map(([name,v])=>name+' '+(v>0?'+':'')+v).join(', ');
      ctx?.log?.(line+why+'.',b.id,b.people.morale<45?'risk':'staff');
    }
    const mentored=new Set(b.people.roster.filter(x=>x.training?.coached).map(x=>x.training.role));
    let seniors=0;
    for (const x of b.people.roster) {
      x.age++;
      if (x.training && (x.training.left-=x.training.coached?2:1)<=0) {
        x.rank=3; x.skill=x.training.role; x.training=null;
        ctx?.log?.(x.name+' qualified as a '+teams[x.skill]+' specialist.',b.id,'staff');
      } else if (!x.skill) {
        x.rank=x.age>=12?2:x.age>=3?1:0;
        if (x.age===12) seniors++;
      }
    }
    const quit=(x,reason)=>{
      b.people.roster.splice(b.people.roster.indexOf(x),1);
      b.staff--;
      if(x.team!=='operations')b.policy[x.team]=Math.max(0,b.policy[x.team]-1);
      ctx?.log?.(x.name+' left '+teams[x.team]+' '+reason+'.',b.id,'staff');
    };
    const staff=b.people;
    cleanLeadership(staff);
    for(const role of roles){
      const head=staff.heads[role];
      if(!head)continue;
      const x=staff.roster.find(y=>y.id===head.id);
      if(head.offer){
        quit(x,'after the outside offer expired');
        delete staff.heads[role];
        const next=staff.roster.find(y=>y.id===staff.deputies[role]);
        ctx?.log?.(teams[role]+' needs a new head.'+(next?' Review nominated successor '+next.name+'.':''),b.id,'staff');
        continue;
      }
      const active=head.style==='mentor'?mentored.has(role):
        head.style==='controls'?b.compliance>25||b.loans>0:contracts(g,b)>0;
      head.change=(active?2:-3)+(staff.morale<45?-6:staff.morale>=82?1:0)+(b.distress?-4:0);
      head.loyalty=clamp(head.loyalty+head.change);
      if(head.loyalty<=40){
        head.offer=true;
        ctx?.log?.(x.name+' has an outside offer. Match it next month in Careers & training or appoint a replacement.',b.id,'staff');
      }
    }
    staff.strain=staff.morale<=15?staff.strain+1:0;
    if(staff.strain>=3&&b.staff>5){
      const candidate=[...staff.roster].filter(x=>!x.training&&staff.heads[x.team]?.id!==x.id).sort(releaseOrder)[0];
      if(candidate){quit(candidate,'after three months of low morale');staff.strain=0}
    }
    cleanLeadership(staff);
    if (seniors) ctx?.log?.(seniors===1?'One banker reached senior rank.':seniors+' bankers reached senior rank.',b.id,'staff');
  }
  function transfer(g,a,b,lot,q) {
    if (lot.type!=='branch' && lot.type!=='bank') return;
    const from=stateOf({...a,staff:a.staff+q.staff}), to=stateOf({...b,staff:b.staff-q.staff});
    const sold=lot.site||q.site||lot.district;
    const move=from.roster.slice().sort((x,y)=>Number(y.site===sold)-Number(x.site===sold)).slice(0,q.staff);
    from.roster=from.roster.filter(x=>!move.includes(x));
    if(move.length){
      to.morale=clamp((from.morale*move.length+to.morale*to.roster.length)/(move.length+to.roster.length));
      to.lastMorale=null;
    }
    // An employee sent with an unstaffed sale may have served another branch.
    // A matching district ID at the buyer is not a transfer of that post.
    for(const x of move)if(x.site)x.site=q.siteMap?.[x.site]||(x.site===sold?q.newSite:'')||'';
    to.roster.push(...move);
    for(const job of roles){
      if(!to.heads[job]&&move.some(x=>x.id===from.heads[job]?.id))to.heads[job]=from.heads[job];
      if(!to.deputies[job]&&move.some(x=>x.id===from.deputies[job]))to.deputies[job]=from.deputies[job];
    }
    cleanLeadership(from);cleanLeadership(to);
    for (const [bank,state] of [[a,from],[b,to]]) {
      bank.people=state;
      const active=new Set(sites(bank).map(s=>s.id));
      for (const x of state.roster) if (!active.has(x.site)) x.site='';
      for (const key of ['retail','service','lending']) bank.policy[key]=state.roster.filter(x=>x.team===key).length;
    }
  }
  function summary(g,b,p={}) {
    const lines=[], o=p.people||{};
    if (!p.people && !(p.hire<0)) return lines;
    const {roster}=project(b,p), lookup=id=>roster.find(x=>x.id===id);
    if (p.hire<0) for (const x of b.people?.roster||[]) if (!lookup(x.id)) lines.push((Object.values(p.world?.regional||{}).some(r=>r.move)?'Relocate ':'Release ')+x.name);
    if (o.recruit) lines.push('Recruit '+(roster.find(x=>!x.age && x.skill)?.name||'banker')+' · '+teams[o.recruit]+' specialist');
    if (o.train) lines.push('Train '+(lookup(o.train.id)?.name||'banker')+' in '+teams[o.train.role]+ (lookup(o.train.id)?.training?.coached?' · 1 month with mentor':' · 2 months'));
    if (o.promote) lines.push('Promote '+(lookup(o.promote)?.name||'banker')+' to '+titles[lookup(o.promote)?.rank]);
    if(o.care&&care[o.care])lines.push(care[o.care].name+' · $'+(care[o.care].cost*roster.length).toLocaleString('en-US')+' · +'+care[o.care].points+' morale');
    const labels=postNames(g,b,p);
    if(o.shift){
      const source=lookup(o.shift.id)?.name||teams[o.shift.from]+' team';
      lines.push(source+' → '+tasks[o.shift.task]?.[0]+' · '+o.shift.units*25+'% of one month · this month only');
    }
    if(o.cover)lines.push('Temporary '+tasks[o.cover.task]?.[0]+' help · '+o.cover.units*25+'% of one month · $'+(vendorRate*o.cover.units).toLocaleString('en-US'));
    if(o.office)lines.push((labels[o.office.site]||'Office')+' · '+[o.office.maintenance&&o.office.maintenance+' upkeep',o.office.upgrade==='suite'?'business suite · $60,000':o.office.upgrade==='automation'?'automation · $45,000':''].filter(Boolean).join(' · '));
    if(o.lead){
      const {id,type,style,role}=o.lead;
      const action={appoint:'Appoint '+leadership[style]+' · $22,000',deputy:id?'Name successor':'Clear successor',match:'Match offer · $8,000',stepDown:'End head appointment'};
      lines.push(teams[role]+' · '+action[type]+(id?' · '+(lookup(id)?.name||'Banker'):''));
    }
    for (const x of Array.isArray(o.posts)?o.posts:[]) if (lookup(x?.id))lines.push(lookup(x.id).name+' → '+(labels[x.site]||'Unavailable office')+(x.site?' · 25% each month':''));
    for (const x of Array.isArray(o.assign)?o.assign:[]) if (lookup(x?.id)) lines.push(lookup(x.id).name+' to '+teams[x.team]);
    return lines;
  }
  globalThis.People={init,validate,cost,payroll,prepare,finish,transfer,effects,summary,
    teams,roles,titles,fees,salary,canPromote,counts,offices,sites,postNames,project,
    limit,hireCost,supervision,contracts,pitches,care,careers,outlook,workforce,tasks,leadership,appointment,allowance,match,vendorRate,upgrades,timeBudget,availability,capacityIssue,restoreCapacity,coverage,autoPosts,recommend};
})();
