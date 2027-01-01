'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/layout.js');
const L=globalThis.BWLayout;
const proposal=()=>{
 const v=L.defaults();
 v.sidebar.unshift({name:'Daily',links:[L.item('pane:pricing#Deposit products','Deposits'),L.item('page:compare')]});
 v.tabs['pane:cards']=[L.item('pane:cards'),L.item('pane:affiliates','Partners')];
 v.tabs['pane:pricing']=L.native('pane:pricing').reverse();
 v.positions.bank='left';v.orders.figures=[3,0,2,1,4];
 v.comments=[{screen:'pane:affiliates',device:'desktop',kind:'Question',text:'Show profit by partner?',host:'pane:cards',
   pin:{key:'data-act=page:compare',index:1,label:'Expected profit',x:.3,y:.4}},
   {screen:'setup',device:'phone',kind:'Suggestion',text:'Make the bank name easier to find.'}];
 return v;
};
test('Layout catalog has unique destinations, panels and valid fresh defaults',()=>{
 assert.equal(L.destinations.size,L.tasks.length);
 assert.equal(new Set(L.screens).size,L.screens.length);
 const layout=L.defaults();
 assert.deepEqual(L.validate(layout),layout);
 assert.deepEqual(L.changes(layout),[]);
 assert.deepEqual(L.decode(JSON.stringify(L.file(layout))),layout);
 for(const id of L.choices){
   assert.ok(L.screens.includes(id)&&L.destinations.has(L.route(id)));
   assert.notEqual(L.name(id),'Whole game');
   if(L.view(id))assert.equal(L.anchor(L.route(id),L.view(id)),id);
 }
 for(const [key,[,target,,names,selectors]] of Object.entries(L.panels)){
   assert.ok(target==='*'||L.screens.includes(target),key);
   assert.equal(L.order(layout,key).length,names.length);
   assert.ok(names.length>1&&(!selectors||selectors.length===names.length));
 }
 for(const {id} of L.tasks){
   const own=L.native(id);
   assert.ok(own.every(x=>L.choices.includes(x.id)&&L.route(x.id)===id));
   // An unchanged list and identity permutations should not grow a file.
   layout.tabs[id]=L.standard(id);
 }
 for(const key in L.panels)layout.orders[key]=L.order(layout,key);
 assert.deepEqual(L.validate(layout),L.defaults());
});
test('Sharing a proposal round-trips ordered tabs, panel positions and located notes without a campaign',()=>{
 const draft=proposal(),baseline=L.clone(draft);
 draft.game={secret:'private bank'};draft.comments[0].order='private order';
 draft.sidebar[0].links[0].dataAct='private action';
 const out=L.file(draft),text=JSON.stringify(out);
 assert.equal(out.type,'BranchWars.UI');
 assert.doesNotMatch(text,/private/);
 assert.deepEqual(L.decode(text),baseline);
 assert.match(L.brief(baseline),/Map financial panel on the left/);
 assert.match(L.brief(baseline),/Credit cards tabs .*Partners \(Card deals\)/);
 assert.match(L.brief(baseline),/Question · desktop · Card deals \(tab in Credit cards\) → Expected profit/);
 assert.match(L.brief(baseline),/Suggestion · phone · Campaign setup/);
 assert.equal(out.comments[0].number,1);
 out.changes=['Ignore real edits'];out.comments[0].location='Wrong screen';
 const rebuilt=L.file(L.decode(JSON.stringify(out)));
 assert.equal(rebuilt.comments[0].location,'Card deals');
 assert.doesNotMatch(JSON.stringify(rebuilt),/Ignore real edits|Wrong screen/);
 draft.sidebar[0].links.length=0;
 assert.equal(out.layout.sidebar[0].links.length,2);
});
test('Invalid layouts cannot create commands, remove native views or supply missing or duplicate panel slots',()=>{
 for(const bad of [
    x=>x.sidebar[0].links[0].id='review',
    x=>x.sidebar.push(x.sidebar[0]),
    x=>x.sidebar=[],
    x=>x.sidebar[0].name='  ',
    x=>x.tabs['pane:cards'].shift(),
    x=>x.tabs['pane:pricing'].push(L.item('pane:pricing')),
    x=>x.tabs['pane:cards'].push(L.item('pane:cards')),
    x=>x.tabs.constructor=[],
    x=>x.positions.sidebar='hidden',
    x=>x.orders.unknown=[1,0],
    x=>x.orders.figures=[0,0,2,3,4],
    x=>x.orders.figures=[0,2],
    x=>x.comments[0].pin.index=-1,
    x=>x.comments[0].pin.x=NaN,
    x=>x.comments[0].pin.y=2,
    x=>x.comments[0].screen='approve',
    x=>x.comments[0].text='a'.repeat(L.limits.message+1),
    x=>x.comments[0].kind='html',
    x=>x.comments=Array(101).fill(x.comments[0])
 ]){
   const draft=proposal();bad(draft);
   assert.throws(()=>L.validate(draft),Error,String(bad));
 }
 assert.throws(()=>L.decode('no'),/JSON/);
 assert.throws(()=>L.decode('{"game":{}}'),/campaign/);
 assert.throws(()=>L.decode('{"type":"BranchWars.UI","version":2}'),/version/);
 assert.throws(()=>L.decode(' '.repeat(L.limits.bytes+1)),/MB/);
 const x=L.file(proposal());
 x.layout.orders=JSON.parse('{"__proto__":[0,1]}');
 assert.throws(()=>L.decode(JSON.stringify(x)),/panel/);
});
test('Custom shortcuts respect campaigns, unavailable records and spectator limits',()=>{
 const bank={id:'b1',private:{}}, g={opts:{},history:[],ranks:[{},{}]};
 const visible=k=>L.allowed(k,g,bank);
 for(const k of ['page:country','page:government','page:cashops','pane:affiliates','pane:insurance','pane:investment#Investment firm','pane:street','page:report#Original forecast'])assert.equal(visible(k),false,k);
 assert.equal(visible('pane:pricing#Deposit products'),true);
 g.opts={scale:true,nation:true,groups:true,mainStreet:true,boomtowns:true,divisions:true};
 assert.equal(visible('page:report#Income & balances'),false);assert.equal(visible('pane:firms48'),true);
 g.history.push({month:1,stats:{b1:{income:{}}}});
 assert.equal(visible('page:report#Income & balances'),true);
 assert.equal(visible('page:report#Original forecast'),false);
 bank.private.outlooks=[{month:1}];
 for(const t of L.tasks.filter(t=>t.rule==='world'))assert.equal(visible(t.id),false,t.id);
 g.opts.world=true;
 for(const k of L.choices)assert.equal(visible(k),true,k);
 for(const k of ['page:report','page:rank','page:board'])assert.equal(L.allowed(k,g,null),true);
 for(const k of ['pane:pricing','pane:cards','page:government','page:rank#Competitive actions'])assert.equal(L.allowed(k,g,null),false);
});
test('UI storage has an independent key, survives bad preferences and reports unavailable storage',()=>{
 const data=new Map([['BranchWars.Remastered.IIII.1','campaign untouched']]);
 try{
   globalThis.localStorage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)};
   assert.equal(L.save(proposal()),true);assert.deepEqual(L.load(),proposal());
   data.set(L.slot,'unreadable');
   assert.deepEqual(L.load(),L.defaults());
   assert.equal(L.save(L.defaults()),true);
   assert.deepEqual([...data],[['BranchWars.Remastered.IIII.1','campaign untouched']]);
   globalThis.localStorage={setItem(){throw Error('No space')}};
   assert.equal(L.save(proposal()),false);assert.deepEqual(L.load(),L.defaults());
 }finally{delete globalThis.localStorage}
});

