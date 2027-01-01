(function(){
'use strict';
const {esc,pick,metrics,signed,cash,table,panel,grid,jump}=WorldUI;
function view(g,b,p){
 const r=Econ.forecast(g,b,p).national.connected.book.international;
 const rows=Global49.routes.map(([name,bank],i)=>{
   const a=r.offices[i],f=g.world.foreign[i],old=b.private.world.routes[i],terms={...Global49.terms};
   if(old.age<6&&old.mode!=='office')delete terms.office;
   if(f.freeze)for(const k of Object.keys(terms))if(k!=='off'&&k!==old.mode)delete terms[k];
   const status=f.freeze?'Frozen · '+f.freeze+' mo':f.dispute?'Trade dispute · '+f.dispute+' mo':'Trading';
   return ['<strong>'+name+'</strong><small>'+bank+'</small>',f.index.toFixed(2)+'<small>'+status+'</small>',
     pick('international.'+i,'Access',a.mode,terms)+(a.mode==='partner'&&old.age<6?'<small>Office in '+(6-old.age)+' mo</small>':''),
     cash(a.payments),cash(a.loans),cash(a.deposits),signed(a.net)];
 });
 const exp=g.companies.filter(c=>c.exporter&&c.status!=='Closed'&&[c.deposit,c.payroll,c.merchant].includes(b.id)).map(c=>esc(c.name));
 return panel('International banking',metrics([['Payment fees',cash(r.fees)],['Interest',cash(r.interest)],['Setup this month',cash(r.setup)],['Expected net',signed(r.fees+r.interest-r.overhead-r.losses)]])+
 table(['Region and bank','Currency','Network','Payments','Trade loans','Deposits','Net'],rows),
 'Partner access costs $7,000 and $560 monthly. After six months an office costs $95,000 and $3,600 monthly. Offices reach more customers and keep more fees.')+
 grid(panel('Who earns the fees',table(['Business','Monthly fees'],Object.entries(Global49.lines).map(([k,t])=>[t,cash(r.income[k])]))),
 panel('Exposure','<p>Export clients · '+(exp.join(', ')||'No active exporters')+'</p><p>A frozen route pauses payments and lending. Trade loans can still lose money. Trusted banks may receive deposits from the affected region.</p><div class="chiprow">'+jump('pane:outlook','World conditions')+jump('page:firms','Find companies')+'</div>','Currency indexes start at 100. A stronger local currency lifts payments for your exporters.'));
}
WorldUI.add('services','international','International',view);
WorldUI.feature('international','International banking','services','international',({path,update,draft,value})=>update({...draft,[path[0]]:value}),
 'Start with a partner in Partners & services. After six months, an office can process more payments. Currency movements change demand. Disputes can close the route and bring foreign deposits to trusted banks.');
})();
