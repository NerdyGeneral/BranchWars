/* Shared order handling for persistent rooms, repository rooms and direct peers.
 * The adapter controls timing and delivery. Only BW advances the game. */
(function(root) {
'use strict';
const version = 1, limit = 128 * 1024;
const fail = message => { throw Error(message); };
const encoder = new TextEncoder(), decoder = new TextDecoder();
function b64(a) {
  let s = '';
  for(let i=0;i<a.length;i+=8192) s+=String.fromCharCode(...a.subarray(i,i+8192));
  return btoa(s);
}
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/, '');
const pidOK = p => /^p(?:0|[1-9][0-9]?)$/.test(p);
const own=(o,k)=>Object.hasOwn(o,k);
const active = g => g.over ? [] : BW.players(g);
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
function deadline(g, now) {
  const o=g.opts;
  return g.over||o.absence==='wait'||!(o.deadline>0) ? 0 : now+60000*Number(o.deadline);
}
function create(opts, now=Date.now()){
  if(!opts || !Number.isInteger(opts.humans) || opts.humans<1 || opts.humans>16 ||
     !Number.isInteger(opts.banks) || opts.banks<Math.max(opts.humans,2) || opts.banks>16 ||
     ![1,2,4].includes(opts.cities)) fail('Check bank count, human seats and map size.');
  if([opts.deadline,opts.grace].some(v=>v!=null && (!Number.isFinite(v)||v<0||v>525600))) fail('Invalid turn timer.');
  const g=BW.create(opts);
  const room={version,g,orders:{},receipts:{},due:deadline(g,now),lastClosed:0};
  if(opts.lobby===true&&['hosted','github'].includes(opts.mode)){
    room.g.opts.lobby=true;room.confirmed=[];room.due=0;
  }
  return room;
}
function view(r,pid) {
  const seats=active(r.g);
  return {version, pid,match:r.match||0,votes:r.votes||[],epochs:r.epochs||{},game:BW.view(r.g,pid), due:r.due, receipt:r.receipts[pid]||null,
    locked:own(r.orders,pid)||!seats.includes(pid),
    lobby:r.confirmed?[...r.confirmed]:null,submitted:seats.filter(p=>own(r.orders,p)),
    ready:seats.filter(p=>own(r.orders,p)).length, count:seats.length};
}
function checkOrder(g,pid,request){
  if(!request || !pidOK(pid) || !/^[A-Za-z0-9_-]{12,80}$/.test(String(request.id||''))) fail('Invalid submission.');
  if(request.month!==g.month||g.over) fail('The room has moved on. Refresh the campaign.');
  if(!active(g).includes(pid)) fail('This executive has no active seat.');
  if(!request.plan || typeof request.plan!=='object'||Array.isArray(request.plan)||
    JSON.stringify(request.plan).length>limit) fail('Invalid order size or format.');
  const warning=BW.validate(g,pid,request.plan);
  if(warning) fail(warning);
}
function lock(r,pid,request){
  if(r.confirmed)fail('Confirm the lobby rules before submitting orders.');
  if((request?.match||0)!==(r.match||0)||(request?.epoch||0)!==(r.epochs?.[pid]||0))fail('This submission is outdated. Refresh the room.');
  const old=pidOK(pid)&&r.receipts[pid];
  if(old && old.id===request?.id && old.month===request?.month) return false;
  checkOrder(r.g,pid,request);
  if(own(r.orders,pid)) fail('This month already has a locked plan.');
  r.orders[pid]=request.plan;
  r.receipts[pid]={id:request.id,month:request.month};
  return true;
}
function advance(r, now=Date.now(), observe=false) {
  if(r.g.over||r.confirmed) return false;
  const seats=active(r.g);
  const timed=r.due>0&&now>=r.due+60000*(Number(r.g.opts.grace)||0);
  if(!timed && (seats.length ? !seats.every(p=>own(r.orders,p)) : !observe)) return false;
  const plans = Object.fromEntries(seats.filter(p=>own(r.orders,p)).map(p=>[p,r.orders[p]]));
  const month=r.g.month;
  const g=BW.settle(r.g,plans);
  if(!g.over && g.month!==month+1) fail('No valid settlement. The month remains open.');
  r.g=g;r.epochs={}; r.lastClosed=month; r.due=deadline(g,now); r.orders={};
  return true;
}
function checkRecall(packet,request,now){
 const game=packet.game;
 if(!game.opts.recall||game.over||packet.lobby||!active(game).includes(packet.pid)||
    game.month!==request?.month||game.id!==request?.game||!request.id||
    (packet.due&&now>=packet.due+60000*(game.opts.grace||0)))fail('This plan cannot be recalled. Check the deadline and current month.');
}
function recall(r,pid,request,now=Date.now()){
 const packet=view(r,pid);
 checkRecall(packet,request,now);
 if(!own(r.orders,pid)||r.receipts[pid]?.id!==request.id)fail('That submitted plan has changed.');
 const plan=r.orders[pid];
 r.epochs={...r.epochs,[pid]:(r.epochs?.[pid]||0)+1};
 delete r.orders[pid];delete r.receipts[pid];
 return plan;
}
function vote(r,pid,request,now=Date.now()){
 if(!r.g.over||r.g.id!==request?.game||!compatible(r.g,request.build)||!r.g.players.some(p=>p.id===pid))fail('Reopen the final report before voting.');
 r.votes=[...new Set([...(r.votes||[]),pid])];
 if(r.votes.length!==r.g.players.length)return false;
 const fresh=create(r.g.opts,now),match=(r.match||0)+1;
 // The unanimous vote also confirms the unchanged rules.
 delete fresh.confirmed;delete r.confirmed;fresh.due=deadline(fresh.g,now);
 fresh.g.id+='-r'+match;
 Object.assign(r,fresh,{match,epochs:{},votes:[]});
 return true;
}
const revision='4.4';
// Original campaigns retain their existing draft keys and can accept
// confirmations from a 4.3 player. An expansion needs a 4.4 client.
const edition=g=>g?.opts?.boomtowns&&g.opts.mainStreet?'4.4-MainStreet':revision;
const compatible=(g,build)=>build===edition(g)||(!g?.opts?.boomtowns&&build==='4.3');
function confirmSeat(r,pid,request,now=Date.now()){
  if(!compatible(r.g,request?.build)||request.game!==r.g.id||request.month!==r.g.month)
    fail('Confirm the current month using the same Core IIII build.');
  if(!r.confirmed)return false;
  const seats=active(r.g);
  if(!seats.includes(pid))fail('This seat is not awaiting confirmation.');
  if(r.confirmed.includes(pid))return false;
  r.confirmed=[...r.confirmed,pid];
  if(seats.every(id=>r.confirmed.includes(id))){
    delete r.confirmed;
    r.due=deadline(r.g,now);
    advance(r,now);
  }
  return true;
}
// Export an ordinary Pass & Play file, never the server authorization table or
// the repository vault. A restored room always generates new seat credentials.
function backup(r){
  const game=BW.clone(r.g);
  if(game.privateSeat||game.version!==1||game.players.length<2)fail('A complete host campaign is required.');
  game.opts.mode='pass';game.opts.lobby=false;
  const pid=active(game).find(id=>!own(r.orders,id))||'p0';
  return {type:'BW4',roomBuild:edition(game),game,pid,plan:{},locks:BW.clone(r.orders),handoff:true};
}
function restore(file,mode,now=Date.now()){
  if(file?.type!=='BW4'||!['hosted','github'].includes(mode)||file.roomBuild&&!compatible(file.game,file.roomBuild))
    fail('Select a compatible Core IIII host backup or Pass & Play file.');
  const g=file.game;
  if(g?.version!==1||g.privateSeat||g.over||g.opts?.mode!=='pass'||
    !Number.isInteger(g.month)||g.month<1||!Array.isArray(g.history)||!g.history.length||
    !Array.isArray(g.players)||g.players.length<2||g.players.length>16||g.opts.humans!==g.players.length||
    !g.players.every((p,i)=>p?.id==='p'+i)||!Array.isArray(g.banks)||g.banks.length<g.players.length||
    !g.banks.every(b=>/^b\d+$/.test(b?.id))||!Array.isArray(g.companies)||!g.companies.every(c=>/^c\d+$/.test(c?.id))||
    !Array.isArray(g.districts)||g.districts.length!==6*g.opts.cities||!Number.isFinite(g.random))
    fail('Choose an unfinished full campaign with two or more human seats.');
  if(file.plan&&Object.keys(file.plan).length)fail('Submit or clear the current local draft before rehosting. Locked plans will carry over.');
  const locks=file.locks||{};
  if(typeof locks!=='object'||Array.isArray(locks))fail('Check the saved orders.');
  const game=BW.clone(g);
  game.opts=BW.cleanOpts({...game.opts,mode,lobby:true});
  game.opts.lobby=true;
  Econ.upgrade(game);
  const r={version,g:game,orders:{},receipts:{},due:0,lastClosed:g.month-1};
  for(const [id,plan] of Object.entries(locks))lock(r,id,{month:g.month,plan:BW.clone(plan),id:rand(16)});
  if(active(game).length)r.confirmed=[];
  else r.due=deadline(game,now);
  return r;
}
const Room = {edition,create, lock, advance, view, checkOrder, rand, confirmSeat, backup, restore, revision,recall,vote};


// Every participant has a distinct seat key. A shared repository carries opaque
// messages. The designated host must be trusted with all plans and private books.
const decodeKey = k => bytes(k.replace(/-/g,'+').replace(/_/g,'/'));
async function protect(data,key,context,read=false) {
  if(!crypto.subtle)fail('Open the downloaded game locally or over HTTPS for Repository Link.');
  const secret=await crypto.subtle.importKey('raw',decodeKey(key),'AES-GCM',false,[read?'decrypt':'encrypt']);
  if(read) {
    const [iv,payload,compression]=data;
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:encoder.encode(context)},secret,bytes(payload));
    const stream=compression?new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip')):null;
    return stream?await new Response(stream).json():JSON.parse(decoder.decode(plain));
  }
  const body=encoder.encode(JSON.stringify(data)),iv=crypto.getRandomValues(new Uint8Array(12));
  const compress=typeof CompressionStream!=='undefined' && body.length>4096;
  const plain=compress?await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer():body;
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context)},secret,plain);
  return [b64(iv),b64(new Uint8Array(ciphertext)),compress?1:0];
}
function repoName(value){
  const raw=String(value||'').trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'');
  repoPath(raw);return raw;
}
function repoPath(name){
  if(typeof name!=='string'|| !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(name)||name.endsWith('/..')||name.endsWith('/.'))fail('Enter owner/repository for an initialized private repository.');
  return 'https://api.github.com/repos/'+name;
}
// An injectable fetch implementation lets tests exercise the complete transport in memory.
function repository(name,room,token,fetcher=fetch){
  const base=repoPath(name);
  if(!token)fail('Enter your own GitHub token.');
  async function call(path,body,optional=false,raw=false) {
    const result=await fetcher(base+path,{method:body?'PUT':'GET',cache:'no-store',redirect:'error',
      headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(30000)});
    if(optional&&result.status===404)return null;
    if(!result.ok){
      const message=result.status===404?'Check the repository, invitation and token access.':
        result.status===401?'Your token was rejected.':result.status===403?'Check Contents permissions or wait for the API rate limit.':
        result.status===409||result.status===422?'Another update reached the repository. Refresh the room and retry.':'GitHub is unavailable.';
      throw Object.assign(Error(message+' ('+result.status+')'),{status:result.status});
    }
    return result.json();
  }
  const dir='/contents/branch-wars-iiii/'+room+'/';
  // Reuse the full contents of large campaign files while their Git blob remains unchanged.
  let previousCampaign=null;
  return {
    async check(){
      const meta=await call('');
      if(meta.private!==true)fail('Use a private repository for campaign messages.');
      if(meta.permissions && !meta.permissions.push)fail('GitHub write access is required for each participant.');
    },
    async list(path){
      const info=await call(dir+path,null,true);
      if(!info)return [];
      if(!Array.isArray(info))fail('The repository turn directory is malformed.');
      return info.map(x=>x.name);
    },
    async get(path,optional=false){
      const meta=await call(dir+path,null,optional);
      if(!meta)return null;
      if(path===GIT_FILE && previousCampaign?.sha===meta.sha && previousCampaign)return previousCampaign;
      const data=meta.content ? JSON.parse(decoder.decode(bytes(meta.content.replace(/\s/g,'')))) :
        await call(dir+path,null,false,true);
      const snapshot={data,sha:meta.sha};
      if(path===GIT_FILE)previousCampaign=snapshot;
      return snapshot;
    },
    async put(path,data,sha){
      const body={message:'Branch Wars • '+room+' • '+path,content:b64(encoder.encode(JSON.stringify(data)))};
      if(sha)body.sha=sha;
      const result=await call(dir+path,body);
      return {sha:result.content.sha,data};
    }
  };
}
const GIT_FILE='campaign.json';
const turnDir=(month,match)=>'turn-'+month+(match?'-match'+match:'');
const orderFile=(pid,epochs)=>pid+(epochs?.[pid]?'-r'+epochs[pid]:'')+'.json';
const orderPath=(month,pid,packet)=>turnDir(month,packet.match)+'/'+orderFile(pid,packet.epochs);
const votesDir=p=>'rematch-'+(p.match||0);
const applyEpochs=(r,data)=>{
 if(!data.epochs)return;
 r.epochs=data.epochs;
 for(const pid of Object.keys(r.orders))if(r.epochs[pid]){delete r.orders[pid];delete r.receipts[pid]}
};
const contextOf=(link,role)=>'branch-wars-iiii/'+link.room+'/'+role;
async function publish(repo,link,vault,sha){
  const {r,keys}=vault;
  const data={version,month:r.g.month,views:{}};
  data.vault=await protect(vault,link.key,contextOf(link,'host'));
  for(const pid of Object.keys(keys))data.views[pid]=await protect(view(r,pid),keys[pid],contextOf(link,'view/'+pid));
  // The complete monthly record and all private projections move together.
  return repo.put(GIT_FILE,data,sha);
}
async function createGit(repo,room,opts,file){
  const r=file?restore(file,'github'):create({...opts,mode:'github'});
  const keys=Object.fromEntries(r.g.players.map(p=>[p.id,rand(32)]));
  const links=r.g.players.map(p=>({mode:'github',repo:room.repo,room:room.room,pid:p.id,key:keys[p.id]}));
  const host=links.find(x=>x.pid==='p0');
  const record=await publish(repo,host,{r,keys});
  return {links,record,packet:view(r,'p0')};
}
async function readGitView(record,link) {
  if(record.data.version!==version)fail('Incompatible room version.');
  const packet=await protect(record.data.views[link.pid],link.key,contextOf(link,'view/'+link.pid),true);
  if(packet.pid!==link.pid||packet.game.month!==record.data.month)fail('This seat does not match the published month.');
  if(record.data.epochs){
    packet.epochs=record.data.epochs;
    packet.submitted=packet.submitted.filter(id=>!packet.epochs[id]);
    if(packet.epochs[link.pid]&&active(packet.game).includes(link.pid)){packet.locked=false;packet.receipt=null}
  }
  return packet;
}
async function sendGit(repo,link,packet,request){
  if(packet.lobby)fail('Wait for all seats to confirm the lobby.');
  if(request.month!==packet.game.month || packet.locked)fail('This month is no longer accepting orders.');
  const snapshot=await repo.get(GIT_FILE);
  const current=await readGitView(snapshot,link);
  if(current.game.month!==request.month)fail('The host has closed this month. Refresh the campaign.');
  if(current.lobby||current.locked)fail('This seat is waiting for confirmation or already locked.');
  if(current.game.id!==packet.game.id||(packet.epochs?.[link.pid]||0)!==(current.epochs?.[link.pid]||0))fail('Campaign changed. Reopen your seat.');
  const path=orderPath(request.month,link.pid,current);
  request={...request,match:current.match||0,epoch:current.epochs?.[link.pid]||0};
  const payload=await protect(request,link.key,contextOf(link,path));
  try {
    await repo.put(path,payload);
  } catch(e) {
    // A write may have reached GitHub even if the client saw a network error.
    const saved=await repo.get(path,true);
    if(!saved)throw e;
    const prior=await protect(saved.data,link.key,contextOf(link,path),true);
    if(prior.id!==request.id || prior.month!==request.month)fail('Another plan is already locked. Refresh to resume it.');
  }
  // The host might have published a deadline settlement during this write.
  const latest=await repo.get(GIT_FILE);
  if(latest.sha!==snapshot.sha){
    const settled=await readGitView(latest,link);
    if(settled.game.id===current.game.id&&settled.game.month===current.game.month&&(settled.epochs?.[link.pid]||0)===request.epoch)return;
    if(settled.receipt?.month!==request.month||settled.receipt.id!==request.id)fail('The host closed this month before your order arrived. Check the report.');
  }
}
const confirmation=p=>({build:edition(p.game),month:p.game.month,game:p.game.id});
const readyPath=pid=>'lobby/'+pid+'.json';
async function confirmGit(repo,link,packet){
  if(!packet.lobby||packet.pid!==link.pid)fail('This seat is not awaiting confirmation.');
  const path=readyPath(link.pid),data=confirmation(packet),context=contextOf(link,path);
  try{await repo.put(path,await protect(data,link.key,context));}
  catch(e){
    const file=await repo.get(path,true);
    if(!file)throw e;
    const prior=await protect(file.data,link.key,context,true);
    if(prior.build!==data.build||prior.month!==data.month||prior.game!==data.game)fail('Choose a matching campaign and build.');
  }
  return syncGit(repo,link);
}
async function recallGit(repo,link,request){
 const record=await repo.get(GIT_FILE),packet=await readGitView(record,link);
 checkRecall(packet,request,Date.now());
 const path=orderPath(request.month,link.pid,packet);
 const file=await repo.get(path,true);
 if(!file)fail('This order is already recalled or part of a restored backup.');
 const req=await protect(file.data,link.key,contextOf(link,path),true);
 if(req.id!==request.id)fail('This submitted plan changed. Check the room.');
 const epochs={...packet.epochs,[link.pid]:(packet.epochs?.[link.pid]||0)+1};
 // Compete with settlement on the same revision. The old immutable order
 // remains in Git history but cannot be selected by the next host read.
 checkRecall(packet,request,Date.now());
 await repo.put(GIT_FILE,{...record.data,epochs},record.sha);
 return {packet:(await syncGit(repo,link)).packet,plan:req.plan};
}
async function voteGit(repo,link,packet){
 if(!packet.game.over)fail('Finish this campaign first.');
 const path=votesDir(packet)+'/'+link.pid+'.json';
 try{await repo.put(path,await protect(confirmation(packet),link.key,contextOf(link,path)))}
 catch(e){if(!await repo.get(path,true))throw e}
 return syncGit(repo,link);
}
async function gitBackup(repo,link){
  if(link.pid!=='p0')fail('Only the host can export a complete campaign.');
  const current=await repo.get(GIT_FILE);
  const {r,keys}=await protect(current.data.vault,link.key,contextOf(link,'host'),true);
  applyEpochs(r,current.data);
  if(!r.confirmed&&!r.g.over){
    const names=await repo.list(turnDir(r.g.month,r.match));
    for(const pid of active(r.g))if(!own(r.orders,pid)&&names.includes(orderFile(pid,r.epochs))){
      const path=orderPath(r.g.month,pid,r);
      const item=await repo.get(path);
      lock(r,pid,await protect(item.data,keys[pid],contextOf(link,path),true));
    }
  }
  if((await repo.get(GIT_FILE)).sha!==current.sha)fail('The room advanced during export. Refresh and try again.');
  return backup(r);
}
// Single encrypted tab record. Bind it to the authenticated seat and rules.
// No invitations, seat secrets, tokens or other players' plans are persisted.
function retryStore(link,storage){
  const key='bw4.private.tab-draft';
  let change=0;
  function scope(packet){
    return JSON.stringify([packet.game.opts.boomtowns?edition(packet.game):'4.3',version,packet.version,packet.game.version,
      link.mode,link.mode==='github'?link.repo:serverUrl(link.server),link.room,link.pid,
      packet.game.id,packet.game.month,packet.match||0,packet.epochs?.[link.pid]||0]);
  }
  function open(packet){
    return packet.pid===link.pid&&packet.game.privateSeat===link.pid&&!packet.locked&&
      !packet.lobby&&!packet.game.over&&active(packet.game).includes(link.pid);
  }
  function clear(){change++;storage.removeItem(key)}
  return {
    async save(req,packet){
      if(!open(packet)||req.month!==packet.game.month){clear();return false}
      const stamp=++change,context=scope(packet);
      const sealed=await protect(req,link.key,context);
      // A late browser crypto result must never resurrect a submitted draft,
      // or put a previous slider position over the final one.
      if(stamp!==change)return false;
      storage.setItem(key,JSON.stringify({context,sealed}));
      return true;
    },
    async load(packet){
      const raw=storage.getItem(key);
      if(!raw)return null;
      try{
        const saved=JSON.parse(raw),context=scope(packet);
        if(!open(packet)||saved.context!==context){clear();return null}
        const req=await protect(saved.sealed,link.key,context,true);
        if(!req||req.month!==packet.game.month||(req.match||0)!==(packet.match||0)||
           (req.epoch||0)!==(packet.epochs?.[link.pid]||0)){clear();return null}
        if(!req.draft)checkOrder(packet.game,link.pid,req);
        return req;
      }catch(e){clear();throw e}
    },
    clear
  };
}
function clearSaved(s){
  try{s.retry?.clear()}catch{}
  s.savedText=null;
}
function warnStorage(s){
  if(isLive(s)&&!s.noDraft){
    s.noDraft=true;
    s.api.toast('Tab recovery unavailable. Keep this window open until your order is accepted.');
  }
}
function saveDraft(plan){
  const s=session,p=s?.packet;
  if(!s||!p||s.mode==='peer'||s.sending||p.locked||p.game.over||p.lobby)return;
  if(!s.retry){warnStorage(s);return}
  if(!plan||!Object.keys(plan).length){s.pendingOrder=null;clearSaved(s);return}
  const text=JSON.stringify(plan);
  if(s.savedText===text)return;
  s.savedText=text;
  if(s.pendingOrder&&JSON.stringify(s.pendingOrder.plan)!==text)s.pendingOrder=null;
  const req={draft:true,month:p.game.month,match:p.match||0,epoch:p.epochs?.[p.pid]||0,plan:JSON.parse(text)};
  s.retry.save(req,p).catch(()=>{if(isLive(s)&&s.savedText===text){clearSaved(s);warnStorage(s)}});
}
async function syncGit(repo,link,observe=false){
  const record=await repo.get(GIT_FILE);
  const packet=await readGitView(record,link);
  const month=packet.game.month;
  const host=link.pid==='p0';
  const activePids=active(packet.game);
  if(packet.lobby){
    const names=await repo.list('lobby');
    packet.lobby=activePids.filter(p=>names.includes(p+'.json'));
    if(!host)return {packet};
    const vault=await protect(record.data.vault,link.key,contextOf(link,'host'),true);
    const links=Object.keys(vault.keys).map(pid=>({...link,pid,key:vault.keys[pid]}));
    if(packet.lobby.length<activePids.length)return {packet,links};
    for(const pid of packet.lobby){
      const path=readyPath(pid),file=await repo.get(path);
      const req=await protect(file.data,vault.keys[pid],contextOf(link,path),true);
      confirmSeat(vault.r,pid,req);
    }
    try{await publish(repo,link,vault,record.sha)}
    catch(e){
      const latest=await repo.get(GIT_FILE);
      if(latest.sha===record.sha)throw e;
      return {packet:await readGitView(latest,link),links};
    }
    return {packet:view(vault.r,'p0'),links};
  }
  if(packet.game.over){
    const dir=votesDir(packet),votes=await repo.list(dir);
    packet.votes=packet.game.players.map(p=>p.id).filter(id=>votes.includes(id+'.json'));
    if(!host||packet.votes.length!==packet.game.players.length)return {packet};
    const vault=await protect(record.data.vault,link.key,contextOf(link,'host'),true);
    for(const pid of packet.votes){
      const path=dir+'/'+pid+'.json',file=await repo.get(path);
      vote(vault.r,pid,await protect(file.data,vault.keys[pid],contextOf(link,path),true));
    }
    try{await publish(repo,link,vault,record.sha)}
    catch(e){const latest=await repo.get(GIT_FILE);if(latest.sha===record.sha)throw e;return {packet:await readGitView(latest,link)}}
    return {packet:view(vault.r,'p0')};
  }
  const names=await repo.list(turnDir(month,packet.match));
  const submitted=activePids.filter(p=>names.includes(orderFile(p,packet.epochs))||packet.submitted?.includes(p));
  packet.submitted=submitted;
  packet.ready=submitted.length;
  packet.locked=packet.locked||submitted.includes(link.pid);
  if(packet.game.opts.recall&&names.includes(orderFile(link.pid,packet.epochs))){
    const path=orderPath(month,link.pid,packet),file=await repo.get(path);
    const ownRequest=await protect(file.data,link.key,contextOf(link,path),true);
    packet.receipt={id:ownRequest.id,month};
  }else if(packet.locked)packet.restoredLock=true;
  if(!host || packet.game.over)return {packet};
  const vault=await protect(record.data.vault,link.key,contextOf(link,'host'),true);
  const {r,keys}=vault;applyEpochs(r,record.data);
  const links=Object.keys(keys).map(pid=>({...link,pid,key:keys[pid]}));
  const expired=r.due && Date.now()>=r.due+60000*(Number(r.g.opts.grace)||0);
  if((!activePids.length&&!observe&&!expired)||(submitted.length!==activePids.length&&!expired))return {packet,links};
  for(const pid of submitted){
    if(own(r.orders,pid))continue;
    const path=orderPath(month,pid,r);
    const order=await repo.get(path);
    const req=await protect(order.data,keys[pid],contextOf(link,path),true);
    lock(r,pid,req);
  }
  if(advance(r,Date.now(),observe)){
    try{await publish(repo,link,vault,record.sha);}
    catch(e){
      // A second host tab or a lost response must never apply payouts twice.
      const current=await repo.get(GIT_FILE);
      if(current.sha===record.sha)throw e;
      return {packet:await readGitView(current,link),links};
    }
    return {packet:view(r,'p0'),links};
  }
  return {packet,links};
}
const Git={repository,createGit,sendGit,syncGit,confirmGit,gitBackup,retryStore,repoName,recallGit,voteGit};


