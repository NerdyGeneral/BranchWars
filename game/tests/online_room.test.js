'use strict';
// Two-player online rooms over the in-memory relay network: join, full,
// rejoin after a reload on either side, explicit seat reopening, end-to-end
// encryption, and the reliable ordered channel under loss, duplication,
// reordering, corruption and relay outages, plus hostile join floods,
// keepalive politeness and clock-skew reporting.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadOnline, relayWorld, seededRandom } = require('./online_harness.js');

const online = loadOnline();
const { OnlineCrypto: C, OnlineRelay: R, OnlineDirectory: D, OnlineRoom: O } = online;
const plain = value => JSON.parse(JSON.stringify(value));
const INFO = { name: 'Test Host', bank: 'Test Bank A', scope: 'regional', scenario: 'balanced', edition: 'Expanded 9.35', rules: 'expanded-9.35:abc123' };

function watch(session) {
  const log = { changes: [], messages: [], last: null };
  session.onStatus = status => { log.changes.push(status.change); log.last = plain(status); };
  session.onMessage = message => log.messages.push(plain(message));
  return log;
}
function peer(world, seed, urls = world.relays) {
  const env = world.env(seed);
  const pool = R.createPool({ urls, env }).start();
  return { env, pool };
}
async function hostAndJoin(world, { listed = true, hostSeed = 1, guestSeed = 2 } = {}) {
  const host = peer(world, hostSeed), guest = peer(world, guestSeed);
  const hostSession = O.hostRoom({ ...INFO, listed, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  let guestSession;
  if (listed) {
    let list = [];
    const browsing = O.browseRooms(items => { list = plain(items); }, { env: guest.env, pool: guest.pool, rules: INFO.rules });
    await world.clock.until(() => list.length === 1, 20000);
    guestSession = O.joinRoom(list[0], { name: 'Test Guest', env: guest.env, pool: guest.pool, rules: INFO.rules });
    browsing.close();
  } else {
    guestSession = O.joinRoom(D.formatRoomCode(hostSession.code), { name: 'Test Guest', env: guest.env, pool: guest.pool, rules: INFO.rules });
  }
  const guestLog = watch(guestSession);
  await world.clock.until(() => hostLog.last.state === 'open' && guestLog.last && guestLog.last.state === 'open', 60000);
  return { host, guest, hostSession, guestSession, hostLog, guestLog };
}

test('support checks and status wording are plain', () => {
  assert.equal(O.supported({ WebSocket: function () {}, subtle: { encrypt() {} }, random: () => new Uint8Array(1) }), '');
  assert.match(O.supported({ WebSocket: undefined, subtle: {}, random() {} }), /secure connections/);
  assert.match(O.supported({ WebSocket: function () {}, subtle: null, random() {} }), /encryption/);
  assert.equal(O.relaySummary({ total: 5, connected: 3 }), '3 of 5 relay servers connected');
  assert.equal(O.relaySummary({ total: 1, connected: 1 }), '1 of 1 relay server connected');
  assert.equal(O.relaySummary({ total: 5, connected: 0 }), 'Connecting to relay servers...');
  assert.match(O.reasonText('clock'), /clock/);
  assert.equal(O.reasonText('nonsense'), '');
  assert.throws(() => O.hostRoom({ env: { subtle: null } }), /encryption|secure connections/);
  assert.throws(() => O.joinRoom('bad', { env: relayWorld(online).env(1) }), /room code/);
});

test('a listed room: join, encrypted ordered messages both ways, the seat fills and strangers are told', async () => {
  const world = relayWorld(online);
  const { host, guest, hostSession, guestSession, hostLog, guestLog } = await hostAndJoin(world);
  assert(hostLog.changes.includes('listed'));
  assert.equal(hostLog.last.peer.name, 'Test Guest');
  assert.equal(guestLog.last.peer.name, 'Test Bank A');
  assert.equal(hostLog.last.relays.connected, 3);
  for (let i = 0; i < 20; i++) { hostSession.send({ type: 'note', i }); guestSession.send({ type: 'reply', i }); }
  await world.clock.until(() => hostLog.messages.length === 20 && guestLog.messages.length === 20, 60000);
  assert.deepEqual(guestLog.messages.map(m => m.i), [...Array(20).keys()]);
  assert.deepEqual(hostLog.messages.map(m => m.i), [...Array(20).keys()]);
  // Relays only ever saw ciphertext.
  const one = world.net.relays.get('wss://one.test');
  const roomEvents = one.accepted.filter(e => e.kind === O.ROOM_KIND);
  assert(roomEvents.length > 20);
  for (const event of roomEvents) {
    assert(!/note|reply|Test Guest|type/.test(event.content), 'no plaintext on the relay');
    assert.deepEqual(event.tags.map(t => t[0]), ['p']);
  }
  // The listing is gone once the seat is taken.
  let list = null;
  const third = peer(world, 3);
  const browsing = O.browseRooms(items => { list = plain(items); }, { env: third.env, pool: third.pool, rules: INFO.rules });
  await world.clock.advance(3000);
  assert.deepEqual(list, []);
  browsing.close();
  // A stranger who knew the listing is refused.
  const stranger = O.joinRoom({ room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) }, { name: 'Test Stranger', env: third.env, pool: third.pool });
  const strangerLog = watch(stranger);
  await world.clock.until(() => strangerLog.last && strangerLog.last.state === 'closed', 60000);
  assert.equal(strangerLog.last.reason, 'full');
  assert.match(O.reasonText(strangerLog.last.reason), /two players/);
  assert.equal(hostLog.last.peer.name, 'Test Guest', 'the seat is unchanged');
  hostSession.send({ type: 'still-here' });
  await world.clock.until(() => guestLog.messages.some(m => m.type === 'still-here'), 30000);
  // Closing tells the other side.
  hostSession.close();
  await world.clock.until(() => guestLog.last.state === 'closed', 30000);
  assert.equal(guestLog.last.reason, 'host-left');
  assert.throws(() => guestSession.send({ type: 'late' }), /not connected/);
  host.pool.stop(); guest.pool.stop(); third.pool.stop();
});

test('an unlisted room is joined by its code', async () => {
  const world = relayWorld(online, { seed: 21 });
  const { hostSession, guestSession, hostLog, guestLog, host, guest } = await hostAndJoin(world, { listed: false, hostSeed: 5, guestSeed: 6 });
  assert.equal(hostLog.last.listed, false);
  assert.equal(guestLog.last.room, hostSession.room);
  guestSession.send({ type: 'hello' });
  await world.clock.until(() => hostLog.messages.length === 1, 20000);
  const wrong = O.joinRoom('ZZZZ-ZZZZ', { env: guest.env, pool: guest.pool });
  const wrongLog = watch(wrong);
  await world.clock.until(() => wrongLog.last && wrongLog.last.state === 'closed', 30000);
  assert.equal(wrongLog.last.reason, 'not-found');
  hostSession.close(); guestSession.close();
  await world.clock.advance(5000);
  host.pool.stop(); guest.pool.stop();
});

test('the channel survives loss, duplication, reordering, corruption and relay outages, carrying large states', async () => {
  const world = relayWorld(online, { seed: 31 });
  const { hostSession, guestSession, hostLog, guestLog, host, guest } = await hostAndJoin(world, { hostSeed: 7, guestSeed: 8 });
  for (const relay of world.net.relays.values()) { relay.loss = 0.3; relay.duplicate = 0.25; relay.latency = [5, 600]; }
  // One relay corrupts everything it forwards.
  world.net.relays.get('wss://three.test').tamper = event => {
    if (event.kind !== O.ROOM_KIND) return event;
    const bytes = C.fromBase64(event.content); bytes[bytes.length - 3] ^= 0x40;
    const copy = { ...event, content: C.toBase64(bytes) }; copy.id = C.eventId(copy); return copy;
  };
  const rng = seededRandom(5);
  const noise = C.toBase64(rng.bytes(225000)); // ~300 KB of incompressible text
  const bigState = { type: 'state', state: { cycle: 4, rows: Array.from({ length: 9000 }, (_, i) => ({ id: i, bank: 'Test Bank A', cash: i * 17, note: 'quarterly figures' })) } };
  assert(JSON.stringify(bigState).length > 500000);
  const sent = [];
  for (let i = 0; i < 30; i++) {
    const message = i === 10 ? { type: 'blob', i, noise } : i === 20 ? { ...bigState, i } : { type: 'plan', i };
    sent.push(message);
    hostSession.send(message);
    guestSession.send({ type: 'ack-test', i });
  }
  // Outage in the middle of the transfer.
  await world.clock.advance(3000);
  world.net.relays.get('wss://one.test').down();
  await world.clock.advance(8000);
  world.net.relays.get('wss://one.test').up = true;
  await world.clock.until(() => guestLog.messages.length >= 30 && hostLog.messages.length >= 30, 600000, 500);
  await world.clock.advance(20000);
  assert.equal(guestLog.messages.length, 30, 'exactly once');
  assert.equal(hostLog.messages.length, 30, 'exactly once');
  assert.deepEqual(guestLog.messages.map(m => m.i), [...Array(30).keys()], 'in order');
  assert.equal(guestLog.messages[10].noise, noise, 'large payload intact');
  assert.equal(JSON.stringify(guestLog.messages[20]), JSON.stringify(sent[20]));
  assert.deepEqual(hostLog.messages.map(m => m.i), [...Array(30).keys()]);
  assert.equal(guestLog.last.state, 'open');
  // Chunks stay well under relay frame limits.
  const sizes = [...world.net.relays.values()].flatMap(r => r.frames.filter(f => f.startsWith('["EVENT"')).map(f => f.length));
  assert(Math.max(...sizes) < 40000, 'largest frame ' + Math.max(...sizes));
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); guest.pool.stop();
});

