'use strict';
// The relay pool behind online play: address validation and persistence,
// connection status, reconnection backoff, resubscription, de-duplication,
// hostile frames, paced publishing, rate-limit and clock-skew handling and
// idle keepalive, all against an in-memory relay network on virtual time.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadOnline, relayWorld } = require('./online_harness.js');

const online = loadOnline();
const { OnlineCrypto: C, OnlineRelay: R } = online;
const SECRET = '11'.repeat(32);
// Values from the module's own realm compared structurally.
const plain = value => JSON.parse(JSON.stringify(value));
let counter = 0;
const signed = (clock, extra = {}) => C.signEvent({ created_at: Math.floor(clock.now() / 1000), kind: 21420, tags: [['p', C.publicKey('22'.repeat(32))]], content: 'n' + (++counter), ...extra }, SECRET, new Uint8Array(32));

test('relay addresses are validated, de-duplicated, capped and persisted', () => {
  assert.equal(R.normalizeRelayUrl(' WSS://Relay.Example.org/ '), 'wss://relay.example.org');
  assert.equal(R.normalizeRelayUrl('wss://relay.example.org:7447/sub/path'), 'wss://relay.example.org:7447/sub/path');
  assert.equal(R.normalizeRelayUrl('ws://localhost:7777'), 'ws://localhost:7777');
  for (const bad of ['http://relay.example.org', 'ws://relay.example.org', 'wss://relay', 'wss://exa mple.org', 'javascript:alert(1)', 'wss://relay.example.org/<x>', 'wss://relay.example.org:99999', 'wss://user@relay.example.org', null, 42])
    assert.equal(R.normalizeRelayUrl(bad), null, String(bad));
  const parsed = R.parseRelayList('wss://a.example.org\nwss://A.example.org/, wss://b.example.org bogus');
  assert.deepEqual(plain(parsed.urls), ['wss://a.example.org', 'wss://b.example.org']);
  assert.deepEqual(plain(parsed.invalid), ['bogus']);
  assert.equal(R.parseRelayList(Array.from({ length: 20 }, (_, i) => 'wss://r' + i + '.example.org')).urls.length, R.MAX_RELAYS);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  assert.deepEqual(plain(R.loadRelays(storage)), { urls: [...R.DEFAULT_RELAYS], custom: false });
  assert.throws(() => R.saveRelays(storage, 'wss://ok.example.org http://bad.example.org'), /Not a valid relay address: http:\/\/bad\.example\.org/);
  assert.deepEqual(plain(R.saveRelays(storage, 'wss://mine.example.org')), { urls: ['wss://mine.example.org'], custom: true });
  assert.deepEqual(plain(R.loadRelays(storage)), { urls: ['wss://mine.example.org'], custom: true });
  store.set(R.RELAY_STORAGE_KEY, '{not json');
  assert.equal(R.loadRelays(storage).custom, false, 'a damaged setting falls back to the defaults');
  R.saveRelays(storage, 'wss://mine.example.org');
  assert.deepEqual(plain(R.saveRelays(storage, '  ')), { urls: [...R.DEFAULT_RELAYS], custom: false }, 'an empty list restores the defaults');
  assert.equal(store.has(R.RELAY_STORAGE_KEY), false);
  assert(R.DEFAULT_RELAYS.length >= 4 && R.DEFAULT_RELAYS.every(url => url.startsWith('wss://')));
  assert.equal(R.RELAY_PROFILES['wss://relay.damus.io'].priority < 0, true, 'the rate-limiting relay is a paced fallback');
});

test('refusal messages are classified for the player', () => {
  assert.equal(R.refusalKind('invalid: created_at too late'), 'clock');
  assert.equal(R.refusalKind('invalid: ephemeral event expired'), 'clock');
  assert.equal(R.refusalKind('rate-limited: you are noting too much'), 'rate');
  assert.equal(R.refusalKind('banned: too many rate-limit violations, try again later'), 'rate');
  assert.equal(R.refusalKind('Policy violated and pubkey is not in our web of trust.'), 'restricted');
  assert.equal(R.refusalKind('auth-required: please authenticate'), 'restricted');
  assert.equal(R.refusalKind('duplicate: already have this event'), 'duplicate');
  assert.equal(R.refusalKind('error: something else'), 'other');
});

