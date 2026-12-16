// Online Game: host, list and join games through public relay servers.
// OnlineRoom carries the encrypted, reliable channel; this module only binds a
// room to the shared send()/handleMessage() path, the connection desk and the
// lobby, exactly where the LAN and Repository transports plug in. Peer strings
// are escaped before they reach markup, and every game message still passes
// the normal handleMessage validation: decrypting is never trusted on its own.
const ONLINE_RESUME_KEY='branchWarsOnlineResume',ONLINE_PROFILE_KEY='branchWarsOnlineProfile';
const ONLINE_SCOPES={town:'Town',regional:'Region',state:'State',national:'National'};
const ONLINE_ECONOMIES={balanced:'Balanced economy',rate:'Rate shock',regulatory:'Regulatory siege',growth:'Growth frenzy'};
const ONLINE_CLOCK_TEXT='Relay servers are refusing messages from this computer because its clock is wrong. Set the date and time to update automatically, then try again.';
let onlineBrowse=null,onlineBrowseToken=null,onlinePanelOpen=false,onlineGames=[],onlineBrowseState=null,onlineRulesSignature='',onlineListShape='',onlineListCount=-1;
// Listings this tab just failed to join, kept until that host refreshes again:
// id -> {updated, reason}. A dead game must not keep offering a Join button.
const onlineFailedListings=new Map();
const ONLINE_FAILED_TEXT={'no-answer':'Did not answer just now.',full:'Already has two players.',closed:'Has closed.'};

// Same build, same rules: a listing is joinable only when both game files
// advertise identical campaign capabilities. The existing hello handshake
// still validates the actual campaign once the rival connects.
function onlineRules(){
 if(!onlineRulesSignature)onlineRulesSignature='bw1-'+OnlineCrypto.toHex(OnlineCrypto.sha256(OnlineCrypto.utf8(JSON.stringify(E.campaignCapabilities())))).slice(0,24);
 return onlineRulesSignature;
}
function onlineEdition(options){
 try{return (options.financialGroupVersion?'Expanded ':'Core ')+E.campaignVersion(options)}catch{return ''}
}
function onlineCheckListing(listing){
 if(!Object.prototype.hasOwnProperty.call(ONLINE_SCOPES,listing.scope))return 'Uses a campaign size this game file does not offer.';
 if(!Object.prototype.hasOwnProperty.call(ONLINE_ECONOMIES,listing.scenario))return 'Uses an economy this game file does not offer.';
 return '';
}
function onlineRelayList(){try{return OnlineRelay.loadRelays(localStorage).urls}catch{return OnlineRelay.DEFAULT_RELAYS.slice()}}
// Tests replace this one function to run the real wiring over in-memory relays.
function onlineConnectOptions(relays){return {relays:relays&&relays.length?relays:onlineRelayList()}}
function onlineProblem(){try{return OnlineRoom.supported(onlineConnectOptions().env)}catch{return 'This browser cannot play online. Open the game in a current version of Chrome, Edge or Firefox.'}}
function onlineCodeText(code){return code?OnlineDirectory.formatRoomCode(code):''}
function onlineAge(seconds){
 const s=Math.max(0,Math.floor(Number(seconds)||0));
 if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';
 return Math.floor(s/3600)+' h ago';
}
function onlinePlayerName(){return String($('#onlinePlayer')?.value||'').replace(/\s+/g,' ').trim().slice(0,24)}
function onlineRememberProfile(){try{localStorage.setItem(ONLINE_PROFILE_KEY,JSON.stringify({player:onlinePlayerName(),bank:String($('#onlineBank').value||'').trim().slice(0,36)}))}catch{}}

