/* Online Game. Two players meet through a room code or the open-games list.
   Public relays pass encrypted messages. The host's browser owns the campaign,
   exactly as in Direct play, and every order passes the same validation. */
(function(root){
'use strict';
const guestKey='bw4.online.guest',profileKey='bw4.online.profile';
const sizes={c1:'1 market',c2:'2 markets',c4:'4 markets'};
// Change this whenever the rules change, so mismatched copies cannot share a room.
const build='4.9.0';
function rules(){return 'bwr-'+OnlineCrypto.toHex(OnlineCrypto.sha256(OnlineCrypto.utf8('remastered '+build))).slice(0,20)}
const edition=o=>o.world?'Core IIII 4.9':o.scale?'Core IIII 4.8':o.nation?'Core IIII 4.7':o.divisions?'Core IIII 4.6':o.boomtowns?'Core IIII 4.4':'Core IIII 4.3';
// Tests replace this with in-memory relays.
let connection=()=>({});
function problem(){
 try{
   const text=OnlineRoom.supported(connection().env);
   return text&&root.isSecureContext===false?'Online Game needs a secure page. Open the downloaded game file on this computer instead of the http address.':text;
 }catch{return 'This browser cannot play online. Use a current version of Chrome, Edge or Firefox.'}
}
const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
const write=(key,value)=>{try{value===null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value))}catch{}};
function savedSeat(){
 const x=read(guestKey);
 return x&&OnlineRoom.validResume(x.token,'guest')&&Date.now()-x.time<14*864e5?x:null;
}
const age=s=>s<60?'just now':s<3600?Math.floor(s/60)+' min ago':Math.floor(s/3600)+' h ago';
function create(s,{btn,esc,page,manage,create:room,rand,detail,live,refresh,linked,lost,receive}){
 let host=false,session=null,browser=null,games=[],relays=null,unread=0,saved=false,inbox=Promise.resolve(),state='',why='',view='';
 let wasOpen=false,hostName='',shape='',failed=new Map(),joining=null,stopped=false;
 const messages=[];
 const connected=()=>!!session&&state==='open';
 const element=()=>s.entered?s.dialog:s.root;
 const node=q=>element()?.querySelector(q);
 const profile=()=>({name:'',listed:true,...read(profileKey)});
 const code=()=>session?.code?OnlineDirectory.formatRoomCode(session.code):'';
 function checkpoint(){
   try{DirectStore.save(s.r);saved=true}
   catch(err){
     if(!s.storageWarning)s.api.toast(err.conflict?err.message:'Host autosave failed. Download a private backup before closing.');
     s.storageWarning=true;saved=false;
   }
 }
 function progress(){const p=s.packet;return p.game.over?'Final':p.ready+'/'+p.count+' locked'}
 const health=()=>connected()?(session.status().peerState==='quiet'?'Rival quiet':'Connected'):state==='away'?'Rival away':state==='joining'||state==='connecting'||state==='finding'?'Reconnecting':'Offline';
 const compact=()=>unread?unread+' new':connected()?progress():health();
 function status(){
   const p=s.packet,turn=!connected()||p.game.over?'':p.locked?'Waiting for '+(host?'guest':'host'):'Your move';
   return ['Online · '+health(),progress(),unread?unread+' new':turn].filter(Boolean).join(' · ');
 }
 function note(text,error=false){
   const good=node('[data-online-note]'),bad=node('[data-net-error]');
   if(good)good.textContent=error?'':text;
   if(bad)bad.textContent=error?text:'';
   if(!good&&error&&s.entered)s.api.toast(text);
 }
 function relayText(){
   const r=relays;
   if(r?.clock)return 'Relay servers refuse this computer’s messages because its clock is wrong. Set the date and time automatically, then retry.';
   return r?OnlineRoom.relaySummary(r):'';
 }
 function stopBrowser(){const b=browser;browser=null;games=[];try{b?.close()}catch{}}
 function drop(say=true){
   const old=session;session=null;state='';
   if(old){old.onMessage=old.onStatus=null;if(say)old.close();}
 }
 function remember(){
   if(!session)return;
   if(host){if(s.r)s.r.onlineToken=session.resumeToken()}
   else write(guestKey,{token:session.resumeToken(),name:hostName,time:Date.now()});
 }
 function expected(p){
   return p?.pid==='p1'&&p.game?.privateSeat==='p1'&&p.game.opts?.mode==='peer'&&
     (!s.packet||s.packet.game.id===p.game.id&&s.packet.game.month<=p.game.month);
 }
 function attach(next,role){
   session=next;wasOpen=false;state=next.status().state;why='';
   next.onStatus=x=>{
     if(session!==next||!live())return;
     state=x.state;why=x.reason;relays=x.relays;
     if(x.change==='relays'||x.change==='listing'){paintStatus();refresh();return}
     if(state==='open'){
       if(x.peer?.name)hostName=x.peer.name;
       remember();
       // A quick reload keeps the room open, but needs the campaign again.
       if(!wasOpen||x.change==='peer-joined'||x.change==='peer-rejoined'){
         wasOpen=true;s.note='';
         if(s.dialog?.open&&view)s.dialog.close();
         view='';linked();
       }
     }else{
       if(wasOpen){
         wasOpen=false;lost();
         s.note=state==='closed'?OnlineRoom.reasonText(why)||'The game closed.':'The other player is offline. The game reconnects by itself.';
         s.api.toast(s.note);
       }
       if(state==='closed'){
         const text=OnlineRoom.reasonText(why)||'This online game has closed.';
         if(joining?.id)failed.set(joining.id,{updated:joining.updated,text});
         session=null;joining=null;
         if(!host&&['replaced','full','not-found'].includes(why))write(guestKey,null);
         if(!s.entered){
           if(host){waiting();note(text,true)}else{lobby();note(text,true)}
         }
       }
     }
     paintStatus();refresh();
   };
   next.onMessage=message=>{
     inbox=inbox.then(async()=>{
       if(session!==next||!live())return;
       if(typeof message?.chat==='string'){
         const text=message.chat.trim().slice(0,400);if(text)record(false,text);return;
       }
       if(!host&&message?.packet&&!expected(message.packet)){
         drop();write(guestKey,null);
         const text='That room now holds a different campaign. Ask the host for the current code.';
         if(s.entered)s.api.toast(text);else{lobby();note(text,true)}
         return;
       }
       await receive(message);
     }).catch(err=>{
       if(session!==next)return;
       if(host){try{next.send({error:err.message})}catch{}}else note(err.message,true);
     });
   };
   if(role==='host')waiting();
 }
 function send(message){
   if(!connected())return false;
   try{session.send(message);return true}catch(e){s.api.toast(e.message);return false}
 }
 // ---- screens before the game -------------------------------------------
 function tabs(current){
   if(s.entered)return '';
   const list=[['host','Host game'],['guest','Join game']];
   if(DirectStore.list().length||savedSeat())list.push(['resume','Resume']);
   return '<nav class="directRoles" aria-label="Online Game">'+list.map(([id,name])=>
     '<button data-net="'+id+'" '+(current===id?'aria-current="page" disabled':'')+'>'+name+'</button>').join('')+'</nav>';
 }
 const nameField=()=>'<label for="nw-player">Your name · other players can see it</label><input id="nw-player" maxlength="36" autocomplete="off" value="'+esc(profile().name)+'" placeholder="Player">';
 const relayPanel=()=>['Relay servers','<h3>Relay servers</h3><p>Relays are public servers that pass along encrypted messages. They cannot read your plans or books. They can see that two players are connected. Use one address per line. Both players need at least one relay in common.</p>'+
   '<label for="nw-relays">Addresses</label><textarea id="nw-relays" rows="5" spellcheck="false">'+esc(relayList().join('\n'))+'</textarea><p><button type="button" class="btn" data-net="saveRelays">Save relays</button> <button type="button" class="btn" data-net="resetRelays">Use defaults</button></p>'];
 function relayList(){try{return OnlineRelay.loadRelays(localStorage).urls}catch{return [...OnlineRelay.DEFAULT_RELAYS]}}
 const foot=()=>s.entered?btn('dismiss','Close'):btn('back','Back');
 const stateLine='<div role="status" data-online-note></div><p class="muted" data-online-relays></p>';
 function paintStatus(){
   const line=node('[data-online-relays]');if(line)line.textContent=relayText();
   const wait=node('[data-online-wait]');
   if(wait)wait.textContent=state==='waiting'?'Waiting for another player':state==='connecting'?'Opening the room…':state==='away'?'Waiting for your rival to return':state==='open'?'Connected':state==='finding'?'Looking for that room…':state==='joining'?'Joining…':'';
 }
 function hostForm(){
   view='form';stopBrowser();drop();
   const o=s.opts||{};
   page(s,element(),'Online Game',[['Room',tabs('host')+
     '<p>Play one opponent anywhere. No account, router setup or server is needed. Your computer runs the campaign, so keep the game open while you play.</p>'+
     '<div class="seatrow"><span>Your bank</span><span>'+esc(o.name||'Your bank')+'</span></div><div class="seatrow"><span>Campaign</span><span>'+esc(edition(o)+' · '+sizes['c'+(o.cities||1)])+'</span></div>'+
     nameField()+'<label class="check"><input type="checkbox" id="nw-listed" '+(profile().listed?'checked':'')+'> Show this game in Open games. Anyone can see its bank name and your name.</label>'+stateLine],relayPanel()],
     btn('openRoom','Open room',true)+foot());
   blockIfNeeded();
 }
 function blockIfNeeded(){
   const text=problem();
   if(!text)return false;
   note(text,true);
   for(const id of ['openRoom','joinCode'])for(const b of element().querySelectorAll('[data-net="'+id+'"]'))b.disabled=true;
   return true;
 }
 function waiting(){
   view='waiting';
   const code45=code();
   page(s,element(),'Online Game',(s.entered?'':tabs('host'))+
     '<div class="onlineCode"><span class="upper">Room code</span><strong>'+esc(code45||'Closed')+'</strong><span data-online-wait role="status"></span></div>'+
     '<textarea style="display:none" readonly id="nw-out">'+esc(code45)+'</textarea>'+
     '<p>'+(session?.listed?'This game is in Open games. You can also send the code to a friend.':'Send this code to your opponent. This game is not in Open games.')+' They choose <b>Online Game</b>, then <b>Join game</b>.</p>'+stateLine,
     (session?btn('copyRoom','Copy code',true)+btn('closeRoom','Close room'):btn('host','Open a new room',true))+foot());
   paintStatus();
 }
 function openRoom(opts={}){
   const text=problem();if(text)throw Error(text);
   stopBrowser();
   const o=s.r.g.opts,token=opts.fresh?null:s.r.onlineToken,resume=token&&OnlineRoom.validResume(token,'host')?token:undefined;
   const p=profile(),bank=s.r.g.banks.find(b=>b.id===s.r.g.players[0].bank)?.name||o.name;
   attach(OnlineRoom.hostRoom({...connection(),name:p.name||'Player',bank,scope:'c'+o.cities,scenario:o.scenario,edition:edition(o),rules:rules(),listed:p.listed!==false,...(resume?{resume}:{})}),'host');
   remember();checkpoint();
 }
 function lobby(){
   view='lobby';
   page(s,element(),'Online Game',[['Open games',tabs('guest')+nameField()+
     '<label for="nw-room">Room code</label><div class="directComposer"><input id="nw-room" maxlength="12" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH">'+btn('joinCode','Join',true)+'</div>'+
     '<h3>Open games</h3><div data-online-games></div>'+stateLine],relayPanel()],foot());
   const input=node('#nw-room');
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();node('[data-net="joinCode"]').click()}};
   shape='';
   if(blockIfNeeded())return;
   browse();
 }
 function browse(){
   stopBrowser();
   const me={};browser=me;
   try{
     const handle=OnlineRoom.browseRooms((list,st)=>{
       if(browser!==me&&browser!==handle||!live())return;
       games=Array.isArray(list)?list.slice(0,50):[];relays=st;paintGames(st);paintStatus();
     },{...connection(),rules:rules(),check:g=>Object.hasOwn(sizes,g.scope)?'':'Uses a campaign this game does not offer.'});
     browser=handle;
   }catch(e){browser=null;note(e.message,true)}
 }
 function paintGames(st){
   const box=node('[data-online-games]');if(!box)return;
   const rows=games.map(g=>{
     const old=failed.get(g.id),blocked=old&&old.updated>=g.updated?old.text:g.joinable?'':g.reason;
     return '<div class="onlineRow"><div><b>'+esc(g.bank||'Unnamed bank')+'</b><small>'+[g.name&&'Hosted by '+g.name,sizes[g.scope],g.edition,age(g.ageSeconds||0),blocked].filter(Boolean).map(esc).join(' · ')+'</small></div>'+
       (blocked?'':'<button type="button" class="btn" data-net="joinGame" data-game="'+esc(g.id)+'" aria-label="Join '+esc(g.bank||'this game')+'">Join</button>')+'</div>';
   }).join('')||'<p>'+(st?.loaded?'No open games right now. Host one, or join with a room code.':'Looking for open games…')+'</p>';
   if(rows!==shape){
     const focused=document.activeElement?.dataset?.game;
     shape=rows;box.innerHTML=rows;
     if(focused)[...box.querySelectorAll('[data-game]')].find(b=>b.dataset.game===focused)?.focus();
   }
 }
 function joinTarget(target){
   const text=problem();if(text)throw Error(text);
   const p=profile();host=false;s.r=null;
   joining=typeof target==='object'?target:null;hostName=target?.bank||'';
   drop();
   const next=OnlineRoom.joinRoom(target,{...connection(),name:p.name||'Player',rules:rules(),check:g=>Object.hasOwn(sizes,g.scope)?'':'Uses a campaign this game does not offer.'});
   stopBrowser();joinScreen(next);
 }
 function joinScreen(next){
   view='joining';
   page(s,element(),'Online Game','<h3>'+esc(hostName||'Joining the room')+'</h3><p data-online-wait role="status">Joining…</p><p>The campaign opens when the host answers. This can take a few seconds.</p>'+stateLine,
     btn('cancelJoin','Cancel')+(s.entered?btn('dismiss','Close'):''));
   attach(next,'guest');paintStatus();
 }
 function rejoinSeat(){
   const seat=savedSeat();if(!seat)throw Error('This seat is no longer saved on this browser. Join with the room code.');
   host=false;s.r=null;hostName=seat.name;stopBrowser();drop(false);
   joinScreen(OnlineRoom.joinRoom(null,{...connection(),resume:seat.token,name:profile().name||'Player',rules:rules()}));
 }
 function resume(){
   view='resume';stopBrowser();
   const list=DirectStore.list(),seat=savedSeat();
   page(s,s.root,'Online Game',tabs('resume')+(seat?'<h3>Your seat</h3><div class="directSave"><div><strong>'+esc(seat.name||'Online game')+'</strong><small>Last played '+esc(new Date(seat.time).toLocaleString())+'</small></div><button data-net="resumeSeat">Rejoin</button></div>':'')+
     '<h3>Hosted on this browser</h3><p>The same opponent can rejoin with the same room code. Games first hosted through Direct can continue here.</p>'+
     (list.map((c,i)=>'<div class="directSave"><div><strong>'+esc(c.name)+'</strong><small>Month '+c.month+(c.time?' · '+esc(new Date(c.time).toLocaleString()):'')+'</small></div><button data-net="resumeHost" data-save="'+i+'">Resume</button></div>').join('')||'<p>No hosted games here yet.</p>')+stateLine,foot());
 }
 function takeHost(checkpointed){
   host=true;
   s.r=checkpointed||room({...s.opts,mode:'peer',humans:2,absence:'wait',deadline:0,grace:0});
   s.r.directKeys??={p0:rand(32),p1:rand(32)};
 }
 function open(role){
   if(role==='resume')return resume();
   if(role==='guest'){host=false;drop();return lobby()}
   return hostForm();
 }
 // ---- in the campaign ----------------------------------------------------
 function showChat(){
   const log=node('[data-chat-log]');if(!log)return;
   log.innerHTML=messages.map(m=>'<div class="directBubble'+(m.me?' mine':'')+'"><b>'+(m.me?'You':host?'Guest':'Host')+' · M'+m.month+'</b><span>'+esc(m.text)+'</span></div>').join('')||
     '<p>Messages stay in these windows and disappear on reload.</p>';
   log.scrollTop=log.scrollHeight;
 }
 function record(me,text){
   messages.push({me,text,month:s.packet?.game.month||1});
   if(messages.length>60)messages.shift();
   if(!me&&(!s.dialog?.open||node('[data-chat-log]')?.closest('section')?.hidden))unread++;
   showChat();refresh();
 }
 function showTab(tab,el){
   if(tab!=='Chat')return;
   unread=0;showChat();refresh();
   if(el.open)el.querySelector('#nw-chat')?.focus();
 }
 function updateRoom(){
   const list=node('[data-direct-banks]');if(!list)return;
   const p=s.packet;
   const rows=p.game.players.map(player=>{
     const bank=p.game.banks.find(b=>b.id===player.bank),locked=p.submitted?.includes(player.id);
     return '<div class="directBank"><span><strong>'+esc(bank?.name||player.name)+'</strong><small>'+(player.id==='p0'?'Host':'Guest')+(p.pid===player.id?' · You':'')+'</small></span>'+
       '<span class="'+(locked?'done':'')+'">'+(p.game.over?'Final':!player.active?'Spectating':locked?'Plan locked':'Planning')+'</span></div>';
   }).join('');
   if(list.innerHTML!==rows)list.innerHTML=rows;
   paintStatus();
 }
 function panels(items){
   items[0][1]='<div class="directRoom"><div class="upper">'+(host?'Host':'Guest')+' · Month '+s.packet.game.month+'</div><strong data-net-state role="status">'+esc(detail(s))+'</strong></div><div data-direct-banks></div>'+
     (host?'<div class="seatrow"><span>Room code</span><b>'+esc(code()||'Closed')+'</b></div>':'')+
     '<p>'+(connected()?'If either computer loses its connection, the game reconnects by itself.':host?'Your seat and your rival’s seat are saved. Use Rejoin if the room closed.':'Use Rejoin to return to your seat.')+'</p>'+
     (host?btn('reopen','Give the seat to someone else'):'')+stateLine;
   items.push(['Chat','<div role="log" aria-label="Online chat" data-chat-log></div><div class="directComposer"><input aria-label="Message" id="nw-chat" autocomplete="off" maxlength="400" placeholder="Message your opponent">'+btn('sendChat','Send',true)+'</div>']);
   if(host)items.push(['Checkpoint','<h3>Host checkpoint</h3><p>Saved on this browser after each lock and month close. Keep backups private.</p><label for="nw-title">Campaign name</label><div class="directComposer"><input id="nw-title" maxlength="48" value="'+esc(DirectStore.nameOf(s.r))+'">'+btn('rename','Rename')+'</div><p data-save-state role="status">'+(saved?'Saved · Month '+s.r.g.month:'Storage unavailable. Download a backup.')+'</p>']);
 }
 function afterManage(el){
   updateRoom();showChat();
   const input=el.querySelector('#nw-chat');
   if(input)input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();el.querySelector('[data-net="sendChat"]').click()}};
   if(unread)el.querySelectorAll('.netTabs45 button')[1]?.click();
 }
 function keepProfile(el){
   const name=el.querySelector('#nw-player'),listed=el.querySelector('#nw-listed');
   write(profileKey,{...profile(),...(name?{name:name.value.trim().slice(0,36)}:{}),...(listed?{listed:listed.checked}:{})});
 }
 async function action(op,el,target,get){
   switch(op){
     case 'host':case 'guest':case 'resume':keepProfile(el);return open(op);
     case 'openRoom':keepProfile(el);if(problem())throw Error(problem());takeHost();return openRoom();
     case 'joinCode':{
       keepProfile(el);
       const room45=OnlineDirectory.cleanRoomCode(get('room'));
       if(!room45)throw Error('Enter the eight-character room code.');
       return joinTarget(room45);
     }
     case 'joinGame':{
       keepProfile(el);
       const g=games.find(x=>x.id===target.dataset.game);
       if(!g)throw Error('That game is no longer open.');
       return joinTarget(g);
     }
     case 'cancelJoin':drop();return s.entered?s.dialog?.close():lobby();
     case 'closeRoom':if(s.r)delete s.r.onlineToken;drop();return s.entered?manage():hostForm();
     case 'resumeSeat':return rejoinSeat();
     case 'resumeHost':takeHost(DirectStore.load(DirectStore.list()[+target.dataset.save]));return openRoom();
     case 'copyRoom':{
       try{await navigator.clipboard.writeText(code());s.api.toast('Room code copied.')}
       catch{const t=el.querySelector('#nw-out');t.style.display="";t.select();if(!document.execCommand('copy'))throw Error('Select the code and press Ctrl+C.')}
       return;
     }
     case 'saveRelays':{
       const result=OnlineRelay.saveRelays(localStorage,get('relays'));
       note('Saved '+result.urls.length+' relay server'+(result.urls.length===1?'':'s')+'.');
       if(view==='lobby')browse();return;
     }
     case 'resetRelays':OnlineRelay.saveRelays(localStorage,'');el.querySelector('#nw-relays').value=relayList().join('\n');note('Default relays restored.');if(view==='lobby')browse();return;
     case 'rejoin':
       if(session){session.rejoin();note('Contacting the other player…');paintStatus();return}
       return host?openRoom():rejoinSeat();
     case 'reopen':
       if(!session)openRoom({fresh:true});
       else session.reopenSeat();
       remember();checkpoint();return waiting();
     case 'rename':{
       const text=get('title');if(!text)throw Error('Enter a campaign name.');
       s.r.directName=text.slice(0,48);checkpoint();
       el.querySelector('[data-save-state]').textContent=saved?'Saved as '+s.r.directName:'Could not save. Download a backup.';return;
     }
     case 'sendChat':{
       const text=get('chat')?.slice(0,400);if(!text)return;
       if(!send({chat:text}))throw Error('Your rival is offline. Try again when they return.');
       record(true,text);el.querySelector('#nw-chat').value='';el.querySelector('#nw-chat').focus();return;
     }
   }
 }
 const farewell=()=>{try{session?.goodbye?.()}catch{}};
 root.addEventListener?.('pagehide',farewell);
 return {action,open,connected,compact,status,panels,afterManage,showTab,checkpoint,leftDialog(){view=''},updateRoom,send,
   stop(){if(stopped)return;stopped=true;root.removeEventListener?.('pagehide',farewell);stopBrowser();drop()}};
}
root.Online={create,rules,build,edition,savedSeat,problem,use(fn){connection=fn}};
})(globalThis);
