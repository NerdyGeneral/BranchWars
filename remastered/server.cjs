'use strict';
// Branch Wars Core IIII room service. One process per data directory.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
for(const source of ['economy','industry','core','net']) require('./src/'+source+'.js');
const {Room}=globalThis.Net;
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const MAX=512*1024;
function start({dir=path.join(os.homedir(),'.branch-wars-iiii'),clock=Date.now,tickMs=5000}={}){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  // No second writer survives a competing startup. Stale locks can be cleared after a crash.
  const lockPath=path.join(dir,'service.lock');
  try{
    fs.writeFileSync(lockPath,String(process.pid),{flag:'wx',mode:0o600});
  }catch(e){
    if(e.code!=='EEXIST') throw e;
    const old=Number(fs.readFileSync(lockPath,'utf-8'));
    let stale=false;
    if(Number.isSafeInteger(old)&&old>0){
      try{process.kill(old,0)}catch(err){stale=err.code==='ESRCH';}
    }
    if(!stale) throw Error('The room directory is already in use. Stop the other service before starting.');
    fs.unlinkSync(lockPath);
    fs.writeFileSync(lockPath,String(process.pid),{flag:'wx',mode:0o600});
  }
  const rooms=new Map();
  function persist(id,room) {
    const file=path.join(dir,id+'.json'),temp=file+'.'+Room.rand(8)+'.tmp';
    fs.writeFileSync(temp,JSON.stringify(room),{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(temp,file);
    rooms.set(id,room);
  }
  for(const file of fs.readdirSync(dir)){
    if(!/^[A-Za-z0-9_-]{16}\.json$/.test(file))continue;
    try{
      const r=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
      if(r.version!==1||!r.auth) throw Error('Unsupported room version.');
      rooms.set(file.slice(0,-5),r);
    }catch(e){ console.error('Room unavailable',file,e.message); }
  }
  function tick(){
    for(const [id,room] of rooms){
      if(!room.due||room.due>clock()||room.g.over)continue;
      try{
        const next={...room};
        if(Room.advance(next,clock()))persist(id,next);
      }catch(e){console.error('Could not settle',id,e.message);}
    }
  }
  tick();
  const timer=setInterval(tick,tickMs);
  timer.unref();
  const server = http.createServer(async (req,res)=>{
    function out(status,data){
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(data));
    }
    try{
      const u=new URL(req.url,'http://localhost');
      if(req.method==='GET' && ['/','/BranchWars-Core-IIII.html'].includes(u.pathname)){
        const file=path.join(__dirname,'BranchWars-Core-IIII.html');
        if(!fs.existsSync(file))return out(503,{error:'Build BranchWars-Core-IIII.html first.'});
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
        fs.createReadStream(file).pipe(res);
        return;
      }
      // Downloaded game clients have a file:// (null) origin. Other browser origins use this service's copy.
      const origin=req.headers.origin;
      if(origin==='null')res.setHeader('Access-Control-Allow-Origin','null');
      if(origin && origin!=='null'&&new URL(origin).host!==req.headers.host)return out(403,{error:'Open the game on this room server.'});
      if(req.method==='OPTIONS'){
        res.writeHead(204,{'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type,authorization'});
        return res.end();
      }
      if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers['content-type']||''))return out(400,{error:'Use a JSON request.'});
      const chunks=[];let size=0;
      for await(const chunk of req) {
        size+=chunk.length;
        if(size>(u.pathname==='/api/rooms/restore'?16*1024*1024:MAX))return out(413,{error:'Submission too large.'});
        chunks.push(chunk);
      }
      let x;
      try{x=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return out(400,{error:'Malformed request.'});}
      if(!x||typeof x!=='object')return out(400,{error:'Malformed request.'});
      if(u.pathname==='/api/rooms'||u.pathname==='/api/rooms/restore'){
        const r=u.pathname.endsWith('/restore')?Room.restore(x.file,'hosted',clock()):Room.create({...x.opts,mode:'hosted'},clock());
        const id=Room.rand(12), keys={};
        r.auth={};
        for(const p of r.g.players){
          keys[p.id]=Room.rand(32);
          r.auth[p.id]=digest(keys[p.id]);
        }
        persist(id,r);
        return out(201,{id,keys,packet:Room.view(r,'p0')});
      }
      const match=u.pathname.match(/^\/api\/rooms\/([A-Za-z0-9_-]{16})\/(view|lock|observe|confirm|backup|recall|rematch)$/);
      if(!match||!rooms.has(match[1]))return out(404,{error:'Room not found.'});
      const [,id,op]=match,r=rooms.get(id);
      const key=(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
      const pid=key&&Object.keys(r.auth).find(p=>r.auth[p]===digest(key));
      if(!pid)return out(403,{error:'Check your invitation.'});
      const next={...r,orders:{...r.orders},receipts:{...r.receipts}};
      let changed=Room.advance(next,clock());
      if(changed)persist(id,next);
      if(op==='backup'){
        if(pid!=='p0')return out(403,{error:'Only the host can export a complete campaign.'});
        return out(200,Room.backup(next));
      }
      if(op==='recall'){
        const plan=Room.recall(next,pid,x,clock());
        persist(id,next);
        return out(200,{packet:Room.view(next,pid),plan});
      }
      if(op==='rematch'){
        Room.vote(next,pid,x,clock());persist(id,next);
      }else if(op==='confirm'){
        if(Room.confirmSeat(next,pid,x,clock()))persist(id,next);
      }else if(op==='lock'){
        if(Room.lock(next,pid,x)){
          Room.advance(next,clock());
          persist(id,next);
        }
      }else if(op==='observe'){
        if(pid!=='p0'||x.month!==next.g.month||BW.players(next.g).length)return out(409,{error:'Observation unavailable.'});
        if(Room.advance(next,clock(),true))persist(id,next);
      }
      if(op==='view'&&!next.g.opts.recall&&!next.g.over&&!next.match&&!next.confirmed&&!x.inLobby&&x.month===next.g.month&&x.ready===Object.keys(next.orders).length)return out(200,{unchanged:true});
      return out(200,Room.view(next,pid));
    }catch(e){
      if(!res.headersSent)out(e.code?500:400,{error:e.code?'Retry after the room server checks its storage.':String(e.message).slice(0,220)});
      else res.destroy();
    }
  });
  server.on('close',()=>{clearInterval(timer);try{if(fs.readFileSync(lockPath,'utf8')===String(process.pid))fs.unlinkSync(lockPath);}catch{}});
  return server;
}
// The launcher never chooses a LAN interface automatically. Only private
// IPv4 addresses appear in the menu, and the user can stay on loopback.
function choices(networks=os.networkInterfaces()){
  const options=[{title:'Only this computer',host:'127.0.0.1'}];
  for(const [name,rows] of Object.entries(networks))for(const item of rows||[]){
    if(item.internal||item.family!=='IPv4'||!require('node:net').isIPv4(item.address))continue;
    const [a,b]=item.address.split('.').map(Number);
    if(!(a===10||a===192&&b===168||a===172&&b>=16&&b<=31))continue;
    if(!options.some(x=>x.host===item.address))options.push({title:name,host:item.address});
  }
  return options;
}
async function chooseAddress(){
  const options=choices();
  console.log('Branch Wars private room launcher\n');
  console.log('Choose a trusted network only. Anyone who can reach this address can create a room.');
  options.forEach((x,i)=>console.log('  '+(i+1)+'  '+x.title+'  '+x.host));
  if(options.length===1)console.log('No private IPv4 network detected.');
  const prompt=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
  try{
    const answer=(await prompt.question('Address number (Enter for this computer only, Q to cancel) > ')).trim()||'1';
    if(/^q$/i.test(answer))return null;
    if(!/^\d+$/.test(answer)||!options[Number(answer)-1])throw Error('Choose a number shown in the list.');
    return options[Number(answer)-1].host;
  }finally{prompt.close()}
}
module.exports={start,choices};
if(require.main===module){
  const args=process.argv.slice(2);
  const option=(key,def)=>args.includes(key)?args[args.indexOf(key)+1]:def;
  const port=Number(option('--port',8765));
  const dir=path.resolve(option('--data',path.join(os.homedir(),'.branch-wars-iiii')));
  async function run(){
    const host=args.includes('--choose-lan')?await chooseAddress():option('--host','127.0.0.1');
    if(!host)return;
    const service=start({dir});
    service.on('error',e=>{
      console.error(e.code==='EADDRINUSE'?'That address is already in use. Check for another running room server.':e.message);
      service.close();process.exitCode=1;
    });
    service.listen(port,host,()=>console.log('Open this address in your browser\nhttp://'+host+':'+service.address().port+'\nRooms in '+dir+'\nLeave this window open to process deadlines. Press Ctrl+C to stop.'));
    for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>service.close(()=>process.exit(0)));
  }
  run().catch(e=>{console.error(e.message);process.exitCode=1});
}