test('status counts live relays truthfully and reconnects with exponential backoff', async () => {
  const world = relayWorld(online);
  world.net.relays.get('wss://three.test').down();
  const statuses = [];
  const pool = R.createPool({ urls: world.relays, env: world.env(1), onStatus: s => statuses.push(s) }).start();
  await world.clock.advance(500);
  assert.equal(pool.status().connected, 2);
  assert.equal(pool.status().total, 3);
  assert.deepEqual(plain(pool.connected()), ['wss://one.test', 'wss://two.test']);
  assert(statuses.some(s => s.connected === 2));
  const attempts = () => world.net.sockets.filter(s => s.url === 'wss://three.test').length;
  const times = [];
  for (let i = 0; i < 70; i++) { const before = attempts(); await world.clock.advance(1000); if (attempts() > before) times.push(world.clock.now()); }
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  assert(gaps.length >= 4, 'keeps retrying');
  for (let i = 1; i < Math.min(gaps.length, 5); i++) assert(gaps[i] >= gaps[i - 1] * 1.2, 'backoff grows: ' + gaps.join(','));
  assert(gaps.every(gap => gap <= R.timing.BACKOFF_MAX_MS * 1.3), 'backoff is capped');
  world.net.relays.get('wss://three.test').up = true;
  await world.clock.advance(70000);
  assert.equal(pool.status().connected, 3, 'a returning relay is picked up again');
  pool.stop();
  const sockets = world.net.sockets.length;
  await world.clock.advance(120000);
  assert.equal(world.net.sockets.length, sockets, 'a stopped pool never reconnects');
  assert.equal(pool.status().connected, 0);
});

test('subscriptions de-duplicate across relays and ignore forged, unrequested and malformed frames', async () => {
  const world = relayWorld(online);
  const pool = R.createPool({ urls: world.relays, env: world.env(2) }).start();
  await world.clock.advance(200);
  const got = [];
  const sub = pool.subscribe({ kinds: [21420], '#p': [C.publicKey('22'.repeat(32))] }, { verify: true, onEvent: (event, meta) => got.push([event.id, meta.url]) });
  const sender = R.createPool({ urls: world.relays, env: world.env(3) }).start();
  await world.clock.advance(200);
  const event = signed(world.clock);
  const result = await (async () => { const p = sender.publish(event); await world.clock.advance(300); return p; })();
  assert.equal(result.ok, true);
  assert.equal(result.sent, 3);
  await world.clock.advance(500);
  assert.equal(got.length, 1, 'one delivery for three relays');
  // Hostile frames straight from a relay.
  const relay = world.net.relays.get('wss://one.test'), socket = [...relay.sockets].find(s => s.subs.has(sub.id));
  const forged = { ...signed(world.clock), content: 'changed' };
  const badSig = signed(world.clock); badSig.sig = '00'.repeat(64);
  const otherKind = signed(world.clock, { kind: 1 });
  for (const frame of ['not json', '{}', '[]', '["EVENT"]', JSON.stringify(['EVENT', sub.id, forged]), JSON.stringify(['EVENT', sub.id, badSig]), JSON.stringify(['EVENT', 'unknown', signed(world.clock)]),
    JSON.stringify(['EVENT', sub.id, otherKind]), JSON.stringify(['EVENT', sub.id, { ...signed(world.clock), tags: 'x' }]), 'x'.repeat(250000), JSON.stringify(['OK', 7]), JSON.stringify(['EOSE', 9]), JSON.stringify(['CLOSED', sub.id, 'restricted: no']), JSON.stringify(['NOTICE', { a: 1 }])])
    relay.push(socket, frame);
  await world.clock.advance(500);
  assert.equal(got.length, 1, 'nothing hostile is delivered');
  assert.equal(pool.status().relays[0].restricted, true, 'a relay that refuses the subscription is noted');
  // An unverified subscription still checks the id.
  const loose = [];
  pool.subscribe({ kinds: [21420] }, { verify: false, onEvent: e => loose.push(e.id) });
  await world.clock.advance(200);
  const sock2 = [...relay.sockets].find(s => s.subs.size === 2), subId = [...sock2.subs.keys()][1];
  relay.push(sock2, JSON.stringify(['EVENT', subId, badSig]));
  relay.push(sock2, JSON.stringify(['EVENT', subId, forged]));
  await world.clock.advance(200);
  assert.deepEqual(loose, [badSig.id], 'signature skipped on request, id still enforced');
  sub.close();
  assert(relay.frames.some(f => f === JSON.stringify(['CLOSE', sub.id])));
  pool.stop(); sender.stop();
});

