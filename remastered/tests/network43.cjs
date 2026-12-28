'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../server.cjs');
const {Git,Room}=globalThis.Net;
const settings={mode:'hosted',cities:1,banks:3,maxBanks:3,humans:2,lobby:true,deadline:10,grace:1,absence:'choice'};
const request=(plan={})=>({id:Room.rand(16),month:1,plan});
const confirmation=packet=>({build:Room.revision,game:packet.game.id,month:packet.game.month});
function repo(){
  const files=new Map();
  return {files,
    list:async dir=>[...files.keys()].filter(x=>x.startsWith(dir+'/')).map(x=>x.slice(dir.length+1)),
    get:async file=>files.get(file),
    put:async(file,data,sha)=>{
      assert.equal(sha,files.get(file)?.sha);
      const result={data,sha:Room.rand(12)};
      files.set(file,result);
      return result;
    }
  };
}
const link=()=>({room:Room.rand(12),repo:'demo/campaign'});
test('Confirming a shared lobby starts the clock only once and blocks old builds',()=>{
  const room=Room.create(settings,10),packet=Room.view(room,'p0'),ok=confirmation(packet);
  assert.equal(room.due,0);
  assert.equal(Room.advance(room,999999999),false);
  assert.throws(()=>Room.lock(room,'p0',request()),/lobby/);
  assert.throws(()=>Room.confirmSeat(room,'p1',{...ok,build:'4.2'}),/build/);
  assert.throws(()=>Room.confirmSeat(room,'p0',{...ok,month:2}),/build/);
  assert.equal(Room.confirmSeat(room,'p1',ok,11000),true);
  assert.deepEqual(Room.view(room,'p0').lobby,['p1']);
  assert.equal(Room.confirmSeat(room,'p1',ok,25000),false);
  assert.equal(Room.confirmSeat(room,'p0',ok,64000),true);
  assert.equal(room.due,664000);assert.equal(Room.view(room,'p1').lobby,null);
  assert.equal(Room.confirmSeat(room,'p0',ok,124000),false);assert.equal(room.due,664000);
});
test('Hosted lobby and backup restore use fresh credentials and retain locked plans',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bw43-net-'));
 const svc=start({dir,tickMs:1000});
 t.after(async()=>{
   await new Promise(done=>svc.close(done));
   for(const f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir);
 });
 await new Promise(done=>svc.listen(0,'127.0.0.1',done));
 async function post(route,body,key,status=200){
   const res=await fetch('http://127.0.0.1:'+svc.address().port+'/api/rooms'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
   const out=await res.json();assert.equal(res.status,status,out.error);return out;
 }
 const a=await post('',{opts:settings},'',201);
 const action=(room,id,op,value={},status=200)=>post('/'+room.id+'/'+op,value,room.keys[id],status);
 await action(a,'p1','confirm',confirmation(a.packet));
 assert.equal((await action(a,'p0','confirm',confirmation(a.packet))).lobby,null);
 await action(a,'p1','lock',request({hire:1}));
 await action(a,'p1','backup',{},403);
 const copy=await action(a,'p0','backup');
 assert.equal(copy.game.opts.mode,'pass');assert.equal(copy.pid,'p0');assert.deepEqual(copy.locks,{p1:{hire:1}});
 assert.ok(!JSON.stringify(copy).includes(a.keys.p0));assert.equal(copy.auth,undefined);
 const cloned=await post('/restore',{file:copy},'',201);
 assert.notEqual(a.id,cloned.id);assert.notEqual(a.keys.p1,cloned.keys.p1);
 await post('/'+cloned.id+'/view',{},a.keys.p1,403);
 assert.equal(cloned.packet.due,0);assert.deepEqual(cloned.packet.submitted,['p1']);
 assert.equal(cloned.packet.orders,undefined);
 for(const id of ['p0','p1'])await action(cloned,id,'confirm',confirmation(cloned.packet));
 const next=await action(cloned,'p0','lock',request());
 assert.equal(next.game.month,2);
 assert.equal(next.game.banks[1].staff,a.packet.game.banks[1].staff+1);
 assert.equal((await action(a,'p0','view')).game.month,1);
 await post('/restore',{file:{...copy,game:a.packet.game}},'',400);
 await post('/restore',{file:{...copy,plan:{hire:2}}},'',400);
 await post('/restore',{file:{...copy,locks:{p0:{ai:true}}}},'',400);
});
test('GitHub ready messages, pending plans and private backups survive reload and rehost',async()=>{
 const bucket=repo(),initial=await Git.createGit(bucket,link(),settings);
 const [host,guest]=initial.links;
 const open=async x=>(await Git.syncGit(bucket,x)).packet;
 await assert.rejects(Git.sendGit(bucket,guest,await open(guest),request()),/lobby/);
 const waiting=await Git.confirmGit(bucket,guest,await open(guest));
 assert.deepEqual(waiting.packet.lobby,['p1']);assert.equal(waiting.packet.due,0);
 const starting=await Git.confirmGit(bucket,host,await open(host));
 assert.equal(starting.packet.lobby,null);assert.ok(starting.packet.due>Date.now());
 const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const req=request({statement:'Ready for expansion'});
 const queue=Git.retryStore(guest,adapter);await queue.save(req,await open(guest));
 const data=[...storage.values()][0];
 assert.ok(!data.includes(req.plan.statement));assert.ok(!data.includes(guest.key));
 const resumed=await Git.retryStore(guest,adapter).load(await open(guest));
 assert.deepEqual(resumed,req);await Git.sendGit(bucket,guest,await open(guest),resumed);
 assert.equal(await queue.load(await open(guest)),null);assert.equal(storage.size,0);
 await assert.rejects(Git.gitBackup(bucket,guest),/host/);
 const copy=await Git.gitBackup(bucket,host);
 assert.deepEqual(copy.locks,{p1:req.plan});assert.equal(copy.game.opts.mode,'pass');
 const fresh=repo(),{links}=await Git.createGit(fresh,link(),settings,copy);
 assert.notEqual(guest.key,links[1].key);
 const get=async i=>(await Git.syncGit(fresh,links[i])).packet;
 for(const i of [1,0])await Git.confirmGit(fresh,links[i],await get(i));
 assert.ok((await get(1)).locked);
 await Git.sendGit(fresh,links[0],await get(0),request());
 assert.equal((await get(0)).game.month,2);
 assert.equal((await get(1)).game.month,2);
 assert.equal((await open(host)).game.month,1);
});
test('Repository onboarding accepts identifiers and GitHub URLs only',()=>{
 for(const s of ['xyz/games','https://github.com/xyz/games/','https://github.com/xyz/games.git'])
   assert.equal(Git.repoName(s),'xyz/games');
 for(const s of ['https://other.example/xyz/games','not-a-repo','foo/..'])assert.throws(()=>Git.repoName(s));
});

