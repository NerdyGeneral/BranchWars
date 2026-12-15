'use strict';
// The public list of hosted online games: room codes, listing lifecycle
// (open, refresh, stale, full/closed with deletion), unlisted rooms found only
// by code, and sanitising listings published by hostile strangers.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadOnline, relayWorld } = require('./online_harness.js');

const online = loadOnline();
const { OnlineCrypto: C, OnlineRelay: R, OnlineDirectory: D } = online;
const plain = value => JSON.parse(JSON.stringify(value));
const INFO = { name: 'Test Host', bank: 'Test Bank A', scope: 'regional', scenario: 'balanced', edition: 'Expanded 9.35', rules: 'expanded-9.35:abc123' };

function setup(seed = 1) {
  const world = relayWorld(online, { seed });
  const hostEnv = world.env(seed * 10 + 1), browseEnv = world.env(seed * 10 + 2);
  const hostPool = R.createPool({ urls: world.relays, env: hostEnv }).start();
  const browsePool = R.createPool({ urls: world.relays, env: browseEnv }).start();
  return { world, hostEnv, browseEnv, hostPool, browsePool };
}
// Awaits a promise that needs virtual time to pass.
async function drive(world, promise, limitMs = 60000) {
  let done = false, value;
  promise.then(v => { done = true; value = v; });
  await world.clock.until(() => done, limitMs, 100);
  return value;
}
function browse(pool, env, options = { rules: INFO.rules }) {
  const seen = { list: [], state: null, calls: 0 };
  const browser = D.createBrowser(pool, env, options, (list, state) => { seen.list = plain(list); seen.state = plain(state); seen.calls++; });
  return { browser, seen };
}

test('room codes are unambiguous, forgiving to type and uniformly drawn', () => {
  const random = online.OnlineCrypto ? require('./online_harness.js').seededRandom(3).bytes : null;
  const counts = new Map();
  for (let i = 0; i < 2000; i++) {
    const code = D.roomCode(random);
    assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
    for (const ch of code) counts.set(ch, (counts.get(ch) || 0) + 1);
  }
  assert.equal(counts.size, D.CODE_ALPHABET.length);
  for (const count of counts.values()) assert(count > 16000 / 31 * 0.75 && count < 16000 / 31 * 1.25, 'roughly uniform');
  assert.equal(D.cleanRoomCode(' abcd-efgh '), 'ABCDEFGH');
  assert.equal(D.cleanRoomCode('abcd efgh'), 'ABCDEFGH');
  assert.equal(D.formatRoomCode('abcdefgh'), 'ABCD-EFGH');
  for (const bad of ['ABCDEFG', 'ABCDEFGHJ', 'ABCDEFG0', 'ABCDEFGI', 'ABCD_EFGH', null, 12345678]) assert.equal(D.cleanRoomCode(bad), '', String(bad));
});

test('text from strangers is cleaned and bounded but left for the interface to escape', () => {
  assert.equal(D.cleanText('  Test\u0000 Bank‮\n A  ', 36), 'Test Bank A');
  assert.equal(D.cleanText('x'.repeat(500), 36).length, 36);
  assert.equal(D.cleanText('<img src=x onerror=alert(1)>', 80), '<img src=x onerror=alert(1)>', 'escaping is the renderer\'s job');
  assert.equal(D.cleanText({ toString: () => 'x' }, 10), '');
  const info = plain(D.cleanInfo({ name: 7, bank: ['x'], scope: 'Regional<script>', scenario: 'ok_key', edition: 'E'.repeat(99), rules: 'has space', extra: 'dropped' }));
  assert.deepEqual(info, { name: '', bank: '', scope: '', scenario: 'ok_key', edition: 'E'.repeat(40), rules: '' });
});

