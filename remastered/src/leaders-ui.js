(function(){
'use strict';
const {esc,btn,jump,panel,table,metrics,field,pick,signed,cash,grid}=WorldUI;
const {divisions,conduct,modes,rule}=People49;
const label=k=>Scale48.sectionNames[k];
function leaders(g,b,p){
 const h=b.private.world.leadership,d=p.world?.leaders||{},r=Econ.forecast(g,b,p).national.connected.book.leaders;
 const frozen=!!b.private.world.rescue||p.world?.safety?.action==='rescue';
 const notices=Object.entries(h.offers).map(([k,v])=>{
   const bidder=g.banks.find(z=>z.id===v.from)?.name||'A rival bank';
   const counter=d.raise?.[k]||0;
   const msg=frozen?'Public support freezes your pay decisions.':counter?'Your draft adds '+cash(counter)+' per month.':'You can raise pay before this month closes.';
   return '<div class="bullet49"><strong>'+esc(bidder)+' offered '+esc(v.name)+' an extra '+cash(v.raise)+'/month.</strong> '+esc(msg)+'</div>';
 }).join('');
 const rows=divisions.map(k=>{
   const z=h.heads[k],a=rule(b,p,k),offer=h.offers[k];
   const change=offer?'Offer · '+cash(offer.raise)+'/mo':z.request?'Wants '+cash(z.request)+' more per month':'';
   return ['<strong>'+esc(z.name)+'</strong><small>'+esc(label(k))+'</small><small>'+esc(change)+'</small>',
     z.skill+' / '+z.ambition,z.loyalty+' / '+z.honesty,
     field('leaders.raise.'+k,'Raise $/mo',d.raise?.[k]||0,0,5000,100)+'<small>Extra pay '+cash(z.salary)+'</small>',
     pick('leaders.mode.'+k,'Hiring',a.mode,modes),field('leaders.budget.'+k,'Limit $',a.budget,0,50000000),
     signed(r.gains[k]-r.expenses[k])];
 });
 return panel('Division leadership',notices+table(['Executive','Skill / ambition','Loyalty / honesty','Pay','Standing rule','Per month','Net effect'],rows)+
 '<p>Basic pay is included in overhead. Raises recur. A head may ask for more every six months. Low loyalty and high ambition raise the likelihood of accepting a rival offer.</p>'+
 '<div class="chiprow">'+jump('pane:managers','All managers')+btn('tab.people.recruit','Recruit from another bank')+jump('review','Review decisions')+'</div>',
 'Scores run from 0 to 100. Skill and loyalty affect fee income. A head can suggest or authorize a hire when demand rises. Limits include the first month of pay. Your manual staffing decisions take priority.');
}
function hire(g,b,p,s){
 const banks=g.banks.filter(z=>z.active&&z.id!==b.id&&z.executives),d=p.world?.leaders?.recruit;
 if(!banks.length)return panel('Recruitment','<p>No other active bank.</p>');
 const rival=banks.find(z=>z.id===(s.execBank||d?.bank))||banks[0];
 const rows=divisions.map(k=>[esc(label(k)),esc(rival.executives[k].name),rival.executives[k].strength,btn('leaders.recruit.'+k,d?.line===k&&d.bank===rival.id?'Withdraw':'Offer role',d?.line===k&&d.bank===rival.id)]);
 return panel('Recruit a division head','<div class="controls49">'+pick('leaders.bank','Bank',rival.id,Object.fromEntries(banks.map(z=>[z.id,z.name])))+
 field('leaders.amount','Extra pay $/mo',s.execPay??d?.raise??2400,500,5000,100)+'</div>'+table(['Role','Executive','Experience','Action'],rows)+
 (d?'<p>Offer drafted · '+esc(label(d.line))+' at '+cash(d.raise)+' above base pay.</p>':'')+
 '<p>The other bank has a month to counter. A successful recruit replaces your current head. A departing executive leaves an acting manager behind.</p>',
 'A search costs $4,000 even if the offer is declined. Salary begins only if the director joins. Other banks keep loyalty and pay private.');
}
function conductView(g,b,p){
 const h=b.private.world.leadership,d=p.world?.leaders||{};
 if(!g.opts.scandals)return panel('Conduct and oversight','<p>Scandals are disabled for this campaign. Enable executive scandals in Simulation when starting a 4.9 campaign.</p>');
 const r=Econ.forecast(g,b,p).national.connected.book.leaders;
 const project=Object.keys(p.world?.desk?.offers||{}).some(id=>id.startsWith('build-'));
 const rows=[['bribe','Pay $15,000 to influence a city project bid.','Requires a project bid in the draft.'],['insider','Earn an upfront fee of up to $30,000.','Put up to $250,000 at risk on an insider loan.'],['hide','Defer recognition of part of the loan losses.','Hidden charges come due when discovered.']];
 return panel('Conduct and oversight',metrics([['Open cases',h.cases.length],['Investigation',h.investigation?h.investigation+' mo':'None'],['Deferred losses',cash(h.hidden)],['Penalties due',cash(r.fine)]])+
 table(['Decision','Immediate effect','Exposure','Draft'],rows.map(([k,a,z])=>[conduct[k],a,z,btn('leaders.action.'+k,d.action===k?'Cancel':'Choose',d.action===k,d.action!==k&&!!(d.audit||h.investigation||h.fine||k==='bribe'&&!project||k==='insider'&&h.insider))]))+
 '<div class="chiprow">'+btn('tender.project','Project bids')+btn('leaders.audit','Disclose and review',d.audit,!!h.fine)+jump('pane:rules48','Examinations')+'</div>'+
 '<p>Disclosing costs $8,500 plus $20,000 for each unresolved case and recognizes deferred losses. An investigation can lead to fines, resignations, deposit flight and loss of trust.</p>',
 'Executives and rival banks face the same consequences. Honest leaders are more likely to report misconduct. Examiners can discover earlier decisions.');
}
WorldUI.add('people','heads','Division heads',leaders);
WorldUI.add('people','recruit','Recruitment',hire);
WorldUI.add('people','conduct','Conduct',conductView);
WorldUI.feature('leaders','Leadership','people','heads',({g,b,p,s,path,draft={},value,update,render})=>{
 const [op,k]=path;
 if(op==='bank'){s.execBank=value;return render()}
 if(op==='amount'){
   s.execPay=value;
   if(!draft.recruit)return render();
   return update({...draft,recruit:{...draft.recruit,raise:value}});
 }
 if(op==='raise')return update({...draft,raise:{...draft.raise,[k]:value}});
 if(op==='budget'||op==='mode')return update({...draft,rules:{...draft.rules,[k]:{...rule(b,p,k),[op]:value}}});
 const next={...draft};
 if(op==='recruit'){
   const bank=s.execBank||draft.recruit?.bank||g.banks.find(z=>z.active&&z.id!==b.id).id;
   if(next.recruit?.bank===bank&&next.recruit.line===k)delete next.recruit;
   else next.recruit={bank,line:k,raise:s.execPay??draft.recruit?.raise??2400};
 }else if(op==='action'){
   if(next.action===k)delete next.action;else next.action=k;
 }else if(op==='audit'){next.audit=!draft.audit;delete next.action}
 update(next);
},'A director can suggest or approve hiring within a spending limit. Review requests and offers before a rival hires your people. Scandals are optional. When enabled, pressure for short-term results can lead to investigations, fines and resignations.');
})();