test('Windows LAN picker lists loopback first and filters public and repeated interfaces',()=>{
 const item=address=>({family:'IPv4',address});
 const opts=require('../server.cjs').choices({Ethernet:[item('192.168.1.72'),item('198.51.100.10')],Other:[item('192.168.1.72'),item('172.32.0.4'),item('172.31.9.1'),item('10.20.5.4')]});
 assert.deepEqual(opts.map(x=>x.host),['127.0.0.1','192.168.1.72','172.31.9.1','10.20.5.4']);
});
test('Hosted recall is opt-in, private, deadline bound, and prior receipts cannot relock',()=>{
 const setup={...settings,lobby:false,recall:true};
 const r=Room.create(setup,0),first=request({hire:1});
 const q={...confirmation(Room.view(r,'p0')),id:first.id};
 Room.lock(r,'p0',first);
 assert.throws(()=>Room.recall(r,'p1',q,50));
 assert.throws(()=>Room.recall(r,'p0',q,r.due+60000));
 assert.deepEqual(Room.recall(r,'p0',q,50),first.plan);
 assert.equal(Room.view(r,'p0').locked,false);
 assert.throws(()=>Room.lock(r,'p0',first));
 Room.lock(r,'p0',{...request(),epoch:1});Room.lock(r,'p1',request());
 assert.equal(Room.advance(r,100),true);
 assert.throws(()=>Room.recall(r,'p0',q,110));
 const disabled=Room.create({...setup,recall:false},0);Room.lock(disabled,'p0',first);
 assert.throws(()=>Room.recall(disabled,'p0',{...q,game:disabled.g.id},50));
});
test('GitHub recall supersedes an immutable order and the replacement alone settles',async()=>{
 const bucket=repo(),setup={...settings,lobby:false,recall:true};
 const {links}=await Git.createGit(bucket,link(),setup);
 const get=async i=>(await Git.syncGit(bucket,links[i])).packet;
 const first=request({hire:2}),original=await get(1);
 await Git.sendGit(bucket,links[1],original,first);
 const p=await get(1),q={...confirmation(p),id:p.receipt.id};
 const recovered=await Git.recallGit(bucket,links[1],q);
 assert.deepEqual(recovered.plan,first.plan);assert.equal(recovered.packet.locked,false);
 await assert.rejects(Git.sendGit(bucket,links[1],original,first));
 await Git.sendGit(bucket,links[1],await get(1),request({hire:1}));
 await assert.rejects(Git.recallGit(bucket,links[1],q));
 const host=await get(0);assert.equal(host.ready,1);
 assert.ok(!host.plan&&!host.game.banks[1].private);
 const copy=await Git.gitBackup(bucket,links[0]);assert.equal(copy.locks.p1.hire,1);
 await Git.sendGit(bucket,links[0],host,request());
 assert.equal((await get(0)).game.month,2);
 assert.equal((await get(1)).game.banks[1].staff,original.game.banks[1].staff+1);
 await assert.rejects(Git.recallGit(bucket,links[1],q));
});
test('Unanimous rematches retain settings and leave stale orders and votes behind',async()=>{
 const setup={...settings,lobby:false,contest:'classic',duration:1,absence:'wait'};
 const r=Room.create(setup);Room.lock(r,'p0',request());Room.lock(r,'p1',request());Room.advance(r);
 const result=Room.view(r,'p0'),vote=confirmation(result);
 assert.ok(result.game.over);assert.equal(Room.vote(r,'p0',vote),false);
 assert.equal(Room.vote(r,'p0',vote),false);assert.equal(Room.vote(r,'p1',vote),true);
 assert.equal(r.match,1);assert.equal(r.g.month,1);assert.equal(r.g.over,null);
 assert.throws(()=>Room.vote(r,'p0',vote));assert.throws(()=>Room.lock(r,'p0',request()));
 const bucket=repo(),{links}=await Git.createGit(bucket,link(),setup);
 const get=async i=>(await Git.syncGit(bucket,links[i])).packet;
 const first=await get(0);
 for(const i of [1,0])await Git.sendGit(bucket,links[i],await get(i),request());
 const final=await get(0);assert.ok(final.game.over);
 await Git.voteGit(bucket,links[1],await get(1));
 const reopened=await Git.voteGit(bucket,links[0],final);
 assert.equal(reopened.packet.match,1);
 assert.equal((await get(1)).game.month,1);
 assert.equal((await get(0)).ready,0);
 await assert.rejects(Git.sendGit(bucket,links[0],first,request()));
 for(const i of [1,0])await Git.sendGit(bucket,links[i],await get(i),request());
 assert.ok((await get(0)).game.over);
 assert.deepEqual((await get(1)).votes,[]);
});

