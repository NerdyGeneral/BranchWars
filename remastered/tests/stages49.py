"""Upgrade actual intermediate 4.9 builds. Requires the local milestone commits."""
from pathlib import Path
import json, subprocess, tempfile
from playwright.sync_api import sync_playwright
import ui45 as ui

root=Path(__file__).resolve().parents[1]
milestones=['5275576','a8e60cb','1748460','493e82a','cfbe6a6','36f5fee','1a14cd1','b059713','c296c3d','e1cf32d']
slot='BranchWars.Remastered.IIII.1'

def exercise(browser,path,stage):
    page=browser.new_page(viewport={'width':1280,'height':900})
    page.set_default_timeout(16000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def click(key):ui.action(page,key)
    def read():
        return page.evaluate("s=>JSON.parse(BWStorage.unpack(localStorage.getItem(s))).game",slot)
    try:
        ui.open_game(page,path.as_uri())
        click('edition:world')
        click('begin')
        for i in range(2):
            click('review')
            click('submit')
        saved=page.evaluate("s=>BWStorage.unpack(localStorage.getItem(s))",slot)
        opening=json.loads(saved)['game']
        assert opening['month']==3 and opening['opts']['world']
        page.goto((root/'BranchWars-Core-IIII.html').as_uri())
        page.evaluate("([s,v])=>localStorage.setItem(s,BWStorage.pack(v))",[slot,saved])
        page.reload()
        click('resume')
        for pane in ('outlook','services49','people49','development','bidding'):
            click('pane:'+pane)
            assert page.locator('.world49').is_visible()
        restored=read()
        assert restored['random']==opening['random']
        assert restored['month']==3 and restored['world']['month']==3
        for a,b in zip(restored['banks'],opening['banks'],strict=True):
            for key in ('cash','equity','loans','deposits','debt','securities','earnings'):
                assert a[key]==b[key],(stage,key)
        click('review')
        click('submit')
        current=read()
        assert current['month']==4 and current['world']['month']==4
        for bank in current['banks']:
            if not bank['active']:continue
            assert bank['equity']==bank['cash']+bank['loans']+bank['securities']-bank['deposits']-bank['debt']
            assert 'leadership' in bank['private']['world']
        assert not errors,errors
        print('PASS stage',stage,'campaign, all new workspaces, opening balances, month four',flush=True)
    except Exception:
        print('FAIL stage',stage,errors,page.locator('#toast').all_text_contents(),flush=True)
        raise
    finally:page.close()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=ui.launch(pw.chromium)
    try:
        for stage,revision in enumerate(milestones,1):
            path=Path(tmp)/f'world-{stage}.html'
            path.write_bytes(subprocess.check_output(['git','show',revision+':remastered/BranchWars-Core-IIII.html'],cwd=root))
            exercise(browser,path,stage)
    finally:browser.close()
