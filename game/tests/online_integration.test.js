'use strict';
// Two extracted game clients play through online rooms on the in-memory relay
// network: hello -> shared lobby -> campaign start (state) -> two months of
// plans. Every message crosses the real online transport (encryption,
// compression, chunking, the reliable channel) and then goes through the
// clients' normal handleMessage validation. The interface wiring is replaced
// by the same send() override the other multiplayer tests use.
const assert = require('node:assert/strict');
const { loadOnline, relayWorld } = require('./online_harness.js');
const { harness } = require('./github_resilience.test.js');

const online = loadOnline();
const { OnlineRelay: R, OnlineRoom: O } = online;
const copy = value => JSON.parse(JSON.stringify(value));

async function main() {
  const world = relayWorld(online, { seed: 91 });
  const hostPool = R.createPool({ urls: world.relays, env: world.env(1) }).start();
  const guestPool = R.createPool({ urls: world.relays, env: world.env(2) }).start();
  const hostEnv = world.env(3), guestEnv = world.env(4);
  const hostSession = O.hostRoom({ name: 'Test Host', bank: 'Test Bank A', scope: 'national', scenario: 'balanced', edition: 'test', rules: 'test-rules', env: hostEnv, pool: hostPool });
  let hostState = null;
  hostSession.onStatus = s => { hostState = s.state; };
  await world.clock.until(() => hostState === 'waiting', 20000);
  let listings = [];
  const browsing = O.browseRooms(list => { listings = copy(list); }, { env: guestEnv, pool: guestPool, rules: 'test-rules' });
  await world.clock.until(() => listings.length === 1, 20000);
  browsing.close();
  const guestSession = O.joinRoom(listings[0], { name: 'Test Guest', env: guestEnv, pool: guestPool, rules: 'test-rules' });
  let guestState = null;
  guestSession.onStatus = s => { guestState = s.state; };
  await world.clock.until(() => hostState === 'open' && guestState === 'open', 60000);

  const host = harness('host'), guest = harness('guest'), inbox = [];
  for (const [peer, session, index] of [[host, hostSession, 0], [guest, guestSession, 1]]) {
    peer.c.onlineSend = message => session.send(copy(message));
    session.onMessage = message => inbox.push([index, message]);
    peer.run("game=null;view=null;gh.active=false;lan.active=false;send=m=>onlineSend(m);p2pConfig={lobbyRequired:true,name:'Test Bank A',guestName:'Test Bank B',color:'#2878e0',scope:'national',scenario:'balanced'}");
  }
  let delivered = 0, largest = 0;
  // Let the relays carry everything in flight, then hand each message to its client in order.
  async function exchange(rounds = 6) {
    for (let round = 0; round < rounds; round++) {
      await world.clock.advance(1500);
      while (inbox.length) {
        const [index, message] = inbox.shift(), receiver = index === 0 ? host : guest;
        largest = Math.max(largest, JSON.stringify(message).length);
        receiver.c.frame = message;
        await receiver.run('handleMessage(frame)');
        delivered++;
      }
    }
  }
  await guest.run("handleMessage({type:'hello_request'})");
  await exchange();
  assert(host.state().lobby && guest.state().lobby, 'hello over the online room opens the shared lobby on both sides');
  assert.deepEqual(copy(host.state().lobby), copy(guest.state().lobby));
  assert.equal(host.state().game, null);
  guest.run('editLobbyIdentity(true)'); await exchange();
  host.run('editLobbyIdentity(true)'); await exchange();
  host.run('startLobbyCampaign()');
  await exchange();
  assert(host.state().game, 'the host started the campaign');
  assert.equal(guest.state().view && guest.state().view.cycle, host.state().game.cycle, 'the guest received the first state');
  const startCycle = host.state().game.cycle;
  for (let month = 0; month < 2; month++) {
    const cycle = host.state().game.cycle;
    guest.c.plan = host.run('E.chooseBot(game,1)');
    guest.run("send(turnMessage('plan',{plan}))");
    await exchange();
    assert(host.state().game.players[1].submitted || host.state().game.cycle > cycle, 'the guest plan arrived and passed validation');
    host.c.plan = host.run('E.chooseBot(game,0)');
    host.run('E.submit(game,0,plan);syncPeers()');
    await exchange();
    assert.equal(host.state().game.cycle, cycle + 1, 'the month resolved');
    assert.equal(guest.state().view.cycle, cycle + 1, 'the guest follows');
  }
  assert.equal(host.state().game.cycle, startCycle + 2);
  assert(largest > 20000, 'full game states crossed the room: ' + largest);
  // A stale plan arrives intact and encrypted, and is still rejected by normal validation.
  guest.c.plan = host.run('E.chooseBot(game,1)');
  guest.run("send({type:'plan',plan,cycle:1})");
  await exchange(3);
  assert(!host.state().game.players[1].submitted, 'decryption does not imply trust');
  assert.equal(host.state().game.cycle, startCycle + 2);
  hostSession.close();
  await world.clock.advance(5000);
  hostPool.stop(); guestPool.stop();
  console.log('Online integration passed: ' + delivered + ' messages, largest ' + largest + ' characters, hello -> lobby -> state -> two monthly plans.');
}
main().catch(error => { console.error(error); process.exit(1); });