test('a reconnecting relay gets every subscription again and reports onRelay', async () => {
  const world = relayWorld(online);
  const pool = R.createPool({ urls: world.relays, env: world.env(4) }).start();
  await world.clock.advance(200);
  const relays = [], got = [];
  pool.subscribe({ kinds: [21420] }, { verify: false, onEvent: e => got.push(e.content), onRelay: url => relays.push(url) });
  const two = world.net.relays.get('wss://two.test');
  two.down();
  await world.clock.advance(100);
  assert.equal(pool.status().connected, 2);
  two.up = true;
  await world.clock.advance(5000);
  assert.equal(pool.status().connected, 3);
  assert.deepEqual(relays, ['wss://two.test']);
  const sender = R.createPool({ urls: ['wss://two.test'], env: world.env(5) }).start();
  await world.clock.advance(200);
  sender.publish(signed(world.clock, { content: 'after' }));
  await world.clock.advance(300);
  assert.deepEqual(got, ['after']);
  pool.stop(); sender.stop();
});

test('publishing is paced per relay and a rate-limited relay is rested', async () => {
  const world = relayWorld(online);
  const pool = R.createPool({ urls: ['wss://one.test'], env: world.env(6) }).start();
  await world.clock.advance(200);
  const one = world.net.relays.get('wss://one.test'), events = () => one.frames.filter(f => f.startsWith('["EVENT"')).length;
  const results = [];
  for (let i = 0; i < 24; i++) pool.publish(signed(world.clock)).then(r => results.push(r));
  assert.equal(R.NORMAL_PROFILE.rate, 4);
  await world.clock.advance(10);
  assert.equal(events(), R.NORMAL_PROFILE.burst, 'a burst goes out at once');
  await world.clock.advance(1000);
  assert(events() >= R.NORMAL_PROFILE.burst + 3 && events() <= R.NORMAL_PROFILE.burst + 5, 'then about four per second: ' + events());
  await world.clock.advance(5000);
  assert.equal(events(), 24);
  await world.clock.advance(500);
  assert.equal(results.length, 24);
  assert(results.every(r => r.ok));
  // Queue cap: far more than the queue holds is refused at once, not buffered forever.
  const flood = [];
  for (let i = 0; i < 80; i++) pool.publish(signed(world.clock)).then(r => flood.push(r));
  await world.clock.advance(1);
  assert(flood.filter(r => r.sent === 0).length >= 80 - R.NORMAL_PROFILE.queue - R.NORMAL_PROFILE.burst, 'overflow is refused');
  pool.stop();

  const limited = relayWorld(online);
  limited.net.relays.get('wss://one.test').rateLimit = { max: 3, windowMs: 60000 };
  const pool2 = R.createPool({ urls: limited.relays, env: limited.env(7) }).start();
  await limited.clock.advance(200);
  const outcomes = [];
  for (let i = 0; i < 6; i++) pool2.publish(signed(limited.clock)).then(r => outcomes.push(r));
  await limited.clock.advance(2000);
  assert.equal(outcomes.length, 6);
  assert(outcomes.every(r => r.ok), 'the other relays still accept');
  const one2 = limited.net.relays.get('wss://one.test');
  const status = pool2.status().relays.find(r => r.url === 'wss://one.test');
  assert.equal(status.limited, true);
  const before = one2.frames.filter(f => f.startsWith('["EVENT"')).length;
  for (let i = 0; i < 4; i++) pool2.publish(signed(limited.clock));
  await limited.clock.advance(2000);
  assert.equal(one2.frames.filter(f => f.startsWith('["EVENT"')).length, before, 'nothing new goes to a relay that asked us to slow down');
  await limited.clock.advance(R.timing.RATE_LIMIT_PAUSE_MS + 1000);
  assert.equal(pool2.status().relays.find(r => r.url === 'wss://one.test').limited, false, 'the pause ends');
  pool2.stop();
});

