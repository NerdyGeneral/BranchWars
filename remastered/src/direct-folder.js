/* Optional, trusted-folder signalling only. The browsers still need a direct
 * connection. Each side writes one small file, never a bank view or orders. */
(function(root){
'use strict';
const protocol='BranchWars.Direct/1', maxBytes=64*1024;
const filename=role=>'BranchWars-Direct-'+role+'.json';
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const available=()=>root.isSecureContext!==false&&typeof root.showDirectoryPicker==='function';
async function choose(){
  if(!available())throw Error('Use private codes. This browser cannot open a shared folder.');
  return root.showDirectoryPicker({id:'branch-wars-direct',mode:'readwrite'});
}

// Do not replace unrelated files, even if someone picks the wrong directory.
class FolderError extends Error {}
async function read(file,role){
  const blob=await file.getFile();
  if(!blob.size)return null;
  let record;
  if(blob.size<=maxBytes){
    const text=await blob.text();
    try{record=JSON.parse(text);}catch{}
  }
  if(record?.protocol!==protocol||record.role!==role)
    throw new FolderError('Choose a dedicated folder. An existing file conflicts with Direct play.');
  return record;
}
async function receive(dir,role){
  try{
    const record=await read(await dir.getFileHandle(filename(role),{create:false}),role);
    return validId(record?.id)?record:null;
  }catch(error){
    if(error.name==='NotFoundError')return null;
    throw error;
  }
}
async function publish(dir,role,data,live){
  const text=JSON.stringify({protocol,role,...data});
  if(new TextEncoder().encode(text).length>maxBytes)throw new FolderError('This invitation is too large. Try private codes.');
  const file=await dir.getFileHandle(filename(role),{create:true});
  await read(file,role);
  if(!live())return;
  const writer=await file.createWritable();
  try{
    if(live())await writer.write(text);
    if(live())await writer.close();
    else await writer.abort();
  }catch(error){
    try{await writer.abort();}catch{}
    throw error;
  }
}

// Each attempt starts with a fresh host challenge, then a guest acknowledgement.
// The invite and reply must name both fresh IDs. An abandoned file (including
// one left by a browser reload) can never complete the next handshake.
function start(dir,role,callbacks){
  if(!dir?.getFileHandle||!['host','guest'].includes(role))throw Error('Choose a Direct role and a shared folder.');
  const host=role==='host', other=host?'guest':'host';
  let timer,working=false,stopped=false,last='',generation=0;
  let state;
  function note(text){
    if(!stopped&&text!==last){last=text;callbacks.status(text);}
  }
  function reset(){
    state={id:nonce(),peer:'',phase:'new',deadline:0};
  }
  async function step(live){
    if(callbacks.connected()){
      if(state?.phase==='connected')return;
      // Retire our private code after use. A live game never polls the folder.
      if(state&&state.phase!=='new'){
        try{await publish(dir,role,{},live);}catch{} // The direct connection is already working.
      }
      if(!live())return;
      state={phase:'connected'};
      note('Connected. This folder will reconnect you if the link drops.');
      return;
    }
    if(!state||state.phase==='connected'||(state.deadline&&Date.now()>=state.deadline))reset();
    const s=state;
    if(s.phase==='new'){
      if(host)await publish(dir,role,{id:s.id},live);
      if(!live())return;
      s.phase='waiting';
      note(host?'Waiting for the guest to choose this folder.':'Waiting for the host to choose this folder.');
    }
    const remote=await receive(dir,other);
    if(!live()||callbacks.connected()||!remote)return;
    if(host&&remote.to!==s.id)return;
    if(s.peer!==remote.id){
      // A restarted guest gets a new invite, even if a previous one was
      // already answered. A restarted host must first receive a fresh hello.
      if(s.peer){reset();return;}
      if(host)note('Guest found. Preparing a private invite…');
      if(!live())return;
      const code=host?await callbacks.offer():undefined;
      if(!live()||callbacks.connected())return;
      await publish(dir,role,{id:s.id,to:remote.id,code},live);
      if(!live())return;
      s.peer=remote.id;
      s.phase='sent';
      s.deadline=Date.now()+60000;
      note(host?'Invite sent. Waiting for a reply…':'Host found. Waiting for an invite…');
      return;
    }
    if(s.phase!=='sent'||remote.to!==s.id||typeof remote.code!=='string'||!remote.code)return;
    if(host){
      await callbacks.accept(remote.code);
    }else{
      const code=await callbacks.reply(remote.code);
      if(!live()||callbacks.connected())return;
      await publish(dir,role,{id:s.id,to:s.peer,code},live);
    }
    if(!live())return;
    s.phase='connecting';
    s.deadline=Date.now()+(host?20000:45000);
    note('Codes exchanged. Connecting…');
  }

  // Serialize all I/O. Stop and Retry invalidate even a pending ICE gather.
  async function tick(){
    if(stopped)return;
    working=true;
    const token=generation, live=()=>!stopped&&token===generation;
    let delay=1000;
    try{await step(live);}
    catch(error){
      if(!live())return;
      if(['NotReadableError','InvalidStateError','AbortError'].includes(error.name)){
        note('The folder is busy. Checking again…');
        delay=2500;
      }else{
        delay=null;
        if(error instanceof FolderError)note(error.message);
        else if(['SecurityError','NotAllowedError'].includes(error.name))note('Folder access denied. Choose the folder again or use private codes.');
        else if(/network route|network address|WebRTC|cannot start Direct/i.test(error.message))note('No direct network route. Try another browser or a hosted room.');
        else note('Folder pairing failed. Retry or use private codes.');
      }
    }finally{
      working=false;
      if(!stopped&&(token!==generation||delay!==null))timer=setTimeout(tick,token!==generation?0:delay);
    }
  }
  function retry(){
    if(stopped)return;
    clearTimeout(timer);
    generation++;state=null;last='';
    if(!working)timer=setTimeout(tick,0);
  }
  retry();
  return {retry,stop(){stopped=true;clearTimeout(timer);}};
}
root.DirectFolder={available,choose,start};
})(globalThis);
