/* Host-only autosaves. A new game never replaces another campaign's books. */
(function(root){
'use strict';
const prefix='bw4.direct.host.',old='bw4.peer.host';
function open(raw){
  const room=JSON.parse(BWStorage.unpack(raw));
  if(room?.version!==1||room.g?.opts?.mode!=='peer'||!room.g.id||room.g.players?.length!==2||
     !room.g.banks?.length||!room.orders||!room.receipts)throw Error('This host checkpoint is incomplete.');
  return room;
}
function nameOf(room){
  return room.directName||room.g.banks.find(b=>b.id===room.g.players[0].bank)?.name||room.g.opts.name;
}
function list(){
  const items=[];
  try{
    const keys=Object.keys(localStorage).filter(k=>k.startsWith(prefix));
    keys.push(old);
    for(const key of keys){
      try{
        const raw=localStorage.getItem(key);
        if(!raw)continue;
        const room=open(raw);
        if(!items.some(x=>x.id===room.g.id)){
          items.push({id:room.g.id,key,name:nameOf(room),month:room.g.month,time:room.directSaved||0});
        }
      }catch{} // One damaged campaign should not hide the others.
    }
  }catch{}
  return items.sort((a,b)=>b.time-a.time);
}
function save(room){
  const key=prefix+room.g.id;
  const previous=localStorage.getItem(key);
  if(previous&&open(previous).directSaved!==room.directSaved){
    throw Object.assign(Error('Another tab saved this game. Resume the latest checkpoint.'),{conflict:true});
  }
  const directSaved=Math.max(Date.now(),(room.directSaved||0)+1);
  const raw=JSON.stringify({...room,directSaved});
  localStorage.setItem(key,raw.length>300000?BWStorage.pack(raw):raw);
  room.directSaved=directSaved;
  // Retire the original single-slot copy only after a successful write.
  try{
    const former=localStorage.getItem(old);
    if(former&&open(former).g.id===room.g.id)localStorage.removeItem(old);
  }catch{}
}
function load(item){
  if(!item)throw Error('Choose a saved campaign.');
  const raw=localStorage.getItem(item.key);
  if(!raw)throw Error('That campaign is no longer saved here.');
  const room=open(raw);
  if(room.g.id!==item.id)throw Error('The saved game changed. Open Resume again.');
  return room;
}
root.DirectStore={list,save,load,nameOf};
})(globalThis);
