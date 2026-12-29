'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/direct-code.js');
const {pack,unpack}=globalThis.DirectCode;

// Fictional SDP with an ordinary browser data channel and documentation addresses.
const route=(host='192.0.2.1',port=51235)=>'a=candidate:1234567890 1 udp 2113937151 '+host+' '+port+' typ host generation 0 network-cost 999';
const local='11111111-2222-3333-4444-555555555555.local';
const sample=(type='offer',routes=[route()])=>[
  'v=0','o=- 7159603708469576080 2 IN IP4 127.0.0.1','s=-','t=0 0',
  'a=group:BUNDLE 0','a=extmap-allow-mixed','a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
  ...routes,'a=ice-ufrag:xy/Z','a=ice-pwd:example+value/1234567890','a=ice-options:trickle',
  'a=fingerprint:sha-256 '+Array.from({length:32},(_,n)=>(n*8).toString(16).padStart(2,'0').toUpperCase()).join(':'),
  'a=setup:'+(type==='offer'?'actpass':'active'),'a=mid:0','a=sctp-port:5000','a=max-message-size:262144',''
].join('\r\n');
const legacy=(type,sdp=sample(type),mode='peer')=>'BW4.'+Buffer.from(JSON.stringify({mode,type,sdp})).toString('base64');

test('Direct invite and reply stay short in chat, preserving both descriptions byte for byte',async()=>{
  for(const host of ['192.0.2.1',local]){
    const sdp=sample('offer',[route(host)]);
    const code=await pack('offer',sdp);
    assert.match(code,/^BWD1\.[A-Za-z0-9_-]+$/);
    assert.ok(code.length<250&&code.length<legacy('offer',sdp).length/3);
    const offer=await unpack(' \n '+code.replace(/(.{10})/g,'$1 \u200B\r\n')+'\t','offer');
    assert.equal(offer.sdp,sdp);
    assert.equal(offer.type,'offer');
    const response=sample('answer',[route(host,50219)]);
    const reply=await pack('answer',response,offer.tag);
    assert.ok(reply.length<250);
    assert.deepEqual(await unpack(reply,'answer',offer.tag),{sdp:response,tag:offer.tag,type:'answer'});
  }
});

test('Reissuing even the same invite makes the old reply stale, and each seat needs the right kind',async()=>{
  const code=await pack('offer',sample());
  const first=await unpack(code,'offer');
  const next=await unpack(await pack('offer',sample()),'offer');
  assert.notEqual(first.tag,next.tag);
  const reply=await pack('answer',sample('answer'),first.tag);
  await assert.rejects(unpack(reply,'answer',next.tag),/older or different invite/);
  await assert.rejects(unpack(code,'answer'),/Paste the reply/);
  await assert.rejects(unpack(reply,'offer'),/Paste the invite/);
  await assert.rejects(pack('answer',sample('answer')),/Direct code/);
});

test('Direct preserves alternate lines, extension attributes, TCP, IPv6 and multiple or late candidates',async()=>{
  const many=Array.from({length:16},(_,n)=>route('192.0.2.'+(n+1),10000+n));
  const ordinary=sample('offer',[route(local),route('2001:db8::7'),...many]);
  const tcp='a=candidate:z1 1 TCP 1518280447 198.51.100.4 50400 typ host tcptype passive generation 0';
  for(const sdp of [
    ordinary,ordinary.replaceAll('\r\n','\n'),
    sample('offer',[tcp]).replace('a=mid:0','a=x-browser:v-12345678.000000000\r\na=mid:0'),
    sample('offer',[route('2001:db8::fe')]).replace('s=-','s=North • South'),
    sample('offer',[])+route()+'\na=end-of-candidates\r\n'
  ]){
    const code=await pack('offer',sdp);
    assert.equal((await unpack(code,'offer')).sdp,sdp);
  }
});

test('A BW4 invitation gets a genuine BW4 reply, while newer invitations require a matching tagged reply',async()=>{
  const invite=await unpack(legacy('offer'),'offer');
  assert.equal(invite.tag,'legacy');
  const code=await pack('answer',sample('answer'),invite.tag);
  assert.equal(code,legacy('answer'));
  assert.equal((await unpack(code,'answer','legacy')).sdp,sample('answer'));
  const fresh=await unpack(await pack('offer',sample()),'offer');
  await assert.rejects(unpack(code,'answer',fresh.tag),/same Branch Wars build/);
  await assert.rejects(unpack(legacy('offer',sample(),'hosted'),'offer'),/room invitation/);
  await assert.rejects(unpack('BWD2.abc','offer'),/same Branch Wars build/);
});

test('No Direct code with a missing or unusable candidate, including a legacy paste',async()=>{
  const bad=[[],[route('::')],[route('0.0.0.0')],[route('300.1.2.3')],[route(local,0)],[route(local,65536)],
    [route().replace(' 1 udp ',' 2 udp ')],['a=candidate:broken']];
  for(const routes of bad){
    const sdp=sample('offer',routes);
    const noRoute=err=>err.route===true&&/network route/.test(err.message);
    await assert.rejects(pack('offer',sdp),noRoute);
    await assert.rejects(unpack(legacy('offer',sdp),'offer'),noRoute);
  }
  const good=await unpack(await pack('offer',sample()),'offer');
  await assert.rejects(pack('answer',sample('answer',[]),good.tag),/network route/);
});

test('Direct refuses incomplete or edited codes and oversized descriptions before starting a connection',async()=>{
  const valid=await pack('offer',sample());
  for(const text of [null,'','BWD1.aa','BW4.@@@','BAD',valid.slice(0,-6),valid+'junk',
    valid.slice(0,10)+(valid[10]==='x'?'z':'x')+valid.slice(11),valid+'x'.repeat(140000)]){
    await assert.rejects(unpack(text,'offer'),/damaged Direct code/);
  }
  for(const sdp of ['not a session',sample().replace('m=application','m=audio'),sample()+'x'.repeat(65536)]){
    await assert.rejects(pack('offer',sdp),/damaged Direct code/);
  }
});
