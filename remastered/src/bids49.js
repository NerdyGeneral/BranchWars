/* Companies and invitations still clear in their original auctions. Larger
   contracts have one set of terms which is rechecked against actual room. */
(function(root){
'use strict';
const {max,min,round,floor}=Math,{plain,within,bound,sum,money}=World49;
const kinds={company:'Companies',invite:'Invitations',failure:'Failed banks'},sources=[];
const modes={manual:'I decide',suggest:'Suggest only',auto:'Act within limits'};
const choices=k=>['company','invite'].includes(k)?{manager:'Use company policies',...modes}:modes;
const base={mode:'manual',budget:300000,minimum:0,odds:20};
function register(id,name,list,check,award){kinds[id]=name;sources.push({id,list,check,award})}
function rule(b,p,k){
 return {...base,...(Object.hasOwn(choices(k),'manager')?{mode:'manager'}:{}),...b.private.world.settings.desk?.[k],...p.world?.desk?.rules?.[k]};
}
function offers(g,b,p={},only=''){
 const result=[],active=g.banks.filter(z=>z.active).length;
 const odds=round(bound(62+(b.rep-65)*.5-active*4,12,88));
 if(!only||only==='company')for(const c of g.companies)if(c.status!=='Closed'){
   for(const service of ['loan','deposit','merchant','payroll','treasury']){
     const loan=service==='loan';
     if(loan?!c.request:c[service]&&c.due>g.month)continue;
     if(service==='treasury'&&(!g.opts.advanced||Products.options(b,p).business!=='treasury'))continue;
     const rate=loan?Street.offerRate(g,b,c,p):0,price='standard';
     const value=loan?Street.quote(c.request,rate,Econ.control(b,p).depositRate,c.risk).net:Street.serviceValue(b,c,service,price,p).net;
     result.push({id:'co-'+c.id+'-'+service,kind:'company',name:c.name+' · '+service,odds:bound(odds+(c.deposit===b.id?10:0),5,95),
       cost:loan?c.request:0,value,detail:loan?'Request '+money(c.request)+' · risk '+c.risk:service==='deposit'?'Fee less interest paid':'Monthly service fee',bid:{company:c.id,service,...(loan?{rate,amount:c.request,term:36}:{price})}});
   }
 }
 if(!only||only==='invite')for(const o of Opportunities.offers(g))result.push({id:'in-'+o.d.id,kind:'invite',name:o.name,detail:o.d.name+' · '+(o.kind==='loyalty'?o.value+' loyalty':money(o.value)+' '+o.kind),
   odds:round(bound(30+Opportunities.score(b,o,p).power*1.6,12,93)),cost:o.kind==='loan'?o.value:0,value:o.fee,period:'one time',opportunity:o.d.id,blocked:Opportunities.shortage(g,b,o,p)});
 if(!only||only==='failure'||only==='contracts')for(const z of g.banks)if(z.active&&z!==b&&z.receivership){
   for(const asset of z.receivership.lots){
     const price=asset.min;
     result.push({id:'res-'+z.id+'-'+asset.key,kind:'failure',name:z.name+' · '+asset.label,target:z.id,lot:asset.lot,
       cost:asset.face,price,odds,value:round(asset.value*.003),detail:'Book '+money(asset.value)+' · reserve '+money(price)});
   }
 }
 for(const src of sources)if(!only||only===src.id||only==='contracts')for(const item of src.list(g,b,p))result.push({odds,cost:0,price:0,...item,kind:src.id});
 return result;
}
const matches=(a,b)=>a.company===b.company&&a.service===b.service;
function current(p,o){
 if(o.bid)return p.bids?.find(a=>matches(a,o.bid));
 if(o.opportunity)return p.opportunity===o.opportunity?{}:null;
 return p.world?.desk?.offers?.[o.id];
}
function defaults(o){
 if(o.bid)return {...o.bid};
 if(o.opportunity)return {};
 return {price:o.price,...o.terms};
}
function put(p,o,v){
 if(o.bid){
   const bids=(p.bids||[]).filter(a=>!matches(a,o.bid));
   if(v)bids.push(v);
   return {...p,bids};
 }
 if(o.opportunity){const q={...p};if(v)q.opportunity=o.opportunity;else delete q.opportunity;return q}
 const desk=p.world?.desk||{},offers={...desk.offers};
 if(v)offers[o.id]=v;else delete offers[o.id];
 return {...p,world:{...p.world,desk:{...desk,offers}}};
}
const cost=(o,v)=>o.kind==='company'?v.amount||0:round((o.cost||0)*(v.share??100)/100)+(v.price||0);
function check(g,b,o,v,p){
 if(!o||!plain(v,['price',...Object.keys(o.terms||{})])||!within(v.price,o.price,1e10))return 'The bid must meet the reserve for an open lot.';
 return sources.find(z=>z.id===o.kind)?.check?.(g,b,o,v,p)||o.blocked||'';
}
function validate(g,b,v,p){
 if(!plain(v,['rules','offers','total'])||v.total!==undefined&&!within(v.total,0,1e11))return 'Choose a valid total bid budget.';
 if(v.rules!==undefined){
   if(!plain(v.rules,Object.keys(kinds)))return 'Unknown bid category.';
   for(const [k,z] of Object.entries(v.rules)){
     const a=rule(b,p,k);
     if(!plain(z,Object.keys(base))||!Object.hasOwn(choices(k),a.mode)||!within(a.budget,0,1e11)||!within(a.minimum,0,1e8)||!within(a.odds,0,100))return 'Check the bid limits.';
   }
 }
 if(v.offers===undefined)return '';
 if(!World49.plain(v.offers,Object.keys(v.offers||{}))||Object.keys(v.offers).length>100)return 'Check your list of bids.';
 const list=new Map(offers(g,b,p,'contracts').map(o=>[o.id,o]));
 let required=0;
 for(const [id,t] of Object.entries(v.offers)){
   const o=list.get(id);
   if(!o||o.bid||o.opportunity)return 'This offer is no longer available.';
   const e=check(g,b,o,t,p);if(e)return e;
   required+=cost(o,t);
 }
 return required>max(0,b.cash-Econ.ratioReserve(b,Econ.control(b,p))-Econ.moneyCost(b,p)-sum(p.bids||[],v=>v.amount||0))?'Bids exceed unreserved cash. Reduce your offers.':'';
}
const budget=(b,p)=>p.world?.desk?.total??b.private.world.settings.total??750000;
function propose(g,b,p,mode='auto'){
 if(p.hold)return p;
 const automated=mode==='ai',fill=mode==='fill';
 if(!automated&&!fill&&!Object.keys(kinds).some(k=>rule(b,p,k).mode===mode))return p;
 let q=p,spent=0,groups={},count=0;
 const list=offers(g,b,p,automated&&!p.bids?.length&&!p.opportunity?'contracts':'');
 for(const o of list){
   const a=current(p,o);if(!a)continue;
   spent+=cost(o,a);groups[o.kind]=(groups[o.kind]||0)+cost(o,a);
 }
 for(const o of list.sort((a,b)=>b.value*b.odds-a.value*a.odds)){
   const k=o.kind,r=rule(b,p,k);
   if(!fill&&!automated&&r.mode!==mode||current(q,o)||o.blocked||o.opportunity&&q.opportunity)continue;
   if(automated&&(k==='company'||k==='invite'))continue;
   const t=defaults(o),amount=cost(o,t);
   if(spent+amount>budget(b,p)||amount+(groups[k]||0)>r.budget||o.value<r.minimum||o.odds<r.odds)continue;
   if(automated&&(b.distress||b.trust<49||b.cash-Econ.ratioReserve(b,b.policy)<amount*3||b.profit<amount*.06))continue;
   const next=put(q,o,t);
   if(Econ.validate(g,b,next))continue;
   q=next;spent+=amount;groups[k]=(groups[k]||0)+amount;
   if(automated&&++count>=2)break;
 }
 return q;
}
function prepare(g,b,x,v){
 if(v?.total!==undefined)x.settings.total=v.total;
 for(const [k,r] of Object.entries(v?.rules||{}))x.settings.desk[k]={...x.settings.desk[k],...r};
 x.tenders=v?.offers||{};x.awards=[];
}
function settle(g,banks,ctx){
 const pool=new Map(),capacity=new Map();
 for(const b of banks){
   const x=b.private.world;
   capacity.set(b,max(0,min(Econ.nationalRoom(g,b).cash,Econ.nationalRoom(g,b).capital)));
   if(!Object.keys(x.tenders||{}).length)continue;
   const list=offers(g,b,{},'contracts');
   for(const [id,t] of Object.entries(x.tenders)){
     const o=list.find(z=>z.id===id);
     if(!o||check(g,b,o,t,{})){ctx.log('Bid '+id+' lapsed after eligibility changed.',b.id,'deal');continue}
     if(o.kind==='failure')continue;
     const score=o.odds+(o.kind==='project'&&b.private.world.leadership.act==='bribe'?32:0)+min(24,20*(t.price-o.price)/max(5000,o.price))+(o.rank?.(t)||0)+ctx.rng()*20;
     if(!pool.has(id))pool.set(id,[]);
     pool.get(id).push({o,t,b,score});
   }
 }
 for(const group of pool.values()){
   const order=group.sort((a,b)=>b.score-a.score||a.b.id.localeCompare(b.b.id));
   let remaining=100;
   for(const {o,t,b,score} of order){
     const share=min(remaining,t.share??100),amount=cost(o,t);
     if(!share||amount>capacity.get(b)||score<35){
       ctx.log(o.name+' lost · '+(!share?'another bank offered better terms.':amount>capacity.get(b)?'funding room fell below your bid.':'the client wanted stronger terms.'),b.id,'deal');continue;
     }
     const award=sources.find(z=>z.id===o.kind).award(g,b,o,t,share,ctx);
     if(!award)continue;
     b.private.world.awards.push({id:o.id,kind:o.kind,price:t.price,...award});
     capacity.set(b,capacity.get(b)-amount);remaining-=share;
     ctx.log(o.name+' won · '+share+'% at '+money(t.price)+' upfront. Your terms and trust cleared the competing offers.',b.id,'deal');
   }
 }
}
function receive(g,s,ctx){
 Events49.failure(g,s,ctx);
 const lots=[{key:'whole',label:'Whole bank',lot:{type:'bank'},value:max(0,s.equity),face:0,min:max(1000,round(s.equity*.05))}];
 for(const d of g.districts)for(const type of ['loans','deposits','branch']){
   const lot={type,district:d.id},q=Econ.quote(g,s.id,lot);
   if(q)lots.push({key:d.id+type,label:d.name+' '+type,lot:{...lot,...(q.site?{site:q.site}:{})},value:q.value,face:type==='loans'?q.value:0,min:max(500,round(q.value*.001))});
 }
 s.receivership={month:g.month,lots};ctx.log(s.name+' is open for bids until the next close. Buy the bank or individual portfolios on the Bid desk.',null,'risk');
}
function resolve(g,s,ctx,transfer,canBuy){
 const bids=[];
 for(const b of g.banks)if(b.active&&!b.receivership&&b.distress<3)for(const l of s.receivership.lots){
   const v=b.private.world?.tenders?.['res-'+s.id+'-'+l.key];
   if(v&&canBuy(g,b,s,l.lot,v.price))bids.push({b,l,price:v.price});
 }
 bids.sort((a,b)=>b.price-a.price||a.b.id.localeCompare(b.b.id));
 const whole=bids.find(z=>z.l.key==='whole'),parts=bids.filter((z,i)=>z.l.key!=='whole'&&bids.findIndex(t=>t.l===z.l)===i);
 const buy=whole&&whole.price>=sum(parts,t=>t.price);
 if(!buy)for(const {b,l,price} of parts)transfer(g,s,b,l.lot,price,ctx);
 for(const z of bids)if(buy?z!==whole:!parts.includes(z))ctx.log(s.name+' · another resolution bid returned more to depositors.',z.b.id,'deal');
 return buy?whole:null;
}
root.Bids49={register,kinds,modes,choices,rule,offers,current,defaults,put,cost,check,propose,budget,settle,receive,resolve};
World49.register({id:'desk',init(g,b,x){x.settings.desk??={}},validate,prepare,
 quote(g,b){return {overhead:sum(b.private.world.awards||[],a=>a.price)}},
 commit(g,b){b.private.world.awards=[]},
 ai(g,b,p){return propose(g,b,p,'ai')}});
})(globalThis);
