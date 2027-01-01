(function(){
'use strict';
const {min,max,round}=Math,{esc,cash,signed,btn,jump,panel,table,metrics,grid,field,pick}=WorldUI;
const desk=Bids49;
function board(g,b,p,s){
 const kind=Object.hasOwn(desk.kinds,s.category)?s.category:'company';
 const all=desk.offers(g,b,p),rule=desk.rule(b,p,kind);
 const count=k=>all.filter(o=>o.kind===k).length;
 const order=['company','invite','project','civic','failure','app','portfolio','processing','practice','institution','syndicate','rights'];
 const tabs=Object.entries(desk.kinds).sort(([a],[b])=>order.indexOf(a)-order.indexOf(b)).map(([k,t])=>btn('desk.kind.'+k,t+' · '+count(k),k===kind)).join('');
 const auto=desk.propose(g,b,p,'auto'),sug=desk.propose(g,b,p,'suggest');
 const total=all.reduce((a,o)=>a+(desk.current(auto,o)?desk.cost(o,desk.current(auto,o)):0),0);
 const pending=all.filter(o=>desk.current(sug,o)&&!desk.current(p,o)).length;
 const existing=rule.mode==='manager'?'New offers follow Company policies. Select a desk rule here to replace that delegation for this category.':Object.hasOwn(desk.choices(kind),'manager')?'This desk rule controls new bids. Existing contracts follow your renewal policy.':'';
 const rows=all.filter(o=>o.kind===kind).map(o=>{
   const v=desk.current(p,o),t=v||desk.current(auto,o)||desk.defaults(o),key='desk.term.'+o.id+'.';
   const terms=o.bid?o.bid.service==='loan'?field(key+'rate','APR %',t.rate??b.policy.loanRate,1,22,.01)+field(key+'amount','Loan $',t.amount,1,o.cost):pick(key+'price','Price',t.price||'standard',{value:'Value',standard:'Standard',premium:'Premium'}):
     o.opportunity?'One invitation per month':field(key+'price',o.label||'Offer $',t.price,o.price,1e10)+(o.fields||[]).map(([k,label,lo,hi,step])=>field(key+k,label,t[k],lo,hi,step)).join('');
   let value=o.value,odds=o.odds;
   if(o.bid){
     const c=g.companies.find(z=>z.id===o.bid.company);
     const q=Econ.control(b,p);
     value=o.bid.service==='loan'?Street.quote(t.amount,t.rate??q.loanRate,q.depositRate,c.risk).net:Street.serviceValue(b,c,o.bid.service,t.price||'standard',p).net;
   }else if(o.kind==='project'||o.kind==='syndicate'){
     value=round(o.cost*(t.share/100)*(t.rate-Econ.control(b,p).depositRate)/1200);
   }
   if(!o.bid&&!o.opportunity)odds=round(World49.bound(odds+min(24,20*(t.price-o.price)/max(5000,o.price))+(o.rank?.(t)||0)-(o.rank?.(desk.defaults(o))||0),1,99));
   const status=v?'In draft':desk.current(auto,o)?'Automatic':desk.current(sug,o)?'Suggested':'';
   return ['<b>'+esc(o.name)+'</b><small>'+esc(o.detail)+'</small>','<div class="terms49">'+terms+'</div>',odds+'%',cash(desk.cost(o,t)),signed(value)+'<small>'+esc(o.period||'per month')+'</small>',btn('desk.bid.'+o.id,v?'Remove':'Bid',!!v,!!o.blocked&&!v)+'<small>'+esc(o.blocked||status)+'</small>'];
 });
 return '<div class="headline49"><div><div class="upper">Bid desk / Month '+g.month+'</div><h2>'+cash(total)+' in bid commitments</h2><p>Cash over reserve '+cash(b.cash-Econ.ratioReserve(b,b.policy))+' · Includes automatic desk offers. Edit a term to draft a bid.</p></div><div class="stack">'+(pending?btn('desk.suggest','Add '+pending+' suggested bid'+(pending===1?'':'s')):'')+btn('desk.fill','Fill in this month for me')+'</div></div>'+
 '<div class="chiprow">'+tabs+'</div>'+
 panel(desk.kinds[kind],'<div class="controls49">'+pick('desk.rule.'+kind+'.mode','Standing rule',rule.mode,desk.choices(kind))+field('desk.rule.'+kind+'.budget','Category limit $',rule.budget,0,1e11)+field('desk.rule.'+kind+'.minimum','Minimum return $',rule.minimum,0,1e8)+field('desk.rule.'+kind+'.odds','Minimum odds %',rule.odds,0,100)+field('desk.total','All bids $',desk.budget(b,p),0,1e11)+'</div>'+
 (rows.length?table(['Opportunity','Your terms','Est. odds','Cash','Est. return','Action'],rows):'<p class="hint">No open offers in this category this month. Your standing rule will apply when a new offer appears.</p>'),
 existing+' Limits apply to desk automation and Fill. Odds are estimates. Eligibility and available funds can change before settlement.');
}
function handler({g,b,p,s,path,value,draft={},update,change,render}){
 const [op,k,name]=path;
 if(op==='kind'){s.category=k;return render()}
 if(op==='total')return update({...draft,total:value});
 if(op==='rule')return update({...draft,rules:{...draft.rules,[k]:{...draft.rules?.[k],[name]:value}}});
 let q;
 if(op==='fill'||op==='suggest')q=desk.propose(g,b,p,op);
 else{
   const o=desk.offers(g,b,p).find(x=>x.id===k);
   if(!o)return;
   const prev=desk.current(p,o),t=prev||desk.defaults(o);
   q=desk.put(p,o,op==='term'?{...t,[name]:value}:prev?null:t);
 }
 const issue=Econ.validate(g,b,q);
 if(issue){render();return UI.toast(issue)}
 if(q===p)return UI.toast('No additional offers fit these limits.');
 change({bids:q.bids,opportunity:q.opportunity,world:q.world});
}
function warnings(g,b,p){
 const w=g.world,e=w.event,level=Events49.risks(g);
 const title=e?Events49.deck[e.id][0]:'Risk outlook';
 const note=e?e.phase+' · '+e.left+' months remaining · '+Events49.deck[e.id][e.phase==='impact'?2:3]:w.cooldown?'The last national crisis is still unwinding.':'Estimated chance of a new national crisis next month.';
 const stop=Events49.attention(g,g.privateSeat||'p0');
 const skip=g.opts.mode==='solo'&&!g.over?(Object.keys(p).length?'<p>Close or clear this draft before skipping ahead.</p>':stop?'<p>'+esc(stop)+'</p>':jump('skip49','Skip up to 12 months')):'';
 return panel(title,metrics([['National risk',(World49.sum(level,v=>v.chance)*100).toFixed(2)+'%'],['Events',g.opts.events],['Trust in your bank',b.trust+'/100'],['Tension',w.tension+'/100']])+
 table(['Event','Warning signs','Next month'],level.map(v=>[esc(v.name),esc(v.cause),(100*v.chance).toFixed(2)+'%']))+
 '<div class="chiprow">'+btn('tab.world.safety','Protect your bank')+skip+'</div><small>Solo play stops for risk warnings, staff decisions, board questions, suggested bids and bank failures. Standing instructions continue.</small>',note);
}
function safety(g,b,p){
 const x=b.private.world,v=p.world?.safety||{},q=Recovery.quote(g,b),r=x.rescue;
 const action=r?'repay':'rescue',reason=World49.validate(g,b,{...p,world:{safety:{action}}});
 const relief=v.relief??x.settings.relief;
 const live=g.banks.filter(z=>z.active).sort((a,b)=>b.trust-a.trust);
 return grid(panel('Funding and recovery',metrics([['Collateral credit',cash(q.available)],['Borrowing rate',q.rate+'%'],['Public capital',cash(r||0)],['Bonds at market',cash(Treasury.shock(g,b).value)]])+
 '<p>Borrow against loans and bonds through Treasury. Sell a portfolio, issue shares or offer your bank for sale under Ownership.</p><div class="chiprow">'+jump('pane:treasury','Treasury')+jump('page:board','Ownership')+'</div>'+
 '<h3>Public support</h3><p>Accepting public capital suspends dividends, freezes pay and requires at least 20% community lending. The monthly charge is 0.6% of outstanding support.</p>'+
 '<div class="chiprow">'+btn('safety.'+action,(v.action===action?'Cancel draft':r?'Repay '+cash(r):'Request '+cash(Events49.support(b))),v.action===action,!!reason)+btn('safety.relief',relief?'Emergency loans on':'Offer emergency loans',relief)+'</div>'+
 '<small>'+esc(reason||'Each emergency borrower uses $2,000 of lending room and pays a $380 public program fee during a crisis.')+'</small>'),
 panel('Bank trust',table(['Bank','Trust','Withdrawal pressure'],live.map(z=>[esc(z.name),z.trust+'/100',z.receivership?'In resolution':z.trust<42?'All savers':z.trust<51?'Regional accounts':z.trust<58?'Small firms':z.trust<67?'Large balances':'Stable'])),
 'Trust follows capital, cash, losses and recent news. Large uninsured balances react first.'));
}
WorldUI.add('world','risks','Risks & events',warnings);
WorldUI.add('world','safety','Bank trust & rescue',safety);
WorldUI.add('bids','book','Open bids',board);
WorldUI.add('bids','history','Results',(g,b)=>panel('Recent bid decisions',g.history.slice(-6).reverse().map(h=>'<h4>Month '+h.month+'</h4>'+h.events.filter(e=>e.kind==='deal'||e.kind==='board').slice(-18).map(e=>'<p>'+esc(e.text)+'</p>').join('')).join('')));
WorldUI.feature('desk','Bid desk','bids','book',handler,'Set a rule for each kind of business. Fill drafts affordable offers for your review. Manual bids stay in your plan. A failure opens a one-month auction for the bank and its parts.');
WorldUI.feature('safety','Bank trust and rescue','world','safety',({path,draft={},update,b})=>{
 const [k]=path;
 update(k==='relief'?{...draft,relief:!(draft.relief??b.private.world.settings.relief)}:{...draft,action:draft.action===k?'none':k});
},'Watch public warnings in World. Trouble can spread from other banks. Rebuild liquidity or seek public capital before three distress warnings. Emergency loans earn fees and help struggling employers.');
})();
