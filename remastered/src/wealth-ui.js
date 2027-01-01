(function(){
'use strict';
const {panel,grid,btn,jump,table,metrics,num,cash,signed,esc,field}=WorldUI;
const desc={junior:'Small accounts · $24m capacity each',senior:'Private clients · $95m capacity each',robo:'Reach household savers · $45m capacity',family:'High-net-worth clients · requires a senior',estates:'Keep family wealth with heirs',fund:'Actively managed · 24 bp annual revenue',etf:'Diversified index · 9 bp annual revenue',retain:'Prevent departures · per adviser'};
function view(g,b,p){
 const q=Wealth49.config(b,p),a=b.private.world.advisory,f=Econ.forecast(g,b,p).national,r=f.connected.book.advice;
 const rows=Object.entries(Wealth49.options).map(([k,[name,cost]])=>['<b>'+name+'</b><small>'+desc[k]+'</small>',cash(cost),
 typeof q[k]==='boolean'?btn('advice.'+k,q[k]?'On':'Off',q[k],k==='family'&&!q.senior&&!q.family):field('advice.'+k,'Target',q[k],0,2000)]);
 return panel('Wealth services',metrics([['Client assets',cash(f.wealth.assets)],['Team',r.junior+' junior · '+r.senior+' senior'],['Fund trend',(100*r.performance).toFixed(2)+'%'],['Wealth profit',signed(f.wealth.net)]])+
 (a.leaving?'<p class="hint">A '+esc(a.leaving)+' adviser plans to leave with clients. '+(q.retain?'Your plan retains the adviser.':'Enable retention before closing.')+'</p>':'')+
 '<div class="chiprow">'+btn('tender.practice','Buy an adviser practice')+btn('tender.institution','Bid for institutions')+jump('pane:investment','Wealth pricing')+'</div>',
 'Funds and contracts are part of your client assets. Their principal never becomes bank capital. New hires cost $2,800 each in addition to pay.')+
 grid(panel('Teams and offers',table(['Service','Monthly','Plan'],rows)),panel('Managed portfolios',table(['Book','Assets'],[['Managed fund',cash(r.fund)],['Index ETF',cash(r.etf)],['Institutional mandates',cash(r.institutional)],['Kept by heirs this month',cash(r.heirs)]]),
 'Strong returns attract new investments. Weak performance leads to withdrawals.')+
 panel('Institutional contracts',r.mandates.length?table(['Client','Managed','Fee','Last month'],r.mandates.map(m=>[esc(m.name),cash(m.assets),m.fee+' bp',m.until-1])):'<p>Win a pension or university mandate to manage its assets for 24 months.</p>'));
}
WorldUI.add('services','advice','Wealth services',view);
WorldUI.feature('advice','Additional wealth services','services','advice',({b,p,path,value,draft,update})=>{
 const k=path[0],q=Wealth49.config(b,p);
 update({...draft,[k]:value??!q[k],...(k==='senior'&&!value?{family:false}:{})});
},'Junior and senior advisers serve different clients. Retention protects households when a team member wants to leave. Automated portfolios reach small savers. Funds, ETFs, family offices and estates extend the existing book. Offer an annual fee in basis points on pension and endowment bids.');
})();