test('the paced fallback relay only gets listings, slowly, and never room traffic', async () => {
  const world = relayWorld(online, { relays: ['wss://one.test', 'wss://relay.damus.io'] });
  const pool = R.createPool({ urls: world.relays, env: world.env(8) }).start();
  await world.clock.advance(200);
  const damus = world.net.relays.get('wss://relay.damus.io'), events = () => damus.frames.filter(f => f.startsWith('["EVENT"'));
  const room = [];
  for (let i = 0; i < 12; i++) room.push(pool.publish(signed(world.clock)));
  await world.clock.advance(4000);
  assert.equal(events().length, 0, 'room events never reach the fallback relay');
  for (const result of await Promise.all(room)) assert.deepEqual(plain(result.accepted), ['wss://one.test']);
  for (let i = 0; i < 12; i++) pool.publish(signed(world.clock, { kind: 30078, tags: [['d', 'room' + i]] }));
  await world.clock.advance(4000);
  const sent = events().length;
  assert(sent >= 1 && sent <= R.RELAY_PROFILES['wss://relay.damus.io'].burst + 1, 'listings reach it at a trickle: ' + sent);
  // With a fan-out of one, the normal relay is preferred even for listings.
  await world.clock.advance(30000);
  const before = events().length, choice = [];
  for (let i = 0; i < 3; i++) choice.push(pool.publish(signed(world.clock, { kind: 30078, tags: [['d', 'x' + i]] }), { max: 1 }));
  await world.clock.advance(1000);
  for (const result of await Promise.all(choice)) assert.deepEqual(plain(result.accepted), ['wss://one.test']);
  assert.equal(events().length, before);
  pool.stop();
});

test('a clock a little off is corrected from relay refusals; only a hopeless one is reported', async () => {
  // Real relays drop short-lived events about a minute old: a computer two minutes slow.
  const world = relayWorld(online);
  for (const relay of world.net.relays.values()) relay.ephemeralMaxAgeS = 60;
  const env = world.env(9), slow = { ...env, now: () => world.clock.now() - 120 * 1000 };
  const pool = R.createPool({ urls: world.relays, env: slow }).start();
  await world.clock.advance(200);
  assert.equal(pool.stamp(21420), Math.floor(slow.now() / 1000) + R.timing.EPHEMERAL_LEAD_S, 'short-lived events are stamped a little ahead');
  const first = pool.publish(C.signEvent({ created_at: pool.stamp(21420), kind: 21420, tags: [], content: 'early' }, SECRET, new Uint8Array(32)));
  await world.clock.advance(500);
  const refused = await first;
  assert.equal(refused.ok, false);
  assert(refused.refused.every(r => r.kind === 'clock'));
  assert.equal(pool.status().clock, false, 'one correction step is tried before the player is told');
  assert.equal(pool.status().clockOffset, R.timing.CLOCK_STEP_S, 'moved once although three relays refused the same event');
  const second = pool.publish(C.signEvent({ created_at: pool.stamp(21420), kind: 21420, tags: [], content: 'again' }, SECRET, new Uint8Array(32)));
  await world.clock.advance(500);
  assert.equal((await second).ok, true, 'the corrected stamp is accepted');
  assert.equal(pool.status().clock, false);
  pool.stop();

  // Hours off: the correction runs out and the clock problem is reported.
  const far = relayWorld(online);
  const fast = { ...far.env(10), now: () => far.clock.now() + 2 * 3600 * 1000 };
  const pool2 = R.createPool({ urls: far.relays, env: fast }).start();
  await far.clock.advance(200);
  let result = null, rounds = 0;
  while (!pool2.status().clock && rounds < 20) {
    rounds++;
    const pending = pool2.publish(C.signEvent({ created_at: pool2.stamp(21420), kind: 21420, tags: [], content: 'late' + rounds }, SECRET, new Uint8Array(32)));
    await far.clock.advance(500);
    result = await pending;
    assert.equal(result.ok, false);
    assert(result.refused.every(r => r.kind === 'clock'));
  }
  assert.equal(pool2.status().clock, true, 'reported after ' + rounds + ' rounds');
  assert(rounds <= 7, 'the correction gives up within a few rounds: ' + rounds);
  assert.equal(pool2.status().clockOffset, -R.timing.CLOCK_MAX_S);
  assert.equal(R.clockDirection('invalid: created_at too late', 30078), 'ahead');
  assert.equal(R.clockDirection('invalid: ephemeral event expired', 21420), 'behind');
  assert.equal(R.clockDirection('invalid: created_at is too far off', 21420), 'behind');
  assert.equal(R.clockDirection('invalid: created_at is too far off', 30078), '');
  pool2.stop();
});

