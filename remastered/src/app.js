(()=>{'use strict';
const sample=document.currentScript?.hasAttribute('data-layout-preview');
let layout=sample?BWLayout.defaults():BWLayout.load(),tabGroup=null;
const $=q=>document.querySelector(q),app=$('#app'),box=$('#box'),connect=$('#connections'),slot='BranchWars.Remastered.IIII.1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n=0)=>Number.isFinite(n)?(n<0?'−':'')+'$'+Math.round(Math.abs(n)).toLocaleString('en-US'):'—',short=(n=0)=>Math.abs(n)>=9.995e8?(n<0?'−':'')+'$'+(Math.abs(n)/1e9).toFixed(2)+'b':Math.abs(n)>=1e6?(n<0?'−':'')+'$'+(Math.abs(n)/1e6).toFixed(2)+'m':Math.abs(n)>9999?(n<0?'−':'')+'$'+(Math.abs(n)/1000).toFixed(1)+'k':money(n),pct=n=>Number.isFinite(n)?n.toFixed(1)+'%':'—',nfmt=n=>Number(n||0).toLocaleString('en-US'),bank=(g,id)=>g.banks.find(b=>b.id===id);
let ttl;const toast=t=>{let el=$('#toast');(box.open?box:$('#map-window[open]')||document.body).append(el);el.textContent=t;clearTimeout(ttl);ttl=setTimeout(()=>{el.textContent=''},3800)};
globalThis.UI={esc,money,pct,bank,toast};
const icons={
 capitol:'M2 21h20m-18-3h16M6 9a6 6 0 0 1 12 0M4 10h16M12 3V1m-6 12v2m4-2v2m4-2v2m4-2v2',
 van:'M6 17H2V6h12v11h-4m4-8h5l3 5v3h-2m-4 0h-2M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM6 10h4m-2-2v4',
 image:'M4 5h16v14H4ZM7 9h5m4 0h1M7 15h10',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20m-10-10c6 5 6 15 0 20m0 0C6 17 6 7 12 2',
 wealth:'M3 19h18M4 15l6-6 4 4 7-9m-6 0h6v6M4 18v-3m6 3v-5m5 5v-2m6 2v-5',
 project:'M3 20V9h6v11m0 0V4h6v16m0 0v-7h6v7M2 20h20M5 6l4-4',
 terminal:'M5 3h14v18H5zM8 6h8v5H8zM8 14h1m3 0h1m3 0h.1M8 17h1m3 0h1m3 0h.1',
 card:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 5h20M6 15h4',
 compare:'M3 21V9h7v12M14 21V3h7v18M2 21h20',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 undo:'M8 5 3 10l5 5M3 10h11a7 7 0 0 1 7 7v2',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 shield:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6L12 2ZM8 12l3 3 5-6',
 path:'M4 19v-9m8 9V5m8 14V9M2 20h20M2 6l9-4 9 3',
 bank:'M2 9h20L12 3 2 9Zm0 12h20M5 12v6m5-6v6m4-6v6m5-6v6',
 city:'M3 21V6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15',
 people:'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M5 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M17 3a4 4 0 0 1 0 8m1 4a5 5 0 0 1 4 5',
 desk:'M4 5h16v16H4zM9 3h6v4H9zm-1 9h8m-8 4h6',
 companies:'M2 21h20M4 21V4h10v17m0-11h6v11M8 8h2m-2 4h2m-2 4h2m7 0h1',
 chart:'M3 3v18h18M7 16v-4m5 4V8m5 8V5',
 book:'M4 3h16v18H4zM8 3v18m4-14h4m-4 5h4',award:'M8 3h8v6a4 4 0 1 1-8 0zm0 2H3c0 5 1 7 6 7m7-7h5c0 5-1 7-6 7m-3 1v6m-5 1h10',
 trend:'M3 17l6-6 4 4 8-10m-7 0h7v7',chev:'M5 12h14m-6-6 6 6-6 6',save:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',folder:'M3 5h7l2 3h9v12H3z',close:'M6 6l12 12M6 18 18 6',gear:'M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4M7 16v4',
 person:'M6 21v-2a6 6 0 0 1 12 0v2M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 cloud:'M6 18a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9Z',
 github:'M6 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M6 8v10m0 4a2 2 0 1 0 0-4 2 2 0 1 0 0 4M18 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4M18 7c0 9-12 2-12 10',
 peer:'M8 8 5 11a5 5 0 0 0 7 7l3-3m1 1 3-3a5 5 0 0 0-7-7L9 9m0 6 6-6',
 help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
 clock:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2',home:'M2 11l10-8 10 8M5 9v12h14V9M10 21v-7h4v7',flag:'M5 21V3h14l-4 5 4 5H5'
};
const icon=k=>icons[k]?`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`:'';
const btn=(a,t,cls='',dis=false)=>`<button class="${cls}" data-act="${esc(a)}" ${dis?'disabled':''}>${t}</button>`,icbtn=(a,k,label)=>`<button class="square" aria-label="${label}" title="${label}" data-act="${a}">${icon(k)}</button>`;
const logo=`<div class="logo">${icon('bank')} Branch Wars <span class="edition">CORE IIII · 4.9</span></div>`;
const kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`,tag=(t,c='')=>`<span class="pill ${c}">${t}</span>`,bar=(v,c='')=>`<div class="bar"><i style="width:${Math.min(100,Math.max(0,v))}%;background:${c||'var(--green)'}"></i></div>`;
const opt=(id,x,v)=>`<option value="${esc(id)}" ${String(v)===String(id)?'selected':''}>${esc(x)}</option>`,sel=(k,t,opts,v)=>`<label>${t}<select data-key="${k}">${Object.entries(opts).map(([id,x])=>opt(id,x,v)).join('')}</select></label>`;
const inp=(k,t,v,min=0,max=100,step=1)=>`<label>${t}<input type="number" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${esc(v)}"></label>`,check=(k,t,v)=>`<label><input type="checkbox" data-key="${k}" ${v?'checked':''}>${t}</label>`;
const hdr=(u,h,extra='')=>`<div class="between pagehead"><div><div class="upper">${u}</div><h2>${h}</h2></div>${extra}</div>`;
const dlg=(title,body,foot='')=>{document.body.append($('#toast'));box.innerHTML=`<div class="between dialoghead"><h2>${esc(title)}</h2>${icbtn('dismiss','close','Close')}</div><div class="dialogbody">${body}</div>${foot?'<div class="dialogfoot">'+foot+'</div>':''}`;Workspace.choices(box);if(!box.open)box.showModal();box.scrollTop=0};
const tabs=(obj,active,action)=>`<div class="tabs">${Object.entries(obj).map(([k,t])=>btn(action+':'+k,t,k===active?'on':'')).join('')}</div>`;
// Release the temporary atlas when the picker closes. The in-game atlas
// uses the same SVG definitions, search controls and keyboard commands.
box.addEventListener('close',()=>{if(!box.open&&box.querySelector('#choose47'))box.replaceChildren()});
const National=UI.National=createNationalUI({esc,btn,icon,kv,money,short,toast});
const US=createUSUI({esc,btn,icon,kv,money,short,toast,National});
const newCampaign=()=>({...BW.clone(BW.defaults),targets:{...BW.defaults.targets,earnings:10000000},boomtowns:true,mainStreet:true,groups:true,divisions:true,nation:true,scale:true,world:true,events:'normal',scandals:false,hometown:Nation.defaultTown,established:false});
let s=newCampaign(),stage='start',G,g,pid='p0',p,b,plan={},locks={},tab='city',district='d0',company='c3',city=0,network=false,locked=false,handoff=false,chart='profit',journal=0,filter='all',submitting=false;
const colorNames=['Pine','Coral','Indigo','Orchid','Ochre','Teal','Clay','Olive','Blue','Berry','Violet','Lagoon','Moss','Rust','Slate','Plum'];
function brands(){
 return '<section id="brands"><h3>Bank names, badges & colors</h3><p class="small">Use up to three letters for each badge. A color swap keeps banks distinct. The first '+s.humans+' seat(s) are human.</p>'+
 s.roster.map((z,i)=>'<div class="brandline"><label>'+(i<s.humans?'Player ':'Computer ')+(i+1)+'<input maxlength="30" data-key="bankname.'+i+'" value="'+esc(z.name||Econ.names[i])+'"></label><label>Badge<input maxlength="3" placeholder="Auto" data-key="badge.'+i+'" value="'+esc(z.badge)+'"></label><div style="border-left:6px solid '+BW.colors[z.color]+';padding-left:7px">'+sel('color.'+i,'Color',colorNames,z.color)+'</div></div>').join('')+'</section>';
}
const scenarios={community:'Community bank',founder:'Founder',regional:'Regional bank',network:'Branch network',turnaround:'Turnaround',sandbox:'Custom sandbox'};
const briefs={community:'Your first branch has an established customer base. Keep local employers loyal while expanding across the river.',founder:'Start with capital and a clean slate. Hire a team and build trust before your first contracts come due.',regional:'Take the helm of three offices. Balance the needs of a growing loan book against your expansion plans.',network:'Run three branches in every city. Drag the map to explore your network and choose where to build next.',turnaround:'A strained balance sheet and compliance problems await. Restore confidence before your next examination.',sandbox:'Set your opening capital, rivals and rules. Leave objectives unchecked and choose unlimited play for an open-ended campaign.'};
const modeLabels={solo:'Solo',pass:'Pass & Play',online:'Online Game',hosted:'Room server',github:'GitHub',peer:'Same network'},modes={solo:['person','Manage one bank against AI rivals. Play and save offline.'],pass:['people','Share this device. Each executive locks a private plan before passing control.'],online:['globe','Play one opponent anywhere. Host or join with a room code. No account, server or router setup.'],hosted:['cloud','For 2 to 16 players. Someone must run the Branch Wars room server.'],github:['github','Exchange orders in a GitHub repository. The host’s browser processes months when available.'],peer:['peer','Two players on one home or office network. Exchange private codes or use a shared folder.']};
const rules={classic:'At least 55% share',leader:'Largest market share',majority:'Absolute majority',lead:'Minimum lead',proportional:'Proportional points'};
const isNet=m=>['github','hosted','peer','online'].includes(m),paired=m=>m==='peer'||m==='online';
const presets={custom:'Custom goals',classic:'Classic',financial:'Financial powerhouse',dominance:'Domination',survival:'Survival',sandbox:'Sandbox'};
const descriptions={custom:'Choose one goal or combine several. Meet the targets before the deadline.',classic:'Finish with the highest enterprise score out of 1,000.',financial:'Finish with the most cumulative net earnings.',dominance:'Hold at least 55% of every district in the same month.',survival:'Remain the only active bank.',sandbox:'Play indefinitely without receivership or a forced buyout victory.'};

const authority=()=>Managers.settings(b,plan);
function assignAuthority(patch){
 change({mandates:{...plan.mandates,...patch}});
}
function managersView(){
 const conf=authority();
 return '<section class="panel stack officials"><div class="between"><h3>Department managers</h3>'+tag(Object.values(conf).filter(v=>v?.mode==='auto').length+' automatic departments')+'</div>'+
 '<p>Set each team separately. Suggestions wait for your approval. Automatic orders appear in Review and respect direct instructions. All limits below apply per month.</p>'+
 '<div class="chiprow">'+btn('authority:manual','I make these decisions')+btn('authority:suggest','Ask for suggestions')+btn('authority:auto','Use suggested limits')+'</div>'+
 '<div class="g2 assigned45">'+Object.entries(Managers.departments).map(([k,[title,help,cap,max]])=>{
    const o=conf[k]||{mode:'manual',budget:cap};
    return '<div class="detail stack">'+sel('authority.'+k,title,Managers.modes,o.mode)+'<small>'+help+'</small>'+
     (max?inp('ceiling.'+k,'Monthly limit ($)',o.budget,0,max,1000):'')+'</div>'
 }).join('')+'</div>'+
 inp('mandate.floor','Extra cash protected above your minimum ($)',conf.floor||0,0,50000000,10000)+
 '<small>For these teams, a $0 limit allows free changes only. A promotion or appointment can also raise monthly payroll. Managers cannot dismiss people, close branches or acquire banks.</small>'+
 (g.opts.groups&&!g.opts.scale?inp('p.groupBudget','Financial group · launches and credentials ($)',policy().groupBudget||0,0,250000,1000):'')+
 '<div class="chiprow">'+btn('pane:research','Plan research')+btn('review','Preview decisions','primary')+'</div></section>';
}
function managementReview(proposal){
 const rules=authority(),enabled=Object.values(Managers.departments).length&&Object.keys(Managers.departments).some(k=>rules[k]?.mode&&rules[k].mode!=='manual');
 if(!enabled&&!Street.enabled(g)&&!g.opts.boomtowns)return '';
 return '<section class="hint stack managerReview45"><div class="between"><h3>Manager decisions</h3>'+btn('hold',plan.hold?'Resume this month':'Pause for this month')+'</div>'+
 (plan.hold?'Department actions and automatic city financing are paused. Main Street also pauses new automatic bids. Household lending, existing contracts and cash policies remain separate.':
 proposal.results.map(row=>'<div class="between"><div><b>'+esc(row.text)+'</b><br><small>'+money(row.cost)+' · '+esc(row.blocked|| (row.applied?'Included automatically':'Waiting for approval'))+'</small></div>'+
 (row.blocked?'':row.applied?tag('Included'):btn('adopt:'+row.key,'Approve'))+'</div>').join('')||'<small>No additional work proposed this month. A research queue stops after its final goal.</small>')+
 '<small>These decisions use the last settings in this plan. If you change other orders, review the totals again.</small></section>';
}
function goalEditor(){
 const cfg=authority(),queue=cfg.queue||[],rule=cfg.research||{mode:'manual',budget:40000},path=Strategy.paths[goalPath],q=Strategy.progress(b,goalPath);
 const remaining=Math.max(0,path.costs[goalTier-1]-q.paid);
 const months=path.costs.slice(q.at,goalTier).reduce((sum,target,i)=>sum+Math.ceil((target-(i?path.costs[q.at+i-1]:q.paid))/Math.max(1,rule.budget)),0);
 return '<section id="researchgoals" data-topic45="Manager queue" class="art45 panel"><h4>Research queue · '+queue.length+' / 5</h4><div class="stack top"><p>Pick a goal and a monthly pace. A manager advances one tier at a time. Direct funding takes priority. Pause anytime by choosing I decide.</p>'+
 '<div class="g2">'+sel('goalpath','Research path',Object.fromEntries(Object.entries(Strategy.paths).map(([id,x])=>[id,x.name])),goalPath)+
 sel('goaltier','Goal',Object.fromEntries(path.tiers.map(([t],i)=>[i+1,(i+1)+' · '+t])),goalTier)+
 sel('goalmodel','Operating model',Object.fromEntries(path.models.map(([t],i)=>[i,t])),q.at? q.model:goalModel)+
 sel('goalroute','Specialization',Object.fromEntries(path.routes.map(([t],i)=>[i,t])),q.at>=2?q.route:goalRoute)+
 sel('authority.research','Research manager',Managers.modes,rule.mode)+inp('ceiling.research','Monthly budget ($)',rule.budget,0,250000,1000)+'</div>'+
 '<div class="between"><small>'+money(remaining)+' remaining · '+(rule.budget>=1000?months+' months at this pace before cash limits':'Set at least $1,000 per month')+'. Earned choices stay locked.</small>'+
 btn('addgoal','Queue goal','primary',queue.length>=5||!remaining)+'</div>'+
 queue.map((t,i)=>'<div class="between"><span>'+(i+1)+' · '+Strategy.paths[t.path].name+' / Tier '+t.tier+' '+(Strategy.tier(b,t.path)>=t.tier?'✓':'')+'</span><span class="chiprow">'+(i?btn('movegoal:'+i,'Earlier'):'')+btn('dropgoal:'+i,'Remove')+'</span></div>').join('')+
 '<small>'+(rule.mode==='manual'?'Automatic funding is off.':queue.length?'Completed goals stay listed. Funding stops at the end of this list.':'With no queue the research manager follows your bank identity.')+'</small></div></section>';
}
let goalPath='network',goalTier=2,goalModel=0,goalRoute=0,shockRate=.5,shockOut=10;
function treasuryView(){
 const x=Treasury.shock(g,b,plan,shockRate),w=Treasury.withdrawal(g,b,plan,shockOut,shockRate);
 const offered=Math.min(250000,b.securities),sale=offered+Treasury.sale(g,b,offered);
 return '<section class="panel stack"><div class="between"><h3>Treasury maturities</h3>'+tag('Base '+pct(g.baseRate))+'</div>'+
 '<div class="g2"><div>'+kv('Floating securities',money(b.securities-Treasury.balances(b)))+Treasury.tranches(b).map(z=>kv('M'+z.due+' · '+pct(z.coupon)+' fixed',money(z.face))).join('')+
 '<small>Buy in Cash & lending room. Sale orders use floating securities first, then the nearest maturity. Early sales may realize a gain or loss.</small>'+(offered?kv('One sale at current rates',money(sale)):'')+'</div><div class="stack">'+
 sel('shockRate','What if rates move?',{'-1':'Down 1 point','-0.5':'Down ½ point','0':'Unchanged','0.5':'Up ½ point','1':'Up 1 point'},shockRate)+
 '<div>'+kv('Estimated sale value',money(x.value))+kv('Gain or loss if sold',money(x.gain))+kv('Monthly interest change',money(x.effect))+'</div><small>Current securities and debt only. Fixed coupons stay the same. This test does not place an order.</small></div></div>'+
 '<div class="hint stack">'+sel('shockOut','What if depositors withdraw money?',{'5':'5% of deposits','10':'10% of deposits','20':'20% of deposits','30':'30% of deposits'},shockOut)+
 '<div>'+kv('Cash withdrawn',money(w.out))+kv('Automatic sale at face value',money(w.face))+kv('Realized gain or loss',money(w.diff))+kv(w.headroom<0?'Funding still needed':'Left above minimum',money(Math.abs(w.headroom)))+'</div>'+
 '<small>Uses current balances, your cash minimum, automatic sales limit and rate scenario above. Excludes your other orders and emergency borrowing.</small></div></section>';
}
const servicePrices={value:'Value · 20% off',standard:'Standard',premium:'Premium · 25% extra'};
function serviceSupport(kind){
 if(!policy().service||plan.people?.[kind])return;
 const order={task:'service',units:1};
 let label='Hire temporary help · '+money(People.vendorRate);
 if(kind==='shift'){
   const state=People.project(b,plan);
   const banker=state.roster.filter(x=>x.team==='retail'&&People.timeBudget(state,x).team)
     .sort((x,y)=>People.timeBudget(state,y).team-People.timeBudget(state,x).team)[0];
   if(!banker)return;
   Object.assign(order,{from:'retail',id:banker.id});
   label='Use 25% of '+esc(banker.name)+'’s month';
 }
 const people={...plan.people,[kind]:order};
 if(!Econ.validate(g,b,{...plan,people}))return {people,label};
}
function servicePreview(){
 const x=policy(),capacity=Econ.serviceSlots(b,plan),busy=People.contracts(g,b,plan),asked=People.pitches(g,b,plan);
 const free=capacity-busy-asked,buffer=x.serviceReserve||0;
 const left=capacity-busy-Math.max(buffer,asked);
 const shift=serviceSupport('shift'),cover=serviceSupport('cover');
 const options=!x.service?btn('pane:team','Assign a Business banker'):
    (shift?btn('support43:shift',shift.label):'')+(cover?btn('support43:cover',cover.label):'');
 return '<div class="hint stack"><b>Business service · '+busy+' of '+capacity+' slots committed</b>'+
   '<div>'+asked+' new bids · '+(free<0?(-free)+' short if all win':free+' spare if all win')+'</div>'+
   '<small>Current work comes first. Your bids take priority over routine bids. '+(x.autoService?'Managers can fill up to '+Math.max(0,left)+' more slots right now.':'Routine bidding is off.')+'</small>'+
   (options?'<div class="chiprow">'+options+'</div>'+(x.service?'<small>Each adds two slots for one month. Moving time reduces Retail outreach. Temporary help keeps Retail intact.</small>':''):'')+
   (plan.people?.shift||plan.people?.cover?'<div class="chiprow">'+btn('pane:team','Review staffing')+'</div>':'')+'</div>';
}
function contracts(c){
 const servicesNow=['deposit','payroll','merchant',...(g.opts.advanced?['treasury']:[])];
 const rows=servicesNow.map(k=>{
   const v=bid(c.id,k),own=c[k]===b.id,price=v?.price||(Street.enabled(g)&&k==='merchant'&&(!own||c.due<=g.month)?Payments44.tier(b,plan):null)||(own?c.terms?.[k]:null)||'standard',leaving=c.decline?.[k]===b.id;
   return '<div class="contractline"><div><b>'+services[k]+'</b><br><small>'+bn(c[k])+(c.misses[k]?' · '+c.misses[k]+' missed':'')+(leaving?' · Ends at renewal':'')+'</small>'+(Street.enabled(g)?StreetUI.contract(g,b,plan,c,k,price):'')+'</div>'+
    (g.opts.advanced?sel('price.'+k,money(Econ.fees(c,k,price))+' base / month',servicePrices,price):'')+
    '<div class="chiprow">'+btn('service:'+k,v?'Undo':own?'Defend':'Bid',v?'primary':'')+(own&&!v&&g.opts.advanced&&!leaving?btn('walk:'+k,'Leave at renewal','flat'):'')+'</div></div>';
 }).join('');
 const records=b.private.clients?.[c.id]||[],unpaid=(b.private.invoices||[]).filter(x=>x.id===c.id).reduce((n,i)=>n+i.amount,0);
 return '<div>'+(g.opts.advanced?'<p>Buyer priority · <b>'+Econ.priority(c)+'</b>. Choosing a fee submits a draft offer. Actual fees depend on delivery and banker skills.</p>':'')+rows+
 (unpaid?kv('Overdue fees',money(unpaid)):'')+
 (records.length?'<section class="art45"><h4>Your service history</h4>'+records.slice(-12).reverse().map(x=>kv('M'+x.month+' · '+services[x.service],x.retained?'Retained':'Won')).join('')+'</section>':'')+'</div>';
}
function draftRows(){
 const payer=row=>{
   if(!row.id.startsWith('industry~'))return 'Bank';
   const o=plan.industry[Number(row.id.split('~')[1])];
   if(['buy','sell','found'].includes(o.type))return 'Personal funds';
   if(['buyStake','sellStake','support','agency','brokerage','fundAgency','fundFirm','repurchase','renew','control','delay','review','respond','payout','pauseDeal'].includes(o.type))return 'Parent company';
   if(['outreach','withdrawAgency'].includes(o.type))return 'Insurance';
   if(['rebalance','cashout','withdrawBroker'].includes(o.type))return 'Investment firm';
   return 'Bank';
 };
 const order=['Bank','Parent company','Insurance','Investment firm','Personal funds'];
 return Orders.rows(g,b,plan).map(v=>({...v,payer:payer(v)})).sort((a,b)=>order.indexOf(a.payer)-order.indexOf(b.payer));
}
function instructionList(rows){
 const count=rows.length,split=rows.some(v=>v.payer!=='Bank');
 return `<section class="panel" id="undo43" aria-label="Your instructions">
 <div class="between"><h3>${count?'Your instructions':'Standing instructions'}</h3>${count?tag(count+' pending'):''}</div>
 ${undoHistory.get(plan)?.length?btn('undo45',icon('undo')+' Undo last change','flat undoLast46',locked):''}
 ${rows.map((row,i)=>{
   const group=split&&row.payer!==rows[i-1]?.payer?'<h4 class="orderPayer46">'+row.payer+'</h4>':'';
   const action=(key,verb)=>`<button data-act="${key}:${esc(row.id)}" aria-label="${verb} ${esc(row.title)}">${verb}</button>`;
   return `${group}<div class="order45" data-order="${esc(row.id)}"><div><b>${esc(row.title)}</b><small>${esc(row.detail)}</small></div>
    <div class="orderActions45">${action('edit45','Edit')}${action('undo43','Undo')}</div></div>`;
 }).join('')||'<p>Managers will continue with existing policies.</p>'}
 </section>`;
}
function editOrder(id){
 const entry=draftRows().find(row=>row.id===id);
 if(!entry)return review();
 const {route,view,target,research,person,board,...state}=entry.dest;
 if(!route)return Workspace.locate(box,target);
 if(state.world)WorldUI.route(state.world,g,b,plan,state.kind);
 if(g.world&&route==='pane:bidding'&&!state.world)WorldUI.seat(g,b).bids='policies';
 if(state.atlas)National.jump(g,b,state.atlas.side,state.atlas);
 if(state.district){district=state.district;city=D(district).city}
 if(state.city!==undefined)city=state.city;
 if(state.company){company=state.company;if(route==='page:firms')filter='all'}
 if(research)StrategyUI.select(g,b,research);
 if(person)PeopleUI.select(person);
 if(board)Board.select(g,pid,board);
 const [kind,key]=route.split(':'),options={view,target,boardOrder:state.boardOrder,edit:id,start:true};
 if(research?.pathKey==='digital'||Studies.trees.digital.includes(research?.selected))
   navigate('projects',{...options,projectFocus:research.pathKey?'research':'studies'});
 else if(['merchantBids','affiliates'].includes(key))openQuote(key,state.company,options);
 else if(kind==='pane')navigate(key,options);
 else page(key,false,options);
}
function undo43(id){
 const rows=draftRows(),index=rows.findIndex(row=>row.id===id);
 if(index<0||locked||g.over||submitting)return;
 const state=reviewPosition('undo43:'+id),entry=rows[index],patch=entry.undo();
 change(patch);
 const next=draftRows();
 // Keep keyboard users on a safe action. A second Enter must never
 // accidentally delete the next order after a list contracts.
 state.focus=next.length?'edit45:'+next[Math.min(index,next.length-1)].id:'dismiss';
 review(state);
}
function competition(){
 if(!b)return '';
 const rivals=g.banks.filter(q=>q.active&&q.id!==b.id);
 const rid=rivals.find(t=>t.id===(plan.contest?.target||rival))?.id||rivals[0]?.id;
 const target=B(rid),o=g.opts,objective=Council.personal(g,b);
 const badges=Council.milestones.map(([title,req],i)=>`<div class="achievement ${b.badges[i]?'earned':''}"><div class="between"><b>${title}</b>${tag(b.badges[i]?'M'+b.badges[i]:'Open')}</div><p class="small">${req}</p></div>`).join('');
 const selectable=Object.entries(Council.actions).filter(([type])=>type==='takeoverDefense'?o.buyouts||o.hostile:o.raids);
 const own=g.ranks.find(t=>t.id===b.id),other=g.ranks.find(t=>t.id===rid);
 return `<div class="g2">
 <section class="panel stack">
 <div class="between"><h3>Enterprise score</h3>${tag((own?.vals.score||0)+' / 1,000')}</div>
 ${target?sel('opponent','Compare with',Object.fromEntries(rivals.map(t=>[t.id,t.name])),rid):''}
 <div class="small">${kv('Category','You'+(other?' / '+esc(target.name):''))}${Council.factors.map(([k,cap],i)=>{
 const score=own?.breakdown?.[i]||0;
 return kv(k+' · '+cap,score+(other?' / '+(other.breakdown?.[i]||0):''))+bar(score*100/cap)+(other?bar(100*(other.breakdown?.[i]||0)/cap,target.color):'')
 }).join('')}</div>
 <small>Earnings use the last 12 months of profit. Reputation and staffing decisions also affect customer relationships. Workforce reflects morale and trained staff.</small>
 </section>
 <section class="panel stack">
 <div class="between"><span class="upper">Personal objective · Act ${objective.act}</span>${tag(objective.met?'Met':'In progress')}</div>
 <h3>${objective.name}</h3><div class="small">${objective.rows.map(r=>kv(r.text,r.met?'✓':'Open')).join('')}</div>
 <small>This goal tracks your current institution. Victory follows the campaign rules below.</small>
 <h3>Milestones</h3><div class="g2">${badges}</div>
 <div class="small">${kv('Customer wins',b.strategy.wins||0)+kv('Corporate influence',b.influence)+kv('App quality',b.digital)+kv('Team morale',b.people.morale+'/100')}</div>
 <h3>${presets[o.contest]||presets.custom}</h3><p>${descriptions[o.contest]||descriptions.custom}</p>
 <small>${o.raids?'Raids on':'Raids off'} · ${o.buyouts?'Buyout victory on':'Buyout victory off'} · ${o.productRules==='classic'?'Research gates':'Open product access'} · ${o.construction==='rapid'?'Rapid':'Standard'} construction</small>
 </section></div>
 ${target&&selectable.length?`<section class="panel stack">
 <div class="between"><h3>Competitive action</h3>${tag('One per month')}</div>
 <p>Target ${esc(target.name)} in ${esc(where(D(policy().focus)))}. Change the rival above or set focus on the map. A matching defense blocks a raid. You pay for the attempt even if it fails.</p>
 <div class="g3">${selectable.map(([k,[name,cost,tip]])=>btn('action:'+k,`<span>${name}<small>${tip}</small></span><strong>${plan.contest?.type===k?'Undo':short(cost)}</strong>`,'remedy '+(plan.contest?.type===k?'selected':''))).join('')}</div>
 ${o.buyouts?'<p>From month 24, lead a rival’s score by 40% and maintain 10% capital while they fall below 8% for two months. This ends the campaign. Shareholder defense breaks the streak.</p>':''}
 </section>`:''}`
}
function boardChoice(){
 if(!b||g.opts.boardCalls==='off')return '';
 const [,title,body,left,right]=Council.event(b);
 return `<section class="boardcall stack${g.opts.boardCalls==='required'&&!plan.response?' needsAnswer45':''}">
 <div class="between"><span class="upper">Board question</span>${tag(g.opts.boardCalls==='required'?'Response required':'Optional')}</div>
 <h3>${esc(title)}</h3><p>${esc(body)}</p>
 <div class="g2">${['a','b'].map((key,i)=>btn('answer:'+key,`<span>${esc(i?right:left)}<small>${esc(Council.describe(Council.answer(b,{response:key})))}</small></span>`,'remedy '+(plan.response===key?'selected':''))).join('')}</div>
 <small>Demand, loss and service changes apply this month. Score and capital changes carry forward.</small>
 ${g.opts.boardCalls==='required'?btn('answer:defer','Defer · −3 influence, +4 attention',plan.response==='defer'?'primary':'flat'):plan.response?btn('answer:clear','Clear answer','flat'):''}
 </section>`
}
let rival='',compareWith='',historyRange=9,historyStyle='line';
let damaged=false;
function readSlot(){
 if(sample)return null;
 try{const raw=localStorage.getItem(slot);const record=JSON.parse(BWStorage.unpack(raw));damaged=false;return record}
 catch{damaged=true;return null}
}
function start(){
 const previous=$('.setupFields45'),y=previous?.dataset.stage===stage?previous.scrollTop:0;
 const focus=document.activeElement?.dataset.choice45;
 s=BW.cleanOpts(s);const a=readSlot(),m=s.mode,remote=isNet(m),n=s.cities*6,settings={start:'Campaign',banks:'Banks',win:'Victory',world:'Simulation',control:'Ownership',room:'Turns'};
 const info=`<div class="detail"><span class="upper">Play mode</span><div class="modes">${Object.entries(modes).map(([k,[i]])=>btn('mode:'+k,icon(i)+modeLabels[k],'choice '+(m===k?'on':''))).join('')}</div><div class="between modehelp"><small class="grow">${modes[m][1]}</small>${paired(m)?btn('resetopts','Reset settings','flat'):remote?btn('join','Join room','flat'):''}</div></div>`;
 const large=s.cities===4&&s.scenario==='network';
 const setup=`<div class="rules44">
   <div class="between"><div><div class="upper">Campaign rules</div><h3>${s.world?'Connected economy':s.nation?'National banking':s.divisions&&s.mainStreet&&s.boomtowns?'Financial services':s.boomtowns?'Boomtowns &amp; Bankcards':'Original campaign'}</h3></div>
   <div class="tabs">${btn('edition:classic','4.3',s.boomtowns?'':'on')+btn('edition:boom','4.4',s.boomtowns&&(!s.divisions||!s.mainStreet)?'on':'')+btn('edition:divisions','4.6',s.divisions&&s.mainStreet&&s.boomtowns&&!s.nation?'on':'')+btn('edition:nation','4.7',s.nation&&!s.scale?'on':'')+btn('edition:scale','4.8',s.scale&&!s.world?'on':'')+btn('edition:world','4.9',s.world?'on':'')}</div></div>
   <small>${s.world?'One economy across your branches and national teams. Local lending, employment and customer relationships shape the next month.':s.scale?'Everything in 4.7, with one card, merchant, insurance and wealth business each, all at U.S. scale. Adds small businesses across the country. Adds bank exams, community lending and national research.':s.nation?'50 U.S. states · 200 cities · 50 small towns. Includes Main Street, national cards and managed branches.':s.divisions&&s.mainStreet&&s.boomtowns?'Includes Main Street shop upgrades, brand cards and specialist teams. Keep Financial groups on for insurance, retirement accounts and trusts.':s.boomtowns?'Grow districts, design your card lineup and run merchant payments.':'Play with the original cards, companies and offices.'}</small>
   ${s.boomtowns&&!s.nation?check('s.mainStreet','Main Street · Small businesses and automatic bidding',s.mainStreet):''}
   ${s.boomtowns?check('s.groups',s.scale?'Financial groups · Parent company, company shares, cover and retirement plans':'Financial groups · Investments and insurance',s.groups):''}
 </div>${s.nation?National.opening(s):''}<button class="large-map-choice" data-act="largemap" aria-pressed="${large}">
  ${icon('city')}<span><b>${s.nation?(large?'Four home markets selected':'Start with four home markets'):large?'Large map selected':'Use large map'}</b><small>4 ${s.nation?'markets':'cities'} · 24 districts · 12 starting branches per player</small></span>${icon(large?'bank':'chev')}
 </button>${large&&s.banks>12?'<div class="hint alert small">Twelve starting branches have substantial monthly costs. With more than 12 banks competing for deposits, check your forecast before expanding.</div>':''}<div class="g2"><label>Bank name<input type="text" maxlength="30" data-key="s.name" value="${esc(s.name)}"></label>${sel('s.scenario','Opening position',scenarios,s.scenario)}${sel('s.cities',s.nation?'Home markets':'Region',s.nation?{1:'1 market · 6 districts',2:'2 markets · 12 districts',4:'4 markets · 24 districts'}:{1:'1 city · 6 districts',2:'2 cities · 12 districts',4:'4 cities · 24 districts'},s.cities)}${inp('s.duration','Months · 0 for unlimited',s.duration,0,600)}</div>
 <div class="g3">${inp('s.banks','Starting banks',s.banks,2,16)}${inp('s.maxBanks','Bank limit',s.maxBanks,s.banks,16)}${m==='solo'||paired(m)?inp('s.seed','World seed',s.seed,1,2147483646):inp('s.humans','Human players',s.humans,2,s.banks)}</div>${s.scenario==='sandbox'?inp('s.capital','Initial capital · $',s.capital,250000,50000000,50000):''}`;
 const goals=`<div><h3>Victory conditions</h3><p>Meet a goal before time runs out. A missed mandate ends without a winner. Unlimited sandboxes can run with no goals.</p></div><div class="g2 keep">${Object.entries(BW.labels).map(([id,t])=>check('goal.'+id,t,s.goals.includes(id))).join('')}</div>
 ${s.goals.length>1?sel('s.requireAll','Win condition',{false:'Reach any selected goal',true:'Reach every selected goal'},String(s.requireAll)):''}
 <div class="g2">${s.goals.filter(k=>!['territory','survival'].includes(k)).map(k=>inp('target.'+k,BW.labels[k]+(k==='earnings'?' · $':['mandate','return'].includes(k)?' · %':''),s.targets[k],1,k==='mandate'?100:k==='score'?1000:1e9)).join('')}</div>
 ${s.goals.includes('territory')?`<div class="g2">${sel('s.rule','District rule',rules,s.rule)}${inp('s.districtTarget',s.rule==='proportional'?'District points':'Districts to hold',s.districtTarget,1,n)}${inp('s.months','Consecutive months',s.months,1,s.duration||600)}${s.rule==='lead'?inp('s.lead','Lead in percentage points',s.lead,1,100):''}</div>`:''}
 <small>Survival requires being the last active bank. The board measures profit, capital, compliance, reputation and deposit growth. Shareholder return tracks change per share including dividends.</small>`;
 const victory=sel('s.contest','Victory rules',presets,s.contest)+(s.contest==='custom'?goals:`<div class="hint">${descriptions[s.contest]}</div>${['classic','financial'].includes(s.contest)?inp('s.duration','Months to play',s.duration,1,600):''}`)+sel('s.personal','Personal objective · separate from victory',Council.mandates,s.personal);
 const world=`<div class="g2">
 ${sel('s.construction','Office construction',{standard:'Standard · 1 to 4 months',rapid:'Rapid · one month of work'},s.construction)}
 ${sel('s.productRules','Product access',{open:'Open · full catalog',classic:'Classic · unlock through research'},s.productRules)}
 ${s.world?sel('s.events','World events',{off:'Off · steady economy',calm:'Calm',normal:'Normal',severe:'Severe'},s.events):sel('s.climate','Economic cycle',{repeat:'Repeating · 18 months',classic:'Classic · 16 months',variable:'Variable · seeded',stress:'Long downturns'},s.climate)}
 ${sel('s.boardCalls','Monthly board questions',{optional:'Optional',required:'Required · may defer at a cost',off:'Off'},s.boardCalls)}</div>
 <div class="g2">${sel('s.difficulty','Computer rivals',{relaxed:'Relaxed · steady growth',standard:'Standard · active competitors',expert:'Expert · reacts to market share',legacy:'Classic 4.2 · original behavior'},s.difficulty)}<small>${s.world?'Rivals pay the same costs. Harder rivals compare more plans and project more months ahead.':'Rivals use the same budgets as you. Difficulty changes how often they plan, train and compete. Classic 4.2 keeps earlier decisions.'}</small></div>
 ${sel('s.economy','Board priorities',{balanced:'Balanced · usual rotation',adaptive:'Respond to my bank and the economy',rates:'Rate war · pressure on funding',growth:'Growth rush · new business',regulation:'Regulatory pressure · frequent reviews'},s.economy)}
 ${check('s.advanced','Independent treasury contracts, service prices and partial business payments',s.advanced)}
 ${check('s.regionalCosts','Local rents and building costs vary by district',s.regionalCosts)}
 ${check('s.staged','Open new office locations in stages',s.staged)}
 ${check('s.covenants','Apply emergency funding limits and recovery deadlines',s.covenants)}
 ${s.world?check('s.scandals','Executive scandals · bribes, insider loans and investigations',s.scandals):''}
 ${s.world?'':check('s.migration','Households move as local employment changes',s.migration)}
 ${s.world?'':check('s.policyRates','Separate interest rate reviews every two months',s.policyRates)}
 ${s.world?'':StrategyUI.climate(s)}
 ${check('s.raids','Allow deposit, business and talent raids',s.raids)}
 ${s.contest==='sandbox'?'':check('s.buyouts','Allow victory by forced buyout after two years',s.buyouts)}
 <small>Forced buyouts end the campaign after a two-month advantage over a weak rival. Ordinary bank purchases follow the Ownership settings.</small>`;
 const owner=`<div><h3>After losing your bank</h3><p>Keep building your career or play for the survival of a single bank.</p></div>${sel('s.career','Player rule',{true:'Career · seek another institution',false:'Elimination · exit active play'},String(s.career))}
 ${check('s.groups','Financial groups · run insurance and investments and buy local companies',s.groups)}
 ${check('s.ownership','Enable personal ownership and investment',s.ownership)}
 ${s.ownership?sel('s.governance','Shareholder rights',{passive:'Passive · invest and collect dividends',strategic:'Strategic · vote on major transactions',full:'Full · directors and executive appointments'},s.governance):''}
 ${check('s.hostile','Allow hostile takeover attempts',s.hostile)}<div class="hint">Selling a portfolio keeps your bank in play. A whole-bank sale transfers control and can end your tenure. A bank’s funds and your personal holdings have separate accounts.</div>`;
 const room=`<h3>Turn management</h3>${['hosted','github'].includes(m)?check('s.lobby','Wait for every player to confirm before starting the clock',s.lobby)+check('s.recall','Allow players to recall a locked plan before settlement',s.recall):''}${['hosted','github'].includes(m)?`<div class="g2">${inp('s.deadline','Deadline · minutes',s.deadline,0,43200)}${inp('s.grace','Grace period · minutes',s.grace,0,10080)}</div>${sel('s.absence','If a player misses the cutoff',{choice:'Each player chooses their cover',wait:'Wait for every plan',delegate:'Departmental delegation only',ai:'Temporary AI executive'},s.absence)}<p>Set 0 minutes to wait indefinitely. ${m==='github'?'The host browser must be active to settle turns.':'The room service must be running to settle unattended deadlines.'}</p>`:`<p>In ${modeLabels[m]}, the month ends after every player locks a plan. Room server and GitHub campaigns have additional deadline settings.</p>`}${inp('s.seed','World seed',s.seed,1,2147483646)}<small>Reuse a seed with the same campaign settings to compare strategies.</small>`;
 app.innerHTML=`<header class="topbar">${logo}<div class="row">${btn('customize',icon('gear')+' Customize UI','startLayout47')+btn('load',icon('folder')+' Open save')+icbtn('help','help','How to play')}</div></header><main class="home">
 ${damaged?'<div class="hint alert">Local save could not be read. If you have a backup, choose Open save. Starting a new campaign will replace the current slot.</div>':''}
 ${a?.game?`<div class="between panel resume45"><div><div class="upper">Last local campaign</div><h3>${esc(a.game.opts.name)} · Month ${+a.game.month}</h3></div>${btn('resume','Continue '+icon('chev'),'primary')}</div>`:''}
 <section class="setupbox">${s.nation?National.poster(s):`<div class="poster"><div class="posterart"></div><div class="posterbody"><div class="upper">Remastered Edition　 /　 Core IIII</div><h1>${esc(s.name)}</h1><div class="row chiprow">${tag(s.cities===1?Nation.towns(s)[0]:s.cities+' cities')+tag(n+' districts')+tag(s.banks+' banks')}</div><p class="top">${briefs[s.scenario]}</p><p class="small"><b>Mandate</b> · ${s.goals.map(k=>BW.labels[k]).join(s.requireAll?' + ':' or ')||'Open play'}</p></div></div>`}
 <div class="setupform"><div class="between"><h2>New campaign</h2>${tag(modeLabels[m])}</div>${tabs(settings,stage,'setup')}<div class="setupFields45" data-stage="${stage}">${stage==='start'?info+setup:stage==='banks'?brands():stage==='win'?victory:stage==='world'?world:stage==='control'?owner:room}</div>
 <div class="between startActions45">${paired(m)?btn('begin','Host game','primary')+btn('join','Join game')+(DirectStore.list().length||m==='online'&&Online.savedSeat()?btn('resumePeer','Resume'):''):btn('resetopts','Reset settings','flat')+btn('begin',(remote?'Create room':'Start campaign')+icon('chev'),'primary big')}</div></div></section></main>`;
 const fields=$('.setupFields45');
 Workspace.choices(fields);
 fields.scrollTop=y;
 if(focus)fields.querySelector('[data-choice45="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
}
function home(){tabGroup=null;National.reset();projectFocus='';Workspace.reset();box.close();BranchMap.reset();if(network)Net.close();network=false;G=null;g=null;b=null;p=null;locked=false;locks={};handoff=false;pid='p0';tab='city';district='d0';company='c3';city=0;filter='all';stage='start';plan={};journal=0;connect.hidden=true;app.hidden=false;start()}
// BW.settle replaces G on a close. Do not recompress the same completed months
// for each slider step, task switch or pass-and-play seat.
const saveFrames=new WeakMap();
function saveLocal(download=false){
 if(sample)return;
 if(network){if(!download)Net.saveDraft(plan);return} if(!G)return;
 if(!saveFrames.has(G))saveFrames.set(G,{head:'{"type":"BW4","game":'+JSON.stringify(G)+','});
 const frame=saveFrames.get(G);
 const tail=JSON.stringify({pid,plan,locks,district,company,tab,pane,city,handoff,autoPostIds:StaffingUI.autoIds(plan)}).slice(1);
 const json=frame.head+tail;
 const compressed=()=>localStorage.setItem(slot,(frame.pack??=BWStorage.packPrefix(frame.head))(tail));
 if(download){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download='BranchWars-Core-IIII-M'+G.month+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return}
 try{
   if(frame.pack||json.length>1800000)compressed();
   else try{localStorage.setItem(slot,json)}catch{compressed()}
   saveWarning=false;document.getElementById('saveFailed')?.remove();
 }catch{
   saveWarning=true;
   if(!$('#saveFailed'))$('.main')?.insertAdjacentHTML('afterbegin','<div id="saveFailed" class="hint alert">Autosave could not store your latest changes. '+btn('save','Export a copy')+'</div>');
   toast('Automatic saving unavailable. Export a save from the top bar.');
 }
}
function restore(data){
 const x=data?.game;if(data?.type!=='BW4'||x?.version!==1||x.privateSeat||!['solo','pass'].includes(x.opts?.mode)||!x.players?.some(p=>p.id===data.pid)||!x.history?.length)throw Error('Choose a Core IIII local JSON save.');
 if(!Number.isInteger(x.month)||!x.banks.every(b=>/^b\d+$/.test(b.id))||!x.companies.every(c=>/^c\d+$/.test(c.id)))throw Error('Invalid game data');
 const incomingPlayer=x.players.find(p=>p.id===data.pid);
 if(!Array.isArray(x.districts)||!Array.isArray(x.loans)||!x.history.every(h=>h.stats&&Array.isArray(h.events)))throw Error('This campaign is incomplete.');
 const returned=Econ.upgrade(x);
 // Existing local saves can include both standing and still-unsubmitted posts.
 let moved=returned[incomingPlayer.bank]||0;
 for(const [seat,draft] of [...Object.entries(data.locks||{}),[data.pid,data.plan]]){
   const bank=x.banks.find(t=>t.id===x.players.find(y=>y.id===seat)?.bank);
   if(!bank||!draft)continue;
   Scale48.tidy(x,bank,draft);
   const extra=People.restoreCapacity(bank,draft);
   if(seat===data.pid)moved+=extra;
 }
 const desk=BW.view(x,data.pid),owner=desk.banks.find(t=>t.id===incomingPlayer.bank);
 if(owner){Econ.forecast(desk,owner,data.plan||{});if(data.plan?.mandates&&Managers.validate(desk,owner,data.plan))throw Error('Check the department instructions in this save.')}
 projectFocus='';Workspace.reset();G=x;pid=data.pid;plan=data.plan||{};StaffingUI.restoreAuto(plan,data.autoPostIds);locks=data.locks||{};district=data.district||'d0';company=data.company||'c3';tab=data.tab||'city';pane=data.pane||'';city=+data.city||0;handoff=G.opts.mode==='pass'&&!G.over;network=false;box.close();enterLocal();
 if(moved&&!handoff)toast('A branch exceeded its new limit. Extra bankers returned to the regional team. Everyone stayed employed.');
}
function enterLocal(){
 tabGroup=null;
 if(handoff){BranchMap.reset();app.innerHTML=`<div class="topbar">${logo}</div><main class="panel handoff"><div class="upper">Private handoff　 /　 Month ${G.month}</div><h2>${esc(G.players.find(x=>x.id===pid)?.name)}</h2><p>Pass this device to the next executive. Their plan stays hidden until they take over.</p>${btn('take','Open my desk '+icon('chev'),'primary big top')}</main>`;saveLocal();return}
 g=BW.view(G,pid);render();window.scrollTo(0,0);saveLocal();
}
function openNet(join,role){
 network=true;app.hidden=true;connect.hidden=false;
 Net.open(s.mode,join&&!paired(s.mode)?null:BW.clone(s),{toast,close:home,role:role||(join?'guest':'host'),
  hosted:guest=>{home();s.mode='hosted';s.humans=2;openNet(guest)},enter:(view,id,recovered)=>{const fresh=!g||g.month!==view.month||pid!==id||!!recovered||g.id!==view.id;
 pid=id;g=view;Econ.upgrade(g);network=true;connect.hidden=true;app.hidden=false;box.close();locked=!!Net.locked?.();
 if(fresh){tabGroup=null;plan=recovered||{};tab=g.over?'rank':'city';journal=0}
 render();if(fresh)window.scrollTo(0,0)}});
}
function begin(){National.reset();Workspace.reset();if(isNet(s.mode))return openNet(false);G=BW.create(s);pid='p0';locks={};plan={};tab='city';handoff=false;enterLocal()}
// A draft belongs to one seat and one month. Keep a short undo history in memory,
// including the auto-assignment markers that are deliberately absent from orders.
const undoHistory=new WeakMap();
let dragSource=null;
function rememberDraft(){
 const steps=undoHistory.get(plan)||[];
 const prior=steps.at(-1);
 if(prior&&JSON.stringify(prior.plan)===JSON.stringify(plan))return;
 steps.push({plan:BW.clone(plan),auto:StaffingUI.autoIds(plan)});
 if(steps.length>40)steps.shift();
 undoHistory.set(plan,steps);
}
function undoDraft(){
 if(locked||g.over||submitting)return;
 const prev=undoHistory.get(plan)?.pop();
 if(!prev)return;
 for(const k of Object.keys(plan))delete plan[k];
 Object.assign(plan,prev.plan);
 StaffingUI.restoreAuto(plan,prev.auto||[]);
 saveLocal();render();
 if(box.open)review();
}
function change(patch){
 if(sample)return;
 if(!Object.keys(patch).length)return render();
 if(locked||g.over)return toast('This plan is closed.');
 if(['refit','branch','people','hire'].some(k=>Object.hasOwn(patch,k))){
   const issue=People.capacityIssue(b,{...plan,...patch});
   if(issue){render();return toast(issue)}
 }
 rememberDraft();
 Object.assign(plan,patch);
 if(plan.people?.posts&&(patch.refit||patch.branch)){
   const active=new Set(Works.sites(b,plan).map(s=>s.id));
   plan.people.posts=plan.people.posts.filter(x=>!x.site||active.has(x.site));
 }
 for(const k in plan)if(plan[k]===undefined)delete plan[k];
 saveLocal();render();
}
function policy(){return b?Econ.control(b,plan):{}}
function updatePolicy(patch){change({policy:{...plan.policy,...patch}})}
const D=id=>g.districts.find(d=>d.id===id),C=id=>g.companies.find(c=>c.id===id),B=id=>bank(g,id),bn=id=>esc(B(id)?.name||'Unassigned'),where=d=>Nation.towns(g)[d.city]+' · '+d.name;
const companyButton=c=>btn('company:'+c.id,esc(c.name),'flat');
function names(list){return Object.fromEntries(list.map(d=>[d.id,where(d)]))}
const monthly=()=>g.month-(g.over?1:0);
const pages=new Set(['city','country','government','cashops','districts','opportunities','manage','branches','past','history','rivals','compare',
 'growth','desk','finance','firms','compliance','strategy','board','rank','report','scale']);
function plot(points,format=short){
 if(points.length<2)return '<p class="small">The first trend appears after settlement.</p>';
 let vals=points.slice(-18),hi=Math.max(...vals),lo=Math.min(...vals),x=i=>4+i*312/(vals.length-1),y=v=>hi===lo?37:68-(v-lo)/(hi-lo)*58;
 const pts=vals.map((v,i)=>x(i)+','+y(v)).join(' ');
 return `<svg class="plot" viewBox="0 0 320 79" preserveAspectRatio="none"><path d="M0 10h320 M0 39h320 M0 68h320" stroke="#dce9e4" stroke-dasharray="4 3"/><polygon points="4,76 ${pts} 316,76" fill="#15896e13"/><polyline points="${pts}" fill="none" stroke="#08816b" stroke-width="2.5"/>${vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#fff" stroke="#08816b" stroke-width="2"><title>${format(v)}</title></circle>`).join('')}</svg><div class="between small muted"><span>${format(vals[0])} opening</span><strong>${format(vals.at(-1))} latest</strong></div>`
}
const Planner=createPlanningUI({esc,money,pct,short,btn,kv,nfmt,icon,sel});
const ScaleUI=createScaleUI({btn,esc,money,pct,short,kv,tag,icon,nfmt});
const Workspace=createWorkspace({btn,icon,esc,layout:()=>layout});
UI.choices=Workspace.choices;
UI.reveal=Workspace.reveal;
UI.combination=name=>navigate('research',{view:'Combinations',target:'[data-st-combination="'+CSS.escape(name)+'"]'});
UI.openStudy=id=>{StrategyUI.select(g,b,{selected:id});navigate('studies',{target:'.study-plan',start:true})};
const outlook=(draft=plan,months=1)=>Planner.read(g,b,draft,months);
const expected=(draft=plan)=>Planner.row(outlook(draft));
const ledger=(draft=plan)=>outlook(draft).committed;
let compareSpan=1,scenario45='expected',ranking45={sort:'profit',descending:true};
const planCount=()=>draftRows().length;
let deskContext;
function render(options={}){
 if(!g)return;
 p=g.players.find(x=>x.id===pid);b=B(p.bank);
 if(!b&&!['board','rank','report','manage'].includes(tab))tab='board';
 if(Street.enabled(g)){sections.growth.street='Main Street';sections.desk.bidding=g.world?'Bid desk':'Auto-bidding'}
 else {delete sections.growth.street;delete sections.desk.bidding}
 if(tab==='scale'&&(!g.opts.scale||!b))tab='city';
 if(tab==='scale'&&!g.world&&['services49','people49'].includes(pane))pane='firms48';
 if(!pages.has(tab)||['country','government','cashops'].includes(tab)&&(!g.opts.nation||!b)||tab==='growth'&&!g.opts.boomtowns)tab='city';
 if(!Number.isInteger(city)||city<0||city>=g.opts.cities)city=0;
 if(!D(district))district='d0';if(!C(company))company='c3';
 const o=g.opts,end=!!g.over,closed=locked||submitting||end;
 if(tab==='finance'&&pane==='products'){pane='pricing';options.view=options.view||'Deposit products'}
 if(tab==='strategy'&&pane==='studies'){pane='research';options.view='Advanced research'}
 if(marketSeat!==g.id+'~'+pid){
   marketSeat=g.id+'~'+pid;quoteFilters={merchantBids:'all',affiliates:'all'};
 }
 if(tab==='growth'&&pane==='affiliates'&&!o.divisions)pane='overview';
 if(quoteWorkspace()){
   const items=quoteItems();
   if(items.length&&!items.some(c=>c.id===company))company=items[0].id;
 }
 if(sections[tab]&&!Object.hasOwn(sections[tab],pane))pane=Object.keys(sections[tab])[0];
 const watching=!p.active&&!network&&!BW.players(G).length;
 clearTimeout(priceTimer);dragSource=null;
 if(b)StrategyUI.select(g,b,{});
 Workspace.capture(app,g.id+'~'+pid+'~'+b?.id+'~'+g.month);
 if(tabGroup&&(!BWLayout.allowed(tabGroup.target,g,b)||!BWLayout.allowed(tabGroup.owner,g,b)||
   !BWLayout.tabs(layout,tabGroup.owner).some(x=>x.id===tabGroup.target)))tabGroup=null;
 if(!tabGroup){
   const here=(sections[tab]?'pane:'+pane:'page:'+tab),owner=BWLayout.parent(layout,here);
   if(owner&&BWLayout.allowed(owner,g,b))tabGroup={owner,target:here};
 }
 const ws=Workspace.navigation(g,b,tab,pane,{active:p.active,watching,closed,owner:tabGroup?.owner});
 const showRivals=()=>{
   const other=g.banks.find(x=>x.active&&x!==b&&x.id===compareWith)||g.banks.find(x=>x.active&&x!==b);
   compareWith=other?.id||'';
   return (g.world?'<div class="chiprow">'+btn('profiles49','Rival profiles')+'</div>':'')+Planner.rivals(g,b,ranking45,district,other,trendView(true));
 };
 const content=({country:()=>National.render(g,b,plan),government:()=>US.government(g,b,plan),cashops:()=>US.cashops(g,b,plan),city:markets,districts:districtReport,opportunities:()=>end?'<p>The campaign has ended.</p>':g.world?WorldUI.frame('bids',g,b,plan):Opportunities.render(g,b,plan),
   scale:()=>g.world&&pane==='people49'?WorldUI.frame('people',g,b,plan):g.world&&pane==='services49'?WorldUI.frame('services',g,b,plan):ScaleUI.render(g,b,plan,pane),
   growth:()=>pane==='development'&&g.world?WorldUI.frame('cities',g,b,plan):pane==='overview'&&g.opts.scale?'<div class="scale48">'+ScaleUI.overview(g,b,plan)+'</div>'+GrowthUI.render(g,b,plan,pane,city,closed):pane==='payments'&&g.opts.scale?'<div class="scale48">'+ScaleUI.render(g,b,plan,pane)+'</div>':quoteWorkspace()?ContractsUI.render(g,b,plan,pane,company,quoteFilters[pane],closed):pane==='street'?StreetUI.street(g,b,plan,city):GrowthUI.render(g,b,plan,pane,city,closed),
   compare:()=>Planner.compare(g,b,plan,compareSpan,scenario45),past:()=>Planner.past(g,b),
   rivals:showRivals,history:()=>trendView(false),branches:branchPerformance,manage:()=>ws.directory,
   strategy,compliance,desk,firms:companies,finance,rank,report,board:()=>(end?'':boardChoice())+Board.render(g,pid,plan)})[tab]();
 const tools=network?btn('connection',icon('peer')+'<span data-net-label aria-live="polite" class="hideMd">'+esc(Net.status()||'Connected')+'</span>'+(o.mode==='peer'?'<span data-net-compact aria-live="polite"></span>':''),o.mode==='peer'?'directStatus':''):icbtn('save','save','Export local save');
 const close=end?btn('page:rank','Final standings','primary'):!p.active?(watching?btn('observe','Watch next month','primary'):btn('page:board','Spectating','primary')):btn('review',(locked?'Plan locked':('Review M'+g.month))+' '+icon(locked?'clock':'chev'),'primary',closed);
 const status=end?`<div class="finish45"><strong>${esc(g.over.title)}</strong> ${esc(g.over.reason)}</div>`:locked?'<div class="finish45">Your plan is locked. Waiting for the other banks.</div>':'';
 const name=esc(b?.name||p.name),count=planCount();
 app.innerHTML=`<div class="shell45${tab==='city'?' atmap45':''}">
 <header class="topbar gaming">${logo}${ws.back}<div class="when45"><b>Month ${monthly()}${o.duration?' / '+o.duration:''}</b><span>${esc(g.phase)} · ${g.baseRate.toFixed(2)}%</span></div>
 <div class="row tools45">${!end?'<button title="Undo last change" aria-label="Undo last change" class="square" data-act="undo45" '+(closed||!undoHistory.get(plan)?.length?'disabled':'')+'>'+icon('undo')+'</button>':''}${tools+icbtn('customize','gear','Customize UI')+icbtn('help','help','Game guide')+icbtn('exit','home','Campaign menu')}</div>
 ${b&&!end?btn('page:compare',icon('trend')+' Compare plan <span id="count45">'+count+'</span>','topCompare45'):''}${close}</header>
 <main class="desk45">
 <aside class="rail45">${ws.nav}</aside>
 <div class="main workbody45">
 ${status}${saveWarning&&!network?'<div id="saveFailed" class="hint alert">Autosave unavailable. '+btn('save','Export')+'</div>':''}
 ${b&&tab!=='city'&&!end?`<section class="pulse45">
 <div class="title45"><b>${name}</b></div><div id="quick45" aria-live="polite">${Planner.quick(g,b,plan)}</div>
 ${btn('confirmclear','Reset plan','flat',closed||!count)}</section>`:''}
 <div class="work45 ${tab==='city'?'mapspace45':''}" data-route="${ws.route}" data-title="${esc(ws.title)}" aria-label="${esc(ws.title)}" tabindex="-1">${content}</div>
 ${b&&!end?`<div id="exception46" aria-live="polite">${Planner.urgent(g,b,plan,tab==='city')}</div>`:''}
 </div></main></div>`;
 BranchMap.mount(app.querySelector('.mapcard'),g.id+'~'+pid+'~'+b?.id,
   tab==='city'?RegionArt.layout(g.opts.cities,g.opts.nation?Nation.local(g.opts):[]):null,district);
 if(tab==='growth'&&pane==='payments')Payments44.bind(g,b,plan,change,locked||!!g.over);
 if(o.nation&&b&&['government','cashops'].includes(tab))US.bind(app,g,b,plan,{change,closed,render});
 if(o.nation&&b&&['country','finance','growth','strategy'].includes(tab)){
   National.bind(app,g,b,plan,National.current(g,b),{change,closed,render,local:id=>{
     if(id!=='home'){district=id;city=D(id).city}
     page('city');if(id!=='home')BranchMap.city(city);
   }});
 }
 if(tab==='finance'||tab==='growth'||tab==='country')DivisionsUI.bind(app,g,b,plan,p,change,closed,company);
 ScaleUI.bind(app,g,b,plan,change);
 if(tab==='board')Board.bind(g,pid,plan,change,options.boardOrder);
 if(tab==='desk'&&['team','careers'].includes(pane))PeopleUI.bind(g,b,plan,pane,change,locked||!!g.over);
 if(tab==='finance'&&pane==='treasury')Recovery.bind(g,b,plan,change);
 if(tab==='finance'||tab==='firms')ProductsUI.bind(g,b,plan,tab==='firms'?'firms':pane,change);
 if(tab==='desk'&&pane==='projects'&&projectFocus)StrategyUI.bind(g,b,plan,projectFocus,change);
 if(tab==='strategy'&&pane==='marketing')Markets43.bind(g,b,plan,change);
 else if(tab==='strategy')StrategyUI.bind(g,b,plan,pane,change);
 for(const table of app.querySelectorAll('.scroll table')){
   const cols=Array.from(table.querySelectorAll('th'),h=>h.textContent);
   if(cols.length<5)continue;
   table.classList.add('responsive');
   for(const row of table.rows)for(const cell of row.cells)if(cell.tagName==='TD')cell.dataset.title=cols[cell.cellIndex];
 }
 if(tab==='manage')Workspace.searchTasks(app,b?directory.filter(([,key,rule])=>BWLayout.meets(rule,key,g)):[],b?Studies.nodes:{},g);
 Workspace.topics(app,options.view,pane==='projects'&&(plan.works||b?.queue?.length)?'Construction':null,g,b,tabGroup);
 BWLayout.arrange(app,layout,sample);
 Workspace.choices(app);
 Workspace.restore(app,ws.route,false,options.returning,options.position);
 deskContext={atlas:National.snapshot(),tabGroup,tab,pane,projectFocus,district,city,company,filter,quoteFilters,journal,compareSpan,scenario45,chart,compareWith,ranking45,
    research:StrategyUI.selection(),person:PeopleUI.selection(),board:Board.selection(g,p)};
 if(options.start)app.querySelector('.work45').scrollTop=0;
 if(options.target)Workspace.locate(app,options.target);
 if(quoteWorkspace()){
   const work=app.querySelector('.work45'),list=work.querySelector('.orderList46'),chosen=list.querySelector('[aria-pressed=true]');
   if(chosen&&list.scrollHeight>list.clientHeight&&!options.returning){
     const a=list.getBoundingClientRect(),v=chosen.getBoundingClientRect();
     if(v.top<a.top||v.bottom>a.bottom)list.scrollTop+=v.top-a.top-(a.height-v.height)/2;
   }
 }
 if(options.enter&&tab==='manage')$('#taskSearch').focus({preventScroll:true});
 if(options.enter&&!options.target&&document.activeElement===document.body)app.querySelector('.work45').focus({preventScroll:true});
 if(network)Net.refresh();
}
// A detour keeps UI state only. Returning never replays an order or rolls
// back a draft. The trail is scoped to this bank, seat and month.
function page(to,keepPane=false,options={}){
 const origin=box.open&&box.querySelector('.review45')?reviewPosition(options.edit&&'edit45:'+options.edit):null;
 if(!options.switchTab&&(origin||deskContext?.tab!==to||keepPane&&deskContext?.pane!==pane||options.detour||tabGroup))
   Workspace.visit(app,deskContext&&{...deskContext,staffQuery:StaffingUI.filter(plan)},origin);
 // Direct entry means the whole directory. Back restores the prior search
 // and focused match from the visit above, including the user's exact text.
 if(to==='manage'){Workspace.clearSearch();options={...options,start:true}}
 tabGroup=options.tabGroup||null;
 box.close();if(!keepPane)pane='';tab=to;projectFocus=options.projectFocus||'';
 render({...options,enter:true});saveLocal();
}
function goBack(){
 const prev=Workspace.back();
 if(!prev)return;
 const state=prev.context;
 ({tabGroup,tab,pane,projectFocus,district,city,company,filter,quoteFilters,journal,compareSpan,scenario45,chart,compareWith,ranking45}=state);
 National.restore(state.atlas);
 StrategyUI.select(g,b,state.research);
 PeopleUI.select(state.person);
 StaffingUI.filter(plan,state.staffQuery);
 Board.select(g,pid,state.board);
 render({view:prev.view,returning:true,position:prev.position});saveLocal();
 if(prev.review)review(prev.review);
 else if(document.activeElement===document.body)app.querySelector('.work45').focus({preventScroll:true});
}
// Every condition that needs a decision, most urgent first. The map shows all
// of them, including limits that are full or set to zero.
function alerts(){
 const out=[],add=(...row)=>{if(!out.some(x=>x[0]===row[0]))out.push(row)};
 const x=policy(),f=expected(),open=g.companies.filter(c=>c.request>x.limit&&!bid(c.id,'loan')&&c.status!=='Closed').sort((a,b)=>b.request-a.request);
 if(g.opts.boardCalls==='required'&&!plan.response)add(Council.event(b)[1],Council.event(b)[2],'page:board','Answer the board');
 if(!b.staff&&!plan.hire)add('Build your team','Employ service and lending staff to start competing for contracts.','hirestaff','Hire staff');
 if(b.distress){
   const reasons=Econ.distressReasons(b,Econ.capital(b));
   add('Distress warning · '+b.distress+' / 3',(reasons.length?'Last close · '+reasons.join(', ')+'. ':'')+(g.opts.contest==='sandbox'?'Receivership is disabled in the sandbox.':'Three consecutive warnings trigger receivership. Review capital and board assistance.'),'page:compliance','Recovery');
 }
 if(b.compliance>=55||Econ.riskReport(g,b,plan).next>=55)add('Compliance review','Risk is '+b.compliance+' / 100. Check your operations staff and compare corrective actions.','page:compliance','Check controls');
 if(f.margin<0)add('Cash falls below your reserve',money(-f.margin)+' short at month end. Review funding and committed bids.','pane:treasury','Inspect cash');
 if(f.profit<0&&!outlook().error)add('Expected loss · '+money(-f.profit),Planner.lossMessage(f),'pane:accounts','Check the costs');
 for(const c of g.companies)if(['deposit','payroll','merchant','treasury'].some(k=>c[k]===b.id&&c.misses?.[k]>=1))
   add('Service warning · '+c.name,'Restore service coverage before the next renewal. Check staff and missed obligations.','company:'+c.id,'Inspect account');
 if(g.world)for(const row of WorldUI.alerts(g,b,plan))add(...row);
 for(const row of DivisionsUI.signals(g,b,plan))add(...row);
 for(const row of ScaleUI.alerts(g,b,plan))add(...row);
 limitAlerts(add,x);
 if(open.length)add(open[0].name+' · '+money(open[0].request),(open.length>1?open.length+' requests exceed':'This request exceeds')+' your '+money(x.limit)+' lending limit.','company:'+open[0].id,'Review offer');
 if(g.motions?.length)add('Board vote pending','Review current motions and issue your voting instructions before settlement.','page:board','Ownership');
 if(g.opts.boardCalls==='optional'&&!plan.response)add('Board question · optional',Council.event(b)[1],'page:board','See the question');
 return out;
}
function limitAlerts(add,x){
 const d=Products.options(b,plan),cards=b.household.cards||0,auto=!Street.enabled(g)||Street.config(b,plan).mode!=='manual';
 if(d.cards==='issued'&&!g.opts.scale){
   if(!d.cardCap)add('Branch card limit is $0','Your branch customers cannot carry card balances.','jump45:cards','Set a limit');
   else if(cards>=d.cardCap*.97)add('Branch card limit is full',money(cards)+' of '+money(d.cardCap)+'. New purchases may be declined.','jump45:cards','Raise the limit');
 }
 if(auto){
   if(!x.limit)add('Company loan limit is $0','Managers cannot approve any company loan.','pane:delegation','Set a limit');
   else if(x.commercialBudget===0)add('Company loan budget is $0','Managers cannot fund company loans this month.','pane:delegation','Set a budget');
 }
 if(!x.autoRetail)add('Household lending is off','No new household loans will be made.','pane:delegation','Review limits');
 else if(x.retailBudget===0)add('Household loan budget is $0','No new household loans will be made.','pane:delegation','Set a budget');
 if(!x.autoService&&auto)add('Service bidding is off','Managers will not bid for company services.','pane:bidding',g.world?'Bid desk':'Auto-bidding');
 if(!x.autoTreasury||x.treasuryBudget===0)add('Automatic securities sales are off','A cash shortfall would go straight to emergency borrowing.','pane:delegation','Review limits');
}
const pickCase=()=>alerts()[0]||['Your desk is clear','Managers are working within your limits. Inspect this month’s forecast or review the plan.','review','Review plan'];
// Progress to victory, with the strongest rival on each goal.
function race(){
 const o=g.opts,me=g.ranks.find(x=>x.id===p.bank),rivals=g.ranks.filter(x=>x.id!==p.bank);
 if(!me)return '';
 const goals=o.goals.length?o.goals:['classic','financial'].includes(o.contest)?['score']:[];
 const best=k=>rivals.slice().sort((x,y)=>(y.vals[k]||0)-(x.vals[k]||0))[0];
 const place=g.ranks.indexOf(me)+1,lead=rivals[0];
 const rows=goals.filter(k=>k!=='survival').map(k=>{
   const goal=k==='territory'?o.districtTarget:o.targets[k],r=best(k),part=v=>Math.min(100,Math.max(0,100*v/Math.max(1e-9,o.goals.length?goal:Math.max(me.vals[k],r?.vals[k]||0))));
   return `<div class="goal48"><div class="between"><b>${BW.labels[k]}</b><small>${o.goals.length?'Goal '+fmtGoal(k,goal)+(k==='territory'?' for '+o.months+' mo':''):'Highest wins'}</small></div>
   <div class="lane48"><span>You</span><i><u style="width:${part(me.vals[k])}%"></u></i><b>${fmtGoal(k,me.vals[k])}${k==='territory'&&me.streak?' · '+me.streak+' mo':''}</b></div>
   ${r?`<div class="lane48 rival48"><span title="${esc(r.name)}">${esc(r.name)}</span><i><u style="width:${part(r.vals[k])}%"></u></i><b>${fmtGoal(k,r.vals[k])}${k==='territory'&&r.streak?' · '+r.streak+' mo':''}</b></div>`:''}</div>`;
 }).join('');
 return `<section class="race48" aria-label="Victory progress"><div class="between"><b>Victory · ${place===1?'you lead':'you are '+ordinal(place)+' of '+g.ranks.length}</b>${btn('page:rank','Standings','flat')}</div>${rows||(o.goals.includes('survival')?'<small>Be the last active bank.</small>':'<small>Open play. No goal is set.</small>')}
 <small>${o.goals.length>1?(o.requireAll?'Meet every goal. ':'Meet any goal. '):''}${o.duration?Math.max(0,o.duration-monthly())+' months left.':'No deadline.'}${place>1&&lead?' '+esc(lead.name)+' leads.':''}</small></section>`;
}
const ordinal=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
let mapRank='loss',incoming=null,saveWarning=false;
const getPref=k=>{if(sample)return false;try{return localStorage.getItem('BW43.'+k)==='on'}catch{return false}};
function setPref(k,v){try{localStorage.setItem('BW43.'+k,v?'on':'off')}catch{}}
function openingLesson(){
 if(!b||g.over||g.opts.mode!=='solo'||getPref('hideGuide')||g.month>3||!['city','report'].includes(tab))return '';
 const [title,text,destination,action]=[
  g.opts.scenario==='network'&&tab==='city'?
    ['Explore your '+Works.sites(b).length+' branches','Drag the map and scroll or pinch to zoom. Choose a green bank to manage it or a + to build.','regionview','View all branches']:
    ['Set your first price','Move the deposit slider and compare monthly cost. Open Review to accept the price or go back and change it.','pane:pricing','Try pricing'],
  ['Read the result','Deposits and principal repayments change cash. Earnings tell you what you kept. Check the difference, then look for a staffing gap.','pane:team','Check staffing'],
  ['Decide what to build next','Set a research goal and choose whether to review each installment or give the manager a monthly limit.','pane:research','Plan research']
 ][g.month-1];
 return '<section class="guide43 between"><div class="grow"><div class="upper">Opening guide · '+g.month+' of 3</div><b>'+title+'</b><p class="small">'+text+'</p></div><div class="chiprow">'+btn(destination,action)+btn('hideguide','Hide guide','flat')+'</div></section>';
}
// Name the controls people actually search for. These results take a
// player directly to that view, even if a different one was used last.
const directViews={
 national:['cards','Credit cards','Nationwide card issuing','national reach distribution','nation','#nationalCards47'],
 reserve:['treasury','Cash & lending room','Cash reserve and funding','reserves cash minimum',null,'#rate-reserve'],
 cards:['cards','Credit cards','Credit cards','bank issued partner'],
 interchange:['cards','Credit cards','Card income and interchange','innerchange referrals fees','boomtowns','#issuer46'],
 cashback:['cards','Credit cards','Card lineup','cashback rewards premium low rate','boomtowns','#lineup46'],
 claims:['insurance',null,'Claims and reserves','insurance claim limits','groups','#license46'],
 retirement:['investment',null,'Retirement plans','pension employer plans retirement payroll','groups','#retirement46'],
 shops:['payments','Pricing & staff','Small merchant packages','gateway leases checkout upgrades','divisions','#shops46'],
 fees:['payments','Processing statement','Processing statement and network fees','chargebacks transaction cost merchant','boomtowns'],
 merchant:['payments','Merchant coverage','Merchant coverage and contracts','payments terminals','boomtowns'],
 fraud:['payments','Pricing & staff','Merchant pricing and fraud controls','payments secure processing online checkout','boomtowns','[data-pay44="fraud"]'],
 terminals:['payments','Pricing & staff','Card terminals','terminal packs merchant payments equipment','boomtowns','#packCount45'],
 wealth:['investment','Wealth management','Wealth management and clients','investments advice'],
 offers:['products','Deposit products','Deposit offers and product catalog','promotions license renew CDs rates'],
 local:['products','Local offers','Local deposit offers by district','bonus exceptions'],
 accounts:['products','Balances & applications','Account applications and balances','review capacity onboarding upgrades'],
 queue:['research','Manager queue','Research manager queue','goals automatic funding'],
 tree:['research','Research tree','Research tree and unlocks','tiers prerequisites'],
 offices:['projects','Existing offices','Existing offices and branch expansion','refit expand move close upgrades capacity'],
 coverage:['team','Workload & coverage','Banker workload and coverage','temporary help overtime maintenance'],
 recovery:['treasury','Funding & recovery','Emergency funding and recovery','one month advance rescue liquidity'],
 stress:['treasury','Maturities & stress tests','Maturities and stress tests','cash shortfall']
};
const directory=[
 ['Government & lobbying','page:government','nation','federal state rules regulations laws votes bills proposals disclosure capital floor lobbying'],
 ['Cash & checks','page:cashops','nation','cash processing centers check imaging cash logistics armored trucks vans outsourcing vaults'],
 ['U.S. map, regional branches and headquarters','page:country','nation','usa united states country map national towns expand acquire states manager'],
 ['Regional managers and headquarters','atlas:manager','nation','regional hq delegate expansions automatically regional budget'],
 ['Managed branches and national network profit','atlas:ledger','nation','distant branches national deposits branch performance'],
 ['Bid for national brands','atlas:deals','nation','partnerships credit card merchant service national chain contracts'],
 ['Run a national ad campaign','atlas:ads','nation','advertising reach regional promotion'],
 ...Object.entries(directViews).map(([key,[,,title,words,rule]])=>[title,'jump45:'+key,rule,words]),
 ['Compare my live plan with standing policies, forecast and downside','page:compare'],
 ['Set deposit and loan rates or change loan growth','pane:pricing'],
 ['Manage cash reserves, borrowing, Treasury and securities','pane:treasury',null,'treasury invested bills notes securities'],
 ['How rates, reserves and loan growth work','pane:pricing',null,'deposit rate loan rate growth explain reserve'],
 ['Review bank financial statements and income','pane:accounts'],
 ['Check capital, compliance, bankruptcy risk and board assistance','page:compliance'],
 ['Compare banks, rival results and local market share','page:rivals'],
 ['Compare my bank over time in trend charts','page:history'],['Track victory rules and rivals in the standings','page:rank'],
 ['Review last month’s orders and why cash fell','page:report'],['Check previous forecasts against actual results','page:past'],
 ['Assign bankers to a branch or office','staff'],['Auto-assign bankers or check branch capacity','autostaff'],
 ['Move banker time or change departments','pane:team'],['Hire regular bankers or improve morale','hirestaff'],
 ['Promote a specialist or appoint a department head','pane:careers'],['Review estimated branch performance','page:branches'],
 ['Set department limits, budgets or pause routine lending','pane:delegation'],['Approve suggestions and pause manager orders','pane:managers'],
 ['Build a branch or reorder the construction queue','queue45'],
 ['Digital banking, training & immediate projects','upgrades',null,'digital app remote service online account upgrades platform underwriting training guide audit compliance short ad advertising marketing'],
 ['Improve digital software and mobile banking','software:research',null,'features online onboarding automation'],
 ['Advanced digital systems','software:studies',null,'features self-service online onboarding automation analytics'],
 ['Build a Digital studio in one district','studio45',null,'digital centers centres studios local reach'],
 ['Applications, savings, product prices and CDs','pane:products'],['Credit cards and statements','pane:cards',null,'card debt limit issuing'],
 ['Set loan mix and eligibility','pane:loans'],['Collections, late loans and workouts','pane:portfolio'],
 ['How much can I lend? Loan processing center, staffing and capacity','pane:processing'],['Underwriting training and payback','pane:underwriting'],
 ['Find a company or renew a contract','page:firms'],['Branch map, district shares and office staffing','page:city'],
 ['Check district jobs, local competitors and business demand','page:districts'],['Compete for local opportunities','page:opportunities'],
 ['Queue research and unlock products','pane:research'],['Choose advanced research projects','pane:studies'],
 ['Change bank identity and strategy','pane:identity'],['Advertising and marketing','pane:marketing'],['Economic cycle and interest rates','pane:outlook'],
 ['Corporate ownership, shareholders and careers','page:board'],
 ['Merchant services, terminals and Payments Center','pane:payments','boomtowns'],
 ['Merchant deals and processing quotes','pane:merchantBids','boomtowns','contracts bid new service find merchants'],
 ['Compare division rankings','league46','divisions','brands merchants policy counts employer plans'],
 ['Card deals and brand offers','pane:affiliates','divisions','branded co-brand sponsor bidding deals'],
 ['City development, projects and lending caps','pane:development','boomtowns'],
 ['Main Street small business lending and merchants','pane:street','mainStreet'],
 ['Configure automatic bidding and cash cushion','pane:bidding','mainStreet'],
 ['Parent cash and financial group','financialgroup','groups','capital transfers firms insurance investment holding company'],
 ['Insurance · claims and premiums','pane:insurance','groups','insurance agency underwrite underwriting policies claims reserves reinsurance renew credentials'],
 ['Wealth · clients and retirement plans','pane:investment',null,'investment company retirement pension pensions payroll workplace custody trust assets managed adviser rollover']
];
function finder(){
 return '<section class="stack"><label>Find a decision<input type="search" id="finder" placeholder="Try morale, applications or rates"></label><div id="found"></div></section>';
}
function findControls(){
 if(!$('#finder'))return;
 const q=$('#finder').value.toLowerCase().trim(),pick=q&&Workspace.intentFor(q,g);
 if(pick?.reason){$('#found').innerHTML='<p><b>'+esc(pick.label)+'</b><br>'+esc(pick.reason)+'</p>';return}
 const words=q.split(/\s+/);
 const matches=words[0]?directory.filter(([name,key,rule,keywords=''])=>BWLayout.meets(rule,key,g)&&words.every(w=>(name+' '+keywords).toLowerCase().includes(w))):[];
 if(pick){
   const idx=matches.findIndex(([,key])=>key===pick.key);
   if(idx!==-1)matches.splice(idx,1);
   matches.unshift([pick.label,pick.key]);
 }
 $('#found').innerHTML=!words[0]?'':matches.map(([title,key])=>btn(key,esc(title),'listbtn')).join('')||'<p>Try a shorter search.</p>';
}
function oversight(site){
 return g.opts.nation&&Works.customerFacing(site)?Government47.oversight(g,Nation.hometown(g.opts).state):0;
}
const officeUpkeep=site=>Works.monthly(site)+oversight(site);
function localSummary(){
 const sites=People.coverage(b,plan),previous=g.history.at(-2)?.stats[b.id];
 return g.districts.map((d,i)=>{
   const n=d.households[b.id]||0,share=d.share[b.id]||0,local=sites.filter(q=>q.district===d.id);
   const change=share-(previous?.share?.[i]??share);
   const fee=g.companies.filter(c=>c.district===d.id&&c.status!=='Closed').reduce((s,c)=>s+Object.keys(services).reduce((v,k)=>v+(c[k]===b.id&&!c.misses[k]?Econ.fees(c,k):0),0),0);
   const interest=Object.values(b.private.book[d.id]||{}).reduce((sum,l)=>sum+l.principal*l.rate/1200,0);
   const contribution=Math.round(fee+n*5+interest-(d.deposits[b.id]||0)*policy().depositRate/1200-local.reduce((s,o)=>s+officeUpkeep(o),0));
   return {d,n,share,change,loss:-change,contribution,gaps:local.reduce((s,x)=>s+Math.max(0,x.missing.length-(x.help?1:0)),0)};
 });
}
function marketReport(){
 const data=localSummary().sort((a,z)=>z[mapRank]-a[mapRank]);
 return '<section id="list43" class="art45 panel"><h4>Compare districts · share, staffing and local income</h4><div class="stack">'+sel('rank43','Show first',{loss:'Largest share decline',change:'Largest gain',n:'Most households',gaps:'Most unfilled posts',contribution:'Highest local contribution',share:'Strongest position'},mapRank)+
 '<div class="scroll"><table><tr><th>District</th><th>Households</th><th>Share</th><th>Change</th><th>Open posts</th><th>Monthly estimate</th></tr>'+
 data.map(q=>'<tr><td>'+btn('inspect45:'+q.d.id,esc(where(q.d)),q.d.id===district?'flat chosen45':'flat')+'</td><td>'+nfmt(q.n)+'</td><td>'+pct(q.share)+'</td><td class="'+(q.change<-.05?'bad':'good')+'">'+q.change.toFixed(1)+' pp</td><td>'+q.gaps+'</td><td>'+money(q.contribution)+'</td></tr>').join('')+
 '</table></div><small>Change is in percentage points since last month. Estimated contribution covers household loan interest, household fees and base service fees less household funding and local office upkeep. It excludes central payroll, credit losses and company loans. Selecting a district leaves your focus unchanged.</small></div></section>';
}
function explain(f,stat){
 const prev=g.history.find(x=>x.month===f.month-1)?.stats[p.bank];
 if(!b||!prev||!stat||stat.cash===undefined||prev.cash===undefined)return '';
 const change=stat.cash-prev.cash,net=stat.deposits-prev.deposits,loan=prev.loans-stat.loans;
 const debt=stat.debt-prev.debt,securities=prev.securities-stat.securities;
 const other=change-net-loan-stat.profit-debt-securities;
 const shifts=g.districts.map((d,i)=>({d,move:(stat.share?.[i]||0)-(prev.share?.[i]||0)})).sort((x,y)=>Math.abs(y.move)-Math.abs(x.move));
 const biggest=shifts[0],rival=B(biggest?.d.leader);
 const receipts=f.events.filter(x=>x.kind==='receipt');
 return '<section class="panel stack"><div class="between"><h3>Why cash '+(change<0?'fell ':'rose ')+money(Math.abs(change))+'</h3>'+btn('pane:accounts','Financials','flat')+'</div><div class="g2"><div>'+
 kv('Net profit',money(stat.profit))+kv('Deposits in or out',money(net))+kv('Loan balance released or funded',money(loan))+kv('Borrowing less repayments',money(debt))+kv('Securities sold less purchases',money(securities))+(other?kv('Capital and other changes',money(other)):'')+kv('Total cash change',money(change))+
 '</div><div class="hint"><div class="upper">Largest district swing</div><h3>'+esc(where(biggest.d))+' · '+biggest.move.toFixed(1)+' pts</h3><p class="small">'+(rival?'Current leader · '+esc(rival.name):'No current leader')+'</p>'+btn('district:'+biggest.d.id,'Inspect district')+'</div></div>'+
 (receipts.length?'<section class="art45"><h4>Order results · '+receipts.length+' entries</h4>'+receipts.map(e=>'<p>'+esc(e.text)+'</p>').join('')+'</section>':'')+'</section>';
}
function confirmImport(data){
 if(data?.type===BWLayout.type)throw Error('This is a layout. Open Customize UI and choose Import.');
 if(data?.type!=='BW4'||data?.game?.version!==1||!Array.isArray(data.game.banks)||!['solo','pass'].includes(data.game.opts?.mode))throw Error('Choose an offline Core IIII save.');
 const prior=readSlot();
 if(!prior?.game)return restore(data);
 incoming=data;
 const summary=s=>esc(s.game.opts.name)+' · Month '+Number(s.game.month)+' · '+Object.keys(s.locks||{}).length+' locked';
 dlg('Replace the local campaign?',kv('Current',summary(prior))+kv('Incoming',summary(data))+'<p>Opening this file replaces your autosave. Export your current game first to keep both.</p>',btn('dismiss','Cancel')+btn('previous','Export current')+btn('import43','Open incoming','primary'));
}

// The view contains public offices for every active bank. Only the current
// player's orders and queue are available, including drafts from this month.
function branchBook(){
 const book=new Map(g.districts.map(d=>[d.id,{own:[],queue:[],rivals:[],used:0}]));
 for(const t of g.banks.filter(t=>t.active)){
   for(const s of Works.sites(t)){
     const entry=book.get(s.district);
     if(t.id===b.id)entry.own.push(s);
     else entry.rivals.push({bank:t,site:s});
   }
 }
 for(const s of Works.sites(b,plan))book.get(s.district).used++;
 for(const job of jobs())if(Works.isOffice(job.type)){
   const entry=book.get(job.district);
   entry.queue.push(job);entry.used++;
 }
 return book;
}
function marketMap(d,book){
 const focus=policy().focus,count=g.opts.cities,layout=RegionArt.layout(count),here=book.get(d.id);
 const totals={own:0,queue:0,rivals:0},staff=new Map(People.coverage(b,plan).map(s=>[s.id,s]));
 const assigned=here.own.reduce((sum,s)=>sum+(staff.get(s.id)?.staff.length||0),0);
 const capacity=here.own.reduce((sum,s)=>sum+(staff.get(s.id)?.capacity||0),0);
 const place=point=>`left:${point.x*100/layout.width}%;top:${point.y*100/layout.height}%`;
 const signs=layout.cities.map((c,i)=>`<button class="citysign" style="${place(c)}" data-act="mapcity:${i}" title="Zoom to ${Nation.towns(g)[i]}">${Nation.towns(g)[i]}</button>`).join('');
 const plots=g.districts.map(q=>{
   const point=layout.districts[q.id],part=q.share[b.id]||0;
   const {own,queue,rivals,used}=book.get(q.id),free=Math.max(0,Works.limit-used);
   const sites=own.length+queue.length,active=q.id===d.id;
   totals.own+=own.length;totals.queue+=queue.length;totals.rivals+=rivals.length;
   const label=esc(where(q));
   const mark=(type,act,name,content)=>`<button class="mapsite ${type}" data-act="${act}" aria-label="${esc(name)} · ${label}" title="${esc(name)} · ${label}">${content}</button>`;
   const slots=[];
   for(const [i,s] of own.entries()){
     const name=Econ.offices[s.type].name+' #'+(i+1);
     const next=staff.get(s.id),count=next?.staff.length||0;
     const detail=next?count+' of '+next.capacity+' bankers · Assign bankers':'Closing';
     slots.push(mark('owned','mapoffice:'+q.id+'~'+i,name+' · '+detail,
       icon('bank')+(next?`<b data-max="${next.capacity}">${count}</b>`:'')));
   }
   for(const [i,s] of queue.entries()){
     slots.push(mark('queued','mapjob:'+q.id+'~'+i,Econ.offices[s.type].name+' · '+(s.id?'Funded':'Draft'),icon('clock')));
   }
   // A takeover can put more than the normal three sites in one district.
   if(sites>Works.limit)slots.splice(0,slots.length,mark('group','mapgroup:'+q.id,
     own.length+' open · '+queue.length+' queued',icon('bank')+'<b>'+sites+'</b>'));
   if(rivals.length)slots.push(mark('rival','maprivals:'+q.id,rivals.map(r=>r.bank.name).join(', '),
     icon('bank')+(rivals.length>1?`<b>${rivals.length}</b>`:'')));
   if(free&&!locked&&!g.over){
     const area=NetworkOffice.market(g,q.id);
     slots.push(mark(area.available?'vacant':'later','mapbuild:'+q.id,
       area.available?'Build office · '+free+(free===1?' site free':' sites free'):'Construction opens in month '+area.opens,icon(area.available?'plus':'clock')));
   }
   const owner=q.control?B(q.control)?.name:g.opts.rule==='proportional'?B(q.leader)?.name:'Contested';
   const town=q.city===b.townMarket;
   const shortName=town?q.name:['Northside','Downtown','University','Industrial','Suburbs','County Seat'][point.kind];
   return `<div class="mapplot${active?' selected':''}" data-district="${q.id}" style="${place(point)}">
     ${g.opts.boomtowns?GrowthUI.marker(g,q):''}
     <button class="pin${active?' active':''}" data-act="district:${q.id}" aria-pressed="${active}" aria-label="${label} · ${pct(part)} share · ${own.length} open · ${queue.length} queued" title="${label} · ${pct(part)} share · ${esc(owner)}">
       ${q.id===focus?icon('flag'):''}<span class="pinfull">${esc(q.name)}${count>1?'<small>'+Nation.towns(g)[q.city]+'</small>':''}</span><span class="pinshort">${shortName}</span>
       <span class="pincode">${(town?['OT','MS','SH','MR','FB','TS']:['N','DT','U','IC','S','CS'])[point.kind]}</span><b class="pinshare">${part.toFixed(0)}%</b>
       <span class="pin-count">${sites?icon('bank')+sites:'+'}</span>
     </button>
     <div class="maplots">${slots.join('')}</div>
   </div>`;
 }).join('');
 const select=count>1?`<select aria-label="Jump to ${g.opts.nation?'market':'city'}" data-key="city"><option value="" selected disabled>Go to ${g.opts.nation?'market':'city'}</option>${Nation.towns(g).slice(0,count).map((v,i)=>opt(i,v,-1)).join('')}</select>`:'';
 const free=Math.max(0,Works.limit-here.used);
 return `<div class="mapdock"><section class="panel mapcard">
   <div class="maphead">
     <div class="mapname"><div class="upper">${count===1?Nation.towns(g)[0]+(b.townMarket===0?' · Small town':''):count+(b.townMarket>=0?' markets':' cities')} · ${g.districts.length} districts</div><h2>Branch map</h2></div>
     <div class="maptools">${g.opts.nation?`<button class="worldLink47" data-act="atlas:country" title="U.S. map" aria-label="U.S. map">${icon('globe')}<span>U.S.<span> map</span></span></button>`:''}${select}
       <div class="mapzoom" role="group" aria-label="Map zoom">
         ${icbtn('mapzoom:out','minus','Zoom out')}<output class="mapscale" aria-label="Zoom">100%</output>${icbtn('mapzoom:in','plus','Zoom in')}
       </div>
       <button data-act="mapzoom:fit" title="Fit the entire map (0)">Fit</button>
     </div>
     ${btn('expandmap',icon('expand')+' Expand map','expandmap')+icbtn('mapclose','close','Close expanded map')}
   </div>
   <div class="maplegend">
     <span>${icon('bank')} Yours <b>${totals.own}</b></span>
     <span class="queued">${icon('clock')} Queued <b>${totals.queue}</b></span>
     <span class="rival">${icon('bank')} Rivals <b>${totals.rivals}</b></span>
     <span class="keybuild">${icon('plus')} Build</span>
     <span class="maphelp">Drag to move · Scroll or pinch to zoom</span>
     <div class="staff-maptools">${btn('staff',icon('people')+' Assign bankers','staff-map')+btn('autostaff','Auto-assign','primary staff-map-auto',!staff.size)}</div>
   </div>
   <div class="mapframe" role="region" tabindex="0" aria-label="Branch map. Drag or use arrow keys to pan. Zoom with plus and minus, or press 0 to fit.">
     <div class="mapart${count>1?' regional':''}">${signs}${plots}</div>
   </div>
   <div class="mapfoot">
     <div class="mapbrief" aria-live="polite"><h3>${esc(d.name)} <span>· ${Nation.towns(g)[d.city]}</span></h3>
       <small>${pct(d.share[b.id]||0)} share · ${here.own.length} open · ${assigned}/${capacity} bankers · ${here.queue.length} queued · ${free} sites free</small></div>
     <div class="mapactions">
       ${btn('focus',focus===d.id?'Focused':'Set focus','mapfocus',focus===d.id||locked||!!g.over)}
       ${btn('districtreport','District report','mapreport')}
       ${btn('branch',free?icon('plus')+' Build office':'View offices','primary',locked||!!g.over)}
     </div>
   </div>
 </section></div>`
}
function inspectMap(id){
 const d=D(id);district=d.id;city=d.city;
 render();
 if(!network)saveLocal();
}
function visitCity(index){
 const d=g.districts.find(q=>q.city===index);
 if(!d)return;
 inspectMap(d.id);BranchMap.city(index);
}
function revealMapTarget(target,block){
 if(target?.hidden&&target.dataset.enhanced)target=target.nextElementSibling;
 Workspace.reveal(target);
 if(!target)return;
 target.scrollIntoView({block});
 // WebKit finishes dismissing the modal before the next frame.
 requestAnimationFrame(()=>{if(target.isConnected)target.focus({preventScroll:true})});
}
function mapSite(action,key){
 const [id,n]=key.split('~');
 inspectMap(id);
 $('.mapcard [data-act="'+action+':'+key+'"]')?.focus({preventScroll:true});
 if(action==='mapbuild')return officePicker();
 const {own,queue,rivals}=branchBook().get(id);
 const back=btn('dismiss','Back to map'),place=`<p>${esc(where(D(id)))}</p>`;
 if(action==='mapgroup'){
   const row=(s,i,queued)=>btn((queued?'mapjob:':'mapoffice:')+id+'~'+i,
     icon(queued?'clock':'bank')+Econ.offices[s.type].name+' #'+(i+1)+
     tag(queued?'Queued':'Level '+s.level),'listbtn');
   return dlg('Your offices',place+'<div class="stack">'+own.map((s,i)=>row(s,i,false)).join('')+
     queue.map((s,i)=>row(s,i,true)).join('')+'</div>',back);
 }
 if(action==='maprivals'){
   return dlg('Rival branches',place+rivals.map(({bank:t,site:s})=>kv(
     `<i class="dot" style="color:${t.color}"></i>${esc(t.name)}`,Econ.offices[s.type].name+' · Level '+s.level)).join(''),back);
 }
 if(action==='mapjob'){
   const job=queue[+n],spec=Econ.offices[job.type];
   return dlg(spec.name,place+'<p>'+Projects.office(job.type,b,plan)+'</p>'+kv('Construction',job.wait||(job.id?'Funded':'Draft'))+
     kv('Cost',money(job.paid))+kv('Months completed',job.progress+' / '+(b.instantBuild?1:spec.time)),
     back+btn('queue45','Manage queue','primary'));
 }
 return openStaff(own[+n].id);
}
function openStaff(id){
 const open=Works.sites(b,plan),sites=Works.sites(b);
 const preferred=open.find(s=>s.district===district)||open[0]||sites[0];
 const back=btn('dismiss',tab==='city'?'Back to map':'Done','primary');
 return StaffingUI.office(g,b,plan,id||preferred?.id,locked||!!g.over,dlg,change,back);
}
function openAutoStaff(site){
 const back=btn('dismiss',tab==='city'?'Back to map':'Done');
 return StaffingUI.autoAssign(g,b,plan,site,locked||!!g.over,dlg,change,back);
}
function markets(){
 const d=D(district),book=branchBook();
 return `<div class="mapgrid">
 ${marketMap(d,book)}
 ${Planner.home(g,b,plan,d,g.over?[]:alerts(),openingLesson(),race())}</div>`;
}
function branchPerformance(){
 const performance=localSummary(),locations=People.coverage(b,plan);
 const rows=locations.map(site=>{
    const row=performance.find(q=>q.d.id===site.district);
    const local=locations.filter(z=>z.district===site.district);
    const upkeep=officeUpkeep(site),total=local.reduce((n,x)=>n+officeUpkeep(x),0);
    const branches=local.filter(z=>Works.customerFacing(z));
    const income=Works.customerFacing(site)?Math.round((row.contribution+total)/Math.max(1,branches.length)):0;
    const competitors=g.banks.filter(z=>z!==b&&z.active&&Works.sites(z).some(s=>s.district===site.district)).length;
    return {...row,site,upkeep,competitors,net:income-upkeep};
 }).sort((a,z)=>a.net-z.net);
 return `<section class="panel stack"><div class="between"><h2>Branch performance</h2>${btn('autostaff','Auto-assign','primary',!locations.length||locked||g.over)}</div>
 <p>Lowest monthly contribution first. Select an office to assign staff or change its capacity.</p>
 ${rows.length?`<div class="numbers45"><table class="table45"><thead><tr><th>Office</th><th>Bankers</th><th>Roles missing</th><th>Rivals</th><th>Share change</th><th>Upkeep</th><th>Est. monthly</th></tr></thead><tbody>
 ${rows.map(q=>`<tr><td><button class="flat" data-act="staff" data-site="${esc(q.site.id)}">${esc(where(q.d))} · ${esc(Econ.offices[q.site.type].name)} #${1+locations.filter(x=>x.district===q.d.id).indexOf(q.site)}</button></td>
 <td>${q.site.staff.length} / ${q.site.capacity}</td><td>${esc(q.site.missing.join(', ')||'Covered')}</td><td>${q.competitors}</td><td>${q.change.toFixed(1)} pp</td><td>${money(q.upkeep)}</td><td class="${q.net<0?'neg45':'pos45'}">${money(q.net)}</td></tr>`).join('')}</tbody></table></div>`:'<p>No open offices yet.</p>'}
 <small>District household interest and fees, less deposit interest, plus base company fees, divided equally among customer-facing sites. Each site pays its own upkeep. Back offices support the whole bank and show costs only. Estimates exclude central payroll, company lending, loan losses and shared operating costs.</small>
 ${btn('page:districts','Compare districts')}</section>`;
}
function districtReport(){
 const d=D(district),x=policy(),book=branchBook(),shares=Object.entries(d.share).sort((a,b)=>b[1]-a[1]),local=g.companies.filter(c=>c.district===d.id);
 return `<div class="districtGrid45">${marketReport()}
 <aside class="panel" tabindex="-1" aria-label="District report"><div><div class="between"><span class="upper">District report</span>${tag(book.get(d.id).own.length+' open · '+book.get(d.id).queue.length+' queued')}</div><h2 style="margin:6px 0">${esc(d.name)}</h2><p class="small">${Nation.towns(g)[d.city]} · ${nfmt(d.population)} households · ${nfmt(d.jobs)} jobs</p>
 <div class="bar" style="height:11px;margin:13px 0">${shares.map(([id,v])=>`<i style="width:${v}%;background:${B(id).color}"></i>`).join('')}</div><div class="scroll" style="max-height:145px">${shares.map(([id,v])=>kv(`<i class="dot" style="color:${B(id).color}"></i>${bn(id)}`,pct(v))).join('')}</div>
 <div class="row top">${btn('focus',d.id===x.focus?'Focused':'Set focus','grow',d.id===x.focus||locked||!!g.over)+btn('branch',book.get(d.id).used<Works.limit?'Build office':'View offices','primary grow',locked||!!g.over)+btn('district:'+d.id,'Show on map')+btn('pane:projects','Queue · '+jobs().length)}</div></div>
 ${Street.enabled(g)?StreetUI.district(g,d):''}
 ${g.opts.boomtowns?GrowthUI.district(g,d):''}
 <div><div class="line hideSm"></div><div class="upper">Local businesses</div>${local.map(c=>`<div class="between">${companyButton(c)} <small>${c.request?short(c.request)+' bid':c.status}</small></div>`).join('')}
 ${g.month>1?`<h4 class="top">Your market share</h4>${plot(g.history.map(f=>f.stats[b.id]?.share[g.districts.indexOf(d)]||0),pct)}`:`<div class="hint small top">District percentages show your share. Choose a branch to inspect it or a + marker to build. Local offices strengthen your bids.</div>`}</div></aside></div>${StrategyUI.market(g,b,plan,d)}`
}
const sections={
 growth:{overview:'Divisions',development:'City development',payments:'Merchant services',merchantBids:'Merchant deals',affiliates:'Card deals'},
 desk:{team:'Bankers',careers:'Careers & training',delegation:'Delegation',projects:'Projects & offices',managers:'Managers'},
 finance:{pricing:'Rates',insurance:'Insurance',investment:'Investment firm',treasury:'Treasury',products:'Products',loans:'Loan mix',processing:'Processing & underwriting',cards:'Credit cards',portfolio:'Loan portfolio',accounts:'Financials'},
 scale:{people49:'Leadership',services49:'Partners & services',firms48:'Small businesses',rules48:'Exams & community',labs48:'National research'},
 strategy:{identity:'Bank identity',research:'Research',marketing:'Marketing',studies:'Advanced research',outlook:'Economy'}
};
let pane='',projectFocus='';
let quoteFilters={merchantBids:'all',affiliates:'all'},marketSeat='';
function quoteWorkspace(){return tab==='growth'&&['merchantBids','affiliates'].includes(pane)}
function quoteItems(){
 return ContractsUI.list(g,b,plan,pane,quoteFilters[pane]);
}
function openQuote(paneName,id,options={}){
 if(!g.opts.boomtowns||paneName==='affiliates'&&!g.opts.divisions)return;
 const optionsAt=filter=>ContractsUI.list(g,b,plan,paneName,filter).some(v=>v.id===id);
 if(id){
   company=id;
   if(!optionsAt(quoteFilters[paneName]))quoteFilters={...quoteFilters,[paneName]:optionsAt('all')?'all':'signed'};
 }
 navigate(paneName,{start:true,...options});
}
function chooseQuote(id){
 const entries=quoteItems(),i=entries.findIndex(c=>c.id===company);
 const row=id==='prev'?entries[i-1]:id==='next'?entries[i+1]:entries.find(c=>c.id===id);
 if(!row)return;
 company=row.id;
 const fromList=!!document.activeElement?.closest('.orderList46');
 render({start:true});
}
function navigate(k,options={}){
 // Old save locations, search terms and Review edits resolve to one visible workspace.
 if(k==='products'){
   k='pricing';
   if(!options.view||options.view==='Offers & catalog')options.view='Deposit products';
 }
 if(k==='underwriting')k='processing';
 if(k==='cards48')k='cards';
 if(k==='shops48')k='payments';
 if(k==='insure48')k='insurance';
 if(k==='wealth48')k='investment';
 if(k==='studies'){k='research';options.view='Advanced research'}
 if(k==='cards'&&options.view==='Wealth management')k='investment';
 const section=Object.keys(sections).find(page=>Object.hasOwn(sections[page],k));if(!section)return;
 pane=k;page(section,true,options);
}
function strategy(){
 if(g.world&&pane==='outlook')return WorldUI.frame('world',g,b,plan);
 if(pane==='marketing')return Markets43.render(g,b,plan);
 if(pane==='research')return StrategyUI.render(g,b,plan,pane)+
   '<div data-topic45="Advanced research">'+StrategyUI.render(g,b,plan,'studies')+'</div>'+goalEditor();
 return StrategyUI.render(g,b,plan,pane);
}
function officeWork(action){
 return action==='close'?'Close this office':action==='repair'?'Renovate':action==='expand'?'Expand to level 2':'Convert to '+Econ.offices[action].name.toLowerCase()
}
const jobs=()=>Works.schedule(b,plan).list;
const jobList=()=>Works.draft(b,plan).map(t=>({...t}));
const openHere=id=>Works.sites(b).filter(s=>s.district===id);
const buildingHere=id=>jobs().filter(j=>Works.isOffice(j.type)&&j.district===id);
function officeName(s){
 return Econ.offices[s.type].name+' · '+where(D(s.district))+' #'+(1+openHere(s.district).findIndex(o=>o.id===s.id))
}
function officeRow(s,roster){
 const id=s.id,active=Works.siteId(plan.refit)===id,w=active?plan.refit.action:'';
 const choices=[...(s.level<2?['expand']:[]),...(s.condition<100?['repair']:[]),...Object.keys(Works.catalog(g)).filter(k=>s.type!==k),'close'];
 const staff=roster.filter(person=>person.site===id);
 const next=Works.site(b,id,plan),capacity=next?Works.bankerCapacity(next):0;
 const cost=k=>money(Econ.siteCost(b,id,k,plan));
 const monthly=next?Works.monthly(next)*Strategy.effects(b,plan).overhead*People.effects(b,plan).overhead+oversight(next):0;
 const quick=(k,name)=>`<button data-act="refit45:${k}" data-site="${esc(id)}" aria-pressed="${w===k}" ${locked||g.over?'disabled':''}>${w===k?(k==='expand'?'Undo expansion':'Undo renovation'):name+' · '+cost(k)}</button>`;
 return `<article class="officecard">
 <div class="officeSummary45">
  <div class="officeFacts45">
   ${btn('district:'+s.district,esc(officeName(s))+icon('chev'),'flat')}
   <small>${next?'Level '+next.level+' · '+next.condition+'% condition · '+next.age+' mo old':'Closing'} · ${money(monthly)}/mo${g.opts.scale?'':' · '+money(b.products.byOffice?.[id]||0)+' last advisory fees'}</small>
  </div>
  <div class="officeCrew45">
    <b>${staff.length} / ${capacity} bankers</b>
    <small>${esc(staff.map(x=>x.name).join(', ')||'No bankers assigned')}</small>
  </div>
  <button data-act="staff" data-site="${esc(id)}" ${next?'':'disabled'}>${icon('people')} Assign bankers</button>
 </div>
 <p class="officeEffect45">${active?'<b>Planned · '+esc(officeWork(w))+'</b> · '+Projects.refit(s,w,b,plan):Projects.office(s.type,b,plan,next)}
 ${next?.type==='payments'?btn('pane:payments','Merchant services','flat'):next?.type==='processing'?btn('pane:processing','+'+People.coverage(b,plan).find(t=>t.id===id).loanBonus+' loan slots','flat'):next?.type==='digital'?btn('upgrades','Digital upgrades','flat'):''}</p>
 <div class="officeActions45">
 ${s.level<2?quick('expand','Expand to '+Works.bankerCapacity({...s,level:2})+' bankers'):''}
 ${s.condition<100?quick('repair','Renovate'):''}
 <label><select data-lookup-label="Compare all changes" aria-label="Compare work at ${esc(officeName(s))}" data-key="site.${esc(id)}" ${locked||g.over?'disabled':''}>
 ${opt('',active?'Undo office change':'No changes',w)+choices.map(k=>{
    const max=k==='expand'?Works.bankerCapacity({...s,level:2}):Econ.offices[k]?.bankers;
    return `<option value="${k}" data-note="${esc(Projects.refit(s,k,b,plan))}" ${w===k?'selected':''}>${esc(officeWork(k)+(max?' · '+max+' bankers':'')+' · '+cost(k))}</option>`;
 }).join('')}</select></label>
 ${active&&!['expand','repair'].includes(w)?`<button data-act="refit45:undo" data-site="${esc(id)}">Undo change</button>`:''}
 </div></article>`
}
function officeQuote(k,o,room,disabled){
 const monthly=Math.round(Works.newRent(b,k,district)*Strategy.effects(b,plan).overhead*People.effects(b,plan).overhead)+oversight({type:k});
 const upfront=Works.branchPrice(b,plan,k,district),x=policy();
 const q=Outlook.investment(upfront,monthly,x.loanRate-x.depositRate);
 return btn('branchok:'+k,`<span class="officeOffer45"><b>${o.name}</b>
 <small>${Projects.office(k,b,plan)}${k==='hq'&&g.opts.nation?' This is a local branch. For automatic expansion use U.S. map → Managers.':''}</small>
 <small>${o.bankers} banker places · ${b.instantBuild?1:o.time} mo · ${o.load} project capacity</small></span>
 <span class="officeCost45"><strong>${money(upfront)}</strong><b>${money(monthly)}/mo</b>
 <small>${k==='payments'?'Cover upkeep with net processing fees':q.hurdle!==null?money(q.hurdle)+' extra loans cover upkeep':'Spread cannot cover upkeep'}</small>
 <small>${money(room-upfront)} cash above reserve after commitments</small></span>`,'officeQuote45',disabled);
}
function processingValue(){
 const x=policy(),rate=x.loanRate-x.depositRate;
 const balances=Math.min(210000,b.private.processing?.unprocessed||0);
 const q=Outlook.investment(Works.branchPrice(b,plan,'processing',district),Works.newRent(b,'processing',district),rate,balances);
 const backlog=b.private.processing?`One additional slot could have funded ${money(balances)} of last month’s unmet demand.`:'No history yet. Check unmet demand after closing your first month.';
 return `<div class="hint stack">
 <div><b>Can a new center pay for itself?</b>
 ${kv('Extra loan balance to cover upkeep',q.hurdle===null?'No positive spread':money(q.hurdle))}
 ${balances?kv('Monthly interest less upkeep',money(q.net))+kv('Payback after opening',q.months?q.months+' months':'No surplus') :''}</div>
 <small>${backlog} Assumes a constant performing balance at a ${rate.toFixed(2)} point spread. Excludes losses and new salaries.</small></div>`;
}
function officePicker(onlyCenter=false){
 const here=openHere(district),queued=buildingHere(district),area=NetworkOffice.market(g,district);
 const full=Works.sites(b,plan).filter(x=>x.district===district).length+queued.length>=Works.limit;
 const f=ledger(),room=f.openingRoom.cash-f.netLoans;
 dlg((onlyCenter?'Loan processing in ':'Offices in ')+where(D(district)),`<div class="officeOffers45">
 <p>${here.length} open · ${queued.length} under construction · 3 locations allowed</p>
 ${g.opts.nation?`<small>${D(district).city===b.townMarket?'Small town · 30% less to build and 28% lower rent. ':''}Monthly quotes include ${money(oversight({type:'retail'}))} oversight per customer-facing office. Expansion requires ${Government47.floor(g,Government47.home(g))}% capital. You have ${Econ.capital(b).toFixed(2)}%.</small>`:''}${area.note?'<div class="hint">'+esc(area.note)+'</div>':''}
 ${here.length?here.map(s=>`<div class="between"><b>${esc(officeName(s))}</b>${tag('Level '+s.level+' · Up to '+Works.bankerCapacity(s)+' bankers')}</div>`).join(''):''}
 ${full?'<div class="hint alert">All three sites are reserved. Choose another district or free a site.</div>':'<small>Choose a row to queue an office. Pay once when you lock the month. Upkeep starts after construction.</small>'}
 ${onlyCenter?'':'<small>Front offices attract customers here. Back offices serve every city. Business bankers use the service slots.</small>'}
 ${Object.entries(Works.catalog(g)).filter(([k])=>!onlyCenter||k==='processing').map(([k,o])=>officeQuote(k,o,room,full||!area.available||locked||!!g.over)).join('')}
 <small>Scores assume full condition. Extra offices in one district have diminishing returns. Lending estimates use your loan spread before losses, new salaries and construction costs. Merchant services shows processing payback.</small>
 </div>`,btn('dismiss','Back')+btn('pane:projects','Manage offices & queue','primary'))
}
function updateJobs(items){
 const trial={...plan,works:items,branch:undefined,office:undefined};
 const error=Works.validate(g,b,trial);
 if(error)return toast(error);
 change({works:items,branch:undefined,office:undefined});
}
function enqueue(type){
 const list=jobList();
 list.push({type,district});box.close();updateJobs(list);
}
function queuePanel(){
 const {cap,used,list}=Works.schedule(b,plan);
 return `<div class="g2">
 <section class="panel stack"><div class="between"><h3>Construction queue</h3>${tag(list.length+(list.length===1?' project':' projects'))}</div>
 <div class="small">${kv('Capacity used this month',used+' / '+cap)+bar(used*100/cap)+kv('New commitments',money(list.reduce((n,j)=>n+(j.id?0:j.paid),0)))}</div>
 <p class="small">Fund projects once when you approve your plan. Each active project advances one month. Smaller projects can use capacity left over. Assign operations bankers or build an HQ to increase capacity.</p>
 ${list.map((j,i)=>{
   const o=Works.projects[j.type],total=b.instantBuild&&Works.isOffice(j.type)?1:o.time;
   return `<article class="workitem"><div class="between"><b>${i+1}. ${o.name}</b>${tag(j.wait||'Working',j.wait?'warn':'')}</div>
   <small>${Projects.office(j.type,b,plan)}</small>
   <small>${esc(where(D(j.district)))} · ${j.id?'Paid':'Draft'} ${money(j.paid)}</small>
   <div class="small">${kv(o.load+' capacity',j.progress+' / '+total+(total===1?' month':' months'))+bar(100*j.progress/total)}</div>
   <small>${j.wait==='Restricted'?'Restore capital or compliance and clear board restrictions.':j.wait?'Progress is saved.':j.progress+1>=total?'Completes at month-end.':'Earliest completion · M'+(g.month+total-j.progress-1)}</small>
   <div class="chiprow">${btn('upjob:'+i,'↑ Earlier','',!i)+btn('downjob:'+i,'↓ Later','',i===list.length-1)+btn('pausejob:'+i,j.paused?'Resume':'Pause')+btn('removejob:'+i,j.id?'Cancel':'Remove','flat')}</div></article>`
 }).join('')||'<div class="hint">No projects in progress. Choose a site or an initiative.</div>'}
 ${b.queue.some(j=>!list.some(x=>x.id===j.id))?btn('undoqueue','Restore original queue'):''}
 </section>
 <section class="panel stack"><h3>Plan a project</h3>
 <label>Location<select data-key="build.district">${g.districts.map(d=>opt(d.id,g.opts.cities===1?d.name:where(d),district)).join('')}</select></label>
 <p>${openHere(district).length} ${openHere(district).length===1?'office':'offices'} open here · ${buildingHere(district).length} in the queue</p>
 <div class="chiprow">${btn('branch','Compare & build offices','primary')+btn('centerquote','Loan processing center')+(g.opts.nation?btn('page:cashops','Cash & checks'):'')}</div>
 <small>A Digital studio serves this district. For bank-wide reach or mobile banking, use ${btn('upgrades','Digital banking','flat')}.</small>
 ${['advertising','remediation'].map(type=>{
    const o=Works.projects[type];
    return btn('branchok:'+type,`<span>${o.name}<small>${Works.about(type,b)}</small><small>${o.time} months · ${o.load} capacity</small></span><strong>${money(o.build)}</strong>`,'remedy',list.some(j=>j.type===type))
 }).join('')}
 ${b.controls.campaign?kv('Advertising · '+esc(where(D(b.controls.campaign.district))),b.controls.campaign.left+' months left'):''}
 <div class="chiprow">${btn('pane:team','Assign staff')+btn('page:compliance','Compliance')+btn('pane:accounts','Check budget')}</div>
 </section></div>`
}
const Projects=createProjectUI({btn,esc,money,kv,where,outlook});
WorldUI.add('bids','policies','Company policies',(g,b,p)=>StreetUI.bidding(g,b,p,{inp,sel,check}));
function desk(){
 const x=policy();
 if(pane==='team'||pane==='careers')return PeopleUI.render(g,b,plan,pane,locked||!!g.over);
 if(pane==='projects'&&projectFocus)return StrategyUI.digitalDesk(g,b,plan,projectFocus);
 if(pane==='bidding'&&g.world)return WorldUI.frame('bids',g,b,plan);
 if(pane==='bidding')return StreetUI.bidding(g,b,plan,{inp,sel,check});
 if(pane==='managers')return managersView()+managementReview(outlook().proposal);
 if(pane==='delegation')return `<div class="g2">
 <section class="panel stack"><h3>Department authority</h3>
 ${inp('p.limit','Commercial · approval limit ($)',x.limit,0,g.opts.scale?50000000:5000000,5000)}
 ${slider('reserve',x.reserve)}
 ${check('p.autoTreasury','Sell securities to protect liquidity',x.autoTreasury)+check('p.autoService','Allow managers to bid for services',x.autoService)+check('p.autoRetail','Enable routine household lending',x.autoRetail)}
 </section><section class="panel stack" id="budgets"><h3>Monthly delegation budgets</h3><div class="stack">
 ${inp('p.serviceReserve','Business service · keep slots open for my bids',x.serviceReserve||0,0,12,1)}
 <small>Managers leave this many service slots open. You can use them for your own bids. Staff coverage can propose help to reach this target.</small>
 ${inp('p.commercialBudget','Commercial credit · automatic loans ($)',x.commercialBudget??5000000,0,g.opts.scale?10000000000:50000000,10000)}
 ${inp('p.retailBudget','Retail · new household loans ($)',x.retailBudget??5000000,0,g.opts.scale?10000000000:50000000,10000)}
 ${inp('p.treasuryBudget','Treasury · automatic securities sales ($)',x.treasuryBudget??5000000,0,g.opts.scale?10000000000:50000000,10000)}
 <small>Use zero to require personal authorization. Your direct orders can exceed delegated budgets, subject to the bank’s cash, capital and staff limits.</small></div>
 <small>Unapproved requests above the limit need an executive bid. The same cash and staffing limits apply to every team.</small>
 ${g.opts.absence==='choice'&&network?sel('o.fallback','If you miss the next deadline',{delegate:'Managers within limits',ai:'Interim AI executive'},plan.fallback||p.absence):''}</section>
 </div><section class="panel stack"><h3>Who makes each decision?</h3>
 <p><b>Business service</b> competes for company deposits, payroll and payment processing. Set the loan limit to zero if you want to review every business loan.</p>
 <p><b>Retail lending</b> follows your loan mix and growth setting. Your team can make ${Econ.loanSlots(b,plan)} new loans this month. A company loan uses one slot. Unused slots can fund up to $210,000 each in routine lending.</p>
 <p><b>Treasury</b> can sell securities to rebuild cash. If cash runs out, emergency borrowing keeps the bank open at a higher cost.</p>
 <div class="chiprow">${btn('pane:pricing','Set rates')+btn('pane:loans','Adjust loan mix')+btn('page:compliance','Check risk')}</div>
 </section>`;
 const roster=People.project(b,plan).roster;
 return `${Projects.render(g,b,plan,locked||!!g.over)}
 <div data-topic45="Construction">${queuePanel()}</div>
 <div data-topic45="Existing offices"><section class="panel officeBook45">
 <div class="between"><h2>Branch network</h2>${btn('autostaff','Auto-assign bankers')}</div>
 <p>One office change per month. Expansion adds two places and 25% base upkeep. Renovation restores condition. Conversion resets age and level.</p>
 <small>Local scores include age, level and wear. Offices mature in three months. In the same district, the second and third offers count less.</small>
 ${Works.sites(b).map(s=>officeRow(s,roster)).join('')||'<p>Choose a district to open your first office.</p>'}
 ${btn('page:city','View branch map '+icon('chev'),'flat')}</section></div>`
}
const services={deposit:'Operating deposits',payroll:'Payroll',merchant:'Merchant processing',treasury:'Corporate treasury',loan:'Equipment loan'};
const bid=(id,service)=>plan.bids?.find(z=>z.company===id&&z.service===service);
function toggleBid(c,service,extra){
 let bids=(plan.bids||[]).filter(z=>!(z.company===c.id&&z.service===service));
 if(extra||!bid(c.id,service))bids.push({company:c.id,service,...extra});
 change({bids});
}
function bidImpact(c,amount){
 // Hold other instructions and reserve the full draw before collections.
 const f=ledger(),existing=bid(c.id,'loan')?.amount||0,draw=f.netLoans-existing+amount;
 const head=f.openingRoom.cash-draw;
 const reserveBack=Econ.ratioReserve(b,policy())-Econ.ratioReserve({...b,deposits:Math.max(0,b.deposits-c.cash)},policy());
 return kv('Opening cash above reserve if funded',money(head))+
   kv('Remaining lending room at 8% capital',money(f.openingRoom.capital-draw))+
   (c.deposit===b.id?kv('Cash above reserve if client also leaves',money(head-c.cash+reserveBack)):'')+
   '<small>Assumes all your direct offers win. Includes planned spending and excludes later collections. Your forecast weights each bid by the estimated win rate.</small>';
}
// What the company wants the money for, and what it said to your last offer.
function companyNeed(c){
 if(!g.opts.scale)return '';
 const old=c.need==='refinance'&&g.loans.find(l=>l.id===c.refinance),told=b.private.counters?.[c.id];
 const text=c.need==='line'?'A yearly credit line. The company pays interest only, plus a 0.75% opening fee, and can renew each year.':
   c.need==='refinance'?(old?(old.bank===b.id?'It wants a lower rate on your '+money(old.principal)+' loan at '+rateText('quote',old.rate)+'. If you lose, the loan is repaid and moves.':'It pays '+bn(old.bank)+' '+rateText('quote',old.rate)+' on this balance. Win it with a lower rate.'):'It wants to replace an older loan.'):
   'A loan for equipment, repaid over the term you choose.';
 return `<p>${text}</p>${told&&told.until>=g.month?'<div class="hint need48"><b>Counteroffer until M'+told.until+'</b><p>'+esc(c.name)+' would accept '+rateText('quote',told.rate)+' or less. Meeting it gives your bid an advantage.</p></div>':''}`;
}
function companies(){
 const c=C(company),d=D(c.district),x=policy(),items=g.companies.filter(q=>filter==='all'||filter==='open'&&q.request||filter==='client'&&(['deposit','payroll','merchant','treasury'].some(k=>q[k]===b.id)||g.opts.divisions&&DivisionsUI.customer(q,b)||g.loans.some(l=>l.company===q.id&&l.bank===b.id))||filter==='due'&&q.due<=g.month&&q.status!=='Closed'),supplier=C(c.supplier),l=bid(c.id,'loan');
 const amt=l?.amount||c.request;
 const filters=sel('filter','View',{'all':'All businesses','open':'Credit requests',client:'Your clients',due:'Renewals due'},filter);
 return `${hdr('Commercial relationships','Companies',btn('choosecompany','Choose company','chooseCompany45'))}
 ${Street.enabled(g)?StreetUI.links(g,b,plan):''}
 <div class="g2 pair45 clients45">
 <div class="client45 stack"><section class="panel stack" data-topic45="Company & credit"><div class="between"><div class="upper">${esc(c.sector)} · ${esc(d.name)}</div>${tag(c.status,c.risk>=60?'warn':'')}</div><h2>${esc(c.name)}</h2>
 <div class="g2 keep"><div>${kv('Cash',short(c.cash))+kv('Revenue',short(c.revenue))}</div><div>${kv('Employees',nfmt(c.employees))+kv('Risk',c.risk+'/100')}</div></div>
 <div class="between small"><span>Supplier</span>${supplier?companyButton(supplier):'—'}</div>
 ${g.history.slice(-4).some(h=>h.events.some(e=>e.text.includes(c.name)))?`<section class="art45"><h4>Recent activity</h4>${g.history.slice(-4).reverse().flatMap(h=>h.events.filter(e=>e.text.includes(c.name)).map(e=>'<p class="small"><b>M'+h.month+'</b> · '+esc(e.text)+'</p>')).slice(0,6).join('')}</section>`:''}
 ${c.status==='Closed'?'<div class="hint alert">The company has closed.</div>':`
 ${c.request?`<div class="hint stack"><div class="between"><h3>${c.need?Econ.needs[c.need]+' request':'Equipment request'}</h3><b>${money(c.request)}</b></div>${companyNeed(c)}
 <small>${c.request>x.limit?'Above delegated authority. Review this request.':'Within the lending limit. A manager can bid.'} ${c.risk>50?'Credit recommends a staged offer.':'Compare a full bid with staged funding.'}</small>
 <div class="g2 keep"><label>First draw ($)<input id="amount" min="1" max="${c.request}" type="number" value="${amt||c.request}"></label>${slider('quote',l?.rate??x.loanRate)}</div>
 ${g.opts.advanced?`<label>Repayment term<select id="offerterm">${[12,24,36,48].map(n=>opt(n,n+' months',l?.term||36)).join('')}</select></label><small id="installment">First payment about ${money(Math.ceil(amt/(l?.term||36))+Math.round(amt*(l?.rate??x.loanRate)/1200))} at the displayed opening terms.</small>`:''}
 ${Street.enabled(g)?'<div id="loanvalue">'+StreetUI.lending(b,plan,amt,l?.rate??x.loanRate,c.risk)+'</div>':''}
 <div class="small" id="bidimpact">${bidImpact(c,amt)}</div>
 <div class="chiprow">${btn('offer','Bid now','primary')+btn('stage','Stage '+short(Math.min(c.request,x.limit||Math.ceil(c.request/2))))+btn('decline','Decline')}</div>
 ${l?`<div class="between"><strong>${l.amount?money(l.amount)+' · '+rateText('quote',l.rate??x.loanRate):'Decline queued'}</strong>${btn('unbid','Undo','flat')}</div>`:''}</div>`:''}
 </section><section class="panel stack" data-topic45="Service contracts">
 ${DivisionsUI.connections(g,b,c)}
 ${ProductsUI.service(g,b,plan,c)}<h3>Independent contracts</h3><small>Next review M${c.due}. A direct offer prompts an early comparison with the current provider.</small>
 ${g.opts.divisions?'':`<div class="between"><b>${esc(c.name)}</b>${g.opts.boomtowns?btn('merchant46:'+c.id,'Processing quote'):''}</div>`}
 ${servicePreview()}${contracts(c)}
 ${btn('district:'+d.id,'Inspect district '+icon('chev'),'flat')}`}</section></div>
 <section class="panel stack companyList45" tabindex="-1"><div class="between"><h3 id="directory45">Company directory</h3>${tag(items.length+' firms')}</div>
 ${filters}
 <div class="detail">${items.map(q=>btn('company:'+q.id,`<span>${esc(q.name)}<br><small>${esc(where(D(q.district)))}</small></span>${tag(q.request?short(q.request):q.status,q.request?'warn':'')}`,'listbtn '+(q.id===c.id?'on':''))).join('')||'<p>No matching firms this month.</p>'}</div></section>
 </div>`
}
function book(title,rows){return `<section class="panel"><h3>${title}</h3>${rows.map(([k,v])=>kv(k,typeof v==='string'?v:money(v))).join('')}</section>`}
function compliance(){
 const r=Econ.riskReport(g,b,outlook().proposal.plan),rec=b.controls,cap=Econ.capital(b),f=expected();
 const selected=plan.invest==='audit'?'audit':plan.remedy;
 const tip=Econ.assistance(g,b),note=(n)=>n>0?'+'+n:String(n);
 const alert=r.next>=55,oversight=r.ops<r.need;
 const actions=Object.entries(Econ.remedies).map(([key,a])=>{
   const active=selected===key,shortage=r.ops<a.staff;
   const detail=a.staff?'Needs '+a.staff+' in operations':plan.invest&&!active?'Replaces '+plan.invest+' project':'Uses this month’s project';
   return `<button class="remedy ${active?'selected':''}" data-act="remedy:${key}" aria-pressed="${!!active}" ${(shortage&&!active)||locked||g.over?'disabled':''}><span>${a.name}<small>${money(a.cost)} · ${detail}</small></span><strong>${active?'Undo':'−'+a.points}</strong></button>`
 }).join('');
 return hdr('Risk & capital','Compliance',tag(r.exam===g.month?'Exam this month':'Exam in month '+r.exam,alert?'warn':''))+`
 <div class="g2 riskgrid pair45" data-topic45="Risk & corrective actions">
 <section class="panel stack">
 <div class="between"><h3>Compliance risk</h3><span class="upper">Lower is better</span></div>
 <div class="riskstatus ${alert?'high':''}"><div><small>Current</small><strong>${b.compliance}</strong></div>${icon('chev')}<div><small>Projected</small><strong>${r.next}<small> / 100</small></strong></div><div>${tag(r.next>=95?'Distress':r.next>=80?'Lending frozen':alert?'Exam risk':'Within limits',alert?'warn':'')}</div></div>
 <div>${kv('Operations bankers',r.ops+' assigned · '+r.need+' needed')+kv('Staff coverage',note(r.factors.coverage))+kv('Largest industry · '+pct(r.concentration*100),note(r.factors.concentration))+kv('Growth setting · '+policy().growth+'%',note(r.factors.pace))+kv('Staff expertise & research',note(r.factors.expertise))+kv('Board decision & remediation',note(r.base-b.compliance))}</div>
 <div class="hint ${oversight||alert||r.factors.pace||r.factors.concentration?'alert':''}">${oversight?'Move '+(r.need-r.ops)+' more banker(s) into operations to cover controls. ':''}${r.factors.pace?'Reduce growth to 85% or lower. ':''}${r.factors.concentration?'An industry exceeds 38% of loans. Diversify new lending. ':''}${!oversight&&!r.factors.pace&&!r.factors.concentration?'You have enough operations staff for the current plan. ':''}Examiners check every six months. A score of 55 or higher costs $12,000 and 6 reputation.</div>
 <div class="chiprow">${btn('pane:team','Assign bankers')+btn('pane:pricing','Adjust growth')+btn('queue45','Queue remediation')}</div>
 </section>
 <section class="panel stack"><h3>Compliance action</h3>
 <p>Choose one action this month. The reduction applies before normal risk changes. New loans and repayments may change your final score.</p>
 ${actions}
 <div class="small">${kv('Planned cost',money(Econ.remedies[selected]?.cost))+kv('Cash above minimum after all orders',money(f.margin))}</div>
 <h3>When is the bank in distress?</h3><p class="small">A month counts if capital falls below 6%, equity reaches zero or less, debt exceeds twice equity or risk reaches 95. A month clear of all four resets the warning count.</p>
 ${g.opts.nation?`<div>${kv(Government47.home(g)+' expansion minimum',Government47.floor(g,Government47.home(g))+'% capital')}${btn('page:government','Compare state & federal rules','inlinelink')}</div>`:''}
 <h3>Restrictions</h3><p class="small">At 80 risk, new lending freezes. At 85, you also lose permission to open offices. At 95, your bank gets a distress warning. ${g.opts.contest==='sandbox'?'Receivership is disabled in the sandbox.':'Three consecutive warnings trigger receivership.'}</p>
 </section>
 </div>
 <div class="g2 riskgrid pair45" data-topic45="Board assistance & exams">
 <section class="panel stack"><h3>Board assistance</h3>
 <div class="hint ${cap<8?'alert':''}"><b>${cap>=8?'Well capitalized':cap>=6?'Enhanced supervision':cap>=4?'Consent order':cap>=2?'Undercapitalized':'Critically undercapitalized'}</b><p class="small">${cap>=8?'Capital permits expansion. Check compliance and the cash minimum before adding commitments.':'Below 8%, new offices and acquisitions are suspended. Existing loans continue to run down.'} ${cap<6?'Below 6%, household growth slows and another month here adds a distress warning.':''}</p></div>
 <div>${kv('Capital ratio',pct(cap))+kv('Liquidity · cash / deposits',b.deposits?pct(100*b.cash/b.deposits):'No deposits')+kv('Borrowing',money(b.debt))+kv('Distress warnings',b.distress+' / 3')+kv('Prior requests',rec.assistance+' / 1')+kv('Expansion pause',rec.restrictions+' months')}</div>
 <p>One rescue contribution adds $250,000 to cash and capital. The board pauses new offices and charges $8,000 a month for six months of supervision.</p>
 ${tip?'<small>'+esc(tip)+'</small>':''}
 <div class="chiprow">${btn('aid',plan.aid?'Withdraw request':'Request assistance','primary',!!tip||locked||g.over)+btn('pane:accounts','Capital outlook')}</div></section>
 <section class="panel stack"><div class="between"><h3>Examination record</h3>${tag('Since M'+rec.since)}</div>
 <div>${kv('Corporate attention',rec.attention+' / 100')+kv('Total credit losses',money(rec.losses))+kv('Exams completed',rec.exams)+kv('Total assessments',money(rec.fines))}</div>
 <small>Attention rises while risk stays at 40 or higher. A consumer mix of 40% or more adds one point. It falls as controls improve.</small>
 <div>${rec.history.slice().reverse().map(e=>kv('Month '+e.month+' · risk '+e.risk,e.fine?money(e.fine):'Passed')).join('')||'<p>No exams completed yet.</p>'}</div></section>
 </div>`
}
const scales={
 depositRate:['Deposit rate',0,12,.05,'Pay less','Attract savers'],
 loanRate:['Loan rate',1,22,.05,'Attract borrowers','Earn more per loan'],
 growth:['Loan growth',0,100,1,'Lend cautiously','Expand quickly'],
 reserve:['Cash reserve',1,50,1,'More to lend','Larger cushion'],
 quote:['Annual rate',1,22,.05,'Lower payment','Higher yield']
};
const rateText=(k,n)=>n.toFixed(scales[k][3]===1?0:2)+'%';
function slider(k,v){
 const [name,lo,hi,step,left,right]=scales[k],id=k==='quote'?'rate':'rate-'+k;
 const blocked=locked||g.over?'disabled':'';
 return `<div class="ratecontrol">
 <div class="between"><label for="${id}">${name}</label><span class="rateReading45">${k==='quote'?'':`<small ${b.policy[k]===v?'hidden':''}>${rateText(k,b.policy[k])} →</small>`}<output for="${id}">${rateText(k,v)}</output></span></div>
 <div class="ratebar"><button data-adjust="-1" aria-label="Decrease ${name.toLowerCase()}" ${blocked}>−</button>
 <input type="range" id="${id}" data-slider="${k}" ${k==='quote'?'':'data-key="p.'+k+'"'} min="${lo}" max="${hi}" step="${step}" value="${v}" aria-valuetext="${rateText(k,v)}" style="--fill:${100*(v-lo)/(hi-lo)}%" ${blocked}>
 <button data-adjust="1" aria-label="Increase ${name.toLowerCase()}" ${blocked}>+</button></div>
 <div class="between"><small>${left}</small><small>${right}</small></div></div>`
}
function pricingResult(){
 const r=outlook(plan,compareSpan),x=policy(),spread=x.loanRate-x.depositRate;
 if(r.error)return Planner.risk(g,b,r);
 const f=Planner.row(r);
 return `<div class="between"><h3>Live comparison</h3>${btn('page:compare','All figures '+icon('chev'),'flat')}</div>
 ${Planner.controls(compareSpan,scenario45)}
 ${Planner.compareTable(g,b,plan,compareSpan,scenario45,true)}
 ${f.managers?`<div class="hint small">${money(f.managers)} in automatic orders included this month.</div>`:''}
 ${Planner.assumption(r,scenario45)}
 <small>${spread<=0?'The base loan rate does not cover your deposit rate. ':''}${x.growth>85?'Growth above 85% adds 2 risk. ':''}${!x.autoRetail||!x.lending?'Routine lending is paused. ':''}New loans earn interest from their next month. Existing balances keep their original rates.</small>`;
}
function rateEconomics(){
 const x=policy();
 return `<div class="rateMath45">${kv('Loan rate less deposit rate',(x.loanRate-x.depositRate).toFixed(2)+' pp')+kv('Annual cost per $10,000 deposit',money(x.depositRate*100))+kv('Annual interest per $10,000 loan',money(x.loanRate*100))+kv('Demand vs. an 8% loan rate',Math.round(100*Math.max(.06,Math.min(1.6,(12-x.loanRate)/4)))+'%')+kv('Loan target / local deposits',pct(48+.6*x.growth))}</div>`;
}
let priceTimer=0;
function refreshPrices(){
 const pricing=$('#pricingresult'),quick=$('#quick45');
 if(!b||!g||!quick)return;
 if(pricing){
   pricing.innerHTML=pricingResult();
   $('#priceImpact45').innerHTML=Planner.priceImpact(g,b,plan);
 }
 quick.innerHTML=Planner.quick(g,b,plan);
 BWLayout.arrange(quick,layout);
 if($('#exception46'))$('#exception46').innerHTML=Planner.urgent(g,b,plan,tab==='city');
 if($('#undoReserve46'))$('#undoReserve46').disabled=locked||plan.policy?.reserve===undefined;
 if($('#count45'))$('#count45').textContent=planCount();
 if($('[data-act="undo45"]'))$('[data-act="undo45"]').disabled=!!(locked||g.over||!undoHistory.get(plan)?.length);
 if($('.pulse45 [data-act="confirmclear"]'))$('.pulse45 [data-act="confirmclear"]').disabled=!!(locked||g.over||!planCount());
 if($('#room45'))$('#room45').innerHTML=Planner.capacity(g,b,outlook());
}
function accountsView(loans){
 const r=outlook(plan,3),f=Planner.row(r),t=r.downside?.[0];
 const sectors={};
 for(const l of loans){const k=C(l.company).sector;sectors[k]=(sectors[k]||0)+l.principal}
 const big=Object.keys(sectors).sort((a,b)=>sectors[b]-sectors[a])[0];
 const signals=g.companies.filter(c=>['deposit','merchant','payroll','treasury'].some(k=>c[k]===b.id&&c.misses[k])||c.deposit===b.id&&b.strategy.loyalty[c.district]<50);
 return `<div class="planning45 pair45"><section class="panel stack">
 <div class="between"><h2>Financial statements</h2>${btn('page:compare','Compare plan','primary')}</div>
 ${book('Balance sheet',[['Cash',b.cash],['Loans',b.loans],['Securities',b.securities],['Total assets',b.cash+b.loans+b.securities],['Customer deposits',b.deposits],['Borrowing',b.debt],['Equity',b.equity],['Liabilities + equity',b.deposits+b.debt+b.equity]])}
 ${Planner.income(g,b,r)}
 </section><div class="stack">
 ${!t?Planner.risk(g,b,r):`<section class="panel stack"><h3>This month’s outlook</h3>
 <div>${kv('Expected profit',money(f.profit))+kv('Downside profit',money(t.profit))+kv('Closing cash',money(f.cash))+kv('Minimum cash',money(f.reserve))+kv('Principal due',money(f.principal))+kv('Expected bids funded',money(f.bids))+kv('Maximum draws on eligible bids',money(f.maxDraw))+kv('Largest industry',esc(big||'None'))+kv('Commercial exposure',money(sectors[big]||0))}</div>
 ${Planner.assumption(r,'downside')}
 <div class="numbers45"><table class="table45"><thead><tr><th>Month</th><th>Profit</th><th>Loans</th><th>Capital</th><th>Downside</th></tr></thead><tbody>
 ${r.expected.map((q,i)=>`<tr><th>${q.month}</th><td>${money(q.profit)}</td><td>${short(q.loans)}</td><td>${pct(q.capital)}</td><td>${pct(r.downside[i]?.capital)}</td></tr>`).join('')}</tbody></table></div></section>`}
 ${Planner.capacity(g,b,r)}
 <section class="panel stack"><h3>Employer warnings</h3>${signals.map(companyButton).join('')||'<small>No service or loyalty warnings.</small>'}
 ${btn('slow','Slow growth')}<small>Sets growth to 20%, conservative lending, balanced deposits, a 10% reserve and 75% retention. Other draft decisions stay in place.</small></section>
 </div></div>`;
}
function onSlider(el){
 const k=el.dataset.slider,n=el.valueAsNumber;
 el.style.setProperty('--fill',100*(n-el.min)/(el.max-el.min)+'%');
 el.setAttribute('aria-valuetext',rateText(k,n));
 el.closest('.ratecontrol').querySelector('output').textContent=rateText(k,n);
 if(k==='quote'||locked||g.over)return;
 el.closest('.ratecontrol').querySelector('.rateReading45 small').hidden=b.policy[k]===n;
 if(dragSource!==el&&policy()[k]!==n){rememberDraft();dragSource=el}
 plan.policy={...plan.policy,[k]:n};
 if(b.policy[k]===n)delete plan.policy[k];
 if(!Object.keys(plan.policy).length)delete plan.policy;
 if($('#rateMath45'))$('#rateMath45').innerHTML=rateEconomics();
 clearTimeout(priceTimer);priceTimer=setTimeout(refreshPrices,65);
 saveLocal();
}
document.addEventListener('input',e=>{if(e.target.dataset.slider)onSlider(e.target)});
document.addEventListener('click',e=>{
 const adjust=e.target.closest('[data-adjust]');if(!adjust)return;
 const range=adjust.closest('.ratecontrol').querySelector('input');
 if(+adjust.dataset.adjust>0)range.stepUp();else range.stepDown();
 onSlider(range);dragSource=null;
});
document.addEventListener('change',e=>{if(e.target===dragSource)dragSource=null});
function processingPanel(){
 const last=b.private.processing,spec=Econ.offices.processing;
 const small=Street.enabled(g)?b.private.bidReport?.smallLoans||0:0;
 const centers=People.coverage(b,plan).filter(s=>s.type==='processing');
 const queued=jobs().filter(j=>j.type==='processing');
 const report=outlook(),l=report.limits;
 const slots=Econ.loanSlots(b,report.proposal.plan),extra=centers.reduce((n,s)=>n+s.loanBonus,0);
 const free=l.slots,limit=l.reason,amount=l.room,limits=l.limits;
 const paused=['Household lending off','No credit analysts','Compliance freeze'].includes(limit)?limit:'';
 return `<div class="g2 loan-desk"><section class="panel stack">
   <div class="between"><h3>Loan processing</h3>${tag(centers.length+' open · '+queued.length+' queued')}</div>
   <div class="loan-stats">
    <div><small>Loan slots</small><strong>${slots}</strong></div>
    <div><small>From centers</small><strong>+${extra}</strong></div>
    <div><small>After bids</small><strong>${free}</strong></div>
   </div>
   <p class="small">One company loan uses one slot. Each remaining slot can fund up to $210,000 in ${Street.enabled(g)?'small business and household loans combined':'household loans'}, depending on demand and available funds.</p>
   <div class="hint${paused||!amount?' alert':''}">${paused||`<b>${limit}</b> · estimated household lending limit of ${money(amount)} this month. ${limit==='Processing slots'?(last&&!last.unprocessed?'Check last month’s demand before expanding.':'Extra slots help only if demand exceeds this amount.'):'Adding slots alone won’t raise this estimate.'}`}</div>
   <div class="small">${limits.map(([name,value])=>kv(name,money(value))).join('')}</div>
   <small>Estimates assume your company bids win. Automatic loans and local opportunities can use more slots and funds.</small>
   ${last?`<div class="loan-history">
     <div class="upper">Month ${last.month} · Actual lending</div>
     ${kv('Company and local loans',last.committed+' of '+last.slots+' slots')+(Street.enabled(g)?kv('Small business loans funded',money(small)):'')+kv('Household demand',money(last.requested-small))+kv('Household loans funded',money(last.amount-small))}
     <p class="small">${last.unprocessed?money(last.unprocessed)+' in household demand went unfunded because you ran out of slots.':'Extra slots alone would not have funded more household loans last month.'}</p>
   </div>`:''}
   <div class="chiprow">${btn('pane:loans','Loan mix')+btn('pane:accounts','Check funding')}</div>
 </section><section class="panel stack">
   <h3>Loan processing center</h3>
   <p class="small">${spec.desc}</p>
   ${centers.map(s=>`<div class="between loan-site"><div><b>${esc(where(D(s.district)))} · #${openHere(s.district).findIndex(t=>t.id===s.id)+1}</b><small>${s.staff.length}/${s.capacity} bankers · ${s.loanBonus?'+'+s.loanBonus+(s.loanBonus===1?' loan slot':' loan slots'):'Needs Lending'}</small></div><button data-act="staff" data-site="${esc(s.id)}">Assign bankers</button></div>`).join('')}
   ${queued.map(j=>`<small>${esc(where(D(j.district)))} · ${esc(j.wait||'Under construction')} · ${j.progress}/${b.instantBuild?1:spec.time} ${b.instantBuild?'month':'months'}</small>`).join('')}
   <div class="line"></div>
   <label>Location for a new center<select data-key="build.district">${g.districts.map(d=>opt(d.id,where(d),district)).join('')}</select></label>
   <div class="small">${kv('Build cost',money(Works.branchPrice(b,plan,'processing',district)))+kv('Base monthly upkeep',money(Works.newRent(b,'processing',district)))+kv('Construction',b.instantBuild?'1 month':spec.time+' months')+kv('Banker capacity',spec.bankers+' · expands to '+Works.bankerCapacity({type:'processing',level:2}))}</div>
   <small>Uses one of three office sites in this district. Assign a Lending banker after construction. Extra capacity only helps when you have borrowers and funds.</small>
   ${processingValue()}
   <div class="chiprow">${btn('centerquote','Plan a center','primary',locked||!!g.over)+btn('pane:projects','Manage projects')}</div>
 </section></div>`
}
// Credit training is one upgrade, so it sits beside the loans it protects.
function underwriting(){
 const busy=plan.invest&&plan.invest!=='training';
 return `<section class="panel stack" id="underwriting48"><div class="between"><h3>Underwriting</h3>${btn('upgrades','Other projects','flat')}</div>${Projects.training(g,b,plan)}
 <div class="chiprow">${btn('train45',plan.invest==='training'?'Undo training':'Train · '+money(Econ.immediate.cost),'primary',locked||g.over||b.training>=10||!!busy)}</div>
 ${busy?'<small>Another immediate project is selected. Change it in Projects first.</small>':''}
 <small>Training reduces losses on household balances.${g.opts.scale?' It also lowers card losses, and each Processing Center adds card decisions every month.':''}</small></section>`;
}
function finance(){
 if(pane==='insurance'&&g.opts.scale)return ScaleUI.render(g,b,plan,pane);
 if(pane==='insurance'&&g.opts.groups)return DivisionsUI.insurance(g,b,plan);
 if(pane==='investment'&&g.opts.scale)return ScaleUI.render(g,b,plan,pane);
 if(pane==='investment')return (g.opts.groups?'<div data-topic45="Investment firm">'+DivisionsUI.investment(g,b,plan)+'</div>':'')+ProductsUI.render(g,b,plan,'wealth');
 if(pane==='processing')return processingPanel()+underwriting();
 if(pane==='cards'&&g.opts.scale)return ScaleUI.render(g,b,plan,pane);
 if(['products','cards','loans'].includes(pane))return ProductsUI.render(g,b,plan,pane);
 const x=policy(),loans=g.loans.filter(l=>l.bank===b.id),capital=Econ.capital(b);
 if(pane==='accounts')return accountsView(loans);
 if(pane==='pricing')return `<div data-topic45="Rates & comparison" class="scale48"><div class="g2 pricegrid">
 <section class="panel stack">
 <div class="between"><h3>Rates & growth</h3>${btn('resetrates','Restore current rates','flat')}</div>
 <div id="priceImpact45" aria-live="polite" aria-atomic="true">${Planner.priceImpact(g,b,plan)}</div>
 ${slider('depositRate',x.depositRate)+slider('loanRate',x.loanRate)+slider('growth',x.growth)}
 <div id="rateMath45">${rateEconomics()}</div>
 </section>
 <section class="panel stack" id="pricingresult">${pricingResult()}</section></div>${ScaleUI.rates(g,b,plan)}</div>
 ${ProductsUI.render(g,b,plan,'products')}
 <div data-topic45="Pricing presets">${ProductsUI.policies(g,b,plan)}</div>`;
 if(pane==='treasury')return `
 <div data-topic45="Cash & lending room" class="scale48">${ScaleUI.treasury(g,b,plan)}<div class="g2 cash48"><section class="panel stack"><div class="between"><h3>Cash reserve</h3>
 <button class="flat" id="undoReserve46" data-act="unreserve46" ${locked||plan.policy?.reserve===undefined?'disabled':''}>Undo reserve · ${b.policy.reserve}%</button></div>
 ${slider('reserve',x.reserve)}
 ${ScaleUI.reserve(g,b,plan)}
 ${g.opts.scale?'':sel('o.funding','Treasury instruction',{'':'Hold current positions',borrow:'Borrow up to $250,000',repay:'Repay up to $250,000',sell:'Sell up to $250,000 of securities',invest:'Invest $250,000 · floating',six:'Invest $250,000 · 6 months at '+pct(Treasury.coupon(g,6)),long:'Invest $250,000 · 24 months at '+pct(Treasury.coupon(g,24))},plan.funding||'')}
 <small>Cash reserves protect withdrawals. Borrowing adds cash and interest costs. Securities can earn income or be sold to raise cash.</small></section>
 <div id="room45">${Planner.capacity(g,b,outlook())}</div></div></div>
 <div data-topic45="Maturities & stress tests">${treasuryView()}</div>
 <div data-topic45="Funding & recovery">${Recovery.render(g,b,plan)}</div>`;
 return `<div class="g2">
 ${book('Loans by type',[...Products.types.map(k=>[Products.loans[k][0],b.household[k]||0]),['Company contracts',loans.reduce((s,l)=>s+l.principal,0)],['Total loans',b.loans]])}
 <section class="panel stack"><h3>Portfolio health</h3>
 <div>${kv('Past-due company balances',money(loans.filter(l=>l.arrears).reduce((s,l)=>s+l.principal,0)))+kv('Other past-due balances',money(Object.values(b.private.book).reduce((total,d)=>total+Object.values(d).reduce((n,k)=>n+k.late,0),0)))+kv('Capital ratio',pct(capital))+kv('Distress warnings',b.distress+' of 3')}</div>
 <p>Choosing a new mix affects future loans. Outstanding balances run down as customers repay. Review delinquent company accounts below.</p>
 <div class="chiprow">${btn('pane:loans','Change loan mix')+btn('page:compliance','Review compliance')}</div></section></div>${ProductsUI.health(g,b,plan)}
 <section class="panel"><h3>Commercial loans</h3>${!loans.length?'<p>No open facilities. Make an offer to a company.</p>':`<div class="scroll"><table><tr><th>Company</th><th>Principal</th><th>Rate</th><th>Months left</th><th>Late</th><th>Collateral</th><th>Workout this month</th></tr>${loans.map(l=>`<tr><td>${companyButton(C(l.company))}</td><td>${money(l.principal)}</td><td>${rateText('quote',l.rate)}</td><td>${l.term}</td><td>${l.arrears}</td><td>${money(l.collateral)}</td><td style="min-width:174px">${sel('work.'+l.id,'',{'':'Monitor',extend:'Restructure',collateral:'Request collateral',collect:'Collect'},plan.workout?.loan===l.id?plan.workout.action:'')}</td></tr>`).join('')}</table></div><small>Prioritize one workout per month. Choosing another facility replaces the earlier instruction.</small>`}</section>`
}
function fmtGoal(k,v){
 return k==='earnings'?money(v):k==='survival'?(v?'Last bank':'Competing'):k==='territory'?(g.opts.rule==='proportional'?Number(v).toFixed(2):String(v)):k==='score'?String(v):pct(v)
}
function goalText(k,o=g.opts){
 if(['classic','financial'].includes(o.contest))return 'Highest at month '+o.duration;
 if(k==='territory')return o.districtTarget+(o.rule==='proportional'?' district points':' districts')+' for '+o.months+' months · '+rules[o.rule]+(o.rule==='lead'?' of '+o.lead+' points':'');
 if(k==='survival')return 'Remain the only active bank';
 return fmtGoal(k,o.targets[k]);
}
function intelligence(){
 const prior=g.history.at(-2)?.stats||{};
 const change=v=>(v>0?'+':'')+short(v);
 const rivals=g.ranks.filter(x=>x.id!==p.bank).map(x=>B(x.id));
 const threats=b?g.districts.filter(d=>d.control===b.id&&d.margin<g.opts.lead+4):[];
 const brief=rivals.filter(t=>t.lastNews).sort((x,y)=>y.lastNews.month-x.lastNews.month).slice(0,3);
 return `<section class="panel stack">
 <h3>Rival intelligence</h3><p>Use changes in deposits and district share to spot where a competitor is gaining ground. Figures are from completed months.</p>
 ${threats.length?'<div class="hint alert">Close races · '+threats.map(d=>btn('district:'+d.id,esc(where(d))+' · '+d.margin.toFixed(1)+' pts','flat')).join('')+'</div>':''}
 ${brief.length?'<div class="grid">'+brief.map(t=>'<div class="hint"><b>'+esc(t.name)+'</b><p class="small">M'+t.lastNews.month+' · '+esc(t.lastNews.text)+'</p></div>').join('')+'</div>':''}
 <div class="scroll"><table><tr><th>Bank</th><th>Staff</th><th>Deposits</th><th>Monthly change</th><th>Strongest district</th><th>Last focus</th><th>Last profit</th></tr>
 ${rivals.map(t=>{
   const top=g.districts.slice().sort((a,d)=>(d.share[t.id]||0)-(a.share[t.id]||0))[0];
   return `<tr><td>${esc(t.name)}<small>${esc(t.style)} · ${t.rep} reputation</small></td><td>${t.staff}</td><td>${short(t.deposits)}<small>${short(t.loans)} loans · ${nfmt(g.districts.reduce((sum,d)=>sum+(d.households[t.id]||0),0))} households</small></td><td>${prior[t.id]?change(t.deposits-prior[t.id].deposits):'—'}</td><td>${btn('district:'+top.id,esc(where(top))+' · '+pct(top.share[t.id]||0),'flat',!b)}</td><td>${D(t.lastFocus)?esc(where(D(t.lastFocus))):'—'}</td><td>${short(t.profit)}</td></tr>`;
 }).join('')}</table></div>
 </section>`
}
function rank(){
 const o=g.opts,r=g.ranks.find(x=>x.id===p.bank),goals=o.goals.length?o.goals:['score'];
 return `${hdr('Month '+monthly()+(o.duration?' of '+o.duration:' · no deadline'),'Campaign standings',tag(o.goals.length?(o.requireAll?'Meet every goal':'Meet any goal'):'Open play'))}
 <div data-topic45="Victory progress" class="stack"><div class="grid">${o.goals.map(k=>`<section class="panel"><div class="between"><h3>${BW.labels[k]}</h3><b>${r?fmtGoal(k,r.vals[k]):'—'}</b></div><p>${goalText(k)}</p>${k==='territory'&&r?'<small>Streak · '+r.streak+' / '+o.months+' months</small>':''}${bar(r?100*r.vals[k]/(k==='territory'?o.districtTarget:o.targets[k]):0)}</section>`).join('')}</div>
 <div class="panel"><div class="scroll"><table><tr><th>Rank</th><th>Bank</th><th>Strategy</th>${goals.map(k=>'<th>'+BW.labels[k]+'</th>').join('')}<th>Offices</th><th>Market share</th><th>Reputation</th></tr>
 ${g.ranks.map((z,i)=>`<tr class="${z.id===p.bank?'focus':''}"><td>${i+1}</td><td><i class="dot" style="color:${z.color}"></i><span class="seatbadge" style="color:${z.color}">${esc(B(z.id).badge)}</span> ${esc(z.name)}</td><td>${esc(B(z.id).style)}</td>${goals.map(k=>'<td>'+fmtGoal(k,z.vals[k])+(k==='territory'?' · '+z.streak+' mo':'')+'</td>').join('')}<td>${Works.sites(B(z.id)).length}</td><td>${pct(z.reach)}</td><td>${B(z.id).rep}</td></tr>`).join('')}</table></div>
 <p class="small top">Ranks reflect progress toward ${o.requireAll?'all selected targets':'the closest target'}. District streaks update after settlement. An active household or business counts once, split across its providers.</p>
 ${r&&goals.includes('mandate')?'<div class="chiprow top">'+['Profitable','10% capital','Compliance under 50','65 reputation','Deposit growth'].map((t,i)=>tag((r.targets[i]?'✓ ':'')+t,r.targets[i]?'':'warn')).join('')+'</div>':''}</div>
 </div>
 ${b&&g.ranks.length>1?'<div class="stack" data-topic45="Competitive actions">'+competition()+'</div>':''}
 ${g.ranks.length>1?'<div data-topic45="Rival intelligence">'+intelligence()+'</div>':''}
 <section class="panel" data-topic45="Regional influence"><h3>Regional influence</h3><div class="grid">${g.districts.map(d=>`<div>${btn('district:'+d.id,esc(where(d)),'flat',!b)}<div class="bar">${Object.entries(d.share).map(([id,v])=>`<i style="width:${v}%;background:${B(id).color}"></i>`).join('')}</div><small>${d.control?bn(d.control):o.rule==='proportional'?'Proportional':'Contested'} · ${pct(d.margin)} lead</small></div>`).join('')}</div></section>`;
}
function related(text){
 const c=b&&g.companies.find(c=>text.includes(c.name));if(!c)return esc(text);
 const i=text.indexOf(c.name);return esc(text.slice(0,i))+btn('company:'+c.id,esc(c.name),'inlinelink')+esc(text.slice(i+c.name.length));
}
function trendView(publicOnly=false){
 return Planner.trends(g,b,B(compareWith),district,publicOnly,chart,historyRange,historyStyle);
}
function nationalExpenses(q){
 if(!q)return '';
 return `<section class="panel"><div class="between"><h3>U.S. operating costs</h3>
 <div class="chiprow">${btn('page:cashops','Cash & checks')+btn('page:government','Government')}</div></div>
 <div class="g2"><div><h4>Included in overhead</h4>
 ${kv('Deposit insurance',money(-q.assessment))+kv('Branch oversight',money(-q.branches))+kv('Card disclosures',money(-q.cards))+kv('Cash & checks · vendor',money(-q.vendor))+kv('Cash & checks · in-house',money(-q.internal))}</div>
 <div><h4>Included in projects</h4>
 ${kv('Bank network',money(-q.network))+kv('Processing sites & vehicles',money(-q.setup))+kv('Lobbying',money(-q.advocacy))}</div></div></section>`;
}
function comparison(f){
 const s=f.stats[b.id],prior=g.history.find(z=>z.month===f.month-1)?.stats[b.id];
 if(!f.month||!s?.income)return '';
 const lines=[['Interest','interest',1],['Fees','fees',1],['Funding','funding',-1],['Payroll','payroll',-1],['Overhead','overhead',-1],['Projects','projects',-1],['Losses','losses',-1]].map(([name,k,sign])=>({name,v:s.income[k]*sign,delta:prior?.income?(s.income[k]-prior.income[k])*sign:null}));
 const delta=(a,c)=>Number.isFinite(c)?money(a-c):'—';
 return `<div class="g2">
 <section class="panel stack"><div class="between"><h3>Income · M${f.month}</h3>${tag('Prior month change')}</div>
 <div class="scroll"><table><tr><th>Category</th><th>This month</th><th>Change</th></tr>
 ${lines.map(r=>`<tr><td>${r.name}</td><td>${money(r.v)}</td><td class="${r.delta<0?'bad':'good'}">${r.delta===null?'—':money(r.delta)}</td></tr>`).join('')}</table></div>
 ${kv('Net profit',money(s.profit))}
 ${prior?.income?'<h3>What moved profit?</h3>'+lines.sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta)).filter(x=>x.delta).slice(0,6).map(x=>kv(x.name,money(x.delta))).join(''):''}
 </section>
 <section class="panel stack"><h3>Changes since last month</h3>
 <div>${['cash','deposits','loans','equity','earnings'].map(k=>kv(k[0].toUpperCase()+k.slice(1),delta(s[k],prior?.[k]))).join('')}</div>
 <h3>Balance sheet</h3><div>${kv('Cash + securities + loans',money(s.cash+s.securities+s.loans))+kv('Deposits + debt + equity',money(s.deposits+s.debt+s.equity))+kv('Capital',pct(s.capital))+kv('Staff morale',s.morale+'/100')}</div>
 ${btn('pane:accounts','Live financials')}</section></div>`
}
function report(){
 const f=g.history[Math.max(0,g.history.length-1-journal)]||g.history.at(-1),s=f.stats[p.bank];
 const events=f.events.filter(e=>e.kind!=='receipt'||!s||s.cash===undefined||!g.history.find(h=>h.month===f.month-1)?.stats[p.bank]?.cash).slice().sort((a,b)=>urgency(b)-urgency(a));function urgency(e){return (e.bank?10:0)+(e.kind==='risk'?4:0)+(e.kind==='deal'?2:0)}
 return `${hdr('Campaign journal','Monthly report',sel('journal','Report month',Object.fromEntries(g.history.map((item,i)=>[g.history.length-1-i,item.month?'Month '+item.month:'Opening'])),journal))}
 ${b&&f.month&&s?.income?`<div class="stack" data-topic45="Profit & cash">${Planner.receipt(g,b,f)}${explain(f,s)}${g.world?WorldUI.report(g,b,f):''}</div>
 ${Planner.recorded(g,b,f)}<div data-topic45="Income & balances">${comparison(f)}${nationalExpenses(s.usCosts)}</div>`:''}
 <div class="split" ${b&&f.month&&s?.income?'data-topic45="News & orders"':''}><section class="panel"><div class="between"><h3>${f.month?'Month '+f.month+' · '+esc(f.phase):'Opening position'}</h3>${tag(events.length+' updates')}</div>
 ${events.map(e=>`<div class="note">${icon(e.bank?'desk':'flag')}<div><div class="upper">${e.bank?'Your bank':'Market news'} · ${esc(e.kind)}</div>${related(e.text)}</div></div>`).join('')||'<p>Review your first monthly plan to see how the city responds.</p>'}</section>
 <div class="stack">${s?book('Closing position',[['Profit',s.profit],['Earnings',s.earnings],['Deposits',s.deposits],['Loans',s.loans],['Equity',s.equity],['Cash',s.cash??'Private']]):''}
 ${b?btn('page:history','Trend charts')+btn('page:rivals','Compare banks'):''}
 ${b?btn('page:city','Return to branch map '+icon('chev'),'primary'):btn('page:board','Career options','primary')}</div></div>`
}
const Orders=createOrderUI({money,where,officeName,officeWork,servicePrices,services,Projects,rateText});
function reviewHealth(f,orders){
 const risk=Econ.riskReport(g,b,orders),notes=[],past=Econ.distressReasons(b,Econ.capital(b));
 if(b.distress&&past.length)notes.push('Last close · '+past.join(', ')+'.');
 if(f.warnings.length)notes.push('This forecast · '+f.warnings.join(', ')+'.');
 if(b.distress||f.warnings.length)notes.push(g.opts.contest==='sandbox'?'Receivership is disabled in the sandbox.':'Three consecutive warnings trigger receivership. A clear month resets the count.');
 if(f.capital<8)notes.push('Pause expansion and reduce loan commitments. Check board assistance in Capital & risk.');
 if(f.debt>Math.max(0,f.equity*2))notes.push('Avoid new debt. Check cash reserves before repaying borrowing.');
 if(f.emergency)notes.push('Emergency funding fills a cash shortfall and adds borrowing costs. Review the reserve and automatic sales in Treasury.');
 if(f.margin<0)notes.push('Cash falls below your reserve. Reduce orders or review Treasury before borrowing.');
 if(risk.ops<risk.need&&b.staff+(orders.hire||0))notes.push('Operations has '+risk.ops+' of '+risk.need+' bankers needed for controls. Understaffing adds 6 risk per month.');
 if(risk.next>=80)notes.push('At 80 risk, new lending freezes. Consider a compliance audit.');
 if(f.profit<0){
   const recurring=f.profit+f.cost;
   if(f.cost)notes.push('This plan forecasts '+money(recurring)+' before '+money(f.cost)+' in one-time costs, leaving '+money(f.profit)+'.');
   notes.push(recurring>=0?'Defer optional spending to preserve capital.':'Check payroll, overhead and funding costs in Statements.');
 }
 if(!notes.length)return '';
 return `<div class="hint alert loan-warning"><b>${b.distress?'Distress warnings · '+b.distress+' / 3':f.warnings.length?'Risk of a distress warning':'Before you end the month'}</b>
 ${notes.map(n=>'<p class="small">'+esc(n)+'</p>').join('')}
 <div class="chiprow">${btn('pane:accounts','Statements')+btn('page:compliance','Compliance')}</div></div>`
}
function reviewPosition(focus=document.activeElement?.dataset.act){
 const body=box.querySelector('.dialogbody'),node=focus&&box.querySelector('[data-act="'+CSS.escape(focus)+'"]');
 const index=node?[...box.querySelectorAll('.order45')].indexOf(node.closest('.order45')):-1;
 return {scroll:body?.scrollTop||0,focus,index,top:index<0?null:node.getBoundingClientRect().top};
}
function review(saved){
 const err=BW.validate(g,pid,plan),proposal=b?outlook().proposal:{plan,results:[]};
 const f=b&&expected(),x=policy(),orders=draftRows();
 const required=b&&g.opts.boardCalls==='required'&&!plan.response;
 const missed=b&&g.companies.filter(c=>c.status!=='Closed'&&c.request>x.limit&&!bid(c.id,'loan'));
 const {scroll=0,focus,index=-1,top}=saved||(box.open?reviewPosition():{});
 dlg('Review month '+g.month,`<div class="review45">
 <div class="stack">
 ${err?'<div class="hint alert" role="alert">'+esc(err)+'</div>':''}
 ${b?Planner.reviewSummary(g,b,plan):''}
 ${g.world&&b&&!err?WorldUI.summary(g,b,proposal.plan):''}
 ${b?reviewHealth(f,proposal.plan):''}
 ${b&&!err&&Street.enabled(g)?StreetUI.breakEven(b,proposal.plan,g):''}
 ${b&&g.opts.boomtowns&&!err?GrowthUI.review(g,b,proposal.plan,ledger()):''}
 </div>
 <div class="stack">
 ${required?'<div class="hint alert"><b>The board is waiting for an answer</b><p>Answer before you end the month.</p>'+btn('page:board','Answer the board')+'</div>':''}
 ${b&&g.opts.groups?DivisionsUI.parentRecap(g,b,proposal.plan):''}
 ${instructionList(orders)}
 ${b&&!err?DivisionsUI.brandReview(g,b,plan):''}
 ${b&&!err?managementReview(proposal):''}
 ${missed?.length?`<div class="hint alert">${missed.length} ${missed.length===1?'request exceeds':'requests exceed'} your manager’s limit. Unanswered opportunities can go to rivals. ${companyButton(missed[0])}</div>`:''}
 <section class="panel stack">
 ${network&&g.opts.absence==='choice'?'<div class="hint">Cover for future absences · '+((plan.fallback||p.absence)==='ai'?'Interim AI':'Department managers')+'</div>':''}
 ${b?'<small>Retail · '+x.retail+'　 Service · '+x.service+'　 Lending · '+x.lending+'　 Operations · '+(b.staff+(plan.hire||0)-x.service-x.lending-x.retail)+'　 Risk · '+Econ.riskReport(g,b,plan).next+'/100</small>':''}
 ${b?'<section class="art45" id="statement"><h4>Optional public announcement</h4><label>Market news · all players<input type="text" data-key="o.statement" maxlength="160" value="'+esc(plan.statement||'')+'"></label></section>':''}
 </section></div></div>`,
 btn('dismiss','Edit plan')+(b?btn('confirmclear','Reset plan','flat',locked||!planCount()):'')+
 (b&&f?'<div class="commit45" aria-live="polite"><span>Expected profit</span><strong class="'+(f.profit<0?'neg45':'pos45')+'">'+money(f.profit)+'</strong></div>':'')+
 btn('submit',(g.opts.mode==='solo'?'End month':'Lock plan')+icon('chev'),'primary',!!err||locked||submitting||!!g.over));
 if(b&&!err)box.querySelector('.dialoghead').insertAdjacentHTML('beforeend',Planner.urgent(g,b,plan));
 const body=box.querySelector('.dialogbody');
 body.scrollTop=scroll;
 let button=focus&&box.querySelector('[data-act="'+CSS.escape(focus)+'"]');
 if(index>=0){
   // A change may wrap onto another line or remove the original order by
   // restoring a standing policy. Keep the next safe Edit in the same place.
   const edits=box.querySelectorAll('.order45 [data-act^="edit45:"]');
   button=button||edits[Math.min(index,edits.length-1)]||box.querySelector('[data-act="dismiss"]');
   if(button.closest('.order45')){
     body.scrollTop+=button.getBoundingClientRect().top-top;
     button.scrollIntoView({block:'nearest'});
   }
 }
 if(button)button.focus({preventScroll:true});
}
async function submit(){
 if(sample||submitting||locked||g.over)return;
 const err=BW.validate(g,pid,plan);if(err)return toast(err);
 submitting=true;box.close();
 try{
 if(network){
  const month=g.month;await Net.submit(plan);
  if(g&&month===g.month){locked=true;toast('Plan locked. Waiting for the remaining banks.')}
 }else{
   const orders={...locks,[pid]:BW.clone(plan)},next=BW.players(G).find(k=>!orders[k]);
   if(next){locks=orders;pid=next;handoff=true}
   else{
    G=BW.settle(G,orders);locks={};pid=BW.players(G)[0]||pid;handoff=G.opts.mode==='pass'&&!G.over&&!!BW.players(G).length;
   }
   if(G.opts.mode==='pass'){company='c3';district=G.banks.find(x=>x.id===G.players.find(p=>p.id===pid)?.bank)?.policy.focus||'d0';city=D(district)?.city||0;filter='all'}plan={};journal=0;tab=G.over?'rank':'city';enterLocal();window.scrollTo(0,0);
 }
 }catch(e){toast(e.message)}
 finally{submitting=false;if(g&&!handoff)render()}
}
function help(topic='month'){
 const topics={...(g?.world?{world:'4.9 guide'}:{}),month:'Your month',cash:'Cash & risk',branches:'Branches',business:'Business',owner:'Ownership',saves:'Saving'};
 const link=(key,text)=>b?btn(key,text+' '+icon('chev'),'flat'):'';
 const guide={
 world:g?.world?'<h3>One connected economy</h3>'+WorldUI.guide()+'<div class="chiprow">'+link('pane:outlook','World')+'</div>':'',
 month:`<h3>Compare one plan before closing</h3>
 <p>Start on the map. Cash above reserve is what you have <b>now</b>. The profit estimate shows what you might earn by month-end. Use the shortcuts beside the map or open <b>All tasks</b> on any screen. Press <b>/</b> to search for a task or research project. The back button shows where you’ll return. Esc does the same when a dialog is closed.</p>
 <p><b>Rates &amp; growth → Deposit products</b> contains the catalog and promotions. Under <b>Research → Advanced research</b> each project shows what changes and how much it costs.</p>
 <p>Try a deposit rate in <b>Rates &amp; growth</b>. <b>Standing</b> keeps current instructions. <b>Live plan</b> includes your edits. Both count authorized manager spending. Try this month or three months, then test the downside. Undo reverses your last edit. Reset plan clears this month’s draft.</p>
 <p><b>Review</b> shows each instruction. <b>Edit</b> opens its controls. <b>Back to Review</b> keeps your changes. <b>Undo</b> beside an instruction removes that order. Check the new totals and any manager or board decisions before ending the month.</p>
 ${g?.opts.boomtowns?'<p>Choose <b>Divisions</b> on the map to see what each team earned, its capacity and what you can do next. The financial strip estimates the coming close. A funding warning takes you directly to the reserve control.</p>':''}
 <p>After closing, the map shows profit and cash movement. <b>Forecast history</b> compares estimates with outcomes. <b>Compare banks</b> shows public results.</p>
 <div class="chiprow">${link('pane:pricing','Set rates')+link('page:compare','Compare plan')+link('page:past','Forecast history')}</div>`,
 cash:`<h3>Protect cash and capital</h3>
 <p>Deposits and borrowing add cash. A new loan ties it up. Principal payments release cash. Interest and fees contribute to profit. <b>Treasury</b> shows cash commitments. <b>All tasks → Loan processing</b> shows whether staffing or money limits your next loan.</p>
 <p>Open <b>Projects</b> to compare immediate improvements under <b>Technology &amp; training</b>. You can start one per month. Construction, software and advanced research have separate orders.</p>
 <p>Underwriting training reduces losses on the household book. It costs $60,000 immediately. Check the estimated monthly savings and payback before ordering it. A processing center adds capacity when staffed.</p>
 <p>Keep a capital buffer of at least 8% for lending. Risk at 80 freezes new lending. Severe distress means nonpositive equity, capital below 6%, debt above twice equity or risk of at least 95. Three consecutive distressed closes trigger receivership outside sandbox. A clear month resets the count.</p>
 <div class="chiprow">${link('page:compliance','Capital & risk')+link('pane:treasury','Treasury')+link('pane:processing','Training')}</div>`,
 branches:`<h3>See your region and staff it</h3>
 ${g?.opts.nation?`<p><b>U.S. map</b> shows all 50 states. Find a city, small town or state. Choose a market to see its districts. Your home markets use the Branch map. Elsewhere you can build or buy branches managed by local staff. The setup cost reduces profit now. New deposits add cash and start earning interest next month.</p>
 <p><b>Managers</b> on the U.S. map can add one branch per region per month after you open a management HQ. Set a monthly limit and a minimum ongoing profit. The Network view lists the branches and their contribution.</p>
 <p><b>Small towns</b> cost less to build and rent. Their customers use cash and checks more often. In <b>Cash &amp; checks</b>, compare the vendor bill with a regional cash center, imaging crews or armored vans. The vendor always covers overflow. Only scanned checks can travel between regions.</p>
 <p><b>Government</b> shows simulated federal and state rules. The higher expansion capital floor applies. File once per proposal or leave lobbying off. Other banks can change the odds. Votes every third month take effect the following month.</p>
 <div class="chiprow">${link('page:country','U.S. map')+link('atlas:ledger','Network')+link('atlas:manager','Regional manager')+link('page:government','Government')+link('page:cashops','Cash & checks')}</div>`:''}
 <p>Drag to move. Scroll, pinch or use the zoom buttons. <b>Fit</b> or 0 shows the whole region. Green banks are yours, purple banks are rivals and clocks are construction. Choose a + to price a new site. The large-map preset starts each player with 12 branches across four cities.</p>
 <p>Choose a green bank to assign staff. A marker such as <b>2/4</b> means two assigned out of four places. Expansion adds two places. <b>Auto-assign</b> previews missing roles before you commit. Check estimated returns under <b>All tasks → Branch performance</b>.</p>
 <p><b>Digital studios</b> compete only in their district. A $60,000 <b>App quality</b> project improves the score by up to 10 bank-wide. A full step gives 4 points of household appeal and 1.2 to company bids. Rewards checking adds another 0.6 appeal points where offered. Digital service matters more to some companies. Higher appeal helps you compete for customers but does not guarantee wins.</p>
 <p><b>Online account opening</b> helps districts with no customer-facing office. Once live, one Operations banker adds 20 base reviews and 5 appeal points. Two reach the cap of 40 reviews and 10 points. Back offices do not prevent this bonus.</p>
 <p><b>Software</b> adds ten base application reviews per tier. Mobile Onboarding unlocks in-house product development. Open <b>Digital Architecture</b> in Projects to review advanced upgrades. You can fund core software and one advanced project in the same month.</p>
 <p>Branch duty uses 25% of a banker’s time each month. Select Regional team to end it. <b>Move time</b> changes this month’s work. Training uses 50% and mentoring uses 25%. Use <b>Managers</b> for automatic approvals and <b>All tasks → Limits &amp; budgets</b> for spending limits.</p>
 <div class="chiprow">${link('page:city','Branch map')+link('pane:team','Bankers')+link('pane:managers','Managers')+link('upgrades','Digital & training')}</div>`,
 business:`<h3>Win business across the city</h3>
 ${g?.opts.scale?`<p><b>Credit cards</b> is one business. Branch customers, marketing and brands all bring applications for the same card. Underwriters, Processing Centers and Payments Centers decide them. Start in your home state, then widen your reach. Investors can buy balances you do not want to keep.</p>
 <p><b>Merchant services</b> is one business too. Branch bankers and your sales team sign merchants at the same prices. Every merchant runs on your Payments Centers first. Bid for companies and national brands under <b>Deals</b> in each business.</p>
 <p>Each division shows what limits growth now. Check <b>Divisions</b> for the result of each one.</p>
 <p><b>Exams & community</b> previews your yearly exam. Weak grades bring fines. <b>National research</b> lowers card losses and improves every division.</p>
 <div class="chiprow">${link('pane:cards','Credit cards')+link('pane:payments','Merchant services')+link('pane:firms48','Small businesses')+link('pane:rules48','Exams')+link('pane:overview','Divisions')}</div>`:''}
 ${g?.opts.nation&&!g.opts.scale?`<p><b>Credit cards → Card distribution</b> lets you recruit nationwide for $2,600 per month without opening branches. New customers spend next month. Bank-issued balances share one credit limit. Choose Partner if you prefer referrals. Advertising has its own charge.</p>
 <p>Each national brand awards card distribution and checkout separately. Six monthly guarantees begin after a win, even if you stop recruiting or run out of processing slots. Local customers use capacity first.</p>
 <div class="chiprow">${link('jump45:national','Card distribution')+link('atlas:deals','National brands')+link('atlas:ads','Advertising')}</div>`:''}
 <p>Find Atlas Manufacturing under <b>Companies</b>. Compare a full loan with a smaller offer. Deposits, payroll and merchant services are separate contracts. Three consecutive months without service can cost you an account.</p>
 ${g?.world?`<p><b>Cities</b> lists shortages, construction, jobs and the projects your bank helped finance. In the Bid desk, choose the share you want to fund, the interest rate and any community gift. The gift is a one-time expense if you win.</p>`:!g||g.opts.boomtowns?`<p><b>All tasks → City development</b> starts with services only. To finance projects, set a lending cap and choose Finance &amp; services. ${g?.opts.scale?'':'Open <b>Credit cards</b> to set your lineup and debt limit. <b>Merchant services</b> puts pricing, fraud controls, terminals and Payments Center staffing on one page.'}</p>`:''}
 ${g?.world?`<p><b>Bid desk → Open bids</b> lets you set spending, return and odds limits for each kind of offer. Companies and invitations start under Company policies. Choose <b>I decide</b> or <b>Suggest only</b> to take control of new offers. Renewal settings still apply to existing contracts.</p>`:!g||Street.enabled(g)?`<p>When Main Street is enabled, small firms compete for credit and can grow into named companies. Set automatic bids, spread and a cash cushion under <b>All tasks → Auto-bidding</b>. You can still submit direct bids.</p>`:''}
 ${g?.opts.boomtowns?`<p><b>Issuing</b> earns interchange on cleared card purchases. A partner program pays referrals and the partner funds the debt. <b>Processing</b> earns the merchant fee left after the network bill. The same payment can appear on both statements. The bank books each income amount once.</p>
 <div class="chiprow">${link('pane:merchantBids','Merchant deals')+link('jump45:interchange','Card income')+link('jump45:wealth','Wealth advice')}</div>`:''}
 ${g?.opts.divisions?`${g.opts.scale?'':`<p><b>Payments Center.</b> Win clients first. One Business banker upgrades four slots, one Operations banker screens eight. A slot covers one company or up to 12 shops across your region. Set a package and minimum gain in each city. Compare added receipts with terminal costs, chargebacks and rent before buying.</p>`}
 <p><b>Card deals.</b> A brand pays part of a reward on matching purchases. Winning commits you to a monthly guarantee at the next six closes. Delegate routine bids with a per-deal limit and a total monthly budget. Review major brands yourself. Switching programs leaves signed guarantees in place.</p>
 <div class="chiprow">${(g.opts.scale?'':link('jump45:shops','Shop packages'))+link('pane:affiliates','Card deals')+link('pane:overview','Divisions')}</div>`:''}
 <div class="chiprow">${link('page:firms','Companies')+(g?.opts.boomtowns?link('pane:development',g.world?'Cities':'City development'):'')+(g&&Street.enabled(g)?link('pane:bidding',g.world?'Bid desk':'Auto-bidding'):'')}</div>`,
 owner:`<h3>Keep the accounts separate</h3>
 ${g?.opts.scale?'<p><b>Insurance.</b> Your bank runs one insurance business. Hire agents, choose where they sell, and pick the policies. At 0% risk you earn commission and other insurers pay claims. Keep more risk to earn more premiums and pay more claims.</p>':g?.opts.nation&&g.opts.groups?'<p>Open <b>Bank → Insurance</b> or <b>Bank → Wealth</b>. Firms start with All lines selected. Choose which lines to pursue, including personal customers. Selling cover and taking on claims risk are separate choices. A personal policy group takes one slot. Existing commitments continue through renewal.</p>':''}
 <p>The plan forecasts the bank you run. <b>All tasks → Ownership &amp; career</b> handles portfolio sales, personal holdings, governance and career changes. A whole-bank sale can end your tenure.</p>
 ${!g||g.opts.groups?'<p>Financial groups use the parent company’s cash '+(g?.opts.scale?'to buy shares in local companies':'for investments and insurance')+'. Client assets belong to clients. Only transfers into the bank affect its own available funds.</p>':''}
 ${g?.opts.groups?`<p><b>Review</b> lists what comes from the parent. ${g.opts.scale?'':'Launches use part of the money for setup and leave the rest in the new firm. '}Changes to strategy enter the plan immediately. A new instruction affects future business and renewals. Existing contracts continue.</p>
 ${g.opts.divisions?`${g.opts.scale?'':`<p><b>Insurance.</b> Sell for commission or reserve cash to carry risk. Set a free cash floor, a per-policy ceiling and reinsurance. Producers add sales places. Adjusters add claims capacity. Keep commission overflow on to serve clients at the limit.</p>`}
 ${g.opts.scale?'<p><b>Wealth.</b> Your bank runs one wealth business. Branch bankers and wealth centers bring the first clients, and advisers serve many more. Pick the fee, the portfolio and the groups to serve. Client money never counts as yours.</p>':`<p><b>Wealth.</b> Bank advisers charge on assets they can service. Compare hiring and pricing before taking on more support costs. The investment firm manages client custody separately. Choose private clients, trusts or workplace plans and let your manager trade. Retirement contracts pay administration fees and may lead to rollovers.</p>`}`:''}
 <div class="chiprow">${link('financialgroup','Parent cash')+link('pane:insurance','Insurance')+link('pane:investment',g.opts.scale?'Wealth':'Investment firm')}</div>`:''}
 <p>Open <b>Compare banks</b> to choose a competitor. Sort by a public figure and compare trends. <b>Standings</b> tracks your campaign goals and victory progress.</p>
 <div class="chiprow">${link('page:board','Ownership')+link('page:rivals','Compare banks')+link('page:rank','Standings')}</div>`,
 saves:`<h3>Save and return</h3>
 <p>Local play remembers your latest campaign in this browser when storage is available. Export a JSON save before changing devices or replacing the campaign. Open save restores it. Older campaigns keep their rules and start recording forecasts at their next submitted month.</p>
 <p><b>Direct</b> uses two private codes. The host sends an invite, the guest sends a reply and the host connects. Use the connection button for chat, plan status and Rejoin. The host can name each checkpoint and return through <b>Direct → Resume</b>. Exchange fresh codes after reloading.</p>
 <p>Pass &amp; Play files contain all seats’ locked orders. Share only with trusted participants. In a GitHub room, the host processes months when available. Hosted rooms use their deadline rules.</p>
 ${g&&!network?btn('save','Export save'):''}`
 };
 dlg('Executive field guide',`<div class="stack help45">
 ${b?finder():''}
 ${tabs(topics,topic,'guide')}
 <section class="stack">${guide[topic]}</section>
 <section>${check('pref.hideGuide','Hide the opening guide',getPref('hideGuide'))+check('pref.compact','Compact layout',getPref('compact'))+check('pref.still','Reduce motion',getPref('still'))}</section></div>`,btn('dismiss','Got it','primary'));
}
// Layout links may only select a task or view in the game's own directory.
function openPlace(id,owner=''){
 const L=BWLayout;
 if(!L.choices.includes(id)&&!L.olderLinks.includes(id)||!L.allowed(id,g,b))return;
 const route=L.route(id),[kind,key]=route.split(':');
 if(owner&&!L.tabs(layout,owner).some(x=>x.id===id))return;
 const options={view:L.view(id)||undefined,switchTab:!!owner,
   tabGroup:owner&&owner!==route?{owner,target:id}:null};
 if(kind==='pane')navigate(key,options);
 else{if(key==='report'&&(tab!=='report'||options.view))journal=0;page(key,false,options)}
}
function customize(){
 if(sample||handoff||app.hidden)return;
 const current=app.querySelector('.work45')?.dataset;
 const origin=current?BWLayout.anchor(current.route,current.view):'page:city';
 if(box.open)box.close();
 openLayoutEditor({layout,origin,group:tabGroup,icon,esc,apply:value=>{
   layout=value;
   if(!handoff&&!app.hidden&&g)render();
   const saved=BWLayout.save(layout);
   toast(saved?'Layout and comments saved in this browser.':'Applied for this session. Storage is full or blocked. Export a copy.');
 }});
}
// This branch runs only in the private preview document. Build a sample
// locally so the editor never needs the active bank, its draft or the save slot.
function installPreview(){
 G=BW.settle(BW.create({...newCampaign(),world:false,banks:3,seed:4167}),{
   p0:newCampaign().scale?{}:{industry:[{type:'agency'},{type:'brokerage'}]}
 });
 const legacy=G;
 let worldSample;
 g=BW.view(G,pid);
 window.renderLayoutSample=(config,id,group)=>{
   layout=BWLayout.validate(config);
   tabGroup=group;
   if(box.open)box.close();
   const route=BWLayout.route(id);
   // The 4.8 sample keeps every earlier panel for layout migration. The two
   // connected workspaces need executives and contracts from a 4.9 sample.
   const sampleGame=BWLayout.destinations.get(route)?.rule==='world'?
     (worldSample??=BW.settle(BW.create({...newCampaign(),world:true,scale:true,banks:3,seed:4167}),{p0:{}})):legacy;
   if(G!==sampleGame){G=sampleGame;g=BW.view(G,pid)}
   const first=BWLayout.tabs(layout,route).find(x=>BWLayout.route(x.id)===route);
   const view=BWLayout.view(id)||BWLayout.view(first?.id||'');
   if(id==='setup')return start();
   if(id==='review'){
     pane='';tab='city';tabGroup=null;render();return review();
   }
   if(!BWLayout.screens.includes(id))return;
   const [kind,k]=route.split(':');
   if(kind==='pane')navigate(k,{view,tabGroup,projectFocus:view==='Digital projects'?'research':''});
   else page(k,false,{view,tabGroup});
 };
}
function act(event){
 if(sample)return;
 const el=event.target.closest('[data-act]');if(!el||el.disabled)return;
 const [a,z]=el.dataset.act.split(':');
 if(el.dataset.pin){
   const first=layout.tabs[el.dataset.place]?.find(x=>BWLayout.allowed(x.id,g,b)&&BWLayout.route(x.id)===el.dataset.place);
   if(first&&BWLayout.view(first.id))return openPlace(first.id);
 }
 switch(a){
 case 'profiles49':WorldUI.seat(g,b).world='rivals';return navigate('outlook');
 case 'skip49':{
   if(!g?.world||network||g.opts.mode!=='solo'||locked||g.over||Object.keys(plan).length||!b)return;
   let steps=0,reason='12 months elapsed';
   for(;steps<12&&!G.over;){
     const stop=Events49.attention(G,pid);if(stop){reason=stop;break}
     G=BW.settle(G,{[pid]:{}});steps++;
     if(G.over){reason=G.over.title;break}
     const urgent=G.events.find(x=>(!x.bank||x.bank===p.bank)&&x.kind==='risk');
     if(urgent){reason=urgent.text;break}
   }
   journal=0;tab=G.over?'rank':steps?'city':tab;enterLocal();toast('Advanced '+steps+' months · '+reason);return;
 }
 case 'w49':if(g.world&&b)return WorldUI.act(g,b,plan,change,z,undefined,render,navigate);return;
 case 'customize':return customize();
 case 'layoutView':return openPlace(el.dataset.place);
 case 'layoutTab':if(el.getAttribute('aria-pressed')!=='true')openPlace(el.dataset.place,el.dataset.owner);return;
 case 'observe':if(!network&&!G.over&&!BW.players(G).length){G=BW.settle(G,{});tab=G.over?'rank':'city';enterLocal()}return;
 case 'edition':{
   const books=z!=='classic';
   if(books!==s.boomtowns)s.mainStreet=s.groups=books;
   if(['divisions','nation','scale','world'].includes(z))s.mainStreet=true;
   // A larger economy needs a larger default target. Keep a target the player set.
   const usual=v=>v?10000000:BW.defaults.targets.earnings,wide=z==='scale'||z==='world';
   if(s.targets.earnings===usual(!!s.scale))s.targets={...s.targets,earnings:usual(wide)};
   s.scale=wide;s.world=z==='world';
   s.boomtowns=books;s.nation=z==='nation'||wide;s.divisions=z==='divisions'||s.nation;
   if(s.nation)s.groups=true;
   return start();
 }
 case 'setup':stage=z;return start();
 case 'hometown':{
   dlg('Choose your hometown','<div id="choose47"></div>');
   National.choose(box,s,id=>{s.hometown=id;box.close();start()});return;
 }
 case 'origin':s.established=z==='established';return start();
 case 'atlas':{
   if(!g?.opts.nation||!b)return;
   BranchMap.close(false);National.jump(g,b,z);
   page('country',false,{start:true,detour:tab==='country'});
   return;
 }
 case 'mode':s.mode=z;s.humans=z==='solo'?1:2;return start();
 case 'largemap':{
   if(s.scenario==='sandbox')Object.assign(s,{contest:'custom',duration:60,goals:['earnings','territory']});
   Object.assign(s,{cities:4,scenario:'network',banks:Math.max(8,s.banks),maxBanks:16,districtTarget:16});
   start();app.querySelector('[data-act="begin"]').focus({preventScroll:true});return
 }
 case 'resetopts':s=newCampaign();stage='start';return start();
 case 'begin':if(!isNet(s.mode)&&(readSlot()?.game||damaged))return dlg('Start a new campaign?','<p>The new campaign will replace your local autosave. You can keep a copy first.</p>',btn('previous','Export previous')+btn('newok','Start new campaign','primary'));return begin();
 case 'newok':box.close();return begin();
 case 'previous':{const old=readSlot();const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(old)],{type:'application/json'}));link.download='BranchWars-Backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return}
 case 'load':return $('#load').click();
 case 'join':return openNet(true);
 case 'resumePeer':return openNet(false,'resume');
 case 'connection':return Net.manage();
 case 'hideguide':setPref('hideGuide',true);return render();
 case 'import43':if(incoming){const file=incoming;incoming=null;const before=readSlot();try{return restore(file)}catch(error){if(before)restore(before);throw error}}return;
 case 'save':if(G?.opts.mode==='pass'&&Object.keys(locks).length)return dlg('Private plans included','<p>The download contains other players’ locked plans. Keep the file private.</p>',btn('dismiss','Cancel')+btn('exportall','Export all seats','primary'));return saveLocal(true);
 case 'exportall':box.close();return saveLocal(true);
 case 'resume':return restore(readSlot());
 case 'take':handoff=false;return enterLocal();
 case 'exit':return dlg('Return to campaign menu?',network&&g?.opts.mode==='peer'?'<p>Leaving disconnects both players and clears your unsent tab draft. The host can resume the saved checkpoint and send a fresh invite. Locked plans stay committed.</p>':network?'<p>Keep your private invitation or recovery details to rejoin.</p>':'<p>Your local game is saved on this device when browser storage is available. Download a separate copy to keep it.</p>',btn('dismiss','Stay')+btn(network?'connection':'save',network?'Room details':'Export save')+(network?'':btn('restart','Restart campaign'))+btn('home','Return to menu','primary'));
 case 'restart':if(!network&&G)return dlg('Restart from month one?','<p>Keep this seed and campaign settings. Restarting will replace your autosave and clear all local orders.</p>',btn('dismiss','Cancel')+btn('save','Export save')+btn('restartok','Restart from M1','primary'));return;
 case 'restartok':if(network||!G)return;s=BW.clone(G.opts);box.close();district='d0';company='c3';city=0;filter='all';journal=0;pane='';rival='';compareWith='';chart='profit';return begin();
 case 'home':return home();
 case 'dismiss':return box.close();
 case 'help':return help(g?.world&&['outlook','bidding','development','people49','services49'].includes(pane)?'world':tab==='finance'&&['insurance','investment'].includes(pane)?'owner':
   tab==='growth'||tab==='finance'&&pane==='cards'?'business':'month');
 case 'guide':return help(z);
 case 'back45':return goBack();
 case 'hirestaff':navigate('team');Workspace.reveal($('[data-topic45="Hiring & morale"]'));return;
 case 'horizon':compareSpan=+z;return render();
 case 'scenario':scenario45=z;return render();
 case 'month45':journal=g.history.length-1-g.history.findIndex(h=>h.month===+z);page('report');$('.work45').scrollTop=0;return;
 case 'bank45':compareWith=z;return render();
 case 'league46':return page('rivals',false,{target:'#ranks46',start:true});
 case 'rank46':ranking45={...ranking45,division:z};return render();
 case 'sort45':chart=z;ranking45={...ranking45,sort:z,descending:ranking45.sort===z?!ranking45.descending:true};return render();
 case 'refit45':{
   const site=el.dataset.site;
   if(el.closest('#pay44')&&z==='expand'&&!plan.refit){
     const error=Econ.validate(g,b,{...plan,refit:{district:b.sites[site].district,site,action:z}});
     if(error)return toast(error);
   }
   return change({refit:z==='undo'||plan.refit?.site===site&&plan.refit.action===z?undefined:
     {district:b.sites[site].district,site,action:z},branch:undefined,office:undefined});
 }
 case 'jump45':{
   const [task,view,,,rule,usual]=directViews[z];
   const target=g.opts.scale&&({claims:'#claims48',retirement:'#plans48',wealth:'#win48',fraud:'[data-scale="acquiring.disputes"]',terminals:'[data-scale="acquiring.pos"]'})[z]||usual;
   if(BWLayout.meets(rule,'jump45:'+z,g)){
     const unopened=!g.opts.scale&&(view!=='Wealth management'&&task==='investment'&&!b?.private?.group?.brokerage||task==='insurance'&&!b?.private?.group?.agency);
     return navigate(task,{view,target:unopened?'#launch46':target,start:true});
   }
   return;
 }
 case 'study45':return UI.openStudy(z);
 case 'studio45':case 'queue45':return navigate('projects',{view:'Construction'});
 case 'upgrades':
   if((tab==='strategy'||projectFocus)&&Workspace.previous()?.route==='pane:projects'&&Workspace.previous().view==='Technology & training'&&!Workspace.previous().review&&!box.open)return goBack();
   return navigate('projects',{view:'Technology & training'});
 case 'digitalList':return Workspace.locate(app,'.digitalDesk45 .studyTree45');
 case 'software':{
   const core=z==='research';
   if(Studies.trees.digital.includes(z))StrategyUI.select(g,b,{selected:z});
   else StrategyUI.openDigital(g,b,plan,z);
   return navigate('projects',{projectFocus:core?'research':'studies',detour:!projectFocus,start:true,
     target:core?'.researchEditor45':'.study-plan'});
 }
 case 'train45':return change({invest:plan.invest==='training'?undefined:'training'});
 case 'page':if(z==='report'&&tab!=='report')journal=0;if(z==='finance')return navigate('pricing',{view:'Rates & comparison'});return page(z);
 case 'shopcity':city=+z;render();saveLocal();return;
 case 'streetcity':city=+z;return navigate('street');
 case 'streetdistrict':{
   BranchMap.close(false);city=D(z).city;navigate('street');
   return revealMapTarget($('#street-'+z),'center')
 }
 case 'cityplan':BranchMap.close(false);city=+z;return navigate('development');
 case 'copycity':case 'undocity':return GrowthUI.update(g,b,plan,city,a==='copycity'?'copy':'undo',null,change);
 case 'financialgroup':Board.openGroup(g,pid);return page('board');
 case 'pane':{
   const toQueue=z==='projects'&&box.open&&box.querySelector('.officeOffers45');
   navigate(z,{view:toQueue?'Construction':z==='payments'?'Pricing & staff':z==='investment'&&!g.opts.scale?'Investment firm':z==='pricing'?'Rates & comparison':undefined});
   return;
 }
 case 'resetrates':{
   const pol={...plan.policy};
   for(const key of ['loanRate','depositRate','growth'])delete pol[key];
   return change({policy:Object.keys(pol).length?pol:undefined});
 }
 case 'remedy':{
   const wasAudit=plan.invest==='audit';
   return change({remedy:z==='audit'||z===plan.remedy?undefined:z,invest:z==='audit'&&!wasAudit?'audit':wasAudit?undefined:plan.invest});
 }
 case 'aid':return change({aid:plan.aid?undefined:true});
 case 'merchant46':return openQuote('merchantBids',z);
 case 'brand46':return openQuote('affiliates',z);
 case 'filter46':{
   if(!quoteWorkspace())return;
   quoteFilters={...quoteFilters,[pane]:z};
   render();
   return;
 }
 case 'select46':return chooseQuote(z);
 case 'choose46':return Workspace.locate(app,'.marketIndex46');
 case 'quote46':{
   if(locked||g.over||!C(company))return;
   const bids=[...plan.bids||[]],i=bids.findIndex(q=>q.company===company&&q.service==='merchant');
   const order={company,service:'merchant',...(z==='leave'?{leave:true}:{price:z})};
   if(i>=0)bids.splice(i,1,...(z==='undo'?[]:[order]));
   else if(z!=='undo')bids.push(order);
   const error=Econ.validate(g,b,{...plan,bids});
   if(error&&z!=='undo')return toast(error);
   return change({bids:bids.length?bids:undefined});
 }
 case 'service46':company=z;if(tab!=='firms')filter='all';return page('firms',false,{view:'Service contracts',start:true});
 case 'choosecompany':return Workspace.locate(app,'.companyList45');
 case 'company':{
   const wasService=tab==='firms'&&$('.work45').dataset.view==='Service contracts';
   company=z;page('firms',false,{view:wasService?'Service contracts':'Company & credit'});
   $('.work45').scrollTop=0;$('.client45').scrollTop=0;return;
 }
 case 'regionview':BranchMap.expand();return BranchMap.fit();
 case 'expandmap':return BranchMap.expand();
 case 'mapclose':return BranchMap.close();
 case 'mapzoom':return BranchMap.zoom(z);
 case 'mapcity':return visitCity(+z);
 case 'mapgroup':case 'mapoffice':case 'mapjob':case 'maprivals':case 'mapbuild':return mapSite(a,z);
 case 'staff':return openStaff(el.dataset.site);
 case 'autostaff':return openAutoStaff(el.dataset.site);
 case 'autoundo':if(!locked&&!g.over)StaffingUI.undoAuto(g,b,plan,change);return;
 case 'mapmanage':{
   const site=el.dataset.site?Works.site(b,el.dataset.site):openHere(district)[+z];
   navigate('projects');
   const field=[...app.querySelectorAll('.officecard select')].find(e=>e.dataset.key==='site.'+site?.id);
   revealMapTarget(field,'center');
   return
 }
 case 'inspect45':{
   inspectMap(z);
   return
 }
 case 'districtreport':{
   BranchMap.close(false);
   page('districts');return revealMapTarget($('.districtGrid45 aside'),'start')
 }
 case 'district':{
   if(!el.classList.contains('pin')){
     district=z;city=D(z).city;page('city');BranchMap.center(z);return
   }
   const overview=el.closest('.mapart').dataset.detail==='overview';
   inspectMap(z);
   if(overview)BranchMap.center(z,true);
   $('.mapcard .pin.active')?.focus({preventScroll:true});
   return
 }
 case 'pitchstreet':return change({pitch:plan.pitch===z?undefined:z});
 case 'pursue':return change({opportunity:plan.opportunity===z?undefined:z});
 case 'focus':return updatePolicy({focus:district});
 case 'centerquote':{
   officePicker(true);
   return
 }
 case 'branch':return officePicker();
 case 'branchok':return enqueue(z);
 case 'upjob':case 'downjob':case 'pausejob':case 'removejob':case 'cancelpaid':{
   const list=jobList(),i=Number(z),j=list[i];if(!j)return;
   if(a==='removejob'&&j.id)return dlg('Cancel funded work?','<p>Completed work and the money already spent will be lost. Pause the project to keep its progress.</p>',btn('dismiss','Keep project')+btn('cancelpaid:'+i,'Cancel project'));
   if(a==='pausejob')j.paused=!j.paused;
   else if(a==='upjob'||a==='downjob'){const to=i+(a==='upjob'?-1:1);list.splice(to,0,...list.splice(i,1))}
   else list.splice(i,1);
   box.close();return updateJobs(list)
 }
 case 'undoqueue':return change({works:undefined});
 case 'pitchfocus':return updatePolicy({focus:z});
 case 'shuffleclimate':s.seed=1+Math.floor(Math.random()*2147483646);return start();
 case 'authority':return assignAuthority(Object.fromEntries(Object.entries(Managers.departments).map(([key,v])=>[key,{mode:z,budget:v[2]}])));
 case 'addgoal':case 'movegoal':case 'dropgoal':{
   const queue=[...(authority().queue||[])];
   if(a==='addgoal'&&queue.length<5){const q=Strategy.progress(b,goalPath);queue.push({path:goalPath,tier:goalTier,model:q.at?q.model:goalModel,route:q.at>=2?q.route:goalRoute})}
   else if(a==='movegoal'&&+z>0)queue.splice(+z-1,0,...queue.splice(+z,1));
   else if(a==='dropgoal')queue.splice(+z,1);
   return assignAuthority({queue});
 }
 case 'edit45':return editOrder(z);
 case 'unreserve46':{
   const order=draftRows().find(x=>x.id==='policy~reserve');
   if(order)change(order.undo());
   return;
 }
 case 'undo43':return undo43(z);
 case 'hold':change({hold:plan.hold?undefined:true});if(box.open)review();return;
 case 'adopt':{const row=Managers.propose(g,b,plan).results.find(o=>o.key===z);if(row&&!row.blocked&&!row.applied)change(row.patch);if(box.open)review();return}
 case 'walk':return toggleBid(C(company),z,{leave:true});
 case 'support43':{
   if(!['shift','cover'].includes(z))return;
   const support=serviceSupport(z);
   return support?change({people:support.people}):toast('Review your current staffing orders first.');
 }
 case 'service':return toggleBid(C(company),z);
 case 'offer':case 'stage':case 'decline':{
 const c=C(company),amount=a==='stage'?Math.min(c.request,policy().limit||Math.ceil(c.request/2)):a==='decline'?0:+$('#amount').value,rate=+$('#rate').value;
 if(a!=='decline'&&(!Number.isInteger(amount)||amount<1||amount>c.request||rate<1||rate>22))return toast('Choose an amount up to the request and a rate from 1% to 22%.');
 toggleBid(c,'loan',{amount,rate,...($('#offerterm')?{term:+$('#offerterm').value}:{})});return toast(amount?'Offer added to your plan.':'Decline queued.')}
 case 'unbid':return toggleBid(C(company),'loan');
 case 'answer':return change({response:z==='clear'?undefined:z});
 case 'action':{
  const foe=$('[data-key="opponent"]')?.value;
  return change({contest:plan.contest?.type===z?undefined:{type:z,target:foe}})
 }
 case 'slow':{
  const price=v=>Math.round((g.baseRate+v)*20)/20;
  change({policy:{...plan.policy,loanRate:price(4.35),depositRate:price(-2.25),growth:20,reserve:10},strategy:{...plan.strategy,mix:75}});
  return toast('Conservative pricing and 75% retention added to your plan.');
 }
 case 'review':return !box.open&&Workspace.previous()?.review?goBack():review();
 case 'submit':return submit();
 case 'confirmclear':return dlg('Clear this month’s plan?', '<p>This clears all draft orders, including pricing, product changes and bids. Your standing policies will stay in place.</p>',btn('dismiss','Cancel')+btn('clear','Clear all orders','primary'));
 case 'undo45':return undoDraft();
 case 'clear':box.close();if(!locked&&!g.over){rememberDraft();for(const key of Object.keys(plan))delete plan[key];saveLocal();render();toast('Draft cleared. Standing policies retained.')}return;
 }
}
function input(e){
 if(sample)return;
 const el=e.target,key=el.dataset.key;
 if(el.dataset.w49&&g?.world&&b){if(!el.checkValidity()){el.reportValidity();return}return WorldUI.act(g,b,plan,change,el.dataset.w49,el.type==='number'?Number(el.value):el.value,render,navigate)}
 if(el.dataset.development)return GrowthUI.update(g,b,plan,city,el.dataset.development,el.value,change);
 if(!key||el.dataset.slider)return;
 const [kind,k]=key.split('.');let v=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;
 if(['bankname','badge','color'].includes(kind)){
   const i=Number(k),row=s.roster[i];
   if(kind==='color'){
     const other=s.roster.find(t=>t.color===+v);
     if(other)other.color=row.color;
     row.color=+v;
   }else if(kind==='badge')row.badge=v;
   else if(i===0)s.name=v;
   else row.name=v;
   return start();
 }
 if(['s','target','goal'].includes(kind)){
  if(kind==='goal'){s.goals=s.goals.filter(id=>id!==k);if(v)s.goals.push(k)}
  else if(kind==='target')s.targets[k]=v;
  else{
    if(k==='cities'){v=+v;s.banks=v===1?3:v*2;s.maxBanks=v===1?5:v*4;s.districtTarget=v*4}
    if(k==='requireAll'||k==='career')v=v==='true';
    if(k==='scenario'&&v==='sandbox'){s.contest='sandbox';s.duration=0;s.goals=[]}
    if(k==='scenario'&&s.scenario==='sandbox'&&v!=='sandbox'){s.contest='custom';s.duration=60;s.goals=['earnings','territory']}
    if(k==='contest'&&v!==s.contest){if(v==='custom')Object.assign(s,{goals:['earnings','territory'],duration:60,rule:'lead',districtTarget:s.cities*4,months:6});else if(v==='classic'||v==='financial')s.duration=120}
    s[k]=v;
  }
  start();return;
 }
 if(['authority','ceiling'].includes(kind)){
   const [,,cap,max]=Managers.departments[k],row=authority()[k]||{mode:'manual',budget:cap};
   return assignAuthority({[k]:{mode:kind==='authority'?v:row.mode,budget:kind==='ceiling'?Math.max(0,Math.min(max,Math.round(v))):row.budget}});
 }
 if(kind==='mandate')return assignAuthority({floor:Math.max(0,Math.min(50000000,Math.round(v)))});
 if(kind==='rank43'){mapRank=v;return render()}
 if(kind==='pref'){setPref(k,v);applyDisplay();if(g)render();return}
 if(kind==='shockRate'){shockRate=+v;return render()}
 if(kind==='shockOut'){shockOut=+v;return render()}
 if(kind==='price')return toggleBid(C(company),k,{price:v});
 if(kind==='o'&&k==='statement'){change({statement:v||undefined});return review()}
 if(kind.startsWith('goal')){
    if(kind==='goalpath'){goalPath=v;goalModel=0;goalRoute=0}
    if(kind==='goaltier')goalTier=+v;
    if(kind==='goalmodel')goalModel=+v;
    if(kind==='goalroute')goalRoute=+v;
    render();return;
 }
 if(kind==='opponent'){rival=v;return plan.contest?change({contest:{...plan.contest,target:v}}):render()}
 if(kind==='span'){historyRange=+v;return render()}
 if(kind==='display'){historyStyle=v;return render()}
 if(kind==='rivalchart'){compareWith=v;return render()}
 if(kind==='trenddistrict'){district=v;city=D(v).city;return render()}
 if(kind==='city'){visitCity(+v);$('.mapcard [data-key="city"]')?.focus({preventScroll:true});return}
 if(kind==='bid')return change({bidding:{...plan.bidding,[k]:v}});
 if(kind==='p')return updatePolicy({[k]:v});
 if(kind==='o'&&k==='invest'&&v==='audit')return change({remedy:undefined,invest:v});
 if(kind==='o')return change({[k]:(k==='hire'?+v:v)||undefined});
 if(kind==='site')return change({refit:v?{district:b.sites[k].district,site:k,action:v}:undefined,branch:undefined,office:undefined});
 if(kind==='build'){district=v;city=D(v).city;render();saveLocal();return}
 if(kind==='work')return change({workout:v?{loan:k,action:v}:undefined});
 if(kind==='chart')chart=v;if(kind==='filter')filter=v;if(kind==='journal')journal=+v;render();
}
// A field committed during pointer down may cause its adjacent button to be rebuilt.
let pressed=null;
document.addEventListener('keydown',event=>{
 if(event.target.id==='finder'&&event.key==='Enter'&&!event.isComposing&&!event.repeat){
   event.preventDefault();$('#found button')?.click();return;
 }
 if(!g||handoff||app.hidden||event.defaultPrevented||event.isComposing||event.repeat||
    event.altKey||event.metaKey||event.ctrlKey||document.querySelector('dialog[open]'))return;
 const editable=event.target.closest('input,textarea,select,[contenteditable=true]');
 if(event.key==='/'&&!editable){
   event.preventDefault();if(tab!=='manage')page('manage');$('#taskSearch').select();
 }else if(event.key==='Escape'&&Workspace.previous()){
   if(editable?.type==='search'&&editable.value)return;
   event.preventDefault();goBack();
 }
});
document.addEventListener('pointerdown',e=>{pressed=e.target.closest('button[data-act]')});
document.addEventListener('pointerup',e=>{const target=pressed;pressed=null;if(!target||target.isConnected||target.disabled)return;
 const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-act]');
 if(hit?.dataset.act===target.dataset.act){e.preventDefault();hit.click()}
});
document.addEventListener('click',e=>{try{act(e)}catch(err){console.error(err);toast(err.message)}});
document.addEventListener('change',e=>{try{input(e)}catch(err){console.error(err);toast(err.message)}});
document.addEventListener('input',e=>{
 if(e.target.id==='finder')return findControls();
 if($('#loanvalue')&&['amount','rate'].includes(e.target.id))$('#loanvalue').innerHTML=StreetUI.lending(b,plan,+$('#amount').value,+$('#rate').value,C(company).risk);
 if($('#installment')&&['offerterm','amount','rate'].includes(e.target.id)){
   const amount=+$('#amount').value;
   $('#installment').textContent='Estimated first payment '+money(Math.ceil(amount/Number($('#offerterm').value))+Math.round(amount*Number($('#rate').value)/1200))+'.';
 }
 if(e.target.id==='amount'){
   $('#bidimpact').innerHTML=bidImpact(C(company),Number(e.target.value));
}});
$('#load').onchange=async e=>{try{const file=e.target.files[0];if(file)confirmImport(JSON.parse(await file.text()))}catch(err){toast('Save could not open. '+err.message)}finally{e.target.value=''}};
function applyDisplay(){for(const pref of ['compact','still'])document.documentElement.classList.toggle(pref,getPref(pref))}
if(sample)installPreview();
else {applyDisplay();start()}
})();
