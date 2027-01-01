(function(){
'use strict';
const {btn,metrics,panel,table,grid,cash,num,signed,field,jump,esc}=WorldUI;
const {channels,settings}=Partners49;
function view(g,b,p){
 const q=settings(b,p),r=Econ.forecast(g,b,p).national,a=r.acquiring,z=r.connected.book.channels;
 const actions=Object.entries(channels).map(([k,[t,c,n]])=>[esc(t),cash(c)+(k==='reps'?' each':''),n+(k==='reps'?' each':''),k==='reps'?field('channels.reps','Active reps',q.reps,0,2000):btn('channels.'+k,q[k]?'Enabled':'Enable',q[k])]);
 const app=z.sponsors.map(s=>[esc(Partners49.apps[s.i][0]),num(s.users),cash(s.users*s.avg),s.until-1,g.world.sponsors[s.i]?.incident?'Withdrawals':'Operating']);
 return panel('Merchant channels',metrics([['Merchant accounts',num(a.count)],['New this month',num(a.signed)],['Sales costs',cash(a.channelCost)],['Net after costs',signed(a.net)]])+
 table(['Channel','Monthly cost','Leads','Your choice'],actions)+
 '<div class="chiprow">'+btn('tender.portfolio','Buy merchants')+btn('tender.processing','Process for a bank')+btn('tab.services.states','Inspect every state')+jump('pane:payments','Pricing and capacity')+'</div>',
 'Leads join the same sales process as your national sellers. Processing costs rise if you run out of space. Closed deals appear after the auction.')+
 panel('Banking for apps',metrics([['Customers',num(z.users)],['Deposits',cash(z.deposits)],['Monthly fees',cash(z.fees-z.income)],['Costs',cash(z.overhead-z.cost)]])+
 (app.length?table(['App','Users','Balances','Through month','Status'],app):'<p>Submit a proposal to win your first sponsor contract.</p>')+
 '<div class="chiprow">'+btn('tender.app','Compare app proposals')+jump('pane:cards','Card underwriting')+jump('pane:rules48','Examination risk')+'</div>',
 'Apps bring customers, deposits and card applications. A breakdown can trigger withdrawals, a response bill and higher examination risk.');
}
function states(g,b,p,s){
 const a=Econ.forecast(g,b,p).national.acquiring,list=Partners49.states(g,b,p,a),key=s.merchantSort||'count';
 list.sort((a,b)=>(b[key]-a[key])||a.name.localeCompare(b.name));
 return panel('Merchant results by state','<div class="chiprow">'+Object.entries({count:'Most merchants',volume:'Highest volume',profit:'Highest profit',name:'Alphabetical'}).map(([k,t])=>btn('channels.sort.'+k,t,key===k)).join('')+'</div>'+
 table(['State','Merchants','Sales volume','Income kept','Market share','Net profit'],list.map(r=>[esc(r.name),num(r.count),cash(r.volume),cash(r.kept),r.share.toFixed(3)+'%',signed(r.profit)])),
 'Forecast for the nationwide processor. Existing merchants keep their state. New signings follow reach and local offices. Income and profit are allocated by account count. Separate Main Street contracts stay on the Merchant services page.');
}
function more(g,b,p,s,r){
 const buttons=({acquiring:[['channels','Distribution channels'],['states','By state']],cards:[['channels','Sponsor an app'],['underwriting','Specialists']],wealth:[['advice','Advisers, funds and institutions']],insurance:[['underwriting','Specialists']],business:[['international','International'],['lending','Loans & services']]})[s]||[];
 if(!buttons.length&&!r.sources)return '';
 const extra=Object.entries(r.sources||{}).filter(([k,n])=>n!==0).map(([k,n])=>esc(({international:'International',leader:'Leadership',advice:'Wealth services',sponsor:'App customers',rivalProcessing:'Processing for banks'})[k]||k)+' '+signed(n)).join(' · ');
 return '<div class="chiprow">'+buttons.map(([k,t])=>btn('goto.services.'+k,t)).join('')+(extra?'<small>Included in profit · '+extra+'</small>':'')+'</div>';
}
WorldUI.more=more;
WorldUI.add('services','channels','Merchants & apps',view);
WorldUI.add('services','states','State results',states);
WorldUI.feature('channels','Merchants & apps','services','channels',({b,p,s,path,update,draft,render,value})=>{
 const [k,id]=path;if(k==='sort'){s.merchantSort=id;return render()}
 update({...draft,[k]:k==='reps'?value:!settings(b,p)[k]});
},'Use independent representatives, software, franchises and checkout to win more merchants. Bid for portfolios, outsourced processing and app deposits. Sponsor customers need card review and compliance staff. Track deposits and withdrawals after a partner breakdown.');
})();
