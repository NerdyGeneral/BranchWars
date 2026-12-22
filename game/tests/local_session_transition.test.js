'use strict';
const assert = require('node:assert/strict');
const {harness} = require('./github_resilience.test.js');

function setup() {
  const h = harness('guest');
  h.run("validName=id=>id==='#hotName2'?'Second Bank':'Local Bank';readSetupFeatureOptions=()=>({});featureSelectionPending=()=>false;messages=[];setStartMessage=s=>messages.push(s);entered=0;enterGame=()=>entered++;saved=0;saveLocal=()=>saved++;shown=[];show=s=>shown.push(s);handoffs=[];showPrivacy=(...args)=>handoffs.push(args);view={cycle:9,me:{submitted:false}};draftOwner='old guest';lan={...emptyLan(),active:true,room:'OLDLAN'};oldGeneration=connectionAttempt");
  for (const kind of ['ai','hot']) {
    h.c.document.querySelector('#'+kind+'Scope').value = 'town';
    h.c.document.querySelector('#'+kind+'Scenario').value = 'balanced';
  }
  h.c.document.querySelector('#aiDifficulty').value = 'vp';
  h.c.document.querySelector('#bankColor1').value = '#2277cc';
  h.c.document.querySelector('#bankColor2').value = '#cc7722';
  return h;
}
function cleared(h) {
  assert.equal(h.run('gh.active'), false);
  assert.equal(h.run('lan.active'), false);
  assert.equal(h.run('view'), null);
  assert.equal(h.run('p2pRole'), '');
  assert.equal(h.run('draftOwner'), '');
  assert(h.run('connectionAttempt>oldGeneration'), 'pending remote attempt invalidated');
  assert.equal(h.run('saved'), 1);
}
for (const mode of ['ai','hotseat']) {
  const h = setup(); h.run(`startLocal('${mode}')`); cleared(h);
  assert.equal(h.run('game.mode'), mode);
  assert.equal(h.run('entered'), 1);
  assert.equal(h.run('messages.length'), 0);
}
const invalid = setup();
invalid.run('readSetupFeatureOptions=()=>({campaignRulesVersion:99})');
invalid.run("startLocal('ai')");
assert.equal(invalid.run('connectionAttempt'), invalid.run('oldGeneration'));
assert.equal(invalid.run('gh.active'), true, 'failed validation leaves prior session intact');
assert.equal(invalid.run('view.cycle'), 9);
assert.equal(invalid.run('saved'), 0);
assert.equal(invalid.run('messages.length'), 1);

