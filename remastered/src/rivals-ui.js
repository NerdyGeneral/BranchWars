(function(){
'use strict';
const {esc,btn,panel,metrics,table,jump,cash}=WorldUI;
function view(g,b,p,s){
 const rows=g.banks.filter(z=>z.active&&z.id!==b.id);
 const rival=rows.find(z=>s.rival===z.id)||rows[0];
 if(!rival)return panel('Rivals','<p>There are no other active banks.</p>');
 const r=rival.leader,draft=p.world?.diplomacy,invite=b.private.world.invitation;
 return panel('Rival banks',table(['Bank','Executive','Style','Trust','Goal','Relationship'],rows.map(z=>[btn('diplomacy.view.'+z.id,z.name,z===rival),esc(z.leader.name),esc(z.leader.temperament),z.trust+'/100',esc(z.leader.goal),esc(z.leader.relations[b.id]||'Neutral')])),
 'Profiles show announced decisions and public finances. Private plans and scores stay with their owners.')+
 panel(rival.name+' · '+r.name,metrics([['Deposits',cash(rival.deposits)],['Earnings',cash(rival.earnings)],['Share price',cash(g.issuers[rival.id].lastPrice)],['Offices',rival.branches.length+rival.footprint.length]])+
 (invite?.from===rival.id&&invite.until>=g.month?'<p>This bank offered '+(invite.kind==='joint'?'to share loans':'a truce')+'. Choose the matching proposal by month '+invite.until+' to accept.</p>':'')+
 r.moves.map(v=>'<p>Month '+v.month+' · '+esc(r.name)+' '+esc(v.text)+'.</p>').join('')+
 '<div class="chiprow">'+btn('diplomacy.truce.'+rival.id,'Propose six-month truce',draft?.target===rival.id&&draft.kind==='truce')+btn('diplomacy.joint.'+rival.id,'Share project loans',draft?.target===rival.id&&draft.kind==='joint')+jump('page:rivals','Compare public results')+jump('page:board','Mergers and ownership')+'</div><p>Partnerships default to 50% funding for six months. Each bank still has to win its own share.</p>');
}
WorldUI.add('world','rivals','Rival banks',view);
WorldUI.feature('diplomacy','Rival banks','world','rivals',({path,s,render,update})=>{
 const [kind,target]=path;
 if(kind==='view'){s.rival=target;return render()}
 update({target,kind});
},'A rival remembers lost clients, staff raids, price wars and help during a crisis. Check its profile for public goals and recent moves. Banks can share financing or agree to a truce.');
})();