// ---- start-screen panel: the live list of open games -------------------------
function onlineSetPanel(open){
 onlinePanelOpen=!!open;
 if(onlinePanelOpen&&!online.active)onlineBrowseStart();else onlineBrowseStop();
 onlinePaintResume();onlinePaintList();
}
function onlineBrowseSync(){
 if(onlinePanelOpen&&!online.active&&!$('#startScreen').classList.contains('hidden'))onlineBrowseStart();
 onlinePaintResume();onlinePaintList();
}
function onlineBrowseStart(){
 if(onlineBrowse||online.active)return;
 const problem=onlineProblem();
 if(problem){onlinePaintProblem(problem);return}
 const token={};onlineBrowseToken=token;
 try{
  onlineBrowse=OnlineRoom.browseRooms((list,state)=>{
   if(onlineBrowseToken!==token)return;
   onlineGames=Array.isArray(list)?list.slice(0,50):[];onlineBrowseState=state||null;onlinePaintList();
  },{...onlineConnectOptions(),rules:onlineRules(),check:onlineCheckListing});
 }catch(e){onlineBrowse=null;onlineBrowseToken=null;onlinePaintProblem(e.message)}
}
function onlineBrowseStop(){
 const handle=onlineBrowse;onlineBrowse=null;onlineBrowseToken=null;onlineGames=[];onlineBrowseState=null;
 if(handle)try{handle.close()}catch{}
}
function onlinePaintProblem(problem){
 const box=$('#onlineProblem');if(!box)return;
 box.textContent=problem||'';box.classList.toggle('hidden',!problem);
 for(const id of ['#onlineHostBtn','#onlineJoinCode'])if($(id))$(id).disabled=!!problem;
}
// Rows are rebuilt only when the list itself changes; the ages tick in place,
// so keyboard focus stays on a Join button and screen readers are not handed
// the whole list again. Count changes are announced on their own.
function onlinePaintList(){
 const box=$('#onlineGames'),line=$('#onlineRelayStatus');if(!box||!line)return;
 const state=onlineBrowseState,list=onlineGames;
 if(state&&state.clock){line.textContent=ONLINE_CLOCK_TEXT;line.className='small bad'}
 else{line.textContent=state?OnlineRoom.relaySummary(state):onlineBrowse?'Connecting to relay servers...':'';line.className='small '+(state&&state.unreachable&&!state.connected?'bad':'muted')}
 const rows=onlineBrowse?list.map(game=>{
  const failed=onlineFailedListings.get(game.id),blocked=failed&&failed.updated>=game.updated?ONLINE_FAILED_TEXT[failed.reason]:'';
  const joinable=game.joinable&&!blocked,bank=esc(game.bank||'Unnamed bank'),id=esc(game.id),scope=ONLINE_SCOPES[game.scope]||game.scope||'Unknown size',economy=ONLINE_ECONOMIES[game.scenario]||game.scenario||'Unknown economy';
  const facts=[scope,economy,game.edition||'Unknown edition',game.fingerprint?'ID '+game.fingerprint:''].filter(Boolean).map(esc).join(' · ');
  // The age is filled in separately (see below), so it is not part of `head`.
  return {id:game.id,age:onlineAge(game.ageSeconds),joinable,
   head:'<li class="online-game'+(joinable?'':' blocked')+'"><div class="online-game-main"><b>'+bank+'</b>'+(game.name?'<span class="online-game-host">hosted by '+esc(game.name)+'</span>':'')+
    '<span class="online-game-facts">'+facts+'</span><span class="online-game-age" data-online-age="'+id+'">',
   tail:'</span>'+(joinable?'<span class="desk-seat">1 open seat</span>':'')+'</div>'+(joinable?'<button type="button" class="btn primary" data-online-join="'+id+'" aria-label="Join '+bank+(game.fingerprint?' (ID '+esc(game.fingerprint)+')':'')+'">Join</button>':'<span class="online-game-reason">'+esc(blocked||game.reason||'Cannot be joined.')+'</span>')+'</li>'};
 }):[];
 const empty=!onlineBrowse?'':state&&state.unreachable&&!state.connected?'Open games appear here once a relay server can be reached. The game keeps trying.':state&&state.loaded?'No open games right now. Host one and it appears here for other players, or join a friend with their room code.':'Looking for open games...';
 const shape=!onlineBrowse?'':rows.length?rows.map(row=>row.head+row.tail).join(''):'<li class="online-empty">'+esc(empty)+'</li>';
 if(shape!==onlineListShape){
  // Keep focus on the same game's Join button across a rebuild.
  const active=typeof document!=='undefined'?document.activeElement:null,focused=active&&active.dataset?active.dataset.onlineJoin:'';
  onlineListShape=shape;
  box.innerHTML=rows.length?rows.map(row=>row.head+esc(row.age)+row.tail).join(''):shape;
  if(focused)for(const button of box.querySelectorAll('[data-online-join]'))if(button.dataset.onlineJoin===focused){button.focus();break}
 }else for(const span of box.querySelectorAll('[data-online-age]')){const row=rows.find(entry=>entry.id===span.dataset.onlineAge);if(row&&span.textContent!==row.age)span.textContent=row.age}
 const count=onlineBrowse&&state&&state.loaded?rows.filter(row=>row.joinable).length:-1;
 if(count!==onlineListCount){onlineListCount=count;const say=$('#onlineGamesCount');if(say)say.textContent=count<0?'':count===0?'No open games to join.':count===1?'1 open game to join.':count+' open games to join.'}
}
// A failed or refused join is shown inside the Online panel, next to the list,
// and brought into view; the page does not jump away from it.
function onlineNotice(message){
 const box=$('#onlineJoinMsg');if(!box)return;
 box.textContent=message||'';box.classList.toggle('hidden',!message);
 if(message&&typeof box.scrollIntoView==='function')try{box.scrollIntoView({block:'center'})}catch{}
}
function onlinePaintResume(reveal){
 const box=$('#onlineResume');if(!box)return;
 const saved=online.active?null:onlineSavedResume();
 box.classList.toggle('hidden',!saved);
 if(saved&&reveal&&typeof box.scrollIntoView==='function')try{box.scrollIntoView({block:'center'})}catch{}
 if(saved)$('#onlineResumeText').textContent='You were '+(saved.role==='host'?'hosting':'playing in')+' an online game'+(typeof saved.peer==='string'&&saved.peer?' with '+saved.peer.slice(0,36):'')+(saved.code?' (room '+onlineCodeText(saved.code)+')':'')+' in this browser tab. Rejoin it to carry on where you left off.';
}

