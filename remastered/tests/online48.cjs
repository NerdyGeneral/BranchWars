/* Online Game protocol over in-memory relays. The shipped modules run with
   real encryption, chunking and resends. tests/online48.py covers the screens. */
const test=require('node:test'),assert=require('node:assert/strict');
const {relayWorld}=require('../../game/tests/online_harness.js');
for(const f of ['crypto','relay','directory','room'])require('../src/online-'+f+'.js');
const online={OnlineCrypto,OnlineRelay,OnlineDirectory,OnlineRoom};
const big={packet:{pid:'p1',text:'ledger '.repeat(60000)}};
function seat(s){const got=[];s.onMessage=m=>got.push(m);s.states=[];s.onStatus=x=>s.states.push(x.change);return got}
const host=(w,o={})=>OnlineRoom.hostRoom({relays:w.relays,env:w.h??=w.env(1),name:'Host',bank:'North',scope:'c1',scenario:'community',edition:'Test',rules:'r1',...o});
test('a room code connects two seats and carries a full campaign view',async()=>{
 const w=relayWorld(online),h=host(w,{listed:false}),hg=seat(h);
 await w.clock.until(()=>h.status().state==='waiting');
 const g=OnlineRoom.joinRoom(OnlineDirectory.formatRoomCode(h.code),{relays:w.relays,env:w.env(2),rules:'r1',name:'Guest'}),gg=seat(g);
 await w.clock.until(()=>h.status().state==='open'&&g.status().state==='open');
 h.send(big);g.send({request:{month:1}});
 await w.clock.until(()=>gg.length&&hg.length);
 assert.deepEqual(gg[0],big);assert.deepEqual(hg[0],{request:{month:1}});
 const wire=[...w.net.relays.values()].flatMap(r=>r.frames).join('');
 assert.ok(!wire.includes('ledger')&&!wire.includes('North'));
});
test('the open-games list uses its own lobby and refuses another build',async()=>{
 const w=relayWorld(online),h=host(w);seat(h);
 await w.clock.until(()=>h.status().state==='waiting');
 let list=[];const b=OnlineRoom.browseRooms(x=>{list=x},{relays:w.relays,env:w.env(3),rules:'r1'});
 await w.clock.until(()=>list.length===1);
 assert.equal(list[0].joinable,true);b.close();
 const c=OnlineRoom.browseRooms(x=>{list=x},{relays:w.relays,env:w.env(4),rules:'other'});list=[];
 await w.clock.until(()=>list.length===1);
 assert.equal(list[0].joinable,false);c.close();
 const frames=[...w.net.relays.values()].flatMap(r=>r.frames).join('');
 assert.ok(frames.includes('branchwars-remastered-lobby-1')&&!frames.includes('"branchwars-lobby-1"'));
});
test('the same guest returns after the host closes and resumes the room',async()=>{
 const w=relayWorld(online),h=host(w);seat(h);
 await w.clock.until(()=>h.status().state==='waiting');
 const env=w.env(2),g=OnlineRoom.joinRoom(h.code,{relays:w.relays,env,rules:'r1'});seat(g);
 await w.clock.until(()=>g.status().state==='open'&&h.status().state==='open');
 const ht=h.resumeToken(),gt=g.resumeToken();
 h.close();await w.clock.until(()=>g.status().state==='closed');
 assert.equal(g.status().reason,'host-left');
 const h2=host(w,{resume:JSON.parse(JSON.stringify(ht))});seat(h2);
 const g2=OnlineRoom.joinRoom(null,{resume:JSON.parse(JSON.stringify(gt)),env,rules:'r1'}),got=seat(g2);
 await w.clock.until(()=>h2.status().state==='open'&&g2.status().state==='open');
 h2.send({packet:1});await w.clock.until(()=>got.length===1);
});
test('a guest who leaves keeps the seat and can rejoin',async()=>{
 const w=relayWorld(online),h=host(w);seat(h);
 await w.clock.until(()=>h.status().state==='waiting');
 const env=w.env(2),g=OnlineRoom.joinRoom(h.code,{relays:w.relays,env,rules:'r1'});seat(g);
 await w.clock.until(()=>g.status().state==='open'&&h.status().state==='open');
 const token=g.resumeToken();g.close();
 await w.clock.until(()=>h.status().state==='away');
 const again=OnlineRoom.joinRoom(null,{resume:token,env,rules:'r1'});seat(again);
 await w.clock.until(()=>again.status().state==='open'&&h.status().state==='open');
});
