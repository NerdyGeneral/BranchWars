
// Online play, part 3 of 4: the public list of hosted games. A host publishes
// one small replaceable listing per room and refreshes it; anyone running the
// same build can read the list. An unlisted room uses the same event, but its
// topic tag is derived from the room code and its content is sealed with a key
// derived from that code, so it can only be found by typing the code.
// Everything received here comes from strangers: it is validated, clamped,
// capped and returned as plain data. Callers must still escape it for display.
const OnlineDirectory=(()=>{
 const PROTOCOL=1,APP='branchwars',LISTING_KIND=30078,DELETE_KIND=5,LOBBY_TOPIC='branchwars-remastered-lobby-1',CODE_TOPIC_PREFIX='branchwars-remastered-room-1-',SEALED_PREFIX='bw1:';
 // Hidden browser tabs may run timers only once a minute, so a listing counts as
 // stale only after several missed refreshes.
 // A full or closed marker expires no sooner than an open listing: relays
 // refuse an event whose expiration has passed, so a short one would be
 // refused outright from a computer whose clock is a couple of minutes slow.
 // While an earlier open listing may still be live on some relay, the host
 // keeps a fresh marker on every relay (HOLD_MS apart, and on reconnect), so a
 // relay that missed the change still answers with the newer, non-open version.
 const REFRESH_MS=60000,RETRY_MS=10000,STALE_MS=240000,LIVE_TOLERANCE_MS=600000,EXPIRY_S=300,CLOSED_EXPIRY_S=300,DELETE_DELAY_MS=1500,HOLD_MS=60000;
 const MAX_SHOWN=50,MAX_TRACKED=300,MAX_PER_HOST=2,MAX_CONTENT=2048,PRUNE_MS=15000,EMIT_DELAY_MS=40,LOOKUP_TIMEOUT_MS=9000,LOOKUP_SETTLE_MS=1200,LOOKUP_LIMIT=50;
 // When a relay's stored answer for a code is full (someone may be stuffing the
 // topic with junk), keep listening long enough to catch the host's next refresh.
 const LOOKUP_STUFFED_MS=REFRESH_MS+10000;
 const PROOF_TAG='c',PROOF_LABEL='branchwars-code-proof-1|',FINGERPRINT_LABEL='branchwars-fingerprint-1|',FINGERPRINT_LENGTH=4;
 const CODE_ALPHABET='ABCDEFGHJKMNPQRSTUVWXYZ23456789',CODE_LENGTH=8,CODE_ITERATIONS=100000,CODE_SALT='branchwars-online-room-code-1';
 const C=OnlineCrypto;

 function roomCode(random){
  // Rejection sampling keeps every character equally likely.
  let out='';
  while(out.length<CODE_LENGTH)for(const byte of random(16))if(byte<248&&out.length<CODE_LENGTH)out+=CODE_ALPHABET[byte%31];
  return out;
 }
 // '' unless the text is a complete room code; spaces, dashes and case are forgiven.
 function cleanRoomCode(text){
  const code=String(text??'').toUpperCase().replace(/[\s-]+/g,'');
  if(code.length!==CODE_LENGTH)return'';
  for(const ch of code)if(!CODE_ALPHABET.includes(ch))return'';
  return code;
 }
 function formatRoomCode(code){code=cleanRoomCode(code);return code?code.slice(0,4)+'-'+code.slice(4):''}
 function roomId(random){return C.toHex(random(8))}
 const codeKeyCache=new Map();
 // Slow on purpose: a short code must not be guessable from a published topic tag.
 async function codeKeys(subtle,code){
  code=cleanRoomCode(code);if(!code)throw Error('Enter the eight-character room code.');
  if(codeKeyCache.has(code))return codeKeyCache.get(code);
  const bytes=await C.pbkdf2(subtle,code,CODE_SALT,CODE_ITERATIONS,64);
  // topic: the public tag; auth: proves knowledge of the code (listing proof,
  // join handshake); key: seals an unlisted room's listing.
  const keys={topic:CODE_TOPIC_PREFIX+C.toHex(bytes.subarray(0,16)),auth:bytes.slice(16,32),key:bytes.slice(32)};
  if(codeKeyCache.size>=16)codeKeyCache.delete(codeKeyCache.keys().next().value);
  codeKeyCache.set(code,keys);return keys;
 }
 // Display text from a stranger: no control or direction-override characters,
 // single spaces, bounded length. Returns '' for anything that is not text.
 function cleanText(value,max){
  if(typeof value!=='string')return'';
  return value.slice(0,max*4).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g,' ').replace(/\s+/g,' ').trim().slice(0,max).trim();
 }
 const cleanKey=value=>typeof value==='string'&&/^[a-z][a-z0-9_-]{0,23}$/.test(value)?value:'';
 function cleanInfo(raw){
  raw=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  return{name:cleanText(raw.name,36),bank:cleanText(raw.bank,36),scope:cleanKey(raw.scope),scenario:cleanKey(raw.scenario),edition:cleanText(raw.edition,40),
   rules:typeof raw.rules==='string'&&/^[A-Za-z0-9._:+-]{1,80}$/.test(raw.rules)?raw.rules:''};
 }
 function sealAad(pubkey,room){return C.utf8('branchwars-listing-1|'+pubkey+'|'+room)}
 // A listed room's code tag can be copied by anyone, so the listing also
 // carries this proof that its own author knows the code. It is bound to the
 // author's key and room, so copying it onto another listing does not work.
 function codeProof(keys,pubkey,room){return C.toHex(C.hmacSha256(keys.auth,C.utf8(PROOF_LABEL+pubkey+'|'+room)))}
 // A short tag that tells look-alike listings apart: derived from the host's
 // key and room, shown in the list and on the host's own screen.
 function fingerprint(pubkey,room){
  const bytes=C.sha256(C.utf8(FINGERPRINT_LABEL+pubkey+'|'+room));let out='';
  for(const byte of bytes)if(byte<248&&out.length<FINGERPRINT_LENGTH)out+=CODE_ALPHABET[byte%31];
  return out;
 }
 // keys: the room's code keys (always for unlisted rooms, optional for listed ones).
 async function buildListing(env,{secret,room,info,status,listed,keys,created,createdAt}){
  if(!/^[0-9a-f]{16}$/.test(room))throw Error('Invalid room.');
  if(!listed&&!keys)throw Error('An unlisted room needs a room code.');
  const body=JSON.stringify({v:PROTOCOL,app:APP,room,...cleanInfo(info),status,created});
  const tags=[['d',room]],pubkey=C.publicKey(secret);
  if(listed)tags.push(['t',LOBBY_TOPIC]);
  if(keys){tags.push(['t',keys.topic]);if(listed)tags.push([PROOF_TAG,codeProof(keys,pubkey,room)])}
  tags.push(['expiration',String(createdAt+(status==='open'?EXPIRY_S:CLOSED_EXPIRY_S))]);
  let content=body;
  if(!listed){
   const iv=env.random(12),key=await C.aesKey(env.subtle,keys.key);
   content=SEALED_PREFIX+C.toBase64(C.concat(iv,await C.aesEncrypt(env.subtle,key,iv,C.utf8(body),sealAad(pubkey,room))));
  }
  return C.signEvent({created_at:createdAt,kind:LISTING_KIND,tags,content},secret,env.random(32));
 }
 function buildDeletion(env,{secret,room,eventId,createdAt}){
  const tags=[['a',LISTING_KIND+':'+C.publicKey(secret)+':'+room],['k',String(LISTING_KIND)]];
  if(eventId)tags.unshift(['e',eventId]);
  return C.signEvent({created_at:createdAt,kind:DELETE_KIND,tags,content:''},secret,env.random(32));
 }
 function listingFromBody(event,text,listed){
  if(typeof text!=='string'||text.length>MAX_CONTENT)return null;
  let raw;try{raw=JSON.parse(text)}catch(e){return null}
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.app!==APP||!Number.isSafeInteger(raw.v)||raw.v<1||raw.v>9999)return null;
  const room=event.tags.find(tag=>tag[0]==='d');
  if(!room||!/^[0-9a-f]{16}$/.test(room[1]||'')||raw.room!==room[1])return null;
  if(!['open','full','closed'].includes(raw.status))return null;
  const updated=event.created_at,created=Number.isSafeInteger(raw.created)?Math.min(updated,Math.max(updated-172800,raw.created)):updated;
  return{id:event.pubkey+':'+room[1],host:event.pubkey,room:room[1],fingerprint:fingerprint(event.pubkey,room[1]),...cleanInfo(raw),proto:raw.v,status:raw.status,created,updated,listed,eventId:event.id};
 }
 // Public listings parse synchronously; sealed ones need the room's code keys.
 function parsePublicListing(event){
  if(!event||event.kind!==LISTING_KIND||event.content.startsWith(SEALED_PREFIX))return null;
  if(!event.tags.some(tag=>tag[0]==='t'&&tag[1]===LOBBY_TOPIC))return null;
  return listingFromBody(event,event.content,true);
 }
 async function parseCodeListing(env,event,keys){
  if(!event||event.kind!==LISTING_KIND||!event.tags.some(tag=>tag[0]==='t'&&tag[1]===keys.topic))return null;
  if(!event.content.startsWith(SEALED_PREFIX)){
   // Anyone can copy the code tag: a public listing counts only with the proof.
   const room=event.tags.find(tag=>tag[0]==='d'),proof=event.tags.find(tag=>tag[0]===PROOF_TAG);
   if(!room||!proof||typeof room[1]!=='string'||proof[1]!==codeProof(keys,event.pubkey,room[1]))return null;
   return parsePublicListing(event);
  }
  if(event.content.length>MAX_CONTENT*2)return null;
  const sealed=C.fromBase64(event.content.slice(SEALED_PREFIX.length)),room=event.tags.find(tag=>tag[0]==='d');
  if(!sealed||sealed.length<29||!room)return null;
  const plain=await C.aesDecrypt(env.subtle,await C.aesKey(env.subtle,keys.key),sealed.subarray(0,12),sealed.subarray(12),sealAad(event.pubkey,room[1]));
  return plain?listingFromBody(event,C.utf8Decode(plain),false):null;
 }
 // '' when this build can join the listing, otherwise a plain reason.
 function joinProblem(listing,options={}){
  if(listing.status==='full')return'This game already has two players.';
  if(listing.status!=='open')return'This game has closed.';
  if(listing.proto!==PROTOCOL)return'Hosted from a different version of the game.';
  if(options.rules&&listing.rules!==options.rules)return'Hosted from a different version of the game.';
  if(typeof options.check==='function'){
   let reason='';try{reason=options.check(listing)}catch(e){reason='This game cannot be checked.'}
   if(reason)return cleanText(String(reason),120)||'This game cannot be joined from this build.';
  }
  return'';
 }

 // Host side: keeps one room's listing fresh until it fills or closes.
 function createAnnouncer(pool,env,room){
  // openUntil: when the last open listing expires (this computer's clock).
  const state={status:'open',info:cleanInfo(room.info),created:Math.floor(env.now()/1000),lastCreatedAt:0,lastEvent:null,timer:null,deleteTimer:null,holdTimer:null,openUntil:0,stopped:false,published:false,error:'',busy:Promise.resolve()};
  const announcer={onState:null};
  const report=()=>{if(typeof announcer.onState==='function')try{announcer.onState({published:state.published,status:state.status,error:state.error})}catch(e){}};
  const arm=ms=>{env.clearTimeout(state.timer);state.timer=state.stopped||state.status!=='open'?null:env.setTimeout(()=>{state.timer=null;publish()},ms)};
  // A replaceable event only replaces an older one, so timestamps must advance.
  function nextStamp(){const createdAt=Math.max(Math.floor(env.now()/1000),state.lastCreatedAt+1);state.lastCreatedAt=createdAt;return createdAt}
  async function publishOnce(choice){
   const keys=room.code?await codeKeys(env.subtle,room.code):null,status=state.status,createdAt=nextStamp();
   if(status==='open')state.openUntil=Math.max(state.openUntil,env.now()+EXPIRY_S*1000);
   const event=await buildListing(env,{secret:room.secret,room:room.room,info:state.info,status,listed:!!room.listed,keys,created:state.created,createdAt});
   state.lastEvent=event;
   // A refused marker or deletion says nothing about the room's own traffic,
   // so it never raises the clock warning.
   const result=await pool.publish(event,{...choice,background:status!=='open'});
   if(state.lastEvent!==event)return result;
   // Only the open listing's fate is reported: a marker that a relay refuses
   // changes nothing for the players in the room.
   state.published=result.ok&&status==='open';
   state.error=result.ok||status!=='open'?'':!result.sent?'offline':result.refused.some(r=>r.kind==='clock')?'clock':'refused';
   report();
   return result;
  }
  // One publish at a time, in order, so a close marker can never be overtaken.
  function publish(){
   const job=state.busy.then(()=>publishOnce()).catch(()=>({ok:false,sent:0,refused:[]}));
   state.busy=job;
   return job.then(result=>{if(state.busy===job)arm(result.ok?REFRESH_MS:RETRY_MS);return result});
  }
  // Asks relays to forget every version of the listing up to now; the next
  // listing gets a later timestamp, so it is not covered.
  function forget(choice){
   const createdAt=Math.max(Math.floor(env.now()/1000),state.lastCreatedAt);state.lastCreatedAt=createdAt;
   return pool.publish(buildDeletion(env,{secret:room.secret,room:room.room,eventId:state.lastEvent&&state.lastEvent.id,createdAt}),{...choice,background:true});
  }
  function retire(){
   // Tell live browsers first, then ask relays to forget the listing.
   env.clearTimeout(state.deleteTimer);
   const marker=publish();
   return new Promise(resolve=>{
    state.deleteTimer=env.setTimeout(()=>{
     state.deleteTimer=null;
     marker.then(()=>hold()).then(()=>{holdArm();resolve()},resolve);
    },DELETE_DELAY_MS);
   });
  }
  // A relay that missed the marker or the deletion (offline, busy, or one that
  // keeps old versions) could still offer the earlier open listing to a new
  // browser until that listing expires. Until then every round repeats the
  // deletion and leaves a newer marker on every relay, so whichever relays a
  // new browser asks, the newest version it gets is not open. Once the open
  // listing has expired, a last deletion tidies up.
  const holding=()=>!state.stopped&&state.status!=='open'&&env.now()<state.openUntil;
  function holdArm(){
   env.clearTimeout(state.holdTimer);state.holdTimer=null;
   if(!holding())return;
   state.holdTimer=env.setTimeout(()=>{state.holdTimer=null;hold().then(holdArm)},Math.min(HOLD_MS,Math.max(0,state.openUntil-env.now())));
  }
  // One round, in order with every other publish; urls: only these relays.
  function hold(urls){
   const choice=urls?{urls}:{};
   const job=state.busy.then(()=>{
    if(state.status==='open')return null;
    const gone=forget(choice);
    return holding()?publishOnce(choice):gone;
   }).catch(()=>null);
   state.busy=job;
   return job;
  }
  const unwatch=pool.watch(()=>{
   // A relay that connects later has never seen this room.
   const urls=pool.connected(),fresh=urls.filter(url=>!announcer.seen.has(url));
   announcer.seen=new Set(urls);
   if(fresh.length&&holding()){hold(fresh);return}
   if(!fresh.length||state.stopped||state.status!=='open')return;
   const event=state.lastEvent;
   if(!event){publish();return}
   // Same event, so no new timestamp: several relays connecting at once must not
   // push the listing's clock ahead.
   pool.publish(event,{urls:fresh}).then(result=>{
    if(!result.ok||state.lastEvent!==event||state.status!=='open')return;
    state.published=true;state.error='';report();
   });
  });
  announcer.seen=new Set(pool.connected());
  announcer.start=()=>{publish();return announcer};
  announcer.update=info=>{state.info=cleanInfo(info);if(!state.stopped&&state.status==='open')publish()};
  announcer.setStatus=status=>{
   if(state.stopped||status===state.status||!['open','full','closed'].includes(status))return Promise.resolve();
   state.status=status;state.published=false;
   if(status==='open'){env.clearTimeout(state.deleteTimer);state.deleteTimer=null;env.clearTimeout(state.holdTimer);state.holdTimer=null;return publish()}
   env.clearTimeout(state.timer);state.timer=null;
   return retire();
  };
  announcer.close=()=>{
   if(state.stopped)return Promise.resolve();
   // A full room was already retired when its seat was taken.
   const done=state.status==='open'?announcer.setStatus('closed'):Promise.resolve();
   state.stopped=true;env.clearTimeout(state.timer);state.timer=null;env.clearTimeout(state.holdTimer);state.holdTimer=null;unwatch();
   return done;
  };
  announcer.state=()=>({published:state.published,status:state.status,error:state.error});
  return announcer;
 }

 // Browsing side: a live, sanitised, capped and sorted list of open games.
 // options: {rules, check(listing)->reason}. onChange(list, state) is debounced.
 // Claimed timestamps never decide ranking or age on their own: a listing's
 // hosting time is estimated as (when this page first saw it) minus (how long
 // the host says it has been open), so a future-dated listing gains nothing.
 function createBrowser(pool,env,options,onChange){
  const entries=new Map();
  let closed=false,loaded=false,emitTimer=null,pruneTimer=null,lastJson='';
  function list(){
   const now=env.now(),shown=[];
   for(const entry of entries.values()){
    if(entry.status!=='open')continue;
    const reason=joinProblem(entry,options),since=entry.hostedAt;
    shown.push({id:entry.id,host:entry.host,room:entry.room,fingerprint:entry.fingerprint,name:entry.name,bank:entry.bank,scope:entry.scope,scenario:entry.scenario,edition:entry.edition,rules:entry.rules,proto:entry.proto,
     status:entry.status,listed:true,created:entry.created,updated:entry.updated,hostedAt:since,ageSeconds:Math.max(0,Math.round((now-since)/1000)),joinable:!reason,reason});
   }
   shown.sort((a,b)=>Number(b.joinable)-Number(a.joinable)||b.hostedAt-a.hostedAt||(a.id<b.id?-1:1));
   if(shown.length<=MAX_SHOWN)return shown;
   // Under load, reserve a place for distinct bank names before repeating
   // any one name. Fingerprints still distinguish legitimate duplicates.
   const result=[];
   for(const joinable of [true,false]){
    const names=new Set(),extra=[];
    for(const entry of shown){
     if(entry.joinable!==joinable)continue;
     const key=(entry.bank||entry.name).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
     if(names.has(key))extra.push(entry);
     else{names.add(key);result.push(entry)}
    }
    result.push(...extra);
   }
   return result.slice(0,MAX_SHOWN);
  }
  function state(){
   // Only our own relays refusing our own events say anything about this
   // computer's clock; other people's listings cannot.
   const relays=pool.status();
   return{loaded,connected:relays.connected,total:relays.total,unreachable:!!relays.unreachable,clock:!!relays.clock};
  }
  function emitList(){
   emitTimer=null;if(closed)return;
   const current=list(),snapshot=state(),json=JSON.stringify([current.map(x=>[x.id,x.updated,x.joinable,x.reason,Math.floor(x.ageSeconds/60)]),snapshot]);
   if(json===lastJson)return;
   lastJson=json;
   try{onChange(current,snapshot)}catch(e){}
  }
  const schedule=()=>{if(!closed&&emitTimer===null)emitTimer=env.setTimeout(emitList,EMIT_DELAY_MS)};
  function prune(){
   pruneTimer=null;if(closed)return;
   const now=env.now();
   for(const [id,entry] of entries)if(now-entry.seenAt>STALE_MS)entries.delete(id);
   // Ages are shown to the player, so look again on this slow tick as well; the
   // list is only handed on when something visible changed.
   schedule();
   pruneTimer=env.setTimeout(prune,PRUNE_MS);
  }
  function accept(event,meta){
   if(closed)return;
   const listing=parsePublicListing(event);if(!listing)return;
   const now=env.now(),stamp=listing.updated*1000,existing=entries.get(listing.id);
   if(existing&&existing.updated>=listing.updated)return;
   let seenAt;
   if(meta&&meta.live){
    // A refresh that arrives while we are watching is fresh whatever its
    // timestamp says, within reason; that keeps the list usable when this
    // computer's clock is a few minutes off.
    if(Math.abs(now-stamp)>LIVE_TOLERANCE_MS)return;
    seenAt=now;
   }else{
    if(stamp>now+120000)return;
    seenAt=Math.min(now,stamp);
    if(now-seenAt>STALE_MS)return;
   }
   if(!existing){
    const mine=[...entries.values()].filter(entry=>entry.host===listing.host).sort((a,b)=>a.seenAt-b.seenAt);
    while(mine.length>=MAX_PER_HOST)entries.delete(mine.shift().id);
    if(entries.size>=MAX_TRACKED){
     for(const [id,entry] of entries)if(now-entry.seenAt>STALE_MS)entries.delete(id);
     // Still full: a burst of new keys must not push out games already shown.
     if(entries.size>=MAX_TRACKED)return;
    }
   }
   // Fixed at the first sighting; later refreshes cannot move it.
   entries.set(listing.id,{...listing,seenAt,hostedAt:existing?existing.hostedAt:seenAt-Math.max(0,listing.updated-listing.created)*1000});
   schedule();
  }
  const sub=pool.subscribe({kinds:[LISTING_KIND],'#t':[LOBBY_TOPIC],since:Math.floor((env.now()-STALE_MS)/1000)-60,limit:150},{verify:true,onEvent:accept,onEose:()=>{if(!loaded){loaded=true;lastJson='';schedule()}}});
  const unwatch=pool.watch(()=>{lastJson='';schedule()});
  pruneTimer=env.setTimeout(prune,PRUNE_MS);
  schedule();
  return{list,state,close(){
   if(closed)return;closed=true;
   env.clearTimeout(emitTimer);env.clearTimeout(pruneTimer);sub.close();unwatch();entries.clear();
  }};
 }

 // Finds a room by its code, listed or not. Resolves {listing, reason} where
 // reason is '' | 'not-found' | 'full' | 'closed' | 'offline' | 'code'. Only
 // listings that prove knowledge of the code count, so copying a room's code
 // tag onto another listing cannot redirect the player.
 async function lookupCode(pool,env,code,options={}){
  let keys;try{keys=await codeKeys(env.subtle,code)}catch(e){return{listing:null,reason:'code'}}
  return new Promise(resolve=>{
   const found=new Map(),ended=new Set(),stored=new Map();
   let done=false,settleTimer=null,work=Promise.resolve(),stuffed=false,extended=false;
   const openListing=()=>[...found.values()].sort((a,b)=>b.updated-a.updated).find(listing=>listing.status==='open');
   const finish=()=>{
    if(done)return;
    // A relay sent as many stored matches as we asked for, none of them a
    // proven open game: wait for the host's next live refresh instead.
    if(stuffed&&!extended&&!openListing()){extended=true;env.clearTimeout(timeout);env.clearTimeout(settleTimer);settleTimer=null;timeout=env.setTimeout(finish,LOOKUP_STUFFED_MS);return}
    done=true;
    env.clearTimeout(timeout);env.clearTimeout(settleTimer);sub.close();
    const all=[...found.values()].sort((a,b)=>b.updated-a.updated),open=openListing();
    if(open)resolve({listing:{...open,joinable:!joinProblem(open,options),reason:joinProblem(open,options)},reason:''});
    else resolve({listing:null,reason:all.length?all[0].status:pool.connected().length?'not-found':'offline'});
   };
   const settle=()=>{if(settleTimer===null)settleTimer=env.setTimeout(()=>{settleTimer=null;finish()},LOOKUP_SETTLE_MS)};
   let timeout=env.setTimeout(finish,options.timeout||LOOKUP_TIMEOUT_MS);
   const sub=pool.subscribe({kinds:[LISTING_KIND],'#t':[keys.topic],limit:LOOKUP_LIMIT},{verify:true,
    onEvent:(event,meta)=>{
     if(meta&&!meta.live&&meta.url){const count=(stored.get(meta.url)||0)+1;stored.set(meta.url,count);if(count>=LOOKUP_LIMIT)stuffed=true}
     if(found.size>=20)return;
     work=work.then(()=>parseCodeListing(env,event,keys)).then(listing=>{
      if(!listing||done)return;
      const now=env.now(),previous=found.get(listing.id);
      if(listing.updated*1000>now+LIVE_TOLERANCE_MS||now-listing.updated*1000>LIVE_TOLERANCE_MS)return;
      if(!previous||previous.updated<listing.updated)found.set(listing.id,listing);
      if(listing.status==='open')settle();
     }).catch(()=>{});
    },
    onEose:url=>{ended.add(url);const open=pool.connected();if(open.length&&open.every(u=>ended.has(u)))work.then(()=>{if(!stuffed||openListing())settle()})}});
  });
 }
 return{PROTOCOL,APP,LISTING_KIND,DELETE_KIND,LOBBY_TOPIC,CODE_TOPIC_PREFIX,SEALED_PREFIX,CODE_ALPHABET,CODE_LENGTH,CODE_ITERATIONS,
  roomCode,cleanRoomCode,formatRoomCode,roomId,codeKeys,codeProof,fingerprint,cleanText,cleanInfo,buildListing,buildDeletion,parsePublicListing,parseCodeListing,joinProblem,createAnnouncer,createBrowser,lookupCode,
  timing:{REFRESH_MS,RETRY_MS,STALE_MS,LIVE_TOLERANCE_MS,EXPIRY_S,CLOSED_EXPIRY_S,DELETE_DELAY_MS,HOLD_MS,PRUNE_MS,EMIT_DELAY_MS,LOOKUP_TIMEOUT_MS,LOOKUP_SETTLE_MS,LOOKUP_STUFFED_MS},
  limits:{MAX_SHOWN,MAX_TRACKED,MAX_PER_HOST,MAX_CONTENT,LOOKUP_LIMIT}};
})();
globalThis.OnlineDirectory=OnlineDirectory;