test('a listed room appears, refreshes, then disappears with a closed marker and a deletion when its seat fills', async () => {
  const { world, hostEnv, browseEnv, hostPool, browsePool } = setup(1);
  await world.clock.advance(200);
  const { browser, seen } = browse(browsePool, browseEnv);
  const secret = C.secretFromRandom(hostEnv.random), room = D.roomId(hostEnv.random), code = D.roomCode(hostEnv.random);
  const states = [];
  const announcer = D.createAnnouncer(hostPool, hostEnv, { secret, room, code, listed: true, info: INFO });
  announcer.onState = s => states.push(plain(s));
  announcer.start();
  await world.clock.advance(1000);
  assert.equal(seen.list.length, 1);
  const [entry] = seen.list;
  assert.equal(entry.bank, 'Test Bank A');
  assert.equal(entry.name, 'Test Host');
  assert.equal(entry.host, C.publicKey(secret));
  assert.equal(entry.room, room);
  assert.equal(entry.joinable, true);
  assert.equal(entry.reason, '');
  assert.equal(entry.listed, true);
  assert.equal(seen.state.loaded, true);
  assert.equal(seen.state.connected, 3);
  assert(states.some(s => s.published && s.status === 'open'));
  const stored = world.net.relays.get('wss://one.test').store.find(e => e.kind === D.LISTING_KIND);
  assert(stored.tags.some(t => t[0] === 't' && t[1] === D.LOBBY_TOPIC));
  assert(stored.tags.some(t => t[0] === 'expiration' && Number(t[1]) > stored.created_at));
  assert(!stored.content.includes(code), 'the room code is never published');
  // Refresh on a timer.
  const firstUpdate = entry.updated;
  await world.clock.advance(D.timing.REFRESH_MS + 1000);
  assert(seen.list[0].updated > firstUpdate, 'the listing was refreshed');
  // An updated listing is republished at once.
  announcer.update({ ...INFO, bank: 'Test Bank B' });
  await world.clock.advance(500);
  assert.equal(seen.list[0].bank, 'Test Bank B');
  // The seat fills.
  announcer.setStatus('full');
  await world.clock.advance(300);
  assert.equal(seen.list.length, 0, 'a full room leaves the list at once');
  await world.clock.advance(D.timing.DELETE_DELAY_MS + 500);
  const one = world.net.relays.get('wss://one.test');
  const deletion = one.accepted.find(e => e.kind === D.DELETE_KIND);
  assert(deletion, 'a deletion request was published');
  assert(deletion.tags.some(t => t[0] === 'a' && t[1] === D.LISTING_KIND + ':' + C.publicKey(secret) + ':' + room));
  // Every version up to the deletion is gone; only a newer full marker stays.
  assert.deepEqual(one.store.filter(e => e.kind === D.LISTING_KIND).map(e => JSON.parse(e.content).status), ['full'], 'the relay forgot the open listing');
  assert(one.store.find(e => e.kind === D.LISTING_KIND).created_at > deletion.created_at);
  const fullMarker = one.accepted.filter(e => e.kind === D.LISTING_KIND).pop();
  assert.equal(JSON.parse(fullMarker.content).status, 'full');
  const expiry = Number(fullMarker.tags.find(t => t[0] === 'expiration')[1]);
  assert(expiry - fullMarker.created_at <= D.timing.CLOSED_EXPIRY_S, 'markers expire');
  // No open refreshes for a full room: until the last open listing has expired
  // a marker is kept fresh at a low rate, then a last deletion clears it.
  const published = one.accepted.length;
  await world.clock.advance(D.timing.EXPIRY_S * 1000 + 5000);
  const later = one.accepted.slice(published);
  assert(later.length >= 2, 'the marker is kept fresh while an open listing could linger');
  assert(later.length <= 2 * Math.ceil(D.timing.EXPIRY_S * 1000 / D.timing.HOLD_MS) + 2, 'at a low rate: ' + later.length);
  assert(later.filter(e => e.kind === D.LISTING_KIND).every(e => JSON.parse(e.content).status === 'full'), 'never open again');
  assert.equal(later[later.length - 1].kind, D.DELETE_KIND, 'it ends with a deletion');
  assert.equal(one.store.filter(e => e.kind === D.LISTING_KIND).length, 0, 'and the relay forgets the room');
  assert.equal(seen.list.length, 0);
  const settled = one.accepted.length;
  await world.clock.advance(3 * D.timing.REFRESH_MS);
  assert.equal(one.accepted.length, settled, 'then nothing more');
  await announcer.close();
  browser.close(); hostPool.stop(); browsePool.stop();
});

