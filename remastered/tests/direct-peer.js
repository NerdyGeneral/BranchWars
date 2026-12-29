/* Test only. Replace the transport, not the game's signaling, order or save logic.
   Each seat runs in its own browser profile. Playwright relays channel frames
   and backs the picker with a throwaway directory in memory. */
(() => {
  'use strict';
  const peers = new Map();
  function emit(target, type, props = {}) {
    const event = Object.assign(new Event(type), props);
    target.dispatchEvent(event);
    target['on' + type]?.(event);
  }
  class Channel extends EventTarget {
    constructor(peer, label) {
      super();
      this.peer = peer;
      this.label = label;
      this.readyState = 'connecting';
      this.bufferedAmount = 0;
      this.ordered = true;
    }
    send(data) {
      if (this.readyState !== 'open') throw new Error('Channel closed');
      this.peer.send('message', data);
    }
    close() { this.peer.close(); }
  }
  window.RTCPeerConnection = class extends EventTarget {
    constructor() {
      super();
      this.key = crypto.randomUUID().replaceAll('-', '');
      peers.set(this.key, this);
      this.connectionState = this.iceConnectionState = this.iceGatheringState = 'new';
      this.signalingState = 'stable';
      this.localDescription = this.remoteDescription = null;
    }
    createDataChannel(label) {
      return this.channel = new Channel(this, label);
    }
    describe(type) {
      const ip = type === 'offer' ? '192.0.2.1' : '192.0.2.2'; // TEST-NET-1
      const lines = [
        'v=0', 'o=- 872612 2 IN IP4 127.0.0.1', 's=-', 't=0 0',
        'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
        'm=application 52000 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 ' + ip,
        'a=ice-ufrag:' + this.key, 'a=ice-pwd:' + 'A'.repeat(24),
        'a=fingerprint:sha-256 ' + Array(32).fill('AB').join(':'),
        'a=setup:' + (type === 'offer' ? 'actpass' : 'active'),
        'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144'
      ];
      if (!window.noDirectRoute)
        lines.push('a=candidate:1 1 udp 2122260223 ' + ip + ' 52000 typ host generation 0');
      return {type, sdp: lines.join('\r\n') + '\r\n'};
    }
    async createOffer() { return this.describe('offer'); }
    async createAnswer() { return this.describe('answer'); }
    async setLocalDescription(description) {
      this.localDescription = description;
      this.signalingState = description.type === 'offer' ? 'have-local-offer' : 'stable';
      this.iceGatheringState = 'complete';
      emit(this, 'icegatheringstatechange');
      emit(this, 'icecandidate', {candidate: null});
    }
    async setRemoteDescription(description) {
      this.remoteDescription = description;
      this.remote = description.sdp.match(/a=ice-ufrag:(\w+)/)[1];
      this.signalingState = description.type === 'offer' ? 'have-remote-offer' : 'stable';
      if (description.type === 'answer') this.send('open', this.channel.label);
    }
    send(kind, data) {
      window.directFrame({from: this.key, to: this.remote, kind, data});
    }
    receive(kind, data) {
      if (kind === 'close') return this.close(false);
      if (kind === 'message') return emit(this.channel, 'message', {data});
      if (kind === 'open') {
        this.channel = new Channel(this, data);
        emit(this, 'datachannel', {channel: this.channel});
        this.send('ack');
      }
      this.iceConnectionState = this.connectionState = 'connected';
      this.channel.readyState = 'open';
      window.openCount++;
      emit(this, 'connectionstatechange');
      emit(this.channel, 'open');
    }
    close(notify = true) {
      if (!peers.delete(this.key)) return;
      if (notify && this.remote) this.send('close');
      this.iceConnectionState = this.connectionState = this.signalingState = 'closed';
      if (this.channel) {
        this.channel.readyState = 'closed';
        emit(this.channel, 'close');
      }
      emit(this, 'connectionstatechange');
    }
  };
  // Poll across the isolated profiles. No service or shared browser storage.
  window.openCount = 0;
  async function pump() {
    if (peers.size) {
      for (const {to, from, kind, data} of await window.directRead()) {
        const peer = peers.get(to);
        if (peer && peer.remote === from) peer.receive(kind, data);
      }
    }
    setTimeout(pump, 40);
  }
  pump();
  window.breakLink = () => { for (const peer of peers.values()) peer.close(); };
  window.addEventListener('pagehide', () => {
    for (const peer of peers.values()) peer.close();
  });

  const missing = () => new DOMException('No such file', 'NotFoundError');
  const directory = {
    kind: 'directory', name: 'Direct test room',
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
    async getFileHandle(name, options = {}) {
      const present = await window.directFile('has', name);
      if (!present && !options.create) throw missing();
      if (!present) await window.directFile('write', name, '');
      return {
        name, kind: 'file',
        async getFile() {
          const contents = await window.directFile('read', name);
          if (contents == null) throw missing();
          return new File([contents], name);
        },
        async createWritable() {
          let contents = '';
          return {
            async write(value) {
              contents += typeof value === 'string' ? value : await new Blob([value]).text();
            },
            async close() { await window.directFile('write', name, contents); },
            async abort() { contents = ''; }
          };
        }
      };
    },
    async removeEntry(name) { if (!await window.directFile('remove', name)) throw missing(); }
  };
  window.showDirectoryPicker = async () => directory;
})();
