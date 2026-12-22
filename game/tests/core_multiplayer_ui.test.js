'use strict';
if(!process.argv.includes('--portable'))process.argv.push('--source');
const assert=require('node:assert/strict'),{test}=require('node:test');
const {harness}=require('./github_resilience.test');
function fresh(count=4){
 const h=harness('host',{realSaves:true}),query=h.c.document.querySelector;h.c.document.querySelector=selector=>{const element=query(selector);element.querySelectorAll=()=>[];element.contains=()=>false;return element;};
 h.c.document.body={classList:{add(){},remove(){}}};h.c.document.activeElement=null;h.c.localStorage.removeItem=key=>h.storage.delete(key);const sessions=new Map();h.c.sessionStorage={setItem:(key,value)=>sessions.set(key,value),getItem:key=>sessions.get(key)||null,removeItem:key=>sessions.delete(key)};
 h.run(`game=E.createGame({...E.previewCampaignEdition({},'core',{currentReporting:true,currentEconomics:true,currentResearch:true,currentLending:true,currentMonetaryPolicy:true}).options,coreMultiplayerVersion:1,coreMap:'continental',mode:'hotseat',seed:'core-ui',created:1,players:Array.from({length:${count}},(_,i)=>({name:'Bank '+(i+1),isBot:i>1,color:CORE_MULTI_COLORS[i]}))});seat=0;gh.active=false;p2pRole='';renderCoreMultiplayer(currentView());render=()=>renderCoreMultiplayer(currentView());`);return h;
}
const bytes=h=>h.run('JSON.stringify([game,draft])');
test('2–4 bank setup and all six workspaces use actual Core source without changing simulation or plans',()=>{
 for(const count of [2,3,4]){const h=fresh(count),before=bytes(h);for(const tab of ['month','markets','bank','research','plan','saves']){h.c.tabFixture=tab;h.run('coreMultiUi.tab=tabFixture;renderCoreMultiplayer(currentView());');assert.equal(bytes(h),before,tab);assert(!h.elements.get('#coreMultiplayerGame').innerHTML.includes('NaN'));}assert.equal(h.run('coreMultiBanks(currentView()).length'),count);assert.equal(h.run('Object.keys(currentView().territories).length'),24);}
});
test('continental map renders all 24 markets with owner-relative shares and all bank names',()=>{
 const h=fresh();h.run('seat=3;draft=null;renderCoreMultiplayer(currentView());mapMarkup=coreMultiMarkets(currentView());');const markup=h.run('mapMarkup');assert.equal((markup.match(/data-cm-market=/g)||[]).length,24);for(const name of ['Bank 1','Bank 2','Bank 3','Bank 4'])assert(markup.includes(name));const share=h.run('currentView().territories[draft.focus].shares[0]');assert(markup.includes('your influence '+share.toFixed(1)+' percent'));
});
test('tied market leaders use a neutral map border while sole founding leaders keep their bank color',()=>{
 const h=fresh();h.run(`mapView=currentView();mapView.territories.downtown.shares=[25,25,25,25];tiedMap=coreMultiMarkets(mapView);`);const html=h.run('tiedMap');assert.match(html,/--bank-color:#6f7f8f" data-cm-market="downtown"/);assert(html.includes('shared lead'));assert(html.includes('id="cmMarketSelect"'));assert(html.includes('Swipe or scroll the map sideways'));
 const color=h.run('coreMultiColor(coreMultiBanks(mapView)[0].color)');assert(html.includes('--bank-color:'+color+'" data-cm-market="north_haven"'));
});
test('draft edits patch the one plan, quote actual costs, and do not spend or advance the campaign',()=>{
 const h=fresh(),world=h.run('JSON.stringify(game)');h.run(`token=coreMultiToken();coreMultiUpdate(token,next=>{next.decision='b';next.hires=1;next.investments.network=1000;});review=coreMultiReview(currentView());actual=E.planBudget(currentView().me,draft,currentView());`);assert.equal(h.run('review.errors.length'),0);assert.equal(h.run('review.budget.total'),h.run('actual.total'));assert.equal(h.run('review.budget.recruiting'),h.run('actual.recruiting'));assert.equal(h.run('JSON.stringify(game)'),world);assert.equal(h.run('draft.hires'),1);
});
test('rejected edit leaves the entire draft untouched and explains the problem',()=>{
 const h=fresh(),before=bytes(h);h.run(`token=coreMultiToken();coreMultiUpdate(token,next=>{next.hires=5;throw Error('Fixture rejected instruction');});`);assert.equal(bytes(h),before);assert.match(h.run('coreMultiUi.error'),/rejected instruction/);
});
test('read-only polling permits local form edits while a mutating room request freezes the plan',()=>{
 const h=fresh();h.run('coreMultiOnline.busy=true;token=coreMultiToken();');assert.equal(h.run('coreMultiUpdate(token,next=>{next.hires=1;})'),true);assert.equal(h.run('draft.hires'),1);h.run('coreMultiOnline.writing=true;token=coreMultiToken();');const before=bytes(h);assert.equal(h.run('coreMultiUpdate(token,next=>{next.hires=2;})'),false);assert.equal(bytes(h),before);
});
test('unchanged polling preserves live callback frames while a changed snapshot invalidates them',()=>{
 const h=fresh();h.run(`view=E.publicState(game,0);game=null;coreMultiOnline={...coreMultiOnline,room:'ABCDEFGH',seat:0,token:'polling-test-seat',lobby:{revision:1}};renderCoreMultiplayer(view);mountedToken=coreMultiToken();snapshot={lobby:{revision:1},seat:0,state:coreMultiCopy(view)};coreMultiAdopt(snapshot);`);
 assert.equal(h.run('coreMultiCurrent(mountedToken,false)'),true);assert.equal(h.run('coreMultiUpdate(mountedToken,next=>{next.hires=1;})'),true);assert.equal(h.run('draft.hires'),1);
 h.run('mountedToken=coreMultiToken();snapshot.state.banks[1].submitted=true;coreMultiAdopt(snapshot);');assert.equal(h.run('coreMultiCurrent(mountedToken,false)'),false);
});
test('old snapshot, old owner, old route-render and sealed callbacks cannot change the plan',()=>{
 for(const alteration of ['coreMultiUi.revision++;','seat=1;draft=null;renderCoreMultiplayer(currentView());','game.players[0].submitted={};','view=E.publicState(game,0);game=null;view=JSON.parse(JSON.stringify(view));']){const h=fresh();h.run('token=coreMultiToken();'+alteration);const before=bytes(h);assert.equal(h.run('coreMultiUpdate(token,next=>{next.hires=1;})'),false);assert.equal(bytes(h),before);}
});
test('covered local handoff preserves separate unsubmitted drafts without exposing another owner',()=>{
 const h=fresh();h.run(`coreMultiUpdate(coreMultiToken(),next=>{next.decision='b';next.hires=1;});coreMultiHandoff(1);privacyNext();`);assert.equal(h.run('seat'),1);assert.equal(h.run('draft.hires'),0);assert.equal(h.run('draft.decision'),null);h.run('coreMultiHandoff(0);privacyNext();');assert.equal(h.run('draft.hires'),1);assert.equal(h.run('draft.decision'),'b');
});
test('returning to a sealed human bank shows its actual owner-only locked plan',()=>{
 const h=fresh();h.run(`draft.decision='b';draft.hires=1;E.submit(game,0,draft);seat=1;draft=null;renderCoreMultiplayer(currentView());`);assert.equal(h.run('currentView().me.submittedPlan'),undefined);assert.equal(h.run('draft.hires'),0);h.run('seat=0;draft=null;renderCoreMultiplayer(currentView());');assert.equal(h.run('draft.decision'),'b');assert.equal(h.run('draft.hires'),1);assert.equal(h.run('currentView().rivals.some(bank=>bank.submittedPlan||bank.allocation||bank.policies)'),false);
});
test('required choices, impossible research and unfunded permanent models are honest blockers',()=>{
 const h=fresh();assert(h.run('coreMultiReview(currentView()).errors.some(x=>x.includes("executive"))'));h.run(`draft.decision='b';draft.allocation.service--;`);assert(h.run('coreMultiReview(currentView()).errors.some(x=>x.includes("Allocate"))'));h.run(`draft.allocation.service++;draft.investments.network=-1;`);assert(h.run('coreMultiReview(currentView()).errors.some(x=>x.includes("Research"))'));h.run(`draft.investments={};draft.specializations.network=Object.keys(E.researchModelTable(currentView().me).network)[0];`);assert(h.run('coreMultiReview(currentView()).errors.some(x=>x.includes("milestone"))'));
});
test('server addresses require HTTPS or actual local IPv4/loopback addresses',()=>{
 const h=fresh();for(const address of ['https://example.test','http://127.0.0.1:8765','http://192.168.1.10:8765','http://10.0.0.1','http://172.16.0.1']){h.c.address=address;assert(h.run('coreMultiServer(address)').startsWith('http'));}
 for(const address of ['http://10.attacker.example','http://192.168.attacker.example','http://172.16.attacker.example','http://example.test','https://user:password@example.test','https://example.test/?token=value']){h.c.address=address;assert.throws(()=>h.run('coreMultiServer(address)'));}
});
test('remembered private seat survives session storage loss while invitations and game remain token-free',()=>{
 const h=fresh();h.run(`coreMultiOnline={...coreMultiOnline,base:'https://example.test',room:'ROOM1234',seat:0,token:'private-test-seat'};coreMultiPersist();sessionStorage.removeItem('branchWarsCoreRoom');savedSeat=coreMultiSavedSeat();`);assert.equal(h.run('savedSeat.token'),'private-test-seat');assert.equal(h.run('JSON.stringify(game).includes("private-test-seat")'),false);assert.equal(h.run('coreMultiInvite().includes("private-test-seat")'),false);h.run('coreMultiRemember=false;coreMultiPersist();');assert.equal(h.storage.has('branchWarsCoreRoom'),false);
});
test('scenario setup options have real names and private key recovery controls are available',()=>{
 const h=fresh();h.run('renderCoreMultiplayerSetup();');const html=h.elements.get('#coreMultiplayerSetup').innerHTML;for(const name of Object.values(h.run('E.SCENARIOS')))assert(html.includes(name));for(const id of ['cmRememberSeat','cmReconnectKeyFile','cmRoomSaveFile'])assert(html.includes('id="'+id+'"'));
});
test('concurrent room creation is gated and superseded responses preserve a reconnect key without reopening play',async()=>{
 const h=fresh();let calls=0,respond;h.c.fetch=(url,options)=>{calls++;const token=JSON.parse(options.body).seatKey;return new Promise(resolve=>{respond=()=>resolve({ok:true,json:async()=>({room:'ROOM1234',seat:0,token,lobby:{},state:null})});});};
 h.run(`coreMultiReadSetup=()=>coreMultiCopy(coreMultiSetup);$('#cmServerUrl').value='https://example.test';$('#cmRoomCode').value='';coreMultiDownload=()=>{recoveryDownloads=(typeof recoveryDownloads==='undefined'?0:recoveryDownloads)+1;};`);
 const first=h.run('coreMultiConnect("create")'),second=h.run('coreMultiConnect("create")');await second;assert.equal(calls,1);h.run('coreMultiplayerDisconnect();');respond();await first;assert.equal(h.run('coreMultiplayerOnlineActive()'),false);assert.equal(h.run('recoveryDownloads'),1);
});
function connectionHarness(){
 const h=fresh();h.run(`coreMultiReadSetup=()=>coreMultiCopy(coreMultiSetup);$('#cmServerUrl').value='https://example.test';$('#cmRoomCode').value='ABCDEFGH';$('#cmRememberSeat').checked=true;coreMultiAdopt=()=>{};coreMultiPoll=()=>{};`);return h;
}
test('a lost initial response and a reload retry the exact private request and save the recovered seat',async()=>{
 for(const kind of ['create','join']){
  const first=connectionHarness();let sent;
  first.c.fetch=async(url,options)=>{sent=JSON.parse(options.body);const persisted=JSON.parse(first.c.sessionStorage.getItem('branchWarsCorePending'));assert.equal(persisted.seatKey,sent.seatKey,'persist key before sending');throw Error('Connection interrupted');};
  await first.run(`coreMultiConnect('${kind}')`);assert.match(sent.seatKey,/^[0-9a-f]{64}$/);assert.match(first.elements.get('#cmSetupStatus').textContent,/Retry connection/);
  const restored=connectionHarness();restored.storage.set('branchWarsCorePending',first.storage.get('branchWarsCorePending'));let retries=0;
  restored.c.fetch=async(url,options)=>{retries++;assert.deepEqual(JSON.parse(options.body),sent);return {ok:true,json:async()=>({room:'ABCDEFGH',seat:kind==='create'?0:1,token:sent.seatKey,lobby:{},state:null})};};
  restored.run('renderCoreMultiplayerSetup();');assert.equal(restored.elements.get('#cmRetryConnection').hidden,false);assert(!restored.elements.get('#coreMultiplayerSetup').innerHTML.includes(sent.seatKey));
  await restored.run('coreMultiRetryConnection()');assert.equal(retries,1);assert.equal(restored.run('coreMultiSavedPending()'),null);assert.equal(restored.run('coreMultiSavedSeat().token'),sent.seatKey);assert.equal(restored.storage.has('branchWarsCorePending'),false);
  assert.equal(restored.run('coreMultiInvite().includes(coreMultiOnline.token)'),false);
 }
});
test('retry preserves an imported campaign request without requiring the file again',async()=>{
 const h=connectionHarness();let sent;h.c.fetch=async(url,options)=>{sent=JSON.parse(options.body);throw Error('Reply lost');};
 await h.run('coreMultiConnect("create",game)');const before=JSON.stringify(sent);
 h.run('game=null;coreMultiPending=null;');h.c.fetch=async(url,options)=>{assert.equal(JSON.stringify(JSON.parse(options.body)),before);return {ok:true,json:async()=>({room:'ABCDEFGH',seat:0,token:sent.seatKey,lobby:{},state:null})};};
 await h.run('coreMultiRetryConnection()');assert.equal(h.run('coreMultiSavedPending()'),null);
});
test('an unconfirmed connection cannot silently be replaced by changed setup',async()=>{
 const h=connectionHarness();let calls=0;h.c.fetch=async()=>{calls++;throw Error('Reply lost');};await h.run('coreMultiConnect("create")');const saved=h.run('JSON.stringify(coreMultiSavedPending())');
 h.run('coreMultiSetup.players[0].name="Changed Bank";');await h.run('coreMultiConnect("create")');assert.equal(calls,1);assert.equal(h.run('JSON.stringify(coreMultiSavedPending())'),saved);
 h.c.confirm=()=>false;h.run('coreMultiDiscardConnection()');assert.equal(h.run('JSON.stringify(coreMultiSavedPending())'),saved);
 h.c.confirm=()=>true;h.run('coreMultiDiscardConnection()');assert.equal(h.run('coreMultiSavedPending()'),null);assert.equal(h.storage.has('branchWarsCorePending'),false);
});
test('initial requests require cryptographic keys and private storage before reserving a seat',async()=>{
 for(const failure of ['crypto','storage']){
  const h=connectionHarness();let calls=0;h.c.fetch=async()=>{calls++;throw Error('Unexpected request');};
  if(failure==='crypto')h.c.crypto={};else{h.c.sessionStorage.setItem=()=>{throw Error('Unavailable')};h.c.localStorage.setItem=()=>{throw Error('Full')};}
  await h.run('coreMultiConnect("create")');assert.equal(calls,0);assert.equal(h.run('coreMultiplayerOnlineActive()'),false);
 }
});
test('definite rejection frees pending setup while uncertain proxy failures retain the recovery key',async()=>{
 for(const response of [{status:400,code:'duplicate_name',retain:false},{status:409,code:'handshake_conflict',retain:true},{status:503,code:'unavailable',retain:true},{status:408,retain:true}]){
  const h=connectionHarness();h.c.fetch=async()=>({ok:false,status:response.status,json:async()=>({error:'Request failed',...(response.code?{code:response.code}:{})})});
  await h.run('coreMultiConnect("join")');assert.equal(!!h.run('coreMultiSavedPending()'),response.retain);
 }
});
test('session-only pending recovery respects the remember preference and survives an unavailable session store when remembered',async()=>{
 const h=connectionHarness();h.run("$('#cmRememberSeat').checked=false;");h.c.fetch=async()=>{throw Error('Reply lost');};await h.run('coreMultiConnect("join")');
 assert.equal(h.storage.has('branchWarsCorePending'),false);assert(h.c.sessionStorage.getItem('branchWarsCorePending'));h.run('coreMultiPending=null;');assert.equal(h.run('coreMultiSavedPending().remember'),false);
 const remembered=connectionHarness();remembered.c.sessionStorage.setItem=()=>{throw Error('Unavailable')};remembered.c.fetch=async()=>{throw Error('Reply lost');};await remembered.run('coreMultiConnect("join")');assert(remembered.storage.has('branchWarsCorePending'));
});
test('a confirmed remembered bank reconnects when the session store cannot be read or written',async()=>{
 const h=connectionHarness();let token,requests=0;
 h.c.sessionStorage.setItem=h.c.sessionStorage.getItem=()=>{throw Error('Session store unavailable')};
 h.c.fetch=async(url,options)=>{requests++;if(options.body)token=JSON.parse(options.body).seatKey;else assert.equal(options.headers.Authorization,'Bearer '+token);return {ok:true,json:async()=>({room:'ABCDEFGH',seat:0,token,lobby:{},state:null})};};
 await h.run('coreMultiConnect("create")');assert.equal(h.run('coreMultiSavedPending()'),null);assert.equal(h.run('coreMultiSavedSeat().token'),token);
 h.run('coreMultiplayerDisconnect();');await h.run('coreMultiReconnect()');assert.equal(requests,2);assert.equal(h.run('coreMultiOnline.token'),token);
});

test('offline room backups overwrite the approved local slot and continue at the next month',async()=>{
 for(const prior of [false,true]){
  const h=fresh(3);
  if(prior)h.run('saveLocal()');
  h.run(`backup=E.createGame({coreMultiplayerVersion:1,mode:'lan',seed:'room-backup',players:game.players.map((p,i)=>({name:p.name,isBot:i>0}))});
   resumeLocalCampaign(openSaveRecord(backup))`);
  assert.equal(h.run('game.mode'),'hotseat');
  assert.equal(h.run('savedGame().mode'),'hotseat');
  assert.equal(h.run('savedGame().players[1].isBot'),true);
  assert.equal(h.run('backup.mode'),'lan','source backup stays online');
  assert.equal(await h.run("draft.decision='b';submitCoreMultiplayer()"),true);
  assert.equal(h.run('savedGame().cycle'),2);
  h.run('game=null;continueSave()');
  assert.equal(h.run('game.cycle'),2);
  assert.equal(h.run('game.players.length'),3);
 }
});
test('failed local writes stay visible on Core screens and clear after a successful retry',async()=>{
 const h=fresh(3),write=h.c.localStorage.setItem,markup=()=>h.elements.get('#coreMultiplayerGame').innerHTML;
 h.c.localStorage.setItem=()=>{throw Error('Storage full')};
 h.run("game.players[1].isBot=true;game.mode='lan';resumeLocalCampaign(openSaveRecord(game))");
 assert.match(markup(),/Autosave failed/);
 assert.match(markup(),/id="cmSaveBackup"/);
 h.run("coreMultiUi.tab='saves';render()");
 assert.match(markup(),/Autosave failed/);
 assert.doesNotMatch(markup(),/This browser saves the campaign/);
 h.c.localStorage.setItem=write;
 assert.equal(await h.run("draft.decision='b';submitCoreMultiplayer()"),true);
 assert.equal(h.run('savedGame().cycle'),2);
 assert.doesNotMatch(markup(),/Autosave failed/);
 h.c.localStorage.setItem=()=>{throw Error('Storage full')};
 assert.equal(await h.run("draft.decision='b';submitCoreMultiplayer()"),true);
 assert.match(markup(),/still holds month 2/);
 assert.equal(h.run('savedGame().cycle'),2);
});
test('last submitter enters receivership with zero, one or two active human banks remaining',async()=>{
 for(const survivors of [0,1,2]){
  const h=fresh(4);
  h.c.survivors=survivors;
  h.run(`game.players.forEach((bank,i)=>bank.isBot=i>survivors);
   seat=survivors;
   failing=game.players[seat];
   failing.accounting=E.AccountingPrototype.transact(failing.accounting,'expense',failing.stats.cash);
   Object.assign(failing.stats,{cash:failing.accounting.accounts.cash,capital:failing.accounting.accounts.equity,earnings:failing.accounting.retainedEarnings});
   while(game.cycle<8&&failing.distress<2){
    for(let i=0;i<=survivors;i++)E.submit(game,i,{...E.defaultCoreMultiplayerPlan(game,i),decision:'b'});
   }
   for(let i=0;i<survivors;i++)E.submit(game,i,{...E.defaultCoreMultiplayerPlan(game,i),decision:'b'});
   draft=null;render();draft.decision='b';`);
  assert.equal(h.run('failing.distress'),2);
  assert.equal(await h.run('submitCoreMultiplayer()'),true);
  assert.equal(h.run('failing.eliminated'),true);
  assert.equal(h.run('game.gameOver'),false);
  if(survivors){
   assert.equal(h.elements.get('.shell').inert,true);
   assert.equal(h.run('seat'),survivors,'no surviving human is revealed until uncovered');
   assert.match(h.elements.get('#privacyText').textContent,/Pass to Bank 1/);
   h.run('privacyNext()');
   assert.equal(h.run('seat'),0);
   assert.equal(h.run('draftOwner===game.players[0].id&&!currentView().me.eliminated'),true);
   assert.equal(h.elements.get('.shell').inert,false);
  }else{
   assert.equal(h.run('privacyNext'),null);
   const cycle=h.run('game.cycle');
   await h.run('coreMultiAdvance()');
   assert.equal(h.run('game.cycle'),cycle+1);
  }
 }
});

test('both bank-wide initiatives can be added, priced, removed and submitted from Research',async()=>{
 for(const [key,cost] of [['marketing',260000],['remediation',170000]]){
  const h=fresh(4);
  h.run(`game.players[1].isBot=true;coreMultiUi.tab='research';draft.decision='b';render();`);
  const focus=h.run('draft.focus');
  const clickProject=()=>{
   const html=h.elements.get('#coreMultiplayerGame').innerHTML;
   const button=html.match(new RegExp('<button[^>]*data-cm-project="'+key+'"[^>]*>'))?.[0];
   assert(button&&!button.includes('disabled'),key+' must be selectable in Research');
   const input={dataset:{cmProject:key,cmProjectMarket:button.match(/data-cm-project-market="([^"]+)"/)[1]},
    addEventListener(type,listener){this[type]=listener;}};
   h.c.buttons={querySelectorAll:selector=>selector==='[data-cm-project]'?[input]:[]};
   h.run('coreMultiBind(buttons,coreMultiToken())');
   input.click();
  };
  clickProject();
  assert.equal(h.run('draft.newProject'),key);
  assert.equal(h.run('coreMultiReview(currentView()).budget.projects'),cost);
  clickProject();
  assert.equal(h.run('draft.newProjects.length'),0);
  assert.equal(h.run('coreMultiReview(currentView()).budget.projects'),0);
  clickProject();
  assert.equal(h.run('draft.focus'),focus);
  assert.equal(await h.run('submitCoreMultiplayer()'),true);
  assert.equal(h.run('game.players[0].projects[0].key'),key);
  assert.equal(h.run('game.players[0].projects[0].target'),null);
 }
});
test('10.1 offers no buyout defense, while incoming legacy locks preserve other orders at no cost',()=>{
 const h=fresh(3);
 h.run("coreMultiUi.tab='plan';render()");
 assert.doesNotMatch(h.elements.get('#coreMultiplayerGame').innerHTML,/Shareholder Defense|takeoverDefense/);
 assert.equal(h.run("E.competitiveActionStatus(currentView().me,'takeoverDefense',currentView()).eligible"),false);
 h.run("draft.decision='b';draft.investments.network=1000;draft.competitiveAction='takeoverDefense'");
 assert.throws(()=>h.run('E.submit(game,0,draft)'),/no hostile buyouts/);
 assert.equal(h.run('game.players[0].submitted'),null);
 assert.match(h.run('coreMultiReview(currentView()).errors.join(" ")'),/no hostile buyouts/);
 h.run(`legacy=coreMultiCopy(game);legacy.players[0].submitted=coreMultiCopy(draft);
  restored=E.migrateCampaign(legacy);draft.competitiveAction='none';E.submit(game,0,draft);`);
 assert.equal(h.run('legacy.players[0].submitted.competitiveAction'),'takeoverDefense');
 assert.equal(h.run('restored.players[0].submitted.investments.network'),1000);
 assert.equal(h.run('restored.players[0].submitted.competitiveAction'),'none');
 h.run("for(const g of [restored,game])E.submit(g,1,{...E.defaultCoreMultiplayerPlan(g,1),decision:'b'})");
 assert.equal(h.run('JSON.stringify(restored)===JSON.stringify(game)'),true);
 h.run(`classic=E.createGame({...E.previewCampaignEdition({},'core',{currentReporting:true,currentEconomics:true,currentResearch:true}).options,mode:'hotseat',seed:'classic-defense'});
  classicPlan={...E.defaultCoreMultiplayerPlan(classic,0),competitiveAction:'takeoverDefense',decision:'b'};
  delete classicPlan.rivalId;E.submit(classic,0,classicPlan);`);
 assert.equal(h.run('classic.version'),'8.20');
 assert.equal(h.run('classic.players[0].submitted.competitiveAction'),'takeoverDefense');
});
test('final scores display the awarded mandate and survival result with no active planning controls',()=>{
 for(const allFailed of [false,true]){
  const h=fresh(4);
  h.c.allFailed=allFailed;
  h.run(`game.players[1].mandate='map';
   game.players.forEach((p,i)=>{if(allFailed||i!==1)p.distress=E.RECEIVERSHIP_CYCLES;});
   E.evaluateStrategicEnd(game);render();`);
  const html=h.elements.get('#coreMultiplayerGame').innerHTML;
  assert.match(html,/Campaign complete/);
  assert.doesNotMatch(html,/last_bank|Planning|data-cm-tab|cmReady|Available after plan/);
  assert.equal((html.match(/<td>Eliminated<\/td>/g)||[]).length,allFailed?4:3);
  if(allFailed){
   assert.match(html,/No winner/);
   assert.doesNotMatch(html,/<td>Winner<\/td>/);
  }else{
   const score=h.run('currentView().final[game.winnerId]');
   assert.equal(score.mandate.achieved,true);
   assert.match(html,/Bank 2 wins as the last active bank/);
   assert(html.includes('<td>Winner</td><td>'+score.base.toFixed(1)+'</td>'));
   assert(html.includes('<td>+120</td><td><strong>'+score.total.toFixed(1)+'</strong>'));
  }
 }
});

test('Continental research input and plan review accept only the exact sub-$1,000 milestone remainder',()=>{
 const h=fresh(2);
 h.run(`game.players[0].capability.acquisition=239633;coreMultiUi.branch='acquisition';coreMultiUi.tab='research';
  draft.decision='b';renderCoreMultiplayer(currentView());`);
 assert.match(h.elements.get('#coreMultiplayerGame').innerHTML,/pay exactly \$367/);
 const enter=value=>h.elements.get('#cmResearchAmount').listeners.change({target:{value:String(value),dataset:{cmResearch:'acquisition'}}});
 for(const amount of [366,368]){
  enter(amount);
  assert.match(h.run('coreMultiUi.error'),/exact amount/);
  assert.equal(h.run('draft.investments.acquisition||0'),0);
  assert.match(h.run(`coreMultiReview(currentView(),{...draft,investments:{acquisition:${amount}}}).errors.join(" ")`),/exact amount/);
 }
 enter(367);
 assert.equal(h.run('draft.investments.acquisition'),367);
 assert.equal(h.run('coreMultiReview(currentView()).errors.join(" ")'),'');
 assert.equal(h.run('game.players[0].capability.acquisition'),239633);
});

test('seeded AI projects are available to the human on the same map',()=>{
 const h=fresh(4);
 h.run(`game=E.createGame({coreMultiplayerVersion:1,mode:'hotseat',coreMap:'continental',scenario:'balanced',
   seed:'continental',difficulty:'vp',players:game.players.map((p,i)=>({name:p.name,isBot:i>0}))});
   draft=null;render();opening=currentView();draft.decision='b';
   published=coreMultiMarkets(opening)+coreMultiResearch(opening);
   simulated=coreMultiCopy(game);E.submit(simulated,0,draft);
   botStarts=new Set(simulated.players.slice(1).flatMap(bank=>bank.projects.map(project=>project.key)));`);
 assert.equal(h.run("botStarts.has('marketing')&&botStarts.has('remediation')"),true);
 assert.equal(h.run(`[...botStarts].every(key=>published.includes('data-cm-project="'+key+'"')&&
  E.projectPlanStatus(opening.me,{...draft,newProjects:[key],newProject:key},opening).eligible)`),true);
});
