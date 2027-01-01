"""Check a previous portable export against the current build with both games on disk."""
import ui45 as ui
from playwright.sync_api import sync_playwright
import tempfile, json, sys
from pathlib import Path
here=Path(__file__).resolve().parents[1]
new=here/'BranchWars-Core-IIII.html'
old=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else here.parent/'Archive 4.2'/'Core IIII'/new.name
slot='BranchWars.Remastered.IIII.1'
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 b=ui.launch(pw.chromium)
 p=b.new_page(viewport={'width':1340,'height':925})
 p.set_default_timeout(3600)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def click(k):
    ui.action(p,k)
 ui.open_game(p,old.as_uri())
 click('begin');click('branch');click('branchok:commercial')
 click('review');click('submit')
 if p.locator('[data-act="pane:pricing"]:visible').count():
    click('pane:pricing')
 else:
    click('page:finance')
 p.locator('#rate-depositRate, [data-key="p.depositRate"]').first.press('ArrowRight')
 save=Path(tmp)/'previous.json'
 with p.expect_download() as download:click('save')
 download.value.save_as(save)
 prior=json.loads(save.read_text('utf8'))
 assert prior['game']['banks'][0]['queue'][0]['progress']==1
 assert prior['plan']['policy']['depositRate']>2
 p.close()
 p=b.new_page()
 p.set_default_timeout(4000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 ui.open_game(p,new.as_uri())
 click('edition:scale')
 click('begin');click('exit');click('home')
 p.locator('#load').set_input_files(save)
 click('import43')
 def read():return p.evaluate("k=>JSON.parse(BWStorage.unpack(localStorage.getItem(k)))",slot)
 now=read()
 for key in ('cash','equity','staff','deposits','loans','queue','sites','people','products','strategy','policy'):
    assert prior['game']['banks'][0][key]==now['game']['banks'][0][key],key
 assert prior['plan']==now['plan']
 click('review');click('submit')
 state=read()
 assert state['game']['month']==3
 assert state['game']['banks'][0]['policy']['depositRate']==prior['plan']['policy']['depositRate']
 assert state['game']['banks'][0]['queue'][0]['progress']==2
 p.reload();click('resume');click('page:report')
 assert not errors,errors
 print('PASS',old.name,'portable export -> current build import, unchanged finances, products, people, policies, holdings, work queue, draft, settlement and reload')
 b.close()
