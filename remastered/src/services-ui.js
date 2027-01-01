(function(){
'use strict';
const {btn,field,cash,metrics,signed,panel,table,grid,jump,esc,num}=WorldUI;
const {catalog,specialists,groups,config,need,pools,available}=Services49;
function services(g,b,p,s){
 const q=config(b,p),r=Econ.forecast(g,b,p).national.connected.book.services,market=pools(g,b),k=s.serviceGroup||'families',t=groups[k];
 const tabs=Object.entries(groups).map(([id,[label]])=>btn('services.view.'+id,label,id===k)).join('');
 const rows=t[1].map(key=>{
   const [name,pool,team,n,size,rate,risk,cost]=catalog[key],line=r.lines[key],on=q.lines[key];
   const price=size?cash(size)+' at Fed + '+rate+'%':cash(rate)+' per client';
   const limit=pool==='software'&&!market[pool]?'Reach 58 digital or complete national research':line?.limit||specialists[team][0];
   return ['<b>'+name+'</b><small>'+price+' · '+cash(cost)+' cost each</small>',market[pool],(line?.units||0)+' / '+(line?.cap||0)+'<small>'+esc(limit)+'</small>',cash(line?.balance||0),(risk*100).toFixed(2)+'%',signed(line?.net||0),btn('services.line.'+key,on?'On':'Off',on)];
 });
 return panel('Loans and services',metrics([['Loans',cash(r.loans)],['Operating deposits',cash(r.deposits)],['Specialist pay',cash(r.payroll)],['Net including payroll',signed(r.fees+r.interest-r.losses-r.overhead)]])+
 '<div class="chiprow">'+tabs+'</div>'+table(['Product','Eligible','Served / limit','Balance','Base risk','Net¹','Offer'],rows)+
 '<p class="sub49">¹ Before specialist pay. Risk is the monthly base loss or incident rate. New loans earn interest from next month. Turning a line off stops new sales and existing loans run down.</p>'+
 '<div class="chiprow">'+btn('tab.services.underwriting','Assign specialists')+btn('tender.syndicate','Share a large loan')+btn('tab.services.mortgages','Mortgage market')+'</div>',
 k==='banks'?'Contracts start at the next close. A failure costs three months of fees. A software license needs 58 digital capability or a completed national research project.':k==='towns'?'Holding public contracts or funding city projects opens additional client relationships. Payroll reaches new cardholders.':'Customer demand comes from your mortgages, branches, companies, firms and private investors.');
}
function underwriters(g,b,p){
 const q=config(b,p),r=Econ.forecast(g,b,p).national.connected.book.services;
 const impact={home:'Loan quality, escrow and servicing',business:'Firms, public contracts and bank clients',cards:'350 additional card reviews per person',insurance:'Better policy selection',adjusters:'Lower claim and storm losses'};
 const rows=Object.entries(specialists).map(([k,[name,w]])=>{
   const z=q.teams[k]||{count:0,auto:false};
   return ['<b>'+name+'</b><small>'+impact[k]+'</small>',cash(w),need(b,k,q.lines),field('services.count.'+k,z.auto?'Limit':'Positions',z.count,0,2000),btn('services.auto.'+k,z.auto?'Automatic':'Manual',z.auto),r.teams[k]];
 });
 return panel('Specialist staffing',table(['Team','Pay each','Suggested','Staffing','Rule','Planned'],rows)+'<div class="chiprow">'+btn('tab.services.lending','Review services')+jump('pane:cards','Card demand')+jump('pane:insurance','Insurance risk')+'</div>',
 'Hiring costs $2,400 per position plus monthly pay. Automatic staffing responds to workload up to your limit. A limit of zero keeps the team closed. The service teams divide their time among enabled lines.');
}
function mortgages(g,b,p){
 const q=config(b,p),r=Econ.forecast(g,b,p).national.connected.book.services,limit=available(g,b);
 return grid(panel('Sell home mortgages',metrics([['Eligible principal',cash(limit)],['Est. proceeds',cash(r.sold+r.premium)],['Gain or loss',signed(r.premium)]])+
 '<div class="controls49">'+field('services.sell','Principal to sell $',q.sell,0,limit)+btn('services.quarter','Sell 25%')+btn('services.clear','Clear sale')+'</div>',
 'This one-time sale removes performing home mortgage principal and its future interest. Sale price follows existing loan coupons, current rates and market conditions. Late balances stay here.'),
 panel('Mortgage servicing',metrics([['Principal serviced',cash(r.serviced)],['Monthly fees',cash(r.serviceFee)]])+
 (r.rights.length?table(['Principal','Last month'],r.rights.map(t=>[cash(t.amount),t.until-1])):'<p>No pools under contract.</p>')+
 '<div class="chiprow">'+btn('tender.rights','Bid for servicing rights')+btn('tab.services.underwriting','Staff the home team')+'</div>',
 'Collect 32 basis points annually on declining principal for two years. Service each pool with one home underwriter or pay outside processing costs.'));
}
WorldUI.add('services','lending','Loans & services',services);
WorldUI.add('services','underwriting','Specialists',underwriters);
WorldUI.add('services','mortgages','Mortgages',mortgages);
WorldUI.feature('services','Loans, servicing and specialists','services','lending',({g,b,p,path,s,render,update,draft={},value})=>{
 const [op,k]=path,q=config(b,p);
 if(op==='view'){s.serviceGroup=k;return render()}
 if(op==='line')return update({...draft,lines:{...draft.lines,[k]:!q.lines[k]}});
 if(['count','auto'].includes(op)){
   const t=q.teams[k]||{count:0,auto:false};
   return update({...draft,teams:{...draft.teams,[k]:{...t,[op]:op==='auto'?!t.auto:value}}});
 }
 update({...draft,sell:op==='quarter'?Math.floor(available(g,b)/4):op==='clear'?0:value});
},'Offer loans or services from existing customer pools. Split a large request with other banks or buy mortgage servicing rights at the Bid desk. Selling a mortgage releases funding and gives up future interest. Specialist staffing can respond automatically to demand.');
})();