for (const mode of ['ai','hotseat','lan','p2p']) for (const sealed of [false,true]) {
  const h = setup();
  h.run(`restored=E.createGame({mode:'${mode}',seed:'transition',created:1});restored.players[0].submitted=${sealed};resumeLocalCampaign(restored)`);
  cleared(h);
  const handoff = sealed && mode !== 'ai';
  assert.equal(h.run('handoffs.length'), handoff ? 1 : 0);
  assert.equal(h.run('entered'), handoff ? 0 : 1);
  assert.equal(h.run('game.mode'), mode === 'ai' ? 'ai' : 'hotseat');
}
function imports() {
  const h = setup(), readers = [];
  h.c.FileReader = class { constructor() { readers.push(this); } readAsText() {} };
  h.run("savedFixture=JSON.stringify(E.createGame({mode:'hotseat',seed:'import',created:1}));importSave({})");
  readers[0].result = h.run('savedFixture');
  return {h,readers};
}
const stale = imports();
stale.h.run("startLocal('ai');messages=[]");
stale.readers[0].onload(); stale.readers[0].onerror();
assert.equal(stale.h.run('game.mode'), 'ai');
assert.equal(stale.h.run('saved'), 1);
assert.equal(stale.h.run('messages.length'), 0);
const doubled = imports(); doubled.h.run('importSave({})');
doubled.readers[0].onload();
assert.equal(doubled.h.run('saved'), 0, 'superseded file read cannot install campaign');
doubled.readers[1].result = doubled.h.run('savedFixture'); doubled.readers[1].onload();
cleared(doubled.h); assert.equal(doubled.h.run('game.mode'), 'hotseat');
const unreadable = imports(); unreadable.readers[0].onerror();
assert.equal(unreadable.h.run('saved'), 0);
assert.equal(unreadable.h.run('gh.active'), true);
assert.match(unreadable.h.run('messages[0]'), /could not be read/);
// An earlier file from this month can omit a sealed order. Cancel must
// preserve the stored plan, and the warning must not disclose the choices.
{
  const h = harness('host', {realSaves:true}), readers = [];
  h.c.FileReader = class { constructor() { readers.push(this); } readAsText() {} };
  h.run(`
    gh=emptyGh();p2pRole='';
    const opts=E.previewCampaignEdition({},'core',{currentReporting:true,currentEconomics:true,currentRivalry:true,currentResearch:true}).options;
    game=E.createGame({...opts,mode:'hotseat',seed:'sealed-import',created:41});
    const beforeSeal=JSON.stringify(game);
    seat=0;newDraft(currentView());draft.decision='b';draft.investments.network=200000;
    E.submit(game,0,draft);saveLocal();
  `);
  const original = h.run('storedSaveRecord()');
  assert.equal(h.run('savedGame().players[0].submitted.investments.network'), 200000);
  const importEarlier = () => {
    h.run('importSave({})');
    readers.at(-1).result = h.run('beforeSeal');
    readers.at(-1).onload();
  };
  importEarlier();
  assert(h.run('!!replaceConfirm'));
  const warning = h.elements.get('#replaceConfirmText').textContent;
  assert.match(warning, /discard or change a sealed plan/);
  assert.doesNotMatch(warning, /200,?000|investments/);
  h.run('closeReplaceConfirm(false)');
  assert.equal(h.run('storedSaveRecord()'), original);
  h.run("let accepted=0;confirmReplaceSaved(savedGame(),'Identical',()=>accepted++)");
  assert.equal(h.run('accepted'), 1);
  h.run("const different=savedGame();different.players[0].submitted.decision='a';confirmReplaceSaved(different,'Changed',()=>accepted++)");
  assert.equal(h.run('accepted'), 1);
  h.run('closeReplaceConfirm(false)');
  importEarlier();
  h.run('closeReplaceConfirm(true)');
  assert.equal(h.run('savedGame().players[0].submitted'), null);
}
// Saves: a failed autosave stays visible until a write succeeds, a successful
// write does not decode the record again, unreadable records are explained,
// Exit names what it would lose, and exports are named and never reveal a
// guest's sealed plan to a host that has not committed its own.
function saveSafety() {
  const fs = require('node:fs'), path = require('node:path');
  const h = harness('host'), stored = new Map(), notices = [];let failWrites = false, decodes = 0;
  h.c.localStorage = {getItem: k => stored.get(k) ?? null, setItem(k, v) { if (failWrites) throw Error('QuotaExceededError'); stored.set(k, v); }, removeItem: k => stored.delete(k)};
  h.c.notices = notices;
  h.run("gh=emptyGh();p2pRole='';toast=m=>notices.push(m);" + fs.readFileSync(path.join(__dirname, '../src/persistence/saves.js'), 'utf8'));
  h.run("const realSavedGame=savedGame;savedGame=()=>{decodeCount();return realSavedGame()}"); h.c.decodeCount = () => decodes++;
  h.run("game=E.createGame({mode:'ai',seed:'saves',created:1});saveLocal()");
  assert.equal(decodes, 0, 'a successful autosave sets Continue without decoding the record it wrote');
  assert.equal(h.run('saveFailureText()'), '');
  failWrites = true; h.run('game.cycle=2;saveLocal();game.cycle=3;saveLocal()');
  assert.equal(notices.length, 1, 'the toast is not repeated while saves keep failing');
  assert.equal(h.run("document.querySelector('#saveWarningText').textContent"), 'Autosave failed. This browser still holds month 1, not month 3.');
  assert.match(h.run('exitLosses().join(" ")'), /still holds month 1.*Export first/);
  failWrites = false; h.run('saveLocal()');
  assert.equal(h.run('saveFailureText()'), '', 'a successful write clears the notice');
  failWrites = true; h.run('game.cycle=4;saveLocal()');
  assert.equal(notices.length, 2, 'a new failure after a success warns again');
  assert.equal(h.run('saveFailureText()'), 'Autosave failed. This browser still holds month 3, not month 4.');
  failWrites = false; h.run('saveLocal()'); failWrites = true; h.run('saveLocal()');
  assert.equal(h.run('saveFailureText()'), 'Autosave failed. This browser holds month 4, but not this month’s latest changes.', 'a failed write inside the stored month does not compare the month with itself');
  failWrites = false;
  h.run("game=E.createGame({mode:'ai',seed:'other',created:2});saveHealth={game:null,cycle:0,failing:false}");
  failWrites = true; h.run('saveLocal()');
  assert.equal(h.run('saveFailureText()'), 'Autosave failed. This campaign is not saved in this browser.');
  failWrites = false;
  h.run("const priorSolo=game;game=E.createGame({mode:'p2p',seed:'sealed',created:4});p2pRole='host';game.players[1].submitted={decision:'a'};saveLocal()");
  assert.equal(h.run('savedGame().players[1].submitted'),null);
  assert.equal(h.run('game.players[1].submitted.decision'),'a');
  h.run("game=priorSolo;p2pRole='';saveLocal()");
  // Unreadable records are reported, not silently hidden.
  assert.equal(h.run('savedGameStatus().status'), 'ok');
  stored.set('branchWarsV7Save', stored.get('branchWarsV7Save').slice(0, 40));
  assert.equal(h.run('savedGameStatus().status'), 'damaged');
  stored.set('branchWarsV7Save', JSON.stringify({version:'99.0', cycle:3}));
  assert.deepEqual(JSON.parse(h.run('JSON.stringify(savedGameStatus(),["status","version"])')), {status:'unsupported', version:'99.0'});
  stored.set('branchWarsV7Save',JSON.stringify({version:h.run('game.version'),players:{},cycle:1}));
  assert.equal(h.run('savedGameStatus().status'),'damaged');
  assert.equal(h.run('updateContinue()'),null);
  h.run("replacementStarted=false;confirmReplaceSaved(null,'Starting',()=>replacementStarted=true)");
  assert.equal(h.run('replacementStarted'),false);
  h.run('closeReplaceConfirm(false)');
  assert.equal(h.run('replacementStarted'),false);
  stored.clear(); assert.equal(h.run('savedGameStatus().status'), 'none');
  // Exit asks only when something would be lost.
  h.run("saveHealth={game:null,cycle:0,failing:false};left=0;leaveGame=()=>left++;newDraft(currentView())");
  assert.deepEqual(h.run('exitLosses()').length, 0);
  h.run('requestExit()'); assert.equal(h.run('left'), 1, 'nothing staged: Exit leaves at once');
  h.run("draft.decision=draft.decision==='b'?'a':'b'");
  assert.equal(h.run('exitLosses()[0]'), '1 planned change for month 1. Plans are kept only after Ready.');
  h.run('requestExit()'); assert.equal(h.run('left'), 1, 'staged changes: Exit asks first');
  h.run('closeExitConfirm(true)'); assert.equal(h.run('left'), 2);
  // Export: descriptive, compact file; a host cannot export a guest's sealed plan before committing its own.
  const files = [];
  h.c.Blob = Blob; h.c.URL = {createObjectURL: blob => { files.push({blob}); return 'blob:test'; }, revokeObjectURL() {}};
  h.c.document.createElement = () => ({click() { files.at(-1).name = this.download; }});
  h.run("game.players[0].name='Steenburgen National Bank';game.cycle=4;exportSave()");
  assert.match(files[0].name, /^Branch_Wars_Steenburgen-National-Bank_Month_4_\d{4}-\d{2}-\d{2}_Save\.json$/);
  assert.equal(h.run("exportFileName({cycle:2,players:[{name:'../<x>'}]},new Date(2026,0,5))"), 'Branch_Wars_x_Month_2_2026-01-05_Save.json');
  h.run("game.mode='lan';p2pRole='host';game.players[1].submitted={decision:'a'};notices.length=0;exportSave()");
  assert.equal(files.length, 1, 'host export waits until the host is Ready too');
  assert.match(notices[0], /Mark Ready first/);
  h.run("game.players[0].submitted={decision:'b'};exportSave()");
  assert.equal(files.length, 2, 'once both plans are committed the host can export');
  return files[0].blob.text().then(text => assert(!text.includes('\n'), 'exports are compact JSON'));
}
saveSafety().then(() => console.log('Local transitions: validated creation, failed-creation preservation, all resume modes, sealed privacy, superseded/unreadable imports, autosave failure notice, unreadable-save notice, exit confirmation and export safety passed.'));
