/* Direct lobby and in-game connection tools. No room server or accounts. */
(function(root){
'use strict';
function create(s,{btn,esc,page,manage,create:room,rand,detail,live,refresh,encode,decode,linked,lost,receive}){
  let host=false,link,folder,folderText='',wait,screen=0,unread=0,checkpoints=[],saved=false;
  const messages=[];
  const connected=()=>!!link?.connected();
  const element=()=>s.entered?s.dialog:s.root;
  const node=selector=>element()?.querySelector(selector);
  const alive=id=>live()&&id===screen;
  const name=()=>host?'Host':'Guest';
  function checkpoint(){
    try{DirectStore.save(s.r);saved=true}
    catch(err){
      if(!s.storageWarning)s.api.toast(err.conflict?err.message:'Host autosave failed. Download a private backup before closing.');
      s.storageWarning=true;saved=false;
    }
  }
  function progress(){
    const p=s.packet;
    return p.game.over?'Final':p.ready+'/'+p.count+' locked';
  }
  function compact(){
    if(!connected())return 'Reconnect';
    if(unread)return unread+' new';
    return link.health()==='Connected'?progress():link.health();
  }
  function status(){
    const health=link.health(),p=s.packet;
    const turn=(!connected()||p.game.over)?'':p.locked?'Waiting for '+(host?'guest':'host'):'Your move';
    return [health,progress(),unread?unread+' new':turn].filter(Boolean).join(' · ');
  }
  function note(message,error=false){
    const text=node('[data-direct-note]'),problem=node('[data-net-error]');
    if(text)text.textContent=error?'':message;
    if(problem)problem.textContent=error?message:'';
    if(!text&&error&&s.entered)s.api.toast(message);
  }
  function clearWait(){clearTimeout(wait)}
  function help(id,delay){
    clearWait();
    wait=setTimeout(()=>{
      if(!alive(id))return;
      note(host?'Still waiting. Check that you share a network. Send a new invite or try a hosted room.':
        'Waiting for the host. Check that they pasted your reply, or ask for a new invite.',true);
    },delay);
  }
  function stopFolder(){
    folder?.stop();folder=null;folderText='';
  }
  function reset(){
    ++screen;clearWait();stopFolder();link?.stop();link=null;
  }
  function startLink(){
    return DirectLink.create({host,encode,decode,
      expectedGame:p=>!s.packet||(s.packet.game.id===p.game.id&&s.packet.game.month<=p.game.month&&
        (!s.packet.locked||s.packet.game.month<p.game.month||p.locked)),
      onOpen(){
        if(!live())return;
        ++screen;clearWait();s.note='';
        if(s.dialog?.open&&s.dialog.querySelector('[data-direct-note]'))s.dialog.close();
        linked();refresh();
      },
      onClose(){
        if(!live())return;
        lost();folder?.retry();s.note=folder?'Reconnecting through the shared folder.':'Choose Rejoin to exchange fresh codes.';
        refresh();s.api.toast('Direct connection lost. '+s.note);
      },
      onStatus:refresh,
      onError:text=>{clearWait();note(text,true)},
      async onPacket(message){
        if(typeof message.chat==='string'){
          if(message.chat.trim())record(false,message.chat.trim().slice(0,400));
        }else await receive(message);
      }
    });
  }
  function chooseRole(role,checkpoint){
    reset();
    host=role==='host';
    s.r=host?(checkpoint||room({...s.opts,mode:'peer',humans:2,absence:'wait',deadline:0,grace:0})):null;
    if(host)s.r.directKeys??={p0:rand(32),p1:rand(32)};
    link=startLink();
  }
  function roleTabs(role){
    if(s.entered)return '';
    const tabs=[['host','Host game'],['guest','Join game']];
    if(checkpoints.length)tabs.push(['resume','Resume']);
    return '<nav class="directRoles" aria-label="Direct play">'+tabs.map(([id,title])=>
      '<button data-net="'+id+'" '+(role===id?'aria-current="page" disabled':'')+'>'+title+'</button>').join('')+'</nav>';
  }
  function open(role){
    checkpoints=DirectStore.list();
    if(role==='resume'){
      reset();
      const rows=checkpoints.map((c,i)=>'<div class="directSave"><div><strong>'+esc(c.name)+'</strong><small>Month '+c.month+
        (c.time?' · '+esc(new Date(c.time).toLocaleString()):' · Last hosted game')+'</small></div>'+
        '<button data-net="resumePeer" data-save="'+i+'">Resume</button></div>').join('');
      page(s,s.root,'Direct play',roleTabs(role)+'<h3>Hosted on this browser</h3><p>Pick a checkpoint and send a fresh invite. Guests use Join game.</p>'+
        (rows||'<p>No hosted games here yet.</p>'),btn('back','Back'));
      return;
    }
    chooseRole(role);
    pairing();
  }
  function intro(showHelp){
    const g=s.r?.g;
    return roleTabs(host?'host':'guest')+
      '<div class="directIntro"><div class="upper">'+(s.entered?'Return to campaign':host?'Hosting on this device':'Joining as guest')+'</div>'+
      '<h3>'+(host?esc(DirectStore.nameOf(s.r))+' · Month '+g.month:'Connect to the host')+'</h3>'+
      (showHelp?'<p>'+(host?'Send your invite privately. Keep this window open until the other player replies.':
        'Ask the host for a fresh invite. Both devices need a direct network connection.')+'</p>':'')+'</div>';
  }
  function input(label){
    return '<label for="nw-code">'+esc(label)+'</label><textarea id="nw-code" rows="3" maxlength="96000" placeholder="Paste the complete code" spellcheck="false" autocomplete="off"></textarea>';
  }
  function output(label,code){
    return '<section class="directOut"><label for="nw-out">'+esc(label)+'</label><textarea readonly id="nw-out" rows="3" spellcheck="false">'+esc(code)+'</textarea>'+
      btn('copy',host?'Copy invite':'Copy reply',true)+btn('saveCode','Save code')+(host?btn('offer','New invite'):'')+'</section>';
  }
  function render(body,actions,extra=true){
    const el=element();
    if(!el)return;
    const leave=s.entered?btn('dismiss','Close'):btn('back','Back');
    const folderOption=extra&&DirectFolder.available()?'<div class="directOption">'+btn('folder','Use shared folder')+
      '<small>Optional auto-reconnect. Pick the same dedicated folder, shared only with your opponent.</small></div>':'';
    page(s,el,s.entered?'Rejoin game':'Direct play',intro(extra)+body+
      '<div role="status" data-direct-note></div>'+folderOption,
      actions+leave+(!s.entered?btn('hosted','Hosted room'):''));
    el.querySelector('.netbox').classList.add('directPair');
  }
  async function pairing(){
    const id=++screen;clearWait();stopFolder();link.cancel();
    if(!host){
      render(input('1 · Paste the host’s invite'),btn('answer','Make reply',true));
      return;
    }
    render('','',false);
    note('Checking for a local network route…');
    try{
      const code=await link.offer();
      if(!alive(id))return;
      render(output('1 · Send this private invite',code)+input('2 · Paste the other player’s reply'),btn('accept','Connect',true));
    }catch(e){
      if(!alive(id))return;
      render('<div class="directNotice"><h3>Direct play is unavailable</h3>'+
        '<p>Check that both devices are on the same local network. Try again in a different browser if this one blocks local connections.</p>'+
        '<p>A hosted room requires a running Branch Wars server.</p></div>',btn('offer','Retry',true),false);
      note(e.message,true);
    }
  }
  async function folderMode(){
    const id=screen;
    let dir;
    try{dir=await DirectFolder.choose()}catch(e){if(e.name==='AbortError')return;throw e}
    if(!alive(id))return;
    clearWait();link.cancel();stopFolder();
    const active=++screen;
    render('<h3>Shared folder · '+esc(dir.name)+'</h3><p>This folder exchanges connection codes only. Both players must select it again after a reload.</p>',
      btn('retryFolder','Retry')+btn('manual','Use codes'),false);
    const chosen=link;
    folder=DirectFolder.start(dir,host?'host':'guest',{
      offer:chosen.offer,reply:chosen.reply,accept:chosen.accept,connected:chosen.connected,
      status(text){
        if(!live()||link!==chosen)return;
        folderText=text;
        if(alive(active))note(text);
        const label=node('[data-folder-state]');
        if(label)label.textContent=text;
      }
    });
  }
  function showChat(){
    const log=node('[data-chat-log]');
    if(!log)return;
    log.innerHTML=messages.map(m=>'<div class="directBubble'+(m.me?' mine':'')+'"><b>'+
      (m.me?'You':host?'Guest':'Host')+' · M'+m.month+'</b><span>'+esc(m.text)+'</span></div>').join('')||
      '<p>Messages stay in these windows and disappear on reload.</p>';
    log.scrollTop=log.scrollHeight;
  }
  function record(me,text){
    messages.push({me,text,month:s.packet?.game.month||1});
    if(messages.length>60)messages.shift();
    if(!me&&(!s.dialog?.open||node('[data-chat-log]')?.closest('section')?.hidden))unread++;
    showChat();refresh();
  }
  function showTab(tab,el){
    if(tab==='Chat'){
      unread=0;showChat();refresh();
      if(el.open)el.querySelector('#nw-chat')?.focus();
    }
  }
  function updateRoom(){
    const list=node('[data-direct-banks]');
    if(!list)return;
    const p=s.packet;
    const rows=p.game.players.map(player=>{
      const bank=p.game.banks.find(b=>b.id===player.bank);
      const locked=p.submitted?.includes(player.id);
      return '<div class="directBank"><span><strong>'+esc(bank?.name||player.name)+'</strong><small>'+
        (player.id==='p0'?'Host':'Guest')+(p.pid===player.id?' · You':'')+'</small></span>'+
        '<span class="'+(locked?'done':'')+'">'+(p.game.over?'Final':!player.active?'Spectating':locked?'Plan locked':'Planning')+'</span></div>';
    }).join('');
    if(list.innerHTML!==rows)list.innerHTML=rows;
  }
  function panels(items){
    items[0][1]='<div class="directRoom"><div class="upper">'+name()+' · Month '+s.packet.game.month+'</div>'+
      '<strong data-net-state role="status">'+esc(detail(s))+'</strong></div><div data-direct-banks></div>'+
      (folder?'<p data-folder-state>'+esc(folderText)+'</p>'+(!connected()?btn('retryFolder','Retry'):'')+btn('stopFolder','Stop auto-reconnect'):'')+
      '<p>'+(host?'Share a new invite to reconnect the guest.':'Rejoin using a fresh invite from the host.')+
      (connected()?' Your current connection stays open during setup.':' Select Rejoin below to continue.')+'</p>'+
      (!folder&&DirectFolder.available()?btn('folder','Use shared folder'):'');
    if(!link.legacy())items.push(['Chat','<div role="log" aria-label="Direct chat" data-chat-log></div>'+
      '<div class="directComposer"><input aria-label="Message" id="nw-chat" autocomplete="off" maxlength="400" placeholder="Message your opponent">'+btn('sendChat','Send',true)+'</div>']);
    if(host)items.push(['Checkpoint','<h3>Host checkpoint</h3><p>Saved on this browser after each lock and month close. Keep backups private.</p>'+
      '<label for="nw-title">Campaign name</label><div class="directComposer"><input id="nw-title" maxlength="48" value="'+esc(DirectStore.nameOf(s.r))+'">'+
      btn('rename','Rename')+'</div><p data-save-state role="status">'+(saved?'Saved · Month '+s.r.g.month:'Storage unavailable. Download a backup.')+'</p>']);
  }
  function leftDialog(){
    // Invalidate a pending view update, keeping an already shared invite usable.
    ++screen;clearWait();
  }
  function afterManage(el){
    updateRoom();showChat();
    const input=el.querySelector('#nw-chat');
    if(input)input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();el.querySelector('[data-net="sendChat"]').click()}
    };
    if(unread)el.querySelectorAll('.netTabs45 button')[1]?.click();
  }
  async function action(op,el,target,read){
    const id=screen;
    switch(op){
      case 'host':case 'guest':case 'resume':return open(op);
      case 'resumePeer':chooseRole('host',DirectStore.load(checkpoints[+target.dataset.save]));return pairing();
      case 'rejoin':case 'manual':case 'offer':return pairing();
      case 'hosted':return s.api.hosted(!host);
      case 'folder':return folderMode();
      case 'retryFolder':link.cancel();folder.retry();return;
      case 'stopFolder':stopFolder();link.cancel();return manage();
      case 'answer':{
        const code=await link.reply(read('code'));
        if(!alive(id))return;
        render(output('2 · Send this reply to the host',code),btn('manual','New invite'));
        note('Waiting for the host to paste your reply. Keep this window open.');
        help(id,45000);return;
      }
      case 'accept':
        await link.accept(read('code'));
        if(!alive(id))return;
        note('Connecting…');help(id,12000);return;
      case 'rename':{
        const text=read('title');
        if(!text)throw Error('Enter a campaign name.');
        s.r.directName=text.slice(0,48);checkpoint();
        el.querySelector('[data-save-state]').textContent=saved?'Saved as '+s.r.directName:'Could not save. Download a backup.';
        return;
      }
      case 'sendChat':{
        const text=read('chat')?.slice(0,400);
        if(!text)return;
        if(!link.send({chat:text}))throw Error('Rejoin before sending a message.');
        record(true,text);
        el.querySelector('#nw-chat').value='';el.querySelector('#nw-chat').focus();return;
      }
    }
  }
  return {action,open,connected,compact,status,panels,afterManage,showTab,checkpoint,leftDialog,updateRoom,
    send:message=>link.send(message),stop:reset};
}
root.Direct={create};
})(globalThis);