// Direct peer mode uses browser WebRTC data channels. Each connection exchanges
// an offer and answer over the players' preferred private messaging channel.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function encodeInvite(obj){return 'BW4.'+b64(encoder.encode(JSON.stringify(obj)));}
function parseInvite(input){
  try{
    if(!input.startsWith('BW4.'))throw Error();
    return JSON.parse(decoder.decode(bytes(input.slice(4))));
  }catch{fail('Paste the complete BW4 invitation code.');}
}
function seatCode(text,mode){
  const x=parseInvite(text);
  if(!x||x.mode!==mode||!pidOK(x.pid)||!/^[-_a-zA-Z0-9]{16}$/.test(x.room)||!/^[-_a-zA-Z0-9]{43}$/.test(x.key))fail('Invitation belongs to a different room type.');
  return x;
}
function serverUrl(s){
  const url=new URL(s);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)fail('Enter the room server’s HTTP or HTTPS address.');
  return url.origin;
}
async function post(server,path,body,key){
  const res=await fetch(serverUrl(server)+'/api/rooms'+path,{method:'POST',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json',...(key?{authorization:'Bearer '+key}:{})},
    signal:AbortSignal.timeout(30000),body:JSON.stringify(body)});
  const result=await res.json();
  if(!res.ok)fail(result.error||'Unable to reach the room.');
  return result;
}
function hosted(link,action,data={}){
  return post(link.server,'/'+link.room+'/'+action,data,link.key);
}
let session=null;
const isLive=s=>session===s;
function close(){
  const s=session;
  if(!s)return;
  session=null;
  clearSaved(s);
  clearInterval(s.timer);
  s.pc?.close();
  if(s.pending){clearTimeout(s.pending.timer);s.pending.reject(Error('Peer left.'));}
  s.dialog?.remove();
  if(s.root)s.root.replaceChildren();
}
function enter(s){
  if(!isLive(s)||!s.packet)return;
  if(s.packet.lobby)return showLobby(s);
  s.entered=true;
  s.root.replaceChildren();
  const draft=s.recovered||(s.pendingOrder?.month===s.packet.game.month&&!s.packet.locked?s.pendingOrder.plan:null);
  s.recovered=null;
  s.api.enter(s.packet.game,s.packet.pid,draft);
  if(draft)s.api.toast('Recovered your unsent plan in this tab. Review and lock it to submit.');
}
function accept(s,packet){
  if(!isLive(s))return;
  const old=s.packet;
  if(old&&(old.match||0)>(packet.match||0))return;
  const rematch=old&&(old.match||0)<(packet.match||0);
  if(old&&!rematch&&old.game.month>packet.game.month)return;
  // A poll that began before a submit cannot reopen the same seat or undo an acknowledged receipt.
  if(old&&!rematch&&old.game.month===packet.game.month){
    if(Object.entries(old.epochs||{}).some(([k,n])=>n>(packet.epochs?.[k]||0)))return;
    if(!old.lobby&&packet.lobby)return;
    if(old.lobby&&packet.lobby&&packet.lobby.length<old.lobby.length)return;
    if((old.epochs?.[old.pid]||0)===(packet.epochs?.[packet.pid]||0))packet.locked=old.locked||packet.locked;
    if(!packet.game.opts.recall)packet.ready=Math.max(packet.ready,old.ready);
  }
  const updated=old&&(rematch||packet.game.month!==old.game.month||(!s.sending&&old.locked!==packet.locked));
  s.packet=packet;
  s.note='';
  s.lastSeen=Date.now();
  if(s.mode!=='peer'&&(packet.locked||packet.game.over||old&&(old.game.id!==packet.game.id||old.game.month!==packet.game.month||
     old.epochs?.[old.pid]!==packet.epochs?.[packet.pid]))){
    s.pendingOrder=null;s.recovered=null;clearSaved(s);
  }
  if(old?.lobby&&!s.entered&&JSON.stringify(old.lobby)!==JSON.stringify(packet.lobby)){
    showLobby(s);return;
  }
  if(s.entered&&updated){
    s.dialog?.close();enter(s);
    if(rematch)s.api.toast('All players agreed. The rematch has begun.');
  }
  const onScreen=s.dialog?.querySelector('[data-net-state]')||s.root.querySelector('[data-net-state]');
  s.warned=false;
  if(onScreen)onScreen.textContent=detail(s);
}
function status(){
  const s=session,p=s?.packet;
  if(!p)return '';
  const label={hosted:'Room',github:'GitHub',peer:'Peer'}[s.mode];
  if(s.note)return label+' · Reconnect';
  if(p.lobby)return label+' · '+p.lobby.length+'/'+p.count+' confirmed';
  if(s.pendingOrder&&!s.sending)return label+' · Unsent plan';
  if(p.game.over)return label+' · Final'+(p.votes?.length?' · '+p.votes.length+'/'+p.game.players.length+' votes':'');
  return label+' · '+p.ready+'/'+p.count+' ready';
}
function detail(s){
  const p=s.packet;
  if(!p)return '';
  const due=p.due ? ' • Deadline '+new Date(p.due).toLocaleString()+' + '+p.game.opts.grace+' min grace' : ' • Waiting for all players';
  const waiting=p.game.players.filter(x=>x.active&&!p.submitted?.includes(x.id)).map(x=>x.name);
  return status()+' • Month '+p.game.month+(p.game.over||p.lobby?'':due)+
    (s.lastSeen?' • Checked '+new Date(s.lastSeen).toLocaleTimeString():'')+
    (!p.lobby&&waiting.length&&!p.game.over?' • Waiting for '+waiting.join(', '):'')+
    (s.note?' • '+s.note:'');
}
async function sync(s,observe=false){
  if(!isLive(s)||!s.packet||s.syncing||s.sending||s.packet.game.over&&s.mode==='peer')return;
  s.syncing=true;
  try{
    if(s.mode==='hosted'){
      const packet=await hosted(s.link,observe?'observe':'view',{month:s.packet.game.month,ready:s.packet.ready,inLobby:!!s.packet.lobby});
      if(!packet.unchanged)accept(s,packet);
      else {s.note='';s.warned=false;accept(s,s.packet);}
    }
    if(s.mode==='github'){
      const result=await syncGit(s.repo,s.link,observe);
      if(result.links)s.links=result.links;
      accept(s,result.packet);
    }
    if(s.mode==='peer'&&s.r && advance(s.r,Date.now(),observe))sharePeer(s);
  }catch(e){
    s.note=e.message;
    const t=s.dialog?.querySelector('[data-net-state]');
    if(t)t.textContent=detail(s);
    if(isLive(s)&&!s.warned){s.warned=true;s.api.toast('Room sync paused. '+s.note);}
    if(observe)throw e;
  }finally{s.syncing=false;}
}
function watch(s){
  if(!isLive(s))return;
  clearInterval(s.timer);
  s.timer=setInterval(()=>sync(s),s.mode==='github'?20000:s.mode==='peer'?5000:4500);
}
async function submit(plan){
  const s=session;
  if(!s||!s.packet)fail('Reconnect to your room first.');
  if(s.packet.lobby)fail('All players must confirm this campaign first.');
  if(s.sending)fail('Your orders are being sent.');
  if(s.packet.locked)fail('Orders already locked.');
  const month=s.packet.game.month;
  const req={month,match:s.packet.match||0,epoch:s.packet.epochs?.[s.packet.pid]||0,id:rand(16),plan:JSON.parse(JSON.stringify(plan))};
  const old=s.pendingOrder;
  if(old?.month===month&&JSON.stringify(old.plan)===JSON.stringify(req.plan))req.id=old.id;
  s.pendingOrder=req;
  s.sending=true;
  try{
    const validation=s.mode==='peer'?'':BW.validate(s.packet.game,s.packet.pid,req.plan);
    if(validation)fail(validation);
    let cached=false;
    try{if(s.retry)cached=await s.retry.save(req,s.packet)}catch{warnStorage(s)}
    if(!isLive(s))return;
    if(s.mode==='hosted'){
      accept(s,await hosted(s.link,'lock',req));
    }else if(s.mode==='github'){
      try{await sendGit(s.repo,s.link,s.packet,req);}
      catch(e){
        throw Error(e.message+(cached?' Your pending plan is saved in this tab. Review and retry.':' Keep this window open to retry.'));
      }
      if(isLive(s))clearSaved(s);
      if(month===s.packet.game.month){
        s.packet.locked=true;s.packet.receipt={id:req.id,month};
        s.packet.submitted=[...new Set([...(s.packet.submitted||[]),s.link.pid])];
        s.packet.ready=Math.min(s.packet.count,s.packet.ready+1);
        s.api.toast(s.link.pid==='p0'?'Order saved to the repository.':'Order saved. Waiting for the host.');
      }
    }else if(s.r){
      lock(s.r,'p0',req);
      advance(s.r);
      sharePeer(s);
    }else{
      await new Promise((resolve,reject)=>{
        if(s.channel?.readyState!=='open')return reject(Error('Reconnect to the host before submitting.'));
        s.pending={resolve,reject,timer:setTimeout(()=>{s.pending=null;reject(Error('Waiting for host receipt. Reconnect or retry.'));},15000)};
        peerSend(s,{request:req});
      });
    }
    s.pendingOrder=null;
  }finally{
    s.sending=false;
    if(s.mode==='github')sync(s);
  }
}
// Peer packets are split below conservative RTCDataChannel message limits.
function peerSend(s,packet){
  const ch=s.channel;
  if(ch?.readyState!=='open')return;
  const encoded=b64(encoder.encode(JSON.stringify(packet)));
  s.sendQueue=(s.sendQueue||Promise.resolve()).then(async()=>{
    for(let i=0;i<encoded.length;i+=12000) {
      while(ch.readyState==='open'&&ch.bufferedAmount>256000)await delay(25);
      if(ch.readyState!=='open')return;
      ch.send((i+12000>=encoded.length?'!':'+')+encoded.slice(i,i+12000));
    }
  }).catch(()=>{s.note='Peer connection interrupted.';});
}
function sharePeer(s){
  if(!isLive(s))return;
  if(s.channel?.readyState==='open')peerSend(s,{packet:view(s.r,'p1')});
  accept(s,view(s.r,'p0'));
  try{ localStorage.setItem('bw4.peer.host',JSON.stringify(s.r)); }
  catch{if(!s.storageWarning){s.storageWarning=true;s.api.toast('No local peer backup available. Keep this window open.');}}
}
function prepareChannel(s,ch){
  s.channel=ch;
  const finish=(err)=>{
    if(!s.pending)return;
    clearTimeout(s.pending.timer);
    err?s.pending.reject(Error(err)):s.pending.resolve();
    s.pending=null;
  };
  let frame='';
  ch.onopen=()=>{
    if(!isLive(s))return;
    s.note='';
    if(s.r){sharePeer(s);if(!s.entered)enter(s);}
    s.dialog?.close();
    watch(s);
  };
  ch.onclose=()=>{
    if(!isLive(s)||s.channel!==ch)return;
    s.note='Peer disconnected. Exchange new connection codes to reconnect.';
    s.api.toast(s.note);
    finish(s.note);
  };
  ch.onmessage=e=>{
    if(!isLive(s)||s.channel!==ch)return;
    try{
      if(typeof e.data!=='string')return;
      frame+=e.data.slice(1);
      if(frame.length>(s.r?1024*1024:32*1024*1024)){frame='';fail('Oversized peer packet.');}
      if(e.data[0]!== '!')return;
      const raw=frame;frame='';
      const msg=JSON.parse(decoder.decode(bytes(raw)));
      if(s.r){
        if(!msg.request)return;
        lock(s.r,'p1',msg.request);
        advance(s.r);
        sharePeer(s);
      }else{
        if(msg.error){finish(msg.error);return;}
        if(msg.packet?.pid!=='p1'||msg.packet.game?.privateSeat!=='p1')fail('Invalid peer view.');
        accept(s,msg.packet);
        if(!s.entered)enter(s);
        if(s.pending&&(msg.packet.locked||msg.packet.game.month>s.pendingOrder.month))finish();
      }
    }catch(e){if(s.r)peerSend(s,{error:e.message});else finish(e.message);}
  };
}
function newPeer(s){
  if(typeof RTCPeerConnection==='undefined')fail('WebRTC is unavailable. Try a hosted room.');
  s.pc?.close();
  s.pc=new RTCPeerConnection({iceServers:[]});
  s.pc.ondatachannel=e=>prepareChannel(s,e.channel);
  s.pc.onconnectionstatechange=()=>{
    if(isLive(s)&&s.pc.connectionState==='failed')s.api.toast('A direct connection failed. Try a hosted room.');
  };
  return s.pc;
}
async function description(pc,type) {
  await pc.setLocalDescription(type==='offer'?await pc.createOffer():await pc.createAnswer());
  for(let n=0;n<60 && pc.iceGatheringState!=='complete';n++)await delay(100);
  return encodeInvite({mode:'peer',type,sdp:pc.localDescription.sdp});
}
async function peerOffer(s){
  const pc=newPeer(s);
  prepareChannel(s,pc.createDataChannel('bw4'));
  return description(pc,'offer');
}
async function peerReply(s,code,expect){
  const x=parseInvite(code);
  if(x?.mode!=='peer'||x.type!==expect||typeof x.sdp!=='string')fail('Expected a direct peer '+expect+' code.');
  const pc=expect==='offer'?newPeer(s):s.pc;
  await pc.setRemoteDescription({type:expect,sdp:x.sdp});
  if(expect==='offer')return description(pc,'answer');
}


