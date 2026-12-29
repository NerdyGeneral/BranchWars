'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../src/direct-folder.js'),'utf8');
const hostFile='BranchWars-Direct-host.json', guestFile='BranchWars-Direct-guest.json';

// One deterministic virtual clock for two pages. A write becomes visible
// to the other page only after the handles' writable stream closes.
function fixture(){
  const files=new Map(), timers=new Map(), writes=[], messages=[], commands=[];
  let now=0,sequence=0,connected=false,offers=0;
  const directory={
    async getFileHandle(name,{create}){
      if(!files.has(name)){
        if(!create)throw new DOMException('Missing','NotFoundError');
        files.set(name,'');
      }
      return {
        async getFile(){return new Blob([files.get(name)]);},
        async createWritable(){
          let text;
          return {
            async write(value){text=value;},
            async abort(){text=undefined;},
            async close(){files.set(name,text);writes.push([name,JSON.parse(text)]);}
          };
        }
      };
    }
  };
  const context=vm.createContext({
    crypto:require('node:crypto').webcrypto,TextEncoder,Date:{now:()=>now},
    setTimeout(fn,ms){timers.set(++sequence,{at:now+ms,fn});return sequence;},
    clearTimeout(id){timers.delete(id);}
  });
  vm.runInContext(source,context);
  const api=context.DirectFolder;
  async function tick(ms=1000){
    const end=now+ms;
    while(timers.size){
      const [id,t]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(t.at>end)break;
      timers.delete(id);now=t.at;
      await t.fn();
    }
    now=end;
  }
  function start(role,overrides={}){
    return api.start(directory,role,{
      status:text=>messages.push([role,text]),connected:()=>connected,
      async offer(){commands.push('offer');return 'invite-'+(++offers);},
      async reply(code){commands.push('reply '+code);return 'for-'+code;},
      async accept(code){commands.push('accept '+code);connected=true;},
      ...overrides
    });
  }
  return {api,context,directory,files,timers,writes,messages,commands,tick,start,drop(){connected=false;}};
}

test('Folder picker requires a supported secure context and explicit read/write access',async()=>{
  const f=fixture();
  assert.equal(f.api.available(),false);
  await assert.rejects(f.api.choose(),/private codes/);
  f.context.showDirectoryPicker=opts=>{assert.equal(opts.mode,'readwrite');return f.directory;};
  assert.equal(f.api.available(),true);
  assert.equal(await f.api.choose(),f.directory);
  f.context.isSecureContext=false;
  assert.equal(f.api.available(),false);
  assert.throws(()=>f.start('other'),/Direct role/);
});

test('Either player can arrive first. A dropped connection gets a fresh pair and leaves no codes after connection',async()=>{
  for(const first of ['host','guest']){
    const f=fixture(),one=f.start(first);
    await f.tick(5000);
    assert.deepEqual(f.commands,[]);
    const two=f.start(first==='guest'?'host':'guest');
    await f.tick(7000);
    assert.deepEqual(f.commands,['offer','reply invite-1','accept for-invite-1']);
    assert.deepEqual([...f.files.keys()].sort(),[guestFile,hostFile]);
    for(const [name,blob] of f.files){
      assert.deepEqual(JSON.parse(blob),{protocol:'BranchWars.Direct/1',role:name===hostFile?'host':'guest'});
    }
    const count=f.writes.length;
    await f.tick(120000);
    assert.equal(f.writes.length,count);
    f.drop();
    await f.tick(7000);
    assert.deepEqual(f.commands.slice(3),['offer','reply invite-2','accept for-invite-2']);
    one.stop();two.stop();f.drop();await f.tick(10000);
    assert.equal(f.timers.size,0);
  }
});

