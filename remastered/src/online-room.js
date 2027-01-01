
// Online play, part 4 of 4: one two-player room carried over the relay pool.
// The host owns a single seat; the first valid join request takes it and later
// strangers are told the room is full. Every room message is end-to-end
// encrypted (secp256k1 ECDH -> HKDF-SHA-256 -> AES-256-GCM), so relays see only
// who talks to whom, when, and how much. On top of the relays' best-effort
// delivery this builds an ordered, de-duplicated, retransmitting channel with
// compression and chunking for large game states.
// Decrypting a message proves who sent it, not that it is a legal move: callers
// pass every delivered object through the normal handleMessage validation.
const OnlineRoom=(()=>{
 const C=OnlineCrypto,D=OnlineDirectory;
 const ROOM_KIND=21420,VERSION=1,AAD_PREFIX='branchwars-online/1|',HEADER=22;
 const T_JOIN=1,T_ACCEPT=2,T_REFUSE=3,T_KNOCK=4,T_DATA=5,T_ACK=6,T_BYE=7,F_FIRST=1,F_LAST=2,F_GZIP=4;
 // 24 000 payload bytes become a ~32 KB event: every default relay accepted
 // 60 KB events and an unpaced burst of twelve when measured.
 const CHUNK_BYTES=24000,WINDOW=12,RECEIVE_AHEAD=64,FANOUT=2,VIA_FRESH_MS=60000;
 const RTO_MS=2500,RTO_MAX_MS=15000,ACK_DELAY_MS=120,TICK_MS=5000,KEEPALIVE_MS=25000,QUIET_MS=150000,STALL_MS=20000,RESEND_GAP_MS=1000;
 const JOIN_RETRY_MS=[3000,5000,8000,12000,17000],CLOSE_WAIT_MS=1500,POOL_LINGER_MS=2000;
 const MAX_MESSAGE_BYTES=4*1024*1024,MAX_PACKED_BYTES=2*1024*1024,MAX_BUFFERED_BYTES=8*1024*1024,GZIP_MIN_BYTES=256;
 // A join request must carry a small proof of work bound to the joiner's key,
 // the host and the room. The host checks it with one hash before any key
 // agreement, so junk requests cost the sender far more than the host; only
 // requests that pass count against the budget for new keys. The honest joiner
 // pays once per key (about half a second), in slices that keep the page responsive.
 const JOIN_POW_BITS=16,POW_SLICE=4000,STRANGER_WINDOW_MS=10000,STRANGER_MAX=100,REFUSE_GAP_MS=20000,REFUSE_PER_MINUTE=6,PEER_CACHE=32;
 // A seat is only offered until the joiner's first channel packet proves it got
 // the answer; until then the game stays listed and nothing is announced.
 // A host whose seated rival is away knocks again when it hears the rival's old
 // channel, and keeps knocking slowly for as long as the rival is away.
 // Several joiners may hold an offer at once (the first to confirm wins, the
 // oldest offer gives way), so a joiner who never confirms blocks nobody.
 const OFFER_MS=20000,MAX_OFFERS=4,STALE_KNOCK_GAP_MS=10000,AWAY_KNOCK_MS=60000;
 const REASONS={
  full:'That game already has two players.',
  closed:'That game has closed.',
  'not-found':'No open game uses that room code. Check the code with your host.',
  'no-answer':'The host did not answer. They may have closed the game or lost their connection.',
  offline:'Could not reach any relay server. Check your internet connection and try again.',
  'host-left':'The host closed the game.',
  replaced:'The host reopened your seat for another player.',
  code:'Enter the eight-character room code.',
  incompatible:'That game was hosted from a different version of the game.',
  clock:'Relay servers refused this computer\'s messages because its clock looks wrong. Check the date, time and time zone, then try again.',
  unsupported:'This browser cannot run online play.'
 };
 const POW_LABEL='branchwars-join-pow-1|';
 const powPrefix=(guest,host,room)=>C.utf8(POW_LABEL+guest+'|'+host+'|'+room+'|');
 function leadingZeroBits(hash){let bits=0;for(const byte of hash){if(byte){bits+=Math.clz32(byte)-24;break}bits+=8}return bits}
 const powValid=(guest,host,room,nonce)=>nonce.length===8&&leadingZeroBits(C.sha256(C.concat(powPrefix(guest,host,room),nonce)))>=JOIN_POW_BITS;
 const put32=(bytes,at,value)=>{bytes[at]=value>>>24;bytes[at+1]=value>>>16&255;bytes[at+2]=value>>>8&255;bytes[at+3]=value&255};
 const get32=(bytes,at)=>(bytes[at]<<24|bytes[at+1]<<16|bytes[at+2]<<8|bytes[at+3])>>>0;

 async function gzip(bytes){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())}
 // Stops reading as soon as the output passes `max`, so a hostile peer cannot
 // make this page inflate an enormous message.
 async function gunzip(bytes,max){
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),parts=[];
  for(let total=0;;){
   const{done,value}=await reader.read();if(done)break;
   total+=value.length;
   if(total>max){try{await reader.cancel()}catch(e){}throw Error('Message too large.')}
   parts.push(value);
  }
  return C.concat(...parts);
 }
 function roomEnv(){
  const g=globalThis,streams=typeof g.CompressionStream==='function'&&typeof g.DecompressionStream==='function'&&typeof g.Blob==='function'&&typeof g.Response==='function';
  return{...OnlineRelay.defaultEnv(),subtle:g.crypto&&g.crypto.subtle||null,gzip:streams?gzip:null,gunzip:streams?gunzip:null};
 }
 const makeEnv=options=>({...roomEnv(),...(options&&options.env||{})});
 // '' when online play can run here, otherwise a player-facing explanation.
 function supported(env=roomEnv()){
  if(typeof BigInt!=='function')return'This browser is too old for online play. Open the game in a current version of Chrome, Edge or Firefox.';
  if(typeof env.WebSocket!=='function')return'This browser cannot open the secure connections that online play needs.';
  if(!env.subtle||typeof env.subtle.encrypt!=='function'||typeof env.random!=='function')return'This browser does not offer the encryption that online play needs. Open the game in a current version of Chrome, Edge or Firefox.';
  return'';
 }
 function reasonText(reason){return REASONS[reason]||''}
 function relaySummary(status){
  const total=status&&status.total||0,connected=status&&status.connected||0;
  if(!total)return'No relay servers are set up.';
  if(!connected&&status.unreachable)return'Cannot reach any relay server. Check your internet connection; some office networks block this.';
  if(!connected)return'Connecting to relay servers...';
  return connected+' of '+total+' relay server'+(total===1?'':'s')+' connected';
 }

 // Shared connections: browsing and a room opened from the same relay list
 // reuse one pool, which closes shortly after its last user lets go.
 const pools=new Map(),envIds=new WeakMap();let envCounter=0;
 function acquire(options,env){
  if(options.pool)return{pool:options.pool,release(){}};
  let storage=options.storage||null;
  if(!storage)try{storage=globalThis.localStorage||null}catch(e){}
  const urls=OnlineRelay.parseRelayList(options.relays&&options.relays.length?options.relays:OnlineRelay.loadRelays(storage).urls).urls;
  let envId='default';
  if(options.env){if(!envIds.has(options.env))envIds.set(options.env,'env'+(++envCounter));envId=envIds.get(options.env)}
  const key=envId+' '+urls.join(' ');
  let entry=pools.get(key);
  if(!entry){entry={pool:OnlineRelay.createPool({urls,env}),refs:0,linger:null};entry.pool.start();pools.set(key,entry)}
  env.clearTimeout(entry.linger);entry.linger=null;entry.refs++;
  let released=false;
  return{pool:entry.pool,release(){
   if(released)return;released=true;
   if(--entry.refs>0)return;
   entry.linger=env.setTimeout(()=>{if(entry.refs===0&&pools.get(key)===entry){pools.delete(key);entry.pool.stop()}},POOL_LINGER_MS);
  }};
 }
 const validNonce=value=>typeof value==='string'&&/^[0-9a-f]{16}$/.test(value);
 const validRoom=value=>typeof value==='string'&&/^[0-9a-f]{16}$/.test(value);
 function validResume(token,role){
  if(!token||typeof token!=='object'||token.v!==1||token.role!==role||typeof token.secret!=='string'||!/^[0-9a-f]{64}$/.test(token.secret)||!validRoom(token.room))return false;
  if(token.code&&!D.cleanRoomCode(token.code))return false;
  if(token.pow!==undefined&&!(typeof token.pow==='string'&&/^[0-9a-f]{16}$/.test(token.pow)))return false;
  // An unlisted room's handshake needs its code.
  if(role==='guest')return C.isPublicKey(token.host)&&Number.isSafeInteger(token.n)&&(token.listed!==false||!!token.code);
  return !token.seat||C.isPublicKey(token.seat.pub)&&Number.isSafeInteger(token.seat.n);
 }

 function createSession(setup){
  // A specific public listing already supplies the host key. Give it five
  // attempts in 20 seconds. Code lookup and reconnect keep the longer window.
  const joinDelays=setup.publicListing?[3000,3000,4000,5000,5000]:JOIN_RETRY_MS;
  const env=setup.env,pool=setup.pool,role=setup.role,secret=setup.secret,me=C.publicKey(secret);
  const session={role,room:setup.room||'',code:setup.code||'',listed:!!setup.listed,onMessage:null,onStatus:null};
  const peers=new Map(),retired=new Map(),strangers=[],refusals=new Map(),offers=new Map();
  let state=setup.code&&!setup.room?'finding':'connecting',reason='',detail='',closed=false,finished=null,peerState=null,channel=null;
  let sub=null,unwatch=null,announcer=null,tick=null,inbound=Promise.resolve(),outbound=Promise.resolve();
  let seat=null,hostPub=setup.host||'',hostName=D.cleanText(setup.hostName||'',36),guestNonce='',joinN=0,lastKnock=0,joinTimer=null,joinAttempt=0,lastJoinAt=-Infinity,knockAttempt=0,lastStaleKnock=-Infinity,refusedRecently=[];
  // Unlisted rooms: the handshake key also depends on the room code, so only
  // someone who was given the code can take the seat.
  let codeAuth=null,powNonce=setup.resume&&typeof setup.resume.pow==='string'?C.fromHex(setup.resume.pow):null,mining=null;
  const stamp=()=>typeof pool.stamp==='function'?pool.stamp(ROOM_KIND):Math.floor(env.now()/1000);
  const myName=D.cleanText(setup.name||'',36);
  if(role==='guest'&&setup.resume){joinN=setup.resume.n;lastKnock=Number.isSafeInteger(setup.resume.knock)?setup.resume.knock:0;hostName=D.cleanText(setup.resume.hostName||'',36)}

  function sessionStatus(){
   const relays=pool.status(),hostKey=role==='host'?me:hostPub;
   return{role,state,reason,detail,room:session.room,code:session.code,listed:session.listed,
    fingerprint:hostKey&&session.room?D.fingerprint(hostKey,session.room):'',
    peer:role==='host'?(seat?{name:seat.name,key:seat.pub}:null):(hostPub?{name:hostName,key:hostPub}:null),peerState,
    join:role==='guest'&&state==='joining'?{attempt:joinAttempt+1,of:joinDelays.length}:null,
    relays:{connected:relays.connected,total:relays.total,unreachable:!!relays.unreachable},clock:relays.clock,
    listing:announcer?announcer.state():null,
    pending:channel&&!channel.dead?channel.unacked.size+channel.queue.length:0};
  }
  function notify(change){if(typeof session.onStatus==='function')try{session.onStatus({...sessionStatus(),change})}catch(e){}}
  function setState(next,change,why=''){state=next;reason=why;notify(change)}

  // ---- keys and frames ----
  async function peerKeys(pub){
   let peer=peers.get(pub);
   if(peer){peers.delete(pub);peers.set(pub,peer);return peer}
   const shared=C.sharedSecret(secret,pub);
   peer={pub,shared,hsKey:await C.aesKey(env.subtle,C.hkdf(codeAuth?C.concat(shared,codeAuth):shared,C.utf8(session.room),'branchwars-online/1 handshake'))};
   peers.set(pub,peer);
   if(peers.size>PEER_CACHE)for(const key of peers.keys())if(key!==hostPub&&!(seat&&seat.pub===key)){peers.delete(key);break}
   return peer;
  }
  const aad=(sender,recipient,head)=>C.concat(C.utf8(AAD_PREFIX+session.room+'|'+sender+'|'+recipient+'|'),head);
  // The event content: header and sealed body.
  async function seal(type,epoch,seq,key,recipient,body){
   const frame=new Uint8Array(HEADER),iv=env.random(12);
   frame[0]=VERSION;frame[1]=type;put32(frame,2,epoch);put32(frame,6,seq);frame.set(iv,10);
   const sealed=await C.aesEncrypt(env.subtle,key,iv,body,aad(me,recipient,frame.subarray(0,10)));
   return C.toBase64(C.concat(frame,sealed));
  }
  const roomEvent=(recipient,content)=>C.signEvent({created_at:stamp(),kind:ROOM_KIND,tags:[['p',recipient]],content},secret,env.random(32));
  // Encrypt, sign and hand to the pool strictly in call order. The chain waits
  // for encryption only, never for a relay's answer.
  // A refusal over our timestamp moves the pool's clock correction, so the
  // packet is sent once more, freshly stamped, before anyone is told.
  function post(type,epoch,seq,key,recipient,body,choice,again){
   return new Promise(resolve=>{
    outbound=outbound.then(async()=>{
     const event=roomEvent(recipient,await seal(type,epoch,seq,key,recipient,body));
     pool.publish(event,choice).then(result=>{
      if(!again&&!closed&&!result.ok&&result.refused.some(r=>r.kind==='clock')&&!pool.status().clock)post(type,epoch,seq,key,recipient,body,choice,true).then(resolve);
      else resolve(result);
     });
    }).catch(()=>resolve({ok:false,sent:0,accepted:[],refused:[]}));
   });
  }
  function parseFrame(event){
   const bytes=C.fromBase64(event.content);
   if(!bytes||bytes.length<HEADER+16||bytes[0]!==VERSION)return null;
   return{type:bytes[1],epoch:get32(bytes,2),seq:get32(bytes,6),head:bytes.subarray(0,10),iv:bytes.subarray(10,HEADER),sealed:bytes.subarray(HEADER)};
  }
  const unseal=(frame,key,sender)=>C.aesDecrypt(env.subtle,key,frame.iv,frame.sealed,aad(sender,me,frame.head));
  async function readHandshake(frame,peer,type){
   const body=await unseal(frame,peer.hsKey,peer.pub);if(!body)return null;
   let message;try{message=JSON.parse(C.utf8Decode(body))}catch(e){return null}
   return message&&typeof message==='object'&&!Array.isArray(message)&&message.t===type&&message.room===session.room?message:null;
  }
  // nonce: the join's proof of work, carried in the header's epoch and sequence fields.
  const handshake=(type,peer,message,nonce)=>post(type,nonce?get32(nonce,0):0,nonce?get32(nonce,4):0,peer.hsKey,peer.pub,C.utf8(JSON.stringify({...message,v:VERSION,room:session.room})),{});

  // ---- reliable channel ----
  async function channelKeys(peer,guestSide,hostSide){
   const info=direction=>'branchwars-online/1 channel '+guestSide+' '+hostSide+' '+direction,salt=C.utf8(session.room);
   const [sendKey,recvKey]=await Promise.all([C.aesKey(env.subtle,C.hkdf(peer.shared,salt,info(role==='host'?'h2g':'g2h'))),C.aesKey(env.subtle,C.hkdf(peer.shared,salt,info(role==='host'?'g2h':'h2g')))]);
   return{epoch:get32(C.sha256(C.utf8('epoch|'+guestSide+'|'+hostSide)),0)||1,sendKey,recvKey};
  }
  async function openChannel(peer,guestSide,hostSide,compress,keys){
   if(!keys){closeChannel();keys=await channelKeys(peer,guestSide,hostSide)}
   closeChannel();
   const now=env.now();
   channel={epoch:keys.epoch,peer,sendKey:keys.sendKey,recvKey:keys.recvKey,gzip:!!compress&&!!env.gzip&&!!env.gunzip,dead:false,
    nextSeq:1,unacked:new Map(),queue:[],buffered:0,packing:Promise.resolve(),rtoTimer:null,
    cum:0,ahead:new Map(),parts:null,partBytes:0,partGzip:false,partBad:false,sinceAck:0,ackTimer:null,ackCount:0,peerAckCount:0,deliver:Promise.resolve(),
    lastHeard:now,lastSent:now,via:new Map(),farewell:'',farewellSent:false};
   // A guest seals its page-closing goodbye now, so it can leave at once later.
   if(role==='guest'){const ch=channel;seal(T_BYE,ch.epoch,0,ch.sendKey,peer.pub,C.utf8(JSON.stringify({t:'bye',reason:'away'}))).then(content=>{ch.farewell=content},()=>{})}
   peerState='ok';
   if(tick===null)tick=env.setTimeout(onTick,TICK_MS);
   return channel;
  }
  function closeChannel(){
   const ch=channel;if(!ch)return;
   ch.dead=true;env.clearTimeout(ch.rtoTimer);env.clearTimeout(ch.ackTimer);ch.unacked.clear();ch.queue.length=0;ch.ahead.clear();ch.parts=null;
   channel=null;env.clearTimeout(tick);tick=null;
  }
  // Relays the rival was heard through recently are known to reach it.
  const rank=ch=>url=>env.now()-(ch.via.get(url)||-Infinity)<VIA_FRESH_MS?1:0;
  function transmit(ch,packet){
   const now=env.now(),body=new Uint8Array(5+packet.payload.length),again=packet.tries>0;
   if(!packet.first)packet.first=now;
   packet.sent=now;packet.due=now+Math.min(RTO_MAX_MS,Math.round(RTO_MS*1.6**packet.tries));packet.tries++;
   body[0]=packet.flags;put32(body,1,ch.cum);body.set(packet.payload,5);
   // The packet carries our cumulative acknowledgement, so a pending one can wait.
   env.clearTimeout(ch.ackTimer);ch.ackTimer=null;ch.sinceAck=0;ch.lastSent=now;
   // A first copy goes to the relays the rival was last heard through; a repeat goes to all.
   post(T_DATA,ch.epoch,packet.seq,ch.sendKey,ch.peer.pub,body,again?{}:{max:FANOUT,rank:rank(ch)});
  }
  function armRetransmit(ch){
   env.clearTimeout(ch.rtoTimer);ch.rtoTimer=null;
   let due=Infinity;for(const packet of ch.unacked.values())if(packet.due<due)due=packet.due;
   if(due<Infinity)ch.rtoTimer=env.setTimeout(()=>{
    ch.rtoTimer=null;if(ch.dead)return;
    const now=env.now();for(const packet of ch.unacked.values())if(packet.due<=now)transmit(ch,packet);
    armRetransmit(ch);
   },Math.max(0,due-env.now()));
  }
  function pump(ch){
   while(!ch.dead&&ch.unacked.size<WINDOW&&ch.queue.length){const packet=ch.queue.shift();packet.seq=ch.nextSeq++;ch.unacked.set(packet.seq,packet);transmit(ch,packet)}
   armRetransmit(ch);
  }
  function acknowledged(ch,cum,bits){
   let progress=false;
   for(const [seq,packet] of ch.unacked){
    const offset=seq-cum-2;
    if(seq<=cum||offset>=0&&offset<32&&(bits>>>offset&1)){ch.unacked.delete(seq);ch.buffered-=packet.payload.length;progress=true}
   }
   if(bits){
    // The rival holds later packets but not these: resend once without waiting.
    const highest=cum+2+(31-Math.clz32(bits));
    for(const packet of ch.unacked.values())if(packet.seq<highest&&!packet.fast){packet.fast=true;transmit(ch,packet)}
   }
   if(progress||bits)pump(ch);
  }
  function sendAck(ch,everywhere){
   env.clearTimeout(ch.ackTimer);ch.ackTimer=null;ch.sinceAck=0;ch.lastSent=env.now();
   const body=new Uint8Array(8);let bits=0;
   for(const seq of ch.ahead.keys()){const offset=seq-ch.cum-2;if(offset>=0&&offset<32)bits|=1<<offset}
   put32(body,0,ch.cum);put32(body,4,bits>>>0);
   post(T_ACK,ch.epoch,++ch.ackCount,ch.sendKey,ch.peer.pub,body,everywhere?{}:{max:FANOUT,rank:rank(ch)});
  }
  function heard(ch,url){
   const now=env.now();ch.lastHeard=now;if(url)ch.via.set(url,now);
   if(peerState!=='ok'){peerState='ok';notify('peer-back')}
  }
  // Returns true when the packet completed a message.
  function assemble(ch,packet){
   if(packet.flags&F_FIRST){ch.parts=[];ch.partBytes=0;ch.partGzip=!!(packet.flags&F_GZIP);ch.partBad=false}
   else if(!ch.parts)return !!(packet.flags&F_LAST);
   ch.partBytes+=packet.payload.length;
   // The same limits the sender applies: compressed bodies up to MAX_PACKED_BYTES,
   // uncompressed ones up to MAX_MESSAGE_BYTES.
   if(ch.partBytes>(ch.partGzip?MAX_PACKED_BYTES:MAX_MESSAGE_BYTES)){ch.partBad=true;ch.parts=[]}else if(!ch.partBad)ch.parts.push(packet.payload);
   if(!(packet.flags&F_LAST))return false;
   const parts=ch.parts,packed=ch.partGzip,bad=ch.partBad;ch.parts=null;
   if(!bad)ch.deliver=ch.deliver.then(async()=>{
    let bytes=C.concat(...parts);
    if(packed){if(!env.gunzip)return;bytes=await env.gunzip(bytes,MAX_MESSAGE_BYTES)}
    if(bytes.length>MAX_MESSAGE_BYTES)return;
    const message=JSON.parse(C.utf8Decode(bytes));
    if(!message||typeof message!=='object'||Array.isArray(message)||channel!==ch||closed)return;
    if(typeof session.onMessage==='function')session.onMessage(message);
   }).catch(()=>{});
   return true;
  }
  function onTick(){
   tick=null;const ch=channel;if(!ch||closed)return;
   const now=env.now();
   if(now-ch.lastSent>=KEEPALIVE_MS)sendAck(ch,true);
   let oldest=Infinity;for(const packet of ch.unacked.values())if(packet.first<oldest)oldest=packet.first;
   if(state==='open'&&peerState==='ok'&&(now-ch.lastHeard>=QUIET_MS||now-oldest>=STALL_MS)){peerState='quiet';notify('peer-quiet')}
   tick=env.setTimeout(onTick,TICK_MS);
  }
  async function onChannelFrame(frame,from,meta){
   const offered=role==='host'?offers.get(from):null;
   if(offered&&frame.epoch===offered.keys.epoch){
    // The first packet on an offered channel: that joiner has our answer.
    if(!await unseal(frame,offered.keys.recvKey,from)||closed||offers.get(from)!==offered)return;
    if(frame.type===T_BYE){dropOffer(from);return}
    await takeOffer(offered);
   }
   const ch=channel;
   if(!ch||from!==ch.peer.pub||frame.epoch!==ch.epoch){
    // Our seated rival is still talking on a channel this page no longer has
    // (it reloaded, or the rival was offline while we knocked): knock again.
    if(role==='host'&&!ch&&seat&&from===seat.pub&&state==='away'&&env.now()-lastStaleKnock>=STALE_KNOCK_GAP_MS){lastStaleKnock=env.now();sendKnock()}
    return;
   }
   if(frame.type===T_DATA&&(frame.seq<1||frame.seq>ch.cum+RECEIVE_AHEAD))return;
   const body=await unseal(frame,ch.recvKey,from);
   if(!body||channel!==ch||closed)return;
   if(frame.type===T_BYE){
    let why='closed';try{why=JSON.parse(C.utf8Decode(body)).reason}catch(e){}
    // 'full': another joiner confirmed first.
    if(role==='guest'){finish(why==='replaced'||why==='full'?why:'host-left');return}
    // 'away': the rival's page closed or reloaded; it may come back with its resume token.
    closeChannel();peerState='left';setState('away',why==='away'?'peer-away':'peer-left');return;
   }
   if(frame.type===T_ACK){
    if(body.length<8||frame.seq<=ch.peerAckCount)return;
    ch.peerAckCount=frame.seq;heard(ch,meta&&meta.url);acknowledged(ch,get32(body,0),get32(body,4));return;
   }
   if(frame.type!==T_DATA||body.length<5)return;
   acknowledged(ch,get32(body,1),0);
   // A repeat means our acknowledgement was lost: say it again, nothing more.
   if(frame.seq<=ch.cum||ch.ahead.has(frame.seq)){sendAck(ch);return}
   heard(ch,meta&&meta.url);
   ch.ahead.set(frame.seq,{flags:body[0],payload:body.subarray(5)});
   while(ch.ahead.has(ch.cum+1)){const packet=ch.ahead.get(ch.cum+1);ch.ahead.delete(ch.cum+1);ch.cum++;assemble(ch,packet)}
   ch.sinceAck++;
   // Out of order: say what is missing at once. Otherwise coalesce, so a burst
   // of small messages costs a few acknowledgements rather than one each. Data
   // we send meanwhile carries the acknowledgement too. (A hidden tab may run
   // this short timer up to a second late, well inside the sender's timeout.)
   if(ch.ahead.size||ch.sinceAck>=6)sendAck(ch);
   else if(ch.ackTimer===null)ch.ackTimer=env.setTimeout(()=>{ch.ackTimer=null;if(!ch.dead)sendAck(ch)},ACK_DELAY_MS);
  }

  // ---- seat handshake ----
  function strangerAllowed(){
   const now=env.now();
   while(strangers.length&&now-strangers[0]>STRANGER_WINDOW_MS)strangers.shift();
   if(strangers.length>=STRANGER_MAX)return false;
   strangers.push(now);return true;
  }
  function refuse(peer,nonce,why){
   const now=env.now(),last=refusals.get(peer.pub);
   refusedRecently=refusedRecently.filter(at=>now-at<60000);
   if(last!==undefined&&now-last<REFUSE_GAP_MS||refusedRecently.length>=REFUSE_PER_MINUTE)return;
   refusals.delete(peer.pub);refusals.set(peer.pub,now);refusedRecently.push(now);
   if(refusals.size>64)refusals.delete(refusals.keys().next().value);
   handshake(T_REFUSE,peer,{t:'refuse',nonce,reason:why});
  }
  const sendAccept=target=>handshake(T_ACCEPT,peers.get(target.pub),{t:'accept',nonce:target.guestNonce,host:target.hostNonce,gz:env.gzip&&env.gunzip?1:0});
  function trustSeat(){if(sub&&typeof sub.trust==='function')sub.trust(seat?[seat.pub]:[])}
  // An offered joiner answered on its new channel: the seat is theirs, and
  // every other offer lapses (those joiners are told the room is full when
  // they ask again).
  async function takeOffer(taken){
   for(const other of offers.values()){
    env.clearTimeout(other.timer);
    if(other!==taken)post(T_BYE,other.keys.epoch,0,other.keys.sendKey,other.pub,C.utf8(JSON.stringify({t:'bye',reason:'full'})),{});
   }
   offers.clear();
   seat={pub:taken.pub,name:taken.name,n:taken.n,guestNonce:taken.guestNonce,hostNonce:taken.hostNonce,acceptedAt:taken.acceptedAt};
   trustSeat();
   await openChannel(taken.peer,taken.guestNonce,taken.hostNonce,taken.gz,taken.keys);
   if(announcer)announcer.setStatus('full');
   setState('open','peer-joined');
  }
  // A joiner that never confirmed (lost answer, gave up, cancelled): nothing
  // was taken, the room stays open for anyone.
  function dropOffer(pub){
   const offered=offers.get(pub);if(!offered)return;
   env.clearTimeout(offered.timer);offers.delete(pub);
   if(!closed)notify('offer-dropped');
  }
  async function onJoin(frame,from){
   if(role!=='host'||from===me||!C.isPublicKey(from))return;
   // One hash rejects requests without the proof, before any key agreement.
   if(!powValid(from,me,session.room,frame.head.subarray(2,10)))return;
   if(!peers.has(from)&&!strangerAllowed())return;
   let peer;try{peer=await peerKeys(from)}catch(e){return}
   const message=await readHandshake(frame,peer,'join');
   if(!message||closed||!validNonce(message.nonce)||!Number.isSafeInteger(message.n)||message.n<=0)return;
   const now=env.now();
   if(seat&&seat.pub===from){
    if(message.nonce===seat.guestNonce){if(now-seat.acceptedAt>=RESEND_GAP_MS){seat.acceptedAt=now;sendAccept(seat)}return}
    // An older counter is a replayed request, not a reload.
    if(message.n<=seat.n)return;
    // The seated player reloaded: same seat, new channel.
    seat={pub:from,name:D.cleanText(message.name,36),n:message.n,guestNonce:message.nonce,hostNonce:C.toHex(env.random(8)),acceptedAt:now};
    env.clearTimeout(joinTimer);joinTimer=null;
    await openChannel(peer,seat.guestNonce,seat.hostNonce,message.gz===1);
    sendAccept(seat);
    setState('open','peer-rejoined');
    return;
   }
   if(seat){refuse(peer,message.nonce,'full');return}
   if(retired.has(from)&&message.n<=retired.get(from))return;
   const previous=offers.get(from);
   if(previous){
    // The answer was lost: say it again.
    if(message.nonce===previous.guestNonce){if(now-previous.acceptedAt>=RESEND_GAP_MS){previous.acceptedAt=now;sendAccept(previous)}return}
    if(message.n<=previous.n)return;
    dropOffer(from);
   }
   const offered={pub:from,peer,name:D.cleanText(message.name,36),n:message.n,guestNonce:message.nonce,hostNonce:C.toHex(env.random(8)),acceptedAt:now,gz:message.gz===1,keys:null,timer:null};
   offered.keys=await channelKeys(peer,offered.guestNonce,offered.hostNonce);
   if(closed||seat||offers.has(from))return;
   while(offers.size>=MAX_OFFERS)dropOffer(offers.keys().next().value);
   offers.set(from,offered);
   offered.timer=env.setTimeout(()=>{if(offers.get(from)===offered)dropOffer(from)},OFFER_MS);
   sendAccept(offered);
  }
  // A joiner that leaves before its seat is confirmed says so with the handshake key.
  async function onJoinerBye(frame,from){
   const offered=role==='host'?offers.get(from):null;if(!offered)return;
   const message=await readHandshake(frame,offered.peer,'bye');
   if(message&&offers.get(from)===offered&&message.nonce===offered.guestNonce)dropOffer(from);
  }
  // The join's proof of work, found once per key and room in short slices.
  function joinProof(){
   if(powNonce&&powValid(me,hostPub,session.room,powNonce))return Promise.resolve(powNonce);
   if(!mining)mining=(async()=>{
    const prefix=powPrefix(me,hostPub,session.room),buffer=new Uint8Array(prefix.length+8),start=env.random(8);
    buffer.set(prefix);buffer.set(start,prefix.length);
    for(let counter=get32(start,4),i=1;;i++,counter=counter+1>>>0){
     put32(buffer,prefix.length+4,counter);
     if(leadingZeroBits(C.sha256(buffer))>=JOIN_POW_BITS){powNonce=buffer.slice(prefix.length);return powNonce}
     if(i%POW_SLICE===0){await new Promise(resolve=>env.setTimeout(resolve,0));if(closed)throw Error('Closed.')}
    }
   })();
   return mining;
  }
  async function sendJoin(){
   lastJoinAt=env.now();
   let nonce;try{nonce=await joinProof()}catch(e){return}
   if(closed||state!=='joining')return;
   handshake(T_JOIN,peers.get(hostPub),{t:'join',nonce:guestNonce,n:joinN,name:myName,gz:env.gzip&&env.gunzip?1:0},nonce).then(result=>{
    if(!closed&&state==='joining'&&result.sent&&!result.ok&&result.refused.length&&result.refused.every(r=>r.kind==='clock'))notify('relays');
   });
  }
  function beginJoin(change){
   closeChannel();peerState=null;
   guestNonce=C.toHex(env.random(8));joinN=Math.max(env.now(),joinN+1);joinAttempt=0;
   setState('joining',change);
   sendJoin();
   const next=()=>{
    joinTimer=env.setTimeout(()=>{
     joinTimer=null;if(closed||state!=='joining')return;
     if(++joinAttempt>=joinDelays.length){finish(pool.status().connected?(pool.status().clock?'clock':'no-answer'):'offline');return}
     sendJoin();notify('join-retry');next();
    },joinDelays[joinAttempt]);
   };
   env.clearTimeout(joinTimer);next();
  }
  async function onHostFrame(frame,from){
   if(role!=='guest'||from!==hostPub)return;
   const peer=peers.get(hostPub);if(!peer)return;
   if(frame.type===T_ACCEPT){
    const message=await readHandshake(frame,peer,'accept');
    if(!message||closed||state!=='joining'||message.nonce!==guestNonce||!validNonce(message.host))return;
    env.clearTimeout(joinTimer);joinTimer=null;
    const ch=await openChannel(peer,guestNonce,message.host,message.gz===1);
    // Confirm at once: the host keeps the seat only once it hears from us.
    sendAck(ch,true);
    setState('open','peer-joined');
   }else if(frame.type===T_REFUSE){
    const message=await readHandshake(frame,peer,'refuse');
    if(!message||closed||state!=='joining'||message.nonce!==guestNonce)return;
    finish(message.reason==='closed'?'closed':'full');
   }else if(frame.type===T_KNOCK){
    // The host restarted its page and asks us to shake hands again.
    const message=await readHandshake(frame,peer,'knock');
    if(!message||closed||!Number.isSafeInteger(message.n)||message.n<=lastKnock)return;
    lastKnock=message.n;beginJoin('rejoining');
   }
  }
  const sendKnock=()=>{const peer=seat&&peers.get(seat.pub);if(peer)handshake(T_KNOCK,peer,{t:'knock',n:Math.max(env.now(),1)})};
  // Quickly at first, then once a minute for as long as the rival is away.
  function knock(){
   if(closed||!seat||channel||role!=='host')return;
   sendKnock();
   const delay=knockAttempt<JOIN_RETRY_MS.length?JOIN_RETRY_MS[knockAttempt++]:AWAY_KNOCK_MS;
   env.clearTimeout(joinTimer);joinTimer=env.setTimeout(()=>{joinTimer=null;knock()},delay);
  }
  function onEvent(event,meta){
   inbound=inbound.then(()=>{
    if(closed||event.kind!==ROOM_KIND)return;
    const frame=parseFrame(event);if(!frame)return;
    // Channel epochs are never 0; a goodbye on epoch 0 comes from a joiner.
    if(frame.type===T_BYE&&frame.epoch===0)return onJoinerBye(frame,event.pubkey);
    if(frame.type===T_DATA||frame.type===T_ACK||frame.type===T_BYE)return onChannelFrame(frame,event.pubkey,meta);
    if(frame.type===T_JOIN)return onJoin(frame,event.pubkey);
    if(frame.epoch!==0||frame.seq!==0)return;
    return onHostFrame(frame,event.pubkey);
   }).catch(()=>{});
  }
  function onRelay(){
   // A relay came (back): repeat whatever is still waiting for an answer.
   const now=env.now(),ch=channel;
   if(role==='guest'&&state==='joining'&&now-lastJoinAt>=RESEND_GAP_MS)sendJoin();
   if(ch&&!ch.dead){for(const packet of ch.unacked.values())if(now-packet.sent>=RESEND_GAP_MS)transmit(ch,packet);armRetransmit(ch)}
  }
  function listen(){
   const filter=role==='host'?{kinds:[ROOM_KIND],'#p':[me]}:{kinds:[ROOM_KIND],authors:[hostPub],'#p':[me]};
   // The id is checked on arrival; the sender is proven by decryption, so the
   // slower signature check is skipped for room traffic.
   sub=pool.subscribe(filter,{verify:false,onEvent,onRelay});
   if(role==='host')trustSeat();else if(typeof sub.trust==='function')sub.trust([hostPub]);
   unwatch=pool.watch(()=>{if(!closed)notify('relays')});
  }
  function finish(why,sayGoodbye){
   if(closed)return finished;
   closed=true;
   const tasks=[],ch=channel,hostPeer=role==='guest'&&hostPub?peers.get(hostPub):null;
   if(sayGoodbye&&ch&&!ch.dead)tasks.push(post(T_BYE,ch.epoch,0,ch.sendKey,ch.peer.pub,C.utf8(JSON.stringify({t:'bye',reason:'closed'})),{}));
   // Leaving while the join is under way: the host may be holding the seat for us.
   else if(sayGoodbye&&state==='joining'&&hostPeer)tasks.push(handshake(T_BYE,hostPeer,{t:'bye',nonce:guestNonce}));
   for(const offered of offers.values())env.clearTimeout(offered.timer);
   offers.clear();
   if(announcer)tasks.push(announcer.close());
   env.clearTimeout(joinTimer);joinTimer=null;
   closeChannel();peerState=peerState?'left':null;
   state='closed';reason=why||'closed';notify('closed');
   // Give the goodbye and the listing removal a moment to leave before the
   // shared connections may be released.
   finished=new Promise(resolve=>{const timer=env.setTimeout(resolve,CLOSE_WAIT_MS);Promise.all(tasks).then(()=>{env.clearTimeout(timer);resolve()},()=>resolve())})
    .then(()=>{if(sub)sub.close();if(unwatch)unwatch();setup.release()});
   return finished;
  }

  session.status=sessionStatus;
  session.send=message=>{
   const ch=channel;
   if(closed||state!=='open'||!ch||ch.dead)throw Error('The online game is not connected.');
   const text=JSON.stringify(message);
   if(typeof text!=='string')throw Error('Nothing to send.');
   const raw=C.utf8(text);
   if(raw.length>MAX_MESSAGE_BYTES)throw Error('This update is too large to send online.');
   if(ch.buffered+raw.length>MAX_BUFFERED_BYTES)throw Error('Too many updates are waiting to be delivered. Check the connection.');
   ch.buffered+=raw.length;
   ch.packing=ch.packing.then(async()=>{
    if(ch.dead)return;
    let body=raw,flags=0;
    // A compressed body over the receiver's packed limit goes uncompressed
    // instead (it is at most MAX_MESSAGE_BYTES, which the receiver accepts).
    if(ch.gzip&&raw.length>=GZIP_MIN_BYTES)try{const packed=await env.gzip(raw);if(packed&&packed.length<raw.length&&packed.length<=MAX_PACKED_BYTES){body=packed;flags=F_GZIP}}catch(e){}
    if(ch.dead)return;
    ch.buffered+=body.length-raw.length;
    const count=Math.max(1,Math.ceil(body.length/CHUNK_BYTES));
    for(let i=0;i<count;i++)ch.queue.push({flags:(i===0?F_FIRST|flags:0)|(i===count-1?F_LAST:0),payload:body.subarray(i*CHUNK_BYTES,(i+1)*CHUNK_BYTES),seq:0,tries:0,first:0,sent:0,due:0,fast:false});
    pump(ch);
   }).catch(()=>{});
  };
  // Leaves the room. A host also withdraws the listing. Resolves once the
  // goodbye has had a moment to leave.
  session.close=()=>finish('closed',true);
  // Everything needed to pick this seat up again after a page reload. It holds
  // this room's private key: keep it in sessionStorage, never in a save file.
  session.resumeToken=()=>role==='host'
   ?{v:1,role,secret,room:session.room,code:session.code,listed:session.listed,info:D.cleanInfo(setup.info),relays:pool.urls.slice(),seat:seat?{pub:seat.pub,name:seat.name,n:seat.n}:null}
   :{v:1,role,secret,room:session.room,code:session.code,listed:session.listed,host:hostPub,hostName,name:myName,relays:pool.urls.slice(),n:joinN,knock:lastKnock,...(powNonce?{pow:C.toHex(powNonce)}:{})};
  if(role==='host'){
   // The explicit host action that lets a different player take the seat.
   session.reopenSeat=()=>{
    if(closed)return;
    const ch=channel;
    if(ch&&!ch.dead)post(T_BYE,ch.epoch,0,ch.sendKey,ch.peer.pub,C.utf8(JSON.stringify({t:'bye',reason:'replaced'})),{});
    if(seat)retired.set(seat.pub,seat.n);
    if(retired.size>64)retired.delete(retired.keys().next().value);
    env.clearTimeout(joinTimer);joinTimer=null;for(const offered of offers.values())env.clearTimeout(offered.timer);offers.clear();
    closeChannel();seat=null;peerState=null;trustSeat();
    announcer.setStatus('open');setState('waiting','seat-open');
   };
   session.updateListing=info=>{setup.info=D.cleanInfo(info);if(!closed)announcer.update(setup.info)};
   // Knock on the seated player's door again, for example after they went quiet.
   session.rejoin=()=>{if(closed||!seat)return;env.clearTimeout(joinTimer);joinTimer=null;closeChannel();peerState='left';knockAttempt=0;setState('away','rejoining');knock()};
  }else{
   // Ask the host for a fresh channel, for example after a long sleep.
   session.rejoin=()=>{if(!closed&&hostPub)beginJoin('rejoining')};
   // The page is closing or reloading: tell the host at once, without waiting
   // for encryption (sealed in advance) or answers. The session and its resume
   // token stay valid, so a reload still takes the seat back. True when sent.
   session.goodbye=()=>{
    const ch=channel;
    if(closed||state!=='open'||!ch||ch.dead||!ch.farewell||ch.farewellSent)return false;
    ch.farewellSent=true;
    pool.publish(roomEvent(ch.peer.pub,ch.farewell),{});
    return true;
   };
  }

  async function startHost(){
   if(!session.listed)codeAuth=(await D.codeKeys(env.subtle,session.code)).auth;
   if(closed)return;
   listen();
   announcer=D.createAnnouncer(pool,env,{secret,room:session.room,code:session.code,listed:session.listed,info:setup.info});
   announcer.onState=listing=>{
    if(closed)return;
    if(state==='connecting'&&listing.published)setState('waiting','listed');else notify('listing');
   };
   const resume=setup.resume;
   if(resume&&resume.seat){
    // The seat stays reserved for the same player; nothing is listed again.
    const peer=await peerKeys(resume.seat.pub);
    if(closed)return;
    seat={pub:peer.pub,name:D.cleanText(resume.seat.name,36),n:resume.seat.n,guestNonce:'',hostNonce:'',acceptedAt:0};
    trustSeat();
    announcer.setStatus('full');peerState='left';setState('away','resumed');knock();
   }else announcer.start();
  }
  async function startGuest(){
   if(state==='finding'){
    notify('finding');
    const found=await D.lookupCode(pool,env,session.code,{rules:setup.rules,check:setup.check});
    if(closed)return;
    if(!found.listing){finish(found.reason||'not-found');return}
    if(!found.listing.joinable){detail=found.listing.reason;finish(found.listing.status==='full'?'full':'incompatible');return}
    hostPub=found.listing.host;session.room=found.listing.room;session.listed=found.listing.listed;hostName=found.listing.bank||found.listing.name;
   }
   if(!session.listed){
    if(!session.code){finish('code');return}
    codeAuth=(await D.codeKeys(env.subtle,session.code)).auth;
    if(closed)return;
   }
   await peerKeys(hostPub);
   if(closed)return;
   listen();
   beginJoin('joining');
  }
  const start=role==='host'?startHost:startGuest;
  // Starts on the next turn so the caller can attach onStatus / onMessage first.
  Promise.resolve().then(start).catch(()=>finish('unsupported'));
  return session;
 }

 function requireSupport(env){const problem=supported(env);if(problem)throw Error(problem)}
 // options: {name, bank, scope, scenario, edition, rules, listed=true, relays, storage, env, pool, resume}
 // Returns the session at once; watch onStatus for 'listed' and 'peer-joined'.
 function hostRoom(options={}){
  const env=makeEnv(options);requireSupport(env);
  const resume=options.resume&&validResume(options.resume,'host')?options.resume:null;
  if(options.resume&&!resume)throw Error('This online game can no longer be resumed.');
  const info=D.cleanInfo(resume?resume.info:options),hold=acquire(resume?{...options,relays:options.relays||resume.relays}:options,env);
  return createSession({role:'host',env,pool:hold.pool,release:hold.release,secret:resume?resume.secret:C.secretFromRandom(env.random),
   room:resume?resume.room:D.roomId(env.random),code:resume?D.cleanRoomCode(resume.code):D.roomCode(env.random),listed:resume?!!resume.listed:options.listed!==false,info,resume});
 }
 // target: a listing from browseRooms, a room code, or null with options.resume.
 // options: {name, rules, check, relays, storage, env, pool, resume}
 function joinRoom(target,options={}){
  const env=makeEnv(options);requireSupport(env);
  const resume=options.resume&&validResume(options.resume,'guest')?options.resume:null;
  if(options.resume&&!resume)throw Error('This online game can no longer be resumed.');
  let room='',host='',code='',listed=true,hostName='';
  // An unlisted room's handshake key needs the code again after a reload.
  if(resume){room=resume.room;host=resume.host;code=D.cleanRoomCode(resume.code||'');listed=resume.listed!==false}
  else if(typeof target==='string'){code=D.cleanRoomCode(target);if(!code)throw Error(REASONS.code)}
  else if(target&&typeof target==='object'&&validRoom(target.room)&&C.isPublicKey(target.host)){room=target.room;host=target.host;listed=target.listed!==false;hostName=D.cleanText(target.bank||target.name||'',36);
   // An unlisted room is joined with its code, never by its key and room alone.
   if(!listed)throw Error(REASONS.code)}
  else throw Error('Choose a game to join.');
  const hold=acquire(resume?{...options,relays:options.relays||resume.relays}:options,env);
  const session=createSession({role:'guest',publicListing:!resume&&typeof target==='object',env,pool:hold.pool,release:hold.release,secret:resume?resume.secret:C.secretFromRandom(env.random),room,host,hostName,code,listed,
   name:resume?resume.name:options.name,rules:options.rules,check:options.check,resume});
  return session;
 }
 // onChange(list, state) fires whenever the visible list or the connection changes.
 function browseRooms(onChange,options={}){
  const env=makeEnv(options);requireSupport(env);
  const hold=acquire(options,env),browser=D.createBrowser(hold.pool,env,{rules:options.rules,check:options.check},onChange);
  return{list:browser.list,state:browser.state,close(){browser.close();hold.release()}};
 }
 return{ROOM_KIND,VERSION,REASONS,supported,reasonText,relaySummary,defaultEnv:roomEnv,gzip,gunzip,hostRoom,joinRoom,browseRooms,validResume,
  joinProofPrefix:powPrefix,leadingZeroBits,
  limits:{CHUNK_BYTES,WINDOW,RECEIVE_AHEAD,FANOUT,MAX_MESSAGE_BYTES,MAX_PACKED_BYTES,MAX_BUFFERED_BYTES,GZIP_MIN_BYTES,STRANGER_MAX,REFUSE_PER_MINUTE,JOIN_POW_BITS,MAX_OFFERS},
  timing:{RTO_MS,RTO_MAX_MS,ACK_DELAY_MS,TICK_MS,KEEPALIVE_MS,QUIET_MS,STALL_MS,RESEND_GAP_MS,JOIN_RETRY_MS,CLOSE_WAIT_MS,POOL_LINGER_MS,STRANGER_WINDOW_MS,REFUSE_GAP_MS,OFFER_MS,STALE_KNOCK_GAP_MS,AWAY_KNOCK_MS}};
})();
globalThis.OnlineRoom=OnlineRoom;
