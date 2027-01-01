"""Online Game through the real screens. Two separate browser profiles meet over
in-memory relay servers. No request leaves this computer."""
import json,pathlib,sys,hashlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
URL=(ROOT/'BranchWars-Core-IIII.html').as_uri()
store=[];subs=[];frames=[]
def match(f,e):
    if 'ids' in f and e['id'] not in f['ids']:return False
    if 'kinds' in f and e['kind'] not in f['kinds']:return False
    if 'authors' in f and e['pubkey'] not in f['authors']:return False
    if e['created_at']<f.get('since',0):return False
    return all(any(t[0]==k[1:] and t[1] in v for t in e['tags']) for k,v in f.items() if k[0]=='#')
def relay(ws):
    def receive(raw):
        frames.append(raw);m=json.loads(raw)
        if m[0]=='REQ':
            subs[:]=[s for s in subs if not(s[0] is ws and s[1]==m[1])];subs.append((ws,m[1],m[2:]))
            for e in list(store):
                if any(match(f,e) for f in m[2:]):ws.send(json.dumps(['EVENT',m[1],e]))
            ws.send(json.dumps(['EOSE',m[1]]))
        elif m[0]=='CLOSE':subs[:]=[s for s in subs if not(s[0] is ws and s[1]==m[1])]
        elif m[0]=='EVENT':
            e=m[1];ws.send(json.dumps(['OK',e['id'],True,'']))
            if e['kind']==5:
                ids=[t[1] for t in e['tags'] if t[0]=='e'];store[:]=[x for x in store if x['id'] not in ids and not(x['pubkey']==e['pubkey'])]
            elif e['kind']>=30000:
                store[:]=[x for x in store if x['pubkey']!=e['pubkey']];store.append(e)
            for s,i,fs in list(subs):
                if any(match(f,e) for f in fs):
                    try:s.send(json.dumps(['EVENT',i,e]))
                    except Exception:subs[:]=[row for row in subs if row[0] is not s]
    ws.on_message(receive)
    # Chromium may omit a close code during navigation. Let the route handle
    # closes and retire this profile's subscriptions when it navigates away.