test('a reloading guest takes its own seat back; a stranger never can; the host can reopen the seat', async () => {
  const world = relayWorld(online, { seed: 41 });
  const { hostSession, guestSession, hostLog, host, guest } = await hostAndJoin(world, { hostSeed: 9, guestSeed: 10 });
  const token = plain(guestSession.resumeToken());
  assert.equal(token.role, 'guest');
  assert(O.validResume(token, 'guest'));
  // The guest's page dies without saying goodbye.
  guest.pool.stop();
  await world.clock.advance(5000);
  const again = peer(world, 11);
  const resumed = O.joinRoom(null, { resume: token, env: again.env, pool: again.pool });
  const resumedLog = watch(resumed);
  await world.clock.until(() => resumedLog.last && resumedLog.last.state === 'open', 60000);
  assert(hostLog.changes.includes('peer-rejoined'));
  hostSession.send({ type: 'welcome-back' });
  resumed.send({ type: 'thanks' });
  await world.clock.until(() => resumedLog.messages.length === 1 && hostLog.messages.some(m => m.type === 'thanks'), 30000);
  // A stranger with a different key is refused even while the seat holder is away.
  again.pool.stop();
  await world.clock.advance(3000);
  const stranger = peer(world, 12);
  const intruder = O.joinRoom({ room: hostSession.room, host: hostLog.last && C.publicKey(hostSession.resumeToken().secret) }, { name: 'Test Intruder', env: stranger.env, pool: stranger.pool });
  const intruderLog = watch(intruder);
  await world.clock.until(() => intruderLog.last && intruderLog.last.state === 'closed', 60000);
  assert.equal(intruderLog.last.reason, 'full');
  // A replayed join from the old guest page cannot steal a newer seat either.
  assert.equal(hostLog.last.peer.key, C.publicKey(token.secret));
  // The host explicitly reopens the seat; the listing comes back and someone new can join.
  hostSession.reopenSeat();
  assert.equal(hostLog.last.state, 'waiting');
  let list = [];
  const browsing = O.browseRooms(items => { list = plain(items); }, { env: stranger.env, pool: stranger.pool, rules: INFO.rules });
  await world.clock.until(() => list.length === 1, 30000);
  const newcomer = O.joinRoom(list[0], { name: 'Test Newcomer', env: stranger.env, pool: stranger.pool, rules: INFO.rules });
  const newcomerLog = watch(newcomer);
  browsing.close();
  await world.clock.until(() => newcomerLog.last && newcomerLog.last.state === 'open', 60000);
  assert.equal(hostLog.last.peer.name, 'Test Newcomer');
  // The old guest key is now retired: its replay is ignored.
  const ghost = peer(world, 13);
  const ghostSession = O.joinRoom(null, { resume: token, env: ghost.env, pool: ghost.pool });
  const ghostLog = watch(ghostSession);
  await world.clock.until(() => ghostLog.last && ghostLog.last.state === 'closed', 120000, 500);
  assert.equal(hostLog.last.peer.name, 'Test Newcomer', 'the replaced player cannot take the seat back');
  assert.equal(ghostLog.last.reason, 'full');
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); stranger.pool.stop(); ghost.pool.stop(); assert(guestSession);
});

