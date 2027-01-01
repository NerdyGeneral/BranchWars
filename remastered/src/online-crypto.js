
// Online play, part 1 of 4: dependency-free cryptography for the public-relay
// transport. Synchronous SHA-256 / HMAC / HKDF, secp256k1 with BIP-340 Schnorr
// signatures, x-only ECDH, relay event (NIP-01) identity, and thin WebCrypto
// wrappers for AES-256-GCM and PBKDF2. Nothing here touches the DOM, storage,
// timers or the simulation; every function is pure apart from the WebCrypto
// calls, which take the `subtle` object as an argument so tests can inject it.
// The BigInt curve arithmetic is not constant time: keys are per-room and
// short-lived, and no long-term secret is ever handled by this module.
const OnlineCrypto=(()=>{
 const HEX='0123456789abcdef',B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 const B64_INDEX=new Int16Array(128).fill(-1);for(let i=0;i<64;i++)B64_INDEX[B64.charCodeAt(i)]=i;
 function isBytes(x){return x instanceof Uint8Array||!!x&&typeof x==='object'&&Object.prototype.toString.call(x)==='[object Uint8Array]'}
 function toHex(bytes){let out='';for(let i=0;i<bytes.length;i++)out+=HEX[bytes[i]>>4]+HEX[bytes[i]&15];return out}
 // Returns null for anything that is not an even-length hexadecimal string.
 function fromHex(hex){
  if(typeof hex!=='string'||hex.length%2||/[^0-9a-fA-F]/.test(hex))return null;
  const out=new Uint8Array(hex.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(hex.substr(i*2,2),16);return out;
 }
 function toBase64(bytes){
  let out='';const n=bytes.length;
  for(let i=0;i<n;i+=3){
   const a=bytes[i],b=i+1<n?bytes[i+1]:0,c=i+2<n?bytes[i+2]:0;
   out+=B64[a>>2]+B64[(a&3)<<4|b>>4]+(i+1<n?B64[(b&15)<<2|c>>6]:'=')+(i+2<n?B64[c&63]:'=');
  }
  return out;
 }
 // Strict canonical base64; returns null on any malformed input.
 function fromBase64(text){
  if(typeof text!=='string'||text.length%4)return null;
  let pad=0;if(text.endsWith('=='))pad=2;else if(text.endsWith('='))pad=1;
  const n=text.length/4*3-pad;if(n<0)return null;
  const out=new Uint8Array(n);let o=0;
  for(let i=0;i<text.length;i+=4){
   const last=i+4===text.length,v=[0,0,0,0];
   for(let j=0;j<4;j++){
    const code=text.charCodeAt(i+j);
    if(last&&j>=4-pad){if(code!==61)return null;continue}
    const d=code<128?B64_INDEX[code]:-1;if(d<0)return null;v[j]=d;
   }
   const word=v[0]<<18|v[1]<<12|v[2]<<6|v[3];
   if(o<n)out[o++]=word>>16&255;if(o<n)out[o++]=word>>8&255;if(o<n)out[o++]=word&255;
  }
  return out;
 }
 function utf8Manual(text){
  const out=[];
  for(let i=0;i<text.length;i++){
   let c=text.charCodeAt(i);
   if(c>=0xd800&&c<0xdc00&&i+1<text.length){const d=text.charCodeAt(i+1);if(d>=0xdc00&&d<0xe000){c=0x10000+((c-0xd800)<<10)+(d-0xdc00);i++}}
   if(c>=0xd800&&c<0xe000)c=0xfffd;
   if(c<0x80)out.push(c);
   else if(c<0x800)out.push(0xc0|c>>6,0x80|c&63);
   else if(c<0x10000)out.push(0xe0|c>>12,0x80|c>>6&63,0x80|c&63);
   else out.push(0xf0|c>>18,0x80|c>>12&63,0x80|c>>6&63,0x80|c&63);
  }
  return Uint8Array.from(out);
 }
 function utf8(text){text=String(text);return typeof TextEncoder==='function'?new TextEncoder().encode(text):utf8Manual(text)}
 function utf8DecodeManual(bytes){
  let out='',chunk=[];
  const push=c=>{if(c>=0x10000){c-=0x10000;chunk.push(0xd800+(c>>10),0xdc00+(c&1023))}else chunk.push(c);if(chunk.length>8000){out+=String.fromCharCode.apply(null,chunk);chunk=[]}};
  for(let i=0;i<bytes.length;){
   const b=bytes[i++];
   if(b<0x80){push(b);continue}
   const need=b>=0xf0&&b<0xf5?3:b>=0xe0?2:b>=0xc2&&b<0xe0?1:-1;
   if(need<0||b>=0xf5){push(0xfffd);continue}
   let c=need===3?b&7:need===2?b&15:b&31,ok=i+need<=bytes.length;
   for(let j=0;ok&&j<need;j++){const d=bytes[i+j];if((d&0xc0)!==0x80)ok=false;else c=c<<6|d&63}
   if(!ok||need===2&&(c<0x800||c>=0xd800&&c<0xe000)||need===3&&(c<0x10000||c>0x10ffff)){push(0xfffd);continue}
   i+=need;push(c);
  }
  return out+String.fromCharCode.apply(null,chunk);
 }
 function utf8Decode(bytes){return typeof TextDecoder==='function'?new TextDecoder().decode(bytes):utf8DecodeManual(bytes)}
 function concat(...parts){
  let n=0;for(const p of parts)n+=p.length;
  const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out;
 }
 function equalBytes(a,b){if(!a||!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0}

 // ---- SHA-256 (FIPS 180-4), HMAC (RFC 2104), HKDF (RFC 5869) ----
 const K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
 function sha256(data){
  if(typeof data==='string')data=utf8(data);
  const n=data.length,total=(n+9+63>>6)<<6,m=new Uint8Array(total);m.set(data);m[n]=0x80;
  const bits=n*8;m[total-5]=Math.floor(bits/0x100000000)&255;m[total-4]=bits>>>24;m[total-3]=bits>>>16&255;m[total-2]=bits>>>8&255;m[total-1]=bits&255;
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
  const w=new Uint32Array(64);
  for(let p=0;p<total;p+=64){
   for(let i=0;i<16;i++){const j=p+i*4;w[i]=(m[j]<<24|m[j+1]<<16|m[j+2]<<8|m[j+3])>>>0}
   for(let i=16;i<64;i++){
    const x=w[i-15],y=w[i-2];
    w[i]=(w[i-16]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+w[i-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10))>>>0;
   }
   let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
   for(let i=0;i<64;i++){
    const t1=(h+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+w[i])>>>0;
    const t2=(((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c))>>>0;
    h=g;g=f;f=e;e=d+t1>>>0;d=c;c=b;b=a;a=t1+t2>>>0;
   }
   h0=h0+a>>>0;h1=h1+b>>>0;h2=h2+c>>>0;h3=h3+d>>>0;h4=h4+e>>>0;h5=h5+f>>>0;h6=h6+g>>>0;h7=h7+h>>>0;
  }
  const out=new Uint8Array(32);
  [h0,h1,h2,h3,h4,h5,h6,h7].forEach((v,i)=>{out[i*4]=v>>>24;out[i*4+1]=v>>>16&255;out[i*4+2]=v>>>8&255;out[i*4+3]=v&255});
  return out;
 }
 function hmacSha256(key,data){
  if(key.length>64)key=sha256(key);
  const inner=new Uint8Array(64).fill(0x36),outer=new Uint8Array(64).fill(0x5c);
  for(let i=0;i<key.length;i++){inner[i]^=key[i];outer[i]^=key[i]}
  return sha256(concat(outer,sha256(concat(inner,data))));
 }
 function hkdf(ikm,salt,info,length=32){
  if(typeof info==='string')info=utf8(info);
  if(typeof salt==='string')salt=utf8(salt);
  if(!(length>0&&length<=255*32))throw Error('Invalid derived key length.');
  const prk=hmacSha256(salt&&salt.length?salt:new Uint8Array(32),ikm),out=new Uint8Array(length);
  let previous=new Uint8Array(0);
  for(let i=1,o=0;o<length;i++){previous=hmacSha256(prk,concat(previous,info,Uint8Array.of(i)));out.set(previous.subarray(0,Math.min(32,length-o)),o);o+=32}
  return out;
 }

 // ---- secp256k1 (y^2 = x^3 + 7 over F_p), Jacobian coordinates ----
 const P=0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn,N=0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
 const GX=0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,GY=0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;
 const mod=(a,m=P)=>{const r=a%m;return r<0n?r+m:r};
 function powMod(base,exp,m){let r=1n;base=mod(base,m);while(exp>0n){if(exp&1n)r=r*base%m;base=base*base%m;exp>>=1n}return r}
 function invert(a,m=P){
  a=mod(a,m);if(a===0n)throw Error('No modular inverse.');
  let r0=m,r1=a,t0=0n,t1=1n;
  while(r1!==0n){const q=r0/r1;[r0,r1]=[r1,r0-q*r1];[t0,t1]=[t1,t0-q*t1]}
  return mod(t0,m);
 }
 const bytesToBig=b=>{const h=toHex(b);return h?BigInt('0x'+h):0n};
 const bigToBytes=n=>fromHex(n.toString(16).padStart(64,'0'));
 const ZERO={x:0n,y:1n,z:0n};
 function double(p){
  if(p.z===0n||p.y===0n)return ZERO;
  const a=p.x*p.x%P,b=p.y*p.y%P,c=b*b%P,t=p.x+b,d=mod(2n*(t*t-a-c)),e=3n*a%P,x=mod(e*e-2n*d);
  return{x,y:mod(e*(d-x)-8n*c),z:2n*p.y*p.z%P};
 }
 function add(p,q){
  if(p.z===0n)return q;if(q.z===0n)return p;
  const z1=p.z*p.z%P,z2=q.z*q.z%P,u1=p.x*z2%P,u2=q.x*z1%P,s1=p.y*z2%P*q.z%P,s2=q.y*z1%P*p.z%P;
  if(u1===u2)return s1===s2?double(p):ZERO;
  const h=mod(u2-u1),r=mod(s2-s1),h2=h*h%P,h3=h2*h%P,v=u1*h2%P,x=mod(r*r-h3-2n*v);
  return{x,y:mod(r*(v-x)-s1*h3),z:h*p.z%P*q.z%P};
 }
 function toAffine(p){
  if(p.z===0n)return null;
  const zi=invert(p.z),z2=zi*zi%P;return{x:p.x*z2%P,y:p.y*z2%P*zi%P};
 }
 function multiply(point,k){
  let result=ZERO,addend={x:point.x,y:point.y,z:1n};
  for(;k>0n;k>>=1n){if(k&1n)result=add(result,addend);addend=double(addend)}
  return result;
 }
 // Powers of two of the generator, built on first use: fixed-base multiplication
 // then needs additions only.
 let basePowers=null;
 function multiplyBase(k){
  if(!basePowers){basePowers=[];let p={x:GX,y:GY,z:1n};for(let i=0;i<256;i++){const a=toAffine(p);basePowers.push({x:a.x,y:a.y,z:1n});p=double(p)}}
  let result=ZERO;
  for(let i=0;k>0n;k>>=1n,i++)if(k&1n)result=add(result,basePowers[i]);
  return result;
 }
 // BIP-340 lift_x: the curve point with this x coordinate and an even y.
 function liftX(x){
  if(x<=0n||x>=P)return null;
  const c=mod(x*x%P*x+7n),y=powMod(c,(P+1n)/4n,P);
  if(y*y%P!==c)return null;
  return{x,y:y&1n?P-y:y};
 }
 function secretScalar(secret){
  const bytes=typeof secret==='string'?fromHex(secret):secret;
  if(!bytes||bytes.length!==32)throw Error('Invalid secret key.');
  const d=bytesToBig(bytes);if(d===0n||d>=N)throw Error('Invalid secret key.');
  return d;
 }
 function publicKey(secret){return toHex(bigToBytes(toAffine(multiplyBase(secretScalar(secret))).x))}
 function isPublicKey(hex){
  if(typeof hex!=='string'||!/^[0-9a-f]{64}$/.test(hex))return false;
  return !!liftX(BigInt('0x'+hex));
 }
 function taggedHash(tag,...parts){const t=sha256(utf8(tag));return sha256(concat(t,t,...parts))}
 function schnorrSign(message,secret,aux){
  if(!isBytes(message))throw Error('Message must be bytes.');
  if(!isBytes(aux)||aux.length!==32)throw Error('Signing needs 32 auxiliary random bytes.');
  const d0=secretScalar(secret),point=toAffine(multiplyBase(d0)),d=point.y&1n?N-d0:d0,px=bigToBytes(point.x);
  const mask=taggedHash('BIP0340/aux',aux),t=bigToBytes(d);for(let i=0;i<32;i++)t[i]^=mask[i];
  const k0=mod(bytesToBig(taggedHash('BIP0340/nonce',t,px,message)),N);if(k0===0n)throw Error('Signing failed.');
  const r=toAffine(multiplyBase(k0)),k=r.y&1n?N-k0:k0,rx=bigToBytes(r.x);
  const e=mod(bytesToBig(taggedHash('BIP0340/challenge',rx,px,message)),N),sig=concat(rx,bigToBytes(mod(k+e*d,N)));
  if(!schnorrVerify(sig,message,px))throw Error('Signing failed.');
  return sig;
 }
 function schnorrVerify(signature,message,publicKeyBytes){
  try{
   if(typeof signature==='string')signature=fromHex(signature);
   if(typeof publicKeyBytes==='string')publicKeyBytes=fromHex(publicKeyBytes);
   if(!signature||signature.length!==64||!publicKeyBytes||publicKeyBytes.length!==32||!isBytes(message))return false;
   const point=liftX(bytesToBig(publicKeyBytes));if(!point)return false;
   const r=bytesToBig(signature.subarray(0,32)),s=bytesToBig(signature.subarray(32));
   if(r>=P||s>=N)return false;
   const e=mod(bytesToBig(taggedHash('BIP0340/challenge',signature.subarray(0,32),publicKeyBytes,message)),N);
   const R=toAffine(add(multiplyBase(s),multiply({x:point.x,y:P-point.y},e)));
   return !!R&&!(R.y&1n)&&R.x===r;
  }catch(e){return false}
 }
 // x-only Diffie-Hellman: a point and its negation share an x coordinate, so the two sides agree
 // whatever the parity of either key. Returns 32 bytes, or throws for a bad key.
 function sharedSecret(secret,peerPublicKey){
  if(!isPublicKey(peerPublicKey))throw Error('Invalid public key.');
  const point=toAffine(multiply(liftX(BigInt('0x'+peerPublicKey)),secretScalar(secret)));
  if(!point)throw Error('Invalid shared secret.');
  return bigToBytes(point.x);
 }
 // A uniformly random valid secret key from 32 random bytes (retry is ~2^-128).
 function secretFromRandom(random){
  for(let i=0;i<8;i++){const bytes=random(32);const d=bytesToBig(bytes);if(d>0n&&d<N)return toHex(bytes)}
  throw Error('Random source failed.');
 }

 // ---- Relay events (NIP-01) ----
 function serializeEvent(event){return JSON.stringify([0,event.pubkey,event.created_at,event.kind,event.tags,event.content])}
 function eventId(event){return toHex(sha256(utf8(serializeEvent(event))))}
 function wellFormedEvent(event,maxContent=65536){
  if(!event||typeof event!=='object'||Array.isArray(event))return false;
  if(typeof event.id!=='string'||!/^[0-9a-f]{64}$/.test(event.id)||typeof event.pubkey!=='string'||!/^[0-9a-f]{64}$/.test(event.pubkey))return false;
  if(typeof event.sig!=='string'||!/^[0-9a-f]{128}$/.test(event.sig))return false;
  if(!Number.isSafeInteger(event.kind)||event.kind<0||event.kind>65535||!Number.isSafeInteger(event.created_at)||event.created_at<0)return false;
  if(typeof event.content!=='string'||event.content.length>maxContent)return false;
  if(!Array.isArray(event.tags)||event.tags.length>32)return false;
  for(const tag of event.tags){
   if(!Array.isArray(tag)||!tag.length||tag.length>8)return false;
   for(const part of tag)if(typeof part!=='string'||part.length>256)return false;
  }
  return true;
 }
 function signEvent(template,secret,aux){
  const event={pubkey:publicKey(secret),created_at:template.created_at,kind:template.kind,tags:template.tags||[],content:template.content||''};
  event.id=eventId(event);event.sig=toHex(schnorrSign(fromHex(event.id),secret,aux));
  return event;
 }
 // checkSignature:false still proves the id matches the content; callers that
 // authenticate the payload another way (AEAD) may skip the curve arithmetic.
 function verifyEvent(event,checkSignature=true,maxContent){
  if(!wellFormedEvent(event,maxContent)||eventId(event)!==event.id)return false;
  return !checkSignature||schnorrVerify(event.sig,fromHex(event.id),event.pubkey);
 }

 // ---- WebCrypto wrappers ----
 async function aesKey(subtle,raw){return subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt'])}
 async function aesEncrypt(subtle,key,iv,plain,aad){
  return new Uint8Array(await subtle.encrypt({name:'AES-GCM',iv,additionalData:aad||new Uint8Array(0),tagLength:128},key,plain));
 }
 // Resolves null instead of throwing when authentication fails.
 async function aesDecrypt(subtle,key,iv,sealed,aad){
  try{return new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv,additionalData:aad||new Uint8Array(0),tagLength:128},key,sealed))}catch(e){return null}
 }
 async function pbkdf2(subtle,secret,salt,iterations,length=32){
  const key=await subtle.importKey('raw',utf8(secret),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({name:'PBKDF2',salt:utf8(salt),iterations,hash:'SHA-256'},key,length*8));
 }
 return{toHex,fromHex,toBase64,fromBase64,utf8,utf8Decode,utf8Manual,utf8DecodeManual,concat,equalBytes,sha256,hmacSha256,hkdf,
  publicKey,isPublicKey,schnorrSign,schnorrVerify,sharedSecret,secretFromRandom,serializeEvent,eventId,wellFormedEvent,signEvent,verifyEvent,
  aesKey,aesEncrypt,aesDecrypt,pbkdf2};
})();
globalThis.OnlineCrypto=OnlineCrypto;
