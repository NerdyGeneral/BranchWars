'use strict';
// Two-player online rooms over the in-memory relay network: join, full,
// rejoin after a reload on either side, explicit seat reopening, end-to-end
// encryption, and the reliable ordered channel under loss, duplication,
// reordering, corruption and relay outages, plus hostile join floods,
// keepalive politeness and clock-skew reporting.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash, webcrypto } = require('node:crypto');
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
// The join proof of work, found with Node's native hash (as an attacker would).
function mine(guest, host, room, bits = O.limits.JOIN_POW_BITS) {
  const prefix = Buffer.from(O.joinProofPrefix(guest, host, room)), buffer = Buffer.alloc(prefix.length + 8);
  prefix.copy(buffer);
  for (let i = 0; ; i++) {
    buffer.writeUInt32BE(i, prefix.length + 4);
    if (O.leadingZeroBits(createHash('sha256').update(buffer).digest()) >= bits) return new Uint8Array(buffer.subarray(prefix.length));
  }
}
// A join request sealed exactly as a guest page seals it. pow: true (mined),
// false (all zero) or a nonce; code: the room code for an unlisted room.
async function craftJoin({ secret, hostKey, room, clock, rng, name = 'Test Stranger', pow = true, code = '' }) {
  const sender = C.publicKey(secret), head = new Uint8Array(22), iv = rng.bytes(12);
  head[0] = O.VERSION; head[1] = 1; head.set(iv, 10);
  if (pow) head.set(pow === true ? mine(sender, hostKey, room) : pow, 2);
  const shared = C.sharedSecret(secret, hostKey);
  const ikm = code ? C.concat(shared, (await D.codeKeys(webcrypto.subtle, code)).auth) : shared;
  const key = await C.aesKey(webcrypto.subtle, C.hkdf(ikm, C.utf8(room), 'branchwars-online/1 handshake'));
  const body = C.utf8(JSON.stringify({ t: 'join', nonce: C.toHex(rng.bytes(8)), n: clock.now(), name, gz: 1, v: O.VERSION, room }));
  const aad = C.concat(C.utf8('branchwars-online/1|' + room + '|' + sender + '|' + hostKey + '|'), head.subarray(0, 10));
  const sealed = await C.aesEncrypt(webcrypto.subtle, key, iv, body, aad);
  return C.signEvent({ created_at: Math.floor(clock.now() / 1000), kind: O.ROOM_KIND, tags: [['p', hostKey]], content: C.toBase64(C.concat(head, sealed)) }, secret, new Uint8Array(32));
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
  assert.equal(O.relaySummary({ total: 5, connected: 0, unreachable: true }), 'Cannot reach any relay server. Check your internet connection; some office networks block this.');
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

test('an unlisted room\'s guest reloads and takes its seat back, with or without a goodbye', async () => {
  const world = relayWorld(online, { seed: 23 });
  const { hostSession, guestSession, hostLog, host, guest } = await hostAndJoin(world, { listed: false, hostSeed: 7, guestSeed: 8 });
  const token = plain(guestSession.resumeToken());
  assert.equal(token.listed, false);
  assert.equal(token.code, hostSession.code, 'the token keeps the code the handshake needs');
  // The page dies without a word.
  guest.pool.stop();
  await world.clock.advance(5000);
  const again = peer(world, 18);
  const resumed = O.joinRoom(null, { resume: token, env: again.env, pool: again.pool });
  const resumedLog = watch(resumed);
  await world.clock.until(() => resumedLog.last && ['open', 'closed'].includes(resumedLog.last.state), 60000);
  assert.equal(resumedLog.last.state, 'open', 'reason: ' + resumedLog.last.reason);
  assert.equal(resumedLog.last.listed, false);
  assert(hostLog.changes.includes('peer-rejoined'));
  resumed.send({ type: 'hello', n: 1 });
  await world.clock.until(() => hostLog.messages.some(m => m.type === 'hello'), 20000);
  // The page closes again, this time saying goodbye: the host hears at once,
  // and the reload still takes the seat back.
  const token2 = plain(resumed.resumeToken());
  await world.clock.advance(200);
  const frames = () => [...world.net.relays.values()].reduce((sum, relay) => sum + relay.frames.length, 0);
  const before = frames();
  assert.equal(resumed.goodbye(), true);
  assert(frames() > before, 'the goodbye leaves on the open sockets without waiting');
  assert.equal(resumed.goodbye(), false, 'only once');
  again.pool.stop();
  await world.clock.until(() => hostLog.last.state === 'away', 3000);
  assert.equal(hostLog.last.change, 'peer-away');
  assert.equal(hostLog.last.peerState, 'left');
  const third = peer(world, 19);
  const back = O.joinRoom(null, { resume: token2, env: third.env, pool: third.pool });
  const backLog = watch(back);
  await world.clock.until(() => backLog.last && backLog.last.state === 'open' && hostLog.last.state === 'open', 60000);
  hostSession.send({ type: 'welcome-back' });
  await world.clock.until(() => backLog.messages.some(m => m.type === 'welcome-back'), 20000);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); third.pool.stop();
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
  const rng = seededRandom(9);
  const strangers = [];
  for (let i = 0; i < 40; i++) {
    const secret = C.secretFromRandom(rng.bytes);
    strangers.push(C.publicKey(secret));
    // Eight carry the proof of work, so the host does read them; the rest are
    // dropped after a single hash, before any key agreement.
    attacker.pool.publish(await craftJoin({ secret, hostKey, room, clock: world.clock, rng, name: '<script>alert(' + i + ')</script>', pow: i % 5 === 0 }));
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

test('an unlisted room needs its code: a watcher who copies the host key and room cannot take the seat', async () => {
  const world = relayWorld(online, { seed: 91 });
  const host = peer(world, 30), bot = peer(world, 31), friend = peer(world, 32);
  const hostSession = O.hostRoom({ ...INFO, listed: false, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  // Anyone watching relays sees the sealed listing's author and room id.
  const sealed = world.net.relays.get('wss://one.test').store.find(e => e.kind === D.LISTING_KIND && e.content.startsWith(D.SEALED_PREFIX));
  const target = { host: sealed.pubkey, room: sealed.tags.find(t => t[0] === 'd')[1] };
  assert.throws(() => O.joinRoom({ ...target, listed: false }, { env: bot.env, pool: bot.pool }), /room code/, 'an unlisted target without its code is refused at once');
  const snipe = O.joinRoom(target, { name: 'Test Bot', env: bot.env, pool: bot.pool });
  const snipeLog = watch(snipe);
  await world.clock.until(() => snipeLog.last && snipeLog.last.state === 'closed', 120000, 500);
  assert.equal(snipeLog.last.reason, 'no-answer');
  assert.equal(hostLog.last.state, 'waiting', 'the seat is still free');
  assert.equal(hostLog.last.listing.status, 'open');
  // A hand-made join with a valid proof of work but no code is dropped too.
  const rng = seededRandom(3);
  bot.pool.publish(await craftJoin({ secret: C.secretFromRandom(rng.bytes), hostKey: target.host, room: target.room, clock: world.clock, rng }));
  await world.clock.advance(5000);
  assert.equal(hostLog.last.state, 'waiting');
  // The friend with the code gets in.
  const friendSession = O.joinRoom(D.formatRoomCode(hostSession.code), { name: 'Test Guest', env: friend.env, pool: friend.pool, rules: INFO.rules });
  const friendLog = watch(friendSession);
  await world.clock.until(() => friendLog.last && friendLog.last.state === 'open' && hostLog.last.state === 'open', 60000);
  assert.equal(hostLog.last.peer.name, 'Test Guest');
  friendSession.send({ type: 'hello' });
  await world.clock.until(() => hostLog.messages.length === 1, 20000);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); bot.pool.stop(); friend.pool.stop();
});

test('a copied code tag cannot redirect a code join, and stuffing the code topic only delays it', async () => {
  for (const listed of [true, false]) {
    const world = relayWorld(online, { seed: listed ? 92 : 93 });
    const host = peer(world, 33), attacker = peer(world, 34), guest = peer(world, 35);
    const hostSession = O.hostRoom({ ...INFO, listed, env: host.env, pool: host.pool });
    const hostLog = watch(hostSession);
    await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
    const victim = world.net.relays.get('wss://one.test').store.find(e => e.kind === D.LISTING_KIND && e.pubkey === C.publicKey(hostSession.resumeToken().secret));
    const rng = seededRandom(listed ? 4 : 5);
    // Lookalike listings carrying the victim's tags (code topic and its proof),
    // newer timestamps, the attacker's own key and an open status.
    const forge = (secret, offset) => {
      const room = C.toHex(rng.bytes(8)), copied = victim.tags.filter(t => t[0] === 't' || t[0] === 'c');
      const content = JSON.stringify({ v: 1, app: 'branchwars', room, ...INFO, bank: 'Test Bank A', status: 'open', created: Math.floor(world.clock.now() / 1000) });
      return C.signEvent({ created_at: Math.floor(world.clock.now() / 1000) + offset, kind: D.LISTING_KIND, tags: [['d', room], ['t', D.LOBBY_TOPIC], ...copied.filter(t => t[1] !== D.LOBBY_TOPIC), ['expiration', String(Math.floor(world.clock.now() / 1000) + 300)]], content }, secret, new Uint8Array(32));
    };
    const impostor = C.secretFromRandom(rng.bytes);
    attacker.pool.publish(forge(impostor, 60));
    for (let i = 0; i < D.limits.LOOKUP_LIMIT + 5; i++) attacker.pool.publish(forge(C.secretFromRandom(rng.bytes), 30 + i % 20));
    await world.clock.advance(20000);
    const joiner = O.joinRoom(hostSession.code, { name: 'Test Guest', env: guest.env, pool: guest.pool, rules: INFO.rules });
    const joinerLog = watch(joiner);
    await world.clock.until(() => joinerLog.last && ['open', 'closed'].includes(joinerLog.last.state), 180000, 500);
    assert.equal(joinerLog.last.state, 'open', (listed ? 'listed' : 'unlisted') + ' code join reaches the real host');
    assert.equal(joinerLog.last.peer.key, victim.pubkey);
    assert.equal(hostLog.last.peer.name, 'Test Guest');
    hostSession.close(); await world.clock.advance(3000);
    host.pool.stop(); attacker.pool.stop(); guest.pool.stop();
  }
});

test('junk join floods without the proof of work cannot keep a listed room from being joined', async () => {
  const world = relayWorld(online, { seed: 94 });
  const host = peer(world, 36), attacker = peer(world, 37), guest = peer(world, 38);
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const hostKey = C.publicKey(hostSession.resumeToken().secret), room = hostSession.room, rng = seededRandom(6);
  // 30 fresh keys a second, each with a well-sealed request but no proof of work.
  const junk = [];
  for (let i = 0; i < 60; i++) junk.push(await craftJoin({ secret: C.secretFromRandom(rng.bytes), hostKey, room, clock: world.clock, rng, pow: false }));
  // Raw sockets, so no client-side pacing slows the attacker down: 30 a second on every relay.
  const sockets = world.relays.map(url => new world.net.WebSocket(url));
  await world.clock.advance(200);
  let flooding = true, sent = 0;
  const burst = () => {
    if (!flooding) return;
    for (let k = 0; k < 3; k++) { const event = junk[sent++ % junk.length]; for (const socket of sockets) socket.send(JSON.stringify(['EVENT', event])); }
    world.clock.setTimeout(burst, 100);
  };
  burst();
  await world.clock.advance(3000);
  // A few strangers who do pay the proof of work stay within the budget.
  for (let i = 0; i < 3; i++) attacker.pool.publish(await craftJoin({ secret: C.secretFromRandom(rng.bytes), hostKey, room, clock: world.clock, rng }));
  const joiner = O.joinRoom({ host: hostKey, room }, { name: 'Test Guest', env: guest.env, pool: guest.pool, rules: INFO.rules });
  const joinerLog = watch(joiner);
  const started = world.clock.now();
  await world.clock.until(() => joinerLog.last && ['open', 'closed'].includes(joinerLog.last.state), 120000, 100);
  flooding = false;
  assert.equal(joinerLog.last.state, 'open');
  assert(world.clock.now() - started < 15000, 'joined in ' + (world.clock.now() - started) + ' ms during the flood');
  assert(sent > 80, 'the flood ran: ' + sent);
  await world.clock.advance(1000);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); attacker.pool.stop(); guest.pool.stop();
});

test('a seat is only taken once the joiner confirms: lost answers and cancelled joins leave the room open', async () => {
  const world = relayWorld(online, { seed: 95 });
  const host = peer(world, 39), first = peer(world, 40), second = peer(world, 41), third = peer(world, 42);
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const hostKey = C.publicKey(hostSession.resumeToken().secret), target = { host: hostKey, room: hostSession.room };
  const isAccept = event => event.kind === O.ROOM_KIND && event.pubkey === hostKey && C.fromBase64(event.content)[1] === 2;
  // Every answer from the host is lost.
  for (const relay of world.net.relays.values()) relay.refuse = event => (isAccept(event) ? 'error: lost in transit' : null);
  const lost = O.joinRoom(target, { name: 'Test Lost', env: first.env, pool: first.pool });
  const lostLog = watch(lost);
  await world.clock.until(() => lostLog.last && lostLog.last.state === 'closed', 120000, 500);
  assert.equal(lostLog.last.reason, 'no-answer');
  assert(lostLog.changes.includes('join-retry'), 'the joiner sees its attempts');
  await world.clock.advance(O.timing.OFFER_MS);
  assert.equal(hostLog.last.state, 'waiting', 'no ghost seat');
  assert(!hostLog.changes.includes('peer-joined'));
  assert.equal(hostLog.last.listing.status, 'open', 'still listed');
  // A joiner who cancels while waiting frees the offered seat at once.
  const cancel = O.joinRoom(target, { name: 'Test Cancel', env: second.env, pool: second.pool });
  watch(cancel);
  await world.clock.advance(5000);
  const before = hostLog.changes.length;
  cancel.close();
  await world.clock.advance(1500);
  assert(hostLog.changes.slice(before).includes('offer-dropped'), 'the host heard the cancelled join');
  // One lost answer is recovered by the joiner's retry.
  let dropped = 0;
  for (const relay of world.net.relays.values()) relay.refuse = event => (isAccept(event) && dropped++ < 3 ? 'error: lost in transit' : null);
  const late = O.joinRoom(target, { name: 'Test Guest', env: third.env, pool: third.pool });
  const lateLog = watch(late);
  await world.clock.until(() => lateLog.last && lateLog.last.state === 'open' && hostLog.last.state === 'open', 60000);
  assert.equal(hostLog.last.peer.name, 'Test Guest');
  assert(dropped >= 3);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); first.pool.stop(); second.pool.stop(); third.pool.stop();
});

test('a reloaded host reaches a rival who was offline while it knocked', async () => {
  const world = relayWorld(online, { seed: 96 });
  const host = peer(world, 43);
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  let outage = false;
  const Base = world.net.WebSocket;
  class GuestSocket extends Base { constructor(url) { super(url); if (outage) { this.readyState = 3; world.clock.setTimeout(() => { if (this.onerror) this.onerror({}); if (this.onclose) this.onclose({}); }, 5); } } }
  const guestEnv = { ...world.env(44), WebSocket: GuestSocket }, guestPool = R.createPool({ urls: world.relays, env: guestEnv }).start();
  const guestSession = O.joinRoom({ room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) }, { name: 'Test Guest', env: guestEnv, pool: guestPool });
  const guestLog = watch(guestSession);
  await world.clock.until(() => hostLog.last.state === 'open' && guestLog.last && guestLog.last.state === 'open', 60000);
  const token = plain(hostSession.resumeToken());
  hostSession.onStatus = null; host.pool.stop();
  outage = true;
  for (const socket of world.net.sockets) if (socket instanceof GuestSocket && socket.readyState === 1) for (const relay of world.net.relays.values()) if (relay.sockets.has(socket)) relay.disconnect(socket);
  await world.clock.advance(3000);
  const back = peer(world, 45);
  const resumed = O.hostRoom({ resume: token, env: back.env, pool: back.pool });
  const resumedLog = watch(resumed);
  await world.clock.advance(60000);
  assert.equal(resumedLog.last.state, 'away', 'every quick knock went unheard');
  outage = false;
  await world.clock.until(() => resumedLog.last.state === 'open' && guestLog.last.state === 'open' && guestLog.changes.includes('rejoining'), 120000, 500);
  resumed.send({ type: 'state', cycle: 3 });
  await world.clock.until(() => guestLog.messages.some(m => m.cycle === 3), 30000);
  resumed.close(); await world.clock.advance(3000);
  back.pool.stop(); guestPool.stop();
});

test('a host clock 90 s slow still plays: room traffic is stamped ahead and corrected', async () => {
  const world = relayWorld(online, { seed: 97 });
  for (const relay of world.net.relays.values()) relay.ephemeralMaxAgeS = 60;
  const hostEnv = { ...world.env(46), now: () => world.clock.now() - 90 * 1000 };
  const hostPool = R.createPool({ urls: world.relays, env: hostEnv }).start();
  const guest = peer(world, 47);
  const hostSession = O.hostRoom({ ...INFO, env: hostEnv, pool: hostPool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const guestSession = O.joinRoom({ room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) }, { name: 'Test Guest', env: guest.env, pool: guest.pool });
  const guestLog = watch(guestSession);
  await world.clock.until(() => hostLog.last.state === 'open' && guestLog.last && guestLog.last.state === 'open', 30000);
  hostSession.send({ type: 'state' });
  await world.clock.until(() => guestLog.messages.length === 1, 20000);
  assert.equal(hostLog.last.clock, false, 'no clock warning was needed');
  // Five minutes slow: the correction catches up as well.
  const slower = relayWorld(online, { seed: 98 });
  for (const relay of slower.net.relays.values()) relay.ephemeralMaxAgeS = 60;
  const env2 = { ...slower.env(48), now: () => slower.clock.now() - 300 * 1000 }, pool2 = R.createPool({ urls: slower.relays, env: env2 }).start();
  const guest2 = { env: slower.env(49) }; guest2.pool = R.createPool({ urls: slower.relays, env: guest2.env }).start();
  const host2 = O.hostRoom({ ...INFO, env: env2, pool: pool2 }), host2Log = watch(host2);
  await slower.clock.until(() => host2Log.last && host2Log.last.state === 'waiting', 30000);
  const join2 = O.joinRoom({ room: host2.room, host: C.publicKey(host2.resumeToken().secret) }, { name: 'Test Guest', env: guest2.env, pool: guest2.pool });
  const join2Log = watch(join2);
  await slower.clock.until(() => join2Log.last && ['open', 'closed'].includes(join2Log.last.state) && host2Log.last.state === 'open', 120000, 250);
  assert.equal(join2Log.last.state, 'open');
  hostSession.close(); host2.close(); await world.clock.advance(3000); await slower.clock.advance(3000);
  hostPool.stop(); guest.pool.stop(); pool2.stop(); guest2.pool.stop();
});

test('a host clock two minutes slow shows no clock warning while relays accept the game', async () => {
  const world = relayWorld(online, { seed: 99 });
  for (const relay of world.net.relays.values()) {
    relay.ephemeralMaxAgeS = 60;
    // Like real relays: an event whose expiration has already passed is refused.
    relay.refuse = event => { const tag = event.tags.find(t => t[0] === 'expiration'); return tag && Number(tag[1]) <= Math.floor(world.clock.now() / 1000) ? 'invalid: event expired' : null; };
  }
  const hostEnv = { ...world.env(50), now: () => world.clock.now() - 120 * 1000 };
  const hostPool = R.createPool({ urls: world.relays, env: hostEnv }).start();
  const guest = peer(world, 51);
  const hostSession = O.hostRoom({ ...INFO, listed: false, env: hostEnv, pool: hostPool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const guestSession = O.joinRoom(D.formatRoomCode(hostSession.code), { name: 'Test Guest', env: guest.env, pool: guest.pool, rules: INFO.rules });
  const guestLog = watch(guestSession);
  await world.clock.until(() => hostLog.last.state === 'open' && guestLog.last && guestLog.last.state === 'open', 60000);
  // The game runs for a while: the room's listing is replaced by a full marker
  // (kept fresh for some minutes) and room traffic flows both ways.
  for (let minute = 0; minute < 6; minute++) {
    hostSession.send({ type: 'state', minute });
    guestSession.send({ type: 'plan', minute });
    await world.clock.advance(60000);
    assert.equal(hostLog.last.clock, false, 'no clock warning in minute ' + minute);
    assert.equal(hostLog.last.listing.error, '', 'and no listing error');
  }
  assert.equal(guestLog.messages.length, 6);
  assert.equal(hostLog.messages.length, 6);
  const markers = world.net.relays.get('wss://one.test').accepted.filter(e => e.kind === D.LISTING_KIND && e.pubkey === C.publicKey(hostSession.resumeToken().secret));
  assert(markers.length >= 2, 'the full marker is accepted from the slow computer');
  // A refusal for clock reasons does warn, and the warning clears once events are accepted again.
  for (const relay of world.net.relays.values()) relay.ephemeralMaxAgeS = -3600;
  hostSession.send({ type: 'state', minute: 7 });
  await world.clock.until(() => hostLog.last.clock === true, 120000, 500);
  for (const relay of world.net.relays.values()) relay.ephemeralMaxAgeS = 60;
  await world.clock.until(() => hostLog.last.clock === false && guestLog.messages.length === 7, 120000, 500);
  hostSession.close(); guestSession.close(); await world.clock.advance(3000);
  hostPool.stop(); guest.pool.stop();
});

test('without compression a message up to the size limit still arrives', async () => {
  const world = relayWorld(online, { seed: 99 });
  const host = peer(world, 50), env = { ...world.env(51), gzip: null, gunzip: null };
  const guestPool = R.createPool({ urls: world.relays, env }).start();
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const guestSession = O.joinRoom({ room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) }, { name: 'Test Guest', env, pool: guestPool });
  const guestLog = watch(guestSession);
  await world.clock.until(() => hostLog.last.state === 'open' && guestLog.last && guestLog.last.state === 'open', 30000);
  const big = { type: 'state', blob: 'x'.repeat(2.5 * 1024 * 1024) };
  hostSession.send(big);
  hostSession.send({ type: 'after' });
  await world.clock.until(() => guestLog.messages.length === 2, 600000, 1000);
  assert.equal(guestLog.messages[0].blob.length, big.blob.length);
  assert.equal(guestLog.messages[1].type, 'after');
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); guestPool.stop();
});

test('two players joining at the same moment: one takes the seat, the other is told it is full', async () => {
  const world = relayWorld(online, { seed: 100 });
  const host = peer(world, 52), a = peer(world, 53), b = peer(world, 54);
  const hostSession = O.hostRoom({ ...INFO, env: host.env, pool: host.pool });
  const hostLog = watch(hostSession);
  await world.clock.until(() => hostLog.last && hostLog.last.state === 'waiting', 20000);
  const target = { room: hostSession.room, host: C.publicKey(hostSession.resumeToken().secret) };
  const first = O.joinRoom(target, { name: 'Test A', env: a.env, pool: a.pool }), second = O.joinRoom(target, { name: 'Test B', env: b.env, pool: b.pool });
  const firstLog = watch(first), secondLog = watch(second);
  await world.clock.until(() => hostLog.last.state === 'open' && [firstLog, secondLog].every(log => log.last && (log.last.state === 'closed' || log.last.state === 'open' && log.last.peerState === 'ok')) && [firstLog, secondLog].some(log => log.last.state === 'closed'), 120000, 250);
  const [winner, loser] = firstLog.last.state === 'open' ? [firstLog, secondLog] : [secondLog, firstLog];
  assert.equal(winner.last.state, 'open');
  assert.equal(loser.last.reason, 'full');
  assert.equal(hostLog.last.peer.name, winner === firstLog ? 'Test A' : 'Test B');
  assert.equal(hostLog.changes.filter(c => c === 'peer-joined').length, 1);
  hostSession.close(); await world.clock.advance(3000);
  host.pool.stop(); a.pool.stop(); b.pool.stop();
});
