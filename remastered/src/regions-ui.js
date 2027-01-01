(function(){
'use strict';
const {region,plan,wage}=Regions49,{esc,cash,num,btn,jump,field,metrics,table,panel}=WorldUI;
function render(g,b,p,s){
 const active=s.region??(b.footprint.length?region(b.footprint[0]):Nation.states[Nation.hometown(g.opts).state].region);
 const quote=Econ.forecast(g,b,p).national.connected.book.regional;
 const rows=Nation.regions.map(({id,name})=>{
   const a=quote.data[id];
   return [btn('regional.view.'+id,name,active===id),a.team,num(a.accounts),cash(a.deposits),cash(a.loans),cash(a.interest),cash(a.losses),cash(a.cost)];
 });
 const q=plan(b,p,active),k='regional.'+active+'.',row=quote.data[active];
 const controls='<div class="controls49">'+field(k+'team','Team target',q.team,0,500)+field(k+'staffLimit','Auto hire limit',q.staffLimit,0,500)+field(k+'budget','New loans / month $',q.budget,0,1e9)+
 btn(k+'auto',q.auto?'Manager staffs':'Staff manually',q.auto)+btn(k+'train','Training',q.train)+btn(k+'lend','Make loans',q.lend)+btn(k+'move','Move one home banker',false,q.auto||q.next>=q.held+6)+'</div>';
 return panel('Regional teams',table(['Region','Bankers','Accounts','Deposits','Loans','Interest','Losses','Team cost'],rows),'Estimated closing books. Select a region to adjust its team. A manager aims for two bankers per branch, up to your limit.')+
 panel(Nation.regions[active].name+' · '+q.offices+' branches',metrics([['Mortgages',cash(row.byType.mortgage)],['Auto loans',cash(row.byType.consumer)],['Business loans',cash(row.byType.business)],['New lending',cash(row.newLoans)]])+controls+
 '<p>Each banker costs '+cash(wage)+' monthly, plus $3,500 to hire or $6,000 to relocate from home. Training adds $550 per banker. A director can change the team by up to six people a month. Closing a branch sells its loans at 98.5% of face.</p><div class="chiprow">'+jump('page:country','Branch expansion & managers')+jump('pane:pricing','Loan rates')+'</div>');
}
WorldUI.add('world','regional','Regional teams',render);
WorldUI.feature('regional','Regional teams','world','regional',({g,b,p,s,path,value,draft={},update,render,change})=>{
 if(path[0]==='view'){s.region=+path[1];return render()}
 const [i,key]=path,q=plan(b,p,+i),old=draft[i]||{},next={...old,[key]:value??!q[key]};
 if(key==='move'){
   next.move=(old.move||0)+1;next.team=maxTeam(q);
   const patch={world:{...p.world,regional:{...draft,[i]:next}},hire:(p.hire||0)-1};
   const reason=Econ.validate(g,b,{...p,...patch});
   if(reason)return UI.toast(reason);
   return change(patch);
 }
 update({...draft,[i]:next});
},'Assign regional bankers in World. Branches attract cardholders and sell local loans. Training and morale improve customer retention. Use U.S. map managers for expansion.');
function maxTeam(q){return Math.max(q.held,q.team)+1}
})();
