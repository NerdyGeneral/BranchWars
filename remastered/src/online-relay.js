
// Online play, part 2 of 4: a small pool of public relay connections. Each
// relay is an outbound secure WebSocket used as a plain publish/subscribe pipe,
// so neither player needs port forwarding. The pool owns reconnection with
// backoff, subscriptions, paced publishing with acknowledgements, idle
// keepalive and duplicate suppression. It never trusts a relay: every incoming
// event is shape-checked, hashed, matched against the subscription that asked
// for it and rate-capped. WebSocket, timers, clock and randomness are injected
// so tests are deterministic.
const OnlineRelay=(()=>{
 // Measured live on 2026-12-15 from a Node 22 client. The first four accepted
 // unauthenticated kind-30078 listings, ephemeral room events with 60 KB of
 // content, NIP-09 deletions and an unpaced burst of twelve 16 KB events
 // (NIP-11 max_message_length: nos.lol and nostr.mom 131072, relay.nostr.net
 // 262144, relay.primal.net 1000000). relay.damus.io accepted the sizes but
 // rate-limited and then banned the burst (and rate-limited again in a later
 // live run with several players behind one address), so it only carries game
 // listings and their deletions, slowly; room traffic never goes there.
 // relay.snort.social closes sockets idle for 10 s and offchain.pub
 // refuses most events (web of trust), so neither is a default.
 const DEFAULT_RELAYS=Object.freeze(['wss://nos.lol','wss://relay.primal.net','wss://nostr.mom','wss://relay.nostr.net','wss://relay.damus.io']);
 // Publishing budget per relay: a token bucket (events per second, burst), a
 // bounded queue, a preference order and optionally the only event kinds it
 // receives. Unknown relays get the normal profile.
 const NORMAL_PROFILE=Object.freeze({rate:4,burst:12,queue:48,priority:0,kinds:null});
 const RELAY_PROFILES=Object.freeze({'wss://relay.damus.io':Object.freeze({rate:0.2,burst:2,queue:3,priority:-1,kinds:Object.freeze([30078,5])})});
 const RELAY_STORAGE_KEY='branchWarsOnlineRelays',MAX_RELAYS=8,MAX_FRAME_CHARS=200000,MAX_EVENT_CONTENT=70000;
 const CONNECT_TIMEOUT_MS=10000,PUBLISH_TIMEOUT_MS=8000,BACKOFF_MIN_MS=1000,BACKOFF_MAX_MS=60000,STABLE_MS=15000;
 const RATE_LIMIT_PAUSE_MS=60000,BAN_PAUSE_MS=600000,INBOUND_WINDOW_MS=10000,INBOUND_MAX_EVENTS=400,SEEN_LIMIT=1500;
 // Some networks and relays drop sockets that stay silent for about 100 s; a tiny
 // lookup on an otherwise idle socket keeps it open without chatter.
 // A socket can also stay open while nothing gets through any more (a hung relay
 // or a silently dropped connection): a lookup that gets no answer, or several
 // unanswered publishes in a row, closes it so the normal backoff reconnects.
 const IDLE_PING_MS=45000,PING_CHECK_MS=15000,PING_ANSWER_MS=15000,MAX_SILENT_TIMEOUTS=3,PING_ID='bwping';
 // Relays refuse events whose created_at is far from their own clock, and drop
 // short-lived (ephemeral) events after about a minute. Ephemeral events (room
 // traffic, whose receivers ignore created_at) are stamped a little ahead, and a
 // refusal that says which way we are off moves a learned correction for them
 // (doubling steps, capped) before the player is told to fix the computer's
 // clock. Listings keep this computer's own time: other players rank and age
 // them, and relays accept them minutes off.
 const EPHEMERAL_LEAD_S=30,CLOCK_STEP_S=60,CLOCK_MAX_S=900;
 // A relay counts as refusing our clock only while it keeps doing so: the same
 // kind of event being accepted clears it at once, and it lapses on its own
 // when nothing of that kind was refused for this long.
 const CLOCK_FORGET_MS=90000;
 const ZERO_ID='0'.repeat(64);

 // Accepts wss:// anywhere and ws:// for this computer only (local test relays).
 function normalizeRelayUrl(text){
  if(typeof text!=='string')return null;
  const match=text.trim().match(/^(wss?):\/\/([a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?|\[[0-9a-f:]{2,39}\])(?::([0-9]{1,5}))?(\/[A-Za-z0-9._~\/-]{0,120})?$/i);
  if(!match)return null;
  const scheme=match[1].toLowerCase(),host=match[2].toLowerCase(),port=match[3],path=(match[4]||'').replace(/\/+$/,'');
  if(port&&(Number(port)<1||Number(port)>65535))return null;
  if(scheme==='ws'&&!['localhost','127.0.0.1','[::1]'].includes(host))return null;
  if(scheme==='wss'&&!host.includes('.')&&host!=='localhost')return null;
  return scheme+'://'+host+(port?':'+port:'')+path;
 }
 // Text (one address per line, commas or spaces also accepted) or an array.
 function parseRelayList(input){
  const parts=(Array.isArray(input)?input:String(input??'').split(/[\s,]+/)).filter(x=>typeof x==='string'&&x.trim());
  const urls=[],invalid=[];
  for(const part of parts.slice(0,64)){
   const url=normalizeRelayUrl(part);
   if(!url)invalid.push(String(part).slice(0,80));else if(!urls.includes(url)&&urls.length<MAX_RELAYS)urls.push(url);
  }
  return{urls,invalid};
 }
 function loadRelays(storage){
  try{
   const saved=JSON.parse(storage.getItem(RELAY_STORAGE_KEY)||'null');
   if(Array.isArray(saved)){const parsed=parseRelayList(saved);if(parsed.urls.length)return{urls:parsed.urls,custom:true}}
  }catch(e){}
  return{urls:[...DEFAULT_RELAYS],custom:false};
 }
 // An empty list restores the defaults. Throws a player-facing message for bad input.
 function saveRelays(storage,input){
  const parsed=parseRelayList(input);
  if(parsed.invalid.length)throw Error('Not a valid relay address: '+parsed.invalid[0]+'. Addresses look like wss://relay.example.org');
  if(!parsed.urls.length){storage.removeItem(RELAY_STORAGE_KEY);return{urls:[...DEFAULT_RELAYS],custom:false}}
  storage.setItem(RELAY_STORAGE_KEY,JSON.stringify(parsed.urls));
  return{urls:parsed.urls,custom:true};
 }
 function tagValues(event,name){const out=[];for(const tag of event.tags)if(tag[0]===name&&tag.length>1)out.push(tag[1]);return out}
 function matchFilter(filter,event){
  if(!filter||typeof filter!=='object')return false;
  if(filter.ids&&!filter.ids.includes(event.id))return false;
  if(filter.kinds&&!filter.kinds.includes(event.kind))return false;
  if(filter.authors&&!filter.authors.includes(event.pubkey))return false;
  if(filter.since!==undefined&&event.created_at<filter.since)return false;
  if(filter.until!==undefined&&event.created_at>filter.until)return false;
  for(const key of Object.keys(filter)){
   if(key[0]!=='#')continue;
   const values=tagValues(event,key.slice(1));
   if(!filter[key].some(value=>values.includes(value)))return false;
  }
  return true;
 }
 // Why a relay refused something, reduced to what the player can act on.
 function refusalKind(message){
  const text=String(message||'').toLowerCase();
  if(/created_at|too late|too early|too old|too far|in the future|event expired|timestamp|clock/.test(text))return'clock';
  if(/rate[- ]?limit|too many|slow down|banned|throttl/.test(text))return'rate';
  if(/auth-required|restricted|blocked|not allowed|web of trust|policy|payment|paid|whitelist|pow:/.test(text))return'restricted';
  if(/duplicate/.test(text))return'duplicate';
  return'other';
 }
 const ephemeral=kind=>kind>=20000&&kind<30000;
 // Which way a clock refusal says our timestamp was off: 'behind' (too old),
 // 'ahead' (too new) or '' when the relay does not say.
 function clockDirection(message,kind){
  const text=String(message||'').toLowerCase();
  if(/too late|in the future|too new|newer than|too far ahead/.test(text))return'ahead';
  if(/event expired|too old|too early|older than|expired/.test(text))return'behind';
  // A vague answer about a short-lived event almost always means "too old".
  return ephemeral(kind)&&/created_at|too far|timestamp/.test(text)?'behind':'';
 }
 function defaultEnv(){
  const g=globalThis;
  return{WebSocket:g.WebSocket,setTimeout:(fn,ms)=>g.setTimeout(fn,ms),clearTimeout:id=>g.clearTimeout(id),now:()=>Date.now(),
   random:n=>g.crypto.getRandomValues(new Uint8Array(n))};
 }

 function profile(url){return RELAY_PROFILES[url]||NORMAL_PROFILE}

 function createPool(options={}){
  const env={...defaultEnv(),...(options.env||{})};
  const parsed=parseRelayList(options.urls&&options.urls.length?options.urls:DEFAULT_RELAYS);
  const relays=parsed.urls.map(url=>({url,profile:profile(url),ws:null,state:'idle',attempts:0,timer:null,connectTimer:null,openedAt:0,lastSent:0,error:'',notice:'',
   pending:new Map(),ready:new Set(),outbox:[],tokens:profile(url).burst,refilledAt:0,drainTimer:null,
   limitedUntil:0,restricted:false,clockKind:null,clockAt:0,inbound:[],trustedInbound:[],dropped:0,subRetry:new Map(),lastReceived:0,pingAt:0,timeouts:0}));
  const subs=new Map();
  let started=false,stopped=false,subCounter=0,lastSummary='',pingTimer=null,clockOffset=0,clockStep=0;
  const listeners=new Set();
  const pool={onStatus:options.onStatus||null,urls:parsed.urls.slice()};
  const send=(relay,frame)=>{try{if(relay.ws&&relay.state==='open'){relay.ws.send(JSON.stringify(frame));relay.lastSent=env.now();return true}}catch(e){}return false};
  function status(){
   const now=env.now(),connected=relays.filter(r=>r.state==='open').length,skewed=relays.filter(r=>r.clockKind!==null&&now-r.clockAt<CLOCK_FORGET_MS).length;
   return{total:relays.length,connected,started,stopped,
    // Every relay has failed at least once and none is open: most likely this
    // computer cannot reach them at all (offline, or a network that blocks them).
    unreachable:started&&!stopped&&connected===0&&relays.every(r=>r.attempts>0),clockOffset,
    // One odd relay proves nothing; half of the connected ones refusing our
    // timestamps points at this computer's clock.
    clock:skewed>0&&skewed*2>=Math.max(1,connected),
    relays:relays.map(r=>({url:r.url,state:r.state,limited:r.limitedUntil>now,restricted:r.restricted,error:r.error,notice:r.notice,queued:r.outbox.length}))};
  }
  function changed(){
   const s=status(),summary=s.connected+'/'+s.total+'/'+s.clock+'/'+s.stopped+'/'+s.unreachable+'/'+s.relays.map(r=>r.state[0]+(r.limited?'l':'')+(r.restricted?'r':'')).join('');
   if(summary===lastSummary)return;
   lastSummary=summary;
   if(typeof pool.onStatus==='function')try{pool.onStatus(s)}catch(e){}
   for(const listener of [...listeners])try{listener(s)}catch(e){}
  }
  function settle(relay,id,result){
   const waiting=relay.pending.get(id);if(!waiting)return;
   relay.pending.delete(id);env.clearTimeout(waiting.timer);waiting.done(result);
  }
  // A publish nobody answered: a few in a row with no other traffic from the
  // relay means the socket is dead even though it still looks open.
  function timedOut(relay,id){
   settle(relay,id,{ok:false,message:'no answer',kind:'timeout'});
   if(++relay.timeouts>=MAX_SILENT_TIMEOUTS&&relay.state==='open')drop(relay,'No answer.');
  }
  // ---- paced publishing: a token bucket and a bounded queue per relay ----
  function refill(relay){
   const now=env.now(),p=relay.profile;
   if(relay.refilledAt)relay.tokens=Math.min(p.burst,relay.tokens+(now-relay.refilledAt)*p.rate/1000);
   relay.refilledAt=now;
  }
  function drain(relay){
   env.clearTimeout(relay.drainTimer);relay.drainTimer=null;
   refill(relay);
   while(relay.outbox.length&&relay.tokens>=1&&relay.state==='open'){
    const item=relay.outbox.shift();
    if(!relay.pending.has(item.event.id))continue;
    if(!send(relay,['EVENT',item.event])){settle(relay,item.event.id,{ok:false,message:'disconnected',kind:'offline'});continue}
    relay.tokens-=1;
    // The answer clock starts when the event actually leaves.
    const waiting=relay.pending.get(item.event.id);
    waiting.timer=env.setTimeout(()=>timedOut(relay,item.event.id),item.timeout);
   }
   if(relay.outbox.length&&relay.state==='open')relay.drainTimer=env.setTimeout(()=>{relay.drainTimer=null;drain(relay)},Math.max(20,Math.ceil((1-relay.tokens)*1000/relay.profile.rate)));
  }
  function drop(relay,reason){
   // Called once per socket: forget it, fail what was waiting on it, retry later.
   const stable=relay.state==='open'&&env.now()-relay.openedAt>=STABLE_MS;
   env.clearTimeout(relay.connectTimer);relay.connectTimer=null;env.clearTimeout(relay.drainTimer);relay.drainTimer=null;
   const ws=relay.ws;relay.ws=null;relay.ready.clear();relay.outbox.length=0;relay.pingAt=0;relay.timeouts=0;
   if(ws){ws.onopen=ws.onmessage=ws.onclose=ws.onerror=null;try{ws.close()}catch(e){}}
   for(const id of [...relay.pending.keys()])settle(relay,id,{ok:false,message:'disconnected',kind:'offline'});
   for(const timer of relay.subRetry.values())env.clearTimeout(timer.id);relay.subRetry.clear();
   if(reason)relay.error=String(reason).slice(0,120);
   if(stopped){relay.state='closed';return}
   if(stable)relay.attempts=0;
   const base=Math.min(BACKOFF_MAX_MS,BACKOFF_MIN_MS*2**Math.min(relay.attempts,10)),jitter=0.75+env.random(1)[0]/510;
   relay.attempts++;relay.state='waiting';
   relay.timer=env.setTimeout(()=>{relay.timer=null;connect(relay)},Math.round(base*jitter));
   changed();
  }
  function connect(relay){
   if(stopped||relay.ws)return;
   let ws;
   relay.state='connecting';
   try{ws=new env.WebSocket(relay.url)}catch(e){relay.ws=null;drop(relay,'This browser could not open a relay connection.');return}
   relay.ws=ws;
   relay.connectTimer=env.setTimeout(()=>{relay.connectTimer=null;if(relay.ws===ws&&relay.state==='connecting')drop(relay,'No answer.')},CONNECT_TIMEOUT_MS);
   ws.onopen=()=>{
    if(relay.ws!==ws)return;
    env.clearTimeout(relay.connectTimer);relay.connectTimer=null;
    relay.state='open';relay.openedAt=relay.lastSent=relay.lastReceived=env.now();relay.error='';relay.tokens=relay.profile.burst;relay.refilledAt=env.now();
    for(const sub of subs.values())send(relay,['REQ',sub.id,...sub.filters]);
    changed();
    for(const sub of [...subs.values()])if(sub.onRelay)try{sub.onRelay(relay.url)}catch(e){}
   };
   ws.onmessage=message=>{if(relay.ws!==ws)return;relay.lastReceived=env.now();relay.timeouts=0;receive(relay,message&&message.data)};
   ws.onclose=()=>{if(relay.ws===ws)drop(relay,relay.state==='connecting'?'Could not connect.':'Connection lost.')};
   ws.onerror=()=>{if(relay.ws===ws)drop(relay,relay.state==='connecting'?'Could not connect.':'Connection lost.')};
   changed();
  }
  // Moves the learned clock correction one (growing) step. False when it is
  // already at the limit, which means the computer's clock really is wrong.
  function adjustClock(direction,stampedWith){
   // Several relays refusing the same event move the correction only once.
   if(stampedWith!==clockOffset)return true;
   const sign=direction==='behind'?1:-1;
   clockStep=clockStep*sign>0?clockStep*2:sign*CLOCK_STEP_S;
   const next=Math.max(-CLOCK_MAX_S,Math.min(CLOCK_MAX_S,clockOffset+clockStep));
   if(next===clockOffset)return false;
   clockOffset=next;return true;
  }
  // background: the publisher can do without this event (a closed listing's
  // marker or deletion), so its refusal never raises the clock warning.
  function noteRefusal(relay,message,waiting){
   const kind=refusalKind(message),eventKind=waiting.kind;
   if(kind==='clock'&&!waiting.background){
    const direction=ephemeral(eventKind)?clockDirection(message,eventKind):'';
    if(!direction||!adjustClock(direction,waiting.offset)){relay.clockKind=eventKind;relay.clockAt=env.now()}
   }
   else if(kind==='rate')pause(relay,message);
   else if(kind==='restricted')relay.restricted=true;
   return kind;
  }
  // A relay asking us to slow down gets nothing new for a while; what is queued for it is dropped.
  function pause(relay,message){
   relay.limitedUntil=Math.max(relay.limitedUntil,env.now()+(/banned/i.test(String(message))?BAN_PAUSE_MS:RATE_LIMIT_PAUSE_MS));
   const queued=relay.outbox.splice(0);
   for(const item of queued)settle(relay,item.event.id,{ok:false,message:'rate-limited',kind:'rate'});
  }
  // Separate budgets for authors a subscription trusts (the seated rival) and
  // for everyone else, so strangers cannot use up the rival's share.
  function withinBudget(relay,trusted){
   const now=env.now(),window=trusted?relay.trustedInbound:relay.inbound;
   while(window.length&&now-window[0]>INBOUND_WINDOW_MS)window.shift();
   if(window.length>=INBOUND_MAX_EVENTS){relay.dropped++;return false}
   window.push(now);return true;
  }
  function receive(relay,data){
   if(typeof data!=='string'||data.length>MAX_FRAME_CHARS)return;
   let frame;try{frame=JSON.parse(data)}catch(e){return}
   if(!Array.isArray(frame)||typeof frame[0]!=='string')return;
   const type=frame[0];
   if(type==='EVENT'){
    const sub=typeof frame[1]==='string'?subs.get(frame[1]):null,event=frame[2];
    // Cheap checks first; only events this subscription asked for count
    // against the inbound budget, and only then is the id hashed.
    if(!sub||!OnlineCrypto.wellFormedEvent(event,MAX_EVENT_CONTENT))return;
    if(sub.seen.has(event.id)||!sub.filters.some(filter=>matchFilter(filter,event)))return;
    if(!withinBudget(relay,sub.trusted.has(event.pubkey)))return;
    // Only a verified id is remembered, so a forged frame cannot shadow the real event.
    if(!OnlineCrypto.verifyEvent(event,sub.verify,MAX_EVENT_CONTENT))return;
    sub.seen.add(event.id);
    if(sub.seen.size>SEEN_LIMIT)sub.seen.delete(sub.seen.values().next().value);
    try{sub.onEvent(event,{url:relay.url,live:relay.ready.has(sub.id)})}catch(e){}
   }else if(type==='EOSE'){
    if(frame[1]===PING_ID){relay.pingAt=0;send(relay,['CLOSE',PING_ID]);return}
    const sub=typeof frame[1]==='string'?subs.get(frame[1]):null;if(!sub)return;
    relay.ready.add(sub.id);
    if(sub.onEose)try{sub.onEose(relay.url)}catch(e){}
   }else if(type==='OK'){
    if(typeof frame[1]!=='string')return;
    const ok=frame[2]===true,message=typeof frame[3]==='string'?frame[3].slice(0,200):'';
    const waiting=relay.pending.get(frame[1]);if(!waiting)return;
    const kind=ok?'':noteRefusal(relay,message,waiting);
    // The same kind of event being accepted again clears the clock suspicion.
    if(ok&&relay.clockKind===waiting.kind)relay.clockKind=null;
    settle(relay,frame[1],{ok:ok||kind==='duplicate',message,kind});
    changed();
   }else if(type==='NOTICE'){
    relay.notice=typeof frame[1]==='string'?frame[1].slice(0,200):'';
    if(refusalKind(relay.notice)==='rate')pause(relay,relay.notice);
    changed();
   }else if(type==='CLOSED'){
    if(frame[1]===PING_ID)return;
    const sub=typeof frame[1]==='string'?subs.get(frame[1]):null;if(!sub)return;
    relay.ready.delete(sub.id);
    const message=typeof frame[2]==='string'?frame[2].slice(0,200):'';
    if(refusalKind(message)==='restricted'){relay.restricted=true;changed();return}
    // The relay ended this subscription; ask again a few times, slowly.
    const previous=relay.subRetry.get(sub.id),tries=previous?previous.tries+1:1;
    if(previous)env.clearTimeout(previous.id);
    if(tries>4)return;
    const ws=relay.ws;
    relay.subRetry.set(sub.id,{tries,id:env.setTimeout(()=>{if(relay.ws===ws&&subs.has(sub.id))send(relay,['REQ',sub.id,...sub.filters])},5000*tries)});
   }
  }
  function pingIdle(){
   pingTimer=null;if(stopped)return;
   const now=env.now();
   for(const relay of relays){
    if(relay.state!=='open')continue;
    if(relay.pingAt&&relay.lastReceived>relay.pingAt)relay.pingAt=0;
    // The last lookup got no answer, and nothing else came back either.
    if(relay.pingAt&&now-relay.pingAt>=PING_ANSWER_MS){drop(relay,'No answer.');continue}
    if(!relay.pingAt&&(now-relay.lastSent>=IDLE_PING_MS||now-relay.lastReceived>=IDLE_PING_MS)&&send(relay,['REQ',PING_ID,{ids:[ZERO_ID],limit:1}]))relay.pingAt=now;
   }
   pingTimer=env.setTimeout(pingIdle,PING_CHECK_MS);
   // A lapsed clock suspicion is reported even when nothing else happens.
   changed();
  }
  pool.start=()=>{
   if(started||stopped)return pool;
   if(typeof env.WebSocket!=='function')throw Error('This browser cannot open the secure connections that online play needs.');
   started=true;for(const relay of relays)connect(relay);
   pingTimer=env.setTimeout(pingIdle,PING_CHECK_MS);
   changed();return pool;
  };
  pool.stop=()=>{
   if(stopped)return;stopped=true;
   env.clearTimeout(pingTimer);pingTimer=null;
   for(const relay of relays){env.clearTimeout(relay.timer);relay.timer=null;if(relay.ws&&relay.state==='open')for(const sub of subs.values())send(relay,['CLOSE',sub.id]);drop(relay,'');relay.state='closed'}
   subs.clear();changed();listeners.clear();
  };
  pool.status=status;
  // created_at for a new event: this computer's clock; short-lived events add
  // a small lead and the learned correction.
  pool.stamp=kind=>Math.floor(env.now()/1000)+(ephemeral(kind)?EPHEMERAL_LEAD_S+clockOffset:0);
  pool.watch=listener=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
  pool.connected=()=>relays.filter(r=>r.state==='open').map(r=>r.url);
  // handlers: onEvent(event,{url,live}) once per event id; onEose(url); onRelay(url)
  // when a relay (re)connects and the subscription has been re-sent to it;
  // verify:false skips the signature check (the id is still checked).
  pool.subscribe=(filters,handlers={})=>{
   if(stopped)throw Error('Online play is not connected.');
   const id='bw'+(++subCounter).toString(36)+OnlineCrypto.toHex(env.random(4));
   const sub={id,filters:(Array.isArray(filters)?filters:[filters]).slice(0,4),onEvent:handlers.onEvent||(()=>{}),onEose:handlers.onEose||null,onRelay:handlers.onRelay||null,verify:handlers.verify!==false,seen:new Set(),trusted:new Set()};
   subs.set(id,sub);
   for(const relay of relays)send(relay,['REQ',id,...sub.filters]);
   // trust(pubkeys): events from these authors get their own inbound budget.
   return{id,trust(keys){sub.trusted=new Set((Array.isArray(keys)?keys:[]).filter(key=>typeof key==='string').slice(0,4))},close(){
    if(!subs.delete(id))return;
    for(const relay of relays){relay.ready.delete(id);const retry=relay.subRetry.get(id);if(retry){env.clearTimeout(retry.id);relay.subRetry.delete(id)}send(relay,['CLOSE',id])}
   }};
  };
  // Sends a signed event to up to `max` connected relays, preferring relays that
  // are not asking us to slow down, then higher profile priority, then
  // `rank(url)` (higher first). choice: {max, rank, urls, timeout, background}.
  // Resolves {ok,sent,accepted:[url],refused:[{url,message,kind}]} on the first
  // acceptance or once every chosen relay has answered or timed out.
  pool.publish=(event,choice={})=>new Promise(resolve=>{
   const now=env.now(),rank=typeof choice.rank==='function'?choice.rank:()=>0;
   const usable=relays.filter(r=>r.state==='open'&&(!choice.urls||choice.urls.includes(r.url))&&r.outbox.length<r.profile.queue&&(!r.profile.kinds||r.profile.kinds.includes(event.kind)));
   let open=usable.filter(r=>!r.restricted&&r.limitedUntil<=now);
   // A relay that asked us to slow down is used only when nothing else is left.
   if(!open.length)open=usable.filter(r=>!r.restricted);
   if(!open.length)open=usable;
   for(const relay of open)refill(relay);
   // Spread load: among equally good relays, the one with the most publishing
   // budget left goes first.
   const budget=relay=>Math.floor(relay.tokens)-relay.outbox.length;
   open=open.map((relay,index)=>({relay,index,score:Number(rank(relay.url))||0}))
    .sort((a,b)=>b.relay.profile.priority-a.relay.profile.priority||b.score-a.score||budget(b.relay)-budget(a.relay)||a.index-b.index).slice(0,Math.max(1,choice.max||relays.length)).map(x=>x.relay);
   const result={ok:false,sent:0,accepted:[],refused:[]};
   let waiting=0,resolved=false;
   const finish=()=>{if(!resolved&&(result.ok||waiting===0)){resolved=true;resolve(result)}};
   for(const relay of open){
    if(relay.pending.has(event.id))continue;
    result.sent++;waiting++;
    relay.pending.set(event.id,{kind:event.kind,offset:clockOffset,background:!!choice.background,timer:null,
     done:answer=>{waiting--;if(answer.ok){result.ok=true;result.accepted.push(relay.url)}else result.refused.push({url:relay.url,message:answer.message,kind:answer.kind||'other'});finish()}});
    relay.outbox.push({event,timeout:choice.timeout||PUBLISH_TIMEOUT_MS});
   }
   for(const relay of open)if(relay.outbox.length&&relay.drainTimer===null)drain(relay);
   finish();
  });
  return pool;
 }
 return{DEFAULT_RELAYS,RELAY_PROFILES,NORMAL_PROFILE,RELAY_STORAGE_KEY,MAX_RELAYS,MAX_EVENT_CONTENT,normalizeRelayUrl,parseRelayList,loadRelays,saveRelays,matchFilter,refusalKind,clockDirection,defaultEnv,createPool,
  timing:{CONNECT_TIMEOUT_MS,PUBLISH_TIMEOUT_MS,BACKOFF_MIN_MS,BACKOFF_MAX_MS,STABLE_MS,RATE_LIMIT_PAUSE_MS,BAN_PAUSE_MS,INBOUND_WINDOW_MS,INBOUND_MAX_EVENTS,IDLE_PING_MS,PING_CHECK_MS,PING_ANSWER_MS,MAX_SILENT_TIMEOUTS,EPHEMERAL_LEAD_S,CLOCK_STEP_S,CLOCK_MAX_S,CLOCK_FORGET_MS}};
})();
globalThis.OnlineRelay=OnlineRelay;
