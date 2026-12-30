/* Expansion views are projections of the player's visible game and draft.
   The only state written by these controls is a standing instruction. */
(function(root){
'use strict';
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const {min,max,round}=Math;
const {policy,programs,roles,exposure}=Development;
const place=(g,id)=>g.districts.find(d=>d.id===id);
const firm=(g,id)=>g.companies.find(c=>c.id===id);
const active=(g,id)=>g.development.projects.find(p=>p.district===id&&p.status==='building');
const bankName=(g,id)=>UI.esc(g.banks.find(b=>b.id===id)?.name||'Open');
const button=(key,text,cls='')=>'<button data-act="'+key+'" class="'+cls+'">'+text+'</button>';
const money=n=>UI.money(n);
const meter=(used,cap)=>'<div class="bar"><i style="width:'+(cap?min(100,used*100/cap):used?100:0)+'%;background:'+(used>cap?'var(--red)':'var(--green)')+'"></i></div>';
const caption=text=>'<span class="upper">'+text+'</span>';
const field=(title,key,values,v,disabled)=>'<label>'+title+'<select data-development="'+key+'" '+disabled+'>'+
 Object.entries(values).map(([id,name])=>'<option value="'+id+'" '+(v===id?'selected':'')+'>'+name+'</option>').join('')+'</select></label>';
// Isometric tiles replace the centre building of the cached city landscape.
// Variations are deterministic and never draw from the economy's random stream.
function landmark(kind,level,building=false){
  const [light,shade,roof,accent]={
    commercial:['#ffcc83','#c48951','#fff6dc','#bd493e'],
    residential:['#fff1ce','#d7a473','#f0ab67','#ac5040'],
    community:['#e8f1ee','#80b3be','#ffffff','#256477'],
    industrial:['#e2ae8a','#aa705c','#ede9d9','#376576']
  }[kind];
  const blocks=(x,y,levels,size)=>{
    const h=levels*10+10;
    const windows=list(levels,j=>list(4,i=>{
      const v=-h+5+j*10-i*4;
      return '<path fill="'+((i+j)%4===1?'#ffedbe':'#28576b')+'" d="M'+(3+i*8)+' '+v+'v5l5-2.5v-5zM'+(-3-i*8)+' '+v+'v5l-5-2.5v-5z"/>';
    }));
    const awning=kind==='commercial'?list(8,i=>'<path fill="'+(i%2?'#fff9ea':accent)+'" d="M'+(-32+4*i)+' '+(-27+i*2)+'l4 2-6 4-4-2z"/>'):'';
    const details=kind==='residential'?
      '<path d="M-32 -16L-3 -41 30 -25 34 -15 0 0Z" fill="'+accent+'"/><path d="M-34 -15L-3 -41 30 -25 0 1Z" fill="'+roof+'"/>':
      '<path d="M-33 -16L0 -33 33 -16 0 1Z" fill="'+roof+'"/><path d="M-25 -16L0 -29 25 -16 0 -4Z" fill="'+light+'"/>'+
      (kind==='community'?'<path fill="#c43b44" d="M-16 -19h12v-6h8v6h12v5H4v6h-8v-6h-12z"/>':
       '<path fill="'+shade+'" d="M-10 -16v-6l10-5 10 5v6l-10 5z"/><path fill="#fff" d="M-10 -22l10-5 10 5-10 5z"/>');
    return '<g transform="translate('+x+' '+y+') scale('+size+')">'+
      '<path fill="'+light+'" d="M0 0l-32-16v-'+h+'l32 16z"/><path fill="'+shade+'" d="M0 0l32-16v-'+h+'l-32 16z"/>'+
      '<g transform="translate(0 -'+h+')">'+details+'</g>'+windows+
      '<path d="M-23-12v-10l17 8v11zM10-5v-9l13-7v10z" fill="#315665"/>'+awning+'</g>';
  };
  const crane='<g stroke="#936533" stroke-width="1.5" stroke-linejoin="round" fill="none">'+
    '<path fill="#ffc255" d="M42 74V22h8v52ZM13 22H118L99 15H13Z"/>'+
    '<path d="M42 23l8 10-8 11 8 10-8 11M21 16 46 4l32 11M97 22v23"/>'+
    '<path d="M87 45h20v9H87zM12 15h16v13H12z" fill="#eaa032"/></g>'+
    '<path d="M41 64L72 49 102 64 71 79Z" fill="#e9cfb5"/><path d="M41 64l30 15 31-15v11L71 90 41 75z" fill="#a27858"/>'+
    '<path d="M41 68V46L71 61v23M71 61l31-15v23M56 75V53M86 74V54" stroke="#496575" stroke-width="3" fill="none"/>';
  const side=level>=2?blocks(36,77,2,.72):'';
  const other=level>=3?blocks(103,76,3,.72):'';
  const towers=kind==='industrial'?'<path d="M48 72V23m15 39V14" stroke="#963e39" stroke-width="9"/><path d="M48 72V23m15 39V14" stroke="#f4e5ce" stroke-width="9" stroke-dasharray="8"/>':'';
  const tree=(x,y)=>'<g transform="translate('+x+' '+y+')"><path d="M0 0v-13" stroke="#835b35" stroke-width="2"/><ellipse cy="-17" rx="8" ry="12" fill="#318063"/><ellipse cx="-2" cy="-21" rx="6" ry="8" fill="#87b95b"/></g>';
  return '<svg viewBox="0 0 140 104" aria-hidden="true" class="district-art">'+
    '<path fill="#31554c" opacity=".2" d="M6 73l65-30 64 31v5l-65 25z"/><path d="M6 72l64-32 65 32-65 31z" fill="#fff3c9"/><path d="M12 72l58-29 58 29-58 28z" fill="#bbd6a0"/>'+
    (building?crane:side+other+towers+blocks(70,93,level===1?2:level===2?4:6,level===1?1.1:.91))+
    tree(26,80)+tree(114,81)+'</svg>';
}
function marker(g,d){
  const project=active(g,d.id),q=project||d.landmark;
  if(!q)return '';
  const label=UI.esc(q.name+(project?' · Under construction':' · Level '+q.tier));
  return '<button class="landmark44" data-act="cityplan:'+d.city+'" aria-label="'+label+' · View development" title="'+label+'">'+landmark(q.kind,q.tier,!!project)+'</button>';
}
function district(g,d){
  const q=active(g,d.id),l=d.landmark,info=q||l;
  return '<div class="district44">'+(info?landmark(info.kind,info.tier,!!q):'')+'<div>'+
    caption(q?'Under construction':l?'Landmark · Level '+l.tier:'City development')+
    (info?'<h3>'+UI.esc(info.name)+'</h3><small>'+bankName(g,info.financier)+' · '+
      (q?q.left+' mo left':l.jobs+' jobs created')+'</small>':'')+
    button('cityplan:'+d.city,'View '+Nation.towns(g)[d.city]+' projects','flat')+'</div></div>';
}
function proposals(g,b,p,i,disabled){
  const v=policy(b,p,i),used=exposure(g,b,i),left=max(0,v.cap-used),r=g.development.rounds[i];
  const last=b.private.cityReport[i],f=Outlook.commitment(g,b,p),pol=Econ.control(b,p);
  const slots=Econ.loanSlots(b,p)-(p.bids||[]).filter(o=>o.service==='loan'&&o.amount).length;
  const bids=r.offers.map(q=>{
    const d=place(g,q.district),anchor=firm(g,q.company);
    const why=p.hold?'Managers paused':Development.reason(g,{...b,policy:pol},v,q,min(f.lending.cash,f.lending.capital),slots,pol.commercialBudget??5000000,p);
    return '<article class="project44"><div class="project-art">'+landmark(q.kind,q.tier)+'</div><div class="stack">'+
      '<div>'+caption(UI.esc(d.name)+' · '+programs[q.kind][0])+'<h3>'+UI.esc(q.name)+'</h3></div>'+
      '<div><b>'+money(q.amount)+'</b> · '+q.months+' mo build · +'+q.jobs+(q.renew?' temporary':'')+' jobs</div>'+
      '<small>'+UI.esc(anchor?.name||'Seeking a sponsor')+' · '+(q.launch?'New employer':q.renew?'Renewal':'Expansion')+' · Risk '+(anchor?.risk??'—')+'/100</small>'+
      '<div class="between"><b class="small">'+(why||'Eligible at '+UI.pct(pol.loanRate))+'</b>'+button('district:'+d.id,'Map','flat')+'</div></div></article>';
  }).join('');
  const activity=g.development.projects.filter(o=>o.city===i).slice(-6).reverse().map(q=>{
    const c=firm(g,q.operator||q.company),open=q.status==='open';
    return '<div class="project-line44">'+landmark(q.kind,q.tier,q.status==='building')+'<div><b>'+UI.esc(q.name)+'</b> · '+bankName(g,q.financier)+
      '<br><small>'+(open?'Opened M'+q.completion+' · '+q.jobs+' jobs · Payroll '+bankName(g,c.payroll)+' · Checkout '+bankName(g,c.merchant):
       q.status==='failed'?'Cancelled M'+q.failed:(q.delayed===g.month-1?'Delayed · ':'')+q.left+' mo left · '+money(q.amount))+'</small></div>'+button('company:'+c.id,UI.esc(c.name),'flat')+'</div>';
  }).join('');
  return '<div class="growth44">'+(g.opts.cities>1?'<div class="chiprow">'+g.development.rounds.map(r=>button('cityplan:'+r.city,Nation.towns(g)[r.city],i===r.city?'primary':'')).join('')+'</div>':'')+
    '<section class="panel stack"><div class="between"><h2>'+Nation.towns(g)[i]+'</h2>'+caption(p.development?.[i]?'Planned · M'+g.month:'Standing policy')+'</div>'+
    '<div class="policy44">'+field('Participation','role',roles,v.role,disabled)+field('Investment priority','focus',Object.fromEntries(Object.entries(programs).map(([k,a])=>[k,a[0]])),v.focus,disabled)+
    '<label>Maximum project loans ($)<input data-development="cap" type="number" min="0" max="50000000" step="10000" value="'+v.cap+'" '+disabled+'></label></div>'+
    '<small>'+programs[v.focus][1]+' '+(v.role==='service'?'Compete for services without lending. Your priority strengthens matching bids.':v.role==='observe'?'Skip automatic bids for projects and their new service contracts.':'The best eligible proposal receives your bid. Existing lending limits still apply.')+'</small>'+
    (v.role!=='observe'&&!pol.autoService?'<div class="hint alert small">Automatic service bids are off. Enable them in All tasks → Limits &amp; budgets to compete for new contracts.</div>':'')+
    '<div class="between"><b>'+money(used)+' outstanding</b><span>'+money(left)+' available</span></div>'+meter(used,v.cap)+
    '<div class="between"><small>'+(used>v.cap?'New loans paused until the balance falls below your cap.':'Principal repayments free up space. The cap never sets cash aside.')+'</small>'+
    '<div class="row">'+(g.opts.cities>1?button('copycity','Apply to all cities','flat'):'')+(p.development?.[i]?button('undocity','Undo','flat'):'')+'</div></div></section>'+
    '<section class="panel stack"><div class="between"><h3>Next proposals</h3>'+caption('Funding round · M'+r.due)+'</div>'+
    '<small>One project can win every six months. A 36-month loan uses one credit slot. Lower rates, local relationships and your city priority help you win.</small>'+
    '<div class="g2">'+bids+'</div>'+(last?'<div class="hint small">Last decision · M'+last.month+' · '+UI.esc(last.text)+'</div>':'')+'</section>'+
    (activity?'<section class="panel"><h3>City projects</h3>'+activity+'</section>':'')+'</div>';
}
function render(g,b,p,pane,city,readonly){
  return pane==='development'?proposals(g,b,p,city,readonly?'disabled':''):pane==='payments'?Payments44.render(g,b,p,city,readonly):DivisionsUI.overview(g,b,p);
}
function update(g,b,p,i,key,value,change){
  const map={...p.development},v={...policy(b,p,i)};
  if(key==='copy')for(const r of g.development.rounds)map[r.city]={...v};
  else if(key==='undo')delete map[i];
  else {
    if(key==='cap')value=min(50000000,max(0,round(Number(value)||0)));
    if(key==='role'&&value==='finance'&&!v.cap)v.cap=500000;
    v[key]=value;map[i]=v;
  }
  change({development:Object.keys(map).length?map:undefined});
}
function review(g,b,p,f){
  const round=g.development.rounds.find(r=>r.due===g.month);
  if(!round||p.hold)return '';
  const v=policy(b,p,round.city);
  if(v.role!=='finance')return '';
  const pol=Econ.control(b,p),slots=Econ.loanSlots(b,p)-(p.bids||[]).filter(o=>o.service==='loan'&&o.amount).length;
  const reasons=round.offers.map(q=>Development.reason(g,{...b,policy:pol},v,q,min(f.lending.cash,f.lending.capital),slots,pol.commercialBudget??5000000,p));
  const draw=max(0,...round.offers.map((q,i)=>reasons[i]?0:q.amount));
  return '<div class="hint small"><b>'+Nation.towns(g)[round.city]+' funding round</b><p>'+
    (draw?'Winning can put up to '+money(draw)+' of cash into a 36-month project loan and use one processing slot. The outlook weights eligible bids by the chance of winning. Allow room for the full draw.':
     'Your bank will skip this round. '+UI.esc(reasons[0])+'.')+'</p>'+button('cityplan:'+round.city,'Review city policy','flat')+'</div>';
}
root.GrowthUI={marker,district,render,update,review};
})(globalThis);
