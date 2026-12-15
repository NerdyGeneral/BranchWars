'use strict';
// The Online Game interface wiring, end to end over in-memory relays: two (and
// three) extracted game clients host, list, join, pass the shared lobby, start
// a campaign and exchange monthly plans through the real send()/handleMessage()
// path. Also covers a guest page reload (sessionStorage resume), a third player
// refused as "full", the host's explicit "reopen seat" (campaign returns to the
// lobby as a resumed save), hostile listings rendered safely, the relay-list
// setting, clock-skew reporting and leaving (listing withdrawn, rival told).
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { portableHtml, loadOnline, relayWorld } = require('./online_harness.js');

const html = portableHtml();
const engine = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const client = html.slice(html.indexOf('const E=window.BWEngine'), html.lastIndexOf("$$('[data-workspace-tab]').forEach"));
const online = loadOnline(html);
const { OnlineRelay: R, OnlineDirectory: D, OnlineRoom: O } = online;
const world = relayWorld(online, { seed: 314 });
const copy = value => JSON.parse(JSON.stringify(value));
let seeds = 100;

// A browser tab: fake DOM with real class lists, its own storage and the
// shared virtual clock. sessionStorage can be handed to a "reloaded" tab.
function tab(name, { session = new Map(), local = new Map(), now } = {}) {
  const elements = new Map(), toasts = [];
  function element(selector) {
    if (elements.has(selector)) return elements.get(selector);
    const classes = new Set(selector === '#startScreen' ? [] : ['hidden']);
    const el = {
      id: selector.startsWith('#') ? selector.slice(1) : '', value: '', textContent: '', checked: false, disabled: false, dataset: {}, listeners: {}, attributes: {}, style: {},
      setAttribute(k, v) { this.attributes[k] = String(v); }, getAttribute(k) { return this.attributes[k] ?? null; }, removeAttribute(k) { delete this.attributes[k]; },
      focus() {}, select() {}, setSelectionRange() {}, querySelector: s => element(s), querySelectorAll: () => [], closest: () => null,
      addEventListener(event, fn) { (this.listeners[event] ||= []).push(fn); },
      classList: { add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)), toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : !!on; if (v) classes.add(c); else classes.delete(c); return v; }, contains: c => classes.has(c) },
      innerHTML: '',
    };
    elements.set(selector, el);
    return el;
  }
  const storage = map => ({ setItem: (k, v) => map.set(k, String(v)), getItem: k => (map.has(k) ? map.get(k) : null), removeItem: k => map.delete(k) });
  const c = {
    console: { log() {}, warn() {}, error() {} }, URL, TextEncoder, TextDecoder, AbortController, crypto: webcrypto, queueMicrotask,
    Uint8Array, ArrayBuffer, Blob, Response, CompressionStream, DecompressionStream,
    btoa: x => Buffer.from(x, 'binary').toString('base64'), atob: x => Buffer.from(x, 'base64').toString('binary'),
    setTimeout: world.clock.setTimeout, clearTimeout: world.clock.clearTimeout, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: fn => world.clock.setTimeout(fn, 16), confirm: () => true,
    localStorage: storage(local), sessionStorage: storage(session), document: { querySelector: element, querySelectorAll: () => [] },
  };
  vm.createContext(c); vm.runInContext(engine, c); c.window = { BWEngine: c.BWEngine };
  vm.runInContext(client, c);
  const env = { ...world.env(++seeds), ...(now ? { now } : {}) };
  const pool = R.createPool({ urls: world.relays, env }).start();
  c.testEnv = env; c.testPool = pool; c.testToasts = toasts;
  vm.runInContext("render=()=>{};toast=t=>testToasts.push(t);onlineConnectOptions=()=>({env:testEnv,pool:testPool});", c);
  const run = code => vm.runInContext(code, c);
  return { name, c, run, element, session, local, pool, toasts, env,
    state: () => run('({mode,p2pRole,game,view,lobby,linkText,linkCls,linkReady,online:{active:online.active,state:online.state,code:online.code,status:online.status,reseat:online.reseat}})'),
    shown: () => ['#startScreen', '#connectScreen', '#lobbyScreen', '#gameScreen'].find(id => !element(id).classList.contains('hidden')) };
}
const until = (fn, ms = 60000) => world.clock.until(fn, ms);
function fill(t, bank, color = '#2878e0') {
  t.element('#onlineBank').value = bank;
  t.element('#onlineScope').value = 'town';
  t.element('#onlineScenario').value = 'balanced';
  t.element('#bankColor1').value = color;
}

