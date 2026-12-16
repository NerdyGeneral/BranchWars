function repairGame(g){return E.repairSavedCampaign(g)}
function repairOpenEnded(g){return E.repairSavedRivalry(g)}
function migrateGame(g){return E.migrateCampaign(g)}
function localSaveEligible(){return !!game&&(['ai','hotseat'].includes(game.mode)||(['lan','p2p'].includes(game.mode)&&p2pRole==='host'))}
// A successful write sets Continue from the campaign in memory: decoding the record just written costs a long campaign another second.
// A network guest must send a fresh plan after the host restores a local
// backup. Never put an unopposed guest plan in the host's browser save.
function localSaveSnapshot(){
 if(p2pRole!=='host'||!['lan','p2p'].includes(game.mode)||!game.players[1].submitted||game.players[0].submitted)return game;
 return {...game,players:[game.players[0],{...game.players[1],submitted:null}]};
}
function saveLocal(prepared){if(!localSaveEligible()){updateContinue();paintSaveHealth();return}try{localStorage.setItem('branchWarsV7Save',game.mode==='ai'&&typeof prepared==='string'?prepared:JSON.stringify(packStorageValue(localSaveSnapshot(),'game')));saveHealth={game,cycle:game.cycle,failing:false};storageWarned=false;$('#continueBtn').classList.toggle('hidden',!(E.campaignVersionSupported(game.version)&&!game.gameOver))}catch(e){saveHealth={game,cycle:saveHealth.game===game?saveHealth.cycle:0,failing:true};if(!storageWarned){storageWarned=true;toast('The campaign could not autosave: browser storage is full, blocked, or the save is too large. Use Export save to keep a current copy.')}updateContinue()}paintSaveHealth()}
function savedGame(){try{return unpackStorageValue(JSON.parse(localStorage.getItem('branchWarsV7Save')||localStorage.getItem('branchWarsV6Save')||'null'))}catch{return null}}
function updateContinue(){let ok=false,g=null;try{g=savedGame();ok=g&&E.campaignVersionSupported(g.version)&&!g.gameOver&&Array.isArray(g.players)&&(g.players.length===2||g.coreMultiplayerVersion===1&&[3,4].includes(g.players.length))&&g.players.every(p=>p&&typeof p.name==='string')&&Number.isInteger(g.cycle)&&g.cycle>0}catch{}$('#continueBtn').classList.toggle('hidden',!ok);return ok?g:null}
// Stays on screen while autosave keeps failing; a toast alone is easy to miss.
// A failed write can come from a change inside the month the browser already holds.
function saveFailureText(){if(!game||!saveHealth.failing||saveHealth.game!==game)return '';if(!saveHealth.cycle)return 'Autosave failed. This campaign is not saved in this browser.';return saveHealth.cycle===game.cycle?`Autosave failed. This browser holds month ${game.cycle}, but not this month’s latest changes.`:`Autosave failed. This browser still holds month ${saveHealth.cycle}, not month ${game.cycle}.`}
function paintSaveHealth(){const text=saveFailureText();$('#saveWarning').classList.toggle('hidden',!text);$('#saveWarningText').textContent=text}
// savedGame() hides why a stored record cannot be continued. This reports it,
// with the stored text, so the player can keep a copy before it is replaced.
function savedGameStatus(){let raw=null;try{raw=localStorage.getItem('branchWarsV7Save')||localStorage.getItem('branchWarsV6Save')}catch{}if(!raw)return{status:'none'};let g=null;try{g=unpackStorageValue(JSON.parse(raw))}catch{}if(!g||typeof g!=='object'||Array.isArray(g)||g.version==null)return{status:'damaged',raw};if(!E.campaignVersionSupported(g.version))return{status:'unsupported',version:String(g.version??'unknown'),game:g,raw};if(!Array.isArray(g.players)||(g.players.length!==2&&!(g.coreMultiplayerVersion===1&&[3,4].includes(g.players.length)))||!g.players.every(p=>p&&typeof p.name==='string')||!Number.isInteger(g.cycle)||g.cycle<1)return{status:'damaged',raw};return{status:'ok',game:g,raw}}
// Names the campaign Continue opens, or says why a stored record cannot be opened, with the stored text,
// so the player can keep a copy before it is replaced. Pass the campaign updateContinue() returned to skip a second decode.
function paintSavedCampaign(saved){
 const notice=$('#savedProblem');if(!notice)return null;
 const resumable=!$('#continueBtn').classList.contains('hidden'),s=resumable?{status:'ok',game:saved||savedGame()}:savedGameStatus(),problem=['damaged','unsupported'].includes(s.status);
 notice.classList.toggle('hidden',!problem);$('#savedProblemText').textContent=s.status==='unsupported'?`It was made by a newer version of Branch Wars (save version ${s.version}). Open it in that version, or download it here first: starting or importing a campaign replaces it.`:s.status==='damaged'?'The stored data is damaged or incomplete. Download it first if you want to keep it: starting or importing a campaign replaces it.':'';
 const g=resumable&&s.game;if(typeof deskSkyline==='function')deskSkyline(g);$('#resumeTitle').textContent=g?'Your saved campaign':'Have a save file?';
 $('#continueInfo').textContent=g?describeSavedCampaign(g)+'. This browser keeps one saved campaign; the game asks before a new or imported campaign replaces it.':'Import save opens a campaign file made with Export save.';
 return s;
}
// One line a returning player can recognise: banks, month, edition and how it resumes.
function describeSavedCampaign(g){const names=(Array.isArray(g.players)?g.players:[]).map(p=>p?.name).filter(Boolean),how=g.mode==='ai'?'Solo vs AI':g.mode==='hotseat'?'Pass & Play':'two-computer game, continues as Pass & Play';return `${names.join(' vs ')||'Campaign'} · month ${g.cycle} · ${g.financialGroupVersion?'Expanded':'Core'} edition · ${how}`}
function downloadFile(name,text,type){const blob=new Blob([text],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function downloadSavedData(){const s=savedGameStatus();if(s.status==='none'){paintSavedCampaign();return}if(s.status==='damaged'){downloadFile('Branch_Wars_Damaged_Browser_Save.txt',s.raw,'text/plain');return}if(s.status==='ok'){downloadFile(exportFileName(s.game),JSON.stringify(s.game),'application/json');return}downloadFile(`Branch_Wars_Browser_Save_Version_${String(s.game.version??'unknown').replace(/[^0-9A-Za-z.]+/g,'-').slice(0,24)}_Save.json`,JSON.stringify(s.game),'application/json')}
// Exported files and stored records open through the engine migration. Its messages stay as written;
// this says in plain words why a file cannot be opened and what to do instead.
function openSaveText(text){let record;try{record=JSON.parse(text)}catch{throw Error('This is not a complete Branch Wars save file: it may be cut off, or be a different kind of file. Choose the .json file made by Export save.')}return openSaveRecord(record)}
function openSaveRecord(record){try{return migrateGame(record)}catch(error){let supported=true;try{supported=!record||typeof record!=='object'||record.version===undefined||E.campaignVersionSupported(record.version)}catch{}
 throw Error(!supported?`This save was made by a version of Branch Wars that this copy cannot open (save version ${String(record.version).slice(0,24)}). Open it in the version that made it.`:error.message==='Not a valid Branch Wars save.'?'This is not a Branch Wars campaign save. Choose the .json file made by Export save.':'This save failed its integrity checks: '+error.message)}}
// If an imported campaign cannot be opened on screen, the record it replaced is put back.
function storedSaveRecord(){try{return localStorage.getItem('branchWarsV7Save')}catch{return null}}
function restoreStoredSave(raw){try{if(raw===null)localStorage.removeItem('branchWarsV7Save');else localStorage.setItem('branchWarsV7Save',raw)}catch{}}
