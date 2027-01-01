'use strict';
const {make,play,test,assert}=require('./tools/world.cjs');
const {inspect}=require('./tools/audit49.cjs');
require('../src/world-ui.js');

test('new company and invitation rules replace the older manager for new bids',()=>{
 const g=make(),b=g.banks[0],draft=mode=>({world:{desk:{rules:{company:{mode},invite:{mode}}}}});
 assert.equal(Bids49.rule(b,{},'company').mode,'manager');
 for(const mode of ['manual','suggest','auto']){
   const p=draft(mode);
   p.world.desk.total=0;
   assert.equal(BW.validate(g,'p0',p),'');
   assert.equal(Street.shortlist(g,b,p,100,1e7,1e7,100).size,0);
   assert.equal(Street.local(g,b,p,1e7,1e7),0);
   assert.equal(p.opportunity,undefined);
 }
 assert.ok(BW.validate(g,'p0',{world:{desk:{rules:{app:{mode:'manager'}}}}}));
 const saved=play(g,1,draft('manual'));
 assert.equal(Bids49.rule(saved.banks[0],{},'company').mode,'manual');
 assert.equal(Bids49.rule(saved.banks[0],{},'invite').mode,'manual');
});
test('removing a project also removes an orphaned bribe but preserves other desk orders',()=>{
 const g=make({scandals:true}),b=g.banks[0],off=k=>Bids49.offers(g,b,{},k)[0];
 const project=off('project'),app=off('app');
 let p={world:{desk:{total:900000},leaders:{action:'bribe'}}};
 for(const o of [project,app])p=Bids49.put(p,o,Bids49.defaults(o));
 const v=WorldUI.tenders(g,b,p),result=v.find(i=>i.id===project.id).undo();
 assert.equal(result.world.leaders,undefined);
 assert.equal(result.world.desk.total,900000);
 assert.deepEqual(Object.keys(result.world.desk.offers),[app.id]);
 assert.equal(BW.validate(g,'p0',result),'');
 assert.equal(WorldUI.prepareDraft({world:{leaders:{},desk:{offers:{}}}}).world,undefined);
 assert.deepEqual(WorldUI.prepareDraft({world:{links:{c0:[]}}}).world.links.c0,[]);
});
test('a regional move is one undoable decision and a zero staffing target survives',()=>{
 const p={hire:-1,world:{regional:{0:{team:1,move:1}},services:{teams:{home:{count:0,auto:false}}}}};
 const patch=WorldUI.undo(p,'regional');
 assert.ok(Object.hasOwn(patch,'hire'));assert.equal(patch.hire,undefined);
 assert.deepEqual(patch.world,{services:p.world.services});
});
test('a resolution carries servicing, clients, branches and foreign balances through another year',()=>{
 const first={scale:{wealth:{advisers:2},acquiring:{sellers:2},business:{bankers:3},insurance:{producers:1}},
   world:{advice:{robo:true,junior:1},channels:{checkout:true},regional:{0:{team:2}},international:{0:'partner'},
     services:{lines:{equity:true,invoices:true},teams:{home:{auto:false,count:2},business:{auto:false,count:2}}}}};
 let g=make({seed:66,scenario:'regional',maxBanks:3});
 g=play(g,22,Bids49.propose(g,g.banks[0],first,'fill'));inspect(g);
 const s=g.banks[0],x=s.private.world;
 assert.ok(x.balances.services.loans&&x.balances.international.loans&&x.sponsored.length&&x.services.rights.length);
 const id=x.sponsored[0].i;
 Bids49.receive(g,s,{log(){}});
 for(let i=0;i<13;i++){
   g=BW.settle(g,{p0:{}});inspect(g);
   if(!i){
     const bank=g.world.sponsors[id].bank,owner=g.banks.find(z=>z.id===bank);
     assert.ok(!g.banks[0].active&&owner.active);
     assert.ok(owner.private.world.sponsored.some(q=>q.i===id));
     assert.ok(owner.private.world.services.rights.length);
     assert.ok(owner.private.world.balances.international.loans);
   }
 }
});
test('runway starts at the exact opening commitment including loan sales and public capital',()=>{
 const g=play(make(),3);
 const b=g.banks[0];b.trust=41;
 const plan={world:{services:{sell:Math.min(150000,Services49.available(g,b))},safety:{action:'rescue'}}};
 const raw=JSON.stringify(g),quote=Econ.forecast(g,b,plan),rows=Econ.runway(g,b,plan);
 assert.equal(rows[0].capital,quote.capital);
 assert.equal(rows[0].profit,quote.profit);
 assert.equal(JSON.stringify(g)===raw,true);
});
test('growth limits use current constraints and compare each independent change against the same forecast',()=>{
 const g=BW.view(make({established:false}),'p0'),b=g.banks[0],raw=JSON.stringify(g);
 const f=Outlook.project(g,b,{},12),rows=Links49.fixes(g,b,{},12);
 assert.equal(rows.length,5);
 assert.ok(rows.some(r=>r.s==='cards'&&r.fields.marketing>0));
 const established=make();
 const cap=Links49.fixes(established,established.banks[0],{},3);
 assert.ok(cap.some(r=>r.s==='cards'&&r.limit==='underwriting'&&r.fields.analysts===1));
 for(const r of rows){
   assert.equal(r.limit,f.committed.national[r.s].limit.join(', '));
   const actual=Outlook.project(g,b,{scale:{[r.s]:r.fields}},12);
   assert.equal(r.quarter,actual.expected[2].cumulative-f.expected[2].cumulative);
   assert.equal(r.change,actual.expected.at(-1).cumulative-f.expected.at(-1).cumulative);
 }
 assert.equal(JSON.stringify(g)===raw,true);
});