test('a reloading host knocks and the seated guest shakes hands again', async () => {
  const world = relayWorld(online, { seed: 51 });
  const { hostSession, guestSession, guestLog, host, guest } = await hostAndJoin(world, { hostSeed: 14, guestSeed: 15 });
  const token = plain(hostSession.resumeToken());
  assert.equal(token.role, 'host');
  assert.equal(token.seat.name, 'Test Guest');
  host.pool.stop();
  await world.clock.advance(4000);
  const back = peer(world, 16);
  const resumed = O.hostRoom({ resume: token, env: back.env, pool: back.pool });
  const log = watch(resumed);
  await world.clock.until(() => log.last && log.last.state === 'open', 60000);
  assert(log.changes.includes('resumed'));
  assert(guestLog.changes.includes('rejoining'));
  resumed.send({ type: 'state', cycle: 2 });
  guestSession.send({ type: 'plan', cycle: 2 });
  await world.clock.until(() => guestLog.messages.length === 1 && log.messages.length === 1, 30000);
  // No listing was published again for a seated room.
  const browse = peer(world, 17);
  let list = null;
  const browsing = O.browseRooms(items => { list = plain(items); }, { env: browse.env, pool: browse.pool });
  await world.clock.advance(3000);
  assert.deepEqual(list, []);
  browsing.close();
  resumed.close(); await world.clock.advance(3000);
  back.pool.stop(); guest.pool.stop(); browse.pool.stop();
});

