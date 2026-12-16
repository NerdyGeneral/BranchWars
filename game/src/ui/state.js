
'use strict';
const E=window.BWEngine,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function emptyLan(){return{active:false,room:'',token:'',after:0,outbox:[],busy:false,polling:false,failures:0,retryTimer:null}}
// Online Game: one relay room session at a time; see network/online-play.js.
function emptyOnline(){return{active:false,session:null,role:'',room:'',code:'',listed:true,state:'',status:null,away:'',label:'',reseat:false,resumed:false,listing:null,replan:null}}
function emptyGh(){return{active:false,api:'',repo:'',branch:'',private:true,room:'',token:'',side:'',mine:0,published:0,seen:0,sha:'',etag:'',outbox:[],busy:false,sendFailures:0,pollFailures:0,retryTimer:null,cooldownUntil:0,lastWrite:0,lastContact:0,paused:false,polling:false}}

let mode='ai',game=null,view=null,seat=0,draft=null,draftOwner='',lastCycle=0,lastResolutionId=0,privacyNext=null,pc=null,dc=null,p2pRole='',p2pConfig=null,storageWarned=false,lan=emptyLan(),handshakeTimer=null,handshakeTries=0,linkWatch=null,planAckTimer=null,linkText='',linkCls='warn',linkSession='',dropGrace=null,relinking=false,linkReady=false,lanIp='',gh=emptyGh(),ghPendingPlan=null,ghIncomingCommit=null,online=emptyOnline();
let workspaceTab='overview';
// Last successful autosave of the campaign in memory; drives the persistent failure notice.
let saveHealth={game:null,cycle:0,failing:false};
// The control that opened the export privacy dialog; focus returns there when it closes.
let exportReturnFocus=null;
// Solo vs AI: the campaign whose rival is choosing its plan after Ready; blocks a
// second submit and keeps the planning notice across redraws. Null otherwise.
let rivalPlanning=null;
// Solo vs AI planning worker: null until first needed, false when unavailable;
// planningRequest holds the one month it is resolving.
let planningWorkerState=null,planningRequest=null;
// Lobby state belongs to the connection, never to simulation state or its RNG.
let lobby=null,lobbyPending=null,lobbyDirty=false,lobbySettingsDirty=false,lobbyConfirmAfterSave=false;
// Capability acknowledgements are connection-local, never saved campaign rules.
let featureConnectionGeneration=0,featurePeerCapabilities=null,featurePeerGeneration=-1,featurePeerFresh=false,featureChallenge='';
// Public guest snapshots are replaced even when only the rival's Ready state
// changes. Keep presentation continuity separate from those short-lived views;
// action/quote callbacks still use their existing current-render guards.
let presentationCampaignState=null;
function presentationCampaignIdentity(v=currentView()){
 if(!v){presentationCampaignState=null;return null;}
 const context={source:game,owner:v.me.id,mode:v.mode,scope:v.scope,scenario:v.scenario,
  attempt:connectionAttempt,connection:featureConnectionGeneration,link:linkSession,repository:gh,lan,online};
 const previous=presentationCampaignState;
 if(!previous||Object.entries(context).some(([key,value])=>previous[key]!==value)||
    v.cycle<previous.cycle||v.resolutionId<previous.resolution||previous.ended&&!v.gameOver){
  presentationCampaignState={...context,token:{},cycle:v.cycle,resolution:v.resolutionId,ended:!!v.gameOver};
 }else{
  previous.cycle=v.cycle;previous.resolution=v.resolutionId;previous.ended=!!v.gameOver;
 }
 return presentationCampaignState.token;
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>{const v=Number(n)||0,a=Math.abs(v),sign=v<0?'−':'';return sign+'$'+(a>=1e6?(a/1e6).toFixed(2)+'M':a>=1000?Math.round(a/1000)+'K':String(Math.round(a)))};
const integer=n=>Math.round(Number(n)||0).toLocaleString();
// One order for every market list and table. Authored key order tells the
// player nothing, and market control decides campaigns, so lead with the
// markets that need a decision: withdrawn, then at risk, then by prize.
// The city map itself stays spatial; only lists are ordered.
function marketEntries(v){
  const rank=t=>(t.exited&&t.exited[0]?0:((t.exitStreak&&t.exitStreak[0])||0)>0?1:t.unlocked?2:3);
  return Object.entries(v&&v.territories||{}).sort(([ak,a],[bk,b])=>
    rank(a)-rank(b)||(b.value||0)-(a.value||0)||String(a.name||ak).localeCompare(String(b.name||bk)));
}
// #toast is a polite live region that stays in the accessibility tree (idle = visually hidden and empty).
// It stays up for 60ms per character (at least 4s) and waits while hovered or focused; × dismisses it.
function toast(t){
 const box=$('#toast'),text=$('#toastText')||box;if(!box)return;
 clearTimeout(toast.t);text.textContent=String(t??'');box.classList.remove('toast-idle');$('#toastClose')?.removeAttribute?.('hidden');
 toast.ms=Math.max(4000,text.textContent.length*60);toast.t=setTimeout(hideToast,toast.ms);
}
function hideToast(){
 clearTimeout(toast.t);const box=$('#toast'),back=toast.from;toast.from=null;if(!box)return;
 const hadFocus=box.contains?.(document.activeElement);box.classList.add('toast-idle');if($('#toastText'))$('#toastText').textContent='';$('#toastClose')?.setAttribute?.('hidden','');
 if(hadFocus&&back?.isConnected)back.focus?.({preventScroll:true});
}
function holdToast(event){
 const box=$('#toast');if(!box||box.classList.contains('toast-idle'))return;
 if(event.type==='focusin'&&!box.contains(event.relatedTarget))toast.from=event.relatedTarget;
 clearTimeout(toast.t);if(['mouseleave','focusout'].includes(event.type)&&!box.matches(':hover')&&!box.contains(event.relatedTarget))toast.t=setTimeout(hideToast,toast.ms||4000);
}
function show(id){
 if(id!=='#gameScreen'){
  if(typeof closeGameHelp==='function')closeGameHelp(false);
  if(typeof interfaceRestoreCore==='function')interfaceRestoreCore();
  if(typeof coreMultiplayerRestore==='function')coreMultiplayerRestore();
 }
 if(id==='#startScreen')globalThis.window?.scrollTo?.({top:0,left:0,behavior:'instant'});
 ['#startScreen','#connectScreen','#lobbyScreen','#gameScreen','#gameOver'].forEach(x=>$(x).classList.add('hidden'));$(id).classList.remove('hidden')}
// Start-screen feedback: errors are red alerts, information is plain text. The message goes to the end of the
// area it concerns (by default the start screen, right after the open setup panel) and scrolls into view.
// Clearing returns it to that default place.
function setStartMessage(t,{info=false,near='#startScreen'}={}){const box=$('#startMsg'),text=String(t||'');$(near)?.append?.(box);box.className=info?'small':'bad';box.textContent=text;if(text)box.scrollIntoView?.({block:'nearest'})}
// The line under each Economy select says what that economy changes (from the scenario's economy and event weights).
function renderEconomyHint(select){
 const hint=select&&$('#'+select.id+'Hint');if(!hint)return;
 hint.textContent={balanced:'A mix of conditions; no kind of event is favoured.',rate:'Mostly tight money: deposits cost more, and rate wars and recession warnings come up more often.',regulatory:'No boom months; regulatory exams, fraud reviews and cyber drills come up more often.',growth:'Mostly strong loan demand; competitor closures, viral success stories and board sessions come up more often. A computer rival plays more aggressively.'}[select.value]||'';
}
function setMode(next){mode=next;
 if(typeof deskSetMode==='function')deskSetMode(next);
 $$('.mode').forEach(x=>{x.classList.toggle('active',x.dataset.mode===mode);x.setAttribute('aria-pressed',String(x.dataset.mode===mode))});$('#aiSetup').classList.toggle('hidden',mode!=='ai');$('#hotseatSetup').classList.toggle('hidden',mode!=='hotseat');$('#lanSetup').classList.toggle('hidden',mode!=='lan');if(mode==='lan'){const fileWindow=lanServerUnreachable();$('#lanFileNotice').hidden=!fileWindow;$('#createLan').disabled=fileWindow;$('#joinLan').disabled=fileWindow}$('#p2pSetup').classList.toggle('hidden',mode!=='p2p');$('#ghGuide').classList.toggle('hidden',mode!=='gh');$('#ghSetup').classList.toggle('hidden',mode!=='gh');if(mode==='gh'){const saved=ghSessionSaved();$('#ghResumeBox').hidden=!saved;$('#ghGuideDetails').open=!saved}$('#onlineSetup').classList.toggle('hidden',mode!=='online');$('#setupStepTitle').textContent=['ai','hotseat'].includes(mode)?'Name your bank and start':'Host or join a game';setStartMessage('');renderSetupBankIdentities();onlineSetPanel(mode==='online')}
