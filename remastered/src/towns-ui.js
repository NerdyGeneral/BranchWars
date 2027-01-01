(function(){
'use strict';
const {panel,grid,btn,esc,table,metrics,jump,cash,num}=WorldUI;
function cities(g,b,p,s){
 const ids=Towns49.access(g,b),home=Towns49.home(g),selected=ids.includes(s.town)?s.town:ids[0];
 const t=g.world.towns[selected],x=b.private.world,a=x.impact[selected]||{},f=Towns49.family(g,b);
 const rows=ids.map(id=>{
   const q=g.world.towns[id];
   return [btn('towns.view.'+id,Nation.cities[id].name,id===selected),q.class,num(q.people),num(q.homes),num(q.jobs),cash(q.budget),q.late?'Behind on payments':q.shortage];
 });
 const district=g.districts.filter(d=>d.city===home.indexOf(selected));
 const action=district.length?'<p>Propose one development for $3,000. It opens for competitive bids next month. The fee does not secure the loan.</p><div class="chiprow">'+district.map((d,i)=>btn('towns.propose.'+i,Development.offer(g,d.city,i,0).name,p.world?.towns?.town===selected&&p.world.towns.district===i)).join('')+'</div>':'<p>Branch towns offer construction finance and public contracts on the Bid desk.</p>';
 return panel('Cities and towns',table(['Location','Size','Households','Homes','Jobs','Budget','Local need'],rows),'Your home markets and every town with a branch. Local payrolls, housing and lending affect where families move.')+
 grid(panel(Nation.cities[selected].name+' · Your contribution',metrics([['Loans arranged',cash(a.loans||0)],['Community gifts',cash(a.gifts||0)],['Jobs added',a.jobs||0],['Homes built',a.homes||0]])+action+
 '<div class="chiprow">'+btn('towns.bids.project','Bid for projects')+btn('towns.bids.civic','City & state money')+'</div>'),
 panel('Families at your bank',metrics([['Starting out',num(f.young)],['Working families',num(f.owners)],['Retired',num(f.retired)]])+
 '<p>'+num(f.graduate)+' young customers reached home-buying age this month. '+num(f.retire)+' working customers reached retirement. Cards, mortgages and wealth teams can receive these leads.</p>'+
 '<p>'+esc(t.farms?'Planting loans are made in spring. Trade and weather change autumn deposits.':'In farm towns, spring loans become harvest deposits in autumn.')+'</p><div class="chiprow">'+jump('pane:investment','Wealth')+jump('pane:cards','Cards')+'</div>'));
}
function pipeline(g,b){
 const projects=g.development.projects.slice(-30).reverse();
 const growth=g.companies.filter(c=>c.growth&&c.status!=='Closed');
 return panel('Construction',projects.length?table(['Project','Location','Financing','Jobs','Progress'],projects.map(q=>[esc(q.name),esc(Nation.towns(g)[q.city]),esc((q.funders||[]).map(z=>g.banks.find(t=>t.id===z.bank)?.name+' '+z.share+'%').join(', ')),q.jobs,q.status==='building'?q.left+' months':q.status])):'<p>No projects have started. Open the Bid desk to finance one.</p>')+
 panel('Shops that became companies',growth.length?table(['Name','Stage','States','Jobs','Client'],growth.map(c=>[esc(c.name),c.growth.stage,c.growth.states.length,c.employees,c.deposit===b.id?'Yours':'Other'])):'<p>Fund shops on Main Street. A growing shop can become a company, enter new states and grow into a national client.</p>')+
 panel('Your public contracts',b.private.world.civic.length?table(['Town','Contract','Amount','Through'],b.private.world.civic.map(c=>[esc(Nation.cities[c.town].name),esc(c.type),c.type==='payroll'?c.amount+' workers':cash(c.amount),'M'+(c.until-1)])):'<p>Win deposits, payroll, bond and lending contracts under City & state on the Bid desk.</p>');
}
WorldUI.add('cities','markets','Cities',cities);
WorldUI.add('cities','work','Construction & firms',pipeline);
WorldUI.feature('towns','City proposals','cities','markets',({g,b,p,s,path,change,render,update,draft})=>{
 const [op,id]=path;
 if(op==='view'){s.town=+id;return render()}
 if(op==='bids'){s.category=id;s.bids='book';return document.querySelector('[data-act="pane:bidding"]')?.click()||void 0}
 const town=s.town??Towns49.home(g)[0];
 if(draft?.town===town&&draft.district===+id){
   const world={...p.world};delete world.towns;return change({world});
 }
 update({town,district:+id});
},'Propose developments in Cities. Adjust the interest rate, financing share and gift on the Bid desk. Other banks can share the project. A city with a weak budget may miss payments. Expanding companies need local branches or strong digital service.');
})();