test('the clock warning lasts only while relays keep refusing what matters', async () => {
  const world = relayWorld(online);
  for (const relay of world.net.relays.values()) relay.refuse = event => event.kind === 30078 ? 'invalid: created_at too early' : null;
  const pool = R.createPool({ urls: world.relays, env: world.env(13) }).start();
  await world.clock.advance(200);
  const listing = tag => signed(world.clock, { kind: 30078, tags: [['d', tag]] });
  // A refused housekeeping event (a closed listing's marker) never warns.
  const quiet = pool.publish(listing('quiet'), { background: true });
  await world.clock.advance(500);
  assert.equal((await quiet).ok, false);
  assert.equal(pool.status().clock, false, 'background refusals do not raise the warning');
  // A refused listing does.
  pool.publish(listing('open'));
  await world.clock.advance(500);
  assert.equal(pool.status().clock, true);
  // Nothing of that kind is refused any more: the warning lapses by itself, and says so.
  const seen = [];
  pool.watch(s => seen.push(s.clock));
  await world.clock.advance(R.timing.CLOCK_FORGET_MS + R.timing.PING_CHECK_MS);
  assert.equal(pool.status().clock, false);
  assert.equal(seen[seen.length - 1], false, 'listeners hear that it cleared');
  // Refused again, then accepted: cleared at once.
  pool.publish(listing('again'));
  await world.clock.advance(500);
  assert.equal(pool.status().clock, true);
  for (const relay of world.net.relays.values()) relay.refuse = null;
  pool.publish(listing('accepted'));
  await world.clock.advance(500);
  assert.equal(pool.status().clock, false);
  pool.stop();
});

test('a socket that stays open but stops answering is closed and reconnected', async () => {
  const world = relayWorld(online, { relays: ['wss://one.test', 'wss://two.test'] });
  const pool = R.createPool({ urls: world.relays, env: world.env(12) }).start();
  await world.clock.advance(500);
  assert.equal(pool.status().connected, 2);
  const one = world.net.relays.get('wss://one.test');
  const zombie = [...one.sockets][0];
  // Frames still go out, but nothing comes back, and no close ever arrives.
  one.sockets.delete(zombie);
  zombie.send = () => {};
  assert.equal(zombie.readyState, 1);
  const opened = () => world.net.sockets.filter(s => s.url === 'wss://one.test').length;
  await world.clock.advance(R.timing.IDLE_PING_MS + R.timing.PING_CHECK_MS + R.timing.PING_ANSWER_MS + 5000);
  assert.equal(opened(), 2, 'a new socket was opened');
  assert.equal(pool.status().connected, 2);
  // Busy sockets are caught by unanswered publishes even sooner.
  const two = world.net.relays.get('wss://two.test');
  const quiet = [...two.sockets][0];
  two.sockets.delete(quiet); quiet.send = () => {};
  for (let i = 0; i < R.timing.MAX_SILENT_TIMEOUTS; i++) pool.publish(signed(world.clock), { urls: ['wss://two.test'] });
  await world.clock.advance(R.timing.PUBLISH_TIMEOUT_MS + 3000);
  assert.equal(world.net.sockets.filter(s => s.url === 'wss://two.test').length, 2);
  await world.clock.advance(3000);
  assert.equal(pool.status().connected, 2);
  pool.stop();
});