// ---- host and join -------------------------------------------------------------
function onlineHost(){
 let attempt=connectionAttempt;
 try{
  if(featureSelectionPending())throw Error('Confirm or cancel the pending feature changes before hosting.');
  const problem=onlineProblem();if(problem)throw Error(problem);
  setStartMessage('');onlineNotice('');
  const bank=validName('#onlineBank'),player=onlinePlayerName(),options=readSetupFeatureOptions(),listed=!$('#onlineUnlisted').checked;
  const scope=$('#onlineScope').value,scenario=$('#onlineScenario').value;
  if(!ONLINE_SCOPES[scope]||!ONLINE_ECONOMIES[scenario])throw Error('Choose a campaign size and an economy.');
  resetLink();attempt=connectionAttempt;onlineBrowseStop();onlineRememberProfile();
  game=null;view=null;draft=null;mode='online';p2pRole='host';seat=0;
  p2pConfig={lobbyRequired:true,...options,color:$('#bankColor1').value,identity:setupBankIdentity(1,bank),name:bank,scope,scenario,doctrine:'community'};
  const session=OnlineRoom.hostRoom({...onlineConnectOptions(),name:player,bank,scope,scenario,edition:onlineEdition(options),rules:onlineRules(),listed});
  onlineAttach(session,'host');
  onlineDesk();show('#connectScreen');onlinePaint();
 }catch(e){if(attempt!==connectionAttempt)return;onlineFailed(e.message)}
}
// target: a listing from the open-games list, or a typed room code.
function onlineJoin(target){
 let attempt=connectionAttempt;
 try{
  const problem=onlineProblem();if(problem)throw Error(problem);
  setStartMessage('');onlineNotice('');
  if(typeof target==='string'&&!OnlineDirectory.cleanRoomCode(target))throw Error(OnlineRoom.reasonText('code'));
  const bank=validName('#onlineBank');
  resetLink();attempt=connectionAttempt;onlineBrowseStop();onlineRememberProfile();
  game=null;view=null;draft=null;mode='online';p2pRole='guest';seat=1;
  p2pConfig={lobbyRequired:true,...readSetupFeatureOptions(),color:$('#bankColor1').value,identity:setupBankIdentity(1,bank),guestName:bank,doctrine:'commercial'};
  const session=OnlineRoom.joinRoom(target,{...onlineConnectOptions(),name:onlinePlayerName()||bank,rules:onlineRules(),check:onlineCheckListing});
  onlineAttach(session,'guest');
  if(target&&typeof target==='object'){online.label=String(target.bank||target.name||'');online.listing={id:String(target.id||''),updated:Number(target.updated)||0}}
  onlineDesk();show('#connectScreen');onlinePaint();
 }catch(e){if(attempt!==connectionAttempt)return;onlineFailed(e.message)}
}
function onlineJoinListed(id){
 const listing=onlineGames.find(entry=>entry.id===id);
 if(!listing||!listing.joinable){onlineNotice('That game is no longer open. Choose another one.');return}
 onlineJoin(listing);
}
function onlineFailed(message){
 onlineStop();show('#startScreen');setMode('online');setStartMessage('');onlineNotice(message);
}
function onlineAttach(session,role){
 const current={...emptyOnline(),active:true,session,role,room:session.room,code:session.code,listed:session.listed};
 online=current;
 session.onStatus=status=>{if(online===current)onlineStatus(status)};
 session.onMessage=message=>{if(online===current)onlineReceive(message)};
}
// Ends the online room: a goodbye to the rival and, for a host, the listing is
// withdrawn. Called by resetLink(), so every other mode and Exit clean up here.
function onlineStop(){
 const session=online.session;online=emptyOnline();
 $('#connectScreen')?.classList.remove('online-guest');
 try{sessionStorage.removeItem(ONLINE_RESUME_KEY)}catch{}
 if(session){session.onStatus=null;session.onMessage=null;try{session.close()}catch{}}
}
function onlineSend(message){
 const session=online.session;
 if(!session||online.state!=='open')throw Error(p2pRole==='host'?'Your rival is not connected right now.':'The host is not connected right now.');
 session.send(message);
}
function onlineReceive(message){
 const current=online;
 const done=()=>{if(online===current)onlineAfterMessage(message)};
 const failed=error=>{
  if(online!==current)return;
  console.error('Branch Wars could not process an online message',error);
  setConnection('Online message rejected · '+(error&&error.message||error),'bad');
 };
 try{
  const result=handleMessage(message);
  if(result&&typeof result.then==='function')result.then(done,failed);else done();
 }catch(error){failed(error)}
}
function onlineAfterMessage(message){
 // A new player took a reopened seat: the running campaign returns to the shared
 // lobby as a resumed save, so both players confirm it like any other resume.
 if(online.reseat&&p2pRole==='host'&&lobby&&!game&&lobbyResumeCampaign){
  online.reseat=false;
  if(!lobby.resume)publishLobbyResume(lobbyResumeSummary(lobbyResumeCampaign));
 }
 // A plan sent just before the channel was renewed may never have reached the
 // host: the first state after the new handshake tells, and the plan goes again.
 if(p2pRole==='guest'&&online.replan!==null&&message&&message.type==='state'&&view&&view.me){
  const cycle=online.replan;online.replan=null;
  if(view.cycle===cycle&&!view.gameOver&&!view.me.submitted){
   if(planReady(view)){toast('Your plan did not reach the host before the connection was renewed. It has been sent again.');submitPlan()}
   else toast('Your plan did not reach the host. Mark Ready again.');
  }
 }
 if(online.state==='open'&&linkReady&&(p2pRole!=='host'||peerFeatureStatus().compatible))onlinePaint();
}
// A channel is new after every join, rejoin and reload: confirm the rules again.
function onlineHandshake(change){
 resetFeaturePeer();linkReady=false;stopHandshake();
 if(p2pRole==='host'){
  if(change==='peer-joined'&&game){
   lobbyResumeCampaign=JSON.parse(JSON.stringify(game));online.reseat=true;
   game=null;view=null;draft=null;lobby=null;lobbyPending=null;
   onlineDesk();show('#connectScreen');
  }
  try{challengePeerFeatures()}catch{}
 }else{
  online.replan=view&&view.me&&view.me.submitted&&!view.gameOver?view.cycle:null;
  try{send(makeFeatureHello())}catch{}
 }
}
function onlineStatus(status){
 const previous=online.status;
 online.status=status;online.state=status.state;
 if(status.room)online.room=status.room;if(status.code)online.code=status.code;
 if(status.state==='away'&&['peer-left','peer-away','resumed','rejoining'].includes(status.change))online.away=status.change;
 if(status.state==='open'&&(status.change==='peer-joined'||status.change==='peer-rejoined'))onlineHandshake(status.change);
 if(status.state==='closed'){onlineClosed(status);return}
 if(p2pRole==='host'&&!game&&(status.change==='peer-left'||status.change==='peer-away'||status.change==='peer-quiet'&&status.state==='open')){
  // Before the campaign starts nothing is lost by opening the seat again: a
  // rival who left the lobby, or stopped answering there, frees it at once
  // (they can still take it back if nobody else has).
  lobby=null;lobbyPending=null;lobbyDirty=false;lobbySettingsDirty=false;resetFeaturePeer();linkReady=false;
  online.session.reopenSeat();onlineDesk();show('#connectScreen');
  toast(status.change==='peer-left'?'Your rival left the lobby. The game is open for a new player.':status.change==='peer-away'?'Your rival closed or reloaded their page. The game is open again: they can rejoin, or another player can take the seat.':'Your rival stopped responding. The game is open again: they can rejoin, or another player can take the seat.');return;
 }
 if(p2pRole==='host'&&!game&&!lobby&&['listed','seat-open','listing'].includes(status.change))onlineDesk();
 if(p2pRole==='host'&&status.change==='seat-open'&&game)toast('The seat is open. The next player to join takes it.');
 if(status.change==='peer-quiet')toast((status.peer&&status.peer.name||'Your rival')+' has gone quiet. The game keeps trying to reach them.');
 // Relay churn must not hide a rejection message the game itself is showing.
 if(status.change==='relays'&&previous&&previous.state===status.state&&status.state==='open'&&!linkReady)return;
 onlinePaint();
}
function onlineClosed(status){
 let why=OnlineRoom.reasonText(status.reason)||'The online game has ended.';
 if(status.reason==='incompatible'&&status.detail)why=status.detail;
 if(status.clock||status.reason==='clock')why=ONLINE_CLOCK_TEXT;
 linkReady=false;
 // That listing failed for this tab: no Join button until its host refreshes it.
 if(online.listing&&online.listing.id&&ONLINE_FAILED_TEXT[status.reason]){
  onlineFailedListings.set(online.listing.id,{updated:online.listing.updated,reason:status.reason});
  if(onlineFailedListings.size>50)onlineFailedListings.delete(onlineFailedListings.keys().next().value);
 }
 if(!game&&!view&&!lobby){onlineFailed(why);return}
 setConnection(why,'bad');paintRelink();
 if(!$('#lobbyScreen').classList.contains('hidden')&&$('#lobbyError'))$('#lobbyError').textContent=why;
 toast(why);
}
function onlineConnectedText(){
 const s=online.status,peer=s&&s.peer&&s.peer.name;
 return 'Online game · connected'+(peer?' to '+peer:'')+onlineRelayWarning(s);
}
// During play the relay count is shown only when most relay servers are down.
function onlineRelayWarning(s){
 const relays=s&&s.relays;
 return relays&&relays.total&&relays.connected*2<relays.total?' · '+OnlineRoom.relaySummary(relays):'';
}
// One truthful line for the connection indicators, lobby and connection desk.
// The relay count is always shown before a rival arrives; during play only
// when most relay servers are unreachable.
function onlinePaint(){
 const s=online.status;if(!online.active)return;
 if(!s){setConnection('Connecting to relay servers...','warn');return}
 const relays=OnlineRoom.relaySummary(s.relays),peer=s.peer&&s.peer.name||(p2pRole==='host'?'Your rival':'the host'),code=onlineCodeText(online.code);
 if(s.clock||s.listing&&s.listing.error==='clock'){setConnection(ONLINE_CLOCK_TEXT,'bad');paintRelink();return}
 let text='',cls='warn';
 if(s.state==='open'){
  if(s.peerState==='quiet')text=peer+' has gone quiet · waiting for them to reconnect'+onlineRelayWarning(s);
  else if(linkReady){text=onlineConnectedText();cls='good'}
  else text=(p2pRole==='host'?peer+' joined':'Connected to '+peer)+' · confirming game rules'+onlineRelayWarning(s);
 }else if(p2pRole==='host'){
  if(s.state==='connecting')text=s.listing&&s.listing.error==='offline'?'Could not reach any relay server yet. Retrying... Check your internet connection.':'Opening your online game... · '+relays;
  else if(s.state==='waiting'){
   const listing=s.listing&&s.listing.error?' (the listing could not be refreshed; retrying)':'';
   text=(s.listed?'Listed in Open games':'Unlisted game')+(code?' · room code '+code:'')+' · waiting for a rival'+listing+' · '+relays;
  }else if(s.state==='away')text=online.away==='peer-left'
   ?peer+' left the game · reopen the seat to let them, or another player, join'
   :online.away==='peer-away'
   ?peer+' closed or reloaded their page · waiting for them to come back'+onlineRelayWarning(s)
   :'Waiting for '+peer+' to reconnect...'+onlineRelayWarning(s);
  else text='Online game · '+s.state;
 }else{
  const again=s.change==='rejoining'||online.resumed||view||lobby;
  if(s.state==='finding')text='Looking up room code '+code+'... · '+relays;
  else if(s.state==='joining'&&!again&&s.join&&s.join.attempt>1)text='Still waiting for '+peer+' to answer (attempt '+s.join.attempt+' of '+s.join.of+'). They may have left; you can cancel and pick another game. · '+relays;
  else if(s.state==='connecting'||s.state==='joining')text=(again?'Reconnecting to ':'Joining ')+peer+'... · '+relays;
  else text='Online game · '+s.state;
 }
 if(s.relays&&!s.relays.connected&&s.relays.total)text='Cannot reach any relay server · '+text;
 setConnection(text,cls);paintRelink();
}
function onlineDesk(){
 const host=p2pRole==='host',code=onlineCodeText(online.code);
 $('#connectScreen').classList.toggle('online-guest',!host&&!code);
 $('#answerArea').classList.add('hidden');$('#rejoinBtn').classList.add('hidden');$('#copyStatus').textContent='';
 $('#outCodeLabel').textContent='ROOM CODE';$('#outCode').classList.add('room-code');$('#outCode').value=code;
 if(host){
  const s=online.status,published=!!(s&&s.listing&&s.listing.published),seen=s&&s.fingerprint?' In Open games it shows as <b>'+esc($('#onlineBank')?.value||'your bank')+'</b> with ID <b>'+esc(s.fingerprint)+'</b>.':'';
  $('#connectInstructions').innerHTML=online.resumed&&!online.reseat
   ?'<b>Reconnecting to your rival.</b> Their seat is kept for them. The shared lobby opens again when they are back.'
   :online.reseat
   ?'<b>Seat reopened.</b> Your campaign is kept. When a player joins, both of you confirm it in the shared lobby, then play continues.'
   :!published?'<b>Opening your game...</b> It is listed as soon as a relay server accepts it. Keep this page open.'
   :online.listed?'<b>Your game is listed.</b> Players using this same game file see it under Open games and can join with one click.'+seen+' You can also send a friend the room code below; a code always finds this game.'
   :'<b>Your unlisted game is ready.</b> It does not appear in Open games. Send your friend the room code below: they choose Online Game, then join with the room code.';
  $('#connectHint').textContent='Keep this page open. When your rival joins, the shared lobby opens on both computers.';
 }else{
  $('#connectInstructions').innerHTML='<b>'+(online.resumed?'Reconnecting to ':'Joining ')+esc(online.status&&online.status.peer&&online.status.peer.name||online.label||'the game')+'.</b> Waiting for the host to answer. This usually takes a few seconds.';
  $('#connectHint').textContent='Keep this page open. The shared lobby opens when the host answers.';
 }
}

