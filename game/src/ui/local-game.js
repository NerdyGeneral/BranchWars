function startLocal(which) {
  if (featureSelectionPending()) { setStartMessage('Confirm or cancel the optional-system changes before starting.'); return; }
  try {
    const options = { ...readSetupFeatureOptions(), startingWorkforce:'covered', color1: $('#bankColor1').value, color2: $('#bankColor2').value };
    const created = which === 'ai' ? E.createGame({ ...options, mode: 'ai', name1: validName('#aiName'), name2: 'Synergy Holdings AI', identity1:setupBankIdentity(1,validName('#aiName')), identity2:setupBankIdentity(2,'Synergy Holdings AI'),
      scope: $('#aiScope').value, scenario: $('#aiScenario').value, difficulty: $('#aiDifficulty').value }) :
      E.createGame({ ...options, mode: 'hotseat', name1: validName('#hotName1'), name2: validName('#hotName2'), identity1:setupBankIdentity(1,validName('#hotName1')), identity2:setupBankIdentity(2,validName('#hotName2')),
        scope: $('#hotScope').value, scenario: $('#hotScenario').value, difficulty: 'vp' });
    resetLink(); view = null; p2pRole = ''; game = created;
    mode = which; seat = 0; draft = null; draftOwner = ''; lastCycle = 0; lastResolutionId = 0; saveLocal(); enterGame(true);
  } catch (error) { setStartMessage(error.message); }
}
function resumeLocalCampaign(restored) {
  if (['lan', 'p2p'].includes(restored.mode)) restored.mode = 'hotseat';
  resetLink(); view = null; p2pRole = '';
  game = restored; mode = game.mode; seat = 0; draft = null; draftOwner = ''; lastCycle = 0; lastResolutionId = game.resolutionId || 0;
  saveLocal();
  if (game.mode === 'hotseat' && game.players[0].submitted && !game.players[1].submitted) {
    show('#gameScreen');
    showPrivacy(1, `PASS COMPUTER TO ${game.players[1].name}`, `${game.players[0].name}'s saved plan is sealed.`);
  } else enterGame(true);
}
function continueSave(){try{resumeLocalCampaign(migrateGame(savedGame()))}catch(e){setStartMessage(e.message)}}
let localImportRequest = 0;
function importSave(file) {
  const request = ++localImportRequest, generation = connectionAttempt;
  const reader = new FileReader();
  const current = () => request === localImportRequest && generation === connectionAttempt;
  reader.onload = () => {
    if (!current()) return;
    try { resumeLocalCampaign(migrateGame(JSON.parse(reader.result))); toast('Campaign imported.'); }
    catch (error) { setStartMessage(error.message); }
  };
  reader.onerror = () => { if (current()) setStartMessage('The save file could not be read. Your current campaign is unchanged.'); };
  reader.readAsText(file);
}
// Names say which campaign and month a file holds, so two exports cannot be confused.
function exportFileName(g,date=new Date()){const bank=String(g.players?.[0]?.name||'').normalize('NFKD').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'Campaign',day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');return `Branch_Wars_${bank}_Month_${g.cycle}_${day}_Save.json`}
// A host export taken while only the guest is Ready would show the guest's sealed plan before the host commits.
function exportSave(){if(p2pRole==='guest'){toast('Only the multiplayer host can export the authoritative save.');return}if(!game)return;if(p2pRole==='host'&&!game.gameOver&&game.players[1].submitted&&!game.players[0].submitted){toast('Mark Ready first, or wait for this month to resolve: the guest’s sealed plan would be in the file.');return}downloadFile(exportFileName(game),JSON.stringify(game),'application/json')}
function enterGame(suppressReplay=false){
 show('#gameScreen');const v=currentView();if(suppressReplay&&v)lastResolutionId=v.resolutionId||0;render();
 if(suppressReplay&&v){
  setWorkspaceTab('overview');
  const campaign=game||view,owner=v.me.id;
  const resetScroll=()=>{if((game||view)===campaign&&currentView()?.me.id===owner&&workspaceTab==='overview')window.scrollTo?.({top:0,left:0,behavior:'auto'});};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(resetScroll);else resetScroll();
 }
}
// Exit keeps the autosave, but not plan changes that were never marked Ready, nor
// months an autosave failed to write. leaveGame() itself stays unconditional.
function exitLosses(){
 const v=currentView(),losses=[];if(!v||v.gameOver)return losses;
 const staged=draft&&draftOwner===v.me.id&&lastCycle===v.cycle&&!v.me.submitted?stagedChangeCount(v):0;
 if(staged)losses.push(`${staged} planned ${staged===1?'change':'changes'} for month ${v.cycle}. Plans are kept only after Ready.`);
 const unsaved=saveFailureText();if(unsaved)losses.push(unsaved+' Export first to keep the current month.');
 return losses;
}
function requestExit(){
 const losses=exitLosses();if(!losses.length){leaveGame();return}
 $('#exitConfirmList').innerHTML=losses.map(text=>'<li>'+esc(text)+'</li>').join('');
 const dialog=$('#exitConfirmDialog');dialog.classList.remove('hidden');if(dialog.showModal&&!dialog.open)dialog.showModal();$('#exitConfirmCancel').focus?.();
}
function closeExitConfirm(leave){const dialog=$('#exitConfirmDialog');if(dialog.close&&dialog.open)dialog.close();dialog.classList.add('hidden');if(leave)leaveGame();else $('#exitBtn').focus?.()}
function leaveGame(){resetLink();clearTimeout(gh.retryTimer);gh=emptyGh();lan.active=false;clearTimeout(lan.retryTimer);lan=emptyLan();game=null;view=null;p2pRole='';draft=null;draftOwner='';lastCycle=0;lastResolutionId=0;show('#startScreen');updateContinue();paintSavedProblem()}