test('with every relay unreachable the status says so', async () => {
  const world = relayWorld(online, { relays: ['wss://gone.test', 'wss://away.test'] });
  for (const relay of world.net.relays.values()) relay.up = false;
  const pool = R.createPool({ urls: world.relays, env: world.env(13) }).start();
  assert.equal(pool.status().unreachable, false, 'not before every relay was tried');
  await world.clock.advance(2000);
  assert.equal(pool.status().unreachable, true);
  assert.match(online.OnlineRoom.relaySummary(pool.status()), /Cannot reach any relay server/);
  for (const relay of world.net.relays.values()) relay.up = true;
  await world.clock.advance(R.timing.BACKOFF_MAX_MS);
  assert.equal(pool.status().unreachable, false);
  pool.stop();
});

test('idle sockets get a rare, tiny keepalive and inbound floods are capped', async () => {
  const world = relayWorld(online, { relays: ['wss://one.test'] });
  const pool = R.createPool({ urls: world.relays, env: world.env(10) }).start();
  await world.clock.advance(200);
  const one = world.net.relays.get('wss://one.test');
  const pings = () => one.frames.filter(f => f.includes('"bwping"') && f.startsWith('["REQ"')).length;
  await world.clock.advance(R.timing.IDLE_PING_MS - 1000);
  assert.equal(pings(), 0);
  await world.clock.advance(5 * 60000);
  const count = pings();
  assert(count >= 5 && count <= 8, 'about one keepalive per ' + R.timing.IDLE_PING_MS + ' ms idle: ' + count);
  assert(one.frames.includes('["CLOSE","bwping"]'), 'the keepalive lookup is closed again');
  // Flood: more events than the inbound budget allows within the window.
  const got = [];
  const sub = pool.subscribe({ kinds: [21420] }, { verify: false, onEvent: e => got.push(e.id) });
  await world.clock.advance(100);
  const socket = [...one.sockets][0];
  for (let i = 0; i < R.timing.INBOUND_MAX_EVENTS + 50; i++) one.push(socket, ['EVENT', sub.id, signed(world.clock)], 1);
  await world.clock.advance(50);
  assert.equal(got.length, R.timing.INBOUND_MAX_EVENTS);
  // A trusted author (the seated rival) keeps its own budget during a flood.
  const friendSecret = '33'.repeat(32), friend = C.publicKey(friendSecret);
  sub.trust([friend]);
  for (let i = 0; i < 50; i++) one.push(socket, ['EVENT', sub.id, signed(world.clock)], 1);
  const fromFriend = C.signEvent({ created_at: Math.floor(world.clock.now() / 1000), kind: 21420, tags: [], content: 'from the rival' }, friendSecret, new Uint8Array(32));
  one.push(socket, ['EVENT', sub.id, fromFriend], 2);
  await world.clock.advance(50);
  assert(got.includes(fromFriend.id), 'the rival is heard although strangers used up their budget');
  // Events the subscription did not ask for do not count against the budget at all.
  await world.clock.advance(R.timing.INBOUND_WINDOW_MS + 100);
  const before = got.length;
  for (let i = 0; i < R.timing.INBOUND_MAX_EVENTS + 50; i++) one.push(socket, ['EVENT', sub.id, signed(world.clock, { kind: 1 })], 1);
  one.push(socket, ['EVENT', sub.id, signed(world.clock)], 2);
  await world.clock.advance(50);
  assert.equal(got.length, before + 1);
  pool.stop();
});