test('a relay that missed the full update does not keep offering the room to new browsers', async () => {
  const { world, hostEnv, hostPool } = setup(3);
  await world.clock.advance(200);
  const two = world.net.relays.get('wss://two.test'), three = world.net.relays.get('wss://three.test');
  const secret = C.secretFromRandom(hostEnv.random), room = D.roomId(hostEnv.random);
  const announcer = D.createAnnouncer(hostPool, hostEnv, { secret, room, code: D.roomCode(hostEnv.random), listed: true, info: INFO });
  announcer.start();
  await world.clock.advance(1000);
  const statusOn = relay => relay.store.filter(e => e.kind === D.LISTING_KIND && e.pubkey === C.publicKey(secret)).map(e => JSON.parse(e.content).status);
  assert.deepEqual(statusOn(two), ['open']);
  // A fresh browser that only reaches the given relays.
  let seeds = 300;
  async function freshList(urls) {
    const env = world.env(++seeds), pool = R.createPool({ urls, env }).start();
    const { browser, seen } = browse(pool, env);
    await world.clock.advance(1500);
    const list = seen.list.filter(game => game.room === room && game.joinable);
    browser.close(); pool.stop();
    return list;
  }
  assert.equal((await freshList(['wss://two.test'])).length, 1, 'the room is offered while open');
  // The seat fills while relay two drops everything but open listings and relay three is down.
  two.refuse = event => event.kind === D.DELETE_KIND || (event.kind === D.LISTING_KIND && !event.content.includes('"status":"open"')) ? 'error: could not save' : null;
  three.down();
  announcer.setStatus('full');
  await world.clock.advance(D.timing.DELETE_DELAY_MS + 1000);
  assert.deepEqual(statusOn(two), ['open'], 'relay two missed the marker and the deletion');
  assert.deepEqual(statusOn(three), ['open'], 'relay three was away');
  // A browser asking every relay already sees a newer, non-open version and offers nothing.
  assert.equal((await freshList(world.relays)).length, 0, 'the newest version wins across relays');
  // Relay three comes back: it is put right as soon as the host reconnects.
  three.up = true;
  await world.clock.until(() => statusOn(three).length === 1 && statusOn(three)[0] === 'full', 30000, 250);
  assert.equal((await freshList(['wss://three.test'])).length, 0, 'the returning relay no longer offers the room');
  // Relay two recovers: the next low-rate round puts it right as well, well
  // before its stale open listing would have expired.
  two.refuse = null;
  const recovered = world.clock.now();
  await world.clock.until(() => statusOn(two).length === 1 && statusOn(two)[0] === 'full', D.timing.HOLD_MS + 5000, 250);
  assert(world.clock.now() - recovered <= D.timing.HOLD_MS + 5000);
  assert.equal((await freshList(['wss://two.test'])).length, 0, 'the relay that missed the update no longer offers the room');
  // The pacing stays polite: a handful of events per relay per minute at most.
  const sent = world.net.relays.get('wss://one.test').accepted.filter(e => e.pubkey === C.publicKey(secret)).length;
  assert(sent <= 12, 'events on relay one: ' + sent);
  // Once the open listing has expired everywhere the rounds stop with a deletion.
  await world.clock.advance(D.timing.EXPIRY_S * 1000);
  for (const relay of world.net.relays.values()) assert.deepEqual(statusOn(relay), [], relay.url + ' forgot the room');
  await announcer.close();
  hostPool.stop();
});

test('a newcomer sees stored listings; a vanished host goes stale; a closed room never shows', async () => {
  const { world, hostEnv, browseEnv, hostPool, browsePool } = setup(2);
  await world.clock.advance(200);
  const secret = C.secretFromRandom(hostEnv.random);
  const announcer = D.createAnnouncer(hostPool, hostEnv, { secret, room: D.roomId(hostEnv.random), code: D.roomCode(hostEnv.random), listed: true, info: INFO });
  announcer.start();
  await world.clock.advance(30000);
  const { browser, seen } = browse(browsePool, browseEnv);
  await world.clock.advance(500);
  assert.equal(seen.list.length, 1, 'stored listing found by a newcomer');
  assert(seen.list[0].ageSeconds >= 30);
  // The host's page disappears without closing anything.
  hostPool.stop();
  await world.clock.advance(D.timing.STALE_MS - 60000);
  assert.equal(seen.list.length, 1, 'still shown within the stale window');
  await world.clock.advance(60000 + D.timing.PRUNE_MS + 1000);
  assert.equal(seen.list.length, 0, 'dropped once stale');
  browser.close();
  // A host that closes cleanly.
  const pool2 = R.createPool({ urls: world.relays, env: world.env(99) }).start();
  await world.clock.advance(200);
  const second = D.createAnnouncer(pool2, world.env(98), { secret: C.secretFromRandom(hostEnv.random), room: D.roomId(hostEnv.random), listed: true, info: INFO });
  const watch = browse(browsePool, browseEnv);
  second.start();
  await world.clock.advance(800);
  assert.equal(watch.seen.list.length, 1);
  const closing = second.close();
  await world.clock.advance(D.timing.DELETE_DELAY_MS + 1000);
  await closing;
  assert.equal(watch.seen.list.length, 0);
  const late = browse(browsePool, browseEnv);
  await world.clock.advance(800);
  assert.equal(late.seen.list.length, 0, 'nothing left to find');
  watch.browser.close(); late.browser.close(); pool2.stop(); browsePool.stop();
});

