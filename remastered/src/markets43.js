/* Local advertising, sponsorship and migration. Marketing changes appeal,
   never mints accounts or funds. Reserve and cost checks use opening cash. */
(function(root){
'use strict';
const {min,max,round,floor}=Math;
const money=n=>'$'+Math.abs(round(n)).toLocaleString('en-US');
const campaigns={ad:'Targeted advertising',fair:'Community sponsorship',club:'Team sponsorship'};
const price={fair:6000,club:9000},duration={fair:2,club:6};
const active=b=>b.private?.outreach?.active;
const sponsor=q=>q?.kind==='club'||q?.kind==='fair';
const rate=q=>sponsor(q)?price[q.kind]:q?.budget||0;
const months=q=>sponsor(q)?duration[q.kind]:q.months;
const fee=q=>sponsor(q)?min(rate(q),round(rate(q)*q.left/4)):0;
const quote=(b,p)=>p.marketing||active(b);
const district=(g,id)=>g.districts.find(d=>d.id===id);
const place=(g,id)=>{
  const d=district(g,id);
  return !d?'All markets':(g.opts.cities>1?Nation.towns(g)[d.city]+' · ':'')+d.name;
};
function validate(g,b,p={}){
 const q=p.marketing;
 if(q===undefined)return '';
 if(!q||Array.isArray(q)||typeof q!=='object'||typeof q.kind!=='string')return 'Check your marketing order.';
 if(q.kind==='stop')return active(b)&&Object.keys(q).length===1?'':'There is no active campaign to stop.';
 if(!Object.hasOwn(campaigns,q.kind))return 'Select an advertising or sponsorship option.';
 if(sponsor(active(b)))return 'End your current sponsorship before starting a replacement.';
 if(!district(g,q.district)&&!(q.district==='all'&&q.kind==='ad'))return 'Choose one district for a local sponsorship.';
 if(sponsor(q))return Object.keys(q).length===2?'':'Use the quoted sponsorship terms.';
 if(Object.keys(q).length!==6||!Number.isSafeInteger(q.budget)||q.budget<1000||q.budget>60000||![0,1,3].includes(q.months))
   return 'Choose $1,000 to $60,000 per month for one month, three months or until stopped.';
 if(!['any',...Products.segments].includes(q.audience))return 'Select a customer audience.';
 if(q.offer!=='brand'&&(typeof q.offer!=='string'||!Object.hasOwn(Products.offers,q.offer)||!Object.hasOwn(b.products.owned,q.offer)))
   return 'Choose a deposit product you already offer.';
 return '';
}
function cost(b,p={}){
 const q=quote(b,p);if(!q)return 0;
 const due=q.kind==='stop'?fee(active(b)):rate(q);
 // An existing contract cannot lock an insolvent bank out of a turn.
 // Unpaid sponsorships end when due. Ads pause without advancing their term.
 const free=b.cash-Math.ceil(b.deposits*(p.policy?.reserve??b.policy.reserve)/100);
 if(!p.marketing&&free<due)return 0;
 return due;
}
function describe(g,q){
 const target=q.offer==='brand'?'Bank brand':Products.offers[q.offer]?.[0];
 return campaigns[q.kind]+' · '+place(g,q.district)+(q.kind==='ad'?' · '+target+' · '+(q.audience==='any'?'All customers':q.audience):'');
}
function summary(g,b,p={}){
 const q=quote(b,p);
 if(!q)return [];
 if(q.kind==='stop')return ['End campaign · '+money(cost(b,p))+' exit cost'];
 const left=p.marketing?months(q):q.left;
 const charge=cost(b,p);
 return [describe(g,q)+' · '+(!charge?(sponsor(q)?'ends for lack of cash':'paused for cash reserves'):money(charge)+(left?' this month · '+left+' payment'+(left===1?'':'s')+' left including this one':' monthly until stopped'))];
}
function prepare(g,b,p={},ctx){
 const q=p.marketing,old=b.private.outreach;
 if(!q&&!old)return;
 const charge=cost(b,p),s=b.private.outreach??={awareness:{},history:[]};
 if(q){
   for(const line of summary(g,b,p))ctx.log(line,b.id,'strategy');
   s.active=q.kind==='stop'?null:{...q,left:months(q)};
 }
 const running=s.active;
 s.month={month:g.month,spent:charge,applications:0,openings:0,balances:0,
   label:q?.kind==='stop'?'Cancellation':running?describe(g,running):'Residual awareness',markets:[]};
 // Each source of awareness retains its audience and offer. Near-zero entries
 // expire, so a long game does not accumulate one entry per campaign month.
 for(const [k,rows] of Object.entries(s.awareness)){
   s.awareness[k]=rows.map(x=>({...x,power:x.power*.62})).filter(x=>x.power>=.005);
   if(!s.awareness[k].length)delete s.awareness[k];
 }
 if(!running)return;
 if(!charge){
   const cancelled=sponsor(running);
   if(cancelled)s.active=null;
   ctx.log(cancelled?'The sponsorship ended because cash was tight.':'Ads paused to preserve cash. The term will resume automatically.',b.id,'risk');return;
 }
 const targets=g.districts.filter(d=>running.district==='all'||d.id===running.district);
 let unallocated=charge;
 for(const [i,d] of targets.entries()){
    const allocation=floor(unallocated/(targets.length-i));unallocated-=allocation;
    const power=Math.log1p(allocation/3600)*.17*(sponsor(running)?1.25:1);
    const rows=s.awareness[d.id]??=[];
    const audience=running.audience||'any',offer=running.offer||'brand';
    const existing=rows.find(x=>x.offer===offer&&x.audience===audience);
    if(existing)existing.power=min(.8,existing.power+power);
    else rows.push({audience,offer,power});
 }
 if(running.left>0&&!--running.left)s.active=null;
}
function bonus(g,d,b){
 const awareness=b.private?.outreach?.awareness?.[d.id]||[];
 let score=0;
 for(const x of awareness){
   const item=Products.offers[x.offer],owned=b.products.owned;
   if(x.offer!=='brand'&&!Object.hasOwn(owned,x.offer))continue;
   const target=x.audience==='any'?item?.[1]:Products.segments.indexOf(x.audience);
   const fit=target===undefined?1:min(1.5,.52+Products.profile(d)[target]/50);
   const match=item?(item[1]===target?1.23:.66):1;
   score+=x.power*fit*match;
 }
 return min(.6,score);
}
function track(g,d,b,intake,balances){
 const s=b.private.outreach?.month,power=bonus(g,d,b);
 if(!s||!power)return;
 const share=power/(1+power);
 const pending=(b.products.applications||[]).reduce((n,x)=>n+(x.district===d.id&&x.month===g.month?x.count:0),0);
 const row={id:d.id,applications:round((intake+pending)*share),openings:round(intake*share),balances:round(balances*share)};
 for(const k of ['applications','openings','balances'])s[k]+=row[k];
 s.markets.push(row);
}
function finish(g,b,ctx){
 const state=b.private?.outreach;if(!state?.month)return;
 const s=state.month;
 if(s.spent||s.markets.length||s.label!=='Residual awareness'){
   state.history=[s,...state.history].slice(0,12);
   if(s.spent||s.openings)ctx.log('Estimated marketing impact · '+s.openings+' funded openings and '+money(s.balances)+' in deposits. Cost '+money(s.spent)+'.',b.id,'strategy');
 }
 delete state.month;
}
function ai(g,b,plan={},limit=12000){
 if(plan.marketing||active(b)||plan.invest==='marketing'||b.controls?.ads||b.controls?.campaign||b.distress||b.compliance>=65||b.products.onboarding==='hold')return;
 const budget=min(12000,floor(limit),max(0,floor((b.cash-b.deposits*.1)*.02)));
 if(budget<1000||!b.staff)return;
 const target=plan.policy?.focus||b.policy.focus;
 const audience=({Digital:'Connected',Premium:'Affluent',Commercial:'Small firms',Community:'Everyday'})[b.style]||'any';
 const offer=Object.keys(b.products.owned).find(k=>Products.offers[k][1]===Products.segments.indexOf(audience))||'brand';
 return {kind:'ad',district:target,budget,audience,offer,months:1};
}
function grow(g,ctx){
 if(!g.opts.migration)return;
 const changes=[];
 for(const d of g.districts){
   const m=d.migration??={base:d.population,jobs:max(1,g.companies.filter(c=>c.district===d.id).reduce((n,c)=>n+c.baseJobs,0)),trend:0,last:0};
   const shift=max(-1,min(1,(d.jobs-m.jobs)/m.jobs));
   m.trend=(m.trend*2+shift)/3;
   // Families move toward sustained employment, with a gradual correction
   // toward historical capacity. Preserve every existing account and CD.
   const target=round(m.base*(1+max(-.22,min(.3,m.trend*.55))));
   const occupied=Object.values(d.households).reduce((n,x)=>n+x,0);
   const capacity=max(1,round(m.base*.008));
   const change=max(-capacity,min(capacity,round((target-d.population)*.12)));
   m.last=max(occupied-d.population,change);d.population+=m.last;
   if(m.last)changes.push({d,n:m.last});
 }
 changes.sort((a,z)=>Math.abs(z.n)-Math.abs(a.n));
 if(changes.length&&Math.abs(changes[0].n)>=3){
   const {d,n}=changes[0];
   ctx.log(place(g,d.id)+' · '+Math.abs(n)+' households '+(n>0?'moved in as jobs grew.':'left as jobs weakened.')+' Population '+d.population.toLocaleString('en-US')+'.',null,'market');
 }
}
function render(g,b,plan={}){
 const s=b.private.outreach,current=active(b),chosen=plan.marketing;
 const q=chosen?.kind==='stop'?current:chosen||current||{};
 const esc=root.UI.esc;
 const options=(object,v)=>Object.entries(object).map(([k,label])=>'<option value="'+esc(k)+'" '+(k===String(v)?'selected':'')+'>'+esc(label)+'</option>').join('');
 const select=(label,id,object,v)=>'<label>'+label+'<select id="m43'+id+'">'+options(object,v)+'</select></label>';
 const kv=(text,v)=>'<div class="kv"><span>'+text+'</span><b>'+v+'</b></div>';
 const regions=Object.fromEntries(g.districts.map(d=>[d.id,place(g,d.id)]));
 const products=Object.fromEntries(Object.keys(b.products.owned).filter(k=>Products.offers[k]).map(k=>[k,Products.offers[k][0]]));
 const customers=Object.fromEntries(Products.segments.map(k=>[k,k]));
 const running=current?'<div class="hint"><b>'+esc(describe(g,current))+'</b><p>'+money(rate(current))+' monthly · '+(current.left?current.left+' payments left':'until stopped')+'</p>'+
    '<button id="m43stop">End campaign'+(fee(current)?' · '+money(fee(current)):'')+'</button></div>':'';
 const history=s?.history||[],last=history[0];
 const measured=root.Studies?.complete?.(b,'attribution');
 const impact=last?'<h3>Estimated results · M'+last.month+'</h3><small>'+esc(last.label)+'</small>'+
   kv('Spend',money(last.spent))+kv('Assisted openings',last.openings)+kv('New deposits assisted',money(last.balances))+
   (measured?kv('Assisted applications',last.applications)+'<section class="art45"><h4>Impact by market</h4>'+
     last.markets.map(x=>kv(esc(place(g,x.id)),x.openings+' opened · '+money(x.balances))).join('')+'</section>':
      '<small>Research Campaign Attribution for applications and the district breakdown.</small>')+
   '<p>Marketing shares credit with rates, staffing and service. Estimates use the advertising share of base appeal. Deposits belong to customers. Check earnings separately.</p>'+
   '<section class="art45"><h4>Recent activity</h4>'+history.map(x=>kv('M'+x.month+' · '+money(x.spent),x.openings+' opened · '+money(x.balances))).join('')+'</section>':
   '<h3>Measure a campaign</h3><p>After settlement, compare the cost with estimated funded openings and deposits. Awareness fades each month after spending stops.</p>';
 const staged=chosen?'<div class="hint">'+esc(summary(g,b,plan)[0])+' <button id="m43undo" class="flat">Undo</button></div>':'';
 const migration=g.opts.migration?'<section class="art45 panel"><h4>Local population changes</h4>'+
   '<p>Persistent shifts in local jobs influence the number of households looking for an account. These changes leave existing contracts and deposits intact.</p>'+
   g.districts.map(d=>kv(esc(place(g,d.id)),d.population.toLocaleString('en-US')+' households · '+((d.migration?.last||0)>0?'+':'')+(d.migration?.last||0))).join('')+'</section>':'';
 return '<div class="stack" id="m43"><div class="g2"><section class="panel stack"><h3>Advertising and sponsorship</h3>'+running+staged+
   (sponsor(current)?'<p>The exit fee is one quarter of unpaid sponsorship costs, capped at one monthly payment. A new campaign can begin after this one ends.</p>':
   select('Campaign','kind',campaigns,q.kind||'ad')+
   select('Market','district',{all:'All markets · split the budget',...regions},q.district||plan.policy?.focus||b.policy.focus)+
   '<div id="m43options"><div class="stack">'+select('Advertise','offer',{brand:'Bank brand',...products},q.offer||'brand')+
   select('Audience','audience',{any:'All customers',...customers},q.audience||'any')+
   '<label>Monthly spending ($)<input type="number" min="1000" max="60000" step="1" value="'+(q.budget||12000)+'" id="m43budget"></label>'+
   select('Duration','months',{1:'One month',3:'Three months',0:'Until stopped'},q.months??1)+'</div></div>'+
   '<div class="hint" id="m43estimate"></div><button class="primary" id="m43stage">'+(current?'Replace advertising':'Add to plan')+'</button>')+
   '</section><section class="panel stack">'+impact+'</section></div>'+migration+'</div>';
}
function bind(g,b,plan,change){
 const $=k=>document.getElementById('m43'+k);
 if(!$(''))return;
 if($('stop'))$('stop').onclick=()=>change({marketing:{kind:'stop'}});
 if($('undo'))$('undo').onclick=()=>change({marketing:undefined});
 if(!$('stage'))return;
 function read(){
   const kind=$('kind').value;
   return {kind,district:$('district').value,...(kind==='ad'?{offer:$('offer').value,audience:$('audience').value,budget:+$('budget').value,months:+$('months').value}:{})};
 }
 function refresh(){
   const funded=$('kind').value!=='ad';
   $('options').hidden=funded;
   $('district').options[0].disabled=funded;
   if(funded&&$('district').value==='all')$('district').value=b.policy.focus;
   const marketing=read(),problem=validate(g,b,{marketing}),bill=rate(marketing),term=months(marketing);
   $('stage').disabled=!!problem;
   $('estimate').textContent=problem||money(bill)+' monthly'+(term?' · '+money(term*bill)+' total over '+term+' month'+(term>1?'s':'')+'.':' until stopped.')+
     (funded?' Cancelling early costs 25% of unpaid fees, capped at one month.':
      marketing.district==='all'?' Split once across '+g.districts.length+' markets.':' Match the product and audience to increase appeal.');
 }
 for(const input of $('').querySelectorAll('select,input'))input.oninput=refresh;
 $('stage').onclick=()=>{const marketing=read(),issue=validate(g,b,{marketing});if(issue)root.UI.toast(issue);else change({marketing})};
 refresh();
}
root.Markets43={validate,cost,prepare,bonus,track,finish,grow,render,bind,summary,ai};
})(globalThis);

