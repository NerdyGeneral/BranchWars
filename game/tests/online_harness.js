'use strict';
// Shared, dependency-free test fixtures for online play: the shipped online
// modules extracted from the portable build (or the assembled source with
// --source), a virtual clock, a seeded random source and an in-memory relay
// network that speaks the relay wire protocol with configurable latency,
// loss, duplication, reordering, outages, rate limits and clock checks.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');

function portableHtml() {
  return process.argv.includes('--source')
    ? require('../tools/build_game.js').assemble().html
    : fs.readFileSync(path.join(__dirname, '../BRANCH_WARS.html'), 'utf8');
}

// The four online modules exactly as they ship, run in their own context.
function loadOnline(html = portableHtml()) {
  const start = html.indexOf('const OnlineCrypto=(()=>{');
  const last = html.indexOf('const OnlineRoom=(()=>{');
  if (start < 0 || last < start) throw Error('Online modules are missing from the build');
  const end = html.indexOf('\n})();', last) + '\n})();'.length;
  const code = html.slice(start, end);
  const context = vm.createContext({
    console, TextEncoder, TextDecoder, crypto: webcrypto, Blob, Response,
    CompressionStream, DecompressionStream, Uint8Array, ArrayBuffer,
  });
  vm.runInContext(code + '\n;globalThis.__online={OnlineCrypto,OnlineRelay,OnlineDirectory,OnlineRoom};', context, { filename: 'online-modules.js' });
  return { ...context.__online, code };
}

function seededRandom(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    bytes: n => { const out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = Math.floor(next() * 256); return out; },
  };
}

// Virtual time. Real asynchronous work (WebCrypto, compression streams) is
// tracked so advance() lets it finish before the next timer fires.
class Clock {
  constructor(start = Date.UTC(2026, 11, 15, 12, 0, 0)) {
    this.t = start; this.timers = new Map(); this.seq = 0; this.busy = 0; this.errors = [];
    this.now = () => this.t;
    this.setTimeout = (fn, ms) => { const id = ++this.seq; this.timers.set(id, { at: this.t + Math.max(0, Number(ms) || 0), fn, id }); return id; };
    this.clearTimeout = id => { this.timers.delete(id); };
  }
  track(promise) {
    this.busy++;
    return Promise.resolve(promise).finally(() => { this.busy--; });
  }
  async settle() {
    for (let idle = 0, spins = 0; idle < 3 && spins < 100000; spins++) {
      await new Promise(resolve => setImmediate(resolve));
      if (this.busy > 0) idle = 0; else idle++;
    }
  }
  async advance(ms) {
    const end = this.t + ms;
    for (;;) {
      await this.settle();
      let next = null;
      for (const timer of this.timers.values()) if (timer.at <= end && (!next || timer.at < next.at || (timer.at === next.at && timer.id < next.id))) next = timer;
      if (!next) break;
      this.timers.delete(next.id);
      this.t = Math.max(this.t, next.at);
      try { next.fn(); } catch (error) { this.errors.push(error); }
    }
    this.t = end;
    await this.settle();
  }
  async until(predicate, limitMs = 120000, stepMs = 50) {
    for (let waited = 0; waited <= limitMs; waited += stepMs) {
      if (predicate()) return waited;
      await this.advance(stepMs);
    }
    throw Error('Condition not reached within ' + limitMs + ' virtual ms');
  }
}

function trackedSubtle(clock) {
  const subtle = webcrypto.subtle;
  const wrap = name => (...args) => clock.track(subtle[name](...args));
  return { importKey: wrap('importKey'), encrypt: wrap('encrypt'), decrypt: wrap('decrypt'), deriveBits: wrap('deriveBits') };
}