test('an unlisted room stays out of the public list and is found only by its code', async () => {
  const { world, hostEnv, browseEnv, hostPool, browsePool } = setup(3);
  await world.clock.advance(200);
  const { browser, seen } = browse(browsePool, browseEnv);
  const secret = C.secretFromRandom(hostEnv.random), room = D.roomId(hostEnv.random), code = D.roomCode(hostEnv.random);
  const announcer = D.createAnnouncer(hostPool, hostEnv, { secret, room, code, listed: false, info: INFO });
  announcer.start();
  await world.clock.advance(1500);
  assert.equal(seen.list.length, 0, 'not in the public list');
  const stored = world.net.relays.get('wss://two.test').store.find(e => e.kind === D.LISTING_KIND);
  assert(stored.content.startsWith(D.SEALED_PREFIX));
  assert(!stored.content.includes('Test Bank'), 'the listing content is sealed');
  assert(!stored.tags.some(t => t[1] === D.LOBBY_TOPIC));
  assert(!JSON.stringify(stored).includes(code));
  const lookup = async (text, options = { rules: INFO.rules }) => {
    const pending = D.lookupCode(browsePool, browseEnv, text, options);
    await world.clock.advance(D.timing.LOOKUP_TIMEOUT_MS + 500);
    return plain(await pending);
  };
  const found = await lookup(code.toLowerCase().slice(0, 4) + '-' + code.slice(4).toLowerCase());
  assert.equal(found.reason, '');
  assert.equal(found.listing.room, room);
  assert.equal(found.listing.host, C.publicKey(secret));
  assert.equal(found.listing.bank, 'Test Bank A');
  assert.equal(found.listing.listed, false);
  assert.equal(found.listing.joinable, true);
  const other = D.roomCode(require('./online_harness.js').seededRandom(77).bytes);
  assert.equal((await lookup(other)).reason, 'not-found');
  assert.equal((await lookup('nonsense')).reason, 'code');
  const mismatch = await lookup(code, { rules: 'core-8.20:zzz' });
  assert.equal(mismatch.listing.joinable, false);
  assert.match(mismatch.listing.reason, /different version/);
  announcer.setStatus('full');
  await world.clock.advance(300);
  assert.equal((await lookup(code)).reason, 'full', 'a filled unlisted room says so');
  await drive(world, announcer.close());
  // A listed room can be found by its code too.
  const listed = D.createAnnouncer(hostPool, hostEnv, { secret, room: D.roomId(hostEnv.random), code: 'ABCDEFGH', listed: true, info: INFO });
  listed.start();
  await world.clock.advance(800);
  const byCode = await lookup('ABCD-EFGH');
  assert.equal(byCode.listing.listed, true);
  assert.equal(seen.list.length, 1);
  await drive(world, listed.close());
  browser.close(); hostPool.stop(); browsePool.stop();
});