test('hostile join floods are rate-capped and refusals are rationed', async () => {
  const world = relayWorld(online, { seed: 61 });
  const { hostSession, hostLog, guestLog, host, guest } = await hostAndJoin(world, { hostSeed: 18, guestSeed: 19 });
  const hostKey = C.publicKey(hostSession.resumeToken().secret), guestKey = hostLog.last.peer.key, room = hostSession.room;
  const attacker = peer(world, 20, ['wss://one.test']);
  await world.clock.advance(500);
  const rng = seededRandom(9), subtle = require('node:crypto').webcrypto.subtle;
  // A correctly sealed join request, exactly as a real guest page would send it.
  async function join(secret, name) {
    const sender = C.publicKey(secret), head = new Uint8Array(22), iv = rng.bytes(12);
    head[0] = O.VERSION; head[1] = 1; head.set(iv, 10);
    const key = await C.aesKey(subtle, C.hkdf(C.sharedSecret(secret, hostKey), C.utf8(room), 'branchwars-online/1 handshake'));
    const body = C.utf8(JSON.stringify({ t: 'join', nonce: C.toHex(rng.bytes(8)), n: world.clock.now(), name, gz: 1, v: O.VERSION, room }));
    const aad = C.concat(C.utf8('branchwars-online/1|' + room + '|' + sender + '|' + hostKey + '|'), head.subarray(0, 10));
    const sealed = await C.aesEncrypt(subtle, key, iv, body, aad);
    return C.signEvent({ created_at: Math.floor(world.clock.now() / 1000), kind: O.ROOM_KIND, tags: [['p', hostKey]], content: C.toBase64(C.concat(head, sealed)) }, secret, new Uint8Array(32));
  }
  const strangers = [];
  for (let i = 0; i < 40; i++) {
    const secret = C.secretFromRandom(rng.bytes);
    strangers.push(C.publicKey(secret));
    attacker.pool.publish(await join(secret, '<script>alert(' + i + ')</script>'));
    // Garbage alongside the well-formed requests.
    attacker.pool.publish(C.signEvent({ created_at: Math.floor(world.clock.now() / 1000), kind: O.ROOM_KIND, tags: [['p', hostKey]], content: C.toBase64(rng.bytes(80)) }, secret, new Uint8Array(32)));
    await world.clock.advance(300);
  }
  await world.clock.advance(30000);
  const answers = world.net.relays.get('wss://two.test').accepted.filter(e => e.pubkey === hostKey && e.kind === O.ROOM_KIND && e.tags[0][1] !== guestKey);
  assert(answers.length >= 1, 'strangers are told the room is full');
  assert(answers.length <= O.limits.REFUSE_PER_MINUTE, 'but sparingly: ' + answers.length);
  assert(answers.every(e => strangers.includes(e.tags[0][1])));
  assert.equal(hostLog.last.state, 'open', 'the seated game is unaffected');
  assert.equal(hostLog.last.peer.name, 'Test Guest');
  hostSession.send({ type: 'after-flood' });
  await world.clock.until(() => guestLog.messages.some(m => m.type === 'after-flood'), 30000);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); guest.pool.stop(); attacker.pool.stop();
});