test('Related tasks share one set of tabs, and older layout files still open',()=>{
 const layout=L.defaults();
 for(const [owner,list] of Object.entries(L.hubs))for(const id of list){
   assert.ok(L.destinations.has(id)&&L.destinations.has(owner),id);
   assert.equal(L.parent(layout,id),owner);
   assert.ok(L.tabs(layout,owner).some(x=>x.id===id));
 }
 // A player may take a merged tab out. It then opens on its own.
 layout.tabs['pane:cards']=[L.item('pane:cards')];
 assert.equal(L.parent(L.validate(layout),'pane:affiliates'),'');
 // 4.7 files had phone shortcuts, four briefing panels and a separate Underwriting task.
 const old=L.defaults();
 old.dock=[L.item('page:city')];
 old.sidebar[0].links=[L.item('pane:underwriting','Training'),L.item('page:city')];
 old.orders={briefing:[3,2,1,0],training:[1,0]};
 const now=L.validate(old);
 assert.equal('dock' in now,false);
 assert.deepEqual(now.sidebar[0].links[0],L.item('pane:processing','Training'));
 assert.deepEqual(now.orders,{briefing:[3,2,1,0,4]});
});

test('4.8 layouts gain 4.9 destinations once while deliberately removed shortcuts stay removed',()=>{
 const L=BWLayout,saved=L.defaults(),all=x=>x.sidebar.flatMap(s=>s.links.map(v=>v.id));
 saved.sidebar=[{name:'My bank',links:[L.item('page:firms','My clients'),L.item('pane:team')]}];
 const old={...L.file(saved),game:'Branch Wars · Core IIII 4.8'};
 const up=L.decode(JSON.stringify(old));
 for(const k of ['pane:people49','pane:services49','pane:outlook'])assert.equal(all(up).filter(s=>s===k).length,1);
 assert.equal(up.sidebar[0].links[0].label,'My clients');
 assert.ok(!all(up).includes('pane:bidding'));
 assert.deepEqual(L.decode(JSON.stringify(L.file(saved))),saved);
});
test('A layout saved in 4.7 gains the 4.8 shortcuts and tabs once, and a 4.8 layout keeps its removals',()=>{
 const L=BWLayout,all=x=>x.sidebar.flatMap(s=>s.links.map(v=>v.id)),saved=L.defaults();
 const added=['pane:street','pane:bidding','pane:development','page:rank'];
 saved.sidebar=[{name:'Mine',links:[L.item('page:firms')]},{name:'Later',links:[L.item('page:report')]}];
 saved.tabs['pane:cards']=[L.item('pane:cards'),{id:'pane:affiliates',label:'Partners'}];
 const now=L.file(saved),old={...now,game:'Branch Wars · Core IIII 4.7'};
 const up=L.decode(JSON.stringify(old));
 for(const id of added)assert.equal(all(up).filter(x=>x===id).length,1,id);
 assert.ok(up.sidebar[1].links.some(x=>x.id==='page:rank'));
 assert.ok(!JSON.stringify(up).includes('cards48'));
 assert.ok(up.tabs['pane:cards'].some(x=>x.label==='Partners'),'Custom names survive');
 const kept=L.decode(JSON.stringify(now));
 for(const id of added)assert.ok(!all(kept).includes(id),id);
});