test('hostile listings are rejected, clamped, capped and marked when not joinable', async () => {
  const { world, browseEnv, browsePool, hostEnv } = setup(4);
  await world.clock.advance(200);
  const { browser, seen } = browse(browsePool, browseEnv);
  const pool = R.createPool({ urls: ['wss://one.test'], env: world.env(5) }).start();
  await world.clock.advance(200);
  const nowS = () => Math.floor(world.clock.now() / 1000);
  const publish = async (secret, body, extraTags = [], content) => {
    const room = body && typeof body.room === 'string' ? body.room : 'aaaaaaaaaaaaaaaa';
    const event = C.signEvent({ created_at: nowS(), kind: D.LISTING_KIND, tags: [['d', room], ['t', D.LOBBY_TOPIC], ...extraTags], content: content ?? JSON.stringify(body) }, secret, new Uint8Array(32));
    pool.publish(event);
    // Stay inside the pool's own publishing pace.
    await world.clock.advance(260);
    return event;
  };
  const key = i => C.toHex(C.sha256('hostile key ' + i));
  const good = i => ({ v: D.PROTOCOL, app: D.APP, room: C.toHex(C.sha256('room ' + i)).slice(0, 16), status: 'open', created: nowS(), ...INFO });
  await publish(key(1), { ...good(1), app: 'other-game' });
  await publish(key(2), null, [], 'not json');
  await publish(key(3), null, [], '{"v":1,"app":"branchwars","room":"' + 'x'.repeat(5000) + '"}');
  await publish(key(4), { ...good(4), room: 'NOT-HEX' });
  await publish(key(5), { ...good(5), status: 'mystery' });
  await publish(key(6), { ...good(6), v: 'one' });
  await publish(key(7), good(7), [], D.SEALED_PREFIX + 'AAAA');
  const mismatchRoom = good(8);
  await publish(key(8), mismatchRoom, [], JSON.stringify({ ...mismatchRoom, room: 'bbbbbbbbbbbbbbbb' }));
  await world.clock.advance(500);
  assert.equal(seen.list.length, 0, 'malformed listings are ignored silently');
  await publish(key(9), { ...good(9), name: '‮Evil\u0007' + 'x'.repeat(400), bank: '<b onclick=alert(1)>Bank</b>', edition: 7, extra: { deep: 'x'.repeat(100) } });
  await world.clock.advance(500);
  assert.equal(seen.list.length, 1);
  const [odd] = seen.list;
  assert.equal(odd.name.length, 36);
  assert(!/[\u0000-\u001f‮]/.test(odd.name));
  assert.equal(odd.bank, '<b onclick=alert(1)>Bank</b>', 'kept as text for esc()');
  assert.equal(odd.edition, '');
  assert.equal('extra' in odd, false);
  // Different protocol and different rules: shown, but not joinable, with a reason.
  await publish(key(10), { ...good(10), v: 2 });
  await publish(key(11), { ...good(11), rules: 'core-8.20:other' });
  await world.clock.advance(500);
  const blocked = seen.list.filter(x => !x.joinable);
  assert.equal(blocked.length, 2);
  assert(blocked.every(x => /different version/.test(x.reason)));
  assert.equal(seen.list[0].joinable, true, 'joinable games sort first');
  // One host cannot flood the list.
  for (let i = 0; i < 5; i++) await publish(key(12), { ...good(100 + i) });
  await world.clock.advance(500);
  assert.equal(seen.list.filter(x => x.host === C.publicKey(key(12))).length, D.limits.MAX_PER_HOST);
  // A burst of the same name from separate keys must leave room for
  // unrelated banks, even when those banks were seen first.
  await publish(key(912),{...good(912),bank:'Distinct Regional Bank'});
  await world.clock.advance(500);
  // Many hosts are capped.
  for (let i = 0; i < D.limits.MAX_SHOWN + 10; i++) await publish(key(1000 + i), good(1000 + i));
  await world.clock.advance(500);
  assert.equal(seen.list.length, D.limits.MAX_SHOWN);
  assert(seen.list.some(x=>x.bank==='Distinct Regional Bank'));
  // A forged update for someone else's room (wrong signature) changes nothing.
  const victimKey = key(1000 + D.limits.MAX_SHOWN + 9), victim = seen.list.find(x => x.host === C.publicKey(victimKey));
  const forged = C.signEvent({ created_at: nowS() + 5, kind: D.LISTING_KIND, tags: [['d', victim.room], ['t', D.LOBBY_TOPIC]], content: JSON.stringify({ ...good(1000 + D.limits.MAX_SHOWN + 9), room: victim.room, status: 'closed' }) }, key(1), new Uint8Array(32));
  forged.pubkey = victim.host; forged.id = C.eventId(forged);
  const relay = world.net.relays.get('wss://one.test');
  for (const socket of relay.sockets) for (const id of socket.subs.keys()) relay.push(socket, ['EVENT', id, forged]);
  await world.clock.advance(500);
  assert(seen.list.some(x => x.host === victim.host && x.status === 'open'), 'a forged closing marker is ignored');
  assert(hostEnv);
  browser.close(); pool.stop(); browsePool.stop();
});