// ---- drops, rejoin and reload ---------------------------------------------------
function onlineRelinkUseful(){
 const s=online.status;if(!s)return false;
 if(p2pRole==='host')return s.state==='away'||s.state==='open'&&s.peerState==='quiet';
 if(s.state==='closed')return ['no-answer','offline','clock'].includes(s.reason);
 return s.state==='open'&&s.peerState==='quiet';
}
function onlineRelink(){
 const session=online.session;if(!session)return;
 if(p2pRole==='host'){
  const ask='Open the second seat? The next player to join, which may be your previous rival, confirms the campaign with you in the shared lobby before play continues.';
  if(typeof confirm==='function'&&!confirm(ask))return;
  session.reopenSeat();return;
 }
 if(online.state!=='closed'){session.rejoin();return}
 try{
  const token=session.resumeToken();
  const next=OnlineRoom.joinRoom(null,{...onlineConnectOptions(token.relays),resume:token,rules:onlineRules(),check:onlineCheckListing});
  onlineAttach(next,'guest');onlinePaint();
 }catch(e){setConnection(e.message,'bad')}
}
// Kept in sessionStorage only: the token holds the room's private key and must
// never travel in a save file. A rival who reloads comes back to the same seat.
function onlineSavedResume(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(ONLINE_RESUME_KEY)||'null');
  if(!saved||saved.version!==1||!['host','guest'].includes(saved.role)||!OnlineRoom.validResume(saved.token,saved.role))return null;
  return saved;
 }catch{return null}
}
function onlineSeated(){
 if(p2pRole==='host')return !!(online.status&&online.status.peer)||!!game;
 return !!(view||lobby);
}
function onlineCheckpoint(){
 if(!online.active||!online.session||!onlineSeated())return false;
 try{
  sessionStorage.setItem(ONLINE_RESUME_KEY,JSON.stringify({version:1,role:p2pRole,token:online.session.resumeToken(),code:online.code,peer:String(online.status&&online.status.peer&&online.status.peer.name||'').slice(0,36),p2pConfig,
   game:p2pRole==='host'&&game?packStorageValue(game,'game'):null,view:p2pRole==='guest'&&view?packStorageValue(view,'view'):null}));
  return true;
 }catch{return false}
}
// Page unload: keep a seated game resumable; otherwise withdraw the listing.
// On pagehide a seated guest also tells the host at once that its page went
// away (the resume token stays valid, so a reload takes the seat back).
function onlineUnload(event){
 if(!online.active)return;
 if(onlineCheckpoint()){
  if(event&&event.type==='pagehide'&&p2pRole==='guest'&&online.session&&typeof online.session.goodbye==='function')try{online.session.goodbye()}catch{}
  return;
 }
 const session=online.session;online=emptyOnline();
 if(session)try{session.close()}catch{}
}
// A page restored from the back/forward cache said goodbye when it was hidden:
// a seated guest asks the host for a fresh channel.
function onlinePageShow(event){
 if(!event||!event.persisted||!online.active||p2pRole!=='guest'||!online.session)return;
 if(online.state==='open')try{online.session.rejoin()}catch{}
}
function onlineForgetResume(){try{sessionStorage.removeItem(ONLINE_RESUME_KEY)}catch{}onlinePaintResume()}
function onlineResume(){
 let attempt=connectionAttempt;
 try{
  const saved=onlineSavedResume();if(!saved)throw Error('There is no online game to rejoin in this browser tab.');
  const problem=onlineProblem();if(problem)throw Error(problem);
  const restored=saved.game?migrateGame(unpackStorageValue(saved.game)):null,savedView=saved.view?unpackStorageValue(saved.view):null;
  if(savedView)validateIncomingFeatureRules(savedView,'view');
  if(!saved.p2pConfig||typeof saved.p2pConfig!=='object')throw Error('The saved online game is incomplete.');
  resetLink();attempt=connectionAttempt;onlineBrowseStop();
  mode='online';p2pRole=saved.role;seat=saved.role==='host'?0:1;p2pConfig=saved.p2pConfig;game=restored;view=savedView;draft=null;draftOwner='';lastCycle=0;
  const session=saved.role==='host'
   ?OnlineRoom.hostRoom({...onlineConnectOptions(saved.token.relays),resume:saved.token})
   :OnlineRoom.joinRoom(null,{...onlineConnectOptions(saved.token.relays),resume:saved.token,rules:onlineRules(),check:onlineCheckListing});
  onlineAttach(session,saved.role);online.resumed=true;online.label=typeof saved.peer==='string'?saved.peer.slice(0,36):'';
  if(game||view)enterGame(true);else{onlineDesk();show('#connectScreen')}
  onlinePaint();
 }catch(e){if(attempt!==connectionAttempt)return;onlineFailed(e.message)}
}

