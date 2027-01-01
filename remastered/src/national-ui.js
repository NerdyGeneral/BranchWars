/* Country and home market selection share one atlas. The view owns the camera
   and selection, while every financial action belongs to the monthly draft. */
globalThis.createNationalUI=function(tools){
'use strict';
const {esc,btn,icon,kv,money,short,toast}=tools;
const N=Nation,{states,cities,regions}=N,{max,min,round}=Math;
const fmt=n=>round(n).toLocaleString('en-US'),signed=n=>(n>0?'+':'')+money(n);
const units=(n,label,many=label+'s')=>fmt(n)+' '+(n===1?label:many);
const branches=n=>units(n,'branch','branches');
const clamp=(x,a,b)=>max(a,min(b,x));
const sum=(xs,f=x=>x)=>xs.reduce((n,v)=>n+f(v),0);
const valid=v=>Object.keys(v).length?v:undefined;
const tones=['#acd5ae','#c7dcb7','#a5d1c8','#b4d2e6','#e6dcac','#e6bfa3','#b9ce92','#e6d29b'];
const text=(x,y,label,cls='')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="middle">${esc(label)}</text>`;
const scale=['#e1e9d5','#b4dfc2','#66c4a9','#15796a','#084943'];
// Breaks use active markets only, so a large home book cannot wash out
// differences between new territories. Equal counts share a color.
function cardBands(figs){
 const values=figs.map(x=>x.holders).filter(x=>x>0).sort((a,b)=>a-b);
 const limits=[.25,.5,.75].map(q=>values[Math.floor(values.length*q)]);
 for(const t of figs)t.band=t.holders?1+limits.filter(v=>t.holders>=v).length:0;
}
const layers={network:'Branches',cards:'Cards',demand:'Economy',rivals:'Rivals',rules:'Rules'};
const ruleColors=['#dcebd6','#a4d5be','#ecc68b','#b45536'];
const lawColor=(g,s)=>ruleColors[Government47.values.supervision.indexOf(Government47.oversight(g,s.id))];
const world=(s)=>({opts:s,seed:s.seed,month:1,phase:'Expansion',banks:[]});
const step=(id,name,cls='',disabled=false)=>`<button type="button" data-atlas="${id}" class="${cls}" ${disabled?'disabled':''}>${name}</button>`;
const pick=(name,items,value)=>`<div class="pick46" role="group" aria-label="${name}"><span>${name}</span><div>${Object.entries(items).map(([k,v])=>`<button type="button" data-nation="${name}" data-value="${k}" aria-pressed="${String(value)===k}">${v}</button>`).join('')}</div></div>`;
const note=(t,warn=false)=>`<p class="dNote46${warn?' caution46':''}">${t}</p>`;
const h=(label,v)=>`<span><small>${label}</small><b>${v}</b></span>`;
const grid=(...items)=>'<div class="pairs47">'+items.join('')+'</div>';
const option=(k,label,v)=>`<option value="${k}" ${+k===v?'selected':''}>${esc(label)}</option>`;
const chooseRegion=(q)=>`<label>Target region<select data-region47="target">${regions.map(r=>option(r.id,r.name,q.region)).join('')}</select></label>`;
const resetCamera=()=>({zoom:1,x:0,y:0});
let owner='',ui,setupView;
function initial(s){
 const city=N.hometown(s);
 return {level:'country',state:city.state,town:city.id,part:0,layer:'network',side:'market',camera:resetCamera()};
}
function current(g,b){
 const key=[g.id,g.privateSeat,b.id].join('/');
 if(owner!==key){owner=key;ui=initial(g.opts)}
 return ui;
}
// Keep the camera live while the player pans. Jump takes a fresh copy
// before a detour, so Back returns to the coordinates they left.
function snapshot(){return ui||null}
function restore(v){if(v)ui=BW.clone(v)}
function reset(){owner='';ui=setupView=null}
function goto(v,level,id){
 v.level=level;v.side='market';v.camera=resetCamera();
 if(level==='state'){
   v.state=id;v.opsRegion=states[id].region;
   if(cities[v.town].state!==id)v.town=states[id].cities[0].id;
 }else if(level==='city'){
   v.town=id;v.state=cities[id].state;v.opsRegion=states[v.state].region;v.part=0;
 }
}
function jump(g,b,tag,extra){
 const v=ui=BW.clone(current(g,b));
 if(extra?.law!=null){
   goto(v,'state',extra.law);
 }else if(extra?.ops!=null){
   v.opsRegion=extra.ops;
 }else if(extra?.site!=null){
   const c=N.cityFor(extra.site);
   goto(v,'city',c.id);v.part=extra.site%6;
 }else if(extra?.region!=null){
   goto(v,'state',regions[extra.region].states[0].id);
   v.side=extra.side||'manager';
 }else if(tag==='home'){
   goto(v,'state',N.hometown(g.opts).state);v.town=N.hometown(g.opts).id;
 }else if(tag==='cards'||tag==='rules'){
   goto(v,'country');v.layer=tag;
 }else if(tag==='country'){
   goto(v,'country');
 }else if(tag)v.side=tag;
}
const holders48=(g,b)=>g.opts.scale?Scale48.book(b).cards.accounts:b.products.accounts;
function totals(g,b,p={}){
 const home=N.hometown(g.opts).state,q=b?N.schedule(g,b,p):null;
 const cards48=b&&g.opts.scale?Scale48.cardholders(g,b):null;
 const list=states.map(s=>({sites:0,managed:0,towns:{},banks:new Set(),rivals:0,net:0,accounts:0,balances:0,
   holders:cards48?cards48[s.id]:b?.products?.away?.[s.id]||0,conditions:N.economy(g,s.id),activity:0}));
 if(!b)return list;
 // A back office has no walk-in business. Two storefronts in the same
 // district count twice, both for your bank and for your competitors.
 const homes=N.local(g.opts);
 for(const site of Works.sites(b,p))if(Works.customerFacing(site)){
   const c=homes[floorIndex(site.district)],state=list[home];
   state.sites++;state.towns[c.id]=(state.towns[c.id]||0)+1;
 }
 if(!cards48)list[home].holders+=b.products.accounts-N.away(b.products);
 cardBands(list);
 list[home].balances=b.deposits-N.balance(b);
 list[home].accounts=sum(g.districts,d=>d.households[b.id]||0);
 for(const [d,o] of Object.entries(q.offices)){
   const t=list[N.stateFor(+d).id];
   const town=N.cityFor(+d).id;
   t.towns[town]=(t.towns[town]||0)+1;
   t.managed++;t.sites++;t.net+=o.net;t.accounts+=o.accounts;t.balances+=o.deposits;
 }
 for(const bank of g.banks)if(bank.active&&bank.id!==b.id){
   const offices=Works.sites(bank).filter(Works.customerFacing).length;
   if(offices){list[home].rivals+=offices;list[home].banks.add(bank.id)}
   for(const d of bank.footprint||[]){const t=list[N.stateFor(d).id];t.rivals++;t.banks.add(bank.id)}
 }
 for(const n of list)n.activity=n.conditions.demand;
 return list;
}
const mapDefinitions=`<defs>
 <pattern id="graticule47" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0V44" stroke="#83b9c1" fill="none" opacity=".32" stroke-width="1"/></pattern>
 <linearGradient id="sea47" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d9ecee"/><stop offset="1" stop-color="#aed3dc"/></linearGradient></defs>`;
const insets=`<g stroke="#598b97" stroke-width="1.4" stroke-dasharray="6 5" fill="none" pointer-events="none">
 <path d="M5 421 H148 L208 492 V575M208 480 H325 L368 576"/></g>`;
const compass=`<g transform="translate(927 503)" class="compass47" pointer-events="none">
 <circle r="31" fill="none" stroke="#366674"/><circle r="25" fill="none" stroke="#497882" stroke-dasharray="1 3"/>
 <path fill="#f4fcf7" stroke="#366674" d="M0-38 7-7 31 0 7 7 0 36-7 7-31 0-7-7Z"/>
 <path fill="#245663" d="M0 0V-38L-7-7ZM0 0H31L7-7ZM0 0V36L7 7ZM0 0H-31L-7 7Z"/>
 <circle r="4" fill="#f2b650" stroke="#325663"/>${text(0,-45,'N')}</g>`;
const ocean=`<path d="M-1100-1100H2100V1700H-1100Z" fill="url(#sea47)"/><path d="M-1100-1100H2100V1700H-1100Z" fill="url(#graticule47)"/>`;
// Alaska and Hawaii occupy insets on the national projection. Only draw
// neighbors in the same geographic area when looking at a single state.
const mainland=states.filter(s=>s.code!=='AK'&&s.code!=='HI');
const mainlandCoast=mainland.map(s=>s.shape).join('');
function land(g,v,figs,mode){
 const home=N.hometown(g.opts).state,layer=v.layer;
 const selected=states[v.state],local=mode==='state';
 const isolated=local&&(selected.code==='AK'||selected.code==='HI');
 const visible=local?(isolated?[selected]:mainland):states;
 const coast=local?(isolated?selected.shape:mainlandCoast):Atlas47.coast;
 const color=(s,t)=>{
   if(mode==='state')return s.id===v.state?tones[s.region]:'#e0e9d7';
   if(layer==='network')return tones[s.region];
   if(layer==='cards')return scale[t.band];
   if(layer==='rules')return lawColor(g,s);
   if(layer==='demand')return t.activity<91?'#e5aa8e':t.activity<98?'#edd2a2':t.activity<104?'#f1e9c0':t.activity<110?'#a7d8b1':'#56af91';
   return ['#e1ead8','#e5c795','#d5907f','#b65c57'][min(3,t.rivals)];
 };
 let borders='',labels='',leaders='';
 for(const s of visible){
   const t=figs[s.id],own=t.sites>0||s.id===home;
   const indicator=layer==='network'?t.sites:layer==='cards'?t.holders:layer==='rivals'?t.rivals:t.activity;
   const detail=layer==='network'?branches(indicator):layer==='cards'?units(indicator,'cardholder'):
     layer==='rules'?money(Government47.oversight(g,s.id))+' per branch per month':layer==='rivals'?units(indicator,'rival branch','rival branches'):'Demand '+indicator;
   const description=s.name+' · '+t.conditions.region.name+(mode==='preview'?'':' · '+detail);
   const attrs=mode==='state'||mode==='preview'?'':`data-atlas="state:${s.id}" tabindex="0" role="button" aria-label="${description}"`;
   borders+=`<path ${attrs} class="territory47" d="${s.shape}" fill="${color(s,t)}"><title>${description}</title></path>`;
   if(mode==='state')continue;
   const dot=layer==='network'&&own,ink=dot?'#fff':(layer==='rules'&&mode!=='state'&&lawColor(g,s)===ruleColors[3]||layer==='cards'&&t.band>=3||layer==='rivals'&&t.rivals>=3)?'#fff':'#173e43';
   const title=dot&&s.id===home?'★ '+s.code:dot?s.code+' '+t.sites:s.code;
   // Small states keep their true borders and a second, larger click area.
   // Leaders and labels remain attached to the map when panning or zooming.
   const ext=!!s.leader,w=dot?(title.length>4?73:61):46;
   if(ext)leaders+=`<path d="M${s.leader.join(',')}L${s.x},${s.y}"/><circle cx="${s.leader[0]}" cy="${s.leader[1]}" r="2.8" fill="#446672"/>`;
   const hit=mode==='preview'?'':`data-atlas="state:${s.id}" aria-hidden="true"`;
   labels+=`<g transform="translate(${s.x} ${s.y})" class="atlasCode47${ext?' callout47':''}" ${hit}>
     <rect x="${-w/2}" y="-17" width="${w}" height="34" rx="${ext?5:8}" fill="${dot?'#073f42':ext?'#ffffff':'transparent'}" stroke="${dot?s.id===home?'#ffce71':'white':ext?'#668f98':'none'}" stroke-width="${dot?2.5:1.6}"/>
     <text y="6" fill="${ext&&!dot?'#173e43':ink}" text-anchor="middle" class="${dot?'owns47':''}">${title}</text><title>${description}</title></g>`;
 }
 return `<path class="coast47" d="${coast}" fill="#edf5ee" stroke="#f6fcf7" stroke-width="8" pointer-events="none" />
   ${borders}
   <path class="outline47" d="${selected.shape}" stroke="${local?'#17695e':'#986515'}" stroke-width="${mode==='state'?1:3.5}" fill="none" pointer-events="none"/>
   ${mode==='state'?'':insets}
   <g fill="none" stroke="#426775" stroke-width="1.6" pointer-events="none">${leaders}</g>${labels}`;
}
// Route labels around the outside of a selected state in geographic order.
// Always keep a second plain-text route to every town in the inspector.
function stateMap(g,b,p,v,figs){
 const s=states[v.state],[l,t,r,d]=s.box;
 const zoom=min(540/(d-t),420/(r-l)),cx=(r+l)/2,cy=(d+t)/2;
 const stamps=s.cities.map(c=>({...c,px:500+(c.x-cx)*zoom,py:320+(c.y-cy)*zoom})).sort((x,y)=>x.px-y.px);
 const labels=stamps.map((c,i)=>{
   const left=i<2,peers=stamps.slice(left?0:2,left?2:5).sort((x,y)=>x.py-y.py);
   const home=N.home(g,c.id),chosen=v.town===c.id;
   const x=left?145:855,y=(left?[216,429]:[135,320,505])[peers.indexOf(c)];
   const offices=figs[c.state].towns[c.id]||0;
   const nearest=min(...stamps.filter(a=>a.id!==c.id).map(a=>Math.hypot(a.px-c.px,a.py-c.py)));
   const radius=clamp(nearest*.45,4,15);
   const label=home>=0?home===0?'Hometown':'Home market':offices?offices+' managed':c.small?'Small town':'6 districts';
   const fill=chosen?'#113743':'#fffdf5';
   return `<g class="place47">
    <path pointer-events="none" d="M${c.px},${c.py} L${left?264:736},${y}" fill="none" stroke="#fff" stroke-width="7"/>
    <path pointer-events="none" d="M${c.px},${c.py} L${left?264:736},${y}" fill="none" stroke="#345865" stroke-width="2.6" stroke-dasharray="7 4"/>
    <g data-atlas="town:${c.id}" transform="translate(${c.px} ${c.py})">
    <circle r="${radius}" fill="#fff" stroke="#18414a" stroke-width="${min(3,radius*.2)}"/><circle r="${radius*.62}" fill="${home>=0?'#e49e21':offices?'#148572':'#345865'}"/></g>
    <g class="town47" data-atlas="town:${c.id}" role="button" tabindex="0" aria-label="${c.name} · ${label}" transform="translate(${x} ${y})" fill="${chosen?'white':'#123746'}"><rect x="-125" y="-42" width="250" height="84" rx="10" fill="${fill}" stroke="${chosen?'#ffca70':'#759589'}" stroke-width="3"/>
    ${text(0,-4,c.name,'cityLabel47').replace('<text ',c.name.length>=14?'<text textLength="222" lengthAdjust="spacingAndGlyphs" ':'<text ')}${text(0,24,label,'cityCaption47')}</g></g>`;
 }).join('');
 return `<g transform="translate(500 320) scale(${zoom}) translate(${-cx} ${-cy})">${land(g,v,figs,'state')}</g>${labels}`;
}
const floorIndex=id=>Math.floor(Number(id.slice(1))/6);
function townMap(g,b,p,v){
 const art=RegionArt.layout(1,[cities[v.town]]),local=N.home(g,v.town);
 const landscape=RegionArt.draw(art).replace('<svg ','<svg x="0" y="0" width="1000" height="640" preserveAspectRatio="xMidYMid slice" ');
 const k=max(1000/art.width,640/art.height);
 return landscape+N.districtNames(cities[v.town]).map((name,i)=>{
   const xy=art.districts['d'+i],site=v.town*6+i;
   const x=500+(xy.x-art.width/2)*k,y=320+(xy.y-art.height/2)*k;
   const planned=p.network?.find(o=>!['hq','retire'].includes(o.type)&&o.site===site);
   const office=b?.private?.nation?.offices[site];
   const localOffices=b&&local>=0?Works.sites(b,p).filter(o=>o.district==='d'+(6*local+i)):[];
   const here=local>=0?localOffices.some(Works.customerFacing):!!office;
   const label=planned?'Planned':here?'Your branch':localOffices.length?'Back office':local>=0?'Home market':N.market(g,site).available&&!g.national?.sales[site]?'For sale':'Open site';
   const chosen=v.part===i;
   const compact=cities[v.town].small?name:['Northside','Downtown','University','Industrial','Suburbs','County'][i];
   return `<g class="district47" transform="translate(${x} ${y})" role="button" tabindex="0" data-atlas="district:${i}" aria-label="${name} · ${label}">
   <rect x="-147" y="-24" width="294" height="74" rx="9" stroke="${chosen?'#ffc564':here?'#137767':'#a7bfb7'}" stroke-width="${chosen?6:3}" fill="${chosen?'#0e3544':'#fff'}"/>
   <g fill="${chosen?'#fff':'#133645'}">${text(0,5,name,'cityLabel47 regular47')}${text(0,6,compact,'cityLabel47 compact47')}${text(0,34,label,'cityCaption47')}</g></g>`;
 }).join('');
}
function svg(g,b,p,v,figs,preview=false){
 const mode=preview?'preview':v.level;
 const content=mode==='city'?townMap(g,b,p,v):mode==='state'?stateMap(g,b,p,v,figs):
 land(g,v,figs,mode)+compass+
 `<g class="ocean47" pointer-events="none">${text(88,395,'PACIFIC')}${text(576,536,'GULF')}${text(900,425,'ATLANTIC')}</g>`;
 const markup=`<svg class="geo47" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 640" ${preview?'aria-hidden="true"':`role="group" aria-label="${mode==='country'?'50 states':mode==='state'?states[v.state].name+' markets':cities[v.town].name+' districts'}"`}>${mapDefinitions}${ocean}<g class="view47">${content}</g></svg>`;
 // The poster remains beneath the hometown picker. Keep SVG IDs unique.
 return preview?markup.replace(/(id="|#)(graticule|sea)47/g,(_,mark,key)=>mark+'poster-'+key+'47'):markup;
}
function poster(s){
 const g=world(s),v=initial(s),town=N.hometown(s);
 return `<div class="poster atlasPoster47">
   <button type="button" data-act="hometown" class="preview47" aria-label="Choose hometown on the U.S. map">${svg(g,null,{},v,totals(g),true)}</button>
   <div class="posterbody"><div class="upper">United States　/　50 states</div>
     <h1>${esc(s.name)}</h1>
     <div class="hometown47">${btn('hometown',icon('globe')+'<span>'+town.name+' · '+states[town.state].code+'</span>'+icon('chev'))}</div>
     <p class="top">${s.established?'Inherit three interstate branches with deposits, customers and operating costs.':'Manage your home market directly. Expand into any of 200 cities and 50 small towns or reach all 50 states with cards.'}</p>
     <p class="small"><b>Mandate</b> · ${s.goals.map(k=>BW.labels[k]).join(s.requireAll?' + ':' or ')||'Open play'}</p>
   </div></div>`;
}
function opening(s){
 const t=N.hometown(s);
 return `<section class="start47"><div class="between"><b>Opening footprint</b>${btn('hometown',icon('globe')+t.name+' · '+states[t.state].code+' '+icon('chev'),'inline47')}</div>
  <div class="openings47" role="group" aria-label="National opening">
    ${[['local','Hometown','Build from your home market'],['established','Established','Add 3 interstate branches']].map(([id,title,summary],i)=>
    `<button data-act="origin:${id}" aria-pressed="${s.established===!!i}"><b>${title}</b><small>${summary}</small></button>`).join('')}
  </div></section>`;
}
const zoomBar=()=>`<div class="zoom47" role="group" aria-label="U.S. map zoom">
 ${step('minus',icon('minus'))}<output aria-label="Map scale">100%</output>${step('plus',icon('plus'))}${step('fit','Fit')}</div>`;
function breadcrumb(g,v){
 const s=states[v.state],t=cities[v.town];
 return `<nav aria-label="Map level" class="crumb47">
 ${v.level==='country'?'<h2>United States</h2>':step('country','U.S.')+'<span> / </span>'}
 ${v.level==='state'?'<h2>'+s.name+'</h2>':v.level==='city'?step('state:'+s.id,s.name)+'<span> / </span><h2>'+t.name+'</h2>':''}</nav>`;
}
function legend(v,setup){
 if(setup)return 'Select a state, then choose a city or small town as your home.';
 if(v.level==='city')return 'Choose a district to compare rent, deposits and opening cost.';
 if(v.level==='state')return 'Select a city or small town to see its six districts.';
 if(v.layer==='network')return '<b>★</b> Home &nbsp; <span class="swatch47"></span> Branch count &nbsp; · &nbsp; Background colors show economic regions.';
 if(v.layer==='rules')return '<b>Per branch / mo</b> '+Government47.values.supervision.map((n,i)=>'<span class="lawKey47"><i style="background:'+ruleColors[i]+'"></i>'+money(n)+'</span>').join('');
 const cols=v.layer==='cards'?scale:v.layer==='rivals'?['#e1ead8','#e5c795','#d5907f','#b65c57']:['#e5aa8e','#edd2a2','#f1e9c0','#a7d8b1','#56af91'];
 return `${v.layer==='cards'?'No cards':v.layer==='rivals'?'No rivals':'Lower demand'} <span class="bars47">${cols.map(c=>'<i style="background:'+c+'"></i>').join('')}</span> ${v.layer==='cards'?'Most cardholders':v.layer==='rivals'?'3+ rival branches':'Higher demand'}`;
}
function search(){
 return `<div class="placeSearch47"><input type="search" data-find47 autocomplete="off" placeholder="City, town or state" aria-label="Find a city, town or state">
 <div class="found47" hidden></div></div>`;
}
function cityList(g,v,figs){
 const setup=!figs;
 const s=states[v.state];
 return '<div class="placeList47">'+s.cities.map(c=>{
   const index=N.home(g,c.id),chosen=v.town===c.id;
   const held=figs?.[s.id].towns[c.id]||0;
   const local=index>=0;
   const vintage=setup?chosen?'Selected':c.small?'Small town':N.cityScale(g,c.id)+'% size':local?'Home · '+branches(held):held?held+' managed':c.small?'Small town':'6 districts';
   return step('town:'+c.id,'<span>'+c.name+'</span><small>'+vintage+'</small>'+icon('chev'),chosen?'active47':'');
 }).join('')+'</div>';
}
function stats(g,v,t){
 const state=states[v.state],e=t.conditions;
 return `<div class="eyebrow47">${e.region.name} · ${e.region.sector}</div><h2>${state.name}</h2>
 ${grid(h('Demand',e.demand+' · '+e.climate),h('Cardholders',fmt(t.holders)),h('Your branches',t.sites),h('Rival branches',t.rivals))}`;
}
function selection(g,v){
 const state=states[v.state],t=cities[v.town],e=N.economy(g,state.id),law=Government47.initialState(state.id);
 return `<aside class="atlasInfo47"><div>
 <div class="eyebrow47">${e.region.name} · ${e.region.sector}</div><h2>${state.name}</h2></div>
 <p>${e.climate} market · demand index ${e.demand}. ${t.small?t.name+' is a small town. New offices cost 30% less to build and 28% less to rent. Expect fewer customers and more cash and checks per account.':t.name+' starts at '+N.cityScale(g,t.id)+'% of the standard population, before district differences.'}</p>
 ${cityList(g,v)}
 <small class="quote47"><b>${state.code} opening rules</b> · ${law.capital}% capital to expand<br>${money(law.supervision)} per branch and ${law.disclosure}¢ per card each month.</small>
 <small>${g.opts.cities===1?'You manage six districts here.':g.opts.cities+' home markets share the detailed branch map.'} Managers run distant branches. Players share the same home market.</small>
 ${step('select','Choose '+t.name,'primary chooseTown47')}</aside>`;
}
function manager(g,b,p,v,figs){
 const r=regions[states[v.state].region],x=b.private.nation,q=N.instructions(b,p,r.id);
 const present=!!x.hq[r.id],active=N.headquarters(b,p,r.id);
 const op=present?'retire':'hq';
 const price=N.price({type:op,site:r.id});
 const branchCount=sum(r.states,s=>figs[s.id].managed);
 const summary=!active?'Automatic expansion requires an HQ. You can open individual branches anywhere.':
   q.mode==='manual'||!q.budget?'Manual expansion only.':p.hold?'Automatic expansion paused for this close.':
   'The manager may add one qualifying branch per month in addition to your orders. Reserve and protected cash limits apply.';
 return `<h3>${r.name} manager</h3>
 ${grid(h('Managed branches',branchCount),h('Management HQ',active?'$3,400 / mo':'None'))}
 <p>This HQ cuts managed branch operating costs in the region by 13%, raises demand and improves acquisition bids.</p>
 ${step('move:'+op+':'+r.id,present!==active?'Undo HQ order':(present?'Close HQ':'Open HQ')+' · '+money(price),!present&&!active?'primary':'')}
 ${pick('Manager authority',N.policies,q.mode)}
 <div class="fields47">
 <label>Monthly budget ($)<input type="number" step="1" min="0" max="500000" data-reg47="budget" value="${q.budget}"></label>
 <label>Min. net / mo ($)<input type="number" step="1" min="0" max="50000" data-reg47="minimum" value="${q.minimum}"></label></div>
 ${note(summary)}
 <small>Minimum uses steady monthly earnings after operations and deposit interest. A budget grants permission to spend. Unused money stays in your bank.</small>`;
}
function advertising(g,b,p){
 const q=N.config(b,p),s=Products.options(b,p),costs=N.costs(q,s);
 return `<h3>Advertising</h3>
 ${pick('Advertising reach',N.ads,q.advert)}
 ${chooseRegion(q)}
 ${kv('Monthly campaign',money(costs.marketing))}
 ${g.opts.scale?`<p>These ads bring customers to your branches. Regional ads add 15 points of branch demand in one region. National ads add 9 points across the country.</p>
 ${note('Ads continue until switched off. Card marketing has its own budget in Credit cards.')}`:`<p>Regional ads add 15 points of branch demand and 175% of base card signups in one region. National ads add 9 points and 85% of base signups across the country.</p>
 ${note('Ads continue until switched off. They help only where you already take card applications or operate a branch. The target region also applies to regional cards.')}`}
 ${kv('Card distribution',N.reach[q.reach])}
 <div class="chiprow">${btn('jump45:national','Change distribution')+btn('pane:marketing','Local marketing')}</div>`;
}
function bidList(g,b,p,v){
 const r=regions[states[v.state].region],q=b.private.nation.last?.merchants;
 const statement=Payments44.book(g,b,p).statement,space=statement.national;
 return `<div><div class="eyebrow47">National contracts · ${r.name}</div><h3>${r.brand}</h3></div>
 <label>Brand<select data-region47="brand">${regions.map(z=>option(z.id,z.brand+' · '+z.name,r.id)).join('')}</select></label>
 <small>Six months from M${g.month+1}. Priority raises your bid score by 10. Pay only if you win. Reputation, digital capability and nearby branches help.</small>
 ${Object.entries(N.sides).map(([side,title])=>{
   const old=g.national.rights.find(t=>t.side===side&&t.brand===r.id&&t.end>=g.month);
   const open=N.available(g,r.id,side);
   const mine=p.rights?.find(t=>t.side===side&&t.brand===r.id);
   const why=open&&N.contractBlock(g,b,p,{brand:r.id,side});
   const projection=open&&side==='merchant'&&!why?N.checkoutQuote(g,b,p,r.id,mine?.tier):null;
   const offer=Object.entries(N.offers).map(([tier,o])=>step('bid:'+side+':'+tier,
     (mine?.tier===tier?'Undo · ':'')+o.name+'<small>'+money(N.offerCost(g,tier,side))+'/mo · '+money(N.offerCost(g,tier,side)*6)+' total</small>',
     mine?.tier===tier?'active47':'',!!why&&mine?.tier!==tier)).join('');
   const msg=g.opts.scale?(side==='card'?'Brings about '+Scale48.brandApplications({brand:r.id,tier:mine?.tier},Scale48.config(b,p,'cards')).toLocaleString('en-US')+' applications a month before your offer. You pay the guarantee even if you pause applications.':
     'Each Business banker at a Payments Center looks after four brands. The guarantee is due even when idle.'):side==='card'?'Adds 9% of base signups nationwide, plus 135% in '+r.name+'. You pay the guarantee even if you pause applications.':
     'Uses one slot. Secure also needs screening. The guarantee is due even when idle.';
   const estimate=projection?(
     (projection.covered?'':note(g.opts.scale?'Assign another Business banker to a Payments Center before you bid.':Commerce46.config(b,p)==='brands'?
       'Still short of capacity. Check your Business and Operations staffing before bidding.':
       'No spare capacity. Try Brands first or add staff to avoid paying for an idle contract.',true))+
     kv('M'+(g.month+1)+' sales · est.',money(projection.volume))+
     kv(N.offers[mine?.tier||'standard'].name+' net · est.',signed(projection.net))+
     (projection.other?kv('Other processing change',signed(projection.other))+kv('Total gain if won',signed(projection.change)):'')+
     '<small>After fees, fraud and guarantee. Assumes current staffing and local demand, and all your bids win.</small>'):'';
   return `<section class="tender47"><h4>${title}</h4>
    ${old?kv(esc(g.banks.find(z=>z.id===old.bank)?.name),'Through M'+old.end):''}
    <small>${msg}</small>${why?note(why,true):''}
    ${open?'<div class="offers47">'+offer+'</div>':''}
    ${side==='merchant'&&!g.opts.scale&&(projection||old?.bank===b.id)?PaymentsUI.allocation(g,b,p):''}
    ${estimate}
    ${side==='merchant'?(g.opts.scale?'':kv('Spare slots now',space.room-space.used))+kv('Last national processing net',signed(q?.net||0)):''}
    ${btn(side==='merchant'?'pane:payments':'jump45:national',side==='merchant'?'Merchant services':'Credit cards','inlinelink')}</section>`;
 }).join('')}`;
}
function ledger(g,b,p){
 const q=N.schedule(g,b,p),x=b.private.nation,fees=Products.options(b,p),last=x.last;
 const body=Object.entries(q.offices).sort(([,a],[,b])=>a.net-b.net).map(([key,o])=>{
   const id=+key,c=N.cityFor(id);
   return step('site:'+id,'<span>'+c.name+' · '+N.stateFor(id).code+'<small>'+N.districtNames(c)[id%6]+'</small></span><b class="'+(o.net<0?'neg45':'pos45')+'">'+signed(o.net)+'</b>'+icon('chev'));
 }).join('');
 const rights=N.contracts(g,b);
 return `<h3>Managed branches</h3>
 ${grid(h('Accounts · est.',fmt(q.accounts)),h('Deposits · est.',short(q.balances)))}
 <div>${kv('Deposit flow · est.',signed(q.change))+kv('Service revenue',money(q.sales))+kv('Operations incl. oversight',money(-q.operations))+kv('Deposit interest',money(-q.funding))+
 kv('HQ and advertising',money(-q.hq-q.ads))+kv('Recurring net · est.',signed(q.net))+
 (q.setup?kv('Upfront this month',money(-q.setup))+kv('After setup · M'+g.month,signed(q.net-q.setup)):'')}
 ${last?kv('Last recurring net',signed(last.net)):''}</div>
 <small>Before rival openings and manager orders. Shared services, deposit insurance, cards and checkout post separately.</small>
 ${body?'<div class="placeList47">'+body+'</div>':note('No managed branches yet. Choose a city or town outside your home markets.')}
 <div class="between">${btn('page:government','Government fees','inlinelink')+btn('page:cashops','Cash & checks','inlinelink')}</div>
 <h4>National partnerships</h4>
 ${rights.length?rights.map(v=>step('deal:'+v.brand,regions[v.brand].brand+' · '+N.sides[v.side]+' · M'+v.end)).join(''):'<small>No active guarantees.</small>'}
 ${last?kv('Checkout net · last close',signed(last.merchants.net)):''}
 ${btn('jump45:national',(g.opts.scale?units(holders48(g,b),'cardholder'):units(N.away(fees),'distant cardholder'))+' · Cards','inlinelink')}`;
}
function branch(g,b,p,v){
 const c=cities[v.town],local=N.home(g,c.id),index=v.part,id=c.id*6+index;
 const x=b.private.nation,existing=x.offices[id],move=p.network?.find(o=>!['hq','retire'].includes(o.type)&&o.site===id);
 const m=N.market(g,id);
 const choice=`<label>District<select data-region47="district">${N.districtNames(c).map((name,i)=>option(i,name,index)).join('')}</select></label>`;
 const title=`<div><div class="eyebrow47">${m.state.name} · ${c.small?'Small town':m.region.sector}</div><h2>${c.name}</h2></div>${choice}`;
 const rules=Government47;
 const ruleLine=`<div class="marketLaw47">${btn('page:government',m.state.code+' · '+rules.floor(g,m.state.code)+'% capital · '+money(rules.oversight(g,c.state))+'/branch','inlinelink')}
 ${btn('page:cashops','Cash & checks','inlinelink')}</div>`;
 const saving=c.small?`<small>Small town · ${local>=0?'30% lower build cost and 28% lower rent':'35% lower setup and 40% lower base running cost'}. More cash, checks and pickup stops per customer.</small>`:'';
 if(local>=0){
   const d=g.districts[local*6+index];
   return title+grid(h('Your accounts',fmt(d.households[b.id]||0)),h('Deposits',short(d.deposits[b.id]||0)))+
   ruleLine+saving+note('Home market. Use the branch map for local offices, banker assignments and district development.')+
   step('local:'+d.id,'Open '+d.name+' on branch map','primary')+btn('cityplan:'+local,'City development');
 }
 const canBuy=m.available&&!g.national.sales[id],type=move?.type||(existing?.level===1?'expand':'open');
 const q=N.siteQuote(g,b,p,id,type),quote=type==='expand'?'After expansion':type==='exit'?'After closure':type==='acquire'?'Acquisition estimate':existing?'Current office':'Opening estimate';
 const setup=move||!existing||type==='expand'?q.upfront:0;
 const button=(type,name,primary=false)=>{
   const o={site:id,type},reason=N.blocked(g,b,p,o);
   return step('move:'+type+':'+id,name+' · '+money(N.price(o)),primary?'primary':'',!!reason)+(reason?note(reason,true):'');
 };
 const net=signed(q.stable);
 const actions=move?step('move:'+type+':'+id,'Undo · '+N.officeNames[type]+' · '+money(q.upfront)):
   existing?(existing.level===1?button('expand','Expand',true):'')+button('exit','Close branch'):
   button('open','Build branch',true)+(canBuy?button('acquire','Buy local branch'):'');
 const buy=canBuy&&!existing?N.siteQuote(g,b,p,id,'acquire'):null;
 return title+grid(h('Population',fmt(m.population)),h('Rival branches',q.peers),h('Demand',m.demand+' · '+m.climate),h('Your branch',existing?'Level '+existing.level:'None'))+
  (existing?kv('Current accounts · net',fmt(existing.accounts)+' · '+(existing.net==null?'Opening':signed(existing.net))):'')+
  `<section class="quote47"><h4>${quote}${move?' · In Review':''}</h4>
  ${kv('New deposit flow',signed(q.deposits-(existing?.deposits||0)))+kv('Monthly operations',money(-q.monthly))+kv('Operating net · M'+g.month,signed(q.net))+
       (setup?kv('After setup · M'+g.month,signed(q.net-setup)):'')+kv('Steady monthly net',net)+(type==='expand'?kv('Gain vs. current size',signed(q.incremental)):'')}
  ${(!existing||type==='expand')?kv('Upfront ÷ steady gain',q.months?units(q.months,'month'):'No payback'):''}
  </section>${actions}${ruleLine}${saving}${buy&&!move?note('Buying brings about '+fmt(buy.next)+' accounts. M'+g.month+' after setup is '+signed(buy.net-buy.upfront)+'. Reputation and an HQ help win contested sales.'):''}
  <small>Managers handle staffing. Operating net includes branch oversight and deposit interest. Steady net also deducts ${money(q.processing)} for outsourced cash and checks and ${money(q.assessment)} for deposit insurance. Your own centers may cost less. Setup hits profit once.</small>`;
}
function rulesPanel(g,b,v,t){
 const s=states[v.state],law=Government47,code=s.code,z=law.bill(g,code),q=law.rule(g,code);
 const fed=law.rule(g,'US'),tier=law.serviceBoost(g,s.id),floor=law.floor(g,code);
 const filed=law.filed(g,b,code);
 return `<div><div class="eyebrow47">Simulated regulations · ${code}</div><h2>${s.name}</h2></div>
 ${grid(h('Branch oversight',money(q.supervision)+' / mo'),h('Card disclosure',q.disclosure+'¢ / mo'),h('Expansion minimum',floor+'% capital'),h('Your capital',Econ.capital(b).toFixed(2)+'%'))}
 <small>${branches(t.sites)} · ${units(t.holders,'cardholder')}. Oversight adds ${tier} demand points at managed branches. ${g.opts.scale?'You pay the disclosure cost for each cardholder here.':`Disclosures add ${q.disclosure*.4}% to distant card signups.`}</small>
 <div class="quote47"><h4>Vote M${z.close} · ${law.headings[z.k]}</h4>
 ${kv('Proposed change',law.short(z.k,z.now)+' → '+law.short(z.k,z.next))+kv(filed?'Filed · '+filed.stance:'Passage chance',z.chance+'%')}
 </div>
 ${btn('page:government','Government & lobbying '+icon('chev'),'primary')}
 <div><h4>Federal rules</h4>${kv('Interchange ceiling',law.short('interchange',fed.interchange))+kv('Deposit insurance / year',law.short('assessment',fed.assessment))+kv('Expansion minimum',fed.capital+'%')}</div>
 ${step('explore:'+s.id,'Explore '+s.name+' '+icon('chev'))}`;
}
function inspector(g,b,p,v,figs){
 let content='';
 const header=step('back','‹ '+(v.level==='city'?cities[v.town].name:states[v.state].name)+' · Markets','inlinelink');
 if(v.side==='manager')content=header+manager(g,b,p,v,figs);
 else if(v.side==='ads')content=header+advertising(g,b,p);
 else if(v.side==='deals')content=header+bidList(g,b,p,v);
 else if(v.side==='ledger')content=header+ledger(g,b,p);
 else if(v.level==='city')content=branch(g,b,p,v);
 else if(v.level==='country'&&v.layer==='rules')content=rulesPanel(g,b,v,figs[v.state]);
 else{
   const home=N.hometown(g.opts),s=states[v.state],q=figs[v.state];
   content=`<div>${stats(g,v,q)}</div>
   ${v.layer==='cards'?btn('jump45:national','Manage card reach','primary'):''}
   ${v.level==='country'?step('state:'+s.id,'Explore '+s.name+' '+icon('chev'),v.layer==='cards'?'':'primary'):''}
   <div class="between"><h4>${s.code} · 5 markets</h4>${step('manager','Regional manager','inlinelink')}</div>
   ${cityList(g,v,figs)}
   ${v.level==='country'?'<small>Choose any state on the map or search for a city. Your hometown is '+home.name+'.</small>':''}
   <div class="between">${btn('page:government',s.code+' regulations','inlinelink')}${btn('page:cashops','Cash & checks','inlinelink')}</div>
   <div class="between">${step('deals',regions[s.region].brand+' contracts','inlinelink')}${step('ads','Advertising','inlinelink')}</div>`;
 }
 return `<aside class="atlasInfo47" tabindex="-1" aria-label="Market details" data-info47="${v.side}">${content}</aside>`;
}
function render(g,b,p={},v=current(g,b)){
 const setup=!b,figs=totals(g,b,p);
 const numbers=setup?'50 states · 200 cities and 50 small towns · 1,500 districts':
   v.layer==='rules'&&v.level==='country'?'Select a state to compare rules · Vote M'+Government47.vote(g):
   v.layer==='cards'?units(holders48(g,b),'cardholder')+' · '+figs.filter(t=>t.holders).length+' of 50 states':
   branches(sum(figs,x=>x.sites))+' · '+units(figs.filter(t=>t.sites).length,'state')+' · '+units(holders48(g,b),'cardholder');
 const layersRow=Object.entries(layers).map(([key,label])=>`<button data-atlas="layer:${key}" aria-pressed="${v.layer===key}">${label}</button>`).join('');
 return `<div class="atlas47${setup?' pickTown47':''}" data-level="${v.level}">
 <div class="atlasBoard47">
  <div class="atlasTop47">${breadcrumb(g,v)}${search()}</div>
  <div class="atlasSummary47"><span>${numbers}</span>${!setup?step('local:home',icon('bank')+' Branch map','inline47'):''}</div>
  ${!setup&&v.level==='country'?'<div class="mapLayers47" role="group" aria-label="State colors">'+layersRow+'</div>':''}
  <div class="pan47" tabindex="0" role="region" aria-label="Drag to pan. Use plus and minus to zoom, zero to fit. Use the search field to find any place.">
    ${svg(g,b,p,v,figs)}
    <div class="nav47">${step('home',icon('home')+' Home','homeButton47')+zoomBar()}</div>
  </div>
  <div class="legend47">${legend(v,setup)}</div>
  ${setup?'':`<div class="actions47">
    ${[['ledger','Network','chart'],['manager','Managers','desk'],['ads','Advertising','trend'],['deals','Brands','card']].map(([key,label,k])=>step(key,icon(k)+label,v.side===key?'active47':'')).join('')}
   </div>`}
 </div>
 ${setup?selection(g,v):inspector(g,b,p,v,figs)}
 </div>`;
}
function cards(g,b,p,s,f){
 const q=N.config(b,p),prev=b.products.statement?.national;
 const cost=N.costs(q,s),n=f.flow.total,held=N.away(s);
 const count=Object.keys(b.products.away).length;
 const paying=s.cards!=='off';
 const reason=!paying?'Choose Bank-issued or Partner to accept applications.':s.cardIntake==='pause'?'New card applications are paused.':Econ.control(b,p).retail<1?'Assign a retail banker to accept applications.':
   s.cards==='issued'&&(!Econ.control(b,p).autoRetail||!Econ.control(b,p).lending||b.compliance>=80)?'New revolving credit is paused. Check lending authority, staff and compliance.':'';
 return `<section class="panel issuance47" id="nationalCards47">
 <div class="reach47"><div class="between"><h3>Card distribution</h3>${btn('atlas:cards',icon('globe')+' View map','inline47')}</div>
 ${pick('Where to issue',N.reach,q.reach)}
 ${q.reach==='region'?chooseRegion(q)+'<small>Regional advertising shares this target.</small>':''}
 <small>${q.reach==='home'?'Reach your home markets. Existing distant accounts run off gradually.':
   'No branch required. New accounts start spending next month.'} All issued cards share one debt cap.</small>
 <div>${btn('page:government','Federal interchange cap · '+Government47.short('interchange',Government47.rule(g,'US').interchange),'inlinelink')}</div>
 ${reason?note(reason,true):''}</div>
 <div>
 ${grid(h('Distant cards · now',fmt(held)),h('After close · est.',fmt(n)),h('Distribution / mo',money(cost.distribution)),h('Distant debt · now',short(N.remoteDebt(b))))}
 <div class="between"><small>${units(count,'state')} now · ${Object.keys(f.flow.next).length} expected</small>${btn('atlas:deals','National brands','inlinelink')+btn('atlas:ads','Advertise','inlinelink')}</div>
 ${prev?'<small>M'+(g.month-1)+' · '+money(prev.cleared)+' in distant purchases · '+money(prev.interchange+prev.referrals)+' in purchase fees, included above.</small>':''}</div>
 </section>`;
}
// Where the one credit card can be used to apply.
function reachPick(g,b,p){
 const q=N.config(b,p);
 return `<div id="nationalCards47" class="reach48">${pick('Where to issue',N.reach,q.reach)}${q.reach==='region'?chooseRegion(q)+'<small>Regional advertising shares this target.</small>':''}</div>`;
}
// Every national brand in one table, with the three offers beside each name.
function brands(g,b,p,side){
 const rows=regions.map(r=>{
   const old=g.national.rights.find(t=>t.side===side&&t.brand===r.id&&t.end>=g.month),open=N.available(g,r.id,side);
   const mine=p.rights?.find(t=>t.side===side&&t.brand===r.id),why=open?N.contractBlock(g,b,p,{brand:r.id,side}):'';
   const holder=old?(old.bank===b.id?'<b class="pos45">Yours</b>':esc(g.banks.find(z=>z.id===old.bank)?.name))+' through M'+old.end:mine?'<b>Bid in plan</b>':'Open';
   const gain=side==='card'?'About '+Scale48.brandApplications({brand:r.id,tier:mine?.tier},Scale48.config(b,p,'cards')).toLocaleString('en-US')+' applications':
     open&&!why?(v=>signed(v.net)+' a month')(N.checkoutQuote(g,b,p,r.id,mine?.tier)):'—';
   const offers=open?Object.entries(N.offers).map(([tier,o])=>`<button type="button" data-right48="${r.id}:${side}:${tier}" aria-pressed="${mine?.tier===tier}" aria-label="${esc(o.name)} offer to ${esc(r.brand)}, ${money(N.offerCost(g,tier,side))} a month" ${why&&mine?.tier!==tier?'disabled':''}>${o.name}<small>${money(N.offerCost(g,tier,side))}</small></button>`).join(''):'';
   return {why:open&&why,html:`<tr><th>${esc(r.brand)}<small>${r.name}</small></th><td>${holder}</td><td>${gain}</td><td><div class="bid48">${offers||'<small>Opens after M'+old?.end+'</small>'}</div></td></tr>`};
 });
 const why=rows.find(r=>r.why)?.why,center=why&&side==='merchant'?btn('pane:payments','Payments Centers'):'';
 return `<section class="panel stack" id="brands48"><div class="between"><h3>National brands</h3>${btn('atlas:deals','See on the U.S. map','inlinelink')}</div>
 ${why?'<div class="limit48"><span>'+why+'</span>'+center+'</div>':''}<div class="numbers45"><table class="table45 brands48"><thead><tr><th>Brand</th><th>Contract</th><th>Worth to you</th><th>Monthly offer</th></tr></thead><tbody>${rows.map(r=>r.html).join('')}</tbody></table></div>
 <small>Contracts last six months from M${g.month+1}. You pay the monthly offer only if you win. Higher offers win more often. ${side==='card'?'Applications are counted before your rate and rewards change them.':'Results are after fees, fraud and your payment. Each Business banker at a Payments Center looks after four brands.'}</small></section>`;
}
function nationalFees(g,b,r){
 const n=r?.national;
 return !g.opts.nation||!n?'':kv('Distant distribution',money(-n.distribution))+kv('National card guarantees',money(-n.deals));
}
function merchant(g,b,forecast){
 if(!g.opts.nation)return '';
 const x=b.private.nation,last=x.last?.merchants;

 return `<section class="panel dData46" id="nationalPay47"><div class="between"><h3>National checkout</h3>${btn('atlas:deals','Bid for brands')}</div>
 <p>Included in combined net. Each brand uses one slot. Brands first reserves it before local upgrades. Secure also requires screening. Each brand pays 2.40% of sales and the network receives 1.65%.</p>
 ${kv('Active / signed',forecast.used+' / '+forecast.rows.length)+kv('Estimated monthly net',signed(forecast.net))+
 forecast.rows.map(v=>kv(esc(regions[v.brand].brand)+(v.covered?v.screened?' · screened':' · unscreened':' · inactive'),signed(v.net))).join('')}
 ${last?.rows.length?kv('Last sales processed',money(last.volume))+kv('Gross fees',money(last.gross))+kv('Network fees',money(-last.network))+
 kv('Chargebacks',money(-last.losses))+kv('Brand guarantees',money(-last.rent))+kv('National net · last month',signed(last.net)):''}
 </section>`;
}
// Pan in SVG coordinates. Browser zoom remains untouched outside the map.
function camera(surface,v){
 const svg=surface.querySelector('.geo47'),group=svg.querySelector('.view47'),scale=surface.querySelector('output');
 const state=v.camera,contacts=new Map();
 let moved=false,blockClick=false;
 const position=(x,y)=>{
   const m=svg.getScreenCTM().inverse();
   return new DOMPoint(x,y).matrixTransform(m);
 };
 function draw(){
   state.zoom=clamp(state.zoom,1,6);
   const limit=state.zoom-1;
   state.x=clamp(state.x,-500*limit,500*limit);state.y=clamp(state.y,-320*limit,320*limit);
   group.setAttribute('transform',`translate(${500+state.x} ${320+state.y}) scale(${state.zoom}) translate(-500 -320)`);
   scale.textContent=round(state.zoom*100)+'%';
 }
 function zoom(factor,pos={x:500,y:320}){
   const next=clamp(state.zoom*factor,1,6),ratio=next/state.zoom;
   state.x=(pos.x-500)*(1-ratio)+state.x*ratio;
   state.y=(pos.y-320)*(1-ratio)+state.y*ratio;
   state.zoom=next;draw();
 }
 const fit=()=>{Object.assign(state,resetCamera());draw()};
 for(const [a,name,fn] of [['plus','Zoom in',()=>zoom(1.35)],['minus','Zoom out',()=>zoom(1/1.35)],['fit','Fit map',fit]]){
   const el=surface.querySelector('[data-atlas="'+a+'"]');
   el.setAttribute('aria-label',name);el.onclick=e=>{e.stopPropagation();fn()};
 }
 surface.addEventListener('wheel',e=>{
   if(e.target.closest('.nav47'))return;
   e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?24:1),-180,180)*.002),position(e.clientX,e.clientY));
 },{passive:false});
 surface.onpointerdown=e=>{
   if(e.target.closest('.nav47')||e.button!==0)return;
   if(!contacts.size){moved=false;blockClick=false}
   contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 };
 surface.onpointermove=e=>{
   const old=contacts.get(e.pointerId);
   if(!old)return;
   const other=[...contacts].find(([id])=>id!==e.pointerId)?.[1];
   if(!other&&!moved&&Math.hypot(e.clientX-old.x,e.clientY-old.y)<5)return;
   if(!moved)surface.classList.add('panning47');
   moved=true;
   surface.setPointerCapture(e.pointerId);
   const a=position(old.x,old.y),n=position(e.clientX,e.clientY);
   if(other){
     const gap=(x,y)=>Math.hypot(other.x-x,other.y-y);
     const anchor=position(other.x,other.y);
     zoom(gap(e.clientX,e.clientY)/max(1,gap(old.x,old.y)),anchor);
   }else {state.x+=n.x-a.x;state.y+=n.y-a.y;draw()}
   contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 };
 surface.onpointerup=surface.onpointercancel=e=>{
   if(!contacts.delete(e.pointerId))return;
   if(!contacts.size){surface.classList.remove('panning47');blockClick=moved}
 };
 surface.addEventListener('click',e=>{
   if(blockClick&&e.detail&&!e.target.closest('.nav47')){e.stopPropagation();e.preventDefault();blockClick=false}
 },true);
 surface.onkeydown=e=>{
   if(e.target.closest('button'))return;
   const a=e.target.closest('[data-atlas]');
   if(a&&['Enter',' '].includes(e.key)){e.preventDefault();a.dispatchEvent(new MouseEvent('click',{bubbles:true}));return}
   if(['+','='].includes(e.key))zoom(1.35);
   else if(e.key==='-')zoom(1/1.35);
   else if(e.key==='0')fit();
   else if(e.key.startsWith('Arrow')){
     state.x+=({ArrowLeft:64,ArrowRight:-64})[e.key]||0;
     state.y+=({ArrowUp:64,ArrowDown:-64})[e.key]||0;draw();
   }else return;
   e.preventDefault();
 };
 surface.addEventListener('focusin',e=>{
   if(e.target.closest('svg')&&e.target.matches(':focus-visible')&&state.zoom>1){
     const rect=e.target.getBoundingClientRect(),frame=surface.getBoundingClientRect();
     if(rect.left<frame.left||rect.right>frame.right||rect.top<frame.top||rect.bottom>frame.bottom)fit();
   }
 });
 draw();
}
function findPlace(node){
 const field=node.querySelector('[data-find47]'),options=node.querySelector('.found47');
 const places=[...states.map(s=>['state:'+s.id,s.name,'State · '+s.code,s.code]),...cities.map(c=>['town:'+c.id,c.name,states[c.state].name,''])];
 function match(){
   const norm=value=>value.trim().toLowerCase().replace(/[.,']/g,'').replace(/\s+/g,' ');
   const term=norm(field.value);
   const found=places.filter(([key,n,scope,code])=>{
     if(code)return norm(n).includes(term)||norm(code)===term;
     const city=cities[key.slice(5)],short=states[city.state].code,base=n.split(',')[0];
     return [n,base+' '+scope,base+' '+short].some(a=>norm(a).includes(term));
   })
    .sort((a,b)=>{
      const score=x=>norm(x[1])===term?3:norm(x[3])===term?2:norm(x[1]).startsWith(term)?1:0;
      return score(b)-score(a);
    }).slice(0,8);
   options.innerHTML=found.map(([key,name,scope])=>step(key,name+'<small>'+scope+'</small>')).join('')||'<p>No place matches.</p>';
   options.hidden=!term;
 }
 field.oninput=field.onfocus=match;
 field.parentElement.onfocusout=e=>{if(!field.parentElement.contains(e.relatedTarget))options.hidden=true};
 field.parentElement.onkeydown=e=>{
   const buttons=[...options.querySelectorAll('button')];
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();field.value='';options.hidden=true;field.focus()}
   if(e.key==='Enter'&&e.target===field&&!options.hidden){e.preventDefault();buttons[0]?.click()}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     e.preventDefault();
     const at=buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
     (at<0?field:buttons[at])?.focus();
   }
 };
}
function bind(host,g,b,p,v,controls){
 const node=host.querySelector('.atlas47');
 const {closed,render,change,local,select}=controls;
 const update=(patch)=>{
   if(closed)return;
   const next={...p,...patch};
   const error=N.validate(g,b,next);
   if(error&&!Object.keys(patch).some(k=>patch[k]===undefined)){
     toast(error);return;
   }
   const before=node?.querySelector('.atlasInfo47')?.scrollTop||0;
   change(patch);
   if(before&&node){
     const inspector=host.querySelector('.atlasInfo47');
     if(inspector)inspector.scrollTop=before;
   }
 };
 function nation(key,value){
   const x={...p.nation,[key]:value};
   if(N.config(b)[key]===value)delete x[key];
   update({nation:valid(x)});
 }
 function region(key,value){
   const i=states[v.state].region,prior=N.instructions(b,{},i),map={...p.regions},edit={...map[i],[key]:value};
   if(value===prior[key])delete edit[key];
   if(valid(edit))map[i]=edit;else delete map[i];
   update({regions:valid(map)});
 }
 for(const el of host.querySelectorAll('[data-nation]')){
   el.disabled=closed;
   el.onclick=()=>{
     const val=el.dataset.value;
     if(el.dataset.nation==='Manager authority')region('mode',val);
     else nation(el.dataset.nation==='Where to issue'?'reach':'advert',val);
   };
 }
 for(const el of host.querySelectorAll('[data-region47="target"]')){
   el.disabled=closed;
   el.onchange=()=>nation('region',+el.value);
 }
 for(const el of host.querySelectorAll('[data-right48]')){
   if(closed)el.disabled=true;
   el.onclick=()=>{
     const [brand,side,tier]=el.dataset.right48.split(':'),rights=[...(p.rights||[])],at=rights.findIndex(o=>o.brand===+brand&&o.side===side);
     const o={brand:+brand,side,tier};
     if(at<0)rights.push(o);else rights.splice(at,1,...(rights[at].tier===tier?[]:[o]));
     update({rights:rights.length?rights:undefined});
   };
 }
 if(!node)return;
 const aside=node.querySelector('.atlasInfo47');
 function draw(next,focus=false){
   const scroll=aside.scrollTop;
   render();
   const dest=host.querySelector('.atlasInfo47');
   if(dest){
     if(next)dest.scrollTop=0;else dest.scrollTop=scroll;
     if(focus){
       dest.focus({preventScroll:true});
     }
   }
 }
 camera(node.querySelector('.pan47'),v);
 findPlace(node);
 for(const el of node.querySelectorAll('[data-reg47]')){
   el.disabled=closed;
   el.onchange=()=>{
     if(!el.reportValidity()||!Number.isSafeInteger(el.valueAsNumber)){el.value=el.defaultValue;return}
     region(el.dataset.reg47,el.valueAsNumber);
   };
 }
 for(const el of node.querySelectorAll('[data-region47="brand"],[data-region47="district"]'))el.onchange=()=>{
   if(el.dataset.region47==='brand'){
     v.state=regions[+el.value].states[0].id;v.town=states[v.state].cities[0].id;v.level='state';v.camera=resetCamera();
   }else v.part=+el.value;
   draw(false);
 };
 if(closed)for(const el of node.querySelectorAll('[data-atlas^="move:"],[data-atlas^="bid:"]'))el.disabled=true;
 node.onclick=e=>{
   const target=e.target.closest('[data-atlas]');if(!target||target.disabled)return;
   const [action,id,k]=target.dataset.atlas.split(':');
   let focus=false;
   switch(action){
    case 'country':goto(v,'country');break;
    case 'state':
     if(b&&v.level==='country'&&v.layer==='rules'){
       v.state=+id;v.town=states[id].cities[0].id;v.opsRegion=states[id].region;v.side='market';focus=true;
     }else goto(v,'state',+id);
     break;
    case 'explore':goto(v,'state',+id);break;
    case 'home':goto(v,'state',N.hometown(g.opts).state);v.town=N.hometown(g.opts).id;break;
    case 'town':goto(v,b?'city':'state',b?+id:cities[id].state);v.town=+id;v.state=cities[id].state;v.part=0;focus=!b;break;
    case 'site':goto(v,'city',N.cityFor(+id).id);v.part=+id%6;break;
    case 'district':v.side='market';v.part=+id;focus=true;break;
    case 'select':return select(v.town);
    case 'layer':v.side='market';v.layer=id;break;
    case 'local':return local(id);
    case 'back':v.side='market';break;
    case 'deal':goto(v,'state',regions[id].states[0].id);v.side='deals';focus=true;break;
    case 'manager':case 'ads':case 'ledger':case 'deals':v.side=v.side===action?'market':action;focus=true;break;
    case 'move':{
      const o={type:id,site:+k},list=[...(p.network||[])],at=list.findIndex(t=>t.site===o.site&&t.type===id);
      if(at<0)list.push(o);else list.splice(at,1);
      const error=Econ.validate(g,b,{...p,network:list});
      if(at<0&&error)return toast(error);
      return update({network:list.length?list:undefined});
    }
    case 'bid':{
      const brand=states[v.state].region,rights=[...(p.rights||[])],at=rights.findIndex(o=>o.brand===brand&&o.side===id);
      const o={brand,side:id,tier:k};
      if(at<0)rights.push(o);else rights.splice(at,1,...(rights[at].tier===k?[]:[o]));
      return update({rights:rights.length?rights:undefined});
    }
    default:return;
   }
   draw(true,focus);
   const focusTarget=host.querySelector('.atlas47 .pan47');
   if(!focus&&focusTarget){
     focusTarget.focus({preventScroll:true});
     if(e.detail===0||target.closest('.atlasInfo47'))focusTarget.closest('.atlasBoard47').scrollIntoView({block:'nearest'});
   }
 };
}
function choose(box,s,select){
 const g=world(s);setupView=initial(s);
 const renderChooser=()=>{
   const target=box.querySelector('#choose47');
   target.innerHTML=render(g,null,{},setupView);
   bind(target,g,null,{},setupView,{select,render:renderChooser});
 };
 renderChooser();
}
return {reachPick,brands,poster,opening,choose,render,current,snapshot,restore,reset,jump,cards,nationalFees,merchant,bind};
};