test('claimed timestamps cannot push real games out of the list, and bursts of new keys do not evict them', async () => {
  const { world, browseEnv, browsePool, hostEnv, hostPool } = setup(6);
  await world.clock.advance(200);
  const { browser, seen } = browse(browsePool, browseEnv);
  const pools = world.relays.map((url, i) => R.createPool({ urls: [url], env: world.env(60 + i) }).start());
  await world.clock.advance(200);
  const nowS = () => Math.floor(world.clock.now() / 1000);
  let n = 0;
  // Look-alikes of a real game, dated almost two minutes into the future.
  const forge = (offsetS, status = 'open', hostedS = 0) => {
    const secret = C.toHex(C.sha256('forger ' + (++n))), room = C.toHex(C.sha256('forged room ' + n)).slice(0, 16), at = nowS() + offsetS;
    return C.signEvent({ created_at: at, kind: D.LISTING_KIND, tags: [['d', room], ['t', D.LOBBY_TOPIC], ['expiration', String(at + 300)]], content: JSON.stringify({ v: 1, app: D.APP, room, ...INFO, status, created: at - hostedS }) }, secret, new Uint8Array(32));
  };
  for (let i = 0; i < 60; i++) { pools[i % pools.length].publish(forge(110)); if (i % 6 === 5) await world.clock.advance(1100); }
  await world.clock.advance(30000);
  // The real game is hosted after them.
  const announcer = D.createAnnouncer(hostPool, hostEnv, { secret: C.toHex(C.sha256('honest host')), room: 'cccccccccccccccc', listed: true, info: INFO }).start();
  await world.clock.until(() => seen.list.some(x => x.room === 'cccccccccccccccc'), 20000);
  assert.equal(seen.list.length, D.limits.MAX_SHOWN);
  assert.equal(seen.list[0].room, 'cccccccccccccccc', 'the newest real game sorts first, ahead of future-dated look-alikes');
  assert(seen.list.every(x => x.ageSeconds >= 0 && x.ageSeconds < 120), 'ages come from this computer, not the claims');
  assert.match(seen.list[0].fingerprint, /^[A-HJKMNP-Z2-9]{4}$/, 'each row has a short fingerprint to tell look-alikes apart');
  assert.equal(seen.list[0].fingerprint, D.fingerprint(C.publicKey(C.toHex(C.sha256('honest host'))), 'cccccccccccccccc'));
  assert.equal(new Set(seen.list.map(x => x.fingerprint)).size > 40, true);
  // A burst of hundreds of new keys (older games, so they sort below it) does
  // not evict the real game from the tracked set.
  for (let i = 0; i < D.limits.MAX_TRACKED + 20; i++) { pools[i % pools.length].publish(forge(0, 'open', 3600)); if (i % 9 === 8) await world.clock.advance(1100); }
  await world.clock.advance(3000);
  assert.equal(browser.list()[0].room, 'cccccccccccccccc', 'still listed first after the burst');
  // Forged listings with wild timestamps never raise the clock warning.
  for (let i = 0; i < 6; i++) pools[i % pools.length].publish(forge(-500, 'closed'));
  await world.clock.advance(3000);
  assert.equal(browser.state().clock, false, 'other people\'s listings say nothing about our clock');
  announcer.close(); await world.clock.advance(3000);
  browser.close(); for (const pool of pools) pool.stop(); browsePool.stop(); hostPool.stop();
});

test('a code lookup only trusts listings that prove the code', async () => {
  const { world, hostEnv, hostPool, browsePool, browseEnv } = setup(7);
  await world.clock.advance(200);
  const code = 'ABCDEFGH', keys = await drive(world, D.codeKeys(hostEnv.subtle, code));
  const secret = C.toHex(C.sha256('real host')), room = 'dddddddddddddddd';
  const event = await drive(world, D.buildListing(hostEnv, { secret, room, info: INFO, status: 'open', listed: true, keys, created: Math.floor(world.clock.now() / 1000), createdAt: Math.floor(world.clock.now() / 1000) }));
  const proof = event.tags.find(t => t[0] === 'c');
  assert(proof && /^[0-9a-f]{64}$/.test(proof[1]), 'a listed room with a code carries the proof');
  assert(await drive(world, D.parseCodeListing(hostEnv, event, keys)), 'the proof checks out');
  // The same tags copied onto someone else's listing do not.
  const copy = C.signEvent({ created_at: event.created_at + 5, kind: D.LISTING_KIND, tags: event.tags, content: event.content }, C.toHex(C.sha256('copycat')), new Uint8Array(32));
  assert.equal(await drive(world, D.parseCodeListing(hostEnv, copy, keys)), null);
  const bare = C.signEvent({ created_at: event.created_at + 5, kind: D.LISTING_KIND, tags: event.tags.filter(t => t[0] !== 'c'), content: event.content }, secret, new Uint8Array(32));
  assert.equal(await drive(world, D.parseCodeListing(hostEnv, bare, keys)), null, 'no proof, no match');
  hostPool.stop(); browsePool.stop(); assert(browseEnv);
});
