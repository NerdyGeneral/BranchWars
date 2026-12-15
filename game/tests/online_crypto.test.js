'use strict';
// Online play cryptography, checked against published vectors and Node's own
// implementations: SHA-256 / HMAC / HKDF, BIP-340 Schnorr signatures on
// secp256k1, x-only ECDH, relay event (NIP-01) serialisation and AES-256-GCM.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const crypto = require('node:crypto');
const { loadOnline } = require('./online_harness.js');

const { OnlineCrypto: C } = loadOnline();
const hex = bytes => Buffer.from(bytes).toString('hex');
const bytes = text => new Uint8Array(Buffer.from(text, 'hex'));

// The complete official BIP-340 test-vector table (bitcoin/bips, bip-0340/test-vectors.csv):
// [index, secret key, public key, aux_rand, message, signature, verifies]
const BIP340 = [
  [0, "0000000000000000000000000000000000000000000000000000000000000003", "f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9", "0000000000000000000000000000000000000000000000000000000000000000", "0000000000000000000000000000000000000000000000000000000000000000", "e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0", true],
  [1, "b7e151628aed2a6abf7158809cf4f3c762e7160f38b4da56a784d9045190cfef", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "0000000000000000000000000000000000000000000000000000000000000001", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "6896bd60eeae296db48a229ff71dfe071bde413e6d43f917dc8dcf8c78de33418906d11ac976abccb20b091292bff4ea897efcb639ea871cfa95f6de339e4b0a", true],
  [2, "c90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74020bbea63b14e5c9", "dd308afec5777e13121fa72b9cc1b7cc0139715309b086c960e18fd969774eb8", "c87aa53824b4d7ae2eb035a2b5bbbccc080e76cdc6d1692c4b0b62d798e6d906", "7e2d58d8b3bcdf1abadec7829054f90dda9805aab56c77333024b9d0a508b75c", "5831aaeed7b44bb74e5eab94ba9d4294c49bcf2a60728d8b4c200f50dd313c1bab745879a5ad954a72c45a91c3a51d3c7adea98d82f8481e0e1e03674a6f3fb7", true],
  [3, "0b432b2677937381aef05bb02a66ecd012773062cf3fa2549e44f58ed2401710", "25d1dff95105f5253c4022f628a996ad3a0d95fbf21d468a1b33f8c160d8f517", "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff", "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff", "7eb0509757e246f19449885651611cb965ecc1a187dd51b64fda1edc9637d5ec97582b9cb13db3933705b32ba982af5af25fd78881ebb32771fc5922efc66ea3", true],
  [4, "", "d69c3509bb99e412e68b0fe8544e72837dfa30746d8be2aa65975f29d22dc7b9", "", "4df3c3f68fcc83b27e9d42c90431a72499f17875c81a599b566c9889b9696703", "00000000000000000000003b78ce563f89a0ed9414f5aa28ad0d96d6795f9c6376afb1548af603b3eb45c9f8207dee1060cb71c04e80f593060b07d28308d7f4", true],
  [5, "", "eefdea4cdb677750a420fee807eacf21eb9898ae79b9768766e4faa04a2d4a34", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "6cff5c3ba86c69ea4b7376f31a9bcb4f74c1976089b2d9963da2e5543e17776969e89b4c5564d00349106b8497785dd7d1d713a8ae82b32fa79d5f7fc407d39b", false],
  [6, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "fff97bd5755eeea420453a14355235d382f6472f8568a18b2f057a14602975563cc27944640ac607cd107ae10923d9ef7a73c643e166be5ebeafa34b1ac553e2", false],
  [7, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "1fa62e331edbc21c394792d2ab1100a7b432b013df3f6ff4f99fcb33e0e1515f28890b3edb6e7189b630448b515ce4f8622a954cfe545735aaea5134fccdb2bd", false],
  [8, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "6cff5c3ba86c69ea4b7376f31a9bcb4f74c1976089b2d9963da2e5543e177769961764b3aa9b2ffcb6ef947b6887a226e8d7c93e00c5ed0c1834ff0d0c2e6da6", false],
  [9, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "0000000000000000000000000000000000000000000000000000000000000000123dda8328af9c23a94c1feecfd123ba4fb73476f0d594dcb65c6425bd186051", false],
  [10, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "00000000000000000000000000000000000000000000000000000000000000017615fbaf5ae28864013c099742deadb4dba87f11ac6754f93780d5a1837cf197", false],
  [11, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "4a298dacae57395a15d0795ddbfd1dcb564da82b0f269bc70a74f8220429ba1d69e89b4c5564d00349106b8497785dd7d1d713a8ae82b32fa79d5f7fc407d39b", false],
  [12, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "fffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f69e89b4c5564d00349106b8497785dd7d1d713a8ae82b32fa79d5f7fc407d39b", false],
  [13, "", "dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "6cff5c3ba86c69ea4b7376f31a9bcb4f74c1976089b2d9963da2e5543e177769fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141", false],
  [14, "", "fffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc30", "", "243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89", "6cff5c3ba86c69ea4b7376f31a9bcb4f74c1976089b2d9963da2e5543e17776969e89b4c5564d00349106b8497785dd7d1d713a8ae82b32fa79d5f7fc407d39b", false],
  [15, "0340034003400340034003400340034003400340034003400340034003400340", "778caa53b4393ac467774d09497a87224bf9fab6f6e68b23086497324d6fd117", "0000000000000000000000000000000000000000000000000000000000000000", "", "71535db165ecd9fbbc046e5ffaea61186bb6ad436732fccc25291a55895464cf6069ce26bf03466228f19a3a62db8a649f2d560fac652827d1af0574e427ab63", true],
  [16, "0340034003400340034003400340034003400340034003400340034003400340", "778caa53b4393ac467774d09497a87224bf9fab6f6e68b23086497324d6fd117", "0000000000000000000000000000000000000000000000000000000000000000", "11", "08a20a0afef64124649232e0693c583ab1b9934ae63b4c3511f3ae1134c6a303ea3173bfea6683bd101fa5aa5dbc1996fe7cacfc5a577d33ec14564cec2bacbf", true],
  [17, "0340034003400340034003400340034003400340034003400340034003400340", "778caa53b4393ac467774d09497a87224bf9fab6f6e68b23086497324d6fd117", "0000000000000000000000000000000000000000000000000000000000000000", "0102030405060708090a0b0c0d0e0f1011", "5130f39a4059b43bc7cac09a19ece52b5d8699d1a71e3c52da9afdb6b50ac370c4a482b77bf960f8681540e25b6771ece1e5a37fd80e5a51897c5566a97ea5a5", true],
  [18, "0340034003400340034003400340034003400340034003400340034003400340", "778caa53b4393ac467774d09497a87224bf9fab6f6e68b23086497324d6fd117", "0000000000000000000000000000000000000000000000000000000000000000", "99999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999", "403b12b0d8555a344175ea7ec746566303321e5dbfa8be6f091635163eca79a8585ed3e3170807e7c03b720fc54c7b23897fcba0e9d0b4a06894cfd249f22367", true],
];

test('BIP-340 vectors: key derivation, deterministic signing and verification', () => {
  for (const [index, secret, publicKey, aux, message, signature, valid] of BIP340) {
    assert.equal(C.schnorrVerify(signature, bytes(message), publicKey), valid, 'verify vector ' + index);
    if (!secret) continue;
    assert.equal(C.publicKey(secret), publicKey, 'public key vector ' + index);
    assert.equal(C.toHex(C.schnorrSign(bytes(message), secret, bytes(aux))), signature, 'signature vector ' + index);
  }
});

test('SHA-256, HMAC-SHA-256 and HKDF match Node for boundary lengths', () => {
  assert.equal(C.toHex(C.sha256('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(C.toHex(C.sha256('')), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  let seed = 1;
  const pseudo = n => { const out = Buffer.alloc(n); for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) >>> 0; out[i] = seed >>> 24; } return out; };
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 70000]) {
    const data = pseudo(n), key = pseudo(n % 100 + 1);
    assert.equal(hex(C.sha256(new Uint8Array(data))), crypto.createHash('sha256').update(data).digest('hex'), 'sha256 ' + n);
    assert.equal(hex(C.hmacSha256(new Uint8Array(key), new Uint8Array(data))), crypto.createHmac('sha256', key).update(data).digest('hex'), 'hmac ' + n);
    assert.equal(hex(C.hkdf(new Uint8Array(data), new Uint8Array(key), 'info', 80)), Buffer.from(crypto.hkdfSync('sha256', data, key, 'info', 80)).toString('hex'), 'hkdf ' + n);
  }
  // RFC 5869 test case 1.
  assert.equal(hex(C.hkdf(bytes('0b'.repeat(22)), bytes('000102030405060708090a0b0c'), bytes('f0f1f2f3f4f5f6f7f8f9'), 42)),
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865');
});

test('hex, base64 and UTF-8 helpers round-trip and reject malformed input', () => {
  for (const n of [0, 1, 2, 3, 4, 31, 32, 33, 1000]) {
    const data = crypto.randomBytes(n);
    assert.equal(C.toBase64(new Uint8Array(data)), data.toString('base64'));
    assert.equal(hex(C.fromBase64(data.toString('base64'))), data.toString('hex'));
    assert.equal(hex(C.fromHex(data.toString('hex'))), data.toString('hex'));
  }
  for (const bad of ['abc', 'ab=c', '====', 'ab\u00e9=', 'YQ==YQ==', null, 7]) assert.equal(C.fromBase64(bad), null, String(bad));
  for (const bad of ['abc', 'zz', null, {}]) assert.equal(C.fromHex(bad), null, String(bad));
  const text = 'Bank \u00e9\u2603 \ud83c\udfe6 "quoted"';
  assert.equal(C.utf8Decode(C.utf8(text)), text);
  assert.equal(hex(C.utf8Manual(text)), Buffer.from(text, 'utf8').toString('hex'));
  assert.equal(C.utf8DecodeManual(C.utf8Manual(text)), text);
  assert.equal(C.utf8DecodeManual(Uint8Array.of(0xff, 0x41, 0xe2, 0x82)), '\ufffdA\ufffd\ufffd', 'invalid bytes never throw');
});

test('x-only ECDH agrees between both sides and with Node secp256k1', () => {
  for (let i = 0; i < 6; i++) {
    const a = crypto.randomBytes(32).toString('hex'), b = crypto.randomBytes(32).toString('hex');
    const pa = C.publicKey(a), pb = C.publicKey(b);
    const ab = hex(C.sharedSecret(a, pb)), ba = hex(C.sharedSecret(b, pa));
    assert.equal(ab, ba);
    const node = crypto.createECDH('secp256k1');
    node.setPrivateKey(Buffer.from(a, 'hex'));
    // The x-only key stands for either point; the shared x coordinate is the same.
    for (const prefix of ['02', '03']) assert.equal(node.computeSecret(Buffer.from(prefix + pb, 'hex')).toString('hex'), ab);
  }
  assert.throws(() => C.sharedSecret(crypto.randomBytes(32).toString('hex'), 'f'.repeat(64)), /public key/i);
  assert.equal(C.isPublicKey('eefdea4cdb677750a420fee807eacf21eb9898ae79b9768766e4faa04a2d4a34'), false, 'BIP-340 vector 5 key is not on the curve');
  assert.equal(C.isPublicKey('F9308A019258C31049344F85F89D5229B531C845836F99B08601F113BCE036F9'), false, 'upper case is not canonical');
  assert.throws(() => C.publicKey('00'.repeat(32)), /secret key/i);
  assert.throws(() => C.publicKey('ff'.repeat(32)), /secret key/i);
  let calls = 0;
  const secret = C.secretFromRandom(n => { calls++; return new Uint8Array(n).fill(calls === 1 ? 0xff : 0x11); });
  assert.equal(secret, '11'.repeat(32), 'an out-of-range draw is retried');
});

test('relay events: NIP-01 serialisation, id, signature and tamper rejection', () => {
  const secret = '0000000000000000000000000000000000000000000000000000000000000003';
  const template = { created_at: 1765800000, kind: 30078, tags: [['d', '0123456789abcdef'], ['t', 'branchwars-lobby-1']], content: 'Bank "A"\n\u00e9\u2603 <b>&</b>' };
  const event = C.signEvent(template, secret, new Uint8Array(32).fill(7));
  assert.equal(C.serializeEvent(event), '[0,"f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9",1765800000,30078,[["d","0123456789abcdef"],["t","branchwars-lobby-1"]],"Bank \\"A\\"\\n\u00e9\u2603 <b>&</b>"]');
  // Independently computed with Node SHA-256 and signed with @noble/curves.
  assert.equal(event.id, '474e5f8a48e6e2c00dc23dd661fa1aa2c150f90822feb4c94be85f2172e6dd01');
  assert.equal(event.sig, 'c4fd173cf61873e9836da9ff3f74371960f6f157ff35ab8ec23438e411e2ca316bf91a750e81ecddb54552a31af48eb95d7532959a9be697f4e60f4f1f7fbe40');
  assert.equal(C.verifyEvent(event), true);
  assert.equal(C.verifyEvent({ ...event, content: event.content + ' ' }), false, 'content change breaks the id');
  assert.equal(C.verifyEvent({ ...event, tags: [] }), false, 'tag change breaks the id');
  const forged = { ...event, sig: event.sig.slice(0, -2) + (event.sig.endsWith('00') ? '01' : '00') };
  assert.equal(C.verifyEvent(forged), false, 'signature change is rejected');
  assert.equal(C.verifyEvent(forged, false), true, 'id-only check ignores the signature by request');
  const other = C.publicKey('0000000000000000000000000000000000000000000000000000000000000005');
  const moved = { ...event, pubkey: other };
  moved.id = C.eventId(moved);
  assert.equal(C.verifyEvent(moved), false, 'a signature does not move to another author');
  for (const bad of [null, [], { ...event, id: 'x' }, { ...event, kind: -1 }, { ...event, kind: 1.5 }, { ...event, created_at: '1' }, { ...event, tags: [['d', 7]] }, { ...event, tags: [[]] },
    { ...event, tags: Array.from({ length: 40 }, () => ['t', 'x']) }, { ...event, content: 'x'.repeat(70000) }, { ...event, sig: 'zz' }]) assert.equal(C.verifyEvent(bad), false);
});

test('AES-256-GCM round trip; tampered data, wrong AAD and wrong key are rejected', async () => {
  const subtle = crypto.webcrypto.subtle;
  const raw = C.hkdf(C.sharedSecret(crypto.randomBytes(32).toString('hex'), C.publicKey(crypto.randomBytes(32).toString('hex'))), C.utf8('room'), 'test channel');
  const key = await C.aesKey(subtle, raw), iv = new Uint8Array(crypto.randomBytes(12)), aad = C.utf8('branchwars-online/1|room|sender|1');
  const plain = C.utf8(JSON.stringify({ type: 'plan', note: 'x'.repeat(500) }));
  const sealed = await C.aesEncrypt(subtle, key, iv, plain, aad);
  assert.equal(sealed.length, plain.length + 16, 'ciphertext carries a 128-bit tag');
  assert.equal(C.utf8Decode(await C.aesDecrypt(subtle, key, iv, sealed, aad)), C.utf8Decode(plain));
  const flipped = sealed.slice(); flipped[5] ^= 1;
  assert.equal(await C.aesDecrypt(subtle, key, iv, flipped, aad), null);
  assert.equal(await C.aesDecrypt(subtle, key, iv, sealed, C.utf8('branchwars-online/1|room|sender|2')), null, 'sequence is bound');
  assert.equal(await C.aesDecrypt(subtle, await C.aesKey(subtle, new Uint8Array(32)), iv, sealed, aad), null);
  const derived = await C.pbkdf2(subtle, 'ABCD2345', 'salt', 1000, 32);
  assert.equal(hex(derived), crypto.pbkdf2Sync('ABCD2345', 'salt', 1000, 32, 'sha256').toString('hex'));
});