// ---- advanced: the relay list ----------------------------------------------------
function onlinePaintRelays(){
 const field=$('#onlineRelayList');if(!field)return;
 const current=(()=>{try{return OnlineRelay.loadRelays(localStorage)}catch{return {urls:OnlineRelay.DEFAULT_RELAYS.slice(),custom:false}}})();
 field.value=current.urls.join('\n');
 $('#onlineRelayNote').textContent=current.custom?'Using your own relay list.':'Using the default list of public relay servers.';
}
function onlineSaveRelays(text){
 try{
  OnlineRelay.saveRelays(localStorage,text);onlinePaintRelays();$('#onlineRelayMsg').textContent='Saved. Both players need at least one relay server in common.';
  onlineBrowseStop();onlineBrowseSync();
 }catch(e){$('#onlineRelayMsg').textContent=e.message}
}

function initializeOnlinePlay(){
 try{const profile=JSON.parse(localStorage.getItem(ONLINE_PROFILE_KEY)||'null');if(profile&&typeof profile.player==='string')$('#onlinePlayer').value=profile.player.slice(0,24);if(profile&&typeof profile.bank==='string'&&profile.bank.trim())$('#onlineBank').value=profile.bank.slice(0,36)}catch{}
 $('#onlineHostBtn').addEventListener('click',onlineHost);
 $('#onlineJoinCode').addEventListener('click',()=>onlineJoin($('#onlineCode').value));
 $('#onlineCode').addEventListener('keydown',e=>{if(e.key==='Enter')onlineJoin($('#onlineCode').value)});
 $('#onlineGames').addEventListener('click',e=>{const button=e.target&&e.target.closest&&e.target.closest('[data-online-join]');if(button)onlineJoinListed(button.dataset.onlineJoin)});
 $('#onlineResumeBtn').addEventListener('click',onlineResume);
 $('#onlineResumeForget').addEventListener('click',onlineForgetResume);
 $('#onlineRelaySave').addEventListener('click',()=>onlineSaveRelays($('#onlineRelayList').value));
 $('#onlineRelayReset').addEventListener('click',()=>onlineSaveRelays(''));
 onlinePaintRelays();onlinePaintProblem(onlineProblem());
}