test('Abandoned codes, guest reloads and host reloads cannot reuse an old exchange',async()=>{
  const f=fixture();
  let h=f.start('host'),g=f.start('guest');
  await f.tick(1000); // reply has been written, host has not consumed it
  assert.deepEqual(f.commands,['offer','reply invite-1']);
  const oldFiles=new Map(f.files);
  h.stop();g.stop();g=f.start('guest');
  await f.tick(5000);
  assert.deepEqual(f.commands,['offer','reply invite-1']);
  h=f.start('host');
  await f.tick(8000);
  assert.deepEqual(f.commands.slice(2),['offer','reply invite-2','accept for-invite-2']);
  f.drop();g.stop();
  f.files.set(guestFile,oldFiles.get(guestFile));
  await f.tick(5000);
  assert.equal(f.commands.length,5);
  g=f.start('guest');
  await f.tick(8000);
  assert.deepEqual(f.commands.slice(5),['offer','reply invite-3','accept for-invite-3']);
  h.stop();g.stop();
});

test('A stalled connection retries automatically without repeated acceptance of a reply',async()=>{
  const f=fixture();
  const host=f.start('host',{accept:async code=>f.commands.push('stalled '+code)}),guest=f.start('guest');
  await f.tick(21000);
  assert.deepEqual(f.commands,['offer','reply invite-1','stalled for-invite-1']);
  await f.tick(11000);
  assert.deepEqual(f.commands.slice(3),['offer','reply invite-2','stalled for-invite-2']);
  host.stop();guest.stop();
});

test('Stop or retry during invitation gathering cannot publish a late code',async()=>{
  for(const op of ['stop','retry']){
    const f=fixture();
    let host,attempts=0;
    host=f.start('host',{async offer(){
      await Promise.resolve();
      if(++attempts===1){host[op]();return 'abandoned';}
      return 'replacement';
    }});
    const guest=f.start('guest');
    await f.tick(10000);
    assert.ok(!f.writes.some(([,record])=>record.code==='abandoned'));
    assert.deepEqual(f.commands,op==='stop'?[]:['reply replacement','accept for-replacement']);
    host.stop();guest.stop();
  }
});

test('No overwriting unrelated files or silently continuing after permission errors',async()=>{
  const f=fixture();
  f.files.set(hostFile,'personal data');
  const host=f.start('host');
  await f.tick();
  assert.equal(f.files.get(hostFile),'personal data');
  assert.match(f.messages.at(-1)[1],/dedicated folder/);
  assert.equal(f.timers.size,0);
  f.files.delete(hostFile);
  const open=f.directory.getFileHandle;
  f.directory.getFileHandle=async()=>{throw new DOMException('Not allowed','NotAllowedError');};
  host.retry();await f.tick();
  assert.match(f.messages.at(-1)[1],/access denied/);
  f.directory.getFileHandle=open;
  host.retry();const guest=f.start('guest');await f.tick(6000);
  assert.equal(f.commands.at(-1),'accept for-invite-1');
  host.stop();guest.stop();
});

test('Without a network route the folder cannot publish an unusable invite',async()=>{
  const f=fixture();
  const host=f.start('host',{offer:async()=>{throw Error('No usable network route for Direct play.');}});
  const guest=f.start('guest');
  await f.tick(5000);
  assert.match(f.messages.filter(([role])=>role==='host').at(-1)[1],/network route/);
  assert.ok(f.writes.every(([,data])=>!data.code));
  assert.deepEqual(f.commands,[]);
  host.stop();guest.stop();
});

test('Switching to manual codes during a write aborts the pending file change',async()=>{
  const f=fixture();
  const open=f.directory.getFileHandle;
  let host,aborted=false;
  f.directory.getFileHandle=async(...args)=>{
    const file=await open(...args);
    file.createWritable=async()=>({
      async write(){host.stop();},
      async abort(){aborted=true;},
      async close(){assert.fail('An abandoned session cannot commit a new challenge');}
    });
    return file;
  };
  host=f.start('host');
  await f.tick(5000);
  assert.equal(aborted,true);
  assert.equal(f.timers.size,0);
  assert.deepEqual(f.messages,[]);
});
