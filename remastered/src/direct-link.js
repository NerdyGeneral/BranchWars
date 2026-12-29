/* The host remains authoritative. Only the private seat packet, submitted
 * order, chat and presence travel over this ordered WebRTC channel. */
(function(root){
'use strict';
const pause=ms=>new Promise(done=>setTimeout(done,ms));
function create({host,encode,decode,onOpen,onClose,onPacket,onStatus,onError,expectedGame}){
  let current,pending,retiring,pulse,stopped=false;
  const connected=()=>current?.channel?.readyState==='open';
  function health(){
    if(!connected())return 'Reconnect';
    if(current.pc.connectionState==='disconnected')return 'Unsteady';
    if(current.away)return 'Away';
    if(!current.legacy&&Date.now()-current.seen>15000)return host?'Guest quiet':'Host busy';
    return 'Connected';
  }
  function dispose(link){
    if(!link)return;
    clearTimeout(link.grace);
    try{link.channel?.close()}catch{}
    link.pc.close();
  }
  function retire(){
    const old=retiring;
    retiring=null;
    dispose(old);
  }
  function cancel(){
    const old=pending;
    pending=null;
    dispose(old);
  }
  function drop(link){
    if(link===pending){
      cancel();
      if(!stopped)onError('Connection failed. Exchange a new invite or use a hosted room.');
    }else if(link===current){
      current=null;
      retire();
      clearInterval(pulse);
      dispose(link);
      if(!stopped)onClose();
    }
  }
  function send(message){
    if(!connected())return false;
    const link=current,ch=link.channel,encoded=encode(message);
    // Serialize chunks per connection so an old blocked send cannot delay a replacement.
    link.queue=link.queue.then(async()=>{
      for(let i=0;i<encoded.length;i+=12000){
        while(current===link&&connected()&&ch.bufferedAmount>256000)await pause(25);
        if(current!==link||!connected())return;
        ch.send((i+12000>=encoded.length?'!':'+')+encoded.slice(i,i+12000));
      }
    }).catch(()=>drop(link));
    return true;
  }
  function presence(){
    if(connected()&&!current.legacy&&current.channel.bufferedAmount<256000)send({presence:document.hidden?'away':'here'});
    onStatus();
  }
  function activate(link){
    if(stopped||pending!==link||link.channel.readyState!=='open')return;
    const old=current;
    current=link;pending=null;
    link.seen=Date.now();
    retire();
    if(host&&old){
      // Wait for the guest to accept the new seat packet before closing its
      // old channel. Closing on the host's open event races the guest's first
      // packet and can report a false disconnect during live replacement.
      retiring=old;
      clearTimeout(old.grace);
      old.grace=setTimeout(retire,15000);
    }else dispose(old);
    clearInterval(pulse);
    pulse=setInterval(presence,5000);
    onOpen();
    presence();
  }
  function wire(link,ch){
    if(link!==pending||link.channel){ch.close();return}
    link.channel=ch;
    let frame='';
    // The guest keeps the old link until the host identifies the expected campaign.
    ch.onopen=()=>{if(host)activate(link)};
    ch.onclose=()=>drop(link);
    ch.onerror=()=>drop(link);
    ch.onmessage=e=>{
      if(stopped||(link!==pending&&link!==current))return;
      try{
        if(typeof e.data!=='string'||!['!','+'].includes(e.data[0]))return;
        frame+=e.data.slice(1);
        if(frame.length>(host?1024*1024:32*1024*1024))throw Error('Oversized peer packet.');
        if(e.data[0]!== '!')return;
        const raw=frame;frame='';
        const message=decode(raw);
        if(!message||typeof message!=='object')return;
        if(link===pending){
          if(host||!message.packet)return;
          const p=message.packet;
          if(p.pid!=='p1'||p.game?.privateSeat!=='p1'||p.game.opts?.mode!=='peer'||!expectedGame(p)){
            cancel();
            onError('This invite belongs to a different campaign or an older month. Ask the host for the current invite.');
            return;
          }
          activate(link);
        }
        link.seen=Date.now();
        if(retiring)retire();
        if(message.presence){
          link.away=message.presence==='away';
          onStatus();return;
        }
        link.inbox=link.inbox.then(()=>{if(link===current)return onPacket(message)}).catch(err=>{
          if(link!==current)return;
          if(host)send({error:err.message});
          else onError(err.message);
        });
      }catch{frame='';drop(link)}
    };
  }
  function begin(legacy=false){
    if(stopped)throw Error('This connection has closed.');
    if(!root.RTCPeerConnection)throw Error('This browser cannot start Direct. Try a hosted room.');
    cancel();
    const pc=new RTCPeerConnection({iceServers:[]});
    const link=pending={pc,queue:Promise.resolve(),inbox:Promise.resolve(),legacy};
    pc.ondatachannel=e=>wire(link,e.channel);
    pc.onconnectionstatechange=()=>{
      if(link!==pending&&link!==current)return;
      clearTimeout(link.grace);
      if(['failed','closed'].includes(pc.connectionState))return drop(link);
      if(pc.connectionState==='disconnected')link.grace=setTimeout(()=>drop(link),15000);
      onStatus();
    };
    if(host)wire(link,pc.createDataChannel('bw4'));
    return link;
  }
  function check(link){
    if(stopped||pending!==link)throw Error('This code was replaced. Use the current invite.');
  }
  async function describe(link,type,replyTo){
    const pc=link.pc;
    await pc.setLocalDescription(type==='offer'?await pc.createOffer():await pc.createAnswer());
    for(let n=0;n<60&&pc.iceGatheringState!=='complete';n++){check(link);await pause(100)}
    check(link);
    const code=await DirectCode.pack(type,pc.localDescription.sdp,replyTo);
    check(link);
    return code;
  }
  async function offer(){
    const link=begin();
    try{
      const code=await describe(link,'offer');
      link.tag=(await DirectCode.unpack(code,'offer')).tag;
      check(link);
      return code;
    }catch(e){if(link===pending)cancel();throw e}
  }
  async function reply(code){
    const before=pending;
    const invite=await DirectCode.unpack(code,'offer');
    if(stopped||before!==pending)throw Error('The invite changed. Try the latest code.');
    const link=begin(invite.tag==='legacy');
    try{
      await link.pc.setRemoteDescription({type:'offer',sdp:invite.sdp});
      return await describe(link,'answer',invite.tag);
    }catch(e){if(link===pending)cancel();throw e}
  }
  async function accept(code){
    const link=pending;
    if(!link?.tag||link.accepted)throw Error('Make a new invite first.');
    const answer=await DirectCode.unpack(code,'answer',link.tag);
    check(link);
    await link.pc.setRemoteDescription({type:'answer',sdp:answer.sdp});
    link.accepted=true;
  }
  document.addEventListener('visibilitychange',presence);
  return {offer,reply,accept,send,connected,health,cancel,legacy:()=>!!current?.legacy,
    stop(){
      stopped=true;
      document.removeEventListener('visibilitychange',presence);
      clearInterval(pulse);cancel();retire();
      const old=current;current=null;dispose(old);
    }};
}
root.DirectLink={create};
})(globalThis);
