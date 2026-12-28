'use strict';
// Uses a loopback server and an in-memory emulation of the GitHub Contents API.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../server.cjs');
const {Git,Room}=globalThis.Net;
const settings={seed:4567,name:'Alpine Mutual',cities:1,banks:4,maxBanks:6,humans:3,
  deadline:2,grace:1,absence:'choice',goals:['earnings'],targets:{earnings:10000000}};
const order=(plan={},month=1)=>({id:Room.rand(16),month,plan});
function fakeGit(){
  const files=new Map();
  let sha=0,failAfterPut=false;
  const request=async(url,op)=>{
    const base='https://api.github.com/repos/owner/campaign';
    assert(url.startsWith(base));
    if(url===base)return Response.json({private:true,permissions:{push:true}});
    const name=url.slice(base.length+'/contents/'.length);
    const old=files.get(name);
    if(op.method==='PUT'){
      const data=JSON.parse(op.body);
      if(old?.sha!==data.sha)return Response.json({},{status:409});
      const item={sha:String(++sha),content:data.content};
      files.set(name,item);
      if(failAfterPut){failAfterPut=false;throw Error('Lost after writing');}
      return Response.json({content:{sha:item.sha}});
    }
    if(old)return Response.json(old);
    const entries=Array.from(files.keys()).filter(k=>k.startsWith(name+'/')).map(k=>({name:k.slice(name.length+1)}));
    return entries.length?Response.json(entries):Response.json({},{status:404});
  };
  return {files,request,loseNext(){failAfterPut=true}};
}
function expectPrivate(packet,pid) {
  const g=packet.game;
  assert.equal(g.privateSeat,pid);
  assert.equal(packet.pid,pid);
  const p=g.players.find(p=>p.id===pid);
  for(const b of g.banks)if(b.id!==p.bank){
    assert(!Object.hasOwn(b,'cash'));
    assert(!Object.hasOwn(b,'policy'));
  }
  assert(g.loans.every(l=>l.bank===p.bank));
  assert(!('random' in g));
  assert(!('orders' in packet));
  assert(g.events.every(e=>!e.bank||e.bank===p.bank));
}
test('room order receipts, deadlines, grace period and permanent wait',()=>{
  let now=1000;
  const r=Room.create({...settings,mode:'hosted'},now);
  assert.equal(r.due,now+120000);
  const req=order({fallback:'ai'});
  assert.equal(Room.lock(r,'p0',req),true);
  assert.equal(Room.lock(r,'p0',req),false);
  assert.throws(()=>Room.lock(r,'p0',order()),/already/);
  assert.throws(()=>Room.lock(r,'p1',order({ai:true})),/plan/);
  assert.equal(Room.advance(r,now+179999),false);
  assert.equal(Room.advance(r,now+180000),true);
  assert.equal(r.g.month,2);
  assert.equal(r.g.players[0].absence,'ai');
  assert.equal(Room.lock(r,'p0',req),false);
  assert.throws(()=>Room.lock(r,'p0',order()),/moved/);
  const wait=Room.create({...settings,mode:'hosted',absence:'wait'},now);
  assert.equal(Room.advance(wait,Number.MAX_SAFE_INTEGER),false);
  const noDeadline=Room.create({...settings,mode:'hosted',deadline:0},now);
  assert.equal(Room.advance(noDeadline,Number.MAX_SAFE_INTEGER),false);
});
test('repository, host away, guest resume, interrupted writes and simultaneous hosts',async()=>{
  const mock=fakeGit(), room={room:Room.rand(12),repo:'owner/campaign'};
  const client=()=>Git.repository(room.repo,room.room,'not-a-real-token',mock.request);
  const repo=client();await repo.check();
  const game=await Git.createGit(repo,room,settings);
  const {links}=game,requests=links.map((_,i)=>order({fallback:i?'delegate':'ai'}));
  for(const i of [2,1,0]){
    const repo=client(),link=links[i];
    const result=await Git.syncGit(repo,link);
    expectPrivate(result.packet,link.pid);
    if(i===2)mock.loseNext();
    await Git.sendGit(repo,link,result.packet,requests[i]);
    await Git.sendGit(repo,link,result.packet,requests[i]);
    if(i){
      const back=await Git.syncGit(client(),link);
      assert(back.packet.locked);
      assert.equal(back.packet.game.month,1);
    }
  }
  const [a,b]=await Promise.all([Git.syncGit(client(),links[0]),Git.syncGit(client(),links[0])]);
  assert.equal(a.packet.game.month,2);
  assert.deepEqual(a.packet,b.packet);
  assert.equal(a.links.length,3);
  const canonical=BW.settle(BW.create({...settings,mode:'github'}),{p0:requests[0].plan,p1:requests[1].plan,p2:requests[2].plan});
  await assert.rejects(Git.sendGit(client(),links[0],game.packet,order()),/closed this month/);
  const p2=(await Git.syncGit(client(),links[2])).packet;
  assert.equal(p2.receipt.id,requests[2].id);
  assert.equal(p2.game.month,2);
  assert(!p2.locked);
  expectPrivate(p2,'p2');
  assert.deepEqual(p2.game.history,JSON.parse(JSON.stringify(BW.view(canonical,'p2').history)));
  for(const v of mock.files.values()){
    const str=Buffer.from(v.content,'base64').toString();
    assert(!str.includes(settings.name));
    assert(!str.includes('fallback'));
    assert(!str.includes(links[0].key));
  }
  for(const link of links){
    const {packet}=await Git.syncGit(client(),link);
    await Git.sendGit(client(),link,packet,order({},2));
  }
  mock.loseNext();
  assert.equal((await Git.syncGit(client(),links[0])).packet.game.month,3);
  assert.equal((await Git.syncGit(client(),links[1])).packet.game.month,3);
});
test('hosted game persists locked orders and settles after restart, even with all clients absent',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'branchwars4-room-'));
  let now=1777700000000,svc,url;
  async function listen(){
    svc=start({dir,clock:()=>now,tickMs:20});
    await new Promise(resolve=>svc.listen(0,'127.0.0.1',resolve));
    url='http://127.0.0.1:'+svc.address().port+'/api/rooms';
  }
  const stop=()=>new Promise(resolve=>svc.close(resolve));
  t.after(async()=>{
    if(svc?.listening)await stop();
    for(const f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));
    fs.rmdirSync(dir);
  });
  async function post(route,data,key,status=200){
    const res=await fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data)});
    const result=await res.json();
    assert.equal(res.status,status,result.error);
    return result;
  }
  await listen();
  const {id,keys,packet}=await post('',{opts:settings},'',201);
  expectPrivate(packet,'p0');
  const get=(i)=>post('/'+id+'/view',{},keys[i]);
  const lock=(i,obj,s)=>post('/'+id+'/lock',obj,keys[i],s);
  const request=order({fallback:'ai'});
  const p1=await lock('p1',request);
  assert.equal(p1.ready,1);
  assert(p1.locked);
  await stop();await listen();
  assert.deepEqual(await get('p1'),p1);
  assert.deepEqual(await post('/'+id+'/view',{month:1,ready:1},keys.p1),{unchanged:true});
  const p2=await get('p2');
  expectPrivate(p2,'p2');
  assert(!p2.locked);
  assert.equal((await lock('p1',request)).ready,1);
  assert.equal((await lock('p0',order())).ready,2);
  const p2req=order();
  const result=await lock('p2',p2req);
  assert.equal(result.game.month,2);
  assert.deepEqual(await lock('p2',p2req),result);
  await lock('p0',order(),400);
  now+=179999;
  assert.equal((await get('p0')).game.month,2);
  now++;
  await new Promise(resolve=>setTimeout(resolve,100));
  const savePath=path.join(dir,id+'.json');
  const save=fs.readFileSync(savePath,'utf8');
  assert(!save.includes(keys.p1));
  assert.equal(JSON.parse(save).g.month,3);
  now+=180000;
  await stop();await listen();
  const after=await get('p1');
  assert.equal(after.game.month,4);
  assert.equal(after.game.history.length,4);
  expectPrivate(after,'p1');
});

test('repository members with 16 human banks on four cities can return independently',async()=>{
  const mock=fakeGit(), room={room:Room.rand(12),repo:'owner/campaign'};
  const client=()=>Git.repository(room.repo,room.room,'not-a-real-token',mock.request);
  const setup={...settings,cities:4,banks:16,humans:16,maxBanks:16,absence:'wait'};
  const {links,packet}=await Git.createGit(client(),room,setup);
  assert.equal(packet.count,16);
  assert.equal(packet.game.districts.length,24);
  const staged=await Promise.all(links.map(async link=>{
    const {packet}=await Git.syncGit(client(),link);
    expectPrivate(packet,link.pid);
    return packet;
  }));
  for(const i of links.keys())await Git.sendGit(client(),links[i],staged[i],order());
  const returned=await Git.syncGit(client(),links[12]);
  assert.equal(returned.packet.ready,16);
  assert(returned.packet.locked);
  assert.equal(returned.packet.game.month,1);
  const host=await Git.syncGit(client(),links[0]);
  assert.equal(host.packet.game.month,2);
  const guest=await Git.syncGit(client(),links[12]);
  assert.equal(guest.packet.game.month,2);
  assert(!guest.packet.locked);
  expectPrivate(guest.packet,'p12');
});
