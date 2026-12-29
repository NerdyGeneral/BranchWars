'use strict';
const assert=require('node:assert/strict');
// Optional native integration check. Supply @roamhq/wrtc via NODE_PATH.
// Only the browser visibility API is stubbed. Both RTC peers run locally.
const path='../src/';
global.RTCPeerConnection=require('@roamhq/wrtc').RTCPeerConnection;
global.document=new EventTarget();
require(path+'direct-code');
require(path+'direct-link');
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64');
const decode=x=>JSON.parse(Buffer.from(x,'base64').toString());
let failures=[],lost=0,pairs=0,seen=[];
const shared={encode,decode,onStatus:()=>{},expectedGame:p=>p.game.month===1,onClose:()=>lost++,onError:m=>failures.push(m.slice(0,50))};
const big='First Branch '.repeat(35500);
const host=DirectLink.create({...shared,host:true,onOpen(){
  host.send({packet:{pid:'p1',game:{month:1,opts:{mode:'peer'},privateSeat:'p1',body:big}}});
},onPacket:msg=>{seen.push(msg.chat)}});
const guest=DirectLink.create({...shared,host:false,onOpen(){pairs++},onPacket:msg=>{
  if(msg.packet){assert.equal(msg.packet.game.body,big);guest.send({chat:'Acknowledged '+pairs})}
  if(msg.chat)seen.push(msg.chat);
}});
async function waitFor(test){
 for(let i=0;i<250&&!test();i++)await new Promise(r=>setTimeout(r,50));
 if(!test())throw Error('Waiting for real RTC: '+JSON.stringify({pairs,lost,failures,seen}));
}
async function run(){
 const old=await host.offer(),x=await guest.reply(old);
 const offer=await host.offer(),ans=await guest.reply(offer);
 await assert.rejects(host.accept(x),/older/);
 await host.accept(ans);
 await waitFor(()=>seen.includes('Acknowledged 1'));
 const legacyLength=(type,sdp)=>4+encode({mode:'peer',type,sdp}).length;
 const original=[legacyLength('offer',(await DirectCode.unpack(offer,'offer')).sdp),
   legacyLength('answer',(await DirectCode.unpack(ans,'answer')).sdp)];
 console.log('PASS WebRTC exchange, stale reply rejection and 461.5 kB payload. Code lengths',original,'to',[offer.length,ans.length]);
 const n=await host.offer();
 assert.ok(host.connected()&&guest.connected());
 host.send({chat:'live'});
 await waitFor(()=>seen.includes('live'));
 const a=await guest.reply(n);
 assert.ok(host.connected()&&guest.connected());
 await host.accept(a);
 await waitFor(()=>seen.includes('Acknowledged 2'));
 console.log('PASS replacement and private packet on a second channel. Disconnections',lost,'errors',failures.length);
 assert.equal(failures.length,0);
 assert.equal(lost,0);
 assert.ok(host.connected()&&guest.connected());
 host.stop();
 await waitFor(()=>lost>=1);
 guest.stop();
 console.log('PASS real data channel disconnect detected.');
}
run().then(()=>process.exit(0)).catch(e=>{console.error('Native channel check failed',e.name);process.exit(1)});
