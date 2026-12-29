/* Direct play codes. Keep every SDP field, including unknown extensions, in
   its original order. The browser still interprets the entire description.
   This codec is for peer connections only. Hosted room tickets stay BW4. */
(function(root){
'use strict';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const prefix='BWD1.',maxSize=65536,tagBytes=8;
const invalid=()=>{throw Error('Incomplete or damaged Direct code. Copy the full invite or reply and paste it again.')};
const versionError=()=>{throw Error('These Direct codes use different versions. Open the same Branch Wars build on both devices and make a new invite.')};

function base64(data){
  let text='';
  for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(text);
}
const printable=data=>base64(data).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function bytes(text,legacy=false){
  let raw;
  try{raw=atob(legacy?text:text.replaceAll('-','+').replaceAll('_','/'))}catch{invalid()}
  const data=Uint8Array.from(raw,c=>c.charCodeAt(0));
  if(!legacy&&printable(data)!==text)invalid();
  return data;
}

// A complete gathering pass can still produce no network route. A port on
// the media line alone (often the placeholder 9) is not an ICE candidate.
function usable(line){
  if(!line.startsWith('a=candidate:'))return false;
  const [id,component,protocol,priority,host,port,typ,kind]=line.slice(12).split(/\s+/);
  if(!id||component!=='1'||!/^(udp|tcp)$/i.test(protocol)||!host||typ!=='typ'||
     !/^(host|srflx|prflx|relay)$/.test(kind)||!/^\d{1,10}$/.test(priority)||Number(priority)>0xffffffff||
     !/^\d{1,5}$/.test(port)||+port<1||+port>65535)return false;
  if(host.includes(':')){
    try{return new URL('http://['+host+']/').hostname!=='[::]'}catch{return false}
  }
  if(/^[\d.]+$/.test(host)){
    const parts=host.split('.');
    return parts.length===4&&parts.every(v=>/^\d{1,3}$/.test(v)&&+v<=255)&&parts.some(v=>+v);
  }
  return /^(?:[A-Za-z0-9_-]+\.)+[A-Za-z][A-Za-z0-9-]*\.?$/.test(host);
}
function validate(sdp){
  if(typeof sdp!=='string'||sdp.length>maxSize||!/^v=0\r?\n/.test(sdp)||
     /[\x00-\x08\x0b\x0c\x0e-\x1f]|\r(?!\n)/.test(sdp)||encoder.encode(sdp).length>maxSize)invalid();
  const lines=sdp.split(/\r?\n/);
  const media=lines.filter(x=>x.startsWith('m='));
  if(media.length!==1||!/^m=application [1-9]\d* \S*SCTP \S+/i.test(media[0])||
     !/^a=ice-ufrag:\S+/m.test(sdp)||!/^a=ice-pwd:\S+/m.test(sdp)||!/^a=fingerprint:\S+ \S+/m.test(sdp))invalid();
  if(!lines.some(usable)){
    const error=Error('No usable network route for Direct play. Try another browser on the same network or use a hosted room.');
    error.route=true;
    throw error;
  }
}

// BWD1 has a fixed dictionary. Low bytes retain ASCII verbatim. High bytes
// replace common phrases, pairs of digits in long session IDs and ICE
// priorities, a fingerprint or a browser's .local address.
// Never discard candidates or reconstruct the connection from defaults.
const phrases=[
  'v=0\no=- ', ' 2 IN IP4 127.0.0.1\ns=-\nt=0 0\na=group:BUNDLE 0\n',
  'a=extmap-allow-mixed\n','a=msid-semantic: WMS\n',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\nc=IN IP4 0.0.0.0\n',
  'm=application ',' UDP/DTLS/SCTP webrtc-datachannel\nc=IN IP4 ',
  'a=ice-ufrag:', '\na=ice-pwd:', '\na=ice-options:trickle\n',
  'a=setup:actpass\n','a=setup:active\n','a=setup:passive\n',
  'a=mid:0\na=sctp-port:5000\na=max-message-size:262144\n',
  'a=mid:', '\na=sctp-port:5000\na=max-message-size:',
  'a=candidate:', ' 1 udp ', ' 1 UDP ', ' 1 tcp ', ' 1 TCP ',
  ' typ host generation 0 network-cost 999\n',' typ host generation 0\n',
  ' typ host generation 0 ufrag ',' typ host tcptype passive generation 0',
  ' network-id ', ' network-cost ', ' typ host', 'a=end-of-candidates\n',
  ' IN IP4 127.0.0.1\ns=-\nt=0 0\n','a=group:BUNDLE '
];
const pairs=192,fingerprint=254,localName=255;
const fields=/a=fingerprint:sha-256 (?:[A-F0-9]{2}:){31}[A-F0-9]{2}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.local|(?:\d\d){4,10}/g;
function compress(sdp){
  let text=sdp.replaceAll('\r\n','\n');
  if(/[^\x00-\x7f]/.test(text)||(sdp.includes('\r')&&text.replaceAll('\n','\r\n')!==sdp))return null;
  phrases.forEach((word,i)=>{text=text.replaceAll(word,String.fromCharCode(128+i))});
  text=text.replace(fields,field=>{
    if(/^\d+$/.test(field))return String.fromCharCode(pairs+field.length/2,...field.match(/../g).map(Number));
    const isName=field.endsWith('.local');
    const hex=isName?field.slice(0,-6).replaceAll('-',''):field.slice(-95).replaceAll(':','');
    return String.fromCharCode(isName?localName:fingerprint,...hex.match(/../g).map(pair=>parseInt(pair,16)));
  });
  return Uint8Array.from(text,c=>c.charCodeAt(0));
}
function expand(data,crlf){
  let text='';
  for(let i=0;i<data.length;){
    const n=data[i++];
    if(n<128)text+=String.fromCharCode(n);
    else if(n>=pairs+4&&n<=pairs+10){
      const end=i+n-pairs;
      if(end>data.length)invalid();
      while(i<end){
        if(data[i]>99)invalid();
        text+=String(data[i++]).padStart(2,'0');
      }
    }else if(n===fingerprint||n===localName){
      const end=i+(n===fingerprint?32:16);
      if(end>data.length)invalid();
      const hex=Array.from(data.subarray(i,end),x=>x.toString(16).padStart(2,'0'));
      if(n===fingerprint)text+='a=fingerprint:sha-256 '+hex.join(':').toUpperCase();
      else text+=[hex.slice(0,4),hex.slice(4,6),hex.slice(6,8),hex.slice(8,10),hex.slice(10)].map(a=>a.join('')).join('-')+'.local';
      i=end;
    }else{
      const word=phrases[n-128];
      if(!word)invalid();
      text+=word;
    }
    if(text.length>maxSize)invalid();
  }
  return crlf?text.replaceAll('\n','\r\n'):text;
}

// Adler-32 detects accidental editing in transit. Neither this nor the
// invitation reference authenticates the person holding a code.
function checksum(data){
  let a=1,b=0;
  for(const x of data){a=(a+x)%65521;b=(b+a)%65521}
  return b*65536+a;
}
function readLegacy(body){
  let old;
  try{old=JSON.parse(decoder.decode(bytes(body,true)))}catch{invalid()}
  if(old?.mode!=='peer')throw Error('This is a room invitation. Choose the matching room mode or ask for a Direct invite.');
  return {type:old.type,sdp:old.sdp,tag:'legacy'};
}

// Header flags: bit 0 reply, bit 1 verbatim UTF-8, bit 2 restore CRLF.
// The host reads the tag back from its own offer and checks it on reply.
async function pack(type,sdp,replyTo=''){
  if(type!=='offer'&&type!=='answer')invalid();
  validate(sdp);
  if(type==='answer'&&replyTo==='legacy')
    return 'BW4.'+base64(encoder.encode(JSON.stringify({mode:'peer',type,sdp})));
  if(type==='answer'&&!/^[A-Za-z0-9_-]{11}$/.test(replyTo))invalid();
  const tag=type==='offer'?root.crypto.getRandomValues(new Uint8Array(tagBytes)):bytes(replyTo);
  const compact=compress(sdp),payload=compact||encoder.encode(sdp);
  const data=new Uint8Array(1+tagBytes+payload.length+4);
  data[0]=(type==='answer'?1:0)|(compact?sdp.includes('\r')?4:0:2);
  data.set(tag,1);
  data.set(payload,1+tagBytes);
  new DataView(data.buffer).setUint32(data.length-4,checksum(data.subarray(0,-4)));
  return prefix+printable(data);
}
function readCurrent(body){
  const data=bytes(body),flags=data[0];
  if(data.length<=1+tagBytes+4||data.length>maxSize+tagBytes+5||flags>5||
     new DataView(data.buffer).getUint32(data.length-4)!==checksum(data.subarray(0,-4)))invalid();
  const tag=printable(data.subarray(1,1+tagBytes)),payload=data.subarray(1+tagBytes,-4);
  let sdp;
  try{sdp=flags&2?decoder.decode(payload):expand(payload,flags&4)}catch{invalid()}
  return {type:flags&1?'answer':'offer',sdp,tag};
}
async function unpack(code,expectedType,expectedTag=''){
  if(typeof code!=='string'||code.length>maxSize*2)invalid();
  const clean=code.replace(/[\s\u200B\u2060]/g,'');
  let value;
  if(clean.startsWith(prefix))value=readCurrent(clean.slice(prefix.length));
  else if(clean.startsWith('BW4.'))value=readLegacy(clean.slice(4));
  else if(/^BWD?\d+\./.test(clean))versionError();
  else invalid();
  if(value.type!=='offer'&&value.type!=='answer')invalid();
  if(value.type!==expectedType)throw Error(expectedType==='answer'
    ?'That is an invite. Paste the reply code from your opponent.'
    :'That is a reply. Paste the invite code from your host.');
  if(expectedTag&&value.tag!==expectedTag){
    if(value.tag==='legacy'||expectedTag==='legacy')versionError();
    throw Error('This reply belongs to an older or different invite. Send the latest invite and ask for a fresh reply.');
  }
  validate(value.sdp);
  return value;
}
root.DirectCode={pack,unpack};
})(globalThis);