with sync_playwright() as p:
    b=p.chromium.launch();errors=[]
    def profile():
        c=b.new_context(viewport={'width':1366,'height':768})
        sockets=set()
        def attach(ws):
            sockets.add(ws)
            relay(ws)
        def retire(_):
            subs[:]=[row for row in subs if row[0] not in sockets]
            sockets.clear()
        c.route_web_socket('wss://**',attach)
        x=c.new_page()
        x.on('framenavigated',retire)
        x.on('close',retire)
        x.on('pageerror',lambda e:errors.append(str(e)))
        x.goto(URL)
        return x
    def lock(x):
        x.evaluate("()=>{const n=document.createElement('button');n.dataset.act='submit';document.querySelector('#app').append(n);n.click()}")
    host,guest=profile(),profile()
    for x in (host,guest):
        if '--world' not in sys.argv:x.click('[data-act="edition:scale"]')
        x.click('[data-act="mode:online"]')
    host.click('[data-act="begin"]');host.fill('#nw-player','<b>Ann</b>');host.uncheck('#nw-listed')
    host.click('[data-net="openRoom"]');host.wait_for_function("()=>/Waiting for another/.test(document.querySelector('[data-online-wait]').textContent)")
    code=host.inner_text('.onlineCode strong');assert len(code)==9,code
    guest.click('[data-act="join"]');guest.wait_for_function("()=>/No open games/.test(document.querySelector('[data-online-games]').textContent)")
    guest.fill('#nw-room','AAAA-AAAA' if code[0]!='A' else 'BBBB-BBBB');guest.click('[data-net="joinCode"]')
    guest.wait_for_function("()=>/No open game uses/.test(document.querySelector('[data-net-error]')?.textContent)",timeout=20000)
    # Listed room, joined from the list.
    host.click('[data-net="closeRoom"]');host.check('#nw-listed');host.click('[data-net="openRoom"]')
    guest.wait_for_selector('[data-net="joinGame"]')
    row=guest.inner_text('.onlineRow');assert '<b>Ann</b>' in row,row
    if '--shots' in sys.argv:guest.screenshot(path=sys.argv[-1]+'/online-lobby.png');host.screenshot(path=sys.argv[-1]+'/online-host.png')
    guest.click('[data-net="joinGame"]')
    for x in (host,guest):x.wait_for_selector('#app .shell45',timeout=30000)
    assert 'Online' in host.get_attribute('[data-act="connection"]','aria-label')
    month=lambda x:x.evaluate("()=>document.querySelector('.when45').textContent")
    if '--world' in sys.argv:
        for seat,x in enumerate((host,guest)):
            # Inspect the seat actually supplied to the rendered workspace, including
            # its closed news and new division files. Don't build our own test view.
            x.evaluate("""()=>{
              const frame=WorldUI.frame;
              WorldUI.frame=(key,g,b,...rest)=>{
                window.visibleSeat={seat:g.privateSeat,owner:b.id,hidden:!('random' in g),
                  personnel:b.private.world.leadership.heads.wealth.honesty>0,
                  leaks:g.banks.filter(z=>z.id!==b.id&&('private' in z||'cash' in z||'policy' in z||'people' in z)).length,
                  otherNews:g.history.flatMap(h=>h.events).filter(e=>e.bank&&e.bank!==b.id).length};
                return frame(key,g,b,...rest);
              };
            }""")
            x.click('[data-act="pane:people49"]')
            result=x.evaluate('()=>window.visibleSeat')
            assert result==dict(seat='p'+str(seat),owner='b'+str(seat),hidden=True,personnel=True,leaks=0,otherNews=0),result
    first=month(host)
    for x in (host,guest):
        x.evaluate("world=>Net.submit(world?{world:{channels:{reps:1},international:{0:'partner'}}}:{})",'--world' in sys.argv)
    for x in (host,guest):x.wait_for_function("t=>document.querySelector('.when45').textContent!==t",arg=first,timeout=20000)
    if '--world' in sys.argv:
        for x in (host,guest):
            x.click('[data-act="pane:services49"]')
            assert x.locator('[data-w49="international.0"]').input_value()=='partner'
            assert x.evaluate('()=>!window.visibleSeat.leaks&&!window.visibleSeat.otherNews')
    # Invalid orders are refused by the host with a readable reason.
    bad=guest.evaluate("()=>Net.submit({policy:{depositRate:99}}).then(()=>'',e=>e.message)");assert bad,'invalid order accepted'
    # Chat.
    guest.click('[data-act="connection"]');guest.click('.netTabs45 button:has-text("Chat")');guest.fill('#nw-chat','Good luck');guest.click('[data-net="sendChat"]')
    host.wait_for_function("()=>/1 new/.test(document.querySelector('[data-act=\"connection\"]').textContent)")
    # Guest reload returns to the same seat and month.
    guest.reload();guest.click('[data-act="mode:online"]');guest.click('[data-act="resumePeer"]');guest.click('[data-net="resumeSeat"]')
    guest.wait_for_selector('#app .shell45',timeout=20000);assert month(guest)==month(host)
    # Host reload resumes its checkpoint and the guest reconnects on its own.
    host.reload();host.click('[data-act="mode:online"]');host.click('[data-act="resumePeer"]');host.click('[data-net="resumeHost"]')
    host.wait_for_selector('#app .shell45',timeout=30000);assert month(guest)==month(host)
    second=month(host)
    guest.wait_for_function("()=>!/Reconnect|away|Offline/i.test(document.querySelector('[data-act=\"connection\"]').getAttribute('aria-label'))",timeout=20000)
    for x in (guest,host):x.evaluate("()=>Net.submit({})")
    for x in (host,guest):x.wait_for_function("t=>document.querySelector('.when45').textContent!==t",arg=second,timeout=20000)
    wire=''.join(frames)
    assert 'Good luck' not in wire and 'privateSeat' not in wire and 'draftKey' not in wire
    assert not errors,errors
    print('Online Game OK · codes, open list, turns, refused orders, chat, guest and host reloads');b.close()
