'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../server.cjs');
require('../src/storage.js');
require('../src/direct-store.js');
const {DirectStore:store,Net:{Git,Room}}=globalThis;
class Storage{
  getItem(k){return Object.hasOwn(this,k)?this[k]:null}
  setItem(k,v){this[k]=String(v)}
  removeItem(k){delete this[k]}
}
function campaign(id){
  const r=Room.create({mode:'peer',humans:2,banks:3,maxBanks:4,cities:1,name:'Bay Bank'});
  r.g.id=id;
  return r;
}
test('Direct lists multiple named campaigns, retains locks and reads the original host slot',()=>{
  globalThis.localStorage=new Storage();
  const first=campaign('first');
  Room.lock(first,'p0',{id:Room.rand(16),month:1,plan:{}});
  localStorage.setItem('bw4.peer.host',JSON.stringify(first));
  const second=campaign('second');
  second.directName='Wednesday';
  store.save(second);
  const rows=store.list();
  assert.deepEqual(rows.map(x=>x.id),['second','first']);
  const prior=store.load(rows[1]);
  assert.deepEqual(prior.receipts,first.receipts);
  assert.ok(Room.view(prior,'p0').locked);
  prior.directName='Friday';
  store.save(prior);
  assert.equal(localStorage.getItem('bw4.peer.host'),null);
  assert.deepEqual(store.list().map(x=>x.name).sort(),['Friday','Wednesday']);
  localStorage.setItem('bw4.direct.host.corrupt','oops');
  assert.equal(store.list().length,2);
});
test('A stale host tab cannot replace the newer checkpoint with an old or unsubmitted month',()=>{
  globalThis.localStorage=new Storage();
  store.save(campaign('shared'));
  const item=store.list()[0],a=store.load(item),b=store.load(item);
  Room.lock(a,'p1',{id:Room.rand(16),month:1,plan:{}});
  store.save(a);
  assert.throws(()=>store.save(b),{conflict:true});
  assert.ok(Room.view(store.load(item),'p1').locked);
  Room.lock(a,'p0',{id:Room.rand(16),month:1,plan:{}});
  Room.advance(a);
  store.save(a);
  b.directName='Behind';
  assert.throws(()=>store.save(b),/Another tab/);
  assert.equal(store.load(item).g.month,2);
});
test('A failed write leaves the last readable Direct checkpoint intact',()=>{
  globalThis.localStorage=new Storage();
  const game=campaign('large');
  game.extra='Long campaign '.repeat(30000);
  store.save(game);
  const row=store.list()[0];
  assert.equal(store.load(row).extra,game.extra);
  const stamp=game.directSaved;
  localStorage.setItem=()=>{throw Error('Storage full')};
  game.directName='Changed after failure';
  assert.throws(()=>store.save(game),/Storage full/);
  assert.equal(game.directSaved,stamp);
  assert.notEqual(store.load(row).directName,game.directName);
});
test('Direct restores a private tab draft only to the same unlocked bank, seat and month',async()=>{
  const r=campaign('drafts'),p=Room.view(r,'p1'),tab=new Storage();
  const link={mode:'peer',pid:p.pid,key:Room.rand(32),room:r.g.id};
  const req={draft:true,month:p.game.month,plan:{policy:{depositRate:1.9}}};
  const fresh=(overrides={})=>Git.retryStore({...link,...overrides},tab);
  await fresh().save(req,p);
  const text=tab.getItem('bw4.direct.tab-draft');
  assert.ok(text&&!text.includes('depositRate')&&!text.includes(link.key));
  assert.deepEqual(await fresh().load(p),req);
  for(const other of [{locked:true},{match:1},{game:{...p.game,id:'new'}},
      {game:{...p.game,month:2}},Room.view(r,'p0'),
      {game:{...p.game,players:p.game.players.map(x=>({...x,bank:'different'}))}}]){
    await fresh().save(req,p);
    assert.equal(await fresh().load({...p,...other}),null);
    assert.equal(tab.getItem('bw4.direct.tab-draft'),null);
  }
  await fresh().save(req,p);
  await assert.rejects(fresh({key:Room.rand(32)}).load(p));
  assert.equal(tab.getItem('bw4.direct.tab-draft'),null);
});