async function main() {
  // --- host a listed game ------------------------------------------------------
  const host = tab('host');
  host.element('#onlineBank').value = 'Test Bank A';
  host.element('#onlinePlayer').value = 'Test Host';
  host.element('#onlineScope').value = 'town';
  host.element('#onlineScenario').value = 'balanced';
  host.element('#bankColor1').value = '#2878e0';
  host.run('onlineHost()');
  assert.equal(host.shown(), '#connectScreen', 'hosting opens the connection desk at once');
  await until(() => host.state().online.state === 'waiting');
  const code = host.state().online.code;
  assert.match(host.element('#outCode').value, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/, 'the room code is shown for convenience');
  assert.match(host.element('#connectInstructions').innerHTML, /listed/i);
  assert.match(host.state().linkText, /Listed in Open games .* waiting for a rival .* 3 of 3 relay servers connected/);

  // --- a hostile stranger lists junk, and an incompatible build lists a game -----
  const strangerEnv = world.env(++seeds), strangerPool = R.createPool({ urls: world.relays, env: strangerEnv }).start();
  const evil = D.createAnnouncer(strangerPool, strangerEnv, { secret: online.OnlineCrypto.secretFromRandom(strangerEnv.random), room: D.roomId(strangerEnv.random), code: D.roomCode(strangerEnv.random), listed: true,
    info: { name: '<img src=x onerror=alert(1)>', bank: '"><script>steal()</script>', scope: 'town', scenario: 'balanced', edition: '<b>Core</b>', rules: host.run('onlineRules()') } });
  evil.start();
  const old = D.createAnnouncer(strangerPool, strangerEnv, { secret: online.OnlineCrypto.secretFromRandom(strangerEnv.random), room: D.roomId(strangerEnv.random), code: D.roomCode(strangerEnv.random), listed: true,
    info: { name: 'Test Old', bank: 'Test Bank Old', scope: 'town', scenario: 'balanced', edition: 'Core 8.0', rules: 'bw1-000000000000000000000000' } });
  old.start();
  const odd = D.createAnnouncer(strangerPool, strangerEnv, { secret: online.OnlineCrypto.secretFromRandom(strangerEnv.random), room: D.roomId(strangerEnv.random), code: D.roomCode(strangerEnv.random), listed: true,
    info: { name: 'Test Odd', bank: 'Test Bank Odd', scope: 'galaxy', scenario: 'balanced', edition: 'Core', rules: host.run('onlineRules()') } });
  odd.start();

  // --- a guest browses the open games and joins -----------------------------------
  const guest = tab('guest');
  guest.element('#onlineBank').value = 'Test Bank B';
  guest.element('#onlinePlayer').value = 'Test Guest';
  guest.element('#bankColor1').value = '#e1505c';
  guest.run('onlineSetPanel(true)');
  await until(() => guest.run('onlineGames.length') === 4);
  const markup = guest.element('#onlineGames').innerHTML;
  assert(!/<img|<script|<b>Core/.test(markup), 'peer strings are escaped before they reach markup');
  assert(markup.includes('&lt;img src=x onerror=alert(1)&gt;') && markup.includes('&quot;&gt;&lt;script&gt;'), 'hostile names are shown as text');
  assert.equal((markup.match(/data-online-join=/g) || []).length, 2, 'only compatible games get a Join button');
  assert.match(markup, /Hosted from a different version of the game\./);
  assert.match(markup, /Uses a campaign size this game file does not offer\./);
  assert.match(guest.element('#onlineRelayStatus').textContent, /3 of 3 relay servers connected/);
  const listing = guest.run("onlineGames.find(g=>g.bank==='Test Bank A')");
  assert.equal(listing.name, 'Test Host');
  assert.equal(listing.joinable, true);
  // Each row also shows a short fingerprint, which the host's own screen repeats,
  // so look-alike listings can be told apart.
  assert.match(markup, /Test Bank A<\/b><span class="online-game-host">hosted by Test Host<\/span><span class="online-game-facts">Town · Balanced economy · Core [0-9.]+ · ID ([A-HJKMNP-Z2-9]{4})<\/span><span class="online-game-age" data-online-age="[0-9a-f:]+">just now<\/span>/);
  const shownId = markup.match(/Core [0-9.]+ · ID ([A-HJKMNP-Z2-9]{4})/)[1];
  assert.equal(shownId, host.state().online.status.fingerprint);
  assert(host.element('#connectInstructions').innerHTML.includes('with ID <b>' + shownId + '</b>'), 'the host is told how the game looks in the list');
  assert.match(guest.element('#onlineGamesCount').textContent, /^2 open games to join\.$/);
  // With no relay reachable the status line says why, and the empty list does
  // not repeat it word for word.
  guest.run('savedState=onlineBrowseState;savedGames=onlineGames');
  guest.run("onlineBrowseState={loaded:false,connected:0,total:2,unreachable:true,clock:false};onlineGames=[];onlinePaintList()");
  assert.match(guest.element('#onlineRelayStatus').textContent, /^Cannot reach any relay server\. Check your internet connection/);
  assert.match(guest.element('#onlineGames').innerHTML, /<li class="online-empty">Open games appear here once a relay server can be reached\. The game keeps trying\.<\/li>/);
  guest.run('onlineBrowseState=savedState;onlineGames=savedGames;onlinePaintList()');
  guest.c.pick = listing.id;
  guest.run('onlineJoinListed(pick)');
  assert.equal(guest.run('onlineBrowse'), null, 'browsing stops once a game is chosen');
  assert.equal(guest.shown(), '#connectScreen');
  assert.match(guest.element('#connectInstructions').innerHTML, /Joining Test Bank A/);
  await until(() => host.state().lobby && guest.state().lobby && guest.state().linkReady);
  assert.equal(host.shown(), '#lobbyScreen'); assert.equal(guest.shown(), '#lobbyScreen');
  assert.deepEqual(copy(host.state().lobby), copy(guest.state().lobby), 'both sides share one lobby');
  assert.equal(host.state().linkCls, 'good');
  assert.match(guest.state().linkText, /^Online game · connected to Test Bank A/);

  // --- a third player is refused, politely -----------------------------------------
  const third = tab('third');
  third.element('#onlineBank').value = 'Test Bank C';
  third.c.roomCode = code.toLowerCase().replace(/(....)/, '$1 ');
  third.run('onlineJoin(roomCode)');
  await until(() => third.shown() === '#startScreen' && third.element('#onlineJoinMsg').textContent, 60000);
  assert.equal(third.element('#onlineJoinMsg').textContent, 'That game already has two players.');
  assert.equal(third.element('#onlineJoinMsg').classList.contains('hidden'), false, 'shown in the Online panel, next to the list');
  assert.equal(third.element('#startMsg').textContent, '', 'not at the foot of the start screen');
  assert.equal(third.state().online.active, false);

  // --- lobby -> campaign -> two months of plans ---------------------------------------
  guest.run('editLobbyIdentity(true)'); await until(() => host.state().lobby.players[1].ready);
  host.run('editLobbyIdentity(true)'); await until(() => guest.state().lobby.players[0].ready);
  host.run('startLobbyCampaign()');
  await until(() => guest.state().view);
  assert.equal(host.state().game.mode, 'lan', 'online rooms reuse the relayed, host-autosaving mode');
  assert(host.local.get('branchWarsV7Save'), 'the host autosaves like other relayed rooms');
  assert.equal(guest.state().view.cycle, host.state().game.cycle);
  async function month() {
    const cycle = host.state().game.cycle;
    guest.c.plan = host.run('E.chooseBot(game,1)');
    guest.run("send(turnMessage('plan',{plan}))");
    await until(() => host.state().game.players[1].submitted);
    host.c.plan = host.run('E.chooseBot(game,0)');
    host.run('E.submit(game,0,plan);syncPeers()');
    await until(() => guest.state().view.cycle === cycle + 1);
    assert.equal(host.state().game.cycle, cycle + 1);
  }
  await month(); await month();
  const playedTo = host.state().game.cycle;

  // --- the guest reloads the page and comes back to the same seat ------------------------
  guest.run('onlineUnload()');
  const saved = JSON.parse(guest.session.get('branchWarsOnlineResume'));
  assert.equal(saved.role, 'guest'); assert(saved.token.secret && saved.view, 'resume token and view are kept in this tab only');
  assert(!guest.local.has('branchWarsOnlineResume'), 'the room key never goes to permanent storage');
  guest.pool.stop();
  const reloaded = tab('guest-reloaded', { session: guest.session, local: guest.local });
  assert(reloaded.run('onlineSavedResume()'), 'the reloaded tab offers to rejoin');
  reloaded.run('onlineSetPanel(true)');
  assert.equal(reloaded.element('#onlineResume').classList.contains('hidden'), false);
  assert.match(reloaded.element('#onlineResumeText').textContent, /^You were playing in an online game with Test Bank A in this browser tab\./);
  reloaded.run('onlineResume()');
  assert.equal(reloaded.state().view.cycle, playedTo, 'the saved view returns at once');
  await until(() => reloaded.state().linkReady && host.state().online.state === 'open' && reloaded.state().online.state === 'open');
  await until(() => reloaded.state().linkCls === 'good');
  const resumedGuest = reloaded;
  {
    const cycle = host.state().game.cycle;
    resumedGuest.c.plan = host.run('E.chooseBot(game,1)');
    resumedGuest.run("send(turnMessage('plan',{plan}))");
    await until(() => host.state().game.players[1].submitted);
    host.c.plan = host.run('E.chooseBot(game,0)');
    host.run('E.submit(game,0,plan);syncPeers()');
    await until(() => resumedGuest.state().view.cycle === cycle + 1);
  }

  // --- decryption is not trust: a stale plan is still rejected by handleMessage ------------
  resumedGuest.c.plan = host.run('E.chooseBot(game,1)');
  resumedGuest.run("send({type:'plan',plan,cycle:1})");
  await world.clock.advance(4000);
  assert(!host.state().game.players[1].submitted, 'a well-encrypted stale plan is still refused');

  // --- the host reopens the seat; a new player confirms the running campaign in the lobby ---
  const cycleBefore = host.state().game.cycle;
  assert.equal(host.run('onlineRelinkUseful()'), false, 'no reopen offer while the rival is connected');
  host.run('onlineRelink()');
  await until(() => resumedGuest.state().online.state === 'closed');
  assert.match(resumedGuest.state().linkText, /reopened your seat/);
  assert.equal(host.state().online.state, 'waiting');
  assert(host.state().game, 'the campaign stays in place until a new player arrives');
  const newcomer = tab('newcomer');
  newcomer.element('#onlineBank').value = 'Test Bank D';
  newcomer.element('#bankColor1').value = '#22aa55';
  newcomer.element('#onlinePlayer').value = '<img src=x onerror=a()>';
  newcomer.c.roomCode = code;
  newcomer.run('onlineJoin(roomCode)');
  await until(() => host.state().online.status.peer);
  assert.equal(host.state().online.status.peer.name, '<img src=x onerror=a()>', 'a joining name is kept as plain text');
  assert(!/<img/.test(host.element('#connectInstructions').innerHTML + host.element('#connectionStatus').innerHTML), 'and never reaches markup');
  await until(() => newcomer.state().lobby && newcomer.state().lobby.resume && host.state().lobby && host.state().lobby.resume);
  assert.equal(host.state().game, null, 'the running campaign moved into the lobby as a resumed save');
  assert.equal(newcomer.state().lobby.resume.cycle, cycleBefore);
  newcomer.run('editLobbyIdentity(true)'); await until(() => host.state().lobby.players[1].ready);
  host.run('editLobbyIdentity(true)'); await until(() => newcomer.state().lobby.players[0].ready);
  host.run('startLobbyCampaign()');
  await until(() => newcomer.state().view);
  assert.equal(host.state().game.cycle, cycleBefore, 'play continues from the same month');
  assert.equal(newcomer.state().view.cycle, cycleBefore);

  // --- the host reloads mid-game: the seat stays reserved and the rival is knocked back in -----
  host.run('onlineUnload()');
  const hostSaved = JSON.parse(host.session.get('branchWarsOnlineResume'));
  assert.equal(hostSaved.role, 'host'); assert(hostSaved.token.seat && hostSaved.game, 'the seated rival and the campaign are kept for the reload');
  host.pool.stop();
  // Meanwhile the rival marks Ready: the plan goes into a channel nobody reads any more.
  newcomer.c.plan = host.run('E.chooseBot(game,1)');
  newcomer.run('draft=JSON.parse(JSON.stringify(plan));draftOwner=String(view.cycle);submitPlan()');
  assert.equal(newcomer.state().view.me.submitted, true);
  const hostAgain = tab('host-reloaded', { session: host.session, local: host.local });
  hostAgain.run('onlineResume()');
  assert.equal(hostAgain.state().game.cycle, cycleBefore);
  await until(() => hostAgain.state().online.state === 'open' && hostAgain.state().linkReady && newcomer.state().linkCls === 'good');
  // The renewed channel dropped it, so the rival's page sends it again by itself.
  await until(() => hostAgain.state().game.players[1].submitted, 60000);
  assert(newcomer.toasts.some(t => /did not reach the host .* sent again/.test(t)), 'and says so');
  {
    const cycle = hostAgain.state().game.cycle;
    hostAgain.c.plan = hostAgain.run('E.chooseBot(game,0)');
    hostAgain.run('E.submit(game,0,plan);syncPeers()');
    await until(() => newcomer.state().view.cycle === cycle + 1);
  }

  // --- leaving closes the listing and tells the rival -----------------------------------------
  hostAgain.run('leaveGame()');
  assert.equal(hostAgain.shown(), '#startScreen');
  assert.equal(hostAgain.state().online.active, false);
  assert.equal(hostAgain.session.has('branchWarsOnlineResume'), false, 'leaving forgets the resume token');
  await until(() => newcomer.state().online.state === 'closed');
  assert.match(newcomer.state().linkText, /The host closed the game\./);
  const watcher = tab('watcher');
  watcher.run('onlineSetPanel(true)');
  await world.clock.advance(6000);
  assert(!watcher.run('onlineGames').some(g => g.bank === 'Test Bank A'), 'the closed room is no longer listed');
  assert.match(watcher.element('#onlineGames').innerHTML, /Test Bank Old|&lt;img/, 'other listings still show');
  watcher.run('onlineSetPanel(false)');
  assert.equal(watcher.run('onlineBrowse'), null);

  // --- unlisted: hidden from the list, found by its code -----------------------------------------
  const quiet = tab('quiet-host');
  fill(quiet, 'Test Bank E');
  quiet.element('#onlineScope').value = '';
  quiet.run('onlineHost()');
  assert.equal(quiet.element('#onlineJoinMsg').textContent, 'Choose a campaign size and an economy.');
  quiet.element('#onlineScope').value = 'regional';
  quiet.element('#onlineUnlisted').checked = true;
  quiet.run('onlineHost()');
  await until(() => quiet.state().online.state === 'waiting');
  assert.match(quiet.state().linkText, /^Unlisted game · room code /);
  assert.match(quiet.element('#connectInstructions').innerHTML, /does not appear in Open games/);
  const finder = tab('finder');
  finder.run('onlineSetPanel(true)');
  await world.clock.advance(6000);
  assert(!finder.run('onlineGames').some(g => g.bank === 'Test Bank E'), 'unlisted rooms never show in the list');
  fill(finder, 'Test Bank F', '#22aa55');
  finder.c.roomCode = quiet.state().online.code.toLowerCase();
  finder.run('onlineJoin(roomCode)');
  await until(() => finder.state().lobby && quiet.state().lobby);
  // The guest reloads its tab in the lobby: the page says goodbye as it goes,
  // so the host's lobby updates within moments, and the reloaded tab still
  // takes the seat back with its resume token (the room code included).
  await world.clock.advance(300);
  finder.run("onlineUnload({type:'pagehide'})");
  finder.pool.stop();
  const savedFinder = JSON.parse(finder.session.get('branchWarsOnlineResume'));
  assert.equal(savedFinder.token.listed, false); assert(savedFinder.token.code);
  const noticed = await world.clock.until(() => quiet.shown() === '#connectScreen' && quiet.state().online.state === 'waiting', 5000);
  assert(noticed <= 3000, 'the host noticed after ' + noticed + ' ms');
  assert(quiet.toasts.some(t => /closed or reloaded their page/.test(t)));
  const finderAgain = tab('finder-reloaded', { session: finder.session, local: finder.local });
  finderAgain.run('onlineResume()');
  await until(() => finderAgain.state().lobby && quiet.state().lobby && finderAgain.state().linkReady && quiet.state().online.state === 'open');
  assert.equal(quiet.state().online.status.peer.name, 'Test Bank F');
  // Without pagehide (beforeunload alone) nothing is said: the seat simply waits.
  finderAgain.run('onlineUnload()');
  await world.clock.advance(3000);
  assert.equal(quiet.state().online.state, 'open');
  finderAgain.run('leaveGame()'); await world.clock.advance(3000);
  assert.equal(quiet.shown(), '#connectScreen', 'a rival who leaves the lobby reopens the seat automatically');
  assert.equal(quiet.state().online.state, 'waiting');
  quiet.run('leaveGame()');

  // --- bad input, unsupported browsers, the relay list and a wrong clock ----------------------------
  const typo = tab('typo');
  typo.element('#onlineBank').value = 'Test Bank G';
  typo.run("onlineJoin('ab')");
  assert.equal(typo.element('#onlineJoinMsg').textContent, 'Enter the eight-character room code.');
  typo.run("onlineConnectOptions=()=>({env:{...testEnv,subtle:null},pool:testPool})");
  typo.run('onlineHost()');
  assert.match(typo.element('#onlineJoinMsg').textContent, /encryption/);
  typo.run('onlinePaintProblem(onlineProblem())');
  assert.equal(typo.element('#onlineHostBtn').disabled, true);
  typo.run("onlineSaveRelays('https://not-secure.example')");
  assert.match(typo.element('#onlineRelayMsg').textContent, /Not a valid relay address/);
  typo.run("onlineSaveRelays('wss://relay.example.org\\nwss://relay2.example.org')");
  assert.equal(typo.run('onlineRelayList().join()'), 'wss://relay.example.org,wss://relay2.example.org');
  assert.match(typo.element('#onlineRelayNote').textContent, /your own relay list/);
  typo.run("onlineSaveRelays('')");
  assert.deepEqual(copy(typo.run('onlineRelayList()')), copy(R.DEFAULT_RELAYS));
  const skewed = tab('skewed', { now: () => world.clock.now() + 3 * 3600 * 1000 });
  fill(skewed, 'Test Bank H');
  skewed.run('onlineHost()');
  await until(() => /clock is wrong/.test(skewed.state().linkText), 60000);
  assert.equal(skewed.state().linkCls, 'bad');
  skewed.run('leaveGame()');

  // --- a waiting host that closes the page withdraws its listing --------------------------------
  const leaver = tab('leaver');
  fill(leaver, 'Test Bank I');
  leaver.run('onlineHost()');
  await until(() => leaver.state().online.state === 'waiting');
  const looker = tab('looker');
  fill(looker, 'Test Bank K', '#22aa55');
  looker.run('onlineSetPanel(true)');
  await until(() => looker.run('onlineGames').some(g => g.bank === 'Test Bank I'));
  leaver.run('onlineUnload()');
  assert.equal(leaver.session.has('branchWarsOnlineResume'), false, 'nobody was seated: nothing to resume');
  assert.equal(leaver.state().online.active, false);
  await until(() => !looker.run('onlineGames').some(g => g.bank === 'Test Bank I'), 20000);

  // --- a host whose page died: progress while waiting, then a visible answer and no dead Join ------
  const ghost = tab('ghost');
  fill(ghost, 'Test Bank J');
  ghost.run('onlineHost()');
  await until(() => ghost.state().online.state === 'waiting');
  await until(() => looker.run('onlineGames').some(g => g.bank === 'Test Bank J'));
  ghost.pool.stop();
  looker.c.pick = looker.run("onlineGames.find(g=>g.bank==='Test Bank J').id");
  looker.run('onlineJoinListed(pick)');
  await until(() => /^Still waiting for Test Bank J to answer \(attempt 2 of 5\)/.test(looker.state().linkText), 20000);
  await until(() => looker.shown() === '#startScreen' && looker.element('#onlineJoinMsg').textContent, 30000);
  assert.match(looker.element('#onlineJoinMsg').textContent, /host did not answer/);
  await until(() => looker.run('onlineGames').some(g => g.id === pick()), 20000);
  function pick() { return looker.c.pick; }
  const deadRow = looker.element('#onlineGames').innerHTML.split('</li>').find(row => row.includes('Test Bank J'));
  assert.match(deadRow, /Did not answer just now\./);
  assert(!deadRow.includes('data-online-join'), 'no Join button on the game that just failed');
  looker.run('onlineSetPanel(false)');

  // --- the start-screen preview uses the Online panel's institution name ------------------------
  const preview = tab('preview');
  preview.run("setMode('online')");
  preview.element('#onlineBank').value = 'Test Bank Q';
  preview.run('renderSetupBankIdentities()');
  assert(preview.element('#bankLogoPreview1').innerHTML.includes('Test Bank Q'), 'logo preview follows #onlineBank');
  preview.run('onlineSetPanel(false)');

  // --- source contracts --------------------------------------------------------------------
  const sendBody = client.slice(client.indexOf('function send(msg)'), client.indexOf('\n', client.indexOf('function send(msg)')));
  assert(sendBody.indexOf('online.active') < sendBody.indexOf('gh.active'), 'send() routes to the live online room first');
  assert(/function resetLink\(\)\{[^\n]*onlineStop\(\)/.test(client), 'every new connection and Exit closes the online room');
  assert(/addEventListener\('pagehide',onlineUnload\)/.test(html), 'closing the page also withdraws a waiting listing');
  assert(/addEventListener\('pageshow',onlinePageShow\)/.test(html), 'a page restored from the back/forward cache asks for a fresh channel');

  evil.close(); old.close(); odd.close();
  await world.clock.advance(5000);
  for (const t of [host, hostAgain, guest, reloaded, third, newcomer, watcher, quiet, finder, finderAgain, typo, skewed, leaver, looker, ghost, preview]) t.pool.stop();
  strangerPool.stop();
  assert.deepEqual(world.clock.errors, [], 'no timer threw');
  console.log('Online play interface passed: host, list, join, full, lobby, ' + (playedTo - 1) + '+1 months, guest reload, reopen seat, host reload, unlisted code, unlisted guest reload, leave, hostile listings, relay list, clock.');
}
main().catch(error => { console.error(error); process.exit(1); });