test('A recall competes with settlement on one campaign revision, so only one can win',async()=>{
 const bucket=repo(),setup={...settings,lobby:false,recall:true};
 const {links}=await Git.createGit(bucket,link(),setup);
 const get=async i=>(await Git.syncGit(bucket,links[i])).packet;
 await Git.sendGit(bucket,links[1],await get(1),request({hire:2}));
 const guest=await get(1),req={...confirmation(guest),id:guest.receipt.id};
 await Git.sendGit(bucket,links[0],await get(0),request());
 let recalled=false;
 const slowHost={...bucket,put:async(file,data,sha)=>{
   if(file==='campaign.json'&&!recalled){
     recalled=true;
     await Git.recallGit(bucket,links[1],req);
   }
   if(bucket.files.get(file)?.sha!==sha)throw Error('A newer campaign revision won.');
   return bucket.put(file,data,sha);
 }};
 const result=await Git.syncGit(slowHost,links[0]);
 assert.equal(result.packet.game.month,1);assert.equal((await get(0)).ready,1);
 assert.equal((await get(1)).locked,false);
 await Git.sendGit(bucket,links[1],await get(1),request());
 assert.equal((await get(0)).game.month,2);
 assert.equal((await get(1)).game.banks[1].staff,guest.game.banks[1].staff);
 await assert.rejects(Git.recallGit(bucket,links[1],req));
});
test('Encrypted private tab drafts bind to match, game, server, room, seat, rule build, month and order cycle',async()=>{
 for(const mode of ['hosted','github']){
   const room=Room.create({...settings,mode,lobby:false,boardCalls:'required'});
   const p=Room.view(room,'p0');
   const privateLink={mode,...link(),pid:'p0',key:Room.rand(32),server:'https://bank.example',token:'fake-token'};
   const records=new Map(),store={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
   const vault=Git.retryStore(privateLink,store);
   const req={draft:true,month:1,plan:{hire:1,statement:'Confidential staffing'}};
   assert.equal(await vault.save(req,p),true);
   const raw=[...records.values()][0];
   for(const value of [privateLink.key,privateLink.token,req.plan.statement])assert.ok(!raw.includes(value));
   assert.deepEqual(await Git.retryStore(privateLink,store).load(p),req);
   const mismatches=[
     [{room:Room.rand(12)},{}],
     [{pid:'p1'},Room.view(room,'p1')],
     [mode==='github'?{repo:'other/project'}:{server:'https://another.example'},{}],
     [{},{match:1}],[{},{locked:true}],[{},{epochs:{p0:1}}],
     [{},{version:2}],[{},{game:{...p.game,id:'new-campaign'}}],
     [{},{game:{...p.game,month:2}}],[{},{game:{...p.game,over:{title:'Finished'}}}]
   ];
   for(const [delta,state] of mismatches){
     await vault.save(req,p);
     assert.equal(await Git.retryStore({...privateLink,...delta},store).load({...p,...state}),null);
     assert.equal(records.size,0);
   }
   await vault.save(req,p);
   await assert.rejects(Git.retryStore({...privateLink,key:Room.rand(32)},store).load(p));
   assert.equal(records.size,0);
   const s1=vault.save(req,p),s2=vault.save({...req,plan:{hire:2}},p);
   await Promise.all([s1,s2]);assert.equal((await vault.load(p)).plan.hire,2);
   const delayed=vault.save(req,p);vault.clear();await delayed;assert.equal(records.size,0);
 }
});