const eventId = event => createHash('sha256').update(JSON.stringify([0, event.pubkey, event.created_at, event.kind, event.tags, event.content])).digest('hex');
const tagValues = (event, name) => event.tags.filter(tag => tag[0] === name).map(tag => tag[1]);
// An independent implementation of relay filter semantics.
function matches(filter, event) {
  if (filter.ids && !filter.ids.includes(event.id)) return false;
  if (filter.kinds && !filter.kinds.includes(event.kind)) return false;
  if (filter.authors && !filter.authors.includes(event.pubkey)) return false;
  if (filter.since !== undefined && event.created_at < filter.since) return false;
  if (filter.until !== undefined && event.created_at > filter.until) return false;
  for (const key of Object.keys(filter)) if (key[0] === '#' && !filter[key].some(v => tagValues(event, key.slice(1)).includes(v))) return false;
  return true;
}
const ephemeral = kind => kind >= 20000 && kind < 30000;
const addressable = kind => kind >= 30000 && kind < 40000;

class FakeRelay {
  constructor(net, url, options = {}) {
    this.net = net; this.url = url; this.up = true; this.sockets = new Set(); this.store = [];
    this.accepted = []; this.frames = []; this.okDelay = 5;
    this.latency = options.latency || [10, 30];
    this.loss = 0; this.duplicate = 0; this.rateLimit = null; this.refuse = null; this.silent = false; this.tamper = null;
    // Real relays accept events up to about 15 minutes off but drop short-lived
    // (ephemeral) ones after about a minute: set ephemeralMaxAgeS to model that.
    this.maxSkewS = 900; this.ephemeralMaxAgeS = null; this.connectDelay = 15;
  }
  delay() { const [lo, hi] = this.latency; return lo + Math.floor(this.net.rng.next() * (hi - lo + 1)); }
  attach(socket) { this.sockets.add(socket); socket.subs = new Map(); socket.recent = []; }
  push(socket, frame, delay = this.delay()) {
    const data = typeof frame === 'string' ? frame : JSON.stringify(frame);
    this.net.clock.setTimeout(() => {
      if (!this.sockets.has(socket) || socket.readyState !== 1) return;
      socket.received.push(data);
      if (socket.onmessage) socket.onmessage({ data });
    }, delay);
  }
  // The relay goes away: every socket is closed from the far side.
  down() {
    this.up = false;
    for (const socket of [...this.sockets]) this.disconnect(socket);
  }
  disconnect(socket) {
    this.sockets.delete(socket);
    if (socket.readyState === 3) return;
    socket.readyState = 3;
    this.net.clock.setTimeout(() => { if (socket.onclose) socket.onclose({ code: 1006 }); }, 1);
  }
  fromClient(socket, data) {
    this.frames.push(data);
    let frame; try { frame = JSON.parse(data); } catch (e) { this.push(socket, ['NOTICE', 'could not parse']); return; }
    if (this.silent) return;
    const [type] = frame;
    if (type === 'REQ') {
      const [, id, ...filters] = frame;
      socket.subs.set(id, filters);
      const nowS = Math.floor(this.net.clock.now() / 1000);
      const stored = this.store.filter(e => !this.expired(e, nowS) && filters.some(f => matches(f, e))).sort((a, b) => b.created_at - a.created_at);
      const limit = Math.max(...filters.map(f => f.limit ?? Infinity));
      for (const event of stored.slice(0, limit)) this.push(socket, ['EVENT', id, event], 5);
      this.push(socket, ['EOSE', id], 6);
    } else if (type === 'CLOSE') {
      socket.subs.delete(frame[1]);
    } else if (type === 'EVENT') {
      this.onEvent(socket, frame[1]);
    }
  }
  expired(event, nowS) {
    const tag = event.tags.find(t => t[0] === 'expiration');
    return tag && Number(tag[1]) <= nowS;
  }
  answer(socket, id, ok, message) { this.push(socket, ['OK', id, ok, message], this.okDelay); }
  onEvent(socket, event) {
    const now = this.net.clock.now(), nowS = Math.floor(now / 1000);
    if (!event || eventId(event) !== event.id) { this.answer(socket, event && event.id, false, 'invalid: bad event id'); return; }
    if (event.created_at > nowS + this.maxSkewS) { this.answer(socket, event.id, false, 'invalid: created_at too late'); return; }
    if (ephemeral(event.kind) && event.created_at < nowS - (this.ephemeralMaxAgeS ?? this.maxSkewS)) { this.answer(socket, event.id, false, 'invalid: ephemeral event expired'); return; }
    if (this.rateLimit) {
      socket.recent = socket.recent.filter(at => now - at < this.rateLimit.windowMs);
      if (socket.recent.length >= this.rateLimit.max) { this.answer(socket, event.id, false, 'rate-limited: you are noting too much'); return; }
      socket.recent.push(now);
    }
    const refusal = this.refuse && this.refuse(event);
    if (refusal) { this.answer(socket, event.id, false, refusal); return; }
    this.accepted.push(event);
    this.answer(socket, event.id, true, '');
    if (event.kind === 5) {
      const ids = tagValues(event, 'e'), addresses = tagValues(event, 'a');
      this.store = this.store.filter(e => !(e.pubkey === event.pubkey && (ids.includes(e.id) || (addressable(e.kind) && addresses.includes(e.kind + ':' + e.pubkey + ':' + (tagValues(e, 'd')[0] || ''))))));
    } else if (addressable(event.kind)) {
      const d = tagValues(event, 'd')[0] || '';
      const old = this.store.find(e => e.kind === event.kind && e.pubkey === event.pubkey && (tagValues(e, 'd')[0] || '') === d);
      if (old && old.created_at >= event.created_at) return;
      this.store = this.store.filter(e => e !== old);
      this.store.push(event);
    } else if (!ephemeral(event.kind)) this.store.push(event);
    for (const peer of this.sockets) for (const [id, filters] of peer.subs) {
      if (!filters.some(f => matches(f, event))) continue;
      if (this.net.rng.next() < this.loss) continue;
      const out = this.tamper ? this.tamper(event) : event;
      this.push(peer, ['EVENT', id, out]);
      if (this.net.rng.next() < this.duplicate) this.push(peer, ['EVENT', id, out]);
    }
  }
}