test('an idle game keeps a slow heartbeat and notices a vanished rival', async () => {
  const world = relayWorld(online, { seed: 71 });
  const { hostSession, guestSession, hostLog, guestLog, host, guest } = await hostAndJoin(world, { hostSeed: 22, guestSeed: 23 });
  await world.clock.advance(5000);
  const one = world.net.relays.get('wss://one.test');
  const before = one.accepted.filter(e => e.kind === O.ROOM_KIND).length;
  await world.clock.advance(5 * 60000);
  const idle = one.accepted.filter(e => e.kind === O.ROOM_KIND).length - before;
  const expected = 2 * 5 * 60000 / O.timing.KEEPALIVE_MS;
  assert(idle <= expected + 4, 'idle traffic ' + idle + ' events in five minutes on one relay');
  assert(idle >= 4, 'but some keepalive');
  assert.equal(hostLog.last.peerState, 'ok');
  assert.equal(guestLog.last.peerState, 'ok');
  // The guest vanishes.
  guest.pool.stop();
  await world.clock.advance(O.timing.QUIET_MS + 2 * O.timing.TICK_MS);
  assert.equal(hostLog.last.peerState, 'quiet');
  assert(hostLog.changes.includes('peer-quiet'));
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); assert(guestSession);
});

test('a computer with a wrong clock is told to check it', async () => {
  const world = relayWorld(online, { seed: 81 });
  const host = peer(world, 24);
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const env = world.env(25), skewed = { ...env, now: () => world.clock.now() + 3 * 3600 * 1000 };
  const pool = R.createPool({ urls: world.relays, env: skewed }).start();
  const session = O.joinRoom({ room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) }, { env: skewed, pool });
  const log = watch(session);
  await world.clock.until(() => log.last && log.last.state === 'closed', 120000, 500);
  assert.equal(log.last.reason, 'clock');
  assert.equal(log.last.clock, true);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); pool.stop();
});