const style='<style>.netbox{max-width:740px;margin:0 auto;padding:clamp(12px,3vw,28px);color:var(--ink,#16393b);text-align:left}.netbox h2{margin:.2em 0 .4em}.netbox p{line-height:1.5;margin:8px 0 14px}.netbox label{display:block;margin:14px 0 4px}.netbox input,.netbox textarea{font:inherit;display:block;width:100%;border:1px solid #bbc9bf;padding:10px;border-radius:7px;background:#fff;color:#152f33;box-sizing:border-box}.netbox textarea{resize:vertical;font:12px/1.4 ui-monospace,monospace}.netbox .netline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.netbox .netline>textarea{flex:1 1 180px}.netbox .netfooter{margin-top:15px}.netbox [data-net-error]{color:#a83c2d;overflow-wrap:anywhere;padding-top:6px}.netbox button{min-height:35px}.netbox .seatrow{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #cedbd7;font-size:14px;overflow-wrap:anywhere}.seatrow small{white-space:nowrap}.netbox li{margin-bottom:7px}.netbox [data-backup-summary]{overflow-wrap:anywhere}.netbox .netlabel{font-size:11px;font-weight:750;color:#407267;text-transform:uppercase;letter-spacing:.14em}.netdlg{width:min(94vw,740px);max-height:88vh;overflow:auto;border:0;padding:0;border-radius:16px;background:#faf9f3;box-shadow:0 18px 70px #0f362953}.netdlg::backdrop{background:#081e2ca3}</style>';
const title={hosted:'Hosted room',github:'GitHub Repository Link',peer:'Direct peer'};
const btn=(id,label,primary=false)=>'<button type="button" class="btn '+(primary?'primary':'')+'" data-net="'+id+'">'+esc(label)+'</button>';
const field=(id,label,placeholder='',type='text',val='')=>'<label for="nw-'+id+'">'+esc(label)+'</label><input id="nw-'+id+'" autocomplete="off" spellcheck="false" type="'+type+'" placeholder="'+esc(placeholder)+'" value="'+esc(val)+'">';
const codeInput=(label)=>'<label for="nw-code">'+esc(label)+'</label><textarea id="nw-code" rows="3" placeholder="BW4.…" spellcheck="false" autocomplete="off"></textarea>';
function copyBox(label,code){
  return '<label>'+esc(label)+'</label><div class="netline"><textarea spellcheck="false" aria-label="'+esc(label)+'" rows="2" readonly>'+esc(code)+'</textarea>'+btn('copy','Copy')+btn('saveCode','Save code')+'</div>';
}
function ticket(s){
  if(s.mode==='peer')return s.r?'<p>The host keeps a local checkpoint for this direct game. Send a new offer to reconnect your opponent.</p>':'<p>Disconnect and join with a fresh offer to reconnect.</p>';
  const seats=s.links||[s.link];
  return '<p class="muted">Keep your own code to resume after closing the game. Each invitation controls one seat. Send a guest only their own code.</p>'+
    seats.map(x=>{
      const p=s.packet.game.players.find(p=>p.id===x.pid);
      const bank=s.packet.game.banks.find(b=>b.id===p?.bank);
      return copyBox((x.pid===s.packet.pid?'Your private resume code':'Invitation for '+(p?.name||x.pid))+(bank?' · '+bank.name:''),encodeInvite(x));
    }).join('');
}
function download(name,content,type='application/json'){
  const a=document.createElement('a');
  a.download=name;
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function lobbySettings(g){
  const o=g.opts,heading=text=>'<h3>'+esc(text)+'</h3>';
  const row=(name,value)=>'<div class="seatrow"><span>'+esc(name)+'</span><span>'+esc(value)+'</span></div>';
  const labels={mainStreet:'Main Street',boomtowns:'City development & cards',groups:'Financial groups',recall:'Recall locked plans',
    difficulty:'Computer rivals',regionalCosts:'Local rents and costs',staged:'Open offices in stages',covenants:'Funding and recovery limits',
    policyRates:'Separate rate reviews',migration:'Household migration',lobby:'Confirm before starting',mode:'Play mode',
    productRules:'Product access',contest:'Victory rules',personal:'Personal objective',climate:'Economic cycle',seed:'World seed',
    boardCalls:'Board questions',districtTarget:'District target',months:'Consecutive months',lead:'Minimum lead',name:'Opening bank',
    humans:'Human seats',maxBanks:'Bank limit',rule:'District rule',grace:'Grace period',absence:'Missed turns',requireAll:'Require every goal',
    hostile:'Hostile takeovers',career:'Career changes',governance:'Shareholder rights',ownership:'Personal ownership'};
  const capitalise=x=>String(x).replace(/^./,s=>s.toUpperCase());
  function format(k,v){
    if(typeof v==='boolean')return v?'On':'Off';
    if(k==='personal')return Council.mandates[v]||capitalise(v);
    if(k==='goals')return v.map(id=>BW.labels[id]).join(', ')||'None';
    if(k==='duration')return v?v+' months':'No limit';
    if(k==='deadline'||k==='grace')return v?v+' min':'Off';
    if(k==='capital')return '$'+v.toLocaleString('en-US');
    if(k==='lead')return v+' pp';
    if(k==='mode')return title[v]||capitalise(v);
    if(k==='absence')return ({wait:'Wait for all players',delegate:'Department limits',choice:'By player',ai:'Interim AI'})[v];
    return capitalise(v);
  }
  const list=Object.entries(o).filter(([k])=>!['roster','targets','name'].includes(k))
    .map(([k,v])=>row(labels[k]||capitalise(k.replace(/[A-Z]/g,x=>' '+x.toLowerCase())),format(k,v))).join('');
  const banks=g.banks.map((bank,i)=>row('Bank '+(i+1),bank.name+(bank.badge?' · '+bank.badge:''))).join('');
  const targets=Object.entries(o.targets||{}).filter(([k])=>o.goals.includes(k)&&k!=='survival')
    .map(([k,v])=>row(BW.labels[k],(k==='earnings'?'$':'')+v.toLocaleString('en-US')+(['return','mandate'].includes(k)?'%':''))).join('');
  return '<div class="netSettings45">'+heading('Banks')+banks+(targets?heading('Victory targets')+targets:'')+heading('Campaign settings')+list+'</div>';
}
function showLobby(s){
  const p=s.packet,g=p.game,o=g.opts;
  if(!p.lobby){
    page(s,s.root,'Everyone confirmed','<p data-net-state>'+esc(detail(s))+'</p>'+ticket(s),
      btn('enter','Enter campaign',true)+btn('back','Leave room'));
    return;
  }
  const pending=active(g).includes(p.pid)&&!p.lobby.includes(p.pid);
  const names=g.players.filter(x=>x.active).map(x=>{
    const b=g.banks.find(y=>y.id===x.bank);
    return '<div class="seatrow"><span>'+esc(x.name)+(x.id===p.pid?' (you)':'')+' · '+esc(b?.name||'Career')+
      (p.submitted?.includes(x.id)?' · plan locked':'')+'</span><small>'+ (p.lobby.includes(x.id)?'Confirmed':'Waiting')+'</small></div>';
  }).join('');
  const time=o.absence==='wait'||!o.deadline?'Wait for every active player':
    o.deadline+' min per turn plus '+o.grace+' min grace. Missed turns use '+
      ({delegate:'department limits',choice:'each player’s selection',ai:'interim AI'})[o.absence];
  const rules=[o.cities*6+' districts',o.banks+' starting banks',o.duration?o.duration+' months':'No time limit',o.contest+' rules',
    (o.goals||[]).map(k=>BW.labels[k]).join(', ')].filter(Boolean).join(' · ');
  const settings=lobbySettings(g);
  const overview='<p data-net-state>'+esc(detail(s))+'</p><p>'+(o.boomtowns?'4.4':'4.3')+' campaign · '+(o.boomtowns?(o.mainStreet?'Boomtowns, Bankcards &amp; Main Street':'Boomtowns &amp; Bankcards'):'Original rules')+' · '+esc(rules)+'</p>'+
    '<p>'+esc(time)+'. The timer starts only after all active seats confirm.'+
    (s.mode==='github'?' The host must check the room to begin.':'')+'</p>'+names+
    (s.links?'<p>Open <b>Private codes</b> to copy an invitation for each player.</p>':'');
  page(s,s.root,'Confirm the campaign',[['Room',overview],['Settings',settings],['Private codes',ticket(s)]],
    (pending?btn('ready','Confirm settings',true):'')+btn('sync','Check room')+btn('back','Leave room'));
}
async function restoreInput(s,el){
  const file=el.querySelector('#nw-restore')?.files?.[0];
  if(!file)return;
  if(file.size>16*1024*1024-32)fail('Choose a campaign backup smaller than 16 MB.');
  const data=JSON.parse(await file.text());
  const r=restore(data,s.mode);
  return backup(r);
}
function page(s,el,headline,body,actions){
  // A switch keeps connection fields and the private file input mounted.
  // Polling a lobby must not jump back to its first view or lose the reading position.
  const sections=Array.isArray(body)?body:[['Room',body]];
  const previous=el.querySelector('.netbox h2')?.textContent===headline?el.querySelector('.netMain45:not([hidden])'):null;
  const tab=previous?.getAttribute('aria-label'),offset=previous?.scrollTop||0;
  const names=sections.map(([name])=>name);
  const bar=names.length<2?'':'<nav class="tasks45 netTabs45" aria-label="Room views">'+
    names.map(name=>'<button type="button">'+esc(name)+'</button>').join('')+'</nav>';
  el.innerHTML=style+'<div class="netbox panel"><div class="netlabel">Branch Wars &nbsp; / &nbsp; '+title[s.mode]+'</div><h2>'+esc(headline)+'</h2>'+
    bar+sections.map(([name,text])=>'<section class="netMain45" aria-label="'+esc(name)+'">'+text+'</section>').join('')+
    '<div class="netline netfooter">'+actions+'</div><div data-net-error role="alert"></div></div>';
  const tabs=el.querySelectorAll('.netTabs45 button'),panels=el.querySelectorAll('.netMain45');
  function choose(i){
    panels.forEach((panel,j)=>{panel.hidden=i!==j});
    tabs.forEach((t,j)=>{if(i===j)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current')});
  }
  tabs.forEach((t,i)=>{t.onclick=()=>choose(i)});
  const initial=Math.max(0,names.indexOf(tab));
  choose(initial);
  panels[initial].scrollTop=offset;
  const picker=el.querySelector('#nw-restore');
  if(picker)picker.onchange=async()=>{
    const text=el.querySelector('[data-backup-summary]'),button=el.querySelector('[data-net="connect"]');
    button.disabled=true;
    const file=picker.files[0];
    try{
      const data=await restoreInput(s,el);
      if(file!==picker.files[0])return;
      if(data){
        const g=data.game;
        text.textContent='Restore month '+g.month+' · '+g.players.length+' human seats · '+Object.keys(data.locks).length+
          ' locked plans. This uses the saved banks, timers and rules. New codes and lobby confirmation are required.';
      }else text.textContent='';
      button.textContent=data?'Rehost saved campaign':'Create room';
      button.disabled=false;
    }catch(e){text.textContent=e.message+' Clear this selection to start a new campaign.'}
  };
  el.onclick=async e=>{
    const target=e.target.closest('button[data-net]');
    if(!target||target.disabled)return;
    const op=target.dataset.net;
    if(op==='back'){close();s.api.close();return;}
    if(op==='dismiss'){s.dialog?.close();return;}
    const error=el.querySelector('[data-net-error]');
    const read=id=>el.querySelector('#nw-'+id)?.value.trim();
    error.textContent='';
    target.disabled=true;
    const label=target.textContent;
    target.textContent='Working…';
    try{
      switch(op){
        case 'copy':{
          const t=target.parentElement.querySelector('textarea');
          t.focus();t.select();
          try{await navigator.clipboard.writeText(t.value);s.api.toast('Copied.');}
          catch{if(!document.execCommand('copy'))fail('The code is selected. Copy it using Ctrl+C.');}
          break;
        }
        case 'saveCode':{
          const box=target.parentElement.querySelector('textarea');
          const item=parseInvite(box.value);
          download('BranchWars-private-'+(item.pid||'peer')+'-'+(item.room||'connection')+'.txt',box.value,'text/plain');
          break;
        }
        case 'clearFile':picker.value='';await picker.onchange();break;
        case 'recall':{
          if(s.syncing||s.sending)fail('Wait for the current sync to finish.');
          const packet=s.packet,request={...confirmation(packet),id:packet.receipt?.id};
          s.sending=true;
          try{
            const result=s.mode==='hosted'?await hosted(s.link,'recall',request):await recallGit(s.repo,s.link,request);
            if(!isLive(s))return;
            accept(s,result.packet);
            if(s.packet.game.month===request.month&&!s.packet.locked){
              s.dialog?.close();
              s.api.enter(s.packet.game,s.packet.pid,result.plan);
              s.sending=false;saveDraft(result.plan);
              s.api.toast('Plan recalled. Review and lock it again before the deadline.');
            }
          }finally{s.sending=false}
          break;
        }
        case 'rematch':{
          if(s.syncing||s.sending)fail('Wait for the current sync to finish.');
          s.sending=true;
          try{
            const packet=s.mode==='hosted'?await hosted(s.link,'rematch',confirmation(s.packet)):(await voteGit(s.repo,s.link,s.packet)).packet;
            accept(s,packet);
            if(isLive(s)&&s.packet.game.over)manage();
          }finally{s.sending=false}
          break;
        }
        case 'backup':{
          if(s.packet.pid!=='p0')fail('Only the host can export a full campaign.');
          const data=s.r?backup(s.r):s.mode==='hosted'?await hosted(s.link,'backup'):await gitBackup(s.repo,s.link);
          download('BranchWars-PRIVATE-M'+data.game.month+'.json',JSON.stringify(data));
          break;
        }
        case 'ready':{
          if(s.syncing)fail('Checking the room. Try confirming again in a moment.');
          s.sending=true;
          try{
            const packet=s.mode==='hosted'?await hosted(s.link,'confirm',confirmation(s.packet)):
              (await confirmGit(s.repo,s.link,s.packet)).packet;
            accept(s,packet);
          }finally{s.sending=false}
          break;
        }
        case 'enter':enter(s);break;
        case 'observe':
        case 'sync':await sync(s,op==='observe');if(s.note)fail(s.note);break;
        case 'connect':{
          const file=s.opts?await restoreInput(s,el):null;
          if(s.mode==='hosted'){
            if(s.opts){
              const server=serverUrl(read('server'));
              const {id,keys,packet}=file?await post(server,'/restore',{file}):await post(server,'',{opts:s.opts});
              s.links=Object.keys(keys).map(pid=>({mode:'hosted',server,room:id,pid,key:keys[pid]}));
              s.link=s.links.find(x=>x.pid==='p0');
              s.packet=packet;
            }else{
              s.link=seatCode(read('code'),'hosted');
              s.packet=await hosted(s.link,'view');
            }
          }else if(s.mode==='github'){
            const link=s.opts?{repo:repoName(read('repo')),room:rand(12)}:seatCode(read('code'),'github');
            const repo=s.repo=repository(link.repo,link.room,read('token'));
            await repo.check();
            const result=s.opts?await createGit(repo,link,s.opts,file):await syncGit(repo,link);
            s.links=result.links;
            s.link=s.opts?s.links.find(x=>x.pid==='p0'):link;
            s.packet=result.packet;
          }
          if(!isLive(s))break;
          try{
            s.retry=retryStore(s.link,sessionStorage);
            const saved=await s.retry.load(s.packet);
            if(saved?.draft)s.recovered=saved.plan;
            else s.pendingOrder=saved;
          }catch{warnStorage(s)}
          if(!isLive(s))break;
          s.lastSeen=Date.now();
          watch(s);
          if(s.packet.lobby)showLobby(s);
          else if(s.opts){
            page(s,el,'Your room is ready','<p data-net-state>'+esc(detail(s))+'</p>'+ticket(s),
              btn('enter','Enter campaign',true)+btn('back','Leave room'));
          }else enter(s);
          break;
        }
        case 'resumePeer':
        case 'offer':{
          if(op==='resumePeer'){
            const r=JSON.parse(localStorage.getItem('bw4.peer.host')||'null');
            if(!r||r.version!==version||r.g?.opts?.mode!=='peer')fail('No local host checkpoint in this browser.');
            s.r=r;
          }
          if(!s.r)s.r=create({...s.opts,mode:'peer',humans:2,absence:'wait',deadline:0,grace:0});
          const offer=await peerOffer(s);
          page(s,el,'Connect your opponent',copyBox('1 · Send this private offer to the other player',offer)+codeInput('2 · Paste their answer here'),
            btn('accept','Connect',true)+btn(s.entered?'dismiss':'back',s.entered?'Close':'Back'));
          break;
        }
        case 'answer':{
          const answer=await peerReply(s,read('code'),'offer');
          page(s,el,'Return this answer',copyBox('Send the answer to the host',answer)+'<p>Keep this window open while the host connects. The campaign will open automatically.</p>',btn('back','Back'));
          break;
        }
        case 'accept':{
          await peerReply(s,read('code'),'answer');
          error.style.color='#176053';error.textContent='Connecting…';
          break;
        }
      }
    }catch(e){
      error.textContent=e.name==='OperationError'?'Could not open this private view. Check your invitation.':e.message;
    }finally{target.disabled=false;target.textContent=label;}
  };
}
function open(mode,opts,api){
  close();
  if(!own(title,mode))return api.toast('Unknown connection type.');
  const el=document.querySelector('#connections');
  const s=session={mode,root:el,api,opts};
  const createRoom=!!opts;
  let body='',actions='',instructions='';
  if(mode==='hosted'){
    const server=/^https?:$/.test(location.protocol)?location.origin:'http://127.0.0.1:8765';
    body=createRoom?
      '<p>Use the address of a running Core IIII server. Your invitation will include this address, so choose one your guests can reach.</p>'+
      field('server','Server address','https://game.example','url',server)+
      '<p class="muted">For a private LAN, open the host’s network address. For a local test, run <code>node server.cjs</code> in the game folder.</p>':
      '<p>Use your own invitation or saved resume code from a trusted host. This will contact the included room server.</p>'+codeInput('Private seat code');
  }
  if(mode==='github'){
    body='<p>The host’s browser settles turns. Other players can close the game after submitting. The designated host can read every order.</p>'+
      (createRoom?field('repo','Private GitHub repository','owner/repository'):codeInput('Private seat code'))+
      field('token','Your own GitHub token','Session only','password')+
      '<p>Use a private repository. Each player needs their own token with Contents read and write access to it.</p>';
    instructions='<h3>Connect to a private repository</h3><ol>'+
      '<li>Use a private repository with an initial commit on its default branch. Invite each player with write access.</li>'+
      '<li>'+(createRoom?'Paste the GitHub repository URL or owner/repository.':'Use the seat code sent by the host.')+
      ' Every player needs their own token with Contents read and write for this repository. Tokens stay in memory.</li>'+
      '<li>Keep your own resume code private. Save it before leaving. If a submission is interrupted, rejoin with the same browser and review the pending plan.</li></ol>';
  }
  if(mode==='peer'){
    body='<p>Invite one other human player directly. Both browsers need a working WebRTC path. Keep the host’s window open. Use a hosted room if your networks cannot connect.</p>';
    if(createRoom){
      actions=btn('offer','Generate offer',true)+btn('resumePeer','Resume last hosted peer game');
    }else{
      body+=codeInput('Paste a private offer from the host');
      actions=btn('answer','Generate answer',true);
    }
  }else actions=btn('connect',createRoom?'Create room':'Join or resume',true);
  const panels=[['Connection',body]];
  if(instructions)panels.push(['Instructions',instructions]);
  if(createRoom&&mode!=='peer')panels.push(['Restore','<h3>Rehost a saved campaign</h3>'+
    '<p>Choose a trusted Core IIII host backup or unfinished Pass & Play file. Rehosting sends all private books and locked plans to this new room. The original stays separate.</p>'+
    '<label for="nw-restore">Private campaign file</label><input id="nw-restore" type="file" accept=".json,application/json">'+
    '<p data-backup-summary role="status"></p>'+btn('clearFile','Clear selection')]);
  page(s,el,createRoom?'Host a campaign':'Join a campaign',panels,actions+btn('back','Back'));
}
function manage(){
  const s=session;
  if(!s?.packet)return;
  s.dialog?.remove();
  const d=s.dialog=document.createElement('dialog');
  d.className='netdlg';
  document.body.appendChild(d);
  d.onclose=()=>d.remove();
  let actions=btn('dismiss','Return to bank',true);
  if(s.mode!=='peer')actions+=btn('sync','Check room');
  else if(s.r)actions+=btn('offer','Reconnect opponent');
  if(s.packet.pid==='p0'&&!s.packet.count&&!s.packet.game.over)actions+=btn('observe','Watch next AI month');
  const packet=s.packet;
  let decision='';
  if(s.mode!=='peer'&&packet.game.over){
    decision='<p>A unanimous vote restarts the same seed and rules for every human seat in this room. Save the final report before voting. Votes are final.</p>';
    if(!packet.votes?.includes(packet.pid))actions+=btn('rematch','Vote for a rematch');
    else decision+='<p>Your vote is recorded. Waiting for all players.</p>';
  }else if(s.mode!=='peer'&&packet.game.opts.recall&&packet.locked&&packet.receipt?.month===packet.game.month&&!packet.restoredLock){
    actions+=btn('recall','Recall my plan');
    decision='<p>Recall before settlement to edit your own orders. You must lock them again. The deadline stays the same.</p>';
  }
  const panels=[['Room','<p data-net-state>'+esc(detail(s))+'</p>'+decision]];
  if(s.mode==='peer')panels[0][1]+=ticket(s);
  else panels.push(['Private codes',ticket(s)]);
  if(s.packet.pid==='p0')panels.push(['Backup','<h3>Host backup & recovery</h3>'+
    '<p>This private file contains every player’s financial records, objectives and locked plans. Keep it to yourself. It opens offline in Pass & Play or in a new hosted or GitHub room with fresh invitations. The original room keeps running.</p>'+
    btn('backup','Download private backup')]);
  page(s,d,'Campaign connection',panels,actions);
  d.showModal();
}
root.Net={open,close,submit,manage,status,saveDraft,locked:()=>!!session?.packet?.locked,Room,Git};
})(globalThis);