class FakeNet {
  constructor(clock, seed = 7) {
    this.clock = clock; this.rng = seededRandom(seed); this.relays = new Map(); this.sockets = [];
    const net = this;
    this.WebSocket = class FakeSocket {
      constructor(url) {
        this.url = url; this.readyState = 0; this.sent = []; this.received = [];
        net.sockets.push(this);
        const relay = net.relays.get(url);
        clock.setTimeout(() => {
          if (this.readyState !== 0) return;
          if (!relay || !relay.up) { this.readyState = 3; if (this.onerror) this.onerror({}); if (this.onclose) this.onclose({ code: 1006 }); return; }
          this.readyState = 1; relay.attach(this); if (this.onopen) this.onopen({});
        }, relay ? relay.connectDelay : 15);
      }
      send(data) {
        if (this.readyState !== 1) throw Error('WebSocket is not open');
        if (typeof data !== 'string') throw Error('text frames only');
        this.sent.push(data);
        net.relays.get(this.url).fromClient(this, data);
      }
      close() {
        if (this.readyState === 3) return;
        this.readyState = 3;
        const relay = net.relays.get(this.url);
        if (relay) relay.sockets.delete(this);
      }
    };
  }
  addRelay(url, options) { const relay = new FakeRelay(this, url, options); this.relays.set(url, relay); return relay; }
  open(url) { return this.sockets.filter(s => s.url === url && s.readyState === 1); }
}

// A complete injectable environment for one simulated browser.
function makeEnv(online, clock, net, seed) {
  const rng = seededRandom(seed);
  return {
    WebSocket: net.WebSocket, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, now: clock.now, random: rng.bytes,
    subtle: trackedSubtle(clock),
    gzip: bytes => clock.track(online.OnlineRoom.gzip(bytes)),
    gunzip: (bytes, max) => clock.track(online.OnlineRoom.gunzip(bytes, max)),
  };
}

function relayWorld(online, { relays = ['wss://one.test', 'wss://two.test', 'wss://three.test'], seed = 11 } = {}) {
  const clock = new Clock(), net = new FakeNet(clock, seed);
  for (const url of relays) net.addRelay(url);
  return { clock, net, relays, env: s => makeEnv(online, clock, net, s) };
}

module.exports = { portableHtml, loadOnline, seededRandom, Clock, FakeNet, FakeRelay, makeEnv, relayWorld, eventId, matches };
